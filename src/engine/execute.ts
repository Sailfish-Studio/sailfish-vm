import BlockUtility from './block-utility.js';
import BlocksExecuteCache from './blocks-execute-cache.js';
import type {ArgValues, BlockCached as BlockCachedShape, BlockInfo} from './blocks-execute-cache.js';
import log from '../util/log.js';
import Thread from './thread.js';
import cast from '../util/cast.js';
import type Sequencer from './sequencer.js';
import type Blocks from './blocks.js';
import type Profiler from './profiler.js';

/**
 * Single BlockUtility instance reused by execute for every primitive ran.
 */
const blockUtility = new BlockUtility();

/**
 * Profiler frame name for block functions.
 */
const blockFunctionProfilerFrame = 'blockFunction';

/** Profiler frame ID for 'blockFunction'. */
let blockFunctionProfilerId = -1;

/** A reported value stored while a promise is pending. */
interface ReportedValue {
    opCached: string;
    inputValue: unknown;
}

/**
 * Utility function to determine if a value is a Promise.
 * @param value Value to check for a Promise.
 * @returns True if the value appears to be a Promise.
 */
const isPromise = function (value: unknown): boolean {
    return (
        value !== null &&
        typeof value === 'object' &&
        typeof (value as {then?: unknown}).then === 'function'
    );
};

/**
 * Handle any reported value from the primitive, either directly returned
 * or after a promise resolves.
 * @param resolvedValue Value eventually returned from the primitive.
 * @param sequencer Sequencer stepping the thread for the ran primitive.
 * @param thread Thread containing the primitive.
 * @param blockCached The cached block information.
 * @param lastOperation Whether this is the last operation in the block cache.
 */
const handleReport = function (
    resolvedValue: unknown,
    sequencer: Sequencer,
    thread: Thread,
    blockCached: BlockCachedShape,
    lastOperation: boolean
): void {
    const currentBlockId = blockCached.id;
    const opcode = blockCached.opcode;
    const isHat = blockCached._isHat;
    const isConditional = blockCached._isConditional;
    const isLoop = blockCached._isLoop;

    thread.pushReportedValue(resolvedValue);
    if (isHat) {
        // Hat predicate was evaluated.
        if (thread.stackClick) {
            thread.status = Thread.STATUS_RUNNING;
        } else if (sequencer.runtime.getIsEdgeActivatedHat(opcode)) {
            // If this is an edge-activated hat, only proceed if the value is
            // true and used to be false, or the stack was activated explicitly
            // via stack click
            const target = thread.target as NonNullable<Thread['target']>;
            const hasOldEdgeValue = target.hasEdgeActivatedValue(currentBlockId);
            const oldEdgeValue = target.updateEdgeActivatedValue(
                currentBlockId,
                resolvedValue
            );

            const edgeWasActivated = hasOldEdgeValue ? (!oldEdgeValue && resolvedValue) : resolvedValue;
            if (edgeWasActivated) {
                thread.status = Thread.STATUS_RUNNING;
            } else {
                sequencer.retireThread(thread);
            }
        } else if (resolvedValue) {
            // Predicate returned true: allow the script to run.
            thread.status = Thread.STATUS_RUNNING;
        } else {
            // Predicate returned false: do not allow script to run
            sequencer.retireThread(thread);
        }
    } else if ((isConditional || isLoop) && typeof resolvedValue !== 'undefined') {
        sequencer.stepToBranch(thread, cast.toNumber(resolvedValue), Boolean(isLoop));
    } else {
        // In a non-hat, report the value visually if necessary if
        // at the top of the thread stack.
        if (lastOperation && typeof resolvedValue !== 'undefined' && thread.atStackTop()) {
            if (thread.stackClick) {
                (sequencer.runtime.visualReport as unknown as (target: unknown, blockId: string, value: unknown) => void)(thread.target, currentBlockId, resolvedValue);
            }
            if (thread.updateMonitor) {
                const monitorBlock = sequencer.runtime.monitorBlocks.getBlock(currentBlockId) as {targetId?: string | null} | null;
                const targetId = monitorBlock ? monitorBlock.targetId : null;
                if (targetId && !sequencer.runtime.getTargetById(targetId)) {
                    // Target no longer exists
                    return;
                }
                sequencer.runtime.requestUpdateMonitor({
                    id: currentBlockId,
                    spriteName: targetId ? sequencer.runtime.getTargetById(targetId).getName() : null,
                    value: resolvedValue
                });
            }
        }
        // Finished any yields.
        thread.status = Thread.STATUS_RUNNING;
    }
};

/**
 * @param resolvedValue - the value the promise resolved with
 * @param sequencer - the executing sequencer
 * @param thread - the thread to resume
 * @param blockCached - the cached block information
 * @param lastOperation - whether this is the last operation in the cache
 */
const handlePromiseResolution = (
    resolvedValue: unknown,
    sequencer: Sequencer,
    thread: Thread,
    blockCached: BlockCachedShape,
    lastOperation: boolean
): void => {
    handleReport(resolvedValue, sequencer, thread, blockCached, lastOperation);
    // If it's a command block or a top level reporter in a stackClick.
    // TW: Don't mangle the stack when we just finished executing a hat block.
    // Hat block is always the top and first block of the script. There are no loops to find.
    if (lastOperation && (!blockCached._isHat || thread.stackClick)) {
        let stackFrame;
        let nextBlockId: string | null = null;
        do {
            // In the case that the promise is the last block in the current thread stack
            // We need to pop out repeatedly until we find the next block.
            const popped = thread.popStack();
            if (popped === null || typeof popped === 'undefined') {
                return;
            }
            nextBlockId = (thread.target!.blocks.getNextBlock(popped) as string | null | undefined) ?? null;
            if (nextBlockId !== null) {
                // A next block exists so break out this loop
                break;
            }
            // Investigate the next block and if not in a loop,
            // then repeat and pop the next item off the stack frame
            stackFrame = thread.peekStackFrame();
        } while (stackFrame !== null && !stackFrame.isLoop);

        thread.pushStack(nextBlockId);
    }
};

/**
 * @param primitiveReportedValue - the promise the primitive returned
 * @param sequencer - the executing sequencer
 * @param thread - the executing thread
 * @param blockCached - the cached block information
 * @param lastOperation - whether this is the last operation in the cache
 */
const handlePromise = (
    primitiveReportedValue: Promise<unknown>,
    sequencer: Sequencer,
    thread: Thread,
    blockCached: BlockCachedShape,
    lastOperation: boolean
): void => {
    if (thread.status === Thread.STATUS_RUNNING) {
        // Primitive returned a promise; automatically yield thread.
        thread.status = Thread.STATUS_PROMISE_WAIT;
    }
    // Promise handlers
    primitiveReportedValue.then(resolvedValue => {
        handlePromiseResolution(resolvedValue, sequencer, thread, blockCached, lastOperation);
    }, (rejectionReason: unknown) => {
        // Promise rejected: the primitive had some error.
        log.warn('Primitive rejected promise: ', rejectionReason);
        handlePromiseResolution(`${String(rejectionReason)}`, sequencer, thread, blockCached, lastOperation);
    });
};

/**
 * A execute.js internal representation of a block to reduce the time spent in
 * execute as the same blocks are called the most.
 */
class BlockCached implements BlockCachedShape {
    id: string;
    opcode: string;
    fields: BlockInfo['fields'];
    inputs: BlockInfo['inputs'];
    mutation: BlockInfo['mutation'];
    _profiler: unknown;
    _profilerFrame: {count: number} | null;
    _isHat: boolean;
    _isConditional: boolean;
    _isLoop: boolean;
    _blockFunction: ((...args: unknown[]) => unknown) | null | undefined;
    _definedBlockFunction: boolean;
    _isShadowBlock: boolean;
    _shadowValue: unknown;
    _fields: BlockInfo['fields'];
    _inputs: BlockInfo['inputs'];
    _argValues: ArgValues;
    _parentKey: string | null;
    _parentValues: ArgValues | null;
    _ops: BlockCachedShape[];

    /**
     * @param blockContainer the related Blocks instance
     * @param cached default set of cached values
     */
    constructor (blockContainer: Blocks, cached: BlockInfo) {
        /** Block id in its parent set of blocks. */
        this.id = cached.id;

        /** Block operation code for this block. */
        this.opcode = cached.opcode;

        /** Original block object containing argument values for static fields. */
        this.fields = cached.fields;

        /** Original block object containing argument values for executable inputs. */
        this.inputs = cached.inputs;

        /** Procedure mutation. */
        this.mutation = cached.mutation;

        /** The profiler the block is configured with. */
        this._profiler = null;

        /** Profiler information frame. */
        this._profilerFrame = null;

        /** Is the opcode a hat (event responder) block. */
        this._isHat = false;

        /** The block opcode's implementation function. */
        this._blockFunction = null;

        /** Is the block function defined for this opcode? */
        this._definedBlockFunction = false;

        /** Is this block a block with no function but a static value to return. */
        this._isShadowBlock = false;

        /** The static value of this block if it is a shadow block. */
        this._shadowValue = null;

        /** A copy of the block's fields that may be modified. */
        this._fields = Object.assign({}, this.fields);

        /** A copy of the block's inputs that may be modified. */
        this._inputs = Object.assign({}, this.inputs);

        /** An arguments object for block implementations. */
        this._argValues = {
            mutation: this.mutation
        };

        /** The inputs key the parent refers to this BlockCached by. */
        this._parentKey = null;

        /** The target object where the parent wants the resulting value stored. */
        this._parentValues = null;

        /** A sequence of non-shadow operations that can must be performed. */
        this._ops = [];

        this._isConditional = false;
        this._isLoop = false;

        const {runtime} = blockUtility.sequencer!;

        const {opcode, fields, inputs} = this;

        // Assign opcode isHat and blockFunction data to avoid dynamic lookups.
        this._isHat = runtime.getIsHat(opcode);
        this._blockFunction = runtime.getOpcodeFunction(opcode) as ((...args: unknown[]) => unknown) | undefined;
        this._definedBlockFunction = typeof this._blockFunction !== 'undefined';

        const flowing = runtime._flowing[opcode] as {conditional?: boolean; loop?: boolean} | undefined;
        this._isConditional = !!(flowing && flowing.conditional);
        this._isLoop = !!(flowing && flowing.loop);

        // Store the current shadow value if there is a shadow value.
        const fieldKeys = Object.keys(fields);
        this._isShadowBlock = (
            !this._definedBlockFunction &&
            fieldKeys.length === 1 &&
            Object.keys(inputs).length === 0
        );
        const firstFieldKey = fieldKeys[0] as string;
        this._shadowValue = this._isShadowBlock && fields[firstFieldKey]!.value;

        // Store the static fields onto _argValues.
        for (const fieldName in fields) {
            const field = fields[fieldName] as NonNullable<BlockInfo['fields'][string]>;
            if (
                fieldName === 'VARIABLE' ||
                fieldName === 'LIST' ||
                fieldName === 'BROADCAST_OPTION'
            ) {
                this._argValues[fieldName] = {
                    id: field.id,
                    name: field.value
                };
            } else {
                this._argValues[fieldName] = field.value;
            }
        }

        // Remove custom_block. It is not part of block execution.
        delete this._inputs.custom_block;

        if ('BROADCAST_INPUT' in this._inputs) {
            // BROADCAST_INPUT is called BROADCAST_OPTION in the args and is an
            // object with an unchanging shape.
            this._argValues.BROADCAST_OPTION = {
                id: null,
                name: null
            };

            // We can go ahead and compute BROADCAST_INPUT if it is a shadow value.
            const broadcastInput = this._inputs.BROADCAST_INPUT as {block?: string; shadow?: string | null};
            if (broadcastInput.block === broadcastInput.shadow) {
                // Shadow dropdown menu is being used.
                // Get the appropriate information out of it.
                const shadow = blockContainer.getBlock(broadcastInput.shadow as string) as
                    {fields: Record<string, {id?: string; value?: unknown}>};
                const broadcastField = shadow.fields.BROADCAST_OPTION as {id?: string; value?: unknown};
                const argBroadcast = this._argValues.BROADCAST_OPTION as {id: unknown; name: unknown};
                argBroadcast.id = broadcastField.id;
                argBroadcast.name = broadcastField.value;

                // Evaluating BROADCAST_INPUT here we do not need to do so later.
                delete this._inputs.BROADCAST_INPUT;
            }
        }

        // Cache all input children blocks in the operation lists.
        for (const inputName in this._inputs) {
            const input = this._inputs[inputName] as {block?: string};
            if (input.block) {
                const inputCached = BlocksExecuteCache.getCached(blockContainer, input.block, BlockCached);

                if (!inputCached || inputCached._isHat) {
                    continue;
                }

                this._ops.push(...inputCached._ops);
                inputCached._parentKey = inputName;
                inputCached._parentValues = this._argValues;

                // Shadow values are static and do not change, go ahead and
                // store their value on args.
                if (inputCached._isShadowBlock) {
                    this._argValues[inputName] = inputCached._shadowValue;
                }
            }
        }

        // The final operation is this block itself. At the top most block is a
        // command block or a block that is being run as a monitor.
        if (this._definedBlockFunction) {
            this._ops.push(this);
        }
    }
}

/**
 * Initialize a BlockCached instance so its command/hat
 * block and reporters can be profiled during execution.
 * @param profiler - The profiler that is currently enabled.
 * @param blockCached - The blockCached instance to profile.
 */
const _prepareBlockProfiling = function (profiler: Profiler, blockCached: BlockCachedShape): void {
    blockCached._profiler = profiler;

    if (blockFunctionProfilerId === -1) {
        blockFunctionProfilerId = profiler.idByName(blockFunctionProfilerFrame);
    }

    const ops = blockCached._ops;
    for (let i = 0; i < ops.length; i++) {
        (ops[i] as BlockCachedShape)._profilerFrame = profiler.frame(blockFunctionProfilerId, (ops[i] as BlockCachedShape).opcode);
    }
};

/**
 * Execute a block.
 * @param sequencer Which sequencer is executing.
 * @param thread Thread which to read and execute.
 */
const execute = function (sequencer: Sequencer, thread: Thread): void {
    const runtime = sequencer.runtime;

    // store sequencer and thread so block functions can access them through
    // convenience methods.
    blockUtility.sequencer = sequencer;
    blockUtility.thread = thread;

    // Current block to execute is the one on the top of the stack.
    const currentBlockId = thread.peekStack();
    const currentStackFrame = thread.peekStackFrame()!;

    let blockContainer = thread.blockContainer;
    let blockCached = BlocksExecuteCache.getCached(blockContainer, currentBlockId, BlockCached);
    if (blockCached === null) {
        blockContainer = runtime.flyoutBlocks;
        blockCached = BlocksExecuteCache.getCached(blockContainer, currentBlockId, BlockCached);
        // Stop if block or target no longer exists.
        if (blockCached === null) {
            // No block found: stop the thread; script no longer exists.
            sequencer.retireThread(thread);
            return;
        }
    }

    const ops = blockCached._ops;
    const length = ops.length;
    let i = 0;

    if (currentStackFrame.reported !== null) {
        const reported = currentStackFrame.reported as ReportedValue[];
        // Reinstate all the previous values.
        for (; i < reported.length; i++) {
            const {opCached: oldOpCached, inputValue} = reported[i] as ReportedValue;

            const opCached = ops.find(op => op.id === oldOpCached);

            if (opCached) {
                const inputName = opCached._parentKey;
                const argValues = opCached._parentValues as ArgValues;

                if (inputName === 'BROADCAST_INPUT') {
                    // Something is plugged into the broadcast input.
                    // Cast it to a string. We don't need an id here.
                    const broadcastArg = argValues.BROADCAST_OPTION as {id: unknown; name: unknown};
                    broadcastArg.id = null;
                    broadcastArg.name = cast.toString(inputValue);
                } else {
                    argValues[inputName as string] = inputValue;
                }
            }
        }

        // Find the last reported block that is still in the set of operations.
        if (reported.length > 0) {
            const lastExisting = reported.reverse().find(report => ops.find(op => op.id === report.opCached));
            if (lastExisting) {
                i = ops.findIndex(opCached => opCached.id === lastExisting.opCached) + 1;
            } else {
                i = 0;
            }
        }

        // The reporting block must exist and must be the next one in the sequence of operations.
        if (thread.justReported !== null && ops[i] && (ops[i] as BlockCachedShape).id === currentStackFrame.reporting) {
            const opCached = ops[i] as BlockCachedShape;
            const inputValue = thread.justReported;

            thread.justReported = null;

            const inputName = opCached._parentKey;
            const argValues = opCached._parentValues as ArgValues;

            if (inputName === 'BROADCAST_INPUT') {
                // Something is plugged into the broadcast input.
                // Cast it to a string. We don't need an id here.
                const broadcastArg = argValues.BROADCAST_OPTION as {id: unknown; name: unknown};
                broadcastArg.id = null;
                broadcastArg.name = cast.toString(inputValue);
            } else {
                argValues[inputName as string] = inputValue;
            }

            i += 1;
        }

        currentStackFrame.reporting = null;
        currentStackFrame.reported = null;
        currentStackFrame.waitingReporter = false;
    }

    const start = i;

    for (; i < length; i++) {
        const lastOperation = i === length - 1;
        const opCached = ops[i] as BlockCachedShape;
        currentStackFrame.op = {id: opCached.id};

        const blockFunction = opCached._blockFunction as (...args: unknown[]) => unknown;

        // Update values for arguments (inputs).
        const argValues = opCached._argValues;

        // Blocks should glow when a script is starting,
        // not after it has finished (see #1404).
        if (!blockContainer!.forceNoGlow) {
            thread.requestScriptGlowInFrame = true;
        }

        const primitiveReportedValue = blockFunction(argValues, blockUtility);

        const primitiveIsPromise = isPromise(primitiveReportedValue);
        if (primitiveIsPromise || currentStackFrame.waitingReporter) {
            if (primitiveIsPromise) {
                handlePromise(primitiveReportedValue as Promise<unknown>, sequencer, thread, opCached, lastOperation);
            }

            // Store the already reported values.
            thread.justReported = null;
            currentStackFrame.reporting = ops[i]!.id;
            currentStackFrame.reported = ops.slice(0, i).map(reportedCached => {
                const inputName = reportedCached._parentKey;
                const reportedValues = reportedCached._parentValues as ArgValues;

                if (inputName === 'BROADCAST_INPUT') {
                    const broadcastArg = reportedValues.BROADCAST_OPTION as {name: unknown};
                    return {
                        opCached: reportedCached.id,
                        inputValue: broadcastArg.name
                    };
                }
                return {
                    opCached: reportedCached.id,
                    inputValue: reportedValues[inputName as string]
                };
            });

            // We are waiting to be resumed later. Stop running this set of operations
            // and continue them later after thawing the reported values.
            break;
        } else if (thread.status === Thread.STATUS_RUNNING) {
            if (lastOperation) {
                handleReport(primitiveReportedValue, sequencer, thread, opCached, lastOperation);
            } else {
                // By definition a block that is not last in the list has a
                // parent.
                const inputName = opCached._parentKey;
                const parentValues = opCached._parentValues as ArgValues;

                if (inputName === 'BROADCAST_INPUT') {
                    const broadcastArg = parentValues.BROADCAST_OPTION as {id: unknown; name: unknown};
                    broadcastArg.id = null;
                    broadcastArg.name = cast.toString(primitiveReportedValue);
                } else {
                    parentValues[inputName as string] = primitiveReportedValue;
                }
            }
        } else if (thread.status === Thread.STATUS_DONE) {
            // Nothing else to execute.
            break;
        }
    }

    if (runtime.profiler !== null) {
        if (blockCached._profiler !== runtime.profiler) {
            _prepareBlockProfiling(runtime.profiler as Profiler, blockCached);
        }
        // Determine the index that is after the last executed block.
        const end = Math.min(i + 1, length);
        for (let p = start; p < end; p++) {
            (ops[p] as BlockCachedShape)._profilerFrame!.count += 1;
        }
    }
};

export default execute;

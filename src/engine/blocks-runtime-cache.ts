/**
 * @fileoverview
 * The BlocksRuntimeCache caches data about the top block of scripts so that
 * Runtime can iterate a targeted opcode and iterate the returned set faster.
 * Many top blocks need to match fields as well as opcode, since that matching
 * compares strings in uppercase we can go ahead and uppercase the cached value
 * so we don't need to in the future.
 */


/** Structural view of the block container used by this cache. */
interface BlocksLike {
    getBlock (id: string): unknown;
    getFields (block: unknown): Record<string, BlockField>;
    getInputs (block: unknown): Record<string, {block: string}>;
}

/** A block field as stored in the block container. */
interface BlockField {
    name?: string;
    value: unknown;
    [key: string]: unknown;
}

/** Cached copy of a block field, with string values uppercased. */
interface CachedField {
    name?: string;
    value: unknown;
    [key: string]: unknown;
}

/**
 * A set of cached data about the top block of a script.
 */
class RuntimeScriptCache {
    container: BlocksLike;
    blockId: string;
    fieldsOfInputs: Record<string, CachedField>;

    /**
     * @param container - Container holding the block and related data
     * @param blockId - Id for whose block data is cached in this instance
     */
    constructor (container: BlocksLike, blockId: string) {
        /** Container with block data for blockId. */
        this.container = container;

        /** ID for block this instance caches. */
        this.blockId = blockId;

        const block = container.getBlock(blockId);
        const fields = container.getFields(block);

        /**
         * Formatted fields or fields of input blocks ready for comparison in
         * runtime.
         *
         * This is a clone of parts of the targeted blocks. Changes to these
         * clones are limited to copies under RuntimeScriptCache and will not
         * appear in the original blocks in their container. This copy is
         * modified changing the case of strings to uppercase. These uppercase
         * values will be compared later by the VM.
         */
        this.fieldsOfInputs = Object.assign({}, fields);
        if (Object.keys(fields).length === 0) {
            const inputs = container.getInputs(block);
            for (const input in inputs) {
                if (!Object.prototype.hasOwnProperty.call(inputs, input)) continue;
                const inputData = inputs[input];
                if (!inputData) continue;
                const id = inputData.block;
                const inputBlock = container.getBlock(id);
                const inputFields = container.getFields(inputBlock);
                Object.assign(this.fieldsOfInputs, inputFields);
            }
        }
        for (const key in this.fieldsOfInputs) {
            const field = this.fieldsOfInputs[key] = Object.assign({}, this.fieldsOfInputs[key]);
            if (typeof field.value === 'string') {
                field.value = field.value.toUpperCase();
            }
        }
    }
}

interface BlocksRuntimeCacheShape {
    getScripts (blocks: BlocksLike, opcode: string): RuntimeScriptCache[];
    _RuntimeScriptCache: typeof RuntimeScriptCache;
}

/**
 * Get an array of scripts from a block container prefiltered to match opcode.
 */
const BlocksRuntimeCache: BlocksRuntimeCacheShape = {
    getScripts () {
        throw new Error('blocks.js has not initialized BlocksRuntimeCache');
    },

    /**
     * Exposed RuntimeScriptCache class used by integration in blocks.js.
     * @private
     */
    _RuntimeScriptCache: RuntimeScriptCache
};

// @why 不再 require('./blocks')：ESM 下循环 import 会在初始化阶段触发 TDZ。
// 由 blocks.js 主动 import 本模块并覆盖 getScripts，效果与 CJS 的部分导出一致。
export type {RuntimeScriptCache, BlocksLike};
export default BlocksRuntimeCache;

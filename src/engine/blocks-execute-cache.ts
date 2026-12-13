/**
 * @fileoverview
 * Access point for private method shared between blocks.js and execute.js for
 * caching execute information.
 */

/** A block field as stored in the block container. */
export interface BlockCachedField {
    id?: string;
    name?: string;
    value: unknown;
    variableType?: string;
}

/** A block input as stored in the block container. */
export interface BlockCachedInput {
    name?: string;
    block?: string;
    shadow?: string | null;
}

/** The raw block data used to build an execute cache entry. */
export interface BlockInfo {
    id: string;
    opcode: string;
    fields: Record<string, BlockCachedField>;
    inputs: Record<string, BlockCachedInput>;
    mutation?: {warp?: unknown; [key: string]: unknown} | null;
}

/** Value bag passed to block primitive functions. */
export interface ArgValues {
    mutation?: unknown;
    [key: string]: unknown;
}

/** Cached execution data for a single block. */
export interface BlockCached extends BlockInfo {
    _profiler: unknown;
    _profilerFrame: {count: number} | null;
    _isHat: boolean;
    _isConditional?: boolean;
    _isLoop?: boolean;
    _blockFunction: ((...args: unknown[]) => unknown) | null | undefined;
    _definedBlockFunction: boolean;
    _isShadowBlock: boolean;
    _shadowValue: unknown;
    _fields: Record<string, BlockCachedField>;
    _inputs: Record<string, BlockCachedInput>;
    _argValues: ArgValues;
    _parentKey: string | null;
    _parentValues: ArgValues | null;
    _ops: BlockCached[];
}

interface BlocksExecuteCacheShape {
    getCached (blocks: unknown, blockId: string | null, cacheType?: unknown): BlockCached | null;
}

/**
 * A private method shared with execute to build an object containing the block
 * information execute needs and that is reset when other cached Blocks info is
 * reset. `blocks.js` replaces `getCached` during initialization.
 */
const BlocksExecuteCache: BlocksExecuteCacheShape = {
    getCached () {
        throw new Error('blocks.js has not initialized BlocksExecuteCache');
    }
};

// @why 不再 require('./blocks')：ESM 循环 import 会触发 TDZ；由 blocks.js 覆盖 getCached。
export default BlocksExecuteCache;

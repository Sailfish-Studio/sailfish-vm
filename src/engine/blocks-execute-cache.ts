/**
 * @fileoverview
 * Access point for private method shared between blocks.js and execute.js for
 * caching execute information.
 */

import type Blocks from './blocks.js';

/** Cached execution data for a single block. */
export type BlockCached = Record<string, unknown>;

interface BlocksExecuteCacheShape {
    getCached (blocks: Blocks, blockId: string, cacheType: unknown): BlockCached;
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

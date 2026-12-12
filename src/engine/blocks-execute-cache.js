/**
 * @fileoverview
 * Access point for private method shared between blocks.js and execute.js for
 * caching execute information.
 */

/**
 * A private method shared with execute to build an object containing the block
 * information execute needs and that is reset when other cached Blocks info is
 * reset.
 * @param {Blocks} blocks Blocks containing the expected blockId
 * @param {string} blockId blockId for the desired execute cache
 */
const BlocksExecuteCache = {
    getCached () {
        throw new Error('blocks.js has not initialized BlocksExecuteCache');
    }
};

// @why 不再 require('./blocks')：ESM 循环 import 会触发 TDZ；由 blocks.js 覆盖 getCached。
export default BlocksExecuteCache;

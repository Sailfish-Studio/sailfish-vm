// Use the constants instead of manually redefining them again
import ScratchBlocksConstants from '../engine/scratch-blocks-constants.js';

/**
 * Types of block shapes
 */
const BlockShape = {
    /** Output shape: hexagonal (booleans/predicates). */
    HEXAGONAL: ScratchBlocksConstants.OUTPUT_SHAPE_HEXAGONAL,

    /** Output shape: rounded (numbers). */
    ROUND: ScratchBlocksConstants.OUTPUT_SHAPE_ROUND,

    /** Output shape: squared (any/all values; strings). */
    SQUARE: ScratchBlocksConstants.OUTPUT_SHAPE_SQUARE
} as const;

export type BlockShape = (typeof BlockShape)[keyof typeof BlockShape];

export default BlockShape;

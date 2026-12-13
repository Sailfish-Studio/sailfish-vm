import ArgumentType from './argument-type.js';
import BlockType from './block-type.js';
import BlockShape from './tw-block-shape.js';
import TargetType from './target-type.js';
import Cast from '../util/cast.js';
import external from './tw-external.js';

const Scratch = {
    ArgumentType,
    BlockType,
    BlockShape,
    TargetType,
    Cast,
    external
};

export type ScratchCommonAPI = typeof Scratch;

export default Scratch;

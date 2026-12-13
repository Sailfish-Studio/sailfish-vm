import uid from './uid.js';

/** A block in a serialized block list. */
interface SerializedBlock {
    id: string;
    inputs: Record<string, {block?: string; shadow?: string}>;
    parent?: string | null;
    next?: string | null;
    [key: string]: unknown;
}

/**
 * Mutate the given blocks to have new IDs and update all internal ID references.
 * Does not return anything to make it clear that the blocks are updated in-place.
 * @param blocks - blocks to be mutated.
 */
export default (blocks: SerializedBlock[]): void => {
    const oldToNew: Record<string, string> = {};

    // First update all top-level IDs and create old-to-new mapping
    for (let i = 0; i < blocks.length; i++) {
        const newId = uid();
        const oldId = blocks[i]!.id;
        blocks[i]!.id = oldToNew[oldId] = newId;
    }

    // Then go back through and update inputs (block/shadow)
    // and next/parent properties
    for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i] as SerializedBlock;
        for (const key in block.inputs) {
            const input = block.inputs[key];
            if (!input) continue;
            if (input.block) input.block = oldToNew[input.block];
            if (input.shadow) input.shadow = oldToNew[input.shadow];
        }
        if (block.parent) {
            block.parent = oldToNew[block.parent];
        }
        if (block.next) {
            block.next = oldToNew[block.next];
        }
    }
};

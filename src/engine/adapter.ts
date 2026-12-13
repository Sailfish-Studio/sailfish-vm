import mutationAdapter from './mutation-adapter.js';
import type {MutationObject, MutatorDomNode} from './mutation-adapter.js';
import * as html from 'htmlparser2';
import uid from '../util/uid.js';

/** Structural view of an XML DOM node produced by htmlparser2. */
interface XmlDomNode {
    name: string;
    attribs: Record<string, string>;
    children: XmlDomNode[];
    data?: string;
}

/** Field data attached to a block representation. */
interface BlockField {
    name: string;
    id?: string;
    value: string;
    variableType?: string;
}

/** Input data attached to a block representation. */
interface BlockInput {
    name: string;
    block: string;
    shadow: string | null;
}

/** Scratch runtime representation of a single block. */
export interface BlockRepresentation {
    id: string;
    opcode: string;
    comment?: string;
    inputs: Record<string, BlockInput>;
    fields: Record<string, BlockField>;
    next: string | null;
    topLevel: boolean;
    parent: string | null;
    shadow: boolean;
    x?: string;
    y?: string;
    mutation?: MutationObject;
}

/** Converts parsed HTML nodes to our structural XML node type. */
const asXmlNodes = (nodes: unknown[]): XmlDomNode[] => nodes as XmlDomNode[];

/**
 * Convert an individual block DOM node to the representation tree.
 * Based on Blockly's `domToBlockHeadless_`.
 * @param blockDOM DOM tree for an individual block.
 * @param blocks Collection of blocks to add to.
 * @param isTopBlock Whether blocks at this level are "top blocks."
 * @param parent Parent block ID.
 */
const domToBlock = function (
    blockDOM: XmlDomNode,
    blocks: Record<string, BlockRepresentation>,
    isTopBlock: boolean,
    parent: string | null
): void {
    if (!blockDOM.attribs.id) {
        blockDOM.attribs.id = uid();
    }

    // Block skeleton.
    const block: BlockRepresentation = {
        id: blockDOM.attribs.id, // Block ID
        opcode: blockDOM.attribs.type ?? '', // For execution, "event_whengreenflag".
        inputs: {}, // Inputs to this block and the blocks they point to.
        fields: {}, // Fields on this block and their values.
        next: null, // Next block in the stack, if one exists.
        topLevel: isTopBlock, // If this block starts a stack.
        parent, // Parent block ID, if available.
        shadow: blockDOM.name === 'shadow', // If this represents a shadow/slot.
        x: blockDOM.attribs.x, // X position of script, if top-level.
        y: blockDOM.attribs.y // Y position of script, if top-level.
    };

    // Add the block to the representation tree.
    blocks[block.id] = block;

    // Process XML children and find enclosed blocks, fields, etc.
    for (let i = 0; i < blockDOM.children.length; i++) {
        const xmlChild = blockDOM.children[i] as XmlDomNode;
        // Enclosed blocks and shadows
        let childBlockNode: XmlDomNode | null = null;
        let childShadowNode: XmlDomNode | null = null;
        for (let j = 0; j < xmlChild.children.length; j++) {
            const grandChildNode = xmlChild.children[j] as XmlDomNode;
            if (!grandChildNode.name) {
                // Non-XML tag node.
                continue;
            }
            const grandChildNodeName = grandChildNode.name.toLowerCase();
            if (grandChildNodeName === 'block') {
                childBlockNode = grandChildNode;
            } else if (grandChildNodeName === 'shadow') {
                childShadowNode = grandChildNode;
            }
        }

        // Use shadow block only if there's no real block node.
        if (!childBlockNode && childShadowNode) {
            childBlockNode = childShadowNode;
        }

        // Not all Blockly-type blocks are handled here,
        // as we won't be using all of them for Scratch.
        switch (xmlChild.name.toLowerCase()) {
        case 'field':
        {
            // Add the field to this block.
            const fieldName = xmlChild.attribs.name ?? '';
            // Add id in case it is a variable field
            const fieldId = xmlChild.attribs.id;
            let fieldData = '';
            const firstChild = xmlChild.children[0];
            if (firstChild && firstChild.data) {
                fieldData = firstChild.data;
            } else {
                // If the child of the field with a data property
                // doesn't exist, set the data to an empty string.
                fieldData = '';
            }
            block.fields[fieldName] = {
                name: fieldName,
                id: fieldId,
                value: fieldData
            };
            const fieldVarType = xmlChild.attribs.variabletype;
            if (typeof fieldVarType === 'string') {
                block.fields[fieldName].variableType = fieldVarType;
            }
            break;
        }
        case 'comment':
        {
            block.comment = xmlChild.attribs.id;
            break;
        }
        case 'value':
        case 'statement':
        {
            // Recursively generate block structure for input block.
            if (!childBlockNode) continue;
            domToBlock(childBlockNode, blocks, false, block.id);
            if (childShadowNode && childBlockNode !== childShadowNode) {
                // Also generate the shadow block.
                domToBlock(childShadowNode, blocks, false, block.id);
            }
            // Link this block's input to the child block.
            const inputName = xmlChild.attribs.name ?? '';
            block.inputs[inputName] = {
                name: inputName,
                block: childBlockNode.attribs.id ?? '',
                shadow: childShadowNode ? (childShadowNode.attribs.id ?? null) : null
            };
            break;
        }
        case 'next':
        {
            if (!childBlockNode || !childBlockNode.attribs) {
                // Invalid child block.
                continue;
            }
            // Recursively generate block structure for next block.
            domToBlock(childBlockNode, blocks, false, block.id);
            // Link next block to this block.
            block.next = childBlockNode.attribs.id ?? null;
            break;
        }
        case 'mutation':
        {
            block.mutation = mutationAdapter(xmlChild as unknown as MutatorDomNode);
            break;
        }
        }
    }
};

/**
 * Convert outer blocks DOM from a Blockly CREATE event
 * to a usable form for the Scratch runtime.
 * This structure is based on Blockly xml.js:`domToWorkspace` and `domToBlock`.
 * @param blocksDOM DOM tree for this event.
 * @returns Usable list of blocks from this CREATE event.
 */
const domToBlocks = function (blocksDOM: XmlDomNode[]): BlockRepresentation[] {
    // At this level, there could be multiple blocks adjacent in the DOM tree.
    const blocks: Record<string, BlockRepresentation> = {};
    for (let i = 0; i < blocksDOM.length; i++) {
        const block = blocksDOM[i] as XmlDomNode;
        if (!block.name || !block.attribs) {
            continue;
        }
        const tagName = block.name.toLowerCase();
        if (tagName === 'block' || tagName === 'shadow') {
            domToBlock(block, blocks, true, null);
        }
    }
    // Flatten blocks object into a list.
    const blocksList: BlockRepresentation[] = [];
    for (const b in blocks) {
        if (!Object.prototype.hasOwnProperty.call(blocks, b)) continue;
        blocksList.push(blocks[b] as BlockRepresentation);
    }
    return blocksList;
};

/** Input shape of a Blockly create/endDrag event. */
interface BlocklyCreateEvent {
    xml?: {outerHTML?: string};
}

/**
 * Adapter between block creation events and block representation which can be
 * used by the Scratch runtime.
 * @param e `Blockly.events.create` or `Blockly.events.endDrag`
 * @returns List of blocks from this CREATE event.
 */
const adapter = function (e: unknown): BlockRepresentation[] | undefined {
    // Validate input
    if (typeof e !== 'object' || e === null) return;
    const event = e as BlocklyCreateEvent;
    if (typeof event.xml !== 'object' || event.xml === null) return;

    return domToBlocks(asXmlNodes(
        html.parseDocument(event.xml.outerHTML ?? '', {decodeEntities: true}).children as unknown[]
    ));
};

export default adapter;

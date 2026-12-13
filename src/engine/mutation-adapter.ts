import * as html from 'htmlparser2';
import decodeHtml from 'decode-html';

/** Minimal structural view of a parsed mutation DOM node. */
export interface MutatorDomNode {
    name: string;
    attribs: Record<string, string>;
    children: MutatorDomNode[];
}

/** A mutation VM object built from a mutation DOM node. */
export interface MutationObject {
    tagName?: string;
    children?: MutationObject[];
    blockInfo?: unknown;
    [key: string]: unknown;
}

/**
 * Convert a part of a mutation DOM to a mutation VM object, recursively.
 * @param dom DOM object for mutation tag.
 * @returns Object representing useful parts of this mutation.
 */
const mutatorTagToObject = function (dom: MutatorDomNode): MutationObject {
    const obj: MutationObject = Object.create(null);
    obj.tagName = dom.name;
    obj.children = [];
    for (const prop in dom.attribs) {
        if (prop === 'xmlns') continue;
        obj[prop] = decodeHtml(dom.attribs[prop] ?? '');
        // Note: the capitalization of block info in the following lines is important.
        // The lowercase is read in from xml which normalizes case. The VM uses camel case everywhere else.
        if (prop === 'blockinfo') {
            obj.blockInfo = JSON.parse(obj.blockinfo as string);
            delete obj.blockinfo;
        }
    }
    for (let i = 0; i < dom.children.length; i++) {
        obj.children.push(
            mutatorTagToObject(dom.children[i] as MutatorDomNode)
        );
    }
    return obj;
};

/**
 * Adapter between mutator XML or DOM and block representation which can be
 * used by the Scratch runtime.
 * @param mutation Mutation XML string or DOM.
 * @returns Object representing the mutation.
 */
const mutationAdpater = function (mutation: MutatorDomNode | string): MutationObject {
    let mutationParsed: MutatorDomNode;
    // Check if the mutation is already parsed; if not, parse it.
    if (typeof mutation === 'object') {
        mutationParsed = mutation;
    } else {
        mutationParsed = html.parseDocument(mutation).children[0] as unknown as MutatorDomNode;
    }
    return mutatorTagToObject(mutationParsed);
};

export default mutationAdpater;

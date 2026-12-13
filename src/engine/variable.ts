/**
 * @fileoverview
 * Object representing a Scratch variable.
 */

import uid from '../util/uid.js';
import xmlEscape from '../util/xml-escape.js';

class Variable {
    id: string;
    name: string;
    type: string;
    isCloud: boolean;
    value: unknown;
    _monitorUpToDate?: boolean;

    /**
     * Do not new() this class directly - use Variable.create instead.
     * @param id Id of the variable.
     * @param name Name of the variable.
     * @param type Type of the variable, one of '' or 'list'
     * @param isCloud Whether the variable is stored in the cloud.
     */
    constructor (id: string | null, name: string, type: string, isCloud: boolean) {
        /** @type {string} */
        this.id = id || uid();
        this.name = name;
        this.type = type;
        this.isCloud = isCloud;
        switch (this.type) {
        case Variable.SCALAR_TYPE:
            this.value = 0;
            break;
        case Variable.LIST_TYPE:
            this.value = [];
            this._monitorUpToDate = false;
            break;
        case Variable.BROADCAST_MESSAGE_TYPE:
            this.value = this.name;
            break;
        default:
            throw new Error(`Invalid variable type: ${this.type}`);
        }
    }

    /**
     * Create a new variable.
     * @param id Id of the variable.
     * @param name Name of the variable.
     * @param type Type of the variable, one of '' or 'list'
     * @param isCloud Whether the variable is stored in the cloud.
     * @returns The new variable.
     */
    static create (
        id: string | null,
        name: string,
        type: string,
        isCloud: boolean
    ): Variable {
        // This looks silly, but all the JavaScript engines handle this by making a new hidden class for this variable.
        // That means that the browser engine can specialize compiled JS to take advantage of "this variable is always
        // a small integer" instead of having to use the much slower generic paths that one shared hidden class forces.
        // This is most relevant for V8/Chrome.

        if (type === Variable.LIST_TYPE) {
            // For lists, there is no benefit to using specialized-per-variable hidden class.
            // Reusing one is the same speed but avoids wasting some memory on those extra classes.
            return new ListSpecializedVariable(id, name, type, isCloud);
        }

        const SpecializedVariable = class extends Variable {};
        return new SpecializedVariable(id, name, type, isCloud);
    }

    /**
     * Create a clone of a variable to give to a clone of a sprite.
     * @param original The variable whose class to reuse.
     * @param id Id of the variable.
     * @param name Name of the variable.
     * @param type Type of the variable, one of '' or 'list'
     * @param isCloud Whether the variable is stored in the cloud.
     * @returns The new variable.
     */
    static createSibling (
        original: Variable,
        id: string | null,
        name: string,
        type: string,
        isCloud: boolean
    ): Variable {
        // Use the same hidden class. We reuse compiled JS across clones, so swapping out to a new hidden class would
        // force that code to take slower routes instead of the specialization we want.
        const SpecializedVariable = original.constructor as new (
            id: string | null,
            name: string,
            type: string,
            isCloud: boolean
        ) => Variable;
        return new SpecializedVariable(id, name, type, isCloud);
    }

    toXML (isLocal?: boolean): string {
        const local = (isLocal === true);
        return `<variable type="${this.type}" id="${this.id}" islocal="${local
        }" iscloud="${this.isCloud}">${xmlEscape(this.name)}</variable>`;
    }

    /**
     * Type representation for scalar variables.
     * This is currently represented as ''
     * for compatibility with blockly.
     */
    static get SCALAR_TYPE (): string {
        return ''; // used by compiler
    }

    /**
     * Type representation for list variables.
     */
    static get LIST_TYPE (): string {
        return 'list'; // used by compiler
    }

    /**
     * Type representation for list variables.
     */
    static get BROADCAST_MESSAGE_TYPE (): string {
        return 'broadcast_msg';
    }
}

/**
 * See Variable.create()
 */
class ListSpecializedVariable extends Variable {}

export default Variable;

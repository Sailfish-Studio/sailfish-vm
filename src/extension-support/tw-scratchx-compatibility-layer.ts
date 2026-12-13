// ScratchX API Documentation: https://github.com/LLK/scratchx/wiki/

import ArgumentType from './argument-type.js';
import type {ArgumentType as ArgumentTypeValue} from './argument-type.js';
import BlockType from './block-type.js';
import type {BlockType as BlockTypeValue} from './block-type.js';

import {
    argumentIndexToId,
    generateExtensionId
} from './tw-scratchx-utilities.js';

/** Descriptor for a ScratchX extension. */
export interface ScratchXDescriptor {
    blocks: unknown[][];
    menus?: Record<string, unknown[]>;
    url?: string;
    displayName?: string;
}

/** Status reported by ScratchX extensions. */
export interface ScratchXStatus {
    /** 0 is red/error, 1 is yellow/not ready, 2 is green/ready */
    status: 0 | 1 | 2;
    msg: string;
}

/** A Scratch 3 argument descriptor produced by the conversion layer. */
interface Scratch3ArgumentInfo {
    type?: ArgumentTypeValue;
    defaultValue?: unknown;
    menu?: string;
}

/** The Scratch 3.0 extension API that ScratchX code is registered against. */
interface Scratch3ExtensionsAPI {
    extensions: {register (extension: object): void};
    [key: string]: unknown;
}

/** The ScratchX compatibility facade. */
export interface ScratchXAPI {
    register (name: string, descriptor: ScratchXDescriptor, functions: Record<string, (...args: unknown[]) => unknown>): void;
    getStatus (extensionName: string): ScratchXStatus;
}

/**
 * @param type - ScratchX block type character
 * @returns the Scratch 3 block type and whether it is async
 */
const parseScratchXBlockType = (type: string): {type: BlockTypeValue; async: boolean} => {
    if (type === '' || type === ' ' || type === 'w') {
        return {
            type: BlockType.COMMAND,
            async: type === 'w'
        };
    }
    if (type === 'r' || type === 'R') {
        return {
            type: BlockType.REPORTER,
            async: type === 'R'
        };
    }
    if (type === 'b') {
        return {
            type: BlockType.BOOLEAN,
            // ScratchX docs don't seem to mention boolean reporters that wait
            async: false
        };
    }
    if (type === 'h') {
        return {
            type: BlockType.HAT,
            async: false
        };
    }
    throw new Error(`Unknown ScratchX block type: ${type}`);
};

const isScratchCompatibleValue = (v: unknown): v is string | number | boolean =>
    typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';

/**
 * @param argument ScratchX argument with leading % removed.
 * @param defaultValue Default value, if any
 * @returns the Scratch 3 argument descriptor
 */
const parseScratchXArgument = (argument: string, defaultValue?: unknown): Scratch3ArgumentInfo => {
    const result: Scratch3ArgumentInfo = {};
    const hasDefaultValue = isScratchCompatibleValue(defaultValue);

    // defaultValue is ignored for booleans in Scratch 3
    if (hasDefaultValue && argument !== 'b') {
        result.defaultValue = defaultValue;
    }

    if (argument === 's') {
        result.type = ArgumentType.STRING;
        if (!hasDefaultValue) {
            result.defaultValue = '';
        }
    } else if (argument === 'n') {
        result.type = ArgumentType.NUMBER;
        if (!hasDefaultValue) {
            result.defaultValue = 0;
        }
    } else if (argument[0] === 'm') {
        result.type = ArgumentType.STRING;
        const split = argument.split(/\.|:/);
        const menuName = split[1];
        result.menu = menuName;
    } else if (argument === 'b') {
        result.type = ArgumentType.BOOLEAN;
    } else {
        throw new Error(`Unknown ScratchX argument type: ${argument}`);
    }
    return result;
};

/**
 * @param originalFunction - the ScratchX function to wrap
 * @param argumentCount - number of arguments the function expects
 * @param async - whether the function uses a callback
 * @returns a Scratch 3 compatible block implementation
 */
const wrapScratchXFunction = (
    originalFunction: (...args: unknown[]) => unknown,
    argumentCount: number,
    async: boolean
): (args: Record<string, unknown>) => unknown => (args: Record<string, unknown>) => {
    // Convert Scratch 3's argument object to an argument list expected by ScratchX
    const argumentList: unknown[] = [];
    for (let i = 0; i < argumentCount; i++) {
        argumentList.push(args[argumentIndexToId(i)]);
    }
    if (async) {
        return new Promise(resolve => {
            originalFunction(...argumentList, resolve);
        });
    }
    return originalFunction(...argumentList);
};

/** Metadata of a converted Scratch 3 extension. */
interface Scratch3ExtensionInfo {
    id: string;
    name: string;
    blocks: Array<string | object>;
    color1: string;
    color2: string;
    color3: string;
    docsURI?: string;
    menus?: Record<string, {items: unknown[]}>;
}

/**
 * @param name - ScratchX extension name
 * @param descriptor - ScratchX extension descriptor
 * @param functions - ScratchX extension functions
 * @returns the converted Scratch 3 extension
 */
const convert = (
    name: string,
    descriptor: ScratchXDescriptor,
    functions: Record<string, (...args: unknown[]) => unknown>
): Record<string, unknown> => {
    const extensionId = generateExtensionId(name);
    const info: Scratch3ExtensionInfo = {
        id: extensionId,
        name: descriptor.displayName || name,
        blocks: [],
        color1: '#4a4a5e',
        color2: '#31323f',
        color3: '#191a21'
    };
    const scratch3Extension: Record<string, unknown> = {
        getInfo: () => info,
        _getStatus: functions._getStatus
    };

    if (descriptor.url) {
        info.docsURI = descriptor.url;
    }

    for (const blockDescriptor of descriptor.blocks) {
        if (blockDescriptor.length === 1) {
            // Separator
            info.blocks.push('---');
            continue;
        }
        const scratchXBlockType = String(blockDescriptor[0]);
        const blockText = String(blockDescriptor[1]);
        const functionName = String(blockDescriptor[2]);
        const defaultArgumentValues = blockDescriptor.slice(3);

        let scratchText = '';
        const argumentInfo: Record<string, Scratch3ArgumentInfo> = {};
        const blockTextParts = blockText.split(/%([\w.:]+)/g);
        for (let i = 0; i < blockTextParts.length; i++) {
            const part = blockTextParts[i] as string;
            const isArgument = i % 2 === 1;
            if (isArgument) {
                parseScratchXArgument(part);
                const argumentIndex = Math.floor(i / 2).toString();
                const argumentDefaultValue = defaultArgumentValues[Number(argumentIndex)];
                const argumentId = argumentIndexToId(Number(argumentIndex));
                argumentInfo[argumentId] = parseScratchXArgument(part, argumentDefaultValue);
                scratchText += `[${argumentId}]`;
            } else {
                scratchText += part;
            }
        }

        const scratch3BlockType = parseScratchXBlockType(scratchXBlockType);
        const blockInfo = {
            opcode: functionName,
            blockType: scratch3BlockType.type,
            text: scratchText,
            arguments: argumentInfo
        };
        info.blocks.push(blockInfo);

        const originalFunction = functions[functionName] as ((...args: unknown[]) => unknown) | undefined;
        const argumentCount = Object.keys(argumentInfo).length;
        scratch3Extension[functionName] = wrapScratchXFunction(
            originalFunction as (...args: unknown[]) => unknown,
            argumentCount,
            scratch3BlockType.async
        );
    }

    const menus = descriptor.menus;
    if (menus) {
        const scratch3Menus: Record<string, {items: unknown[]}> = {};
        for (const menuName of Object.keys(menus)) {
            const menuItems = menus[menuName] as unknown[];
            const menuInfo = {
                items: menuItems
            };
            scratch3Menus[menuName] = menuInfo;
        }
        info.menus = scratch3Menus;
    }

    return scratch3Extension;
};

const extensionNameToExtension = new Map<string, Record<string, unknown>>();

/**
 * @param Scratch Scratch 3.0 extension API object
 * @returns ScratchX-compatible API object
 */
const createScratchX = (Scratch: Scratch3ExtensionsAPI): ScratchXAPI => {
    const register = (
        name: string,
        descriptor: ScratchXDescriptor,
        functions: Record<string, (...args: unknown[]) => unknown>
    ): void => {
        const scratch3Extension = convert(name, descriptor, functions);
        extensionNameToExtension.set(name, scratch3Extension);
        Scratch.extensions.register(scratch3Extension);
    };

    /**
     * @param extensionName - the registered extension name
     * @returns the ScratchX status
     */
    const getStatus = (extensionName: string): ScratchXStatus => {
        const extension = extensionNameToExtension.get(extensionName);
        if (extension) {
            return (extension._getStatus as () => ScratchXStatus)();
        }
        return {
            status: 0,
            msg: 'does not exist'
        };
    };

    return {
        register,
        getStatus
    };
};

export default createScratchX;

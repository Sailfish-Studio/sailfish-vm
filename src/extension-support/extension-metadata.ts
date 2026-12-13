import type {BlockType} from './block-type.js';
import type {ArgumentType} from './argument-type.js';
import type {ReporterScope} from './reporter-scope.js';

/** All the metadata needed to register an extension argument. */
export interface ExtensionArgumentMetadata {
    /** the type of the argument (number, string, etc.) */
    type: ArgumentType;
    /** the default value of this argument. */
    defaultValue?: unknown;
    /** the name of the menu to use for this argument, if any. */
    menu?: string;
}

/** All the metadata needed to register an extension block. */
export interface ExtensionBlockMetadata {
    /** a unique alphanumeric identifier for this block. No special characters allowed. */
    opcode: string;
    /** the name of the function implementing this block. Can be shared by other blocks/opcodes. */
    func?: string;
    /** the type of block (command, reporter, etc.) being described. */
    blockType: BlockType;
    /** the text on the block, with [PLACEHOLDERS] for arguments. */
    text: string;
    /** true if this block should not appear in the block palette. */
    hideFromPalette?: boolean;
    /** true if the block ends a stack - no blocks can be connected after it. */
    isTerminal?: boolean;
    /** true if this block is a reporter but should not allow a monitor. */
    disableMonitor?: boolean;
    /** if this block is a reporter, this is the scope/context for its value. */
    reporterScope?: ReporterScope;
    /** sets whether a hat block is edge-activated. */
    isEdgeActivated?: boolean;
    /** sets whether a hat/event block should restart existing threads. */
    shouldRestartExistingThreads?: boolean;
    /** for flow control blocks, the number of branches/substacks for this block. */
    branchCount?: number;
    /** map of argument placeholder to metadata about each arg. */
    arguments?: Record<string, ExtensionArgumentMetadata>;
}

/** A simple menu item where label and value are identical strings. */
export type ExtensionMenuItemSimple = string;

/** A menu item for which the label and value can differ. */
export interface ExtensionMenuItemComplex {
    /** the value of the block argument when this menu item is selected. */
    value: unknown;
    /** the human-readable label of this menu item in the menu. */
    text: string;
}

/** Items in an extension menu. */
export type ExtensionMenuItems = Array<ExtensionMenuItemSimple | ExtensionMenuItemComplex>;

/** The string name of a function which returns menu items. */
export type ExtensionDynamicMenu = string;

/** All the metadata needed to register an extension drop-down menu. */
export type ExtensionMenuMetadata = ExtensionDynamicMenu | ExtensionMenuItems;

/** All the metadata needed to register an extension. */
export interface ExtensionMetadata {
    /** a unique alphanumeric identifier for this extension. No special characters allowed. */
    id: string;
    /** the human-readable name of this extension. */
    name?: string;
    /** URI for an image to be placed on each block in this extension. Data URI ok. */
    blockIconURI?: string;
    /** URI for an image to be placed on this extension's category menu item. Data URI ok. */
    menuIconURI?: string;
    /** link to documentation content for this extension. */
    docsURI?: string;
    /** whether this extension allows external communication; defaults to true */
    externalCommunication?: boolean;
    /** the blocks provided by this extension, plus separators. */
    blocks: Array<ExtensionBlockMetadata | string>;
    /** map of menu name to metadata for each of this extension's menus. */
    menus?: Record<string, ExtensionMenuMetadata>;
}

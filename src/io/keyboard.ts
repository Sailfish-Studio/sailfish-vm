import Cast from '../util/cast.js';

/**
 * Names used internally for keys used in scratch, also known as "scratch keys".
 */
const KEY_NAME = {
    SPACE: 'space',
    LEFT: 'left arrow',
    UP: 'up arrow',
    RIGHT: 'right arrow',
    DOWN: 'down arrow',
    ENTER: 'enter',
    // tw: extra keys
    BACKSPACE: 'backspace',
    DELETE: 'delete',
    SHIFT: 'shift',
    CAPS_LOCK: 'caps lock',
    SCROLL_LOCK: 'scroll lock',
    CONTROL: 'control',
    ESCAPE: 'escape',
    INSERT: 'insert',
    HOME: 'home',
    END: 'end',
    PAGE_UP: 'page up',
    PAGE_DOWN: 'page down'
} as const;

/**
 * A set of the names of Scratch keys.
 */
const KEY_NAME_SET: ReadonlySet<string> = new Set(Object.values(KEY_NAME));

/** Keyboard DOM event data. */
interface KeyboardEventData {
    key?: string;
    isDown: boolean;
    keyCode?: number;
}

/** Minimal runtime surface used by the keyboard io device. */
interface KeyboardRuntime {
    emit (eventName: string, ...args: unknown[]): void;
}

class Keyboard {
    runtime: KeyboardRuntime;
    lastKeyPressed: string;
    _keysPressed: string[];
    _numeralKeyCodesToStringKey: Map<number, string>;
    _usedKeys: Set<string>;

    constructor (runtime: KeyboardRuntime) {
        /**
         * List of currently pressed scratch keys.
         */
        this._keysPressed = [];
        /**
         * Reference to the owning Runtime.
         */
        this.runtime = runtime;
        // tw: track last pressed key
        this.lastKeyPressed = '';
        this._numeralKeyCodesToStringKey = new Map();
        /**
         * Set of Scratch keys used by the project.
         */
        this._usedKeys = new Set();
    }

    /**
     * Convert from a keyboard event key name to a Scratch key name.
     * @param keyString the input key string.
     * @returns the corresponding Scratch key, or an empty string.
     */
    _keyStringToScratchKey (rawKeyString: unknown): string {
        const keyString = String(Cast.toString(rawKeyString));
        // Convert space and arrow keys to their Scratch key names.
        switch (keyString) {
        case ' ': return KEY_NAME.SPACE;
        case 'ArrowLeft':
        case 'Left': return KEY_NAME.LEFT;
        case 'ArrowUp':
        case 'Up': return KEY_NAME.UP;
        case 'Right':
        case 'ArrowRight': return KEY_NAME.RIGHT;
        case 'Down':
        case 'ArrowDown': return KEY_NAME.DOWN;
        case 'Enter': return KEY_NAME.ENTER;
        // tw: extra keys
        case 'Backspace': return KEY_NAME.BACKSPACE;
        case 'Delete': return KEY_NAME.DELETE;
        case 'Shift': return KEY_NAME.SHIFT;
        case 'CapsLock': return KEY_NAME.CAPS_LOCK;
        case 'ScrollLock': return KEY_NAME.SCROLL_LOCK;
        case 'Control': return KEY_NAME.CONTROL;
        case 'Escape': return KEY_NAME.ESCAPE;
        case 'Insert': return KEY_NAME.INSERT;
        case 'Home': return KEY_NAME.HOME;
        case 'End': return KEY_NAME.END;
        case 'PageUp': return KEY_NAME.PAGE_UP;
        case 'PageDown': return KEY_NAME.PAGE_DOWN;
        }
        // Ignore modifier keys
        if (keyString.length > 1) {
            return '';
        }
        // tw: toUpperCase() happens later. We need to track key case.
        return keyString;
    }

    /**
     * Convert from a block argument to a Scratch key name.
     * @param keyArg the input arg.
     * @returns the corresponding Scratch key.
     */
    _keyArgToScratchKey (keyArg: unknown): string {
        // If a number was dropped in, try to convert from ASCII to Scratch key.
        if (typeof keyArg === 'number') {
            // Check for the ASCII range containing numbers, some punctuation,
            // and uppercase letters.
            if (keyArg >= 48 && keyArg <= 90) {
                return String.fromCharCode(keyArg);
            }
            switch (keyArg) {
            case 32: return KEY_NAME.SPACE;
            case 37: return KEY_NAME.LEFT;
            case 38: return KEY_NAME.UP;
            case 39: return KEY_NAME.RIGHT;
            case 40: return KEY_NAME.DOWN;
            }
        }

        let keyString = String(Cast.toString(keyArg));

        // If the arg matches a special key name, return it.
        // No special keys have a name that is only 1 character long, so we can avoid the lookup
        // entirely in the most common case.
        if (keyString.length > 1 && KEY_NAME_SET.has(keyString)) {
            return keyString;
        }

        // Use only the first character.
        if (keyString.length > 1) {
            keyString = keyString[0] as string;
        }

        // Check for the space character.
        if (keyString === ' ') {
            return KEY_NAME.SPACE;
        }
        // tw: support Scratch 2 hacked blocks
        // There are more hacked blocks but most of them get mangled by Scratch 2 -> Scratch 3 conversion
        if (keyString === '\r') {
            // this probably belongs upstream
            return KEY_NAME.ENTER;
        }
        if (keyString === '\u001b') {
            return KEY_NAME.ESCAPE;
        }

        return keyString.toUpperCase();
    }

    /**
     * Keyboard DOM event handler.
     * @param data Data from DOM event.
     */
    postData (data: KeyboardEventData): void {
        if (!data.key) return;
        // tw: convert single letter keys to uppercase because of changes in _keyStringToScratchKey
        const scratchKeyCased = this._keyStringToScratchKey(data.key);
        const scratchKey = scratchKeyCased.length === 1 ? scratchKeyCased.toUpperCase() : scratchKeyCased;
        if (scratchKey === '') return;
        const index = this._keysPressed.indexOf(scratchKey);
        if (data.isDown) {
            // tw: track last pressed key
            this.lastKeyPressed = scratchKeyCased;
            this.runtime.emit('KEY_PRESSED', scratchKey);
            // If not already present, add to the list.
            if (index < 0) {
                this._keysPressed.push(scratchKey);
            }
        } else if (index > -1) {
            // If already present, remove from the list.
            this._keysPressed.splice(index, 1);
        }
        // Fix for https://github.com/LLK/scratch-vm/issues/2271
        if (Object.prototype.hasOwnProperty.call(data, 'keyCode')) {
            const keyCode = data.keyCode as number;
            if (this._numeralKeyCodesToStringKey.has(keyCode)) {
                const lastKeyOfSameCode = this._numeralKeyCodesToStringKey.get(keyCode) as string;
                if (lastKeyOfSameCode !== scratchKey) {
                    const indexToUnpress = this._keysPressed.indexOf(lastKeyOfSameCode);
                    if (indexToUnpress !== -1) {
                        this._keysPressed.splice(indexToUnpress, 1);
                    }
                }
            }
            this._numeralKeyCodesToStringKey.set(keyCode, scratchKey);
        }
    }

    /**
     * Get key down state for a specified key.
     * @param keyArg key argument.
     * @returns Is the specified key down?
     */
    getKeyIsDown (keyArg: unknown): boolean {
        if (keyArg === 'any') {
            return this._keysPressed.length > 0;
        }
        const scratchKey = this._keyArgToScratchKey(keyArg);
        this._usedKeys.add(scratchKey);
        return this._keysPressed.indexOf(scratchKey) > -1;
    }

    // tw: expose last pressed key
    getLastKeyPressed (): string {
        return this.lastKeyPressed;
    }

    /**
     * @param scratchKey Scratch key
     * @returns true if the project has used this key
     */
    hasUsedKey (scratchKey: string): boolean {
        return this._usedKeys.has(scratchKey);
    }
}

export default Keyboard;

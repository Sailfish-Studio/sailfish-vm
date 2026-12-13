import MathUtil from '../util/math-util.js';

/** Mouse DOM event data. */
interface MouseEventData {
    x?: number;
    y?: number;
    canvasWidth: number;
    canvasHeight: number;
    isDown?: boolean;
    button?: number;
    wasDragged?: boolean;
}

/** Minimal target surface used by the mouse io device. */
interface MouseTarget {
    drawableID?: number;
    draggable?: boolean;
}

/** Minimal renderer surface used by the mouse io device. */
interface MouseRenderer {
    pick (x: number, y: number): number | null;
}

/** Minimal runtime surface used by the mouse io device. */
interface MouseRuntime {
    renderer?: MouseRenderer | null;
    targets: MouseTarget[];
    stageWidth: number;
    stageHeight: number;
    runtimeOptions: {miscLimits?: boolean};
    startHats (opcode: string, matchFields: object | null, target: MouseTarget): unknown;
    getTargetForStage (): MouseTarget | null;
}

const roundToThreeDecimals = (number: number): number => Math.round(number * 1000) / 1000;

class Mouse {
    runtime: MouseRuntime;
    _clientX: number;
    _clientY: number;
    _scratchX: number;
    _scratchY: number;
    _buttons: Set<number>;
    usesRightClickDown: boolean;
    _isDown: boolean;

    constructor (runtime: MouseRuntime) {
        this._clientX = 0;
        this._clientY = 0;
        this._scratchX = 0;
        this._scratchY = 0;
        this._buttons = new Set();
        this.usesRightClickDown = false;
        this._isDown = false;
        /**
         * Reference to the owning Runtime.
         */
        this.runtime = runtime;
    }

    /**
     * Activate "event_whenthisspriteclicked" hats.
     * @param target target to trigger hats on.
     */
    _activateClickHats (target: MouseTarget): void {
        // Activate both "this sprite clicked" and "stage clicked"
        // They were separated into two opcodes for labeling,
        // but should act the same way.
        // Intentionally not checking isStage to make it work when sharing blocks.
        // @todo the blocks should be converted from one to another when shared
        this.runtime.startHats('event_whenthisspriteclicked',
            null, target);
        this.runtime.startHats('event_whenstageclicked',
            null, target);
    }

    /**
     * Find a target by XY location
     * @param x X position to be sent to the renderer.
     * @param y Y position to be sent to the renderer.
     * @returns the target at that location
     */
    _pickTarget (x: number, y: number): MouseTarget | null {
        if (this.runtime.renderer) {
            const drawableID = this.runtime.renderer.pick(x, y);
            for (let i = 0; i < this.runtime.targets.length; i++) {
                const target = this.runtime.targets[i] as MouseTarget;
                if (Object.prototype.hasOwnProperty.call(target, 'drawableID') &&
                    target.drawableID === drawableID) {
                    return target;
                }
            }
        }
        // Return the stage if no target was found
        return this.runtime.getTargetForStage();
    }

    /**
     * Mouse DOM event handler.
     * @param data Data from DOM event.
     */
    postData (data: MouseEventData): void {
        if (typeof data.x === 'number') {
            this._clientX = data.x;
            this._scratchX = MathUtil.clamp(
                this.runtime.stageWidth * ((data.x / data.canvasWidth) - 0.5),
                -(this.runtime.stageWidth / 2),
                (this.runtime.stageWidth / 2)
            );
        }
        if (typeof data.y === 'number') {
            this._clientY = data.y;
            this._scratchY = MathUtil.clamp(
                -this.runtime.stageHeight * ((data.y / data.canvasHeight) - 0.5),
                -(this.runtime.stageHeight / 2),
                (this.runtime.stageHeight / 2)
            );
        }
        if (typeof data.isDown !== 'undefined') {
            // If no button specified, default to left button for compatibility
            const button = typeof data.button === 'undefined' ? 0 : data.button;
            if (data.isDown) {
                this._buttons.add(button);
            } else {
                this._buttons.delete(button);
            }

            const previousDownState = this._isDown;
            this._isDown = data.isDown;

            // Do not trigger if down state has not changed
            if (previousDownState === this._isDown) return;

            // Never trigger click hats at the end of a drag
            if (data.wasDragged) return;

            // Do not activate click hats for clicks outside canvas bounds
            const x = data.x ?? 0;
            const y = data.y ?? 0;
            if (!(x > 0 && x < data.canvasWidth &&
                y > 0 && y < data.canvasHeight)) return;

            // target will not exist if project is still loading
            const target = this._pickTarget(x, y);
            if (target) {
                const isNewMouseDown = !previousDownState && this._isDown;
                const isNewMouseUp = previousDownState && !this._isDown;

                // Draggable targets start click hats on mouse up.
                // Non-draggable targets start click hats on mouse down.
                if (target.draggable && isNewMouseUp) {
                    this._activateClickHats(target);
                } else if (!target.draggable && isNewMouseDown) {
                    this._activateClickHats(target);
                }
            }
        }
    }

    /**
     * Get the X position of the mouse in client coordinates.
     * @returns Non-clamped X position of the mouse cursor.
     */
    getClientX (): number {
        return this._clientX;
    }

    /**
     * Get the Y position of the mouse in client coordinates.
     * @returns Non-clamped Y position of the mouse cursor.
     */
    getClientY (): number {
        return this._clientY;
    }

    /**
     * Get the X position of the mouse in scratch coordinates.
     * @returns Clamped and integer rounded X position of the mouse cursor.
     */
    getScratchX (): number {
        if (this.runtime.runtimeOptions.miscLimits) {
            return Math.round(this._scratchX);
        }
        return roundToThreeDecimals(this._scratchX);
    }

    /**
     * Get the Y position of the mouse in scratch coordinates.
     * @returns Clamped and integer rounded Y position of the mouse cursor.
     */
    getScratchY (): number {
        if (this.runtime.runtimeOptions.miscLimits) {
            return Math.round(this._scratchY);
        }
        return roundToThreeDecimals(this._scratchY);
    }

    /**
     * Get the down state of the mouse.
     * @returns Is the mouse down?
     */
    getIsDown (): boolean {
        return this._isDown;
    }

    /**
     * tw: Get the down state of a specific button of the mouse.
     * @param button The ID of the button. 0 = left, 1 = middle, 2 = right
     * @returns Is the mouse button down?
     */
    getButtonIsDown (button: number): boolean {
        if (button === 2) {
            this.usesRightClickDown = true;
        }
        return this._buttons.has(button);
    }
}

export default Mouse;

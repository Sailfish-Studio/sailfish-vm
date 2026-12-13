import type Runtime from '../engine/runtime.js';

/** Data from a DOM wheel event. */
interface MouseWheelData {
    deltaY: number;
}

class MouseWheel {
    runtime: Runtime;

    constructor (runtime: Runtime) {
        /**
         * Reference to the owning Runtime.
         */
        this.runtime = runtime;
    }

    /**
     * Mouse wheel DOM event handler.
     * @param data Data from DOM event.
     */
    postData (data: MouseWheelData): void {
        const matchFields: {KEY_OPTION?: string} = {};
        if (data.deltaY < 0) {
            matchFields.KEY_OPTION = 'up arrow';
        } else if (data.deltaY > 0) {
            matchFields.KEY_OPTION = 'down arrow';
        } else {
            return;
        }

        this.runtime.startHats('event_whenkeypressed', matchFields);
    }
}

export default MouseWheel;

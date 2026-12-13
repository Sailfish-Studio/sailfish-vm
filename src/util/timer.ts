/**
 * @fileoverview
 * A utility for accurately measuring time.
 * To use:
 * ---
 * var timer = new Timer();
 * timer.start();
 * ... pass some time ...
 * var timeDifference = timer.timeElapsed();
 * ---
 * Or, you can use the `time` function
 * to do some measurement yourself.
 */

/** Anything that can tell the current time in milliseconds. */
export interface NowObj {
    now (): number;
}

class Timer {
    startTime: number;
    nowObj: NowObj;

    constructor (nowObj: NowObj = Timer.nowObj) {
        /**
         * Used to store the start time of a timer action.
         * Updated when calling `timer.start`.
         */
        this.startTime = 0;

        /**
         * Used to pass custom logic for determining the value for "now",
         * which is sometimes useful for compatibility with Scratch 2
         */
        this.nowObj = nowObj;
    }

    /**
     * Disable use of self.performance for now as it results in lower performance
     * However, instancing it like below (caching the self.performance to a local variable) negates most of the issues.
     */
    static get USE_PERFORMANCE (): boolean {
        return false;
    }

    /**
     * Legacy object to allow for us to call now to get the old style date time (for backwards compatibility)
     * @deprecated This is only called via the nowObj.now() if no other means is possible...
     */
    static get legacyDateCode (): NowObj {
        return {
            now: function () {
                return new Date().getTime();
            }
        };
    }

    /**
     * Use this object to route all time functions through single access points.
     */
    static get nowObj (): NowObj {
        if (Timer.USE_PERFORMANCE && typeof self !== 'undefined' && self.performance && 'now' in self.performance) {
            return self.performance;
        } else if (typeof (Date as unknown as {now?: () => number}).now === 'function') {
            return Date;
        }
        return Timer.legacyDateCode;
    }

    /**
     * Return the currently known absolute time, in ms precision.
     * @returns ms elapsed since 1 January 1970 00:00:00 UTC.
     */
    time (): number {
        return this.nowObj.now();
    }

    /**
     * Start a timer for measuring elapsed time,
     * at the most accurate precision possible.
     */
    start (): void {
        this.startTime = this.nowObj.now();
    }

    timeElapsed (): number {
        return this.nowObj.now() - this.startTime;
    }

    /**
     * Call a handler function after a specified amount of time has elapsed.
     * @param handler - function to call after the timeout
     * @param timeout - number of milliseconds to delay before calling the handler
     * @returns the ID of the new timeout
     */
    setTimeout (handler: () => void, timeout: number): ReturnType<typeof setTimeout> {
        return global.setTimeout(handler, timeout);
    }

    /**
     * Clear a timeout from the pending timeout pool.
     * @param timeoutId - the ID returned by `setTimeout()`
     */
    clearTimeout (timeoutId: ReturnType<typeof setTimeout>): void {
        global.clearTimeout(timeoutId);
    }
}

export default Timer;

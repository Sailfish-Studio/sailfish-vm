/**
 * Thread status values, kept in a separate module so BlockUtility can use them
 * without importing Thread (Thread -> compiler -> ... -> BlockUtility is a cycle).
 * Thread still exposes the same values as static getters, so the public API is
 * unchanged.
 */
const ThreadStatus = {
    /** Thread is initialized or running normally. */
    RUNNING: 0,
    /** Thread is waiting on a promise and paused until it settles. */
    PROMISE_WAIT: 1,
    /** Thread is yielding. */
    YIELD: 2,
    /** Thread is yielding for a single tick. */
    YIELD_TICK: 3,
    /** Thread has finished. */
    DONE: 4
} as const;

export type ThreadStatus = (typeof ThreadStatus)[keyof typeof ThreadStatus];

export default ThreadStatus;
export const {
    RUNNING: STATUS_RUNNING,
    PROMISE_WAIT: STATUS_PROMISE_WAIT,
    YIELD: STATUS_YIELD,
    YIELD_TICK: STATUS_YIELD_TICK,
    DONE: STATUS_DONE
} = ThreadStatus;

/** Run a task, returning a promise for its result. */
type LimiterCallback = (...args: unknown[]) => Promise<unknown>;

type QueueEntry = [
    resolve: (value: unknown) => void,
    reject: (error: unknown) => void,
    args: unknown[]
];

class AsyncLimiter {
    callback: LimiterCallback;
    maxConcurrent: number;
    _current: number;
    _queue: QueueEntry[];

    constructor (callback: LimiterCallback, maxConcurrent: number) {
        this.callback = callback;
        this.maxConcurrent = maxConcurrent;
        this._current = 0;
        this._queue = [];
    }

    do (...args: unknown[]): Promise<unknown> {
        return new Promise((resolve, reject) => {
            this._queue.push([resolve, reject, args] as QueueEntry);
            this._startNext();
        });
    }

    _startNext (): void {
        if (this._current >= this.maxConcurrent || this._queue.length === 0) {
            return;
        }
        this._current++;
        const [resolve, reject, args] = this._queue.shift() as QueueEntry;
        this.callback.apply(null, args)
            .then(result => {
                resolve(result);
                this._current--;
                this._startNext();
            })
            .catch((error: unknown) => {
                reject(error);
                this._current--;
                this._startNext();
            });
    }
}

export default AsyncLimiter;

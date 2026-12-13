import Timer from '../util/timer.js';
import type Runtime from '../engine/runtime.js';

class Clock {
    runtime: Runtime;
    _projectTimer: Timer;
    _pausedTime: number | null;
    _paused: boolean;

    constructor (runtime: Runtime) {
        this._projectTimer = new Timer({now: () => runtime.currentMSecs ?? 0});
        this._projectTimer.start();
        this._pausedTime = null;
        this._paused = false;
        /**
         * Reference to the owning Runtime.
         */
        this.runtime = runtime;
    }

    projectTimer (): number {
        if (this._paused) {
            return (this._pausedTime ?? 0) / 1000;
        }
        return this._projectTimer.timeElapsed() / 1000;
    }

    pause (): void {
        this._paused = true;
        this._pausedTime = this._projectTimer.timeElapsed();
    }

    resume (): void {
        this._paused = false;
        const dt = this._projectTimer.timeElapsed() - (this._pausedTime ?? 0);
        this._projectTimer.startTime += dt;
    }

    resetProjectTimer (): void {
        this._projectTimer.start();
    }
}

export default Clock;

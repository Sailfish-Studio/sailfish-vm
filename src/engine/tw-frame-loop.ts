// Due to the existence of features such as interpolation and "0 FPS" being treated as "screen refresh rate",
// The VM loop logic has become much more complex

type AnimationFrameHandle = number | ReturnType<typeof setTimeout>;

// Use setTimeout to polyfill requestAnimationFrame in Node.js environments
const _requestAnimationFrame: (callback: () => void) => AnimationFrameHandle =
    typeof requestAnimationFrame === 'function' ?
        requestAnimationFrame :
        (f => setTimeout(f, 1000 / 60));
const _cancelAnimationFrame: (id: AnimationFrameHandle | undefined) => void =
    typeof requestAnimationFrame === 'function' ?
        (id => cancelAnimationFrame(id as number)) :
        (id => clearTimeout(id));

/** Minimal runtime surface used by the frame loop. */
interface FrameLoopRuntime {
    _step (): void;
    _renderInterpolatedPositions (): void;
    currentStepTime: number;
}

/** Handle for a running animation frame loop. */
interface AnimationFrameWrapper {
    cancel (): void;
}

const animationFrameWrapper = (callback: () => void): AnimationFrameWrapper => {
    let id: AnimationFrameHandle;
    const handle = (): void => {
        id = _requestAnimationFrame(handle);
        callback();
    };
    const cancel = (): void => _cancelAnimationFrame(id);
    id = _requestAnimationFrame(handle);
    return {
        cancel
    };
};

/**
 * We've found that having an empty requestAnimationFrame loop running in the background improves frame
 * pacing in many situations.
 *
 * Having an extra loop running increases CPU usage and battery usage even if it's not doing anything.
 * So, we only do this when the intended framerate is high enough that the user clearly wants smooth
 * motion, and only if the user is on a platform where we have evidence that this helps:
 *
 * Chrome on Windows: We think this is related to timer precision, where using rAF might be making Chrome
 * give us a more precise timer.
 * Chrome on Android. Chrome throttles frame production when it does not believe there is an animation
 * happening. setInterval does not count as an animation, but rAF does.
 *
 * @param framerate Intended framerate
 * @returns true if no-op animation frame loop should be used
 */
const shouldUseNoopAnimationFrame = (framerate: number): boolean =>
    framerate >= 30 && navigator.userAgent.includes('Chrome') && (
        navigator.userAgent.includes('Windows') ||
        navigator.userAgent.includes('Android')
    );

class FrameLoop {
    runtime: FrameLoopRuntime;
    running: boolean;
    framerate!: number;
    interpolation!: boolean;
    _stepInterval: ReturnType<typeof setInterval> | null;
    _interpolationAnimation: AnimationFrameWrapper | null;
    _stepAnimation: AnimationFrameWrapper | null;
    _noopAnimation: AnimationFrameWrapper | null;

    constructor (runtime: FrameLoopRuntime) {
        this.runtime = runtime;
        this.running = false;
        this.setFramerate(30);
        this.setInterpolation(false);

        this.stepCallback = this.stepCallback.bind(this);
        this.interpolationCallback = this.interpolationCallback.bind(this);

        this._stepInterval = null;
        this._interpolationAnimation = null;
        this._stepAnimation = null;
        this._noopAnimation = null;
    }

    setFramerate (fps: number): void {
        this.framerate = fps;
        this._restart();
    }

    setInterpolation (interpolation: boolean): void {
        this.interpolation = interpolation;
        this._restart();
    }

    stepCallback (): void {
        this.runtime._step();
    }

    interpolationCallback (): void {
        this.runtime._renderInterpolatedPositions();
    }

    noopCallback (): void {
        // intentional no-op, see shouldUseNoopAnimationFrame()
    }

    _restart (): void {
        if (this.running) {
            this.stop();
            this.start();
        }
    }

    start (): void {
        this.running = true;
        if (this.framerate === 0) {
            this._stepAnimation = animationFrameWrapper(this.stepCallback);
            this.runtime.currentStepTime = 1000 / 60;
        } else {
            // Interpolation should never be enabled when framerate === 0 as that's just redundant
            if (this.interpolation) {
                this._interpolationAnimation = animationFrameWrapper(this.interpolationCallback);
            } else if (shouldUseNoopAnimationFrame(this.framerate)) {
                this._noopAnimation = animationFrameWrapper(this.noopCallback);
            }
            this._stepInterval = setInterval(this.stepCallback, 1000 / this.framerate);
            this.runtime.currentStepTime = 1000 / this.framerate;
        }
    }

    stop (): void {
        this.running = false;
        if (this._stepInterval !== null) {
            clearInterval(this._stepInterval);
        }
        if (this._interpolationAnimation) {
            this._interpolationAnimation.cancel();
            this._interpolationAnimation = null;
        }
        if (this._stepAnimation) {
            this._stepAnimation.cancel();
            this._stepAnimation = null;
        }
        if (this._noopAnimation) {
            this._noopAnimation.cancel();
            this._noopAnimation = null;
        }
    }
}

export default FrameLoop;

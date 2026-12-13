import StageLayering from '../engine/stage-layering.js';

/** Frame request descriptor accepted by video providers. */
export interface VideoFrameInfo {
    dimensions?: number[];
    mirror?: boolean;
    format?: string;
    cacheTimeout?: number;
}

/** A video provider (camera implementation). */
export interface VideoProvider {
    enableVideo (): Promise<unknown>;
    disableVideo (): void;
    getFrame (info: {
        dimensions: number[];
        mirror: boolean;
        format: string;
        cacheTimeout: number;
    }): ArrayBuffer | HTMLCanvasElement | string | null;
    videoReady?: boolean;
}

/** Minimal renderer surface used by the video io device. */
interface VideoRenderer {
    createBitmapSkin (imageData: ImageData, scale: number): number;
    createDrawable (layer: string): number;
    updateDrawableSkinId (drawable: number, skinId: number): void;
    updateDrawableEffect (drawable: number, effect: string, value: number): void;
    updateDrawableVisible (drawable: number, visible: boolean): void;
    updateBitmapSkin (skinId: number, imageData: ImageData | ArrayBuffer | string | HTMLCanvasElement, scale: number): void;
    markSkinAsPrivate?: (skinId: number) => void;
    markDrawableAsNoninteractive?: (drawable: number) => void;
}

/** Minimal runtime surface used by the video io device. */
interface VideoRuntime {
    renderer?: VideoRenderer | null;
    currentStepTime: number;
    requestRedraw (): void;
}

class Video {
    runtime: VideoRuntime;
    provider: VideoProvider | null;
    mirror: boolean;
    _frameCacheTimeout: number;
    _skinId: number;
    _drawable: number;
    _ghost: number;
    _forceTransparentPreview: boolean;
    _renderPreviewFrame: (() => void) | null;
    _renderPreviewTimeout: ReturnType<typeof setTimeout> | undefined;

    constructor (runtime: VideoRuntime) {
        this.runtime = runtime;
        this.mirror = false;
        this._frameCacheTimeout = 16;
        this.provider = null;
        /**
         * Id representing a Scratch Renderer skin the video is rendered to for previewing.
         */
        this._skinId = -1;
        /**
         * Id for a drawable using the video's skin that will render as a video preview.
         */
        this._drawable = -1;
        /**
         * Store the last state of the video transparency ghost effect
         */
        this._ghost = 0;
        /**
         * Store a flag that allows the preview to be forced transparent.
         */
        this._forceTransparentPreview = false;
        this._renderPreviewFrame = null;
    }

    static get FORMAT_IMAGE_DATA (): string {
        return 'image-data';
    }

    static get FORMAT_CANVAS (): string {
        return 'canvas';
    }

    /**
     * Dimensions the video stream is analyzed at after its rendered to the sample canvas.
     */
    static get DIMENSIONS (): number[] {
        return [480, 360];
    }

    /**
     * Order preview drawable is inserted at in the renderer.
     */
    static get ORDER (): number {
        return 1;
    }

    /**
     * Set a video provider for this device. A default implementation of
     * a video provider can be found in the GUI's video-provider module.
     * @param provider - Video provider to use
     */
    setProvider (provider: VideoProvider): void {
        this.provider = provider;
    }

    /**
     * Request video be enabled. Sets up video, creates video skin and enables preview.
     * @returns resolves a promise to this IO device when video is ready.
     */
    enableVideo (): Promise<unknown> | null {
        if (!this.provider) return null;
        return this.provider.enableVideo().then(() => this._setupPreview());
    }

    /**
     * Disable video stream (turn video off)
     */
    disableVideo (): null | void {
        this._disablePreview();
        if (!this.provider) return null;
        this.provider.disableVideo();
    }

    /**
     * Return frame data from the video feed in a specified dimensions, format, and mirroring.
     * @param frameInfo A descriptor of the frame you would like to receive.
     * @returns Frame data in requested format, null when errors.
     */
    getFrame ({
        dimensions = Video.DIMENSIONS,
        mirror = this.mirror,
        format = Video.FORMAT_IMAGE_DATA,
        cacheTimeout = this._frameCacheTimeout
    }: VideoFrameInfo): ArrayBuffer | HTMLCanvasElement | string | null {
        if (this.provider) return this.provider.getFrame({dimensions, mirror, format, cacheTimeout});
        return null;
    }

    /**
     * Set the preview ghost effect
     * @param ghost from 0 (visible) to 100 (invisible) - ghost effect
     */
    setPreviewGhost (ghost: number): void {
        this._ghost = ghost;
        // Confirm that the default value has been changed to a valid id for the drawable
        if (this._drawable !== -1 && this.runtime.renderer) {
            this.runtime.renderer.updateDrawableEffect(
                this._drawable,
                'ghost',
                this._forceTransparentPreview ? 100 : ghost
            );
        }
    }

    _disablePreview (): void {
        if (this._skinId !== -1 && this.runtime.renderer) {
            this.runtime.renderer.updateBitmapSkin(this._skinId, new ImageData(...Video.DIMENSIONS as [number, number]), 1);
            this.runtime.renderer.updateDrawableVisible(this._drawable, false);
        }
        this._renderPreviewFrame = null;
    }

    _setupPreview (): void {
        const {renderer} = this.runtime;
        if (!renderer) return;

        if (this._skinId === -1 && this._drawable === -1) {
            this._skinId = renderer.createBitmapSkin(new ImageData(...Video.DIMENSIONS as [number, number]), 1);
            this._drawable = renderer.createDrawable(StageLayering.VIDEO_LAYER);
            renderer.updateDrawableSkinId(this._drawable, this._skinId);
            // TW: Video probably contains the user's face. This is private information.
            if (renderer.markSkinAsPrivate) {
                renderer.markSkinAsPrivate(this._skinId);
            }
            if (renderer.markDrawableAsNoninteractive) {
                renderer.markDrawableAsNoninteractive(this._drawable);
            }
        }

        // if we haven't already created and started a preview frame render loop, do so
        if (!this._renderPreviewFrame) {
            renderer.updateDrawableEffect(this._drawable, 'ghost', this._forceTransparentPreview ? 100 : this._ghost);
            renderer.updateDrawableVisible(this._drawable, true);

            this._renderPreviewFrame = () => {
                clearTimeout(this._renderPreviewTimeout);
                if (!this._renderPreviewFrame) {
                    return;
                }

                this._renderPreviewTimeout = setTimeout(this._renderPreviewFrame, this.runtime.currentStepTime);

                const imageData = this.getFrame({
                    format: Video.FORMAT_IMAGE_DATA,
                    cacheTimeout: this.runtime.currentStepTime
                });

                if (!imageData) {
                    renderer.updateBitmapSkin(this._skinId, new ImageData(...Video.DIMENSIONS as [number, number]), 1);
                    return;
                }

                renderer.updateBitmapSkin(this._skinId, imageData, 1);
                this.runtime.requestRedraw();
            };

            this._renderPreviewFrame();
        }
    }

    get videoReady (): boolean {
        if (this.provider) return Boolean(this.provider.videoReady);
        return false;
    }

    /**
     * Method implemented by all IO devices to allow external changes.
     * The only change available externally is hiding the preview, used e.g. to
     * prevent drawing the preview into project thumbnails.
     * @param data passed to this IO device.
     */
    postData ({forceTransparentPreview}: {forceTransparentPreview: boolean}): void {
        this._forceTransparentPreview = forceTransparentPreview;
        // Setting the ghost to the current value will pick up the forceTransparentPreview
        // flag and override the current ghost. The complexity is to prevent blocks
        // from overriding forceTransparentPreview
        this.setPreviewGhost(this._ghost);
    }
}

export default Video;

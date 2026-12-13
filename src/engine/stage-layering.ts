class StageLayering {
    static get BACKGROUND_LAYER (): string {
        return 'background';
    }

    static get VIDEO_LAYER (): string {
        return 'video';
    }

    static get PEN_LAYER (): string {
        return 'pen';
    }

    static get SPRITE_LAYER (): string {
        return 'sprite';
    }

    // Order of layer groups relative to each other,
    static get LAYER_GROUPS (): string[] {
        return [
            StageLayering.BACKGROUND_LAYER,
            StageLayering.VIDEO_LAYER,
            StageLayering.PEN_LAYER,
            StageLayering.SPRITE_LAYER
        ];
    }
}

export default StageLayering;

/** Delta object using regular JS object. */
export interface JSDelta {
    id?: string | null;
    spriteName?: string | null;
    targetId?: string | null;
    opcode?: string | null;
    value?: unknown;
    params?: unknown;
    mode?: string | null;
    sliderMin?: number | null;
    sliderMax?: number | null;
    isDiscrete?: boolean | null;
    x?: number | null;
    y?: number | null;
    width?: number | null;
    height?: number | null;
    visible?: boolean | null;
}

/** Delta object that is an immutable.js Map/OrderedMap. */
export interface ImmutableJSDelta {
    toJS (): JSDelta;
}

/** Delta object that might be JS object, immutable.js, or JS Map. */
export type ExternalDelta = JSDelta | ImmutableJSDelta | Map<string, unknown>;

/**
 * @param obj - value to check
 * @returns true if the value is neither undefined nor null
 */
const defined = (obj: unknown): boolean => typeof obj !== 'undefined' && obj !== null;

class MonitorRecord implements JSDelta {
    id: string | null;
    spriteName: string | null;
    targetId: string | null;
    opcode: string | null;
    value: unknown;
    params: unknown;
    mode: string;
    sliderMin: number;
    sliderMax: number;
    isDiscrete: boolean;
    x: number | null;
    y: number | null;
    width: number;
    height: number;
    visible: boolean;

    constructor (delta: JSDelta) {
        /** Block ID */
        this.id = delta.id ?? null;
        /** Present only if the monitor is sprite-specific, such as x position */
        this.spriteName = delta.spriteName ?? null;
        /** Present only if the monitor is sprite-specific, such as x position */
        this.targetId = delta.targetId ?? null;
        this.opcode = delta.opcode ?? null;
        this.value = delta.value ?? null;
        this.params = delta.params ?? null;
        this.mode = delta.mode ?? 'default';
        this.sliderMin = delta.sliderMin ?? 0;
        this.sliderMax = delta.sliderMax ?? 100;
        this.isDiscrete = delta.isDiscrete ?? true;
        /** (x: null, y: null) Indicates that the monitor should be auto-positioned */
        this.x = delta.x ?? null;
        /** (x: null, y: null) Indicates that the monitor should be auto-positioned */
        this.y = delta.y ?? null;
        this.width = delta.width ?? 0;
        this.height = delta.height ?? 0;
        this.visible = delta.visible ?? true;
    }

    /**
     * Exists for compatibility with code expecting an immutable.js Map
     * @param property - property name
     * @returns the property value, or null when unknown
     */
    get (property: string): unknown {
        switch (property) {
        case 'id': return this.id;
        case 'spriteName': return this.spriteName;
        case 'targetId': return this.targetId;
        case 'opcode': return this.opcode;
        case 'value': return this.value;
        case 'params': return this.params;
        case 'mode': return this.mode;
        case 'sliderMin': return this.sliderMin;
        case 'sliderMax': return this.sliderMax;
        case 'isDiscrete': return this.isDiscrete;
        case 'x': return this.x;
        case 'y': return this.y;
        case 'width': return this.width;
        case 'height': return this.height;
        case 'visible': return this.visible;
        }
        return null;
    }

    /**
     * @param delta - the delta to merge into this record
     * @returns true if modified
     */
    merge (delta: JSDelta): boolean {
        let didChange = false;

        if (defined(delta.id) && !Object.is(this.id, delta.id)) {
            this.id = delta.id ?? null;
            didChange = true;
        }

        if (defined(delta.spriteName) && !Object.is(this.spriteName, delta.spriteName)) {
            this.spriteName = delta.spriteName ?? null;
            didChange = true;
        }

        if (defined(delta.targetId) && !Object.is(this.targetId, delta.targetId)) {
            this.targetId = delta.targetId ?? null;
            didChange = true;
        }

        if (defined(delta.opcode) && !Object.is(this.opcode, delta.opcode)) {
            this.opcode = delta.opcode ?? null;
            didChange = true;
        }

        if (defined(delta.value) && !Object.is(this.value, delta.value)) {
            this.value = delta.value;
            didChange = true;
        }

        if (defined(delta.params) && !Object.is(this.params, delta.params)) {
            this.params = delta.params;
            didChange = true;
        }

        if (defined(delta.mode) && !Object.is(this.mode, delta.mode)) {
            this.mode = delta.mode ?? 'default';
            didChange = true;
        }

        if (defined(delta.sliderMin) && !Object.is(this.sliderMin, delta.sliderMin)) {
            this.sliderMin = delta.sliderMin ?? 0;
            didChange = true;
        }

        if (defined(delta.sliderMax) && !Object.is(this.sliderMax, delta.sliderMax)) {
            this.sliderMax = delta.sliderMax ?? 100;
            didChange = true;
        }

        if (defined(delta.isDiscrete) && !Object.is(this.isDiscrete, delta.isDiscrete)) {
            this.isDiscrete = delta.isDiscrete ?? true;
            didChange = true;
        }

        if (defined(delta.x) && !Object.is(this.x, delta.x)) {
            this.x = delta.x ?? null;
            didChange = true;
        }

        if (defined(delta.y) && !Object.is(this.y, delta.y)) {
            this.y = delta.y ?? null;
            didChange = true;
        }

        if (defined(delta.width) && !Object.is(this.width, delta.width)) {
            this.width = delta.width ?? 0;
            didChange = true;
        }

        if (defined(delta.height) && !Object.is(this.height, delta.height)) {
            this.height = delta.height ?? 0;
            didChange = true;
        }

        if (defined(delta.visible) && !Object.is(this.visible, delta.visible)) {
            this.visible = delta.visible ?? true;
            didChange = true;
        }

        return didChange;
    }

    /**
     * For compatibility, converts delta received from consumer to a plain JS delta for internal use.
     * @param obj - external delta
     * @returns plain JS delta
     */
    static externalDeltaToJS (obj: ExternalDelta): JSDelta {
        if (typeof (obj as ImmutableJSDelta).toJS === 'function') {
            return (obj as ImmutableJSDelta).toJS();
        }
        // Nothing in Scratch would pass a JS map into this, but some weird extensions do.
        if (obj instanceof Map) {
            return Object.fromEntries(Array.from(obj.entries())) as JSDelta;
        }
        return obj as JSDelta;
    }
}

export default MonitorRecord;

/* global SharedArrayBuffer */

/**
 * @fileoverview
 *
 * Sampler is the more accurate performance profiling tool. It's more meaningful than the legacy Profiler.
 *
 * It also revolved around one SharedArrayBuffer that stores a single integer. That integer represents the block being
 * executed and can be converted back to block ID / sprite ID via simple lookup later. This approach keeps the
 * performance impact of profiling extremely minimal and avoids structurally changing the generated JS enough that the
 * benchmark data becomes meaningless.
 *
 * To measure performance, a worker is running a high frequency loop checking the latest value from the
 * SharedArrayBuffer and counting how often it sees each number. Workers can use Atomics instead of setInterval/Timeout
 * to make a high frequency timer.
 *
 * This class only implements the tracking part. Implementors that want to collect data are responsible for spinning
 * up their worker with an appropriate frequency.
 */

/** A block location record. */
export interface SamplerLocation {
    blockId: string;
    spriteId: string;
}

/** Minimal runtime surface used by the sampler. */
interface SamplerRuntime {
    resetAllCaches (): void;
}

class Sampler {
    // Reserved values get negative location IDs.
    // Blocks get everything else.
    static IDLE = -1;
    static RUNTIME = -2;
    static RENDERER = -3;
    static WARP_TIMER = -4;

    static LEVEL_BASIC = 1;
    static LEVEL_COMMANDS = 2;

    runtime: SamplerRuntime;

    /**
     * The shared array buffer that store the current block. Stores 1 integer. Created lazily.
     */
    pc: Int32Array | null;

    /** General "runtime" vs "renderer" sampling. */
    enableBasic: boolean;

    /** Per-command sampling. Implies basic. */
    enableCommands: boolean;

    /** Maps location ID to what it represents. */
    locations: SamplerLocation[];

    /** Maps sprite ID -> block ID -> location ID. */
    blockLocations: Map<string, Map<string, number>>;

    constructor (runtime: SamplerRuntime) {
        this.runtime = runtime;
        this.pc = null;
        this.enableBasic = false;
        this.enableCommands = false;
        this.locations = [];
        this.blockLocations = new Map();
    }

    /**
     * Only checks sampling-time requirements. It doesn't check that a Worker will have required high-precision
     * wait APIs for doing a reasonable timer, or that performance.now() will be precise enough.
     * @returns whether the sampler is available in this environment.
     */
    isAvailable (): boolean {
        return typeof SharedArrayBuffer === 'function';
    }

    /**
     * Change enableness for newly-started scripts.
     * Do not call during a VM step. It must be called between.
     * @param level See LEVEL_* constants.
     */
    setEnabled (level: number): void {
        if (level > 0 && !this.isAvailable()) {
            throw new Error('Sampler is not available');
        }

        if (this.pc === null && level > 0) {
            this.pc = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
        }

        this.enableBasic = level >= Sampler.LEVEL_BASIC;
        this.enableCommands = level >= Sampler.LEVEL_COMMANDS;

        this.runtime.resetAllCaches();
    }

    /**
     * @param spriteId ID of the original target (not a clone) that owns the block.
     * @param blockId - block id.
     * @returns Location ID. Same block always gets the same ID.
     */
    blockToLocation (spriteId: string, blockId: string): number {
        let spriteLocations = this.blockLocations.get(spriteId);
        if (!spriteLocations) {
            spriteLocations = new Map();
            this.blockLocations.set(spriteId, spriteLocations);
        }

        let location = spriteLocations.get(blockId);
        if (typeof location === 'undefined') {
            this.locations.push({
                blockId,
                spriteId
            });
            location = this.locations.length - 1;
            spriteLocations.set(blockId, location);
        }
        return location;
    }

    /**
     * @param location - location id.
     * @returns the block/sprite pair represented by the location id.
     */
    locationToBlock (location: number): SamplerLocation {
        const result = this.locations[location];
        if (location < 0 || !result) {
            throw new Error('Tried to get block from a reserved location ID');
        }
        return result;
    }
}

export default Sampler;

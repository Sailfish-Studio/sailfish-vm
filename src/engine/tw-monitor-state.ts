import MonitorRecord from './monitor-record.js';
import type {JSDelta} from './monitor-record.js';

class MonitorState {
    map: Map<string, MonitorRecord>;
    dirty: boolean;

    constructor () {
        /** @type {Map<string, MonitorRecord>} */
        this.map = new Map();

        /** True if modified. */
        this.dirty = false;
    }

    /**
     * @param id - monitor id
     * @returns the monitor record, if present
     */
    get (id: string): MonitorRecord | undefined {
        return this.map.get(id);
    }

    /**
     * @param id - monitor id
     * @returns whether a monitor with this id exists
     */
    has (id: string): boolean {
        return this.map.has(id);
    }

    /**
     * Create or update.
     * @param id - monitor id
     * @param delta - monitor delta
     */
    set (id: string, delta: JSDelta | MonitorRecord): void {
        if (this.map.has(id)) {
            const oldRecord = this.map.get(id);
            if (oldRecord && oldRecord.merge(delta)) {
                this.dirty = true;
            }
        } else {
            this.map.set(id, delta instanceof MonitorRecord ? delta : new MonitorRecord(delta));
            this.dirty = true;
        }
    }

    /**
     * @param id - monitor id
     */
    delete (id: string): void {
        if (this.map.has(id)) {
            this.map.delete(id);
            this.dirty = true;
        }
    }

    /**
     * Removes monitors that do not satisfy callback.
     * @param callback Returns true to keep.
     */
    filter (callback: (record: MonitorRecord) => boolean): void {
        for (const id of Array.from(this.map.keys())) {
            const record = this.map.get(id);
            if (record && !callback(record)) {
                this.map.delete(id);
                this.dirty = true;
            }
        }
    }

    /**
     * @returns true if no monitors
     */
    empty (): boolean {
        return this.map.size === 0;
    }

    /**
     * @returns number of monitors
     */
    get size (): number {
        return this.map.size;
    }

    /**
     * @returns the monitor records
     */
    values (): MonitorRecord[] {
        return Array.from(this.map.values());
    }

    /**
     * For compatibility with immutable.js.
     * @returns the monitor records
     */
    valueSeq (): MonitorRecord[] {
        return this.values();
    }

    /**
     * You should not perform write operations on the clone.
     * @returns a shallow clone of this state
     */
    shallowClone (): MonitorState {
        const result = new MonitorState();
        result.map = this.map;
        return result;
    }
}

export default MonitorState;

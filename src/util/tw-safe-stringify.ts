/**
 * @returns a JSON.stringify replacer that replaces circular references with placeholders.
 */
const circularReplacer = (): ((key: string, value: unknown) => unknown) => {
    const seen = new WeakSet<object>();
    return (_key, value) => {
        if (typeof value === 'object' && value !== null) {
            if (seen.has(value)) {
                return Array.isArray(value) ? '[...]' : '{...}';
            }
            seen.add(value);
        }
        return value;
    };
};

/**
 * Safely stringify, properly handling circular relations and -0.
 * @param input Any value
 * @returns A stringified version of the input.
 */
const safeStringify = (input: unknown): string => {
    if (typeof input === 'object' && input !== null) {
        return JSON.stringify(input, circularReplacer());
    }
    // -0 stringifies as "0" by default.
    if (Object.is(input, -0)) {
        return '-0';
    }
    return `${String(input)}`;
};

export default safeStringify;

/**
 * Indicate the scope for a reporter's value.
 */
const ReporterScope = {
    /** This reporter's value is global and does not depend on context. */
    GLOBAL: 'global',
    /**
     * This reporter's value is specific to a particular target/sprite.
     * Another target may have a different value or may not even have a value.
     */
    TARGET: 'target'
} as const;

export type ReporterScope = (typeof ReporterScope)[keyof typeof ReporterScope];

export default ReporterScope;

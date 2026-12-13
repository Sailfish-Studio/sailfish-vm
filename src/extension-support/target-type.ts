/**
 * Default types of Target supported by the VM.
 */
const TargetType = {
    /** Rendered target which can move, change costumes, etc. */
    SPRITE: 'sprite',
    /** Rendered target which cannot move but can change backdrops. */
    STAGE: 'stage'
} as const;

export type TargetType = (typeof TargetType)[keyof typeof TargetType];

export default TargetType;

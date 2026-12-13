/**
 * @fileoverview
 * General ScratchX-related utilities used in multiple places.
 * Changing these functions may break projects.
 */

/**
 * @param scratchXName - the ScratchX extension name
 * @returns a Scratch 3 style extension id
 */
const generateExtensionId = (scratchXName: string): string => {
    const sanitizedName = scratchXName.replace(/[^a-z0-9]/gi, '').toLowerCase();
    return `sbx${sanitizedName}`;
};

/**
 * @param i 0-indexed index of argument in list
 * @returns Scratch 3 argument name
 */
const argumentIndexToId = (i: number): string => i.toString();

export {generateExtensionId, argumentIndexToId};
export default {
    generateExtensionId,
    argumentIndexToId
};

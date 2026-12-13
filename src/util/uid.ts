/**
 * @fileoverview UID generator, from Blockly.
 */

/**
 * Legal characters for the unique ID.
 * Should be all on a US keyboard. No XML special characters or control codes.
 * Removed $ due to issue 251.
 */
const soup = '!#%()*+,-./:;=?@[]^_`{|}~' +
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generate a unique ID, from Blockly. This should be globally unique.
 * 87 characters ^ 20 length > 128 bits (better than a UUID).
 * @returns a globally unique ID string.
 */
const uid = function (): string {
    const length = 20;
    const soupLength = soup.length;
    const id: string[] = [];
    for (let i = 0; i < length; i++) {
        id[i] = soup.charAt(Math.random() * soupLength);
    }
    return id.join('');
};

export default uid;

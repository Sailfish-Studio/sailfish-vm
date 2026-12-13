/**
 * Base64 helpers shared by asset and project serialization code.
 * Uses the platform `atob`/`btoa` globals (Node.js 16+ and every modern browser).
 */
class Base64Util {
    /**
     * Convert a base64 encoded string to a Uint8Array.
     * @param base64 - a base64 encoded string.
     * @returns the decoded bytes.
     */
    static base64ToUint8Array (base64: string): Uint8Array {
        const binaryString = atob(base64);
        const len = binaryString.length;
        const array = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            array[i] = binaryString.charCodeAt(i);
        }
        return array;
    }

    /**
     * Convert a Uint8Array to a base64 encoded string.
     * @param array - the bytes to convert.
     * @returns the base64 encoded string.
     */
    static uint8ArrayToBase64 (array: Uint8Array | Array<number>): string {
        let binary = '';
        const len = array.length;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(array[i] as number);
        }
        return btoa(binary);
    }

    /**
     * Convert an array buffer to a base64 encoded string.
     * @param buffer - an array buffer to convert.
     * @returns the base64 encoded string.
     */
    static arrayBufferToBase64 (buffer: ArrayBufferLike): string {
        return Base64Util.uint8ArrayToBase64(new Uint8Array(buffer));
    }
}

export default Base64Util;

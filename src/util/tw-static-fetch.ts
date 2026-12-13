/**
 * @fileoverview
 * The new URL() and fetch() provided by the browser tend to buckle when dealing with URLs that are
 * tens of megabytes in length, which can be common when working with data: URLs in extensions.
 *
 * To help avoid that, this file can "statically" parse some data: URLs without going through
 * unreliable browser APIs.
 */

import Base64Util from './base64-util.js';

/**
 * @param url - the URL to try to handle statically
 * @returns a Response for simple base64 data: URLs, or null
 */
const staticFetch = (url: string): Response | null => {
    try {
        const simpleDataUrlMatch = url.match(/^data:([/-\w\d]*);base64,/i);
        if (simpleDataUrlMatch) {
            const contentType = (simpleDataUrlMatch[1] as string).toLowerCase();
            const base64 = url.substring(simpleDataUrlMatch[0].length);
            const decoded = Base64Util.base64ToUint8Array(base64);
            return new Response(decoded.buffer as ArrayBuffer, {
                headers: {
                    'content-type': contentType,
                    'content-length': String(decoded.byteLength)
                }
            });
        }
    } catch (e) {
        // not robust enough yet to care about these errors
    }
    return null;
};

export default staticFetch;

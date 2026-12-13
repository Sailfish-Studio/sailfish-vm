import log from './log.js';

/**
 * Escape a string to be safe to use in XML content.
 * CC-BY-SA: hgoebl
 * https://stackoverflow.com/questions/7918868/how-to-escape-xml-entities-in-javascript
 * @param unsafe Unsafe string.
 * @returns XML-escaped string, for use within an XML tag.
 */
const xmlEscape = function (unsafe: string | string[]): string {
    let value: string | string[] = unsafe;
    if (typeof value !== 'string') {
        if (Array.isArray(value)) {
            // This happens when we have hacked blocks from 2.0
            // See #1030
            value = String(value);
        } else {
            log.error('Unexpected input recieved in replaceUnsafeChars');
            return value as string;
        }
    }
    return value.replace(/[<>&'"]/g, c => {
        switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
        default: return c;
        }
    });
};

export default xmlEscape;

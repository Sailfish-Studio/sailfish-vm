// Minimal ambient declarations for untyped runtime dependencies.

declare module 'decode-html' {
    const decodeHtml: (html: string) => string;
    export default decodeHtml;
}

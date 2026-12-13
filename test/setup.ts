// Loaded by vitest before every test file.
//
// The VM loads extension assets with relative URLs (for example the music
// extension's mp3 samples). Those URLs only make sense in a browser: Node's
// `fetch` rejects them. Resolve relative URLs against the repository root so the
// asset loader can be exercised in tests.
import fs from 'node:fs';
import path from 'node:path';

const originalFetch = globalThis.fetch.bind(globalThis);

const toUrlString = (input: string | URL | Request): string => {
    if (typeof input === 'string') return input;
    if (input instanceof URL) return input.href;
    return input.url;
};

globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = toUrlString(input);
    if (url.startsWith('/') || url.startsWith('./')) {
        const file = path.resolve(process.cwd(), url.replace(/^\/+/, ''));
        if (fs.existsSync(file) && fs.statSync(file).isFile()) {
            return Promise.resolve(new Response(fs.readFileSync(file)));
        }
    }
    return originalFetch(input as RequestInfo, init);
};

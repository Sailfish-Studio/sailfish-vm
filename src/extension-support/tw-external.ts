/**
 * @param url - URL to validate
 * @returns nothing if the URL is supported
 * @throws if the URL is unsupported
 */
const checkURL = (url: string): void => {
    // URL might be a very long data: URL, so try to avoid fully parsing it if we can.
    // The notable requirement here is that the URL must be an absolute URL, not something
    // relative to where the extension is loaded from or where the extension is running.
    if (
        !url.startsWith('http:') &&
        !url.startsWith('https:') &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:')
    ) {
        throw new Error(`Unsupported URL: ${url}`);
    }
};

/** The extension external API. */
export interface ExternalAPI {
    importModule<T = unknown> (url: string): Promise<T>;
    fetch (url: string): Promise<Response>;
    dataURL (url: string): Promise<string>;
    blob (url: string): Promise<Blob>;
    evalAndReturn<T = unknown> (url: string, returnExpression: string): Promise<T>;
}

const external: ExternalAPI = {
    /**
     * @param url - module URL
     * @returns a promise for the imported module
     */
    importModule: <T = unknown>(url: string): Promise<T> => {
        checkURL(url);
        // Need to specify webpackIgnore so that webpack compiles this directly to a call to import()
        // instead of trying making it try to use the webpack import system.
        return import(/* webpackIgnore: true */ url) as Promise<T>;
    },

    /**
     * @param url - URL to fetch
     * @returns a promise for the response
     */
    fetch: async (url: string): Promise<Response> => {
        checkURL(url);
        const res = await fetch(url);
        if (!res.ok) {
            throw new Error(`HTTP ${res.status} fetching ${url}`);
        }
        return res;
    },

    /**
     * @param url - URL to fetch as a data URL
     * @returns a promise for the data URL string
     */
    dataURL: async (url: string): Promise<string> => {
        const res = await external.fetch(url);
        const blob = await res.blob();
        return new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result as string);
            fr.onerror = () => reject(fr.error);
            fr.readAsDataURL(blob);
        });
    },

    /**
     * @param url - URL to fetch as a blob
     * @returns a promise for the blob
     */
    blob: async (url: string): Promise<Blob> => {
        const res = await external.fetch(url);
        return res.blob();
    },

    /**
     * @param url - URL of script to evaluate
     * @param returnExpression - expression to return
     * @returns the evaluated result
     */
    evalAndReturn: async <T = unknown>(url: string, returnExpression: string): Promise<T> => {
        const res = await external.fetch(url);
        const text = await res.text();
        const js = `${text}\nreturn ${returnExpression};`;
        const fn = new Function(js);
        return fn() as T;
    }
};

export default external;

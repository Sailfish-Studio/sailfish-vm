/**
 * @fileoverview
 * Many ScratchX extensions require jQuery to do things like loading scripts and making requests.
 * The real jQuery is pretty large and we'd rather not bring in everything, so this file reimplements
 * small stubs of a few jQuery methods.
 * It's just supposed to be enough to make existing ScratchX extensions work, nothing more.
 */

import log from '../util/log.js';

/** Options accepted by the jQuery.ajax stub. */
interface AjaxOptions {
    url?: string;
    data?: Record<string, unknown>;
    success?: (result: unknown) => void;
    error?: (error: unknown) => void;
    dataType?: string;
    jsonp?: string;
    headers?: HeadersInit;
    [key: string]: unknown;
}

/** The subset of jQuery implemented by this shim. */
export interface JQueryShim {
    (): never;
    getScript (src: string, callback?: (result?: unknown) => void): void;
    ajax (arg1: string | AjaxOptions, arg2?: AjaxOptions): Promise<void>;
}

const jQuery = (() => {
    throw new Error('Not implemented');
}) as JQueryShim;

jQuery.getScript = (src: string, callback?: (result?: unknown) => void): void => {
    const script = document.createElement('script');
    script.src = src;
    if (callback) {
        // We don't implement callback arguments.
        script.onload = () => callback();
    }
    document.body.appendChild(script);
};

/**
 * @param obj - object to convert to query parameters
 * @returns the query parameters
 */
const objectToQueryString = (obj: Record<string, unknown> | undefined): URLSearchParams => {
    const params = new URLSearchParams();
    if (obj) {
        for (const key of Object.keys(obj)) {
            params.set(key, String(obj[key]));
        }
    }
    return params;
};

let jsonpCallback = 0;

jQuery.ajax = async (arg1: string | AjaxOptions, arg2?: AjaxOptions): Promise<void> => {
    let options: AjaxOptions = {};

    if (arg1 && arg2) {
        options = arg2;
        options.url = arg1 as string;
    } else if (arg1) {
        options = arg1 as AjaxOptions;
    }

    const urlParameters = objectToQueryString(options.data);
    const getFinalURL = (): string => {
        const query = urlParameters.toString();
        let url = options.url ?? '';
        if (query) {
            url += `?${query}`;
        }
        // Forcibly upgrade all HTTP requests to HTTPS so that they don't error on HTTPS sites
        // All the extensions we care about work fine with this
        if (url.startsWith('http://')) {
            url = url.replace('http://', 'https://');
        }
        return url;
    };

    const successCallback = (result: unknown): void => {
        if (options.success) {
            options.success(result);
        }
    };
    const errorCallback = (error: unknown): void => {
        log.error(error);
        if (options.error) {
            // The error object we provide here might not match what jQuery provides but it's enough to
            // prevent extensions from throwing errors trying to access properties.
            options.error(error);
        }
    };

    try {
        if (options.dataType === 'jsonp') {
            const callbackName = `_jsonp_callback${jsonpCallback++}`;
            (globalThis as Record<string, unknown>)[callbackName] = (data: unknown): void => {
                delete (globalThis as Record<string, unknown>)[callbackName];
                successCallback(data);
            };

            const callbackParameterName = options.jsonp || 'callback';
            urlParameters.set(callbackParameterName, callbackName);

            jQuery.getScript(getFinalURL());
            return;
        }

        if (options.dataType === 'script') {
            jQuery.getScript(getFinalURL(), successCallback);
            return;
        }

        const res = await fetch(getFinalURL(), {
            headers: options.headers
        });
        // dataType defaults to "Intelligent Guess (xml, json, script, or html)"
        // It happens that all the ScratchX extensions we care about either set dataType to "json" or
        // leave it blank and implicitly request JSON, so this works good enough for now.
        successCallback(await res.json());
    } catch (e) {
        errorCallback(e);
    }
};

export default jQuery;

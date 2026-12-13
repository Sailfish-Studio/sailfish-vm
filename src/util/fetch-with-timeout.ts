/** Fetch function signature compatible with the global fetch. */
export type FetchFunction = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

let myFetch: FetchFunction = global.fetch;

/**
 * Tell `fetchWithTimeout` to use a specific `fetch` function.
 * By default, `fetchWithTimeout` will use the global `fetch` function.
 * If there is no global `fetch`, then `fetchWithTimeout` will fail unless provided with an alternative.
 * @param newFetch The new `fetch` function to use within fetchWithTimeout.
 */
const setFetch = (newFetch: FetchFunction): void => {
    myFetch = newFetch;
};

/**
 * Fetch a remote resource like `fetch` does, but with a time limit.
 * @param resource Remote resource to fetch.
 * @param init An options object containing any custom settings that you want to apply to the request.
 * @param timeout The amount of time before the request is canceled, in milliseconds
 * @returns The response from the server.
 */
const fetchWithTimeout = (
    resource: Request | string,
    init: RequestInit | undefined,
    timeout: number
): Promise<Response> => {
    let timeoutID: ReturnType<typeof setTimeout> | null = null;
    // Not supported in Safari <11
    const controller = window.AbortController ? new window.AbortController() : null;
    const signal = controller ? controller.signal : null;
    // The fetch call races a timer.
    return Promise.race([
        myFetch(resource, Object.assign({signal}, init)).then(response => {
            if (timeoutID !== null) clearTimeout(timeoutID);
            return response;
        }, (error: unknown) => {
            if (timeoutID !== null) clearTimeout(timeoutID);
            throw error;
        }),
        new Promise<Response>((_resolve, reject) => {
            timeoutID = setTimeout(() => {
                if (controller) controller.abort();
                reject(new Error(`Fetch timed out after ${timeout} ms`));
            }, timeout);
        })
    ]);
};

export default {
    fetchWithTimeout,
    setFetch
};

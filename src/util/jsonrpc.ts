/** A JSON-RPC request message. */
export interface JSONRPCRequest {
    jsonrpc: '2.0';
    method: string;
    params: object;
    id?: number;
}

/** A JSON-RPC response message. */
export interface JSONRPCResponse {
    jsonrpc: '2.0';
    id: number | null;
    result?: unknown;
    error?: unknown;
}

interface OpenRequest {
    resolve: (value: unknown) => void;
    reject: (error: unknown) => void;
}

class JSONRPC {
    _requestID: number;
    _openRequests: Record<number, OpenRequest>;

    constructor () {
        this._requestID = 0;
        this._openRequests = {};
    }

    /**
     * Make an RPC request and retrieve the result.
     * @param method - the remote method to call.
     * @param params - the parameters to pass to the remote method.
     * @returns a promise for the result of the call.
     */
    sendRemoteRequest (method: string, params: object): Promise<unknown> {
        const requestID = this._requestID++;

        const promise = new Promise<unknown>((resolve, reject) => {
            this._openRequests[requestID] = {resolve, reject};
        });

        this._sendRequest(method, params, requestID);

        return promise;
    }

    /**
     * Make an RPC notification with no expectation of a result or callback.
     * @param method - the remote method to call.
     * @param params - the parameters to pass to the remote method.
     */
    sendRemoteNotification (method: string, params: object): void {
        this._sendRequest(method, params);
    }

    /**
     * Handle an RPC request from remote, should return a result or Promise for result, if appropriate.
     * @param method - the method requested by the remote caller.
     * @param params - the parameters sent with the remote caller's request.
     */
    didReceiveCall (method: string, params: object): unknown {
        void method;
        void params;
        throw new Error('Must override didReceiveCall');
    }

    /**
     * @param message - the message object to send
     */
    _sendMessage (message: JSONRPCRequest | JSONRPCResponse): void {
        void message;
        throw new Error('Must override _sendMessage');
    }

    _sendRequest (method: string, params: object, id?: number | null): void {
        const request: JSONRPCRequest = {
            jsonrpc: '2.0',
            method,
            params
        };

        if (id !== null && typeof id !== 'undefined') {
            request.id = id;
        }

        this._sendMessage(request);
    }

    _handleMessage (json: JSONRPCRequest | JSONRPCResponse): void {
        if (json.jsonrpc !== '2.0') {
            throw new Error(`Bad or missing JSON-RPC version in message: ${JSON.stringify(json)}`);
        }
        if ('method' in json) {
            this._handleRequest(json);
        } else {
            this._handleResponse(json);
        }
    }

    _sendResponse (id: number | null, result?: unknown, error?: unknown): void {
        const response: JSONRPCResponse = {
            jsonrpc: '2.0',
            id
        };
        if (error) {
            response.error = error;
        } else {
            response.result = result || null;
        }
        this._sendMessage(response);
    }

    _handleResponse (json: JSONRPCResponse): void {
        const {result, error, id} = json;
        const requestId = id as number;
        const openRequest = this._openRequests[requestId];
        delete this._openRequests[requestId];
        if (openRequest) {
            if (error) {
                openRequest.reject(error);
            } else {
                openRequest.resolve(result);
            }
        }
    }

    _handleRequest (json: JSONRPCRequest): void {
        const {method, params, id} = json;
        const rawResult = this.didReceiveCall(method, params);
        if (id !== null && typeof id !== 'undefined') {
            Promise.resolve(rawResult).then(
                result => {
                    this._sendResponse(id, result);
                },
                (error: unknown) => {
                    this._sendResponse(id, null, error);
                }
            );
        }
    }
}

export default JSONRPC;

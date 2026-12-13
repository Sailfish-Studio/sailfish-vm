import log from '../util/log.js';

/** A message to the dispatch system representing a service method call. */
export interface DispatchCallMessage {
    /** send a response message with this response ID. */
    responseId?: number;
    /** the name of the service to be called. */
    service?: string;
    /** the name of the method to be called. */
    method?: string;
    /** the arguments to be passed to the method. */
    args?: unknown[];
}

/** A message to the dispatch system representing the results of a call. */
export interface DispatchResponseMessage {
    /** a copy of the response ID from the call which generated this response. */
    responseId?: number;
    /** if this is truthy, then it contains results from a failed call. */
    error?: unknown;
    /** if error is not truthy, then this contains the return value of the call (if any). */
    result?: unknown;
}

/** Any message to the dispatch system. */
export type DispatchMessage = DispatchCallMessage & DispatchResponseMessage;

/** Anything that can receive posted dispatch messages. */
export interface DispatchProvider {
    postMessage (message: object, transfer?: Transferable[]): void;
    isRemote?: boolean;
    [key: string]: unknown;
}

/** The result of looking up a service provider. */
export interface ServiceProvider {
    provider?: DispatchProvider;
    isRemote: boolean;
}

/** A paired resolve/reject for a pending remote call. */
type CallbackPair = [(value: unknown) => void, (error: unknown) => void];

/**
 * The SharedDispatch class is responsible for dispatch features shared by
 * {@link CentralDispatch} and {@link WorkerDispatch}.
 */
class SharedDispatch {
    /** Callback registrations for promises waiting for a response from a remote service. */
    callbacks: Array<CallbackPair | undefined>;

    /** The next response ID to be used. */
    nextResponseId: number;

    constructor () {
        this.callbacks = [];
        this.nextResponseId = 0;
    }

    /**
     * Call a particular method on a particular service, regardless of whether that service is provided locally or on
     * a worker.
     * @param service - the name of the service.
     * @param method - the name of the method.
     * @param args - the arguments to be copied to the method, if any.
     * @returns a promise for the return value of the service method.
     */
    call (service: string, method: string, ...args: unknown[]): Promise<unknown> {
        return this.transferCall(service, method, null, ...args);
    }

    /**
     * Like {@link call}, but allow some arguments to be transferred instead of copied.
     * @param service - the name of the service.
     * @param method - the name of the method.
     * @param transfer - objects to be transferred instead of copied.
     * @param args - the arguments to be copied to the method, if any.
     * @returns a promise for the return value of the service method.
     */
    transferCall (
        service: string,
        method: string,
        transfer: Transferable[] | null,
        ...args: unknown[]
    ): Promise<unknown> {
        try {
            const {provider, isRemote} = this._getServiceProvider(service);
            if (provider) {
                if (isRemote) {
                    return this._remoteTransferCall(provider, service, method, transfer, ...args);
                }

                // TODO: verify correct `this` after switching from apply to spread
                const serviceMethod = provider[method] as (...methodArgs: unknown[]) => unknown;
                const result = serviceMethod.apply(provider, args);
                return Promise.resolve(result);
            }
            return Promise.reject(new Error(`Service not found: ${service}`));
        } catch (e) {
            return Promise.reject(e);
        }
    }

    /**
     * Check if a particular service lives on another worker.
     * @param service - the service to check.
     * @returns true if the service is remote (calls must cross a Worker boundary), false otherwise.
     */
    _isRemoteService (service: string): boolean {
        return this._getServiceProvider(service).isRemote;
    }

    /**
     * Like {@link call}, but force the call to be posted through a particular communication channel.
     * @param provider - send the call through this object's `postMessage` function.
     * @param service - the name of the service.
     * @param method - the name of the method.
     * @param args - the arguments to be copied to the method, if any.
     * @returns a promise for the return value of the service method.
     */
    _remoteCall (
        provider: DispatchProvider,
        service: string,
        method: string,
        ...args: unknown[]
    ): Promise<unknown> {
        return this._remoteTransferCall(provider, service, method, null, ...args);
    }

    /**
     * Like {@link transferCall}, but force the call to be posted through a particular communication channel.
     * @param provider - send the call through this object's `postMessage` function.
     * @param service - the name of the service.
     * @param method - the name of the method.
     * @param transfer - objects to be transferred instead of copied.
     * @param args - the arguments to be copied to the method, if any.
     * @returns a promise for the return value of the service method.
     */
    _remoteTransferCall (
        provider: DispatchProvider,
        service: string,
        method: string,
        transfer: Transferable[] | null,
        ...args: unknown[]
    ): Promise<unknown> {
        return new Promise((resolve, reject) => {
            const responseId = this._storeCallbacks(resolve, reject);

            /** @TODO: remove this hack! this is just here so we don't try to send `util` to a worker */
            // tw: upstream's logic is broken
            // Args is actually a 3 length list of [args, util, real block info]
            // We only want to send args. The others will throw errors when they try to be cloned
            const lastArg = args[args.length - 1] as {func?: unknown} | undefined;
            if ((args.length > 0) && lastArg && typeof lastArg.func === 'function') {
                args.pop();
                args.pop();
            }

            if (transfer) {
                provider.postMessage({service, method, responseId, args}, transfer);
            } else {
                provider.postMessage({service, method, responseId, args});
            }
        });
    }

    /**
     * Store callback functions pending a response message.
     * @param resolve - function to call if the service method returns.
     * @param reject - function to call if the service method throws.
     * @returns a unique response ID for this set of callbacks.
     */
    _storeCallbacks (
        resolve: (value: unknown) => void,
        reject: (error: unknown) => void
    ): number {
        const responseId = this.nextResponseId++;
        this.callbacks[responseId] = [resolve, reject];
        return responseId;
    }

    /**
     * Deliver call response from a worker.
     * @param responseId - the response ID of the callback set to call.
     * @param message - the message containing the response value(s).
     */
    _deliverResponse (responseId: number, message: DispatchResponseMessage): void {
        try {
            const callbacks = this.callbacks[responseId];
            delete this.callbacks[responseId];
            if (!callbacks) return;
            const [resolve, reject] = callbacks;
            if (message.error) {
                reject(message.error);
            } else {
                resolve(message.result);
            }
        } catch (e) {
            log.error(`Dispatch callback failed: ${e}`);
        }
    }

    /**
     * Handle a message event received from a connected worker.
     * @param worker - the worker which sent the message, or the global object if running in a worker.
     * @param event - the message event to be handled.
     */
    _onMessage (worker: DispatchProvider, event: {data: DispatchMessage}): void {
        const message = event.data;
        message.args = message.args || [];
        let promise: Promise<unknown> | undefined;
        if (message.service) {
            if (message.service === 'dispatch') {
                promise = this._onDispatchMessage(worker, message);
            } else {
                promise = this.call(message.service, message.method as string, ...message.args);
            }
        } else if (typeof message.responseId === 'undefined') {
            log.error(`Dispatch caught malformed message from a worker: ${JSON.stringify(event)}`);
        } else {
            this._deliverResponse(message.responseId, message);
        }
        if (promise) {
            if (typeof message.responseId === 'undefined') {
                log.error(`Dispatch message missing required response ID: ${JSON.stringify(event)}`);
            } else {
                promise.then(
                    result => worker.postMessage({responseId: message.responseId, result}),
                    (error: unknown) => worker.postMessage({responseId: message.responseId, error: `${String(error)}`})
                );
            }
        }
    }

    /**
     * Fetch the service provider object for a particular service name.
     * @param service - the name of the service to look up
     * @returns the means to contact the service, if found
     */
    _getServiceProvider (service: string): ServiceProvider {
        throw new Error(`Could not get provider for ${service}: _getServiceProvider not implemented`);
    }

    /**
     * Handle a call message sent to the dispatch service itself
     * @param worker - the worker which sent the message.
     * @param message - the message to be handled.
     * @returns a promise for the results of this operation, if appropriate
     */
    _onDispatchMessage (worker: DispatchProvider, message: DispatchCallMessage): Promise<unknown> | undefined {
        void worker;
        throw new Error(`Unimplemented dispatch message handler cannot handle ${message.method} method`);
    }
}

export default SharedDispatch;

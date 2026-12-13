import SharedDispatch from './shared-dispatch.js';
import type {DispatchCallMessage, DispatchProvider, ServiceProvider} from './shared-dispatch.js';

import log from '../util/log.js';
import extensionWorkerContext from '../extension-support/tw-extension-worker-context.js';
const {centralDispatchService} = extensionWorkerContext;

/**
 * This class provides a Worker with the means to participate in the message dispatch system managed by CentralDispatch.
 * @see {CentralDispatch}
 */
class WorkerDispatch extends SharedDispatch {
    /** Map of service name to local service provider. */
    services: Record<string, unknown>;

    /** Resolved when we have successfully connected to central dispatch. */
    _connectionPromise: Promise<void>;

    /** Resolve function for {@link _connectionPromise}. */
    _onConnect!: () => void;

    constructor () {
        super();

        this._connectionPromise = new Promise<void>(resolve => {
            this._onConnect = resolve;
        });

        this.services = {};

        this._onMessage = this._onMessage.bind(this, centralDispatchService as unknown as DispatchProvider) as unknown as typeof this._onMessage;
        if (typeof self !== 'undefined') {
            self.onmessage = this._onMessage as unknown as (event: {data: unknown}) => void;
        }
    }

    /**
     * @returns a promise which will resolve upon connection to central dispatch.
     */
    get waitForConnection (): Promise<void> {
        return this._connectionPromise;
    }

    /**
     * Set a local object as the global provider of the specified service.
     * @param service - a globally unique string identifying this service.
     * @param provider - a local object which provides this service.
     * @returns a promise which will resolve once the service is registered.
     */
    setService (service: string, provider: object): Promise<unknown> {
        if (Object.prototype.hasOwnProperty.call(this.services, service)) {
            log.warn(`Worker dispatch replacing existing service provider for ${service}`);
        }
        this.services[service] = provider;
        return this.waitForConnection.then(() => (
            this._remoteCall(centralDispatchService as unknown as DispatchProvider, 'dispatch', 'setService', service)
        ));
    }

    /**
     * Fetch the service provider object for a particular service name.
     * @param service - the name of the service to look up
     * @returns the means to contact the service, if found
     */
    override _getServiceProvider (service: string): ServiceProvider {
        // if we don't have a local service by this name, contact central dispatch by calling `postMessage` on self
        const provider = this.services[service];
        return {
            provider: (provider || centralDispatchService) as DispatchProvider,
            isRemote: !provider
        };
    }

    /**
     * Handle a call message sent to the dispatch service itself
     * @param worker - the worker which sent the message.
     * @param message - the message to be handled.
     * @returns a promise for the results of this operation, if appropriate
     */
    override _onDispatchMessage (worker: DispatchProvider, message: DispatchCallMessage): Promise<unknown> | undefined {
        let promise: Promise<unknown> | undefined;
        switch (message.method) {
        case 'handshake':
            this._onConnect();
            promise = Promise.resolve();
            break;
        case 'terminate':
            // Don't close until next tick, after sending confirmation back
            setTimeout(() => self.close(), 0);
            promise = Promise.resolve();
            break;
        default:
            log.error(`Worker dispatch received message for unknown method: ${message.method}`);
        }
        return promise;
    }
}

export default new WorkerDispatch();

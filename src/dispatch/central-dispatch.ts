import SharedDispatch from './shared-dispatch.js';
import type {DispatchCallMessage, DispatchProvider, ServiceProvider} from './shared-dispatch.js';

import log from '../util/log.js';

interface CentralDispatchProvider extends DispatchProvider {
    onmessage?: ((event: {data: unknown}) => void) | null;
}

/**
 * This class serves as the central broker for message dispatch. It expects to operate on the main thread / Window and
 * it must be informed of any Worker threads which will participate in the messaging system.
 * @see {WorkerDispatch}
 */
class CentralDispatch extends SharedDispatch {
    /** Map of channel name to worker or local service provider. */
    services: Record<string, unknown>;

    /** The constructor we will use to recognize workers. */
    workerClass: (new (...args: never[]) => DispatchProvider) | null;

    /** List of workers attached to this dispatcher. */
    workers: CentralDispatchProvider[];

    constructor () {
        super();

        this.services = {};
        this.workerClass = (typeof Worker === 'undefined' ? null : Worker as unknown as new (...args: never[]) => DispatchProvider);
        this.workers = [];
    }

    /**
     * Synchronously call a particular method on a particular service provided locally.
     * Calling this function on a remote service will fail.
     * @param service - the name of the service.
     * @param method - the name of the method.
     * @param args - the arguments to be copied to the method, if any.
     * @returns the return value of the service method.
     */
    callSync (service: string, method: string, ...args: unknown[]): unknown {
        const {provider, isRemote} = this._getServiceProvider(service);
        if (provider) {
            if (isRemote) {
                throw new Error(`Cannot use 'callSync' on remote provider for service ${service}.`);
            }

            // TODO: verify correct `this` after switching from apply to spread
            const serviceMethod = provider[method] as (...methodArgs: unknown[]) => unknown;
            return serviceMethod.apply(provider, args);
        }
        throw new Error(`Provider not found for service: ${service}`);
    }

    /**
     * Synchronously set a local object as the global provider of the specified service.
     * @param service - a globally unique string identifying this service.
     * @param provider - a local object which provides this service.
     */
    setServiceSync (service: string, provider: object): void {
        if (Object.prototype.hasOwnProperty.call(this.services, service)) {
            log.warn(`Central dispatch replacing existing service provider for ${service}`);
        }
        this.services[service] = provider;
    }

    /**
     * Set a local object as the global provider of the specified service.
     * @param service - a globally unique string identifying this service.
     * @param provider - a local object which provides this service.
     * @returns a promise which will resolve once the service is registered.
     */
    setService (service: string, provider: object): Promise<void> {
        /** Return a promise for consistency with {@link WorkerDispatch#setService} */
        try {
            this.setServiceSync(service, provider);
            return Promise.resolve();
        } catch (e) {
            return Promise.reject(e);
        }
    }

    /**
     * Add a worker to the message dispatch system.
     * @param worker - the worker to add into the dispatch system.
     */
    addWorker (worker: CentralDispatchProvider): void {
        if (this.workers.indexOf(worker) === -1) {
            this.workers.push(worker);
            worker.onmessage = this._onMessage.bind(this, worker) as unknown as (event: {data: unknown}) => void;
            this._remoteCall(worker, 'dispatch', 'handshake').catch((e: unknown) => {
                log.error(`Could not handshake with worker: ${e}`);
            });
        } else {
            log.warn('Central dispatch ignoring attempt to add duplicate worker');
        }
    }

    /**
     * Fetch the service provider object for a particular service name.
     * @param service - the name of the service to look up
     * @returns the means to contact the service, if found
     */
    override _getServiceProvider (service: string): ServiceProvider {
        const provider = this.services[service] as CentralDispatchProvider | undefined;
        return (provider && {
            provider,
            isRemote: Boolean((this.workerClass && provider instanceof this.workerClass) || provider.isRemote)
        }) as ServiceProvider;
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
        case 'setService':
            promise = this.setService(message.args?.[0] as string, worker as unknown as object);
            break;
        default:
            log.error(`Central dispatch received message for unknown method: ${message.method}`);
        }
        return promise;
    }
}

export default new CentralDispatch();

/** Anything that can post messages to the parent context. */
export interface CentralDispatchService {
    postMessage (message: unknown, transfer?: Transferable[]): void;
}

/** The context object shared by sandboxed extension worker code. */
export interface ExtensionWorkerContext {
    isWorker: boolean;
    /** The object to call postMessage() on to send a message to the parent. */
    centralDispatchService: CentralDispatchService;
}

const context: ExtensionWorkerContext = {
    isWorker: true,
    centralDispatchService: self as unknown as CentralDispatchService
};

export default context;

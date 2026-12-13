import type {JSONRPCRequest, JSONRPCResponse} from '../util/jsonrpc.js';

/** A Scratch Link compatible socket (WebSocket or alternative). */
export interface ScratchLinkSocket {
    open (): void;
    close (): void;
    isOpen (): boolean;
    sendMessage (message: object): void;
    setOnOpen (fn: (event?: unknown) => void): void;
    setOnClose (fn: (event?: unknown) => void): void;
    setOnError (fn: (event?: unknown) => void): void;
    setHandleMessage (fn: (json: JSONRPCRequest | JSONRPCResponse) => void): void;
}

/** Peripheral-related event constants exposed by the runtime constructor. */
export interface PeripheralEvents {
    PERIPHERAL_CONNECTED: string;
    PERIPHERAL_DISCONNECTED: string;
    PERIPHERAL_LIST_UPDATE: string;
    PERIPHERAL_SCAN_TIMEOUT: string;
    PERIPHERAL_CONNECTION_LOST_ERROR: string;
    PERIPHERAL_REQUEST_ERROR: string;
    USER_PICKED_PERIPHERAL: string;
}

/** Minimal runtime surface used by Scratch Link sockets. */
export interface PeripheralRuntime {
    constructor: PeripheralEvents;
    emit (eventName: string, ...args: unknown[]): void;
    getScratchLinkSocket (type: 'BLE' | 'BT'): ScratchLinkSocket;
}

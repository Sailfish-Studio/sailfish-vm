import JSONRPC from '../util/jsonrpc.js';
import type {ScratchLinkSocket, PeripheralRuntime} from './scratch-link-types.js';

interface BLEParams {
    peripheralId?: number | string;
    serviceId?: number | string;
    characteristicId?: number | string;
    message?: unknown;
    [key: string]: unknown;
}

class BLE extends JSONRPC {
    _socket: ScratchLinkSocket;
    _availablePeripherals: Record<string, unknown>;
    _connectCallback: () => void;
    _connected: boolean;
    _characteristicDidChangeCallback: ((message: unknown) => void) | null;
    _resetCallback: (() => void) | null;
    _discoverTimeoutID: number | null;
    _extensionId: string;
    _peripheralOptions: object;
    _runtime: PeripheralRuntime;

    /**
     * A BLE peripheral socket object. It handles connecting, over web sockets, to
     * BLE peripherals, and reading and writing data to them.
     * @param runtime - the Runtime for sending/receiving GUI update events.
     * @param extensionId - the id of the extension using this socket.
     * @param peripheralOptions - the list of options for peripheral discovery.
     * @param connectCallback - a callback for connection.
     * @param resetCallback - a callback for resetting extension state.
     */
    constructor (
        runtime: PeripheralRuntime,
        extensionId: string,
        peripheralOptions: object,
        connectCallback: () => void,
        resetCallback: (() => void) | null = null
    ) {
        super();

        this._socket = runtime.getScratchLinkSocket('BLE');
        this._socket.setOnOpen(this.requestPeripheral.bind(this));
        this._socket.setOnClose(this.handleDisconnectError.bind(this));
        this._socket.setOnError(this._handleRequestError.bind(this));
        this._socket.setHandleMessage(this._handleMessage.bind(this));

        this._sendMessage = this._socket.sendMessage.bind(this._socket);

        this._availablePeripherals = {};
        this._connectCallback = connectCallback;
        this._connected = false;
        this._characteristicDidChangeCallback = null;
        this._resetCallback = resetCallback;
        this._discoverTimeoutID = null;
        this._extensionId = extensionId;
        this._peripheralOptions = peripheralOptions;
        this._runtime = runtime;

        this._socket.open();
    }

    /**
     * Request connection to the peripheral.
     * If the web socket is not yet open, request when the socket promise resolves.
     */
    requestPeripheral (): void {
        this._availablePeripherals = {};
        if (this._discoverTimeoutID) {
            window.clearTimeout(this._discoverTimeoutID);
        }
        this._discoverTimeoutID = window.setTimeout(this._handleDiscoverTimeout.bind(this), 15000);
        this.sendRemoteRequest('discover', this._peripheralOptions)
            .catch((e: unknown) => {
                this._handleRequestError(e);
            });
    }

    /**
     * Try connecting to the input peripheral id, and then call the connect
     * callback if connection is successful.
     * @param id - the id of the peripheral to connect to
     */
    connectPeripheral (id: number | string): void {
        this.sendRemoteRequest('connect', {peripheralId: id})
            .then(() => {
                this._connected = true;
                this._runtime.emit(this._runtime.constructor.PERIPHERAL_CONNECTED);
                this._connectCallback();
            })
            .catch((e: unknown) => {
                this._handleRequestError(e);
            });
    }

    /**
     * Close the websocket.
     */
    disconnect (): void {
        if (this._connected) {
            this._connected = false;
        }

        if (this._socket.isOpen()) {
            this._socket.close();
        }

        if (this._discoverTimeoutID) {
            window.clearTimeout(this._discoverTimeoutID);
        }

        // Sets connection status icon to orange
        this._runtime.emit(this._runtime.constructor.PERIPHERAL_DISCONNECTED);
    }

    /**
     * @returns whether the peripheral is connected.
     */
    isConnected (): boolean {
        return this._connected;
    }

    /**
     * Start receiving notifications from the specified ble service.
     * @param serviceId - the ble service to read.
     * @param characteristicId - the ble characteristic to get notifications from.
     * @param onCharacteristicChanged - callback for characteristic change notifications.
     * @returns a promise from the remote startNotifications request.
     */
    startNotifications (
        serviceId: number | string,
        characteristicId: number | string,
        onCharacteristicChanged: ((message: unknown) => void) | null = null
    ): Promise<unknown> {
        const params: BLEParams = {
            serviceId,
            characteristicId
        };
        this._characteristicDidChangeCallback = onCharacteristicChanged;
        return this.sendRemoteRequest('startNotifications', params)
            .catch((e: unknown) => {
                this.handleDisconnectError(e);
            });
    }

    /**
     * Read from the specified ble service.
     * @param serviceId - the ble service to read.
     * @param characteristicId - the ble characteristic to read.
     * @param optStartNotifications - whether to start receiving characteristic change notifications.
     * @param onCharacteristicChanged - callback for characteristic change notifications.
     * @returns a promise from the remote read request.
     */
    read (
        serviceId: number | string,
        characteristicId: number | string,
        optStartNotifications = false,
        onCharacteristicChanged: ((message: unknown) => void) | null = null
    ): Promise<unknown> {
        const params: BLEParams & {startNotifications?: boolean} = {
            serviceId,
            characteristicId
        };
        if (optStartNotifications) {
            params.startNotifications = true;
        }
        if (onCharacteristicChanged) {
            this._characteristicDidChangeCallback = onCharacteristicChanged;
        }
        return this.sendRemoteRequest('read', params)
            .catch((e: unknown) => {
                this.handleDisconnectError(e);
            });
    }

    /**
     * Write data to the specified ble service.
     * @param serviceId - the ble service to write.
     * @param characteristicId - the ble characteristic to write.
     * @param message - the message to send.
     * @param encoding - the message encoding type.
     * @param withResponse - if true, resolve after peripheral's response.
     * @returns a promise from the remote send request.
     */
    write (
        serviceId: number | string,
        characteristicId: number | string,
        message: unknown,
        encoding: string | null = null,
        withResponse: boolean | null = null
    ): Promise<unknown> {
        const params: BLEParams & {encoding?: string; withResponse?: boolean} = {
            serviceId,
            characteristicId,
            message
        };
        if (encoding) {
            params.encoding = encoding;
        }
        if (withResponse !== null) {
            params.withResponse = withResponse;
        }
        return this.sendRemoteRequest('write', params)
            .catch((e: unknown) => {
                this.handleDisconnectError(e);
            });
    }

    /**
     * Handle a received call from the socket.
     * @param method - a received method label.
     * @param params - a received list of parameters.
     * @returns optional return value.
     */
    override didReceiveCall (method: string, params: object): unknown {
        const p = params as BLEParams;
        switch (method) {
        case 'didDiscoverPeripheral':
            this._availablePeripherals[String(p.peripheralId)] = p;
            this._runtime.emit(
                this._runtime.constructor.PERIPHERAL_LIST_UPDATE,
                this._availablePeripherals
            );
            if (this._discoverTimeoutID) {
                window.clearTimeout(this._discoverTimeoutID);
            }
            break;
        case 'userDidPickPeripheral':
            this._availablePeripherals[String(p.peripheralId)] = p;
            this._runtime.emit(
                this._runtime.constructor.USER_PICKED_PERIPHERAL,
                this._availablePeripherals
            );
            if (this._discoverTimeoutID) {
                window.clearTimeout(this._discoverTimeoutID);
            }
            break;
        case 'userDidNotPickPeripheral':
            this._runtime.emit(
                this._runtime.constructor.PERIPHERAL_SCAN_TIMEOUT
            );
            if (this._discoverTimeoutID) {
                window.clearTimeout(this._discoverTimeoutID);
            }
            break;
        case 'characteristicDidChange':
            if (this._characteristicDidChangeCallback) {
                this._characteristicDidChangeCallback(p.message);
            }
            break;
        case 'ping':
            return 42;
        }
    }

    /**
     * Handle an error resulting from losing connection to a peripheral.
     *
     * This could be due to:
     * - battery depletion
     * - going out of bluetooth range
     * - being powered down
     *
     * Disconnect the socket, and if the extension using this socket has a
     * reset callback, call it. Finally, emit an error to the runtime.
     * @param _e - the error
     */
    handleDisconnectError (_e?: unknown): void {
        if (!this._connected) return;

        this.disconnect();

        if (this._resetCallback) {
            this._resetCallback();
        }

        this._runtime.emit(this._runtime.constructor.PERIPHERAL_CONNECTION_LOST_ERROR, {
            message: `Sailfish Studio lost connection to`,
            extensionId: this._extensionId
        });
    }

    /**
     * @param _e - the error
     */
    _handleRequestError (_e?: unknown): void {
        this._runtime.emit(this._runtime.constructor.PERIPHERAL_REQUEST_ERROR, {
            message: `Sailfish Studio lost connection to`,
            extensionId: this._extensionId
        });
    }

    _handleDiscoverTimeout (): void {
        if (this._discoverTimeoutID) {
            window.clearTimeout(this._discoverTimeoutID);
        }
        this._runtime.emit(this._runtime.constructor.PERIPHERAL_SCAN_TIMEOUT);
    }
}

export default BLE;

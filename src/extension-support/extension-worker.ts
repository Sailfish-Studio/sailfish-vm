/* eslint-env worker */

declare function importScripts (...urls: string[]): void;

import ScratchCommon from './tw-extension-api-common.js';
import createScratchX from './tw-scratchx-compatibility-layer.js';
import dispatch from '../dispatch/worker-dispatch.js';
import log from '../util/log.js';
import __imported_7 from './tw-extension-worker-context.js';
const {isWorker} = __imported_7;
import createTranslate from './tw-l10n.js';
import loadScriptElement from './tw-load-script-element.js';

const translate = createTranslate(null);

const loadScripts = (url: string): void | Promise<void> => {
    if (isWorker) {
        importScripts(url);
    } else {
        return loadScriptElement(url);
    }
};

class ExtensionWorker {
    nextExtensionId: number;
    initialRegistrations: Array<Promise<unknown>> | null;
    firstRegistrationPromise: Promise<void>;
    firstRegistrationCallback!: () => void;
    workerId!: number;
    extensions: object[];

    constructor () {
        this.nextExtensionId = 0;

        this.initialRegistrations = [];

        this.firstRegistrationPromise = new Promise(resolve => {
            this.firstRegistrationCallback = resolve;
        });

        dispatch.waitForConnection.then(() => {
            dispatch.call('extensions', 'allocateWorker').then(async x => {
                const [id, extension] = x as [number, string];
                this.workerId = id;

                try {
                    await loadScripts(extension);
                    await this.firstRegistrationPromise;

                    const initialRegistrations = this.initialRegistrations;
                    this.initialRegistrations = null;

                    Promise.all(initialRegistrations || []).then(() => dispatch.call('extensions', 'onWorkerInit', id));
                } catch (e) {
                    log.error(e);
                    dispatch.call('extensions', 'onWorkerInit', id, `${e}`);
                }
            });
        });

        this.extensions = [];
    }

    register (extensionObject: object): Promise<unknown> {
        const extensionId = this.nextExtensionId++;
        this.extensions.push(extensionObject);
        const serviceName = `extension.${this.workerId}.${extensionId}`;
        const promise = dispatch.setService(serviceName, extensionObject)
            .then(() => dispatch.call('extensions', 'registerExtensionService', serviceName));
        if (this.initialRegistrations) {
            this.firstRegistrationCallback();
            this.initialRegistrations.push(promise);
        }
        return promise;
    }
}

const g = globalThis as Record<string, unknown>;
g.Scratch = g.Scratch || {};
Object.assign(g.Scratch as Record<string, unknown>, ScratchCommon, {
    canFetch: () => Promise.resolve(true),
    fetch: (url: string, options?: RequestInit) => fetch(url, options),
    canOpenWindow: () => Promise.resolve(false),
    openWindow: () => Promise.reject(new Error('Scratch.openWindow not supported in sandboxed extensions')),
    canRedirect: () => Promise.resolve(false),
    redirect: () => Promise.reject(new Error('Scratch.redirect not supported in sandboxed extensions')),
    canRecordAudio: () => Promise.resolve(false),
    canRecordVideo: () => Promise.resolve(false),
    canReadClipboard: () => Promise.resolve(false),
    canNotify: () => Promise.resolve(false),
    canGeolocate: () => Promise.resolve(false),
    canEmbed: () => Promise.resolve(false),
    canDownload: () => Promise.resolve(false),
    download: () => Promise.reject(new Error('Scratch.download not supported in sandboxed extensions')),
    translate
});

/**
 * Expose only specific parts of the worker to extensions.
 */
const extensionWorker = new ExtensionWorker();
(g.Scratch as Record<string, unknown>).extensions = {
    register: extensionWorker.register.bind(extensionWorker)
};

g.ScratchExtensions = createScratchX(g.Scratch as Parameters<typeof createScratchX>[0]);

import ScratchCommon from './tw-extension-api-common.js';
import createScratchX from './tw-scratchx-compatibility-layer.js';
import AsyncLimiter from '../util/async-limiter.js';
import createTranslate from './tw-l10n.js';
import type {Translate} from './tw-l10n.js';
import staticFetch from '../util/tw-static-fetch.js';
import loadScriptElement from './tw-load-script-element.js';

/* eslint-disable require-await */

/** Minimal security manager surface used by the unsandboxed extension API. */
interface UnsandboxedSecurityManager {
    canFetch (url: string): Promise<boolean> | boolean;
    canOpenWindow (url: string): Promise<boolean> | boolean;
    canRedirect (url: string): Promise<boolean> | boolean;
    canRecordAudio (): Promise<boolean> | boolean;
    canRecordVideo (): Promise<boolean> | boolean;
    canReadClipboard (): Promise<boolean> | boolean;
    canNotify (): Promise<boolean> | boolean;
    canGeolocate (): Promise<boolean> | boolean;
    canEmbed (url: string): Promise<boolean> | boolean;
    canDownload (url: string, name: string): Promise<boolean> | boolean;
}

/** Minimal VM surface used by the unsandboxed extension API. */
export interface UnsandboxedVM {
    securityManager: UnsandboxedSecurityManager;
    runtime: {renderer?: unknown};
    getLocale (): string;
    on (event: string, handler: () => void): void;
    emit (event: string, ...args: unknown[]): void;
}

/** The global Scratch API installed for unsandboxed extensions. */
export interface UnsandboxedScratch {
    extensions: {unsandboxed: boolean; register (extensionObject: object): void};
    vm: UnsandboxedVM;
    renderer?: unknown;
    canFetch (url: string): Promise<boolean>;
    canOpenWindow (url: string): Promise<boolean>;
    canRedirect (url: string): Promise<boolean>;
    canRecordAudio (): Promise<boolean>;
    canRecordVideo (): Promise<boolean>;
    canReadClipboard (): Promise<boolean>;
    canNotify (): Promise<boolean>;
    canGeolocate (): Promise<boolean>;
    canEmbed (url: string): Promise<boolean>;
    canDownload (url: string, name: string): Promise<boolean>;
    fetch (url: RequestInfo | string, options?: RequestInit): Promise<Response>;
    openWindow (url: string, features?: string): Promise<Window | null>;
    redirect (url: string): Promise<void>;
    download (url: string, name: string): Promise<void>;
    translate: Translate;
    [key: string]: unknown;
}

/**
 * Parse a URL object or return null.
 * @param url - the URL to parse
 * @returns the parsed URL, or null
 */
const parseURL = (url: string): URL | null => {
    try {
        return new URL(url, location.href);
    } catch (e) {
        return null;
    }
};

/**
 * Sets up the global.Scratch API for an unsandboxed extension.
 * @param vm - the VM to install the API on
 * @returns Resolves with a list of extension objects when Scratch.extensions.register is called.
 */
const setupUnsandboxedExtensionAPI = (vm: UnsandboxedVM): Promise<object[]> => new Promise(resolve => {
    const g = globalThis as Record<string, unknown>;
    const extensionObjects: object[] = [];
    const register = (extensionObject: object): void => {
        extensionObjects.push(extensionObject);
        resolve(extensionObjects);
    };

    // Create a new copy of global.Scratch for each extension
    const Scratch = Object.assign({}, (g.Scratch as object) || {}, ScratchCommon) as unknown as UnsandboxedScratch;
    Scratch.extensions = {
        unsandboxed: true,
        register
    };
    Scratch.vm = vm;
    Scratch.renderer = vm.runtime.renderer;

    Scratch.canFetch = async (url: string): Promise<boolean> => {
        const parsed = parseURL(url);
        if (!parsed) {
            return false;
        }
        // Always allow protocols that don't involve a remote request.
        if (parsed.protocol === 'blob:' || parsed.protocol === 'data:') {
            return true;
        }
        return vm.securityManager.canFetch(parsed.href);
    };

    Scratch.canOpenWindow = async (url: string): Promise<boolean> => {
        const parsed = parseURL(url);
        if (!parsed) {
            return false;
        }
        // Always reject protocols that would allow code execution.
        if (parsed.protocol === 'javascript:') {
            return false;
        }
        return vm.securityManager.canOpenWindow(parsed.href);
    };

    Scratch.canRedirect = async (url: string): Promise<boolean> => {
        const parsed = parseURL(url);
        if (!parsed) {
            return false;
        }
        // Always reject protocols that would allow code execution.
        if (parsed.protocol === 'javascript:') {
            return false;
        }
        return vm.securityManager.canRedirect(parsed.href);
    };

    Scratch.canRecordAudio = async () => vm.securityManager.canRecordAudio();

    Scratch.canRecordVideo = async () => vm.securityManager.canRecordVideo();

    Scratch.canReadClipboard = async () => vm.securityManager.canReadClipboard();

    Scratch.canNotify = async () => vm.securityManager.canNotify();

    Scratch.canGeolocate = async () => vm.securityManager.canGeolocate();

    Scratch.canEmbed = async (url: string): Promise<boolean> => {
        const parsed = parseURL(url);
        if (!parsed) {
            return false;
        }
        // Embedding javascript: can execute code in the embedding page's origin.
        if (parsed.protocol === 'javascript:') {
            return false;
        }
        return vm.securityManager.canEmbed(parsed.href);
    };

    Scratch.canDownload = async (url: string, name: string): Promise<boolean> => {
        const parsed = parseURL(url);
        if (!parsed) {
            return false;
        }
        // Always reject protocols that would allow code execution.
        if (parsed.protocol === 'javascript:') {
            return false;
        }
        return vm.securityManager.canDownload(url, name);
    };

    Scratch.fetch = async (url: RequestInfo | string, options?: RequestInit): Promise<Response> => {
        const actualURL = url instanceof Request ? url.url : String(url);

        const staticFetchResult = staticFetch(actualURL);
        if (staticFetchResult) {
            return staticFetchResult;
        }

        if (!await Scratch.canFetch(actualURL)) {
            throw new Error(`Permission to fetch ${actualURL} rejected.`);
        }
        return fetch(url as RequestInfo, options);
    };

    Scratch.openWindow = async (url: string, features?: string): Promise<Window | null> => {
        if (!await Scratch.canOpenWindow(url)) {
            throw new Error(`Permission to open tab ${url} rejected.`);
        }
        // Use noreferrer to prevent new tab from accessing `window.opener`
        const baseFeatures = 'noreferrer';
        const finalFeatures = features ? `${baseFeatures},${features}` : baseFeatures;
        return window.open(url, '_blank', finalFeatures);
    };

    Scratch.redirect = async (url: string): Promise<void> => {
        if (!await Scratch.canRedirect(url)) {
            throw new Error(`Permission to redirect to ${url} rejected.`);
        }
        location.href = url;
    };

    Scratch.download = async (url: string, name: string): Promise<void> => {
        if (!await Scratch.canDownload(url, name)) {
            throw new Error(`Permission to download ${name} rejected.`);
        }
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    Scratch.translate = createTranslate(vm);

    g.Scratch = Scratch;
    g.ScratchExtensions = createScratchX(Scratch);

    vm.emit('CREATE_UNSANDBOXED_EXTENSION_API', Scratch);
});

/**
 * Disable the existing global.Scratch unsandboxed extension APIs.
 * This helps debug poorly designed extensions.
 */
const teardownUnsandboxedExtensionAPI = (): void => {
    // We can assume global.Scratch already exists.
    const g = globalThis as Record<string, unknown>;
    const scratch = g.Scratch as UnsandboxedScratch;
    scratch.extensions.register = () => {
        throw new Error('Too late to register new extensions.');
    };
};

/**
 * Load an unsandboxed extension from an arbitrary URL. This is dangerous.
 * @param extensionURL - URL of the extension to load
 * @param vm - the VM to load the extension into
 * @returns Resolves with a list of extension objects if the extension was loaded successfully.
 */
const loadUnsandboxedExtension = (extensionURL: string, vm: UnsandboxedVM): Promise<object[]> => new Promise<object[]>((resolve, reject) => {
    setupUnsandboxedExtensionAPI(vm).then(resolve);
    loadScriptElement(extensionURL).catch(reject);
}).then(objects => {
    teardownUnsandboxedExtensionAPI();
    return objects;
});

// Because loading unsandboxed extensions requires messing with global state (global.Scratch),
// only let one extension load at a time.
const limiter = new AsyncLimiter(loadUnsandboxedExtension as (...args: unknown[]) => Promise<unknown>, 1);
const load = (extensionURL: string, vm: UnsandboxedVM): Promise<object[]> =>
    limiter.do(extensionURL, vm) as Promise<object[]>;

export default {
    setupUnsandboxedExtensionAPI,
    load
};

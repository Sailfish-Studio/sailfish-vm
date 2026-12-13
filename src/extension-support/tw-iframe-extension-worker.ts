import uid from '../util/uid';

// TODO(sandbox): 这里原本用 webpack 的 childCompiler 把入口打成独立 bundle，
// 再把 bundle 源码塞进 iframe 的 srcdoc。Vite 没有等价能力，需要给
// tw-iframe-extension-worker-entry 单独出一份可内联的构建产物。
// 在补上之前，iframe 沙箱会显式失败，而不是悄悄加载一个半成品。
const frameSource = 'throw new Error("iframe extension sandbox is not available yet");';

const none = "'none'";
const featurePolicy = {
    'accelerometer': none,
    'ambient-light-sensor': none,
    'battery': none,
    'camera': none,
    'display-capture': none,
    'document-domain': none,
    'encrypted-media': none,
    'fullscreen': none,
    'geolocation': none,
    'gyroscope': none,
    'magnetometer': none,
    'microphone': none,
    'midi': none,
    'payment': none,
    'picture-in-picture': none,
    'publickey-credentials-get': none,
    'speaker-selection': none,
    'usb': none,
    'vibrate': none,
    'vr': none,
    'screen-wake-lock': none,
    'web-share': none,
    'interest-cohort': none
};

const generateAllow = () => Object.entries(featurePolicy)
    .map(([name, permission]) => `${name} ${permission}`)
    .join('; ');

interface QueuedMessage {
    data: unknown;
    transfer?: Transferable[];
}

/** Message payload exchanged with the iframe sandbox. */
interface IframeMessageData {
    vmIframeId?: string;
    ready?: boolean;
    message?: unknown;
}

class IframeExtensionWorker {
    id: string;
    isRemote: boolean;
    ready: boolean;
    queuedMessages: QueuedMessage[];
    iframe: HTMLIFrameElement;

    constructor () {
        this.id = uid();
        this.isRemote = true;
        this.ready = false;
        this.queuedMessages = [];

        this.iframe = document.createElement('iframe');
        this.iframe.className = 'tw-custom-extension-frame';
        this.iframe.dataset.id = this.id;
        this.iframe.style.display = 'none';
        this.iframe.setAttribute('aria-hidden', 'true');
        this.iframe.sandbox = 'allow-scripts';
        this.iframe.allow = generateAllow();
        document.body.appendChild(this.iframe);

        window.addEventListener('message', this._onWindowMessage.bind(this));
        const blob = new Blob([
            // eslint-disable-next-line max-len
            `<!DOCTYPE html><body><script>window.__WRAPPED_IFRAME_ID__=${JSON.stringify(this.id)};${frameSource}</script></body>`
        ], {
            type: 'text/html; charset=utf-8'
        });
        this.iframe.src = URL.createObjectURL(blob);
    }

    _onWindowMessage (e: MessageEvent): void {
        if (!e.data || e.data.vmIframeId !== this.id) {
            return;
        }
        if (e.data.ready) {
            this.ready = true;
            for (const {data, transfer} of this.queuedMessages) {
                this.postMessage(data, transfer);
            }
            this.queuedMessages.length = 0;
        }
        if (e.data.message) {
            this.onmessage({
                data: e.data.message
            });
        }
    }

    onmessage (_event?: {data: unknown}): void {
        // Should be overridden
    }

    postMessage (data: unknown, transfer?: Transferable[]): void {
        const contentWindow = this.iframe.contentWindow;
        if (this.ready && contentWindow) {
            if (transfer) {
                contentWindow.postMessage(data, '*', transfer);
            } else {
                contentWindow.postMessage(data, '*');
            }
        } else {
            this.queuedMessages.push({data, transfer});
        }
    }
}

export default IframeExtensionWorker;

import {parentPort} from 'node:worker_threads';

// worker-dispatch 只认浏览器 Worker 全局 `self`，这里最小模拟。
const self = {
    postMessage: message => parentPort.postMessage(message),
    set onmessage (handler) {
        parentPort.removeAllListeners('message');
        parentPort.on('message', data => handler({data}));
    },
    close: () => {
        parentPort.close();
        process.exit(0);
    }
};
globalThis.self = self;

await import('./dispatch-test-worker.js');

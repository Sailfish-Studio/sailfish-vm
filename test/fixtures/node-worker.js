import {Worker as NodeWorker} from 'node:worker_threads';
import {pathToFileURL} from 'node:url';

/**
 * node:worker_threads 版 Web Worker 适配器，替代 tiny-worker。
 *
 * central-dispatch 只依赖浏览器 Worker 的三个成员：`onmessage` 赋值、
 * `postMessage()`、`terminate()`，这里做最小映射。worker 侧通过
 * fixtures/node-worker-entry.js 提供 `self` 垫片。
 */
class Worker {
    /**
     * @param {string} scriptPath - worker 入口文件路径。
     * @param {object} [_options] - tiny-worker 的兼容占位参数。
     * @param {object} [options] - `{cwd}` 兼容占位参数。
     */
    constructor (scriptPath, _options = null, options = {}) {
        void options;
        void _options;
        this._worker = new NodeWorker(pathToFileURL(scriptPath));
        this._worker.on('message', data => {
            if (this.onmessage) this.onmessage({data});
        });
        this._worker.on('error', error => {
            if (this.onerror) this.onerror(error);
        });
    }

    postMessage (message) {
        this._worker.postMessage(message);
    }

    terminate () {
        return this._worker.terminate();
    }
}

export default Worker;

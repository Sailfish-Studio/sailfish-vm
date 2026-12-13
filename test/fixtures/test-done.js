import {test, onTestFinished} from 'vitest';
import assert from 'node:assert';

/**
 * node:test 风格的 `(t, done)` 回调用例适配器。
 *
 * Vitest 的 `test(name, fn)` 只接受上下文参数，没有 done 回调；这里用 Promise
 * 包一层，并提供 node:test TestContext 上常用的 `assert`/`plan`/`after` 成员。
 * @param {string} name - test name.
 * @param {(t: object, done: (error?: Error) => void) => unknown} fn - test body.
 * @returns {Promise<void>} resolves when done() is called (or the body resolves).
 */
export const testDone = (name, fn) => test(name, () => new Promise((resolve, reject) => {
    let settled = false;
    const finish = error => {
        if (settled) return;
        settled = true;
        if (error) reject(error);
        else resolve();
    };
    const context = {
        assert,
        plan: () => {},
        after: onTestFinished,
        diagnostic: () => {}
    };
    try {
        const result = fn(context, finish);
        if (result && typeof result.then === 'function') {
            result.then(() => finish(), error => finish(error || new Error('test rejected')));
        }
    } catch (error) {
        finish(error);
    }
}));

export default testDone;

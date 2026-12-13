/**
 * Minimal stand-in for node:test's `t.test()` subtest API.
 *
 * Vitest 没有嵌套子测试（测试必须在收集阶段注册），而旧用例用子测试只是为了
 * 顺序执行 + 断言失败时让父测试失败。这里直接 await 回调即可得到等价语义。
 * @param {string} name - subtest name (used only in failure messages).
 * @param {() => unknown | Promise<unknown>} [fn] - subtest body.
 * @returns {Promise<void>} resolves when the subtest body finished.
 */
export const subtest = async (name, fn = () => {}) => {
    try {
        await fn();
    } catch (error) {
        const wrapped = new Error(`subtest "${name}" failed: ${error && error.message}`);
        wrapped.cause = error;
        throw wrapped;
    }
};

// node:test 的 `t.test.skip` 在这里就是“不执行”。
subtest.skip = () => Promise.resolve();

export default subtest;

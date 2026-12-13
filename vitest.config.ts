import {defineConfig} from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.test.{js,mjs,ts}'],
        environment: 'node',
        globals: false,
        testTimeout: 30000,
        hookTimeout: 30000,
        // @why VM 单测大量依赖全局状态（Central Dispatch 等），并行文件会互相踩踏。
        fileParallelism: false,
        restoreMocks: true,
        setupFiles: ['test/setup.ts']
    }
});

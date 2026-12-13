import {test} from 'vitest';
import assert from 'node:assert';

// Simulate the network being down or filtered
// Run this before fetch-with-timeout.js is gets loaded.
global.fetch = () => Promise.reject(new Error('Simulated network error'));

// @why 动态 import：静态 import 会在 global.fetch 覆盖之前执行。
const {default: Scratch3TranslateBlocks} = await import('../../src/extensions/scratch3_translate/index.js');

// Node 21 and later defines a navigator object, but we want to override that for the test
Object.defineProperty(global, 'navigator', {
    value: {
        language: 'en-US'
    }
});

// Translate tries to access AbortController from window, but does not require it to exist.
global.window = {};

test('translate returns original string on network error', async () => {
    const extension = new Scratch3TranslateBlocks();
    const message = await extension.getTranslate({WORDS: 'My message 123123', LANGUAGE: 'es'});
    assert.strictEqual(message, 'My message 123123');
});

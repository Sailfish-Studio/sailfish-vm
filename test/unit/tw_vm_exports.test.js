import {test} from 'vitest';
import assert from 'node:assert';
import VM from '../../src/virtual-machine.js';

test('exports exist', () => {
    const vm = new VM();
    assert.strictEqual(typeof vm.exports.Sprite, 'function');
    assert.strictEqual(typeof vm.exports.RenderedTarget, 'function');
});

test('JSZip', async () => {
    // JSZip is loaded on demand now (see the perf issue); the exports getter stays
    // for backwards compatibility only after it has been loaded.
    const vm = new VM();
    const JSZip = await vm.loadJSZip();
    const zip = new JSZip();
    assert.strictEqual(typeof zip.file, 'function');
});

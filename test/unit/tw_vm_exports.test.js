import {test} from 'vitest';
import assert from 'node:assert';
import VM from '../../src/virtual-machine.js';

test('exports exist', () => {
    const vm = new VM();
    assert.strictEqual(typeof vm.exports.Sprite, 'function');
    assert.strictEqual(typeof vm.exports.RenderedTarget, 'function');
});

test('JSZip', () => {
    const JSZip = new VM().exports.JSZip;
    const zip = new JSZip();
    assert.strictEqual(typeof zip.file, 'function');
});

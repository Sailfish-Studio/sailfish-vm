import {test} from 'vitest';
import assert from 'node:assert';
import StringUtil from '../../src/util/string-util.js';

test('caseInsensitiveUnusedName', () => {
    assert.strictEqual(StringUtil.caseInsensitiveUnusedName('test', []), 'test');
    assert.strictEqual(StringUtil.caseInsensitiveUnusedName('test', ['Test']), 'test2');
    assert.strictEqual(StringUtil.caseInsensitiveUnusedName('TEST3', ['test3']), 'TEST2');
    assert.strictEqual(StringUtil.caseInsensitiveUnusedName('TEST', ['test', 'TESt1', 'teST2']), 'TEST3');
});

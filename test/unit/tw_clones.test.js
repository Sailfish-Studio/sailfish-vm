import Runtime from '../../src/engine/runtime.js';
import Sprite from '../../src/sprites/sprite.js';

import {test} from 'vitest';
import assert from 'node:assert';

test('clone counter', () => {
    const rt = new Runtime();
    const sprite = new Sprite(null, rt);
    const original = sprite.createClone();
    assert.strictEqual(rt._cloneCounter, 0);
    const clone = original.makeClone();
    assert.strictEqual(rt._cloneCounter, 1);
    clone.dispose();
    assert.strictEqual(rt._cloneCounter, 0);
    original.dispose();
    assert.strictEqual(rt._cloneCounter, 0);
});

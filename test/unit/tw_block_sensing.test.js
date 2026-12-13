import {test} from 'vitest';
import assert from 'node:assert';
import Scratch3SensingBlocks from '../../src/blocks/scratch3_sensing.js';
import Runtime from '../../src/engine/runtime.js';

test('isOnline', () => {
    const rt = new Runtime();
    const sensing = new Scratch3SensingBlocks(rt);

    if (!global.navigator) {
        global.navigator = {};
    }

    Object.defineProperty(global.navigator, 'onLine', {
        get: () => false,
        configurable: true,
        enumerable: true
    });
    assert.strictEqual(sensing.isOnline(), false);

    Object.defineProperty(global.navigator, 'onLine', {
        get: () => true,
        configurable: true,
        enumerable: true
    });
    assert.strictEqual(sensing.isOnline(), true);
});

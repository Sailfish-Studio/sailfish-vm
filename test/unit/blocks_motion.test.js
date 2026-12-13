import {test} from 'vitest';
import assert from 'node:assert';
import Motion from '../../src/blocks/scratch3_motion.js';
import Runtime from '../../src/engine/runtime.js';
import Sprite from '../../src/sprites/sprite.js';
import RenderedTarget from '../../src/sprites/rendered-target.js';

test('getPrimitives', () => {
    const rt = new Runtime();
    const motion = new Motion(rt);
    assert.strictEqual(typeof motion.getPrimitives(), 'object');
});

test('Coordinates have limited precision', () => {
    const rt = new Runtime();
    const motion = new Motion(rt);
    const sprite = new Sprite(null, rt);
    const target = new RenderedTarget(sprite, rt);
    const util = {target};

    motion.goToXY({X: 0.999999999, Y: 0.999999999}, util);

    assert.strictEqual(motion.getX({}, util), 1);
    assert.strictEqual(motion.getY({}, util), 1);
});

import {test} from 'vitest';
import assert from 'node:assert';

import Runtime from '../../src/engine/runtime.js';
import Target from '../../src/engine/target.js';
import Sprite from '../../src/sprites/sprite.js';
import Scratch3SoundBlocks from '../../src/blocks/scratch3_sound.js';

test('effect clamping runtime option', () => {
    const rt = new Runtime();
    const target = new Target(rt);
    const sprite = new Sprite();
    target.sprite = sprite;
    const sound = new Scratch3SoundBlocks(rt);

    sound.setEffect({
        EFFECT: 'pitch',
        VALUE: 720
    }, {
        target
    });
    assert.strictEqual(sound._getSoundState(target).effects.pitch, 360);

    rt.setRuntimeOptions({
        miscLimits: false
    });
    sound.setEffect({
        EFFECT: 'pitch',
        VALUE: 720
    }, {
        target
    });
    assert.strictEqual(sound._getSoundState(target).effects.pitch, 720);
});

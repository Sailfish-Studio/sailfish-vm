import {test} from 'vitest';
import assert from 'node:assert';
import Procedures from '../../src/blocks/scratch3_procedures.js';

const blocks = new Procedures(null);

test('getPrimitives', () => {
    assert.strictEqual(typeof blocks.getPrimitives(), 'object');
});

// Originally inspired by https://github.com/scratchfoundation/scratch-gui/issues/809
test('calling a custom block with no definition does not throw', () => {
    const args = {
        mutation: {
            proccode: 'undefined proc'
        }
    };
    const util = {
        getProcedureParamNamesIdsAndDefaults: () => null,
        stackFrame: {
            executed: false
        }
    };
    assert.doesNotThrow(() => {
        blocks.call(args, util);
    });
});

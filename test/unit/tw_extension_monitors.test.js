import {test} from 'vitest';
import assert from 'node:assert';
import Runtime from '../../src/engine/runtime.js';
import BlockType from '../../src/extension-support/block-type.js';
import ArgumentType from '../../src/extension-support/argument-type.js';

test('Boolean blocks can be monitors', () => {
    const rt = new Runtime();
    rt._registerExtensionPrimitives({
        id: 'testextension',
        blocks: [
            {
                blockType: BlockType.REPORTER,
                opcode: 'reporter1',
                text: 'reporter 1'
            },
            {
                blockType: BlockType.REPORTER,
                opcode: 'reporter2',
                text: 'reporter 2',
                disableMonitor: true
            },
            {
                blockType: BlockType.REPORTER,
                opcode: 'reporter3',
                text: 'reporter 3 [INPUT]',
                arguments: {
                    type: ArgumentType.STRING,
                    defaultValue: ''
                }
            },
            {
                blockType: BlockType.BOOLEAN,
                opcode: 'boolean1',
                text: 'boolean 1'
            },
            {
                blockType: BlockType.BOOLEAN,
                opcode: 'boolean2',
                text: 'boolean 2',
                disableMonitor: true
            },
            {
                blockType: BlockType.BOOLEAN,
                opcode: 'boolean3',
                text: 'boolean 3 [INPUT]',
                arguments: {
                    type: ArgumentType.STRING,
                    defaultValue: ''
                }
            }
        ]
    });

    const json = rt.getBlocksJSON();
    assert.strictEqual(json.length, 6);
    assert.strictEqual(json[0].checkboxInFlyout, true);
    assert.strictEqual(json[1].checkboxInFlyout, undefined);
    assert.strictEqual(json[2].checkboxInFlyout, undefined);
    assert.strictEqual(json[3].checkboxInFlyout, true);
    assert.strictEqual(json[4].checkboxInFlyout, undefined);
    assert.strictEqual(json[5].checkboxInFlyout, undefined);
});

import {testDone} from '../fixtures/test-done.js';
import {test} from 'vitest';
import assert from 'node:assert';
import Runtime from '../../src/engine/runtime.js';
import BlockType from '../../src/extension-support/block-type.js';
import ArgumentType from '../../src/extension-support/argument-type.js';

testDone('NUMBER argument defaultValue', (t, done) => {
    const runtime = new Runtime();
    runtime.on(Runtime.EXTENSION_ADDED, categoryInfo => {
        /* eslint-disable max-len */
        assert.strictEqual(
            categoryInfo.blocks[0].xml,
            '<block type="testextension_testNone"><value name="a"><shadow type="math_number"></shadow></value></block>'
        );
        assert.strictEqual(
            categoryInfo.blocks[1].xml,
            '<block type="testextension_testEmptyString"><value name="a"><shadow type="math_number"><field name="NUM"></field></shadow></value></block>'
        );
        assert.strictEqual(
            categoryInfo.blocks[2].xml,
            '<block type="testextension_testZeroString"><value name="a"><shadow type="math_number"><field name="NUM">0</field></shadow></value></block>'
        );
        assert.strictEqual(
            categoryInfo.blocks[3].xml,
            '<block type="testextension_testZeroNumber"><value name="a"><shadow type="math_number"><field name="NUM">0</field></shadow></value></block>'
        );
        /* eslint-enable max-len */
        done();
    });
    runtime._registerExtensionPrimitives({
        id: 'testextension',
        blocks: [
            {
                type: BlockType.COMMAND,
                opcode: 'testNone',
                text: 'block [a]',
                arguments: {
                    a: {
                        type: ArgumentType.NUMBER
                    }
                }
            },
            {
                type: BlockType.COMMAND,
                opcode: 'testEmptyString',
                text: 'block [a]',
                arguments: {
                    a: {
                        type: ArgumentType.NUMBER,
                        defaultValue: ''
                    }
                }
            },
            {
                type: BlockType.COMMAND,
                opcode: 'testZeroString',
                text: 'block [a]',
                arguments: {
                    a: {
                        type: ArgumentType.NUMBER,
                        defaultValue: '0'
                    }
                }
            },
            {
                type: BlockType.COMMAND,
                opcode: 'testZeroNumber',
                text: 'block [a]',
                arguments: {
                    a: {
                        type: ArgumentType.NUMBER,
                        defaultValue: 0
                    }
                }
            }
        ]
    });
});

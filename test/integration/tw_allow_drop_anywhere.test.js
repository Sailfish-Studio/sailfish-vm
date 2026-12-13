import {testDone} from '../fixtures/test-done.js';
import assert from 'node:assert';
import {test} from 'vitest';
import Runtime from '../../src/engine/runtime.js';
import BlockType from '../../src/extension-support/block-type.js';

testDone('allowDropAnywhere', (t, done) => {

    const rt = new Runtime();

    rt.on('EXTENSION_ADDED', json => {
        assert.strictEqual(json.blocks[0].json.output, 'String');
        assert.strictEqual(json.blocks[1].json.output, null);
        done();
    });

    rt._registerExtensionPrimitives({
        id: 'testextension',
        name: 'test',
        blocks: [
            {
                opcode: 'drop1',
                text: 'drop not anywhere',
                blockType: BlockType.REPORTER
            },
            {
                opcode: 'drop2',
                text: 'drop anywhere',
                blockType: BlockType.REPORTER,
                allowDropAnywhere: true
            }
        ]
    });
});

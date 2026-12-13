import fs from 'node:fs';
import path from 'node:path';
import {test} from 'vitest';
import assert from 'node:assert';
import VM from '../../src/virtual-machine.js';

const compilerAndInterpreter = (name, callback) => {
    test(`${name} - interpreted`, () => callback({
        enabled: false
    }));
    test(`${name} - compiled`, () => callback({
        enabled: true
    }));
};

global.document = {
    hidden: true
};

compilerAndInterpreter('last block in loop returns Promise', async co => {
    const vm = new VM();
    vm.setCompilerOptions(co);

    const fixturePath = path.join(__dirname, '../fixtures/tw-last-block-in-loop-returns-promise.sb3');
    await vm.loadProject(fs.readFileSync(fixturePath));
    // This is a stand-in for a block like "move 10 steps"
    // This is just easier than attaching a real mock renderer and everything that ends up requiring
    vm.addAddonBlock({
        procedureCode: 'something to simulate a redraw request',
        callback: () => {
            vm.runtime.requestRedraw();
        },
        arguments: []
    });

    vm.greenFlag();

    let iterations = 0;
    while (vm.runtime.threads.length > 0) {
        iterations++;
        vm.runtime._step();
        // Give Promises a chance to resolve
        await Promise.resolve();
    }

    assert.strictEqual(iterations, 16);
});

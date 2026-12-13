import {testDone} from '../fixtures/test-done.js';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'vitest';
import assert from 'node:assert';
import VirtualMachine from '../../src/virtual-machine.js';

const projectPath = path.join(__dirname, '..', 'fixtures', 'tw-stackframe-op.sb3');

testDone('util.thread.peekStackFrame().op', (t, done) => {
    const vm = new VirtualMachine();

    vm.runtime.setCompilerOptions({
        enabled: false
    });

    // Easiest way to test this is to overwrite an existing block
    vm.runtime._primitives.operator_add = function (args, util) {
        const op = util.thread.peekStackFrame().op;
        assert.strictEqual(op.id, 'c');
        done();

        // return value not used
        return 4;
    };

    vm.loadProject(fs.readFileSync(projectPath)).then(() => {
        vm.greenFlag();
        vm.runtime._step();
    });
});

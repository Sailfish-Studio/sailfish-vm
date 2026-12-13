import {test} from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import VM from '../../src/virtual-machine.js';
import Timer from '../../src/util/timer.js';

test('compatibility stack frame is exposed on thread', async () => {
    const vm = new VM();
    await vm.loadProject(fs.readFileSync(path.join(__dirname, '../fixtures/tw-glide.sb3')));
    vm.greenFlag();
    vm.runtime._step();
    assert.ok(vm.runtime.threads[0].compatibilityStackFrame.timer instanceof Timer);
});

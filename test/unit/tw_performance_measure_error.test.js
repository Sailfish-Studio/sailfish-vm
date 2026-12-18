import {test} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import VirtualMachine from '../../src/virtual-machine.js';

global.performance = {
    // Dynamic imports inside loadProject (lazy parser) use performance.now().
    now () {
        return 0;
    },
    mark () {
        // No-op
    },
    measure () {
        throw new Error('Mock error to simulate browser garbage collecting one of the marks before this code runs');
    }
};

test('performance.measure() error in loadProject is ignored', async () => {
    const vm = new VirtualMachine();
    await vm.loadProject(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'tw-empty-project.sb3')));
});

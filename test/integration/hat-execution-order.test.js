import {testDone} from '../fixtures/test-done.js';
import path from 'node:path';
import {test} from 'vitest';
import assert from 'node:assert';
import makeTestStorage from '../fixtures/make-test-storage.js';
import {readFileToBuffer} from '../fixtures/readProjectFile.js';
import VirtualMachine from '../../src/index.js';

const projectUri = path.resolve(__dirname, '../fixtures/hat-execution-order.sb2');
const project = readFileToBuffer(projectUri);

const compilerAndInterpreter = (name, callback) => {
    testDone(`${name} - interpreted`, (t, done) => callback(done, {
        enabled: false
    }));
    testDone(`${name} - compiled`, (t, done) => callback(done, {
        enabled: true
    }));
};

compilerAndInterpreter('complex', (done, co) => {
    const vm = new VirtualMachine();
    vm.setCompilerOptions(co);
    vm.attachStorage(makeTestStorage());

    // Evaluate playground data and exit
    vm.on('playgroundData', e => {
        const threads = JSON.parse(e.threads);
        assert.ok(threads.length === 0);

        const resultKey = Object.keys(vm.runtime.targets[0].variables)[0];
        const results = vm.runtime.targets[0].variables[resultKey].value;
        assert.deepEqual(results, ['3', '2', '1', 'stage']);

        vm.quit();
        done();
    });

    // Start VM, load project, and run
    assert.doesNotThrow(() => {
        vm.start();
        vm.clear();
        vm.setCompatibilityMode(false);
        vm.setTurboMode(false);
        vm.loadProject(project).then(() => {
            vm.greenFlag();

            // After two seconds, get playground data and stop
            setTimeout(() => {
                vm.getPlaygroundData();
                vm.stopAll();
            }, 2000);
        });
    });
});

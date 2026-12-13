import {testDone} from '../fixtures/test-done.js';
import path from 'node:path';
import {test} from 'vitest';
import assert from 'node:assert';
import makeTestStorage from '../fixtures/make-test-storage.js';
import {readFileToBuffer} from '../fixtures/readProjectFile.js';
import VirtualMachine from '../../src/index.js';

const uri = path.resolve(__dirname, '../fixtures/looks.sb2');
const project = readFileToBuffer(uri);

testDone('Running project should not emit project changed event', (t, done) => {
    const vm = new VirtualMachine();
    vm.attachStorage(makeTestStorage());

    let projectChanged = false;
    vm.on('PROJECT_CHANGED', () => {
        projectChanged = true;
    });

    // Evaluate playground data and exit
    vm.on('playgroundData', () => {
        assert.strictEqual(projectChanged, false);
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
            // The test in unit/project_load_changed_state.js tests
            // that loading a project does not emit a project changed
            // event. This setup tries to be agnostic of whether that
            // test is passing or failing.
            projectChanged = false;

            vm.greenFlag();

            // After two seconds, get playground data and stop
            setTimeout(() => {
                vm.getPlaygroundData();
                vm.stopAll();
            }, 2000);
        });
    });
});

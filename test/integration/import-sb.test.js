import {testDone} from '../fixtures/test-done.js';
import path from 'node:path';
import {test} from 'vitest';
import assert from 'node:assert';
import makeTestStorage from '../fixtures/make-test-storage.js';
import {readFileToBuffer} from '../fixtures/readProjectFile.js';
import VirtualMachine from '../../src/index.js';

const uri = path.resolve(__dirname, '../fixtures/single_sound.sb');
const project = readFileToBuffer(uri);

testDone('default', (t, done) => {
    const vm = new VirtualMachine();
    vm.attachStorage(makeTestStorage());

    // Evaluate playground data and exit
    vm.on('playgroundData', e => {
        const threads = JSON.parse(e.threads);
        assert.ok(threads.length === 0);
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

            const stageSounds = vm.runtime.targets[0].sprite.sounds;
            const firstSound = stageSounds[0];

            // Check that the sound has the correct md5
            // This md5 was obtained from the asset server
            assert.strictEqual(firstSound.md5, 'edb9713dedbe9a2e05c09e0540182ef1.wav');

            // After two seconds, get playground data and stop
            setTimeout(() => {
                vm.getPlaygroundData();
                vm.stopAll();
            }, 2000);
        });
    });
});

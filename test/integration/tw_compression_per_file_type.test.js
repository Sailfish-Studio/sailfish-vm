import {test} from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import VM from '../../src/virtual-machine.js';
import makeTestStorage from '../fixtures/make-test-storage.js';
import JSZip from '@sailfish/jszip';

test('saveProjectSb3() per-file compression', async () => {
    const vm = new VM();
    vm.attachStorage(makeTestStorage());
    const fixture = fs.readFileSync(path.join(__dirname, '../fixtures/tw-mixed-file-formats.sb3'));
    await vm.loadProject(fixture);
    const buffer = await vm.saveProjectSb3('arraybuffer');
    const zip = await JSZip.loadAsync(buffer);
    const isCompressed = pathInZip => {
        // note: uses JSZip private APIs, not very stable, but it should be okay...
        const file = zip.files[pathInZip];
        return file._data.compression.magic === '\x08\x00';
    };

    assert.ok(isCompressed('project.json'));
    assert.ok(isCompressed('5cb46ddd903fc2c9976ff881df9273c9.wav'));
    assert.ok(isCompressed('cd21514d0531fdffb22204e0ec5ed84a.svg'));

    assert.ok(!isCompressed('0b2e50ca4107ce57416e2ceb840a6347.jpg'));
    assert.ok(!isCompressed('5c8826d846c06dddeb77590e8792fb7d.png'));
});

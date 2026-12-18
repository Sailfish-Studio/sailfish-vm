import {test} from 'vitest';
import assert from 'node:assert';
import '../fixtures/tw_mock_blob.js'; // must load Blob before VM so JSZip thinks Blob is supported
import fs from 'node:fs';
import pathUtil from 'node:path';
import VirtualMachine from '../../src/virtual-machine.js';
import makeTestStorage from '../fixtures/make-test-storage.js';
import JSZip from '@sailfish/jszip';

const fixture = fs.readFileSync(pathUtil.join(__dirname, '..', 'fixtures', 'tw-save-project-sb3.sb3'));

test('saveProjectSb3', async () => {
    const vm = new VirtualMachine();
    vm.attachStorage(makeTestStorage());
    await vm.loadProject(fixture);

    // Test that it defaults to Blob
    // Note: we use a mock implementation of Blob in tests
    const blob = await vm.saveProjectSb3();
    assert.ok(blob instanceof Blob);

    const buffer = await vm.saveProjectSb3('arraybuffer');
    assert.ok(buffer instanceof ArrayBuffer);

    const base64 = await vm.saveProjectSb3('base64');
    assert.strictEqual(typeof base64, 'string');

    const zip = await JSZip.loadAsync(buffer);
    assert.strictEqual((await zip.file('project.json').async('string'))[0], '{');
    assert.strictEqual((await zip.file('d9c625ae1996b615a146ac2a7dbe74d7.svg').async('uint8array')).byteLength, 691);
    assert.strictEqual((await zip.file('cd21514d0531fdffb22204e0ec5ed84a.svg').async('uint8array')).byteLength, 202);
});

test('saveProjectSb3Stream', async t => {

    const vm = new VirtualMachine();
    vm.attachStorage(makeTestStorage());
    await vm.loadProject(fixture);

    let receivedDataEvent = false;
    const stream = await vm.saveProjectSb3Stream();
    stream.on('data', data => {
        if (receivedDataEvent) {
            return;
        }
        receivedDataEvent = true;
        assert.ok(data instanceof Uint8Array);
    });
    stream.resume();
    const buffer = await stream.accumulate();
    assert.ok(buffer instanceof ArrayBuffer);

    const stream2 = await vm.saveProjectSb3Stream('uint8array');
    const uint8array = await stream2.accumulate();
    assert.ok(uint8array instanceof Uint8Array);

    const zip = await JSZip.loadAsync(buffer);
    assert.strictEqual((await zip.file('project.json').async('string'))[0], '{');
    assert.strictEqual((await zip.file('d9c625ae1996b615a146ac2a7dbe74d7.svg').async('uint8array')).byteLength, 691);
    assert.strictEqual((await zip.file('cd21514d0531fdffb22204e0ec5ed84a.svg').async('uint8array')).byteLength, 202);
});

test('saveProjectSb3DontZip', async () => {
    const vm = new VirtualMachine();
    vm.attachStorage(makeTestStorage());
    await vm.loadProject(fixture);

    const map = vm.saveProjectSb3DontZip();
    assert.strictEqual(map['project.json'][0], '{'.charCodeAt(0));
    assert.strictEqual(map['d9c625ae1996b615a146ac2a7dbe74d7.svg'].byteLength, 691);
    assert.strictEqual(map['cd21514d0531fdffb22204e0ec5ed84a.svg'].byteLength, 202);

    // Make sure that the asset buffers returned are the exact same as the ones used internally, not copies.
    const costume = vm.runtime.targets[0].getCostumes()[0];
    assert.strictEqual(map['cd21514d0531fdffb22204e0ec5ed84a.svg'], costume.asset.data);
});

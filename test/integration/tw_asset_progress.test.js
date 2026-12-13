import {testDone} from '../fixtures/test-done.js';
import {test} from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import Runtime from '../../src/engine/runtime.js';
import VirtualMachine from '../../src/virtual-machine.js';
import makeTestStorage from '../fixtures/make-test-storage.js';
import AssetUtil from '../../src/util/tw-asset-util.js';

test('emitAssetProgress', () => {
    const vm = new VirtualMachine();

    let runtimeOK = false;
    let vmOK = false;
    vm.runtime.on('ASSET_PROGRESS', (finished, total) => {
        assert.strictEqual(finished, 1, 'runtime finished');
        assert.strictEqual(total, 2, 'runtime total');
        runtimeOK = true;
    });
    vm.on('ASSET_PROGRESS', (finished, total) => {
        assert.strictEqual(finished, 1, 'vm finished');
        assert.strictEqual(total, 2, 'vm total');
        vmOK = true;
    });

    vm.runtime.totalAssetRequests = 2;
    vm.runtime.finishedAssetRequests = 1;
    vm.runtime.emitAssetProgress();

    assert.ok(runtimeOK, 'runtime');
    assert.ok(vmOK, 'vm');
});

test('resetProgress', t => {

    const runtime = new Runtime();
    runtime.finishedAssetRequests = 10;
    runtime.totalAssetRequests = 10;

    runtime.on('ASSET_PROGRESS', (finished, total) => {
        assert.strictEqual(finished, 0, 'event finished');
        assert.strictEqual(total, 0, 'event total');
    });

    runtime.resetProgress();

    assert.strictEqual(runtime.finishedAssetRequests, 0, 'property finishedAssetRequests');
    assert.strictEqual(runtime.totalAssetRequests, 0, 'property totalAssetRequests');
});

test('dispose', t => {

    const runtime = new Runtime();
    runtime.resetProgress = () => {
        assert.ok(true);
    };
    runtime.dispose();
});

testDone('wrapAssetRequest', (t, done) => {
    const runtime = new Runtime();

    const log = [];
    runtime.on('ASSET_PROGRESS', (finished, total) => {
        log.push([finished, total]);
    });

    Promise.all([
        runtime.wrapAssetRequest(() => Promise.resolve(1)),
        runtime.wrapAssetRequest(() => Promise.resolve(2))
    ]).then(results => {
        assert.deepEqual(results, [1, 2]);

        // eslint-disable-next-line prefer-promise-reject-errors
        runtime.wrapAssetRequest(() => Promise.reject(3)).catch(error => {
            assert.strictEqual(error, 3);
            assert.deepEqual(log, [
                [0, 1],
                [0, 2],
                [1, 2],
                [2, 2],
                [2, 3],
                [3, 3]
            ]);
            done();
        });
    });
});

test('asset util emits progress', async () => {
    const runtime = new Runtime();

    const storage = makeTestStorage();
    storage.load = (assetType, assetId) => Promise.resolve({
        assetId
    });
    runtime.attachStorage(storage);

    const log = [];
    runtime.on('ASSET_PROGRESS', (finished, total) => {
        log.push([finished, total]);
    });

    await AssetUtil.getByMd5ext(runtime, null, runtime.storage.AssetType.SVG, 'abcdef.svg');
    assert.deepEqual(log, [
        [0, 1],
        [1, 1]
    ]);
});

//  For the next tests, we have some fixtures that contain 2 assets: 1 sound + 1 costume
// We'll just load them and make sure that each deserializer emits reasonable progress events
for (const format of ['sb', 'sb2', 'sb3']) {
    test(format, async () => {
        const fixture = fs.readFileSync(path.join(__dirname, `../fixtures/tw-asset-progress.${format}`));
        const vm = new VirtualMachine();
    
        const log = [];
        vm.on('ASSET_PROGRESS', (finished, total) => {
            log.push([finished, total]);
        });
    
        await vm.loadProject(fixture);
        assert.deepEqual(log, [
            [0, 0], // loadProject() implies dispose()
            [0, 1],
            [0, 2],
            [1, 2],
            [2, 2]
        ]);
    });
}

import {test} from 'vitest';
import assert from 'node:assert';
import JSZip from '@sailfish/jszip';
import makeTestStorage from '../fixtures/make-test-storage.js';
import AssetUtil from '../../src/util/tw-asset-util.js';
import Runtime from '../../src/engine/runtime.js';

test('getByMd5ext from zip root', async () => {
    const rt = new Runtime();
    rt.attachStorage(makeTestStorage());
    rt.storage.load = () => assert.fail('should not call storage.load()');

    const zip = new JSZip();
    zip.file('00000000000000000000000000000000.svg', new Uint8Array([1, 2, 3]));

    const asset = await AssetUtil.getByMd5ext(
        rt, zip, rt.storage.AssetType.SVG, '00000000000000000000000000000000.svg'
    );
    assert.deepEqual(asset.data, new Uint8Array([1, 2, 3]));
});

test('getByMd5ext from zip subdirectory', async () => {
    const rt = new Runtime();
    rt.attachStorage(makeTestStorage());
    rt.storage.load = () => assert.fail('should not call storage.load()');

    const zip = new JSZip();
    zip.file('folder/00000000000000000000000000000000.svg', new Uint8Array([25, 26, 27]));

    const asset = await AssetUtil.getByMd5ext(
        rt, zip, rt.storage.AssetType.SVG, '00000000000000000000000000000000.svg'
    );
    assert.deepEqual(asset.data, new Uint8Array([25, 26, 27]));
});

test('getByMd5ext from storage with null zip', async t => {

    const rt = new Runtime();
    rt.attachStorage(makeTestStorage());

    rt.storage.load = (assetType, md5, ext) => {
        assert.strictEqual(assetType, rt.storage.AssetType.SVG);
        assert.strictEqual(md5, '00000000000000000000000000000000');
        assert.strictEqual(ext, 'svg');
        return Promise.resolve({
            fromStorage: true
        });
    };

    const asset = await AssetUtil.getByMd5ext(
        rt, null, rt.storage.AssetType.SVG, '00000000000000000000000000000000.svg'
    );
    assert.ok(asset.fromStorage);
});

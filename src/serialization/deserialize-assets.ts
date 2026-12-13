import JSZip from '@sailfish/jszip';
import log from '../util/log.js';

/** A file inside a zip archive. */
interface ZipFileLike {
    async (type: 'uint8array'): Promise<Uint8Array>;
}

/** Minimal JSZip surface used for asset lookup. */
interface ZipLike {
    file (name: string | RegExp): ZipFileLike[] | ZipFileLike | null;
}

/** A scratch-storage asset. */
interface AssetLike {
    assetId: string;
    dataFormat: string;
}

/** Minimal scratch-storage surface used for asset creation. */
interface StorageLike {
    DataFormat: {MP3: string; WAV: string};
    AssetType: {Sound: string; ImageVector: string; ImageBitmap: string};
    createAsset (
        assetType: string,
        dataFormat: string,
        data: Uint8Array,
        assetId: string | null,
        generateId?: boolean
    ): Promise<AssetLike>;
}

/** Minimal runtime surface used for asset deserialization. */
interface DeserializeRuntime {
    storage?: StorageLike | null;
}

/** Descriptor for a sound from an sb3 file. */
interface SoundDescriptor {
    name: string;
    md5: string;
    dataFormat: string;
    asset?: unknown;
    assetId?: string;
}

/** Descriptor for a costume from an sb3 file. */
interface CostumeDescriptor {
    name: string;
    assetId: string;
    dataFormat: string;
    md5?: string;
    textLayerMD5?: string;
    asset?: {
        assetType: string;
        dataFormat: string;
        data: Record<string, number>;
    };
    textLayerAsset?: unknown;
}

/** @returns the first file matching the given name, or null. */
const findZipFile = (zip: ZipLike, fileName: string | undefined): ZipFileLike | null => {
    if (!fileName) return null;
    const found = zip.file(fileName);
    if (Array.isArray(found)) return found[0] ?? null;
    return found;
};

/**
 * Deserializes sound from file into storage cache so that it can be loaded into the runtime.
 * @param sound Descriptor for sound from sb3 file
 * @param runtime The runtime containing the storage to cache the sounds in
 * @param zip The zip containing the sound file being described by `sound`
 * @param assetFileName Optional file name for the given asset
 * @returns Promise that resolves after the described sound has been stored into the runtime storage cache, the
 * sound was already stored, or an error has occurred.
 */
const deserializeSound = function (
    sound: SoundDescriptor,
    runtime: DeserializeRuntime,
    zip: ZipLike | null | undefined,
    assetFileName?: string
): Promise<unknown> {
    const fileName = assetFileName ? assetFileName : sound.md5;
    const storage = runtime.storage;
    if (!storage) {
        log.warn('No storage module present; cannot load sound asset: ', fileName);
        return Promise.resolve(null);
    }

    if (!zip) { // Zip will not be provided if loading project json from server
        return Promise.resolve(null);
    }

    let soundFile = findZipFile(zip, fileName);
    if (!soundFile) {
        // look for assetfile in a flat list of files, or in a folder
        const fileMatch = new RegExp(`^([^/]*/)?${fileName}$`);
        const matches = zip.file(fileMatch);
        soundFile = Array.isArray(matches) ? (matches[0] ?? null) : matches; // use first matching file
    }

    if (!soundFile) {
        log.error(`Could not find sound file associated with the ${sound.name} sound.`);
        return Promise.resolve(null);
    }

    if (!(JSZip as unknown as {support: {uint8array: boolean}}).support.uint8array) {
        log.error('JSZip uint8array is not supported in this browser.');
        return Promise.resolve(null);
    }

    const dataFormat = sound.dataFormat.toLowerCase() === 'mp3' ?
        storage.DataFormat.MP3 : storage.DataFormat.WAV;
    return soundFile.async('uint8array').then(data => storage.createAsset(
        storage.AssetType.Sound,
        dataFormat,
        data,
        null,
        true
    ))
        .then(asset => {
            sound.asset = asset;
            sound.assetId = asset.assetId;
            sound.md5 = `${asset.assetId}.${asset.dataFormat}`;
        });
};

/**
 * Deserializes costume from file into storage cache so that it can be loaded into the runtime.
 * @param costume Descriptor for costume from sb3 file
 * @param runtime The runtime containing the storage to cache the costumes in
 * @param zip The zip containing the costume file being described by `costume`
 * @param assetFileName Optional file name for the given asset
 * @param textLayerFileName Optional file name for the given asset's text layer (sb2 only)
 * @returns Promise that resolves after the described costume has been stored into the runtime storage cache, the
 * costume was already stored, or an error has occurred.
 */
const deserializeCostume = function (
    costume: CostumeDescriptor,
    runtime: DeserializeRuntime,
    zip: ZipLike | null | undefined,
    assetFileName?: string,
    textLayerFileName?: string
): Promise<unknown> {
    const storage = runtime.storage;
    const assetId = costume.assetId;
    const fileName = assetFileName ? assetFileName :
        `${assetId}.${costume.dataFormat}`;

    if (!storage) {
        log.warn('No storage module present; cannot load costume asset: ', fileName);
        return Promise.resolve(null);
    }

    if (costume.asset) {
        // When uploading a sprite from an image file, the asset data will be provided
        // @todo Cache the asset data somewhere and pull it out here
        return Promise.resolve(storage.createAsset(
            costume.asset.assetType,
            costume.asset.dataFormat,
            new Uint8Array(Object.keys(costume.asset.data).map(key => costume.asset!.data[key] as number)),
            null,
            true
        )).then(asset => {
            costume.asset = asset as unknown as CostumeDescriptor['asset'];
            costume.assetId = asset.assetId;
            costume.md5 = `${asset.assetId}.${asset.dataFormat}`;
        });
    }

    if (!zip) {
        // Zip will not be provided if loading project json from server
        return Promise.resolve(null);
    }

    let costumeFile = findZipFile(zip, fileName);
    if (!costumeFile) {
        // look for assetfile in a flat list of files, or in a folder
        const fileMatch = new RegExp(`^([^/]*/)?${fileName}$`);
        const matches = zip.file(fileMatch);
        costumeFile = Array.isArray(matches) ? (matches[0] ?? null) : matches; // use the first matched file
    }

    if (!costumeFile) {
        log.error(`Could not find costume file associated with the ${costume.name} costume.`);
        return Promise.resolve(null);
    }
    let assetType: string | null = null;
    const costumeFormat = costume.dataFormat.toLowerCase();
    if (costumeFormat === 'svg') {
        assetType = storage.AssetType.ImageVector;
    } else if (['png', 'bmp', 'jpeg', 'jpg', 'gif'].indexOf(costumeFormat) >= 0) {
        assetType = storage.AssetType.ImageBitmap;
    } else {
        log.error(`Unexpected file format for costume: ${costumeFormat}`);
    }
    if (!(JSZip as unknown as {support: {uint8array: boolean}}).support.uint8array) {
        log.error('JSZip uint8array is not supported in this browser.');
        return Promise.resolve(null);
    }

    // textLayerMD5 exists if there is a text layer, which is a png of text from Scratch 1.4
    // that was opened in Scratch 2.0. In this case, set costume.textLayerAsset.
    let textLayerFilePromise: Promise<unknown>;
    if (costume.textLayerMD5) {
        const textLayerFile = findZipFile(zip, textLayerFileName);
        if (!textLayerFile) {
            log.error(`Could not find text layer file associated with the ${costume.name} costume.`);
            return Promise.resolve(null);
        }
        textLayerFilePromise = textLayerFile.async('uint8array')
            .then(data => storage.createAsset(
                storage.AssetType.ImageBitmap,
                'png',
                data,
                costume.textLayerMD5 as string
            ))
            .then(asset => {
                costume.textLayerAsset = asset;
            });
    } else {
        textLayerFilePromise = Promise.resolve(null);
    }

    return Promise.all([textLayerFilePromise,
        costumeFile.async('uint8array')
            .then(data => storage.createAsset(
                assetType as string,
                // TODO eventually we want to map non-png's to their actual file types?
                costumeFormat,
                data,
                null,
                true
            ))
            .then(asset => {
                costume.asset = asset as unknown as CostumeDescriptor['asset'];
                costume.assetId = asset.assetId;
                costume.md5 = `${asset.assetId}.${asset.dataFormat}`;
            })
    ]);
};

export default {
    deserializeSound,
    deserializeCostume
};

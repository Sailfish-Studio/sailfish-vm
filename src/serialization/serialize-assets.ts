/** A stored asset (from scratch-storage). */
export interface AssetData {
    assetId: string;
    dataFormat: string;
    data: Uint8Array;
}

/** An asset descriptor attached to a costume or sound. */
export interface AssetDescriptor {
    broken?: {asset?: AssetData};
    asset?: AssetData;
}

/** A costume or sound list owner. */
interface AssetTarget {
    sprite: {
        sounds?: AssetDescriptor[];
        costumes?: AssetDescriptor[];
    };
}

/** Minimal runtime surface used for asset serialization. */
interface SerializeRuntime {
    getTargetById (targetId: string): AssetTarget | null | undefined;
    targets: AssetTarget[];
}

/** A serialized file descriptor. */
export interface FileDescriptor {
    fileName: string;
    fileContent: Uint8Array;
}

/**
 * Serialize all the assets of the given type ('sounds' or 'costumes')
 * in the provided runtime into an array of file descriptors.
 * @param runtime The runtime with the assets to be serialized
 * @param assetType The type of assets to be serialized: 'sounds' | 'costumes'
 * @param optTargetId Optional target id to serialize assets for
 * @returns An array of file descriptors for each asset
 */
const serializeAssets = function (
    runtime: SerializeRuntime,
    assetType: 'sounds' | 'costumes',
    optTargetId?: string
): FileDescriptor[] {
    const targets = optTargetId ? [runtime.getTargetById(optTargetId)] : runtime.targets;
    const assetDescs: FileDescriptor[] = [];
    for (let i = 0; i < targets.length; i++) {
        const currTarget = targets[i];
        if (!currTarget) continue;
        const currAssets = currTarget.sprite[assetType] || [];
        for (let j = 0; j < currAssets.length; j++) {
            const currAsset = currAssets[j] as AssetDescriptor;
            const asset = currAsset.broken ? currAsset.broken.asset : currAsset.asset;
            if (asset) {
                // Serialize asset if it exists, otherwise skip
                assetDescs.push({
                    fileName: `${asset.assetId}.${asset.dataFormat}`,
                    fileContent: asset.data
                });
            }
        }
    }
    return assetDescs;
};

/**
 * Serialize all the sounds in the provided runtime or, if a target id is provided,
 * in the specified target into an array of file descriptors.
 * @param runtime The runtime with the sounds to be serialized
 * @param optTargetId Optional targetid for serializing sounds of a single target
 * @returns An array of file descriptors for each sound
 */
const serializeSounds = function (runtime: SerializeRuntime, optTargetId?: string): FileDescriptor[] {
    return serializeAssets(runtime, 'sounds', optTargetId);
};

/**
 * Serialize all the costumes in the provided runtime into an array of file
 * descriptors.
 * @param runtime The runtime with the costumes to be serialized
 * @param optTargetId Optional targetid for serializing costumes of a single target
 * @returns An array of file descriptors for each costume
 */
const serializeCostumes = function (runtime: SerializeRuntime, optTargetId?: string): FileDescriptor[] {
    return serializeAssets(runtime, 'costumes', optTargetId);
};

export {serializeAssets};
export default {
    serializeSounds,
    serializeCostumes
};

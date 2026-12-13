import StringUtil from './string-util.js';

/** A file inside a zip archive. */
interface ZipFile {
    async (type: 'uint8array'): Promise<Uint8Array>;
}

/** Minimal JSZip surface used to look up assets. */
export interface ZipLike {
    file (name: string | RegExp): ZipFile[] | ZipFile | null;
}

/** Minimal storage surface used to create/load assets. */
export interface StorageLike {
    createAsset (
        assetType: string,
        dataFormat: string,
        data: Uint8Array,
        assetId: string,
        generateId: boolean
    ): unknown;
    load (assetType: string, md5: string, ext: string): Promise<unknown>;
}

/** Minimal runtime surface used to load assets. */
export interface AssetRuntime {
    storage: StorageLike;
    wrapAssetRequest<T> (request: () => Promise<T>): Promise<T>;
}

class AssetUtil {
    /**
     * @param runtime runtime with storage attached
     * @param zip optional JSZip to search for asset in
     * @param assetType scratch-storage asset type
     * @param md5ext full md5 with file extension
     * @returns scratch-storage asset object
     */
    static getByMd5ext (
        runtime: AssetRuntime,
        zip: ZipLike | null | undefined,
        assetType: string,
        md5ext: string
    ): Promise<unknown> {
        const idParts = StringUtil.splitFirst(md5ext, '.');
        const md5 = idParts[0] as string;
        const ext = (idParts[1] as string).toLowerCase();

        if (zip) {
            // Search the root of the zip
            let file = zip.file(md5ext);

            // Search subfolders of the zip
            // This matches behavior of deserialize-assets.js
            if (!file) {
                const fileMatch = new RegExp(`^([^/]*/)?${md5ext}$`);
                const matches = zip.file(fileMatch);
                file = Array.isArray(matches) ? (matches[0] ?? null) : matches;
            }

            const zipFile = Array.isArray(file) ? file[0] : file;
            if (zipFile) {
                return runtime.wrapAssetRequest(() => zipFile.async('uint8array').then(data => runtime.storage.createAsset(
                    assetType,
                    ext,
                    data,
                    md5,
                    false
                )));
            }
        }

        return runtime.wrapAssetRequest(() => runtime.storage.load(assetType, md5, ext));
    }
}

export default AssetUtil;

import EventEmitter from 'events';
import AssetUtil from '../util/tw-asset-util.js';
import type {AssetRuntime, ZipLike} from '../util/tw-asset-util.js';
import StringUtil from '../util/string-util.js';
import log from '../util/log.js';

/*
 * In general in this file, note that font names in browsers are case-insensitive
 * but are whitespace-sensitive.
 */

/** A font known to the VM. */
export interface InternalFont {
    /** True if the font is built in to the system. */
    system: boolean;
    /** The font's name. */
    family: string;
    /** Fallback font family list. */
    fallback: string;
    /** scratch-storage asset if system: false */
    asset?: AssetLike;
}

/** Minimal asset surface used by font management. */
export interface AssetLike {
    data: Uint8Array | null;
    dataFormat: string | null;
    assetId: string;
    encodeDataURI (): string;
}

/** Minimal renderer surface used by font management. */
interface FontRenderer {
    setCustomFonts? (fontfaces: Record<string, string>): Promise<unknown>;
}

/** Minimal runtime surface used by font management. */
interface FontManagerRuntime {
    renderer?: FontRenderer | null;
    storage: AssetRuntime['storage'] & {AssetType: {Font: string}};
    wrapAssetRequest<T> (request: () => Promise<T>): Promise<T>;
}

/** A font entry as exposed to consumers (renderer / GUI). */
export interface FontDescription {
    system: boolean;
    name: string;
    family: string;
    data: Uint8Array | null;
    format: string | null;
}

/** Serialized font entry used in project.json. */
interface SerializedFont {
    system: boolean;
    family: string;
    fallback: string;
    md5ext?: string;
}

/**
 * @param font - untrusted font name
 * @returns the font name with characters not allowed in a CSS family removed
 */
const removeInvalidCharacters = (font: string): string => font.replace(/[^-\w ]/g, '');

/**
 * @param fonts - list to modify in-place
 * @param newFont - font to add
 * @returns the previous font with the same family, if any
 */
const addOrUpdateFont = (fonts: InternalFont[], newFont: InternalFont): InternalFont | undefined => {
    let oldFont: InternalFont | undefined;
    const oldIndex = fonts.findIndex(i => i.family.toLowerCase() === newFont.family.toLowerCase());
    if (oldIndex !== -1) {
        oldFont = fonts[oldIndex];
        fonts.splice(oldIndex, 1);
    }
    fonts.push(newFont);
    return oldFont;
};

class FontManager extends EventEmitter {
    runtime: FontManagerRuntime;
    fonts: InternalFont[];
    restrictedFonts: Set<string>;

    /**
     * @param runtime - owning runtime
     */
    constructor (runtime: FontManagerRuntime) {
        super();

        this.runtime = runtime;
        this.fonts = [];
        /**
         * All entries should be lowercase.
         */
        this.restrictedFonts = new Set();
    }

    /**
     * Prevents a family from being overridden by a custom font. The project may still use it as a system font.
     * @param family - font family
     */
    restrictFont (family: string): void {
        if (!this.isValidSystemFont(family)) {
            throw new Error('Invalid font');
        }

        this.restrictedFonts.add(family.toLowerCase());

        const oldLength = this.fonts.length;
        this.fonts = this.fonts.filter(font => font.system || this.isValidCustomFont(font.family));
        if (this.fonts.length !== oldLength) {
            this.updateRenderer();
            this.changed();
        }
    }

    /**
     * @param family Untrusted font name input
     * @returns true if the family is valid for a system font
     */
    isValidSystemFont (family: string): boolean {
        return /^[-\w ]+$/.test(family);
    }

    /**
     * @param family Untrusted font name input
     * @returns true if the family is valid for a custom font
     */
    isValidCustomFont (family: string): boolean {
        return /^[-\w ]+$/.test(family) && !this.restrictedFonts.has(family.toLowerCase());
    }

    /**
     * @deprecated only exists for extension compatibility, use isValidSystemFont or isValidCustomFont instead
     * @param family - font family
     * @returns whether the family is a valid system and custom font
     */
    isValidFamily (family: string): boolean {
        return this.isValidSystemFont(family) && this.isValidCustomFont(family);
    }

    /**
     * @param family Untrusted font name input
     * @returns a system font name that is not in use yet
     */
    getUnusedSystemFont (family: string): string {
        return StringUtil.caseInsensitiveUnusedName(
            removeInvalidCharacters(family),
            this.fonts.map(i => i.family)
        );
    }

    /**
     * @param family Untrusted font name input
     * @returns a custom font name that is not in use yet
     */
    getUnusedCustomFont (family: string): string {
        return StringUtil.caseInsensitiveUnusedName(
            removeInvalidCharacters(family),
            [
                ...this.fonts.map(i => i.family),
                ...this.restrictedFonts
            ]
        );
    }

    /**
     * @param family - font family
     * @returns whether the font is known
     */
    hasFont (family: string): boolean {
        return !!this.fonts.find(i => i.family.toLowerCase() === family.toLowerCase());
    }

    changed (): void {
        this.emit('change');
    }

    /**
     * @param family - font family
     * @param fallback - fallback font family list
     */
    addSystemFont (family: string, fallback: string): void {
        if (!this.isValidSystemFont(family)) {
            throw new Error('Invalid system font family');
        }
        const oldFont = addOrUpdateFont(this.fonts, {
            system: true,
            family,
            fallback
        });
        if (oldFont && !oldFont.system) {
            this.updateRenderer();
        }
        this.changed();
    }

    /**
     * @param family - font family
     * @param fallback - fallback font family list
     * @param asset scratch-storage asset
     * @returns Resolves when the font is ready.
     */
    addCustomFont (family: string, fallback: string, asset: AssetLike): Promise<unknown> {
        if (!this.isValidCustomFont(family)) {
            throw new Error('Invalid custom font family');
        }
        addOrUpdateFont(this.fonts, {
            system: false,
            family,
            fallback,
            asset
        });
        const promise = this.updateRenderer();
        this.changed();
        return promise;
    }

    /**
     * @returns the fonts as described to consumers
     */
    getFonts (): FontDescription[] {
        return this.fonts.map(font => ({
            system: font.system,
            name: font.family,
            family: `"${font.family}", ${font.fallback}`,
            data: font.asset ? font.asset.data : null,
            format: font.asset ? font.asset.dataFormat : null
        }));
    }

    /**
     * @param index Corresponds to index from getFonts()
     */
    deleteFont (index: number): void {
        const [removed] = this.fonts.splice(index, 1);
        if (removed && !removed.system) {
            this.updateRenderer();
        }
        this.changed();
    }

    clear (): void {
        const hadNonSystemFont = this.fonts.some(i => !i.system);
        this.fonts = [];
        if (hadNonSystemFont) {
            this.updateRenderer();
        }
        this.changed();
    }

    /**
     * @returns Resolves when fonts are ready.
     */
    updateRenderer (): Promise<unknown> {
        if (!this.runtime.renderer || !this.runtime.renderer.setCustomFonts) {
            return Promise.resolve();
        }

        const fontfaces: Record<string, string> = {};
        for (const font of this.fonts) {
            if (!font.system) {
                const uri = (font.asset as AssetLike).encodeDataURI();
                const fontface = `@font-face { font-family: "${font.family}"; src: url("${uri}"); }`;
                const family = `"${font.family}", ${font.fallback}`;
                fontfaces[family] = fontface;
            }
        }
        return this.runtime.renderer.setCustomFonts(fontfaces);
    }

    /**
     * Get data to save in project.json and sb3 files.
     * @returns serialized fonts, or null when there are none
     */
    serializeJSON (): SerializedFont[] | null {
        if (this.fonts.length === 0) {
            return null;
        }

        return this.fonts.map(font => {
            const serialized: SerializedFont = {
                system: font.system,
                family: font.family,
                fallback: font.fallback
            };

            if (!font.system) {
                const asset = font.asset as AssetLike;
                serialized.md5ext = `${asset.assetId}.${asset.dataFormat}`;
            }

            return serialized;
        });
    }

    /**
     * @returns list of scratch-storage assets
     */
    serializeAssets (): AssetLike[] {
        return this.fonts
            .filter(i => !i.system)
            .map(i => i.asset as AssetLike);
    }

    /**
     * @param json - serialized fonts from project.json
     * @param zip - optional project zip
     * @param keepExisting - whether to keep already loaded fonts
     */
    async deserialize (json: unknown, zip?: ZipLike, keepExisting?: boolean): Promise<void> {
        if (!keepExisting) {
            this.clear();
        }

        if (!Array.isArray(json)) {
            return;
        }

        const fontPromises: Array<Promise<unknown>> = [];
        for (const font of json) {
            if (!font || typeof font !== 'object') {
                continue;
            }

            try {
                const record = font as Record<string, unknown>;
                const system = record.system;
                const family = record.family;
                const fallback = record.fallback;
                if (
                    typeof system !== 'boolean' ||
                    typeof family !== 'string' ||
                    typeof fallback !== 'string' ||
                    this.hasFont(family)
                ) {
                    continue;
                }

                if (system) {
                    this.addSystemFont(family, fallback);
                } else {
                    const md5ext = record.md5ext;
                    if (typeof md5ext !== 'string') {
                        continue;
                    }

                    const asset = await AssetUtil.getByMd5ext(
                        this.runtime,
                        zip,
                        this.runtime.storage.AssetType.Font,
                        md5ext
                    ) as AssetLike;
                    fontPromises.push(this.addCustomFont(family, fallback, asset));
                }
            } catch (e) {
                log.error('could not add font', e);
            }
        }

        await Promise.all(fontPromises);
    }
}

export default FontManager;

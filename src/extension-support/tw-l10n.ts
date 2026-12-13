import formatMessage from 'format-message';

/** A message descriptor as accepted by translate(). */
interface TranslateMessage {
    default: string;
    id?: string;
    description?: string;
}

/** A VM-like object used to derive the current locale. */
interface TranslateVM {
    getLocale (): string;
    on (event: string, handler: () => void): void;
}

/** The translate function created by {@link createTranslate}. */
export interface Translate {
    (message: TranslateMessage | string, args?: Record<string, unknown>): string;
    setup (translations?: Record<string, unknown> | null): void;
    language: string;
}

/**
 * @param vm - optional VM used for locale and locale change events
 * @returns the translate function
 */
const createTranslate = (vm: TranslateVM | null): Translate => {
    const namespace = formatMessage.namespace();

    const translate = (message: TranslateMessage | string, args?: Record<string, unknown>): string => {
        let descriptor: TranslateMessage;
        if (message && typeof message === 'object') {
            // already in the expected format
            descriptor = message;
        } else if (typeof message === 'string') {
            descriptor = {
                default: message
            };
        } else {
            throw new Error('unsupported data type in translate()');
        }
        return namespace(descriptor, args) as string;
    };

    const generateId = (defaultMessage: string): string => `_${defaultMessage}`;

    const getLocale = (): string => {
        if (vm) return vm.getLocale();
        if (typeof navigator !== 'undefined') return navigator.language;
        return 'en';
    };

    let storedTranslations: Record<string, unknown> = {};
    translate.setup = (newTranslations?: Record<string, unknown> | null): void => {
        if (newTranslations) {
            storedTranslations = newTranslations;
        }
        namespace.setup({
            locale: getLocale(),
            missingTranslation: 'ignore',
            generateId,
            translations: storedTranslations as never
        });
    };

    Object.defineProperty(translate, 'language', {
        configurable: true,
        enumerable: true,
        get: () => getLocale()
    });

    translate.setup({});

    if (vm) {
        vm.on('LOCALE_CHANGED', () => {
            translate.setup(null);
        });
    }

    return translate as Translate;
};

export default createTranslate;

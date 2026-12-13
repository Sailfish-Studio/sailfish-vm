import formatMessage from 'format-message';

/** A translatable message descriptor. */
export interface MessageDescriptor {
    id: string;
    default: string;
    description?: string;
}

/**
 * Check if `maybeMessage` looks like a message object, and if so pass it to `formatMessage`.
 * Otherwise, return `maybeMessage` as-is.
 * @param maybeMessage - something that might be a message descriptor object.
 * @param args - the arguments to pass to `formatMessage` if it gets called.
 * @param locale - the locale to pass to `formatMessage` if it gets called.
 * @returns the formatted message OR the original `maybeMessage` input.
 */
const maybeFormatMessage = function (
    maybeMessage: unknown,
    args?: Record<string, unknown>,
    locale?: string
): unknown {
    const message = maybeMessage as MessageDescriptor | null;
    if (message && message.id && message.default) {
        return formatMessage(message, args, locale);
    }
    return maybeMessage;
};

export default maybeFormatMessage;

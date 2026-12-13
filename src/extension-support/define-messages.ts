/**
 * A single translatable message descriptor.
 */
export interface MessageDescriptor {
    /** The translator-friendly unique ID of this message. */
    id: string;
    /** The message text in the default language (English). */
    default: string;
    /** A description of this message to help translators understand the context. */
    description?: string;
}

/**
 * This is a hook for extracting messages from extension source files.
 * This function simply returns the message descriptor map object that's passed in.
 * @param messages - the messages to be defined.
 * @returns the input, unprocessed.
 */
const defineMessages = <T extends Record<string, MessageDescriptor>> (messages: T): T => messages;

export default defineMessages;

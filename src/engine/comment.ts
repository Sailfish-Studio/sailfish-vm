/**
 * @fileoverview
 * Object representing a Scratch Comment (block or workspace).
 */

import uid from '../util/uid.js';
import xmlEscape from '../util/xml-escape.js';

class Comment {
    id: string;
    text: string | null;
    x: number;
    y: number;
    width: number;
    height: number;
    minimized: boolean;
    blockId: string | null;

    /**
     * @param id Id of the comment.
     * @param text Text content of the comment.
     * @param x X position of the comment on the workspace.
     * @param y Y position of the comment on the workspace.
     * @param width The width of the comment when it is full size.
     * @param height The height of the comment when it is full size.
     * @param minimized Whether the comment is minimized.
     */
    constructor (
        id: string | null | undefined,
        text: string | null,
        x: number,
        y: number,
        width: number,
        height: number,
        minimized?: boolean
    ) {
        this.id = id || uid();
        this.text = text;
        this.x = x;
        this.y = y;
        this.width = Math.max(Number(width), Comment.MIN_WIDTH);
        this.height = Math.max(Number(height), Comment.MIN_HEIGHT);
        this.minimized = minimized || false;
        this.blockId = null;
    }

    toXML (): string {
        return `<comment id="${this.id}" x="${this.x}" y="${
            this.y}" w="${this.width}" h="${this.height}" pinned="${
            this.blockId !== null}" minimized="${this.minimized}">${xmlEscape(String(this.text ?? ''))}</comment>`;
    }

    // TODO choose min and defaults for width and height
    static get MIN_WIDTH (): number {
        return 20;
    }

    static get MIN_HEIGHT (): number {
        return 20;
    }

    static get DEFAULT_WIDTH (): number {
        return 100;
    }

    static get DEFAULT_HEIGHT (): number {
        return 100;
    }

}

export default Comment;

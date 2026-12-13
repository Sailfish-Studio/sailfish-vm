// We want to preserve the rotation center of exported SVGs when they are later imported.
// Unfortunately, the SVG itself does not have sufficient information to accomplish this.
// Instead we must add a small amount of extra information to the end of exported SVGs
// that can be read on import.

// Using literal HTML comments tokens will cause this script to be very hard to inline in
// a <script> element, so we'll instead do this terrible hack which the minifier probably
// won't be able to optimize away.
const HTML_COMMENT_START = `<!${'-'.repeat(2)}`;
const HTML_COMMENT_END = `${'-'.repeat(2)}>`;

const regex = new RegExp(
    `${HTML_COMMENT_START}rotationCenter:(-?[\\d\\.]+):(-?[\\d\\.]+)${HTML_COMMENT_END}$`
);

/** A costume as needed by the export code. */
export interface ExportCostume {
    asset: {data: Uint8Array};
    dataFormat: string;
    rotationCenterX: number;
    rotationCenterY: number;
}

/**
 * @param svgString SVG source
 * @returns The detected rotation center of the SVG, if any.
 */
const parseVectorMetadata = (svgString: string): [number, number] | null => {
    // TODO: see if this is slow on large strings
    const match = svgString.match(regex);
    if (!match) {
        return null;
    }

    const detectedX = +(match[1] as string);
    const detectedY = +(match[2] as string);
    if (Number.isNaN(detectedX) || Number.isNaN(detectedY)) {
        return null;
    }

    return [detectedX, detectedY];
};

/**
 * @param costume scratch-vm costume object
 * @returns Binary data to export
 */
const exportCostume = (costume: ExportCostume): Uint8Array => {
    const originalData = costume.asset.data;

    if (costume.dataFormat !== 'svg') {
        return originalData;
    }

    let decodedData = new TextDecoder().decode(originalData);

    // It's okay that the regex isn't global because it can only match one item anyways.
    decodedData = decodedData.replace(regex, '');

    const centerX = costume.rotationCenterX;
    const centerY = costume.rotationCenterY;
    const extraData = `${HTML_COMMENT_START}rotationCenter:${centerX}:${centerY}${HTML_COMMENT_END}`;
    decodedData += extraData;

    return new TextEncoder().encode(decodedData);
};

export {parseVectorMetadata, exportCostume};
export default {
    parseVectorMetadata,
    exportCostume
};

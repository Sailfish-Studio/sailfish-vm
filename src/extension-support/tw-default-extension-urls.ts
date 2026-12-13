// If a project uses an extension but does not specify a URL, it will default to
// the URLs given here, if it exists. This is useful for compatibility with other mods.

import {EXTENSIONS_ORIGIN} from '../service-endpoints.js';

const defaults: Record<string, string> = {
    // Box2D (`griffpatch`) is not listed here because our extension is not actually
    // compatible with the original version due to fields vs inputs.

    // Scratch Lab Animated Text
    text: `${EXTENSIONS_ORIGIN}/lab/text.js`,

    // Turboloader's AudioStream
    audiostr: `${EXTENSIONS_ORIGIN}/turboloader/audiostream.js`,

    // Face Sensing
    faceSensing: `${EXTENSIONS_ORIGIN}/lab/face-sensing.js`,

    // Video Sprites
    videoSprites: `${EXTENSIONS_ORIGIN}/lab/video-sprites.js`
};

export default defaults;

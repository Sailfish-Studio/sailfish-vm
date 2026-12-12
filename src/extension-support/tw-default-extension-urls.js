// If a project uses an extension but does not specify a URL, it will default to
// the URLs given here, if it exists. This is useful for compatibility with other mods.

import {EXTENSIONS_ORIGIN} from '../service-endpoints.js';

const defaults = {
    // Box2D (`griffpatch`) is not listed here because our extension is not actually
    // compatible with the original version due to fields vs inputs.

    // Scratch Lab Animated Text - https://lab.scratch.mit.edu/text/
    text: `${EXTENSIONS_ORIGIN}/lab/text.js`,

    // Turboloader's AudioStream
    audiostr: `${EXTENSIONS_ORIGIN}/turboloader/audiostream.js`,

    // Face Sensing - https://lab.scratch.mit.edu/face/ - https://scratch.mit.edu/discuss/topic/842592/
    faceSensing: `${EXTENSIONS_ORIGIN}/lab/face-sensing.js`,

    // Video Sprites - https://lab.scratch.mit.edu/videosprites/
    videoSprites: `${EXTENSIONS_ORIGIN}/lab/video-sprites.js`
};

export default defaults;

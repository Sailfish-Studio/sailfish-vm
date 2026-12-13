import {test} from 'vitest';
import Runtime from '../../src/engine/runtime.js';

test('isDown does not error before project loads', () => {
    const rt = new Runtime();
    rt.ioDevices.mouse.postData({
        isDown: true,
        x: 20,
        y: 20,
        canvasWidth: 100,
        canvasHeight: 100
    });
});

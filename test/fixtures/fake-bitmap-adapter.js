import { BitmapAdapter } from '@sailfish/svg';

FakeBitmapAdapter.prototype.resize = function (canvas) {
    return canvas;
};

export default FakeBitmapAdapter;
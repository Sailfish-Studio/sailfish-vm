// 可被外部通过 `vm.runtime.platform` 读取。
import {WEBSITE} from '../service-endpoints.js';

export interface PlatformInfo {
    name: string;
    url: string;
}

const platform: PlatformInfo = {
    name: 'Sailfish Studio',
    url: WEBSITE
};

export default platform;

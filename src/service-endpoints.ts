// 对外服务地址的唯一来源（与编辑器侧的 src/lib/service-endpoints.js 对应）。
// @constraint 业务代码里不再出现硬编码域名，需要覆盖时用 VITE_ 环境变量。
interface ImportMetaEnvLike {
    [key: string]: string | undefined;
}

const env: ImportMetaEnvLike = (
    (typeof import.meta !== 'undefined' && (import.meta as {env?: ImportMetaEnvLike}).env) || {}
);

const pick = (key: string, fallback: string): string => env[key] || fallback;

export const ORG_GITHUB_URL = 'https://github.com/Sailfish-Studio';
export const WEBSITE = pick('VITE_SAILFISH_WEBSITE', ORG_GITHUB_URL);
export const EXTENSIONS_ORIGIN = pick('VITE_SAILFISH_EXTENSIONS_ORIGIN', 'https://extensions.turbowarp.org');

// Scratch Link 设备管理服务的 WebSocket 地址（BLE/BT 硬件扩展使用）。
export const DEVICE_MANAGER_WS_ORIGIN = pick(
    'VITE_SAILFISH_DEVICE_MANAGER_WS_ORIGIN',
    'wss://device-manager.sailfish.studio'
);

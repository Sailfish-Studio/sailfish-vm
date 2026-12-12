// 对外服务地址的唯一来源（与编辑器侧的 src/lib/service-endpoints.js 对应）。
// @constraint 扩展 CDN 目前仍由上游提供，默认值暂时指向上游；自有域名就绪后改这里，
// 或部署时用 VITE_ 环境变量覆盖。业务代码里不再出现硬编码域名。
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

const pick = (key, fallback) => env[key] || fallback;

export const ORG_GITHUB_URL = 'https://github.com/Sailfish-Studio';
export const WEBSITE = pick('VITE_SAILFISH_WEBSITE', ORG_GITHUB_URL);
export const EXTENSIONS_ORIGIN = pick('VITE_SAILFISH_EXTENSIONS_ORIGIN', 'https://extensions.turbowarp.org');

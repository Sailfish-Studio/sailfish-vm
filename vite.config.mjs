import {defineConfig} from 'vite';
import {webpackInlineLoaderCompat} from './vite-plugins/webpack-loader-compat.mjs';

// 库构建：CJS/ESM 源码打成 ESM + CJS 双格式，供不同消费方使用。
export default defineConfig({
    // @why vm 源码含 webpack inline loader（worker-loader!/tw-load-script-as-plain-text!），
    // Rolldown 不认该语法，需在解析层翻译成虚拟模块；插件逻辑复用 editor 已验证版本。
    plugins: [webpackInlineLoaderCompat()],
    build: {
        lib: {
            entry: 'src/index.js',
            formats: ['es', 'cjs'],
            fileName: (format) => 'vm.' + (format === 'es' ? 'mjs' : 'cjs')
        },
        rollupOptions: {
            // @why 依赖全部 external，交给消费方解析，避免重复实例与 webpack 专用 loader 被打包。
            external: ["@sailfish/parser","@turbowarp/json","@turbowarp/jszip","@turbowarp/nanolog","@vernier/godirect","arraybuffer-loader","atob","btoa","canvas-toBlob","decode-html","diff-match-patch","format-message","htmlparser2","scratch-sb1-converter","scratch-translate-extension-languages","text-encoding","uuid","worker-loader"]
        }
    }
});

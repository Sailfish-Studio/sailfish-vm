# @sailfish/vm

Sailfish Studio 的 Scratch 3.0 运行时内核（Virtual Machine）。它是
[scratchfoundation/scratch-vm](https://github.com/scratchfoundation/scratch-vm) 的 fork，
在此基础上加入了 JIT 编译器、扩展沙箱与一批运行时增强，并作为 `@sailfish/gui`、
`@sailfish/packager` 等包的运行时依赖使用。

## 包形态

本包直接发布 TypeScript / ESM 源码，没有预构建产物：

- `"type": "module"`，`main` / `module` / `browser` / `types` 均指向 `./src/index.ts`
- 消费方（Vite / Vitest / Bun / Node 22 type stripping）直接吃源码，无需 `build`
- 尚未迁移到 TypeScript 的文件保留为 `.js`，由 `allowJs` + `checkJs: false` 收留

```js
import VirtualMachine from '@sailfish/vm';

const vm = new VirtualMachine();
vm.attachStorage(storage);
await vm.loadProject(project);
vm.start();
```

公开 API（`VirtualMachine`、`Runtime`、`BlockUtility`、`Target`、
`RenderedTarget`、`Blocks`、扩展注册接口等）与上游保持兼容，GUI 与 packager
依赖这些入口，改动需保持向后兼容。

## 开发

需要 [Bun](https://bun.sh) 1.4+（仓库自带 `.bun/` 时可用
`export PATH=/root/sailfish-studio/.bun/bin:$PATH`）。

```bash
bun install
bun run typecheck   # tsc --noEmit（strict）
bun run test        # vitest run
bun run test:unit   # 只跑 test/unit
bun run test:integration # 只跑 test/integration
bun run lint        # oxlint
```

测试使用 Vitest 5；旧 `node:test` 用例已迁移到 `test/**/*.test.js`。
`test/fixtures/test-done.js`、`test/fixtures/subtest.js` 提供了与 `node:test`
的 `done` 回调、`t.test()` 子测试等价的适配层。

## 扩展沙箱

当前工具链下 worker / iframe 扩展沙箱**不可用**，两处都显式抛错而不是静默加载半成品：

- `src/extension-support/extension-manager.js`：`sandboxMode === 'worker'` 时抛出
  `worker sandbox is not supported yet`
- `src/extension-support/tw-iframe-extension-worker.js`：iframe 入口显式抛出
  `iframe extension sandbox is not available yet`

原因：沙箱入口原本依赖 webpack 的 `?worker` / childCompiler 生成可内联的独立
bundle；本包以源码形式安装进 `node_modules` 后 Vite 依赖预打包器无法处理
`?worker` 查询（`UNLOADABLE_DEPENDENCY`），而 `new Worker(new URL(...), {type: 'module'})`
又要求沙箱入口及其全部依赖能被独立解析（其中包含只能在宿主构建里存在的
webpack inline loader）。在补上独立的沙箱构建产物之前：

- 需要扩展能力时使用 `unsandboxed` 模式（`vm.extensionManager.setSandboxMode('unsandboxed')`）
- 或由宿主应用自行构建沙箱入口后再注入

对应测试：`test/unit/dispatch.test.js` 的 remote 用例显式 `test.skip`，
`test/unit/tw_sandboxed_extensions.test.js` 覆盖无 Worker 情况下的扩展 API。

## 编译器

`src/compiler/` 实现了 Scratch 3 脚本的 JIT 编译（`jsgen` 生成 JS，`jsexecute`
执行），运行时可通过 `vm.runtime.compilerOptions` 开关。解释执行路径始终可用，
编译失败时自动回退。

## 目录

- `src/engine/` — 运行时核心（Runtime、Sequencer、Thread、Target、Blocks…）
- `src/blocks/` — Scratch 3 内置积木实现
- `src/serialization/` — sb2 / sb3 读写
- `src/io/` — 时钟、键盘、鼠标、云变量等 I/O
- `src/extension-support/` — 扩展加载、消息本地化、沙箱与兼容层
- `src/compiler/` — JIT 编译器
- `test/unit`、`test/integration` — Vitest 测试

## On-demand APIs (breaking changes)

To keep the editor's first screen small, JSZip and the project parser are now
loaded on demand instead of at import time:

- `vm.exports.JSZip` is a deprecated getter that only works after JSZip has been
  loaded. Use `await vm.loadJSZip()` instead.
- `vm.exportSprite()` and `vm.saveProjectSb3()` already returned promises; they
  still do. `vm.saveProjectSb3Stream()` is now `async` (returns a promise of the
  stream) because it has to load JSZip first.
- `vm.loadProject()` / `vm.addSprite()` are unchanged for callers (both still
  return promises), but the project state is captured before any await so
  deleting a sprite right after `exportSprite()` keeps working.

## License

This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
If a copy of the MPL was not distributed with this file, You can obtain one at
https://mozilla.org/MPL/2.0/.

This program is based on [scratchfoundation/scratch-vm](https://github.com/scratchfoundation/scratch-vm),
which is under the following license:

```
Copyright (c) 2016, Massachusetts Institute of Technology
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

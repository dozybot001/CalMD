# CalMD

纯粹、安静的 Markdown 阅读器。在浏览器里本地运行，所有设计与功能取舍都服务于单一目标：**沉浸式阅读**。

## 产品边界

- **只读不写**：CalMD 是阅读器，不是双栏编辑器或知识库管理系统，不堆砌编辑工具栏。
- **100% 本地浏览器运行**：不建后端、不上传用户文档、不引入运行期第三方 CDN 脚本；所有依赖（markdown-it、highlight.js、KaTeX 字体、Mermaid、DOMPurify）全部静态打包进产物。
- **安全净化**：所有导入的 Markdown 渲染结果必须经过 `DOMPurify` 严格净化，阻断 `<script>`、`javascript:` 链接和内联事件处理器。
- **视觉克制**：界面控件在滚动或进入全屏后自动退场；弹窗与浮层遵循固定最大高度内部滚动原则；严禁页面横向溢出，改布局后需在 320–1600px 多宽度核验。

## 代码结构

- `src/core/`：与界面解耦的核心逻辑（Markdown/KaTeX 渲染与净化、Mermaid 按需渲染、本地文件与文件夹相对图片解析、本地偏好与 IndexedDB 存储、中英双语文案、地址里的 `theme` / `lang` 入口参数 `entry.ts`、读入协议文本的 `legal.ts`）。
- `src/styles/`：`tokens.css`（4 套主题与排版变量）、`prose.css`（书卷排版样式）、`base.css`（基础重置）、`landing.css`（首页）、`reader.css`（进度线、自动隐藏顶栏与抽屉）、`settings.css`（排版浮层）、`overlays.css`（拖拽遮罩、弹窗、Lightbox、Toast）、`responsive.css`（响应式，须最后引入）。
- `src/app/`：界面层。`state.ts`（状态与偏好）、`icons.ts`、`chrome.ts`（顶栏隐藏、进度、全屏、Toast）、`document.ts`（打开、热重载、导入）、`views.ts`（首页与阅读页渲染）、`settings.ts`（排版浮层）、`overlays.ts`（抽屉与弹窗）、`events.ts`（点击绑定）、`keyboard.ts`（全局事件与快捷键）、`focus.ts`（键盘焦点：浮层开关时移交、弹窗内循环 Tab、横向滚动块可聚焦）、`position.ts`（阅读位置：记住视口顶端所在的块，刷新或重绘后按块还原）、`about.ts`（关于弹窗：版本与构建号、出品方、反馈，隐私政策和用户协议在弹窗里打开）。
- `src/main.ts`：入口，引入样式、应用入口参数、恢复上次会话。
- `docs/legal/`：隐私政策和用户协议的中英文本，应用直接打包这里的文件，改文本只改这一处。
- `docs/assets/`：标志和截图。截图按画面命名 `calmd-<画面>-<zh|en>-<light|dark>.png`，每个画面四张：`reader`（README 首图）、`immersive`（顶栏退场后的正文）、`landing`（首页）、`technical`（代码、公式和表格）、`shortcuts`（快捷键弹窗）、`focus`（段落聚光），后五个给产品介绍页用。
- `public/`：网站图标 `favicon.svg`、主屏图标 `apple-touch-icon.png`、链接预览图 `og-image.png`。
- `scripts/`：`screenshots.mjs` 用本机的 Chrome 重拍截图，`demo.zh-CN.md` 和 `demo.en.md` 是截图里的演示文档。
- `tests/`：核心渲染、安全净化与路径解析单元测试（`markdown.test.ts`），界面层冒烟测试（`app.test.ts`），刷新后还原文件夹会话的测试（`session.test.ts`），阅读位置记录与还原的测试（`position.test.ts`），入口参数的测试（`entry.test.ts`），图表排版画布的测试（`mermaid.test.ts`）。
- `.github/workflows/ci.yml`：推送和 PR 时在 Node 22、24 上跑测试与构建。
- 文件大小：自己写的代码、样式和测试，单个文件宜在 400 行以内，超过 800 行要按功能拆分，不为凑行数切碎。

## 改动后检查

- 运行 `npm test` 与 `npm run build`，确保 TypeScript 类型检查、单测与静态打包全部通过。
- 改了界面的，在真实浏览器里走一遍：键盘能走到每个控件并看得见焦点框，浮层和弹窗开关时焦点有去处，四套主题下文字对比度不低于 4.5:1（可用 axe-core 查）。
- 中英文界面文字保持同步（`src/core/i18n.ts`），用户可见改动同步更新 `CHANGELOG.md`、`README.md` 与 `README.zh-CN.md`。
- 界面的样子变了，运行 `npm run screenshots` 重拍截图（只拍某个画面：`npm run screenshots -- landing`），同一个画面的四张一起换，每张不超过 500 KB，拍完逐张看一遍。
- 网页版换地址时，同步改 `index.html` 里链接预览用的两处绝对网址。
- 直接在 `main` 上开发与提交，提交前运行 `gitleaks git --pre-commit --staged`，提交信息不带 `Co-Authored-By`。
- 仓库只保留本项目文件，不留临时输出或未说明的冗余文件；网站图标始终使用 CalMD 专属 Logo（`public/favicon.svg`）。

## 当前状态（2026-11-29）

- `0.3.0`：整页拖入的首页、关于弹窗、应用内的隐私政策和用户协议、`theme` / `lang` 入口参数、链接预览图和主屏图标、新的 README 截图，以及图表标签被裁的修复。
- `0.2.0`：在 0.1.0 之上补齐单键操作、本地文件热重载、刷新后恢复会话（文件夹的图片、互链和文件列表一并还原）、键盘与读屏可达、四套主题的文字对比度（不低于 4.5:1）、减少动态效果，并升级了有安全通告的依赖。发布时打 `vX.Y.Z` 标签，GitHub 和 Gitee 同时发版，发布说明中英双语。
- `0.1.0` MVP：拖拽/选择导入 `.md` 与本地含图文件夹、剪贴板粘贴、全屏沉浸阅读（`F`）与自动隐藏顶栏、段落专注聚光（`S`）、4 套纸张主题、字号/字体/版心/行距调节、目录大纲与文件夹切换、GFM/代码高亮/KaTeX/按需 Mermaid/Lightbox 与 IndexedDB 本地阅读进度记忆。
- 后续所有新特性继续从**「纯粹、安静的沉浸式阅读」**这一核心卖点出发演进。


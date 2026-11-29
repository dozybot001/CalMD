/// <reference types="vite/client" />

/** 版本号，取自 package.json，由 vite.config.ts 在构建时写入 */
declare const __APP_VERSION__: string;
/** 构建号：构建时所在的短提交号；不在 git 仓库里构建时为空 */
declare const __APP_BUILD__: string;

import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

// 沿用构建配置（版本号、构建号这些构建时写入的常量），再加上测试环境
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
    },
  }),
);

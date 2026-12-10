import { defineConfig } from 'vite'

// 构建产物直接输出到博客的 public 目录，部署后地址是 /editor/
export default defineConfig({
  base: './',
  build: {
    outDir: '../../docs/.vuepress/public/editor',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
  },
})

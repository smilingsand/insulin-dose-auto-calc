/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 让营养表文字识别能用多线程（浏览器要求页面“跨源隔离”才允许）；线上同样的设置在 vercel.json
const CROSS_ORIGIN_ISOLATION = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': 'http://localhost:8000' },
    // 允许读取上级目录的根目录 params.json（阈值唯一来源，见 ARCHITECTURE 8）
    fs: { allow: ['..'] },
    headers: CROSS_ORIGIN_ISOLATION,
  },
  preview: { headers: CROSS_ORIGIN_ISOLATION },
  // 文字识别的后台线程要动态 import 运行引擎，需要 ES 模块格式（默认 iife 不支持）
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    globals: true,
  },
})

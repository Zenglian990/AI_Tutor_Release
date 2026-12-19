import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  build: {
    // 保留 -webkit-appearance / -moz-appearance 浏览器前缀，杜绝 esbuild 压缩剥离导致部分 Chromium/WebView 下拉出现双箭头
    cssTarget: 'chrome61',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('\\react\\') || id.includes('scheduler')) {
            return 'react-vendor';
          }
          if (id.includes('react-markdown') || id.includes('remark-') || id.includes('rehype-') || id.includes('unified') || id.includes('micromark') || id.includes('mdast') || id.includes('hast')) {
            return 'markdown-vendor';
          }
          if (id.includes('katex')) {
            return 'katex';
          }
          if (id.includes('heic2any')) {
            return 'heic2any-lazy';
          }
          if (id.includes('pinyin-pro')) {
            return 'pinyin-lazy';
          }
          return undefined;
        }
      }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeManifestIcons: false,
      workbox: {
        // 与 registerType: 'prompt' 保持严格一致：移除 skipWaiting/clientsClaim 避免跳过 waiting 导致更新横幅成为死代码
        cleanupOutdatedCaches: true,
        // 预缓存核心应用壳与首屏 JS/CSS，确保弱网/断网刷新页面完整可用零白屏；排除超大按需懒包走 runtimeCaching
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        globIgnores: ['**/heic2any*', '**/pinyin-lazy*', '**/cytoscape*', '**/*Diagram*', '**/mermaid*'],
        navigateFallback: null,
        maximumFileSizeToCacheInBytes: 3145728,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'ai-tutor-pages',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 10, maxAgeSeconds: 7 * 24 * 60 * 60 }
            }
          },
          {
            urlPattern: ({ request }) => request.destination === 'script' || request.destination === 'style',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'ai-tutor-assets',
              expiration: { maxEntries: 60, maxAgeSeconds: 14 * 24 * 60 * 60 }
            }
          },
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: {
              cacheName: 'ai-tutor-fonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 24 * 60 * 60 }
            }
          }
        ]
      },
      manifest: {
        name: '曾练私教 (1-12年级)',
        short_name: '曾练私教',
        description: '曾练私教 - 1-12年级全学段启发式AI辅导系统',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        timeout: 120000,
        proxyTimeout: 120000
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.ts'
  }
})

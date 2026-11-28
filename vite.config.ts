import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const appBase = '/'

export default defineConfig({
  base: appBase,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['zelo-icon.svg'],
      workbox: {
        globIgnores: ['**/react-pdf.browser-*.js'],
      },
      manifest: {
        name: 'Zelo',
        short_name: 'Zelo',
        description:
          'Organize consultas, exames e lembretes de saúde da sua família.',
        lang: 'pt-BR',
        start_url: appBase,
        scope: appBase,
        display: 'standalone',
        theme_color: '#faf9f6',
        background_color: '#faf9f6',
        icons: [
          {
            src: `${appBase}zelo-icon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    clearMocks: true,
  },
})

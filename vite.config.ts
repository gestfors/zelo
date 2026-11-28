import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function normalizeBasePath(value: string | undefined) {
  const path = value?.trim() ?? ''
  if (!path || path === '/') return '/'

  const segments = path.split('/').filter(Boolean)
  if (segments.length === 0) return '/'
  if (
    /[?#\\]/.test(path) ||
    segments.some((segment) => segment === '.' || segment === '..')
  ) {
    throw new Error(
      'BASE_PATH deve ser um caminho sem query, hash ou segmentos relativos.',
    )
  }

  return `/${segments.join('/')}/`
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'BASE_PATH')
  const appBase = normalizeBasePath(env.BASE_PATH)

  return {
    base: appBase,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeManifestIcons: false,
        workbox: {
          globPatterns: ['**/*.{html,js,css,webmanifest,woff2}'],
          globIgnores: [
            '**/*.pdf',
            '**/*.{png,jpg,jpeg,webp,avif,svg}',
            '**/react-pdf.browser-*.js',
          ],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          runtimeCaching: [],
        },
        manifest: {
          name: 'Zelo — cuidados da família',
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
              src: `${appBase}icons/zelo-192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${appBase}icons/zelo-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${appBase}icons/zelo-maskable-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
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
  }
})

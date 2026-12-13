import fs from 'node:fs'
import path from 'node:path'
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'

const COMPRESSIBLE_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
}

function previewCompressionAndHeaders(): Plugin {
  const compressedCache = new Map<string, Buffer>()
  return {
    name: 'preview-compression-and-headers',
    configurePreviewServer(server) {
      const distDir = path.resolve(server.config.root, server.config.build.outDir)
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '/'
        const pathname = decodeURIComponent(rawUrl.split('?')[0] || '/')
        if (
          pathname === '/api' ||
          pathname.startsWith('/api/') ||
          pathname === '/llms.txt' ||
          pathname === '/llms-full.txt'
        ) {
          return next()
        }

        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        res.setHeader('X-Frame-Options', 'DENY')
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')

        if (
          pathname.startsWith('/assets/') ||
          pathname.startsWith('/fonts/') ||
          pathname.startsWith('/notebook-banners/')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        } else if (pathname === '/favicon.svg' || pathname === '/robots.txt') {
          res.setHeader('Cache-Control', 'public, max-age=86400')
        } else {
          res.setHeader('Cache-Control', 'no-cache')
        }

        if (req.method !== 'GET' || req.headers.range) {
          return next()
        }

        const acceptEncoding = String(req.headers['accept-encoding'] ?? '')
        const encoding = acceptEncoding.includes('br')
          ? 'br'
          : acceptEncoding.includes('gzip')
            ? 'gzip'
            : null
        if (!encoding) return next()

        const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
        let candidate = path.resolve(distDir, relPath)
        if (!candidate.startsWith(distDir)) return next()

        let stat: fs.Stats | null = null
        try {
          const s = fs.statSync(candidate)
          if (s.isFile()) stat = s
        } catch {
          // SPA fallback for extensionless client routes
          if (!path.extname(pathname)) {
            candidate = path.resolve(distDir, 'index.html')
            try {
              const s = fs.statSync(candidate)
              if (s.isFile()) stat = s
            } catch {
              stat = null
            }
          }
        }

        if (!stat) return next()
        const ext = path.extname(candidate).toLowerCase()
        const contentType = COMPRESSIBLE_MIME[ext]
        if (!contentType) return next()

        const cacheKey = `${encoding}:${candidate}:${stat.mtimeMs}`
        let body = compressedCache.get(cacheKey)
        if (!body) {
          const raw = fs.readFileSync(candidate)
          body =
            encoding === 'br'
              ? brotliCompressSync(raw, {
                  params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 },
                })
              : gzipSync(raw, { level: 6 })
          compressedCache.set(cacheKey, body)
        }

        res.setHeader('Content-Type', contentType)
        res.setHeader('Content-Encoding', encoding)
        res.setHeader('Vary', 'Accept-Encoding')
        res.setHeader('Content-Length', String(body.byteLength))
        res.end(body)
      })
    },
  }
}

function geistFontPreloadPlugin(): Plugin {
  return {
    name: 'geist-font-preload',
    transformIndexHtml(_html, ctx) {
      if (!ctx.bundle) return []
      const geistLatin = Object.keys(ctx.bundle).find((file) =>
        /^assets\/geist-latin-wght-normal-[^/]+\.woff2$/.test(file),
      )
      if (!geistLatin) return []
      return [
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: `/${geistLatin}`,
            as: 'font',
            type: 'font/woff2',
            crossorigin: '',
          },
          injectTo: 'head',
        },
      ]
    },
  }
}

// https://vite.dev/config/
const config = defineConfig({
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    previewCompressionAndHeaders(),
    geistFontPreloadPlugin(),
  ],
  resolve: {
    alias: {
      '@/app': path.resolve(__dirname, './src/app'),
      '@/features': path.resolve(__dirname, './src/features'),
      '@/pages': path.resolve(__dirname, './src/pages'),
      '@/shared': path.resolve(__dirname, './src/shared'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  optimizeDeps: {
    include: [
      '@base-ui/react',
      '@base-ui/react/alert-dialog',
      'react',
      'react-dom',
    ],
  },
  oxc: {
    target: 'es2022',
  },
  build: {
    target: 'esnext',
    rolldownOptions: {
      output: {
        codeSplitting: {
          minSize: 20_000,
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: 'tanstack-vendor',
              test: /node_modules[\\/]@tanstack[\\/]/,
              priority: 25,
            },
            {
              name: 'i18n-vendor',
              test: /node_modules[\\/](i18next|react-i18next|i18next-browser-languagedetector)[\\/]/,
              priority: 25,
            },
            {
              name: 'shared-icons',
              test: /node_modules[\\/]lucide-react[\\/]dist[\\/]esm[\\/]icons[\\/]/,
              minShareCount: 2,
              priority: 18,
            },
            {
              // Shared between the eager notebook workspace (chat, dialogs)
              // and the lazy study-material viewer. Kept in its own tiny chunk
              // so neither side has to load the other's graph.
              name: 'notebook-model-shared',
              test: /features[\\/]notebooks[\\/](context[\\/]notebook-model-state|hooks[\\/]use-model-persistence)\.ts$/,
              priority: 10,
            },
            {
              // Query helpers shared by the eager study-materials tree and the
              // lazy viewer — same rationale as notebook-model-shared.
              name: 'study-material-api-shared',
              test: /features[\\/]study-material-viewer[\\/]api[\\/](index|study-materials)\.ts$/,
              priority: 10,
            },
            {
              // zod is used by both eager dialogs and lazy viewer shapes;
              // without this group rolldown parks zod inside the lazy viewer
              // chunk, forcing the notebook route to load it up front.
              name: 'zod-vendor',
              test: /node_modules[\\/]zod[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
})

export default defineConfig(({ mode }) => {
  const rootEnvDir = path.resolve(__dirname, '..')
  const env = loadEnv(mode, rootEnvDir, ['VITE_', 'NESTJS_BACKEND_URL'])

  const target = env.NESTJS_BACKEND_URL || 'http://127.0.0.1:4687'
  const proxy = { target, changeOrigin: true }
  return {
    ...config,
    envDir: rootEnvDir,
    server: {
      host: env.VITE_HOST || '127.0.0.1',
      port: Number(env.VITE_PORT) || undefined,
      strictPort: true,
      watch:
        env.VITE_USE_POLLING === 'true'
          ? {
              usePolling: true,
              interval: Number(env.VITE_POLLING_INTERVAL || 500),
            }
          : undefined,
      proxy: {
        '/api': proxy,
        '/llms.txt': proxy,
        '/llms-full.txt': proxy,
      },
    },
    preview: { strictPort: true },
  }
})

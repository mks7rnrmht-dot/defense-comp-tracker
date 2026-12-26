import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const baPublicDir = path.resolve(__dirname, '../ba-timeline/public')

// /fonts/ と /ui/ は自前 public/ に同梱済み。開発・プレビュー時は生徒画像と一覧だけ透過配信する
const SHARED_PREFIXES = ['/characters/', '/portraits/']
const SHARED_FILES = new Set(['/characters.json'])

const MIME_TYPES = {
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
}

function sharedAssetMiddleware(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next()
  const rawPath = (req.url || '').split('?')[0]
  let decodedPath
  try {
    decodedPath = decodeURIComponent(rawPath)
  } catch {
    return next()
  }
  const isShared =
    SHARED_FILES.has(decodedPath) ||
    SHARED_PREFIXES.some((prefix) => decodedPath.startsWith(prefix))
  if (!isShared) return next()

  const candidate = path.resolve(baPublicDir, '.' + decodedPath)
  if (!candidate.startsWith(baPublicDir + path.sep)) return next()
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) return next()

  const ext = path.extname(candidate).toLowerCase()
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  if (req.method === 'HEAD') {
    res.statusCode = 200
    return res.end()
  }
  fs.createReadStream(candidate).pipe(res)
}

function baTimelineSharedAssets() {
  return {
    name: 'ba-timeline-shared-assets',
    configureServer(server) {
      server.middlewares.use(sharedAssetMiddleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(sharedAssetMiddleware)
    },
  }
}

export default defineConfig({
  plugins: [react(), baTimelineSharedAssets()],
  server: {
    port: 3777,
    strictPort: true,
  },
  preview: {
    port: 3777,
    strictPort: true,
  },
})

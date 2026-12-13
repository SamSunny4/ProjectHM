import { defineConfig, type ProxyOptions } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { TLSSocket } from 'node:tls'
import sirv from 'sirv'
const guide = resolve('../guide/dist')
const proxy: Record<string, ProxyOptions> = {
  '/api/v1': {
    target: process.env.API_ORIGIN || 'http://127.0.0.1:8000',
    changeOrigin: false,
    configure(server) {
      server.on('proxyReq', (outgoing, incoming) => {
        outgoing.setHeader('X-Forwarded-Proto', incoming.socket instanceof TLSSocket ? 'https' : 'http')
      })
    },
  },
}
const https =
  process.env.HTTPS_CERT && process.env.HTTPS_KEY
    ? { cert: readFileSync(process.env.HTTPS_CERT), key: readFileSync(process.env.HTTPS_KEY) }
    : undefined
export default defineConfig({
  worker: { format: 'es' },
  plugins: [
    react(),
    {
      name: 'roamiq-walk',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/guide', sirv(guide, { dev: true }))
      },
    },
    {
      name: 'roamiq-pack',
      apply: 'build',
      closeBundle() {
        if (!existsSync('dist/index.html')) return
        if (existsSync(guide)) cpSync(guide, 'dist/guide', { recursive: true })
        const files = (readdirSync('dist', { recursive: true, encoding: 'utf8' }) as string[])
          .filter((p) => statSync(resolve('dist', p)).isFile() && !/\.map$|^(sw.js|assets.json)$/.test(p))
          .map((p) => '/' + p.replaceAll('\\', '/'))
          // Operator-only inference assets do not belong in a visitor's walking pack.
          .filter((p) => !/^\/(counter\/|assets\/(ort-wasm-|yolo.worker-))/.test(p))
        const inventory = Object.fromEntries(
          files.map((p) => [
            p,
            createHash('sha256')
              .update(readFileSync('dist' + p))
              .digest('hex'),
          ]),
        )
        writeFileSync('dist/assets.json', JSON.stringify(inventory))
      },
    },
  ],
  server: { proxy, https, fs: { allow: [resolve('.'), resolve('../contracts')] } },
  preview: { proxy, https },
  build: { target: 'es2022' },
})

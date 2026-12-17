import { defineConfig, normalizePath } from 'vite'
import react from '@vitejs/plugin-react'
import {seo} from './build/seo'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

const client = normalizePath(fileURLToPath(import.meta.resolve('anixapi/dist/client.js')))
const endpoints = fileURLToPath(new URL('./build/endpoints.ts', import.meta.url))

export default defineConfig({
  base: '/anifuda/',
  define: {'import.meta.env.ANIFUDA_LOGO': JSON.stringify(readFileSync('public/favicon.svg','utf8'))},
  plugins: [react(),seo(),{
    name: 'anifuda-public-endpoints',
    apply: 'build',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === './endpoints' && importer === client) return endpoints
    }
  }],
  resolve: {alias: {'@': fileURLToPath(new URL('.', import.meta.url))}},
  build: {target:'es2022'}
})

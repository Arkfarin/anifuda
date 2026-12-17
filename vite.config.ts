import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {seo} from './build/seo'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: './',
  plugins: [react(),seo()],
  resolve: {alias: {'@': fileURLToPath(new URL('.', import.meta.url))}},
  build: {target:'es2022'}
})

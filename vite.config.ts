/// <reference types="vitest/config" />
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [preact()],
  build: { rollupOptions: { input: { main: 'index.html' } } },
  test: { include: ['tests/core/**/*.test.ts'] },
})

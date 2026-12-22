/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { purposePages } from './scripts/purpose-pages.ts'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/cold-dm-builder/' : '/',
  plugins: [react(), tailwindcss(), purposePages()],
  // Vitest blanks stylesheets unless told otherwise, and src/styles.test.ts reads the colours from this one
  test: { css: { include: /src\/styles\.css/ } },
}))

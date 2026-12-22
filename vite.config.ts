import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { purposePages } from './scripts/purpose-pages.ts'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/cold-dm-builder/' : '/',
  plugins: [react(), tailwindcss(), purposePages()],
}))

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' — щоб працювало з будь-якої папки (GitHub Pages, Netlify, локально)
export default defineConfig({
  base: './',
  plugins: [react()],
})

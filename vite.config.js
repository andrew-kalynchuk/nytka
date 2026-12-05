import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' — щоб працювало з будь-якої папки (GitHub Pages, Netlify, локально)
export default defineConfig({
  base: './',
  define: {
    // версія інтерфейсу = номер збірки на GitHub (для живих оновлень)
    __WEB_VERSION__: JSON.stringify(`1.0.${process.env.GITHUB_RUN_NUMBER || 0}`),
  },
  plugins: [react()],
})

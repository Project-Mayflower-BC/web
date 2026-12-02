import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The Mayflower API (api repo). In dev the browser calls /api/... on this server and Vite forwards it,
    // so there is no CORS setup. Point it elsewhere with MAYFLOWER_API=http://host:port npm run dev.
    proxy: {
      '/api': process.env.MAYFLOWER_API ?? 'http://127.0.0.1:8000',
    },
  },
})

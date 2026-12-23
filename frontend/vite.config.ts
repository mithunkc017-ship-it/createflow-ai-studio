import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
if (process.env.VERCEL && !process.env.VITE_API_URL) throw new Error('Set VITE_API_URL in Vercel to your Render URL + /api')
export default defineConfig({ plugins: [react(), tailwind()], server: { proxy: { '/api': 'http://127.0.0.1:3001' } } })

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'

// SPA fallback middleware: serves index.html for client-side routes
// (e.g. /chat) so direct navigation and page refresh always work.
const spaFallback = () => {
  const indexPath = path.resolve(__dirname, 'dist', 'index.html')
  return (_req, res, next) => {
    const url = _req.url || ''
    const isAsset = url.includes('.') || url.startsWith('/api') || url.startsWith('/socket.io') || url.startsWith('/health')
    if (_req.method === 'GET' && !isAsset && fs.existsSync(indexPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end(fs.createReadStream(indexPath))
      return
    }
    next()
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  preview: {
    port: 5173,
    middleware: [spaFallback()],
  },
})

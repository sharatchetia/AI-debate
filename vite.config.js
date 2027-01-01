import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { arena } from './server/app.js'

function apiPlugin() {
  function mount(server) {
    const { api, close } = arena({
      env: { ...loadEnv(server.config.mode, process.cwd(), ''), ...process.env },
    })
    server.middlewares.use('/api', api)
    server.httpServer?.once('close', close)
  }
  return { name: 'arena-api', configureServer: mount, configurePreviewServer: mount }
}
export default defineConfig({
  plugins: [react(), tailwind(), apiPlugin()],
  server: {
    host: 'localhost',
    fs: {
      deny: ['.env', '.env.*', '**/*.db*', '**/*.sqlite*', '**/server/**', '**/.git/**', '**/*.{crt,pem}'],
    },
  },
})

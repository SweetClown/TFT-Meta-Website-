import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { integerEnv } from './server/env.js'

const apiPort = integerEnv('PORT', 3001, 1, 65535)

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? `http://127.0.0.1:${apiPort}`,
    },
  },
})

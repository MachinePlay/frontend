import { defineConfig } from 'vite'
import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [reactRouter(), tailwindcss()],
  // The backend's CORS allows only :5173, so another port couldn't reach it.
  server: { strictPort: true },
})

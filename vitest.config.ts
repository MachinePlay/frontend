import { defineConfig } from 'vitest/config'

// Apart from vite.config.ts: the React Router plugin won't run under Vitest.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
})

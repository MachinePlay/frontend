import type { Config } from '@react-router/dev/config'

export default {
  appDirectory: 'src',
  ssr: true,
  // The whole manifest up front, so client navigations never wait on Node.
  routeDiscovery: { mode: 'initial' },
} satisfies Config

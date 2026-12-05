/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Only read under `import.meta.env.SSR`; @types/node would leak Node globals
// into browser code.
declare const process: { env: Record<string, string | undefined> }

declare namespace React.JSX {
  interface IntrinsicElements {
    piece: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
  }
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RELEASE_INDEX_URL?: string;
  readonly VITE_DEVICE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

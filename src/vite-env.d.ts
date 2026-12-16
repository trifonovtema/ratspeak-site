/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RELEASE_INDEX_URL?: string;
  readonly VITE_DEVICE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** The Join the network page's setup code as QR pictures (config/setupQrPlugin.ts). */
declare module "virtual:network-setup-qr" {
  export const svg: string;
  export const png: string;
}

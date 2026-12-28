/// <reference types="vite/client" />
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_SHARE_API_URL?: string;
}

declare module "*.md?raw" {
  const content: string;
  export default content;
}

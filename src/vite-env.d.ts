/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MOCK?: string;
  readonly VITE_MOCK_PERMISSION_PROFILE?: string;
  readonly VITE_IAM_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}


import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: {
    // 只影响 MSW mock 的权限档位，不参与生产逻辑；用于无 iam.user.manage 的对照构建。
    'import.meta.env.VITE_MOCK_PERMISSION_PROFILE': JSON.stringify(mode === 'readonly' ? 'readonly' : 'full'),
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  build: { outDir: mode === 'readonly' ? 'dist-readonly' : 'dist' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    testTimeout: 20000,
  },
}));

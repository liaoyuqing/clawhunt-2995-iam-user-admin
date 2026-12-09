import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'tdesign-react/es/style/index.css';
import './styles.css';
import { App } from './App';

// mock 只在开发态或显式 VITE_MOCK=on 时启用；生产构建默认不启动拦截层。
const MOCK_ENABLED = import.meta.env.DEV || import.meta.env.VITE_MOCK === 'on';

async function bootstrap() {
  if (MOCK_ENABLED) {
    if (!import.meta.env.DEV) {
      console.warn('[safety] 演示 mock 已启用（VITE_MOCK=on），仅限评审/演示环境，切勿用于生产');
    }
    const { worker } = await import('./mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
  }
  const container = document.getElementById('root');
  if (!container) throw new Error('root container not found');
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();

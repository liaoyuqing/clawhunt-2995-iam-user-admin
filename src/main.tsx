import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'tdesign-react/es/style/index.css';
import './styles.css';
import { App } from './App';

async function bootstrap() {
  if (import.meta.env.VITE_MOCK !== 'off') {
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


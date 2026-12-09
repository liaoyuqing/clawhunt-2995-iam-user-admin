import { render, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { PermissionProvider } from '../src/auth/PermissionContext';
import { AppShell } from '../src/components/AppShell';
import { AppRoutes } from '../src/App';
import { createDb } from '../src/mocks/db';
import { createHandlers } from '../src/mocks/handlers';
import { server } from '../src/mocks/server';

export function installMockDb(options: { permissionProfile?: 'full' | 'readonly'; userCount?: number; stepUpCode?: string | null } = {}) {
  const db = createDb(options);
  server.use(...createHandlers(db));
  return db;
}

export function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PermissionProvider>
        <AppShell>
          <AppRoutes />
        </AppShell>
      </PermissionProvider>
    </MemoryRouter>,
  );
}

export async function pickSelect(user: UserEvent, testId: string, optionText: string) {
  const host = screen.getByTestId(testId);
  const trigger = host.querySelector('input') as HTMLInputElement | null;
  if (!trigger) throw new Error('select trigger not found: ' + testId);
  await user.click(trigger);
  const options = Array.from(document.querySelectorAll('.t-select-option')) as HTMLElement[];
  const target = options.find((node) => (node.textContent ?? '').trim() === optionText);
  if (!target) throw new Error('option not found: ' + optionText);
  await user.click(target);
}

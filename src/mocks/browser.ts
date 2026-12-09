import { setupWorker } from 'msw/browser';
import { createDb } from './db';
import { createHandlers } from './handlers';

const profile = import.meta.env.VITE_MOCK_PERMISSION_PROFILE === 'readonly' ? 'readonly' : 'full';

export const mockDb = createDb({ permissionProfile: profile });

export const worker = setupWorker(...createHandlers(mockDb));


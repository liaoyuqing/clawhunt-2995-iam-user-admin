import { setupServer } from 'msw/node';
import { createDb } from './db';
import { createHandlers } from './handlers';

export const defaultDb = createDb();

export const server = setupServer(...createHandlers(defaultDb));


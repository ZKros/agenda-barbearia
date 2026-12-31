import type { ApiClient } from './client';
import { demoClient } from '@/api/demo/demo-client';
import { httpClient } from './http';

export const isDemo = import.meta.env.VITE_DATA_SOURCE !== 'api';

export const api: ApiClient = isDemo ? demoClient : httpClient;

export { ApiError } from './client';

import { describe, expect, it, vi } from 'vitest';
import { iamApi } from '../src/api/client';
import { server } from '../src/mocks/server';

// 自证：浏览器端 mock（main.tsx + browser.ts 的 worker 注册）与测试端 mock（setup.ts 的 setupServer）
// 是两套独立链路。浏览器端受 import.meta.env.DEV / VITE_MOCK=on 控制，测试端只走 msw/node，
// 因此本套件不需要 .env、不需要 VITE_MOCK、也不依赖 DEV 的取值。
describe('测试端 MSW 链路自证', () => {
  it('显式关闭 VITE_MOCK 后 setupServer 仍在拦截请求并返回 mock 数据', async () => {
    // vitest 的 MODE 固定为 test；这里显式把浏览器开关关掉，模拟「没有任何环境变量」的运行条件。
    expect(import.meta.env.MODE).toBe('test');
    vi.stubEnv('VITE_MOCK', 'off');
    expect(import.meta.env.VITE_MOCK).toBe('off');
    expect(typeof server.listen).toBe('function');
    expect(typeof server.resetHandlers).toBe('function');
    const response = await iamApi.getPermissions();
    expect(response.permissions).toContain('iam.user.manage');
    vi.stubEnv('VITE_MOCK', '');
  });
});

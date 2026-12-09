import { describe, expect, it, vi } from 'vitest';
import { DEMO_TOTP_FALLBACK } from '../src/config/demo';
import { resolveMockTotp } from '../src/mocks/totp';

describe('演示 TOTP 的确定性', () => {
  it('测试环境默认注入固定验证码，git clone 后零配置即可复现', () => {
    expect(import.meta.env.VITE_MOCK_TOTP).toBe('246810');
    expect(resolveMockTotp()).toEqual({ code: '246810', source: 'env' });
  });

  it('未注入时回落到固定演示码而不是随机值', () => {
    vi.stubEnv('VITE_MOCK_TOTP', '');
    try {
      const first = resolveMockTotp();
      const second = resolveMockTotp();
      expect(first).toEqual({ code: DEMO_TOTP_FALLBACK, source: 'demo-fallback' });
      expect(second.code).toBe(first.code);
    } finally {
      vi.stubEnv('VITE_MOCK_TOTP', '246810');
    }
  });
});

import { describe, expect, it, vi } from 'vitest';
import { resolveMockTotp } from '../src/mocks/totp';
import { FIXTURE_TOTP, FIXTURE_TOTP_INVALID } from './fixtures/demo-totp';

describe('演示 TOTP 的确定性来自测试夹具', () => {
  it('setupFiles 的 vi.stubEnv 改写 import.meta.env，测试运行时读到夹具值', () => {
    // 这条断言本身就是可复现性证据：不读 .env、不读 shell 环境，零配置运行即可成立。
    expect(import.meta.env.VITE_MOCK_TOTP).toBe(FIXTURE_TOTP);
    expect(resolveMockTotp()).toEqual({ code: FIXTURE_TOTP, source: 'env' });
  });

  it('未注入时解析为未配置，不回落任何默认码', () => {
    vi.stubEnv('VITE_MOCK_TOTP', '');
    try {
      expect(resolveMockTotp()).toEqual({ code: null, source: 'unconfigured' });
      expect(resolveMockTotp().code).toBeNull();
    } finally {
      vi.stubEnv('VITE_MOCK_TOTP', FIXTURE_TOTP);
    }
  });

  it('格式非法时同样解析为未配置，不接受非 6 位数字', () => {
    vi.stubEnv('VITE_MOCK_TOTP', FIXTURE_TOTP_INVALID);
    try {
      expect(resolveMockTotp()).toEqual({ code: null, source: 'unconfigured' });
    } finally {
      vi.stubEnv('VITE_MOCK_TOTP', FIXTURE_TOTP);
    }
  });
});

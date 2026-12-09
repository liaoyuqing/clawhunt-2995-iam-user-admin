// 演示用 TOTP：优先读 VITE_MOCK_TOTP；未配置时回落到固定演示码（仅 DEV / VITE_MOCK=on）。
// 生产环境由后端下发挑战并校验，前端 mock 仅模拟 step_up_required 与重试流程。
import { DEMO_TOTP_FALLBACK } from '../config/demo';

export interface MockTotpResolution {
  code: string | null;
  source: 'env' | 'demo-fallback' | 'unconfigured';
}

export const TOTP_UNAVAILABLE_MESSAGE = '演示环境未配置 TOTP 通道，二次验证流程已关闭';

export function resolveMockTotp(): MockTotpResolution {
  const fromEnv = String(import.meta.env.VITE_MOCK_TOTP ?? '').trim();
  if (/^[0-9]{6}$/.test(fromEnv)) return { code: fromEnv, source: 'env' };
  if (import.meta.env.DEV || import.meta.env.VITE_MOCK === 'on') {
    return { code: DEMO_TOTP_FALLBACK, source: 'demo-fallback' };
  }
  return { code: null, source: 'unconfigured' };
}

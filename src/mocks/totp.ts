// 演示用二次验证码解析：只从运行时环境变量 VITE_MOCK_TOTP 读取，源码不含任何验证码字面量。
// 未配置或格式非法时返回未配置，mock 返回 403 step_up_unavailable，不回落任何默认码。
// 生产环境由后端下发挑战并校验 TOTP，前端 mock 只模拟 step_up_required 与重试流程。

export interface MockTotpResolution {
  code: string | null;
  source: 'env' | 'unconfigured';
}

export const TOTP_UNAVAILABLE_MESSAGE = '演示环境未配置 TOTP 通道，二次验证流程已关闭';

export function resolveMockTotp(): MockTotpResolution {
  const fromEnv = String(import.meta.env.VITE_MOCK_TOTP ?? '').trim();
  if (/^[0-9]{6}$/.test(fromEnv)) return { code: fromEnv, source: 'env' };
  return { code: null, source: 'unconfigured' };
}

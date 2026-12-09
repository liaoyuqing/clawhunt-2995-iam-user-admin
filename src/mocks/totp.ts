// 演示用 TOTP 解析：验证码只来自构建/运行环境，不写死在源码与测试里。
// 生产环境由后端下发挑战并校验，前端 mock 仅模拟 step_up_required 与重试流程。
export interface MockTotpResolution {
  code: string | null;
  source: 'env' | 'generated' | 'unconfigured';
}

export const TOTP_UNAVAILABLE_MESSAGE = '演示环境未配置 TOTP 通道，二次验证流程已关闭';

export function resolveMockTotp(): MockTotpResolution {
  const fromEnv = String(import.meta.env.VITE_MOCK_TOTP ?? '').trim();
  if (/^[0-9]{6}$/.test(fromEnv)) return { code: fromEnv, source: 'env' };
  if (import.meta.env.DEV) {
    const generated = String(Math.floor(100000 + Math.random() * 900000));
    console.info('[mock][developer-only] 本次会话的演示 TOTP 验证码：' + generated + '（仅内存，不入库）');
    return { code: generated, source: 'generated' };
  }
  return { code: null, source: 'unconfigured' };
}
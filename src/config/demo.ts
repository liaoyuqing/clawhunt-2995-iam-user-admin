// 演示环境固定验证码：只在 DEV 或显式 VITE_MOCK=on 时作为 VITE_MOCK_TOTP 的回退值。
// 生产环境由后端下发挑战并校验 TOTP，前端不保存、不校验真实验证码。
export const DEMO_TOTP_FALLBACK = '246810';

import type { ReactNode } from 'react';
import { usePermissions } from '../auth/PermissionContext';
import { DEMO_TOTP_FALLBACK } from '../config/demo';

export function AppShell({ children }: { children: ReactNode }) {
  const { loading, permissions } = usePermissions();
  const manage = permissions.includes('iam.user.manage');
  return (
    <div className='app-shell'>
      <header className='app-header'>
        <div className='brand'>
          会员空间平台
          <span className='brand-sub'>工作台</span>
        </div>
        <nav className='app-nav'>
          <span className='app-nav-item is-active'>系统管理 · 员工管理</span>
        </nav>
        <div className='viewer'>
          <span className='viewer-avatar'>运</span>
          <span className='viewer-meta'>
            <strong>运营管理员</strong>
            <em>{loading ? '权限点读取中' : manage ? 'iam.user.manage' : '只读账号（无 iam.user.manage）'}</em>
          </span>
        </div>
      </header>
      {import.meta.env.VITE_MOCK === 'on' && !import.meta.env.DEV ? (
        <div className='mock-banner' data-testid='mock-banner'>
          演示环境：接口由浏览器内 mock 提供（VITE_MOCK=on），验证码固定为
          {String(import.meta.env.VITE_MOCK_TOTP ?? '') || DEMO_TOTP_FALLBACK}（VITE_MOCK_TOTP 可覆盖）；生产环境由后端下发并校验，禁止用于生产
        </div>
      ) : null}
      <main className='app-main'>{children}</main>
    </div>
  );
}

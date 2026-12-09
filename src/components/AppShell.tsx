import type { ReactNode } from 'react';
import { usePermissions } from '../auth/PermissionContext';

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
      <main className='app-main'>{children}</main>
    </div>
  );
}


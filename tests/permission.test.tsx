import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installMockDb, renderAt } from './helpers';

// AC3 专项组件测试：缺少 iam.user.manage 时，写操作控件必须从 DOM 中消失，
// 而不是仅用样式隐藏；对照组证明差异确实由该权限点决定。
describe('AC3 权限点决定写操作控件是否渲染', () => {
  it('只读会话的列表页：邀请、停用/启用、重置密码、解除锁定、强制下线均不渲染', async () => {
    const db = installMockDb({ permissionProfile: 'readonly' });
    expect(db.permissions).toEqual(['iam.user.read']);

    const { container } = renderAt('/admin/users');
    await screen.findByText('顾清');
    expect(await screen.findByTestId('readonly-badge')).toBeInTheDocument();

    expect(screen.queryByTestId('invite-button')).toBeNull();
    for (const name of ['邀请员工', '停用', '启用', '重置密码', '解除锁定', '强制下线']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(container.querySelector('[data-testid^="disable-"]')).toBeNull();
    expect(container.querySelector('[data-testid^="reset-"]')).toBeNull();
    for (const text of ['邀请员工', '重置密码', '解除锁定', '强制下线']) {
      expect(document.body.innerHTML).not.toContain(text);
    }
  });

  it('拥有 iam.user.manage 的对照会话：上述控件全部渲染', async () => {
    const db = installMockDb();
    expect(db.permissions).toContain('iam.user.manage');

    renderAt('/admin/users');
    await screen.findByText('顾清');
    expect(screen.getByTestId('invite-button')).toBeInTheDocument();
    for (const name of ['停用', '重置密码', '解除锁定', '强制下线']) {
      expect(screen.getAllByRole('button', { name }).length).toBeGreaterThan(0);
    }
    expect(screen.queryByTestId('readonly-badge')).toBeNull();
  });

  it('只读会话的详情页：分配角色与撤销授权均不渲染', async () => {
    installMockDb({ permissionProfile: 'readonly' });
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('detail-phone');

    expect(screen.queryByTestId('assign-role-button')).toBeNull();
    expect(screen.queryByRole('button', { name: '分配角色' })).toBeNull();
    await waitFor(() => expect(document.querySelectorAll('[data-testid^="revoke-"]').length).toBe(0));
    expect(document.body.innerHTML).not.toContain('分配角色');
  });
});

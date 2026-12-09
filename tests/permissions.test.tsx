import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { server } from '../src/mocks/server';
import { installMockDb, renderAt } from './helpers';

describe('权限点驱动的按钮显隐', () => {
  it('无 iam.user.manage 时邀请、停用、重置按钮不在 DOM 中', async () => {
    const db = installMockDb({ permissionProfile: 'readonly' });
    expect(db.permissions).toEqual(['iam.user.read']);
    const { container } = renderAt('/admin/users');
    await screen.findByText('顾清');
    expect(await screen.findByTestId('readonly-badge')).toBeInTheDocument();
    expect(screen.queryByTestId('invite-button')).toBeNull();
    expect(screen.queryByRole('button', { name: '邀请员工' })).toBeNull();
    expect(screen.queryByRole('button', { name: '停用' })).toBeNull();
    expect(screen.queryByRole('button', { name: '重置密码' })).toBeNull();
    expect(screen.queryByRole('button', { name: '强制下线' })).toBeNull();
    expect(container.querySelector('[data-testid^="disable-"]')).toBeNull();
    expect(container.querySelector('[data-testid^="reset-"]')).toBeNull();
    expect(document.body.innerHTML).not.toContain('邀请员工');
    expect(document.body.innerHTML).not.toContain('重置密码');
    expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(20);
  });

  it('拥有 iam.user.manage 时写操作按钮全部出现', async () => {
    installMockDb();
    renderAt('/admin/users');
    await screen.findByText('顾清');
    expect(screen.getByTestId('invite-button')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: '停用' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: '重置密码' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: '强制下线' }).length).toBeGreaterThan(0);
  });

  it('后端返回 403 时页面提示缺少权限而不是静默失败', async () => {
    installMockDb();
    server.use(
      http.post('/api/iam/users/:id/status', () =>
        HttpResponse.json({ code: 'forbidden', message: '缺少 iam.user.manage 权限' }, { status: 403 }),
      ),
    );
    const user = userEvent.setup();
    renderAt('/admin/users');
    await screen.findByText('顾清');
    await user.click(screen.getAllByTestId('disable-u-1000')[0]);
    await screen.findByTestId('confirm-action-dialog');
    await user.type(screen.getByPlaceholderText(/请填写变更原因/), '权限校验测试');
    await user.click(await screen.findByRole('button', { name: '确认停用' }));
    expect(await screen.findByText(/缺少 iam.user.manage 权限/)).toBeInTheDocument();
  });

  it('只读账号进入详情页不显示分配角色与撤销', async () => {
    installMockDb({ permissionProfile: 'readonly' });
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('detail-phone');
    expect(screen.queryByTestId('assign-role-button')).toBeNull();
    await waitFor(() => expect(document.querySelectorAll('[data-testid^="revoke-"]').length).toBe(0));
    expect(document.body.innerHTML).not.toContain('分配角色');
  });
});


import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { installMockDb, renderAt } from './helpers';

function rowOf(text: string) {
  const node = screen.getByText(text);
  const row = node.closest('[data-testid^="role-row-"]');
  if (!row) throw new Error('role row not found for ' + text);
  return row as HTMLElement;
}

describe('员工详情页', () => {
  let db: ReturnType<typeof installMockDb>;

  beforeEach(() => {
    db = installMockDb();
  });

  it('手机号脱敏展示，页面不出现完整号码', async () => {
    renderAt('/admin/users/u-1000');
    const phone = await screen.findByTestId('detail-phone');
    expect(phone).toHaveTextContent('138****0001');
    expect(document.body.textContent).not.toContain('13810000001');
  });

  it('展示主会所与全部归属会所', async () => {
    const member = db.users.find((item) => item.id === 'u-1000');
    renderAt('/admin/users/u-1000');
    const sites = await screen.findByTestId('detail-sites');
    for (const site of member!.sites) {
      expect(sites.textContent).toContain(site.name);
    }
    expect(screen.getByText(member!.primarySite.name)).toBeInTheDocument();
  });

  it('角色列表按会所分组并展示授予人与到期时间', async () => {
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('detail-phone');
    expect(screen.getByText('系统级（跨会所）')).toBeInTheDocument();
    expect(screen.getByText('星河会所')).toBeInTheDocument();
    expect(screen.getAllByText(/授予人：/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/到期时间：2027-06-30/)).toBeInTheDocument();
    expect(screen.getByText(/到期时间：长期有效/)).toBeInTheDocument();
  });

  it('登录事件最多展示最近 20 条', async () => {
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('login-events');
    await waitFor(() => {
      const rows = document.querySelectorAll('[data-testid="login-events"] tbody tr');
      expect(rows.length).toBe(20);
    });
    expect(screen.getByText(/显示最近 20 条/)).toBeInTheDocument();
  });

  it('有效会话列表标出当前会话', async () => {
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('sessions');
    await waitFor(() => {
      const rows = document.querySelectorAll('[data-testid="sessions"] tbody tr');
      expect(rows.length).toBe(3);
    });
    expect(screen.getByText('当前')).toBeInTheDocument();
  });

  it('撤销最后一名系统管理员时展示后端 409 提示', async () => {
    const user = userEvent.setup();
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('detail-phone');
    const row = rowOf('系统管理员');
    await user.click(within(row).getByRole('button', { name: '撤销' }));
    const alert = await screen.findByTestId('revoke-error');
    expect(alert).toHaveTextContent('系统至少需要保留一名系统管理员，无法撤销最后一名系统管理员');
    const member = db.users.find((item) => item.id === 'u-1000');
    expect(member!.roleGrants.some((grant) => grant.role.code === 'sys_admin')).toBe(true);
  });

  it('撤销普通角色成功并从列表移除', async () => {
    const user = userEvent.setup();
    renderAt('/admin/users/u-1000');
    await screen.findByTestId('detail-phone');
    const row = rowOf('会所管理员');
    const grantId = (row.getAttribute('data-testid') ?? '').replace('role-row-', '');
    await user.click(within(row).getByRole('button', { name: '撤销' }));
    await waitFor(() => expect(screen.queryByTestId('role-row-' + grantId)).toBeNull());
    const member = db.users.find((item) => item.id === 'u-1000');
    expect(member!.roleGrants.some((grant) => grant.role.code === 'site_manager')).toBe(false);
  });
});


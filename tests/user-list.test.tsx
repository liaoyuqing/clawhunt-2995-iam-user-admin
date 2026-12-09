import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { installMockDb, pickSelect, renderAt } from './helpers';

const LIST = '/admin/users';

describe('员工列表页', () => {
  beforeEach(() => {
    installMockDb();
  });

  it('渲染表头与首屏 20 条员工', async () => {
    const { container } = renderAt(LIST);
    await screen.findByText('顾清');
    expect(screen.getByText('登录名')).toBeInTheDocument();
    expect(screen.getByText('主会所')).toBeInTheDocument();
    expect(screen.getByText('最后登录时间')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(20);
    expect(screen.getByText(/共 45 名员工，每页 20 条/)).toBeInTheDocument();
  });

  it('四种状态标签都渲染出对应文案与颜色主题', async () => {
    renderAt(LIST);
    await screen.findByText('顾清');
    const invited = await screen.findAllByTestId('status-tag-invited');
    const active = await screen.findAllByTestId('status-tag-active');
    const locked = await screen.findAllByTestId('status-tag-locked');
    const disabled = await screen.findAllByTestId('status-tag-disabled');
    expect(invited.length).toBeGreaterThan(0);
    expect(active.length).toBeGreaterThan(0);
    expect(locked.length).toBeGreaterThan(0);
    expect(disabled.length).toBeGreaterThan(0);
    expect(within(active[0]).getByText('正常')).toBeInTheDocument();
    expect(within(locked[0]).getByText('已锁定')).toBeInTheDocument();
    expect(within(disabled[0]).getByText('已停用')).toBeInTheDocument();
    expect(within(invited[0]).getByText('邀请中')).toBeInTheDocument();
  });

  it('状态筛选走 URL 参数并只返回对应状态', async () => {
    const { container } = renderAt(LIST + '?status=locked');
    await screen.findByText(/名员工，每页 20 条/);
    await waitFor(() => expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBeGreaterThan(0));
    expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBeLessThan(20);
    expect(screen.queryAllByTestId('status-tag-active').length).toBe(0);
    expect(screen.getAllByTestId('status-tag-locked').length).toBeGreaterThan(0);
  });

  it('关键字查询按登录名或姓名过滤', async () => {
    const user = userEvent.setup();
    const { container } = renderAt(LIST);
    await screen.findByText('顾清');
    await user.type(screen.getByPlaceholderText('登录名 / 姓名 / 手机号'), '林舟');
    await user.click(screen.getByTestId('search-button'));
    await waitFor(() => expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(1));
    expect(screen.getByText('林舟')).toBeInTheDocument();
  });

  it('会所筛选按主会所过滤，行内主会所列与所选一致', async () => {
    const user = userEvent.setup();
    installMockDb();
    const { container } = renderAt(LIST);
    await screen.findByText('顾清');
    await pickSelect(user, 'filter-site', '云栖会所');
    await waitFor(() => expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(12));
    expect(screen.getByText(/共 12 名员工/)).toBeInTheDocument();
    const rows = Array.from(container.querySelectorAll('tbody tr')) as HTMLElement[];
    expect(rows.length).toBe(12);
    for (const row of rows) expect(row.textContent).toContain('云栖会所');
  });

  it('角色筛选只返回持有该角色的员工，行内角色标签匹配', async () => {
    const user = userEvent.setup();
    installMockDb();
    const { container } = renderAt(LIST);
    await screen.findByText('顾清');
    await pickSelect(user, 'filter-role', '系统管理员');
    await waitFor(() => expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(1));
    expect(screen.getByText(/共 1 名员工/)).toBeInTheDocument();
    const rows = Array.from(container.querySelectorAll('tbody tr')) as HTMLElement[];
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('系统管理员');
    expect(rows[0].textContent).toContain('gu.qing');
  });

  it('停用必须先填原因，填写后状态变为已停用', async () => {
    const user = userEvent.setup();
    renderAt(LIST);
    await screen.findByText('顾清');
    await user.click(screen.getAllByTestId('disable-u-1000')[0]);
    await screen.findByTestId('confirm-action-dialog');
    expect(screen.getByText('确认停用')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '确认停用' })).toBeNull();
    await user.type(screen.getByPlaceholderText(/请填写变更原因/), '离职交接完成');
    const confirm = await screen.findByRole('button', { name: '确认停用' });
    await user.click(confirm);
    await waitFor(() => expect(screen.queryByTestId('confirm-action-dialog')).toBeNull());
    await screen.findByText('已停用：顾清');
  });

  it('重置密码通过短信下发临时密码并提示脱敏手机号', async () => {
    const user = userEvent.setup();
    renderAt(LIST);
    await screen.findByText('顾清');
    await user.click(screen.getByTestId('reset-u-1000'));
    await screen.findByTestId('confirm-action-dialog');
    await user.type(screen.getByPlaceholderText(/可填写备注/), '员工忘记密码');
    await user.click(screen.getByRole('button', { name: '确认重置' }));
    await screen.findByText(/临时密码已通过短信发送至 138\*{4}0001/);
  });

  it('翻到第二页展示另一批员工，每页仍是 20 条', async () => {
    const { container } = renderAt(LIST + '?page=2');
    await screen.findByText(/名员工，每页 20 条/);
    await waitFor(() => expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(20));
    expect(screen.queryByText('顾清')).toBeNull();
  });

  it('列表含手机号与最后登录时间列，首行有时间、未登录显示从未登录', async () => {
    const user = userEvent.setup();
    const { container } = renderAt(LIST);
    await screen.findByText('顾清');
    const headers = Array.from(container.querySelectorAll('thead th')).map((node) => (node.textContent ?? '').trim());
    for (const header of ['登录名', '姓名', '手机号', '主会所', '角色', '状态', '最后登录时间', '操作']) {
      expect(headers).toContain(header);
    }
    expect(screen.getByTestId('user-phone-u-1000').textContent).toMatch(/^1\d{2}\*{4}\d{4}$/);
    expect(screen.getByTestId('last-login-u-1000').textContent).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    await pickSelect(user, 'filter-status', '邀请中');
    await waitFor(() => expect(container.querySelectorAll('[data-testid^="user-link-"]').length).toBe(8));
    expect(screen.getByTestId('last-login-u-1002').textContent).toBe('从未登录');
  });
});

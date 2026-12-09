import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_TOTP_WRONG } from './fixtures/demo-totp';
import { installMockDb, renderAt } from './helpers';

async function openAssignDialog(user: ReturnType<typeof userEvent.setup>) {
  renderAt('/admin/users/u-1003');
  const trigger = await screen.findByTestId('assign-role-button');
  await user.click(trigger);
  return screen.findByTestId('role-assign-form');
}

describe('角色分配弹窗', () => {
  let db: ReturnType<typeof installMockDb>;

  beforeEach(() => {
    db = installMockDb();
  });

  it('弹窗列出全部角色并标注角色级别', async () => {
    const user = userEvent.setup();
    const form = await openAssignDialog(user);
    expect(within(form).getByText(/系统管理员（系统级）/)).toBeInTheDocument();
    expect(within(form).getByText(/会所管理员（会所级）/)).toBeInTheDocument();
    expect(within(form).getByText(/招商业务员（组织级）/)).toBeInTheDocument();
    expect(within(form).getByText(/请选择角色|目标员工/)).toBeInTheDocument();
  });

  it('未选择角色时确认给出必填提示', async () => {
    const user = userEvent.setup();
    await openAssignDialog(user);
    await user.type(screen.getByPlaceholderText('请填写授予原因，写入审计日志'), '季度权限复核');
    await user.click(screen.getByRole('button', { name: '确认分配' }));
    expect(await screen.findByTestId('assign-error')).toHaveTextContent('请选择角色');
    expect(db.requestLog.length).toBe(0);
  });

  it('site 级角色必须选择会所，且只列出员工已归属会所', async () => {
    const user = userEvent.setup();
    await openAssignDialog(user);
    await user.click(screen.getByText('会所管理员（会所级）'));
    const siteField = await screen.findByTestId('site-field');
    const member = db.users.find((item) => item.id === 'u-1003');
    expect(member).toBeDefined();
    for (const site of member!.sites) {
      expect(within(siteField).getByText(site.name)).toBeInTheDocument();
    }
    await user.type(screen.getByPlaceholderText('请填写授予原因，写入审计日志'), '接管会所账号');
    await user.click(screen.getByRole('button', { name: '确认分配' }));
    expect(await screen.findByTestId('assign-error')).toHaveTextContent('site 级角色必须选择会所');
  });

  it('未填写原因时不允许提交', async () => {
    const user = userEvent.setup();
    await openAssignDialog(user);
    await user.click(screen.getByText('运营管理员（系统级）'));
    await user.click(screen.getByRole('button', { name: '确认分配' }));
    expect(await screen.findByTestId('assign-error')).toHaveTextContent('请填写变更原因');
  });

  it('授予 sys_admin 触发 step_up_required，TOTP 输入后自动重试成功', async () => {
    const user = userEvent.setup();
    await openAssignDialog(user);
    await user.click(screen.getByText('系统管理员（系统级）'));
    await user.type(screen.getByPlaceholderText('请填写授予原因，写入审计日志'), '晋升平台管理员');
    await user.click(screen.getByRole('button', { name: '确认分配' }));

    await screen.findByTestId('stepup-dialog');
    expect(screen.getByText('二次验证（TOTP）')).toBeInTheDocument();
    expect(db.requestLog.length).toBe(1);
    expect(db.requestLog[0].path).toBe('/api/iam/users/u-1003/roles');
    expect(db.requestLog[0].stepUpToken).toBeNull();

    // 验证码来自环境注入，测试只断言流程，不写死具体数字。
    const totp = String(import.meta.env.VITE_MOCK_TOTP);
    expect(totp).toMatch(/^[0-9]{6}$/);
    await user.type(screen.getByPlaceholderText('6 位动态验证码'), totp);

    await waitFor(() => expect(db.requestLog.length).toBe(2));
    expect(db.requestLog[1].stepUpToken).toBe(totp);
    await waitFor(() => expect(screen.queryByTestId('stepup-dialog')).toBeNull());
    const member = db.users.find((item) => item.id === 'u-1003');
    expect(member!.roleGrants.some((grant) => grant.role.code === 'sys_admin')).toBe(true);
    expect(await screen.findByText(/二次验证通过，角色已分配：系统管理员/)).toBeInTheDocument();
  });

  it('TOTP 错误时原地提示并保留弹窗等待重输', async () => {
    const user = userEvent.setup();
    await openAssignDialog(user);
    await user.click(screen.getByText('系统管理员（系统级）'));
    await user.type(screen.getByPlaceholderText('请填写授予原因，写入审计日志'), '晋升平台管理员');
    await user.click(screen.getByRole('button', { name: '确认分配' }));
    await screen.findByTestId('stepup-dialog');
    await user.type(screen.getByPlaceholderText('6 位动态验证码'), FIXTURE_TOTP_WRONG);
    expect(await screen.findByTestId('totp-error')).toHaveTextContent('动态验证码错误，请重新输入');
    expect(screen.getByTestId('stepup-dialog')).toBeInTheDocument();
    expect(db.requestLog.length).toBe(2);
    expect(db.requestLog[1].stepUpToken).toBe(FIXTURE_TOTP_WRONG);
    const member = db.users.find((item) => item.id === 'u-1003');
    expect(member!.roleGrants.some((grant) => grant.role.code === 'sys_admin')).toBe(false);
  });

  it('未配置 TOTP 通道时二次验证关闭并提示，授权不写入', async () => {
    db = installMockDb({ stepUpCode: null });
    const user = userEvent.setup();
    await openAssignDialog(user);
    await user.click(screen.getByText('系统管理员（系统级）'));
    await user.type(screen.getByPlaceholderText('请填写授予原因，写入审计日志'), '晋升平台管理员');
    await user.click(screen.getByRole('button', { name: '确认分配' }));
    expect(await screen.findByTestId('assign-error')).toHaveTextContent('演示环境未配置 TOTP 通道');
    expect(screen.queryByTestId('stepup-dialog')).toBeNull();
    const member = db.users.find((item) => item.id === 'u-1003');
    expect(member!.roleGrants.some((grant) => grant.role.code === 'sys_admin')).toBe(false);
  });
});

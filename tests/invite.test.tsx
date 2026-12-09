import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { installMockDb, pickSelect, renderAt } from './helpers';

const LOGIN_HINT = '4 到 20 位字母、数字、点或下划线';

async function openDrawer(user: ReturnType<typeof userEvent.setup>) {
  renderAt('/admin/users');
  await screen.findByText('顾清');
  await user.click(screen.getByTestId('invite-button'));
  return screen.findByTestId('invite-form');
}

describe('邀请员工抽屉', () => {
  let db: ReturnType<typeof installMockDb>;

  beforeEach(() => {
    db = installMockDb();
  });

  it('空表单提交时逐字段提示必填', async () => {
    const user = userEvent.setup();
    await openDrawer(user);
    await user.click(screen.getByRole('button', { name: '发送邀请' }));
    expect(await screen.findByTestId('error-loginName')).toHaveTextContent('请填写登录名');
    expect(screen.getByTestId('error-name')).toHaveTextContent('请填写姓名');
    expect(screen.getByTestId('error-phone')).toHaveTextContent('请填写手机号');
    expect(screen.getByTestId('error-primarySiteId')).toHaveTextContent('请选择主会所');
    expect(screen.getByTestId('error-roleCode')).toHaveTextContent('请选择初始角色');
    expect(db.users.length).toBe(45);
  });

  it('登录名、姓名、手机号格式不合法时给出与后端一致的规则', async () => {
    const user = userEvent.setup();
    await openDrawer(user);
    await user.type(screen.getByPlaceholderText(LOGIN_HINT), 'ab');
    await user.type(screen.getByPlaceholderText('2 到 20 个字符'), '张');
    await user.type(screen.getByPlaceholderText('11 位大陆手机号，用于接收邀请短信'), '12345');
    await user.click(screen.getByRole('button', { name: '发送邀请' }));
    expect(await screen.findByTestId('error-loginName')).toHaveTextContent('登录名需为 4 到 20 位字母、数字、点或下划线');
    expect(screen.getByTestId('error-name')).toHaveTextContent('姓名需为 2 到 20 个字符');
    expect(screen.getByTestId('error-phone')).toHaveTextContent('手机号需为 11 位大陆号码');
  });

  it('登录名重复时把后端 409 回填到登录名字段', async () => {
    const user = userEvent.setup();
    await openDrawer(user);
    await user.type(screen.getByPlaceholderText(LOGIN_HINT), 'gu.qing');
    await user.type(screen.getByPlaceholderText('2 到 20 个字符'), '测试员工');
    await user.type(screen.getByPlaceholderText('11 位大陆手机号，用于接收邀请短信'), '13800000000');
    await pickSelect(user, 'invite-primarySite', '云栖会所');
    await pickSelect(user, 'invite-role', '招商业务员');
    await user.click(screen.getByRole('button', { name: '发送邀请' }));
    expect(await screen.findByTestId('error-loginName')).toHaveTextContent('登录名已存在，请更换');
    expect(db.users.length).toBe(45);
  });

  it('合法表单提交后新增一名邀请中员工并提示成功', async () => {
    const user = userEvent.setup();
    await openDrawer(user);
    await user.type(screen.getByPlaceholderText(LOGIN_HINT), 'tester_01');
    await user.type(screen.getByPlaceholderText('2 到 20 个字符'), '测试员工');
    await user.type(screen.getByPlaceholderText('11 位大陆手机号，用于接收邀请短信'), '13800000000');
    await pickSelect(user, 'invite-primarySite', '松岚会所');
    await pickSelect(user, 'invite-role', '会员审核员');
    await user.click(screen.getByRole('button', { name: '发送邀请' }));
    expect(await screen.findByText(/邀请已发送：测试员工（tester_01）/)).toBeInTheDocument();
    await waitFor(() => expect(db.users.length).toBe(46));
    const created = db.users[0];
    expect(created.loginName).toBe('tester_01');
    expect(created.status).toBe('invited');
    expect(created.primarySite.name).toBe('松岚会所');
  });

  it('取消关闭抽屉不会写入数据', async () => {
    const user = userEvent.setup();
    await openDrawer(user);
    await user.click(screen.getByRole('button', { name: '取消' }));
    await waitFor(() => expect(screen.queryByText('发送邀请')).toBeNull());
    expect(db.users.length).toBe(45);
  });
});


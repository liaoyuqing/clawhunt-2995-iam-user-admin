import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Input, MessagePlugin, Select, Space, Table, Tag } from 'tdesign-react';
import type { PrimaryTableCol } from 'tdesign-react';
import { usePermissions } from '../auth/PermissionContext';
import { ApiError, iamApi } from '../api/client';
import type { RoleDef, SiteRef, UserStatus, UserSummary } from '../api/types';
import { ConfirmActionDialog } from '../components/ConfirmActionDialog';
import { InviteDrawer } from '../components/InviteDrawer';
import { StatusTag } from '../components/StatusTag';
import { MANAGE_PERMISSION } from '../api/permissions';
import { STATUS_META, STATUS_ORDER, formatLastLogin, maskPhone } from '../utils/format';

const PAGE_SIZE = 20;

type ActionKind = 'disable' | 'enable' | 'reset' | 'unlock' | 'logout';

interface PendingAction {
  kind: ActionKind;
  user: UserSummary;
}

const ACTION_TEXT: Record<ActionKind, { title: string; description: string; confirm: string; reason: boolean }> = {
  disable: { title: '停用账号', description: '停用后该员工无法登录工作台，已有会话会被清除。请填写停用原因，原因将写入审计日志。', confirm: '确认停用', reason: true },
  enable: { title: '启用账号', description: '启用后该员工可以重新登录工作台。请填写启用原因，原因将写入审计日志。', confirm: '确认启用', reason: true },
  reset: { title: '重置密码', description: '将为该员工生成一次性临时密码并通过短信下发，员工首次登录后必须修改。', confirm: '确认重置', reason: false },
  unlock: { title: '解除锁定', description: '解除因连续登录失败产生的锁定状态，员工可立即重新登录。', confirm: '确认解除', reason: false },
  logout: { title: '强制下线', description: '立即失效该员工全部有效会话，需要重新登录。', confirm: '确认下线', reason: false },
};

export function UserListPage() {
  const { has, loading: permissionLoading } = usePermissions();
  const manage = has(MANAGE_PERMISSION);
  const [searchParams, setSearchParams] = useSearchParams();

  const status = searchParams.get('status') ?? '';
  const siteId = searchParams.get('siteId') ?? '';
  const roleCode = searchParams.get('roleCode') ?? '';
  const keyword = searchParams.get('keyword') ?? '';
  const page = Number(searchParams.get('page') ?? '1') || 1;

  const [keywordDraft, setKeywordDraft] = useState(keyword);
  const [rows, setRows] = useState<UserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sites, setSites] = useState<SiteRef[]>([]);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [inviteVisible, setInviteVisible] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [pendingLoading, setPendingLoading] = useState(false);

  useEffect(() => {
    setKeywordDraft(keyword);
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [siteList, roleList] = await Promise.all([iamApi.listSites(), iamApi.listRoles()]);
        if (cancelled) return;
        setSites(siteList.items);
        setRoles(roleList.items);
      } catch {
        if (!cancelled) setSites([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await iamApi.listUsers({ status: (status || undefined) as UserStatus | undefined, siteId: siteId || undefined, roleCode: roleCode || undefined, keyword: keyword || undefined, page, pageSize: PAGE_SIZE });
      setRows(result.items);
      setTotal(result.total);
    } catch (cause) {
      setRows([]);
      setTotal(0);
      setLoadError(cause instanceof ApiError ? cause.message : '员工列表加载失败');
    } finally {
      setLoading(false);
    }
  }, [status, siteId, roleCode, keyword, page]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const patchQuery = useCallback((patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    if (!('page' in patch)) next.delete('page');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const statusOptions = useMemo(() => [
    { value: '', label: '全部状态' },
    ...STATUS_ORDER.map((item) => ({ value: item, label: STATUS_META[item].label })),
  ], []);

  const siteOptions = useMemo(() => [
    { value: '', label: '全部会所' },
    ...sites.map((site) => ({ value: site.id, label: site.name })),
  ], [sites]);

  const roleOptions = useMemo(() => [
    { value: '', label: '全部角色' },
    ...roles.map((role) => ({ value: role.code, label: role.name })),
  ], [roles]);

  const columns = useMemo<PrimaryTableCol<UserSummary>[]>(() => {
    const base: PrimaryTableCol<UserSummary>[] = [
      {
        colKey: 'loginName',
        title: '登录名',
        width: 150,
        cell: ({ row }) => (
          <Link className='link' data-testid={'user-link-' + row.id} to={'/admin/users/' + row.id}>{row.loginName}</Link>
        ),
      },
      { colKey: 'name', title: '姓名', width: 110, cell: ({ row }) => <span data-testid={'user-name-' + row.id}>{row.name}</span> },
      { colKey: 'phone', title: '手机号', width: 140, cell: ({ row }) => <span data-testid={'user-phone-' + row.id}>{maskPhone(row.phone)}</span> },
      { colKey: 'primarySite', title: '主会所', width: 140, cell: ({ row }) => row.primarySite.name },
      {
        colKey: 'roles',
        title: '角色',
        width: 220,
        cell: ({ row }) => (
          <Space size={4} breakLine>
            {row.roles.map((role) => (
              <Tag key={role.code} theme='primary' variant='light' size='small'>{role.name}</Tag>
            ))}
            {row.roles.length === 0 ? <span className='muted'>未分配</span> : null}
          </Space>
        ),
      },
      { colKey: 'status', title: '状态', width: 110, cell: ({ row }) => <StatusTag status={row.status} /> },
      {
        colKey: 'lastLoginAt',
        title: '最后登录时间',
        width: 170,
        cell: ({ row }) => <span data-testid={'last-login-' + row.id}>{formatLastLogin(row.lastLoginAt)}</span>,
      },
      {
        colKey: 'actions',
        title: '操作',
        width: 320,
        cell: ({ row }) => (
          <Space size={2} breakLine>
            <Link className='link' to={'/admin/users/' + row.id}>详情</Link>
            {manage ? (
              row.status === 'disabled' ? (
                <Button variant='text' theme='primary' size='small' onClick={() => setPending({ kind: 'enable', user: row })}>启用</Button>
              ) : (
                <Button variant='text' theme='primary' size='small' data-testid={'disable-' + row.id} onClick={() => setPending({ kind: 'disable', user: row })}>停用</Button>
              )
            ) : null}
            {manage ? (
              <Button variant='text' theme='primary' size='small' data-testid={'reset-' + row.id} onClick={() => setPending({ kind: 'reset', user: row })}>重置密码</Button>
            ) : null}
            {manage && row.status === 'locked' ? (
              <Button variant='text' theme='primary' size='small' onClick={() => setPending({ kind: 'unlock', user: row })}>解除锁定</Button>
            ) : null}
            {manage ? (
              <Button variant='text' theme='primary' size='small' onClick={() => setPending({ kind: 'logout', user: row })}>强制下线</Button>
            ) : null}
          </Space>
        ),
      },
    ];
    return base;
  }, [manage]);

  const runPending = useCallback(async (reason: string) => {
    if (!pending) return;
    setPendingLoading(true);
    try {
      const target = pending.user;
      if (pending.kind === 'disable') {
        await iamApi.updateStatus(target.id, { status: 'disabled', reason });
        MessagePlugin.success('已停用：' + target.name);
      }
      if (pending.kind === 'enable') {
        await iamApi.updateStatus(target.id, { status: 'active', reason });
        MessagePlugin.success('已启用：' + target.name);
      }
      if (pending.kind === 'reset') {
        const result = await iamApi.resetPassword(target.id);
        MessagePlugin.success('临时密码已通过短信发送至 ' + result.phoneMasked);
      }
      if (pending.kind === 'unlock') {
        await iamApi.unlock(target.id);
        MessagePlugin.success('已解除锁定：' + target.name);
      }
      if (pending.kind === 'logout') {
        const result = await iamApi.revokeSessions(target.id);
        MessagePlugin.success('已强制下线 ' + result.revoked + ' 个会话');
      }
      setPending(null);
      await loadList();
    } catch (cause) {
      MessagePlugin.error(cause instanceof ApiError ? cause.message : '操作失败');
    } finally {
      setPendingLoading(false);
    }
  }, [pending, loadList]);

  const activeStatus = status as UserStatus | '';

  return (
    <div>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>员工管理</h1>
          <p className='page-sub'>系统管理 / 员工管理 · 共 {total} 名员工，每页 {PAGE_SIZE} 条</p>
        </div>
        <div className='page-actions'>
          {!permissionLoading && manage ? (
            <Button theme='primary' data-testid='invite-button' onClick={() => setInviteVisible(true)}>邀请员工</Button>
          ) : null}
          {!permissionLoading && !manage ? (
            <Tag variant='light' data-testid='readonly-badge'>只读视图 · 无 iam.user.manage 权限</Tag>
          ) : null}
        </div>
      </div>

      {loadError ? (
        <div className='panel inline-alert' data-testid='list-error'>
          <span className='field-error'>{loadError}</span>
        </div>
      ) : null}

      <div className='panel'>
        <div className='filter-bar'>
          <div className='filter-item' data-testid='filter-status'>
            <span className='filter-label'>状态</span>
            <Select
              value={activeStatus}
              options={statusOptions}
              clearable={false}
              onChange={(value) => patchQuery({ status: String(value ?? '') })}
            />
          </div>
          <div className='filter-item' data-testid='filter-site'>
            <span className='filter-label'>会所</span>
            <Select
              value={siteId}
              options={siteOptions}
              clearable={false}
              onChange={(value) => patchQuery({ siteId: String(value ?? '') })}
            />
          </div>
          <div className='filter-item' data-testid='filter-role'>
            <span className='filter-label'>角色</span>
            <Select
              value={roleCode}
              options={roleOptions}
              clearable={false}
              onChange={(value) => patchQuery({ roleCode: String(value ?? '') })}
            />
          </div>
          <div className='filter-item filter-item-wide'>
            <span className='filter-label'>关键字</span>
            <Input
              data-testid='filter-keyword'
              value={keywordDraft}
              placeholder='登录名 / 姓名 / 手机号'
              onChange={(value) => setKeywordDraft(String(value))}
              onEnter={() => patchQuery({ keyword: keywordDraft.trim() })}
            />
          </div>
          <div className='filter-actions'>
            <Button theme='primary' variant='outline' data-testid='search-button' onClick={() => patchQuery({ keyword: keywordDraft.trim() })}>查询</Button>
            <Button variant='text' onClick={() => { setKeywordDraft(''); setSearchParams(new URLSearchParams(), { replace: true }); }}>重置</Button>
          </div>
        </div>

        <Table<UserSummary>
          data-testid='user-table'
          rowKey='id'
          columns={columns}
          data={rows}
          loading={loading}
          size='medium'
          hover
          stripe={false}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total,
            showPageSize: false,
            showJumper: true,
          }}
          onPageChange={(pageInfo) => patchQuery({ page: String(pageInfo.current ?? 1) })}
          empty={'没有符合条件的员工'}
        />
      </div>

      <InviteDrawer
        visible={inviteVisible}
        sites={sites}
        roles={roles}
        onClose={() => setInviteVisible(false)}
        onInvited={() => {
          setInviteVisible(false);
          void loadList();
        }}
      />

      <ConfirmActionDialog
        visible={pending !== null}
        title={pending ? ACTION_TEXT[pending.kind].title : ''}
        description={pending ? ACTION_TEXT[pending.kind].description : ''}
        target={pending ? pending.user.name + '（' + pending.user.loginName + '）' : ''}
        confirmText={pending ? ACTION_TEXT[pending.kind].confirm : '确认'}
        reasonRequired={pending ? ACTION_TEXT[pending.kind].reason : false}
        loading={pendingLoading}
        onCancel={() => setPending(null)}
        onConfirm={(reason) => void runPending(reason)}
      />
    </div>
  );
}

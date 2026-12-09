import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, MessagePlugin, Space, Table, Tag } from 'tdesign-react';
import type { PrimaryTableCol } from 'tdesign-react';
import { usePermissions } from '../auth/PermissionContext';
import { ApiError, iamApi } from '../api/client';
import { MANAGE_PERMISSION } from '../api/permissions';
import type { LoginEvent, RoleDef, SessionInfo, UserDetail, UserRoleGrant } from '../api/types';
import { RoleAssignDialog } from '../components/RoleAssignDialog';
import { StatusTag } from '../components/StatusTag';
import { ROLE_LEVEL_LABEL, formatDateTime, formatExpiry, maskPhone } from '../utils/format';

interface RoleGroup {
  key: string;
  title: string;
  siteLabel: string;
  grants: UserRoleGrant[];
}

export function UserDetailPage() {
  const { id = '' } = useParams();
  const { has } = usePermissions();
  const manage = has(MANAGE_PERMISSION);
  const [user, setUser] = useState<UserDetail | null>(null);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [assignVisible, setAssignVisible] = useState(false);
  const [sessionPending, setSessionPending] = useState<SessionInfo | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [detail, roleList] = await Promise.all([iamApi.getUser(id), iamApi.listRoles()]);
      setUser(detail);
      setRoles(roleList.items);
    } catch (cause) {
      setUser(null);
      setLoadError(cause instanceof ApiError ? cause.message : '员工详情加载失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo<RoleGroup[]>(() => {
    if (!user) return [];
    const map = new Map<string, RoleGroup>();
    user.roleGrants.forEach((grant) => {
      const key = grant.site ? grant.site.id : 'system';
      const title = grant.site ? grant.site.name : '系统级（跨会所）';
      const siteLabel = grant.site ? grant.site.name : '全部会所';
      const existing = map.get(key);
      if (existing) {
        existing.grants.push(grant);
      } else {
        map.set(key, { key, title, siteLabel, grants: [grant] });
      }
    });
    return Array.from(map.values());
  }, [user]);

  const revoke = useCallback(async (grant: UserRoleGrant) => {
    if (!user) return;
    setRevokeError(null);
    setRevokingId(grant.id);
    try {
      await iamApi.revokeRole(user.id, grant.id);
      MessagePlugin.success('已撤销角色：' + grant.role.name);
      await load();
    } catch (cause) {
      const message = cause instanceof ApiError ? cause.message : '撤销角色失败';
      setRevokeError(message);
      MessagePlugin.error(message);
    } finally {
      setRevokingId(null);
    }
  }, [user, load]);

  const revokeSession = useCallback(async (session: SessionInfo) => {
    if (!user) return;
    try {
      await iamApi.revokeSessions(user.id);
      MessagePlugin.success('会话已下线');
      setSessionPending(null);
      await load();
    } catch (cause) {
      MessagePlugin.error(cause instanceof ApiError ? cause.message : '会话下线失败');
    }
  }, [user, load]);

  const eventColumns = useMemo<PrimaryTableCol<LoginEvent>[]>(() => [
    { colKey: 'at', title: '时间', width: 170, cell: ({ row }) => formatDateTime(row.at) },
    { colKey: 'ip', title: 'IP', width: 140 },
    { colKey: 'device', title: '设备', width: 200 },
    {
      colKey: 'result',
      title: '结果',
      width: 100,
      cell: ({ row }) => (row.result === 'success' ? <Tag theme='success' variant='light'>成功</Tag> : <Tag theme='danger' variant='light'>失败</Tag>),
    },
    { colKey: 'detail', title: '说明' },
  ], []);

  const sessionColumns = useMemo<PrimaryTableCol<SessionInfo>[]>(() => [
    { colKey: 'device', title: '设备', width: 200 },
    { colKey: 'ip', title: 'IP', width: 140 },
    { colKey: 'loginAt', title: '登录时间', width: 170, cell: ({ row }) => formatDateTime(row.loginAt) },
    { colKey: 'lastActiveAt', title: '最近活跃', width: 170, cell: ({ row }) => formatDateTime(row.lastActiveAt) },
    {
      colKey: 'current',
      title: '当前会话',
      width: 110,
      cell: ({ row }) => (row.current ? <Tag theme='primary' variant='light'>当前</Tag> : <span className='muted'>其他</span>),
    },
    {
      colKey: 'op',
      title: '操作',
      width: 110,
      cell: ({ row }) => (manage ? (
        <Button variant='text' theme='danger' size='small' onClick={() => setSessionPending(row)}>下线</Button>
      ) : <span className='muted'>-</span>),
    },
  ], [manage]);

  if (loading && !user) {
    return <div className='panel'><span className='muted'>加载中…</span></div>;
  }

  if (!user) {
    return (
      <div className='panel'>
        <p className='field-error' data-testid='detail-error'>{loadError ?? '员工不存在'}</p>
        <Link className='link' to='/admin/users'>返回员工列表</Link>
      </div>
    );
  }

  return (
    <div>
      <div className='page-head'>
        <div>
          <div className='breadcrumb'><Link className='link' to='/admin/users'>员工管理</Link> / 员工详情</div>
          <h1 className='page-title'>{user.name} <span className='muted mono' data-testid='detail-login-name'>{user.loginName}</span></h1>
        </div>
        <div className='page-actions'>
          <Link className='link' to='/admin/users'>返回列表</Link>
          {manage ? (
            <Button theme='primary' data-testid='assign-role-button' onClick={() => setAssignVisible(true)}>分配角色</Button>
          ) : null}
        </div>
      </div>

      <div className='panel'>
        <h2 className='panel-title'>基本信息</h2>
        <div className='info-grid'>
          <div className='info-cell'><span className='info-label'>登录名</span><span className='info-value mono'>{user.loginName}</span></div>
          <div className='info-cell'><span className='info-label'>姓名</span><span className='info-value'>{user.name}</span></div>
          <div className='info-cell'><span className='info-label'>手机号</span><span className='info-value mono' data-testid='detail-phone'>{maskPhone(user.phone)}</span></div>
          <div className='info-cell'><span className='info-label'>状态</span><span className='info-value'><StatusTag status={user.status} /></span></div>
          <div className='info-cell'><span className='info-label'>主会所</span><span className='info-value'>{user.primarySite.name}</span></div>
          <div className='info-cell'><span className='info-label'>归属会所</span><span className='info-value' data-testid='detail-sites'>{user.sites.map((site) => site.name).join(' / ') || '未归属'}</span></div>
          <div className='info-cell'><span className='info-label'>最后登录</span><span className='info-value'>{formatDateTime(user.lastLoginAt)}</span></div>
          <div className='info-cell'><span className='info-label'>创建时间</span><span className='info-value'>{formatDateTime(user.createdAt)}</span></div>
        </div>
      </div>

      <div className='panel'>
        <div className='panel-head'>
          <h2 className='panel-title'>角色列表（按会所分组）</h2>
          <span className='muted'>共 {user.roleGrants.length} 条授权</span>
        </div>
        {revokeError ? (
          <div className='inline-alert' data-testid='revoke-error'>
            <span className='field-error'>{revokeError}</span>
          </div>
        ) : null}
        {groups.length === 0 ? <p className='muted'>该员工尚无角色授权</p> : null}
        {groups.map((group) => (
          <div className='role-group' key={group.key}>
            <div className='role-group-head'>
              <span className='role-group-title'>{group.title}</span>
              <span className='muted'>会所范围：{group.siteLabel}</span>
            </div>
            {group.grants.map((grant) => (
              <div className='role-row' key={grant.id} data-testid={'role-row-' + grant.id}>
                <div className='role-row-main'>
                  <span className='role-name'>{grant.role.name}</span>
                  <Tag size='small' variant='outline' theme='default'>{ROLE_LEVEL_LABEL[grant.role.level]}</Tag>
                </div>
                <div className='role-row-meta'>
                  <span>授予人：{grant.grantedBy}</span>
                  <span>授予时间：{formatDateTime(grant.grantedAt)}</span>
                  <span>到期时间：{formatExpiry(grant.expiresAt)}</span>
                </div>
                {manage ? (
                  <Button
                    variant='text'
                    theme='danger'
                    size='small'
                    loading={revokingId === grant.id}
                    data-testid={'revoke-' + grant.id}
                    onClick={() => void revoke(grant)}
                  >撤销</Button>
                ) : null}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className='panel'>
        <div className='panel-head'>
          <h2 className='panel-title'>最近登录事件</h2>
          <span className='muted'>显示最近 {Math.min(20, user.loginEvents.length)} 条</span>
        </div>
        <div data-testid='login-events'>
          <Table<LoginEvent>
            rowKey='id'
            columns={eventColumns}
            data={user.loginEvents.slice(0, 20)}
            size='small'
            empty='暂无登录记录'
          />
        </div>
      </div>

      <div className='panel'>
        <div className='panel-head'>
          <h2 className='panel-title'>有效会话</h2>
          <span className='muted'>共 {user.sessions.length} 个</span>
        </div>
        <div data-testid='sessions'>
          <Table<SessionInfo>
            rowKey='id'
            columns={sessionColumns}
            data={user.sessions}
            size='small'
            empty='暂无有效会话'
          />
        </div>
      </div>

      <RoleAssignDialog
        visible={assignVisible}
        user={user}
        roles={roles}
        onClose={() => setAssignVisible(false)}
        onAssigned={() => {
          setAssignVisible(false);
          void load();
        }}
      />

      {sessionPending ? (
        <div className='modal-mask' data-testid='session-confirm'>
          <div className='modal-card'>
            <h3 className='modal-title'>下线该会话</h3>
            <p className='muted'>将立即失效 {sessionPending.device} 的登录会话。</p>
            <Space>
              <Button theme='primary' onClick={() => void revokeSession(sessionPending)}>确认下线</Button>
              <Button variant='outline' onClick={() => setSessionPending(null)}>取消</Button>
            </Space>
          </div>
        </div>
      ) : null}
    </div>
  );
}


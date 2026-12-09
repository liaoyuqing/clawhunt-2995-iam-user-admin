import { HttpResponse, http } from 'msw';
import type { AssignRolePayload, InvitePayload, UserStatus } from '../api/types';
import { VALIDATION_MESSAGES, validateInvite } from '../api/validation';
import { maskPhone } from '../utils/format';
import type { MockDb } from './db';
import {
  MANAGE_PERMISSION,
  SYSTEM_ADMIN_ROLE,
  findUser,
  nowCstIso,
  roleRef,
  sysAdminGrantCount,
  toSummary,
} from './db';
import { TOTP_UNAVAILABLE_MESSAGE } from './totp';

type Json = Record<string, unknown>;

function reply(status: number, body: unknown) {
  return HttpResponse.json(body as Json, { status });
}

export function createHandlers(db: MockDb) {
  const canManage = () => db.permissions.includes(MANAGE_PERMISSION);
  const forbidden = () => reply(403, { code: 'forbidden', message: '缺少 iam.user.manage 权限' });

  return [
    http.get('/api/iam/me/permissions', () => reply(200, { permissions: db.permissions })),

    http.get('/api/iam/sites', () => reply(200, { items: db.sites })),

    http.get('/api/iam/roles', () => reply(200, { items: db.roles })),

    http.get('/api/iam/users', ({ request }) => {
      const url = new URL(request.url);
      const status = url.searchParams.get('status') ?? '';
      const siteId = url.searchParams.get('siteId') ?? '';
      const roleCode = url.searchParams.get('roleCode') ?? '';
      const keyword = (url.searchParams.get('keyword') ?? '').trim().toLowerCase();
      const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);
      const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? '20') || 20);

      const filtered = db.users.filter((user) => {
        if (status && user.status !== status) return false;
        if (siteId && user.primarySite.id !== siteId) return false;
        if (roleCode && !user.roleGrants.some((grant) => grant.role.code === roleCode)) return false;
        if (keyword) {
          const haystack = (user.loginName + ' ' + user.name + ' ' + user.phone).toLowerCase();
          if (!haystack.includes(keyword)) return false;
        }
        return true;
      });
      const start = (page - 1) * pageSize;
      return reply(200, {
        items: filtered.slice(start, start + pageSize).map(toSummary),
        total: filtered.length,
        page,
        pageSize,
      });
    }),

    http.get('/api/iam/users/:id', ({ params }) => {
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      return reply(200, user);
    }),

    http.post('/api/iam/users/invitations', async ({ request }) => {
      if (!canManage()) return forbidden();
      const body = (await request.json()) as Partial<InvitePayload>;
      const errors = validateInvite(body);
      if (errors.length > 0) {
        return reply(400, { code: 'validation_failed', message: errors[0].message, fields: errors });
      }
      const loginName = String(body.loginName).trim();
      if (db.users.some((user) => user.loginName.toLowerCase() === loginName.toLowerCase())) {
        return reply(409, { code: 'login_name_taken', message: '登录名已存在，请更换' });
      }
      const role = db.roles.find((item) => item.code === body.roleCode);
      if (!role) return reply(400, { code: 'role_not_found', message: '角色不存在' });
      const site = db.sites.find((item) => item.id === body.primarySiteId);
      if (!site) return reply(400, { code: 'site_not_found', message: '会所不存在' });
      const id = 'u-' + String(9000 + db.users.length);
      const grantedAt = nowCstIso();
      const grant = {
        id: 'grant-' + id + '-1',
        role: roleRef(role),
        site: role.level === 'site' ? site : null,
        grantedBy: '当前操作人',
        grantedAt,
        expiresAt: null,
      };
      db.users.unshift({
        id,
        loginName,
        name: String(body.name).trim(),
        phone: String(body.phone).trim(),
        status: 'invited',
        primarySite: site,
        sites: [site],
        roles: [roleRef(role)],
        lastLoginAt: null,
        createdAt: grantedAt,
        roleGrants: [grant],
        loginEvents: [],
        sessions: [],
      });
      return reply(201, { id, status: 'invited' });
    }),

    http.post('/api/iam/users/:id/status', async ({ request, params }) => {
      if (!canManage()) return forbidden();
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      const body = (await request.json()) as { status?: UserStatus; reason?: string };
      const reason = (body.reason ?? '').trim();
      if (!reason) return reply(400, { code: 'reason_required', message: VALIDATION_MESSAGES.reasonRequired });
      if (body.status !== 'active' && body.status !== 'disabled') {
        return reply(400, { code: 'invalid_status', message: '状态只能是 active 或 disabled' });
      }
      user.status = body.status;
      if (body.status === 'disabled') user.sessions = [];
      return reply(200, { id: user.id, status: user.status });
    }),

    http.post('/api/iam/users/:id/password-resets', ({ params }) => {
      if (!canManage()) return forbidden();
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      return reply(200, { delivery: 'sms', phoneMasked: maskPhone(user.phone) });
    }),

    http.post('/api/iam/users/:id/unlock', ({ params }) => {
      if (!canManage()) return forbidden();
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      if (user.status !== 'locked') {
        return reply(409, { code: 'invalid_state', message: '账号当前不处于锁定状态，无需解除' });
      }
      user.status = 'active';
      return reply(200, { id: user.id, status: user.status });
    }),

    http.post('/api/iam/users/:id/sessions/revoke', ({ params }) => {
      if (!canManage()) return forbidden();
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      const revoked = user.sessions.length;
      user.sessions = [];
      return reply(200, { revoked });
    }),

    http.post('/api/iam/users/:id/roles', async ({ request, params }) => {
      if (!canManage()) return forbidden();
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      const stepUpToken = request.headers.get('x-step-up-token');
      db.requestLog.push({
        method: 'POST',
        path: '/api/iam/users/' + user.id + '/roles',
        stepUpToken,
      });
      const body = (await request.json()) as AssignRolePayload;
      const reason = (body.reason ?? '').trim();
      if (!reason) return reply(400, { code: 'reason_required', message: VALIDATION_MESSAGES.reasonRequired });
      const role = db.roles.find((item) => item.code === body.roleCode);
      if (!role) return reply(400, { code: 'role_not_found', message: '角色不存在' });
      if (role.level === 'site') {
        if (!body.siteId) {
          return reply(400, { code: 'site_required', message: VALIDATION_MESSAGES.siteRuleRequired });
        }
        if (!user.sites.some((site) => site.id === body.siteId)) {
          return reply(400, { code: 'site_not_member', message: '该会所不在员工的归属会所内' });
        }
      }
      if (role.code === SYSTEM_ADMIN_ROLE) {
        if (!db.stepUpCode) {
          return reply(403, { code: 'step_up_unavailable', message: TOTP_UNAVAILABLE_MESSAGE });
        }
        if (!stepUpToken) {
          return reply(403, {
            code: 'step_up_required',
            message: '授予系统管理员需要二次验证',
            method: 'totp',
            challenge_id: 'chal_' + String(db.requestLog.length),
          });
        }
        if (stepUpToken !== db.stepUpCode) {
          return reply(403, { code: 'invalid_step_up', message: '动态验证码错误，请重新输入' });
        }
      }
      const duplicated = user.roleGrants.some(
        (grant) => grant.role.code === role.code && (grant.site ? grant.site.id : '') === (body.siteId ?? ''),
      );
      if (duplicated) return reply(409, { code: 'role_exists', message: '该员工已拥有此角色，请勿重复分配' });
      const grant = {
        id: 'grant-' + String(db.requestLog.length) + '-' + String(db.users.length),
        role: roleRef(role),
        site: role.level === 'site' ? (user.sites.find((site) => site.id === body.siteId) ?? null) : null,
        grantedBy: '当前操作人',
        grantedAt: nowCstIso(),
        expiresAt: body.expiresAt ?? null,
      };
      user.roleGrants = [...user.roleGrants, grant];
      user.roles = user.roleGrants.map((item) => item.role);
      return reply(200, { id: grant.id });
    }),

    http.delete('/api/iam/users/:id/roles/:grantId', ({ params }) => {
      if (!canManage()) return forbidden();
      const user = findUser(db, String(params.id));
      if (!user) return reply(404, { code: 'not_found', message: '员工不存在或已被删除' });
      const grant = user.roleGrants.find((item) => item.id === String(params.grantId));
      if (!grant) return reply(404, { code: 'grant_not_found', message: '角色授权不存在' });
      if (grant.role.code === SYSTEM_ADMIN_ROLE && sysAdminGrantCount(db) <= 1) {
        return reply(409, {
          code: 'last_sys_admin',
          message: '系统至少需要保留一名系统管理员，无法撤销最后一名系统管理员',
        });
      }
      user.roleGrants = user.roleGrants.filter((item) => item.id !== grant.id);
      user.roles = user.roleGrants.map((item) => item.role);
      return reply(200, { id: grant.id });
    }),
  ];
}

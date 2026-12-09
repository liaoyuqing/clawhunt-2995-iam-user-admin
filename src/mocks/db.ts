import type {
  LoginEvent,
  RoleDef,
  RoleRef,
  SessionInfo,
  SiteRef,
  UserDetail,
  UserRoleGrant,
  UserStatus,
  UserSummary,
} from '../api/types';

export interface RequestLogEntry {
  method: string;
  path: string;
  stepUpToken: string | null;
}

export interface MockDb {
  users: UserDetail[];
  roles: RoleDef[];
  sites: SiteRef[];
  permissions: string[];
  requestLog: RequestLogEntry[];
  stepUpCode: string | null;
  totpSource: 'env' | 'demo-fallback' | 'unconfigured';
}

export interface DbOptions {
  permissionProfile?: 'full' | 'readonly';
  stepUpCode?: string | null;
  userCount?: number;
}

import { MANAGE_PERMISSION, READ_PERMISSION, SYSTEM_ADMIN_ROLE } from '../api/permissions';
import { resolveMockTotp } from './totp';

export { MANAGE_PERMISSION, READ_PERMISSION, SYSTEM_ADMIN_ROLE };

export const ROLE_DEFS: RoleDef[] = [
  { code: 'sys_admin', name: '系统管理员', level: 'system', description: '平台最高权限，可管理全部会所与账号' },
  { code: 'ops_admin', name: '运营管理员', level: 'system', description: '跨会所运营与数据查看' },
  { code: 'site_manager', name: '会所管理员', level: 'site', description: '单会所内的账号与内容管理' },
  { code: 'role_steward', name: '会所运营专员', level: 'site', description: '单会所内的会员运营' },
  { code: 'sales_rep', name: '招商业务员', level: 'org', description: '招商线索与商机跟进' },
  { code: 'member_auditor', name: '会员审核员', level: 'org', description: '会员入驻材料审核' },
];

export const SITE_DEFS: SiteRef[] = [
  { id: 'site-yunqi', name: '云栖会所' },
  { id: 'site-xinghe', name: '星河会所' },
  { id: 'site-linjiang', name: '临江会所' },
  { id: 'site-songlan', name: '松岚会所' },
];

const SEED: Array<[string, string]> = [
  ['顾清', 'gu.qing'],
  ['沈亦', 'shen.yi'],
  ['林舟', 'lin.zhou'],
  ['周未', 'zhou.wei'],
  ['陆遥', 'lu.yao'],
  ['江野', 'jiang.ye'],
  ['苏澈', 'su.che'],
  ['陈默', 'chen.mo'],
  ['韩棠', 'han.tang'],
  ['唐砚', 'tang.yan'],
  ['白露', 'bai.lu'],
  ['何洲', 'he.zhou'],
  ['秦岚', 'qin.lan'],
  ['温故', 'wen.gu'],
  ['叶阑', 'ye.lan'],
  ['凌昭', 'ling.zhao'],
  ['邢野', 'xing.ye'],
  ['沉璧', 'chen.bi'],
  ['余杭', 'yu.hang'],
  ['梁溪', 'liang.xi'],
  ['楚辞', 'chu.ci'],
  ['程岸', 'cheng.an'],
  ['戴星', 'dai.xing'],
  ['董书', 'dong.shu'],
  ['杜衡', 'du.heng'],
  ['方屿', 'fang.yu'],
  ['冯至', 'feng.zhi'],
  ['甘棠', 'gan.tang'],
  ['高岑', 'gao.cen'],
  ['葛覃', 'ge.tan'],
  ['关雎', 'guan.ju'],
  ['郭襄', 'guo.xiang'],
  ['海桐', 'hai.tong'],
  ['洪崖', 'hong.ya'],
  ['胡杨', 'hu.yang'],
  ['黄栌', 'huang.lu'],
  ['纪云', 'ji.yun'],
  ['蒋白', 'jiang.bai'],
  ['金桔', 'jin.ju'],
  ['柯岩', 'ke.yan'],
  ['蓝田', 'lan.tian'],
  ['雷泽', 'lei.ze'],
  ['黎川', 'li.chuan'],
  ['李渡', 'li.du'],
  ['连翘', 'lian.qiao'],
];

const STATUS_BY_INDEX: UserStatus[] = [
  'active',
  'active',
  'invited',
  'locked',
  'disabled',
  'active',
  'invited',
  'active',
  'active',
  'locked',
  'disabled',
  'active',
  'invited',
  'active',
  'locked',
  'disabled',
  'active',
  'active',
  'active',
  'invited',
];

const TAIL_STATUS: UserStatus[] = ['active', 'invited', 'active', 'locked', 'active', 'disabled'];

function pad2(value: number): string {
  return value < 10 ? '0' + String(value) : String(value);
}

export function toCstIso(ms: number): string {
  const shifted = new Date(ms + 8 * 3600 * 1000);
  const iso = shifted.toISOString();
  return iso.slice(0, 10) + 'T' + iso.slice(11, 19) + '+08:00';
}

export function nowCstIso(): string {
  return toCstIso(Date.now());
}

function statusOf(index: number): UserStatus {
  if (index < STATUS_BY_INDEX.length) return STATUS_BY_INDEX[index];
  return TAIL_STATUS[(index - STATUS_BY_INDEX.length) % TAIL_STATUS.length];
}

export function roleRef(role: RoleDef): RoleRef {
  return { code: role.code, name: role.name, level: role.level };
}

function makeGrant(
  id: string,
  role: RoleDef,
  site: SiteRef | null,
  grantedBy: string,
  grantedAtMs: number,
  expiresAt: string | null,
): UserRoleGrant {
  return {
    id,
    role: roleRef(role),
    site,
    grantedBy,
    grantedAt: toCstIso(grantedAtMs),
    expiresAt,
  };
}

function makeLoginEvents(seedIndex: number, count: number): LoginEvent[] {
  const base = Date.parse('2026-12-09T09:12:00+08:00');
  const devices = ['Windows 11 · Edge', 'iPhone 15 · 微信小程序', 'macOS 14 · Safari', 'Android 14 · Chrome'];
  const events: LoginEvent[] = [];
  for (let i = 0; i < count; i += 1) {
    const failed = i > 0 && i % 7 === 3;
    events.push({
      id: 'log-' + String(seedIndex + 1000) + '-' + String(i + 1),
      at: toCstIso(base - i * 5 * 3600 * 1000 - seedIndex * 60 * 1000),
      ip: '10.12.8.' + String(20 + (seedIndex % 40)),
      device: devices[(seedIndex + i) % devices.length],
      result: failed ? 'failed' : 'success',
      detail: failed ? '密码错误（连续第 2 次）' : '短信验证码登录',
    });
  }
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

function makeSessions(seedIndex: number): SessionInfo[] {
  const base = Date.parse('2026-12-09T09:12:00+08:00');
  if (seedIndex !== 0) {
    return [
      {
        id: 'sess-' + String(seedIndex + 1000) + '-1',
        device: 'Windows 11 · Edge',
        ip: '10.12.8.' + String(20 + (seedIndex % 40)),
        loginAt: toCstIso(base - 3 * 3600 * 1000),
        lastActiveAt: toCstIso(base - 20 * 60 * 1000),
        current: true,
      },
    ];
  }
  return [
    {
      id: 'sess-1000-1',
      device: 'Windows 11 · Edge',
      ip: '10.12.8.20',
      loginAt: toCstIso(base - 2 * 3600 * 1000),
      lastActiveAt: toCstIso(base - 4 * 60 * 1000),
      current: true,
    },
    {
      id: 'sess-1000-2',
      device: 'iPhone 15 · 微信小程序',
      ip: '10.12.8.31',
      loginAt: toCstIso(base - 26 * 3600 * 1000),
      lastActiveAt: toCstIso(base - 9 * 3600 * 1000),
      current: false,
    },
    {
      id: 'sess-1000-3',
      device: 'macOS 14 · Safari',
      ip: '10.12.8.44',
      loginAt: toCstIso(base - 74 * 3600 * 1000),
      lastActiveAt: toCstIso(base - 50 * 3600 * 1000),
      current: false,
    },
  ];
}

function buildGrants(index: number, primary: SiteRef): UserRoleGrant[] {
  const byCode = (code: string): RoleDef => ROLE_DEFS.find((item) => item.code === code) as RoleDef;
  const grantedAt = Date.parse('2026-09-12T10:20:00+08:00');
  if (index === 0) {
    return [
      makeGrant('grant-1000-1', byCode('sys_admin'), null, '系统初始化', grantedAt, null),
      makeGrant('grant-1000-2', byCode('site_manager'), SITE_DEFS[1], '顾清', grantedAt + 86400000, '2027-06-30'),
    ];
  }
  if (index === 1) {
    return [
      makeGrant('grant-1001-1', byCode('site_manager'), primary, '顾清', grantedAt + 2 * 86400000, '2027-03-31'),
      makeGrant('grant-1001-2', byCode('sales_rep'), null, '顾清', grantedAt + 3 * 86400000, null),
    ];
  }
  if (index === 3) {
    return [makeGrant('grant-1003-1', byCode('ops_admin'), null, '系统初始化', grantedAt + 5 * 86400000, null)];
  }
  const bucket = index % 4;
  const grantId = 'grant-' + String(1000 + index) + '-1';
  if (bucket === 0) {
    return [makeGrant(grantId, byCode('role_steward'), primary, '沈亦', grantedAt + index * 86400000, '2027-01-31')];
  }
  if (bucket === 1) {
    return [makeGrant(grantId, byCode('sales_rep'), null, '沈亦', grantedAt + index * 86400000, null)];
  }
  if (bucket === 2) {
    return [makeGrant(grantId, byCode('member_auditor'), null, '顾清', grantedAt + index * 86400000, null)];
  }
  return [makeGrant(grantId, byCode('site_manager'), primary, '顾清', grantedAt + index * 86400000, '2027-09-30')];
}

function buildUser(index: number): UserDetail {
  const [name, loginName] = SEED[index];
  const primary = SITE_DEFS[index % SITE_DEFS.length];
  const sites: SiteRef[] = [primary];
  if (index % 5 === 0) {
    const extra = SITE_DEFS[(index + 1) % SITE_DEFS.length];
    if (extra.id !== primary.id) sites.push(extra);
  }
  const status = statusOf(index);
  const lastLoginAt = status === 'invited' ? null : toCstIso(Date.parse('2026-12-09T09:12:00+08:00') - index * 47 * 60 * 1000);
  const detail: UserDetail = {
    id: 'u-' + String(1000 + index),
    loginName,
    name,
    phone: '138' + String(10000000 + index + 1),
    status,
    primarySite: primary,
    sites,
    roles: [],
    lastLoginAt,
    createdAt: '2025-' + pad2((index % 9) + 1) + '-' + pad2((index % 27) + 1) + 'T09:00:00+08:00',
    roleGrants: [],
    loginEvents: makeLoginEvents(index, index === 0 ? 25 : 4 + (index % 6)),
    sessions: status === 'disabled' || status === 'invited' ? [] : makeSessions(index),
  };
  detail.roleGrants = buildGrants(index, primary);
  detail.roles = detail.roleGrants.map((grant) => grant.role);
  return detail;
}

export function toSummary(user: UserDetail): UserSummary {
  const { roleGrants, loginEvents, sessions, ...rest } = user;
  void roleGrants;
  void loginEvents;
  void sessions;
  return rest;
}

export function createDb(options: DbOptions = {}): MockDb {
  const count = options.userCount ?? SEED.length;
  const users: UserDetail[] = [];
  for (let i = 0; i < count; i += 1) {
    users.push(buildUser(i));
  }
  const readonly = options.permissionProfile === 'readonly';
  const totp = resolveMockTotp();
  const stepUpCode = options.stepUpCode === undefined ? totp.code : options.stepUpCode;
  const totpSource = options.stepUpCode === undefined ? totp.source : options.stepUpCode ? 'env' : 'unconfigured';
  return {
    users,
    roles: ROLE_DEFS,
    sites: SITE_DEFS,
    permissions: readonly ? [READ_PERMISSION] : [READ_PERMISSION, MANAGE_PERMISSION, 'iam.role.assign'],
    requestLog: [],
    stepUpCode,
    totpSource,
  };
}

export function findUser(db: MockDb, id: string): UserDetail | undefined {
  return db.users.find((user) => user.id === id);
}

export function sysAdminGrantCount(db: MockDb): number {
  return db.users.reduce((total, user) => {
    return total + user.roleGrants.filter((grant) => grant.role.code === SYSTEM_ADMIN_ROLE).length;
  }, 0);
}

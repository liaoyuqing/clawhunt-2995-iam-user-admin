export type UserStatus = 'invited' | 'active' | 'locked' | 'disabled';

export type RoleLevel = 'system' | 'site' | 'org';

export interface SiteRef {
  id: string;
  name: string;
}

export interface RoleRef {
  code: string;
  name: string;
  level: RoleLevel;
}

export interface RoleDef extends RoleRef {
  description: string;
}

export interface UserRoleGrant {
  id: string;
  role: RoleRef;
  site: SiteRef | null;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string | null;
}

export interface LoginEvent {
  id: string;
  at: string;
  ip: string;
  device: string;
  result: 'success' | 'failed';
  detail: string;
}

export interface SessionInfo {
  id: string;
  device: string;
  ip: string;
  loginAt: string;
  lastActiveAt: string;
  current: boolean;
}

export interface UserSummary {
  id: string;
  loginName: string;
  name: string;
  phone: string;
  status: UserStatus;
  primarySite: SiteRef;
  sites: SiteRef[];
  roles: RoleRef[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UserDetail extends UserSummary {
  roleGrants: UserRoleGrant[];
  loginEvents: LoginEvent[];
  sessions: SessionInfo[];
}

export interface UserQuery {
  status?: UserStatus;
  siteId?: string;
  roleCode?: string;
  keyword?: string;
  page: number;
  pageSize: number;
}

export interface UserPage {
  items: UserSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InvitePayload {
  loginName: string;
  name: string;
  phone: string;
  primarySiteId: string;
  roleCode: string;
}

export interface AssignRolePayload {
  roleCode: string;
  siteId?: string;
  expiresAt?: string | null;
  reason: string;
}

export interface PermissionResponse {
  permissions: string[];
}

export interface ListResponse<T> {
  items: T[];
}


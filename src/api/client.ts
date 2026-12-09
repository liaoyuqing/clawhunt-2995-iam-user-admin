import type {
  AssignRolePayload,
  InvitePayload,
  ListResponse,
  PermissionResponse,
  RoleDef,
  SiteRef,
  UserDetail,
  UserPage,
  UserQuery,
  UserStatus,
  UserSummary,
} from './types';

// 唯一适配层：后端就绪后只改这里（VITE_IAM_API_BASE + 本文件的路径与字段映射）。
export const API_BASE: string = import.meta.env.VITE_IAM_API_BASE ?? '';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly payload: Record<string, unknown>;

  constructor(status: number, payload: Record<string, unknown>) {
    super(typeof payload.message === 'string' ? payload.message : '请求失败（HTTP ' + String(status) + '）');
    this.name = 'ApiError';
    this.status = status;
    this.code = typeof payload.code === 'string' ? payload.code : 'unknown';
    this.payload = payload;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  stepUpToken?: string | null;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.stepUpToken) {
    headers['X-Step-Up-Token'] = options.stepUpToken;
  }
  const response = await fetch(API_BASE + path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = { message: raw };
    }
  }
  if (!response.ok) {
    throw new ApiError(response.status, (data ?? {}) as Record<string, unknown>);
  }
  return data as T;
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '' || value === 0) return;
    search.set(key, String(value));
  });
  const query = search.toString();
  return query ? '?' + query : '';
}

export const iamApi = {
  getPermissions(): Promise<PermissionResponse> {
    return request<PermissionResponse>('/api/iam/me/permissions');
  },

  listUsers(query: UserQuery): Promise<UserPage> {
    const path =
      '/api/iam/users' +
      toQuery({
        status: query.status,
        siteId: query.siteId,
        roleCode: query.roleCode,
        keyword: (query.keyword ?? '').trim(),
        page: query.page,
        pageSize: query.pageSize,
      });
    return request<UserPage>(path);
  },

  getUser(id: string): Promise<UserDetail> {
    return request<UserDetail>('/api/iam/users/' + encodeURIComponent(id));
  },

  listSites(): Promise<ListResponse<SiteRef>> {
    return request<ListResponse<SiteRef>>('/api/iam/sites');
  },

  listRoles(): Promise<ListResponse<RoleDef>> {
    return request<ListResponse<RoleDef>>('/api/iam/roles');
  },

  inviteUser(payload: InvitePayload): Promise<{ id: string }> {
    return request<{ id: string }>('/api/iam/users/invitations', { method: 'POST', body: payload });
  },

  updateStatus(id: string, payload: { status: UserStatus; reason: string }): Promise<{ id: string; status: UserStatus }> {
    return request<{ id: string; status: UserStatus }>('/api/iam/users/' + encodeURIComponent(id) + '/status', {
      method: 'POST',
      body: payload,
    });
  },

  resetPassword(id: string): Promise<{ delivery: string; phoneMasked: string }> {
    return request<{ delivery: string; phoneMasked: string }>('/api/iam/users/' + encodeURIComponent(id) + '/password-resets', {
      method: 'POST',
    });
  },

  unlock(id: string): Promise<{ id: string; status: UserStatus }> {
    return request<{ id: string; status: UserStatus }>('/api/iam/users/' + encodeURIComponent(id) + '/unlock', {
      method: 'POST',
    });
  },

  revokeSessions(id: string): Promise<{ revoked: number }> {
    return request<{ revoked: number }>('/api/iam/users/' + encodeURIComponent(id) + '/sessions/revoke', {
      method: 'POST',
    });
  },

  assignRole(id: string, payload: AssignRolePayload, stepUpToken?: string | null): Promise<{ id: string }> {
    return request<{ id: string }>('/api/iam/users/' + encodeURIComponent(id) + '/roles', {
      method: 'POST',
      body: payload,
      stepUpToken: stepUpToken ?? null,
    });
  },

  revokeRole(id: string, grantId: string): Promise<{ id: string }> {
    return request<{ id: string }>(
      '/api/iam/users/' + encodeURIComponent(id) + '/roles/' + encodeURIComponent(grantId),
      { method: 'DELETE' },
    );
  },
};

export type { UserSummary };


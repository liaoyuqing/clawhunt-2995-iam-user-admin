import type { RoleLevel, UserStatus } from '../api/types';

export interface StatusMeta {
  label: string;
  theme: 'primary' | 'success' | 'warning' | 'danger';
}

export const STATUS_META: Record<UserStatus, StatusMeta> = {
  invited: { label: '邀请中', theme: 'primary' },
  active: { label: '正常', theme: 'success' },
  locked: { label: '已锁定', theme: 'warning' },
  disabled: { label: '已停用', theme: 'danger' },
};

export const STATUS_ORDER: UserStatus[] = ['invited', 'active', 'locked', 'disabled'];

export const ROLE_LEVEL_LABEL: Record<RoleLevel, string> = {
  system: '系统级',
  site: '会所级',
  org: '组织级',
};

export function statusLabel(status: UserStatus): string {
  return STATUS_META[status].label;
}

export function maskPhone(phone: string): string {
  if (!/^[0-9]{11}$/.test(phone)) return phone;
  return phone.slice(0, 3) + '****' + phone.slice(7);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const normalized = value.replace('T', ' ');
  return normalized.slice(0, 16);
}

export function formatLastLogin(value: string | null | undefined): string {
  if (!value) return '从未登录';
  return formatDateTime(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return value.slice(0, 10);
}

export function formatExpiry(value: string | null | undefined): string {
  return value ? formatDate(value) : '长期有效';
}

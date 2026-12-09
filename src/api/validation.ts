import type { InvitePayload } from './types';

// 前后端共用同一份校验规则：mock 服务端与前端表单都从这里取，避免两边漂移。
export const LOGIN_NAME_PATTERN = /^[a-zA-Z0-9._]{4,20}$/;
export const NAME_MIN = 2;
export const NAME_MAX = 20;
export const PHONE_PATTERN = /^1[3-9][0-9]{9}$/;

export const VALIDATION_MESSAGES = {
  loginNameRequired: '请填写登录名',
  loginNamePattern: '登录名需为 4 到 20 位字母、数字、点或下划线',
  nameRequired: '请填写姓名',
  nameLength: '姓名需为 2 到 20 个字符',
  phoneRequired: '请填写手机号',
  phonePattern: '手机号需为 11 位大陆号码',
  siteRequired: '请选择主会所',
  roleRequired: '请选择初始角色',
  reasonRequired: '请填写变更原因',
  roleRuleRequired: '请选择角色',
  siteRuleRequired: 'site 级角色必须选择会所',
  expiresAtInvalid: '到期日需晚于今天',
} as const;

export interface FieldError {
  field: string;
  message: string;
}

export function validateInvite(input: Partial<InvitePayload>): FieldError[] {
  const errors: FieldError[] = [];
  const loginName = (input.loginName ?? '').trim();
  const name = (input.name ?? '').trim();
  const phone = (input.phone ?? '').trim();

  if (!loginName) {
    errors.push({ field: 'loginName', message: VALIDATION_MESSAGES.loginNameRequired });
  } else if (!LOGIN_NAME_PATTERN.test(loginName)) {
    errors.push({ field: 'loginName', message: VALIDATION_MESSAGES.loginNamePattern });
  }
  if (!name) {
    errors.push({ field: 'name', message: VALIDATION_MESSAGES.nameRequired });
  } else if (name.length < NAME_MIN || name.length > NAME_MAX) {
    errors.push({ field: 'name', message: VALIDATION_MESSAGES.nameLength });
  }
  if (!phone) {
    errors.push({ field: 'phone', message: VALIDATION_MESSAGES.phoneRequired });
  } else if (!PHONE_PATTERN.test(phone)) {
    errors.push({ field: 'phone', message: VALIDATION_MESSAGES.phonePattern });
  }
  if (!input.primarySiteId) {
    errors.push({ field: 'primarySiteId', message: VALIDATION_MESSAGES.siteRequired });
  }
  if (!input.roleCode) {
    errors.push({ field: 'roleCode', message: VALIDATION_MESSAGES.roleRequired });
  }
  return errors;
}


import { useEffect, useState } from 'react';
import { Button, Drawer, Input, MessagePlugin, Select } from 'tdesign-react';
import { ApiError, iamApi } from '../api/client';
import type { InvitePayload, RoleDef, SiteRef } from '../api/types';
import { validateInvite } from '../api/validation';

export interface InviteDrawerProps {
  visible: boolean;
  sites: SiteRef[];
  roles: RoleDef[];
  onClose: () => void;
  onInvited: () => void;
}

const EMPTY_VALUES: InvitePayload = {
  loginName: '',
  name: '',
  phone: '',
  primarySiteId: '',
  roleCode: '',
};

export function InviteDrawer({ visible, sites, roles, onClose, onInvited }: InviteDrawerProps) {
  const [values, setValues] = useState<InvitePayload>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setValues(EMPTY_VALUES);
    setErrors({});
    setServerError(null);
    setSubmitting(false);
  }, [visible]);

  const patch = (key: keyof InvitePayload, value: string) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const submit = async () => {
    const fieldErrors = validateInvite(values);
    const nextErrors: Record<string, string> = {};
    fieldErrors.forEach((item) => {
      if (!nextErrors[item.field]) nextErrors[item.field] = item.message;
    });
    setErrors(nextErrors);
    setServerError(null);
    if (fieldErrors.length > 0) return;

    setSubmitting(true);
    try {
      await iamApi.inviteUser(values);
      MessagePlugin.success('邀请已发送：' + values.name + '（' + values.loginName + '）');
      onInvited();
      onClose();
    } catch (cause) {
      const message = cause instanceof ApiError ? cause.message : '邀请失败，请稍后重试';
      if (cause instanceof ApiError && cause.code === 'login_name_taken') {
        setErrors({ loginName: message });
      }
      setServerError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const siteOptions = sites.map((site) => ({ label: site.name, value: site.id }));
  const roleOptions = roles.map((role) => ({ label: role.name, value: role.code }));

  return (
    <Drawer
      visible={visible}
      header='邀请员工'
      size='520px'
      destroyOnClose
      onClose={onClose}
      onCancel={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant='outline' onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button theme='primary' loading={submitting} onClick={() => void submit()}>
            发送邀请
          </Button>
        </div>
      }
    >
      <div data-testid='invite-form'>
        <div className='field'>
          <span className='field-label'>
            登录名<span className='req'>*</span>
          </span>
          <Input
            data-testid='invite-loginName'
            value={values.loginName}
            placeholder='4 到 20 位字母、数字、点或下划线'
            onChange={(value) => patch('loginName', String(value))}
          />
          {errors.loginName ? <p className='field-error' data-testid='error-loginName'>{errors.loginName}</p> : <p className='field-hint'>登录后不可修改，需与后端校验规则一致</p>}
        </div>

        <div className='field'>
          <span className='field-label'>
            姓名<span className='req'>*</span>
          </span>
          <Input
            data-testid='invite-name'
            value={values.name}
            placeholder='2 到 20 个字符'
            onChange={(value) => patch('name', String(value))}
          />
          {errors.name ? <p className='field-error' data-testid='error-name'>{errors.name}</p> : null}
        </div>

        <div className='field'>
          <span className='field-label'>
            手机号<span className='req'>*</span>
          </span>
          <Input
            data-testid='invite-phone'
            value={values.phone}
            placeholder='11 位大陆手机号，用于接收邀请短信'
            onChange={(value) => patch('phone', String(value))}
          />
          {errors.phone ? <p className='field-error' data-testid='error-phone'>{errors.phone}</p> : null}
        </div>

        <div className='field'>
          <span className='field-label'>
            主会所<span className='req'>*</span>
          </span>
          <div data-testid='invite-primarySite'>
            <Select
              value={values.primarySiteId || undefined}
              options={siteOptions}
              placeholder='请选择主会所'
              onChange={(value) => patch('primarySiteId', String(value ?? ''))}
            />
          </div>
          {errors.primarySiteId ? <p className='field-error' data-testid='error-primarySiteId'>{errors.primarySiteId}</p> : null}
        </div>

        <div className='field'>
          <span className='field-label'>
            初始角色<span className='req'>*</span>
          </span>
          <div data-testid='invite-role'>
            <Select
              value={values.roleCode || undefined}
              options={roleOptions}
              placeholder='请选择初始角色'
              onChange={(value) => patch('roleCode', String(value ?? ''))}
            />
          </div>
          {errors.roleCode ? <p className='field-error' data-testid='error-roleCode'>{errors.roleCode}</p> : null}
        </div>

        {serverError ? (
          <p className='field-error' data-testid='invite-server-error' style={{ marginTop: 12 }}>
            {serverError}
          </p>
        ) : null}
      </div>
    </Drawer>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, DatePicker, Dialog, Input, MessagePlugin, Radio, Textarea } from 'tdesign-react';
import { ApiError, iamApi } from '../api/client';
import type { AssignRolePayload, RoleDef, UserDetail } from '../api/types';
import { ROLE_LEVEL_LABEL } from '../utils/format';

export interface RoleAssignDialogProps {
  visible: boolean;
  user: UserDetail;
  roles: RoleDef[];
  onClose: () => void;
  onAssigned: () => void;
}

export function RoleAssignDialog({ visible, user, roles, onClose, onAssigned }: RoleAssignDialogProps) {
  const [roleCode, setRoleCode] = useState('');
  const [siteId, setSiteId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [totp, setTotp] = useState('');
  const [totpError, setTotpError] = useState<string | null>(null);
  const [totpSubmitting, setTotpSubmitting] = useState(false);
  const inFlight = useRef(false);
  const totpInFlight = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setRoleCode('');
    setSiteId('');
    setExpiresAt('');
    setReason('');
    setError(null);
    setStepUpOpen(false);
    setTotp('');
    setTotpError(null);
    setSubmitting(false);
    setTotpSubmitting(false);
    inFlight.current = false;
    totpInFlight.current = false;
  }, [visible]);

  const selectedRole = useMemo<RoleDef | undefined>(() => {
    return roles.find((role) => role.code === roleCode);
  }, [roles, roleCode]);

  const needSite = selectedRole ? selectedRole.level === 'site' : false;

  const send = async (stepUpToken?: string) => {
    const payload: AssignRolePayload = {
      roleCode,
      siteId: needSite ? siteId : undefined,
      expiresAt: expiresAt ? expiresAt : null,
      reason: reason.trim(),
    };
    await iamApi.assignRole(user.id, payload, stepUpToken ?? null);
  };

  const validate = (): string | null => {
    if (!roleCode) return '请选择角色';
    if (needSite && !siteId) return 'site 级角色必须选择会所';
    if (reason.trim().length === 0) return '请填写变更原因';
    return null;
  };

  const handleError = (cause: unknown) => {
    if (!(cause instanceof ApiError)) {
      setError('分配失败，请稍后重试');
      return;
    }
    if (cause.code === 'step_up_required') {
      setStepUpOpen(true);
      setTotp('');
      setTotpError(null);
      return;
    }
    if (cause.code === 'invalid_step_up') {
      setTotpError(cause.message);
      setTotp('');
      return;
    }
    setError(cause.message);
  };

  const submit = async () => {
    if (inFlight.current) return;
    const message = validate();
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    inFlight.current = true;
    setSubmitting(true);
    try {
      await send();
      MessagePlugin.success('角色已分配：' + (selectedRole ? selectedRole.name : ''));
      onAssigned();
      onClose();
    } catch (cause) {
      handleError(cause);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const retryWithTotp = async (code: string) => {
    // 二次验证重试使用独立闸门：首次提交的收尾可能尚未执行，不能复用 submit 的 inFlight。
    if (totpInFlight.current) return;
    totpInFlight.current = true;
    setTotpSubmitting(true);
    setTotpError(null);
    try {
      await send(code);
      setStepUpOpen(false);
      MessagePlugin.success('二次验证通过，角色已分配：' + (selectedRole ? selectedRole.name : ''));
      onAssigned();
      onClose();
    } catch (cause) {
      handleError(cause);
    } finally {
      totpInFlight.current = false;
      setTotpSubmitting(false);
    }
  };

  const onTotpChange = (value: string) => {
    const digits = value.replace(/[^0-9]/g, '').slice(0, 6);
    setTotp(digits);
    setTotpError(null);
    if (digits.length === 6) {
      void retryWithTotp(digits);
    }
  };

  const roleOptions = roles.map((role) => ({
    value: role.code,
    label: role.name + '（' + ROLE_LEVEL_LABEL[role.level] + '）',
    description: role.description,
  }));

  return (
    <>
      <Dialog
        visible={visible}
        header='分配角色'
        width={620}
        destroyOnClose
        onClose={onClose}
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmBtn={{ content: '确认分配', theme: 'primary', loading: submitting }}
        cancelBtn='取消'
      >
        <div className='stack-8' data-testid='role-assign-form'>
          <div className='info-cell'>
            <span className='info-label'>目标员工</span>
            <span className='info-value'>{user.name}（{user.loginName}）</span>
          </div>

          <div className='field'>
            <span className='field-label'>角色<span className='req'>*</span></span>
            <Radio.Group
              value={roleCode}
              onChange={(value) => {
                setRoleCode(String(value));
                setSiteId('');
                setError(null);
              }}
            >
              {roleOptions.map((option) => (
                <Radio key={option.value} value={option.value} label={option.label} />
              ))}
            </Radio.Group>
            {selectedRole ? <p className='field-hint'>{selectedRole.description}</p> : null}
          </div>

          {needSite ? (
            <div className='field' data-testid='site-field'>
              <span className='field-label'>会所<span className='req'>*</span></span>
              <Radio.Group
                value={siteId}
                onChange={(value) => {
                  setSiteId(String(value));
                  setError(null);
                }}
              >
                {user.sites.map((site) => (
                  <Radio key={site.id} value={site.id} label={site.name} />
                ))}
              </Radio.Group>
              <p className='field-hint'>仅列出该员工已归属的会所，共 {user.sites.length} 个</p>
            </div>
          ) : null}

          <div className='field'>
            <span className='field-label'>到期日（可选）</span>
            <DatePicker
              value={expiresAt}
              placeholder='留空表示长期有效'
              format='YYYY-MM-DD'
              onChange={(value) => setExpiresAt(String(value ?? ''))}
            />
            <p className='field-hint'>到期后角色自动失效，由后端定时任务回收</p>
          </div>

          <div className='field'>
            <span className='field-label'>原因<span className='req'>*</span></span>
            <Textarea
              data-testid='assign-reason'
              value={reason}
              autosize={{ minRows: 3, maxRows: 5 }}
              maxlength={200}
              placeholder='请填写授予原因，写入审计日志'
              onChange={(value) => {
                setReason(String(value));
                setError(null);
              }}
            />
          </div>

          {error ? <Alert theme='error' message={error} /> : null}
          {error ? <span className='field-error' data-testid='assign-error'>{error}</span> : null}
        </div>
      </Dialog>

      <Dialog
        visible={stepUpOpen}
        header='二次验证（TOTP）'
        width={420}
        destroyOnClose
        onClose={() => setStepUpOpen(false)}
        onCancel={() => setStepUpOpen(false)}
        onConfirm={() => {
          if (totp.length === 6) void retryWithTotp(totp);
        }}
        confirmBtn={{ content: '验证并重试', theme: 'primary', loading: totpSubmitting, disabled: totp.length !== 6 }}
        cancelBtn='取消'
      >
        <div className='totp-box' data-testid='stepup-dialog'>
          <p className='muted' style={{ margin: 0 }}>
            授予系统管理员属于高危操作，后端返回 step_up_required。请输入身份验证器中的 6 位动态验证码，输入完成后自动重试。
          </p>
          <Input
            data-testid='totp-input'
            value={totp}
            maxlength={6}
            placeholder='6 位动态验证码'
            onChange={(value) => onTotpChange(String(value))}
          />
          {totpError ? <span className='totp-error' data-testid='totp-error'>{totpError}</span> : null}
          <span className='field-hint'>验证码由演示环境注入（VITE_MOCK_TOTP）或开发态随机生成，生产环境由后端校验 TOTP</span>
        </div>
      </Dialog>
    </>
  );
}

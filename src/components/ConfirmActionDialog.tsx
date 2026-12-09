import { useEffect, useState } from 'react';
import { Dialog, Textarea } from 'tdesign-react';

export interface ConfirmActionDialogProps {
  visible: boolean;
  title: string;
  description: string;
  target?: string;
  confirmText: string;
  reasonRequired?: boolean;
  danger?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export function ConfirmActionDialog(props: ConfirmActionDialogProps) {
  const { visible, title, description, target, confirmText, reasonRequired, danger, loading, onCancel, onConfirm } = props;
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (visible) setReason('');
  }, [visible]);

  const blocked = Boolean(reasonRequired) && reason.trim().length === 0;

  return (
    <Dialog
      visible={visible}
      header={title}
      width={520}
      destroyOnClose
      onClose={onCancel}
      onCancel={onCancel}
      onConfirm={() => {
        if (blocked) return;
        onConfirm(reason.trim());
      }}
      confirmBtn={{
        content: confirmText,
        theme: danger ? 'danger' : 'primary',
        loading: Boolean(loading),
        disabled: blocked,
      }}
      cancelBtn='取消'
    >
      <div className='stack-8' data-testid='confirm-action-dialog'>
        {target ? (
          <p className='dialog-target' data-testid='confirm-target' style={{ margin: 0 }}>
            操作对象：{target}
          </p>
        ) : null}
        <p className='muted' style={{ margin: 0 }}>
          {description}
        </p>
        <div className='field' style={{ marginBottom: 0, marginTop: 8 }}>
          <span className='field-label'>
            变更原因
            {reasonRequired ? <span className='req'>*</span> : <span className='muted'>（选填）</span>}
          </span>
          <Textarea
            data-testid='reason-input'
            value={reason}
            autosize={{ minRows: 3, maxRows: 5 }}
            maxlength={200}
            placeholder={reasonRequired ? '请填写变更原因，至少 2 个字' : '可填写备注，便于审计追溯'}
            onChange={(value) => setReason(String(value))}
          />
          {reasonRequired ? (
            <p className={'field-hint' + (blocked ? ' field-error' : '')}>必填：停用与启用必须记录原因，写入审计日志</p>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}


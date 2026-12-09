import { Tag } from 'tdesign-react';
import type { UserStatus } from '../api/types';
import { STATUS_META } from '../utils/format';

export interface StatusTagProps {
  status: UserStatus;
}

export function StatusTag({ status }: StatusTagProps) {
  const meta = STATUS_META[status];
  return (
    <span className='status-tag' data-testid={'status-tag-' + status} data-status={status}>
      <Tag theme={meta.theme} variant='light' size='medium'>
        {meta.label}
      </Tag>
    </span>
  );
}


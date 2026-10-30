import { sk } from '../../i18n/sk';
import type { ConfirmRequest } from './ConfirmDialog';

export const leaveRequest: ConfirmRequest = {
  title: sk.confirm.leave.title,
  message: sk.confirm.leave.message,
  confirmLabel: sk.confirm.leave.confirm,
  danger: true,
};

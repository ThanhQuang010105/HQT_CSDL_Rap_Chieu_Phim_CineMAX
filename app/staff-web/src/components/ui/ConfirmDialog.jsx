import React from 'react';
import Dialog, { dialogDanger, dialogPrimary, dialogSecondary } from './Dialog';

export default function ConfirmDialog({
  confirmLabel, cancelLabel = 'Quay lại', busyLabel = 'Đang xử lý…',
  onConfirm, onDismiss, busy = false, confirmDisabled = false, tone, children, ...props
}) {
  return (
    <Dialog {...props} tone={tone} busy={busy} onDismiss={onDismiss} footer={
      <>
        <button type="button" data-dialog-focus className={dialogSecondary} disabled={busy} onClick={onDismiss}>{cancelLabel}</button>
        <button type="button" className={tone === 'danger' ? dialogDanger : dialogPrimary}
          aria-busy={busy} disabled={busy || confirmDisabled} onClick={onConfirm}>
          {busy ? busyLabel : confirmLabel}
        </button>
      </>
    }>
      {children}
    </Dialog>
  );
}

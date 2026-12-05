import React from 'react';
import Dialog, { dialogPrimary } from './Dialog';

export default function AlertDialog({ actionLabel = 'Đóng', onAction, onDismiss, ...props }) {
  return (
    <Dialog {...props} onDismiss={onDismiss} footer={
      <button type="button" data-dialog-focus className={dialogPrimary} onClick={onAction}>{actionLabel}</button>
    } />
  );
}

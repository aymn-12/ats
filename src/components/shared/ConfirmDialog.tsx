'use client';

import React from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  variant = 'danger',
  isLoading = false,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="mb-6 break-anywhere text-sm leading-relaxed text-[#d4d4d8]">{message}</p>
      <div className="flex flex-col-reverse items-stretch gap-2.5 xs:flex-row xs:items-center xs:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={isLoading} className="w-full xs:w-auto">
          {cancelLabel}
        </Button>
        <Button variant={variant} onClick={onConfirm} isLoading={isLoading} className="w-full xs:w-auto">
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
};

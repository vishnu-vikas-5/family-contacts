import { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { Contact } from '../../types/database';
import { ModalDialog } from '../ui/ModalDialog';

interface DeleteContactModalProps {
  contact: Contact | null;
  onClose: () => void;
  onConfirm: (contact: Contact) => Promise<void>;
}

export function DeleteContactModal({ contact, onClose, onConfirm }: DeleteContactModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirm = async () => {
    if (!contact || isDeleting) return;
    setIsDeleting(true);
    try {
      await onConfirm(contact);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ModalDialog
      open={Boolean(contact)}
      onClose={onClose}
      title="Delete contact?"
      maxWidthClass="max-w-md"
      lightDismiss={!isDeleting}
    >
      {contact && (
        <div className="space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="text-sm leading-relaxed text-slate-600">
              <p>
                Are you sure you want to remove{' '}
                <span className="font-semibold text-slate-900">{contact.name}</span> from your
                family directory?
              </p>
              <p className="mt-1 text-xs text-slate-500">
                This permanently removes the contact for all family members.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              disabled={isDeleting}
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirm}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Delete Contact
            </button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}

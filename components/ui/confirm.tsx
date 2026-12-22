'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Dialog } from './dialog';

type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  /** When set, the user must type a reason; the promise resolves with it. */
  requireReason?: { label: string; placeholder?: string; optional?: boolean; maxLength?: number; initialValue?: string };
};
type ConfirmResult = { confirmed: boolean; reason: string };
type ConfirmFn = (options: ConfirmOptions) => Promise<ConfirmResult>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Promise-based confirmation dialogs that replace window.confirm/prompt. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [reason, setReason] = useState('');
  const resolver = useRef<((result: ConfirmResult) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>(next => {
    setReason(next.requireReason?.initialValue ?? '');
    setOptions(next);
    return new Promise<ConfirmResult>(resolve => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (confirmed: boolean) => {
    resolver.current?.({ confirmed, reason: reason.trim() });
    resolver.current = null;
    setOptions(null);
  };

  const needsReason = Boolean(options?.requireReason && !options.requireReason.optional);
  const reasonValid = !needsReason || reason.trim().length >= 3;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={options !== null}
        onClose={() => settle(false)}
        title={options?.title ?? ''}
        description={options?.description}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => settle(false)}>
              {options?.cancelLabel ?? 'Cancel'}
            </button>
            <button
              type="button"
              className={`btn ${options?.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => settle(true)}
              disabled={!reasonValid}
              data-autofocus={options?.requireReason ? undefined : true}
            >
              {options?.confirmLabel ?? 'Confirm'}
            </button>
          </>
        }
      >
        {options?.requireReason ? (
          <label className="field">
            <span className="field-label">
              {options.requireReason.label} {options.requireReason.optional && <span className="opt">(optional)</span>}
            </span>
            <textarea
              className="textarea"
              value={reason}
              maxLength={options.requireReason.maxLength ?? 300}
              placeholder={options.requireReason.placeholder}
              onChange={event => setReason(event.target.value)}
              data-autofocus
            />
          </label>
        ) : (
          <p className="muted small">This action is applied immediately.</p>
        )}
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used inside <ConfirmProvider>.');
  return context;
}

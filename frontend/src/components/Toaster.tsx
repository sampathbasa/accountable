import { X } from 'lucide-react';
import { Toast } from 'radix-ui';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import styles from './Toaster.module.css';

export interface ToastInput {
  message: string;
  /** Milliseconds. 4 seconds unless set; the customer offer uses 10. */
  duration?: number;
  action?: { label: string; onClick: () => void };
  tone?: 'info' | 'error';
}

interface ToastItem extends ToastInput {
  id: number;
  open: boolean;
}

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

/** Messages after an action, at the bottom right (plan 2.5.4). */
export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const show = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    setToasts((all) => [...all.slice(-3), { ...toast, id, open: true }]);
  }, []);

  const close = useCallback((id: number) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, open: false } : t)));
    window.setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 300);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      <Toast.Provider swipeDirection="right" label="Messages">
        {children}
        {toasts.map((t) => (
          <Toast.Root
            key={t.id}
            className={`${styles.toast} ${t.tone === 'error' ? styles.error : ''}`}
            open={t.open}
            duration={t.duration ?? 4000}
            onOpenChange={(open) => !open && close(t.id)}
            type={t.tone === 'error' ? 'foreground' : 'background'}
          >
            <Toast.Description className={styles.message}>{t.message}</Toast.Description>
            {t.action && (
              <Toast.Action asChild altText={t.action.label}>
                <button
                  type="button"
                  className={styles.action}
                  onClick={() => {
                    t.action!.onClick();
                    close(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              </Toast.Action>
            )}
            <Toast.Close className={styles.close} aria-label="Close message">
              <X size={16} />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className={styles.viewport} />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}

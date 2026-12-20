import type { ReactNode } from 'react';
import Toast from '../Toast';
import { ToastContext } from '../Toast/context';
import { useToastStack } from './useToastStack';
import './style.scss';

/**
 * `useToast()` anywhere below it, one fixed container above the app's
 * content. The stack itself lives in `useToastStack`.
 */
const ToastProvider = ({ children }: { children: ReactNode }) => {
  const { toasts, api, dismiss, pause, resume } = useToastStack();

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div aria-live="polite" aria-atomic="false" className="toast-provider__stack">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            toast={toast}
            onDismiss={dismiss}
            onPause={pause}
            onResume={resume}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export default ToastProvider;

import type { ToastMessage } from '../hooks/useToast';
import { IconCheck } from './icons';

interface ToastRegionProps {
  toast: ToastMessage | null;
}

/** 轻提示区域常驻 DOM，便于 aria-live 捕获后续出现的提示。 */
export function ToastRegion({ toast }: ToastRegionProps) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div className="toast" key={toast.id} role="status">
          <IconCheck className="toast-icon" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

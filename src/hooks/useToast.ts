import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastMessage {
  id: number;
  message: string;
}

/** 非阻塞轻提示：3.6 秒后自动消失，不抢焦点。 */
export function useToast(duration = 3600): {
  toast: ToastMessage | null;
  showToast: (message: string) => void;
} {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const sequenceRef = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(timerRef.current);
    },
    [],
  );

  const showToast = useCallback(
    (message: string) => {
      sequenceRef.current += 1;
      const id = sequenceRef.current;
      setToast({ id, message });
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setToast((current) => (current && current.id === id ? null : current));
      }, duration);
    },
    [duration],
  );

  return { toast, showToast };
}

import {
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface ModalProps {
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  /** 点击遮罩是否关闭。表单弹窗传 false，删除确认弹窗传 true。 */
  closeOnOverlay?: boolean;
  initialFocusRef?: RefObject<HTMLElement>;
  panelClassName?: string;
  children: ReactNode;
}

function getFocusableElements(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-hidden') !== 'true' &&
      element.getClientRects().length > 0,
  );
}

function focusAfterUnmount(opener: HTMLElement | null) {
  if (opener && opener.isConnected) {
    opener.focus({ preventScroll: true });
    return;
  }
  const fallback =
    document.getElementById('grades-add-button') ??
    document.querySelector<HTMLElement>('[data-page-title]');
  fallback?.focus({ preventScroll: true });
}

/**
 * 通用弹窗：
 * - role="dialog" + aria-modal，Portal 到 body；
 * - 初始焦点进入弹窗，Tab / Shift+Tab 被限制在弹窗内；
 * - Esc 关闭；关闭后焦点回到打开它的按钮，按钮已不在 DOM 时回退到“录入成绩”或页题；
 * - 打开期间锁定背景滚动，卸载时恢复。
 */
export function Modal({
  labelledBy,
  describedBy,
  onClose,
  closeOnOverlay = false,
  initialFocusRef,
  panelClassName,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const openerRef = useRef<HTMLElement | null>(null);
  const restoreTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    // React StrictMode 会在开发环境模拟一次“卸载-重挂”。取消待执行的焦点归还，
    // 并保留第一次捕获的触发按钮，避免出现“输入框先失焦再聚焦”的假错误。
    window.clearTimeout(restoreTimerRef.current);

    if (!openerRef.current || !openerRef.current.isConnected) {
      const active = document.activeElement;
      openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }

    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const target = initialFocusRef?.current ?? getFocusableElements(panel)[0] ?? panel;
    target.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements(panel);
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;

      if (event.shiftKey) {
        if (current === first || !panel.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !panel.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;

      // 延迟到 DOM 更新完成后再归还焦点：
      // 若触发按钮所在行已被筛选/删除移除，会自动回退到“录入成绩”或页题。
      const opener = openerRef.current;
      window.clearTimeout(restoreTimerRef.current);
      restoreTimerRef.current = window.setTimeout(() => focusAfterUnmount(opener), 0);
    };
    // 仅在挂载/卸载时执行：onClose 与 initialFocusRef 通过 ref 或稳定引用提供。
  }, []);

  const handleOverlayMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (closeOnOverlay && event.target === event.currentTarget) {
      onCloseRef.current();
    }
  };

  return createPortal(
    <div className="modal-overlay" onMouseDown={handleOverlayMouseDown}>
      <div
        className={`modal-panel${panelClassName ? ` ${panelClassName}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        ref={panelRef}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

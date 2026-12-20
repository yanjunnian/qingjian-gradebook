import type { ReactNode } from 'react';

interface EmptyStateProps {
  art: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
  tone?: 'default' | 'compact';
}

/** 空状态与无结果状态共用的版式：插画 + 标题 + 文案 + 轻量引导。 */
export function EmptyState({ art, title, body, action, tone = 'default' }: EmptyStateProps) {
  return (
    <div className={`empty-state empty-state--${tone}`}>
      <div className="empty-art">{art}</div>
      <div className="empty-copy">
        <h2 className="empty-title">{title}</h2>
        <p className="empty-body">{body}</p>
        {action && <div className="empty-action">{action}</div>}
      </div>
    </div>
  );
}

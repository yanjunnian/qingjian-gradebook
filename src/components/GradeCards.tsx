import { plainNumberString } from '../domain/decimal';
import { computeRecordTotal } from '../domain/grades';
import type { GradeRecord } from '../domain/types';
import { GradeTag } from './GradeTag';

interface GradeCardsProps {
  records: readonly GradeRecord[];
  highlightId: string | null;
  onEdit: (recordId: string) => void;
  onDelete: (recordId: string) => void;
}

/** 窄屏（<1024px）卡片列表：完整展示全部业务字段，总评与等级最醒目。 */
export function GradeCards({ records, highlightId, onEdit, onDelete }: GradeCardsProps) {
  return (
    <ul className="grade-cards" aria-label="成绩记录">
      {records.map((record) => {
        const total = computeRecordTotal(record);
        const level = total?.level ?? 'fail';
        const isFailing = level === 'fail';
        const cardClass = [
          'grade-card',
          isFailing ? 'is-failing' : '',
          highlightId === record.id ? 'is-new' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <li key={record.id} data-record-id={record.id} className={cardClass}>
            <div className="card-head">
              <div className="card-identity">
                <span className="card-name">{record.name}</span>
                <span className="card-meta">
                  <span className="card-id">{record.studentId}</span>
                  <span className="card-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="card-class">{record.className}</span>
                </span>
              </div>
              <GradeTag level={level} />
            </div>

            <div className="card-scores">
              <div className="card-total-block">
                <span className="card-score-label">总评成绩</span>
                <span className="card-total">{total ? total.text : '—'}</span>
              </div>
              <dl className="card-sub-scores">
                <div>
                  <dt>平时</dt>
                  <dd>{plainNumberString(record.usualScore)}</dd>
                </div>
                <div>
                  <dt>期末</dt>
                  <dd>{plainNumberString(record.finalScore)}</dd>
                </div>
              </dl>
            </div>

            <p className="card-remark">
              <span className="card-remark-label">备注</span>
              {record.remark ? (
                <span className="card-remark-text">{record.remark}</span>
              ) : (
                <span className="empty-mark">
                  <span aria-hidden="true">—</span>
                  <span className="sr-only">无备注</span>
                </span>
              )}
            </p>

            <div className="card-actions">
              <button
                type="button"
                className="card-action"
                aria-label={`编辑 ${record.name} 的成绩`}
                onClick={() => onEdit(record.id)}
              >
                编辑
              </button>
              <button
                type="button"
                className="card-action card-action--danger"
                aria-label={`删除 ${record.name} 的成绩`}
                onClick={() => onDelete(record.id)}
              >
                删除
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

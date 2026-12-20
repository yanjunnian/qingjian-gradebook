import { plainNumberString } from '../domain/decimal';
import { computeRecordTotal } from '../domain/grades';
import type { GradeRecord } from '../domain/types';
import { GradeTag } from './GradeTag';

interface GradeTableProps {
  records: readonly GradeRecord[];
  highlightId: string | null;
  onEdit: (recordId: string) => void;
  onDelete: (recordId: string) => void;
}

/** 桌面端（≥1024px）成绩表：细线编目，数值右对齐并使用等宽数字。 */
export function GradeTable({ records, highlightId, onEdit, onDelete }: GradeTableProps) {
  return (
    <div className="table-wrap">
      <table className="grade-table">
        <caption className="sr-only">
          成绩记录表，共 {records.length} 条；列依次为学号、姓名、班级、平时成绩、期末成绩、总评成绩、等级、备注与操作。
        </caption>
        <colgroup>
          <col className="col-id" />
          <col className="col-name" />
          <col className="col-class" />
          <col className="col-score" />
          <col className="col-score" />
          <col className="col-total" />
          <col className="col-level" />
          <col className="col-remark" />
          <col className="col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">学号</th>
            <th scope="col">姓名</th>
            <th scope="col">班级</th>
            <th scope="col" className="is-num">
              平时成绩
            </th>
            <th scope="col" className="is-num">
              期末成绩
            </th>
            <th scope="col" className="is-num">
              总评成绩
            </th>
            <th scope="col">等级</th>
            <th scope="col">备注</th>
            <th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => {
            const total = computeRecordTotal(record);
            const level = total?.level ?? 'fail';
            const isFailing = level === 'fail';
            const rowClass = [
              isFailing ? 'is-failing' : '',
              highlightId === record.id ? 'is-new' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <tr key={record.id} data-record-id={record.id} className={rowClass || undefined}>
                <td className="col-id">{record.studentId}</td>
                <td className="col-name">{record.name}</td>
                <td className="col-class">{record.className}</td>
                <td className="is-num">{plainNumberString(record.usualScore)}</td>
                <td className="is-num">{plainNumberString(record.finalScore)}</td>
                <td className="is-num col-total">{total ? total.text : '—'}</td>
                <td>
                  <GradeTag level={level} />
                </td>
                <td className="col-remark">
                  {record.remark ? (
                    record.remark
                  ) : (
                    <span className="empty-mark">
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">无备注</span>
                    </span>
                  )}
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="link-button"
                      aria-label={`编辑 ${record.name} 的成绩`}
                      onClick={() => onEdit(record.id)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="link-button link-button--danger"
                      aria-label={`删除 ${record.name} 的成绩`}
                      onClick={() => onDelete(record.id)}
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

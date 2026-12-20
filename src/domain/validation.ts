import { parseScoreDecimal } from './decimal';
import type { GradeDraft, GradeFormValues, GradeRecord } from './types';

export type GradeFormField =
  | 'studentId'
  | 'name'
  | 'className'
  | 'usualScore'
  | 'finalScore';

export const GRADE_FORM_FIELDS: readonly GradeFormField[] = [
  'studentId',
  'name',
  'className',
  'usualScore',
  'finalScore',
];

export type GradeFormErrors = Partial<Record<GradeFormField, string>>;

export const FIELD_LABELS: Record<GradeFormField, string> = {
  studentId: '学号',
  name: '姓名',
  className: '班级',
  usualScore: '平时成绩',
  finalScore: '期末成绩',
};

/** 学号比较口径：去除首尾空白后不区分大小写。保存时仍保留原始字符与前导 0。 */
export function normalizeStudentId(studentId: string): string {
  return studentId.trim().toLowerCase();
}

export function isStudentIdTaken(
  studentId: string,
  records: readonly GradeRecord[],
  editingId: string | null = null,
): boolean {
  const normalized = normalizeStudentId(studentId);
  if (normalized.length === 0) return false;
  return records.some(
    (record) =>
      record.id !== editingId && normalizeStudentId(record.studentId) === normalized,
  );
}

function validateScore(raw: string, emptyMessage: string): string | undefined {
  if (raw.trim().length === 0) return emptyMessage;
  if (parseScoreDecimal(raw) === null) return '请输入 0–100 之间的数字';
  return undefined;
}

/** 全量校验：所有保存入口共用这一套规则。 */
export function validateGradeForm(
  values: GradeFormValues,
  records: readonly GradeRecord[],
  editingId: string | null = null,
): GradeFormErrors {
  const errors: GradeFormErrors = {};

  if (values.studentId.trim().length === 0) {
    errors.studentId = '请填写学号';
  } else if (isStudentIdTaken(values.studentId, records, editingId)) {
    errors.studentId = '该学号已存在，请更换';
  }

  if (values.name.trim().length === 0) errors.name = '请填写姓名';
  if (values.className.trim().length === 0) errors.className = '请填写班级';

  const usualError = validateScore(values.usualScore, '请填写平时成绩');
  if (usualError) errors.usualScore = usualError;

  const finalError = validateScore(values.finalScore, '请填写期末成绩');
  if (finalError) errors.finalScore = finalError;

  return errors;
}

export function firstErrorField(errors: GradeFormErrors): GradeFormField | null {
  return GRADE_FORM_FIELDS.find((field) => errors[field] !== undefined) ?? null;
}

export function hasFormErrors(errors: GradeFormErrors): boolean {
  return GRADE_FORM_FIELDS.some((field) => errors[field] !== undefined);
}

/**
 * 把已通过校验的表单值整理为可入库的草稿。
 * 学号仅去除首尾空白并保留前导 0；成绩转为 number；备注去除首尾空白，空串表示无备注。
 */
export function toGradeDraft(values: GradeFormValues): GradeDraft {
  return {
    studentId: values.studentId.trim(),
    name: values.name.trim(),
    className: values.className.trim(),
    usualScore: Number(values.usualScore.trim()),
    finalScore: Number(values.finalScore.trim()),
    remark: values.remark.trim(),
  };
}

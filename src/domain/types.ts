/** 业务字段与共享类型。总评与等级是派生值，不属于持久化的业务字段。 */

export type GradeLevel = 'excellent' | 'good' | 'pass' | 'fail';

export interface GradeRecord {
  id: string;
  studentId: string;
  name: string;
  className: string;
  usualScore: number;
  finalScore: number;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

/** 表单中的原始输入（成绩仍是字符串，便于逐字符校验与保留输入）。 */
export interface GradeFormValues {
  studentId: string;
  name: string;
  className: string;
  usualScore: string;
  finalScore: string;
  remark: string;
}

/** 通过校验、可直接写入存储的草稿。 */
export interface GradeDraft {
  studentId: string;
  name: string;
  className: string;
  usualScore: number;
  finalScore: number;
  remark: string;
}

export interface TotalResult {
  /** 四舍五入到一位小数后的总评，以“十分位”为单位，例如 89.9 分记为 899。 */
  tenths: number;
  /** 数值形式的总评，例如 89.9。 */
  value: number;
  /** 固定一位小数的展示文本，例如 "89.9"。 */
  text: string;
  level: GradeLevel;
}

export type SortOption = 'studentId-asc' | 'total-desc' | 'total-asc';

export const GRADE_LEVELS: readonly GradeLevel[] = ['excellent', 'good', 'pass', 'fail'];

export const GRADE_META: Record<
  GradeLevel,
  { label: string; rangeText: string; ruleText: string }
> = {
  excellent: { label: '优秀', rangeText: '90–100', ruleText: '总评 ≥ 90.0' },
  good: { label: '良好', rangeText: '80–89.9', ruleText: '80.0 ≤ 总评 < 90.0' },
  pass: { label: '及格', rangeText: '60–79.9', ruleText: '60.0 ≤ 总评 < 80.0' },
  fail: { label: '不及格', rangeText: '60 以下', ruleText: '总评 < 60.0' },
};

export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: 'studentId-asc', label: '学号升序' },
  { value: 'total-desc', label: '总评降序（高 → 低）' },
  { value: 'total-asc', label: '总评升序（低 → 高）' },
];

export const DEFAULT_SORT: SortOption = 'studentId-asc';

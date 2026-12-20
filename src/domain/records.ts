import type { GradeDraft, GradeRecord } from './types';

/** 纯函数的新增：不会修改原数组；总评与等级不进入存储，由读取端统一派生。 */
export function createGradeRecord(
  existing: readonly GradeRecord[],
  draft: GradeDraft,
  id: string,
  now: string,
): { records: GradeRecord[]; record: GradeRecord } {
  const record: GradeRecord = {
    id,
    ...draft,
    createdAt: now,
    updatedAt: now,
  };
  return { records: [...existing, record], record };
}

/** 纯函数的修改：保留 id 与 createdAt，只更新业务字段与 updatedAt。 */
export function updateGradeRecord(
  existing: readonly GradeRecord[],
  id: string,
  draft: GradeDraft,
  now: string,
): { records: GradeRecord[]; record: GradeRecord } {
  const current = existing.find((record) => record.id === id);
  if (!current) throw new Error('要修改的成绩记录不存在，可能已被删除。');

  const record: GradeRecord = {
    id: current.id,
    createdAt: current.createdAt,
    ...draft,
    updatedAt: now,
  };
  return {
    records: existing.map((item) => (item.id === id ? record : item)),
    record,
  };
}

/** 纯函数的删除：只移除指定 id 的记录。 */
export function removeGradeRecord(
  existing: readonly GradeRecord[],
  id: string,
): GradeRecord[] {
  return existing.filter((record) => record.id !== id);
}

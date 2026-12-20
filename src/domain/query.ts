import { computeRecordTotal } from './grades';
import {
  DEFAULT_SORT,
  type GradeLevel,
  type GradeRecord,
  type SortOption,
} from './types';
import { compareNaturalText } from './stats';

export const ALL_CLASSES = 'all';
export const ALL_LEVELS = 'all';

export interface RecordFilters {
  query: string;
  className: string;
  level: GradeLevel | typeof ALL_LEVELS;
  sort: SortOption;
}

export type FilterCriteria = Pick<RecordFilters, 'query' | 'className' | 'level'>;

export const DEFAULT_FILTERS: RecordFilters = {
  query: '',
  className: ALL_CLASSES,
  level: ALL_LEVELS,
  sort: DEFAULT_SORT,
};

/** 拆分搜索词：半角空格、全角空格、连续空白均视为分隔；大小写不敏感。 */
export function normalizeSearchTerms(query: string): string[] {
  return query
    .trim()
    .split(/[\s\u3000]+/)
    .filter((term) => term.length > 0)
    .map((term) => term.toLowerCase());
}

function recordSearchText(record: GradeRecord): string[] {
  return [record.studentId, record.name, record.className].map((value) =>
    value.toLowerCase(),
  );
}

/**
 * 搜索语义：
 * - 关键词在学号 / 姓名 / 班级任一字段中作为子串出现即命中该关键词；
 * - 多关键词为 AND：每个关键词都要命中（可命中不同字段）；
 * - 纯空白查询等于没有搜索条件。
 */
export function recordMatchesSearch(record: GradeRecord, terms: readonly string[]): boolean {
  if (terms.length === 0) return true;
  const haystacks = recordSearchText(record);
  return terms.every((term) => haystacks.some((field) => field.includes(term)));
}

export function recordMatchesCriteria(
  record: GradeRecord,
  criteria: FilterCriteria,
  terms: readonly string[] = normalizeSearchTerms(criteria.query),
): boolean {
  if (!recordMatchesSearch(record, terms)) return false;
  if (criteria.className !== ALL_CLASSES && record.className !== criteria.className) {
    return false;
  }
  if (criteria.level !== ALL_LEVELS) {
    const total = computeRecordTotal(record);
    if (!total || total.level !== criteria.level) return false;
  }
  return true;
}

export function hasActiveFilters(criteria: FilterCriteria): boolean {
  return (
    criteria.query.trim().length > 0 ||
    criteria.className !== ALL_CLASSES ||
    criteria.level !== ALL_LEVELS
  );
}

/** 班级选项由现有记录去重派生，按自然顺序排列；不建立独立班级表。 */
export function getClassOptions(records: readonly GradeRecord[]): string[] {
  const unique = new Set<string>();
  for (const record of records) unique.add(record.className);
  return Array.from(unique).sort(compareNaturalText);
}

/** 当前生效的班级筛选：若所选班级已不存在，回退为“全部班级”。 */
export function effectiveClassFilter(
  className: string,
  classOptions: readonly string[],
): string {
  if (className === ALL_CLASSES) return ALL_CLASSES;
  return classOptions.includes(className) ? className : ALL_CLASSES;
}

function compareIds(a: GradeRecord, b: GradeRecord): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * 搜索 + 班级筛选 + 等级筛选（AND），再对全部结果排序。
 * 总评排序按数值；同分时以学号自然升序为稳定次级排序。
 */
export function filterAndSortRecords(
  records: readonly GradeRecord[],
  filters: RecordFilters,
): GradeRecord[] {
  const terms = normalizeSearchTerms(filters.query);
  const criteria: FilterCriteria = {
    query: filters.query,
    className: filters.className,
    level: filters.level,
  };

  const decorated = records
    .filter((record) => recordMatchesCriteria(record, criteria, terms))
    .map((record) => ({
      record,
      tenths: computeRecordTotal(record)?.tenths ?? -1,
    }));

  decorated.sort((left, right) => {
    if (filters.sort === 'total-desc' || filters.sort === 'total-asc') {
      const difference =
        filters.sort === 'total-desc'
          ? right.tenths - left.tenths
          : left.tenths - right.tenths;
      if (difference !== 0) return difference;
    }
    return (
      compareNaturalText(left.record.studentId, right.record.studentId) ||
      compareIds(left.record, right.record)
    );
  });

  return decorated.map((entry) => entry.record);
}

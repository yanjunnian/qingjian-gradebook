import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  effectiveClassFilter,
  filterAndSortRecords,
  getClassOptions,
  hasActiveFilters,
  normalizeSearchTerms,
  recordMatchesCriteria,
  recordMatchesSearch,
} from './query';
import type { GradeRecord } from './types';
import { makeRecord } from '../test/factories';

/**
 * 测试数据：
 * 2026001 张三 高一（3）班 78/95 -> 89.9 良好
 * 2026002 李娜 高一（3）班 90/90 -> 90.0 优秀
 * 2026010 张伟 高一（5）班 82/79 -> 79.9 及格
 * 2026011 王芳 高一（5）班 62/59 -> 59.9 不及格
 * 2026012 李四 高一（10）班 80/80 -> 80.0 良好
 * A2026 张敏 高一（3）班 90/90 -> 90.0 优秀
 */
const records: GradeRecord[] = [
  makeRecord({ id: 'r1', studentId: '2026001', name: '张三', className: '高一（3）班', usualScore: 78, finalScore: 95 }),
  makeRecord({ id: 'r2', studentId: '2026002', name: '李娜', className: '高一（3）班', usualScore: 90, finalScore: 90 }),
  makeRecord({ id: 'r3', studentId: '2026010', name: '张伟', className: '高一（5）班', usualScore: 82, finalScore: 79 }),
  makeRecord({ id: 'r4', studentId: '2026011', name: '王芳', className: '高一（5）班', usualScore: 62, finalScore: 59 }),
  makeRecord({ id: 'r5', studentId: '2026012', name: '李四', className: '高一（10）班', usualScore: 80, finalScore: 80 }),
  makeRecord({ id: 'r6', studentId: 'A2026', name: '张敏', className: '高一（3）班', usualScore: 90, finalScore: 90 }),
];

const ids = (list: GradeRecord[]) => list.map((record) => record.studentId);

describe('搜索（A8）', () => {
  it('拆分半角空格、全角空格与连续空白，纯空白等于没有搜索条件', () => {
    expect(normalizeSearchTerms(' 2026　 张  ')).toEqual(['2026', '张']);
    expect(normalizeSearchTerms('2026\t张')).toEqual(['2026', '张']);
    expect(normalizeSearchTerms('   ')).toEqual([]);
    expect(normalizeSearchTerms('\u3000')).toEqual([]);
  });

  it('单关键词在学号中做部分匹配（2026 命中所有包含 2026 的学号）', () => {
    const result = filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '2026' });
    expect(ids(result)).toEqual(['2026001', '2026002', '2026010', '2026011', '2026012', 'A2026']);
    expect(recordMatchesSearch(records[0], normalizeSearchTerms('026'))).toBe(true);
    expect(recordMatchesSearch(records[0], normalizeSearchTerms('2027'))).toBe(false);
  });

  it('同时检索姓名与班级，且大小写不敏感', () => {
    // 姓名“张三”
    expect(ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '张三' }))).toEqual(['2026001']);
    // 班级“高一（5）班”
    expect(ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '5）班' }))).toEqual(['2026010', '2026011']);
    // 学号中的小写 a 命中大写 A2026
    expect(ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: 'a2026' }))).toEqual(['A2026']);
  });

  it('多关键词 AND：2026 张 / 2026　张 都必须同时命中', () => {
    const halfWidth = filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '2026 张' });
    const fullWidth = filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '2026　张' });
    expect(ids(halfWidth)).toEqual(['2026001', '2026010', 'A2026']);
    expect(ids(fullWidth)).toEqual(['2026001', '2026010', 'A2026']);
  });

  it('不同关键词可以命中不同字段', () => {
    // “高一”只在班级中，“李”只在姓名中
    expect(ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '高一 李' }))).toEqual([
      '2026002',
      '2026012',
    ]);
    // 一个关键词不存在则无结果
    expect(filterAndSortRecords(records, { ...DEFAULT_FILTERS, query: '2026 不存在' })).toEqual([]);
  });

  it('搜索与班级、等级筛选是 AND 关系', () => {
    const result = filterAndSortRecords(records, {
      ...DEFAULT_FILTERS,
      query: '2026',
      className: '高一（3）班',
      level: 'good',
    });
    expect(ids(result)).toEqual(['2026001']);
  });
});

describe('筛选（A9）', () => {
  it('班级与等级筛选可单独或同时使用', () => {
    expect(
      ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, className: '高一（3）班' })),
    ).toEqual(['2026001', '2026002', 'A2026']);

    // 及格判定依据舍入后的总评：82/79 -> 79.9 -> 及格
    expect(
      ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, level: 'pass' })),
    ).toEqual(['2026010']);

    expect(
      ids(
        filterAndSortRecords(records, {
          ...DEFAULT_FILTERS,
          className: '高一（5）班',
          level: 'fail',
        }),
      ),
    ).toEqual(['2026011']);
  });

  it('班级选项由记录去重派生并按自然顺序排列', () => {
    expect(getClassOptions(records)).toEqual(['高一（3）班', '高一（5）班', '高一（10）班']);
    expect(getClassOptions([])).toEqual([]);
    expect(getClassOptions([...records, makeRecord({ studentId: 'x', name: 'x', className: '高二（1）班', usualScore: 1, finalScore: 1 })])).toEqual([
      '高二（1）班',
      '高一（3）班',
      '高一（5）班',
      '高一（10）班',
    ]);
  });

  it('已选班级不存在时回退到全部班级', () => {
    expect(effectiveClassFilter('高一（3）班', getClassOptions(records))).toBe('高一（3）班');
    expect(effectiveClassFilter('已删除的班级', getClassOptions(records))).toBe('all');
    expect(effectiveClassFilter('all', getClassOptions(records))).toBe('all');
  });

  it('判断是否存在激活的搜索或筛选', () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: '  ' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: '张' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, className: '高一（3）班' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, level: 'fail' })).toBe(true);
  });
});

describe('排序（A9）', () => {
  it('默认学号升序采用自然顺序：2026002 在 2026010 前', () => {
    expect(ids(filterAndSortRecords(records, DEFAULT_FILTERS))).toEqual([
      '2026001',
      '2026002',
      '2026010',
      '2026011',
      '2026012',
      'A2026',
    ]);
  });

  it('总评降序（高 → 低），同分以学号自然升序稳定排列', () => {
    expect(
      ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, sort: 'total-desc' })),
    ).toEqual(['2026002', 'A2026', '2026001', '2026012', '2026010', '2026011']);
  });

  it('总评升序（低 → 高），同分以学号自然升序稳定排列', () => {
    expect(
      ids(filterAndSortRecords(records, { ...DEFAULT_FILTERS, sort: 'total-asc' })),
    ).toEqual(['2026011', '2026010', '2026012', '2026001', '2026002', 'A2026']);
  });

  it('排序作用于全部搜索结果，而不是只排当前屏幕可见的记录', () => {
    const result = filterAndSortRecords(records, {
      ...DEFAULT_FILTERS,
      query: '张',
      sort: 'total-asc',
    });
    expect(ids(result)).toEqual(['2026010', '2026001', 'A2026']);
  });

  it('总评按数值排序，不按字符串排序', () => {
    const numeric = [
      makeRecord({ id: 'a', studentId: 's1', name: '甲', className: '一班', usualScore: 100, finalScore: 100 }), // 100.0
      makeRecord({ id: 'b', studentId: 's2', name: '乙', className: '一班', usualScore: 9, finalScore: 9 }), // 9.0
      makeRecord({ id: 'c', studentId: 's3', name: '丙', className: '一班', usualScore: 90, finalScore: 90 }), // 90.0
    ];
    expect(ids(filterAndSortRecords(numeric, { ...DEFAULT_FILTERS, sort: 'total-desc' }))).toEqual([
      's1',
      's3',
      's2',
    ]);
    expect(ids(filterAndSortRecords(numeric, { ...DEFAULT_FILTERS, sort: 'total-asc' }))).toEqual([
      's2',
      's3',
      's1',
    ]);
  });

  it('recordMatchesCriteria 可用于判断新增/编辑后的记录是否仍在当前结果中', () => {
    const criteria = { query: '2026 张', className: 'all', level: 'all' as const };
    expect(recordMatchesCriteria(records[0], criteria)).toBe(true);
    expect(recordMatchesCriteria(records[2], criteria)).toBe(true);
    expect(recordMatchesCriteria(records[1], criteria)).toBe(false);
  });
});

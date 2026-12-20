import { describe, expect, it } from 'vitest';
import {
  createGradeRecord,
  removeGradeRecord,
  updateGradeRecord,
} from './records';
import {
  computeGradeDistribution,
  computeOverview,
  computeScoreBands,
} from './stats';
import { validateGradeForm, toGradeDraft } from './validation';
import { loadGradebook, writeGradebook } from '../data/storage';
import type { GradeDraft, GradeRecord } from './types';
import { MemoryStorage, makeFormValues } from '../test/factories';

const NOW = '2026-12-19T12:00:00.000Z';
const LATER = '2026-12-19T12:05:00.000Z';

function draft(overrides: Partial<GradeDraft> = {}): GradeDraft {
  return {
    studentId: '2026001',
    name: '张三',
    className: '高一（3）班',
    usualScore: 78,
    finalScore: 95,
    remark: '',
    ...overrides,
  };
}

describe('新增、编辑、删除与持久化的一致性（A1 / A7 / A10）', () => {
  it('新增 → 写入 → 重新读取：记录完整保留，统计立即反映', () => {
    const storage = new MemoryStorage();
    const start: GradeRecord[] = [];
    const created = createGradeRecord(start, draft(), 'rec-1', NOW);
    expect(start).toEqual([]); // 原数组不被修改
    writeGradebook(created.records, storage);

    const reloaded = loadGradebook(storage);
    expect(reloaded.ok).toBe(true);
    if (!reloaded.ok) return;
    expect(reloaded.records).toEqual(created.records);
    expect(computeOverview(reloaded.records)).toMatchObject({
      count: 1,
      averageText: '89.9',
      highestText: '89.9',
      failingCount: 0,
    });
    expect(computeGradeDistribution(reloaded.records).items.map((item) => item.count)).toEqual([
      0, 1, 0, 0,
    ]);
    expect(computeScoreBands(reloaded.records).bands.map((band) => band.count)).toEqual([
      0, 0, 0, 1, 0,
    ]);
  });

  it('编辑 → 写入 → 重新读取：保留 id 与 createdAt，更新 updatedAt 与派生统计', () => {
    const storage = new MemoryStorage();
    const first = createGradeRecord([], draft(), 'rec-1', NOW);
    writeGradebook(first.records, storage);

    // 把 78/95（89.9 良好）改成 50/50（50.0 不及格）
    const updated = updateGradeRecord(
      first.records,
      'rec-1',
      draft({ usualScore: 50, finalScore: 50, remark: '需要补基础' }),
      LATER,
    );
    writeGradebook(updated.records, storage);

    const reloaded = loadGradebook(storage);
    expect(reloaded.ok).toBe(true);
    if (!reloaded.ok) return;
    expect(reloaded.records).toHaveLength(1);
    expect(reloaded.records[0]).toMatchObject({
      id: 'rec-1',
      createdAt: NOW,
      updatedAt: LATER,
      usualScore: 50,
      finalScore: 50,
      remark: '需要补基础',
    });
    expect(computeOverview(reloaded.records)).toMatchObject({
      count: 1,
      averageText: '50.0',
      highestText: '50.0',
      failingCount: 1,
    });
    expect(computeGradeDistribution(reloaded.records).items.map((item) => item.count)).toEqual([
      0, 0, 0, 1,
    ]);
    expect(computeScoreBands(reloaded.records).bands[0].count).toBe(1);
  });

  it('删除 → 写入 → 重新读取：记录不复活，概览与图表同步', () => {
    const storage = new MemoryStorage();
    let records: GradeRecord[] = [];
    records = createGradeRecord(records, draft(), 'rec-1', NOW).records;
    records = createGradeRecord(
      records,
      draft({ studentId: '2026002', name: '李娜', usualScore: 90, finalScore: 90 }),
      'rec-2',
      NOW,
    ).records;
    writeGradebook(records, storage);

    const afterDelete = removeGradeRecord(records, 'rec-1');
    writeGradebook(afterDelete, storage);

    const reloaded = loadGradebook(storage);
    expect(reloaded.ok).toBe(true);
    if (!reloaded.ok) return;
    expect(reloaded.records.map((record) => record.studentId)).toEqual(['2026002']);
    expect(computeOverview(reloaded.records)).toMatchObject({
      count: 1,
      averageText: '90.0',
      highestText: '90.0',
      failingCount: 0,
    });
    expect(computeGradeDistribution(reloaded.records).items.map((item) => item.count)).toEqual([
      1, 0, 0, 0,
    ]);

    // 删除最后一条后回到完整的空统计
    const empty = removeGradeRecord(afterDelete, 'rec-2');
    writeGradebook(empty, storage);
    const finalState = loadGradebook(storage);
    expect(finalState).toEqual({ ok: true, records: [] });
    expect(computeOverview([])).toMatchObject({ count: 0, averageText: '—', highestText: '—', failingCount: 0 });
    expect(computeScoreBands([]).bands.every((band) => band.count === 0)).toBe(true);
  });

  it('表单校验 → 草稿 → 新增的完整链路：非法数据不会入库', () => {
    const start: GradeRecord[] = [];
    const invalid = makeFormValues({ studentId: '', usualScore: '101' });
    const errors = validateGradeForm(invalid, start);
    expect(errors.studentId).toBe('请填写学号');
    expect(errors.usualScore).toBe('请输入 0–100 之间的数字');
    // 只有校验通过才应生成草稿
    expect(Object.keys(errors).length).toBeGreaterThan(0);

    const valid = makeFormValues({ studentId: ' 002026001 ', usualScore: '0', finalScore: '100' });
    expect(validateGradeForm(valid, start)).toEqual({});
    const created = createGradeRecord(start, toGradeDraft(valid), 'rec-zero', NOW);
    expect(created.record.studentId).toBe('002026001');
    expect(created.record.usualScore).toBe(0);
    expect(created.record.finalScore).toBe(100);
    expect(computeOverview(created.records).count).toBe(1);
  });

  it('修改不存在的记录会报错而不是悄悄新增', () => {
    expect(() => updateGradeRecord([], 'missing', draft(), NOW)).toThrow(/不存在/);
  });
});

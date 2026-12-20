import { describe, expect, it } from 'vitest';
import {
  computeClassAverages,
  computeGradeDistribution,
  computeOverview,
  computeScoreBands,
  compareNaturalText,
} from './stats';
import type { GradeRecord } from './types';
import { makeRecord } from '../test/factories';

/** 六条记录，总评分别为：89.9、90.0、80.0、79.9、60.0、59.9 */
const six: GradeRecord[] = [
  makeRecord({ id: 'a', studentId: '2026001', name: '甲', className: '高一（3）班', usualScore: 78, finalScore: 95 }),
  makeRecord({ id: 'b', studentId: '2026002', name: '乙', className: '高一（3）班', usualScore: 90, finalScore: 90 }),
  makeRecord({ id: 'c', studentId: '2026003', name: '丙', className: '高一（5）班', usualScore: 80, finalScore: 80 }),
  makeRecord({ id: 'd', studentId: '2026004', name: '丁', className: '高一（5）班', usualScore: 82, finalScore: 79 }),
  makeRecord({ id: 'e', studentId: '2026005', name: '戊', className: '高一（10）班', usualScore: 60, finalScore: 60 }),
  makeRecord({ id: 'f', studentId: '2026006', name: '己', className: '高一（10）班', usualScore: 62, finalScore: 59 }),
];

describe('概览四项（A10 / A11）', () => {
  it('无数据时显示 0 / — / — / 0，不产生 NaN', () => {
    expect(computeOverview([])).toEqual({
      count: 0,
      averageTenths: null,
      highestTenths: null,
      failingCount: 0,
      averageText: '—',
      highestText: '—',
    });
  });

  it('基于全部记录的总评统计：人数、平均分、最高分、不及格人数', () => {
    const overview = computeOverview(six);
    // 总和 89.9 + 90.0 + 80.0 + 79.9 + 60.0 + 59.9 = 459.7 → 76.6166… → 76.6
    expect(overview.count).toBe(6);
    expect(overview.averageTenths).toBe(766);
    expect(overview.averageText).toBe('76.6');
    expect(overview.highestTenths).toBe(900);
    expect(overview.highestText).toBe('90.0');
    expect(overview.failingCount).toBe(1);
  });

  it('平均分按 half-up 保留一位小数', () => {
    // 0.0 与 0.1 的平均 0.05 → 0.1（四舍五入，非银行家舍入）
    const records = [
      makeRecord({ id: 'z1', studentId: '1', name: 'A', className: '班', usualScore: 0, finalScore: 0 }),
      makeRecord({ id: 'z2', studentId: '2', name: 'B', className: '班', usualScore: 0.1, finalScore: 0.1 }),
    ];
    expect(computeOverview(records).averageText).toBe('0.1');
    expect(
      computeOverview([
        ...records,
        makeRecord({ id: 'z3', studentId: '3', name: 'C', className: '班', usualScore: 0, finalScore: 0 }),
      ]).averageText,
    ).toBe('0.0');
    expect(computeOverview([records[0]]).averageText).toBe('0.0');
    expect(computeOverview([records[0]]).highestText).toBe('0.0');
  });
});

describe('等级分布（A10）', () => {
  it('四个等级始终全部出现，计数与一位小数百分比正确', () => {
    const distribution = computeGradeDistribution(six);
    expect(distribution.total).toBe(6);
    expect(
      distribution.items.map((item) => [item.label, item.count, item.percentText]),
    ).toEqual([
      ['优秀', 1, '16.7%'],
      ['良好', 2, '33.3%'],
      ['及格', 2, '33.3%'],
      ['不及格', 1, '16.7%'],
    ]);
    expect(distribution.items.reduce((sum, item) => sum + item.count, 0)).toBe(6);
    expect(distribution.items.reduce((sum, item) => sum + item.percentage, 0)).toBeCloseTo(100, 8);
  });

  it('零人的等级也保留并显示 0 人 · 0.0%', () => {
    const onlyExcellent = [six[1]];
    const distribution = computeGradeDistribution(onlyExcellent);
    expect(distribution.items).toHaveLength(4);
    expect(distribution.items.map((item) => [item.label, item.count, item.percentText])).toEqual([
      ['优秀', 1, '100.0%'],
      ['良好', 0, '0.0%'],
      ['及格', 0, '0.0%'],
      ['不及格', 0, '0.0%'],
    ]);
  });

  it('空数据时四项都是 0 人 · 0.0%', () => {
    const distribution = computeGradeDistribution([]);
    expect(distribution.total).toBe(0);
    expect(distribution.items.map((item) => item.percentText)).toEqual([
      '0.0%',
      '0.0%',
      '0.0%',
      '0.0%',
    ]);
  });
});

describe('各班平均分对比（A10）', () => {
  it('按总评分组求平均，降序排列，并给出全体平均分', () => {
    const averages = computeClassAverages(six);
    // 高一（3）班: (89.9 + 90.0) / 2 = 89.95 → 90.0
    // 高一（5）班: (80.0 + 79.9) / 2 = 79.95 → 80.0
    // 高一（10）班: (60.0 + 59.9) / 2 = 59.95 → 60.0
    expect(averages.classes.map((item) => [item.className, item.averageText, item.count])).toEqual([
      ['高一（3）班', '90.0', 2],
      ['高一（5）班', '80.0', 2],
      ['高一（10）班', '60.0', 2],
    ]);
    expect(averages.classCount).toBe(3);
    expect(averages.overallAverageTenths).toBe(766);
    expect(averages.overallAverageText).toBe('76.6');
  });

  it('平均分相同时按班级名称自然升序稳定排列', () => {
    const records = [
      makeRecord({ id: 'c10', studentId: '1', name: '甲', className: '高一（10）班', usualScore: 80, finalScore: 80 }),
      makeRecord({ id: 'c2', studentId: '2', name: '乙', className: '高一（2）班', usualScore: 80, finalScore: 80 }),
      makeRecord({ id: 'c1', studentId: '3', name: '丙', className: '高一（1）班', usualScore: 80, finalScore: 80 }),
    ];
    const averages = computeClassAverages(records);
    expect(averages.classes.map((item) => item.className)).toEqual([
      '高一（1）班',
      '高一（2）班',
      '高一（10）班',
    ]);
  });

  it('只有一个班级时仍正确，且平均分 0.0 不被当作空值', () => {
    const single = [makeRecord({ id: 's1', studentId: '1', name: '甲', className: '唯一班', usualScore: 0, finalScore: 0 })];
    const averages = computeClassAverages(single);
    expect(averages.classes).toEqual([
      { className: '唯一班', count: 1, averageTenths: 0, averageText: '0.0' },
    ]);
    expect(averages.classCount).toBe(1);
    expect(averages.overallAverageText).toBe('0.0');
  });

  it('无数据时班级为空，平均分为 —', () => {
    expect(computeClassAverages([])).toEqual({
      classes: [],
      classCount: 0,
      overallAverageTenths: null,
      overallAverageText: '—',
    });
  });
});

describe('分数段分布（A10）', () => {
  it('五个分段顺序固定、计数正确，人数之和等于总人数', () => {
    const bands = computeScoreBands(six);
    expect(bands.bands.map((band) => [band.label, band.count])).toEqual([
      ['60 以下', 1],
      ['60–69.9', 1],
      ['70–79.9', 1],
      ['80–89.9', 2],
      ['90–100', 1],
    ]);
    expect(bands.total).toBe(6);
    expect(bands.bands.reduce((sum, band) => sum + band.count, 0)).toBe(6);
    expect(bands.maxCount).toBe(2);
  });

  it('分段区间是半开区间：59.9 不及格、60.0 进 60–69.9、89.9 进 80–89.9、90.0 进 90–100', () => {
    const records = [59.9, 60, 69.9, 70, 79.9, 80, 89.9, 90, 100].map((score, index) =>
      makeRecord({
        id: `band-${index}`,
        studentId: `id-${index}`,
        name: '学生',
        className: '班',
        usualScore: score,
        finalScore: score,
      }),
    );
    const bands = computeScoreBands(records);
    expect(bands.bands.map((band) => band.count)).toEqual([1, 2, 2, 2, 2]);
    expect(bands.total).toBe(9);
  });

  it('等级分布与分数段分布来自同一份舍入后总评，不及格人数守恒', () => {
    const overview = computeOverview(six);
    const distribution = computeGradeDistribution(six);
    const bands = computeScoreBands(six);

    const byLevel = Object.fromEntries(distribution.items.map((item) => [item.level, item.count]));
    const byLabel = Object.fromEntries(bands.bands.map((band) => [band.label, band.count]));

    expect(overview.failingCount).toBe(byLevel.fail);
    expect(overview.failingCount).toBe(byLabel['60 以下']);
    expect(byLevel.pass).toBe(byLabel['60–69.9'] + byLabel['70–79.9']);
    expect(byLevel.good).toBe(byLabel['80–89.9']);
    expect(byLevel.excellent).toBe(byLabel['90–100']);
    expect(distribution.items.reduce((sum, item) => sum + item.count, 0)).toBe(overview.count);
    expect(bands.bands.reduce((sum, band) => sum + band.count, 0)).toBe(overview.count);
  });

  it('空数据不产生 NaN', () => {
    const bands = computeScoreBands([]);
    expect(bands.total).toBe(0);
    expect(bands.maxCount).toBe(0);
    expect(bands.bands.map((band) => band.count)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('自然排序', () => {
  it('数字按数值比较，中文按拼音稳定比较', () => {
    expect(compareNaturalText('2026002', '2026010')).toBeLessThan(0);
    expect(compareNaturalText('高一（2）班', '高一（10）班')).toBeLessThan(0);
    expect(compareNaturalText('张三', '张三')).toBe(0);
    expect(compareNaturalText('a', 'B')).toBe(-1); // 同音/同字母时按原始码点稳定
  });
});

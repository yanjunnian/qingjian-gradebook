import { roundRatioHalfUp } from './decimal';
import { computeRecordTotal, formatTenths, gradeForTenths } from './grades';
import {
  GRADE_LEVELS,
  GRADE_META,
  type GradeLevel,
  type GradeRecord,
} from './types';

/** 自然顺序比较：数字按数值、中文按拼音，用于学号与班级名。 */
const naturalCollator = new Intl.Collator('zh-Hans-CN', {
  numeric: true,
  sensitivity: 'base',
});

export function compareNaturalText(a: string, b: string): number {
  const primary = naturalCollator.compare(a, b);
  if (primary !== 0) return primary;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 从全部记录中取出有效的“舍入后总评”（十分位整数）；异常记录会被忽略，避免 NaN。 */
function collectTenths(records: readonly GradeRecord[]): number[] {
  const values: number[] = [];
  for (const record of records) {
    const total = computeRecordTotal(record);
    if (total) values.push(total.tenths);
  }
  return values;
}

export interface OverviewStats {
  count: number;
  averageTenths: number | null;
  highestTenths: number | null;
  failingCount: number;
  averageText: string;
  highestText: string;
}

/** 概览四项与图表共用同一批舍入后总评。统计范围永远是全部记录。 */
export function computeOverview(records: readonly GradeRecord[]): OverviewStats {
  const totals = collectTenths(records);
  const count = totals.length;
  if (count === 0) {
    return {
      count: 0,
      averageTenths: null,
      highestTenths: null,
      failingCount: 0,
      averageText: '—',
      highestText: '—',
    };
  }

  let sum = 0;
  let highest = 0;
  let failing = 0;
  for (const tenths of totals) {
    sum += tenths;
    if (tenths > highest) highest = tenths;
    if (tenths < 600) failing += 1;
  }

  const averageTenths = Number(roundRatioHalfUp(BigInt(sum), BigInt(count)));
  return {
    count,
    averageTenths,
    highestTenths: highest,
    failingCount: failing,
    averageText: formatTenths(averageTenths),
    highestText: formatTenths(highest),
  };
}

export interface DistributionItem {
  level: GradeLevel;
  label: string;
  count: number;
  /** 占比（百分比数值，供图形宽度使用）。 */
  percentage: number;
  /** 保留一位小数的百分比文本，例如 "40.0%"。 */
  percentText: string;
}

export interface GradeDistribution {
  total: number;
  items: DistributionItem[];
}

function formatPercentTenths(percentTenths: number): string {
  return `${Math.floor(percentTenths / 10)}.${percentTenths % 10}%`;
}

/** 等级分布：四个等级始终全部出现，人数为 0 也保留。 */
export function computeGradeDistribution(records: readonly GradeRecord[]): GradeDistribution {
  const totals = collectTenths(records);
  const total = totals.length;
  const counts: Record<GradeLevel, number> = {
    excellent: 0,
    good: 0,
    pass: 0,
    fail: 0,
  };
  for (const tenths of totals) counts[gradeForTenths(tenths)] += 1;

  const items = GRADE_LEVELS.map((level) => {
    const count = counts[level];
    let percentage = 0;
    let percentText = '0.0%';
    if (total > 0) {
      // 百分比保留一位小数：count × 1000 / total 取整后即“百分比 × 10”。
      const percentTenths = Number(
        roundRatioHalfUp(BigInt(count) * 1000n, BigInt(total)),
      );
      percentage = (count / total) * 100;
      percentText = formatPercentTenths(percentTenths);
    }
    return { level, label: GRADE_META[level].label, count, percentage, percentText };
  });

  return { total, items };
}

export interface ClassAverageItem {
  className: string;
  count: number;
  averageTenths: number;
  averageText: string;
}

export interface ClassAverages {
  classes: ClassAverageItem[];
  classCount: number;
  overallAverageTenths: number | null;
  overallAverageText: string;
}

/**
 * 各班平均分：按全部记录的总评分组求平均（四舍五入到一位小数），
 * 平均分从高到低排序；相同时按班级名称自然升序。
 */
export function computeClassAverages(records: readonly GradeRecord[]): ClassAverages {
  const groups = new Map<string, { sum: number; count: number }>();
  let overallSum = 0;
  let overallCount = 0;

  for (const record of records) {
    const total = computeRecordTotal(record);
    if (!total) continue;
    const group = groups.get(record.className) ?? { sum: 0, count: 0 };
    group.sum += total.tenths;
    group.count += 1;
    groups.set(record.className, group);
    overallSum += total.tenths;
    overallCount += 1;
  }

  const classes: ClassAverageItem[] = [];
  for (const [className, group] of groups) {
    const averageTenths = Number(
      roundRatioHalfUp(BigInt(group.sum), BigInt(group.count)),
    );
    classes.push({
      className,
      count: group.count,
      averageTenths,
      averageText: formatTenths(averageTenths),
    });
  }

  classes.sort(
    (a, b) =>
      b.averageTenths - a.averageTenths || compareNaturalText(a.className, b.className),
  );

  let overallAverageTenths: number | null = null;
  let overallAverageText = '—';
  if (overallCount > 0) {
    overallAverageTenths = Number(
      roundRatioHalfUp(BigInt(overallSum), BigInt(overallCount)),
    );
    overallAverageText = formatTenths(overallAverageTenths);
  }

  return {
    classes,
    classCount: classes.length,
    overallAverageTenths,
    overallAverageText,
  };
}

export interface ScoreBandItem {
  key: 'below60' | 'band60' | 'band70' | 'band80' | 'band90';
  label: string;
  /** 人数。 */
  count: number;
  /** 是否为“不及格”分段，用于配色。 */
  level: GradeLevel;
}

export interface ScoreBands {
  total: number;
  maxCount: number;
  bands: ScoreBandItem[];
}

const SCORE_BAND_DEFS: readonly {
  key: ScoreBandItem['key'];
  label: string;
  lower: number;
  upperExclusive: number | null;
  level: GradeLevel;
}[] = [
  { key: 'below60', label: '60 以下', lower: 0, upperExclusive: 600, level: 'fail' },
  { key: 'band60', label: '60–69.9', lower: 600, upperExclusive: 700, level: 'pass' },
  { key: 'band70', label: '70–79.9', lower: 700, upperExclusive: 800, level: 'pass' },
  { key: 'band80', label: '80–89.9', lower: 800, upperExclusive: 900, level: 'good' },
  { key: 'band90', label: '90–100', lower: 900, upperExclusive: null, level: 'excellent' },
];

/** 分数段分布：按舍入后的总评落入五个半开区间，人数之和恒等于总人数。 */
export function computeScoreBands(records: readonly GradeRecord[]): ScoreBands {
  const totals = collectTenths(records);
  const counts = SCORE_BAND_DEFS.map(() => 0);

  for (const tenths of totals) {
    const index = SCORE_BAND_DEFS.findIndex(
      (band) =>
        tenths >= band.lower &&
        (band.upperExclusive === null || tenths < band.upperExclusive),
    );
    if (index >= 0) counts[index] += 1;
  }

  const bands = SCORE_BAND_DEFS.map((band, index) => ({
    key: band.key,
    label: band.label,
    level: band.level,
    count: counts[index],
  }));

  return {
    total: totals.length,
    maxCount: counts.reduce((max, value) => Math.max(max, value), 0),
    bands,
  };
}

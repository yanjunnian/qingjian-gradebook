import { parseScoreDecimal, plainNumberString, roundRatioHalfUp } from './decimal';
import type { GradeLevel, GradeRecord, TotalResult } from './types';

export const TOTAL_FORMULA_TEXT =
  '总评 = 平时成绩 × 30% + 期末成绩 × 70%，保留一位小数';

/** 以“十分位”为单位格式化总评：899 → "89.9"，900 → "90.0"，0 → "0.0"。 */
export function formatTenths(tenths: number): string {
  const safe = Math.max(0, Math.trunc(tenths));
  const whole = Math.floor(safe / 10);
  const fraction = safe % 10;
  return `${whole}.${fraction}`;
}

/** 等级只依据四舍五入后的总评判定（输入为十分位整数）。 */
export function gradeForTenths(tenths: number): GradeLevel {
  if (tenths >= 900) return 'excellent';
  if (tenths >= 800) return 'good';
  if (tenths >= 600) return 'pass';
  return 'fail';
}

/**
 * 计算总评与等级。
 * 接受表单原始字符串或已保存的数字；任一成绩为空或非法时返回 null。
 *
 * 推导：总评 = 30% × 平时 + 70% × 期末 = (3 × 平时 + 7 × 期末) / 10。
 * 把两科成绩统一到同一十进制精度后，3A + 7B 正好是“总评 × 10”的精确值，
 * 再对它做 half-up 取整，即得到保留一位小数的总评（以十分位为单位）。
 */
export function computeTotalFromValues(
  usualScore: string | number,
  finalScore: string | number,
): TotalResult | null {
  const usualText =
    typeof usualScore === 'number' ? plainNumberString(usualScore) : usualScore;
  const finalText =
    typeof finalScore === 'number' ? plainNumberString(finalScore) : finalScore;

  const usual = parseScoreDecimal(usualText);
  const final = parseScoreDecimal(finalText);
  if (!usual || !final) return null;

  const scale = usual.scale > final.scale ? usual.scale : final.scale;
  const usualScaled = usual.int * (scale / usual.scale);
  const finalScaled = final.int * (scale / final.scale);
  const totalTimesTen = 3n * usualScaled + 7n * finalScaled;

  const tenthsBig = roundRatioHalfUp(totalTimesTen, scale);
  const tenths = Number(tenthsBig);

  return {
    tenths,
    value: tenths / 10,
    text: formatTenths(tenths),
    level: gradeForTenths(tenths),
  };
}

/** 计算一条已保存记录的总评；记录若意外损坏则返回 null，不产生 NaN。 */
export function computeRecordTotal(
  record: Pick<GradeRecord, 'usualScore' | 'finalScore'>,
): TotalResult | null {
  return computeTotalFromValues(record.usualScore, record.finalScore);
}

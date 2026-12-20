import { describe, expect, it } from 'vitest';
import { parseScoreDecimal, plainNumberString, roundRatioHalfUp } from '../domain/decimal';
import {
  computeTotalFromValues,
  formatTenths,
  gradeForTenths,
} from '../domain/grades';

describe('总评计算与等级边界（A2）', () => {
  const boundaryCases: Array<[string, string, string, string]> = [
    ['78', '95', '89.9', '良好'],
    ['90', '90', '90.0', '优秀'],
    ['80', '80', '80.0', '良好'],
    ['82', '79', '79.9', '及格'],
    ['60', '60', '60.0', '及格'],
    ['62', '59', '59.9', '不及格'],
    ['0', '0', '0.0', '不及格'],
    ['100', '100', '100.0', '优秀'],
    ['0', '100', '70.0', '及格'],
    ['100', '0', '30.0', '不及格'],
  ];

  it.each(boundaryCases)(
    '平时 %s / 期末 %s → 总评 %s（%s）',
    (usual, final, text, label) => {
      const result = computeTotalFromValues(usual, final);
      expect(result).not.toBeNull();
      expect(result?.text).toBe(text);
      const labels = { excellent: '优秀', good: '良好', pass: '及格', fail: '不及格' };
      expect(labels[result!.level]).toBe(label);
    },
  );

  it('0 与 100 都是合法成绩，不被当作空值', () => {
    expect(computeTotalFromValues('0', '0')).toMatchObject({ tenths: 0, text: '0.0' });
    expect(computeTotalFromValues('100', '100')).toMatchObject({
      tenths: 1000,
      text: '100.0',
      level: 'excellent',
    });
  });

  it('按四舍五入（half-up）保留一位小数：89.965 → 90.0，属于优秀', () => {
    // 90 × 30% + 89.95 × 70% = 27 + 62.965 = 89.965，恰好跨过 90.0 的阈值
    const result = computeTotalFromValues('90', '89.95');
    expect(result?.text).toBe('90.0');
    expect(result?.tenths).toBe(900);
    expect(result?.level).toBe('excellent');
  });

  it('边界值 89.95 这类二进制浮点容易出错的 half-up 也精确', () => {
    // 90 × 30% + 89.5 × 70% = 27 + 62.65 = 89.65 → 89.7
    const result = computeTotalFromValues('90', '89.5');
    expect(result?.text).toBe('89.7');
    expect(result?.level).toBe('good');

    // 99 × 30% + 89.5 × 70% = 29.7 + 62.65 = 92.35 → 92.4
    const half = computeTotalFromValues('99', '89.5');
    expect(half?.text).toBe('92.4');
  });

  it('89.94 仍是良好，89.95 才进优秀（按舍入后的总评判级）', () => {
    // 90 × 30% + 89.85 × 70% = 89.895 → 89.9 → 良好
    const below = computeTotalFromValues('90', '89.85');
    expect(below?.text).toBe('89.9');
    expect(below?.level).toBe('good');

    const above = computeTotalFromValues('90', '89.95');
    expect(above?.text).toBe('90.0');
    expect(above?.level).toBe('excellent');
  });

  it('由数字计算与由字符串计算结果一致', () => {
    expect(computeTotalFromValues(78, 95)).toEqual(computeTotalFromValues('78', '95'));
    expect(computeTotalFromValues(59.9, 59.9)?.text).toBe('59.9');
    expect(computeTotalFromValues(0, 100)?.text).toBe('70.0');
  });

  it('非法、空值或越界返回 null，不产生 NaN', () => {
    for (const bad of ['', ' ', 'abc', '12abc', '-1', '100.1', 'NaN', 'Infinity', '1e2', '.5', '+5']) {
      expect(computeTotalFromValues(bad, '90')).toBeNull();
      expect(computeTotalFromValues('90', bad)).toBeNull();
    }
    expect(computeTotalFromValues(Number.NaN, 90)).toBeNull();
    expect(computeTotalFromValues(101, 90)).toBeNull();
    expect(computeTotalFromValues(-0.1, 90)).toBeNull();
  });

  it('带去首尾空白或末尾多余 0 的成绩仍精确', () => {
    expect(computeTotalFromValues(' 78 ', '95.000')?.text).toBe('89.9');
    expect(computeTotalFromValues('059.50', '60')?.text).toBe('59.9');
  });
});

describe('十进制与格式化工具', () => {
  it('gradeForTenths 在阈值上正确分档', () => {
    expect(gradeForTenths(1000)).toBe('excellent');
    expect(gradeForTenths(900)).toBe('excellent');
    expect(gradeForTenths(899)).toBe('good');
    expect(gradeForTenths(800)).toBe('good');
    expect(gradeForTenths(799)).toBe('pass');
    expect(gradeForTenths(600)).toBe('pass');
    expect(gradeForTenths(599)).toBe('fail');
    expect(gradeForTenths(0)).toBe('fail');
  });

  it('formatTenths 固定一位小数', () => {
    expect(formatTenths(0)).toBe('0.0');
    expect(formatTenths(5)).toBe('0.5');
    expect(formatTenths(899)).toBe('89.9');
    expect(formatTenths(900)).toBe('90.0');
    expect(formatTenths(1000)).toBe('100.0');
  });

  it('parseScoreDecimal 只接受 [0, 100] 内的常规十进制写法', () => {
    expect(parseScoreDecimal('0')).toEqual({ int: 0n, scale: 1n });
    expect(parseScoreDecimal('100')).toEqual({ int: 100n, scale: 1n });
    expect(parseScoreDecimal('59.50')).toEqual({ int: 595n, scale: 10n });
    expect(parseScoreDecimal(' 60 ')).toEqual({ int: 60n, scale: 1n });
    for (const bad of ['', ' ', 'abc', '12abc', 'NaN', 'Infinity', '-1', '-0', '100.01', '1e2', '.5', '+5', '1,2']) {
      expect(parseScoreDecimal(bad)).toBeNull();
    }
  });

  it('roundRatioHalfUp 严格 half-up', () => {
    expect(roundRatioHalfUp(1n, 2n)).toBe(1n); // 0.5 → 1
    expect(roundRatioHalfUp(3n, 2n)).toBe(2n); // 1.5 → 2
    expect(roundRatioHalfUp(5n, 2n)).toBe(3n); // 2.5 → 3（非银行家舍入）
    expect(roundRatioHalfUp(49n, 100n)).toBe(0n);
    expect(roundRatioHalfUp(50n, 100n)).toBe(1n);
  });

  it('plainNumberString 展开科学计数法', () => {
    expect(plainNumberString(90)).toBe('90');
    expect(plainNumberString(59.5)).toBe('59.5');
    expect(plainNumberString(1e-7)).toBe('0.0000001');
    expect(plainNumberString(-1.2e-7)).toBe('-0.00000012');
    expect(plainNumberString(Number.NaN)).toBe('');
    expect(plainNumberString(Number.POSITIVE_INFINITY)).toBe('');
  });
});

/**
 * 十进制与“四舍五入（half-up）”的精确工具。
 * 所有计算都以 BigInt 分数完成，避免二进制浮点误差在 89.95 之类的边界上判错等级。
 */

export interface ParsedDecimal {
  /** 去掉小数点后的整数，例如 "59.5" → 595n。 */
  int: bigint;
  /** 分母，10 的幂，例如 "59.5" → 10n。 */
  scale: bigint;
}

/**
 * 把输入的分数文本解析为精确十进制。
 * 只接受常规十进制写法：0、100、59.5、008.50；拒绝空串、指数、正负号、科学计数法、夹带字符。
 * 值域为 [0, 100]（含端点），越界或非法返回 null。
 */
export function parseScoreDecimal(raw: string): ParsedDecimal | null {
  const text = raw.trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;

  const whole = match[1];
  const fraction = (match[2] ?? '').replace(/0+$/, '');
  const scale = 10n ** BigInt(fraction.length);
  const int = BigInt(whole + fraction);

  if (int > 100n * scale) return null;
  return { int, scale };
}

/**
 * 把 JS number 展开为常规十进制字符串（不使用 1e-7 这样的科学计数法）。
 * 非有限数返回空串，交给调用方按非法处理。
 */
export function plainNumberString(value: number): string {
  if (!Number.isFinite(value)) return '';
  const raw = String(value);
  if (!/e/i.test(raw)) return raw;

  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [mantissa, exponentText] = unsigned.toLowerCase().split('e');
  const exponent = Number(exponentText);
  const [integerPart, fractionPart = ''] = mantissa.split('.');
  const digits = integerPart + fractionPart;
  const pointPosition = integerPart.length + exponent;

  let expanded: string;
  if (pointPosition <= 0) {
    expanded = `0.${'0'.repeat(-pointPosition)}${digits}`;
  } else if (pointPosition >= digits.length) {
    expanded = `${digits}${'0'.repeat(pointPosition - digits.length)}`;
  } else {
    expanded = `${digits.slice(0, pointPosition)}.${digits.slice(pointPosition)}`;
  }
  return negative ? `-${expanded}` : expanded;
}

/**
 * 对非负分数做四舍五入（half-up）并返回整数：
 * floor(numerator / denominator + 0.5)。
 */
export function roundRatioHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError('denominator must be positive');
  if (numerator < 0n) throw new RangeError('numerator must be non-negative');
  return (2n * numerator + denominator) / (2n * denominator);
}

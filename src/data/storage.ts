import type { GradeRecord } from '../domain/types';
import { normalizeStudentId } from '../domain/validation';

export const STORAGE_KEY = 'qingjian.gradebook.v1';
export const STORAGE_VERSION = 1;

/** 只依赖 getItem / setItem，便于在测试里注入内存实现。 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type LoadResult =
  | { ok: true; records: GradeRecord[] }
  | { ok: false; error: string };

export class GradebookStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GradebookStorageError';
  }
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
}

function parseRecord(value: unknown): GradeRecord | null {
  if (!isPlainObject(value)) return null;
  const { id, studentId, name, className, usualScore, finalScore, remark, createdAt, updatedAt } =
    value;

  if (typeof id !== 'string' || id.trim().length === 0) return null;
  if (typeof studentId !== 'string' || studentId.trim().length === 0) return null;
  if (typeof name !== 'string' || name.trim().length === 0) return null;
  if (typeof className !== 'string' || className.trim().length === 0) return null;
  if (!isValidScore(usualScore) || !isValidScore(finalScore)) return null;
  if (typeof remark !== 'string') return null;
  if (typeof createdAt !== 'string' || typeof updatedAt !== 'string') return null;

  // 只保留已知字段：即使旧数据里混入 total/level 之类的派生字段，也不会成为第二个来源。
  return {
    id,
    studentId,
    name,
    className,
    usualScore,
    finalScore,
    remark,
    createdAt,
    updatedAt,
  };
}

type ParseOutcome =
  | { ok: true; records: GradeRecord[] }
  | { ok: false; reason: 'parse' | 'format' };

function parsePayload(text: string): ParseOutcome {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'parse' };
  }
  if (!isPlainObject(payload)) return { ok: false, reason: 'format' };
  if (payload.version !== STORAGE_VERSION) return { ok: false, reason: 'format' };
  if (!Array.isArray(payload.records)) return { ok: false, reason: 'format' };

  const records: GradeRecord[] = [];
  const ids = new Set<string>();
  const studentIds = new Set<string>();

  for (const item of payload.records) {
    const record = parseRecord(item);
    if (!record) return { ok: false, reason: 'format' };
    if (ids.has(record.id)) return { ok: false, reason: 'format' };
    const normalizedStudentId = normalizeStudentId(record.studentId);
    if (studentIds.has(normalizedStudentId)) return { ok: false, reason: 'format' };
    ids.add(record.id);
    studentIds.add(normalizedStudentId);
    records.push(record);
  }
  return { ok: true, records };
}

/**
 * 读取成绩簿。
 * - 从未保存过：返回空数组；
 * - 数据损坏 / 版本或结构不符：返回错误，不静默清空，更不会覆盖原始字符串；
 * - 存储不可用：返回可理解的错误。
 */
export function loadGradebook(storageArg?: StorageLike | null): LoadResult {
  const storage = storageArg === undefined ? getDefaultStorage() : storageArg;
  if (!storage) {
    return {
      ok: false,
      error: '无法访问浏览器本地存储，成绩簿暂时无法读取。请检查浏览器的隐私或站点数据设置后重试。',
    };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      ok: false,
      error: '读取本地成绩数据时出错，成绩簿暂时无法读取。请检查浏览器的隐私或站点数据设置后重试。',
    };
  }

  if (raw === null) return { ok: true, records: [] };

  const outcome = parsePayload(raw);
  if (!outcome.ok) {
    return {
      ok: false,
      error:
        outcome.reason === 'parse'
          ? '已保存的成绩数据无法解析，内容可能已损坏。为避免覆盖原始数据，成绩簿没有自动清空或改写它。'
          : '已保存的成绩数据格式异常或已损坏。为避免覆盖原始数据，成绩簿没有自动清空或改写它。',
    };
  }
  return { ok: true, records: outcome.records };
}

/**
 * 写入成绩簿。先成功写入存储，调用方才可以把界面更新为成功状态。
 * 写入失败时抛出 GradebookStorageError，原始存储内容保持不变。
 */
export function writeGradebook(
  records: readonly GradeRecord[],
  storageArg?: StorageLike | null,
): void {
  const storage = storageArg === undefined ? getDefaultStorage() : storageArg;
  if (!storage) {
    throw new GradebookStorageError(
      '保存失败：浏览器本地存储不可用，成绩尚未写入。请检查浏览器的隐私或站点数据设置后重试。',
    );
  }

  const payload = JSON.stringify({ version: STORAGE_VERSION, records }, null, 2);
  try {
    storage.setItem(STORAGE_KEY, payload);
  } catch {
    throw new GradebookStorageError(
      '保存失败：浏览器本地存储不可用或空间不足，成绩尚未写入。请检查浏览器设置后重试。',
    );
  }
}

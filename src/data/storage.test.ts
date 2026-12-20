import { describe, expect, it } from 'vitest';
import {
  GradebookStorageError,
  STORAGE_KEY,
  STORAGE_VERSION,
  loadGradebook,
  writeGradebook,
} from './storage';
import type { GradeRecord } from '../domain/types';
import {
  FailingReadStorage,
  FailingWriteStorage,
  MemoryStorage,
  makeRecord,
} from '../test/factories';

const sample: GradeRecord[] = [
  makeRecord({
    id: 'r1',
    studentId: '002026001',
    name: '张三',
    className: '高一（3）班',
    usualScore: 78,
    finalScore: 95,
    remark: '课堂表现积极',
  }),
  makeRecord({
    id: 'r2',
    studentId: '2026002',
    name: '李娜',
    className: '高一（3）班',
    usualScore: 90,
    finalScore: 90,
    remark: '',
  }),
];

describe('持久化读取与写入（A1 / A7）', () => {
  it('从未保存过时返回空数组', () => {
    expect(loadGradebook(new MemoryStorage())).toEqual({ ok: true, records: [] });
  });

  it('使用带版本号的键 qingjian.gradebook.v1 保存，写入后读回完全一致', () => {
    const storage = new MemoryStorage();
    writeGradebook(sample, storage);

    const raw = storage.raw(STORAGE_KEY);
    expect(raw).not.toBeNull();
    const payload = JSON.parse(raw as string);
    expect(payload.version).toBe(STORAGE_VERSION);
    expect(payload.records).toEqual(sample);
    expect(loadGradebook(storage)).toEqual({ ok: true, records: sample });
  });

  it('只保存业务字段与内部字段，不把总评/等级写入存储', () => {
    const storage = new MemoryStorage();
    writeGradebook(sample, storage);
    const payload = JSON.parse(storage.raw(STORAGE_KEY) as string);
    for (const record of payload.records) {
      expect(record).not.toHaveProperty('total');
      expect(record).not.toHaveProperty('totalScore');
      expect(record).not.toHaveProperty('level');
      expect(Object.keys(record).sort()).toEqual(
        ['className', 'createdAt', 'finalScore', 'id', 'name', 'remark', 'studentId', 'updatedAt', 'usualScore'].sort(),
      );
    }
  });

  it('JSON 损坏时返回错误，不静默清空，也不改写原始数据', () => {
    const storage = new MemoryStorage();
    const corrupted = '{"version":1,"records":[{"id":"r1"';
    storage.setItem(STORAGE_KEY, corrupted);

    const result = loadGradebook(storage);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('无法解析');
    expect(storage.raw(STORAGE_KEY)).toBe(corrupted);
  });

  it('版本不对、结构不完整、成绩越界或学号重复都判定为损坏数据并保留原文', () => {
    const cases: Array<[string, unknown]> = [
      ['错误版本', { version: 2, records: [] }],
      ['records 不是数组', { version: 1, records: {} }],
      ['缺少 records', { version: 1 }],
      ['记录缺字段', { version: 1, records: [{ id: 'x', studentId: '1' }] }],
      [
        '成绩越界',
        {
          version: 1,
          records: [{ ...sample[0], usualScore: 101 }],
        },
      ],
      [
        '成绩为字符串',
        {
          version: 1,
          records: [{ ...sample[0], finalScore: '95' }],
        },
      ],
      [
        'id 重复',
        {
          version: 1,
          records: [sample[0], { ...sample[1], id: sample[0].id }],
        },
      ],
      [
        '学号重复（忽略大小写）',
        {
          version: 1,
          records: [{ ...sample[0], studentId: 'AbC001' }, { ...sample[1], studentId: 'abc001' }],
        },
      ],
    ];

    for (const [name, payload] of cases) {
      const storage = new MemoryStorage();
      const raw = JSON.stringify(payload);
      storage.setItem(STORAGE_KEY, raw);
      const result = loadGradebook(storage);
      expect(result.ok, name).toBe(false);
      expect(storage.raw(STORAGE_KEY), name).toBe(raw);
    }
  });

  it('读取时忽略旧数据里混入的派生字段（total / level）', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        records: [{ ...sample[0], total: 89.9, level: 'excellent' }],
      }),
    );
    const result = loadGradebook(storage);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.records[0]).toEqual(sample[0]);
      expect(result.records[0]).not.toHaveProperty('total');
      expect(result.records[0]).not.toHaveProperty('level');
    }
  });

  it('读取失败不能冒充成空数据：解析错误以 ok:false 返回', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, 'not-json');
    const result = loadGradebook(storage);
    expect(result.ok).toBe(false);
    expect('records' in result).toBe(false);
  });

  it('存储不可用时给出可理解的错误；写入抛错且不改动原数据', () => {
    const unavailable = loadGradebook(null);
    expect(unavailable.ok).toBe(false);
    if (!unavailable.ok) expect(unavailable.error).toContain('无法访问浏览器本地存储');
    expect(() => writeGradebook(sample, null)).toThrow(GradebookStorageError);

    const readFailure = loadGradebook(new FailingReadStorage());
    expect(readFailure.ok).toBe(false);

    // 原数据可读，但下一次写入因配额不足失败：原值必须保持不变
    const hybrid = new MemoryStorage();
    hybrid.setItem(STORAGE_KEY, JSON.stringify({ version: 1, records: sample }));
    const before = hybrid.raw(STORAGE_KEY);
    const failing: Pick<MemoryStorage, 'getItem' | 'setItem'> = {
      getItem: (key) => hybrid.getItem(key),
      setItem: () => {
        throw new DOMException('QuotaExceededError');
      },
    };
    expect(() => writeGradebook(sample, failing)).toThrow(/保存失败/);
    expect(hybrid.raw(STORAGE_KEY)).toBe(before);
    expect(loadGradebook(hybrid)).toEqual({ ok: true, records: sample });

    // 直接使用写入失败的存储也应抛出同类的可理解错误
    expect(() => writeGradebook(sample, new FailingWriteStorage())).toThrow(GradebookStorageError);
  });
});

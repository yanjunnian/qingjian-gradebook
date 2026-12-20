import type { GradeFormValues, GradeRecord } from '../domain/types';

let sequence = 0;

type RecordSeed = Pick<
  GradeRecord,
  'studentId' | 'name' | 'className' | 'usualScore' | 'finalScore'
> &
  Partial<Pick<GradeRecord, 'id' | 'remark' | 'createdAt' | 'updatedAt'>>;

export function makeRecord(seed: RecordSeed): GradeRecord {
  sequence += 1;
  return {
    id: seed.id ?? `rec-${String(sequence).padStart(3, '0')}`,
    studentId: seed.studentId,
    name: seed.name,
    className: seed.className,
    usualScore: seed.usualScore,
    finalScore: seed.finalScore,
    remark: seed.remark ?? '',
    createdAt: seed.createdAt ?? '2026-01-01T00:00:00.000Z',
    updatedAt: seed.updatedAt ?? '2026-01-01T00:00:00.000Z',
  };
}

export function makeFormValues(overrides: Partial<GradeFormValues> = {}): GradeFormValues {
  return {
    studentId: '2026999',
    name: '张三',
    className: '高一（3）班',
    usualScore: '88',
    finalScore: '90',
    remark: '',
    ...overrides,
  };
}

export class MemoryStorage {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  raw(key: string): string | null {
    return this.getItem(key);
  }
}

export class FailingWriteStorage extends MemoryStorage {
  override setItem(_key: string, _value: string): void {
    throw new DOMException('QuotaExceededError');
  }
}

export class FailingReadStorage {
  getItem(): string | null {
    throw new DOMException('SecurityError');
  }
  setItem(): void {
    throw new DOMException('SecurityError');
  }
}

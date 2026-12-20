import { describe, expect, it } from 'vitest';
import {
  firstErrorField,
  isStudentIdTaken,
  normalizeStudentId,
  toGradeDraft,
  validateGradeForm,
} from './validation';
import { makeFormValues, makeRecord } from '../test/factories';

describe('表单校验（A4）', () => {
  const existing = [
    makeRecord({
      id: 'rec-self',
      studentId: '2026001',
      name: '张三',
      className: '高一（3）班',
      usualScore: 80,
      finalScore: 90,
    }),
    makeRecord({
      id: 'rec-other',
      studentId: 'Abc009',
      name: '李四',
      className: '高一（3）班',
      usualScore: 70,
      finalScore: 70,
    }),
  ];

  it('合法表单没有任何错误', () => {
    expect(validateGradeForm(makeFormValues(), existing)).toEqual({});
  });

  it('必填项为空时给出对应字段的错误提示', () => {
    const errors = validateGradeForm(
      {
        studentId: '   ',
        name: '\u3000',
        className: '',
        usualScore: ' ',
        finalScore: '',
        remark: '',
      },
      existing,
    );
    expect(errors).toEqual({
      studentId: '请填写学号',
      name: '请填写姓名',
      className: '请填写班级',
      usualScore: '请填写平时成绩',
      finalScore: '请填写期末成绩',
    });
    expect(firstErrorField(errors)).toBe('studentId');
  });

  it('成绩非法或越界时给出范围提示，0 与 100 合法', () => {
    for (const bad of ['abc', '12abc', 'NaN', 'Infinity', '-1', '101', '100.1', '1e2', '.5']) {
      const errors = validateGradeForm(makeFormValues({ usualScore: bad }), existing);
      expect(errors.usualScore).toBe('请输入 0–100 之间的数字');
      expect(errors.finalScore).toBeUndefined();
    }
    expect(validateGradeForm(makeFormValues({ usualScore: '0', finalScore: '100' }), existing)).toEqual({});
    expect(validateGradeForm(makeFormValues({ usualScore: '59.5', finalScore: '60.0' }), existing)).toEqual({});
  });

  it('学号重复检查：去除首尾空白、不区分大小写', () => {
    expect(
      validateGradeForm(makeFormValues({ studentId: ' 2026001 ' }), existing).studentId,
    ).toBe('该学号已存在，请更换');
    expect(
      validateGradeForm(makeFormValues({ studentId: 'abc009' }), existing).studentId,
    ).toBe('该学号已存在，请更换');
    expect(
      validateGradeForm(makeFormValues({ studentId: 'ABC009' }), existing, 'rec-other'),
    ).toEqual({});
    expect(normalizeStudentId(' AbC009 ')).toBe('abc009');
    expect(isStudentIdTaken('2026001', existing)).toBe(true);
    expect(isStudentIdTaken('2026001', existing, 'rec-self')).toBe(false);
  });

  it('编辑时排除当前记录自己，但改成别人的学号仍然报错', () => {
    const selfValues = makeFormValues({
      studentId: '2026001',
      name: '张三',
      className: '高一（3）班',
      usualScore: '80',
      finalScore: '90',
    });
    expect(validateGradeForm(selfValues, existing, 'rec-self')).toEqual({});
    expect(
      validateGradeForm({ ...selfValues, studentId: 'Abc009' }, existing, 'rec-self').studentId,
    ).toBe('该学号已存在，请更换');
  });

  it('姓名或班级只有空白也会报错', () => {
    expect(validateGradeForm(makeFormValues({ name: '  ' }), existing).name).toBe('请填写姓名');
    expect(validateGradeForm(makeFormValues({ className: ' \t ' }), existing).className).toBe(
      '请填写班级',
    );
  });

  it('错误字段顺序固定，用于提交失败后的焦点定位', () => {
    const errors = validateGradeForm(
      makeFormValues({ name: '', usualScore: 'abc' }),
      existing,
    );
    expect(firstErrorField(errors)).toBe('name');
    expect(firstErrorField({})).toBeNull();
  });

  it('toGradeDraft 去除首尾空白并保留学号前导 0，成绩转为 number', () => {
    const draft = toGradeDraft(
      makeFormValues({
        studentId: ' 002026001 ',
        name: ' 张三 ',
        className: ' 高一（3）班 ',
        usualScore: ' 089.50 ',
        finalScore: '100.0',
        remark: ' 课堂表现积极 ',
      }),
    );
    expect(draft).toEqual({
      studentId: '002026001',
      name: '张三',
      className: '高一（3）班',
      usualScore: 89.5,
      finalScore: 100,
      remark: '课堂表现积极',
    });
    expect(typeof draft.studentId).toBe('string');
  });

  it('空备注是合法的，不会产生错误', () => {
    const errors = validateGradeForm(
      makeFormValues({ remark: '   ' }),
      existing,
    );
    expect(errors).toEqual({});
    expect(toGradeDraft(makeFormValues({ remark: '   ' })).remark).toBe('');
  });
});

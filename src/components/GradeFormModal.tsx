import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { plainNumberString } from '../domain/decimal';
import { computeTotalFromValues, TOTAL_FORMULA_TEXT } from '../domain/grades';
import type { GradeFormValues, GradeRecord } from '../domain/types';
import {
  firstErrorField,
  hasFormErrors,
  validateGradeForm,
  type GradeFormField,
} from '../domain/validation';
import { GradeTag } from './GradeTag';
import { IconAlertCircle, IconClose } from './icons';
import { Modal } from './Modal';

interface GradeFormModalProps {
  mode: 'create' | 'edit';
  record?: GradeRecord;
  records: readonly GradeRecord[];
  existingClasses: readonly string[];
  onClose: () => void;
  /** 成功时由上层关闭弹窗；失败时抛出带可理解文案的 Error，弹窗保持打开并保留输入。 */
  onSave: (values: GradeFormValues) => void;
}

const EMPTY_VALUES: GradeFormValues = {
  studentId: '',
  name: '',
  className: '',
  usualScore: '',
  finalScore: '',
  remark: '',
};

const FIELD_IDS: Record<GradeFormField, string> = {
  studentId: 'grade-studentId',
  name: 'grade-name',
  className: 'grade-className',
  usualScore: 'grade-usualScore',
  finalScore: 'grade-finalScore',
};

const errorId = (field: GradeFormField) => `grade-${field}-error`;

function initialValues(record?: GradeRecord): GradeFormValues {
  if (!record) return EMPTY_VALUES;
  return {
    studentId: record.studentId,
    name: record.name,
    className: record.className,
    usualScore: plainNumberString(record.usualScore),
    finalScore: plainNumberString(record.finalScore),
    remark: record.remark,
  };
}

/**
 * 新增 / 编辑共用的成绩表单弹窗。
 * 总评始终由两科成绩实时派生，仅作为只读预览，不能手动修改。
 */
export function GradeFormModal({
  mode,
  record,
  records,
  existingClasses,
  onClose,
  onSave,
}: GradeFormModalProps) {
  const [values, setValues] = useState<GradeFormValues>(() => initialValues(record));
  const [touched, setTouched] = useState<Partial<Record<GradeFormField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const editingId = record?.id ?? null;
  const errors = validateGradeForm(values, records, editingId);
  const preview = computeTotalFromValues(values.usualScore, values.finalScore);

  const errorFor = (field: GradeFormField): string | undefined =>
    submitAttempted || touched[field] ? errors[field] : undefined;

  const markTouched = (field: GradeFormField) => {
    setTouched((previous) => (previous[field] ? previous : { ...previous, [field]: true }));
  };

  const handleChange =
    (field: keyof GradeFormValues) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const nextValue = event.target.value;
      setValues((previous) => ({ ...previous, [field]: nextValue }));
      if (submitError) setSubmitError(null);
    };

  const handleBlur = (field: GradeFormField) => () => markTouched(field);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current) return;

    const nextErrors = validateGradeForm(values, records, editingId);
    setSubmitAttempted(true);
    setTouched({
      studentId: true,
      name: true,
      className: true,
      usualScore: true,
      finalScore: true,
    });
    setSubmitError(null);

    if (hasFormErrors(nextErrors)) {
      const first = firstErrorField(nextErrors);
      if (first) {
        const targetId = FIELD_IDS[first];
        window.requestAnimationFrame(() => {
          document.getElementById(targetId)?.focus();
        });
      }
      return;
    }

    submitLockRef.current = true;
    try {
      onSave(values);
    } catch (error) {
      submitLockRef.current = false;
      setSubmitError(
        error instanceof Error && error.message
          ? error.message
          : '保存失败，成绩尚未写入。请稍后重试。',
      );
    }
  };

  const studentIdError = errorFor('studentId');
  const nameError = errorFor('name');
  const classNameError = errorFor('className');
  const usualError = errorFor('usualScore');
  const finalError = errorFor('finalScore');
  const title = mode === 'create' ? '录入成绩' : '编辑成绩';
  const submitLabel = mode === 'create' ? '保存成绩' : '保存修改';

  return (
    <Modal
      labelledBy="grade-form-title"
      onClose={onClose}
      closeOnOverlay={false}
      initialFocusRef={firstFieldRef}
      panelClassName="form-modal-panel"
    >
      <div className="modal-head">
        <div>
          <p className="modal-kicker">成绩记录</p>
          <h2 id="grade-form-title" className="modal-title">
            {title}
          </h2>
        </div>
        <button type="button" className="icon-button" aria-label="关闭弹窗" onClick={onClose}>
          <IconClose />
        </button>
      </div>

      <form className="grade-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <p className="form-required-note">
            标有 <span aria-hidden="true">*</span> 的为必填项；总评由两科成绩自动计算。
          </p>

          <div className="form-grid">
            <div className="field">
              <label htmlFor={FIELD_IDS.studentId} className="field-label">
                学号 <span className="req" aria-hidden="true">*</span>
              </label>
              <input
                id={FIELD_IDS.studentId}
                ref={firstFieldRef}
                className={`text-input${studentIdError ? ' has-error' : ''}`}
                type="text"
                value={values.studentId}
                onChange={handleChange('studentId')}
                onBlur={handleBlur('studentId')}
                placeholder="如：2026001"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-required="true"
                aria-invalid={studentIdError ? true : undefined}
                aria-describedby={studentIdError ? errorId('studentId') : undefined}
              />
              {studentIdError && (
                <p className="field-error" id={errorId('studentId')} role="alert">
                  <IconAlertCircle className="field-error-icon" />
                  <span>{studentIdError}</span>
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor={FIELD_IDS.name} className="field-label">
                姓名 <span className="req" aria-hidden="true">*</span>
              </label>
              <input
                id={FIELD_IDS.name}
                className={`text-input${nameError ? ' has-error' : ''}`}
                type="text"
                value={values.name}
                onChange={handleChange('name')}
                onBlur={handleBlur('name')}
                placeholder="学生姓名"
                autoComplete="off"
                aria-required="true"
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? errorId('name') : undefined}
              />
              {nameError && (
                <p className="field-error" id={errorId('name')} role="alert">
                  <IconAlertCircle className="field-error-icon" />
                  <span>{nameError}</span>
                </p>
              )}
            </div>

            <div className="field field--full">
              <label htmlFor={FIELD_IDS.className} className="field-label">
                班级 <span className="req" aria-hidden="true">*</span>
              </label>
              <input
                id={FIELD_IDS.className}
                className={`text-input${classNameError ? ' has-error' : ''}`}
                type="text"
                value={values.className}
                onChange={handleChange('className')}
                onBlur={handleBlur('className')}
                placeholder="如：高一（3）班"
                list="class-suggestions"
                autoComplete="off"
                aria-required="true"
                aria-invalid={classNameError ? true : undefined}
                aria-describedby={classNameError ? errorId('className') : undefined}
              />
              <datalist id="class-suggestions">
                {existingClasses.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {classNameError && (
                <p className="field-error" id={errorId('className')} role="alert">
                  <IconAlertCircle className="field-error-icon" />
                  <span>{classNameError}</span>
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor={FIELD_IDS.usualScore} className="field-label">
                平时成绩 <span className="req" aria-hidden="true">*</span>
              </label>
              <input
                id={FIELD_IDS.usualScore}
                className={`text-input text-input--score${usualError ? ' has-error' : ''}`}
                type="text"
                inputMode="decimal"
                value={values.usualScore}
                onChange={handleChange('usualScore')}
                onBlur={handleBlur('usualScore')}
                placeholder="0–100"
                autoComplete="off"
                spellCheck={false}
                aria-required="true"
                aria-invalid={usualError ? true : undefined}
                aria-describedby={usualError ? errorId('usualScore') : undefined}
              />
              {usualError && (
                <p className="field-error" id={errorId('usualScore')} role="alert">
                  <IconAlertCircle className="field-error-icon" />
                  <span>{usualError}</span>
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor={FIELD_IDS.finalScore} className="field-label">
                期末成绩 <span className="req" aria-hidden="true">*</span>
              </label>
              <input
                id={FIELD_IDS.finalScore}
                className={`text-input text-input--score${finalError ? ' has-error' : ''}`}
                type="text"
                inputMode="decimal"
                value={values.finalScore}
                onChange={handleChange('finalScore')}
                onBlur={handleBlur('finalScore')}
                placeholder="0–100"
                autoComplete="off"
                spellCheck={false}
                aria-required="true"
                aria-invalid={finalError ? true : undefined}
                aria-describedby={finalError ? errorId('finalScore') : undefined}
              />
              {finalError && (
                <p className="field-error" id={errorId('finalScore')} role="alert">
                  <IconAlertCircle className="field-error-icon" />
                  <span>{finalError}</span>
                </p>
              )}
            </div>

            <div className="field field--full">
              <div className="total-preview" role="group" aria-label="总评成绩（自动计算）">
                <div className="total-preview-copy">
                  <p className="total-preview-label">总评成绩（自动计算）</p>
                  <p className="total-preview-formula">{TOTAL_FORMULA_TEXT}</p>
                </div>
                <div
                  className="total-preview-result"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span className="total-preview-number">{preview ? preview.text : '—'}</span>
                  {preview && <GradeTag level={preview.level} />}
                </div>
              </div>
            </div>

            <div className="field field--full">
              <label htmlFor="grade-remark" className="field-label">
                备注 <span className="field-optional">（选填）</span>
              </label>
              <textarea
                id="grade-remark"
                className="text-area"
                rows={3}
                value={values.remark}
                onChange={handleChange('remark')}
                placeholder="可填写课堂表现、进步情况等"
              />
            </div>
          </div>
        </div>

        <div className="modal-foot modal-foot--form">
          {submitError && (
            <div className="form-submit-error" role="alert">
              <IconAlertCircle className="field-error-icon" />
              <span>{submitError}</span>
            </div>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

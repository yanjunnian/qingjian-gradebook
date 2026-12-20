import { useRef, useState } from 'react';
import type { GradeRecord } from '../domain/types';
import { IconAlertCircle, IconClose } from './icons';
import { Modal } from './Modal';

interface DeleteConfirmModalProps {
  record: GradeRecord;
  onClose: () => void;
  /** 成功时由上层关闭弹窗；写入失败时抛出 Error，记录保留且弹窗不关闭。 */
  onConfirm: (record: GradeRecord) => void;
}

/** 删除二次确认：默认焦点在“取消”，Esc、取消、点击遮罩均不删除数据。 */
export function DeleteConfirmModal({ record, onClose, onConfirm }: DeleteConfirmModalProps) {
  const [error, setError] = useState<string | null>(null);
  const lockRef = useRef(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const handleConfirm = () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setError(null);
    try {
      onConfirm(record);
    } catch (caught) {
      lockRef.current = false;
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : '删除失败，这条成绩尚未从成绩簿中移除。请稍后重试。',
      );
    }
  };

  return (
    <Modal
      labelledBy="delete-dialog-title"
      describedBy="delete-dialog-desc"
      onClose={onClose}
      closeOnOverlay
      initialFocusRef={cancelRef}
      panelClassName="confirm-modal-panel"
    >
      <div className="modal-head modal-head--confirm">
        <div className="confirm-mark" aria-hidden="true">
          <IconAlertCircle />
        </div>
        <button type="button" className="icon-button" aria-label="关闭删除确认" onClick={onClose}>
          <IconClose />
        </button>
      </div>

      <div className="confirm-body">
        <h2 id="delete-dialog-title" className="modal-title">
          删除这条成绩？
        </h2>
        <p id="delete-dialog-desc" className="confirm-text">
          将删除 <strong>{record.name}</strong>（{record.studentId}）的成绩，删除后无法恢复，概览与统计也会同步更新。
        </p>

        {error && (
          <div className="form-submit-error" role="alert">
            <IconAlertCircle className="field-error-icon" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="modal-foot">
        <button type="button" className="btn btn-secondary" ref={cancelRef} onClick={onClose}>
          取消
        </button>
        <button type="button" className="btn btn-danger" onClick={handleConfirm}>
          删除成绩
        </button>
      </div>
    </Modal>
  );
}

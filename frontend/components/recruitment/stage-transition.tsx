"use client";
import { useRef, useState } from "react";
import { Modal } from "@/components/recruitment/shared";
import { WorkflowReview } from "@/components/recruitment/workflow-review";

export function StageTransition({
  applicationId,
  stageId,
  stageName,
  onClose,
  onConfirm,
}: {
  applicationId: string;
  stageId: string;
  stageName: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const close = () => {
    if (!pending.current) onClose();
  };
  async function confirm() {
    if (!ready || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể chuyển ứng viên sang vòng tiếp theo.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal title="Xác nhận chuyển ứng viên" onClose={close}>
      <div className="schedule-form">
        <p>
          Chuyển hồ sơ sang <strong>{stageName}</strong>. Các buổi phỏng vấn
          trước được giữ lại.
        </p>
        <WorkflowReview
          applicationId={applicationId}
          targetStageId={stageId}
          onReady={setReady}
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={close}
          >
            Quay lại
          </button>
          <button
            type="button"
            className="button primary"
            disabled={busy || !ready}
            onClick={() => void confirm()}
          >
            {busy ? "Đang lưu…" : "Xác nhận chuyển ứng viên"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

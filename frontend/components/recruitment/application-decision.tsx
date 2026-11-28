"use client";
import { useRef, useState } from "react";
import { api } from "@/hooks/use-api";
import { useSession } from "@/components/auth/session-provider";
import { useRecruitment } from "@/components/recruitment/provider";
import { WorkflowReview } from "@/components/recruitment/workflow-review";
import { SalaryNegotiation } from "@/components/recruitment/salary-negotiation";
import { Modal } from "@/components/recruitment/shared";
import { applicationLabels } from "@/lib/recruitment";
import type { ApplicationStatus } from "@/types/api";

export function ApplicationDecision({
  applicationId,
  status,
  compact = false,
  allowReopen = true,
}: {
  applicationId: string;
  status: ApplicationStatus;
  compact?: boolean;
  allowReopen?: boolean;
}) {
  const { user } = useSession();
  const { canManage, refresh, notify } = useRecruitment();
  const [action, setAction] = useState<
    "ACCEPTED" | "REJECTED" | "REOPEN" | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [offerAccepted, setOfferAccepted] = useState(false);
  const [proposedSalary, setProposedSalary] = useState<number | null>(null);
  const [reviewReady, setReviewReady] = useState(false);
  const [salaryChanged, setSalaryChanged] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const closed = status !== "SUBMITTED";
  const canReopen = user?.roles.includes("HR_MANAGER");
  function choose(value: typeof action) {
    setAction(value);
    setReviewReady(false);
    setOfferAccepted(false);
    setProposedSalary(null);
    setSalaryChanged(false);
    setError("");
  }

  function close() {
    if (pending.current) return;
    choose(null);
    if (salaryChanged) refresh();
  }

  async function confirm() {
    if (
      pending.current ||
      !action ||
      (action === "ACCEPTED" &&
        (!reviewReady ||
          !offerAccepted ||
          !proposedSalary ||
          proposedSalary <= 0))
    )
      return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const reopen = action === "REOPEN";
      await api(
        `admin/applications/${applicationId}/${reopen ? "reopen" : "status"}`,
        {
          method: reopen ? "POST" : "PUT",
          ...(reopen
            ? {}
            : { body: JSON.stringify({ status: action, offerAccepted }) }),
        },
      );
      choose(null);
      refresh();
      notify(
        reopen
          ? "Đã mở lại hồ sơ. Lịch sử phỏng vấn được giữ nguyên."
          : "Đã chốt kết quả tuyển dụng.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không cập nhật được hồ sơ.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <section
        className={compact ? "application-decision-compact" : "next-step"}
        aria-label="Quyết định tuyển dụng"
      >
        {!compact && (
          <div>
            <h3>Quyết định tuyển dụng</h3>
            <p>
              {closed
                ? applicationLabels[status] + " · Hồ sơ đã khóa"
                : "Chốt kết quả chung của hồ sơ, độc lập với đánh giá từng buổi."}
            </p>
          </div>
        )}
        <div className="decision-actions">
          {!closed && canManage && (
            <>
              <button
                type="button"
                className="button secondary"
                onClick={() => choose("ACCEPTED")}
              >
                Tuyển
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => choose("REJECTED")}
              >
                Từ chối
              </button>
            </>
          )}
          {closed && canReopen && allowReopen && (
            <button
              type="button"
              className="button secondary"
              onClick={() => choose("REOPEN")}
            >
              Mở lại hồ sơ
            </button>
          )}
          {closed && !canReopen && !compact && (
            <span className="muted">
              Trưởng phòng nhân sự có thể mở lại hồ sơ.
            </span>
          )}
        </div>
      </section>
      {action && (
        <Modal
          title={
            action === "REOPEN"
              ? "Mở lại hồ sơ"
              : action === "ACCEPTED"
                ? "Xác nhận đã tuyển"
                : "Xác nhận từ chối hồ sơ"
          }
          onClose={close}
        >
          <div className="schedule-form decision-confirmation">
            <p>
              {action === "REOPEN"
                ? "Hồ sơ sẽ trở về trạng thái đang xét tuyển. Lịch sử và kết quả các buổi phỏng vấn được giữ nguyên."
                : "Sau khi chốt, hệ thống khóa chuyển vòng, chỉnh lịch và đánh giá. Chỉ Trưởng phòng nhân sự có thể mở lại hồ sơ."}
            </p>
            {action === "ACCEPTED" && (
              <WorkflowReview
                applicationId={applicationId}
                onReady={setReviewReady}
              />
            )}
            {action === "ACCEPTED" && (
              <SalaryNegotiation
                compact
                applicationId={applicationId}
                disabled={busy}
                onReady={setProposedSalary}
                onSaved={() => setSalaryChanged(true)}
              />
            )}
            {action === "ACCEPTED" && (
              <label className="offer-accepted">
                <input
                  type="checkbox"
                  checked={offerAccepted}
                  disabled={busy}
                  onChange={(e) => setOfferAccepted(e.target.checked)}
                />
                Ứng viên đã đồng ý với mức lương đã lưu ở trên và chấp nhận đề
                nghị tuyển dụng.
              </label>
            )}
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
                Hủy
              </button>
              <button
                type="button"
                className="button primary"
                disabled={
                  busy ||
                  (action === "ACCEPTED" &&
                    (!reviewReady ||
                      !offerAccepted ||
                      !proposedSalary ||
                      proposedSalary <= 0))
                }
                onClick={() => void confirm()}
              >
                {busy
                  ? "Đang lưu…"
                  : action === "REOPEN"
                    ? "Xác nhận mở lại"
                    : "Xác nhận chốt"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

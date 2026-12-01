"use client";
import { useState } from "react";
import { api, useApi } from "@/hooks/use-api";
import { useRecruitment } from "./provider";
import { Empty, LoadState, Modal } from "./shared";
import { today, interviewPath } from "@/lib/recruitment";
import type {
  Application,
  Interview,
  InterviewStatus,
  Lookups,
  PageResult,
} from "@/types/api";

export function ScheduleForm({
  onClose,
  interview,
  application,
}: {
  onClose: () => void;
  interview?: Interview;
  application?: Application;
}) {
  const { refresh, notify, isInterviewer, accountId } = useRecruitment();
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState("");
  const [selectedStageId, setSelectedStageId] = useState("");
  const [status, setStatus] = useState<InterviewStatus>(
    interview?.status === "COMPLETED" || interview?.status === "REJECTED"
      ? interview.status
      : "SCHEDULED",
  );
  const [feedback, setFeedback] = useState(interview?.feedback || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const applications = useApi<PageResult<Application>>(
    interview || application
      ? null
      : `admin/pipeline?status=SUBMITTED&page=0&size=20&query=${encodeURIComponent(query)}`,
  );
  const [allStatuses, setAllStatuses] = useState(false);
  const submitted = useApi<PageResult<Application>>(
    !interview && !application && allStatuses
      ? `admin/pipeline?page=0&size=20&query=${encodeURIComponent(query)}`
      : null,
  );

  const source = allStatuses ? submitted : applications;
  const rows = application ? [application] : source.data?.content || [];
  const selected = application ||
    rows.find((a) => `${a.candidateId}_${a.jobId}` === selectedKey) || rows[0];
  const current = interview || selected?.currentInterview;
  const jobId = interview?.job.id || selected?.jobId || "";
  const stageId =
    interview?.id.stageId || selectedStageId || current?.stage.id || "";
  const lookupPath =
    jobId && stageId
      ? `admin/lookups?jobId=${jobId}&stageId=${stageId}`
      : "admin/lookups";
  const lookups = useApi<Lookups>(lookupPath);
  const stages = lookups.data?.stages || [];
  const currentOrder = current?.stage.order ?? -Infinity;

  const alreadyCompleted =
    interview?.status === "COMPLETED" || interview?.status === "REJECTED";
  const isOutcomeStatus = status === "COMPLETED" || status === "REJECTED";

  return (
    <Modal
      title={
        interview
          ? "Cập nhật lịch & trạng thái phỏng vấn"
          : "Lên lịch phỏng vấn"
      }
      onClose={onClose}
    >
      <form
        className="schedule-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!interview && !selected) return;
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError("");
          try {
            if (interview) {
              const dateVal = String(
                data.get("date") ||
                  interview.scheduledAt?.slice(0, 10) ||
                  today(),
              );
              const timeVal = String(
                data.get("time") ||
                  interview.scheduledAt?.slice(11, 16) ||
                  "09:00",
              );
              const nextScheduledAt = `${dateVal}T${timeVal}:00`;
              const nextInterviewerId = isInterviewer
                ? interview.interviewer?.id || accountId
                : String(
                    data.get("interviewer") || interview.interviewer?.id || "",
                  );
              const nextMethodId = String(
                data.get("method") || interview.method?.id || "",
              );

              const origScheduledAt = interview.scheduledAt
                ? interview.scheduledAt.slice(0, 16)
                : "";
              const scheduleChanged =
                !alreadyCompleted &&
                (!interview.scheduledAt ||
                  `${dateVal}T${timeVal}` !== origScheduledAt ||
                  nextInterviewerId !== (interview.interviewer?.id || "") ||
                  nextMethodId !== (interview.method?.id || ""));

              if (scheduleChanged) {
                await api(interviewPath(interview.id) + "/schedule", {
                  method: "PUT",
                  body: JSON.stringify({
                    scheduledAt: nextScheduledAt,
                    interviewerId: nextInterviewerId,
                    methodId: nextMethodId,
                  }),
                });
              }

              if (isOutcomeStatus) {
                await api(interviewPath(interview.id) + "/feedback", {
                  method: "PUT",
                  body: JSON.stringify({
                    status,
                    feedback: feedback.trim(),
                  }),
                });
              }
            } else {
              const payload = {
                scheduledAt: `${data.get("date")}T${data.get("time")}:00`,
                interviewerId: isInterviewer
                  ? accountId
                  : data.get("interviewer"),
                methodId: data.get("method"),
              };
              await api(
                `admin/applications/${selected.applicationId}/interviews`,
                {
                  method: "POST",
                  body: JSON.stringify({
                    ...payload,
                    stageId: data.get("stage"),
                  }),
                },
              );
            }

            refresh();
            notify(
              interview
                ? "Đã cập nhật lịch và trạng thái phỏng vấn."
                : "Đã lưu lịch phỏng vấn.",
            );
            onClose();
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : "Không lưu được thông tin phỏng vấn.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">Lịch được lưu theo giờ Việt Nam (UTC+7).</p>

        {!interview && !application && (
          <>
            <label>
              Tìm hồ sơ
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  // setSelectedKey("");
                }}
                placeholder="Tên ứng viên hoặc vị trí"
              />
            </label>
            <label>
              Nhóm hồ sơ
              <select
                value={allStatuses ? "ALL" : "SUBMITTED"}
                onChange={(e) => {
                  setAllStatuses(e.target.value === "ALL");
                  setSelectedKey("");
                }}
              >
                <option value="SUBMITTED">Hồ sơ đang ứng tuyển</option>
                <option value="ALL">Tất cả</option>
              </select>
            </label>
            <LoadState
              loading={source.loading}
              error={source.error}
              reload={source.reload}
            />
            {source.data && (
              <>
                <label>
                  Hồ sơ ứng tuyển
                  <select
                    required
                    value={
                      selected
                        ? `${selected.candidateId}_${selected.jobId}`
                        : ""
                    }
                    onChange={(e) => {
                      setSelectedKey(e.target.value);
                      setSelectedStageId("");
                    }}
                  >
                    {!rows.length && (
                      <option value="">Không có hồ sơ phù hợp</option>
                    )}
                    {rows.map((a) => (
                      <option
                        key={`${a.candidateId}_${a.jobId}`}
                        value={`${a.candidateId}_${a.jobId}`}
                      >
                        {a.candidate.name || "Chưa có tên"} · {a.job.title}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </>
        )}

        {(interview || application) && (
          <p>
            <strong>{(interview || application)!.candidate.name}</strong> · {(interview || application)!.job.title}
          </p>
        )}

        <LoadState
          loading={lookups.loading}
          error={lookups.error}
          reload={lookups.reload}
        />

        {lookups.data && (
          <>
            <label>
              Vòng phỏng vấn
              <select
                name="stage"
                required
                disabled={!!interview}
                value={stageId}
                onChange={(e) => setSelectedStageId(e.target.value)}
              >
                <option value="" disabled>
                  Chọn vòng phỏng vấn
                </option>
                {stages
                  .filter((s) => s.order !== null && s.order >= currentOrder)
                  .map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </label>

            <div className="form-grid">
              <label>
                Ngày
                <input
                  name="date"
                  type="date"
                  required
                  disabled={alreadyCompleted}
                  min={alreadyCompleted ? undefined : today()}
                  defaultValue={current?.scheduledAt?.slice(0, 10) || today()}
                />
              </label>
              <label>
                Giờ bắt đầu
                <input
                  name="time"
                  type="time"
                  required
                  disabled={alreadyCompleted}
                  defaultValue={current?.scheduledAt?.slice(11, 16) || "09:00"}
                />
              </label>
            </div>

            <label>
              Người phỏng vấn
              <select
                name="interviewer"
                required
                disabled={isInterviewer || alreadyCompleted}
                defaultValue={
                  current?.interviewer?.id || (isInterviewer ? accountId : "")
                }
              >
                <option value="" disabled>
                  Chọn người phỏng vấn
                </option>
                {lookups.data.interviewers.map((i) => (
                  <option value={i.id} key={i.id}>
                    {i.email}
                  </option>
                ))}
              </select>
              {!lookups.data.interviewers.length && (
                <small className="muted">
                  {stageId
                    ? "Không có người phỏng vấn phù hợp với vòng và phòng ban này."
                    : "Chọn hồ sơ và vòng phỏng vấn trước."}
                </small>
              )}
            </label>

            <label>
              Hình thức
              <select
                name="method"
                required
                disabled={alreadyCompleted}
                defaultValue={current?.method?.id || ""}
              >
                <option value="" disabled>
                  Chọn hình thức
                </option>
                {lookups.data.methods.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            {interview && (
              <label>
                Trạng thái
                <select
                  name="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InterviewStatus)}
                >
                  {!alreadyCompleted && (
                    <option value="SCHEDULED">Chờ phỏng vấn</option>
                  )}
                  <option value="COMPLETED">Đã hoàn tất</option>
                  <option value="REJECTED">Không đạt</option>
                </select>
              </label>
            )}

            {interview && isOutcomeStatus && (
              <label>
                Nhận xét sau phỏng vấn
                <textarea
                  name="feedback"
                  rows={3}
                  required
                  maxLength={255}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Nhập nhận xét đánh giá ứng viên (tối đa 255 ký tự)..."
                />
              </label>
            )}

            {!stages.length && (
              <Empty>Chưa có danh mục vòng phỏng vấn trong database.</Empty>
            )}
          </>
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
            onClick={onClose}
            disabled={busy}
          >
            Hủy
          </button>
          <button
            className="button primary"
            disabled={busy || !lookups.data || (!interview && !selected)}
          >
            {busy
              ? "Đang lưu…"
              : interview
                ? "Lưu thay đổi"
                : "Lưu lịch phỏng vấn"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

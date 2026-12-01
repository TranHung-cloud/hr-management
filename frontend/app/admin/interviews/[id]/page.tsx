"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Pencil,
  Check,
  Mail,
  Phone,
} from "lucide-react";
import { api, useApi } from "@/hooks/use-api";
import { useRecruitment } from "@/components/recruitment/provider";
import {
  Avatar,
  Empty,
  LoadState,
  Status,
} from "@/components/recruitment/shared";
import { SalaryNegotiation } from "@/components/recruitment/salary-negotiation";
import { ApplicationDecision } from "@/components/recruitment/application-decision";
import { useSession } from "@/components/auth/session-provider";
import { StageTransition } from "@/components/recruitment/stage-transition";
import { ScheduleForm } from "@/components/recruitment/schedule-form";
import {
  applicationLabels,
  dateLabel,
  detailHref,
  interviewPath,
  timeLabel,
} from "@/lib/recruitment";
import { canRecordFeedback, feedbackOpensAt } from "@/lib/feedback-timing";
import type { Detail, Interview, Lookups } from "@/types/api";

export default function InterviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const parts = id.split("_");
  const valid = (parts.length === 1 || parts.length === 2) && parts.every(p => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p));
  const path = !valid ? null : parts.length === 1 ? `admin/applications/${parts[0]}` : `admin/interviews/${parts.join("/")}`;
  const result = useApi<Detail>(path);
  if (!valid) return <Empty>Đường dẫn hồ sơ không hợp lệ. <Link className="text-link" href="/admin/interviews">Về quy trình phỏng vấn</Link></Empty>;
  return <>
    <LoadState loading={result.loading} error={result.error} reload={result.reload} />
    {result.data && !result.data.application && <Empty>Không tải được đầy đủ hồ sơ. <button type="button" className="button secondary" onClick={result.reload}>Thử lại</button></Empty>}
    {result.data?.application && <DetailContent key={`${id}:${result.data.application.status}:${result.data.interview?.status}:${result.data.interview?.scheduledAt}:${result.data.interview?.feedback}`} detail={result.data} />}
  </>;
}
function DetailContent({ detail }: { detail: Detail }) {
  const a = detail.application;
  const i = detail.interview;
  const router = useRouter();
  const { refresh, notify, canManage, isRecruiter, accountId } = useRecruitment();
  const [transition, setTransition] = useState<string | null>(null);
  const [schedule, setSchedule] = useState(false);
  const [tab, setTab] = useState("feedback");
  const [feedback, setFeedback] = useState(i?.feedback || "");
  const [status, setStatus] = useState(
    i?.status === "REJECTED" ? "REJECTED" : "COMPLETED",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lookups = useApi<Lookups>("admin/lookups");
  const { user } = useSession();
  const canEditFeedback =
    user?.roles.includes("HR_MANAGER") || i?.interviewer?.id === accountId;
  const closed =
    a.status === "ACCEPTED" || a.status === "REJECTED";
  const [feedbackNow, setFeedbackNow] = useState(() => Date.now());
  const feedbackStart = feedbackOpensAt(i?.scheduledAt ?? null);
  const feedbackOpen = canRecordFeedback(i?.scheduledAt ?? null, feedbackNow);
  useEffect(() => {
    if (closed || feedbackStart === null || feedbackNow >= feedbackStart)
      return;
    const delay = Math.min(
      2147483647,
      Math.max(0, feedbackStart - Date.now() + 50),
    );
    const timer = setTimeout(() => setFeedbackNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [closed, feedbackStart, feedbackNow]);
  const canSchedule =
    (canManage || isRecruiter) && !closed && (!i || i.status === "SCHEDULED" || i.status === "UNSCHEDULED");
  async function changeStage(stageId: string, confirmed = false) {
    if (!stageId || busy) return;
    if (!confirmed) {
      setTransition(stageId);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await api<Interview>(
        `admin/applications/${a.applicationId}/stages`,
        { method: "POST", body: JSON.stringify({ stageId }) },
      );
      setTransition(null);
      refresh();
      notify("Đã chuyển vòng.");
      router.push(detailHref(updated.id));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Không thể chuyển ứng viên sang vòng tiếp theo.",
      );
      throw e;
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link href="/admin/interviews" className="back-link">
        <ArrowLeft size={15} />
        Quay lại quy trình phỏng vấn
      </Link>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {i?.stage.name || "Chưa có buổi phỏng vấn"} / {a.job.title}
          </div>
          <h1>
            Hồ sơ ứng tuyển<span className="heading-dot">.</span>
          </h1>
          <p>{applicationLabels[a.status]}</p>
        </div>
        {canSchedule && (
          <button
            className="button secondary"
            onClick={() => setSchedule(true)}
          >
            <Pencil size={15} />
            {i?.scheduledAt ? "Điều chỉnh lịch" : "Lên lịch phỏng vấn"}
          </button>
        )}
      </div>
      {i && lookups.data && (
        <div className="stage-stepper">
          {lookups.data.stages.map((s, n) => (
            <div key={s.id} className={s.id === i.stage.id ? "current" : ""}>
              <span>{n + 1}</span>
              <strong>{s.name}</strong>
            </div>
          ))}
        </div>
      )}
      {error && (
        <div className="api-error" role="alert">
          {error}
        </div>
      )}
      <div className="detail-grid">
        <aside className="panel profile-panel">
          <div className="profile-header">
            <Avatar name={a.candidate.name || "?"} large index={2} />
            <h2>{a.candidate.name || "Chưa có tên"}</h2>
            <p>{a.job.title}</p>
            {i ? <Status status={i.status} /> : <span className="status">{applicationLabels[a.status]}</span>}
          </div>
          <div className="profile-section">
            <h3>Thông tin liên hệ</h3>
            {a.candidate.email ? (
              <a href={`mailto:${a.candidate.email}`}>
                <Mail size={15} />
                {a.candidate.email}
              </a>
            ) : (
              <p className="muted">Chưa có email</p>
            )}
            {a.candidate.phone && (
              <a href={`tel:${a.candidate.phone.replaceAll(" ", "")}`}>
                <Phone size={15} />
                {a.candidate.phone}
              </a>
            )}
          </div>
          <div className="profile-section">
            <h3>Hồ sơ ứng tuyển</h3>
            <div className="profile-fact">
              <span>
                Kinh nghiệm
                <strong>
                  {a.candidate.experienceYears === null
                    ? "Chưa cung cấp"
                    : `${a.candidate.experienceYears} năm`}
                </strong>
              </span>
            </div>
            <div className="profile-fact">
              <span>
                Trình độ<strong>{a.candidate.degree || "Chưa cung cấp"}</strong>
              </span>
            </div>
            <div className="profile-fact">
              <span>
                Phòng ban<strong>{a.job.department || "Chưa phân công"}</strong>
              </span>
            </div>
            <div className="profile-fact">
              <span>
                Chuyên ngành
                <strong>{a.candidate.major || "Chưa cung cấp"}</strong>
              </span>
            </div>
          </div>
          <div className="profile-section">
            <h3>Kỹ năng</h3>
            <div className="skills">
              {a.candidate.skills.map((s) => (
                <span key={s}>{s}</span>
              ))}
              {!a.candidate.skills.length && <span>Chưa cung cấp</span>}
            </div>
          </div>
        </aside>
        <div className="detail-main">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Thông tin buổi phỏng vấn</h2>
                <p>
                  {i?.stage.name || "Chưa có buổi phỏng vấn"} · {a.job.title}
                </p>
              </div>
            </div>
            {i ? <div className="meeting-facts">
              <div>
                <CalendarDays size={19} />
                <span>
                  Ngày phỏng vấn<strong>{dateLabel(i.scheduledAt)}</strong>
                </span>
              </div>
              <div>
                <Clock3 size={19} />
                <span>
                  Giờ bắt đầu (UTC+7)<strong>{timeLabel(i.scheduledAt)}</strong>
                </span>
              </div>
              <div>
                <span>
                  Hình thức<strong>{i.method?.name || "Chưa chọn"}</strong>
                </span>
              </div>
              <div>
                <span>
                  Người phỏng vấn
                  <strong>{i.interviewer?.name || "Chưa phân công"}</strong>
                </span>
              </div>
            </div> : <Empty>Chưa có buổi phỏng vấn.</Empty>}
          </section>
          {(canManage || isRecruiter) && (
            <SalaryNegotiation applicationId={a.applicationId} />
          )}
          <section className="panel">
            <div className="detail-tabs">
              <button
                className={tab === "feedback" ? "selected" : ""}
                onClick={() => setTab("feedback")}
              >
                Đánh giá & nhận xét
              </button>
              <button
                className={tab === "rounds" ? "selected" : ""}
                onClick={() => setTab("rounds")}
              >
                Các vòng phỏng vấn
              </button>
            </div>
            {tab === "feedback" ? (i ? (
              <form
                className="feedback-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busy || closed || !canEditFeedback) return;
                  if (!feedbackOpen) {
                    setError(
                      "Chỉ được ghi nhận kết quả từ giờ hẹn trở đi (UTC+7).",
                    );
                    return;
                  }
                  setBusy(true);
                  setError("");
                  try {
                    await api(interviewPath(i.id) + "/feedback", {
                      method: "PUT",
                      body: JSON.stringify({ status, feedback }),
                    });
                    refresh();
                    notify("Đã lưu kết quả phỏng vấn.");
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Không lưu được đánh giá.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <h2>Nhận xét sau phỏng vấn</h2>
                <label>
                  Nhận xét
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={6}
                    disabled={closed || !canEditFeedback}
                    required
                    maxLength={10000}
                  />
                </label>
                <fieldset
                  className="result-options"
                  disabled={closed || !canEditFeedback || !feedbackOpen}
                >
                  <legend>Kết quả buổi phỏng vấn</legend>
                  {[
                    { id: "COMPLETED", label: "Đã hoàn tất" },
                    { id: "REJECTED", label: "Không đạt" },
                  ].map((s) => (
                    <label
                      key={s.id}
                      className={status === s.id ? "checked" : ""}
                    >
                      <input
                        type="radio"
                        name="result"
                        value={s.id}
                        checked={status === s.id}
                        onChange={() => setStatus(s.id)}
                      />
                      {s.label}
                    </label>
                  ))}
                </fieldset>
                <div className="feedback-actions">
                  <span>
                    {!i.scheduledAt
                      ? "Cần lên lịch trước khi ghi nhận kết quả."
                      : !feedbackOpen
                        ? "Chỉ ghi nhận kết quả từ giờ hẹn trở đi (UTC+7)."
                        : "Tối đa 10.000 ký tự."}
                  </span>
                  <button
                    className="button primary"
                    disabled={
                      busy || closed || !feedbackOpen || !canEditFeedback
                    }
                  >
                    <Check size={16} />
                    {busy ? "Đang lưu…" : "Lưu đánh giá"}
                  </button>
                </div>
              </form>
            ) : <Empty>Chưa có buổi phỏng vấn để ghi nhận đánh giá.</Empty>) : (
              <div className="history-list">
                {!detail.rounds.length && <Empty>Chưa có buổi phỏng vấn.</Empty>}
                {detail.rounds.map((r) => (
                  <Link
                    href={detailHref(r.id)}
                    className="history-item"
                    key={detailHref(r.id)}
                  >
                    <span className="history-dot" />
                    <div>
                      <strong>{r.stage.name}</strong>
                      <small>
                        {dateLabel(r.scheduledAt)} · {timeLabel(r.scheduledAt)}
                      </small>
                      <p>{r.feedback || "Chưa có nhận xét"}</p>
                      <Status status={r.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
          {/* <section className="next-step">
            <div>
              <h3>Chuyển vòng phỏng vấn</h3>
              <p>Các vòng trước được giữ lại.</p>
            </div>
            <select
              aria-label="Chuyển vòng phỏng vấn"
              value=""
              disabled={busy || closed || !canManage}
              onChange={(e) => void changeStage(e.target.value)}
            >
              <option value="">Chọn vòng tiếp theo</option>
              {lookups.data?.stages
                .filter(
                  (s) =>
                    s.order !== null &&
                    s.order >
                      Math.max(
                        ...detail.rounds
                          .filter((r) =>
                            lookups.data?.stages.some(
                              (s) => s.id === r.stage.id,
                            ),
                          )
                          .map((r) => r.stage.order ?? -Infinity),
                      ),
                )
                .map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </section> */}
          <ApplicationDecision
            applicationId={a.applicationId}
            status={a.status}
          />
          <LoadState
            loading={lookups.loading}
            error={lookups.error}
            reload={lookups.reload}
          />
        </div>
      </div>
      {transition && (
        <StageTransition
          applicationId={a.applicationId}
          stageId={transition}
          stageName={
            lookups.data?.stages.find((s) => s.id === transition)?.name ||
            "vòng đã chọn"
          }
          onClose={() => setTransition(null)}
          onConfirm={() => changeStage(transition, true)}
        />
      )}
      {schedule && (
        <ScheduleForm interview={i || undefined} application={a} onClose={() => setSchedule(false)} />
      )}
    </>
  );
}

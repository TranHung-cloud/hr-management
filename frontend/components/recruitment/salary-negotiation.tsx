"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { api, useApi } from "@/hooks/use-api";
import { useRecruitment } from "@/components/recruitment/provider";
import { LoadState } from "@/components/recruitment/shared";
import type { ApplicationStatus } from "@/types/api";

interface SalaryView {
  applicationId: string;
  expectedSalary: number | null;
  proposedSalary: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  applicationStatus: ApplicationStatus;
}
const money = (value: number | null) =>
  value == null || value <= 0
    ? "Chưa cung cấp"
    : new Intl.NumberFormat("vi-VN").format(value) + " VNĐ";

export function SalaryNegotiation({
  applicationId,
  compact = false,
  onReady,
  onSaved,
  disabled = false,
}: {
  applicationId: string;
  compact?: boolean;
  onReady?: (value: number | null) => void;
  onSaved?: () => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const helpId = `${inputId}-help`;
  const endpoint = `admin/applications/${applicationId}/salary`;
  const result = useApi<SalaryView>(endpoint);
  const { refresh, notify } = useRecruitment();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const data = result.data;
  useEffect(() => {
    onReady?.(data?.proposedSalary ?? null);
  }, [data, onReady]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || disabled) return;
    const fields = new FormData(event.currentTarget);
    const proposedSalary = Number(fields.get("proposedSalary"));
    if (
      !Number.isSafeInteger(proposedSalary) ||
      proposedSalary <= 0 ||
      proposedSalary > 2147483647
    ) {
      setError("Nhập mức lương nguyên dương hợp lệ bằng VNĐ.");
      return;
    }
    pending.current = true;
    onReady?.(null);
    setBusy(true);
    setError("");
    try {
      await api(endpoint, {
        method: "PUT",
        body: JSON.stringify({ proposedSalary }),
      });
      if (compact) {
        result.reload();
        onSaved?.();
      } else refresh();
      notify("Đã lưu lương đề xuất.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa lưu được lương đề xuất.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const range = data
    ? data.salaryMin != null && data.salaryMax != null
      ? money(data.salaryMin) + " – " + money(data.salaryMax)
      : data.salaryMin != null
        ? "Từ " + money(data.salaryMin)
        : data.salaryMax != null
          ? "Đến " + money(data.salaryMax)
          : "Thỏa thuận"
    : "";
  const closed = data?.applicationStatus !== "SUBMITTED";
  const hired = data?.applicationStatus === "ACCEPTED";

  return (
    <section
      className={
        compact
          ? "salary-negotiation salary-compact"
          : "panel salary-negotiation"
      }
    >
      <div className={compact ? "salary-heading" : "panel-heading salary-heading"}>
        <div>
          <h2>
            {hired
              ? "Lương đã thống nhất"
              : compact
                ? "Xác nhận mức lương tuyển dụng"
                : "Thương lượng lương"}
          </h2>
        </div>
        <span className="salary-unit">Gross · VNĐ/tháng</span>
      </div>
      <LoadState
        loading={result.loading}
        error={result.error}
        reload={result.reload}
      />
      {data && (
        <div className="salary-body">
          <dl className="salary-facts">
            <div>
              <dt>Khung lương tin tuyển dụng</dt>
              <dd className="salary-range">
                {data.salaryMin != null && data.salaryMax != null ? (
                  <>
                    <span>{money(data.salaryMin)} –</span>
                    <span>{money(data.salaryMax)}</span>
                  </>
                ) : (
                  range
                )}
              </dd>
            </div>
            <div>
              <dt>Lương ứng viên mong muốn</dt>
              <dd>{money(data.expectedSalary)}</dd>
            </div>
            <div>
              <dt>{hired ? "Lương đã thống nhất" : "Lương công ty đề xuất"}</dt>
              <dd
                className={
                  data.proposedSalary != null && data.proposedSalary > 0
                    ? "salary-value-proposal"
                    : "salary-unset"
                }
              >
                {data.proposedSalary != null && data.proposedSalary > 0
                  ? money(data.proposedSalary)
                  : "Chưa đề xuất"}
              </dd>
            </div>
          </dl>
          {!closed && (
            <p className="salary-help" id={helpId}>
              {compact
                ? "Lưu mức lương hai bên đã đồng ý trước khi xác nhận tuyển."
                : "Cập nhật mức công ty đề xuất trong lúc thương lượng. Trước khi bấm Tuyển, hãy lưu mức lương cuối cùng hai bên đã đồng ý."}
            </p>
          )}
          {closed ? (
            <p className="muted">
              {hired
                ? "Đây là mức lương hai bên đã thống nhất khi chốt tuyển. Hồ sơ đã khóa."
                : "Hồ sơ đã từ chối. Mức đề xuất được giữ lại để tham khảo và không phải lương đã thống nhất."}
            </p>
          ) : (
            <form
              className="salary-form"
              onSubmit={save}
              key={data.proposedSalary ?? "empty"}
            >
              <label htmlFor={inputId}>
                Lương công ty đề xuất (VNĐ/tháng)
              </label>
              <div className="salary-controls">
                <div className="salary-input-wrap">
                  <input
                    id={inputId}
                    type="number"
                    name="proposedSalary"
                    inputMode="numeric"
                    placeholder="Nhập mức lương"
                    aria-describedby={helpId}
                    min={1}
                    max={2147483647}
                    step={1}
                    defaultValue={data.proposedSalary ?? ""}
                    required
                    onChange={() => onReady?.(null)}
                    disabled={busy || disabled}
                  />
                  <span aria-hidden="true">VNĐ</span>
                </div>
                <button
                  type="submit"
                  className="button secondary"
                  disabled={busy || disabled}
                >
                  {busy ? "Đang lưu…" : "Lưu lương đề xuất"}
                </button>
              </div>
            </form>
          )}
          {data.proposedSalary != null &&
            ((data.salaryMin != null && data.proposedSalary < data.salaryMin) ||
              (data.salaryMax != null &&
                data.proposedSalary > data.salaryMax)) && (
              <p className="salary-warning">
                Mức đề xuất nằm ngoài khung lương của tin tuyển dụng. Hãy kiểm
                tra lại ngân sách đã thống nhất.
              </p>
            )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

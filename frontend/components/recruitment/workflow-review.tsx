"use client";
import { useEffect } from "react";
import { useApi } from "@/hooks/use-api";
import { LoadState } from "@/components/recruitment/shared";
import { workflowWarnings, type WorkflowPreview } from "@/lib/workflow-review";

export function WorkflowReview({
  applicationId,
  targetStageId,
  onReady,
}: {
  applicationId: string;
  targetStageId?: string;
  onReady: (ready: boolean) => void;
}) {
  const result = useApi<WorkflowPreview>(
    `admin/applications/${applicationId}/workflow`,
  );
  useEffect(() => {
    onReady(!!result.data);
  }, [result.data, onReady]);
  const warnings = result.data
    ? workflowWarnings(result.data, targetStageId)
    : [];
  return (
    <section
      className="workflow-review"
      aria-label="Kiểm tra quy trình phỏng vấn"
    >
      <LoadState
        loading={result.loading}
        error={result.error}
        reload={result.reload}
      />
      {result.data &&
        (warnings.length ? (
          <div className="workflow-notice" role="note">
            <h3>
              Cần kiểm tra trước khi{" "}
              {targetStageId ? "chuyển ứng viên sang vòng tiếp theo" : "chốt kết quả tuyển dụng"}
            </h3>
            <ul>
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <p>
              Bạn có thể quay lại xử lý các điểm trên trước khi xác nhận tiếp
              tục.
            </p>
          </div>
        ) : (
          <p className="muted">
            {targetStageId
              ? "Không có cảnh báo về các vòng trước hoặc vòng bị bỏ qua."
              : "Các buổi đã ghi nhận đều có kết quả và nhận xét. Hãy đối chiếu đánh giá trước khi chốt kết quả tuyển dụng."}
          </p>
        ))}
    </section>
  );
}

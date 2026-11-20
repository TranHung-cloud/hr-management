import type { Interview, Stage, ApplicationStatus } from "../types/api";

export interface WorkflowPreview {
  applicationStatus: ApplicationStatus;
  rounds: Interview[];
  stages: Stage[];
}

// These are review prompts, not a pass/fail policy or permission to bypass the server.
export function workflowWarnings(preview: WorkflowPreview, targetStageId?: string): string[] {
  const warnings: string[] = [];
  const rounds = preview.rounds;
  if (targetStageId && rounds.some(r => r.stage.id === targetStageId)) return warnings;
  if (!targetStageId && !rounds.length) warnings.push("Chưa có buổi phỏng vấn nào được ghi nhận cho hồ sơ này.");
  const pending = rounds.filter(r => r.status === "SCHEDULED" || r.status === "UNSCHEDULED");
  if (pending.length) warnings.push("Các vòng chưa hoàn tất: " + pending.map(r => r.stage.name || "Chưa đặt tên").join(", ") + ".");
  const rejected = rounds.filter(r => r.status === "REJECTED");
  if (rejected.length) warnings.push("Có kết quả Không đạt tại vòng: " + rejected.map(r => r.stage.name || "Chưa đặt tên").join(", ") + ".");
  const missing = rounds.filter(r => (r.status === "COMPLETED" || r.status === "REJECTED") && !r.feedback?.trim());
  if (missing.length) warnings.push("Các vòng chưa có nhận xét: " + missing.map(r => r.stage.name || "Chưa đặt tên").join(", ") + ".");
  if (targetStageId) {
    const target = preview.stages.find(s => s.id === targetStageId);
    const currentOrder = Math.max(-Infinity, ...rounds.map(r => r.stage.order ?? -Infinity));
    if (target?.order != null) {
      const skipped = preview.stages.filter(s => s.order != null && s.order > currentOrder && s.order < target.order!);
      if (skipped.length) warnings.push("Thao tác này sẽ bỏ qua vòng: " + skipped.map(s => s.name || "Chưa đặt tên").join(", ") + ".");
    }
  }
  return warnings;
}

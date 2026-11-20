import type { Application, ApplicationStatus, Stage } from "../types/api";

export interface PipelineColumn { id: string; name: string; result?: ApplicationStatus }
export function pipelineColumns(stages: Stage[]): PipelineColumn[] {
  return [{id:"",name:"Chưa vào vòng"}, ...stages.map(stage => ({...stage, name: stage.name ?? "Chưa đặt tên"})),
    {id:"result:ACCEPTED",name:"Đã tuyển",result:"ACCEPTED"},
    {id:"result:REJECTED",name:"Từ chối",result:"REJECTED"}];
}
export function inPipelineColumn(application: Application, column: PipelineColumn) {
  if (column.result) return application.status === column.result;
  return application.status === "SUBMITTED" && (application.currentInterview?.stage.id || "") === column.id;
}

"use client";
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { Empty } from "@/components/recruitment/shared";
import { candidateCvSource } from "@/lib/candidate-cv";

export function CandidateCvViewer({ candidateId, storedPath }: { candidateId: string; storedPath: string | null }) {
  const [retry, setRetry] = useState(0);
  const source = candidateCvSource(candidateId, storedPath);
  const key = `${source}:${retry}`;
  const [state, setState] = useState<{key: string; url?: string; error?: string}>({key:""});
  const current = state.key === key ? state : undefined;
  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void (async () => {
      try {
        const response = await fetch(source, {cache:"no-store",signal:controller.signal});
        if (!response.ok) {
          const problem = await response.json().catch(() => ({}));
          throw new Error(problem.detail || problem.message || (response.status === 404 ? "Không tìm thấy file CV đã lưu. Vui lòng cập nhật lại CV." : "Không tải được CV."));
        }
        const bytes = await response.arrayBuffer();
        if (!response.headers.get("content-type")?.toLowerCase().includes("application/pdf")
            || new TextDecoder().decode(bytes.slice(0,5)) !== "%PDF-")
          throw new Error("File trả về không phải CV PDF hợp lệ.");
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(new Blob([bytes], {type:"application/pdf"}));
        setState({key,url:objectUrl});
      } catch (e) {
        if (!controller.signal.aborted) setState({key,error:e instanceof Error ? e.message : "Không tải được CV."});
      }
    })();
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [source, key]);

  return <section className="panel candidate-document" aria-label="CV ứng viên">
    <div className="panel-heading"><div><h2>CV ứng viên</h2><p>CV dùng chung trong hồ sơ cá nhân.</p></div>
      {current?.url && <a className="button secondary" href={current.url} target="_blank" rel="noreferrer"><FileText size={15} />Mở CV</a>}
    </div>
    {!source ? <Empty>Ứng viên chưa tải CV.</Empty> : current?.error ? <div className="api-error" role="alert"><p>{current.error}</p><button type="button" className="button secondary" onClick={() => setRetry(n => n + 1)}>Thử lại</button></div>
      : current?.url ? <iframe title="CV ứng viên" src={current.url} style={{display:"block",width:"100%",height:560,border:0,background:"#f4f3ef"}} /> : <div className="empty-state" role="status">Đang tải CV…</div>}
  </section>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, FileText, RefreshCw, Search, X } from "lucide-react";
import { useCandidates } from "@/hooks/use-candidates";
import type { CandidateDetail } from "@/types/candidate";
import { api } from "@/hooks/use-api";
import { useDegreeType } from "@/hooks/use-degree-type";
import { AccountAvatar } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Pagination } from "@/components/pagination";
import { formatPhone } from "@/lib/formatPhone";

const dateLabel = (value: string | null | undefined) => value
  ? new Date(value).toLocaleDateString("vi-VN")
  : "Chưa cập nhật";

export default function CandidatesPage() {
  const [keyword, setKeyword] = useState("");
  const [dtId, setDtId] = useState("");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const requestId = useRef(0);
  const pageSize = 10;
  const degrees = useDegreeType();
  const candidates = useCandidates({ keyword, dtId, page, size: pageSize });

  useEffect(() => {
    if (!detail && !detailLoading && !detailError) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDetail();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [detail, detailLoading, detailError]);

  async function openCandidate(id: string) {
    const currentRequest = ++requestId.current;
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const candidateDetail = await api<CandidateDetail>(`admin/candidates/${id}`);
      if (requestId.current === currentRequest) setDetail(candidateDetail);
    } catch (error) {
      if (requestId.current === currentRequest) setDetailError((error as Error).message || "Không tải được thông tin ứng viên.");
    } finally {
      if (requestId.current === currentRequest) setDetailLoading(false);
    }
  }

  function closeDetail() {
    requestId.current += 1;
    setDetail(null);
    setDetailError("");
    setDetailLoading(false);
  }

  const cvUrl = (path: string) => /^https?:\/\//i.test(path) || path.startsWith("/") ? path : `/${path}`;
  const degreeBadgeColors = [
    { bg: "#fed7aa", text: "#9a3412" }, { bg: "#e0f2fe", text: "#0369a1" },
    { bg: "#dcfce7", text: "#15803d" }, { bg: "#ede9fe", text: "#6d28d9" },
    { bg: "#fce7f3", text: "#be185d" }, { bg: "#fef9c3", text: "#a16207" },
    { bg: "#cffafe", text: "#0e7490" }, { bg: "#f3e8ff", text: "#7e22ce" },
  ];
  const getDegreeBadgeColor = (name: string) => {
    const hash = Array.from(name).reduce((value, character) => (value * 31 + character.charCodeAt(0)) | 0, 0);
    return degreeBadgeColors[Math.abs(hash) % degreeBadgeColors.length];
  };

  return <div className="mx-auto w-full max-w-7xl space-y-4">
    <section className="overflow-hidden rounded-2xl border border-[#e8e1d7] bg-white shadow-xs">
      <header className="space-y-4 p-6 pb-5">
        <div><h1 className="text-lg font-bold text-neutral-900">Ứng viên</h1><p className="mt-0.5 text-xs text-neutral-500">Danh sách ứng viên và hồ sơ ứng tuyển</p></div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" /><input value={keyword} onChange={e => { setKeyword(e.target.value); setPage(0); }} placeholder="Tìm theo tên hoặc email..." className="w-full rounded-lg border border-[#dcded4] bg-[#fffefd] py-2 !pl-9 pr-3 text-xs outline-none focus:border-[#264e43] focus:ring-1 focus:ring-[#264e43]" /></div>
          <select value={dtId} onChange={e => { setDtId(e.target.value); setPage(0); }} className="w-full rounded-lg border border-[#dcded4] bg-white px-3 py-2 text-xs text-neutral-700 outline-none focus:border-[#264e43] sm:w-64">
            <option value="">Trình độ: Tất cả</option>{degrees.data?.map(degree => <option key={degree.dtId} value={degree.dtId}>{degree.dtName}</option>)}
          </select>
        </div>
      </header>
      {candidates.error && <div className="mx-6 mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"><span>{candidates.error}</span><button onClick={candidates.reload} className="inline-flex items-center gap-1 font-semibold"><RefreshCw size={12} /> Thử lại</button></div>}
      <div className="overflow-x-auto border-t border-[#e8e1d7]"><table className="w-full border-collapse text-left text-xs">
        <thead><tr className="select-none border-b border-[#e8e1d7] bg-[#f5ede1] font-semibold text-[#736e65]"><th className="px-6 py-3.5 !text-black">ỨNG VIÊN</th><th className="px-4 py-3.5 !text-black">NGÀY SINH</th><th className="px-4 py-3.5 !text-black">CHUYÊN NGÀNH</th><th className="px-4 py-3.5 !text-black">TRÌNH ĐỘ</th><th className="px-4 py-3.5 text-center !text-black">SỐ HỒ SƠ</th><th className="px-6 py-3.5 text-right !text-black">THAO TÁC</th></tr></thead>
        <tbody className="divide-y divide-[#f0ece5]">{candidates.loading && !candidates.data ? <tr><td colSpan={6} className="py-12 text-center text-neutral-400"><span className="inline-flex items-center gap-2"><RefreshCw size={16} className="animate-spin" />Đang tải danh sách ứng viên…</span></td></tr> : !candidates.data?.content.length ? <tr><td colSpan={6} className="py-12 text-center text-neutral-500">Không tìm thấy ứng viên phù hợp.</td></tr> : candidates.data.content.map(candidate => { const degreeColor = candidate.dtName ? getDegreeBadgeColor(candidate.dtName) : null; return <tr key={candidate.candId} className="transition-colors hover:bg-[#fbf9f6]"><td className="px-6 py-3.5"><div className="flex items-center gap-3"><AccountAvatar name={candidate.candName} size={38} /><div><div className="font-bold text-neutral-900">{candidate.candName || "Chưa cập nhật"}</div><div className="mt-0.5 text-[11px] text-neutral-500">{candidate.candEmail}</div></div></div></td><td className="px-4 py-3.5 text-neutral-600">{dateLabel(candidate.candDob)}</td><td className="px-4 py-3.5 text-neutral-700">{candidate.candMajor || "Chưa cập nhật"}</td><td className="px-4 py-3.5">{degreeColor ? <Badge bgColor={degreeColor.bg} color={degreeColor.text}>{candidate.dtName}</Badge> : <span className="text-neutral-500">Chưa cập nhật</span>}</td><td className="px-4 py-3.5 text-center"><Badge bgColor="#f3f4f6" color="#374151">{candidate.appCount}</Badge></td><td className="px-6 py-3.5 text-right"><button type="button" onClick={() => void openCandidate(candidate.candId)} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-semibold text-[#264e43] hover:bg-[#edf4f0]"><Eye size={14} /></button></td></tr>; })}</tbody>
      </table></div>
      <div className="bg-[#fffdfa] px-6 py-4"><Pagination page={page} total={candidates.data?.totalElements || 0} size={pageSize} onPage={setPage} itemName="ứng viên" /></div>
    </section>

    {(detail || detailLoading || detailError) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) closeDetail(); }}>
      <section role="dialog" aria-modal="true" aria-label="Chi tiết ứng viên" className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <header className="flex items-start justify-between border-b border-[#e8e1d7] p-5"><div><h2 className="text-base font-bold text-neutral-900">Chi tiết ứng viên</h2><p className="mt-1 text-xs text-neutral-500">Thông tin cá nhân, kỹ năng và CV</p></div><button onClick={closeDetail} aria-label="Đóng" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"><X size={18} /></button></header>
        {detailLoading ? <div className="p-12 text-center text-sm text-neutral-500"><RefreshCw size={18} className="mx-auto mb-2 animate-spin" />Đang tải thông tin…</div> : detailError ? <p className="p-8 text-sm text-red-700">{detailError}</p> : detail && <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[minmax(260px,0.7fr)_minmax(0,1.3fr)]">
          <div className="space-y-5"><div><h3 className="text-lg font-bold text-neutral-900">{detail.appName || "Chưa cập nhật"}</h3><p className="mt-1 text-sm text-neutral-500">{detail.appEmail}</p></div><div className="space-y-2 rounded-xl bg-[#faf8f4] p-4 text-sm"><p><b className="text-neutral-700">Điện thoại:</b> {detail.appPhone ? formatPhone(detail.appPhone) : "Chưa cập nhật"}</p><p><b className="text-neutral-700">Ngày sinh:</b> {dateLabel(detail.appDob)}</p><p><b className="text-neutral-700">Giới tính:</b> {detail.appIsMale == null ? "Chưa cập nhật" : detail.appIsMale ? "Nam" : "Nữ"}</p><p><b className="text-neutral-700">Trình độ:</b> {detail.appDegreeType || "Chưa cập nhật"}</p></div><div><h4 className="mb-2 text-sm font-semibold">Kỹ năng</h4><div className="flex flex-wrap gap-2">{detail.appSkills?.length ? detail.appSkills.map(skill => <span key={skill} className="rounded-full bg-[#edf4f0] px-2.5 py-1 text-xs text-[#264e43]">{skill}</span>) : <span className="text-xs text-neutral-500">Chưa cập nhật</span>}</div></div><div><h4 className="mb-2 text-sm font-semibold">Lịch sử ứng tuyển</h4>{detail.jobApplyList?.length ? <ul className="space-y-2">{detail.jobApplyList.map((application, index) => <li key={`${application.jobTitle}-${index}`} className="rounded-lg border border-[#eee9e1] p-3"><p className="text-sm font-medium">{application.jobTitle}</p><p className="mt-1 text-xs text-neutral-500">{dateLabel(application.applyDate)}</p></li>)}</ul> : <p className="text-xs text-neutral-500">Chưa có hồ sơ ứng tuyển.</p>}</div></div>
          <div className="flex min-h-[420px] flex-col overflow-hidden rounded-xl border border-[#e8e1d7]"><div className="flex items-center justify-between border-b border-[#e8e1d7] px-4 py-3"><span className="inline-flex items-center gap-2 text-sm font-semibold"><FileText size={16} /> CV ứng viên</span>{detail.candCvPath && <a href={cvUrl(detail.candCvPath)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#264e43] underline">Mở CV</a>}</div>{detail.candCvPath ? <iframe title={`CV của ${detail.appName}`} src={cvUrl(detail.candCvPath)} className="min-h-[420px] flex-1 bg-neutral-100" /> : <div className="grid flex-1 place-items-center text-sm text-neutral-500">Ứng viên chưa tải CV.</div>}</div>
        </div>}
      </section>
    </div>}
  </div>;
}

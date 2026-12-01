"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Pencil, Upload, X } from "lucide-react";
import { safeCandidateReturn } from "@/lib/auth-routing";
import { CareerErrorState } from "@/components/careers/shared";
import { useCareerQuery } from "@/hooks/use-career-query";

type Option = { id: string; name: string };
type Degree = { dtId: string; dtName: string };
type Profile = {
  accName: string;
  accEmail: string;
  accIsMale: boolean;
  accDob: string;
  accPhone: string;
  candExpYear: number | null;
  candCvPath: string | null;
  candMajor: string | null;
  candSkills: Option[];
  dt: Option | null;
};

const maxDobDate = (() => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 18);
  return date.toISOString().slice(0, 10);
})();

export default function ProfilePage() {
  const params = useSearchParams();
  const next = safeCandidateReturn(params.get("next"));
  const profile = useCareerQuery<Profile>("/api/backend/accounts");
  const skills = useCareerQuery<Option[]>("/api/backend/accounts/skills");
  const degrees = useCareerQuery<Degree[]>("/api/backend/degree-types");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [skillSearch, setSkillSearch] = useState("");
  const [skillDropOpen, setSkillDropOpen] = useState(false);
  const [previewCvUrl, setPreviewCvUrl] = useState<string | null>(null);
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  const cvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (params.get("password") === "1") setPasswordOpen(true);
  }, [params]);

  useEffect(() => {
    if (!editing || !profile.data) return;
    setSelectedSkillIds(profile.data.candSkills.map((skill) => skill.id));
    setPreviewCvUrl(null);
    setCvFileName(null);
  }, [editing, profile.data]);

  useEffect(
    () => () => {
      if (previewCvUrl) URL.revokeObjectURL(previewCvUrl);
    },
    [previewCvUrl],
  );

  const filteredSkills = useMemo(
    () =>
      skills.data?.filter(
        (skill) =>
          skill.name.toLowerCase().includes(skillSearch.toLowerCase()) &&
          !selectedSkillIds.includes(skill.id),
      ) ?? [],
    [skills.data, skillSearch, selectedSkillIds],
  );

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    const form = event.currentTarget;
    const data = new FormData(form);
    const phone = String(data.get("accPhone") || "");
    const dob = String(data.get("accDob") || "");
    if (!/^\d{10}$/.test(phone)) {
      setError("Số điện thoại phải có đúng 10 chữ số.");
      setBusy(false);
      return;
    }
    if (
      !dob ||
      new Date(`${dob}T00:00:00`) > new Date(`${maxDobDate}T00:00:00`)
    ) {
      setError("Bạn phải đủ 18 tuổi.");
      setBusy(false);
      return;
    }
    selectedSkillIds.forEach((id) => data.append("skillIds", id));
    try {
      const response = await fetch("/api/backend/accounts/update-candidate", {
        method: "PUT",
        body: data,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(
          result.detail || result.message || `Lỗi HTTP ${response.status}`,
        );
      }
      profile.reload();
      setSaved(true);
      setEditing(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không cập nhật được hồ sơ.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const newPassword = String(data.get("newPassword") || "");
    if (newPassword !== data.get("confirmPassword")) {
      setError("Hai lần nhập mật khẩu mới chưa khớp.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await fetch("/api/backend/accounts/change-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword: data.get("oldPassword"),
          newPassword,
        }),
      }).then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(
            result.detail || result.message || "Không đổi được mật khẩu.",
          );
        }
      });
      form.reset();
      setPasswordOpen(false);
      setSaved(true);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không đổi được mật khẩu.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (profile.loading)
    return (
      <div className="career-container">
        <p className="career-loading">Đang tải hồ sơ…</p>
      </div>
    );
  if (profile.error || !profile.data) {
    return (
      <div className="career-container career-profile">
        <CareerErrorState
          message={profile.error || "Không tải được hồ sơ."}
          retry={profile.reload}
        />
      </div>
    );
  }

  const p = profile.data;
  const cvSrc = previewCvUrl || p.candCvPath;
  return (
    <div className="career-container career-profile">
      <div className="career-page-intro">
        <p className="career-context">Tài khoản ứng viên</p>
        <h1>Hồ sơ của tôi</h1>
      </div>

      {saved && (
        <p className="career-success" role="status">
          <Check size={16} /> Đã cập nhật hồ sơ.
        </p>
      )}
      <div className="career-profile-toolbar">
        {editing ? (
          <button
            type="button"
            className="career-text-link"
            onClick={() => {
              setEditing(false);
              setError("");
            }}
          >
            <X size={16} /> Hủy chỉnh sửa
          </button>
        ) : (
          <button
            type="button"
            className="career-button"
            onClick={() => {
              setSaved(false);
              setEditing(true);
            }}
          >
            <Pencil size={16} /> Sửa hồ sơ
          </button>
        )}
      </div>

      {!editing ? (
        <div className="career-profile-layout">
          <section className="career-block">
            <h2>Thông tin cơ bản</h2>
            <h3 className="career-profile-name">
              {p.accName || "Chưa cập nhật tên"}
            </h3>
            <dl className="career-facts">
              <Fact label="Email" value={p.accEmail} />
              <Fact label="Số điện thoại" value={p.accPhone} />
              <Fact
                label="Ngày sinh"
                value={
                  p.accDob
                    ? new Date(`${p.accDob}T00:00:00`).toLocaleDateString(
                        "vi-VN",
                      )
                    : null
                }
              />
              <Fact label="Giới tính" value={p.accIsMale ? "Nam" : "Nữ"} />
            </dl>
          </section>
          <section className="career-block career-cv-panel">
            <h2>CV</h2>
            <div className="career-current-cv">
              <FileText size={29} />
              <span>
                <strong>
                  {profile.data.hasCv
                    ? profile.data.cvName
                    : "Chưa có CV đã tải lên"}
                </strong>
                <small>
                  {profile.data.hasCv
                    ? "Sẵn sàng dùng để ứng tuyển"
                    : "Tải PDF để hoàn thiện hồ sơ ứng tuyển"}
                </small>
              </span>
              {profile.data.hasCv && (
                <a
                  download="CV.pdf"
                  href="/api/candidate/profile/cv"
                  className="career-text-link"
                >
                  <Download size={16} />
                  Tải CV
                </a>
              )}
            </div>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                setError("");
                setSaved(false);
                const file = data.get("cv");
                if (
                  !(file instanceof File) ||
                  !file.size ||
                  !file.name.toLowerCase().endsWith(".pdf")
                ) {
                  setError("Vui lòng chọn CV PDF.");
                  return;
                }
                if (file.size > 5 * 1024 * 1024) {
                  setError("CV tối đa 5 MB.");
                  return;
                }
                setBusy(true);
                try {
                  await careerRequest("/api/candidate/profile/cv", {
                    method: "PUT",
                    body: data,
                  });
                  setSaved(true);
                  form.reset();
                  profile.reload();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Chưa lưu được CV.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                {profile.data.hasCv ? "Thay CV mới" : "Tải CV lên"}
                <input
                  type="file"
                  name="cv"
                  accept="application/pdf,.pdf"
                  required
                />
              </label>
              <p className="career-muted">File PDF, tối đa 5 MB.</p>

              {error && (
                <p className="career-error" role="alert">
                  {error}
                </p>
              )}
              {saved && (
                <p className="career-success" role="status">
                  Đã cập nhật CV chung.
                </p>
              )}
              <button className="career-button" disabled={busy}>
                <Upload size={16} />
                {busy ? "Đang lưu CV…" : "Lưu CV"}
              </button>
            </form>
          </section>
        </div>
      ) : (
        <form className="career-profile-edit" onSubmit={saveProfile}>
          <section className="career-block">
            <h2>Thông tin cá nhân</h2>
            <div className="career-edit-grid">
              <label>
                Họ và tên
                <input name="accName" defaultValue={p.accName} required />
              </label>
              <label>
                Email
                <input
                  name="accEmail"
                  type="email"
                  defaultValue={p.accEmail}
                  required
                />
              </label>
              <label>
                Số điện thoại
                <input
                  name="accPhone"
                  defaultValue={p.accPhone}
                  required
                  pattern="\d{10}"
                  maxLength={10}
                />
              </label>
              <label>
                Ngày sinh
                <input
                  name="accDob"
                  type="date"
                  defaultValue={p.accDob}
                  required
                  max={maxDobDate}
                />
              </label>
              <label>
                Giới tính
                <select name="accIsMale" defaultValue={String(p.accIsMale)}>
                  <option value="true">Nam</option>
                  <option value="false">Nữ</option>
                </select>
              </label>
            </div>
          </section>

          <section className="career-block">
            <h2>Hồ sơ ứng tuyển</h2>
            <div className="career-edit-grid">
              <label>
                Số năm kinh nghiệm
                <input
                  name="candExpYear"
                  type="number"
                  min="0"
                  defaultValue={p.candExpYear ?? 0}
                  required
                />
              </label>
              <label>
                Chuyên ngành
                <input name="candMajor" defaultValue={p.candMajor || ""} />
              </label>
              <label>
                Trình độ
                <select name="dtId" defaultValue={p.dt?.id || ""}>
                  <option value="">Chọn trình độ</option>
                  {degrees.data?.map((degree: Degree) => (
                    <option key={degree.dtId} value={degree.dtId}>
                      {degree.dtName}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="career-skill-picker">
              <label htmlFor="skill-search">Kỹ năng</label>
              <input
                id="skill-search"
                value={skillSearch}
                onFocus={() => setSkillDropOpen(true)}
                onChange={(event) => {
                  setSkillSearch(event.target.value);
                  setSkillDropOpen(true);
                }}
                placeholder="Tìm và chọn kỹ năng…"
                autoComplete="off"
              />
              {skillDropOpen && filteredSkills.length > 0 && (
                <div className="career-skill-options">
                  {filteredSkills.map((skill) => (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => {
                        setSelectedSkillIds((ids) => [...ids, skill.id]);
                        setSkillSearch("");
                        setSkillDropOpen(false);
                      }}
                    >
                      {skill.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="career-skill-tags">
                {selectedSkillIds.map((id) => {
                  const skill = skills.data?.find((item) => item.id === id);
                  return skill ? (
                    <span key={id}>
                      {skill.name}
                      <button
                        type="button"
                        aria-label={`Xóa ${skill.name}`}
                        onClick={() =>
                          setSelectedSkillIds((ids) =>
                            ids.filter((item) => item !== id),
                          )
                        }
                      >
                        ×
                      </button>
                    </span>
                  ) : null;
                })}
              </div>
            </div>
            <div className="career-cv-edit">
              <div>
                <strong>
                  {cvFileName || (p.candCvPath ? "CV hiện tại" : "Chưa có CV")}
                </strong>
                <p className="career-muted">
                  Tải CV PDF để sử dụng khi ứng tuyển.
                </p>
              </div>
              <input
                ref={cvInputRef}
                name="candCv"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (
                    !file.name.toLowerCase().endsWith(".pdf") ||
                    file.size > 5 * 1024 * 1024
                  ) {
                    setError("CV phải là file PDF và tối đa 5 MB.");
                    event.target.value = "";
                    return;
                  }
                  setError("");
                  setCvFileName(file.name);
                  setPreviewCvUrl(URL.createObjectURL(file));
                }}
              />
              {cvSrc && <iframe src={cvSrc} title="Xem trước CV" />}
            </div>
          </section>
          {error && (
            <p className="career-error" role="alert">
              {error}
            </p>
          )}
          <div className="career-profile-actions">
            <button
              type="button"
              className="career-text-link"
              onClick={() => {
                setEditing(false);
                setError("");
              }}
            >
              Hủy
            </button>
            <button className="career-button" disabled={busy}>
              {busy ? (
                "Đang lưu…"
              ) : (
                <>
                  <Upload size={16} /> Lưu hồ sơ
                </>
              )}
            </button>
          </div>
        </form>
      )}
      <a href={next} className="career-text-link career-profile-back">
        Quay lại
      </a>
      {passwordOpen && (
        <div
          className="career-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPasswordOpen(false);
              setError("");
            }
          }}
        >
          <section
            className="career-password-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="candidate-password-title"
          >
            <button
              type="button"
              className="career-modal-close"
              aria-label="Đóng"
              onClick={() => {
                setPasswordOpen(false);
                setError("");
              }}
            >
              <X size={18} />
            </button>
            <h2 id="candidate-password-title">Đổi mật khẩu</h2>
            <p>Nhập mật khẩu hiện tại và xác nhận mật khẩu mới hai lần.</p>
            <form onSubmit={changePassword}>
              <label>
                Mật khẩu cũ
                <input
                  name="oldPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                Mật khẩu mới
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              <label>
                Nhập lại mật khẩu mới
                <input
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              {error && (
                <p className="career-error" role="alert">
                  {error}
                </p>
              )}
              <div className="career-profile-actions">
                <button
                  type="button"
                  className="career-text-link"
                  onClick={() => {
                    setPasswordOpen(false);
                    setError("");
                  }}
                >
                  Hủy
                </button>
                <button className="career-button" disabled={busy}>
                  {busy ? "Đang cập nhật…" : "Cập nhật mật khẩu"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || "Chưa cập nhật"}</dd>
    </div>
  );
}

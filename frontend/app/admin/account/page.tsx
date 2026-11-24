"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { api, useApi } from "@/hooks/use-api";
import { useRecruitment } from "@/components/recruitment/provider";
import { useDepartments } from "@/hooks/use-deparments";
import { useDegreeType } from "@/hooks/use-degree-type";
import {
  KeyRound,
  LockKeyhole,
  Pencil,
  Upload,
  UserRound,
  X,
} from "lucide-react";

type Option = { id: string; name: string };
type Profile = {
  accName: string;
  accEmail: string;
  accIsMale: boolean;
  accDob: string;
  accPhone: string;
  department: Option | null;
  candExpYear: number | null;
  candCvPath: string | null;
  candMajor: string | null;
  candSkills: Option[];
  dt: Option | null;
};

const maxDobDate = (() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d.toISOString().split("T")[0];
})();

export default function AccountPage() {
  const { isCandidate, roleName, refresh, notify } = useRecruitment();
  const searchParams = useSearchParams();
  const profile = useApi<Profile>("accounts");
  const skills = useApi<Option[]>(isCandidate ? "accounts/skills" : null);
  const departments = useDepartments();
  const degrees = useDegreeType();
  const [editing, setEditing] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Skill dropdown state
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [skillSearch, setSkillSearch] = useState("");
  const [skillDropOpen, setSkillDropOpen] = useState(false);
  const skillDropRef = useRef<HTMLDivElement>(null);

  // CV preview state
  const [previewCvUrl, setPreviewCvUrl] = useState<string | null>(null);
  const cvInputRef = useRef<HTMLInputElement>(null);
  const [cvFileName, setCvFileName] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("password") === "1") setPasswordOpen(true);
  }, [searchParams]);

  // Sync skill state & reset CV preview when editing changes
  useEffect(() => {
    if (editing && profile.data) {
      setSelectedSkillIds(profile.data.candSkills.map((s) => s.id));
      setPreviewCvUrl(null);
      setCvFileName(null);
    }
  }, [editing, profile.data]);

  // Close skill dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (!skillDropRef.current?.contains(e.target as Node))
        setSkillDropOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function handleCvChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvFileName(file.name);
    const url = URL.createObjectURL(file);
    setPreviewCvUrl(url);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);

    // Validation
    const phone = String(data.get("accPhone") || "");
    if (!/^\d{10}$/.test(phone)) {
      setError("Số điện thoại phải có đúng 10 chữ số.");
      setBusy(false);
      return;
    }
    const dob = String(data.get("accDob") || "");
    const ageMs = Date.now() - new Date(dob).getTime();
    if (ageMs < 18 * 365.25 * 24 * 3600 * 1000) {
      setError("Bạn phải đủ 18 tuổi.");
      setBusy(false);
      return;
    }

    // Append selected skill ids for candidate
    if (isCandidate) {
      selectedSkillIds.forEach((id) => data.append("skillIds", id));
    }

    const body = {
      accName: data.get("accName"),
      accEmail: data.get("accEmail"),
      accPhone: phone,
      accIsMale: data.get("accIsMale") === "true",
      accDob: dob,
      ...(!isCandidate ? { depId: data.get("depId") } : {}),
    };

    try {
      if (isCandidate) {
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
      } else {
        await api("accounts/update", {
          method: "PUT",
          body: JSON.stringify(body),
        });
      }
      refresh();
      setEditing(false);
      notify("Đã cập nhật thông tin cá nhân.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không cập nhật được thông tin.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const newPassword = String(data.get("newPassword") || "");
    if (newPassword !== data.get("confirmPassword")) {
      setBusy(false);
      setError("Hai lần nhập mật khẩu mới chưa khớp.");
      return;
    }
    try {
      await api("accounts/change-password", {
        method: "PUT",
        body: JSON.stringify({
          oldPassword: data.get("oldPassword"),
          newPassword,
        }),
      });
      form.reset();
      setPasswordOpen(false);
      notify("Đã đổi mật khẩu.");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không đổi được mật khẩu.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (profile.loading)
    return <div className="loading-screen">Đang tải thông tin cá nhân…</div>;
  if (profile.error || !profile.data)
    return (
      <section className="panel account-page">
        <p className="form-error">
          {profile.error || "Không tải được thông tin cá nhân."}
        </p>
        <button className="button secondary" onClick={profile.reload}>
          Thử lại
        </button>
      </section>
    );

  const p = profile.data;
  const date = p.accDob
    ? new Date(`${p.accDob}T00:00:00`).toLocaleDateString("vi-VN")
    : "Chưa cập nhật";

  // Filtered skills for dropdown (exclude already selected)
  const filteredSkills =
    skills.data?.filter(
      (s) =>
        s.name.toLowerCase().includes(skillSearch.toLowerCase()) &&
        !selectedSkillIds.includes(s.id),
    ) ?? [];

  // CV src for iframe
  const cvSrc = previewCvUrl || p.candCvPath || null;

  return (
    <div className="account-page">
      <div className="account-page-heading">
        <div>
          <span className="eyebrow">TÀI KHOẢN CỦA TÔI</span>
          <h1>Hồ sơ cá nhân</h1>
          <p>Quản lý thông tin và bảo mật tài khoản của bạn.</p>
        </div>
        <div className="account-page-actions">
          <button
            className="button secondary"
            onClick={() => {
              setError("");
              setPasswordOpen(true);
            }}
          >
            <KeyRound size={16} />
            Đổi mật khẩu
          </button>
          {!editing && (
            <button
              className="button primary"
              onClick={() => {
                setError("");
                setEditing(true);
              }}
            >
              <Pencil size={16} />
              Sửa hồ sơ
            </button>
          )}
        </div>
      </div>

      <section className="account-hero panel">
        <div className="account-avatar">
          <UserRound size={27} />
        </div>
        <div>
          <h2>{p.accName || "Chưa cập nhật tên"}</h2>
          <p>{p.accEmail}</p>
          <span className="account-role-badge">
            {roleName || (isCandidate ? "Ứng viên" : "Nhân sự")}
          </span>
        </div>
      </section>

      {!editing ? (
        /* ── VIEW MODE ── */
        <div className={isCandidate ? "account-details-grid" : ""}>
          <section className="panel account-detail-card">
            <div className="account-card-heading">
              <span className="account-card-icon">
                <UserRound size={17} />
              </span>
              <div>
                <h3>Thông tin cơ bản</h3>
                <p>Thông tin liên hệ và cá nhân</p>
              </div>
            </div>
            <div className="account-facts">
              <Fact label="Họ và tên" value={p.accName} />
              <Fact label="Email" value={p.accEmail} />
              <Fact label="Số điện thoại" value={p.accPhone} />
              <Fact label="Ngày sinh" value={date} />
              <Fact label="Giới tính" value={p.accIsMale ? "Nam" : "Nữ"} />
              {!isCandidate && (
                <Fact label="Phòng ban" value={p.department?.name} />
              )}
            </div>
          </section>

          {isCandidate && (
            <section className="panel account-detail-card">
              <div className="account-card-heading">
                <span className="account-card-icon">
                  <LockKeyhole size={17} />
                </span>
                <div>
                  <h3>Hồ sơ ứng tuyển</h3>
                  <p>Thông tin chuyên môn của bạn</p>
                </div>
              </div>
              <div className="account-facts">
                <Fact label="Chuyên ngành" value={p.candMajor} />
                <Fact
                  label="Kinh nghiệm"
                  value={p.candExpYear === null ? null : `${p.candExpYear} năm`}
                />
                <Fact label="Trình độ" value={p.dt?.name} />
                <div className="account-fact">
                  <span>Kỹ năng</span>
                  <div className="skills">
                    {p.candSkills.map((skill) => (
                      <span key={skill.id}>{skill.name}</span>
                    ))}
                    {!p.candSkills.length && <small>Chưa cập nhật</small>}
                  </div>
                </div>
                <div className="account-fact">
                  <span>CV</span>
                  {p.candCvPath ? (
                    <a href={p.candCvPath} target="_blank" rel="noreferrer">
                      Mở CV hiện tại ↗
                    </a>
                  ) : (
                    <strong>Chưa tải CV</strong>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      ) : isCandidate ? (
        /* ── CANDIDATE EDIT: 2 columns ── */
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "24px",
            alignItems: "start",
          }}
        >
          {/* Left: form */}
          <section
            className="panel account-edit-card"
            style={{ maxWidth: "none" }}
          >
            <div className="account-card-heading">
              <span className="account-card-icon">
                <Pencil size={17} />
              </span>
              <div>
                <h3>Chỉnh sửa hồ sơ</h3>
                <p>Cập nhật thông tin rồi lưu thay đổi.</p>
              </div>
            </div>
            <form className="account-profile-form" onSubmit={saveProfile}>
              {/* Hidden skill inputs */}
              {selectedSkillIds.map((id) => (
                <input key={id} type="hidden" name="skillIds" value={id} />
              ))}
              {/* Hidden CV input (actual file input is in right panel) */}
              <input
                ref={cvInputRef}
                name="candCv"
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: "none" }}
                onChange={handleCvChange}
              />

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
                  title="Phải có đúng 10 chữ số"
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
                  {degrees.data?.map((d) => (
                    <option key={d.dtId} value={d.dtId}>
                      {d.dtName}
                    </option>
                  ))}
                </select>
              </label>

              {/* Skill searchable dropdown — full width */}
              <div style={{ gridColumn: "1 / -1" }}>
                <div
                  style={{
                    marginBottom: "6px",
                    fontSize: "13px",
                    color: "#56614e",
                    fontWeight: 500,
                  }}
                >
                  Kỹ năng
                </div>
                {/* Search input */}
                <div ref={skillDropRef} style={{ position: "relative" }}>
                  <input
                    type="text"
                    placeholder="Tìm và chọn kỹ năng…"
                    value={skillSearch}
                    onChange={(e) => {
                      setSkillSearch(e.target.value);
                      setSkillDropOpen(true);
                    }}
                    onFocus={() => setSkillDropOpen(true)}
                    autoComplete="off"
                  />
                  {skillDropOpen && filteredSkills.length > 0 && (
                    <div
                      style={{
                        position: "absolute",
                        top: "calc(100% + 4px)",
                        left: 0,
                        right: 0,
                        background: "#fff",
                        border: "1px solid #dcded4",
                        borderRadius: "8px",
                        maxHeight: "200px",
                        overflowY: "auto",
                        zIndex: 20,
                        boxShadow: "0 4px 12px rgba(0,0,0,.08)",
                      }}
                    >
                      {filteredSkills.map((skill) => (
                        <div
                          key={skill.id}
                          style={{
                            padding: "9px 14px",
                            cursor: "pointer",
                            fontSize: "14px",
                          }}
                          onMouseDown={() => {
                            setSelectedSkillIds((prev) => [...prev, skill.id]);
                            setSkillSearch("");
                            setSkillDropOpen(false);
                          }}
                        >
                          {skill.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {/* Tags */}
                {selectedSkillIds.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                      marginTop: "10px",
                    }}
                  >
                    {selectedSkillIds.map((id) => {
                      const skill = skills.data?.find((s) => s.id === id);
                      return skill ? (
                        <span
                          key={id}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "4px 10px",
                            background: "#e6f4ea",
                            color: "#2d6a4f",
                            borderRadius: "20px",
                            fontSize: "12px",
                            fontWeight: 500,
                          }}
                        >
                          {skill.name}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedSkillIds((prev) =>
                                prev.filter((i) => i !== id),
                              )
                            }
                            style={{
                              border: 0,
                              background: "none",
                              cursor: "pointer",
                              color: "inherit",
                              padding: 0,
                              lineHeight: 1,
                              fontSize: "14px",
                            }}
                            aria-label={`Xóa ${skill.name}`}
                          >
                            ×
                          </button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </div>

              {error && (
                <p
                  className="form-error account-form-error"
                  role="alert"
                  style={{ gridColumn: "1/-1" }}
                >
                  {error}
                </p>
              )}
              <div
                className="account-profile-actions"
                style={{ gridColumn: "1/-1" }}
              >
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                >
                  Hủy
                </button>
                <button className="button primary" disabled={busy}>
                  {busy ? "Đang lưu…" : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </section>

          {/* Right: CV preview */}
          <div style={{ position: "sticky", top: "24px" }}>
            <div
              style={{
                border: "1px solid #e8e1d7",
                borderRadius: "12px",
                overflow: "hidden",
                background: "#fff",
              }}
            >
              <div
                style={{
                  padding: "12px 16px",
                  borderBottom: "1px solid #e8e1d7",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontWeight: 600, fontSize: "14px" }}>
                  {cvFileName ? cvFileName : "CV hiện tại"}
                </span>
                <button
                  type="button"
                  className="button secondary"
                  style={{
                    fontSize: "13px",
                    padding: "6px 12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                  onClick={() => cvInputRef.current?.click()}
                >
                  <Upload size={14} />
                  Tải lên CV mới
                </button>
              </div>
              {cvSrc ? (
                <iframe
                  src={cvSrc}
                  style={{ width: "100%", height: "620px", border: "none" }}
                  title="Xem trước CV"
                />
              ) : (
                <div
                  style={{
                    height: "300px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#9ca3af",
                    fontSize: "14px",
                  }}
                >
                  Chưa có CV. Nhấn &quot;Tải lên CV mới&quot; để thêm.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ── ADMIN/HR EDIT: wide single column ── */
        <section
          className="panel account-edit-card"
          style={{ maxWidth: "1200px" }}
        >
          <div className="account-card-heading">
            <span className="account-card-icon">
              <Pencil size={17} />
            </span>
            <div>
              <h3>Chỉnh sửa hồ sơ</h3>
              <p>Cập nhật thông tin rồi lưu thay đổi.</p>
            </div>
          </div>
          <form className="account-profile-form" onSubmit={saveProfile}>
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
                title="Phải có đúng 10 chữ số"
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
            <label>
              Phòng ban
              <select
                name="depId"
                defaultValue={p.department?.id || ""}
                required
              >
                <option value="">Chọn phòng ban</option>
                {departments.data?.map((d) => (
                  <option key={d.depId} value={d.depId}>
                    {d.depName}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <p
                className="form-error account-form-error"
                role="alert"
                style={{ gridColumn: "1/-1" }}
              >
                {error}
              </p>
            )}
            <div
              className="account-profile-actions"
              style={{ gridColumn: "1/-1" }}
            >
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
              >
                Hủy
              </button>
              <button className="button primary" disabled={busy}>
                {busy ? "Đang lưu…" : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Password modal */}
      {passwordOpen && (
        <div
          className="account-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPasswordOpen(false);
              setError("");
            }
          }}
        >
          <section
            className="account-password-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-modal-title"
          >
            <div className="account-modal-heading">
              <span className="account-card-icon">
                <KeyRound size={18} />
              </span>
              <button
                className="icon-button"
                aria-label="Đóng"
                onClick={() => {
                  setPasswordOpen(false);
                  setError("");
                }}
              >
                <X size={18} />
              </button>
              <h2 id="password-modal-title">Đổi mật khẩu</h2>
              <p>Nhập mật khẩu hiện tại và xác nhận mật khẩu mới hai lần.</p>
            </div>
            <form className="account-password-form" onSubmit={changePassword}>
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
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="account-profile-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    setPasswordOpen(false);
                    setError("");
                  }}
                >
                  Hủy
                </button>
                <button className="button primary" disabled={busy}>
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
    <div className="account-fact">
      <span>{label}</span>
      <strong>{value || "Chưa cập nhật"}</strong>
    </div>
  );
}

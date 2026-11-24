"use client";
import { useState, type FormEvent } from "react";
import { api } from "@/hooks/use-api";
import { useRecruitment } from "@/components/recruitment/provider";

export default function ChangePasswordPage() {
  const { notify } = useRecruitment();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const form = event.currentTarget; const data = new FormData(form);
    const newPassword = String(data.get("newPassword") || "");
    if (newPassword !== data.get("confirmPassword")) { setError("Mật khẩu xác nhận không khớp."); return; }
    setBusy(true);
    try { await api("accounts/change-password", { method: "PUT", body: JSON.stringify({ oldPassword: data.get("oldPassword"), newPassword }) }); form.reset(); notify("Đã đổi mật khẩu."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Không đổi được mật khẩu."); }
    finally { setBusy(false); }
  }
  return <section className="panel account-form-panel"><div className="panel-heading"><div><h2>Đổi mật khẩu</h2><p>Nhập mật khẩu hiện tại và mật khẩu mới của bạn.</p></div></div>
    <form className="account-password-form" onSubmit={submit}><label>Mật khẩu hiện tại<input name="oldPassword" type="password" autoComplete="current-password" required /></label><label>Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" minLength={8} required /></label><label>Xác nhận mật khẩu mới<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required /></label>{error && <p className="form-error" role="alert">{error}</p>}<div className="account-profile-actions"><a className="button secondary" href="/admin/account">Quay lại</a><button className="button primary" disabled={busy}>{busy ? "Đang lưu…" : "Đổi mật khẩu"}</button></div></form>
  </section>;
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function ResetPasswordPage() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const newPassword = String(data.get("newPassword") || "");
    if (newPassword !== data.get("confirmPassword")) { setError("Mật khẩu xác nhận không khớp."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/password-reset/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, newPassword }) });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.detail || "Liên kết không hợp lệ hoặc đã hết hạn.");
      }
      form.reset();
      setMessage("Mật khẩu đã được đổi. Bạn có thể đăng nhập bằng mật khẩu mới.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa đổi được mật khẩu."); }
    finally { setBusy(false); }
  }

  return <>
    <div className="auth-form-heading"><h2>Đặt lại mật khẩu</h2><p>Liên kết chỉ sử dụng được một lần và hết hạn sau 10 phút.</p></div>
    {!token ? <p className="career-error" role="alert">Liên kết đặt lại mật khẩu không hợp lệ hoặc thiếu mã xác nhận.</p> : <form className="auth-form" onSubmit={submit}>
      <label>Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
      <label>Xác nhận mật khẩu<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
      {error && <p className="career-error" role="alert">{error}</p>}
      {message && <p className="career-success" role="status">{message}</p>}
      <button className="career-button auth-submit" disabled={busy}>{busy ? "Đang lưu…" : "Đổi mật khẩu"}</button>
    </form>}
    <p className="auth-form-footer"><Link href="/login">Quay lại đăng nhập</Link></p>
  </>;
}

"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") || "").trim();
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/password-reset/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      if (!response.ok) throw new Error("Chưa gửi được yêu cầu. Vui lòng thử lại sau.");
      setMessage("Nếu email này có tài khoản, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn.");
      form.reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Chưa gửi được yêu cầu."); }
    finally { setBusy(false); }
  }

  return <>
    <div className="auth-form-heading"><h2>Quên mật khẩu</h2><p>Nhập email tài khoản để nhận liên kết đặt lại mật khẩu có hiệu lực trong 10 phút.</p></div>
    <form className="auth-form" onSubmit={submit}>
      <label>Email<input name="email" type="email" autoComplete="email" required maxLength={255} placeholder="ban@example.com" /></label>
      {error && <p className="career-error" role="alert">{error}</p>}
      {message && <p className="career-success" role="status">{message}</p>}
      <button className="career-button auth-submit" disabled={busy}>{busy ? "Đang gửi…" : "Gửi liên kết đặt lại"}</button>
    </form>
    <p className="auth-form-footer"><Link href="/login">Quay lại đăng nhập</Link></p>
  </>;
}

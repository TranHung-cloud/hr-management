"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "@/components/auth/session-provider";
import { careerRequest, useCareerQuery } from "@/hooks/use-career-query";
import { loginDestination, safeCandidateReturn } from "@/lib/auth-routing";
import type { CareerFilters } from "@/types/careers";

function latestAllowedBirthDate() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - 1);
  date.setFullYear(date.getFullYear() - 18);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isOver18(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const birthDate = new Date(year, month - 1, day);
  const today = new Date();
  let age = today.getFullYear() - year;
  if (
    today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day)
  ) {
    age -= 1;
  }
  return age > 18 && birthDate < today;
}

export default function RegisterPage() {
  const { user, ready, signIn } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const returnTo = safeCandidateReturn(next);
  const nextQuery = encodeURIComponent(returnTo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);
  const filters = useCareerQuery<CareerFilters>("/api/careers/jobs/filters");

  useEffect(() => {
    if (ready && user) router.replace(loginDestination(user, next));
  }, [ready, user, router, next]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("accName") || "").trim();
    const email = String(data.get("accEmail") || "").trim();
    const password = String(data.get("accPassword") || "");
    const birthDate = String(data.get("accDob") || "");
    const phone = String(data.get("accPhone") || "").trim();
    const experience = Number(data.get("candExpYear"));
    setBusy(true);
    setError("");
    try {
      if (!name || name.length > 255)
        throw new Error("Họ tên là bắt buộc và tối đa 255 ký tự.");
      if (!email || email.length > 255)
        throw new Error("Email là bắt buộc và tối đa 255 ký tự.");
      if (password !== data.get("confirmPassword"))
        throw new Error("Hai mật khẩu chưa khớp.");
      if (new TextEncoder().encode(password).length > 72)
        throw new Error("Mật khẩu tối đa 72 byte UTF-8.");
      if (!isOver18(birthDate))
        throw new Error("Bạn phải trên 18 tuổi để tạo hồ sơ.");
      if (!phone || phone.length > 25 || !/^[+0-9() .-]{8,25}$/.test(phone))
        throw new Error("Số điện thoại không hợp lệ (8–25 ký tự).");
      if (!Number.isInteger(experience) || experience < 0 || experience > 80)
        throw new Error("Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.");
      const major = String(data.get("candMajor") || "").trim();
      if (major.length > 255) throw new Error("Chuyên ngành tối đa 255 ký tự.");
      const cv = data.get("cv");
      if (
        !(cv instanceof File) ||
        !cv.size ||
        !cv.name.toLowerCase().endsWith(".pdf")
      )
        throw new Error("Vui lòng chọn CV PDF.");
      if (cv.size > 5 * 1024 * 1024) throw new Error("CV tối đa 5 MB.");
      data.set("accEmail", email);
      data.set("accName", name);
      data.set("accPhone", phone);
      data.set("candMajor", major);
      data.delete("confirmPassword");
      if (!data.get("dtId")) data.delete("dtId");
      await careerRequest("/api/register", { method: "POST", body: data });
      setCreated(true);
      const identity = await signIn(email, password);
      router.replace(loginDestination(identity, next));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Chưa hoàn tất được yêu cầu. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="auth-form-heading">
        <h2>Tạo hồ sơ ứng viên</h2>
        <p>
          Đã có tài khoản?{" "}
          <Link href={`/login?next=${nextQuery}`}>Đăng nhập</Link>
        </p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset disabled={busy || created}>
          <legend className="sr-only">Thông tin đăng ký ứng viên</legend>
          <label>
            Họ và tên
            <input
              name="accName"
              autoComplete="name"
              required
              maxLength={255}
              minLength={1}
              placeholder="Nhập họ và tên"
            />
          </label>
          <label>
            Email
            <input
              name="accEmail"
              type="email"
              autoComplete="username"
              required
              maxLength={255}
              placeholder="ban@example.com"
            />
          </label>
          <div className="auth-field-pair">
            <label>
              Mật khẩu
              <input
                name="accPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                placeholder="Tối thiểu 8 ký tự"
              />
            </label>
            <label>
              Nhập lại mật khẩu
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>
          </div>
          <div className="auth-field-pair">
            <label>
              Ngày sinh
              <input
                name="accDob"
                type="date"
                autoComplete="bday"
                max={latestAllowedBirthDate()}
                required
              />
            </label>
            <label>
              Giới tính
              <select name="accIsMale" required defaultValue="">
                <option value="" disabled>
                  Chọn giới tính
                </option>
                <option value="true">Nam</option>
                <option value="false">Nữ</option>
              </select>
            </label>
          </div>
          <div className="auth-field-pair">
            <label>
              Số điện thoại
              <input
                name="accPhone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={25}
                minLength={8}
                pattern="[+0-9() .-]{8,25}"
              />
            </label>
            <label>
              Số năm kinh nghiệm
              <input
                name="candExpYear"
                type="number"
                min={0}
                max={80}
                step={1}
                defaultValue={0}
                required
              />
            </label>
          </div>
          <div className="auth-field-pair">
            <label>
              <span className="auth-label-heading">
                Chuyên ngành <span className="auth-optional">(tùy chọn)</span>
              </span>
              <input name="candMajor" maxLength={255} />
            </label>
            <label>
              <span className="auth-label-heading">
                Trình độ <span className="auth-optional">(tùy chọn)</span>
              </span>
              <select name="dtId" defaultValue="">
                <option value="">Chưa cung cấp</option>
                {filters.data?.degrees.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="auth-cv">
            CV
            <input
              name="cv"
              type="file"
              accept="application/pdf,.pdf"
              required
              aria-describedby="cv-help"
            />
            <span id="cv-help">
              File PDF, tối đa 5 MB. Có thể cập nhật sau trong hồ sơ.
            </span>
          </label>
        </fieldset>
        {error && (
          <p className="career-error" role="alert">
            {error}
          </p>
        )}
        {created ? (
          <p className="career-success" role="status">
            Tài khoản đã được tạo. Nếu chưa chuyển trang,{" "}
            <Link href={`/login?next=${nextQuery}`}>đăng nhập tại đây</Link>.
          </p>
        ) : (
          <button
            className="career-button auth-submit"
            disabled={busy || !ready}
          >
            {busy ? "Đang tạo hồ sơ…" : "Tạo hồ sơ và tiếp tục"}
          </button>
        )}
      </form>
    </>
  );
}

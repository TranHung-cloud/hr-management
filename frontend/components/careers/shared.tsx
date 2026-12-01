"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  ChevronDown,
  Sprout,
  UserRound,
  LogOut,
  CalendarDays,
  KeyRound,
} from "lucide-react";
import { useSession } from "@/components/auth/session-provider";
import { isStaff } from "@/lib/auth-routing";
import type { CareerJob } from "@/types/careers";
import type { Interview } from "@/types/api";
import { useCareerQuery } from "@/hooks/use-career-query";

export function CareerBrand() {
  return (
    <Link
      href="/jobs"
      className="career-brand"
      aria-label="RecruitHR — trang tuyển dụng"
    >
      <Sprout size={25} />
      <span>
        Recruit<strong>HR</strong>
        <small>Cổng tuyển dụng</small>
      </span>
    </Link>
  );
}
export function CareerHeader() {
  const { user, ready, logout } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const applications = useCareerQuery<Interview[]>(
    ready && user?.roles.includes("CANDIDATE")
      ? "/api/candidate/interviews/upcoming"
      : null,
  );
  const upcoming = applications.data || [];
  const next = encodeURIComponent(pathname);
  const staff = isStaff(user);
  useEffect(() => {
    function close(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node))
        setAccountOpen(false);
      if (!notificationsRef.current?.contains(event.target as Node))
        setNotificationsOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <>
      <header className="career-header">
        <div className="career-header-inner">
          <CareerBrand />
          <nav aria-label="Điều hướng tuyển dụng">
            <Link
              href="/jobs"
              aria-current={pathname.startsWith("/jobs") ? "page" : undefined}
            >
              Tin tuyển dụng
            </Link>
          </nav>
          <div className="career-account">
            {!ready ? (
              <span className="career-muted">Đang kiểm tra tài khoản…</span>
            ) : user ? (
              <>
                {staff && (
                  <Link className="career-text-link" href="/admin/dashboard">
                    Vào admin <ArrowUpRight size={15} />
                  </Link>
                )}
                {user.roles.includes("CANDIDATE") && (
                  <div className="career-notifications" ref={notificationsRef}>
                    <button
                      type="button"
                      className="career-bell"
                      aria-label={`Lịch phỏng vấn sắp tới: ${upcoming.length}`}
                      aria-expanded={notificationsOpen}
                      onClick={() => {
                        setNotificationsOpen((value) => !value);
                        setAccountOpen(false);
                      }}
                    >
                      <Bell size={20} />
                      {upcoming.length > 0 && (
                        <span>
                          {upcoming.length > 99 ? "99+" : upcoming.length}
                        </span>
                      )}
                    </button>
                    {notificationsOpen && (
                      <section
                        className="career-notification-panel"
                        aria-label="Lịch phỏng vấn sắp tới"
                      >
                        <h2>
                          <CalendarDays size={17} /> Lịch phỏng vấn sắp tới
                        </h2>
                        {applications.loading ? (
                          <p className="career-muted">Đang tải lịch…</p>
                        ) : applications.error ? (
                          <p className="career-error">
                            Chưa tải được lịch phỏng vấn.
                          </p>
                        ) : upcoming.length ? (
                          <ul>
                            {upcoming.map((interview) => (
                              <li
                                key={`${interview.id.applicationId}:${interview.id.stageId}`}
                              >
                                <strong>
                                  {interview.job.title || "Buổi phỏng vấn"}
                                </strong>
                                <span>
                                  {interview.stage.name || "Vòng phỏng vấn"}
                                </span>
                                <time>
                                  {new Date(
                                    interview.scheduledAt!,
                                  ).toLocaleString("vi-VN", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  })}
                                </time>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="career-muted">
                            Bạn chưa có lịch phỏng vấn sắp tới.
                          </p>
                        )}
                      </section>
                    )}
                  </div>
                )}
                <div className="career-account-menu" ref={accountRef}>
                  <button
                    type="button"
                    className="career-account-trigger"
                    aria-haspopup="menu"
                    aria-expanded={accountOpen}
                    onClick={() => {
                      setAccountOpen((value) => !value);
                      setNotificationsOpen(false);
                    }}
                  >
                    <span className="career-user">
                      {user.displayName || user.username}
                    </span>
                    <ChevronDown size={15} />
                  </button>
                  {accountOpen && (
                    <div className="career-account-panel" role="menu">
                      <Link
                        href={
                          user.roles.includes("CANDIDATE")
                            ? "/candidate/profile"
                            : "/admin/account"
                        }
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                      >
                        <UserRound size={16} />
                        Xem thông tin cá nhân
                      </Link>
                      {user.roles.includes("CANDIDATE") && (
                        <Link
                          href="/candidate/profile?password=1"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                        >
                          <KeyRound size={16} />
                          Đổi mật khẩu
                        </Link>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          setError("");
                          try {
                            await logout();
                            router.replace("/jobs");
                          } catch (e) {
                            setError(
                              e instanceof Error
                                ? e.message
                                : "Chưa đăng xuất được.",
                            );
                          } finally {
                            setBusy(false);
                            setAccountOpen(false);
                          }
                        }}
                      >
                        <LogOut size={16} />
                        Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  href={`/register?next=${next}`}
                  className="career-signup-link"
                >
                  Đăng ký
                </Link>
                <Link
                  href={`/login?next=${next}`}
                  className="career-button small"
                >
                  Đăng nhập
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      {error && (
        <p className="career-error career-container" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
export function CandidateGate({ children }: { children: ReactNode }) {
  const { ready, user } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login?next=%2Fcandidate%2Fprofile");
    else if (isStaff(user)) router.replace("/admin/dashboard");
  }, [ready, user, router]);
  return ready && user?.roles.includes("CANDIDATE") ? (
    children
  ) : (
    <div className="career-container career-loading" role="status">
      Đang mở hồ sơ…
    </div>
  );
}
export function salaryLabel(job: Pick<CareerJob, "salaryMin" | "salaryMax">) {
  const f = (n: number) =>
    new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(
      n / 1000000,
    );
  const { salaryMin: min, salaryMax: max } = job;
  if (min == null && max == null) return "Lương thỏa thuận";
  if (min != null && max != null)
    return `${f(min)}${min === max ? "" : `–${f(max)}`} triệu / tháng`;
  return min != null
    ? `Từ ${f(min)} triệu / tháng`
    : `Đến ${f(max!)} triệu / tháng`;
}
export function BackToJobs() {
  return (
    <Link className="career-back" href="/jobs">
      <ArrowLeft size={16} />
      Tất cả tin tuyển dụng
    </Link>
  );
}
export function CareerErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="career-error-block" role="alert">
      <p>{message}</p>
      {retry && (
        <button type="button" className="career-text-link" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
export function JobListSkeleton() {
  return (
    <div
      className="career-skeleton-list"
      role="status"
      aria-label="Đang tải tin tuyển dụng"
    >
      {[1, 2, 3].map((i) => (
        <div className="career-skeleton-row" key={i}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

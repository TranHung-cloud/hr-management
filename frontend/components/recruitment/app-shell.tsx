"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useRecruitment } from "./provider";
import { initials } from "@/lib/recruitment";
import {
  LayoutDashboard,
  UsersRound,
  BriefcaseBusiness,
  Workflow,
  CalendarDays,
  UserRound,
  ShieldCheck,
  ChevronDown,
  Menu,
  X,
  Sprout,
  KeyRound,
  LogOut,
} from "lucide-react";

function SidebarLink({
  href,
  active,
  disabled = false,
  onNavigate,
  children,
}: {
  href: string;
  active: boolean;
  disabled?: boolean;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      className={`nav-item ${active ? "active" : ""} ${disabled ? "disabled" : ""}`}
      href={href}
      aria-disabled={disabled}
      title={disabled ? "Bạn không có quyền truy cập" : undefined}
      tabIndex={disabled ? -1 : undefined}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onNavigate();
      }}
    >
      {children}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    displayName,
    roleName,
    canManage,
    isRecruiter,
    isInterviewer,
    isCandidate,
    logout,
  } = useRecruitment();
  const canAccessDashboard = canManage || isRecruiter || isInterviewer;
  const canAccessJobs = canManage || isRecruiter;
  const canAccessInterviews = canAccessDashboard;
  const canAccessCandidates = canManage || isRecruiter;
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isCandidate && !path.startsWith("/admin/account"))
      router.replace("/admin/account");
  }, [isCandidate, path, router]);
  useEffect(() => {
    function closeMenu(event: MouseEvent) {
      if (!accountMenuRef.current?.contains(event.target as Node))
        setAccountMenuOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setAccountMenuOpen(false);
    }
    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
  const title =
    path === "/admin/account"
      ? "Thông tin cá nhân"
      : path === "/admin/account/change-password"
        ? "Đổi mật khẩu"
        : path === "/admin/dashboard"
          ? "Dashboard"
          : path === "/admin/interviews"
            ? "Quy trình phỏng vấn"
            : path === "/admin/interviews/schedule"
              ? "Lịch phỏng vấn"
              : path === "/admin/accounts"
                ? "Quản lý tài khoản"
                : path === "/admin/jobs"
                  ? "Tin tuyển dụng"
                : path === "/admin/candidates"
                  ? "Quản lý ứng viên"
                  : path.startsWith("/admin/candidates/")
                    ? "Hồ sơ ứng viên"
                    : path.startsWith("/admin/interviews/") ? "Hồ sơ ứng tuyển" : "Chi tiết phỏng vấn";
  return (
    <div className="app-shell">
      {open && (
        <button
          className="nav-backdrop"
          aria-label="Đóng menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`sidebar ${open ? "is-open" : ""}`}>
        <Link
          href="/admin/dashboard"
          className="brand"
          onClick={() => setOpen(false)}
        >
          <span className="brand-mark">
            <Sprout size={24} />
          </span>
          <span>
            Recruit<span className="brand-hr">HR</span>
            <small>Tuyển dụng & nhân sự</small>
          </span>
        </Link>
        <button
          className="mobile-close icon-button"
          aria-label="Đóng menu"
          onClick={() => setOpen(false)}
        >
          <X size={20} />
        </button>
        {!isCandidate ? (
          <>
            <div className="nav-label">Không gian làm việc</div>
            <nav aria-label="Điều hướng chính">
              <SidebarLink
                href="/admin/dashboard"
                active={path === "/admin/dashboard"}
                disabled={!canAccessDashboard}
                onNavigate={() => setOpen(false)}
              >
                <LayoutDashboard />
                Dashboard
              </SidebarLink>
              <SidebarLink
                href="/admin/jobs"
                active={path === "/admin/jobs"}
                disabled={!canAccessJobs}
                onNavigate={() => setOpen(false)}
              >
                <BriefcaseBusiness />
                Tin tuyển dụng
              </SidebarLink>
              <SidebarLink
                href="/admin/interviews"
                active={path === "/admin/interviews"}
                disabled={!canAccessInterviews}
                onNavigate={() => setOpen(false)}
              >
                <Workflow />
                Quy trình phỏng vấn
              </SidebarLink>
              <SidebarLink
                href="/admin/interviews/schedule"
                active={path.startsWith("/admin/interviews/")}
                disabled={!canAccessInterviews}
                onNavigate={() => setOpen(false)}
              >
                <CalendarDays />
                Lịch & chi tiết phỏng vấn
              </SidebarLink>
            </nav>
            <div className="nav-label admin-label">Quản trị</div>
            <SidebarLink
              href="/admin/accounts"
              active={path === "/admin/accounts"}
              disabled={!canManage}
              onNavigate={() => setOpen(false)}
            >
              <ShieldCheck />
              Quản lý tài khoản
            </SidebarLink>
            <SidebarLink
              href="/admin/candidates"
              active={path === "/admin/candidates" || path.startsWith("/admin/candidates/")}
              disabled={!canAccessCandidates}
              onNavigate={() => setOpen(false)}
            >
              <UsersRound />
              Quản lý ứng viên
            </SidebarLink>
          </>
        ) : (
          <Link
            className={`nav-item ${path === "/admin/account" ? "active" : ""}`}
            href="/admin/account"
            onClick={() => setOpen(false)}
          >
            <UserRound />
            Thông tin cá nhân
          </Link>
        )}
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu icon-button"
              aria-label="Mở menu"
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb-parent">Tuyển dụng</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{title}</strong>
          </div>
          <div className="topbar-right">
            <span className="workspace-label">
              <span className="tiny-dot" />
              Không gian HR
            </span>
            <span className="topbar-divider" />
            <div className="account-menu" ref={accountMenuRef}>
              <button
                type="button"
                className="account-menu-trigger"
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((value) => !value)}
              >
                <span className="avatar tone-0 small">
                  {initials(displayName)}
                </span>
                <span className="topbar-name">
                  {displayName}
                  <small>
                    {roleName ||
                      (isCandidate
                        ? "Ứng viên"
                        : canManage
                          ? "Nhân sự"
                          : "Người phỏng vấn")}
                  </small>
                </span>
                <ChevronDown size={14} />
              </button>
              {accountMenuOpen && (
                <div className="account-menu-panel" role="menu">
                  <Link
                    href="/admin/account"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    <UserRound size={16} />
                    Xem thông tin cá nhân
                  </Link>
                  <Link
                    href="/admin/account?password=1"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    <KeyRound size={16} />
                    Đổi mật khẩu
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void logout();
                    }}
                  >
                    <LogOut size={16} />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

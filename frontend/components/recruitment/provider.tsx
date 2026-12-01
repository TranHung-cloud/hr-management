"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/components/auth/session-provider";

const RecruitmentContext = createContext<{
  revision: number;
  refresh: () => void;
  notify: (text: string) => void;
  username: string;
  displayName: string;
  roleName: string;
  accountId: string;
  canManage: boolean;
  isRecruiter: boolean;
  isInterviewer: boolean;
  isCandidate: boolean;
  logout: () => Promise<void>;
} | null>(null);

export function RecruitmentProvider({ children }: { children: ReactNode }) {
  const { user, ready, logout: sessionLogout } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      const next = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    } else if (user.roles.includes("CANDIDATE")) {
      router.replace("/candidate/profile");
    }
  }, [ready, user, pathname, router]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);

  async function logout() {
    try {
      await sessionLogout();
    } catch {
      setMessage("Không đăng xuất được. Vui lòng thử lại.");
    }
  }

  if (!ready || !user || user.roles.includes("CANDIDATE"))
    return (
      <div className="loading-screen" role="status">
        {!ready ? "Đang kiểm tra phiên đăng nhập…" : "Đang chuyển trang…"}
      </div>
    );

  return (
    <RecruitmentContext.Provider
      value={{
        revision,
        refresh: () => setRevision((n) => n + 1),
        notify: setMessage,
        username: user.username,
        displayName: user.displayName || user.username,
        roleName:
          "roleName" in user && typeof user.roleName === "string"
            ? user.roleName
            : "",
        accountId: user.accountId,
        canManage: user.roles.includes("HR_MANAGER"),
        isRecruiter: user.roles.includes("RECRUITER"),
        isInterviewer: user.roles.includes("INTERVIEWER"),
        isCandidate: user.roles.includes("CANDIDATE"),
        logout,
      }}
    >
      {children}
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <button aria-label="Đóng thông báo" onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}
    </RecruitmentContext.Provider>
  );
}

export function useRecruitment() {
  const value = useContext(RecruitmentContext);
  if (!value) throw new Error("RecruitmentProvider is required");
  return value;
}

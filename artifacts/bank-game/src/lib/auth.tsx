import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { api, type AuthUser } from "./api";
import { BOOT_STATE_ATTEMPTS, bootRetryDelayMs, shouldRetryBootFetch } from "./bootNetwork";

interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, nickname: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateNickname: (nickname: string) => Promise<void>;
  updateEmail: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let settled = false;
    let inFlight = false;
    let timer = 0;

    const finish = (next: AuthUser | null) => {
      if (cancelled) return;
      setUser(next);
      setLoading(false);
    };

    const run = (attempt: number) => {
      if (cancelled || settled || inFlight) return;
      inFlight = true;
      setLoading(true);
      api.authMe()
        .then((next) => {
          inFlight = false;
          settled = true;
          finish(next);
        })
        .catch((err: { status?: number }) => {
          inFlight = false;
          if (cancelled || settled) return;
          const status = err?.status;
          if (status === 401 || status === 403) settled = true;
          if (!shouldRetryBootFetch(status, attempt, BOOT_STATE_ATTEMPTS)) {
            // A dropped connection is not a logged-out session. Stay on the
            // splash until the browser comes back online, then resume.
            if (status == null && typeof navigator !== "undefined" && navigator.onLine === false) return;
            finish(null);
            return;
          }
          timer = window.setTimeout(() => run(attempt + 1), bootRetryDelayMs(attempt));
        });
    };

    let onlineResumes = 0;
    run(0);
    const onOnline = () => {
      if (cancelled || settled || onlineResumes >= BOOT_STATE_ATTEMPTS) return;
      onlineResumes += 1;
      window.clearTimeout(timer);
      run(0);
    };
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  async function login(username: string, password: string) {
    const u = await api.login(username, password);
    setUser(u);
  }

  async function register(username: string, nickname: string, password: string) {
    const u = await api.register(username, nickname, password);
    setUser(u);
  }

  async function logout() {
    await api.logout();
    setUser(null);
  }

  async function updateNickname(nickname: string) {
    const u = await api.updateNickname(nickname);
    setUser(u);
  }

  async function updateEmail(email: string) {
    const u = await api.updateEmail(email);
    setUser(u);
  }

  async function changePassword(currentPassword: string, newPassword: string) {
    await api.changePassword(currentPassword, newPassword);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateNickname, updateEmail, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

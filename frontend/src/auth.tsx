import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";
import { api, ApiError, body, session } from "./api";
import type { LoginResult, Staff } from "./api";

interface AuthValue {
  staff: Staff | null;
  loading: boolean;
  connectionError: string;
  notice: string;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  endSession: (message: string) => void;
}
const AuthContext = createContext<AuthValue>(null!);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [staff, setStaff] = useState<Staff | null>(null);
  const [loading, setLoading] = useState(!!session.get());
  const [connectionError, setConnectionError] = useState("");
  const [notice, setNotice] = useState("");
  const endSession = useCallback((message: string) => {
    session.clear();
    setStaff(null);
    setConnectionError("");
    setLoading(false);
    setNotice(message);
  }, []);
  const refresh = useCallback(async () => {
    const token = session.get();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const result = await api<{ staff: Staff }>("/auth/me");
      if (session.get() === token) {
        setStaff(result.staff);
        setConnectionError("");
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401))
        setConnectionError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const expired = () =>
      endSession("Your session has ended. Please sign in again.");
    const focus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("session-expired", expired);
    window.addEventListener("access-changed", focus);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    const interval = window.setInterval(focus, 60_000);
    void refresh();
    return () => {
      window.removeEventListener("session-expired", expired);
      window.removeEventListener("access-changed", focus);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      clearInterval(interval);
    };
  }, [endSession, refresh]);
  async function signIn(email: string, password: string) {
    const result = await api<LoginResult>(
      "/auth/login",
      { method: "POST", body: body({ email, password }) },
      false,
    );
    session.set(result.token);
    setStaff(result.staff);
    setNotice("");
    setConnectionError("");
  }
  async function signOut() {
    await api<void>("/auth/logout", { method: "POST" });
    endSession("You have signed out. See you next shift.");
  }
  return (
    <AuthContext.Provider
      value={{
        staff,
        loading,
        connectionError,
        notice,
        signIn,
        signOut,
        refresh,
        endSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);

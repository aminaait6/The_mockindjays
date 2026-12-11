/**
 * The session: who is signed in, and what their role lets them open.
 *
 * The token lives in localStorage (see api.ts), so a refresh keeps the
 * session. There is no session on the server, so the provider starts in
 * `loading` during SSR and settles on the first client render — screens show
 * their skeleton in the meantime instead of flashing a signed-out state.
 */

import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { api, ApiError, getToken, setToken } from "./api";
import type { UserOut, UserRegister, UserRole } from "./api-types";
import { auth as t } from "./texts";

/** Where each role lands after signing in, and when sent back by a guard. */
export const roleHome: Record<UserRole, string> = {
  farmer: "/dashboard/farmer",
  company: "/dashboard/company",
  admin: "/dashboard/admin",
};

type SessionStatus = "loading" | "anonymous" | "authenticated";

type Session = {
  status: SessionStatus;
  user: UserOut | null;
  role: UserRole | null;
  login: (email: string, password: string) => Promise<UserRole>;
  register: (payload: UserRegister) => Promise<UserRole>;
  logout: () => void;
  refresh: () => Promise<unknown>;
};

const SessionContext = createContext<Session | null>(null);

export const meQueryKey = ["auth", "me"] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  // `undefined` means "the client has not looked yet" — SSR included.
  const [token, setTokenState] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    setTokenState(getToken());
  }, []);

  const me = useQuery({
    queryKey: meQueryKey,
    queryFn: api.me,
    enabled: Boolean(token),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  // A token the backend rejects is a dead token: drop it rather than loop.
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.isUnauthenticated) {
      setToken(null);
      setTokenState(null);
      queryClient.removeQueries({ queryKey: meQueryKey });
      toast.error(t.guard.expired);
    }
  }, [me.error, queryClient]);

  const status: SessionStatus = useMemo(() => {
    if (token === undefined) return "loading";
    if (!token) return "anonymous";
    if (me.data) return "authenticated";
    if (me.isError) return "anonymous";
    return "loading";
  }, [token, me.data, me.isError]);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.login(email, password);
      setToken(response.access_token);
      setTokenState(response.access_token);
      const user = await queryClient.fetchQuery({ queryKey: meQueryKey, queryFn: api.me });
      return user.role;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: UserRegister) => {
      await api.register(payload);
      // SRS 10.2 returns {id, email, role} with no token: sign in right after.
      return login(payload.email, payload.password);
    },
    [login],
  );

  const logout = useCallback(() => {
    setToken(null);
    setTokenState(null);
    queryClient.clear();
    void router.navigate({ to: "/" });
    toast.success(t.loggedOut);
  }, [queryClient, router]);

  const value = useMemo<Session>(
    () => ({
      status,
      user: me.data ?? null,
      role: me.data?.role ?? null,
      login,
      register,
      logout,
      refresh: () => queryClient.invalidateQueries({ queryKey: meQueryKey }),
    }),
    [status, me.data, login, register, logout, queryClient],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useAuth(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useAuth must be used inside AuthProvider");
  return session;
}

/**
 * Route guard. Not signed in goes to /login; the wrong role goes to its own
 * dashboard. It runs on the client only, because the session does.
 */
export function useRequireRole(roles?: UserRole[]) {
  const { status, role } = useAuth();
  const navigate = useNavigate();

  const allowed = !roles || (role != null && roles.includes(role));

  useEffect(() => {
    if (status === "loading") return;
    if (status === "anonymous") {
      void navigate({ to: "/login", search: { redirect: window.location.pathname } });
      return;
    }
    if (!allowed && role) {
      toast.error(t.guard.wrongRole);
      void navigate({ to: roleHome[role] });
    }
  }, [status, allowed, role, navigate]);

  return { ready: status === "authenticated" && allowed, status, role };
}

/**
 * Key of the "we already offered the onboarding form" flag, per account.
 *
 * The flag lives in localStorage rather than on the server because it records
 * a UI event, not a fact about the company: the company said "Plus tard", so
 * it is not asked again on this device. Whether its criteria are actually set
 * stays the API's answer (`criteria_complete`).
 */
function onboardingSeenKey(userId: string) {
  return `ghalla.onboarding.offered.${userId}`;
}

/**
 * Send a company with no supply criteria to its onboarding form, once.
 *
 * Call it from the company layout. It does nothing while the session loads,
 * nothing for a company whose criteria are set, and nothing a second time —
 * including after "Plus tard", which is a real answer (RF-E1).
 */
export function useCompanyOnboarding(enabled = true) {
  const { status, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!enabled || status !== "authenticated" || !user) return;
    if (user.role !== "company" || user.company?.criteria_complete !== false) return;
    const key = onboardingSeenKey(user.id);
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
    void navigate({ to: "/dashboard/company/onboarding", replace: true });
  }, [enabled, status, user, navigate]);
}

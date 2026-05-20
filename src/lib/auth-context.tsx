import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { defaultRightsFor, ALL_RIGHTS } from "./rights";
import type { AppUser, RightKey, RightsMap, UserType } from "./types";

interface AuthCtx {
  loading: boolean;
  session: Session | null;
  currentUser: AppUser | null;
  rights: RightsMap | null;
  error: string | null;
  signInEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpEmail: (input: { email: string; password: string; firstname: string; lastname: string; username: string }) => Promise<{ error?: string; info?: string }>;
  signInGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

async function loadUserAndRights(userId: string): Promise<{ user: AppUser | null; rights: RightsMap | null; error?: string }> {
  const { data: userRow, error: uerr } = await supabase
    .from("app_user")
    .select("userId, username, email, user_type, record_status, firstname, lastname")
    .eq("userId", userId)
    .maybeSingle();
  if (uerr) return { user: null, rights: null, error: uerr.message };
  if (!userRow) return { user: null, rights: null, error: "User record not found. Pending provisioning." };
  if (userRow.record_status !== "ACTIVE") {
    return { user: null, rights: null, error: "Your account is pending activation by an HR administrator." };
  }
  const { data: rightsRows, error: rerr } = await supabase
    .from("user_module_rights")
    .select("right_key, granted")
    .eq("userId", userId);
  let rights = defaultRightsFor(userRow.user_type as UserType);
  if (!rerr && rightsRows && rightsRows.length) {
    rights = Object.fromEntries(ALL_RIGHTS.map((r) => [r, false])) as RightsMap;
    for (const row of rightsRows as { right_key: RightKey; granted: boolean }[]) {
      rights[row.right_key] = !!row.granted;
    }
  }
  return { user: userRow as AppUser, rights };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [rights, setRights] = useState<RightsMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function handleSession(s: Session | null) {
    setSession(s);
    if (!s) {
      setCurrentUser(null);
      setRights(null);
      return;
    }
    const { user, rights, error } = await loadUserAndRights(s.user.id);
    if (error) {
      setError(error);
      await supabase.auth.signOut();
      setSession(null);
      setCurrentUser(null);
      setRights(null);
      return;
    }
    setError(null);
    setCurrentUser(user);
    setRights(rights);
  }

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, s) => {
      await handleSession(s);
      setLoading(false);
    });
    supabase.auth.getSession().then(async ({ data }) => {
      await handleSession(data.session);
      setLoading(false);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthCtx>(() => ({
    loading, session, currentUser, rights, error,
    async signInEmail(email, password) {
      setError(null);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setError(error.message); return { error: error.message }; }
      return {};
    },
    async signUpEmail({ email, password, firstname, lastname, username }) {
      setError(null);
      const { error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined,
          data: { firstname, lastname, username },
        },
      });
      if (error) { setError(error.message); return { error: error.message }; }
      return { info: "Account created. Pending activation by an HR administrator." };
    },
    async signInGoogle() {
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined,
        },
      });
    },
    async signOut() {
      await supabase.auth.signOut();
    },
    async refresh() {
      const { data } = await supabase.auth.getSession();
      await handleSession(data.session);
    },
  }), [loading, session, currentUser, rights, error]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
}
import { useEffect, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { useAuth } from "../lib/auth-context";
import { can } from "../lib/rights";
import type { RightKey, UserType } from "../lib/types";
import { AppShell } from "./AppShell";

interface Props {
  children: ReactNode;
  requireRight?: RightKey;
  requireType?: UserType[];
}

export function Protected({ children, requireRight, requireType }: Props) {
  const { loading, session, currentUser, rights } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session || !currentUser) {
      router.navigate({ to: "/login" });
    }
  }, [loading, session, currentUser, router]);

  if (loading) {
    return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  }
  if (!session || !currentUser) return null;

  if (requireType && !requireType.includes(currentUser.user_type)) {
    return (
      <AppShell>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <h2 className="text-lg font-semibold text-destructive">Access denied</h2>
          <p className="mt-1 text-sm text-muted-foreground">This page is restricted.</p>
        </div>
      </AppShell>
    );
  }
  if (requireRight && !can(rights, requireRight)) {
    return (
      <AppShell>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <h2 className="text-lg font-semibold text-destructive">Missing permission</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You do not have the <code className="font-mono">{requireRight}</code> right.
          </p>
        </div>
      </AppShell>
    );
  }

  return <AppShell>{children}</AppShell>;
}
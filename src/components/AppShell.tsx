import { Link, useRouter } from "@tanstack/react-router";
import { useAuth } from "../lib/auth-context";
import { can } from "../lib/rights";
import type { RightKey } from "../lib/types";
import type { ReactNode } from "react";

function NavLink({ to, label, show }: { to: string; label: string; show: boolean }) {
  if (!show) return null;
  return (
    <Link
      to={to}
      activeProps={{ className: "bg-primary text-primary-foreground" }}
      className="block rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent"
    >
      {label}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { currentUser, rights, signOut } = useAuth();
  const router = useRouter();
  const r = (k: RightKey) => can(rights, k);
  const isAdmin = currentUser?.user_type === "ADMIN" || currentUser?.user_type === "SUPERADMIN";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded bg-primary text-primary-foreground grid place-items-center font-bold">H</div>
            <div>
              <div className="text-sm font-semibold">Hope, Inc. HR System</div>
              <div className="text-xs text-muted-foreground">{currentUser?.user_type}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-muted-foreground">
              {currentUser?.firstname || currentUser?.username} {currentUser?.lastname || ""}
            </div>
            <button
              onClick={async () => { await signOut(); router.navigate({ to: "/login" }); }}
              className="rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent"
            >
              Logout
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl w-full px-4 py-6 flex-1 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6">
        <nav className="space-y-1">
          <NavLink to="/employees" label="Employees" show={r("EMP_VIEW")} />
          <NavLink to="/job-history" label="Job History" show={r("JH_VIEW")} />
          <NavLink to="/jobs" label="Jobs" show={r("JOB_VIEW")} />
          <NavLink to="/departments" label="Departments" show={r("DEPT_VIEW")} />
          <NavLink to="/reports" label="Reports" show={r("EMP_VIEW")} />
          {isAdmin && <NavLink to="/deleted-items" label="Deleted Items" show={true} />}
          {isAdmin && r("ADM_USER_MGMT") && <NavLink to="/admin" label="Admin" show={true} />}
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
      <footer className="border-t py-3 text-center text-xs text-muted-foreground">
        Hope, Inc. — Capstone Project · New Era University BSIT
      </footer>
    </div>
  );
}
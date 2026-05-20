import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth-context";
import { Button, Card, Input, Label } from "../components/ui-bits";
import { isSupabaseConfigured } from "../lib/supabase";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const { signInEmail, signInGoogle, session, currentUser, error } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (session && currentUser) router.navigate({ to: "/employees" });
  }, [session, currentUser, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setLocalError(null);
    const res = await signInEmail(email, password);
    setBusy(false);
    if (res.error) setLocalError(res.error);
  }

  return (
    <div className="min-h-screen grid place-items-center bg-muted p-4">
      <Card className="w-full max-w-md">
        <div className="p-6">
          <div className="mb-6 text-center">
            <div className="mx-auto h-10 w-10 rounded bg-primary text-primary-foreground grid place-items-center font-bold">H</div>
            <h1 className="mt-3 text-xl font-semibold">Hope, Inc. HR System</h1>
            <p className="text-sm text-muted-foreground">Sign in to continue</p>
          </div>
          {!isSupabaseConfigured && (
            <div className="mb-4 rounded border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-3 text-xs text-amber-900 dark:text-amber-200">
              Supabase is not configured. Copy <code>.env.example</code> to <code>.env</code> and add your project URL and anon key, then restart the dev server.
            </div>
          )}
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label>Email</Label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div>
              <Label>Password</Label>
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
            {(localError || error) && <div className="text-sm text-destructive">{localError ?? error}</div>}
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
          </form>
          <div className="my-4 flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> OR <div className="h-px flex-1 bg-border" />
          </div>
          <Button variant="secondary" className="w-full" onClick={() => signInGoogle()}>Sign in with Google</Button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            No account? <Link to="/register" className="font-medium text-foreground hover:underline">Register</Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
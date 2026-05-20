import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "../lib/auth-context";
import { Button, Card, Input, Label } from "../components/ui-bits";

export const Route = createFileRoute("/register")({ component: RegisterPage });

function RegisterPage() {
  const { signUpEmail, signInGoogle } = useAuth();
  const [form, setForm] = useState({ firstname: "", lastname: "", username: "", email: "", password: "" });
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function up<K extends keyof typeof form>(k: K) {
    return (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null); setInfo(null);
    if (form.password.length < 6) { setErr("Password must be at least 6 characters."); setBusy(false); return; }
    const r = await signUpEmail(form);
    setBusy(false);
    if (r.error) setErr(r.error); else setInfo(r.info ?? "Registered.");
  }

  return (
    <div className="min-h-screen grid place-items-center bg-muted p-4">
      <Card className="w-full max-w-md">
        <div className="p-6">
          <h1 className="text-xl font-semibold">Create an account</h1>
          <p className="text-sm text-muted-foreground">Accounts are created as <b>USER / INACTIVE</b> and require admin activation.</p>
          <form onSubmit={submit} className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>First name</Label><Input required value={form.firstname} onChange={up("firstname")} /></div>
              <div><Label>Last name</Label><Input required value={form.lastname} onChange={up("lastname")} /></div>
            </div>
            <div><Label>Username</Label><Input required value={form.username} onChange={up("username")} /></div>
            <div><Label>Email</Label><Input type="email" required value={form.email} onChange={up("email")} /></div>
            <div><Label>Password</Label><Input type="password" required minLength={6} value={form.password} onChange={up("password")} /></div>
            {err && <div className="text-sm text-destructive">{err}</div>}
            {info && <div className="text-sm text-emerald-700 dark:text-emerald-400">{info}</div>}
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Creating…" : "Register"}</Button>
          </form>
          <div className="my-4 flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> OR <div className="h-px flex-1 bg-border" />
          </div>
          <Button variant="secondary" className="w-full" onClick={() => signInGoogle()}>Register with Google</Button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Have an account? <Link to="/login" className="font-medium text-foreground hover:underline">Sign in</Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
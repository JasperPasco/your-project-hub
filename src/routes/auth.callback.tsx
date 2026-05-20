import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth-context";

export const Route = createFileRoute("/auth/callback")({ component: Callback });

function Callback() {
  const { loading, session, currentUser, error } = useAuth();
  const router = useRouter();
  const [stage, setStage] = useState("Completing sign-in…");

  useEffect(() => {
    if (loading) return;
    if (error) { setStage(error); setTimeout(() => router.navigate({ to: "/login" }), 1500); return; }
    if (session && currentUser) router.navigate({ to: "/employees" });
    else if (!session) router.navigate({ to: "/login" });
  }, [loading, session, currentUser, error, router]);

  return (
    <div className="min-h-screen grid place-items-center text-muted-foreground">
      {stage}
    </div>
  );
}
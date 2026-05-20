import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "../lib/auth-context";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { loading, session } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    router.navigate({ to: session ? "/employees" : "/login" });
  }, [loading, session, router]);
  return (
    <div className="min-h-screen grid place-items-center text-muted-foreground">
      Loading Hope, Inc. HR System…
    </div>
  );
}

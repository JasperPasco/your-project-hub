import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Protected } from "../components/Protected";
import { Badge, Button, Card, CardHeader, Select } from "../components/ui-bits";
import { useAuth } from "../lib/auth-context";
import { activateUser, deactivateUser, getUserRights, getUsers, setUserRight, setUserType } from "../lib/services/admin";
import { ALL_RIGHTS, RIGHT_LABELS, RIGHT_MODULE } from "../lib/rights";
import type { AppUser, RightKey, UserType } from "../lib/types";

export const Route = createFileRoute("/admin")({
  component: () => <Protected requireType={["ADMIN", "SUPERADMIN"]} requireRight="ADM_USER_MGMT"><AdminPage /></Protected>,
});

function AdminPage() {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [rights, setRights] = useState<Record<RightKey, boolean> | null>(null);

  async function reload() {
    try { setUsers(await getUsers()); } catch (e) { toast.error((e as Error).message); }
  }
  useEffect(() => { reload(); }, []);

  async function loadRights(u: AppUser) {
    setEditing(u);
    try { setRights(await getUserRights(u.userId)); }
    catch (e) { toast.error((e as Error).message); }
  }

  function blockedBySuperadminRule(u: AppUser) {
    // ADMIN cannot modify a SUPERADMIN account.
    return currentUser?.user_type === "ADMIN" && u.user_type === "SUPERADMIN";
  }

  async function toggleStatus(u: AppUser) {
    if (blockedBySuperadminRule(u)) { toast.error("ADMIN cannot modify a SUPERADMIN account."); return; }
    try {
      if (u.record_status === "ACTIVE") await deactivateUser(u.userId);
      else await activateUser(u.userId);
      toast.success("Updated"); reload();
    } catch (e) { toast.error((e as Error).message); }
  }

  async function changeType(u: AppUser, t: UserType) {
    if (blockedBySuperadminRule(u)) { toast.error("ADMIN cannot modify a SUPERADMIN account."); return; }
    try { await setUserType(u.userId, t); toast.success("User type changed"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  }

  async function toggleRight(r: RightKey, granted: boolean) {
    if (!editing) return;
    if (blockedBySuperadminRule(editing)) { toast.error("ADMIN cannot modify a SUPERADMIN account."); return; }
    try {
      await setUserRight(editing.userId, r, granted);
      setRights((cur) => cur ? { ...cur, [r]: granted } : cur);
      toast.success(`${r} ${granted ? "granted" : "revoked"}`);
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="User Management" />
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground"><tr>
            <th className="px-3 py-2 text-left font-medium">Username</th>
            <th className="px-3 py-2 text-left font-medium">Email</th>
            <th className="px-3 py-2 text-left font-medium">Type</th>
            <th className="px-3 py-2 text-left font-medium">Status</th>
            <th className="px-3 py-2 text-right font-medium">Actions</th>
          </tr></thead>
          <tbody>
            {users.map((u) => {
              const locked = blockedBySuperadminRule(u);
              return (
                <tr key={u.userId} className="border-t hover:bg-muted/40">
                  <td className="px-3 py-2">{u.username} {u.userId === currentUser?.userId && <Badge>you</Badge>}</td>
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">
                    <Select disabled={locked} value={u.user_type} onChange={(e) => changeType(u, e.target.value as UserType)} className="h-7 w-32">
                      <option value="USER">USER</option>
                      <option value="ADMIN">ADMIN</option>
                      <option value="SUPERADMIN">SUPERADMIN</option>
                    </Select>
                  </td>
                  <td className="px-3 py-2">{u.record_status === "ACTIVE" ? <Badge tone="success">ACTIVE</Badge> : <Badge tone="warning">INACTIVE</Badge>}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <Button size="sm" variant={u.record_status === "ACTIVE" ? "destructive" : "primary"} disabled={locked} onClick={() => toggleStatus(u)}>
                      {u.record_status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </Button>
                    <Button size="sm" variant="secondary" className="ml-1" disabled={locked} onClick={() => loadRights(u)}>Rights</Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {editing && rights && (
        <Card>
          <CardHeader title={`Rights — ${editing.username} (${editing.user_type})`} action={<Button size="sm" variant="ghost" onClick={() => { setEditing(null); setRights(null); }}>Close</Button>} />
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2">
            {ALL_RIGHTS.map((r) => (
              <label key={r} className="flex items-center gap-2 rounded border p-2">
                <input type="checkbox" checked={!!rights[r]} onChange={(e) => toggleRight(r, e.target.checked)} />
                <div className="flex-1">
                  <div className="text-sm font-medium">{RIGHT_LABELS[r]}</div>
                  <div className="text-xs text-muted-foreground font-mono">{r} · {RIGHT_MODULE[r]}</div>
                </div>
              </label>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
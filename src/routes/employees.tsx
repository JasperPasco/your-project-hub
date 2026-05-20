import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Protected } from "../components/Protected";
import { Badge, Button, Card, CardHeader, Input, Label, Modal, Select } from "../components/ui-bits";
import { useAuth } from "../lib/auth-context";
import { can } from "../lib/rights";
import {
  addEmployee, getEmployees, recoverEmployee, softDeleteEmployee, updateEmployee,
} from "../lib/services/employee";
import type { Employee } from "../lib/types";

export const Route = createFileRoute("/employees")({ component: () => <Protected requireRight="EMP_VIEW"><EmployeesPage /></Protected> });

const emptyEmp: Omit<Employee, "record_status" | "stamp"> = {
  empno: "", lastname: "", firstname: "", gender: "M", birthdate: "", hiredate: "", sepdate: null as any,
};

function EmployeesPage() {
  const { currentUser, rights } = useAuth();
  const [rows, setRows] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<Employee | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyEmp);

  const isAdmin = currentUser?.user_type !== "USER";
  const showStamp = isAdmin;

  async function reload() {
    if (!currentUser) return;
    setLoading(true);
    try { setRows(await getEmployees(currentUser.user_type)); }
    catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  }

  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [currentUser?.user_type]);

  const filtered = useMemo(() => {
    const q = filter.toLowerCase();
    return rows.filter((r) =>
      [r.empno, r.firstname, r.lastname].some((v) => (v ?? "").toLowerCase().includes(q)),
    );
  }, [rows, filter]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    try {
      if (editing) {
        await updateEmployee(editing.empno, draft, currentUser.userId);
        toast.success("Employee updated");
      } else {
        await addEmployee(draft, currentUser.userId);
        toast.success("Employee added");
      }
      setAdding(false); setEditing(null); setDraft(emptyEmp);
      reload();
    } catch (err) { toast.error((err as Error).message); }
  }

  async function onDelete(emp: Employee) {
    if (!currentUser) return;
    if (!confirm(`Soft-delete employee ${emp.empno}? Job history will be deactivated too.`)) return;
    try { await softDeleteEmployee(emp.empno, currentUser.userId); toast.success("Soft-deleted"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  }
  async function onRecover(emp: Employee) {
    if (!currentUser) return;
    try { await recoverEmployee(emp.empno, currentUser.userId); toast.success("Recovered"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Employees"
          action={
            <div className="flex items-center gap-2">
              <Input placeholder="Search…" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 w-48" />
              {can(rights, "EMP_ADD") && (
                <Button size="sm" onClick={() => { setAdding(true); setEditing(null); setDraft(emptyEmp); }}>+ New</Button>
              )}
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">EmpNo</th>
                <th className="px-3 py-2 text-left font-medium">Name</th>
                <th className="px-3 py-2 text-left font-medium">Gender</th>
                <th className="px-3 py-2 text-left font-medium">Birthdate</th>
                <th className="px-3 py-2 text-left font-medium">Hire</th>
                <th className="px-3 py-2 text-left font-medium">Sep</th>
                <th className="px-3 py-2 text-left font-medium">Status</th>
                {showStamp && <th className="px-3 py-2 text-left font-medium">Stamp</th>}
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">Loading…</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">No employees.</td></tr>}
              {filtered.map((r) => (
                <tr key={r.empno} className="border-t hover:bg-muted/40">
                  <td className="px-3 py-2 font-mono">{r.empno}</td>
                  <td className="px-3 py-2">{r.lastname}, {r.firstname}</td>
                  <td className="px-3 py-2">{r.gender}</td>
                  <td className="px-3 py-2">{r.birthdate}</td>
                  <td className="px-3 py-2">{r.hiredate}</td>
                  <td className="px-3 py-2">{r.sepdate ?? "—"}</td>
                  <td className="px-3 py-2">
                    {r.record_status === "ACTIVE" ? <Badge tone="success">ACTIVE</Badge> : <Badge tone="danger">INACTIVE</Badge>}
                  </td>
                  {showStamp && <td className="px-3 py-2 text-xs text-muted-foreground">{r.stamp}</td>}
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {r.record_status === "ACTIVE" && can(rights, "EMP_EDIT") && (
                      <Button size="sm" variant="secondary" onClick={() => { setEditing(r); setDraft({ ...r, sepdate: r.sepdate ?? "" }); setAdding(false); }}>Edit</Button>
                    )}
                    {r.record_status === "ACTIVE" && can(rights, "EMP_DEL") && (
                      <Button size="sm" variant="destructive" className="ml-1" onClick={() => onDelete(r)}>Delete</Button>
                    )}
                    {r.record_status === "INACTIVE" && isAdmin && (
                      <Button size="sm" variant="secondary" onClick={() => onRecover(r)}>Recover</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); }} title={editing ? `Edit ${editing.empno}` : "New Employee"}>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Emp No (5 chars)</Label><Input required maxLength={5} disabled={!!editing} value={draft.empno} onChange={(e) => setDraft({ ...draft, empno: e.target.value })} /></div>
            <div><Label>Gender</Label>
              <Select value={draft.gender ?? "M"} onChange={(e) => setDraft({ ...draft, gender: e.target.value as "M" | "F" })}>
                <option value="M">Male</option><option value="F">Female</option>
              </Select>
            </div>
            <div><Label>First name</Label><Input required value={draft.firstname ?? ""} onChange={(e) => setDraft({ ...draft, firstname: e.target.value })} /></div>
            <div><Label>Last name</Label><Input required value={draft.lastname ?? ""} onChange={(e) => setDraft({ ...draft, lastname: e.target.value })} /></div>
            <div><Label>Birthdate</Label><Input type="date" value={draft.birthdate ?? ""} onChange={(e) => setDraft({ ...draft, birthdate: e.target.value })} /></div>
            <div><Label>Hire date</Label><Input type="date" value={draft.hiredate ?? ""} onChange={(e) => setDraft({ ...draft, hiredate: e.target.value })} /></div>
            <div className="col-span-2"><Label>Separation date</Label>
              <Input type="date" value={draft.sepdate ?? ""} onChange={(e) => setDraft({ ...draft, sepdate: e.target.value || (null as any) })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setAdding(false); setEditing(null); }}>Cancel</Button>
            <Button type="submit">{editing ? "Save" : "Create"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
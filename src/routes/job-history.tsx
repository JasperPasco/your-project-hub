import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Protected } from "../components/Protected";
import { Badge, Button, Card, CardHeader, Input, Label, Modal, Select } from "../components/ui-bits";
import { useAuth } from "../lib/auth-context";
import { can } from "../lib/rights";
import {
  addJobHistory, getJobHistory, recoverJobHistory, softDeleteJobHistory, updateJobHistory,
} from "../lib/services/jobHistory";
import { getEmployees } from "../lib/services/employee";
import { getJobs } from "../lib/services/job";
import { getDepartments } from "../lib/services/department";
import type { JobHistory } from "../lib/types";

export const Route = createFileRoute("/job-history")({ component: () => <Protected requireRight="JH_VIEW"><JobHistoryPage /></Protected> });

function JobHistoryPage() {
  const { currentUser, rights } = useAuth();
  const [rows, setRows] = useState<JobHistory[]>([]);
  const [emps, setEmps] = useState<{ empno: string; name: string }[]>([]);
  const [jobs, setJobs] = useState<{ code: string; desc: string }[]>([]);
  const [depts, setDepts] = useState<{ code: string; name: string }[]>([]);
  const [filterEmp, setFilterEmp] = useState<string>("");
  const [editing, setEditing] = useState<JobHistory | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Omit<JobHistory, "id" | "record_status" | "stamp">>({
    empno: "", effdate: "", jobcode: "", deptcode: "", salary: 0,
  });

  const isAdmin = currentUser?.user_type !== "USER";

  async function reload() {
    if (!currentUser) return;
    try {
      const [jh, e, j, d] = await Promise.all([
        getJobHistory(filterEmp || null, currentUser.user_type),
        getEmployees(currentUser.user_type),
        getJobs(currentUser.user_type),
        getDepartments(currentUser.user_type),
      ]);
      setRows(jh);
      setEmps(e.map((x) => ({ empno: x.empno, name: `${x.empno} — ${x.lastname}, ${x.firstname}` })));
      setJobs(j.map((x) => ({ code: x.jobcode, desc: x.jobdesc ?? "" })));
      setDepts(d.map((x) => ({ code: x.deptcode, name: x.deptname ?? "" })));
    } catch (e) { toast.error((e as Error).message); }
  }
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [currentUser?.user_type, filterEmp]);

  const empMap = useMemo(() => Object.fromEntries(emps.map((e) => [e.empno, e.name])), [emps]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    try {
      if (editing) await updateJobHistory(editing.id, draft, currentUser.userId);
      else await addJobHistory(draft, currentUser.userId);
      toast.success("Saved"); setAdding(false); setEditing(null); reload();
    } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Job History"
          action={
            <div className="flex items-center gap-2">
              <Select className="h-8 w-56" value={filterEmp} onChange={(e) => setFilterEmp(e.target.value)}>
                <option value="">All employees</option>
                {emps.map((e) => <option key={e.empno} value={e.empno}>{e.name}</option>)}
              </Select>
              {can(rights, "JH_ADD") && (
                <Button size="sm" onClick={() => { setAdding(true); setEditing(null); setDraft({ empno: filterEmp, effdate: "", jobcode: jobs[0]?.code ?? "", deptcode: depts[0]?.code ?? "", salary: 0 }); }}>+ New</Button>
              )}
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Employee</th>
                <th className="px-3 py-2 text-left font-medium">Effective</th>
                <th className="px-3 py-2 text-left font-medium">Job</th>
                <th className="px-3 py-2 text-left font-medium">Dept</th>
                <th className="px-3 py-2 text-right font-medium">Salary</th>
                <th className="px-3 py-2 text-left font-medium">Status</th>
                {isAdmin && <th className="px-3 py-2 text-left font-medium">Stamp</th>}
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No records.</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} className="border-t hover:bg-muted/40">
                  <td className="px-3 py-2">{empMap[r.empno] ?? r.empno}</td>
                  <td className="px-3 py-2">{r.effdate}</td>
                  <td className="px-3 py-2 font-mono">{r.jobcode}</td>
                  <td className="px-3 py-2 font-mono">{r.deptcode}</td>
                  <td className="px-3 py-2 text-right">{Number(r.salary).toLocaleString()}</td>
                  <td className="px-3 py-2">{r.record_status === "ACTIVE" ? <Badge tone="success">ACTIVE</Badge> : <Badge tone="danger">INACTIVE</Badge>}</td>
                  {isAdmin && <td className="px-3 py-2 text-xs text-muted-foreground">{r.stamp}</td>}
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {r.record_status === "ACTIVE" && can(rights, "JH_EDIT") && (
                      <Button size="sm" variant="secondary" onClick={() => { setEditing(r); setDraft({ empno: r.empno, effdate: r.effdate, jobcode: r.jobcode, deptcode: r.deptcode, salary: r.salary }); }}>Edit</Button>
                    )}
                    {r.record_status === "ACTIVE" && can(rights, "JH_DEL") && (
                      <Button size="sm" variant="destructive" className="ml-1" onClick={async () => {
                        if (!confirm("Soft-delete this job history row?")) return;
                        try { await softDeleteJobHistory(r.id, currentUser!.userId); toast.success("Soft-deleted"); reload(); }
                        catch (e) { toast.error((e as Error).message); }
                      }}>Delete</Button>
                    )}
                    {r.record_status === "INACTIVE" && isAdmin && (
                      <Button size="sm" variant="secondary" onClick={async () => {
                        try { await recoverJobHistory(r.id, currentUser!.userId); toast.success("Recovered"); reload(); }
                        catch (e) { toast.error((e as Error).message); }
                      }}>Recover</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); }} title={editing ? `Edit history #${editing.id}` : "New Job History"}>
        <form onSubmit={onSubmit} className="space-y-3">
          <div><Label>Employee</Label>
            <Select required value={draft.empno} onChange={(e) => setDraft({ ...draft, empno: e.target.value })}>
              <option value="">Select…</option>
              {emps.map((e) => <option key={e.empno} value={e.empno}>{e.name}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Effective date</Label><Input type="date" required value={draft.effdate} onChange={(e) => setDraft({ ...draft, effdate: e.target.value })} /></div>
            <div><Label>Salary</Label><Input type="number" min={0} step="0.01" required value={draft.salary} onChange={(e) => setDraft({ ...draft, salary: Number(e.target.value) })} /></div>
            <div><Label>Job</Label>
              <Select required value={draft.jobcode} onChange={(e) => setDraft({ ...draft, jobcode: e.target.value })}>
                <option value="">Select…</option>
                {jobs.map((j) => <option key={j.code} value={j.code}>{j.code} — {j.desc}</option>)}
              </Select>
            </div>
            <div><Label>Department</Label>
              <Select required value={draft.deptcode} onChange={(e) => setDraft({ ...draft, deptcode: e.target.value })}>
                <option value="">Select…</option>
                {depts.map((d) => <option key={d.code} value={d.code}>{d.code} — {d.name}</option>)}
              </Select>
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
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Protected } from "../components/Protected";
import { Badge, Button, Card, CardHeader } from "../components/ui-bits";
import { useAuth } from "../lib/auth-context";
import { getEmployees, recoverEmployee } from "../lib/services/employee";
import { getJobs, recoverJob } from "../lib/services/job";
import { getDepartments, recoverDepartment } from "../lib/services/department";
import { getJobHistory, recoverJobHistory } from "../lib/services/jobHistory";

export const Route = createFileRoute("/deleted-items")({
  component: () => <Protected requireType={["ADMIN", "SUPERADMIN"]}><DeletedItemsPage /></Protected>,
});

function DeletedItemsPage() {
  const { currentUser } = useAuth();
  const [emps, setEmps] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [depts, setDepts] = useState<any[]>([]);
  const [jh, setJh] = useState<any[]>([]);

  async function reload() {
    if (!currentUser) return;
    const ut = currentUser.user_type;
    const [e, j, d, h] = await Promise.all([
      getEmployees(ut), getJobs(ut), getDepartments(ut), getJobHistory(null, ut),
    ]);
    setEmps(e.filter((x) => x.record_status === "INACTIVE"));
    setJobs(j.filter((x) => x.record_status === "INACTIVE"));
    setDepts(d.filter((x) => x.record_status === "INACTIVE"));
    setJh(h.filter((x) => x.record_status === "INACTIVE"));
  }
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [currentUser?.user_type]);

  function section<T extends Record<string, any>>(title: string, rows: T[], keyOf: (r: T) => string, recover: (r: T) => Promise<void>, cols: { label: string; get: (r: T) => any }[]) {
    return (
      <Card>
        <CardHeader title={`${title} (${rows.length})`} />
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>{cols.map((c) => <th key={c.label} className="px-3 py-2 text-left font-medium">{c.label}</th>)}<th className="px-3 py-2 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={cols.length + 1} className="p-4 text-center text-muted-foreground">None.</td></tr>}
            {rows.map((r) => (
              <tr key={keyOf(r)} className="border-t">
                {cols.map((c) => <td key={c.label} className="px-3 py-2">{c.get(r)}</td>)}
                <td className="px-3 py-2 text-right">
                  <Button size="sm" variant="secondary" onClick={async () => {
                    try { await recover(r); toast.success("Recovered"); reload(); }
                    catch (e) { toast.error((e as Error).message); }
                  }}>Recover</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    );
  }

  if (!currentUser) return null;
  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">Soft-deleted records, visible only to ADMIN / SUPERADMIN. Recovering an employee also cascades to their job history.</div>
      {section("Employees", emps, (r) => r.empno, (r) => recoverEmployee(r.empno, currentUser.userId), [
        { label: "EmpNo", get: (r) => <span className="font-mono">{r.empno}</span> },
        { label: "Name", get: (r) => `${r.lastname}, ${r.firstname}` },
        { label: "Status", get: () => <Badge tone="danger">INACTIVE</Badge> },
      ])}
      {section("Job History", jh, (r) => String(r.id), (r) => recoverJobHistory(r.id, currentUser.userId), [
        { label: "EmpNo", get: (r) => <span className="font-mono">{r.empno}</span> },
        { label: "Eff", get: (r) => r.effdate },
        { label: "Job/Dept", get: (r) => `${r.jobcode} / ${r.deptcode}` },
        { label: "Salary", get: (r) => Number(r.salary).toLocaleString() },
      ])}
      {section("Jobs", jobs, (r) => r.jobcode, (r) => recoverJob(r.jobcode, currentUser.userId), [
        { label: "Code", get: (r) => <span className="font-mono">{r.jobcode}</span> },
        { label: "Description", get: (r) => r.jobdesc },
      ])}
      {section("Departments", depts, (r) => r.deptcode, (r) => recoverDepartment(r.deptcode, currentUser.userId), [
        { label: "Code", get: (r) => <span className="font-mono">{r.deptcode}</span> },
        { label: "Name", get: (r) => r.deptname },
      ])}
    </div>
  );
}
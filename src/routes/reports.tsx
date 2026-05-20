import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Protected } from "../components/Protected";
import { Card, CardHeader } from "../components/ui-bits";
import { getHeadcountByDept, getSalarySummaryByJob, type HeadcountRow, type SalarySummaryRow } from "../lib/services/reports";

export const Route = createFileRoute("/reports")({ component: () => <Protected requireRight="EMP_VIEW"><ReportsPage /></Protected> });

function ReportsPage() {
  const [headcount, setHeadcount] = useState<HeadcountRow[]>([]);
  const [salary, setSalary] = useState<SalarySummaryRow[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [h, s] = await Promise.all([getHeadcountByDept(), getSalarySummaryByJob()]);
        setHeadcount(h); setSalary(s);
      } catch (e) { toast.error((e as Error).message); }
    })();
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader title="Headcount by Department" />
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground"><tr>
            <th className="px-3 py-2 text-left font-medium">Dept</th>
            <th className="px-3 py-2 text-left font-medium">Name</th>
            <th className="px-3 py-2 text-right font-medium">Headcount</th>
          </tr></thead>
          <tbody>
            {headcount.map((r) => (
              <tr key={r.deptcode} className="border-t"><td className="px-3 py-2 font-mono">{r.deptcode}</td><td className="px-3 py-2">{r.deptname}</td><td className="px-3 py-2 text-right">{r.headcount}</td></tr>
            ))}
            {headcount.length === 0 && <tr><td colSpan={3} className="p-4 text-center text-muted-foreground">No data (run the SQL bundle to create views).</td></tr>}
          </tbody>
        </table>
      </Card>
      <Card>
        <CardHeader title="Salary Summary by Job" />
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground"><tr>
            <th className="px-3 py-2 text-left font-medium">Job</th>
            <th className="px-3 py-2 text-left font-medium">Description</th>
            <th className="px-3 py-2 text-right font-medium">Min</th>
            <th className="px-3 py-2 text-right font-medium">Avg</th>
            <th className="px-3 py-2 text-right font-medium">Max</th>
          </tr></thead>
          <tbody>
            {salary.map((r) => (
              <tr key={r.jobcode} className="border-t">
                <td className="px-3 py-2 font-mono">{r.jobcode}</td>
                <td className="px-3 py-2">{r.jobdesc}</td>
                <td className="px-3 py-2 text-right">{Number(r.minsalary).toLocaleString()}</td>
                <td className="px-3 py-2 text-right">{Number(r.avgsalary).toLocaleString()}</td>
                <td className="px-3 py-2 text-right">{Number(r.maxsalary).toLocaleString()}</td>
              </tr>
            ))}
            {salary.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No data.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Protected } from "../components/Protected";
import { Badge, Button, Card, CardHeader, Input, Label, Modal } from "../components/ui-bits";
import { useAuth } from "../lib/auth-context";
import { can } from "../lib/rights";
import { addJob, getJobs, recoverJob, softDeleteJob, updateJob } from "../lib/services/job";
import type { Job } from "../lib/types";

export const Route = createFileRoute("/jobs")({ component: () => <Protected requireRight="JOB_VIEW"><JobsPage /></Protected> });

function JobsPage() {
  const { currentUser, rights } = useAuth();
  const [rows, setRows] = useState<Job[]>([]);
  const [editing, setEditing] = useState<Job | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ jobcode: "", jobdesc: "" });
  const isAdmin = currentUser?.user_type !== "USER";

  async function reload() {
    if (!currentUser) return;
    try { setRows(await getJobs(currentUser.user_type)); } catch (e) { toast.error((e as Error).message); }
  }
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [currentUser?.user_type]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    try {
      if (editing) await updateJob(editing.jobcode, { jobdesc: draft.jobdesc }, currentUser.userId);
      else await addJob({ jobcode: draft.jobcode, jobdesc: draft.jobdesc }, currentUser.userId);
      toast.success("Saved"); setAdding(false); setEditing(null); reload();
    } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Jobs" action={can(rights, "JOB_ADD") ? <Button size="sm" onClick={() => { setAdding(true); setEditing(null); setDraft({ jobcode: "", jobdesc: "" }); }}>+ New</Button> : null} />
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Code</th>
              <th className="px-3 py-2 text-left font-medium">Description</th>
              <th className="px-3 py-2 text-left font-medium">Status</th>
              {isAdmin && <th className="px-3 py-2 text-left font-medium">Stamp</th>}
              <th className="px-3 py-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.jobcode} className="border-t hover:bg-muted/40">
                <td className="px-3 py-2 font-mono">{r.jobcode}</td>
                <td className="px-3 py-2">{r.jobdesc}</td>
                <td className="px-3 py-2">{r.record_status === "ACTIVE" ? <Badge tone="success">ACTIVE</Badge> : <Badge tone="danger">INACTIVE</Badge>}</td>
                {isAdmin && <td className="px-3 py-2 text-xs text-muted-foreground">{r.stamp}</td>}
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {r.record_status === "ACTIVE" && can(rights, "JOB_EDIT") && (
                    <Button size="sm" variant="secondary" onClick={() => { setEditing(r); setDraft({ jobcode: r.jobcode, jobdesc: r.jobdesc ?? "" }); }}>Edit</Button>
                  )}
                  {r.record_status === "ACTIVE" && can(rights, "JOB_DEL") && (
                    <Button size="sm" variant="destructive" className="ml-1" onClick={async () => {
                      if (!confirm("Soft-delete this job?")) return;
                      try { await softDeleteJob(r.jobcode, currentUser!.userId); toast.success("Soft-deleted"); reload(); }
                      catch (e) { toast.error((e as Error).message); }
                    }}>Delete</Button>
                  )}
                  {r.record_status === "INACTIVE" && isAdmin && (
                    <Button size="sm" variant="secondary" onClick={async () => {
                      try { await recoverJob(r.jobcode, currentUser!.userId); toast.success("Recovered"); reload(); }
                      catch (e) { toast.error((e as Error).message); }
                    }}>Recover</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Modal open={adding || !!editing} onClose={() => { setAdding(false); setEditing(null); }} title={editing ? `Edit ${editing.jobcode}` : "New Job"}>
        <form onSubmit={onSubmit} className="space-y-3">
          <div><Label>Code</Label><Input required maxLength={6} disabled={!!editing} value={draft.jobcode} onChange={(e) => setDraft({ ...draft, jobcode: e.target.value.toUpperCase() })} /></div>
          <div><Label>Description</Label><Input required value={draft.jobdesc} onChange={(e) => setDraft({ ...draft, jobdesc: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setAdding(false); setEditing(null); }}>Cancel</Button>
            <Button type="submit">{editing ? "Save" : "Create"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
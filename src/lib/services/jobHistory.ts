import { supabase } from "../supabase";
import { stampString } from "./common";
import type { JobHistory, UserType } from "../types";

export async function getJobHistory(empno: string | null, userType: UserType): Promise<JobHistory[]> {
  let q = supabase.from("job_history").select("*").order("effdate", { ascending: false });
  if (empno) q = q.eq("empno", empno);
  if (userType === "USER") q = q.eq("record_status", "ACTIVE");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as JobHistory[];
}

export async function addJobHistory(jh: Omit<JobHistory, "id" | "record_status" | "stamp">, userId: string) {
  const { error } = await supabase.from("job_history").insert({
    ...jh, record_status: "ACTIVE", stamp: stampString(userId, "ADD"),
  });
  if (error) throw new Error(error.message);
}

export async function updateJobHistory(id: number, patch: Partial<JobHistory>, userId: string) {
  const { error } = await supabase.from("job_history")
    .update({ ...patch, stamp: stampString(userId, "EDIT") })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function softDeleteJobHistory(id: number, userId: string) {
  const { error } = await supabase.from("job_history")
    .update({ record_status: "INACTIVE", stamp: stampString(userId, "SOFTDEL") })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function recoverJobHistory(id: number, userId: string) {
  const { error } = await supabase.from("job_history")
    .update({ record_status: "ACTIVE", stamp: stampString(userId, "RECOVER") })
    .eq("id", id);
  if (error) throw new Error(error.message);
}
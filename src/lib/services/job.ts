import { supabase } from "../supabase";
import { stampString } from "./common";
import type { Job, UserType } from "../types";

export async function getJobs(userType: UserType): Promise<Job[]> {
  let q = supabase.from("job").select("*").order("jobcode");
  if (userType === "USER") q = q.eq("record_status", "ACTIVE");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Job[];
}

export async function addJob(j: Omit<Job, "record_status" | "stamp">, userId: string) {
  const { error } = await supabase.from("job").insert({
    ...j, record_status: "ACTIVE", stamp: stampString(userId, "ADD"),
  });
  if (error) throw new Error(error.message);
}
export async function updateJob(jobcode: string, patch: Partial<Job>, userId: string) {
  const { error } = await supabase.from("job").update({ ...patch, stamp: stampString(userId, "EDIT") }).eq("jobcode", jobcode);
  if (error) throw new Error(error.message);
}
export async function softDeleteJob(jobcode: string, userId: string) {
  const { error } = await supabase.from("job").update({ record_status: "INACTIVE", stamp: stampString(userId, "SOFTDEL") }).eq("jobcode", jobcode);
  if (error) throw new Error(error.message);
}
export async function recoverJob(jobcode: string, userId: string) {
  const { error } = await supabase.from("job").update({ record_status: "ACTIVE", stamp: stampString(userId, "RECOVER") }).eq("jobcode", jobcode);
  if (error) throw new Error(error.message);
}
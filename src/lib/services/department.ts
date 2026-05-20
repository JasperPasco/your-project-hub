import { supabase } from "../supabase";
import { stampString } from "./common";
import type { Department, UserType } from "../types";

export async function getDepartments(userType: UserType): Promise<Department[]> {
  let q = supabase.from("department").select("*").order("deptcode");
  if (userType === "USER") q = q.eq("record_status", "ACTIVE");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Department[];
}

export async function addDepartment(d: Omit<Department, "record_status" | "stamp">, userId: string) {
  const { error } = await supabase.from("department").insert({
    ...d, record_status: "ACTIVE", stamp: stampString(userId, "ADD"),
  });
  if (error) throw new Error(error.message);
}
export async function updateDepartment(deptcode: string, patch: Partial<Department>, userId: string) {
  const { error } = await supabase.from("department").update({ ...patch, stamp: stampString(userId, "EDIT") }).eq("deptcode", deptcode);
  if (error) throw new Error(error.message);
}
export async function softDeleteDepartment(deptcode: string, userId: string) {
  const { error } = await supabase.from("department").update({ record_status: "INACTIVE", stamp: stampString(userId, "SOFTDEL") }).eq("deptcode", deptcode);
  if (error) throw new Error(error.message);
}
export async function recoverDepartment(deptcode: string, userId: string) {
  const { error } = await supabase.from("department").update({ record_status: "ACTIVE", stamp: stampString(userId, "RECOVER") }).eq("deptcode", deptcode);
  if (error) throw new Error(error.message);
}
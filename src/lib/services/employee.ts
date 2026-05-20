import { supabase } from "../supabase";
import { stampString } from "./common";
import type { Employee, UserType } from "../types";

export async function getEmployees(userType: UserType): Promise<Employee[]> {
  let q = supabase.from("employee").select("*").order("empno");
  if (userType === "USER") q = q.eq("record_status", "ACTIVE");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Employee[];
}

export async function getEmployee(empno: string): Promise<Employee | null> {
  const { data, error } = await supabase.from("employee").select("*").eq("empno", empno).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Employee) ?? null;
}

export async function addEmployee(e: Omit<Employee, "record_status" | "stamp">, userId: string) {
  const { error } = await supabase.from("employee").insert({
    ...e, record_status: "ACTIVE", stamp: stampString(userId, "ADD"),
  });
  if (error) throw new Error(error.message);
}

export async function updateEmployee(empno: string, patch: Partial<Employee>, userId: string) {
  const { error } = await supabase.from("employee")
    .update({ ...patch, stamp: stampString(userId, "EDIT") })
    .eq("empno", empno);
  if (error) throw new Error(error.message);
}

/** Soft-delete: NEVER uses the DELETE keyword. Cascade to jobHistory handled by DB trigger. */
export async function softDeleteEmployee(empno: string, userId: string) {
  const { error } = await supabase.from("employee")
    .update({ record_status: "INACTIVE", stamp: stampString(userId, "SOFTDEL") })
    .eq("empno", empno);
  if (error) throw new Error(error.message);
}

export async function recoverEmployee(empno: string, userId: string) {
  const { error } = await supabase.from("employee")
    .update({ record_status: "ACTIVE", stamp: stampString(userId, "RECOVER") })
    .eq("empno", empno);
  if (error) throw new Error(error.message);
}
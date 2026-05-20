import { supabase } from "../supabase";
import type { AppUser, RightKey, UserType } from "../types";
import { ALL_RIGHTS } from "../rights";

export async function getUsers(): Promise<AppUser[]> {
  const { data, error } = await supabase
    .from("app_user")
    .select("userId, username, email, user_type, record_status, firstname, lastname")
    .order("username");
  if (error) throw new Error(error.message);
  return (data ?? []) as AppUser[];
}

export async function activateUser(userId: string) {
  const { error } = await supabase.from("app_user").update({ record_status: "ACTIVE" }).eq("userId", userId);
  if (error) throw new Error(error.message);
}
export async function deactivateUser(userId: string) {
  const { error } = await supabase.from("app_user").update({ record_status: "INACTIVE" }).eq("userId", userId);
  if (error) throw new Error(error.message);
}
export async function setUserType(userId: string, user_type: UserType) {
  const { error } = await supabase.from("app_user").update({ user_type }).eq("userId", userId);
  if (error) throw new Error(error.message);
}

export async function getUserRights(userId: string): Promise<Record<RightKey, boolean>> {
  const { data, error } = await supabase.from("user_module_rights").select("right_key, granted").eq("userId", userId);
  if (error) throw new Error(error.message);
  const map = Object.fromEntries(ALL_RIGHTS.map((r) => [r, false])) as Record<RightKey, boolean>;
  for (const row of data ?? []) map[(row as any).right_key as RightKey] = !!(row as any).granted;
  return map;
}

export async function setUserRight(userId: string, right: RightKey, granted: boolean) {
  const { error } = await supabase
    .from("user_module_rights")
    .upsert({ userId, right_key: right, granted }, { onConflict: "userId,right_key" });
  if (error) throw new Error(error.message);
}
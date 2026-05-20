import { supabase } from "../supabase";
import type { UserType } from "../types";

export function stampString(userId: string, action: string) {
  return `${action} ${userId.slice(0, 8)} ${new Date().toISOString()}`;
}

/** Apply soft-delete visibility: USER never sees INACTIVE rows. */
export function applyVisibility<T extends { record_status?: string }>(
  query: ReturnType<typeof supabase.from>,
  userType: UserType | undefined,
) {
  if (!userType || userType === "USER") {
    return (query as any).eq("record_status", "ACTIVE");
  }
  return query;
}

export type ServiceResult<T> = { data: T | null; error: string | null };
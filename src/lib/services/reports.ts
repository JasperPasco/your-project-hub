import { supabase } from "../supabase";

export interface HeadcountRow { deptcode: string; deptname: string | null; headcount: number; }
export interface SalarySummaryRow { jobcode: string; jobdesc: string | null; minsalary: number; maxsalary: number; avgsalary: number; }

export async function getHeadcountByDept(): Promise<HeadcountRow[]> {
  const { data, error } = await supabase.from("headcount_by_dept").select("*");
  if (error) throw new Error(error.message);
  return (data ?? []) as HeadcountRow[];
}
export async function getSalarySummaryByJob(): Promise<SalarySummaryRow[]> {
  const { data, error } = await supabase.from("salary_summary_by_job").select("*");
  if (error) throw new Error(error.message);
  return (data ?? []) as SalarySummaryRow[];
}
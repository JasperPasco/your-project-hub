import type { RightKey, RightsMap, UserType } from "./types";

export const ALL_RIGHTS: RightKey[] = [
  "EMP_VIEW","EMP_ADD","EMP_EDIT","EMP_DEL",
  "JH_VIEW","JH_ADD","JH_EDIT","JH_DEL",
  "JOB_VIEW","JOB_ADD","JOB_EDIT","JOB_DEL",
  "DEPT_VIEW","DEPT_ADD","DEPT_EDIT","DEPT_DEL",
  "ADM_USER_MGMT",
];

export const RIGHT_LABELS: Record<RightKey, string> = {
  EMP_VIEW: "View Employee", EMP_ADD: "Add Employee", EMP_EDIT: "Edit Employee", EMP_DEL: "Soft Delete Employee",
  JH_VIEW: "View Job History", JH_ADD: "Add Job History", JH_EDIT: "Edit Job History", JH_DEL: "Soft Delete Job History",
  JOB_VIEW: "View Job", JOB_ADD: "Add Job", JOB_EDIT: "Edit Job", JOB_DEL: "Soft Delete Job",
  DEPT_VIEW: "View Department", DEPT_ADD: "Add Department", DEPT_EDIT: "Edit Department", DEPT_DEL: "Soft Delete Department",
  ADM_USER_MGMT: "Admin User Management",
};

export const RIGHT_MODULE: Record<RightKey, string> = {
  EMP_VIEW: "Emp_Mod", EMP_ADD: "Emp_Mod", EMP_EDIT: "Emp_Mod", EMP_DEL: "Emp_Mod",
  JH_VIEW: "JH_Mod", JH_ADD: "JH_Mod", JH_EDIT: "JH_Mod", JH_DEL: "JH_Mod",
  JOB_VIEW: "Job_Mod", JOB_ADD: "Job_Mod", JOB_EDIT: "Job_Mod", JOB_DEL: "Job_Mod",
  DEPT_VIEW: "Dept_Mod", DEPT_ADD: "Dept_Mod", DEPT_EDIT: "Dept_Mod", DEPT_DEL: "Dept_Mod",
  ADM_USER_MGMT: "Adm_Mod",
};

export function defaultRightsFor(userType: UserType): RightsMap {
  const map = Object.fromEntries(ALL_RIGHTS.map((r) => [r, false])) as RightsMap;
  if (userType === "SUPERADMIN" || userType === "ADMIN") {
    for (const r of ALL_RIGHTS) map[r] = true;
    if (userType === "ADMIN") map.ADM_USER_MGMT = false; // ADMIN can manage users but cannot touch SUPERADMIN (enforced in service)
    if (userType === "ADMIN") map.ADM_USER_MGMT = true; // ADMIN does have user mgmt rights, but restricted to non-superadmin
  } else {
    // USER: VIEW only on the four HR modules; no admin
    map.EMP_VIEW = true; map.JH_VIEW = true; map.JOB_VIEW = true; map.DEPT_VIEW = true;
  }
  return map;
}

export function can(rights: RightsMap | null, right: RightKey): boolean {
  return !!rights?.[right];
}
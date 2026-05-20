export type UserType = "USER" | "ADMIN" | "SUPERADMIN";
export type RecordStatus = "ACTIVE" | "INACTIVE";

export interface AppUser {
  userId: string;
  username: string;
  email: string;
  user_type: UserType;
  record_status: RecordStatus;
  firstname?: string | null;
  lastname?: string | null;
}

export interface Employee {
  empno: string;
  lastname: string | null;
  firstname: string | null;
  gender: "M" | "F" | null;
  birthdate: string | null;
  hiredate: string | null;
  sepdate: string | null;
  record_status: RecordStatus;
  stamp?: string | null;
}

export interface JobHistory {
  id: number;
  empno: string;
  effdate: string;
  jobcode: string;
  deptcode: string;
  salary: number;
  record_status: RecordStatus;
  stamp?: string | null;
}

export interface Job {
  jobcode: string;
  jobdesc: string | null;
  record_status: RecordStatus;
  stamp?: string | null;
}

export interface Department {
  deptcode: string;
  deptname: string | null;
  record_status: RecordStatus;
  stamp?: string | null;
}

export type RightKey =
  | "EMP_VIEW" | "EMP_ADD" | "EMP_EDIT" | "EMP_DEL"
  | "JH_VIEW"  | "JH_ADD"  | "JH_EDIT"  | "JH_DEL"
  | "JOB_VIEW" | "JOB_ADD" | "JOB_EDIT" | "JOB_DEL"
  | "DEPT_VIEW"| "DEPT_ADD"| "DEPT_EDIT"| "DEPT_DEL"
  | "ADM_USER_MGMT";

export type RightsMap = Record<RightKey, boolean>;
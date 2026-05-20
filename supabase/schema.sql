-- =====================================================================
-- Hope, Inc. HR System — Supabase schema bundle
-- Run in your team's Supabase SQL editor (in order).
-- Frontend column names are lowercase to match unquoted Postgres identifiers.
-- ABSOLUTE RULE: no DELETE statements anywhere — soft delete only.
-- =====================================================================

-- 0. Extensions ---------------------------------------------------------
create extension if not exists pgcrypto;

-- 1. Enums --------------------------------------------------------------
do $$ begin
  create type user_type as enum ('USER','ADMIN','SUPERADMIN');
exception when duplicate_object then null; end $$;

do $$ begin
  create type record_status as enum ('ACTIVE','INACTIVE');
exception when duplicate_object then null; end $$;

-- 2. App user ------------------------------------------------------------
create table if not exists public.app_user (
  "userId"      uuid primary key references auth.users(id) on delete cascade,
  username      varchar(60) unique not null,
  email         varchar(120) not null,
  firstname     varchar(60),
  lastname      varchar(60),
  user_type     user_type not null default 'USER',
  record_status record_status not null default 'INACTIVE',
  created_at    timestamptz not null default now()
);

create table if not exists public.user_module_rights (
  "userId"  uuid not null references public.app_user("userId") on delete cascade,
  right_key text not null,
  granted   boolean not null default false,
  primary key ("userId", right_key)
);

-- 3. Provision trigger: every new auth.users row gets an app_user row +
--    a full rights matrix seeded (USER / INACTIVE, VIEW rights only).
create or replace function public.provision_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_username text;
  v_first    text;
  v_last     text;
  r          text;
  view_only  text[] := ARRAY['EMP_VIEW','JH_VIEW','JOB_VIEW','DEPT_VIEW'];
  all_rights text[] := ARRAY[
    'EMP_VIEW','EMP_ADD','EMP_EDIT','EMP_DEL',
    'JH_VIEW','JH_ADD','JH_EDIT','JH_DEL',
    'JOB_VIEW','JOB_ADD','JOB_EDIT','JOB_DEL',
    'DEPT_VIEW','DEPT_ADD','DEPT_EDIT','DEPT_DEL',
    'ADM_USER_MGMT'
  ];
begin
  v_username := coalesce(NEW.raw_user_meta_data->>'username',
                         split_part(NEW.email, '@', 1));
  v_first    := coalesce(NEW.raw_user_meta_data->>'firstname', '');
  v_last     := coalesce(NEW.raw_user_meta_data->>'lastname', '');

  insert into public.app_user ("userId", username, email, firstname, lastname,
                               user_type, record_status)
  values (NEW.id, v_username || '-' || substr(NEW.id::text,1,4),
          NEW.email, v_first, v_last, 'USER', 'INACTIVE')
  on conflict ("userId") do nothing;

  foreach r in array all_rights loop
    insert into public.user_module_rights ("userId", right_key, granted)
    values (NEW.id, r, r = any(view_only))
    on conflict do nothing;
  end loop;

  return NEW;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.provision_new_user();

-- 4. HR tables ----------------------------------------------------------
create table if not exists public.employee (
  empno          varchar(5) primary key,
  lastname       varchar(60),
  firstname      varchar(60),
  gender         char(1) check (gender in ('M','F')),
  birthdate      date,
  hiredate       date,
  sepdate        date,
  record_status  record_status not null default 'ACTIVE',
  stamp          varchar(120)
);

create table if not exists public.job (
  jobcode        varchar(6) primary key,
  jobdesc        varchar(60),
  record_status  record_status not null default 'ACTIVE',
  stamp          varchar(120)
);

create table if not exists public.department (
  deptcode       varchar(6) primary key,
  deptname       varchar(60),
  record_status  record_status not null default 'ACTIVE',
  stamp          varchar(120)
);

create table if not exists public.job_history (
  id             bigserial primary key,
  empno          varchar(5) not null references public.employee(empno),
  effdate        date not null,
  jobcode        varchar(6) not null references public.job(jobcode),
  deptcode       varchar(6) not null references public.department(deptcode),
  salary         numeric(12,2) not null default 0,
  record_status  record_status not null default 'ACTIVE',
  stamp          varchar(120),
  unique (empno, effdate)
);

-- 5. Cascade soft-delete trigger: employee status change syncs to
--    job_history rows for that employee.
create or replace function public.cascade_employee_soft_delete()
returns trigger language plpgsql as $$
begin
  if NEW.record_status is distinct from OLD.record_status then
    update public.job_history
      set record_status = NEW.record_status,
          stamp = 'CASCADE-' || NEW.record_status::text || ' ' || NEW.empno
                  || ' ' || now()::text
      where empno = NEW.empno;
  end if;
  return NEW;
end $$;

drop trigger if exists on_employee_status_change on public.employee;
create trigger on_employee_status_change
  after update of record_status on public.employee
  for each row execute function public.cascade_employee_soft_delete();

-- 6. Helper: current user_type from app_user (for RLS without recursion) --
create or replace function public.current_user_type()
returns user_type language sql stable security definer set search_path = public as $$
  select user_type from public.app_user where "userId" = auth.uid()
$$;

create or replace function public.current_record_status()
returns record_status language sql stable security definer set search_path = public as $$
  select record_status from public.app_user where "userId" = auth.uid()
$$;

create or replace function public.has_right(_right text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_module_rights
    where "userId" = auth.uid() and right_key = _right and granted = true
  )
$$;

-- 7. RLS ---------------------------------------------------------------
alter table public.app_user            enable row level security;
alter table public.user_module_rights  enable row level security;
alter table public.employee            enable row level security;
alter table public.job                 enable row level security;
alter table public.department          enable row level security;
alter table public.job_history         enable row level security;

-- app_user policies
drop policy if exists app_user_self_or_admin on public.app_user;
create policy app_user_self_or_admin on public.app_user
  for select to authenticated
  using (
    "userId" = auth.uid()
    or public.current_user_type() in ('ADMIN','SUPERADMIN')
  );

drop policy if exists app_user_admin_update on public.app_user;
create policy app_user_admin_update on public.app_user
  for update to authenticated
  using (
    public.current_user_type() in ('ADMIN','SUPERADMIN')
    and not (public.current_user_type() = 'ADMIN' and user_type = 'SUPERADMIN')
  )
  with check (
    public.current_user_type() in ('ADMIN','SUPERADMIN')
    and not (public.current_user_type() = 'ADMIN' and user_type = 'SUPERADMIN')
  );

-- user_module_rights: self-read, admin-manage (admin can't edit superadmin rights)
drop policy if exists umr_self_read on public.user_module_rights;
create policy umr_self_read on public.user_module_rights
  for select to authenticated
  using ("userId" = auth.uid() or public.current_user_type() in ('ADMIN','SUPERADMIN'));

drop policy if exists umr_admin_upsert on public.user_module_rights;
create policy umr_admin_upsert on public.user_module_rights
  for insert to authenticated
  with check (
    public.current_user_type() in ('ADMIN','SUPERADMIN')
    and not exists (
      select 1 from public.app_user u
      where u."userId" = "userId" and u.user_type = 'SUPERADMIN'
        and public.current_user_type() = 'ADMIN'
    )
  );

drop policy if exists umr_admin_update on public.user_module_rights;
create policy umr_admin_update on public.user_module_rights
  for update to authenticated
  using (
    public.current_user_type() in ('ADMIN','SUPERADMIN')
    and not exists (
      select 1 from public.app_user u
      where u."userId" = user_module_rights."userId"
        and u.user_type = 'SUPERADMIN'
        and public.current_user_type() = 'ADMIN'
    )
  );

-- ----- generic HR-module policies (employee/job/department/job_history)
-- Pattern: SELECT visible to all authenticated; USER only sees ACTIVE.
--          INSERT/UPDATE gated by has_right(); no DELETE policy => no hard delete.

-- employee
drop policy if exists emp_select on public.employee;
create policy emp_select on public.employee
  for select to authenticated
  using (
    public.has_right('EMP_VIEW')
    and (public.current_user_type() in ('ADMIN','SUPERADMIN') or record_status = 'ACTIVE')
  );
drop policy if exists emp_insert on public.employee;
create policy emp_insert on public.employee
  for insert to authenticated
  with check (public.has_right('EMP_ADD'));
drop policy if exists emp_update on public.employee;
create policy emp_update on public.employee
  for update to authenticated
  using (public.has_right('EMP_EDIT') or public.has_right('EMP_DEL'))
  with check (public.has_right('EMP_EDIT') or public.has_right('EMP_DEL'));

-- job
drop policy if exists job_select on public.job;
create policy job_select on public.job
  for select to authenticated
  using (public.has_right('JOB_VIEW')
         and (public.current_user_type() in ('ADMIN','SUPERADMIN') or record_status = 'ACTIVE'));
drop policy if exists job_insert on public.job;
create policy job_insert on public.job
  for insert to authenticated with check (public.has_right('JOB_ADD'));
drop policy if exists job_update on public.job;
create policy job_update on public.job
  for update to authenticated
  using (public.has_right('JOB_EDIT') or public.has_right('JOB_DEL'))
  with check (public.has_right('JOB_EDIT') or public.has_right('JOB_DEL'));

-- department
drop policy if exists dept_select on public.department;
create policy dept_select on public.department
  for select to authenticated
  using (public.has_right('DEPT_VIEW')
         and (public.current_user_type() in ('ADMIN','SUPERADMIN') or record_status = 'ACTIVE'));
drop policy if exists dept_insert on public.department;
create policy dept_insert on public.department
  for insert to authenticated with check (public.has_right('DEPT_ADD'));
drop policy if exists dept_update on public.department;
create policy dept_update on public.department
  for update to authenticated
  using (public.has_right('DEPT_EDIT') or public.has_right('DEPT_DEL'))
  with check (public.has_right('DEPT_EDIT') or public.has_right('DEPT_DEL'));

-- job_history
drop policy if exists jh_select on public.job_history;
create policy jh_select on public.job_history
  for select to authenticated
  using (public.has_right('JH_VIEW')
         and (public.current_user_type() in ('ADMIN','SUPERADMIN') or record_status = 'ACTIVE'));
drop policy if exists jh_insert on public.job_history;
create policy jh_insert on public.job_history
  for insert to authenticated with check (public.has_right('JH_ADD'));
drop policy if exists jh_update on public.job_history;
create policy jh_update on public.job_history
  for update to authenticated
  using (public.has_right('JH_EDIT') or public.has_right('JH_DEL'))
  with check (public.has_right('JH_EDIT') or public.has_right('JH_DEL'));

-- 8. Reporting views ----------------------------------------------------
create or replace view public.employee_current_job as
select e.empno,
       e.lastname, e.firstname,
       jh.jobcode, jh.deptcode, jh.salary, jh.effdate
  from public.employee e
  left join lateral (
    select jh.* from public.job_history jh
     where jh.empno = e.empno and jh.record_status = 'ACTIVE'
     order by jh.effdate desc
     limit 1
  ) jh on true
 where e.record_status = 'ACTIVE';

create or replace view public.headcount_by_dept as
select d.deptcode, d.deptname, count(distinct e.empno)::int as headcount
  from public.department d
  left join public.job_history jh on jh.deptcode = d.deptcode and jh.record_status = 'ACTIVE'
  left join public.employee e on e.empno = jh.empno and e.record_status = 'ACTIVE'
 where d.record_status = 'ACTIVE'
 group by d.deptcode, d.deptname
 order by d.deptcode;

create or replace view public.salary_summary_by_job as
select j.jobcode, j.jobdesc,
       coalesce(min(jh.salary),0)::numeric(12,2)  as minsalary,
       coalesce(max(jh.salary),0)::numeric(12,2)  as maxsalary,
       coalesce(round(avg(jh.salary),2),0)        as avgsalary
  from public.job j
  left join public.job_history jh on jh.jobcode = j.jobcode and jh.record_status = 'ACTIVE'
 where j.record_status = 'ACTIVE'
 group by j.jobcode, j.jobdesc
 order by j.jobcode;

-- =====================================================================
-- 9. Seed data (HopeDB) -----------------------------------------------
-- =====================================================================

insert into public.department (deptcode, deptname) values
  ('ACT','Accounting'),('IT','Information Technology'),('HRD','Human Resources'),
  ('BR1','Branch 01'),('BR2','Branch 02'),('SLS','Sales'),('OPS','Operations')
on conflict (deptcode) do nothing;

insert into public.job (jobcode, jobdesc) values
  ('PRES','President'),('VP','Vice President'),('MGR','Manager'),
  ('SA1','Sales Associate I'),('SA2','Sales Associate II'),
  ('AC1','Accountant I'),('AC2','Accountant II'),
  ('IT1','IT Staff I'),('IT2','IT Staff II'),('HR1','HR Staff I')
on conflict (jobcode) do nothing;

insert into public.employee (empno,lastname,firstname,gender,birthdate,hiredate,sepdate) values
  ('00001','Smith','John','M','1985-02-20','2010-05-11',null),
  ('00003','Smith','Jane','F','1990-05-16','2010-05-11',null),
  ('00005','King','Don','M','1986-02-14','2010-06-23',null),
  ('00007','Jenskin','Floyd','M','1990-02-20','2010-05-30',null),
  ('00009','Cerudo','Bambie','F','1983-06-23','2010-05-30',null),
  ('00011','Davis','Tom','M','1989-12-16','2010-06-30',null),
  ('00013','Morris','Olive','F','1991-07-21','2010-06-30',null),
  ('00015','Zulueta','Maggie','F','1990-08-03','2010-07-05','2011-03-30'),
  ('00017','Celestino','Nelia','F','1984-10-24','2010-07-05',null),
  ('00019','Esperanza','Nehemiah','M','1982-02-21','2010-07-05','2014-04-28'),
  ('00021','Manchester','Chelie','F','1988-12-07','2010-07-05',null),
  ('00023','Kline','Nicholas','M','1992-01-21','2010-07-05','2010-12-23'),
  ('00025','Macapagal','Ivy','F','1992-04-30','2010-07-05',null),
  ('00027','Blanche','Ernest','M','1986-12-21','2010-07-05',null),
  ('00029','Chua','Evangeline','F','1989-03-10','2010-07-05',null),
  ('00031','Lancaster','Greta','F','1987-08-17','2010-07-05',null),
  ('00033','Parks','Nigel','M','1993-06-23','2010-07-05',null),
  ('00035','Carlston','Voltaire','F','1985-06-12','2010-07-21',null),
  ('00037','Silva','Yves','M','1988-09-21','2010-07-21',null),
  ('00039','Geisert','William','M','1980-03-03','2010-07-21',null)
on conflict (empno) do nothing;

-- A simple seed of job_history (one current row per employee).
insert into public.job_history (empno, effdate, jobcode, deptcode, salary)
select e.empno, e.hiredate,
       case when e.empno = '00001' then 'PRES'
            when e.empno in ('00003','00005') then 'VP'
            when e.empno in ('00007','00009','00011') then 'MGR'
            when e.empno like '0001%' then 'SA1'
            else 'SA2' end as jobcode,
       case when e.empno like '0000%' then 'ACT'
            when e.empno like '0001%' then 'SLS'
            when e.empno like '0002%' then 'IT'
            else 'BR1' end as deptcode,
       30000 + (random()*50000)::numeric(12,2) as salary
  from public.employee e
 on conflict (empno, effdate) do nothing;

-- =====================================================================
-- 10. Bootstrap the first SUPERADMIN
-- After the first user signs up, run this once with their auth user id:
--   update public.app_user
--      set user_type = 'SUPERADMIN', record_status = 'ACTIVE'
--    where email = 'you@example.com';
--   update public.user_module_rights
--      set granted = true
--    where "userId" = (select "userId" from public.app_user where email = 'you@example.com');
-- =====================================================================
# Hope, Inc. HR System

Capstone web app — frontend only. Connects to **your team's Supabase project**.

## 1. Set up the database

1. Open your Supabase project → SQL Editor.
2. Paste and run `supabase/schema.sql` (one-shot — schema, RLS, triggers, views, seed data, and the auto-provision trigger).
3. Enable **Google OAuth** in Authentication → Providers → Google (paste your Google Cloud Console client id/secret).
4. Add `http://localhost:3000/auth/callback` (and your production URL) to the **Redirect URLs** list.

## 2. Configure the frontend

```bash
cp .env.example .env
# fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from your project's API settings
```

## 3. Bootstrap the first SUPERADMIN

Register one account through the UI (it lands in `USER / INACTIVE`), then in SQL Editor:

```sql
update public.app_user
   set user_type = 'SUPERADMIN', record_status = 'ACTIVE'
 where email = 'YOU@EXAMPLE.COM';

update public.user_module_rights
   set granted = true
 where "userId" = (select "userId" from public.app_user where email = 'YOU@EXAMPLE.COM');
```

You can now sign in, activate other accounts from `/admin`, and grant rights.

## 4. Core rules enforced in this app

- **No hard deletes.** No code path uses the `DELETE` keyword. Removals set `record_status = 'INACTIVE'`.
- **USER accounts never see INACTIVE rows** (enforced both client-side and in RLS).
- **ADMIN/SUPERADMIN** can view and recover soft-deleted rows from `/deleted-items`.
- **Cascade soft-delete**: deactivating an employee cascades to all their `job_history` rows (DB trigger).
- **ADMIN cannot modify a SUPERADMIN** account or its rights (UI + RLS).
- **Audit `stamp`** columns are hidden from USER accounts in every table.

## 5. Module map

| Route             | Module          | Required right       |
|-------------------|-----------------|----------------------|
| `/employees`      | Emp_Mod         | `EMP_VIEW`           |
| `/job-history`    | JH_Mod          | `JH_VIEW`            |
| `/jobs`           | Job_Mod         | `JOB_VIEW`           |
| `/departments`    | Dept_Mod        | `DEPT_VIEW`          |
| `/reports`        | Reports views   | `EMP_VIEW`           |
| `/deleted-items`  | Recovery        | ADMIN / SUPERADMIN   |
| `/admin`          | Adm_Mod         | `ADM_USER_MGMT`      |
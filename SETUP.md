# PQC Roster System — Foundation upgrade

This is an overlay for the source ZIP you supplied. It adds Supabase login, roles,
database-backed employee CRUD (create, read, update and deactivate), and a live dashboard.
Requests, qualifications, shifts, flights and roster generation have route shells only;
do not use this release to generate operational rosters. The old demo data is not migrated.
No real data or credentials are included. Keep your repository private.

## 1. Install the overlay
In the original VS Code terminal Ctrl+C to stop the running development server.
Review git status; commit your existing changes first as a backup.
Extract this ZIP into your existing $HOME\pqc-roster-system directory; allow overwriting
the files named in the archive. Do not remove .git or your existing repository.
Run npm.cmd ci. The provided package-lock.json includes Supabase dependencies.

## 2. Create a NEW Supabase project
Do not use the WB-KMS project. In Supabase SQL Editor open supabase/001_foundation.sql,
paste the complete file and run it ONCE. It creates two tables, access controls and
constraints inside a transaction. Do not run it on an existing database without reviewing conflicts.
In Authentication settings, disable public sign-ups. Create an admin account manually:
Authentication > Users > Add user > Create user. Use a strong unique password and a test email
you control. Enable auto-confirm if the interface offers it, otherwise verify the account.
Copy the user UID (UUID). In SQL Editor run this, substituting the actual user UID:

    insert into public.profiles (id, role)
    values ('REPLACE_WITH_USER_UUID', 'admin');

For a supervisor account create another Auth user and insert their UID with role 'supervisor'.
For an employee, first create an employee row via the admin UI; then create an Auth user
and link to the matching staff_id:

    insert into public.profiles (id, role, staff_id)
    values ('REPLACE_WITH_EMPLOYEE_UUID', 'employee', 'LC001');

Authorization is controlled by SQL policies; users cannot grant themselves roles. Account setup
and role assignment are intentionally administrator-only (SQL Editor for this release).
Active/inactive employee status is scheduling data; disabling sign-in requires removing
their profile or disabling their Auth user as an admin.

## 3. Connect the project
Copy env.example.txt to .env.local in the root folder (NOT .env.local.txt).
In your new Supabase project, find the project URL and publishable key from Connect or API Keys.
Replace both placeholders. Never enter the secret/service_role key; do not share passwords.
.env.local is ignored by Git. Keep it outside all ZIPs/commits.

Run npm.cmd run dev. Visit http://localhost:3000. Sign in as the admin.
Use only fictional employees until all access tests pass.

## 4. Acceptance checks
- Signed out: login screen; /api/employees reports 401 (not the old demo JSON).
- Signed in without a profile: access denied.
- Admin/Supervisor: create a fictional employee, refresh, and verify the record remains.
- Duplicate staff ID (including lowercase/space variations): blocked.
- Edit name, SGR/ACV code, batch, weekday or status; reload and confirm persistence.
- Deactivate an employee; verify filter and dashboard count.
- Employee login: sees only their associated employee record; cannot edit it.
- Employee direct POST/PATCH: forbidden. An unauthenticated request cannot read employee data.
- Sign out and sign in again; verify session access. Test separately in incognito.
- Run npm.cmd run lint and npm.cmd run build after the dev server is stopped.
Do not deploy until these checks pass against your own database.

## 5. Commit
git status
git add src next.config.ts package.json package-lock.json supabase SETUP.md env.example.txt
git diff --cached --stat
git commit -m "Add Supabase auth and persistent employee management"
git push -u origin feature/frontend

Never stage .env.local. Do not merge main until reviewed.

## Next implementation
Airline qualification matrix; shift code inputs; flight imports; employee request workflows;
weekly planning and daily allocation; hard constraint validation; draft approval and export.
The 26th–25th planning period and two-batch (Morning/Evening) model are retained as requirements.
Unresolved operational and legal requirements need confirmation before release.

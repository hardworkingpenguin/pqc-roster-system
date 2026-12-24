# PQC Roster System — Operational data upgrade

Designed for the Supabase foundation at commit 950f353 on feature/frontend.
This is an overlay, not a new repository. Do not replace .env.local or rerun 001_foundation.sql.

## Install on Windows
1. In VS Code, save any open files. Stop the dev server (Ctrl+C in its terminal; Y if prompted).
2. Use a free PowerShell terminal and run:
   ```powershell
   cd "$HOME\pqc-roster-system"
   git branch --show-current
   git status
   ```
   Confirm feature/frontend. If there are changes to tracked files, stop and review them before overlaying.
3. Extract this ZIP directly into pqc-roster-system. Accept replacement of the included source and package files. The ZIP deliberately excludes .env.local, existing SQL migration, .git and employee data.
4. Run `npm.cmd ci` from that directory (requires internet access).
5. Open supabase/002_operational_data.sql in VS Code. Copy the entire file into a NEW query in the SQL Editor of the EXISTING Supabase project. Run once. Expect "Success. No rows returned." If an error occurs, stop and copy the error; do not rerun the foundation.
6. Start `npm.cmd run dev`. Open http://localhost:3000 and sign in as your existing admin.

## Test with fictional records first
- Qualifications > Airlines: choose a test code ZZ (do not reuse a real code), name Test airline, active Yes.
- Aircraft types: A320, Airbus A320, active Yes (or use existing test master).
- Employee qualifications: select a suitable test employee, ZZ, A320, authorization Yes, complex authorization as appropriate and optional expiry.
- Shifts: add N2200 with start 22:00, verify end 06:00 (+1 day), Night. Use official shift codes later.
- Flights: add ZZ123 using ZZ and A320, PQC to SGN, CLC, date matching selected operational date, time 10:00 VN, scheduled. Verify row count and Easy indicator.
- To test import, download CSV template, open in Excel, fill a second fictional flight (e.g. ZZ124), and save as .xlsx or CSV. Keep header names. Select file, preview, confirm. No duplicates are silently overwritten.
- Check persistence after restarting. Test permissions with a separately authorized employee account before deployment.

## Implementation choices to review
- The operational date starts at 06:00 Vietnam time; confirm this convention before using operational data.
- Shift categories use start windows 04:00–11:30, 12:00–16:30, 17:00–22:00; times outside these windows are rejected until rules are confirmed. All shift codes are eight hours. Supervisor coverage rules are not implemented.
- Season count includes scheduled CLC and Non-CLC flight records. A CLC count-specific or other definition can be substituted if required. No scheduling algorithm yet.
- Excel import uses the standardized headers in the template (first worksheet, <=500 rows and <=2 MB); VN or UTC only, not arbitrary airport local zones. Your actual source-file formats require mapping. Do not import actual employee or flight data until approved.
- Qualifications are recorded supervisor decisions plus expiry indicators, not automated authorization or notification.
- Requests, off-day rotation/approvals, roster generation/constraints (including 105/15 buffers), export and deployment are future work.

## Save after successful local testing
```powershell
git add src supabase/002_operational_data.sql package.json package-lock.json SETUP-OPERATIONS.md
git diff --cached --stat
git commit -m "Add qualifications, shift codes and flight management"
git push
```
Keep .env.local private and ignored. The SQL file records schema changes; database rows themselves remain in Supabase. Do not commit real operational datasets or secret keys.

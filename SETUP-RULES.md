# PQC — Thiết lập điều kiện xếp lịch (4.1)
Base: 3121f10, after Requests upgrade. No new packages or environment variables.
1. Save all work, verify clean branch feature/frontend, stop the dev server with Ctrl+C in its own terminal.
2. Extract this ZIP directly into the existing pqc-roster-system project directory, replacing only included code files.
3. Copy migration: Get-Content -Raw -Encoding UTF8 .\supabase\004_roster_rules.sql | Set-Clipboard
4. Open the existing Supabase project's SQL Editor; create a NEW query, paste and run once. If asked, choose Run and enable RLS. Save as 004 - Roster Rules. Do not rerun 001–003. If 004 raises already exists, inspect the table and function instead of dropping anything.
5. Start npm.cmd run dev. Open http://localhost:3000/roster. Sign in as admin/supervisor.
6. Verify hard conditions (82), soft conditions (45), and decisions to confirm (23). Version 1 is seeded. In Điều kiện mềm change Thấp điểm preferred gap from 60 to 65; enter a test reason; save. Confirm version 2 and history, reload. Restore 60 via a new version if desired. The test configuration must not be used for live work.
7. Check employee cannot see settings; only authorized managers can read and save versions.
8. Run npm.cmd run lint, npx.cmd tsc --noEmit, and npm.cmd run build before commit (stop dev first).
9. Stage src, supabase/004_roster_rules.sql and SETUP-RULES.md, commit and push once confirmed.
## Scope
- Catalog adapted from Roster_Hard_Soft_Conditions.xlsx, updated first/last flight buffers to 105/15 minutes, daily dynamic workload target, and later 60-minute rolling density. The source's rules were not marked reviewed; all remain a review draft. P21–P23 added for training buffer, supervisor mappings and test isolation.
- 12 numeric soft settings editable (4 preferred gaps, 3 density targets, 5 weights); allowed maxima are technical input bounds, not agreed operational limits. Weights and preferred gaps are workbook proposals. Other soft rules are reference text only. Hard rules are static read-only code, not a runtime enforcement engine.
- Notes for outstanding decisions are not approvals. Each save records a new version, manager ID, timestamp, reason, settings and notes. The version references a catalog revision rather than snapshotting the entire rule catalog. Direct authenticated writes are blocked; database administrators retain administrative access.
- UI and API list 30 most recent versions; older versions remain in database. No automatic generation, shift assignments, publishing or actual enforcement implemented. Do not use this test system for operational scheduling yet; confirm constraints and applicable rules before production.
- TypeScript, lint, local database simulation are checked independently from live Supabase. Run the real integration test on your project.

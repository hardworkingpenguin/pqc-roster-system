# PQC Roster — Vietnamese interface update
Install only after installation of Operational Upgrade (migration 002).
1. Save files in VS Code and stop the development server (Ctrl+C).
2. Check git status and retain the operational upgrade. If you have changed any included files manually, compare those changes before replacing them.
3. Extract this ZIP directly into the existing pqc-roster-system directory, replacing included source files. Do not delete other files.
4. Run npm.cmd run dev from that directory. Open http://localhost:3000.
No database changes, no additional packages, no new .env.local, no migrations.
Visible application text is Vietnamese; internal database enum values, routes, identifiers, template columns/import values, and actual data remain unchanged. Browser-generated controls and external errors may use browser/system language.

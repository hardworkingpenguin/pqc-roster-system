# PQC Roster — Requests and approvals
Base: commit 2ecfa76 (operational management + Vietnamese).
1. Stop dev server and check git status.
2. Extract ZIP directly into existing pqc-roster-system. Replace included files only.
3. In VS Code, run Get-Content -Raw .\supabase\003_requests.sql | Set-Clipboard.
4. Paste in a NEW SQL Editor query in the existing Supabase project and run once. Choose Run and enable RLS if asked. Save as 003 - Requests and Approvals. Do not rerun 001/002.
5. Run npm.cmd run dev. Open http://localhost:3000/requests. No new npm packages or environment keys needed.
6. Create a fictional active test employee (e.g. TESTLC01) if necessary; as admin submit an annual leave request for that employee, using reason "TEST — không dùng cho khai thác". Open Chi tiết / lịch sử, approve or reject; submit another request to test cancellation. Test records must be excluded from actual scheduling.
7. Employee role tests require separate accounts linked to employee staff IDs. Swaps require counterpart consent and two distinct manager approvals. Check employee cannot view unrelated requests; compare history.
8. Review, commit and push after testing.
## Scope / decisions
- All new visible application text is Vietnamese. Existing data and migrations are unchanged.
- Managers may submit for staff and approve requests on their behalf; accounts linked to either participant cannot approve the same request. Managers may cancel pending requests. Completed records are immutable through the app.
- Swaps require consent from the counterpart's linked account and approvals from two distinct admin/supervisor accounts. The profiles table does not have supervisor-to-team mappings: approval by the two specific responsible supervisors is not enforced yet.
- Requests are recorded with type, dates, reason and audit events; no leave entitlement, overlap, roster constraints, actual roster mutation, notification or email. Those must be implemented/reviewed before use in live operations.
- Only approved requests are intended as roster engine input; test data must not be applied. Employee submission does not change a shift or weekly off-day immediately. Manager entry is not a substitute for the participant's consent in a swap.
- The list is limited to 500 records; pagination required before production scale.
- Local PostgreSQL simulation exercised ordinary and swap workflows and role permissions; live Supabase and browser tests remain required.

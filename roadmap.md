# End-to-end repair roadmap

- [x] Fix the admin overview Supabase call and normalize its response.
- [x] Repair dashboard shortcuts and deep-linked tabs across finance, results, parents, admissions, and hostel.
- [ ] Verify the authenticated admin dashboard on desktop and mobile.
- [x] Review and fix concrete regressions reported by the finance/admissions audit.
- [x] Review and fix concrete regressions reported by the school-workflows audit.
- [x] Review and fix concrete regressions reported by the routes/PWA audit.
- [x] Run public-route smoke checks and targeted validation; authenticated verification awaits a preview login.
- [x] Add secure, searchable administrator audit log coverage and System navigation.
- [ ] Verify the authenticated audit log with a signed-in administrator session.
- [x] Harden teacher/admin provisioning and verify exact roles after account creation.
- [x] Replace the admin user list with a paginated server-side directory including auth-only accounts.
- [x] Rework staff portal navigation as a left-side admin-style panel.
- [ ] Add one-click assignment of every available subject to all teacher accounts.
- [ ] Change staff score entry to assigned classes → subjects → student roster.
- [ ] Ensure score entry fields visibly show the full entered value.

# Admin and staff frontend implementation plan

## Purpose

Define which screens restaurant staff and admins need, what each role can see and do, and how those screens use the backend API. This document lets us review those workflows before building the interface.

The first account and access frontend is implemented in `frontend/`, following the roles and permissions in the [backend implementation plan](../backend/02_admin_staff_implementation_plan.md). See the [frontend guide](../../frontend/README.md) for setup, routes, API integration, and verification.

## Implemented interface

- A restaurant-focused green and cream workspace with responsive navigation and text-labeled actions.
- Staff sign-in, setup and recovery, personal details, password changes, and sign-out.
- An admin overview using actual staff totals and recently added accounts.
- Staff search, status filters, pagination, account creation, editing, multiple roles, deactivation/reactivation, and private setup/recovery links.
- Editable Manager and Kitchen permissions with grouped actions, drafts, explicit saving, and read-only Admin access.
- Role-aware navigation, direct-link access feedback, session expiry handling, connection errors, and loading/empty states.
- Profile and permission drafts retained when switching workspace pages. Mobile team cards keep account status and Manage actions visible without horizontal scrolling.
- Admin Menu settings loads ten categories and twenty sample dishes from PostgreSQL, with category filter buttons, INR prices, food preferences, and availability. Existing browser edits are preserved. Save draft stores edits for the current account in this browser; database menu editing and publishing remain future work. Sample prices require review before real service.

Operational modules (orders, kitchen preparation, live menu publishing, guest requests, and billing) remain future work. Staff see their assigned workspace areas marked as coming later.

## Screens

| Screen | Who uses it | What they can do |
| --- | --- | --- |
| Staff sign-in | Staff and admins | Sign in and see clear feedback if sign-in fails |
| Account setup and recovery | Staff with a valid setup or recovery link | Set a password and return to sign-in |
| Profile | Signed-in staff and admins | View their account, change their password, and sign out |
| Staff accounts | Admin | View, create, activate, and deactivate accounts, assign roles, and start account recovery |
| Role permissions | Admin | Review and update manager and kitchen permissions if approved for the first release |

## Implementation order

1. Build sign-in, account setup, recovery, and profile screens against the backend auth API.
2. Use effective permissions from the API to show applicable navigation and actions. Handle expired sessions and denied access, including direct links.
3. Build admin screens for staff accounts and role permissions. Show loading, empty, validation, and error states.
4. Verify that each role sees the expected navigation and that account or permission changes are reflected after refreshing session data.

Manager and kitchen workflows for orders, menu, requests, and billing will be added alongside their operational modules.

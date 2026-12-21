# Admin and staff frontend implementation plan

## Purpose

Define which screens restaurant staff and admins need, what each role can see and do, and how those screens use the backend API. This document lets us review those workflows before building the interface.

This draft follows the roles and permissions proposed in the [backend implementation plan](../backend/02_admin_staff_implementation_plan.md).

## Screens

| Screen | Who uses it | What they can do |
| --- | --- | --- |
| Staff sign-in | Staff and admins | Sign in and see clear feedback if sign-in fails |
| Account setup and recovery | Staff with a valid setup or recovery link | Set a password and return to sign-in |
| Profile | Signed-in staff and admins | View their account, change their password, and sign out |
| Staff accounts | Admin | View, create, activate, and deactivate accounts, assign roles, and start account recovery |
| Role permissions | Admin | Review and update manager and kitchen permissions if approved for the first release |
| Audit history | Admin | Review who changed staff accounts or permissions and when |

## Implementation order

1. Build sign-in, account setup, recovery, and profile screens against the backend auth API.
2. Use effective permissions from the API to show applicable navigation and actions. Handle expired sessions and denied access, including direct links.
3. Build admin screens for staff accounts, role permissions, and audit history. Show loading, empty, validation, and error states.
4. Verify that each role sees the expected navigation and that account or permission changes are reflected after refreshing session data.

Manager and kitchen workflows for orders, menu, requests, and billing will be added alongside their operational modules.

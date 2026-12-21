# Admin and staff module implementation plan

## Purpose

Define what restaurant staff can do, what admins control, and how the backend will enforce those permissions. This document gives us a place to review and agree on those requirements before writing the module.

The draft uses the `ADMIN`, `MANAGER`, and `KITCHEN` roles from the repository’s earlier staff design. The proposed permissions below are the starting defaults.

## Staff responsibilities and admin rights

| Action | Admin | Manager | Kitchen |
| --- | --- | --- | --- |
| Sign in, sign out, view own profile, and change own password | Yes | Yes | Yes |
| Create staff accounts and reset account access | Yes | — | — |
| Assign roles, change role permissions, and activate or deactivate accounts | Yes | — | — |
| Review staff account and permission changes | Yes | — | — |
| View incoming orders, accept or reject orders, and mark orders served | Yes | Yes | — |
| View accepted orders and mark items preparing or ready | Yes | — | Yes |
| View and resolve customer requests | Yes | Yes | — |
| Toggle dish availability | Yes | Yes | — |
| Create or edit dishes and change prices | Yes | — | — |
| Finalize bills, record payments, and issue receipts | Yes | Yes | — |

### How staff use the system

- The manager reviews incoming QR orders, accepts or rejects them, handles table requests, and marks orders served. At checkout, the manager finalizes the bill, records payment, and issues the receipt.
- Kitchen staff see accepted orders with dish names, quantities, and preparation notes. They update preparation status so the manager knows when food is ready.
- The admin manages accounts and access, reviews account changes, maintains menu prices, and can perform manager and kitchen actions when needed.
- One staff account can hold multiple roles. The proposed effective permissions are the union of its active roles. An admin can adjust operational permissions for manager and kitchen roles. Account administration stays admin-only.

## First implementation scope

Build staff sign-in, session management, account administration, role and permission checks, and audit history. Define permissions for orders, kitchen, menu, customer requests, and billing here. Enforce each permission again at the relevant endpoint when its operational module is built.

## Data and account lifecycle

The [database schema](03_admin_staff_database_schema.md) lists the proposed tables, constraints, indexes, and transaction rules.

- Store staff accounts with a unique normalized email, name, password hash, active status, and timestamps. Link accounts to one or more roles and store editable operational permissions for manager and kitchen roles.
- Store sessions with expiry and revocation. Apply role and permission changes on the next authorized request and revoke sessions when an account is deactivated or its access is reset.
- Provision the first admin through a one-time setup command. Protect the last active admin against deactivation or removal of the admin role, including concurrent changes.
- Use an expiring setup or reset token for onboarding and account recovery. Decide how that token reaches staff before implementation.
- Record who performed each account or permission change, what changed, the affected account or role, the timestamp, and the request correlation ID. Keep passwords, session credentials, and reset tokens out of audit records and request logs.

## Proposed API

| Endpoint | Access and purpose |
| --- | --- |
| `POST /api/auth/login` | Staff sign-in |
| `POST /api/auth/logout` | End the current session |
| `GET /api/auth/me` | View the current staff profile and permissions |
| `POST /api/auth/change-password` | Signed-in staff change their own password |
| `POST /api/auth/complete-setup` | Complete account setup or recovery using a valid token |
| `GET /api/admin/staff` | Admin lists staff accounts |
| `POST /api/admin/staff` | Admin creates an account and assigns initial roles |
| `PATCH /api/admin/staff/:id` | Admin updates account details, roles, or active status |
| `POST /api/admin/staff/:id/reset-access` | Admin starts account recovery |
| `GET /api/admin/roles` | Admin views role permissions |
| `PATCH /api/admin/roles/:role/permissions` | Admin updates operational permissions for a role |
| `GET /api/admin/audit-events` | Admin reviews account and permission changes |

## Implementation order

1. Confirm the roles, permission defaults, session approach, and account setup flow. Choose the database and add migrations for staff, roles, permissions, sessions, and audit events.
2. Implement the staff and admin routes, controllers, services, and models under the existing `backend/src/modules` folders. Add input schemas in `validation`.
3. Add authentication and permission checks in `middleware`. Use the existing correlation ID on request logs and relevant audit records. Return `401` for unauthenticated requests and `403` when an authenticated account lacks permission.
4. Implement the admin account lifecycle, permission updates, first-admin setup, and audit history. Keep each administrative change and its audit event consistent if the operation fails.
5. After the API is ready, use the [frontend implementation plan](../frontend/02_admin_staff_implementation_plan.md) to plan the staff and admin screens and their integration with the API.
6. Verify onboarding, sign-in and sign-out, multi-role access, permission changes, deactivation, token expiry, blocked cross-role actions, last-admin protection, and matching audit and request correlation IDs.

## Decisions for review

- Should the first release use only Admin, Manager, and Kitchen, or should it include a separate Waiter or Cashier role?
- Should managers be able to edit dishes or prices, or only toggle availability?
- Should admins be able to change manager and kitchen permissions from the UI in the first release?
- Should account setup and recovery links be delivered by email or shared by an admin?
- Is the first release for one restaurant, or do staff accounts need to be scoped to individual locations?

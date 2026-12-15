# Restaurant QR Ordering and Kitchen Management — Implementation Plan

**Prepared:** 15 December 2026  
**Status:** Proposed implementation specification; application development has not started.  
**Confirmed by the owner:** One restaurant first; support both online payment and payment at the counter.  
**Working project location:** `/run/media/kushal/DATA/Projects/E-commerce`. The existing folder name can stay during planning.

## 1. Product goal

Build a restaurant web application in which a customer scans a QR code at their table, reads the menu and dish details, submits an order, and follows its progress. The manager approves or rejects the submitted order. Only approved items enter the kitchen preparation queue. Staff serve the food, finalize the table's bill, and collect payment either online or at the counter. The admin maintains dishes, prices, availability, tables, staff, and settings.

The primary acceptance rule is: **No food enters the actionable kitchen queue before manager approval.**

This plan describes proposed behavior and schema, rather than existing functionality. Technical references support the platform-specific points; product choices, estimates, and acceptance targets are recommendations for this application.

## 2. Decisions and initial scope

| Decision | Initial approach | Status |
| --- | --- | --- |
| Restaurant coverage | One restaurant and one location | Confirmed |
| Payment choices | Online payment and counter payment | Confirmed |
| Payment timing | After the meal, against a finalized bill | Recommended default |
| Customer platform | Responsive website opened by a table QR | Recommended default |
| Customer registration | Guest access; no mandatory account | Recommended default |
| Staff interfaces | Manager, kitchen, and admin | Required by workflow |
| Manager review | Approve or reject each entire submitted order | Recommended MVP simplification |
| Kitchen progress | Track each approved line separately | Recommended default |
| Repeated ordering | New orders within the same dining session | Recommended default |
| Group payment | One combined bill; one payer per settlement attempt | Recommended MVP simplification |
| Availability | Manual available/unavailable controls | Required |
| Inventory | No automatic ingredient deduction or guaranteed portion counts | Later milestone |
| Table access | Permanent table QR plus a fresh joining code for each seating | Recommended access design |
| Currency and time zone | Configurable; proposed initial INR and Asia/Kolkata | Confirm restaurant settings |
| Payment provider | Razorpay Standard Checkout as the initial candidate | Confirm merchant account and suitability |
| Languages | English initially; design labels/content for later translation | Recommended default |

Support for both payment methods means the customer may choose either method for the full bill. Splitting one bill across diners or combining several payment methods is a separate future feature.

## 3. Users and permissions

| Capability | Customer | Manager | Kitchen | Admin |
| --- | --- | --- | --- | --- |
| View public menu and dish details | Yes | Yes | Yes | Yes |
| Submit a guest order | Own active dining session | Can assist through an audited staff flow | No | Only with operational permission |
| View customer orders | Own submissions | Restaurant orders | Approved work only | Authorized restaurant history |
| Approve/reject orders | No | Yes | No | If assigned manager permission |
| Start preparation / mark ready | No | If assigned kitchen permission | Yes | If assigned kitchen permission |
| Mark food served | No | Yes | No by default | If assigned manager permission |
| Request cancellation or assistance | Own orders | Yes | Report preparation issues | Yes |
| Finalize bills / record counter payment | No | Yes | No | If assigned settlement permission |
| Pay online | Authorized payer for the finalized bill | Monitor payment | No | Monitor payment |
| Edit dishes, prices, and categories | No | No by default | No | Yes |
| Set item availability | No | Optional explicit permission | Report shortage | Yes |
| Manage staff and permissions | No | No | No | Yes |
| View financial reports / issue refunds | No | Limited, if granted | No | Yes |

A single person may hold admin and manager permissions in a small restaurant. Separate logins should still identify who approved, served, adjusted, or settled an order. Permissions are enforced by the backend on every operation and resource, including socket subscriptions, rather than only by hiding buttons. This follows the authorization principles in [OWASP's Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## 4. End-to-end dining workflow

1. Staff seats a group, opens a dining session, and provides its current joining code.
2. A customer scans the table QR with their phone camera. The website clearly shows the restaurant and table number.
3. The customer browses public menu content. Joining the current session enables ordering.
4. The customer views a dish's photo, description, ingredients, dietary information, available choices, price, and availability.
5. The customer adds dishes to a personal cart, chooses quantities/options, and adds preparation notes.
6. The backend validates the cart and calculates the amount. If prices or options changed, the customer confirms the updated quote.
7. Submission creates a saved order in `PENDING_REVIEW` and returns a visible order number.
8. The manager sees a persistent pending queue, opens the order, and approves or rejects it with a reason.
9. Approval releases the order's lines to the kitchen. Rejection sends a clear explanation to the customer and creates no kitchen work.
10. The kitchen marks individual lines `PREPARING`, then `READY`.
11. The manager or serving staff marks delivered lines `SERVED`.
12. More drinks or desserts create a new submission in the same dining session and require their own approval.
13. A customer requests the bill. The manager confirms checkout, stops new ordering for that visit, resolves outstanding work, and finalizes the bill.
14. The designated payer pays online, or staff receives and records counter payment.
15. Once payment and operational work are resolved, staff closes the session. The next group receives a fresh session and fresh access.

```mermaid
flowchart TD
    A["Scan table QR and view menu"] --> B["Join current dining session"]
    B --> C["Choose dishes and submit order"]
    C --> D["Manager reviews order"]
    D -->|"Reject with reason"| E["Customer revises or cancels"]
    E --> C
    D -->|"Approve"| F["Kitchen queue"]
    F --> G["Prepare, mark ready, and serve"]
    G --> H{"More food?"}
    H -->|"Yes"| C
    H -->|"No"| I["Finalize combined bill"]
    I --> J{"Payment choice"}
    J -->|"Online"| K["Backend verifies provider payment"]
    J -->|"Counter"| L["Staff verifies and records payment"]
    K --> M["Close dining session"]
    L --> M
```

## 5. Customer experience

### Menu and discovery

Use a phone-first interface with a clear table label, search, category tabs, and fast-loading food photographs. Show name, short description, starting price, dietary labels, and availability on cards. Keep the cart accessible without covering important controls. An unavailable dish remains visible with an unavailable badge and disabled Add button unless the admin deliberately unpublishes it.

### Dish details

Each dish should explain what the food is: a meaningful description, portion/serving information, ingredients supplied by the restaurant, vegetarian/non-vegetarian or other relevant labels, spice level, and available variants. Add an allergen section maintained by staff, with unknown information explicitly identified. Do not infer ingredients, allergens, or nutritional values from a photograph.

For example, a Paneer Tikka detail page might describe grilled paneer with a spiced marinade, identify a restaurant-confirmed dairy allergen, show a portion size and photo, and list the actual price. These are examples of fields, not facts to prepopulate without restaurant content.

Support simple variants such as half/full or regular/large when the real menu needs them. More complex modifier groups, combinations, or meal bundles can be added after the basic flow is stable. Free-text instructions are requests that staff reviews; they must not silently create unpriced extras or guarantee a special preparation.

### Cart and submission

Show quantities, selected variants, line amounts, applicable disclosed charges, and the total. Validate quantities and limit note length. Preserve an unsent cart during ordinary navigation. A refresh or network retry must not submit it twice. Display success only after the backend confirms a saved order. If the result is uncertain, look up or retry the same submission rather than creating a new one.

### Tracking and assistance

Show each submitted order, its manager decision, rejection reason, and dish progress. Use customer language such as “Waiting for confirmation”, “Preparing”, and “2 of 3 dishes ready”. Provide buttons to cancel an own pending order, request help, request an approved-order cancellation, and request the bill. Show connection status when updates are stale.

Each device initially has its own cart and order history. Staff sees all orders for the table. The combined bill is exposed only through an explicit payer access grant at checkout; scanning a table QR does not reveal other diners' orders or bills.

## 6. Manager workspace

The manager dashboard centers on pending orders, active tables, ready-to-serve items, assistance requests, and checkout requests.

An order card shows order number, table, submission time, waiting duration, dishes, quantities, notes, and the quoted amount. The detail screen offers Approve and Reject. Rejection requires a customer-understandable reason. Alerts supplement the queue; a missed sound must not hide an order.

For the MVP, approval or rejection applies to the complete submitted order. If one dish becomes unavailable before approval, approval is blocked. The manager rejects the submission with a reason, and the customer can reopen its contents as an editable cart and resubmit. The original record remains immutable. Partial acceptance and customer-approved substitutions are later enhancements.

The manager can open sessions, view a table's history, acknowledge service requests, mark dishes served, coordinate cancellations, finalize bills, record verified counter payments, and resolve payment exceptions. Menu-price editing and refund privileges are separate permissions.

## 7. Kitchen workspace

Use a large, readable board suitable for a tablet or display, with columns for Queued, Preparing, and Ready. Show the table number, order number, dish, quantity, selected options, preparation notes, approval time, and elapsed time. Avoid putting staff-only financial data on the kitchen display.

Kitchen staff starts preparation, marks a dish ready, and reports an issue when it cannot be prepared. Only approved, non-voided lines are actionable. New submissions from the same table are visibly separate tickets to avoid confusing them with already prepared food.

A line with quantity three is marked ready when all three portions are ready in the first version. Portion-level splitting and routing to grill/bar/dessert stations can follow later. Ready means available for service; only authorized serving staff marks it served.

## 8. Admin workspace

The admin manages restaurant details, menu categories, items, photos, prices, simple variants, dietary information, publication status, item availability, tables, QR generation, staff, and settings.

Keep these two controls distinct:

- **Published/unpublished:** whether a dish belongs on the visible menu.
- **Available/unavailable:** whether an otherwise visible dish may currently be ordered and approved.

Availability changes update open customer and manager screens. Re-enabling a dish is explicit; do not assume stock is replenished at midnight. Record the actor, reason where useful, and change time. Admin reports include order counts, item quantities, gross charges, voids/adjustments, net sales, collections by method, refunds, and pending payment exceptions. Define sales and collection figures separately.

## 9. Table sessions and QR access

A physical table is permanent. A dining session represents one group using that table. One session can contain multiple customer devices, multiple submitted orders, and one final bill.

Recommended design:

- Print one reusable QR per table using an unguessable, revocable locator.
- Scanning opens the public menu and table identity.
- Staff opens a new session and generates a fresh, rate-limited joining code.
- A successful join grants an opaque guest credential scoped to that session and participant.
- Guest requests derive the allowed table/session from that credential; an arbitrary table ID from the browser grants no access.
- Each guest sees their own submissions by default.
- At checkout, the manager designates a payer or issues a short-lived bill access grant to a joined participant.
- Closing the session invalidates all ordering/joining credentials. Payer access may retain read-only receipt access for a defined short period, with no authority over a future session.
- The next group gets a new session, new code, and new participants.

A permanent QR is a locator, not proof of current presence. The joining code is a proposed practical control that adds one short step before ordering. A restaurant with a suitable display could instead show a rotating session QR. Fully frictionless static-QR ordering would require accepting weaker access assurance and explicit manager verification of the table.

Enforce at most one non-closed session per table in the database. Table transfers, merging tables, and splitting sessions are outside the initial release.

## 10. State models and business invariants

### Dining session

| State | Allowed behavior |
| --- | --- |
| `OPEN` | Join, submit orders, review, prepare, and serve |
| `CHECKOUT` | No new submissions; resolve existing work and finalize/payment-process the bill |
| `CLOSED` | No new ordering or kitchen work; authorized history/receipt access and financial reconciliation, refunds, or recorded corrections remain possible |

The customer's Request Bill action creates a request. The manager's Begin Checkout action transitions the session atomically. A single customer's accidental tap should not immediately block everyone else. Existing pending orders may be reviewed in `OPEN` or `CHECKOUT` before bill finalization; approved work must then be served or explicitly resolved. An unpaid checkout can reopen only if no unresolved provider attempt or captured payment exists and any draft/finalized-unpaid bill version is explicitly superseded safely.

Financial reconciliation and approved post-payment corrections remain linked to the original bill/visit after closure. They do not reopen guest ordering or change the next group's dining session.

### Order review

| State | Meaning |
| --- | --- |
| `PENDING_REVIEW` | Submitted and waiting for manager decision |
| `APPROVED` | Accepted and released for kitchen work |
| `REJECTED` | Rejected before acceptance; reason required |
| `CANCELLED` | Cancelled before manager acceptance |

Ordinary review transitions are from `PENDING_REVIEW` to one of the other three states. Approval remains a historical fact if a later kitchen problem requires cancellation; record that through item voids and events instead of changing an approved order to rejected.

### Approved item fulfillment

`QUEUED → PREPARING → READY → SERVED`

An authorized exception can move an unserved line to `VOIDED`. Fulfillment is absent/non-actionable before approval. Customer-facing overall labels are derived from the review decision and line states, not maintained as a conflicting second source of truth.

### Billing and payment

Keep bill lifecycle, collection intent, and individual payment attempt state separate. A bill may be draft, finalized, or superseded before payment. A collection intent represents paying one bill version and may contain multiple provider payment attempts. An individual attempt may be created, pending/unknown, successful, failed, or cancelled only when the provider outcome permits that conclusion. Refund records have their own pending/succeeded/failed status. The bill's paid status is derived from verified, allocated funds and explicit adjustments.

Core invariants:

1. Pending, rejected, and pre-approval cancelled orders never create actionable kitchen work or bill charges.
2. Every manager decision and kitchen transition checks the expected current state.
3. New orders require the exact dining session to be open.
4. Every new submitted batch requires its own approval.
5. Submitted amounts and options are immutable snapshots.
6. A finalized bill cannot silently change during a payment attempt.
7. Payment success requires verified payment evidence, not a browser flag.
8. A visit closes only when work is resolved and its financial balance is settled or an explicit authorized exception is recorded.

## 11. Availability, price changes, and cancellation

### Availability checks

Validate availability when showing menu choices, when submitting, and again when approving. The server makes the decision even if an old screen still displays Add. Coordinate availability edits and approval through the same transaction/locking discipline so the outcome follows a defined committed ordering.

If the unavailable change commits first, a pending order containing that dish cannot be approved. If approval commits first, the kitchen ticket remains accepted and a later availability toggle does not remove it. If staff then discovers it cannot be prepared, use the exception workflow.

Manual availability does not reserve numerical portions. “Only two remaining” requires a later stock/reservation design with atomic deductions, cancellation releases, and expiry rules.

### Pricing

Use integer minor units with a currency code for money, exact precision for rates, and one shared rounding policy. At submission, compare a customer-acknowledged quote/menu version, validate options, and calculate amounts on the server. A changed price requires a fresh customer confirmation before the order is created.

Persist dish name, chosen variant/options, quantity, unit amount, tax/charge configuration, calculated line amounts, and final quoted total. Once submitted, later menu edits do not change that order's amount. Do not reprice silently during approval. Configure taxes and disclosed charges from the restaurant's requirements; do not invent a universal rate.

### Cancellations and exceptions

- The guest may cancel their own pending order. Cancellation races with approval must produce exactly one valid result.
- After approval, the guest requests cancellation and staff decides.
- A queued line may be voided by an authorized manager using a guarded transition that races safely with Start Preparation.
- Once preparation has started, the kitchen must acknowledge the stop/cannot-fulfill request before the manager confirms a void. Record that acknowledgement and the decision.
- A served line is not deleted or rewritten as though it never existed. A permitted bill adjustment records the correction and reason.
- Substitutions require customer confirmation and a new approved submission in the MVP.
- Rejections, voids, refunds, and adjustments record actor, time, reason, and previous state.

## 12. Billing and both payment methods

### Bill preparation

The manager begins checkout, which prevents new orders in the same transaction discipline used by submission. Resolve pending reviews and ensure accepted lines are served or explicitly voided. Create one combined bill from chargeable order snapshots, with clearly shown authorized discounts/adjustments and applicable charges. Finalize a versioned amount before either payment route begins.

A group chooses one payer for online payment. The payer's scoped bill access includes that finalized bill, payment status, and receipt; it does not grant staff actions. Bind payment authority to the exact active bill version and revoke it when that version is superseded. A late payment against an older version becomes a reconciliation exception and never silently pays a newer version. Split bills, partial payments, and mixed-tender settlement are deferred.

If all orders were rejected/voided or authorized discounts leave zero due, staff can close the session once all work is resolved. Record the zero-balance outcome without creating a fictitious payment or a zero-value provider checkout.

### Counter payment

The customer can pay cash, a card terminal, or an external UPI method used by the restaurant. Authorized staff verifies receipt and records method, amount applied, time, staff identity, and a reference where relevant. For cash, tendered amount/change can be displayed separately from the bill amount applied. Clicking “I paid” on a customer device never marks a bill paid.

### Online payment

Assuming the restaurant operates in India, Razorpay Standard Checkout is the proposed first provider. Confirm merchant readiness and enabled methods before implementation; keep its integration isolated in a provider-specific service.

Restaurant food orders and provider payment orders are separate concepts. Payment failure leaves an outstanding bill; it must not cancel food already prepared or served. The proposed payment flow is:

1. The server locks/checks the finalized bill, creates or reuses a local collection intent, and fixes the amount/currency/version.
2. The provider service creates or retrieves the corresponding provider order outside a long database transaction.
3. Persist the mapping before opening checkout. If the provider call times out with an uncertain result, reconcile the attempt instead of blindly creating a second one.
4. Open provider-hosted checkout with server-issued details.
5. Treat the browser callback as input for backend verification.
6. Verify the signature against server-held identifiers and verify the provider payment state, amount, currency, and bill/order mapping.
7. Mark funds successful/allocatable only after the required captured state is verified. Authorization alone is not a completed bill payment.
8. Use signed webhooks and server reconciliation to recover missed browser callbacks.
9. Update the bill, notify customer/manager, and offer a receipt. Table closure is still an explicit staff action.

Razorpay documents server-created orders, mandatory server-side checkout signature verification, and subsequent payment-status verification in its [Standard Checkout integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/). The exact SDK and endpoint contracts will be checked against the pinned integration version.

### Webhooks, retries, and unknown outcomes

Preserve the original request bytes for signature verification, then validate and persist a webhook inbox record before acknowledging successful receipt. Deduplicate provider events and provider payment IDs independently. Process events idempotently, retry failed internal processing, and avoid regressing a successful state when an older event arrives. Use one shared payment-state updater for webhook events and authenticated provider checks. These requirements reflect Razorpay's [webhook validation](https://razorpay.com/docs/webhooks/validate-test/) and [duplicate/out-of-order delivery guidance](https://razorpay.com/docs/webhooks/best-practices/).

Use a scheduled reconciler for uncertain attempts and a daily payment comparison. A timed-out/failed attempt may later be authorized; its initial failure indication is not a reason to ignore later provider evidence. Keep tracking the original bill and handle any late capture or refund explicitly. See [Razorpay payment-status recovery](https://razorpay.com/docs/payments/payment-gateway/payment-status-recovery).

Do not assume a payment-creation endpoint accepts a general idempotency header merely because another provider endpoint does. Verify the exact contract; application-level attempt identity, unique mappings, and reconciliation remain necessary.

### Online versus counter races

Allow one active settlement attempt for a bill. An active/unknown online attempt blocks ordinary counter settlement until staff reconciles it. A stale online checkout must not be treated as safely cancelled merely because its browser window closed.

External networks can still deliver a late capture after a staff exception or a second attempted payment. Record every verified movement of money. Allocate the bill only once, show any excess as an overpayment exception, and arrange a tracked refund. Late events always refer to the original immutable bill and visit, even if a new group now occupies the physical table. Do not discard a valid late payment event because the bill is already paid, and do not promise that UI locking alone makes duplicate external charges impossible.

### Refunds and receipts

Include a small refund/overpayment workflow for holders of explicit refund permission, assigned to the admin by default: reason, amount limits, reference to the original successful payment, initiated status, and verified completion status. Use the provider dashboard with recorded reconciliation if automated refund execution is not yet enabled; never show Refunded before verification. Counter refunds require a staff-recorded money movement. Keep original bills and receipts immutable and record subsequent corrections separately. Refunds update financial records and net-collection reporting without reopening a closed dining session.

Test mode must be available before merchant live credentials. Store secrets only on the backend and use the provider checkout for card/payment credential entry. The application should not store raw card details or UPI PINs.

## 13. Recommended technical architecture

| Area | Recommendation | Purpose |
| --- | --- | --- |
| Customer and staff frontend | Next.js, React, TypeScript | One codebase with separate role layouts |
| Styling | Tailwind CSS and accessible UI primitives | Responsive menu and operational dashboards |
| Backend | Node.js, Express, TypeScript | Central business services and REST API |
| Database | PostgreSQL | Relational orders, permissions, bills, and transactions |
| Data access | Prisma, with controlled SQL where needed | Schema management and typed data access |
| Live updates | Socket.IO | Prompt queue, status, and availability notifications |
| Validation | Shared schemas such as Zod | Consistent request and form validation |
| Payments | One provider service, initially Razorpay | Online checkout, verification, reconciliation |
| Images | Object storage with controlled uploads | Menu images independent of application releases |
| Testing | Service tests, API integration tests, Playwright browser tests | Business behavior and complete dining flow |
| Packaging and runtime | Containerized frontend/API/worker; persistent database | Reproducible local and deployed environments |

Next.js's [App Router](https://nextjs.org/docs/app) and [TypeScript support](https://nextjs.org/docs/app/api-reference/config/typescript) support the proposed frontend organization. Choosing Next.js is an engineering recommendation, not a requirement imposed by the product.

Use a modular monolith: one backend with separated authentication, menu, table-session, order, approval, kitchen, billing, payment, and notification services. One persistent API instance and one small worker process from the same codebase are sufficient as the starting deployment design. Share a database-backed outbox/inbox rather than introducing a message broker immediately.

Serve the web app and API through the same public origin where practical. Keep business rules in the Express services; do not implement a second competing order engine inside Next.js route handlers. Socket notifications indicate that authoritative HTTP/API data should refresh.

Pin maintained, compatible versions and the lockfile during Phase 1. Redis, multiple API replicas, multiple kitchen stations, and independent microservices are later operational choices when evidence justifies them.

## 14. Proposed database design

These are proposed tables and responsibilities; names may be adjusted during schema design.

| Entity/group | Main data and responsibility |
| --- | --- |
| `restaurants` | Name, currency, time zone, business settings |
| `staff_users`, `staff_roles`, `staff_sessions` | Staff identities, permissions, hashed credentials, revocable sessions |
| `dining_tables` | Unique table label, active status, QR locator/hash/version |
| `dining_sessions` | Table, state, opening/closing actors, join-code hash, timestamps, version |
| `session_participants` | Guest identity/token hash, exact visit, expiry, revocation |
| `menu_categories` | Category name, ordering, published state |
| `menu_items`, `menu_variants`, `menu_images` | Dish content, prices, availability, chosen simple variants, images |
| `orders` | Participant, visit, order number, review decision, quoted totals, actor/reason, version |
| `order_items` | Immutable dish/price/options/charge snapshots and current fulfillment state |
| `order_events` | Chronological submission, review, kitchen, serving, and exception history |
| `service_requests`, `cancellation_requests` | Help/bill requests and kitchen acknowledgement of cancellation |
| `bills`, `bill_lines`, `bill_adjustments` | Versioned finalized financial snapshots and explicit corrections |
| `bill_access_grants` | Exact bill/version, scoped payer/receipt permissions, expiry and revocation |
| `payment_intents` | One bill/version collection process, trusted amount/currency, provider order mapping, stable operation identity |
| `payment_attempts` | Individual provider payment IDs/statuses linked to an intent, failure details, reconciliation timestamps |
| `payments`, `payment_allocations` | Verified online/counter movements and funds applied to a bill |
| `refunds` | Original payment, requested amount, actor/reason, provider reference, verified outcome |
| `payment_exceptions` | Uncertain collection, amount mismatch, late capture, overpayment, failed refund, reconciliation discrepancy |
| `webhook_events` | Provider event identity, verified payload metadata, processing state, retry information |
| `idempotency_records` | Actor/scope/key, request hash, operation result/reference |
| `outbox_events` | Durable event IDs, entity versions, publication/retry state |
| `audit_logs` | Sensitive staff actions, before/after metadata, reasons, correlation IDs |

Store provider data only as necessary, with access controls and retention limits; avoid logging full sensitive webhook payloads. Provider/event identifiers and payment identifiers require uniqueness in the correct account/environment scope.

### Constraints and indexes

- One non-closed dining session per table.
- Unique table label within a restaurant.
- Unique order number in its defined restaurant/business-day scope; do not generate numbers with unsafe `MAX + 1` logic.
- Positive quantities, nonnegative amounts where appropriate, valid foreign keys, and explicit allowed states.
- Unique idempotency key within actor and operation scope; same key with a different payload is a conflict.
- Unique provider payment identity and event identity; payment allocation cannot apply the same movement twice.
- Guard the one-active-settlement rule and reconcile overpayments without deleting real payment records.
- Index pending orders, kitchen items, active sessions, bill/payment history, and unprocessed outbox/inbox records.
- Retain historical snapshots and referenced items through archival/soft deletion instead of breaking order history.

Use UTC timestamps for storage and the restaurant's configured time zone for screens and daily reports. Include restaurant identifiers where data is restaurant-owned, without claiming that this alone implements secure multi-restaurant SaaS.

## 15. API plan

Use versioned REST endpoints and one consistent error/response format. Names below are proposed contracts, not existing routes.

| Area | Representative endpoints |
| --- | --- |
| Public menu | `GET /api/v1/menu/tables/:qrLocator`, `GET /api/v1/menu/items/:id` |
| Guest access | `POST /api/v1/guest/join`, `GET /api/v1/guest/session` |
| Quotes/orders | `POST /api/v1/orders/quote`, `POST /api/v1/orders`, `GET /api/v1/orders/mine` |
| Customer actions | `POST /api/v1/orders/:id/cancel`, `POST /api/v1/service-requests` |
| Staff login | `POST /api/v1/staff/auth/login`, `POST /api/v1/staff/auth/logout` |
| Manager review | `GET /api/v1/manager/orders`, `POST /api/v1/manager/orders/:id/approve`, `POST /api/v1/manager/orders/:id/reject` |
| Tables | `POST /api/v1/manager/tables/:id/sessions`, `POST /api/v1/manager/sessions/:id/checkout`, `POST /api/v1/manager/sessions/:id/close` |
| Kitchen | `GET /api/v1/kitchen/items`, `POST /api/v1/kitchen/items/:id/start`, `POST /api/v1/kitchen/items/:id/ready` |
| Exceptions/serving | Dedicated cancellation request/acknowledgement, void, and served actions |
| Admin menu | CRUD under `/api/v1/admin/menu`, dedicated availability mutation |
| Billing | Bill preview/finalize/access grant routes under `/api/v1/bills` |
| Online payments | `POST /api/v1/bills/:id/payment-attempts`, payment verification/status routes |
| Counter payments | `POST /api/v1/manager/bills/:id/counter-payments` |
| Provider webhooks | `POST /api/v1/webhooks/razorpay` with raw-body verification |
| Reports | Authorized date-filtered reports and exports under `/api/v1/admin/reports` |

Commands carry an idempotency key when retries could duplicate work. State changes carry an expected version/state. Server authorization controls every resource lookup; a submitted ID is only a lookup input. Paginate historical lists and return only fields appropriate for the caller.

Examples of stable error codes and messages:

- `ITEM_UNAVAILABLE`: “Paneer Tikka is currently unavailable. Please update your order.”
- `MENU_CHANGED`: “Some prices or choices have changed. Review the updated total before ordering.”
- `ORDER_ALREADY_UPDATED`: “This order has already been updated. Refresh to see its current status.”
- `SESSION_CLOSED`: “This table session has ended. Please ask staff to start a new session.”
- `PAYMENT_PENDING`: “We are checking your payment. Please wait before trying another payment method.”
- `PROVIDER_UNAVAILABLE`: “Online payment is temporarily unavailable. Please ask the manager for help.”

For an uncertain payment, do not present a failure message that encourages immediate repayment.

## 16. Transactions, concurrency, and live reliability

### Order submission

Within one short transaction, verify participant/session eligibility, check the idempotency record, validate menu/quote data, calculate amounts, create snapshots, and write the order event and outbox event. Check the session under the same locking/version discipline used by Begin Checkout. A repeated identical submission returns its saved result; reuse with different data returns a conflict.

### Approval

Atomically check the manager permission, expected pending state/version, dining-session eligibility, and item availability. Commit the decision, kitchen eligibility, event history, and outbox event together. Two managers acting simultaneously must not create two kitchen tickets. Approval against a cancelled/rejected order must fail clearly.

### Locking and outside calls

Use consistent lock ordering, short transaction timeouts, and bounded retries for retryable database conflicts. PostgreSQL documents row locking for coordinating conflicting updates; Prisma documents atomic groups of writes. See [PostgreSQL explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html) and [Prisma transactions](https://www.prisma.io/docs/orm/fundamentals/transactions). Do not hold database transactions open during payment-provider calls.

### Live updates

Important event families include order submitted/reviewed, item progress changed, availability changed, assistance requested, checkout changed, and payment state changed. A dispatcher sends committed outbox events with unique IDs and entity versions to server-authorized audiences. Duplicate publication is safe; old events must not move a screen backward.

Socket.IO documents default at-most-once delivery and warns that connection recovery is not always successful. Therefore, clients refetch authoritative queues on connection/reconnection, page refresh, and version gaps, and perform periodic reconciliation. See [delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/) and [connection recovery](https://socket.io/docs/v4/connection-state-recovery/).

For the pilot, use a modest configurable refresh interval, such as 10–15 seconds, as a safety net. Show last refresh/disconnected indicators. A process crash after approval but before broadcasting must still leave the approved work visible from the database. Sound and vibration, when enabled by the device/user, supplement visible state.

## 17. Coding standards

Apply the user's existing Node.js service-oriented conventions:

- Controllers handle validated input, service invocation, and HTTP responses.
- Business rules, database operations, transactions, and provider calls live in service functions.
- Provider-specific operations live together in a dedicated service, such as the Razorpay service.
- Services accept explicit data, not HTTP request/response objects.
- Controllers and service functions use try/catch with structured error logging and appropriate propagation.
- Log before and/or after service calls, with request/operation correlation IDs. Avoid redundant stack-trace noise.
- Return meaningful application messages and safe provider errors; do not expose SQL, credentials, internal addresses, or raw provider responses.
- Do not log passwords, session tokens, join codes, payment secrets, or unnecessary personal data.
- Use readable spacing, a blank line between separate calls/logical blocks, validation schemas, consistent naming, and lint/format rules.
- Keep allowed state transitions and money calculations centralized and covered by meaningful tests.

The current source for these conventions is the user's saved [Node.js rules](https://chatgpt.com/library?file_id=libfile_c42efae9cd5081919c53f0211d2e23f9&account_id=435fd8be-fb5a-4e13-9759-b03fcfa7b7c4).

## 18. Security and privacy requirements

Use HTTPS, secure HTTP-only cookies, revocable server-side sessions, modern password hashing, request-origin/CSRF defenses for cookie-authenticated mutations, validation, and rate limiting. Separate guest, staff, and payer permissions. Validate socket access on connect/reconnect and revoke access when staff/session permissions change.

Limit login/join/order bursts, upload size and image types, and note lengths. Use parameterized database access, safe output rendering, restricted administrative mutations, and least-privilege database/storage credentials. Production errors must not expose internal details. Express's [production security guidance](https://expressjs.com/en/advanced/best-practice-security.html) supports these operational controls.

Keep production, staging, and development databases and payment credentials separate. Use synthetic orders and test-mode payment data during development. Never let a development environment send operational customer notifications or charge live payment credentials by default.

Make customer identity collection optional unless the selected payment flow requires particular fields. Define retention for guest access, notes, staff audit records, and financial records with the restaurant. Financial reports and refunds need their own permissions. Archive historical business records rather than silently deleting them.

## 19. Screens and navigation

| Surface | Main screens |
| --- | --- |
| Customer | QR/table landing, join code, menu/search, dish details, cart, order tracking, assistance, bill request, payer bill, checkout result, receipt |
| Manager | Login, pending approvals, order details, table/session map, active table details, ready-to-serve queue, service requests, checkout, counter payment, payment exceptions |
| Kitchen | Login, preparation board, item/ticket detail, issue report, cancellation acknowledgement, recently completed work |
| Admin | Dashboard, categories, dishes/variants/photos, availability, tables/QR generation, staff/roles, settings, financial/order reports, refund exceptions, audit history |

Suggested role route groups are customer menu routes and `/staff/manager`, `/staff/kitchen`, and `/staff/admin`. Staff navigation shows only permitted functions, while the backend independently checks access.

Wireframes should demonstrate loading, empty, unavailable, validation-error, disconnected, approval-rejected, payment-pending, payment-failed, and successful states. Do not design only the happy path. Use large touch targets and readable contrast; verify on real mobile screens and a kitchen tablet/display.

## 20. Development phases and completion gates

| Phase | Main deliverables | Gate before moving forward |
| --- | --- | --- |
| 1 — Requirements and foundation | Confirm decisions; wireframes; API/state contracts; repository setup; web/API/database connection; initial migrations; staff auth; validation/error/logging foundations | App runs locally, health/database checks pass, protected routes enforce staff access |
| 2 — Admin menu and tables | Categories, dishes, photos, variants if required, availability, tables, QR generation, session open/join/close foundation | Admin creates a menu/table; phone QR resolves correct table; unavailable states persist |
| 3 — Customer ordering | Mobile menu, details, cart, quote validation, guest credentials, immutable order creation, own history | Real QR-to-pending-order flow works; duplicate submit and stale quote handled |
| 4 — Manager approval | Pending dashboard, details, approve/reject, reasons, audit events, availability recheck, concurrency controls | Only one decision succeeds; unapproved work never reaches kitchen |
| 5 — Kitchen and service | Queue, preparing/ready/served flow, live notifications, reconnect recovery, assistance and approved-item exceptions | Full order-to-served flow survives refresh and disconnection |
| 6 — Bills and counter payment | Combined bill, checkout locking, bill finalization, payer access, verified counter settlement, receipt, table reset | Bill matches served/voided outcomes; checkout/submit races and prior-session access are blocked |
| 7 — Online payment | Provider test integration, attempt identity, checkout verification, signed webhook inbox, reconciliation, method-switch controls, refund/overpayment handling | Success/failure/unknown/duplicate/late events reconcile correctly in test mode |
| 8 — Hardening and reports | Permission review, meaningful automation, reports, load checks, image/performance work, backups and restore rehearsal | Critical acceptance scenarios pass; operational limits and recovery documented |
| 9 — Controlled restaurant pilot | Real menu/QRs, staff walkthrough, limited live tables, authorized merchant activation, monitoring, feedback fixes | Staff can run an entire service and recover common exceptions with accurate bills |

Complete a working vertical path early: one seeded table, one dish, one customer submission, one manager approval, and one kitchen screen. Expand menu variety and visual polish around that validated path.

**Planning allowance:** approximately 35–50 focused developer working days for a polished single-restaurant pilot with both payment methods, or roughly 7–10 full-time working weeks for one developer. This is an initial engineering estimate, not a delivery commitment. Existing components, team size, merchant readiness, real menu content, hardware, and feedback can materially change it. Estimate again after Phase 1.

## 21. Meaningful verification plan

Use unit/service tests for money calculations and transition rules, database-backed integration tests for transactions/permissions, and browser tests for cross-role workflows. Use actual concurrency tests for the races below, not only sequential mocks.

| Scenario | Expected outcome |
| --- | --- |
| Normal meal with counter payment | Scan, join, submit, approve, prepare, serve, finalize, verify payment, close |
| Normal meal with online payment | Verified captured payment settles the correct finalized bill |
| Rejected order | Reason shown; no kitchen work and no bill charge |
| Multiple diners / additional orders | Separate submissions, individual access, one combined staff bill |
| Dish unavailable in a stale cart | Server blocks submission and preserves an editable cart |
| Dish unavailable before approval | Approval blocked; no partial silent acceptance |
| Price change before submit | Updated quote requires confirmation |
| Price change after submit | Saved order price remains unchanged |
| Double tap / timeout retry | Same logical submission returns one saved order |
| Two managers act together | One valid decision, no duplicate tickets |
| Cancel versus approve | Exactly one allowed transition wins |
| Start preparation versus void | Valid guarded outcome; no hidden preparation after confirmed cancellation |
| Begin checkout versus submit | Either order is included before checkout or new submission is blocked |
| Old table-session token | Cannot access/order under the next seating |
| Unauthorized guest/staff request | Backend rejects cross-participant, cross-role, or tampered-resource access |
| Process restart after commit | Durable order and notification work remain recoverable |
| Socket disconnection / out-of-order events | Refetch recovers current state; old events do not regress progress |
| Forged checkout callback/webhook | No payment success or financial mutation |
| Duplicate/out-of-order payment events | No repeated allocation or downgrade of successful payment |
| Payment succeeds with browser closed | Webhook/reconciliation updates the correct bill |
| Provider timeout / unknown payment | Visible pending verification; no unsafe new charge attempt |
| Online and counter race / late capture | Settlement guard plus explicit overpayment/refund resolution |
| Refund processing fails | Original payment retained; refund remains unresolved and visible |
| Superseded bill / old payer grant | Old payment authority is revoked; late funds become an explicit exception |
| Zero-due bill | Staff closes the resolved visit without inventing a payment |
| Database restored from backup | Authorized rehearsal confirms usable records and reconciliation procedure |

Suggested pilot targets, to validate rather than assume: a typical phone menu loads within about three seconds on the agreed network; ordinary queue updates appear within about two seconds while connected; a 20-table simulation with roughly 80 guest browsers and several staff screens produces no lost or duplicate orders. Adjust the load profile to the real restaurant and record the environment and measured results.

## 22. Deployment, operation, and recovery

Start with separate development, staging, and production environments. Use a public HTTPS domain, persistent API hosting that supports long-lived socket connections, PostgreSQL backups, object storage for menu images, and a managed process/container for the outbox/webhook reconciliation worker. Choose the exact hosting provider after budget and availability requirements are known.

A same-origin proxy can route browser pages to Next.js, API requests to Express, and socket traffic to the persistent API. Test cookie behavior and socket upgrades in the actual deployment rather than assuming local behavior matches production.

Deploy through lint/type checks, meaningful tests, a build, reviewed migrations, and environment validation. Back up before changes that need a recovery path. Prefer backward-compatible schema changes so an application rollback remains possible. Never run destructive migration resets on a live restaurant database.

Monitor API failures, pending-order age, kitchen waiting time, stale dashboards, database health, outbox backlog, unprocessed webhooks, unknown payment attempts, overpayments, and reconciliation failures. Set pilot thresholds with staff; they are operational targets, not universal guarantees.

Document who responds when the system or network is unavailable. Staff can use a manual ordering fallback, then reconcile entries before resuming digital submission to avoid duplication. Cached menu browsing is optional; the MVP must not claim that an offline order was accepted. A confirmed order exists only after server acknowledgement.

Set backup retention, acceptable data-loss window, and recovery-time targets before live launch. Verify recovery with a restore rehearsal, and reconcile provider payments after restoring old database state. Customer devices cannot reach the developer's `localhost`; phone tests need an appropriate reachable test address, and provider webhooks need a supported public HTTPS endpoint.

## 23. Launch inputs and operating costs

The restaurant supplies its name/logo, real dish names/descriptions, images it can use, prices, variants, ingredient/allergen information, table list, staff list, operating hours, and applicable charge/refund policies. Select a stable kitchen display and manager device. Confirm that restaurant connectivity is adequate and a fallback method exists.

For online payments, confirm merchant onboarding, supported methods, test/live credential ownership, webhook configuration, refund authority, and the exact entity receiving payments. No merchant account or live payment action is created by this plan.

Budget for domain registration, application/worker hosting, database and backups, image storage, payment-provider fees, and any optional devices or printers. No fixed monthly figure is claimed here because traffic, hosting tier, merchant pricing, and hardware choices are not yet known. Obtain current prices during deployment planning.

## 24. Later milestones

After the first restaurant has a stable full dining flow, prioritize enhancements from actual usage:

1. Partial manager acceptance with explicit revised customer totals and consent rules.
2. Customer-approved substitutions and richer modifier/add-on combinations.
3. Kitchen stations, ticket printing, and per-portion readiness.
4. Finite dish counts, ingredient inventory, recipes, and stock reservation.
5. Split bills, split/mixed payments, table transfers, and table merging.
6. Repeat-customer accounts, loyalty, feedback, promotions, and multilingual menus.
7. Reservations, takeaway, delivery, and third-party integrations.
8. Multiple branches/restaurants, tenant isolation, platform administration, and subscription billing.
9. Optional AI features only for a defined need, with verified restaurant data; AI is not required for the core application.

## 25. Recommended next step

Begin Phase 1 after reviewing this plan: finalize the remaining defaults, prepare customer/manager/kitchen/admin wireframes, agree the state/API contracts, and establish the frontend, backend, database, authentication, and error/logging foundations.

The next demonstration should be an actual vertical flow from a scanned table QR through a saved pending order, manager approval, and a kitchen ticket. Broader features should be added against that working foundation, with each phase's gate verified before moving forward.

## Primary technical references

1. [Next.js App Router](https://nextjs.org/docs/app) and [TypeScript configuration](https://nextjs.org/docs/app/api-reference/config/typescript).
2. [PostgreSQL explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html).
3. [Prisma transactions](https://www.prisma.io/docs/orm/fundamentals/transactions).
4. [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/) and [connection state recovery](https://socket.io/docs/v4/connection-state-recovery/).
5. [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).
6. [Express production security guidance](https://expressjs.com/en/advanced/best-practice-security.html).
7. [Razorpay Standard Checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
8. [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/) and [webhook delivery practices](https://razorpay.com/docs/webhooks/best-practices/).
9. [Razorpay payment-status recovery](https://razorpay.com/docs/payments/payment-gateway/payment-status-recovery).

References were checked while preparing this plan. Confirm exact supported dependency versions, provider contracts, and enabled merchant features when implementation begins.

# API implementation history

For the current completed local checks and outstanding external release work, see [Local acceptance](../../docs/LOCAL_ACCEPTANCE.md). The milestone entries below describe their status when written; older “pending” notes are not the current release checklist.

## Milestone 1 — web session integration

For a read-only local installation check, run
`/Applications/XAMPP/xamppfiles/bin/php bin/doctor.php` from the project root.
It checks PHP, the MySQL driver, connectivity, core tables and institution/contact
migrations without printing credentials or changing records. Exit code 1 means
an issue remains; follow its specific diagnosis before rerunning setup.

Serve this checkout with its existing PHP/MySQL configuration. Open
`/design/v2/live.html` from the same server; a standalone static server cannot run PHP.

JSON endpoints use `index.php?action=...`:

Community milestone: GET community returns approved clubs, the caller's membership
status and campaign registration state. POST community_action supports join (explicit
consent), rsvp and unrsvp. Existing club_action transactions enforce membership
approval, event status/time and ownership. Administrative actions are not accepted
through this endpoint. Management remains in clubs.php. New UI checks and the 36
SQLite workflow checks pass; real HTTP/database validation is pending MySQL restart.

Private report upload: POST health_upload accepts multipart test_name, test_date,
optional test_value/test_unit/lab_name and document. It requires an authenticated
personal account and CSRF header; actual MIME, signature and 2 MB limits reuse
receive_private_upload. Owner ID is always taken from the session. Documents stay
in private database storage and downloads use existing authorization checks.
health-upload.js installs the upload form within Health Records. Deletion/report
review still use the existing private management page. The 15 SQLite health checks
pass; a real multipart MySQL upload remains unverified while MySQL is stopped.

Health milestone: GET health returns only the signed-in personal account's safe
preference fields, report metadata and hospital sharing list. POST health_update
supports preferences (blood_group, donor_enabled and reminders_enabled booleans),
grant (verified hospital_id and consent=true) and revoke. No supplied owner_id is
accepted. Changes lock the owner row and protect active donation commitments;
blood-group changes reset screening to Pending. Report upload/delete remain on the
existing private health_records.php page. tests/api_health.php covers these rules
using isolated SQLite fixtures; native live validation requires MySQL running.

Stock UI update: POST stock_update accepts blood_group, type, operation, units and
mandatory note; only hospital staff may write their own stock. Row locking prevents
reducing totals below reserved stock and every success records inventory/audit rows.
POST stock_thresholds accepts all eight group minimums (0–1000). Both forms are now
inside the new stock screen. Native regression cases were added to hospital_api.php;
the most recent run was blocked by local MySQL being stopped (connection refused).

Prescription milestone: GET prescriptions lists assigned hospital requests (or
central-admin requests), excluding self-created requests. POST prescription_review
requires id, latest document_id, status (Reviewed / Needs correction), and note.
The shared includes/prescriptions.php service is also used by request_documents.php.
It enforces reviewer scope, no self-review, active/unexpired requests and latest-file
matching under the request lock. Private downloads retain document.php access checks.
Hospital dashboard and Account/sidebar review links now open the connected review UI.

Hospital milestone: GET hospital_dashboard, stock and donations are scoped to the
verified staff hospital (central admin reads require an explicit hospital_id).
GET reservations is scoped to the account/hospital; collection codes are returned
only to the reservation owner. POST donation_update reuses clinical donation
services. POST reservation_update supports approve/reject/collect/cancel with
transactional stock locks and code checks. Administrators monitor collection but
cannot process it. Hospital screens now use live data; manual stock adjustments,
threshold settings and prescription review still open their existing PHP pages.
`tests/hospital_api.php` checks native transactional behavior in a disposable DB.

- GET session: session cookie and CSRF token.
- POST login: email, password, portal (`personal` or `hospital`). Returns a new CSRF token.
- GET me: safe account summary and current donor status.
- GET notifications: the signed-in account's latest 100 notifications.
- POST read_notifications: optional id; marks one owned notification or all owned
  notifications read. Uses CSRF and user ownership in the UPDATE predicate.
- GET history: latest 100 donations, scoped to the personal account or hospital;
  administrators see the system list. No private medical notes are returned.
- GET donors: blood_group, optional area, page (20 records).
- GET requests: role-scoped records, page (20 records).
- GET request: id; safe details, permitted actions and participant response summary.
- POST respond: id, operation, optional candidate_id for select. Supports interest,
  select, confirm, donated, receipt and withdraw using existing transaction services.
- GET options: canonical Bangladesh location hierarchy and verified hospital choices.
- POST create: multipart form with blood_group, source_type, urgency, units,
  division/district/upazila, patient_relation, optional hospital_id/note,
  document_consent=1 and prescription file (actual JPG/PNG/PDF, max 2 MB).
- POST logout: empty JSON object, invalidates the signed-in session.

POST requires `X-CSRF-Token` from session/login. Same-origin cookies are required.
Account lockout and verification reuse existing login policy. Every protected call
refreshes account status and checks hospital verification and inactivity timeout.
Use HTTPS in deployment. No wildcard CORS is enabled.

Directory results omit phone, email, precise coordinates and medical details.
Request results omit patient names, contact information and prescriptions.
Only the owner/admin sees all donor responses. Other participants see their own.
Actions are revalidated by the transaction service after checking the allowed stage.

This milestone supports the web client; native Flutter bearer-token authentication,
push notifications remain unimplemented. Request creation and private prescription
uploads now work through the create endpoint; no clinical review is automated.
`design/v2/index.html` remains the separate visual prototype with fictional data.

## Connected design preview

Run `sh bin/start-preview.sh` and open
`http://127.0.0.1:8511/design/v2/index.html?live=1`.
Local database configuration stays in the Git-ignored `config/database.local.php`.
The live-mode banner distinguishes connected screens from fictional previews.
Login uses the real API; the public directory searches eligible donors and the
request view reads the signed-in account's scoped records. Detail and donor response
actions and request creation now run within the connected design. Bank reservation
actions still use the existing PHP workflow. Other screens use in-memory demo state.

Verified against the existing local database on 2026-11-20:
all four demo-role logins; donor searches; role-scoped request reads; seeker and
hospital ownership checks; safe directory fields; logout followed by denied access.

Run `php -d session.save_path=/tmp tests/api_requests.php` for isolated sequential
request-service tests: full donation lifecycle, privacy, ownership and duplicate receipt.
Real HTTP detail reads were checked without changing existing request records.

`tests/api_create.php` creates and removes a random QA database to verify native
creation, private document storage, field/role rules and transaction rollback.

Central administration: `admin_overview`, `admin_accounts`, and
`admin_account_update` require the central admin role. Account activation retains
contact verification and hospital approval requirements. Account mutation checks
run with `php -d session.save_path=/tmp tests/api_admin.php` (9 SQLite checks).
The overview includes up to five institutions with pending applications, ordered by pending count.
Account search accepts an optional page (1–1000) and returns up to 20 accounts with
page, has_more and an is_self flag per account. Only current login locks are shown.

Admin sign-in opens the central overview; university administrators retain their
institution workspace. `tests/admin-ui.cjs` exports an async JSDOM test runner
covering overview rendering, escaped account data and navigation during loading.

Live verification on 2026-11-30 after MySQL restart: doctor passed all installation
checks; 21 hospital/stock, 18 institution and 21 creation checks passed in disposable
databases (removed afterward). Real local HTTP checks passed for admin login,
overview/account reads, safe account fields, invalid-CSRF rejection, logout/access
denial and the public donor directory. Existing application records were unchanged;
account activation/blocking HTTP mutations remain covered by isolated service tests.

Legacy signed-in pages expose a New workspace link with `workspace=1`. The connected
UI restores identity before choosing the central, hospital, university or personal
workspace; guests reach login. `tests/session-ui.cjs` verifies all five cases.
Local HTTP checks verified the dashboard link and the shared admin session.

Hospital staff review now runs within the connected verification screen. Admin-only
GET hospital_applications filters Pending/Approved/Rejected applications; POST
hospital_application_review accepts application_id, decision and note with CSRF.
Both UI generations share includes/hospital_review.php, with transaction locks,
verified-hospital enforcement and contact verification before account activation.
Ten isolated SQLite checks pass in tests/hospital_review.php; interface escaping and
approve submission were checked with JSDOM. Live HTTP testing of these new routes
is pending: local MySQL was unreachable again on 2026-12-01. Hospital registration
and verification references still open their existing authorized PHP pages.

Connected reports: GET reports accepts kind/from/to and returns at most 200 rows,
restricted to central administrators. The existing reports.php and API share
includes/report_data.php. The new report screen renders the result and links its
successful filters to the existing authorized, audited CSV download (5,000 rows,
spreadsheet formula escaping preserved). Stock and Clubs are labeled snapshots.
Thirteen SQLite report checks pass, plus JSDOM escaping/download-link checks.
Live MySQL execution remains pending while the local database service is stopped.

Nearby map: GET nearby_donors requires a personal or verified hospital session,
valid blood_group and canonical optional division/district/upazila filters. It
returns up to 200 available eligible donors without active commitments, with recent
location consent only. Coordinates are rounded to two decimals; names/contact
details are excluded. includes/donor_map.php rejects stale/future/invalid/outside-BD
coordinates (10 checks in tests/donor_map.php). nearby-ui.js renders Leaflet circles,
escaped popups and keyboard-accessible donor buttons; area filters cascade. Tiles
require internet and failures retain the donor list. No device geolocation or
distance ranking is performed. JSDOM checks used a Leaflet stub; real tiles and
native MySQL endpoint execution remain unverified while MySQL is stopped.

Navigation regression: phase-two.js now preserves the authenticated role in live
mode when opening review/reservation/hospital screens. Eight role-preservation
checks across live/design modes pass in tests/role-ui.cjs, alongside session and
admin interface checks. The admin, hospital-review, report and map service suites
also pass (42 checks total). These isolated checks do not replace real browser,
MySQL and mobile acceptance testing.

Responsive pass: responsive.css prevents grid children and report tables from
expanding the page, provides 44px form/button targets on narrow screens, single
column forms below 420px, safe-area spacing and a viewport-sized map. Reports use
a named keyboard-focusable horizontal scroll region. CSS parsing and report DOM
accessibility checks pass; real mobile viewport visual checks remain outstanding.

Browser check on 2026-12-01: at a 390×844 viewport, login and six fictional public
donor cards had document width equal to viewport width (390px). Login inputs were
50px high; Hospital and University portal selections exposed their correct
registration links. No console errors were captured on those pages. Viewport was
reset afterward. Authenticated mobile workflows and real map tiles remain untested.
Signed-out login no longer claims a connected account in its banner.

Repeatable live smoke checks: `python3 tests/live_smoke.py --demo` uses the existing
local demo accounts and session cookies, with database preflight before login.
Optional BB_QA_ADMIN_PASSWORD / BB_QA_DONOR_PASSWORD environment variables override
demo passwords. It reads application records; only normal authentication/session
metadata changes. All 23 checks passed on 2026-12-01 after MySQL restarted: admin
and donor login, admin account/application reads, all five reports, role denials,
map response/invalid-group validation and logged-out access. Map results can be
empty, so this does not establish real marker rendering or location consent UI.
Live approval/rejection mutations remain untested on existing application records.

Native transaction verification on 2026-12-01: tests/hospital_api.php now passes
30 MySQL checks in a disposable database, including 9 staff-review checks for
role enforcement, contact verification, reviewer/timestamp persistence, account
activation/rejection, one notification per decision, duplicate protection and
audit records. The QA database is removed in finally. Existing applications are
not altered; end-to-end browser submission against these endpoints remains pending.

Authenticated browser acceptance: demo admin sign-in, central overview, pending
hospital staff list and Stock report with real inventory rows loaded successfully;
no console errors were captured. Custom live screens now use connected-chrome.js
for escaped authenticated identity instead of the inherited Seeker/Demo header;
the Reports header was verified after reload. Real map-marker acceptance remains
blocked by zero eligible donor profiles with recent location consent. No consent
or location records were altered to make that test pass.

Personal Account → Map location sharing now opens an optional manual landmark
coordinate form. GET map_location returns only the authenticated owner's settings;
POST map_location_update requires CSRF and explicit boolean consent, ignores any
supplied user ID, validates Bangladesh bounds, and stores only rounded coordinates.
Turning sharing off clears coordinates and freshness as well as consent. No device
geolocation is requested. Eight SQLite checks in tests/location_sharing.php pass;
JSDOM verified opt-out defaults and revoke payload. Existing users' consent is not
changed. Live browser consent submission and actual map marker acceptance remain
pending a user choosing to share a location.

Location verification follow-up: tests/hospital_api.php now passes 39 native MySQL
checks, including landmark rounding, consent freshness, owner isolation, invalid
update preservation, map-point projection and revocation, all in a disposable QA
database. tests/live_smoke.py now passes 25 checks including admin denial of personal
location settings and the donor's own safe location response. No existing consent
records were changed. This still does not verify real Leaflet tiles in a browser.

Map browser acceptance completed on 2026-12-01 using a separate disposable QA
database and local port. A fictional O+ donor with shared rounded landmark location
appeared in a real Leaflet circle marker; Show on map opened the correct blood
group/area popup. All observed OpenStreetMap tile images loaded; no console errors
were captured. At 390×844, document width stayed 390px and map width was 358px with
the popup present. Viewport was reset and the QA tab/server/database removed.
Existing application records and location consent were not altered.

Shared footer/navigation: footer-ui.js normalizes every phase, including async
custom live shells, to one brand footer and one icon/label bottom navigation.
Login/registration/OTP omit bottom navigation. footer.css owns the mobile fixed
bar height, safe-area padding and footer spacing; desktop retains the side menu.
33 assertions pass in tests/footer-ui.cjs. Browser checks at 390×844 on Reports and
Hospital verification found one footer, one bar, five SVG icons, 390px document
width and identical bar top (766px)/height (78px), with the correct active item.

Verification resend hardening: code generation locks the pending user, enforces a
database-backed 60-second cooldown, and atomically invalidates prior codes before
inserting the new hash. It respects the registration caller's transaction. The
first generation also initializes the session resend timer. Six native checks
were added to tests/hospital_api.php (45 checks now pass). This remains academic
demo verification; actual Email/SMS delivery is not configured. Separate channel
verification, delivery failure handling and provider credentials are still needed
before real contact verification can be claimed.

Design completion, step 1: register.php (General/University), hospital_apply.php,
verify_account.php and both legacy login pages share auth_chrome.php and
auth-unified.css. Header/footer, palette, inputs, buttons and responsive layout
match the connected workspace. General, University and Hospital registration were
checked in a 390px browser viewport: no horizontal overflow, one header/footer;
dependent district selection worked and inputs measured 48px. Thirteen checks in
tests/auth_design.php pass, including rendering the actual OTP view with fictional
display data. OTP's full browser flow was not repeated in this styling pass.

Design completion, step 2: hospital management and verification-reference pages
opt into workspace-unified.css through the shared header/footer. Forms, cards,
buttons and footer align with the connected design. Verification records use
native details/summary cards; one starts expanded. Review notes have visible labels.
Browser checks found no horizontal overflow (375px document/client width), one
footer and 46px review buttons. Expanding another hospital revealed its form;
no console errors were captured. No approval/status changes were submitted.
PHP lint and git diff --check passed.

Design completion, step 3: request list/detail/create, donor profile/history,
reservations, health records and direct donations now opt into shared workspace
styles. Tables are contained scrollers with named keyboard-focusable regions and
column headers; errors/success messages gain alert/status semantics, including
after asynchronous content replacement. Empty states and filter forms share the
same visual treatment. All eight pages were checked via authenticated HTTP with
donor/seeker demo accounts for shared CSS/script and one footer. Six JSDOM checks
pass for table/feedback semantics and refresh handling. Donor profile fit the mobile
viewport; full visual acceptance of all eight screens remains outstanding.

Step 3 mobile follow-up: all eight personal workflows were visited in the browser
with donor/seeker sessions. Each measured document width equal to client width
(375px with the 390px viewport override and scrollbar). Requests retained a 680px
table inside a 307px scroller. No console errors were captured; no forms submitted.

Design step 4: dashboard, services, clubs, notifications, donor search, location and
donor details now share workspace styling. Dashboard hero, statistics and quick
actions use the same palette/cards. Six main seeker pages (dashboard, services,
clubs, notifications, search, my_location) were browser-checked at mobile width:
one footer, shared styles and no horizontal page overflow. Deep club/campaign
management forms and all-role dashboard variants still require visual acceptance.

Design step 5: inventory, stock thresholds, account administration, system settings,
legacy reports, prescription review and donor administration now share workspace
styles. Inventory cards expose textual availability states in addition to color;
all eight blood-group thresholds have individual cards. Seven admin pages were
checked in a 390px browser viewport: no horizontal overflow, one footer, no console
errors. Hospital staff inventory also showed the adjustment form at 390px with a
46px submit button and no overflow/errors. No stock/account/settings forms were
submitted. PHP lint and diff whitespace checks passed.

Final shared-layout audit (2026-12-02): workspace design is now the default for
every page using includes/header.php, including Testing Centre previously omitted
from the opt-in list. Club directory/member/campaign cards have consistent gaps.
Admin, Donor, Seeker and Hospital dashboards were browser-checked at 390px and
1280px: each had four stat cards, one footer and no horizontal document overflow.
An approved club's management/campaign form was checked at 390px with no overflow.
No console errors were captured. This verifies the tested layouts, not every
possible data length, validation error or device/browser combination. No workflow
forms were submitted during this audit.

Regression run 2026-12-02: all 16 PHP suite invocations passed (323 individual
checks), including fresh/legacy MySQL installation and isolated transaction tests.
The 25 read-only live HTTP checks passed. Frontend suites passed: 13 legacy checks,
6 admin assertions, 8 role assertions, 33 footer assertions and 5 session scenarios.
No bb_qa_* databases remained after cleanup. Summary: tests/results/regression-2026-12-02.json.
Email/SMS delivery, production deployment and mobile apps remain unfinished.

Installable web-app foundation (2026-12-02): manifest.webmanifest launches the
connected homepage in standalone mode. Code-generated 180/192/512px brand icons
support manifest/apple metadata. Account and legacy Services link to install.php;
supported browsers expose a user-triggered install button, with manual Safari
instructions. sw.js caches only a generic offline notice; authenticated pages,
API responses, documents and POST requests are not cached or queued. No request
is treated as successful offline. Nine tests/pwa.cjs checks pass, plus the 13 auth
design checks. Install page metadata rendered without browser console errors.
HTTPS hosting and real-device installation testing are still required. This is
a PWA foundation, not a store-distributed native Android/iOS app or completed push
notification implementation. Icons regenerate with python3 bin/generate_app_icons.py.


## Simpler search and conversations — 2 December 2026

Home exposes blood group and district first; division, upazila, institution and landmark remain in More filters. Personal donor accounts may create their own blood requests, including the same private prescription and review checks. Clinical eligibility and screening checks still apply to donations. Bottom navigation produces one icon per item even after asynchronous Account rendering.

Live workspace Chat opens either the account’s Admin/support thread or a request conversation after donor selection. Request conversations are available to their requester, currently selected donor and central administrators. Support threads are private to their owner and central administrators. Messages are stored in MySQL, escaped on display, limited to 2,000 characters, rate limited and polled every eight seconds while open. Current UI shows the latest 100 messages and up to 50 conversations; push alerts, attachments and older-message pagination are not implemented. Do not use chat to upload health documents. No real recipients received test messages.

Existing installations: run `php bin/migrate_chat.php` before opening chat. Fresh setup creates institution and chat tables. `php bin/doctor.php` checks these without changing data.

### Main administrator and delegated maintenance

Main admin access is granted only by the server operator to an existing active, contact-verified personal account. Preview eligibility without changing privileges:

```sh
php bin/grant_admin.php --email=verified@example.com
```

Append `--apply` only to deliberately grant main-admin privileges. This records an audit entry and disables the account’s donor availability. No account was promoted as part of this implementation. Never expose this command as a public registration option.

Main administrators manage public accounts, institution registration/delegation and hospital staff verification. University administrators manage members only inside their assigned active institution. Verified hospital staff manage their hospital’s requests, screening, inventory and reservations; these clinical/stock actions remain hospital-controlled. General users do not need institution membership.

Production release still requires real Email/SMS provider configuration and delivery verification, deployment configuration and end-to-end release checks. The current OTP demonstration is not actual provider delivery.


### Community group chat update

The Home chat button now defaults to one shared Community group for all signed-in, active, contact-verified accounts, including personal, university and hospital users. Names and group messages are visible to every signed-in member. A separate Private support tab preserves owner/central-admin access; request chats remain under the optional conversation selector.

`chat_rooms` maps the singleton `community` room to a thread. Room creation locks this registry row, so concurrent first visitors use one room. Support lookup and inbox queries exclude room threads to prevent mixing group messages with private support. Re-run `php bin/migrate_chat.php` for an existing installation; it preserves prior messages. Fresh setup includes this table.

Validation: isolated SQLite tests cover shared-room access, private-support separation and message persistence; native MySQL hospital tests cover one room across account types and existing workflows; chat UI tests cover default group, support switching, escaped content and login gating. Browser verified both tabs against the local preview. Public group message moderation/reporting, push notifications and older-message pagination remain future work.


### Messenger layout

Community and Support now use a dedicated full-height messenger view: compact group header, incoming bubbles on the left with initials/name, outgoing blue bubbles on the right, and a pinned composer. The chat information menu contains privacy details and existing conversation/request selectors. No fake member count, online status, call button or attachment action is displayed. The API returns an `is_self` flag derived from the authenticated sender ID for alignment.

Polling now runs every three seconds while chat is open and visible. Unchanged responses preserve existing bubble DOM and drafts; reading older messages preserves scroll position, while users already at the bottom follow new messages. Enter sends, Shift+Enter adds a line, and IME composition does not trigger sending. Reduced-motion preferences are respected. The mobile layout follows visual viewport resizing; tested at 390×844 with composer inside the viewport and no horizontal overflow. Physical-device keyboard testing is still pending. This uses polling, not WebSocket delivery.


### Community moderation — 3 December 2026

Main administrators can hide or restore a community message from its Moderate/Restore menu, with a required 3–500 character reason. Other account types, including university administrators and hospital staff, cannot moderate. Support and request conversations cannot be targeted by this action.

The `chat_moderation` table stores the current decision, operator and reason; audit logs record every change. Message bodies are retained for restoration. Hidden bodies are replaced server-side with “Message removed by admin.” for all readers, including administrators; original text is never included in the hidden-message response. Duplicate decisions are rejected. `chat_moderate` is POST-only and uses the existing session/CSRF checks. Existing installations run `php bin/migrate_chat.php`; no messages or accounts are deleted.

Validated permission rejection, hidden-body masking, restoration, audit entries and support exclusion using isolated SQLite/MySQL databases, plus the messenger moderation UI using fixtures. No existing community message was moderated during validation.


### Report and review community messages

Members can report another member’s visible community message with a 3–500 character reason. Duplicate reports, own-message reports, hidden-message reports and private-chat reports are rejected. Accounts can hold at most 20 pending reports. The `chat_reports` table preserves reports and review notes.

Main administrators can open Chat information → Review reported messages, see up to 50 pending reports, hide a message with a moderation reason, and mark a report reviewed with a note. Hiding and report closure are deliberately separate decisions. Reporters’ identities and reasons are returned only to main administrators. Review decisions are audited. POST operations use existing session/CSRF protection. `php bin/migrate_chat.php` adds the table without modifying existing messages.

Validated report persistence, access boundaries, rejection cases and review completion in isolated SQLite and MySQL databases, plus report controls in messenger UI fixtures. No reports were sent against real members during testing.


### Chat drafts and connection recovery

Unsent text is kept separately for each account/thread in memory in the current tab. Switching Community, Support or request threads restores only that conversation’s draft. Logout, an expired session, or a different signed-in account clears drafts. Refreshing or closing the tab discards them; no draft text is written to browser storage.

A temporary polling failure retains existing messages and drafts with a reconnecting notice. Polling recovers automatically; failed initial loading offers Retry. Access/session errors clear unavailable conversation content. Failed sends keep text and ask users to check the conversation before retrying; messages are not resent automatically. The send handler binds to the displayed form’s thread and rejects sends during a conversation switch. Successful sends clear only the text that was submitted, preserving any newer text typed while the request was pending.

UI fixture tests cover separate Community/Support drafts, recovery after interrupted reads, failed sends, submitted thread IDs, successful clearing, account switching and logout.


### Earlier message history

`GET chat&id=THREAD&before=MESSAGE_ID` returns up to 100 messages older than the cursor, in chronological order, with `has_older` and `older_before`. The default cursor `0` returns the latest 100 messages. Each page rechecks thread access and applies current moderation masking. Negative or non-integer API cursors are rejected; cursor IDs do not grant access to another thread.

The messenger offers Earlier messages and Back to latest controls. History is paged rather than appended into an unlimited list. An older page stays selected during polling, draft text remains intact, and a successful send returns to the latest messages. Controls are hidden when no earlier page exists.

Validated using 121-message SQLite history with interleaved private-thread IDs, native MySQL pages, moderation of earlier messages, private access rejection and messenger UI history/draft tests. Large test histories were created only in isolated QA databases. Existing local conversations were not seeded or changed.


### Full browser request acceptance — 3 December 2026

Completed the connected blood request journey through the browser against an isolated random QA database at port 8512 with a separate `BBQA20261203` session cookie: seeker request creation with a clearly fictional PDF → central documentation review → eligible donor interest → requester selection → donor confirmation → fictional donation reporting → requester receipt. The browser displayed Completed · Blood received. Database readback confirmed Reviewed documentation, all confirmation timestamps and exactly one donation-history row. Main project records were not used or altered. Evidence: `tests/results/browser-request-flow-2026-12-03.json`. The isolated QA preview is retained temporarily for review and subsequent role acceptance tests.

Header follow-up: identity updates now run immediately after render, and late initial guest responses cannot override a newer login identity. On narrow screens My account and Sign out remain visible as accessible icon buttons. Header regression fixtures cover immediate updates, late responses and logout. Hospital stock and University registration browser acceptance remain outstanding; their automated database/service tests have passed.


### Hospital acceptance follow-up — 4 December 2026

The live stock cards now show Out of stock whenever available units are zero, including when all total units are reserved or the minimum threshold is disabled. Positive stock below the configured threshold shows Low stock; otherwise it shows Available. Hospital reservation collection requires its code in the form as well as the existing server checks.

Validated with four hospital UI fixture checks, hospital-review permission tests and SQLite workflow simulations. Live Hospital/University browser acceptance could not resume because local MySQL was stopped; starting it requires the Mac administrator password. No QA database was created or existing records modified during the failed connection attempt.


### Hospital / University browser acceptance — 5 December 2026

After MySQL restart, tested against a fresh isolated QA database on port 8512 with a separate session cookie. Hospital portal login, stock correction, minimum threshold / Low stock, seeker bank reservation creation, staff approval, wrong collection-code rejection and correct collection completed in the browser. Approval preserved B+ total at six while reserving one; collection left total five, reserved zero.

University browser acceptance covered main-admin creation of a fictional institution, an existing personal account’s student membership request, Pending state, main-admin approval and University-portal login showing Student · Approved. This was existing-account enrollment, not fresh registration/OTP or delegated University Admin assignment. Those browser acceptance checks remain outstanding. Evidence: `tests/results/browser-hospital-university-2026-12-05.json`.

Fixed institution join to trim references and reject reuse of an active pending/approved student reference, matching the existing registration rule. Institution-row locking serializes same-institution enrollment checks. Six isolated SQLite tests and 21 native MySQL institution tests passed. No main-project records were changed.


### Fresh registration / delegated University Admin acceptance — 5 December 2026

Fresh fictional university registration was exercised through the actual HTTP registration and verification endpoints in the isolated QA database: registration redirected to the demo OTP view, a second session could not verify, a wrong OTP failed, the correct displayed demo code activated contact flags, University-portal login remained denied before membership approval, personal login succeeded and membership remained Pending. Seven HTTP checks passed; these are endpoint tests, not browser password-entry tests or actual Email/SMS delivery. Evidence: `tests/results/registration-http-2026-12-05.json`.

A synthetic delegated-admin fixture was prepared only in the QA database. Browser acceptance covered University login, the institution selector, reviewing the new fictional student and saving Approved status. Eight HTTP checks confirmed scoped administrator capability, assigned membership listing, non-reviewable own administrator membership, persisted approval and denial of another institution / central account list / hospital applications / hospital stock. Evidence: `tests/results/delegated-admin-http-2026-12-05.json`. No real account privileges were changed.

The member-list response now includes a server-derived `can_review` flag. UI no longer displays review controls for own membership or administrator memberships unavailable to the current reviewer; server authorization remains mandatory. Connected account/institution views also refresh the signed-in status label so they do not retain the old login-screen instruction. Browser verified own-admin controls absent and student review controls present.


### Read-only release audit — 8 December 2026

`bin/release_check.php` provides text or `--json` output without changing records or exposing database credentials. Current implementation checks PHP/PDO/mbstring, dedicated non-root DB identity, connection, required tables and active standard demo credentials. Actual Email/SMS implementation remains an explicit blocker; HTTPS/access rules, backups/restoration and physical-device acceptance remain manual checks. Production readiness is deliberately false while verification still uses demo OTP.

`tests/release_check.php` validates non-ready exit status, explicit delivery blocker, honest manual checks, password masking and unchanged application records before/after the audit. Provider accounts, hosting access and physical devices have not been supplied or configured as part of this step.


### Backup / restore readiness — 10 December 2026

Added `bin/backup_database.php` and isolated `tests/backup_restore.php`. Eight native checks passed: dump, checksum, 0600 file mode, gzip readability, overwrite rejection, project-path rejection, byte-identical binary document restoration and unchanged source. Only disposable QA databases were restored. Production hosting, off-machine encrypted backup storage and actual Email/SMS provider delivery remain pending.

### University review queue

`GET action=institution_members&institution_id=ID&status=Pending&page=1` accepts `Pending`, `Approved`, `Rejected` or `all` (default), and pages 1–1000. Assigned approved administrators of an active institution or Main Admin receive at most 20 safe member rows, `counts`, `page`, `status` and `has_more`. Counts remain scoped to the selected institution, independently of the status filter. Responses omit user IDs, contact/account credentials and card contents. Private card download retains its separate authorization endpoint. `affiliations` includes only the signed-in owner’s membership references and reviewer notes.

A University portal login without approved active membership still returns 403 and code `university_membership_pending`. The UI can explicitly use the existing personal login to show that owner’s application status; it does not unlock institution review.

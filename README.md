# BloodBridge BD — lab release 1.1.0

PHP + MySQL/MariaDB software-lab project. The existing interface and stylesheet are retained; additional workflows use the same UI components. Start with **START_HERE_BN.html**.

## Current local readiness — 10 December 2026

The provider/hosting-independent local acceptance pass is complete. The final regression includes 20 PHP suites plus the legacy migration variant, 10 UI/frontend suites, 25 live HTTP checks, native concurrent transaction checks and PHP/JavaScript syntax validation. Current evidence and its limits are recorded in [Local acceptance](docs/LOCAL_ACCEPTANCE.md). Older milestone reports below and in the API README are historical snapshots.

Personal accounts can request blood and, after enabling donation and completing screening, respond to matching reviewed requests without changing roles. Native transaction checks cover competing last-unit reservations, competing donor selections, and direct donation versus donor selection. The final pass fixed a stale-read race that could double-book a donor.

Remaining external release work:

1. Configure actual Email **and** SMS providers and verify delivery/failure handling. Account OTP currently remains a displayed academic demo code.
2. Configure hosting/domain, HTTPS, production database/private-upload permissions, production accounts and off-machine backup operations; validate the deployed service. Local previews use PHP's development server.
3. Validate PWA installation, keyboard, navigation and recovery on physical Android/iPhone devices. Browser viewport simulation does not replace this. Native app-store packaging remains optional.

Open the local preview with `sh bin/start-preview.sh`, then visit `http://127.0.0.1:8511/design/v2/index.html?live=1`. No new provider credentials or hosting configuration were added in this pass.

For a page-by-page visual review, open `http://127.0.0.1:8511/design/review.html`. It lists 38 page/view entries, supports a 390px mobile frame and embeds actual pages. Protected pages require their normal role login; duplicate URLs represent different role views, and record details open from their respective lists.

## Shared visual design — 11 December 2026

Public, connected, account-entry and authorized pages share `assets/css/depth-ui.css`: raised cards/buttons, red-to-coral gradients, a floating desktop hero visual and matching form/navigation surfaces. Mobile layouts retain their existing controls and table scroll containers; reduced-motion preferences disable the decorative animation. University registration explicitly marks the university-issued Student ID as required and describes membership review; its existing server validation and duplicate checks remain in place. Preview using `design/review.html`.

## University ID-card registration — 11 December 2026

New university registrations require a university-issued Student ID, an actual JPG/PNG/PDF ID card up to 2 MB, and explicit verification consent. The card is stored in a separate private database table, never the public donor directory or medical-document collection. After normal contact verification, the student still awaits university membership approval. The owner, Main Admin and approved administrators of the same active university can download the card; hospital staff, outsiders and other university admins cannot. Downloads require an active login and use no-store headers. Existing memberships are not reset or forced to upload a card by this migration; the existing optional institution-joining workflow remains unchanged.

On an existing installation run `php bin/migrate_institutions.php` after taking a private backup. Fresh setup creates the new table automatically. This local preview has already been backed up and migrated without changing existing account/request/membership/inventory counts. Review card links appear in Account and university member review. [Regression evidence](tests/results/home-university-2026-12-11.json) includes 43 native/HTTP card checks: real multipart registration, file rejection, atomic rollback on storage failure and scoped downloads. [UI checks](tests/results/home-university-ui-2026-12-11.json) also pass. Real Email/SMS delivery and hosting remain external work.

## Personal dashboard and request flow — 18 December 2026

Personal sign-in opens a connected donor/seeker dashboard with current account counts and two clear actions: find blood and offer donation. Donation readiness routes to matching requests, the active commitment, or Health Records as appropriate. One account retains both seeking and donation capability. Requests have separate **My requests**, **My donation offers**, and **Matching requests** views with server-scoped pagination. Existing active offers are excluded from new matches. Request detail shows stage-specific next steps; withdrawal remains secondary. Bank requests use hospital progress and their existing authorized management page. Live search opens the database-backed donor/stock page instead of the static design prototype.

The create form is grouped into blood need, location, and prescription. Clinical screening, review, expiry, privacy and receipt requirements remain enforced by the existing services. Validation: [22 PHP suites](tests/results/personal-native-2026-12-15.json), including 19 native personal-workspace checks; [10 UI suites](tests/results/personal-ui-2026-12-18.json), including 20 personal flow checks; and the [completed browser walkthrough](tests/results/browser-personal-flow-2026-12-18.json). The browser checked desktop and 390px mobile layouts and confirmed a completed fictional request produces one history row.

The configured main MySQL server was stopped during this pass. Native testing and the visible preview use a separate temporary password-protected QA database with fictional records, labelled **QA DEMO** by the server environment flag `BLOODBRIDGE_QA_PREVIEW=1`. The preview currently runs at `http://127.0.0.1:8512/design/v2/index.html?live=1&workspace=1`. Temporary runtime files are private and outside Git; the original database/configuration were not changed. For the usual installation, start its configured MySQL server and use `bin/start-preview.sh`. Providers, hosting and physical-phone acceptance remain separate release work.

## Hospital workspace review — 20 December 2026

The connected hospital overview separates patient requests, donor appointments and reservations into three task cards. Stock is summarized instead of repeating every group on the dashboard; the stock page has all-group and attention-only views. Transaction type guides Add/Remove, while the existing server still enforces stock direction and reserved-unit limits. Loading failures have a retry, and late save/load responses cannot overwrite another screen. Hospital request forms show **Patient** (stored as `Other`) rather than defaulting to Family; prescription and consent requirements remain in place.

Validation: [11 UI suites](tests/results/hospital-ui-2026-12-20.json), including 28 hospital workspace and 7 patient-form checks; [native hospital service regression](tests/results/hospital-native-2026-12-20.json); and [browser review](tests/results/browser-hospital-2026-12-20.json), including stock save and a 390px mobile layout. The old temporary QA instance had missing system files; testing used a fresh private fictional QA instance and did not change the original installation. This is not a production or physical-phone acceptance result.

The current remaining work, review order and provisional effort estimate are in [বাকি কাজের তালিকা](docs/REMAINING_WORK_BN.md).

## Common Home and University workspace — 28 December 2026

The root address now opens one public Home for every account. Its two primary Bangla actions are blood search and donation; searching does not require sign-in. The public menu separates guest navigation from signed-in workspaces, with three/four evenly sized bottom items and optional advanced search filters. The user’s lasting usability requirements are recorded in [Design requirements](docs/DESIGN_REQUIREMENTS_BN.md).

Students see their own membership status, reference, reviewer note, private ID-card link and next steps. General users do not need university membership to request or donate blood. University reviewers start with pending applications, get per-institution counts, explicit decisions/reasons and 20-item pages. Main Admin institution settings remain separate collapsed sections. Reviewer APIs still enforce assignment, suspension, self-review and administrator restrictions. A pending University portal login still receives 403; its explicit status button retries the existing personal portal to show only the owner’s account. This does not grant review access. The shared account sign-out handler now sends one logout instead of two.

Validation: [UI suites](tests/results/university-ui-2026-12-28.json), [97 native/HTTP checks](tests/results/university-native-2026-12-28.json), and [browser walkthrough](tests/results/browser-university-2026-12-28.json). The browser used fictional QA records, checked membership approval through to student visibility, and reviewed 390px Home/student/reviewer layouts. Original installation records were not changed. Physical-device, real OTP and deployed-server acceptance remain separate. Full Bangla localization and the remaining Main Admin/page design review are still pending.

## Release configuration audit

Run `/Applications/XAMPP/xamppfiles/bin/php bin/release_check.php` locally, or `php bin/release_check.php --json` on the target host. It checks runtime support, database connectivity/current tables, use of the root database user and active standard demo credentials. It reports real OTP delivery as an unfinished blocker and target-host / physical-device checks as manual. It changes no records and prints no credentials. Exit code 1 is expected while release requirements remain incomplete. This audit cannot certify a deployment.

## Original lab release status

Requested feature implementation is included. This is a **local academic/demo build, not a clinically certified or production-ready medical service**.

Validation performed for this release: 60 PHP files parsed with PHP 8.3.32, JavaScript syntax checked, 49 unit tests, 36 sequential SQLite workflow simulations, 38 donor-matching/privacy/address simulations, 17 HTTP/CSRF checks and 9 JavaScript DOM checks passed. Real MySQL/MariaDB setup/migration, concurrent transactions, browser end-to-end/visual tests, and a second physical PC have **not** been tested in the build environment. See `docs/TEST_REPORT.md` for the evidence and remaining acceptance checks. Passing a simulation is not a native database or concurrency guarantee.

## Start on XAMPP

1. Back up your existing project and database. Do not delete your database.
2. Extract the single `BloodBridge_BD` folder under `htdocs`.
3. Start Apache and MySQL.
4. Open `http://localhost/BloodBridge_BD/setup.php`.
5. Fresh database: click **Install demo database**. Existing database: enter its **existing admin credentials** and authorize upgrade.
6. Open the login page. New services are under **Services**; the existing dashboard stays in place.

Default database: `bloodbridge_bd`, host `localhost`, port `3306`, user `root`, blank password. For non-default XAMPP settings copy `config/database.local.example.php` to `config/database.local.php` and edit that local file. Alternatively use `BLOODBRIDGE_DB_HOST/PORT/NAME/USER/PASS` environment variables. Personal settings and real database dumps must not go into Git.

Run the installer, not only a manual import of `database.sql`: the installer also applies `migrations/v100.sql` and `includes/schema_v110.php`, updates old columns and seeds a fresh demo. Setup is POST + CSRF protected. It is locked after version 110 is recorded. It never drops existing tables. Future releases require an explicit versioned migration; do not remove the lock to reset data.

## Fresh demo accounts only

| Role | Email | Password | Portal |
| --- | --- | --- | --- |
| Administrator | admin@bloodbridge.test | admin123 | login.php |
| Seeker | seeker@bloodbridge.test | seeker123 | login.php |
| Donor / demo club coordinator | donor@bloodbridge.test | donor123 | login.php |
| Second donor | donor2@bloodbridge.test | donor123 | login.php |
| Hospital staff | hospital@bloodbridge.test | hospital123 | hospital_login.php |

The sample hospital staff code is `DMCH2026`. These are published **demo** credentials, not production passwords. Demo accounts and hospital names do not establish a real hospital affiliation. Existing installations keep their passwords; upgrade does not recreate/reset demo accounts.

## Included workflows

- Existing registration, demo OTP, role dashboards, location hierarchy, donor search, hospital stock, requests, reservations, notifications, account controls and history.
- A personal account can also enable donation: Services → Health Records. Donor and seeker activities no longer require two accounts.
- University club applications, admin approval/rejection/suspension, coordinator membership approval, voluntary joining/leaving, reviewed request sharing, campaign registration/cancellation and a hospital-confirmed club donation count.
- Required private JPG/PNG/PDF prescription upload on new blood requests; owner and authorized reviewer access only. Accepting/completing requires review of the latest document. Clinical suitability and compatibility remain hospital responsibilities.
- Private dated health reports, including hemoglobin results and units, optional lab information, review labels, deletion and revocable hospital-specific consent.
- Direct hospital donation: request → same-day staff screening → confirmation after collection and required testing/release. Stock, history and last-donation date update in one transaction; repeat completion is rejected.
- One direct or donor-request commitment at a time. A single-donor request is limited to one unit; create separate requests for multiple donors. Blood-bank requests can still request multiple units.
- Request expiry, reservation expiry, exact reserved-stock release and blocked expired actions.
- Per-hospital/blood-group minimum stock, in-app low-stock alerts on crossing the threshold, and admin reports/CSV/audit views.
- Hospital verification references and reasons; pending/suspended hospitals cannot process clinical/stock workflows.
- Configurable inactivity timeout and sessions separated between project copies.
- Testing Centre: admin-run unit checks and read-only database consistency checks. Normal scheduled maintenance and the test audit entry may still run when opening the page.

## Reminder policy and scheduler

The demo reminder is **105 days** after the recorded donation date. The existing interval default is **120 days**, configurable by Admin. These are demonstration configuration values, **not a universal medical recommendation**. A reminder asks the donor to contact a blood centre for assessment; it does not automatically mark them eligible. Profiles changed by a donor require renewed screening. Donors can opt out.

`bin/maintenance.php` sends in-app reminders and performs expiry/low-stock checks. A scheduler must invoke it while PHP/MySQL are running for idle-site automation. As a local demonstration fallback, authenticated visits check due jobs at most once per minute. Admin → Services → System Settings → **Run Due Jobs Now** also runs only actually due jobs.

Mac XAMPP command (use the actual XAMPP installation path):

```sh
/Applications/XAMPP/xamppfiles/bin/php /Applications/XAMPP/xamppfiles/htdocs/BloodBridge_BD/bin/maintenance.php
```

Windows XAMPP command:

```bat
C:\xampp\php\php.exe C:\xampp\htdocs\BloodBridge_BD\bin\maintenance.php
```

Schedule every five minutes with cron/launchd (Mac/Linux) or Task Scheduler (Windows). This package does not silently install an OS task. In-app notifications are not email, SMS or mobile push notifications. No reminders run when the XAMPP computer is shut down.

## Tests

From the project directory with PHP on PATH:

```sh
php tests/unit.php
php tests/workflow.php
php tests/matching.php
php tests/mysql_integration.php
php tests/mysql_integration.php legacy
```

The first three do not modify your application database. The workflow suite uses **in-memory SQLite with a documented MySQL-syntax adapter**, so it tests sequential business rules only. The native suite creates a randomly named `bb_qa_...` database with configured MySQL credentials, refuses to overwrite an existing database, then removes only the test database. The MySQL account needs create/drop privileges for that suite. It never selects the normal project database for mutations.

## Optional presentation data

After installing the normal demo database, the CLI seeder can add linked fictional examples for presentation: five requests, reservations, clubs, campaigns, direct donations and history records, plus documents, staff applications, notifications and inventory events. It uses the published demo accounts, marks its records with `[DEMO-SCENARIO]`, stores a seed version in `app_settings`, and safely skips a repeated run.

```sh
php bin/seed_demo_scenarios.php --apply
```

Run it only against a local demonstration database. It requires the standard demo accounts created by a fresh installation. The records are fictional and must not be presented as real patients, hospitals or clinical evidence.

For the browser-side tests, use Node.js 18 or newer:

```sh
npm ci --prefix tests
npm test --prefix tests
```

`tests/package-lock.json` pins the test dependencies. The native MySQL suites create and remove only randomly named test databases; they do not modify the configured application database.

### Local preview without touching an existing database

If your normal `bloodbridge_bd` database contains an older installation, do not run setup against it just to preview this version. Choose a new database name, start the PHP development server, then open `http://127.0.0.1:8502/setup.php` and install the demo database. For example, on a Mac with XAMPP:

```sh
BLOODBRIDGE_DB_NAME=bb_preview_local /Applications/XAMPP/xamppfiles/bin/php -d session.save_path=/tmp -S 127.0.0.1:8502 -t .
```

Keep `BLOODBRIDGE_DB_NAME` set to the same value whenever you restart the preview. The server binds to loopback only; it is not a public deployment. Sessions are isolated by project path and database name, so switching databases in one checkout cannot reuse a login from another database. Use only fictional records and the published demo accounts in this local preview.

There is currently no GitHub Actions workflow in this repository; run the checks above before publishing changes. The test results described for release 1.1.0 are historical and do not replace testing the current checkout.

## Data and privacy boundaries

Documents are stored as bounded database BLOBs, not public upload paths; the full database export therefore includes sensitive documents. Each file is limited to 2 MB, each account to 50 documents. Downloads require current authorization and use attachment/no-store/nosniff headers. MIME checks are not antivirus scanning.

Health declarations/reports: owner and explicitly authorized verified hospital staff only, not seekers/clubs/general admin. Prescription: request owner, administrator reviewer, and explicitly assigned verified hospital reviewer. Consent revocation prevents future access through this application; previously downloaded copies or backups cannot be recalled.

A patient's last-received date belongs to the request's patient; a family request must not update the requester's personal received history. Self-request completion updates the account's last-received date. Donation dates and received dates are distinct.

Use fictional records for the lab. Before a real launch: clinical governance, actual email/SMS verification, HTTPS, protected private storage/backups and keys, malware scanning, request rate limits, operational monitoring, retention/deletion policy, legal/privacy review and independently verified institutions are required. OTP shown on screen is explicitly a local **demo**, not proof of ownership of email/phone.

## Reference material

- [WHO donor-selection guidance](https://www.who.int/publications/i/item/9789241548519): clinical assessment belongs to the blood service; software dates and old reports are not a substitute.
- [PHP Fileinfo](https://www.php.net/manual/en/book.fileinfo.php) and [PDO LOB handling](https://www.php.net/manual/en/pdo.lobs.php).
- [PHP-WASM test runtime](https://wordpress.github.io/wordpress-playground/developers/local-development/php-wasm-node/).
- [MariaDB healthcheck](https://mariadb.com/docs/server/server-management/automated-mariadb-deployment-and-administration/docker-and-mariadb/using-healthcheck-sh).
- Offline location data is retained from the supplied build: 8 divisions, 64 districts and 494 listed upazilas/areas; see `includes/locations.php`. It is not a claim that all current city wards/thanas are covered.


## Changes in 1.1.0

- Admin has no request creation, donor response or request completion route. Admin inventory and reservation access is read-only; hospital staff process stock/collections for their hospital. Administrative prescription review, reports and audit remain.
- Donors and seekers use personal accounts. Any personal account with donation enabled and a reviewed eligible profile can offer to donate.
- Donor request: Interested → seeker selects one → selected donor confirms → donor reports actual donation → owner confirms receipt. Competing offers show Not selected. Declining affects only that donor's response; it does not reject the request.
- Record Not Received cancels before donation. After a donation report it records a dispute and holds the donor commitment. The seeker can later confirm receipt, or the donor can correct an incorrect report after the seeker disputed it. A disagreement remains visible; admin does not invent a clinical outcome.
- Division → District / Zila → Upazila / Area selectors now serve registration, search, request creation/editing, personal location, hospital creation, clubs and campaigns. The 494 original entries and known urban-area entries from the supplied project are retained. District and Zila mean the same level.
- Known old addresses are normalized to the same searchable form during setup. Unknown/custom addresses are preserved; their owners should update the location before filtering by a division/district. No coordinates are invented.
- Services → My location: optional map point and revocable consent. Nearby visibility expires after 30 days unless the user saves again. Request owners can search a 1 km straight-line radius after prescription review. Only available, eligible, uncommitted, matching-group donors with consent appear.
- Nearby results use rounded approximate markers and aliases, not precise donor coordinates, phone numbers or live tracking. At most 100 results are shown; large candidate sets are labelled limited. Saved coordinates may be inaccurate or old.
- Leaflet 1.9.4 is bundled locally. Street tiles require internet. Manual coordinates and error messages remain available if a map cannot load. GPS uses browser permission on localhost/HTTPS. No Google API key is required.

Map source and usage: [Leaflet](https://leafletjs.com/download.html), [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/). Attribution is retained; there is no bulk tile download/offline prefetch. The saved-point bounds are a service-area rectangle, not an authoritative national border.

See `docs/RELEASE_110.md` for a role matrix and demo sequence.


## Private database backup

Create a private folder **outside the project and the web document root**, then run:

```sh
php bin/backup_database.php --output=/absolute/private/folder/bloodbridge-backup.sql.gz
```

The command creates a compressed, owner-readable file without overwriting an existing backup. It includes application tables and private prescription/health document BLOBs. Database credentials are passed through a temporary owner-only option file rather than command arguments, and the temporary file is removed after completion/failure. Output includes file size and SHA-256 checksum; credentials are not printed. A failed dump removes its incomplete output. Use XAMPP’s PHP binary when needed.

The archive is **not encrypted**. Keep it in private storage; do not commit it or put it in a publicly served directory. The command rejects the project directory, but cannot detect every web root configured on your machine. It uses a consistent transaction snapshot for InnoDB; avoid schema changes while dumping. Keep an independent protected copy and choose a retention policy before production.

`php tests/backup_restore.php` creates two random QA databases and tests backup → restore, checksum, private permissions, overwrite/path rejection and binary document fidelity. It removes its fixtures afterwards. It never restores over the normal project database. This does not replace a restore drill on the target production host.

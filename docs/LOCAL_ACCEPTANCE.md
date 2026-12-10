# Local acceptance — 10 December 2026

Scope: finish the existing local web/PWA implementation and verify its workflows without configuring external messaging providers or hosting. This is a tested local demo build, not a production deployment or clinical certification. No normal project data was reset for this pass. Native regression tests create and remove randomly named `bb_qa_*` databases.

| Area | Executed checks / evidence |
| --- | --- |
| PHP services and native database | [20 suites plus legacy migration variant](../tests/results/local-final-2026-12-10.json): permissions, requests, health records, matching/privacy, institutions, reports, chat, installer/migration, stock, backup/restore and release audit |
| Concurrent transactions | [Three native runs](../tests/results/concurrency-2026-12-10.json): two reservations competing for the last unit, two independent owners selecting the same donor, and direct donation competing with request selection |
| UI/frontend | [10 suites](../tests/results/local-ui-final-2026-12-10.json): login/session refresh, role preservation, hospital/admin controls, shared navigation/footer, messenger, location/map fallbacks and PWA cache boundaries |
| Running service | [25 live HTTP checks](../tests/results/live-smoke-2026-12-10.json): database-backed directory, authentication, admin reports, donor access restrictions and map field privacy |
| Syntax | [PHP validation](../tests/results/syntax-2026-12-10.json), [JavaScript validation](../tests/results/javascript-syntax-2026-12-10.json) |
| Request lifecycle | [Recorded browser acceptance](../tests/results/browser-request-flow-2026-12-03.json): private upload, review, interest, selection, donor confirmation/report and receipt |
| Hospital/university | [Recorded browser acceptance](../tests/results/browser-hospital-university-2026-12-05.json): stock/threshold, reservation approval/collection, university joining/approval and portal access |
| Registration and delegated administration | [Registration HTTP](../tests/results/registration-http-2026-12-05.json), [delegated admin HTTP](../tests/results/delegated-admin-http-2026-12-05.json): demo OTP, session isolation, approval gating and institution scope |

The final pass corrected two workflow issues: eligible seeker accounts could not discover/respond to matching donor requests through the connected interface; and a repeatable-read transaction snapshot could miss a competing donor booking. Donation eligibility, screening, request review, expiry, ownership and privacy checks remain enforced. Native and SQLite tests cover the dual-role behavior. Current locking reads prevent the booking race; the concurrent test reproduced it before the fix.

Browser review on 10 December: public homepage, personal sign-in and request list, community chat and private support at 390 × 844 CSS pixels. Document width remained 390px, with one bottom navigation. Chat identifies its audience explicitly. The viewport override was reset after checking. This is a browser simulation, not a physical-device result.

## Operating the local build

Start MySQL using the existing local XAMPP configuration, then run `sh bin/start-preview.sh`. Open `http://127.0.0.1:8511/design/v2/index.html?live=1`. Local credentials remain in ignored configuration; do not commit them. The preview needs the server process and MySQL to remain running.

General users and students use personal accounts; verified university membership adds institution access. Hospital staff use the Hospital portal. The main admin reviews accounts/institutions/hospitals and reports; a university admin only manages their assigned institution. Main admin access is granted by the server operator using `bin/grant_admin.php` (dry run by default, explicit `--apply` to grant), not public registration. Existing published demo credentials are listed in the root README.

Backups use `bin/backup_database.php` and must remain outside the public project directory. The restore test validates a disposable target and byte-exact private document data. Local private file permissions are not encryption or off-machine disaster recovery. `bin/release_check.php` remains deliberately unsuccessful while external production requirements are incomplete.

## External acceptance still required

- Email and SMS provider configuration, real delivery, failure handling and delivery testing.
- Production hosting, HTTPS, production accounts, target permissions, scheduled/off-machine backups and deployment validation.
- Physical Android/iPhone installation, keyboard behavior, touch navigation and offline/reconnection checks. No access to these devices was available for this pass.

The original manual checklist and older milestone reports remain historical evidence. Not every possible device, load level, migration dataset or clinical scenario has been tested. Additional unrelated chat features are outside this completed local pass.

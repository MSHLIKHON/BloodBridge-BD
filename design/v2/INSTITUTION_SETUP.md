# Institution-based BloodBridge

## Run

Run `php bin/migrate_institutions.php` once after installing/upgrading the existing
database. The migration is repeatable and adds tables without rewriting account roles.
`php bin/seed_institution_demo.php` optionally adds a fictional university workspace
and public listing consent for designated fictional donor accounts only.
Run `sh bin/start-preview.sh`, then visit
`http://127.0.0.1:8511/design/v2/index.html?live=1`.

## Account model

General users retain a personal donor/seeker account. University students request
membership using Account → My institution. A membership reference is private and
pending until reviewed. A university administrator is a personal account with an
approved Administrator membership, assigned only by a central administrator.
Selecting a login option never grants permissions.

Registration now has separate General and University pages, plus the existing
Hospital application. University requires a verified university selection and
student ID, creates a pending Student membership atomically with registration,
and notifies university/central reviewers. University-portal login requires an
approved active-institution membership after contact verification. General
registration has no university fields. Hospital requires hospital, employee ID,
verification code, designation and department, with central-admin approval.
The existing OTP remains an academic demonstration rather than actual SMS/email delivery.

Central admin manages institution creation, administrator assignment, suspension
and approved-club links. University admins manage members only within their assigned
active institution. Own membership review and university-admin promotion/revocation
are blocked for delegated administrators. Hospital access stays in the existing
verified hospital portal. Clubs/campaigns continue in the existing PHP workflow.

Demo university administrator:
`university.admin@bloodbridge.test` / `UniversityDemo!2026`.
Select University administrator when signing in. This is a fictional demo account.

## Public directory

Public search works without login. Only active personal donors who explicitly
opt into public listing appear. Account → public profile consent controls it.
Safe fields: name, blood group, stored approximate area, status, approved affiliations.
Never return phone, email, student references, prescription or health records publicly.

Contact update: registered Bangladesh mobile numbers may be returned only with
separate explicit public-contact consent in Account → How people can contact me.
Donors separately confirm whether that same number uses WhatsApp. SMS remains
available for opted-in numbers without WhatsApp. Existing contact consent defaults
to off. Links open a draft in the user's messaging application and never send an SMS
or WhatsApp message automatically. SMS composition depends on the device's handler.

Filters include canonical division → district → upazila/area, optional stored-area
keyword, blood group, availability and verified institution membership. Location data
uses the existing hierarchy; a complete ward/village database is not supplied.
The API and homepage paginate at 20 records with next/previous controls.

## UI

Five primary mobile destinations, with role-specific choices. Account consolidates
secondary features. Shared CSS tokens and bounded hover transforms serve the existing
screens. Reduced motion disables animations; touch devices do not use pointer tilt.
Live connected workflows are labelled separately from remaining fictional previews.

Navigation now uses consistent SVG icons, restrained active/hover treatments and
distinct sign-in/sign-out controls. Sign-in has General, University and Hospital
tabs; selecting a tab never assigns backend privileges. Central administration
uses its own actual account role. Account/admin forms use progressive disclosure.

## Verification

`php -d session.save_path=/tmp tests/institutions.php` uses a random disposable
MySQL database and removes it afterwards. Checks enrollment, approval, scoped access,
revocation, suspended institutions, public opt-in defaults and original account roles.
`tests/api_requests.php` covers the donor-request transaction lifecycle in SQLite.
UI checks exercise five-item navigation, institution/geographic controls, membership,
consent and login choices with a simulated DOM. Browser/device visual QA and broader
production hardening still remain; this is not a complete Flutter or production rollout.

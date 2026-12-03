# BloodBridge v2 — first design milestone

## Reference update: search-first public homepage

BUP Blood (https://www.bupblood.org) informed the search-first navigation and donor-card structure.
The prototype now opens on a public homepage with blood group chips, area filters,
an available-only filter, donor cards, a request action and a hospital-stock entry.
Six fictional donors provide real local filtering and an empty-results state.
No BUP donor details, photography or branding are reused.
The existing six workspace screens remain accessible through the preview selector.

Open `index.html` in a browser. No build, network or database is required.
This is a six-screen visual prototype with fictional data, not the production app.

## Visual direction

Blood-red primary actions, warm neutral surfaces, generous spacing, readable system typography.
Desktop: sidebar and two-column content. Mobile: single column and bottom navigation.
Use the preview selector to inspect all six screens; Mobile preview constrains the app to 430px.

## Screens and flow

1. Login → seeker or donor home. Prototype validates an email and six-character password but stores neither.
2. Seeker home → find blood, create request, track an active request.
3. Donor home → matching requests, donation summary, availability preview.
4. Search → blood group, area and source filters, donor or bank result cards.
5. Create request → blood/location → patient/prescription/consent → review/send.
6. Request details → selected donor, response summary and six-stage progress.

Main walkthrough: Login → Seeker home → Search → Create request → Request details.
Use a fictional file for prescription preview. It is checked locally and never uploaded.

## Implementation rules for the next milestone

- API enforces ownership, roles, screening, waiting period, prescription review and stock transactions.
- Donor home links must eventually use a dedicated donor matching view, not seeker search.
- Area search and result counts here are illustrative, not live filtering.
- Availability here is local UI state. Production saves and reloads it through the API.
- Store draft fields across steps; production should also preserve form values after validation errors.
- Production masks contact details until permitted; maps use consented approximate location.
- Bank requests require a bank and quantity; donor requests represent one donor donation.
- Receipt confirmation remains disabled until donation is reported.
- Support keyboard focus, 44px touch targets, reduced motion and accessible labels.

## Next design phase

Registration/OTP, health records, donor-specific response actions, hospital workspace,
reservations, map, clubs, notifications and admin screens are outside this first milestone.
The old PHP application remains the live implementation until API integration and migration.

## Second milestone delivered

Registration, OTP, hospital overview, prescription review, donation screening,
reservations and stock screens now appear in the preview selector.
Registration validates matching passwords; OTP accepts the displayed demo code.
Hospital login is available in the preview role selector.
Screening advances Pending → Screened → Completed; stock increases once.
Reservations advance Pending → Approved → Collected; approval reserves stock,
and collection with the sample code reduces total stock. State is in memory only.
All verification, consent and clinical confirmations here are illustrative UI actions.
Health documents, actual OTP delivery, hospital patient requests, nearby maps,
community, notifications and admin screens still need design/integration work.

## Third milestone

Health preferences and access consent, schematic nearby map with marker popup,
club membership, campaign registration, notification read state, admin overview,
hospital verification and report summaries now have design screens.
All states remain local and fictional. The map is explicitly schematic, with no
live tiles, GPS, distance calculations or actual donor coordinates.
API integration, production permissions, real documents, reporting/export,
clinical verification and Flutter implementation remain future work.

## Shared polish and connected creation

polish.css supplies shared visual tokens, elevations, form focus states and layouts.
motion.js adds short entrance animations and bounded pointer tilt on donor cards.
Touch/mobile previews do not tilt; prefers-reduced-motion disables animations.
All effects use CSS transforms/opacity with no external animation framework.

Live mode now creates real donor/bank requests and uploads private prescriptions.
Hospital source/ownership and canonical location rules are validated server-side.
Native isolated database tests cover creation and rollback; DOM integration checks
cover the live form, source quantity rules, cascading addresses and mobile toggle.

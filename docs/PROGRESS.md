# Progress

## 2026-12-22 inspection at eb416cf

The working tree was clean before documentation changes. Local main matched the cached GitHub origin/main at eb416cf, which includes admin files. Remote state was not refreshed.

### Evidence from source

- Server routes are mounted in server/src/app.ts. Authentication includes JWT signing and verification. The login service calls createSession. Computer services include registration, heartbeat, status derivation and management.
- Session services calculate remaining time and end sessions. server.ts starts a 30-second expiry sweep. Check enforcement at zero between sweeps and concurrent logins on one computer.
- The playtime service uses a Prisma transaction for charging and provides history. Balance corrections, authorization and consistency during active sessions still need review.
- Launcher has login, home, games and expired-session screens. Integration remains unverified.

### A1 in progress

- admin/index.html loads src/renderer.tsx, which mounts React and imports index.css. Vite registers React and Tailwind. The Tailwind Vite package is present and CSS imports Tailwind.
- The local TypeScript compiler passed with --noEmit against admin/tsconfig.json. allowJs is enabled and checkJs is off, so this does not fully check JSX and JS.
- src/ already separates components, pages and utilities. App.jsx gates pages behind login and switches among Overview, Computers, Customers and Sessions using React state. Sidebar.jsx and ui.jsx provide navigation and shared controls including PageHeader.
- OverviewPage.jsx polls computers and active sessions every five seconds. The planned mock overview remains outstanding. Login and API helpers for later phases exist but have not been tested.

### A1.1 development preview

Run `npm start` in admin/ and choose **Open demo overview**. The read-only snapshot has 12 computers, 4 active sessions and 1 low-time warning. Exit demo returns to sign-in. Only the live overview mounts the polling hooks.

TypeScript passed. A hidden Electron window running the Vite renderer showed the expected totals, Tailwind layout and return to sign-in. No XHR requests appeared over 5.6 seconds. The test used a separate window and did not exercise Forge startup, production packaging or live services.

### A1.2 dashboard styling

Updated the shared slate palette, purple navigation and controls, blue session indicators, station grid and metric cards. OverviewHeader.tsx shows local time and the staff username or Demo.

TypeScript and git diff --check passed. Forge launched with Windows cache access warnings. Verified demo entry, rendered layout and exit to sign-in. The main panel fit at 1266 and 940 CSS pixels without horizontal scrolling. Only the default width was visually inspected. Authenticated pages and live data remain untested.

### A1.3 shared layout

DashboardLayout.jsx now renders the sidebar and scrolling content for both modes. App.jsx selects the page. Only the live overview mounts the polling hooks.

TypeScript passed. An Electron renderer test with simulated fetch responses verified disabled demo navigation, zero demo fetch calls, staff sign-in, repeated polling and cleanup after logout. Real authentication and API integration remain untested.

Keep dashboard UI changes in the shared DashboardLayout, Sidebar, Overview and OverviewHeader components. Only sample data belongs in admin/src/demoOverview.js. Vite loads it on preview click in development. Removing that file and restarting hides the preview entry automatically.

TypeScript passed. Electron tests verified preview with the file present and staff overview with a simulated missing file and mocked sign-in. The production renderer module list excluded demoOverview.js.

### A1.4 navigation and responsive layout

Electron tests with mocked fetch responses passed at 924x540, 1100x650, 1280x800 and 1536x900. Checked all four staff pages, active sidebar selection, session history navigation, computer selection, page scroll reset, Overview to Manage and logout. Fixed an overflowing Maintenance button at 1280px. Long names now wrap and the sidebar scrolls in short windows.

The final run used 24 computers and long names. No horizontal overflow was detected by the layout checks. TypeScript and git diff --check passed. Tests used a temporary script and did not exercise real authentication or database writes.

A1 dashboard foundation is complete for the simulated data scope. Next is A2, verifying staff authentication and API configuration with the backend.

### A2.1 authentication audit

The running API on localhost:5000 answered OPTIONS /auth/login with 204 but returned both development origins as one bracketed string. The browser needs the matching origin. No credentials were submitted.

Source review found matching login and logout paths, an in-memory bearer token and server session checks. The sweep applies customer playtime to all open sessions, including staff. Registration accepts privileged roles from staff without an additional role check. The admin UI does not clear expired sessions on protected 401 responses. Computer and session-end paths also differ between client and server.

### A2.2 problem 1 completed

Changed server/src/app.ts to allow individual localhost origins on ports 5173, 5174 and 5175. A temporary Express listener passed preflight checks for login, logout and active sessions. Port 5176 and an unrelated origin received no allow-origin header. Unauthenticated active-session requests still returned 401. No credentials were submitted.

### A2.2 problem 2 completed

Only USER sessions enter the playtime sweep and incur deductions. ADMIN and STAFF sessions retain normal expiry, logout and replacement on repeat login. Five tests passed with mocked Prisma calls. From server/ run `node --require tsx/cjs --test tests/session-roles.test.cjs`. No live database was used.

TypeScript passed with `--noEmit --rootDir .`. The default rootDir excludes Prisma config and seed files, causing TS6059. Configuration was left unchanged.

### A2.2 problem 3 completed

POST /auth/register defaults to USER. STAFF may create customers only. ADMIN may create all three roles. The separate /admin/users route already requires ADMIN. Ten registration cases passed through Express with simulated authentication and persistence, including checks that denied requests never reach account creation. Session tests and TypeScript with --rootDir . also passed.

### A2 problem 4 completed

Admin computer requests now use /comp and /comp/:id. Ending a session uses POST /admin/sessions/:id/end to target the selected session. The client test in server/tests/admin-api.test.cjs exercises all ten requests against Express routes and controllers with simulated authentication, services and persistence. All 17 tests passed, along with the admin TypeScript check.

### A2 problem 5 completed

The first HTTP 401 from the current authenticated session clears the token and returns staff to sign-in. A failed login, a 403 or an old response cannot expire a newer session. Expiration is detected on the next authenticated request. Manual logout clears local state immediately.

Admin TypeScript, the new admin/tests/session-expiry.test.cjs test and 17 server tests passed. Electron with simulated responses verified the message, polling cleanup over 5.5 seconds, re-login to Overview and manual logout.

### A2.6 authentication integration passed

The running server on port 5000 passed the login preflight for localhost:5175. Two temporary runs used the real Express app and PostgreSQL inside rollback-only transactions, with session lists and sweeps scoped to test users. Both runs confirmed zero test accounts remaining. No existing staff credentials were used.

The admin API client verified invalid password and customer rejection, admin dashboard reads, logout and revocation, staff access and denied editing. A staff session remained valid after sweeps at 30 and 60 seconds and expired with a 70-second test JWT. A hidden Electron renderer pointed at the isolated API verified admin login, logout, staff login and automatic return to sign-in with a 9-second JWT. Normal JWT configuration was unchanged.

A2 authentication checks passed. Next in A3, distinguish customer play sessions from staff logins in the active list and replace the dashboard's use of the 24-hour authentication expiry with actual remaining customer playtime.

### A3.1 remaining playtime

GET /sessions/active returns remainingSeconds for customers and null for staff accounts. The list, individual remaining-time lookup and expiry sweep share the same calculation. Overview and Sessions display the server value every five seconds. Missing values display a dash and do not trigger low-time warnings.

All 17 server tests passed with simulated storage, including recharge and exhaustion checks. Both TypeScript checks passed using --rootDir . on the server. Electron verified both pages across refreshes with simulated responses. Live database playtime verification remains pending.

### A3.2 customer activity filtering

GET /sessions/active and the activeSessions count in GET /admin/dashboard now include only open USER sessions. Staff authentication and historical records are unchanged. The A3.1 null value for staff is no longer needed because these rows are excluded.

With simulated storage, both endpoints reported one customer when a customer, staff member and administrator were signed in, and zero after removing the customer. All 17 server tests passed. Server TypeScript passed with --rootDir . and git diff --check passed.

### A3.3 computer status accuracy

Computer queries now refresh session expiry cutoffs per request. The online count uses heartbeat age under 60 seconds regardless of mode. Availability also requires AVAILABLE mode and no open, unexpired session. Maintenance and Disabled retain their display priority. Computers now includes a Disabled filter.

All 19 server tests and both TypeScript checks passed (server with --rootDir .). A read-only PostgreSQL check found matching list and summary counts for two stations. Electron verified both totals and the Disabled filter with five simulated stations.

### A3.4 low-playtime warnings

Overview and Sessions share RemainingTime. Normal is above 10 minutes, Warning is above 5 through 10 minutes, and Critical is 5 minutes or less. Running Low includes Warning and Critical. Missing values show Unavailable and do not count. The demo includes all three levels.

Admin TypeScript and both admin tests passed. Electron with simulated responses verified both pages at a narrow width and confirmed that recharging a critical session reduced Running Low on the next poll.

### A3.5 overview loading and recovery

Computer and session sections distinguish loading, confirmed empty results and unavailable data. Failed refreshes retain clearly labeled last known values. Each section supports manual retry and automatic recovery. List requests time out after 15 seconds and validate the returned array.

Admin TypeScript and both admin tests passed. A hidden Electron test simulated delayed loading, an invalid response, partial failure, manual retry, stale data and automatic recovery to an empty list.

### A3.6 live overview integration passed

Used a hidden Electron renderer, a separate Express listener and real PostgreSQL records inside a rollback-only transaction. Station and session queries were scoped to temporary records. With five stations, two customers, a staff login and an administrator login, the overview showed three online, two playing, zero available and two low. A one-hour API recharge reduced the low count to one. The scheduled sweep ended the other session at zero and the overview showed one playing, one available and zero low.

Verified a single 12-second consumption entry for the expired session, zero balance, and agreement between the recharged customer's logout deduction and final balance. After rollback, zero temporary accounts and stations remained. This isolated run did not test concurrent transactions or physical launcher heartbeats.

All 21 automated tests passed. Both TypeScript checks passed using --rootDir . on the server. A3 is complete. Next is A4 computer management.

### A4.1 computer management audit — 2026-12-23

Reviewed commit baf6ba9. No application code changed. Admin TypeScript and three existing API and computer status tests passed with simulated storage. A read-only PostgreSQL index check confirmed unique machineId and a non-unique sessions.computerId index.

- **Registration and identity.** POST /comp/register creates or updates by machineId and preserves an existing display name. POST /comp/heartbeat refreshes IP and heartbeat without changing mode. Both require agent authentication. The launcher lacks persistent machine identity, registration, periodic heartbeat and a registered computerId in customer login. Physical PC behavior remains unverified.
- **Admin interface.** Computers polls every five seconds and filters by all five statuses. ADMIN can rename, change mode and confirm removal. STAFF can read. Search is missing. A filtered-out computer can remain selected in the editor.
- **Session admission.** Login checks occupancy separately from session creation. Concurrent logins could both pass. There is no database uniqueness guarantee for open sessions per station. Login also does not enforce maintenance, disabled or heartbeat status. These findings are from code inspection. Concurrent logins were not exercised.
- **Removal.** The backend deletes without checking for an open session. The foreign key clears the computer reference on both historical and active sessions. Protect occupied stations before relying on removal.

### A4.2 backend registration checks — 2026-12-23

Tested the existing Express routes with PostgreSQL inside a rollback-only transaction. Both agent routes rejected missing authentication (401) and missing machine IDs (400). An unknown heartbeat returned 404 without creating a station. Registration produced an available station. Setting the test heartbeat 61 seconds in the past made it offline. A new heartbeat restored connectivity and updated the IP address.

After an administrator renamed the station, repeated registration with the same machineId preserved its database ID, name and mode for both MAINTENANCE and DISABLED. Heartbeats advanced the timestamp without overriding either mode. Only one station existed for the test machineId. Rollback left zero temporary stations, users or sessions. Repeated API calls simulated a restart. No physical launcher was tested.

### A4.2 launcher integration

Electron stores a UUID in station-id under its userData directory. Identity survives restarts of the same OS user profile. Clearing the profile creates a new identity. Startup registers the station. A 15-second heartbeat refreshes the name and mode, and a 404 triggers registration again. Login uses the returned computerId. The main process keeps the agent credential and login token out of React.

Provide AGENT_SECRET to the launcher process through the deployment environment. It must match the server setting. Never use a VITE_ prefix or commit the value. CAFE_API_URL defaults to http://localhost:5000. For other PCs configure the reachable café API base URL without a trailing slash. Start with npm start in launcher/. Missing credentials keep login disabled.

Two Electron launches using a temporary profile and simulated API verified stable identity, station display, login, logout, unknown-heartbeat recovery, rename and maintenance lockout. The launcher compiler is too old for its existing bundler setting. Type checking passed with the admin compiler using --noEmit --ignoreDeprecations 6.0. Live launcher-to-server testing still needs an environment with the agent credential. The existing local countdown does not yet sync remote recharges or forced session endings.

### A4.2 local integration verified

For development on the server PC, use Node 22+ and run `npm run start:local` in launcher/ with the API running on port 5000. The helper reads AGENT_SECRET from server/.env and passes it to Forge without copying the file. Use normal `npm start` with separately provisioned settings on other PCs.

Two hidden Electron launches shared a temporary profile and used a separate Express listener with real PostgreSQL in a rollback-only transaction. The admin API verified registration, rename persistence, one station ID across restarts, IN_USE with the correct customer, a heartbeat during play and AVAILABLE after logout. No temporary stations or accounts remained. The helper's configuration was checked separately with process launch stubbed. The integration test used a temporary Electron build, not a packaged installation or a separate physical PC.

### A4.3 computer list and search

Search matches partial names, IP addresses and machine IDs without case sensitivity. Status counts follow the search. Filters can be cleared together. A station hidden by a search, filter or poll loses its selection and draft. Details include the machine ID, heartbeat and IP.

Admin TypeScript and both admin tests passed. Hidden Electron checks with simulated stations verified all three fields, combined filters, no matches, clearing and a selected station leaving the current filter on refresh. Checked widths of 940 and 1280 pixels.

### A4.4 computer renaming

The admin editor trims names, requires 1–64 characters, rejects unchanged submissions and provides Cancel, saving status and result messages. Staff have no rename form. A refreshed name that conflicts with an open draft blocks saving until the editor is reset. This client check cannot prevent simultaneous writes between polls. The server still accepts whitespace-only names sent directly to the API.

Admin TypeScript and both admin tests passed. Electron with simulated requests verified length limits, whitespace, cancel, failure and retry, retaining a second station's draft during a delayed save, and detecting another rename on refresh. A4.2 previously verified restart persistence using PostgreSQL.

### A4.5 station admission and concurrent login

Customer session creation locks the station row in PostgreSQL and checks the current heartbeat, mode and occupancy before replacing a previous session. Unknown stations return 404. Offline, maintenance, disabled and occupied stations return 409. Staff login without a computer remains supported. Mode changes do not forcibly terminate existing sessions.

An isolated PostgreSQL schema test verified both customer requests waiting on the same row lock, then one 200 and one 409, leaving exactly one open station session. Verified staff and admin sign-in and rejection of unknown, offline, maintenance and disabled stations. The schema was removed afterward. All 25 server and 2 admin regression tests passed. Server TypeScript passed with --rootDir .

This guarantee relies on session writers using the locking path. No schema migration was added.

### A4.5.1 maintenance during play

Selecting Maintenance immediately blocks new logins and lets the current customer finish normally. Overview and Computers display Maintenance after session while occupied, then Maintenance until an administrator selects Available. The existing backend already enforces this behavior.

Rollback-only PostgreSQL checks verified session continuity after a mode change and heartbeat, logout, automatic expiry and rejected re-entry. Electron verified both labels with simulated data. Admin TypeScript and three tests passed.

### A4.6 safe computer removal

Only administrators can remove an offline station with no unclosed sessions. Login and removal lock the same station row. Removal returns 409 if a heartbeat is current or billing is still open. The confirmation identifies the station and explains that history survives without a station link. Restarting a launcher may register it again.

An isolated PostgreSQL race produced a successful login and a rejected removal. A rollback-only test preserved two closed sessions and the transaction records after removal. Electron checks with simulated stations covered cancel, a heartbeat during confirmation, and successful removal. Both TypeScript checks and all 29 regression tests passed.

### A4.7 integration and permissions — 2026-12-23

Two hidden Electron launcher runs used an isolated Express listener and real PostgreSQL in a rollback-only transaction. Verified registration, rename persistence, heartbeat during play, customer login and logout, maintenance without interruption, blocked re-entry, and removal after simulating a stale heartbeat. Both historical session rows survived removal. No temporary stations or accounts remained.

Staff could list and inspect computers. Customers could not. Staff and customer writes to the computer management routes returned 403. Unauthenticated writes returned 401. Administrator actions succeeded when permitted by station state. A separate Electron admin test with simulated data verified staff search, disabled mode controls and absence of rename and removal controls.

All 26 server and 3 admin tests passed. Admin TypeScript passed. Server used --rootDir . and launcher used the admin compiler with --ignoreDeprecations 6.0. Physical multi-PC deployment and packaged builds remain unverified. Server-side whitespace-only rename validation and simultaneous rename protection remain follow-ups.

A4 computer management integration checks passed. Next is the A4 Git checkpoint, then A5 customer management.

### Dashboard session lifetime — 2026-12-23

A4 was saved at 935886d. New ADMIN and STAFF tokens now match the fixed 24-hour database session lifetime. Activity does not reset the clock. Customer tokens still use JWT_ACCESS_TTL, currently 15 minutes. Existing tokens keep their original expiry. Logout, revocation and another login to the same account can still end a session earlier.

All 29 server tests passed, including simulated-clock expiry boundaries. Server TypeScript passed with --rootDir . and the local signing configuration produced 1,440 minutes for ADMIN and STAFF.

### A5.1 customer management audit — 2026-12-23

Reviewed 36bf098. CustomersPage.jsx only lists users created while the page is mounted. Leaving the page clears the list, although PostgreSQL retains the accounts. Staff cannot look up returning customers from this screen. Creation and charging lack pending-submit protection. The two registration routes handle surrounding username whitespace differently.

An isolated Express and PostgreSQL test verified staff creation of active customers with zero balance, rejection of duplicates and short names, and denial of privileged registration. Administrators could search by username or ID, filter by customer role, view a profile and its charge, disable login and re-enable the account. Staff could charge an hour but received 403 on administrator directory, detail and status routes. The transaction rolled back and no test accounts remained. Disabling during play was not exercised.

The admin-only profile service includes the five latest sessions and transactions. The Customers UI has no saved directory, search, profile or activation controls. No username edit or password reset route was found.

### A5.2 persistent customer directory

GET /customers allows ADMIN and STAFF and enforces USER records only. Supports partial username or ID search, isActive filtering and pagination with 20 rows by default. The response includes ID, username, account status and remaining seconds adjusted for elapsed playtime. General user routes remain administrator-only.

Customers now loads saved accounts, refreshes every five seconds, resets selection across filters and pages, and refreshes balances after charging. PostgreSQL rollback tests checked 22 results across two pages, role isolation, status filters, validation and elapsed time. Hidden Electron tests used simulated records for search, navigation, charging, account filtering and returning to the directory. All 32 regression tests passed. Both TypeScript checks passed using --rootDir . on the server.

### A5.3 customer registration

The registration form and /auth/register trim usernames before checking the 3–32 character limit. Passwords require at least eight characters. Confirmation stays in the form. Passwords are hidden on submission and cleared after success. The form prevents repeated submissions and explains duplicate names. Success refreshes the directory and selects the new customer.

Two simultaneous inserts in an isolated PostgreSQL schema produced one account, one 201 and one 409. The test schema was removed. Electron with simulated responses verified validation, visibility, duplicate recovery, pending submission protection and selection. All 36 regression tests and both TypeScript checks passed using --rootDir . on the server.

## A5.4 — Customer profiles

Staff and administrators can open View profile from the customer directory. GET /customers/:id only returns customer accounts. It provides registration and account details, remaining playtime, the current station, up to five completed sessions and five recent playtime transactions.

Express and PostgreSQL checks verified permissions, hidden staff accounts, active balances and history limits. The transaction rolled back with zero temporary records remaining. Electron at 940 × 650 with simulated responses verified retry, active and disabled profiles, empty history, layout and retained search and selection. The UI and live API were tested separately. All 3 admin and 33 server tests passed. Both TypeScript checks passed with --rootDir . on the server.

## A5.5 — Customer account editing

Administrators can edit customer usernames. Staff and administrators can reset customer passwords with confirmation. PATCH /customers/:id/username and PATCH /customers/:id/password restrict writes to USER accounts. Resets use the existing bcrypt helper, require at least eight characters and enforce a 72-byte limit. Current play sessions continue.

PostgreSQL tests verified role limits, duplicate handling, trimmed names, password replacement and session continuity. A savepoint isolated the expected duplicate conflict. All temporary data rolled back. Electron tests with simulated responses covered both roles, duplicate recovery, password mismatch and successful updates. The UI and database were tested separately. All 36 regression tests and both TypeScript checks passed using --rootDir . for the server.

## A5.6 — Customer account status

Administrators can confirm enabling or disabling a customer in the profile. The existing PATCH /admin/users/:id/status route blocks new logins for disabled accounts. Current customer sessions continue with normal billing. Disabling staff or administrators still revokes their sessions immediately.

PostgreSQL tests verified blocked login during and after play, normal logout and billing, reactivation and immediate staff and administrator revocation. No temporary records remained. Electron with simulated responses verified role visibility, cancellation, failure and retry, and filtered directory refresh. All 36 regression tests and both TypeScript checks passed with --rootDir . for the server.

## A5.7 — Customer management integration passed

The admin renderer ran in a hidden Electron window against Express and PostgreSQL with real requests. Staff registered a customer, charged three hours, encountered a duplicate username, viewed history and reset the password. The staff profile hid administrator controls. An administrator searched, renamed the customer, disabled the account during play, checked logout and consumption history, filtered disabled accounts and restored access.

Customer login and logout used API requests from the test harness. The old password failed, the new password worked, disabling blocked new logins while the session continued, and reactivation restored login. The launcher UI, scheduled expiry and packaged application were outside this run.

The initial station lookup failed because the test connection needed its PostgreSQL search path set for raw SQL as well as the Prisma schema. The corrected run passed. Both temporary schemas were removed. All 3 admin and 33 server regression tests and both TypeScript checks passed with --rootDir . on the server.

A5 is complete. Next in A6.1, review playtime charging, corrections, consumption and transaction history before changing balance logic.

Pending launcher integration — customer password changes require the current password. Only staff and administrators can reset forgotten passwords. The A5.5 reset flow exists. Customer self-service password changes remain unimplemented.

## A6.1 — Playtime audit, 2026-12-24

Source review at 493830c found staff and admin charging up to 24 hours per request. The Customers page offers 1, 2, 3 and 5 hours. The API supports paginated transaction history, while the profile shows five recent entries. ADMIN_ADJUSTMENT exists in the schema. No correction endpoint or form was found.

Active balances subtract elapsed seconds. Session end posts consumption. The server schedules expiry checks every 30 seconds. The expiry decision uses an earlier balance snapshot, so recharging during a sweep needs a fresh check before ending play. This specific timing risk remains untested.

Isolated PostgreSQL service tests used migrated tables and controlled overlapping writes. The temporary schema was removed.

- Calling the expiry sweep directly and then ending the same session again left zero balance, one consumption entry and TIME_EXPIRED. Timer scheduling was not tested.
- Two concurrent endings after 10 minutes of a 60-minute balance recorded consumption twice. Stored balance was 50 minutes and transaction history summed to 40.
- A concurrent 30-minute recharge and logout after 10 minutes of a 60-minute balance left 50 minutes stored despite 80 minutes in transaction history.

Next in A6.2, protect session settlement and balance writes against overlapping requests, recheck expiry and add regression tests. Then address staff corrections, charge options and full transaction history. No application code changed during A6.1.

## A6.2 — Concurrent billing and expiry

Session creation and settlement now lock the account row before checking active sessions. Charge increments and deductions serialize on that row. Expiry rechecks the balance after locking. Replacement login commits the previous deduction and refuses new play if the balance is exhausted.

Isolated PostgreSQL checks reproduced the A6.1 timing scenarios. Two endings produced one deduction and 50 minutes remaining. A concurrent recharge and logout left 80 minutes. Both balances matched transaction history. A recharge ahead of expiry kept the session open. Ordinary expiry produced one deduction and zero balance. The sweep was invoked directly. The temporary schema was removed.

Server TypeScript passed with --rootDir . and all 37 server tests passed, including four new regression cases. No historical balances were modified. Next in A6.3, review charging options and staff input validation.

## A6.3 — Charging options and confirmation

The Customers page offers 15, 30 and 45 minutes, the existing 1, 2, 3 and 5 hour packages, and custom whole-minute durations up to 24 hours. Review charge shows the customer, current balance, added time and estimated result. The existing API receives fractional hours. The form blocks repeated confirmation while submitting. Unconfirmed requests prompt staff to check history before retrying. Separate requests across devices are still independent.

Admin TypeScript and four tests passed. Conversion checks covered all 1,440 valid minute totals. Hidden Electron at 940 × 650 with simulated responses verified presets, cancellation, custom duration limits, balance preview, a double click sending one request and no automatic retry after a network failure. Live charging with the new UI remains for A6.6.

Next in A6.4, implement staff and administrator balance corrections with an audit trail.

## A6.4 — Manual playtime corrections

Staff and administrators can open Correct balance in a customer profile. POST /playtime/corrections accepts a signed number of whole minutes (1–1440 in either direction) and a required reason of up to 250 characters. The profile previews the result and displays the reason and operator alongside recent corrections. The database migration added a nullable reason column for compatibility with previous entries and was applied to the configured database.

PostgreSQL tests in a temporary schema verified concurrent deductions, customer-only targets, actor and reason, live balance checks and immediate expiry at zero. The schema was removed. Electron with simulated responses verified additions, removals, reason validation, preview, overdraw prevention and history refresh. Both TypeScript checks and all 41 regression tests passed. Full live UI integration remains for A6.6.

Next in A6.5, add paginated customer transaction history.

## A6.5 — Full playtime history

View full history opens inside the customer profile. It lists ten transactions per page with timestamps, signed durations, activity, operators and correction reasons. Back to profile restores the summary. Staff and administrators can read customer transactions. The API validates IDs and page bounds, orders equal timestamps by ID and reads the count and rows from the same database snapshot per request. New entries can shift page boundaries between requests.

Isolated PostgreSQL tests verified customer filtering and all 23 equal-time entries across three pages. The temporary schema was removed. Electron with simulated responses covered retry, empty history, navigation and returning to the profile. An initial final-page row-count assertion failed. Two reruns checking the current dialog passed with one entry on page three. Both TypeScript checks and all 41 regression tests passed.

Next in A6.6, verify charging, corrections, billing and history together in Electron against the live API using isolated data.

## A6.6 — Live playtime integration passed

The hidden Electron admin renderer used real Express endpoints and migrated PostgreSQL tables in an isolated schema. Starting with 16 one-minute entries, staff cancelled a charge, double-clicked confirmation for a single 15-minute charge, added 65 custom minutes, credited 5 minutes and removed 3 minutes. The form blocked a 102-minute deduction. Customer login and logout used the API directly. Four seconds of play left 5,876 seconds (01:37:56) in the UI, database and transaction sum.

Staff and admin each saw 10, 10 and 1 entries across three pages, including the operator, reasons and system consumption. The test targeted the open dialog because the closed charging dialog also remains mounted. Both TypeScript checks and all 41 regression tests passed. Separate database checks passed for simultaneous endings, recharges during logout and expiry, competing corrections and zero-balance termination. Both temporary schemas were removed.

The test invoked the expiry sweep directly. Launcher UI, the scheduled timer and packaged builds remain outside this verification. A6 is complete. Next in A7.1, audit active sessions, history and termination.

## A7.1 — Session audit at 997bd43

An isolated PostgreSQL service and controller test confirmed normal occupancy blocks a second login. With a 30-hour balance, a simulated 25-hour-old session exceeded its 24-hour cap. Authentication rejected it and the station became available, but the sweep left it open. After a second customer started, the active list showed two rows on the same station. Ending the old session charged 90,000 seconds instead of 86,400. The test schema was removed.

The history controller returned staff sign-ins and a session token field. No token values were printed. Source inspection also found unrestricted session fields in detail and termination responses. The admin UI only loads the first 20 history entries, displays start times without dates and offers immediate administrator termination without confirmation.

Next in A7.2, align session expiry, occupancy, remaining time and billing at the hard cap. Then restrict response fields, separate customer history from staff authentication, add pagination and confirm termination. No application code changed during this audit.

## A7.2 — Customer session cutoff

Billing and account previews stop counting elapsed time at the stored expiry. An expired customer session closes with TIME_EXPIRED and its original expiry timestamp even when cleanup runs late. Active lists, dashboard counts, profile station visibility, session validity and remaining-time lookup now honor that cutoff before settlement.

Isolated PostgreSQL checks repeated the 25-hour scenario. Both active lists showed only the new occupant. The old session billed 86,400 seconds once and retained six of the initial 30 hours. Overlapping charge, correction and settlement checks passed. The expiry sweep was invoked directly. All temporary schemas were removed. Server TypeScript passed with --rootDir . and 42 server tests passed, including five new cases. Existing historical records were unchanged.

Next in A7.3, restrict session response fields and separate customer history from staff logins. The A7.2 test still observed staff sign-ins and a token field in history.

## A7.3 — Session privacy and permissions

Session and computer queries now select explicit response fields. Customer session history, totals for that history, detail, remaining time and both administrative play-termination routes filter by customer role. Staff and admins can view customer sessions. Only administrators can force-end play. Account deactivation and personal logout still end authentication sessions independently.

Express tests with temporary PostgreSQL accounts verified customer-only history counts, session and nested computer fields, both termination routes, repeat termination, staff logout and account revocation. The test schema was removed. Server TypeScript passed with --rootDir . and all 43 server tests passed. No UI changes in this step.

Next in A7.4, improve the live sessions view, including search, elapsed time and clear loading and refresh states.

## A7.4 — Active sessions interface

Staff and administrators can search by username or station and see matching and total counts, the overall low-time count, local start dates and times, elapsed time and server-provided remaining playtime. Elapsed time uses the admin clock at each successful refresh. The page refreshes every five seconds and offers manual refresh. Failed refreshes preserve the last rows with a warning and disable administrator termination until recovery.

Admin TypeScript and four regression tests passed. Hidden Electron at 940 × 650 with simulated responses verified both roles, loading, search, warning levels, stale data, retry, history switching, layout and automatic refresh to an empty list. Live API integration remains for A7.7. Next in A7.5, add paginated history, end times and durations. Termination confirmation remains for A7.6.

## A7.5 — Customer session history

History displays ten completed sessions per page, local start and end dates and times, elapsed duration and readable end reasons. Server-side username and station search filters the rows and count together. Changing the search returns to page one. Switching between Active and History preserves the search and page.

Express and isolated PostgreSQL tests verified 21 matching sessions with the same start time across three pages, case-insensitive search, literal percent and underscore matching, and exclusion of staff logins. The temporary schema was removed. Electron with simulated responses verified both roles, labels, timestamps, duration, page controls, search and tab switching. Both TypeScript checks, 43 server tests and four admin tests passed. End-to-end UI verification remains for A7.7.

Next in A7.6, add administrator confirmation before ending the selected session.

## A7.6 — Administrator termination confirmation

End opens a confirmation with the customer, station, elapsed time and remaining credit. Cancel receives initial focus. The dialog follows the original session ID and disables confirmation after a refresh failure or disappearance of that session. The request is guarded against double submission and times out after 15 seconds. An uncertain result prompts a list check and both lists refresh.

Admin TypeScript and four admin tests passed. A hidden Electron test with simulated responses exposed delayed cancellation when reopening quickly. After switching to immediate selection clearing, the rerun passed for role visibility, cancellation, stale data, replacement login, double-click protection, failure recovery and successful termination. An isolated Express and PostgreSQL test verified that ending an old ID leaves the replacement session active. The test schema was removed.

Next in A7.7, verify the complete session workflow in Electron against the live API.

## A7.7 — Live session integration passed

The hidden Electron admin renderer used Express and migrated PostgreSQL tables in an isolated schema. Staff saw active play and paginated customer history without termination controls. A second login on the occupied station was rejected. An administrator cancelled termination, then kept the confirmation open while the customer moved to another station. The old confirmation became unavailable. Double-clicking confirmation for the new session ended it once. History showed New login and Ended by admin.

The two sessions consumed seven seconds in total, leaving 3,593 of 3,600 seconds. Each session had one consumption record matching its duration. The real 30-second sweep timer ended a separate six-second balance, billed exactly six seconds once and left zero credit. The UI showed Time expired. No active customer sessions remained and all three test stations were available.

Customer sign-ins used API calls. The launcher UI and packaged builds were outside this run. Both TypeScript checks, four admin tests and 43 server tests passed. Separate Express checks verified role boundaries, response fields and search pagination. Both temporary schemas were removed.

A7 is complete. Next in A8.1, audit real-time communication needs and existing refresh behavior.

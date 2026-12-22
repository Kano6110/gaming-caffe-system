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

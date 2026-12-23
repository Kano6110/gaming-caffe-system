# Gaming Cafe Management System

## Architecture

- server/ hosts the authoritative Node.js, Express and TypeScript API. Prisma accesses PostgreSQL. JWTs authenticate requests. Route groups include /auth, /comp, /sessions, /playtime and /admin.
- launcher/ is the customer Electron app using React and Vite.
- admin/ is the staff Electron app using Vite, React, TypeScript and Tailwind CSS. The renderer currently mixes TSX, JSX and JavaScript.

See [architecture](architecture.md), [database design](database-design.md) and [verified progress](PROGRESS.md).

## Required behavior

Staff create customer accounts, charge playtime and correct balances. Customer login immediately starts a session. A computer supports at most one active customer session. The backend consumes time automatically and ends sessions at zero balance. It determines computer status from heartbeat freshness, administrative mode and active sessions.

## Delivery order

1. **A1 Dashboard foundation** — verify React, TSX and Tailwind, review source organization, reuse dashboard components, sidebar and header, verify navigation, provide a mock overview and test in Electron. Use dark slate with purple and blue accents.
2. **A2 Admin authentication** — verify staff login, logout and access controls.
3. **A3 Overview** — validate live data, refresh and error handling.
4. **A4 Computers** — verify status and management actions.
5. **A5 Customers** — verify account creation and management.
6. **A6 Playtime** — review charges, corrections and transaction history.
7. **A7 Sessions** — verify active sessions, history and termination.
8. **A8 Real-time communication** — synchronize updates across clients.
9. **A9 Settings and reporting** — implement and verify staff workflows.
10. **A10 Testing and packaging** — run integration checks and package the apps.

Remaining launcher work includes backend integration, game launching and PC restrictions. Existing features may overlap later phases. Validate them before marking a phase complete.

### Customer passwords — planned launcher and server work

- Staff or administrators set the initial password when creating a customer account.
- A signed-in customer may change their own password in the launcher by entering the current password and confirming a new one. The server must identify the customer from the authenticated session and verify the current password before saving the change.
- Customers who forget their password must ask staff or an administrator for a reset. The launcher provides no self-service reset.

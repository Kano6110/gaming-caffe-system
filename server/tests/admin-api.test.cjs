// Run from server/: node --require tsx/cjs --test tests/admin-api.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");

function substitute(path, exports) {
  require.cache[require.resolve(path)] = { loaded: true, exports };
}

test("admin client matches Express routes and request validation", async (t) => {
  const api = require("../../admin/src/utils/api.js");
  const user = { id: randomUUID(), username: "sample", role: "ADMIN" };
  const computer = { id: randomUUID(), name: "Station" };
  const session = { id: randomUUID(), userId: randomUUID() };
  const customer = { id: session.userId, username: "customer", role: "USER" };
  const actions = [];
  // Launcher endpoints are outside this test and must never reach their services.
  substitute("../src/middlware/agent.middleware.ts", {
    requireAgentSecret: (_req, res) => res.sendStatus(403),
  });
  const now = Date.now();
  t.mock.method(Date, "now", () => now);
  const active = {
    ...session, startedAt: new Date(now - 1800_000), expiresAt: new Date(now + 86400_000),
    user: { ...customer, playtimeSecs: 7200 },
  };
  const openSessions = [
    active,
    { ...active, id: randomUUID(), user: { ...user } },
    { ...active, id: randomUUID(), user: { ...user, role: "STAFF" } },
  ];
  const matchingSessions = ({ where }) => where.endedAt === null
    ? openSessions.filter(row => !where.user || row.user.role === where.user.role)
    : [session];
  substitute("../src/lib/prisma.ts", {
    prisma: {
      $transaction: queries => Promise.all(queries),
      session: {
        findMany: query => {
          assert.ok(query.select);
          assert.equal(query.select.token, undefined);
          if (!query.where.userId) assert.equal(query.where.user.role, "USER");
          if (query.where.OR) {
            assert.equal(query.where.OR[0].user.username.contains, "PC\\_1");
            assert.equal(query.where.OR[1].computer.name.mode, "insensitive");
            assert.equal(query.skip, 10);
          }
          return matchingSessions(query);
        },
        count: query => {
          assert.equal(query.where.user.role, "USER");
          return matchingSessions(query).length;
        },
      },
      user: {
        findUnique: ({ where }) => where.id === customer.id ? customer : user,
        update: ({ where, data }) => ({ id: where.id, isActive: data.isActive }),
        updateMany: ({ where, data }) => {
          assert.equal(where.role, "USER");
          if (where.id !== customer.id) return { count: 0 };
          if ("username" in data) assert.deepEqual(data, { username: "renamed" });
          else {
            assert.deepEqual(Object.keys(data), ["passwordHash"]);
            assert.ok(require("bcrypt").compareSync("test-only", data.passwordHash));
          }
          return { count: 1 };
        },
        count: () => 3,
        aggregate: () => ({ _sum: { playtimeSecs: 7200 } }),
        findFirst: ({ where, select }) => {
          assert.equal(where.role, "USER");
          assert.equal(select.passwordHash, undefined);
          assert.equal(select.sessions.select.token, undefined);
          assert.equal(select.playtimeTransactions.take, 5);
          if (where.id !== customer.id) return null;
          return { ...customer, playtimeSecs: 7200, sessions: [{ startedAt: active.startedAt, expiresAt: active.expiresAt, computer }],
            playtimeTransactions: [] };
        },
        findMany: ({ where, skip, take, select }) => {
          assert.equal(where.role, "USER");
          assert.equal(where.isActive, false);
          assert.equal(where.OR[0].username.contains, "customer");
          assert.equal(skip, 20);
          assert.equal(take, 20);
          assert.equal(select.passwordHash, undefined);
          return [{ id: customer.id, username: "customer", isActive: false, playtimeSecs: 7200,
            sessions: [{ startedAt: active.startedAt, expiresAt: active.expiresAt }] }];
        },
      },
      computer: { count: () => 1 },
    },
  });
  substitute("../src/utils/jwt.ts", {
    verifyAccessToken: () => ({ userId: user.id, role: user.role, sessionId: "dashboard" }),
  });
  substitute("../src/services/auth.service.ts", {
    login: async (username, password, computerId) => {
      assert.equal(username, user.username);
      assert.equal(computerId, undefined);
      return { user, accessToken: "simulated" };
    },
    registerUser: async (username, password, role) => ({ ...customer, username, role }),
  });
  substitute("../src/services/session.service.ts", {
    isSessionValid: async () => true,
    endActiveSessionForUser: async (id, reason) => actions.push([id, reason]),
    endSession: async (id, reason) => actions.push([id, reason]),
  });
  substitute("../src/services/computer.service.ts", {
    ...require("../src/services/computer.service.ts"),
    listComputers: async () => [computer],
    updateComputer: async (id, data) => ({ id, ...data }),
    deleteComputer: async (id) => actions.push(["delete", id]),
  });
  substitute("../src/services/ADService/admin.service.ts", {
    setUserStatus: require("../src/services/ADService/admin.service.ts").setUserStatus,
    getDashboardSummary: require("../src/services/ADService/admin.service.ts").getDashboardSummary,
    endSession: async (id) => ({ id }),
  });
  substitute("../src/services/playtime.service.ts", {
    getUserTransactions: async (userId, page, pageSize) => ({
      transactions: [{ userId, type: "CHARGE", amountSeconds: 900 }],
      pagination: { page, pageSize, total: 11, totalPages: 2 },
    }),
    correctPlaytime: async (id, minutes, reason, actor) => ({ transaction: { id, minutes, reason, actor } }),
    chargeUser: async (id, seconds, actor) => ({ user: { id }, transaction: { seconds, actor } }),
  });

  const server = require("../src/app.ts").default.listen(0, "127.0.0.1");
  t.after(() => { api.setToken(null); server.close(); });
  await once(server, "listening");
  const send = global.fetch;
  // Redirect all client requests to this isolated listener.
  t.mock.method(global, "fetch", (url, options) =>
    send(`http://127.0.0.1:${server.address().port}${new URL(url).pathname}${new URL(url).search}`, options));

  const login = await api.login(user.username, "test-only");
  assert.deepEqual(login.user, user);
  api.setToken(login.accessToken);
  assert.deepEqual((await api.getComputers()).computers, [computer]);
  const changes = { name: "Desk", mode: "MAINTENANCE" };
  assert.deepEqual((await api.updateComputer(computer.id, changes)).computer, { id: computer.id, ...changes });
  assert.equal(await api.deleteComputer(computer.id), null);
  async function checkActivity(expectedIds) {
    const { sessions } = await api.getActiveSessions();
    assert.deepEqual(sessions.map(row => row.id), expectedIds);
    const response = await fetch("http://localhost/admin/dashboard", {
      headers: { Authorization: "Bearer simulated" },
    });
    assert.equal((await response.json()).summary.activeSessions, expectedIds.length);
    return sessions;
  }
  const [playing] = await checkActivity([session.id]);
  assert.equal(playing.remainingSeconds, 5400);
  assert.deepEqual(playing.user, { id: customer.id, username: customer.username });
  active.user.playtimeSecs += 3600;
  assert.equal((await api.getActiveSessions()).sessions[0].remainingSeconds, 9000);
  active.user.playtimeSecs = 100;
  assert.equal((await api.getActiveSessions()).sessions[0].remainingSeconds, 0);
  openSessions.shift();
  await checkActivity([]);
  assert.deepEqual((await api.getSessionHistory()).sessions, [session]);
  assert.equal((await api.getSessionHistory({ page: 2, search: " PC_1 " })).pagination.page, 2);
  await assert.rejects(api.getSessionHistory({ search: "x".repeat(101) }), { status: 400 });
  await assert.rejects(api.getSessionHistory({ page: 0 }), { status: 400 });
  assert.equal((await api.endSession(session.id)).session.id, session.id);
  assert.deepEqual((await api.createCustomer(customer.username, "test-only")).user, customer);
  const charge = await api.chargeUser(customer.id, 2);
  assert.equal(charge.user.id, customer.id);
  assert.deepEqual(charge.transaction, { seconds: 7200, actor: user.id });

  await api.renameCustomer(customer.id, "  renamed  ");
  await assert.rejects(api.renameCustomer(customer.id, " a "), /Username must/);
  await assert.rejects(api.renameCustomer(user.id, "renamed"), /Customer not found/);
  assert.equal((await api.setCustomerStatus(customer.id, false)).user.isActive, false);
  assert.equal((await api.setCustomerStatus(customer.id, true)).user.isActive, true);
  assert.deepEqual(actions, [["delete", computer.id]]);
  await api.setCustomerStatus(user.id, false);
  assert.deepEqual(actions.pop(), [user.id, "ADMIN_ENDED"]);
  const history = await api.getPlaytimeHistory(customer.id, 2);
  assert.deepEqual(history.pagination, { page: 2, pageSize: 10, total: 11, totalPages: 2 });
  await assert.rejects(api.getPlaytimeHistory("invalid", 1), { status: 400 });
  await assert.rejects(api.getPlaytimeHistory(customer.id, 0), { status: 400 });
  user.role = "STAFF";
  assert.equal((await api.getPlaytimeHistory(customer.id, 1)).transactions[0].userId, customer.id);
  const correction = await api.correctPlaytime(customer.id, -15, "  Wrong package  ");
  assert.deepEqual(correction.transaction, { id: customer.id, minutes: -15, reason: "Wrong package", actor: user.id });
  for (const minutes of [0, 1.5, 1441, -1441]) {
    await assert.rejects(api.correctPlaytime(customer.id, minutes, "Wrong package"), { status: 400 });
  }
  await assert.rejects(api.correctPlaytime(customer.id, 15, "  "), { status: 400 });
  await assert.rejects(api.setCustomerStatus(customer.id, false), /Insufficient permissions/);
  await assert.rejects(api.renameCustomer(customer.id, "renamed"), /Insufficient permissions/);
  await assert.rejects(api.resetCustomerPassword(customer.id, "short"), /at least 8/);
  await assert.rejects(api.resetCustomerPassword(user.id, "test-only"), /Customer not found/);
  await api.resetCustomerPassword(customer.id, "test-only");
  const profile = await api.getCustomer(customer.id);
  assert.equal(profile.remainingSeconds, 5400);
  assert.equal(profile.currentSession.computer.name, computer.name);
  assert.deepEqual(profile.sessions, [session]);
  await assert.rejects(api.getCustomer(user.id), /Customer not found/);
  const filters = { search: "customer", isActive: "false", page: 2 };
  const directory = await api.getCustomers(filters);
  assert.deepEqual(directory.customers, [
    { id: customer.id, username: "customer", isActive: false, remainingSeconds: 5400 },
  ]);
  await assert.rejects(api.getCustomers({ ...filters, page: 0 }), /Invalid customer filters/);
  assert.deepEqual((await api.getComputers()).computers, [computer]);
  await assert.rejects(api.updateComputer(computer.id, changes), /Insufficient permissions/);
  await assert.rejects(api.deleteComputer(computer.id), /Insufficient permissions/);
  await assert.rejects(api.endSession(session.id), /Insufficient permissions/);
  user.role = "USER";
  await assert.rejects(api.getPlaytimeHistory(customer.id, 1), { status: 403 });
  await assert.rejects(api.correctPlaytime(customer.id, 15, "Wrong package"), { status: 403 });
  await assert.rejects(api.resetCustomerPassword(customer.id, "test-only"), /Insufficient permissions/);
  await assert.rejects(api.getCustomer(customer.id), /Insufficient permissions/);
  await assert.rejects(api.getCustomers(filters), /Insufficient permissions/);
  await api.logout();
  assert.deepEqual(actions, [["delete", computer.id], ["dashboard", "LOGGED_OUT"]]);
});

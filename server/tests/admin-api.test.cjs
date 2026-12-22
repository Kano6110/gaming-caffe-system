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
  substitute("../src/lib/prisma.ts", {
    prisma: { session: { findMany: async () => [session], count: async () => 1 } },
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
    endSession: async (id, reason) => actions.push([id, reason]),
  });
  substitute("../src/services/computer.service.ts", {
    listComputers: async () => [computer],
    updateComputer: async (id, data) => ({ id, ...data }),
    deleteComputer: async (id) => actions.push(["delete", id]),
  });
  substitute("../src/services/ADService/admin.service.ts", {
    endSession: async (id) => ({ id }),
  });
  substitute("../src/services/playtime.service.ts", {
    chargeUser: async (id, seconds, actor) => ({ user: { id }, transaction: { seconds, actor } }),
  });

  const server = require("../src/app.ts").default.listen(0, "127.0.0.1");
  t.after(() => { api.setToken(null); server.close(); });
  await once(server, "listening");
  const send = global.fetch;
  // Redirect all client requests to this isolated listener.
  t.mock.method(global, "fetch", (url, options) =>
    send(`http://127.0.0.1:${server.address().port}${new URL(url).pathname}`, options));

  const login = await api.login(user.username, "test-only");
  assert.deepEqual(login.user, user);
  api.setToken(login.accessToken);
  assert.deepEqual((await api.getComputers()).computers, [computer]);
  const changes = { name: "Desk", mode: "MAINTENANCE" };
  assert.deepEqual((await api.updateComputer(computer.id, changes)).computer, { id: computer.id, ...changes });
  assert.equal(await api.deleteComputer(computer.id), null);
  assert.deepEqual((await api.getActiveSessions()).sessions, [session]);
  assert.deepEqual((await api.getSessionHistory()).sessions, [session]);
  assert.equal((await api.endSession(session.id)).session.id, session.id);
  assert.deepEqual((await api.createCustomer(customer.username, "test-only")).user, customer);
  const charge = await api.chargeUser(customer.id, 2);
  assert.equal(charge.user.id, customer.id);
  assert.deepEqual(charge.transaction, { seconds: 7200, actor: user.id });

  user.role = "STAFF";
  assert.deepEqual((await api.getComputers()).computers, [computer]);
  await assert.rejects(api.updateComputer(computer.id, changes), /Insufficient permissions/);
  await assert.rejects(api.deleteComputer(computer.id), /Insufficient permissions/);
  await assert.rejects(api.endSession(session.id), /Insufficient permissions/);
  await api.logout();
  assert.deepEqual(actions, [["delete", computer.id], ["dashboard", "LOGGED_OUT"]]);
});

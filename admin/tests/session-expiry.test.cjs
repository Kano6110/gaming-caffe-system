// Run from admin/: node --test tests/session-expiry.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");

test("only a 401 for the current authenticated session triggers sign-out", async (t) => {
  const api = await import("../src/utils/api.js");
  t.after(() => api.setToken(null));
  const pending = [];
  t.mock.method(global, "fetch", (_, options) => new Promise(resolve => {
    pending.push({
      authorized: Boolean(options.headers.Authorization),
      respond: status => resolve(Response.json({ error: "denied" }, { status })),
    });
  }));

  let expired = 0;
  const signIn = () => api.setToken("sample", () => expired++);
  signIn();
  const login = api.login("sample", "test-only");
  assert.equal(pending[0].authorized, false);
  pending.shift().respond(401);
  await assert.rejects(login, /denied/);
  const forbidden = api.getComputers();
  pending.shift().respond(403);
  await assert.rejects(forbidden, /denied/);
  assert.equal(expired, 0);

  const earlier = api.getComputers();
  signIn();
  pending.shift().respond(401);
  await assert.rejects(earlier, /denied/);
  assert.equal(expired, 0);

  const requests = [api.getComputers(), api.getActiveSessions()];
  for (const request of pending.splice(0)) {
    assert.equal(request.authorized, true);
    request.respond(401);
  }
  await Promise.all(requests.map(request => assert.rejects(request, /denied/)));
  assert.equal(expired, 1);

  const after = api.getComputers();
  assert.equal(pending[0].authorized, false);
  pending.shift().respond(401);
  await assert.rejects(after, /denied/);
  assert.equal(expired, 1);
});

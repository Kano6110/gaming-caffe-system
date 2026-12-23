// Run from server/: node --require tsx/cjs --test tests/registration-roles.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

// Keep the real routes, role middleware and request validation. No database or JWTs.
function substitute(path, exports) {
  require.cache[require.resolve(path)] = { loaded: true, exports };
}

let actor;
const created = [];
substitute("../src/utils/jwt.ts", {
  verifyAccessToken: () => ({ role: actor, sessionId: "sample" }),
});
substitute("../src/services/session.service.ts", { isSessionValid: async () => true });
substitute("../src/services/auth.service.ts", {
  registerUser: async (username, password, role) => {
    created.push(role);
    return { username, role };
  },
});

test("registration permissions", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/auth", require("../src/routes/auth.routes.ts").default);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await require("node:events").once(server, "listening");

  for (const [description, username, password] of [
    ["blank username", "   ", "test-only"],
    ["short trimmed username", "  ab ", "test-only"],
    ["long username", "a".repeat(33), "test-only"],
    ["short password", "sample", "short"],
  ]) {
    await t.test(description, async () => {
      actor = "STAFF";
      created.length = 0;
      const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer simulated" },
        body: JSON.stringify({ username, password }),
      });
      assert.equal(response.status, 400);
      assert.equal(created.length, 0);
    });
  }

  for (const [caller, role, status] of [
    [null, "USER", 401],
    ["USER", "USER", 403],
    ["STAFF", undefined, 201],
    ["STAFF", "USER", 201],
    ["STAFF", "STAFF", 403],
    ["STAFF", "ADMIN", 403],
    ["ADMIN", "USER", 201],
    ["ADMIN", "STAFF", 201],
    ["ADMIN", "ADMIN", 201],
    ["ADMIN", "UNKNOWN", 400],
  ]) {
    await t.test(`${caller} creating ${role ?? "default role"}`, async () => {
      actor = caller;
      created.length = 0;
      const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(caller ? { Authorization: "Bearer simulated" } : {}),
        },
        body: JSON.stringify({ username: "sample", password: "test-only", role }),
      });
      assert.equal(response.status, status);
      assert.deepEqual(created, status === 201 ? [role ?? "USER"] : []);
    });
  }
});

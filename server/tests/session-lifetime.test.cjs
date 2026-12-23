const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

process.env.JWT_SECRET = randomUUID();
process.env.JWT_ACCESS_TTL = "15m";
const { signAccessToken, verifyAccessToken } = require("../src/utils/jwt.ts");

for (const role of ["ADMIN", "STAFF", "USER"]) {
  test(`${role} token lifetime from login`, t => {
    const start = Date.now();
    const clock = t.mock.method(Date, "now", () => start);
    const token = signAccessToken({ userId: randomUUID(), role, sessionId: randomUUID() });
    const seconds = role === "USER" ? 900 : 86400;
    clock.mock.mockImplementation(() => start + (seconds - 1) * 1000);
    assert.equal(verifyAccessToken(token).role, role);
    clock.mock.mockImplementation(() => start + seconds * 1000);
    assert.throws(() => verifyAccessToken(token), { name: "TokenExpiredError" });
  });
}

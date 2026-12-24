// Run from server/: node --require tsx/cjs --test tests/computer-status.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");

const prisma = {};
require.cache[require.resolve("../src/lib/prisma.ts")] = { loaded: true, exports: { prisma } };
const computers = require("../src/services/computer.service.ts");
const admin = require("../src/services/ADService/admin.service.ts");

test("removal requires a locked, offline station with no unclosed sessions", async () => {
  let station;
  let open = false;
  const removed = [];
  prisma.$transaction = async run => run({
    $queryRaw: async (sql, id) => {
      assert.match(sql.join("?"), /FOR UPDATE/);
      assert.equal(id, "desk");
      return station ? [station] : [];
    },
    session: { findFirst: async ({ where }) => {
      assert.deepEqual(where, { computerId: "desk", endedAt: null });
      return open ? { id: "playing" } : null;
    } },
    computer: { delete: async ({ where }) => removed.push(where.id) },
  });
  const remove = () => computers.deleteComputer("desk");
  await assert.rejects(remove(), computers.ComputerNotFoundError);
  for (const mode of ["AVAILABLE", "MAINTENANCE", "DISABLED"]) {
    station = { mode, lastHeartbeat: new Date() };
    await assert.rejects(remove(), computers.ComputerRemovalError);
    station.lastHeartbeat = null;
    open = true;
    await assert.rejects(remove(), computers.ComputerRemovalError);
    open = false;
    await remove();
  }
  assert.deepEqual(removed, ["desk", "desk", "desk"]);
});

test("heartbeat and mode are independent, with a strict 60-second cutoff", () => {
  const now = new Date(100000);
  for (const [age, online] of [[null, false], [59999, true], [60000, false], [60001, false]]) {
    const lastHeartbeat = age === null ? null : new Date(now.getTime() - age);
    for (const mode of ["AVAILABLE", "MAINTENANCE", "DISABLED"]) {
      for (const sessions of [[], [{ id: "playing" }]]) {
        const row = computers.toComputerWithStatus({ mode, lastHeartbeat, sessions }, now);
        assert.equal(row.isOnline, online);
        const normal = !online ? "OFFLINE" : sessions.length ? "IN_USE" : "AVAILABLE";
        assert.equal(row.status, mode === "AVAILABLE" ? normal : mode);
      }
    }
  }
});

test("list, detail and dashboard agree when a session expires between requests", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 100000 });
  const station = { mode: "AVAILABLE", lastHeartbeat: new Date() };
  const expiry = new Date(101000);
  const read = ({ include }) => {
    const { where } = include.sessions;
    assert.equal(include.sessions.select.token, undefined);
    assert.equal(include.sessions.select.id, true);
    assert.equal(where.endedAt, null);
    return { ...station, sessions: expiry > where.expiresAt.gt ? [{ id: "playing" }] : [] };
  };
  prisma.computer = {
    findMany: query => [read(query)],
    findUnique: read,
    count: ({ where }) => {
      if (!where.lastHeartbeat) return 1; // unfiltered pagination total
      assert.equal(where.lastHeartbeat.gt.getTime(), Date.now() - 60000);
      if (!where.mode) return 1;
      assert.equal(where.mode, "AVAILABLE");
      assert.equal(where.sessions.none.endedAt, null);
      return expiry > where.sessions.none.expiresAt.gt ? 0 : 1;
    },
  };
  prisma.user = { count: () => 0, aggregate: () => ({ _sum: {} }) };
  prisma.session = { count: () => 0 };
  for (const expected of ["IN_USE", "AVAILABLE"]) {
    assert.equal((await computers.listComputers())[0].status, expected);
    assert.equal((await computers.getComputerById("sample")).status, expected);
    assert.equal((await admin.listComputers()).computers[0].status, expected);
    const summary = await admin.getDashboardSummary();
    assert.equal(summary.onlineComputers, 1);
    assert.equal(summary.availableComputers, expected === "AVAILABLE" ? 1 : 0);
    t.mock.timers.tick(1000);
  }
});

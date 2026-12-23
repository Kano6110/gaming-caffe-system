const test = require("node:test");
const assert = require("node:assert/strict");

test("maintenance shows the customer can finish until the session ends", async () => {
  const { stationStatus } = await import("../src/theme.js");
  const occupied = { status: "MAINTENANCE", currentSession: { id: "playing" } };
  assert.equal(stationStatus(occupied).label, "Maintenance after session");
  assert.equal(stationStatus({ ...occupied, currentSession: null }).label, "Maintenance");
  assert.equal(stationStatus({ ...occupied, status: "IN_USE" }).label, "In use");
});

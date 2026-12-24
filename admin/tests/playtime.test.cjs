const test = require("node:test");
const assert = require("node:assert/strict");

test("custom charges accept whole minutes from one minute through 24 hours", async () => {
  const { chargeMinutes } = await import("../src/utils/charge.js");
  for (const [hours, minutes, expected] of [
    ["", "1", 1], ["1", "05", 65], ["23", "59", 1439], ["24", "", 1440],
    ["24", "1", null], ["", "", null], ["0", "0", null], ["0", "60", null],
    ["-1", "5", null], ["1.5", "", null], ["1", "1e1", null],
  ]) assert.equal(chargeMinutes(hours, minutes), expected);
  for (let total = 1; total <= 1440; total++) {
    assert.equal(Math.round((total / 60) * 3600), total * 60);
  }
});

test("playtime labels and low-time counts agree at the boundaries", async () => {
  const { playtimeLevel } = await import("../src/theme.js");
  for (const [seconds, label, low] of [
    [601, "Normal", false],
    [600, "Warning", true],
    [301, "Warning", true],
    [300, "Critical", true],
    [0, "Critical", true],
    [null, "Unavailable", false],
    [undefined, "Unavailable", false],
  ]) {
    const level = playtimeLevel(seconds);
    assert.equal(level.label, label);
    assert.equal(level.low, low);
  }
});

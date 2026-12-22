const test = require("node:test");
const assert = require("node:assert/strict");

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

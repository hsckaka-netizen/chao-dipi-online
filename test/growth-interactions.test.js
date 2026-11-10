import test from "node:test";
import assert from "node:assert/strict";
import { achievementList, claimableAchievementIds, claimSequentially, gachaPullCost, gachaSummary, regionSlots } from "../public/growth-interactions.js";

test("pending rewards precede progress across categories and freshly claimed items stay in place", () => {
  const items = [
    { id: "late", category: "pve", completed: true, claimed: false, progress: 10, target: 10 },
    { id: "near", category: "pvp", completed: false, claimed: false, progress: 9, target: 10 },
    { id: "old", category: "pvp", completed: true, claimed: true, progress: 10, target: 10 }
  ];
  assert.deepEqual(achievementList(items).map((item) => item.id), ["late", "near", "old"]);
  items[0].claimed = true;
  const retained = new Set(["late"]);
  assert.deepEqual(achievementList(items, { filter: "claimable", retained }).map((item) => item.id), ["late"]);
  assert.deepEqual(achievementList(items, { filter: "claimable", category: "pvp", retained }), []);
  assert.deepEqual(claimableAchievementIds(items), []);
  assert.deepEqual(achievementList(items, { filter: "claimable" }), []);
});

test("batch claims remain sequential, deduplicate IDs and report partial failure for retry", async () => {
  const calls = []; let active = 0;
  const result = await claimSequentially(["a", "b", "a", "c"], async (id) => {
    assert.equal(active++, 0);
    calls.push(id);
    await Promise.resolve(); active--;
    if (id === "b") throw new Error("网络暂不可用");
  });
  assert.deepEqual(calls, ["a", "b", "c"]);
  assert.deepEqual(result.successful, ["a", "c"]);
  assert.deepEqual(result.failed, [{ id: "b", message: "网络暂不可用" }]);
});

test("confirmation waives only the free single; ten and hundred pulls retain their full price", () => {
  const state = { freePullAvailable: true, rules: { singlePullPrice: 300, tenPullPrice: 2700, hundredPullPrice: 27000 } };
  assert.equal(gachaPullCost(state, 1), 0);
  assert.equal(gachaPullCost(state, 10), 2700);
  assert.equal(gachaPullCost(state, 100), 27000);
  assert.equal(gachaPullCost({ ...state, freePullAvailable: false }, 1), 300);
  assert.equal(gachaPullCost(state, 50), null);
});

test("result summary separates material hits from the quantity of materials and new heroes", () => {
  const result = gachaSummary([
    { type: "materials", amount: 50 }, { type: "materials", amount: 50 },
    { type: "unit", unit: { type: "hero", rarity: "ssr" }, conversion: { type: "new" } },
    { type: "unit", unit: { type: "hero", rarity: "sr" }, conversion: { type: "fragments" } },
    { type: "unit", unit: { type: "minion" }, conversion: { type: "new" } }
  ]);
  assert.deepEqual(result, { total: 5, materials: 2, materialAmount: 100, ssr: 1, sr: 1, minions: 1, newUnits: 2 });
});

test("secondary slots use their own server state even if the main slot is empty", () => {
  const slots = regionSlots({ extraSlotUnlocked: true, extraOwnedUnit: { id: "sr" }, extraRatePerHour: 30, secondExtraSlotUnlocked: false });
  assert.equal(slots[0].unit, undefined);
  assert.equal(slots[1].unit.id, "sr");
  assert.equal(slots[1].rate, 30);
  assert.equal(slots[2].id, "extra2");
  assert.equal(slots[2].unlocked, false);
});

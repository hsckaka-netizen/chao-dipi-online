// Presentation helpers only. Ownership, charges and rewards remain server validated.
export function achievementList(items, { filter = "all", category = "", retained = new Set() } = {}) {
  return items.filter((item) => {
    if (category && item.category !== category) return false;
    if (filter === "claimable") return (item.completed && !item.claimed) || retained.has(item.id);
    if (filter === "unfinished") return !item.completed;
    if (filter === "completed") return item.claimed;
    return true;
  }).sort((left, right) => {
    const rank = (item) => retained.has(item.id) || (item.completed && !item.claimed) ? 0 : item.claimed ? 2 : 1;
    const ratio = (item) => item.target ? Math.min(1, (Number(item.progress) || 0) / item.target) : 0;
    return rank(left) - rank(right) || ratio(right) - ratio(left) || left.target - right.target;
  });
}

export function claimableAchievementIds(items, category = "") {
  return [...new Set(items.filter((item) => item.completed && !item.claimed && (!category || item.category === category)).map((item) => item.id))];
}

export async function claimSequentially(ids, claim) {
  const successful = [], failed = [];
  for (const id of new Set(ids)) {
    try {
      await claim(id);
      successful.push(id);
    } catch (error) {
      failed.push({ id, message: error?.message || "领取失败" });
    }
  }
  return { successful, failed };
}

export function gachaPullCost(state, count) {
  if (count === 1) return state?.freePullAvailable ? 0 : Number(state?.rules?.singlePullPrice ?? 300);
  if (count === 10) return Number(state?.rules?.tenPullPrice ?? 2700);
  if (count === 100) return Number(state?.rules?.hundredPullPrice ?? 27000);
  return null;
}

export function gachaSummary(results) {
  return results.reduce((sum, result) => {
    sum.total++;
    if (result.type === "materials") {
      sum.materials++;
      sum.materialAmount += Number(result.amount) || 0;
    } else {
      if (result.unit?.type === "hero") sum[result.unit.rarity === "ssr" ? "ssr" : "sr"]++;
      else sum.minions++;
      if (result.conversion?.type === "new") sum.newUnits++;
    }
    return sum;
  }, { total: 0, ssr: 0, sr: 0, minions: 0, materials: 0, materialAmount: 0, newUnits: 0 });
}

export function regionSlots(region) {
  return [
    { id: "primary", label: "主产出槽", unit: region.ownedUnit, rate: region.primaryRatePerHour, unlocked: true, level: 0 },
    { id: "extra", label: "附加英雄槽 · 50%效率", unit: region.extraOwnedUnit, rate: region.extraRatePerHour, unlocked: region.extraSlotUnlocked, level: 100 },
    { id: "extra2", label: "第二附加英雄槽 · 50%效率", unit: region.secondExtraOwnedUnit, rate: region.secondExtraRatePerHour, unlocked: region.secondExtraSlotUnlocked, level: 200 }
  ];
}

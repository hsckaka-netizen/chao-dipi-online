import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SSR_HERO_UNITS } from "../hero-home.js";

import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_TITLE_BY_ID,
  buildModeAchievementMetrics,
  buildHeroAchievementMetrics,
  buildAchievementState,
  calculateStreaks,
  fryActionCount,
  maximumLeadPlayCards
} from "../achievements.js";

test("career streaks track best winning and losing runs independently", () => {
  assert.deepEqual(calculateStreaks([true, true, null, false, false, false, true, true, true, false]), {
    maxWinStreak: 3,
    maxLossStreak: 3
  });
});

test("achievement catalogue has separate long-term PVP, PVE, and hero growth goals", () => {
  assert.equal(ACHIEVEMENTS.length, 354);
  assert.deepEqual(ACHIEVEMENT_CATEGORIES.map((category) => category.id), [
    "pvp-career", "pvp-performance", "pvp-special", "pvp-collection",
    "pve-career", "pve-performance", "pve-special", "pve-collection", "hero-growth", "home-growth", "hero-mastery"
  ]);
  assert.deepEqual(
    new Set(ACHIEVEMENTS.map((item) => item.category)),
    new Set(ACHIEVEMENT_CATEGORIES.map((category) => category.id))
  );
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pvpGamesPlayed" && item.target === 2000));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pveGamesPlayed" && item.target === 2000));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pvpMaxWinStreak" && item.target === 10));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pveMaxWinStreak" && item.target === 20));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pvpMaxLossStreak" && item.target === 10));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pveBankerGames" && item.target === 500));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pvpTotalTrickScore" && item.target === 50000));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pveTotalFryActions" && item.target === 500));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pvpMaxLeadPlayCards" && item.target === 21));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pveMaxDraggedRedFives" && item.target === 5));
  assert.ok(ACHIEVEMENTS.every((item) => item.metric.startsWith("pvp") || item.metric.startsWith("pve") || item.metric.startsWith("hero")));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "heroTotalPulls" && item.target === 50000));
  assert.ok(!ACHIEVEMENTS.some((item) => item.metric === "heroTenPullCount"));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "heroFiveStarHeroes" && item.target === 9));
  assert.ok(ACHIEVEMENTS.some((item) => item.metric === "pvpMaxTrickScore" && item.target === 300));
  assert.ok(ACHIEVEMENT_TITLE_BY_ID.size >= 50);
  assert.equal(new Set(ACHIEVEMENTS.map((item) => item.id)).size, ACHIEVEMENTS.length);
  assert.equal(
    new Set(ACHIEVEMENTS.filter((item) => item.title).map((item) => item.title.id)).size,
    ACHIEVEMENTS.filter((item) => item.title).length
  );
});

test("completed rewards remain claimable and only claimed titles can be equipped", () => {
  const beforeClaim = buildAchievementState({ pvpGamesPlayed: 1 }, [], "pvp-rookie");
  assert.equal(beforeClaim.claimableCount, 1);
  assert.equal(beforeClaim.equippedTitleId, "");

  const afterClaim = buildAchievementState(
    { pvpGamesPlayed: 1 },
    [{ achievementId: "pvp-games-1", claimedAt: "2026-09-10T00:00:00.000Z" }],
    "pvp-rookie"
  );
  assert.equal(afterClaim.claimedCount, 1);
  assert.equal(afterClaim.equippedTitleId, "pvp-rookie");
  assert.equal(afterClaim.equippedTitle.name, "牌桌新秀");
});

test("campaign champion title is equipable only with a server-awarded entitlement and does not count as an achievement", () => {
  const titleId = "war-effort-s4-commander";
  const before = buildAchievementState({}, [], titleId);
  assert.equal(before.equippedTitleId, "");
  const after = buildAchievementState({}, [], titleId, [titleId]);
  assert.equal(after.equippedTitleId, titleId);
  assert.equal(after.equippedTitle.name, "破军统帅");
  assert.equal(after.equippedTitle.rarity, "legendary");
  assert.equal(after.ownedTitles.length, 1);
  assert.equal(after.totalCount, before.totalCount);
  assert.equal(after.claimedCount, 0);
  assert.equal(after.claimableCount, before.claimableCount);
  assert.equal(buildAchievementState({}, [], "pvp-rookie", ["pvp-rookie"]).equippedTitleId, "");
});

test("special achievements count only actual lead cards and successful fry actions", () => {
  const trickHistory = [
    {
      leaderId: "self",
      plays: [
        { playerId: "self", cards: Array.from({ length: 21 }, (_, index) => `lead-${index}`) },
        { playerId: "other", cards: Array.from({ length: 21 }, (_, index) => `follow-${index}`) }
      ]
    },
    {
      leaderId: "other",
      plays: [
        { playerId: "other", cards: Array.from({ length: 25 }, (_, index) => `lead-other-${index}`) },
        { playerId: "self", cards: Array.from({ length: 25 }, (_, index) => `follow-self-${index}`) }
      ]
    },
    {
      leaderId: "self",
      plays: [{
        playerId: "self",
        cards: ["failed-component-1", "failed-component-2", "failed-component-3"],
        throw: { result: "failed", attempt: Array.from({ length: 30 }, (_, index) => `attempt-${index}`) }
      }]
    }
  ];
  assert.equal(maximumLeadPlayCards(trickHistory, "self"), 21);
  assert.equal(maximumLeadPlayCards(trickHistory.slice(1), "self"), 3);
  assert.equal(fryActionCount({ fry: { history: [
    { playerId: "self" }, { playerId: "other" }, { playerId: "self" }
  ] } }, "self"), 2);
});

test("PVP and PVE achievement metrics are calculated independently", () => {
  const games = [
    {
      game_id: "pvp-1", game_mode: "pvp", room_player_id: "self", won: true, role: "庄家",
      bottom_win: true, enemy_red_fives: 2, dragged_red_fives: 0, trick_score: 0,
      trick_history: [{ leaderId: "self", plays: [{ playerId: "self", cards: Array(21).fill("card") }] }],
      setup_data: { fry: { history: Array(5).fill({ playerId: "self" }) } }
    },
    {
      game_id: "pvp-2", game_mode: "pvp", room_player_id: "self", won: false, role: "闲家",
      bottom_win: false, enemy_red_fives: 5, dragged_red_fives: 5, trick_score: 20,
      trick_history: [], setup_data: {}
    },
    {
      game_id: "pve-1", game_mode: "pve", room_player_id: "self", won: true, role: "庄家",
      bottom_win: false, enemy_red_fives: 1, dragged_red_fives: 2, trick_score: 10,
      trick_history: [], setup_data: {}
    }
  ];
  const tags = [
    { game_id: "pvp-1", game_mode: "pvp", tag_code: "mvp" },
    { game_id: "pvp-1", game_mode: "pvp", tag_code: "support" },
    { game_id: "pvp-2", game_mode: "pvp", tag_code: "mvp" },
    { game_id: "pve-1", game_mode: "pve", tag_code: "support" }
  ];
  assert.deepEqual(buildModeAchievementMetrics(games, tags, "pvp"), {
    pvpGamesPlayed: 2,
    pvpWins: 1,
    pvpMaxWinStreak: 1,
    pvpMaxLossStreak: 1,
    pvpBankerGames: 1,
    pvpBottomWins: 1,
    pvpTotalTrickScore: 20,
    pvpMaxTrickScore: 20,
    pvpTotalEnemyRedFives: 7,
    pvpMaxEnemyRedFives: 5,
    pvpMaxDraggedRedFives: 5,
    pvpMvpCount: 2,
    pvpSupportCount: 1,
    pvpEvaluationTitleCount: 3,
    pvpDistinctEvaluationTitles: 2,
    pvpMaxEvaluationTitlesInGame: 2,
    pvpMaxLeadPlayCards: 21,
    pvpMaxFryActions: 5,
    pvpTotalFryActions: 5,
    pvpZeroTrickScoreWins: 1
  });
  const pve = buildModeAchievementMetrics(games, tags, "pve");
  assert.equal(pve.pveGamesPlayed, 1);
  assert.equal(pve.pveWins, 1);
  assert.equal(pve.pveMaxTrickScore, 10);
  assert.equal(pve.pveTotalEnemyRedFives, 1);
  assert.equal(pve.pveMvpCount, 0);
  assert.equal(pve.pveSupportCount, 1);
});

test("achievement claims and title equipment are server-authoritative and idempotent", async () => {
  const [migration, historySource, serverSource, appSource] = await Promise.all([
    readFile(new URL("../db/migrations/034_energy_and_achievements.sql", import.meta.url), "utf8"),
    readFile(new URL("../game-history.js", import.meta.url), "utf8"),
    readFile(new URL("../server.js", import.meta.url), "utf8"),
    readFile(new URL("../public/app.js", import.meta.url), "utf8")
  ]);
  assert.match(migration, /PRIMARY KEY \(account_id, achievement_id\)/);
  assert.match(migration, /equipped_title varchar\(48\)/);
  assert.match(historySource, /pg_advisory_xact_lock/);
  assert.match(historySource, /'achievement'/);
  assert.match(historySource, /只能装备已经领取的称号/);
  assert.match(historySource, /game\.game_mode <> 'pve' OR player\.pve_energy_eligible/);
  assert.match(historySource, /game\.trick_history/);
  assert.match(historySource, /player\.dragged_red_fives/);
  assert.match(serverSource, /pathParts\[1\] === "achievements"/);
  assert.match(appSource, /data-action="claim-achievement"/);
  assert.match(appSource, /data-action="equip-title"/);
  assert.match(appSource, /data-action="filter-achievements"/);
});

test('hero mastery uses the frozen hero per winning eligible game and excludes hired, AI, invalid modes and losses', () => {
  const win = { won: true, game_mode: 'pvp', battle_hero_snapshot: { heroId: 'shen-lafang' } };
  const games = [win, { ...win, game_mode: 'pve', pve_energy_eligible: true },
    { ...win, won: false }, { ...win, is_ai: true },
    { ...win, game_mode: 'pve', pve_energy_eligible: false },
    { ...win, game_mode: 'practice' },
    { ...win, battle_hero_snapshot: { heroId: 'shen-lafang', hired: true } },
    { ...win, battle_hero_snapshot: { heroId: 'shen-lafang', owned: false } },
    { ...win, battle_hero_snapshot: { heroId: 'unknown' } },
    { ...win, battle_hero_snapshot: null },
    { ...win, battle_hero_snapshot: { heroId: 'xiaoxu' } }];
  const metrics = buildHeroAchievementMetrics(games);
  assert.equal(metrics['heroWins:shen-lafang'], 2);
  assert.equal(metrics['heroWins:xiaoxu'], 1);
  assert.equal(metrics['heroWins:unknown'], undefined);
  const achievements = buildAchievementState({ 'heroWins:shen-lafang': 100 });
  assert.equal(achievements.achievements.filter((a) => a.category === 'hero-mastery' && a.completed).length, 2);
  assert.equal(achievements.ownedTitles.length, 0);
});

test('collection and growth metrics use actual heroes and unlocked production slots, and durable claimed counts', () => {
  const metrics = buildHeroAchievementMetrics([], [
    { unit_id: 'shen-lafang', stars: 5 }, { unit_id: 'xiaoxu', stars: 4 },
    { unit_id: 'brick-minion', stars: 5 }, { unit_id: 'unknown', stars: 5 }
  ], [
    { level: 99, unit_id: 'one', extra_unit_id: 'locked', second_extra_unit_id: 'locked' },
    { level: 100, unit_id: 'two', extra_unit_id: 'three', second_extra_unit_id: 'locked' },
    { level: 200, unit_id: 'four', extra_unit_id: 'five', second_extra_unit_id: 'six' }
  ], { advancement_claims: '4', tasks_collected: '500', daily_bonus_claims: '30', point_exchanges: '5' });
  assert.equal(metrics.heroUniqueHeroes, 2);
  assert.equal(metrics.heroFiveStarHeroes, 1);
  assert.equal(metrics.heroUniqueSsrs, 1);
  assert.equal(metrics.heroRegionsLevel100, 2);
  assert.equal(metrics.heroRegionsLevel200, 1);
  assert.equal(metrics.heroFilledHomeSlots, 6);
  assert.equal(metrics.heroAdvancementClaims, 4);
  assert.equal(metrics.heroTasksCollected, 500);
  assert.equal(metrics.heroDailyBonusClaims, 30);
  assert.equal(metrics.heroPointExchanges, 5);
});

test('legacy nine-hero claims and titles survive expanded milestones with fixed targets', () => {
  const claims = [{ achievementId: 'hero-unique-9' }, { achievementId: 'hero-five-star-9' }];
  const state = buildAchievementState({ heroUniqueHeroes: 9, heroFiveStarHeroes: 9 }, claims, 'hero-full-roster');
  assert.equal(state.claimedCount, 2);
  assert.equal(state.equippedTitleId, 'hero-full-roster');
  assert.equal(state.achievements.find((a) => a.id === 'hero-unique-9').target, 9);
  assert.equal(state.achievements.find((a) => a.id === 'hero-roster-20').completed, false);
  assert.equal(state.achievements.find((a) => a.id === 'hero-stars-20').target, 20);
  assert.equal(state.achievements.find((a) => a.id === 'hero-ssr-roster-14').target, 14);
  assert.ok(ACHIEVEMENTS.every((a) => a.id.length <= 80 && (!a.title || a.title.id.length <= 48)));
});

test('SSR pull milestones use cumulative drawn copies and preserve existing claims and titles', () => {
  const goals = ACHIEVEMENTS.filter((a) => a.metric === 'heroPremiumPulls');
  assert.deepEqual(goals.map((a) => a.target), [1, 5, 10, 20, 50, 100, 200, 500, 1000]);
  for (const target of [10, 100, 200, 500, 1000]) {
    const id = `hero-premium-pulls-${target}`;
    const before = buildAchievementState({ heroPremiumPulls: target - 1, heroUniqueSsrs: 14, heroPointExchanges: 1000 });
    assert.equal(before.achievements.find((a) => a.id === id).completed, false);
    const atTarget = buildAchievementState({ heroPremiumPulls: target });
    assert.equal(atTarget.achievements.find((a) => a.id === id).completed, true);
  }
  const state = buildAchievementState({ heroPremiumPulls: 100 }, [
    { achievementId: 'hero-premium-pulls-50', claimedAt: '2026-11-01T00:00:00.000Z' }
  ], 'hero-premium-master');
  assert.equal(state.equippedTitle.name, '群星之主');
  assert.equal(state.achievements.find((a) => a.id === 'hero-premium-pulls-50').rewardDiamonds, 2500);
  assert.equal(state.achievements.find((a) => a.id === 'hero-premium-pulls-100').claimed, false);
});

test('every SSR has separate star milestones derived from current ownership with manual title claims', () => {
  assert.equal(SSR_HERO_UNITS.length, 14);
  for (const hero of SSR_HERO_UNITS) {
    const goals = ACHIEVEMENTS.filter((a) => a.metric === `heroStars:${hero.id}`);
    assert.deepEqual(goals.map((a) => a.target), [2, 3, 4, 5]);
    for (let stars = 1; stars <= 5; stars += 1) {
      const state = buildAchievementState(buildHeroAchievementMetrics([], [{ unit_id: hero.id, stars: String(stars) }]));
      const starGoals = state.achievements.filter((a) => a.metric === `heroStars:${hero.id}`);
      assert.equal(starGoals.filter((a) => a.completed).length, stars - 1);
      assert.ok(starGoals.every((a) => !a.claimed));
      assert.ok(state.achievements.filter((a) => a.metric.startsWith('heroStars:') && a.metric !== `heroStars:${hero.id}`).every((a) => !a.completed));
      assert.equal(state.ownedTitles.length, 0);
    }
    const metrics = buildHeroAchievementMetrics([], [{ unit_id: hero.id, stars: 5 }]);
    const titleId = `hero-five-star-${hero.id}`;
    assert.equal(buildAchievementState(metrics, [], titleId).equippedTitleId, '');
    const claimed = buildAchievementState(metrics, [{ achievementId: `hero-stars-${hero.id}-5` }], titleId);
    assert.equal(claimed.equippedTitle.name, `${hero.name} · 五星`);
  }
});

test('SSR cultivation excludes SR namesakes, minions, unknown units and historical hired heroes', () => {
  const metrics = buildHeroAchievementMetrics([
    { won: true, game_mode: 'pvp', battle_hero_snapshot: { heroId: 'shen-gelu', stars: 5, hired: true } }
  ], [
    { unit_id: 'gelu', stars: 5 }, { unit_id: 'brick-worker', stars: 5 },
    { unit_id: 'unknown', stars: 5 }, { unit_id: 'shen-lafang', stars: 4 }
  ]);
  assert.equal(metrics['heroStars:shen-gelu'], undefined);
  assert.equal(metrics['heroStars:gelu'], undefined);
  assert.equal(metrics['heroStars:brick-worker'], undefined);
  assert.equal(metrics['heroStars:unknown'], undefined);
  assert.equal(metrics.heroFiveStarSsrs, 0);
  const empty = buildAchievementState(buildHeroAchievementMetrics());
  assert.equal(empty.claimableCount, 0);
  const allMaxed = buildAchievementState(buildHeroAchievementMetrics([], SSR_HERO_UNITS.map((hero) => ({ unit_id: hero.id, stars: 5 }))));
  assert.equal(allMaxed.achievements.filter((a) => a.metric === 'heroFiveStarSsrs' && a.completed).length, 5);
});

test('home level milestones require enough regions at the threshold and keep existing rewards', () => {
  for (const [level, targets] of [[20, [1, 3]], [50, [1, 3]], [100, [1, 2, 3]], [150, [1, 3]], [200, [1, 2, 3]]]) {
    assert.deepEqual(ACHIEVEMENTS.filter((a) => a.metric === `heroRegionsLevel${level}`).map((a) => a.target), targets);
    for (const target of targets) {
      const id = `home-level-${level}-${target}`;
      const regions = Array.from({ length: 3 }, (_, index) => ({ level: index < target - 1 ? level : level - 1 }));
      const before = buildAchievementState(buildHeroAchievementMetrics([], [], regions));
      assert.equal(before.achievements.find((a) => a.id === id).completed, false);
      regions[target - 1].level = String(level);
      const after = buildAchievementState(buildHeroAchievementMetrics([], [], regions));
      assert.equal(after.achievements.find((a) => a.id === id).completed, true);
    }
  }
  const state = buildAchievementState({ heroRegionsLevel200: 3 }, [{ achievementId: 'home-level-200-3' }], 'home-master-builder');
  assert.equal(state.equippedTitle.name, '家园大管家');
  assert.equal(state.achievements.find((a) => a.id === 'home-level-200-3').rewardDiamonds, 5000);
});

test('new home goals use unlocked slots and claimed dispatch and daily bonuses', () => {
  const metrics = buildHeroAchievementMetrics([], [], [
    { level: 99, unit_id: 'main', extra_unit_id: 'locked', second_extra_unit_id: 'locked' },
    { level: 100, unit_id: 'main', extra_unit_id: 'extra', second_extra_unit_id: 'locked' },
    { level: 200, unit_id: 'main', extra_unit_id: 'extra', second_extra_unit_id: 'second' }
  ], { tasks_collected: '1000', daily_bonus_claims: '200' });
  const state = buildAchievementState(metrics);
  const completed = (id) => state.achievements.find((a) => a.id === id).completed;
  assert.equal(completed('home-filled-slots-3'), true);
  assert.equal(completed('home-filled-slots-6'), true);
  assert.equal(completed('home-filled-slots-9'), false);
  assert.equal(completed('hero-tasks-collected-1000'), true);
  assert.equal(completed('hero-tasks-collected-2000'), false);
  assert.equal(completed('hero-daily-bonus-200'), true);
  assert.equal(completed('hero-daily-bonus-365'), false);
  const next = buildAchievementState(buildHeroAchievementMetrics([], [], [], { tasks_collected: '2000', daily_bonus_claims: '365' }));
  assert.equal(next.achievements.find((a) => a.id === 'hero-tasks-collected-2000').completed, true);
  assert.equal(next.achievements.find((a) => a.id === 'hero-daily-bonus-365').completed, true);
});

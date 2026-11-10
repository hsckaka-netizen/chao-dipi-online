import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  boardHeroSkillState,
  calculateHeroSkillReward,
  cardRankNumber,
  createBattleHeroSnapshot,
  createHeroTaskDefinition,
  createHeroTaskRequirements,
  drawHeroGachaResult,
  drawHomeUnit,
  freeHeroPullState,
  heroGachaCharge,
  HERO_HOME_RULES,
  homeRegionMaxHours,
  HOME_UNIT_BY_ID,
  missingDailyHeroTaskSlots,
  previewHomeRegion,
  regionUpgradeCost,
  selectHeroTaskUnits,
  starUpgradeCost,
  unitProductionRate
} from "../hero-home.js";

test("home production uses star rates, keeps fractions, and stops at six hours", () => {
  const preview = previewHomeRegion({
    regionId: "boka",
    unitId: "jiang-zha",
    stars: 2,
    productionValue: 0.25,
    productionSeconds: 5 * 3600,
    settledAt: "2026-08-14T00:00:00.000Z"
  }, "2026-08-14T03:00:00.000Z");

  assert.equal(unitProductionRate("jiang-zha", 2), 22);
  assert.equal(preview.productionHours, 6);
  assert.equal(preview.productionValue, 22.25);
  assert.equal(preview.collectableDiamonds, 22);
  assert.equal(preview.fractionalValue, 0.25);
  assert.equal(preview.isFull, true);
});

test("minions keep their upgrade curve while heroes use the new star costs", () => {
  assert.equal(unitProductionRate("trainee", 4), 14);
  assert.equal(starUpgradeCost("trainee", 1), 10);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((stars) => starUpgradeCost("xiaoxu", stars)),
    [40, 80, 120, 200, null]
  );
});

test("first-pull guarantee selection can prefer an unowned hero", () => {
  const drawn = drawHomeUnit({
    forceHero: true,
    preferredUnownedHeroIds: ["watanabe-mayu"],
    randomFloat: () => 0
  });
  assert.equal(drawn.id, "watanabe-mayu");
});

test("free single pull refreshes at 06:00 Beijing time every day", () => {
  assert.deepEqual(freeHeroPullState(null, "2026-08-14T00:00:00.000Z"), {
    available: true,
    nextFreePullAt: "2026-08-14T22:00:00.000Z"
  });
  assert.deepEqual(
    freeHeroPullState("2026-08-14T10:00:00.000Z", "2026-08-14T21:59:59.000Z"),
    { available: false, nextFreePullAt: "2026-08-14T22:00:00.000Z" }
  );
  assert.deepEqual(
    freeHeroPullState("2026-08-14T10:00:00.000Z", "2026-08-14T22:00:00.000Z"),
    { available: true, nextFreePullAt: "2026-08-15T22:00:00.000Z" }
  );
  assert.deepEqual(
    freeHeroPullState("2026-08-14T22:00:00.000Z", "2026-08-14T22:00:00.000Z"),
    { available: false, nextFreePullAt: "2026-08-15T22:00:00.000Z" }
  );
});

test("free pull applies only to a single draw and multi pulls cost 10 percent less", () => {
  assert.deepEqual(heroGachaCharge(1, true), { price: 0, freePullUsed: true });
  assert.deepEqual(heroGachaCharge(1, false), { price: 300, freePullUsed: false });
  assert.deepEqual(heroGachaCharge(10, true), { price: 2700, freePullUsed: false });
  assert.deepEqual(heroGachaCharge(100, true), { price: 27000, freePullUsed: false });
  assert.deepEqual(heroGachaCharge(100, false), { price: 27000, freePullUsed: false });
  for (const count of [0, 2, 99, 101, 100.5, NaN]) assert.equal(heroGachaCharge(count), null);
});

test("gacha draws building materials as an independent pool result", () => {
  const ssr = drawHeroGachaResult({ randomFloat: () => 0 });
  const sr = drawHeroGachaResult({ randomFloat: () => 0.05 });
  const materials = drawHeroGachaResult({ randomFloat: () => 0.2 });
  const minion = drawHeroGachaResult({ randomFloat: () => 0.5 });
  assert.equal(ssr.type, "unit");
  assert.equal(ssr.unit.rarity, "ssr");
  assert.equal(sr.type, "unit");
  assert.equal(sr.unit.rarity, "sr");
  assert.deepEqual(materials, { type: "materials", amount: 50 });
  assert.equal(minion.type, "unit");
  assert.equal(minion.unit.rarity, "minion");
  assert.equal(
    HERO_HOME_RULES.materialChance + HERO_HOME_RULES.minionChance
      + HERO_HOME_RULES.srChance + HERO_HOME_RULES.ssrChance,
    1
  );
});

test("gacha persistence credits materials only when the material result is drawn", async () => {
  const historySource = await readFile(
    fileURLToPath(new URL("../game-history.js", import.meta.url)),
    "utf8"
  );
  assert.match(historySource, /if \(draw\.type === "materials"\)/);
  assert.match(historySource, /buildingMaterialsAwarded \+= draw\.amount/);
  assert.doesNotMatch(historySource, /pullCount \* HERO_HOME_RULES\.buildingMaterialsPerPull/);
});

test("boka roster uses jiang zha and deng huang with the supplied card identities", () => {
  const jiangZha = createBattleHeroSnapshot("jiang-zha", 3);
  const dengHuang = createBattleHeroSnapshot("deng-huang", 2);
  assert.equal(jiangZha.name, "蒋渣");
  assert.equal(jiangZha.skillName, "渣代思维");
  assert.match(jiangZha.skillDescription, /狗腿/);
  assert.equal(jiangZha.cardImage, "/assets/heroes/jiang-zha-card-v2.png");
  assert.equal(dengHuang.name, "灯皇");
  assert.equal(dengHuang.skillName, "倒买倒卖");
  assert.equal(dengHuang.cardImage, "/assets/heroes/deng-huang-card-v2.png");
  assert.equal(createBattleHeroSnapshot("zhao-yun", 1), null);
  assert.equal(createBattleHeroSnapshot("lin-chong", 1), null);
});

test("Doudou belongs to the Brick Zone and uses his SSR card artwork", () => {
  assert.equal(HOME_UNIT_BY_ID.get("jie-doudou")?.regionId, "brick");
  const doudou = createBattleHeroSnapshot("jie-doudou", 1);
  assert.equal(doudou.cardImage, "/assets/heroes/jie-doudou-card-v2.png");
});

test("Haohao belongs to the Boka Zone", () => {
  assert.equal(HOME_UNIT_BY_ID.get("shen-haohao")?.regionId, "boka");
});

test("Ranchen is a Stage SSR and winning investment pays by frozen stars", () => {
  assert.equal(HOME_UNIT_BY_ID.get("jie-ranchen")?.regionId, "stage");
  const expected = [210, 230, 260, 300, 350];
  expected.forEach((amount, index) => {
    const snapshot = createBattleHeroSnapshot("jie-ranchen", index + 1);
    assert.equal(snapshot.cardImage, "/assets/heroes/jie-ranchen-card-v2.png");
    assert.equal(snapshot.paidSkill, undefined);
    const reward = calculateHeroSkillReward({
      snapshot,
      playerId: "ranchen",
      playerResult: { baseGameScore: 1 },
      boardHeroUses: [{ playerId: "ranchen", heroId: "jie-ranchen", effect: { investment: 100 } }]
    });
    assert.equal(reward.amount, amount);
    assert.equal(reward.exemptFromIdleRate, true);
  });
  for (const baseGameScore of [0, -1]) {
    const reward = calculateHeroSkillReward({
      snapshot: createBattleHeroSnapshot("jie-ranchen", 5),
      playerId: "ranchen",
      playerResult: { baseGameScore },
      boardHeroUses: [{ playerId: "ranchen", heroId: "jie-ranchen", effect: { investment: 300 } }]
    });
    assert.equal(reward.amount, 0);
  }
});

test("all hero skill descriptions expose concrete per-star diamond values", () => {
  const expectedValues = {
    "jiang-zha": "150/185/220/255/290",
    "deng-huang": "120/150/180/210/240",
    xiaoxu: "7/9/11/12/14",
    gelu: "100/90/80/70/60",
    "maeda-atsuko": "185/230/280/325/370",
    "watanabe-mayu": "55/70/85/100/115",
    "shen-biesan": "5/7/9/12/15",
    "shen-haohao": "10/15/20/25/40",
    "shen-gelu": "15/20/25/30/40",
    "shen-jiangwen": "10/12/15/20/25",
    "yokoyama-yui": "15/20/25/30/40",
    "jie-doudou": "10/15/20/25/35",
    "jie-ranchen": "2.1/2.3/2.6/3/3.5"
  };
  Object.entries(expectedValues).forEach(([unitId, values]) => {
    const description = HOME_UNIT_BY_ID.get(unitId)?.skillDescription || "";
    assert.match(description, new RegExp(values.replaceAll("/", "\\/")));
    assert.match(description, /钻石/);
  });
});

test("Doudou and Haohao rewards use frozen hand, bottom, activation, and dragged-five facts", () => {
  assert.deepEqual(["A", "2", "10", "J", "Q", "K"].map((rank) => cardRankNumber({ rank })), [1, 2, 10, 11, 12, 13]);
  const doudou = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("jie-doudou", 5),
    playerId: "doudou",
    playerResult: { baseGameScore: 2 },
    doudouNumber: 13,
    doudouMatchingCards: 3,
    doudouBottomMatches: true,
    shenJiangwenUseCount: 2
  });
  assert.equal(doudou.amount, 165);
  assert.equal(doudou.scoreBonus, 3.5);
  const haohao = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("shen-haohao", 4),
    playerId: "haohao",
    playerResult: { baseGameScore: -2 },
    haohaoDraggedTeammateFives: 2,
    haohaoDraggedTeammateFivePenalty: 4,
    haohaoUndraggedTeammates: 3
  });
  assert.equal(haohao.amount, 75);
  assert.equal(haohao.scoreBonus, 4);
});

test("home UI renders full hero cards and a large skill preview", async () => {
  const appSource = await readFile(
    fileURLToPath(new URL("../public/app.js", import.meta.url)),
    "utf8"
  );
  const styleSource = await readFile(
    fileURLToPath(new URL("../public/styles.css", import.meta.url)),
    "utf8"
  );
  assert.match(appSource, /data-action="open-hero-card-preview"/);
  assert.match(appSource, /aria-label="查看\$\{escapeHtml\(placed\.name\)\}完整卡面"/);
  assert.match(appSource, /hero-card-preview-skill/);
  assert.match(appSource, /rules\.srProduction/);
  assert.match(appSource, /rules\.ssrProduction/);
  assert.match(appSource, /rules\.minionProduction/);
  assert.match(appSource, /region\.productionMultiplier/);
  assert.match(appSource, /formatHeroProductionNumber\(region\.ratePerHour\)/);
  assert.match(appSource, /formatHeroProductionNumber\(slot\.rate\)/);
  const interactionSource = await readFile(fileURLToPath(new URL("../public/growth-interactions.js", import.meta.url)), "utf8");
  assert.match(interactionSource, /附加英雄槽 · 50%效率/);
  assert.match(interactionSource, /unlocked: region\.extraSlotUnlocked, level: 100/);
  assert.doesNotMatch(appSource, /100级附加英雄栏位（不产出）/);
  assert.doesNotMatch(appSource, /SR每小时24\/32\/40\/48\/56/);
  assert.doesNotMatch(appSource, /区域每级再增加1%/);
  assert.match(styleSource, /\.home-hero-card-art[\s\S]*aspect-ratio:\s*707\s*\/\s*1000/);
  assert.match(styleSource, /\.hero-card-preview-modal/);
});

test("gacha and table UI expose the daily refresh, discount, stable hero art, and skill dialog", async () => {
  const appSource = await readFile(
    fileURLToPath(new URL("../public/app.js", import.meta.url)),
    "utf8"
  );
  const styleSource = await readFile(
    fileURLToPath(new URL("../public/styles.css", import.meta.url)),
    "utf8"
  );
  assert.match(appSource, /data-hero-free-pull-countdown/);
  assert.match(appSource, /北京时间\s*06:00\s*更新/);
  assert.match(appSource, /十连 · \$\{prices\.ten\}💎/);
  assert.match(appSource, /十连、百连固定9折/);
  assert.match(appSource, /data-action="open-battle-hero-preview"/);
  assert.match(appSource, /data-persistent-hero-image/);
  assert.match(appSource, /app\.replaceChildren\(nextShell\.content\)/);
  assert.match(appSource, /snapshot\.skillDescription/);
  assert.match(appSource, /result\.type === "materials"/);
  assert.match(styleSource, /\.battle-hero-mark:hover/);
  assert.match(styleSource, /\.gacha-free-pull-status time/);
  assert.match(styleSource, /\.gacha-result-card\.materials/);
});

test("hero artwork uses compact WebP variants and mobile preview remains a read-only action", async () => {
  const [appSource, styleSource] = await Promise.all([
    readFile(fileURLToPath(new URL("../public/app.js", import.meta.url)), "utf8"),
    readFile(fileURLToPath(new URL("../public/styles.css", import.meta.url)), "utf8")
  ]);
  const heroDirectory = fileURLToPath(new URL("../public/assets/heroes/", import.meta.url));
  const cardImages = [...HOME_UNIT_BY_ID.values()].map((unit) => unit.cardImage).filter(Boolean);
  let thumbBytes = 0;
  let mediumBytes = 0;
  let fullBytes = 0;
  for (const cardImage of cardImages) {
    const stem = cardImage.split("/").at(-1).replace(/\.png$/, "");
    const [thumb, medium, full] = await Promise.all([
      stat(`${heroDirectory}${stem}-thumb.webp`),
      stat(`${heroDirectory}${stem}-medium.webp`),
      stat(`${heroDirectory}${stem}.webp`)
    ]);
    thumbBytes += thumb.size;
    mediumBytes += medium.size;
    fullBytes += full.size;
    assert.ok(thumb.size < 20_000, `${stem} 缩略图应小于 20 KB`);
    assert.ok(medium.size < 250_000, `${stem} 中等图应小于 250 KB`);
    assert.ok(full.size < 700_000, `${stem} 完整图应小于 700 KB`);
  }
  assert.ok(thumbBytes < cardImages.length * 6_667, "英雄缩略图平均大小应小于6.7KB");
  assert.ok(mediumBytes < cardImages.length * 166_667);
  assert.ok(fullBytes < cardImages.length * 500_000);
  assert.match(appSource, /size === "thumb" \? "-thumb\.webp"/);
  assert.match(appSource, /heroCardArtwork\(snapshot, "battle-hero-art", imageKey, "thumb"\)/);
  assert.match(appSource, /heroCardArtwork\(unit, "hero-catalog-card-art", "", "medium"\)/);
  const spectatorGuard = appSource.slice(appSource.indexOf("if (isSpectating() && !new Set(["), appSource.indexOf("if (isRapidMutatingAction(action))"));
  assert.match(spectatorGuard, /"open-battle-hero-preview"/);
  assert.match(styleSource, /@media \(pointer: coarse\)[\s\S]*\.battle-hero-mark[\s\S]*min-height:\s*36px/);
});

test("mobile table reserves two played-card rows without horizontal scrolling", async () => {
  const [appSource, styleSource] = await Promise.all([
    readFile(fileURLToPath(new URL("../public/app.js", import.meta.url)), "utf8"),
    readFile(fileURLToPath(new URL("../public/styles.css", import.meta.url)), "utf8")
  ]);
  assert.match(appSource, /class="seat-play \$\{playContent \? "has-play" : "empty-play"\}/);
  assert.match(styleSource, /\.trick:not\(\.setup-table\) \.trick-grid\.table-circle \.trick-seat \.seat-play\s*\{\s*min-height:\s*100px/);
  assert.match(styleSource, /\.trick:not\(\.setup-table\) \.trick-grid\.table-circle \.trick-seat:not\(\.viewer-seat\)\s*\{[\s\S]*grid-template-columns:\s*88px minmax\(0, 1fr\)/);
  assert.match(styleSource, /grid-template-areas:[\s\S]*"player-avatar"[\s\S]*"player-summary"[\s\S]*"player-meta"/);
  assert.match(styleSource, /\.trick-grid\.table-circle \.trick-seat \.seat-play \.mini-cards\s*\{[\s\S]*min-height:\s*100px[\s\S]*flex-wrap:\s*wrap/);
});

test("room entry defers auxiliary statistics and rate-limits full state recovery", async () => {
  const appSource = await readFile(fileURLToPath(new URL("../public/app.js", import.meta.url)), "utf8");
  const renderRoomSource = appSource.slice(appSource.indexOf("function renderRoom()"), appSource.indexOf("function bidText("));
  assert.doesNotMatch(renderRoomSource, /ensurePlayerStatistics\(\)/);
  assert.match(renderRoomSource, /state\.gameItems\?\.canUse\) ensureShopState\(\)/);
  assert.match(appSource, /api\(`\/api\/history\/statistics\?seasonId=all&gameMode=/);
  assert.match(appSource, /function waitForStateVersion\(version, timeoutMs = 4000\)/);
  assert.match(appSource, /eventAge > 18_000/);
  assert.match(appSource, /stateSyncAge > 15_000/);
});

test("daily task UI exposes compact hero cards, relaxed conditions, and one-click dispatch", async () => {
  const [appSource, styleSource] = await Promise.all([
    readFile(fileURLToPath(new URL("../public/app.js", import.meta.url)), "utf8"),
    readFile(fileURLToPath(new URL("../public/styles.css", import.meta.url)), "utf8")
  ]);
  assert.match(appSource, /满足条件后，其余名额可任意补足/);
  assert.match(appSource, /data-auto-select="true"/);
  assert.match(appSource, /hero-task-choice-card/);
  assert.match(appSource, /一键派遣/);
  assert.match(styleSource, /\.hero-task-grid\s*\{[\s\S]*align-items:\s*start/);
  assert.match(styleSource, /\.hero-task-choice > input:checked \+ \.hero-task-choice-card/);
  assert.match(styleSource, /@media \(max-width: 520px\)[\s\S]*\.hero-task-actions/);
});

test("xiaoxu counts distinct other scoring-card sources and excludes self", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("xiaoxu", 2),
    playerId: "self",
    playerResult: { playerId: "self", evaluationTags: [] },
    trickHistory: [
      {
        winnerId: "self",
        plays: [
          { playerId: "self", cards: [{ type: "normal", rank: "K" }] },
          { playerId: "a", cards: [{ type: "normal", rank: "5" }] },
          { playerId: "b", cards: [{ type: "normal", rank: "A" }] }
        ]
      },
      {
        winnerId: "self",
        plays: [
          { playerId: "a", cards: [{ type: "normal", rank: "10" }] },
          { playerId: "c", cards: [{ type: "normal", rank: "K" }] }
        ]
      }
    ]
  });

  assert.equal(reward.matchedCount, 2);
  assert.equal(reward.amount, 18);
});

test("xiaoxu does not cap distinct scoring-card sources even in a nine-player game", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("xiaoxu", 5),
    playerId: "self",
    playerResult: { playerId: "self", evaluationTags: [] },
    trickHistory: Array.from({ length: 8 }, (_, index) => ({
      winnerId: "self",
      plays: [{ playerId: `other-${index + 1}`, cards: [{ type: "normal", rank: "5" }] }]
    }))
  });
  assert.equal(reward.matchedCount, 8);
  assert.equal(reward.cap, null);
  assert.equal(reward.amount, 112);
});

test("gelu uses the star score threshold and rewards thirty-two diamonds per trigger", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("gelu", 3),
    playerId: "gelu-player",
    playerResult: { playerId: "gelu-player", evaluationTags: [] },
    trickHistory: [
      { winnerId: "gelu-player", points: 40, plays: [] },
      { winnerId: "gelu-player", points: 65, plays: [] },
      { winnerId: "other", points: 100, plays: [] }
    ]
  });
  assert.equal(reward.matchedCount, 1);
  assert.equal(reward.cap, null);
  assert.equal(reward.amount, 32);
  assert.equal(reward.rulesVersion, "2026-09-24-skill-v9");
});

test("gelu has no trigger or diamond cap at five stars", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("gelu", 5),
    playerId: "gelu-player",
    playerResult: { playerId: "gelu-player", evaluationTags: [] },
    trickHistory: [{ winnerId: "gelu-player", points: 400, plays: [] }]
  });
  assert.equal(reward.matchedCount, 6);
  assert.equal(reward.cap, null);
  assert.equal(reward.amount, 192);
  assert.match(reward.detail, /无次数和奖励上限/);
});

test("gelu improves the score threshold at every star and keeps integer trigger rewards", () => {
  const thresholds = [100, 90, 80, 70, 60];
  thresholds.forEach((threshold, index) => {
    const stars = index + 1;
    const oneTrigger = calculateHeroSkillReward({
      snapshot: createBattleHeroSnapshot("gelu", stars),
      playerId: "gelu-player",
      playerResult: { playerId: "gelu-player", evaluationTags: [] },
      trickHistory: [{ winnerId: "gelu-player", points: threshold, plays: [] }]
    });
    const repeated = calculateHeroSkillReward({
      snapshot: createBattleHeroSnapshot("gelu", stars),
      playerId: "gelu-player",
      playerResult: { playerId: "gelu-player", evaluationTags: [] },
      trickHistory: [{ winnerId: "gelu-player", points: threshold * 7, plays: [] }]
    });
    assert.equal(oneTrigger.amount, 32);
    assert.equal(repeated.matchedCount, 7);
    assert.equal(repeated.cap, null);
    assert.equal(repeated.amount, 224);
  });
});

test("direct, last-trick, and positive-title hero skills follow snapshot stars", () => {
  const history = [{ winnerId: "p", points: 0, plays: [] }];
  assert.equal(calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("jiang-zha", 5),
    playerId: "p",
    playerResult: { role: "狗腿", baseGameScore: 1, evaluationTags: [] },
    trickHistory: history
  }).amount, 290);
  assert.equal(calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("deng-huang", 4),
    playerId: "p",
    playerResult: { role: "闲家", baseGameScore: -1, evaluationTags: [] },
    trickHistory: history
  }).amount, 210);
  assert.equal(calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("maeda-atsuko", 2),
    playerId: "p",
    playerResult: { role: "庄家", baseGameScore: 1, evaluationTags: [] },
    trickHistory: history
  }).amount, 230);
  assert.equal(calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("watanabe-mayu", 3),
    playerId: "p",
    playerResult: {
      role: "闲家",
      evaluationTags: [
        { code: "mvp" }, { code: "god" }, { code: "heaven" },
        { code: "mvp" }, { code: "pit" }
      ]
    },
    trickHistory: history
  }).amount, 255);
});

test("watanabe mayu scales each positive title without a total cap", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("watanabe-mayu", 5),
    playerId: "p",
    playerResult: {
      role: "闲家",
      evaluationTags: ["mvp", "support", "precision", "god", "heaven", "exhausted", "pillar"]
        .map((code) => ({ code }))
    },
    trickHistory: []
  });
  assert.equal(reward.matchedCount, 7);
  assert.equal(reward.cap, null);
  assert.equal(reward.amount, 805);
});

test("SSR passive diamond skills follow frozen stars and original game facts", () => {
  const shenGelu = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("shen-gelu", 1),
    playerId: "jiangwen",
    playerResult: { team: "banker", evaluation: {} },
    fryHistory: [{ playerId: "jiangwen" }, { playerId: "other" }, { playerId: "jiangwen" }],
    boardHeroUses: [{ playerId: "jiangwen", heroId: "shen-gelu" }]
  });
  assert.equal(shenGelu.matchedCount, 3);
  assert.equal(shenGelu.amount, 45);

  const shenBiesan = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("shen-biesan", 5),
    playerId: "biesan",
    playerResult: { playerId: "biesan", team: "banker", draggedRedFives: 4, draggedDiamondFives: 4 },
    playerResults: [
      { playerId: "biesan", team: "banker", draggedRedFives: 4, draggedDiamondFives: 4 },
      { playerId: "idle-a", team: "idle", draggedRedFives: 1, draggedDiamondFives: 2 }
    ]
  });
  assert.equal(shenBiesan.matchedCount, 4);
  assert.equal(shenBiesan.amount, 60);

  const shenBiesanWithBottom = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("shen-biesan", 5),
    playerId: "idle-biesan",
    playerResult: { playerId: "idle-biesan", team: "idle" },
    playerResults: [
      { playerId: "idle-biesan", team: "idle" },
      { playerId: "banker", team: "banker", draggedRedFives: 1, draggedDiamondFives: 1 }
    ],
    gameResult: {
      bottomWinnerTeam: "idle",
      bottomDraggedRedFives: 1,
      bottomDraggedDiamondFives: 1
    }
  });
  assert.equal(shenBiesanWithBottom.matchedCount, 6);
  assert.equal(shenBiesanWithBottom.amount, 90);

  const yokoyama = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("yokoyama-yui", 3),
    playerId: "yokoyama",
    playerResult: { team: "idle", evaluation: { teammateAssistPoints: 85 } }
  });
  assert.equal(yokoyama.matchedCount, 2);
  assert.equal(yokoyama.amount, 50);
});

test("yokoyama counts points fed before a dogleg identity became public from final teams", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("yokoyama-yui", 1),
    playerId: "yokoyama",
    playerResult: { playerId: "yokoyama", team: "banker", evaluation: { teammateAssistPoints: 0 } },
    playerResults: [
      { playerId: "banker", team: "banker" },
      { playerId: "yokoyama", team: "banker" },
      { playerId: "idle", team: "idle" }
    ],
    trickHistory: [
      {
        winnerId: "banker",
        plays: [
          { playerId: "yokoyama", cards: [
            { type: "normal", rank: "K" },
            { type: "normal", rank: "10" },
            { type: "normal", rank: "10" },
            { type: "normal", rank: "5" },
            { type: "normal", rank: "5" }
          ] },
          { playerId: "banker", cards: [] },
          { playerId: "idle", cards: [] }
        ]
      }
    ]
  });
  assert.equal(reward.matchedCount, 1);
  assert.equal(reward.amount, 15);
  assert.match(reward.detail, /40分/);
  assert.match(reward.detail, /最终身份回看全局出牌记录/);
});

test("shen haohao rewards undragged teammates and reduces teammate red-five loss", () => {
  const reward = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("shen-haohao", 4),
    playerId: "haohao",
    playerResult: { baseGameScore: -2 },
    haohaoDraggedTeammateFives: 2,
    haohaoDraggedTeammateFivePenalty: 4,
    haohaoUndraggedTeammates: 3
  });
  assert.equal(reward.matchedCount, 3);
  assert.equal(reward.amount, 75);
  assert.equal(reward.scoreBonus, 4);
});

test("SSR roster, probabilities, production, and retired cooldowns use the settled values", () => {
  const shenBiesan = createBattleHeroSnapshot("shen-biesan", 5, 2);
  const shenHaohao = createBattleHeroSnapshot("shen-haohao", 4, 3);
  const shenJiangwen = createBattleHeroSnapshot("shen-jiangwen", 1, 1);
  const yokoyama = createBattleHeroSnapshot("yokoyama-yui", 3);
  assert.equal(shenBiesan.name, "神 · 瘪三");
  assert.equal(shenBiesan.namePrefix, "神");
  assert.equal(shenBiesan.baseName, "瘪三");
  assert.equal(shenBiesan.skillName, "偷梁换柱");
  assert.equal(shenBiesan.paidSkill.cost, 0);
  assert.equal(shenBiesan.paidSkill.cooldownAfterUse, 0);
  assert.equal(shenHaohao.name, "神 · 浩浩");
  assert.equal(shenHaohao.skillName, "丹书铁券");
  assert.match(shenHaohao.skillDescription, /整局累计最多免除2\/4\/6\/8\/10分扣分/);
  assert.equal(shenHaohao.paidSkill, undefined);
  assert.equal(shenJiangwen.skillName, "诈疾藏锋");
  assert.equal(shenJiangwen.paidSkill.cost, 0);
  assert.equal(createBattleHeroSnapshot("shen-jiangwen", 1, 0).paidSkill.cost, 0);
  assert.equal(createBattleHeroSnapshot("shen-jiangwen", 5, 3).paidSkill.cost, 0);
  assert.equal(yokoyama.skillName, "斗转星移");
  assert.equal(yokoyama.paidSkill.cost, 0);
  assert.equal(yokoyama.paidSkill.maxUsesPerGame, 2);
  assert.equal(HERO_HOME_RULES.ssrPityPulls, 200);
  assert.deepEqual(HERO_HOME_RULES.srProduction, [16, 22, 28, 34, 46]);
  assert.deepEqual(HERO_HOME_RULES.ssrProduction, [30, 40, 50, 60, 80]);
  assert.equal(unitProductionRate("shen-biesan", 5), 80);
  assert.equal(drawHomeUnit({ randomFloat: () => 0 }).rarity, "ssr");
  assert.equal(drawHomeUnit({ randomFloat: () => 0.05 }).rarity, "sr");
  assert.equal(drawHomeUnit({ randomFloat: () => 0.5 }).rarity, "minion");
  assert.deepEqual(boardHeroSkillState(5, 3), {
    stars: 5,
    cooldown: 0,
    cooldownAfterUse: 0,
    resetCostPerRound: 0,
    resetCost: 0,
    cost: 0,
    maxUsesPerGame: 1
  });
  assert.deepEqual(HERO_HOME_RULES.boardSkillCooldowns, [0, 0, 0, 0, 0]);
  assert.equal(HERO_HOME_RULES.boardSkillResetCostPerRound, 0);
  assert.deepEqual(HERO_HOME_RULES.yokoyamaUsesPerGame, [1, 1, 2, 2, 3]);
});

test("region levels increase output every level and unlock capacity on milestones", () => {
  assert.equal(regionUpgradeCost(0), 60);
  assert.equal(regionUpgradeCost(9), 60);
  assert.equal(regionUpgradeCost(10), 70);
  assert.equal(regionUpgradeCost(59), 160);
  assert.equal(regionUpgradeCost(60), 190);
  assert.equal(regionUpgradeCost(89), 280);
  assert.equal(regionUpgradeCost(90), 350);
  assert.equal(regionUpgradeCost(99), 350);
  assert.equal(regionUpgradeCost(100), 420);
  assert.equal(regionUpgradeCost(199), 1800);
  assert.equal(regionUpgradeCost(200), null);
  assert.equal(regionUpgradeCost(201), null);
  const costs = Array.from({ length: 100 }, (_, level) => regionUpgradeCost(level));
  const totalCost = costs.reduce((sum, cost) => sum + cost, 0);
  const expectedDailyMaterials = 3 * 58.4 + 5 * 0.4 * 50;
  assert.equal(costs.slice(0, 20).reduce((sum, cost) => sum + cost, 0), 1_300);
  assert.equal(costs.slice(0, 60).reduce((sum, cost) => sum + cost, 0), 6_000);
  assert.equal(costs.slice(0, 80).reduce((sum, cost) => sum + cost, 0), 10_200);
  assert.equal(totalCost, 16_500);
  assert.ok(Math.abs(totalCost / expectedDailyMaterials - 60) < 0.1);
  assert.equal(homeRegionMaxHours(0), 6);
  assert.equal(homeRegionMaxHours(10), 6.5);
  assert.equal(homeRegionMaxHours(100), 11);
  const preview = previewHomeRegion({
    regionId: "stage",
    unitId: "yokoyama-yui",
    stars: 1,
    level: 20,
    settledAt: "2026-08-14T00:00:00.000Z"
  }, "2026-08-14T01:00:00.000Z");
  assert.equal(preview.productionMultiplier, 1.1);
  assert.ok(Math.abs(preview.ratePerHour - 33) < 1e-9);
  assert.equal(preview.maxProductionHours, 7);
  assert.equal(preview.extraSlotUnlocked, false);
});

test("levels above 100 extend production and storage through the level 200 cap", () => {
  const costs = Array.from({ length: 200 }, (_, level) => regionUpgradeCost(level));
  assert.equal(costs.reduce((sum, cost) => sum + cost, 0), 117700);
  assert.ok(costs.every((cost) => Number.isInteger(cost) && cost > 0));
  for (const level of [101, 110, 150, 199, 200, 201]) {
    const cappedLevel = Math.min(level, 200);
    const preview = previewHomeRegion({
      regionId: "stage", unitId: "yokoyama-yui", stars: 5,
      extraUnitId: "watanabe-mayu", extraStars: 5, level,
      settledAt: "2026-11-01T00:00:00.000Z"
    }, "2026-11-02T00:00:00.000Z");
    const expectedHours = 6 + Math.floor(cappedLevel / 10) * 0.5;
    assert.equal(preview.level, cappedLevel);
    assert.equal(preview.maxProductionHours, expectedHours);
    assert.equal(preview.productionHours, expectedHours);
    assert.equal(preview.extraSlotUnlocked, true);
    assert.equal(preview.ratePerHour, 103 * (1 + cappedLevel * 0.005));
    assert.ok(Math.abs(preview.productionValue - preview.ratePerHour * expectedHours) < 1e-7);
  }
});

test("the level 100 extra hero slot produces at 50 percent efficiency", () => {
  const preview = previewHomeRegion({
    regionId: "stage",
    unitId: "yokoyama-yui",
    stars: 5,
    extraUnitId: "watanabe-mayu",
    extraStars: 5,
    level: 100,
    settledAt: "2026-09-10T00:00:00.000Z"
  }, "2026-09-10T01:00:00.000Z");

  assert.equal(HERO_HOME_RULES.extraSlotProductionEfficiency, 0.5);
  assert.equal(preview.primaryRatePerHour, 120);
  assert.equal(preview.extraRatePerHour, 34.5);
  assert.equal(preview.ratePerHour, 154.5);
  assert.equal(preview.productionValue, 154.5);

  const extraOnly = previewHomeRegion({
    regionId: "stage",
    extraUnitId: "maeda-atsuko",
    extraStars: 1,
    level: 100,
    settledAt: "2026-09-10T00:00:00.000Z"
  }, "2026-09-10T01:00:00.000Z");
  assert.equal(extraOnly.primaryRatePerHour, 0);
  assert.equal(extraOnly.extraRatePerHour, 12);
  assert.equal(extraOnly.productionValue, 12);
  assert.equal(extraOnly.productionHours, 1);
});

test("daily hero task slots never refill after a task starts or is collected", () => {
  assert.deepEqual(missingDailyHeroTaskSlots([]), [1, 2, 3]);
  assert.deepEqual(missingDailyHeroTaskSlots([
    { slot_index: 1, status: "available" },
    { slot_index: 2, status: "running" },
    { slot_index: 3, status: "collected" }
  ]), []);
  assert.deepEqual(missingDailyHeroTaskSlots([{ slotIndex: 2, status: "completed" }]), [1, 3]);
});

test("daily hero tasks use the five settled tiers and feasible owned-hero requirements", () => {
  const orange = createHeroTaskDefinition(
    ["jiang-zha", "deng-huang", "xiaoxu", "maeda-atsuko", "watanabe-mayu"],
    () => 0.999
  );
  assert.equal(orange.color, "orange");
  assert.equal(orange.heroCount, 5);
  assert.equal(orange.durationSeconds, 12 * 3600);
  assert.equal(orange.rewardMaterials, 320);
  assert.equal(Object.keys(orange.requirements.regions).length, 1);
  assert.equal(Object.values(orange.requirements.regions)[0], 1);
  assert.equal(Object.keys(orange.requirements.genders).length, 1);
  assert.equal(Object.values(orange.requirements.genders)[0], 2);
  assert.ok(Object.keys(orange.requirements.regions).every((regionId) => ["boka", "brick", "stage"].includes(regionId)));
  assert.ok(Object.keys(orange.requirements.genders).every((gender) => ["male", "female"].includes(gender)));
});

test("one-click hero dispatch skips occupied heroes and finds a valid relaxed lineup", () => {
  const selected = selectHeroTaskUnits(
    ["jiang-zha", "deng-huang", "shen-biesan", "jie-doudou", "xiaoxu", "gelu", "shen-jiangwen", "shen-haohao", "maeda-atsuko", "watanabe-mayu", "yokoyama-yui"],
    ["jiang-zha"],
    5,
    { regions: { boka: 1 }, genders: { female: 2 } }
  );
  assert.equal(selected.length, 5);
  assert.ok(!selected.includes("jiang-zha"));
  assert.ok(selected.some((unitId) => HOME_UNIT_BY_ID.get(unitId)?.regionId === "boka"));
  assert.ok(selected.filter((unitId) => HOME_UNIT_BY_ID.get(unitId)?.gender === "female").length >= 2);
  assert.equal(selectHeroTaskUnits(["jiang-zha", "xiaoxu"], [], 2, { genders: { female: 1 } }), null);
});

test("existing five-person task requirements can be relaxed without changing the task tier", () => {
  const requirements = createHeroTaskRequirements(
    ["jiang-zha", "deng-huang", "xiaoxu", "maeda-atsuko", "watanabe-mayu"],
    5,
    () => 0.25
  );
  assert.equal(Object.values(requirements.regions).reduce((sum, count) => sum + count, 0), 1);
  assert.equal(Object.values(requirements.genders).reduce((sum, count) => sum + count, 0), 2);
});

test("server and table UI expose the redesigned SSR board skill timing", async () => {
  const [serverSource, appSource, gameHistorySource, replacementRankRulesSource] = await Promise.all([
    readFile(fileURLToPath(new URL("../server.js", import.meta.url)), "utf8"),
    readFile(fileURLToPath(new URL("../public/app.js", import.meta.url)), "utf8"),
    readFile(fileURLToPath(new URL("../game-history.js", import.meta.url)), "utf8"),
    readFile(fileURLToPath(new URL("../public/replacement-rank-rules.js", import.meta.url)), "utf8")
  ]);
  assert.match(serverSource, /beginShenBiesanSkillStage\(room\)/);
  assert.match(serverSource, /if \(room\.stage === RESTART_CARD_STAGE\) \{\s*beginShenBiesanSkillStage\(room\)/);
  assert.match(serverSource, /if \(gameItemAccess\(room\)\.eligible\) beginGameItemStage\(room, OTHER_CARDS_STAGE\)/);
  assert.match(serverSource, /resolveShenBiesanSkillChoices/);
  assert.match(serverSource, /room\.stage = SHEN_BIESAN_SKILL_STAGE/);
  assert.match(serverSource, /applicants = shuffle\(state\.applicantPlayerIds/);
  assert.match(serverSource, /beginYokoyamaSkillStage/);
  assert.match(serverSource, /beginShenHaohaoSkillStage/);
  assert.match(serverSource, /submitShenHaohaoSkillChoice/);
  assert.match(serverSource, /activateShenGeluSkill/);
  assert.match(serverSource, /pathParts\[3\] === "board-hero-skill"/);
  assert.match(replacementRankRulesSource, /rulesRank = "LOW_2"/);
  assert.match(serverSource, /replacementRankByPlayerId/);
  assert.match(serverSource, /resetCooldownByPlayerId/);
  assert.match(serverSource, /ownedReplacementRanksForShenBiesan/);
  assert.match(serverSource, /!hasPairedPrintedTwo\(player\)/);
  assert.match(serverSource, /refundBoardHeroSkillUses/);
  assert.match(serverSource, /boardHeroSkillUseInFlight/);
  assert.match(serverSource, /directSkillPendingPlayerId/);
  assert.match(serverSource, /candidateByPlayerId: \{\}/);
  assert.match(serverSource, /const selectedPlayerId = shuffle\(candidatePlayerIds\)\[0\]/);
  assert.match(serverSource, /state\.candidateByPlayerId\[player\.id\] = afterPlayerIds/);
  assert.match(serverSource, /use\.heroId === "yokoyama-yui" && use\.playerId !== viewer\?\.id/);
  assert.doesNotMatch(serverSource, /state\.queuePlayerIds\.push\(player\.id\)/);
  assert.match(serverSource, /directSkill: true,[\s\S]*?heroId: "shen-gelu"/);
  assert.match(serverSource, /room\.setup\.fry\.skillHistory\.push\(skillAction\)/);
  assert.doesNotMatch(serverSource, /room\.setup\.fry\.history\.push\(skillAction\)/);
  assert.match(serverSource, /使用神 · 格鲁发动釜底抽薪炒底/);
  assert.match(appSource, /data-action="shen-biesan-activate"/);
  assert.match(appSource, /技能结算完成后才进入其他卡牌阶段/);
  assert.match(appSource, /\[OTHER_CARDS_STAGE\]: "其他卡牌阶段"/);
  assert.match(appSource, /服务端在提交候选的由依玩家中等概率抽取一人/);
  assert.match(appSource, /免费生成候选座位/);
  assert.match(appSource, /我的候选/);
  assert.match(appSource, /data-action="shen-haohao-activate"/);
  assert.match(appSource, /按结算时的最终阵营回看整局拖五/);
  assert.match(appSource, /data-action="shen-gelu-activate"/);
  assert.match(appSource, /!isBid && shenGeluSkill\.canActivate/);
  assert.match(appSource, /英雄技能 · 釜底抽薪/);
  assert.match(appSource, /神格鲁/);
  assert.match(appSource, /实际扣除的英雄技能钻石会返还/);
  assert.match(gameHistorySource, /hero_skill_refund/);
  assert.match(gameHistorySource, /SET skill_cooldown = \$3/);
  assert.match(appSource, /每天北京时间06:00生成最多3个新任务；当天完成或领取后不补位/);
  assert.match(appSource, /建材\s*40%（50个）/);
  assert.match(appSource, /function gameCardRank/);
});

test("hero migration stores home, gacha, snapshots, and hero bonus", async () => {
  const migration = await readFile(
    fileURLToPath(new URL("../db/migrations/019_hero_home_system.sql", import.meta.url)),
    "utf8"
  );
  assert.match(migration, /CREATE TABLE IF NOT EXISTS cdp_hero_profiles/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS cdp_home_regions/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS cdp_hero_gacha_requests/);
  assert.match(migration, /battle_hero_snapshot jsonb/);
  assert.match(migration, /hero_bonus integer/);

  const renameMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/020_rename_boka_heroes.sql", import.meta.url)),
    "utf8"
  );
  assert.match(renameMigration, /WHEN 'zhao-yun' THEN 'jiang-zha'/);
  assert.match(renameMigration, /WHEN 'lin-chong' THEN 'deng-huang'/);
  assert.match(renameMigration, /UPDATE cdp_home_regions/);
  assert.match(renameMigration, /UPDATE cdp_hero_profiles/);

  const gachaMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/021_first_and_free_hero_pull.sql", import.meta.url)),
    "utf8"
  );
  assert.match(gachaMigration, /first_pull_completed boolean/);
  assert.match(gachaMigration, /free_pull_used_at timestamptz/);
  assert.match(gachaMigration, /CHECK \(price >= 0\)/);

  const expansionMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/022_ssr_economy_and_home_progression.sql", import.meta.url)),
    "utf8"
  );
  assert.match(expansionMigration, /non_ssr_pity_count/);
  assert.match(expansionMigration, /building_materials/);
  assert.match(expansionMigration, /skill_heat/);
  assert.match(expansionMigration, /CREATE TABLE IF NOT EXISTS cdp_hero_tasks/);
  assert.match(expansionMigration, /CREATE TABLE IF NOT EXISTS cdp_game_hero_skill_uses/);
  assert.match(expansionMigration, /board_hero_effects/);
  assert.match(expansionMigration, /diamond_denomination:2026-08-24/);

  const rebalanceMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/023_hero_economy_rebalance.sql", import.meta.url)),
    "utf8"
  );
  assert.match(rebalanceMigration, /home_production_before_rebalance/);
  assert.match(rebalanceMigration, /ARRAY\[36, 48, 60, 72, 84\]/);
  assert.match(rebalanceMigration, /region\.level \* 0\.01/);
  assert.match(rebalanceMigration, /settled_at = CURRENT_TIMESTAMP/);

  const starCurveMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/024_hero_production_star_curve.sql", import.meta.url)),
    "utf8"
  );
  assert.match(starCurveMigration, /home_production_before_star_curve/);
  assert.match(starCurveMigration, /ARRAY\[24, 28, 32, 36, 40\]/);
  assert.match(starCurveMigration, /ARRAY\[36, 42, 48, 54, 60\]/);
  assert.match(starCurveMigration, /region\.level \* 0\.005/);
  assert.match(starCurveMigration, /settled_at = CURRENT_TIMESTAMP/);

  const ssrPityMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/025_ssr_pity_200.sql", import.meta.url)),
    "utf8"
  );
  assert.match(ssrPityMigration, /non_ssr_pity_count BETWEEN 0 AND 199/);

  const zeroCostSkillMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/026_zero_cost_hero_skills.sql", import.meta.url)),
    "utf8"
  );
  assert.match(zeroCostSkillMigration, /CHECK \(cost >= 0\)/);

  const refundableSkillMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/027_refundable_board_hero_skills.sql", import.meta.url)),
    "utf8"
  );
  assert.match(refundableSkillMigration, /refunded_at timestamptz/);

  const starResetMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/029_reset_hero_stars.sql", import.meta.url)),
    "utf8"
  );
  assert.match(starResetMigration, /home_production_before_star_reset/);
  assert.match(starResetMigration, /ARRAY\[16, 22, 28, 34, 40\]/);
  assert.match(starResetMigration, /WHEN 5 THEN 200/);
  assert.match(starResetMigration, /stars = 1/);
  assert.equal((starResetMigration.match(/unit_id NOT IN \('boka-youth', 'brick-worker', 'trainee'\)/g) || []).length, 2);

  const gameHistorySource = await readFile(
    fileURLToPath(new URL("../game-history.js", import.meta.url)),
    "utf8"
  );
  assert.match(gameHistorySource, /029_reset_hero_stars\.sql/);

  const productionRewardMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/030_hero_production_reward_curve.sql", import.meta.url)),
    "utf8"
  );
  assert.match(productionRewardMigration, /home_production_before_reward_curve/);
  assert.match(productionRewardMigration, /ARRAY\[24, 33, 42, 51, 60\]/);
  assert.match(productionRewardMigration, /ARRAY\[16, 22, 28, 34, 40\]/);
  assert.match(productionRewardMigration, /unit_id NOT IN \('boka-youth', 'brick-worker', 'trainee'\)/);
  assert.match(gameHistorySource, /030_hero_production_reward_curve\.sql/);

  const extraSlotProductionMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/035_extra_home_slot_production.sql", import.meta.url)),
    "utf8"
  );
  assert.match(extraSlotProductionMigration, /home_production_before_extra_slot/);
  assert.match(extraSlotProductionMigration, /ARRAY\[30, 40, 50, 60, 80\]/);
  assert.match(extraSlotProductionMigration, /settled_at = CURRENT_TIMESTAMP/);
  assert.match(gameHistorySource, /035_extra_home_slot_production\.sql/);
  assert.match(gameHistorySource, /unit_id = \$2 OR extra_unit_id = \$2/);

  const drawMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/036_draw_results.sql", import.meta.url)),
    "utf8"
  );
  assert.match(drawMigration, /DROP NOT NULL/);
  assert.match(drawMigration, /ALTER COLUMN won DROP NOT NULL/);
  assert.match(gameHistorySource, /036_draw_results\.sql/);

  const cooldownMigration = await readFile(
    fileURLToPath(new URL("../db/migrations/032_ssr_skill_cooldowns.sql", import.meta.url)),
    "utf8"
  );
  assert.match(cooldownMigration, /skill_cooldown smallint/);
  assert.match(cooldownMigration, /cooldown_before smallint/);
  assert.match(cooldownMigration, /DROP CONSTRAINT IF EXISTS cdp_game_hero_skill_uses_game_id_account_id_unit_id_key/);
  assert.match(cooldownMigration, /CREATE TABLE IF NOT EXISTS cdp_hero_cooldown_settlements/);
  assert.match(gameHistorySource, /032_ssr_skill_cooldowns\.sql/);
});


test("Haohao caps the whole-game reduction at each star and pays per undragged teammate", () => {
  const caps = [2, 4, 6, 8, 10];
  const diamonds = [10, 15, 20, 25, 40];
  for (let stars = 1; stars <= 5; stars += 1) {
    for (const penalty of [0, 1, 3, 7, 20]) {
      const reward = calculateHeroSkillReward({
        snapshot: createBattleHeroSnapshot("shen-haohao", stars),
        playerId: "haohao",
        playerResult: { baseGameScore: -20 },
        haohaoDraggedTeammateFives: penalty,
        haohaoDraggedTeammateFivePenalty: penalty,
        haohaoUndraggedTeammates: 3
      });
      assert.equal(reward.scoreBonus, Math.min(penalty, caps[stars - 1]));
      assert.equal(reward.amount, 3 * diamonds[stars - 1]);
      assert.equal(reward.matchedCount, 3);
      assert.equal(reward.rulesVersion, HERO_HOME_RULES.boardSkillVersion);
    }
  }
  const noUndragged = calculateHeroSkillReward({
    snapshot: createBattleHeroSnapshot("shen-haohao", 5),
    playerId: "haohao",
    playerResult: { baseGameScore: -20 },
    haohaoDraggedTeammateFives: 1,
    haohaoDraggedTeammateFivePenalty: 1,
    haohaoUndraggedTeammates: 0
  });
  assert.equal(noUndragged.amount, 0);
  assert.equal(noUndragged.scoreBonus, 1);
});


test("level 200 unlocks a second independent 50 percent production slot", () => {
  const region = {
    regionId: "boka", unitId: "shen-biesan", stars: 5,
    extraUnitId: "jiang-zha", extraStars: 5,
    secondExtraUnitId: "deng-huang", secondExtraStars: 5,
    settledAt: "2026-11-01T00:00:00Z"
  };
  const before = previewHomeRegion({ ...region, level: 199 }, "2026-11-01T01:00:00Z");
  assert.equal(before.secondExtraSlotUnlocked, false);
  assert.equal(before.secondExtraRatePerHour, 0);
  assert.equal(before.secondExtraUnitId, null);
  const full = previewHomeRegion({ ...region, level: 200 }, "2026-11-02T00:00:00Z");
  assert.equal(full.secondExtraSlotUnlocked, true);
  assert.equal(full.primaryRatePerHour, 160);
  assert.equal(full.extraRatePerHour, 46);
  assert.equal(full.secondExtraRatePerHour, 46);
  assert.equal(full.ratePerHour, 252);
  assert.equal(full.productionHours, 16);
  assert.equal(full.productionValue, 4032);
  const isolated = previewHomeRegion({ ...region, level: 200, unitId: null, extraUnitId: null }, "2026-11-01T01:00:00Z");
  assert.equal(isolated.ratePerHour, 46);
  assert.equal(isolated.collectableDiamonds, 46);
  const leveled = previewHomeRegion({ ...region, level: 200, secondExtraStars: 4 }, "2026-11-01T01:00:00Z");
  assert.equal(leveled.secondExtraRatePerHour, 34);
});

import { applyStatePatch } from "./state-patch.js?v=9330552c7e1e";
import { detectNewDraggedFiveEffects, detectNewLargePlayEffects, detectNewHeroSkillEffects } from "./gameplay-effects.js?v=bda42a4300ec";
import { ASSET_URLS, versionedAssetUrl } from "./asset-versions.js?v=a4e98d8729ea";
import { createHistoryTrickEntry, filterHistoryTimelineEntries } from "./history-records.js?v=874ba3c97732";
import { suitTractorOrderValue, isShenBenleiTrump, shenBenleiTractorOrderValue } from "./replacement-rank-rules.js?v=d9c12d800a5b";
import { doudouPointLabel, doudouPointNotice } from "./doudou-notice.js?v=4327fd9b2a77";
import { achievementList, claimableAchievementIds, claimSequentially, gachaPullCost, gachaSummary, regionSlots } from "./growth-interactions.js?v=0b3136c46608";

const app = document.querySelector("#app");
let judgmentInFlight = false;
document.documentElement.style.setProperty("--joker-face-image", `url("${ASSET_URLS.jokerFace}")`);
document.documentElement.style.setProperty("--joker-face-small-image", `url("${ASSET_URLS.jokerFaceSmall}")`);
Object.entries(ASSET_URLS.avatarFrames).forEach(([key, url]) => {
  document.documentElement.style.setProperty(`--avatar-frame-${key}-image`, `url("${url}")`);
});
Object.entries(ASSET_URLS.cardFrames).forEach(([key, url]) => {
  document.documentElement.style.setProperty(`--card-frame-${key}-image`, `url("${url}")`);
});
Object.entries(ASSET_URLS.staticAvatarFrames).forEach(([key, url]) => {
  document.documentElement.style.setProperty(`--avatar-frame-${key}-static-image`, `url("${url}")`);
});
Object.entries(ASSET_URLS.staticCardFrames).forEach(([key, url]) => {
  document.documentElement.style.setProperty(`--card-frame-${key}-static-image`, `url("${url}")`);
});
const AVATAR_FRAME_OPTIONS = [
  { value: "", label: "默认方框" },
  { value: "stormwind", label: "皇家蓝城邦（暴风城主题）" },
  { value: "idol", label: "剧场偶像（AKB48 主题）" },
  { value: "hellfire", label: "暗黑地狱（暗黑主题）" },
  { value: "blood-elf", label: "血精灵奥术" },
  { value: "endless-winter", label: "无尽冬日（冰雪熔炉）" },
  { value: "cr7", label: "7号传奇（C罗主题）" },
  { value: "paladin", label: "圣光骑士（魔兽圣骑士主题）" },
  { value: "warrior", label: "魔兽战士" },
  { value: "mage", label: "魔兽法师" },
  { value: "warlock", label: "魔兽术士" },
  { value: "rogue", label: "魔兽盗贼" },
  { value: "druid", label: "魔兽德鲁伊" },
  { value: "shaman", label: "魔兽萨满祭司" },
  { value: "death-knight", label: "魔兽死亡骑士" },
  { value: "minions", label: "小黄人工坊（小黄人主题）" },
  { value: "usagi", label: "乌萨奇萌兔" },
  { value: "toy-story", label: "玩具总动员" },
  { value: "blackstone-vanguard", label: "黑石关·远征先锋" },
  { value: "blackstone-commander", label: "黑石关·烬龙统帅" }
];
const CARD_SKIN_OPTIONS = [
  { value: "", label: "默认牌框" },
  { value: "emerald", label: "翡翠" },
  { value: "violet", label: "紫晶" },
  { value: "champion", label: "冠军" },
  { value: "stormwind", label: "皇家蓝城邦（暴风城主题）" },
  { value: "idol", label: "剧场偶像（AKB48 主题）" },
  { value: "hellfire", label: "暗黑地狱（暗黑主题）" },
  { value: "blood-elf", label: "血精灵奥术" },
  { value: "endless-winter", label: "无尽冬日（冰雪熔炉）" },
  { value: "cr7", label: "7号传奇（C罗主题）" },
  { value: "paladin", label: "圣光骑士（魔兽圣骑士主题）" },
  { value: "vip-legend", label: "至尊星耀 VIP（动态）" }
];
const CONSUMABLE_ITEM_FALLBACKS = Object.freeze([
  { assetKey: "restart-card", name: "重开卡", description: "重开卡阶段使用，作废当前牌局并立即重新洗牌发牌。" },
  { assetKey: "war-god-card", name: "战神卡", description: "其他卡牌阶段使用，本局原始积分翻倍，额外积分由最终对方阵营承担。" },
  { assetKey: "colorful-card", name: "缤纷卡", description: "其他卡牌阶段使用，随机改变炒底点数的四种花色压制顺序，最后一次结果生效。" },
  { assetKey: "luck-card", name: "牌运卡", description: "其他卡牌阶段使用，本局头像展示牌运之神的庇佑效果。" }
]);
const RESTART_CARD_STAGE = "restart-card-using";
const OTHER_CARDS_STAGE = "other-cards-using";
const SHEN_BIESAN_SKILL_STAGE = "shen-biesan-skill";
const JIE_RANCHEN_SKILL_STAGE = "jie-ranchen-skill";
const AVATAR_FRAME_VALUES = new Set(AVATAR_FRAME_OPTIONS.map((option) => option.value));
const avatarFrameAssets = new Map(Object.entries(ASSET_URLS.avatarFrames));
let avatarFrameAssetsLoading = false;
let avatarFrameAssetsLoaded = false;
const CARD_SKIN_VALUES = new Set(CARD_SKIN_OPTIONS.map((option) => option.value));
const storageKey = "chaoDipiOnlineSession";
let session = loadSession();
let source = null;
let stateSyncTimer = null;
let stateWatchdogTimer = null;
let stateSyncInFlight = false;
let lastEventReceivedAt = 0;
let lastStateSyncStartedAt = 0;
let state = null;
let message = "";
let messageBad = false;
let selectedCardIds = new Set();
let autoFollowSelectionKey = "";
let throwDraftComponents = null;
let dragSelect = null;
let suppressCardClickUntil = 0;
let activeDialog = null;
let pendingRoomAction = "";
let historyFilter = "all";
let dismissedActionDialogKey = null;
let dismissedResultRoomId = null;
let messageTimer = null;
let actionDialogResumeTimer = null;
let actionPassInFlight = false;
let actionDialogTemporarilyBlocked = false;
let buryInFlight = false;
let tauntInFlight = false;
let scoreBidAutoPassTimer = null;
let setupCountdownRenderTimer = null;
let setupCountdownRenderKey = "";
let setupCountdownExpiredSyncKey = "";
let heroFreePullCountdownTimer = null;
let throwRevealTimer = null;
let gameplayEffectTimer = null;
let doglegRevealEffects = [];
let draggedFiveEffect = null;
let largePlayEffects = [];
let heroSkillEffects = [];
let lastMutatingActionAt = 0;
let homeView = "rooms";
let profiles = [];
let profilesLoaded = false;
let profilesLoading = false;
let playerStatistics = new Map();
let playerStatisticsRows = [];
let playerStatisticsLoaded = false;
let playerStatisticsLoading = false;
let tablePlayerStatisticsLoaded = false;
let tablePlayerStatisticsLoading = false;
let tableHistoryPlayerId = "";
let historyStatus = null;
let statisticsSortKey = "total_score";
let statisticsSortDirection = "desc";
let statisticsSelectedAccountId = "";
let statisticsPlayerDetailLoadingId = "";
const statisticsPlayerDetails = new Map();
const statisticsPlayerGameLists = new Map();
const statisticsGameLogs = new Map();
let statisticsGameDate = "";
let statisticsPlayerGamesLoadingKey = "";
let statisticsGameLogId = "";
let statisticsGameLogLoadingId = "";
let statisticsGameLogView = "settlement";
const statisticsRelationshipSorts = {
  bonds: { key: "games_played", direction: "desc" },
  opponents: { key: "games_played", direction: "desc" }
};
let statisticsSeasonId = "all";
let statisticsGameMode = "pvp";
let statisticsPlayMode = "all";
let statisticsPlayerCount = "all";
let statisticsSeasons = [];
let statisticsSeasonsLoaded = false;
let statisticsSeasonInitialized = false;
let joinableRooms = [];
let joinableRoomsLoaded = false;
let joinableRoomsLoading = false;
let authState = {
  loaded: false,
  loading: false,
  configured: false,
  initialized: false,
  bootstrapRequired: false,
  account: null
};
let diamondWallet = null;
let diamondWalletLoading = false;
let diamondWalletAccountId = "";
let energyState = null;
let energyStateLoading = false;
let energyStateAccountId = "";
let energyPurchaseInFlight = false;
let achievementState = null;
let achievementStateLoading = false;
let achievementStateAccountId = "";
let achievementClaimInFlight = "";
let titleEquipInFlight = false;
let achievementFilter = "";
let achievementPageTab = "goals";
let achievementCategory = "";
let achievementVisibleCount = 24;
let pendingTitleId = null;
const recentlyClaimedAchievements = new Set();
let shopState = null;
let shopStateLoading = false;
let shopStateAccountId = "";
let shopPurchaseInFlight = "";
let avatarFrameEquipInFlight = "";
let heroHomeState = null;
let heroHomeLoading = false;
let heroHomeAccountId = "";
let heroActionInFlight = "";
let warEffortState = null;
let warEffortLoading = false;
let warEffortAccountId = "";
let warEffortDonationInFlight = "";
let warEffortActionInFlight = "";
let warEffortPendingExchange = null;
let heroCardPreviewUnitId = "";
let heroGachaResults = [];
let heroGachaResultKind = "draw";
let heroHomeTab = "production";
let heroGachaTab = "draw";
let heroCatalogFilter = "owned";
let gachaResultFilter = "all";
let gachaVisibleCount = 20;
let growthDialog = null;
let shellViewKey = "";
const homeScrollPositions = new Map();
const uiDetailsState = new Map();
const uiTaskSelections = new Map();
let battleHeroPreviewPlayerId = "";
let itemUseInFlight = "";
let adminData = null;
let adminDataLoading = false;
let adminTaunts = null;
let adminTauntsLoading = false;
let adminShop = null;
let adminShopLoading = false;
const adminOpenModules = new Set();
let homeJoinOpen = Boolean(roomFromUrl());
const stateVersionWaiters = new Set();
const dragSelectThreshold = 8;

function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || null;
  } catch {
    return null;
  }
}

function saveSession(next) {
  session = next;
  localStorage.setItem(storageKey, JSON.stringify(next));
}

function clearSession() {
  session = null;
  localStorage.removeItem(storageKey);
  if (source) source.close();
  if (scoreBidAutoPassTimer) window.clearTimeout(scoreBidAutoPassTimer);
  clearSetupCountdownRenderTimer();
  if (throwRevealTimer) window.clearTimeout(throwRevealTimer);
  if (gameplayEffectTimer) window.clearTimeout(gameplayEffectTimer);
  if (stateSyncTimer) window.clearTimeout(stateSyncTimer);
  if (stateWatchdogTimer) window.clearInterval(stateWatchdogTimer);
  if (actionDialogResumeTimer) window.clearTimeout(actionDialogResumeTimer);
  scoreBidAutoPassTimer = null;
  throwRevealTimer = null;
  gameplayEffectTimer = null;
  doglegRevealEffects = [];
  draggedFiveEffect = null;
  largePlayEffects = [];
  heroSkillEffects = [];
  document.querySelector(".hero-skill-cinematic")?.remove();
  stateSyncTimer = null;
  stateWatchdogTimer = null;
  actionDialogResumeTimer = null;
  actionPassInFlight = false;
  actionDialogTemporarilyBlocked = false;
  buryInFlight = false;
  tauntInFlight = false;
  itemUseInFlight = "";
  stateSyncInFlight = false;
  lastEventReceivedAt = 0;
  source = null;
  state = null;
  selectedCardIds = new Set();
  autoFollowSelectionKey = "";
  pendingRoomAction = "";
  for (const waiter of stateVersionWaiters) {
    window.clearTimeout(waiter.timer);
    waiter.resolve(false);
  }
  stateVersionWaiters.clear();
  throwDraftComponents = null;
  render();
}

function isSpectating() {
  return Boolean(session?.spectator || state?.spectator);
}

function setMessage(text, bad = false, autoDismiss = true) {
  if (messageTimer) window.clearTimeout(messageTimer);
  message = text;
  messageBad = bad;
  render();
  if (text && autoDismiss) {
    messageTimer = window.setTimeout(() => {
      if (message === text) {
        message = "";
        render();
      }
    }, 3000);
  }
}

function shouldHighlightNewKitty(nextState) {
  const viewerId = nextState?.viewer?.id;
  if (!viewerId) return false;
  if (nextState.stage === "jie-denghuang-skill") return Boolean(nextState.boardHeroSkills?.advanced?.canChoose && nextState.boardHeroSkills.advanced.hasDrawn);
  if (nextState.stage === "burying") return nextState.setup?.bankerId === viewerId;
  if (nextState.stage === "fry-burying") return nextState.setup?.fry?.currentPlayerId === viewerId;
  return false;
}

function applyState(nextState, options = {}) {
  const previousState = state;
  const sameRoom = previousState?.roomId && previousState.roomId === nextState?.roomId;
  const previousVersion = Number(previousState?.snapshotVersion || 0);
  const nextVersion = Number(nextState?.snapshotVersion || 0);
  if (sameRoom && previousVersion && nextVersion && nextVersion < previousVersion) return false;
  captureGameplayEffects(previousState, nextState);
  const previousHandIds = new Set((state?.hand || []).map((card) => card.id));
  state = nextState;
  syncCardSelectionForState();
  const viewerReward = nextState?.result?.playerResults
    ?.find((player) => player.playerId === nextState?.viewer?.id)
    ?.diamondReward;
  if (viewerReward?.status === "awarded" && Number.isFinite(Number(viewerReward.balanceAfter))) {
    diamondWallet = {
      ...(diamondWallet || {}),
      balance: Number(viewerReward.balanceAfter),
      rulesVersion: viewerReward.rulesVersion
    };
  }
  resolveStateVersionWaiters();
  syncThrowDraftForState();
  scheduleThrowReveal(previousState);
  if (previousState?.roomId !== nextState.roomId || nextState.stage !== "finished") {
    dismissedResultRoomId = null;
  }
  if (previousState?.stage !== "finished" && nextState.stage === "finished") {
    dismissedResultRoomId = null;
  }
  if (previousState?.stage === "finished" && nextState.stage === "lobby") {
    activeDialog = null;
    dismissedResultRoomId = null;
    selectedCardIds = new Set();
    throwDraftComponents = null;
  }
  if (previousState?.status === "dealt" && nextState.stage === "lobby") {
    resetDiamondWallet();
    resetEnergyState();
    resetAchievementState();
    resetShopState();
    resetHeroHomeState();
  }
  const roomNotice = nextState.notice?.id && nextState.notice.id !== previousState?.notice?.id
    ? nextState.notice
    : null;
  const throwNotice = throwFailureTransitionNotice(previousState, nextState);
  const notice = transitionNotice(previousState, nextState);
  const doudouNotice = doudouPointNotice(previousState, nextState);
  if (doudouNotice) setMessage(doudouNotice);
  else if (roomNotice && options.showTransitionNotice !== false) setMessage(roomNotice.text, Boolean(roomNotice.bad), true);
  else if (throwNotice && options.showTransitionNotice !== false) setMessage(throwNotice, true, true);
  else if (notice && options.showTransitionNotice !== false) setMessage(notice);
  scheduleScoreBidAutoPass();
  scheduleSetupCountdownRender();
  if (options.highlightNewKitty === false || !shouldHighlightNewKitty(nextState)) return false;
  const drawnIds = new Set(nextState.boardHeroSkills?.advanced?.drawnCardIds || []);
  const newCardIds = (nextState.hand || [])
    .filter((card) => nextState.stage === "jie-denghuang-skill" ? drawnIds.has(card.id) && !previousHandIds.has(card.id) : !previousHandIds.has(card.id))
    .map((card) => card.id);
  if (!newCardIds.length) return false;
  selectedCardIds = new Set(newCardIds);
  return true;
}

function followSelectionKey(lead) {
  if (!lead || !viewerNeedsFollow(lead) || state?.stage !== "playing" || !state.currentTrick) return "";
  return [
    state.roomId,
    state.currentTrick.number,
    state.viewer?.id || "",
    lead.suit || "mixed",
    lead.count
  ].join(":");
}

function syncCardSelectionForState() {
  const hand = state?.hand || [];
  const handIds = new Set(hand.map((card) => card.id));
  let nextSelection = [...selectedCardIds].filter((cardId) => handIds.has(cardId));
  const lead = state?.stage === "playing" ? leadInfoFromSnapshot(state.currentTrick) : null;
  const key = followSelectionKey(lead);
  if (!lead || !key) {
    selectedCardIds = new Set(nextSelection);
    autoFollowSelectionKey = "";
    return;
  }

  if (key !== autoFollowSelectionKey && lead.suit) {
    const routeCardIds = hand
      .filter((card) => playSuit(card) === lead.suit)
      .map((card) => card.id);
    if (routeCardIds.length <= lead.count) {
      const requiredIds = new Set(routeCardIds);
      nextSelection = [
        ...routeCardIds,
        ...nextSelection.filter((cardId) => !requiredIds.has(cardId))
      ];
    }
  }
  selectedCardIds = new Set(nextSelection.slice(0, lead.count));
  autoFollowSelectionKey = key;
}

function resolveStateVersionWaiters() {
  const currentVersion = Number(state?.snapshotVersion || 0);
  for (const waiter of stateVersionWaiters) {
    if (currentVersion < waiter.version) continue;
    window.clearTimeout(waiter.timer);
    stateVersionWaiters.delete(waiter);
    waiter.resolve(true);
  }
}

function waitForStateVersion(version, timeoutMs = 4000) {
  const targetVersion = Number(version || 0);
  if (!targetVersion || Number(state?.snapshotVersion || 0) >= targetVersion) return Promise.resolve(true);
  return new Promise((resolve) => {
    const waiter = { version: targetVersion, resolve, timer: null };
    waiter.timer = window.setTimeout(() => {
      stateVersionWaiters.delete(waiter);
      resolve(false);
    }, timeoutMs);
    stateVersionWaiters.add(waiter);
  });
}

function snapshotTricks(snapshot) {
  if (!snapshot) return [];
  return [...(snapshot.trickHistory || []), ...(snapshot.currentTrick ? [snapshot.currentTrick] : [])];
}

function findPlayedCard(snapshot, playerId, matcher) {
  const tricks = snapshotTricks(snapshot);
  for (let trickIndex = tricks.length - 1; trickIndex >= 0; trickIndex -= 1) {
    const play = (tricks[trickIndex].plays || []).find((item) => item.playerId === playerId && item.played);
    const card = play?.cards?.find(matcher);
    if (card) return card;
  }
  return null;
}

function captureGameplayEffects(previousState, nextState) {
  const nowMs = Date.now();
  doglegRevealEffects = doglegRevealEffects.filter((effect) => effect.until > nowMs);
  largePlayEffects = largePlayEffects.filter((effect) => effect.until > nowMs);
  heroSkillEffects = heroSkillEffects.filter((effect) => effect.until > nowMs);
  if (["hero-selecting", "lobby"].includes(nextState?.stage)) heroSkillEffects = [];

  if (previousState?.roomId === nextState?.roomId) {
    const skillKeys = new Set(heroSkillEffects.map((effect) => effect.key));
    for (const effect of detectNewHeroSkillEffects(previousState, nextState)) {
      if (skillKeys.has(effect.key)) continue;
      const startsAt = Math.max(nowMs, heroSkillEffects.at(-1)?.until || 0);
      heroSkillEffects.push({ ...effect, startsAt, until: startsAt + 1650 });
      skillKeys.add(effect.key);
    }
    const activeKeys = new Set(largePlayEffects.map((effect) => effect.key));
    largePlayEffects.push(...detectNewLargePlayEffects(previousState, nextState, nowMs)
      .filter((effect) => !activeKeys.has(effect.key)));
    const newDraggedFiveEffects = detectNewDraggedFiveEffects(previousState, nextState, nowMs);

    const previousDoglegs = new Set(previousState.setup?.doglegPlayerIds || []);
    const nextDoglegs = new Set(nextState.setup?.doglegPlayerIds || []);
    if (nextState.setup?.doglegMode === "dynamic"
      || nextState.setup?.doglegMode === "hidden"
      || nextState.setup?.doglegMode === "random-order") {
      const previousSequence = Number(previousState.setup?.doglegHitSequence) || 0;
      (nextState.setup?.doglegHits || [])
        .filter((hit) => Number(hit.sequence) > previousSequence)
        .forEach((hit) => {
          doglegRevealEffects.push({
            playerId: hit.playerId,
            cardId: hit.cardId || null,
            roleChanged: !previousDoglegs.has(hit.playerId) && nextDoglegs.has(hit.playerId),
            until: nowMs + 900
          });
        });
    } else {
      const doglegCard = nextState.setup?.doglegCard;
      (nextState.setup?.doglegPlayerIds || [])
        .filter((playerId) => !previousDoglegs.has(playerId))
        .forEach((playerId) => {
          const card = findPlayedCard(nextState, playerId, (item) =>
            item.type === doglegCard?.type && item.suit === doglegCard?.suit && item.rank === doglegCard?.rank
          );
          doglegRevealEffects.push({ playerId, cardId: card?.id || null, roleChanged: true, until: nowMs + 900 });
        });
    }

    if (draggedFiveEffect) {
      const currentTrick = nextState.currentTrick;
      const nextRoundStarted = currentTrick
        && currentTrick.number !== draggedFiveEffect.trickNumber
        && (currentTrick.plays || []).some((play) => play.played && play.cards?.length);
      if (nextRoundStarted || nextState.status === "lobby") draggedFiveEffect = null;
    }

    if (newDraggedFiveEffects.length && nextState.status !== "lobby") {
      const trickNumber = Math.max(...newDraggedFiveEffects.map((effect) => effect.trickNumber));
      const latestEffects = newDraggedFiveEffects.filter((effect) => effect.trickNumber === trickNumber);
      const previousEntries = draggedFiveEffect?.trickNumber === trickNumber ? draggedFiveEffect.entries : [];
      const entriesByKey = new Map(previousEntries.map((entry) => [`${entry.playerId}:${entry.cardId}`, entry]));
      latestEffects.forEach((effect) => entriesByKey.set(`${effect.playerId}:${effect.cardId}`, effect));
      draggedFiveEffect = {
        trickNumber,
        entries: [...entriesByKey.values()],
        animateUntil: Math.max(...latestEffects.map((effect) => effect.until))
      };
    }
  } else {
    doglegRevealEffects = [];
    draggedFiveEffect = null;
    largePlayEffects = [];
    heroSkillEffects = [];
  }
  scheduleGameplayEffectEnd();
}

function scheduleGameplayEffectEnd() {
  if (gameplayEffectTimer) window.clearTimeout(gameplayEffectTimer);
  gameplayEffectTimer = null;
  const nowMs = Date.now();
  const expirations = doglegRevealEffects.map((effect) => effect.until);
  if (draggedFiveEffect?.animateUntil > nowMs) expirations.push(draggedFiveEffect.animateUntil);
  expirations.push(...largePlayEffects.map((effect) => effect.until));
  expirations.push(...heroSkillEffects.flatMap((effect) => [effect.startsAt, effect.until]));
  const nextExpiration = expirations.filter((value) => value > nowMs).sort((a, b) => a - b)[0];
  if (!nextExpiration) return;
  gameplayEffectTimer = window.setTimeout(() => {
    gameplayEffectTimer = null;
    const currentTime = Date.now();
    doglegRevealEffects = doglegRevealEffects.filter((effect) => effect.until > currentTime);
    largePlayEffects = largePlayEffects.filter((effect) => effect.until > currentTime);
    heroSkillEffects = heroSkillEffects.filter((effect) => effect.until > currentTime);
    if (draggedFiveEffect?.animateUntil <= currentTime) draggedFiveEffect.animateUntil = 0;
    render();
    scheduleGameplayEffectEnd();
  }, Math.max(0, nextExpiration - nowMs) + 20);
}

function transitionNotice(previousState, nextState) {
  if (!previousState || !nextState || previousState.roomId !== nextState.roomId) return "";
  if (nextState.setup?.doglegMode === "dynamic") {
    const previousSequence = Number(previousState.setup?.doglegHitSequence) || 0;
    const hits = (nextState.setup?.doglegHits || []).filter((hit) => Number(hit.sequence) > previousSequence);
    const latestHit = hits[hits.length - 1];
    if (latestHit) {
      const name = nextState.players?.find((player) => player.id === latestHit.playerId)?.name || "玩家";
      const currentNames = (nextState.setup?.doglegPlayerNames || []).join("、") || "暂无";
      return `${name} 打出狗腿牌，获得第 ${latestHit.count} 个狗腿标记。当前狗腿：${currentNames}。`;
    }
  }
  if (nextState.setup?.doglegMode === "random-order") {
    const previousSequence = Number(previousState.setup?.doglegHitSequence) || 0;
    const hits = (nextState.setup?.doglegHits || []).filter((hit) => Number(hit.sequence) > previousSequence);
    const latestHit = hits[hits.length - 1];
    if (latestHit) {
      const name = nextState.players?.find((player) => player.id === latestHit.playerId)?.name || "玩家";
      return latestHit.becameDogleg
        ? `${name} 第 ${latestHit.sequence} 次有效打出顺位狗腿牌，命中顺位并成为狗腿。`
        : `${name} 第 ${latestHit.sequence} 次有效打出顺位狗腿牌，未命中生效顺位。`;
    }
  }
  const previousDoglegs = new Set(previousState.setup?.doglegPlayerIds || []);
  const newDoglegIds = (nextState.setup?.doglegPlayerIds || []).filter((playerId) => !previousDoglegs.has(playerId));
  if (newDoglegIds.length) {
    const names = newDoglegIds
      .map((playerId) => nextState.players?.find((player) => player.id === playerId)?.name)
      .filter(Boolean);
    if (names.length) return `${names.join("、")} 打出狗腿牌，成为狗腿。`;
  }
  const draggedNotices = [];
  (nextState.players || []).forEach((player) => {
    const previous = previousState.players?.find((item) => item.id === player.id);
    if (!previous) return;
    const redDelta = (player.draggedRedFives || 0) - (previous.draggedRedFives || 0);
    const diamondDelta = (player.draggedDiamondFives || 0) - (previous.draggedDiamondFives || 0);
    if (redDelta > 0) draggedNotices.push(`${player.name} 被拖红五 ${redDelta} 张`);
    if (diamondDelta > 0) draggedNotices.push(`${player.name} 被拖方五 ${diamondDelta} 张`);
  });
  if (draggedNotices.length) return draggedNotices.join("，");
  if (previousState.stage === nextState.stage) return "";
  if (previousState.stage === RESTART_CARD_STAGE && nextState.stage === SHEN_BIESAN_SKILL_STAGE) {
    return "重开卡阶段结束，进入偷梁换柱发动阶段。";
  }
  if ((previousState.stage === RESTART_CARD_STAGE || previousState.stage === SHEN_BIESAN_SKILL_STAGE) && nextState.stage === OTHER_CARDS_STAGE) {
    return "英雄技能选择结束，进入其他卡牌使用阶段。";
  }
  if (previousState.stage === SHEN_BIESAN_SKILL_STAGE && nextState.stage === "score-bidding") {
    return "偷梁换柱选择结束，开始叫庄。";
  }
  if (previousState.stage === OTHER_CARDS_STAGE && nextState.stage === "score-bidding") {
    return "其他卡牌选择结束，开始叫庄。";
  }
  if (previousState.stage === "bidding" && nextState.stage === "burying") {
    return `叫主成功：${nextState.setup?.bankerName || "庄家"} 成为庄家，已拿底等待贴底。`;
  }
  if (previousState.stage === "score-bidding" && nextState.stage === "yokoyama-skill") {
    const score = nextState.setup?.scoreBid?.currentScore || "";
    return `叫分结束：${nextState.setup?.bankerName || "庄家"} ${score ? `以 ${score} 分` : ""}成为庄家，进入斗转星移发动阶段。`;
  }
  if ((previousState.stage === "score-bidding" || previousState.stage === "yokoyama-skill") && nextState.stage === "trump-selecting") {
    const score = nextState.setup?.scoreBid?.currentScore || "";
    return `叫分结束：${nextState.setup?.bankerName || "庄家"} ${score ? `以 ${score} 分` : ""}成为庄家，等待选择主花色。`;
  }
  if (previousState.stage === "trump-selecting" && nextState.stage === "burying") {
    return `定主成功：${nextState.setup?.bankerName || "庄家"} 已拿底等待贴底。`;
  }
  if (previousState.stage === "burying" && nextState.stage === "shen-haohao-skill") {
    return "贴底完成，进入神 · 浩浩的丹书铁券发动阶段。";
  }
  if (previousState.stage === "shen-haohao-skill" && nextState.stage === "frying") {
    return "丹书铁券发动阶段结束，开始炒底。";
  }
  if ((previousState.stage === "frying" || previousState.stage === "fry-burying") && nextState.stage === "dogleg") {
    const trump = nextState.setup?.currentTrumpSuitName || nextState.setup?.trumpSuitName || "随机花色";
    return `炒底结束：主牌确定为${trump}，等待庄家选择狗腿牌。`;
  }
  if ((previousState.stage === "frying" || previousState.stage === "fry-burying")
    && nextState.stage === "playing"
    && (nextState.setup?.doglegMode === "dynamic"
      || nextState.setup?.doglegMode === "hidden"
      || nextState.setup?.doglegMode === "random-order")
    && Number(nextState.setup?.doglegNeeded) > 0) {
    const trump = nextState.setup?.currentTrumpSuitName || nextState.setup?.trumpSuitName || "主牌";
    const modeName = nextState.setup?.doglegMode === "hidden"
      ? "暗狗腿"
      : nextState.setup?.doglegMode === "random-order" ? "顺位狗腿" : "动态狗腿";
    return `炒底结束：主牌确定为${trump}，${modeName}已生效，开始出牌。`;
  }
  if (previousState.stage === "dogleg" && nextState.stage === "playing") {
    const trump = nextState.setup?.currentTrumpSuitName || nextState.setup?.trumpSuitName || "主牌";
    return `开始出牌：主牌为${trump}。`;
  }
  if (previousState.stage === "playing" && nextState.stage === "finished") {
    const result = nextState.result || {};
    const doglegCount = (result.playerResults || []).filter((player) => player.role === "狗腿").length;
    const doglegText = doglegCount
      ? `，狗腿每人 ${signedScore(result.doglegEachScoreText ?? result.bankerEachScoreText, result.doglegEachScore ?? result.bankerEachScore)} 分`
      : "";
    const outcome = result.winnerTeam ? `${result.winnerTeamName || "胜方"}获胜` : "双方平局";
    return `本局结束：${outcome}；闲家每人 ${signedScore(result.idleEachScoreText, result.idleEachScore)} 分，庄家 ${signedScore(result.bankerScoreText ?? result.bankerEachScoreText, result.bankerScore ?? result.bankerEachScore)} 分${doglegText}。`;
  }
  return "";
}

function throwFailureEntries() {
  if (!state) return [];
  const tricks = [...(state.trickHistory || [])];
  if (state.currentTrick && !tricks.some((trick) => trick.number === state.currentTrick.number)) {
    tricks.push(state.currentTrick);
  }
  return tricks.flatMap((trick) => (trick.plays || [])
    .filter((play) => play.throwFailed && play.throwRevealUntil)
    .map((play) => ({
      trickNumber: trick.number,
      play,
      revealAt: new Date(play.throwRevealUntil).getTime()
    })))
    .filter((entry) => Number.isFinite(entry.revealAt));
}

function isThrowAttemptVisible(play) {
  if (play?.throwDisplayPhase) return play.throwDisplayPhase === "attempt";
  return Boolean(
    play?.throwFailed &&
    play.throwAttemptCards?.length &&
    play.throwRevealUntil &&
    Date.now() < new Date(play.throwRevealUntil).getTime()
  );
}

function displayedPlayCards(play) {
  return isThrowAttemptVisible(play) ? play.throwAttemptCards : (play.cards || []);
}

function snapshotPlays(snapshot) {
  if (!snapshot) return [];
  const tricks = [...(snapshot.trickHistory || [])];
  if (snapshot.currentTrick && !tricks.some((trick) => trick.number === snapshot.currentTrick.number)) {
    tricks.push(snapshot.currentTrick);
  }
  return tricks.flatMap((trick) => (trick.plays || []).map((play) => ({ trickNumber: trick.number, play })));
}

function throwFailureTransitionNotice(previousState, nextState) {
  if (!previousState || previousState.roomId !== nextState?.roomId) return "";
  const previousPhases = new Map(snapshotPlays(previousState).map(({ trickNumber, play }) => [
    `${trickNumber}:${play.playerId}:${play.at || ""}`,
    play.throwDisplayPhase || ""
  ]));
  const revealed = snapshotPlays(nextState).find(({ trickNumber, play }) =>
    play.throwFailed &&
    play.throwDisplayPhase === "failed" &&
    previousPhases.get(`${trickNumber}:${play.playerId}:${play.at || ""}`) === "attempt"
  );
  return revealed ? `${revealed.play.playerName} 甩牌失败，已自动改出被压过的牌型。` : "";
}

function scheduleThrowReveal() {
  if (throwRevealTimer) window.clearTimeout(throwRevealTimer);
  throwRevealTimer = null;
  const entries = throwFailureEntries();
  const nowMs = Date.now();
  const nextEntry = entries
    .filter((entry) => entry.revealAt > nowMs)
    .sort((a, b) => a.revealAt - b.revealAt)[0];
  if (!nextEntry) return;
  throwRevealTimer = window.setTimeout(() => {
    throwRevealTimer = null;
    render();
  }, Math.max(0, nextEntry.revealAt - nowMs) + 30);
}

function hasCompleteKittySelection() {
  if (!shouldHighlightNewKitty(state)) return false;
  if (selectedCardIds.size !== state.kittySize) return false;
  const handIds = new Set((state.hand || []).map((card) => card.id));
  return [...selectedCardIds].every((cardId) => handIds.has(cardId));
}

function clearSelectionUnlessKitty(highlighted) {
  if (!highlighted && !hasCompleteKittySelection()) selectedCardIds = new Set();
}

function roomFromUrl() {
  const params = new URLSearchParams(location.search);
  return (params.get("room") || "").toUpperCase();
}

function shareUrl(roomId) {
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("room", roomId);
  return url.toString();
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || "请求失败");
    error.data = data;
    error.status = res.status;
    throw error;
  }
  rememberAvatarFrameAssets(data?.products);
  return data;
}

function rememberAvatarFrameAssets(products) {
  (Array.isArray(products) ? products : []).forEach((product) => {
    if (product?.productType !== "avatar_frame") return;
    const assetKey = String(product.assetKey || "");
    const assetUrl = String(product.assetUrl || "");
    if (/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(assetKey) && /^https:\/\//.test(assetUrl)) {
      avatarFrameAssets.set(assetKey, assetUrl);
    }
  });
}

function avatarFrameAssetUrl(value) {
  return avatarFrameAssets.get(String(value || "")) || "";
}

function ensureAvatarFrameAssets() {
  if (avatarFrameAssetsLoaded || avatarFrameAssetsLoading) return;
  avatarFrameAssetsLoading = true;
  api("/api/avatar-frames")
    .then((data) => {
      rememberAvatarFrameAssets(data?.products);
      avatarFrameAssetsLoaded = true;
      render();
    })
    .catch(() => {})
    .finally(() => {
      avatarFrameAssetsLoading = false;
    });
}

function ensureAuth(force = false) {
  if (!force && (authState.loaded || authState.loading)) return;
  authState.loading = true;
  api("/api/auth/status")
    .then((data) => {
      authState = { ...data, loaded: true, loading: false };
      render();
    })
    .catch((error) => {
      authState = { ...authState, loaded: true, loading: false };
      setMessage(error.message || "账号状态加载失败", true);
    });
}

function resetDiamondWallet() {
  diamondWallet = null;
  diamondWalletLoading = false;
  diamondWalletAccountId = "";
}

function resetEnergyState() {
  energyState = null;
  energyStateLoading = false;
  energyStateAccountId = "";
  energyPurchaseInFlight = false;
}

function resetAchievementState() {
  achievementState = null;
  achievementStateLoading = false;
  achievementStateAccountId = "";
  achievementClaimInFlight = "";
  titleEquipInFlight = false;
  achievementFilter = "";
  achievementCategory = "";
  achievementPageTab = "goals";
  achievementVisibleCount = 24;
  pendingTitleId = null;
  recentlyClaimedAchievements.clear();
}

function resetShopState() {
  shopState = null;
  shopStateLoading = false;
  shopStateAccountId = "";
  shopPurchaseInFlight = "";
  avatarFrameEquipInFlight = "";
}

function resetHeroHomeState() {
  heroHomeState = null;
  heroHomeLoading = false;
  heroHomeAccountId = "";
  heroActionInFlight = "";
  heroGachaResults = [];
  heroGachaResultKind = "draw";
  growthDialog = null;
  heroHomeTab = "production";
  heroGachaTab = "draw";
  heroCatalogFilter = "owned";
  homeScrollPositions.clear();
  uiDetailsState.clear();
  uiTaskSelections.clear();
  pendingHeroPointExchanges.clear();
}

function resetWarEffortState() {
  warEffortState = null;
  warEffortLoading = false;
  warEffortAccountId = "";
  warEffortDonationInFlight = "";
  warEffortActionInFlight = "";
  warEffortPendingExchange = null;
}

function requestId() {
  return globalThis.crypto?.randomUUID?.() || `request-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function ensureShopState(force = false) {
  const account = authState.account;
  if (!account || account.role !== "player") {
    if (shopStateAccountId) resetShopState();
    return;
  }
  if (shopStateAccountId !== account.id) {
    resetShopState();
    shopStateAccountId = account.id;
  }
  if (shopStateLoading || (!force && shopState)) return;
  shopStateLoading = true;
  api("/api/shop/me")
    .then((data) => {
      if (authState.account?.id !== account.id) return;
      shopState = data;
      shopStateLoading = false;
      render();
    })
    .catch((error) => {
      if (authState.account?.id !== account.id) return;
      shopStateLoading = false;
      shopState = { unavailable: true, products: [], entitlements: {}, inventory: {} };
      if (homeView === "shop" || homeView === "inventory") setMessage(error.message || "商城与背包暂不可用", true);
      render();
    });
}

function ensureDiamondWallet(force = false) {
  const account = authState.account;
  if (!account || account.role !== "player") {
    if (diamondWalletAccountId) resetDiamondWallet();
    return;
  }
  if (diamondWalletAccountId !== account.id) {
    diamondWallet = null;
    diamondWalletLoading = false;
    diamondWalletAccountId = account.id;
  }
  if (diamondWalletLoading || (!force && diamondWallet)) return;
  diamondWalletLoading = true;
  api("/api/diamonds/me?limit=10")
    .then((data) => {
      if (authState.account?.id !== account.id) return;
      diamondWallet = data;
      diamondWalletLoading = false;
      render();
    })
    .catch(() => {
      if (authState.account?.id !== account.id) return;
      diamondWalletLoading = false;
      diamondWallet = { unavailable: true };
      render();
    });
}

function ensureEnergyState(force = false) {
  const account = authState.account;
  if (!account || account.role !== "player") {
    if (energyStateAccountId) resetEnergyState();
    return;
  }
  if (energyStateAccountId !== account.id) {
    resetEnergyState();
    energyStateAccountId = account.id;
  }
  if (energyStateLoading || (!force && energyState)) return;
  energyStateLoading = true;
  api("/api/energy/me")
    .then((data) => {
      if (authState.account?.id !== account.id) return;
      energyState = data;
      energyStateLoading = false;
      if (diamondWallet && Number.isFinite(Number(data.balance))) diamondWallet.balance = Number(data.balance);
      render();
    })
    .catch((error) => {
      if (authState.account?.id !== account.id) return;
      energyStateLoading = false;
      energyState = { unavailable: true };
      if (homeView === "achievements") setMessage(error.message || "体力暂不可用", true);
      render();
    });
}

function ensureAchievementState(force = false) {
  const account = authState.account;
  if (!account || account.role !== "player") {
    if (achievementStateAccountId) resetAchievementState();
    return;
  }
  if (achievementStateAccountId !== account.id) {
    resetAchievementState();
    achievementStateAccountId = account.id;
  }
  if (achievementStateLoading || (!force && achievementState)) return;
  achievementStateLoading = true;
  api("/api/achievements/me")
    .then((data) => {
      if (authState.account?.id !== account.id) return;
      achievementState = data;
      achievementStateLoading = false;
      render();
    })
    .catch((error) => {
      if (authState.account?.id !== account.id) return;
      achievementStateLoading = false;
      achievementState = { unavailable: true, achievements: [], ownedTitles: [] };
      if (homeView === "achievements") setMessage(error.message || "成就暂不可用", true);
      render();
    });
}

function ensureHeroHomeState(force = false) {
  const account = authState.account;
  if (!account || account.role !== "player") {
    if (heroHomeAccountId) resetHeroHomeState();
    return;
  }
  if (heroHomeAccountId !== account.id) {
    resetHeroHomeState();
    heroHomeAccountId = account.id;
  }
  if (heroHomeLoading || (!force && heroHomeState)) return;
  heroHomeLoading = true;
  api("/api/heroes/me")
    .then((data) => {
      if (authState.account?.id !== account.id) return;
      heroHomeState = data;
      heroHomeLoading = false;
      if (diamondWallet) diamondWallet.balance = data.balance;
      render();
    })
    .catch((error) => {
      if (authState.account?.id !== account.id) return;
      heroHomeLoading = false;
      heroHomeState = { unavailable: true, regions: [], units: [], ownedUnits: [] };
      if (["hero-home", "hero-catalog", "hero-gacha"].includes(homeView)) {
        setMessage(error.message || "英雄家园暂不可用", true);
      }
      render();
    });
}

function ensureWarEffortState(force = false) {
  const account = authState.account;
  if (!account || account.role !== "player") {
    if (warEffortAccountId) resetWarEffortState();
    return;
  }
  if (warEffortAccountId !== account.id) {
    resetWarEffortState();
    warEffortAccountId = account.id;
  }
  if (warEffortLoading || (!force && warEffortState)) return;
  warEffortLoading = true;
  api("/api/war-effort")
    .then((data) => {
      if (authState.account?.id !== account.id) return;
      warEffortState = data;
      warEffortLoading = false;
      render();
    })
    .catch((error) => {
      if (authState.account?.id !== account.id) return;
      warEffortLoading = false;
      warEffortState = { unavailable: true };
      if (homeView === "war-effort") setMessage(error.message || "全服任务暂不可用", true);
      render();
    });
}

async function refreshAuth() {
  const data = await api("/api/auth/status");
  authState = { ...data, loaded: true, loading: false };
  return authState;
}

function ensureAdminData(force = false) {
  if (authState.account?.role !== "admin" || adminDataLoading || (!force && adminData)) return;
  adminDataLoading = true;
  api("/api/admin/accounts")
    .then((data) => {
      adminData = data;
      profiles = data.profiles || profiles;
      profilesLoaded = true;
      adminDataLoading = false;
      render();
    })
    .catch((error) => {
      adminDataLoading = false;
      setMessage(error.message || "管理员数据加载失败", true);
    });
}

function ensureAdminTaunts(force = false) {
  if (authState.account?.role !== "admin" || adminTauntsLoading || (!force && adminTaunts)) return;
  adminTauntsLoading = true;
  api("/api/admin/taunts")
    .then((data) => {
      adminTaunts = data;
      adminTauntsLoading = false;
      render();
    })
    .catch((error) => {
      adminTauntsLoading = false;
      setMessage(error.message || "嘲讽词读取失败", true);
    });
}

function ensureAdminShop(force = false) {
  if (authState.account?.role !== "admin" || adminShopLoading || (!force && adminShop)) return;
  adminShopLoading = true;
  api("/api/admin/shop")
    .then((data) => {
      adminShop = data;
      adminShopLoading = false;
      render();
    })
    .catch((error) => {
      adminShopLoading = false;
      setMessage(error.message || "商城管理数据读取失败", true);
    });
}

async function loginAccount(event) {
  event.preventDefault();
  const form = new FormData(event.target.closest("form"));
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: form.get("username"), password: form.get("password") })
    });
    authState.account = data.account;
    authState.loaded = true;
    resetDiamondWallet();
    resetEnergyState();
    resetAchievementState();
    resetShopState();
    resetHeroHomeState();
    resetWarEffortState();
    homeView = data.account?.role === "admin" ? "admin" : "rooms";
    adminData = null;
    adminTaunts = null;
    adminShop = null;
    adminOpenModules.clear();
    setMessage(`已登录：${data.account?.profile?.name || data.account?.username || "账号"}`);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function logoutAccount() {
  try {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
  } catch {
    // Local account state can still be cleared if the service restarts.
  }
  authState.account = null;
  resetDiamondWallet();
  resetEnergyState();
  resetAchievementState();
  resetShopState();
  resetHeroHomeState();
  resetWarEffortState();
  adminData = null;
  adminTaunts = null;
  adminTauntsLoading = false;
  adminShop = null;
  adminShopLoading = false;
  adminOpenModules.clear();
  homeView = "rooms";
  setMessage("已退出账号。", false);
  render();
}

async function changeAccountPassword(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const form = new FormData(formEl);
  if (form.get("newPassword") !== form.get("confirmPassword")) return setMessage("两次输入的新密码不一致", true);
  try {
    await api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ currentPassword: form.get("currentPassword"), newPassword: form.get("newPassword") })
    });
    formEl.reset();
    setMessage("密码已修改。", false);
  } catch (error) {
    setMessage(error.message, true);
  }
}

function imageElementForFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("无法读取头像图片"));
    };
    image.src = url;
  });
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function blobDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("头像处理失败"));
    reader.readAsDataURL(blob);
  });
}

async function prepareAvatarDataUrl(file) {
  if (!file?.type?.startsWith("image/")) throw new Error("请选择图片文件");
  if (file.size > 10 * 1024 * 1024) throw new Error("原始图片不能超过 10MB");
  const image = await imageElementForFile(file);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d", { alpha: false });
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const sourceX = (image.naturalWidth - side) / 2;
  const sourceY = (image.naturalHeight - side) / 2;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 256, 256);
  context.drawImage(image, sourceX, sourceY, side, side, 0, 0, 256, 256);
  let blob = await canvasBlob(canvas, "image/webp", 0.82);
  if (!blob || blob.size > 280_000) blob = await canvasBlob(canvas, "image/jpeg", 0.76);
  if (!blob || blob.size > 280_000) blob = await canvasBlob(canvas, "image/jpeg", 0.58);
  if (!blob || blob.size > 300_000) throw new Error("头像压缩后仍然过大，请换一张图片");
  return blobDataUrl(blob);
}

async function prepareAvatarFrameDataUrl(file) {
  if (!(file instanceof File) || !file.size) throw new Error("请选择头像框 PNG 文件");
  if (file.type !== "image/png") throw new Error("头像框只支持 PNG 格式");
  if (file.size > 1_200_000) throw new Error("头像框文件不能超过 1.2MB");
  const image = await imageElementForFile(file);
  if (image.naturalWidth !== 512 || image.naturalHeight !== 512) {
    throw new Error("头像框必须是 512 × 512 px");
  }
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.clearRect(0, 0, 512, 512);
  context.drawImage(image, 0, 0, 512, 512);
  const pixels = context.getImageData(0, 0, 512, 512).data;
  let hasVisibleFramePixel = false;
  for (let y = 0; y < 512; y += 1) {
    for (let x = 0; x < 512; x += 1) {
      const alpha = pixels[(y * 512 + x) * 4 + 3];
      const insideOuterClearance = x < 8 || x >= 504 || y < 8 || y >= 504;
      if (insideOuterClearance && alpha !== 0) {
        throw new Error("头像框四边 8 px 必须完全透明");
      }
      if (!insideOuterClearance && alpha > 0) hasVisibleFramePixel = true;
    }
  }
  if (!hasVisibleFramePixel) throw new Error("头像框没有可见的框体内容");
  return blobDataUrl(file);
}

async function previewAvatarFrameUpload(input) {
  const formEl = input.closest('form[data-form="upload-avatar-frame"]');
  const previewEl = formEl?.querySelector("[data-avatar-frame-upload-preview]");
  const statusEl = formEl?.querySelector("[data-avatar-frame-upload-status]");
  const file = input.files?.[0];
  if (!previewEl || !statusEl) return;
  previewEl.hidden = true;
  statusEl.className = "avatar-frame-upload-status";
  statusEl.textContent = file ? "正在检查素材…" : "选择 PNG 后显示预览。";
  if (!file) return;
  try {
    const dataUrl = await prepareAvatarFrameDataUrl(file);
    previewEl.querySelectorAll("[data-avatar-frame-preview-image]").forEach((image) => {
      image.src = dataUrl;
    });
    previewEl.hidden = false;
    statusEl.classList.add("good");
    statusEl.textContent = "文件自动检查通过，请再确认框体闭合、叠加顺序和各尺寸效果。";
  } catch (error) {
    statusEl.classList.add("bad");
    statusEl.textContent = error.message;
  }
}

async function uploadOwnAvatar(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const file = new FormData(formEl).get("avatar");
  if (!(file instanceof File) || !file.size) return setMessage("请选择新头像", true);
  try {
    const avatarDataUrl = await prepareAvatarDataUrl(file);
    const data = await api("/api/auth/avatar", {
      method: "POST",
      body: JSON.stringify({ avatarDataUrl })
    });
    authState.account = data.account;
    profiles = profiles.map((profile) => profile.id === data.player.id ? data.player : profile);
    formEl.reset();
    setMessage("头像已更新，7 天后可以再次更换。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function uploadAvatarFrame(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const form = new FormData(formEl);
  try {
    const avatarFrameDataUrl = await prepareAvatarFrameDataUrl(form.get("avatarFrame"));
    const data = await api("/api/admin/avatar-frames", {
      method: "POST",
      body: JSON.stringify({
        assetKey: form.get("assetKey"),
        name: form.get("name"),
        description: form.get("description"),
        price: Number(form.get("price")),
        isListed: Boolean(form.get("isListed")),
        specConfirmed: Boolean(form.get("specConfirmed")),
        avatarFrameDataUrl
      })
    });
    adminShop = { products: data.products || [], accounts: data.accounts || [] };
    formEl.reset();
    setMessage(data.product?.isListed ? "头像框已校验、上传并上架。" : "头像框已校验并上传，当前为草稿；可在商品设置中上架。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function createManagedAccount(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const form = new FormData(formEl);
  try {
    const data = await api("/api/admin/accounts", {
      method: "POST",
      body: JSON.stringify({
        displayName: form.get("displayName"),
        username: form.get("username"),
        password: form.get("password")
      })
    });
    adminData = data;
    profiles = data.profiles || profiles;
    adminTaunts = null;
    formEl.reset();
    setMessage("玩家账号已创建。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

function tauntPayloadFromContainer(container) {
  return {
    text: container.querySelector('input[name="text"]')?.value || "",
    enabled: Boolean(container.querySelector('input[name="enabled"]')?.checked),
    availableToAll: Boolean(container.querySelector('input[name="availableToAll"]')?.checked),
    accountIds: [...container.querySelectorAll('input[name="accountIds"]:checked:not(:disabled)')].map((input) => input.value)
  };
}

function setModuleSaveState(formEl, saving) {
  const button = formEl?.querySelector("[data-module-save]");
  if (!button) return;
  if (saving) {
    button.dataset.idleLabel = button.textContent;
    button.textContent = "保存中…";
    button.disabled = true;
    return;
  }
  button.textContent = button.dataset.idleLabel || "保存";
  button.disabled = false;
}

async function createManagedTaunt(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  try {
    adminTaunts = await api("/api/admin/taunts", {
      method: "POST",
      body: JSON.stringify(tauntPayloadFromContainer(formEl))
    });
    formEl.reset();
    syncTauntAudienceInputs(formEl);
    setMessage("嘲讽词已添加。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function saveManagedTaunts(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const rows = [...formEl.querySelectorAll("[data-taunt-row]")];
  if (!rows.length) return setMessage("暂无可保存的嘲讽词。", true);
  setModuleSaveState(formEl, true);
  try {
    let latest = adminTaunts;
    for (const row of rows) {
      latest = await api(`/api/admin/taunts/${encodeURIComponent(row.dataset.tauntId || "")}`, {
        method: "PATCH",
        body: JSON.stringify(tauntPayloadFromContainer(row))
      });
    }
    adminTaunts = latest;
    setMessage(`已统一保存 ${rows.length} 条嘲讽词设置。`, false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    setModuleSaveState(formEl, false);
  }
}

async function deleteManagedTaunt(tauntId) {
  if (!tauntId || !window.confirm("确定删除这条嘲讽词吗？删除后所有玩家立即不可再用。")) return;
  try {
    adminTaunts = await api(`/api/admin/taunts/${encodeURIComponent(tauntId)}`, {
      method: "DELETE"
    });
    setMessage("嘲讽词已删除。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

function syncTauntAudienceInputs(formEl) {
  if (!formEl) return;
  const availableToAll = Boolean(formEl.querySelector('input[name="availableToAll"]')?.checked);
  formEl.querySelectorAll('input[name="accountIds"]').forEach((input) => {
    input.disabled = availableToAll;
  });
}

function updateTauntAudienceSummary(container) {
  if (!container) return;
  const availableToAll = Boolean(container.querySelector('input[name="availableToAll"]')?.checked);
  const selectedCount = [...container.querySelectorAll('input[name="accountIds"]')]
    .filter((input) => input.checked).length;
  const summary = container.querySelector("[data-taunt-audience-summary]");
  if (summary) summary.textContent = availableToAll ? "所有玩家" : `指定 ${selectedCount} 人`;
}

async function toggleManagedAccount(accountId, enabled) {
  try {
    adminData = await api(`/api/admin/accounts/${encodeURIComponent(accountId)}`, {
      method: "PATCH",
      body: JSON.stringify({ enabled })
    });
    adminTaunts = null;
    setMessage(enabled ? "账号已启用。" : "账号已停用。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function resetManagedPassword(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const accountId = formEl.dataset.accountId;
  const password = new FormData(formEl).get("password");
  try {
    await api(`/api/admin/accounts/${encodeURIComponent(accountId)}/password`, {
      method: "POST",
      body: JSON.stringify({ password })
    });
    formEl.reset();
    setMessage("密码已重置。", false);
  } catch (error) {
    setMessage(error.message, true);
  }
}

function seasonPayloadFromContainer(container) {
  const startsAt = String(container.querySelector('[name="startsAt"]')?.value || "");
  const endsAt = String(container.querySelector('[name="endsAt"]')?.value || "");
  return {
    name: container.querySelector('[name="name"]')?.value || "",
    startsAt: startsAt ? new Date(startsAt).toISOString() : "",
    endsAt: endsAt ? new Date(endsAt).toISOString() : null
  };
}

async function saveSeasonForm(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  try {
    const data = await api("/api/admin/seasons", {
      method: "POST",
      body: JSON.stringify(seasonPayloadFromContainer(formEl))
    });
    statisticsSeasons = data.seasons || [];
    statisticsSeasonsLoaded = true;
    playerStatisticsLoaded = false;
    statisticsPlayerDetails.clear();
    formEl.reset();
    setMessage("赛季已创建。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function saveManagedSeasons(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const rows = [...formEl.querySelectorAll("[data-season-id]")];
  if (!rows.length) return setMessage("暂无可保存的赛季。", true);
  setModuleSaveState(formEl, true);
  try {
    let data = { seasons: statisticsSeasons };
    for (const row of rows) {
      data = await api(`/api/admin/seasons/${encodeURIComponent(row.dataset.seasonId || "")}`, {
        method: "PATCH",
        body: JSON.stringify(seasonPayloadFromContainer(row))
      });
    }
    statisticsSeasons = data.seasons || [];
    statisticsSeasonsLoaded = true;
    playerStatisticsLoaded = false;
    statisticsPlayerDetails.clear();
    setMessage(`已统一保存 ${rows.length} 个赛季设置。`, false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    setModuleSaveState(formEl, false);
  }
}

async function roomAction(path, options = {}) {
  const activeSession = session ? { ...session } : null;
  const response = await api(path, options);
  if (response?.roomId) {
    applyState(response);
    render();
    return state;
  }
  const targetVersion = Number(response?.snapshotVersion || 0);
  if (!targetVersion || await waitForStateVersion(targetVersion)) return state;
  if (!sameSessionIdentity(session, activeSession)) return state;
  const nextState = await api(stateUrl(activeSession));
  if (!sameSessionIdentity(session, activeSession)) return state;
  applyState(nextState, { showTransitionNotice: false });
  render();
  return state;
}

function statisticsFilterKey() {
  return `${statisticsGameMode}:${statisticsPlayMode}:${statisticsPlayerCount}`;
}

function statisticsQueryParams(seasonId = statisticsSeasonId) {
  const params = new URLSearchParams({ seasonId, gameMode: statisticsGameMode });
  if (statisticsPlayMode !== "all") params.set("playMode", statisticsPlayMode);
  if (statisticsPlayerCount !== "all") params.set("playerCount", statisticsPlayerCount);
  return params.toString();
}

function resetStatisticsViewForFilters() {
  statisticsSelectedAccountId = "";
  statisticsGameDate = "";
  statisticsGameLogId = "";
  playerStatisticsRows = [];
  playerStatisticsLoaded = false;
}

function ensureProfiles() {
  if (profilesLoaded || profilesLoading) return;
  profilesLoading = true;
  api("/api/players")
    .then((data) => {
      profiles = data.players || [];
      profilesLoaded = true;
      profilesLoading = false;
      render();
    })
    .catch((error) => {
      profilesLoading = false;
      setMessage(error.message || "玩家列表加载失败", true);
    });
}

function ensurePlayerStatistics(force = false) {
  if ((!force && playerStatisticsLoaded) || playerStatisticsLoading) return;
  playerStatisticsLoading = true;
  Promise.all([
    statisticsSeasonsLoaded
      ? Promise.resolve({ seasons: statisticsSeasons })
      : api("/api/history/seasons").catch(() => ({ seasons: [] })),
    api("/api/history/status").catch(() => null)
  ])
    .then(([seasonData, status]) => {
      statisticsSeasons = seasonData.seasons || [];
      statisticsSeasonsLoaded = true;
      historyStatus = status;
      if (!statisticsSeasonInitialized) {
        const currentSeason = statisticsSeasons.find((season) => season.is_active);
        statisticsSeasonId = currentSeason ? String(currentSeason.season_id) : "all";
        statisticsSeasonInitialized = true;
      }
      const requestedSeasonId = statisticsSeasonId;
      const requestedFilters = statisticsFilterKey();
      return Promise.all([
        api(`/api/history/statistics?${statisticsQueryParams(requestedSeasonId)}`),
        requestedSeasonId === "all"
          ? Promise.resolve(null)
          : api(`/api/history/statistics?${statisticsQueryParams("all")}`).catch(() => null)
      ]).then(([data, allTimeData]) => ({ data, allTimeData, requestedSeasonId, requestedFilters }));
    })
    .then(({ data, allTimeData, requestedSeasonId, requestedFilters }) => {
      if (requestedSeasonId !== statisticsSeasonId || requestedFilters !== statisticsFilterKey()) {
        playerStatisticsLoading = false;
        return ensurePlayerStatistics(true);
      }
      playerStatisticsRows = data.players || [];
      const allTimeRows = requestedSeasonId === "all" ? playerStatisticsRows : allTimeData?.players || [];
      if (allTimeRows.length || requestedSeasonId === "all") {
        playerStatistics = new Map(allTimeRows.map((row) => [row.profile_id, {
          games: Number(row.games_played) || 0,
          score: Number(row.total_score) || 0
        }]));
      }
      playerStatisticsLoaded = true;
      playerStatisticsLoading = false;
      render();
    })
    .catch(() => {
      playerStatisticsLoaded = true;
      playerStatisticsLoading = false;
      render();
    });
}

function ensureTablePlayerStatistics() {
  if (playerStatisticsLoaded || tablePlayerStatisticsLoaded || tablePlayerStatisticsLoading) return;
  tablePlayerStatisticsLoading = true;
  api(`/api/history/statistics?seasonId=all&gameMode=${encodeURIComponent(state?.gameMode || "pvp")}`)
    .then((data) => {
      playerStatistics = new Map((data.players || []).map((row) => [row.profile_id, {
        games: Number(row.games_played) || 0,
        score: Number(row.total_score) || 0
      }]));
      tablePlayerStatisticsLoaded = true;
      tablePlayerStatisticsLoading = false;
      render();
    })
    .catch(() => {
      tablePlayerStatisticsLoaded = true;
      tablePlayerStatisticsLoading = false;
      render();
    });
}

function ensureJoinableRooms(force = false) {
  if (!force && (joinableRoomsLoaded || joinableRoomsLoading)) return;
  joinableRoomsLoading = true;
  api("/api/rooms")
    .then((data) => {
      joinableRooms = data.rooms || [];
      joinableRoomsLoaded = true;
      joinableRoomsLoading = false;
      render();
    })
    .catch((error) => {
      joinableRoomsLoading = false;
      setMessage(error.message || "可加入房间加载失败", true);
    });
}

function refreshJoinableRooms() {
  ensureJoinableRooms(true);
}

function connectEvents() {
  if (!session || source) return;
  const params = new URLSearchParams({
    roomId: session.roomId,
    token: session.token
  });
  if (session.spectator) params.set("spectatorId", session.spectatorId);
  else params.set("playerId", session.playerId);
  if (state?.roomId === session.roomId) params.set("snapshotVersion", String(state.snapshotVersion || 0));
  lastEventReceivedAt = Date.now();
  source = new EventSource(`/events?${params.toString()}`);
  source.addEventListener("open", () => {
    lastEventReceivedAt = Date.now();
  });
  source.addEventListener("state", (event) => {
    try {
      lastEventReceivedAt = Date.now();
      applyState(JSON.parse(event.data));
      render();
    } catch {
      scheduleStateSync(0);
    }
  });
  source.addEventListener("patch", (event) => {
    try {
      lastEventReceivedAt = Date.now();
      const nextState = applyStatePatch(state, JSON.parse(event.data));
      if (!nextState) return scheduleStateSync(0);
      applyState(nextState);
      render();
    } catch {
      scheduleStateSync(0);
    }
  });
  source.addEventListener("heartbeat", (event) => {
    lastEventReceivedAt = Date.now();
    const remoteVersion = Number(event.data || 0);
    const localVersion = Number(state?.snapshotVersion || 0);
    if (remoteVersion > localVersion) scheduleStateSync(0);
  });
  source.addEventListener("kicked", (event) => {
    const data = JSON.parse(event.data || "{}");
    clearSession();
    setMessage(data.message || "你已离开房间。", true);
  });
  source.onerror = () => {
    scheduleStateSync(700);
    if (source?.readyState === EventSource.CLOSED) {
      source.close();
      source = null;
      window.setTimeout(connectEvents, 1200);
    }
  };
  startStateWatchdog();
}

function stateUrl(activeSession = session) {
  if (!activeSession) return "";
  const params = new URLSearchParams({ token: activeSession.token });
  if (activeSession.spectator) params.set("spectatorId", activeSession.spectatorId);
  else params.set("playerId", activeSession.playerId);
  return `/api/rooms/${activeSession.roomId}/state?${params.toString()}`;
}

function sameSessionIdentity(left, right) {
  if (!left || !right || left.roomId !== right.roomId || Boolean(left.spectator) !== Boolean(right.spectator)) return false;
  return left.spectator ? left.spectatorId === right.spectatorId : left.playerId === right.playerId;
}

async function syncRoomState({ showError = false } = {}) {
  if (!session || stateSyncInFlight) return;
  const activeSession = { ...session };
  stateSyncInFlight = true;
  lastStateSyncStartedAt = Date.now();
  try {
    const nextState = await api(stateUrl(activeSession));
    if (!sameSessionIdentity(session, activeSession)) return;
    applyState(nextState, { showTransitionNotice: false });
    render();
  } catch (error) {
    if (showError) setMessage(error.message || "房间状态同步失败", true);
  } finally {
    stateSyncInFlight = false;
  }
}

function scheduleStateSync(delay = 0) {
  if (!session) return;
  if (stateSyncTimer) window.clearTimeout(stateSyncTimer);
  stateSyncTimer = window.setTimeout(() => {
    stateSyncTimer = null;
    syncRoomState();
  }, Math.max(0, delay));
}

function startStateWatchdog() {
  if (stateWatchdogTimer) return;
  stateWatchdogTimer = window.setInterval(() => {
    if (!session || document.hidden) return;
    const checkedAt = Date.now();
    const eventAge = checkedAt - lastEventReceivedAt;
    const stateSyncAge = checkedAt - lastStateSyncStartedAt;
    if ((!lastEventReceivedAt || eventAge > 18_000) && stateSyncAge > 15_000) scheduleStateSync(0);
  }, 5_000);
}

async function createRoom(event) {
  event?.preventDefault();
  if (!requirePlayerLogin()) return;
  const profileId = authState.legacyProfileSelection && !authState.account ? "player-benlei" : null;
  try {
    const data = await api("/api/rooms", {
      method: "POST",
      body: JSON.stringify(profileId ? { profileId } : {})
    });
    saveSession({ roomId: data.roomId, playerId: data.playerId, token: data.token });
    history.replaceState(null, "", `?room=${data.roomId}`);
    applyState(data.snapshot, { highlightNewKitty: false });
    message = "";
    connectEvents();
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function joinRoom(event) {
  event?.preventDefault();
  const formEl = event?.target.closest("form");
  const form = formEl ? new FormData(formEl) : null;
  const roomId = String(form?.get("roomId") || "").trim().toUpperCase();
  if (!requirePlayerLogin()) return;
  await joinRoomById(roomId);
}

function requirePlayerLogin() {
  if (authState.account?.role === "player" && authState.account.profile) return true;
  if (authState.legacyProfileSelection) return true;
  homeJoinOpen = false;
  homeView = "login";
  setMessage(authState.account?.role === "admin" ? "管理员账号不能加入牌局" : "请先登录玩家账号", true);
  return false;
}

async function joinRoomById(roomId) {
  const normalizedRoomId = String(roomId || "").trim().toUpperCase();
  if (!normalizedRoomId) return setMessage("请输入房间号", true);
  if (!requirePlayerLogin()) return;
  const profileId = authState.legacyProfileSelection && !authState.account ? "player-benlei" : null;
  try {
    const data = await api(`/api/rooms/${encodeURIComponent(normalizedRoomId)}/join`, {
      method: "POST",
      body: JSON.stringify(profileId ? { profileId } : {})
    });
    saveSession({ roomId: data.roomId, playerId: data.playerId, token: data.token });
    history.replaceState(null, "", `?room=${data.roomId}`);
    applyState(data.snapshot, { highlightNewKitty: false });
    message = "";
    connectEvents();
    homeJoinOpen = false;
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function spectatePlayer(roomId, targetPlayerId) {
  if (!authState.account) {
    homeView = "login";
    setMessage("请先登录账号再观战", true);
    return;
  }
  try {
    const data = await api(`/api/rooms/${encodeURIComponent(roomId)}/spectate`, {
      method: "POST",
      body: JSON.stringify({ targetPlayerId })
    });
    saveSession({
      roomId: data.roomId,
      spectator: true,
      spectatorId: data.spectatorId,
      targetPlayerId: data.targetPlayerId,
      token: data.token
    });
    history.replaceState(null, "", `?room=${data.roomId}`);
    applyState(data.snapshot, { highlightNewKitty: false });
    message = "";
    connectEvents();
    render();
  } catch (error) {
    setMessage(error.message || "无法进入观战", true);
  }
}

async function leaveSpectating() {
  if (!session?.spectator) return clearSession();
  const activeSession = { ...session };
  try {
    await api(`/api/rooms/${activeSession.roomId}/spectate-leave`, {
      method: "POST",
      body: JSON.stringify({ spectatorId: activeSession.spectatorId, token: activeSession.token })
    });
  } catch {
    // The local spectator session can always be discarded, even if the room already ended.
  }
  clearSession();
  history.replaceState(null, "", location.pathname);
  setMessage("已退出观战。");
}

async function saveManagedProfiles(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const rows = [...formEl.querySelectorAll("[data-profile-id]")];
  const changedRows = rows.filter((row) => {
    const name = row.querySelector('[name="name"]')?.value || "";
    const playEffect = row.querySelector('[name="playEffect"]')?.value || "";
    const avatar = row.querySelector('[name="avatar"]')?.files?.[0];
    return name !== (row.dataset.originalName || "")
      || playEffect !== (row.dataset.originalPlayEffect || "")
      || Boolean(avatar?.size);
  });
  if (!changedRows.length) return setMessage("玩家资料没有需要保存的修改。", false);
  setModuleSaveState(formEl, true);
  try {
    for (const row of changedRows) {
      const profileId = row.dataset.profileId || "";
      await api(`/api/players/${encodeURIComponent(profileId)}`, {
        method: "PUT",
        body: JSON.stringify({
          name: row.querySelector('[name="name"]')?.value || "",
          playEffect: row.querySelector('[name="playEffect"]')?.value || ""
        })
      });
      const avatarFile = row.querySelector('[name="avatar"]')?.files?.[0];
      if (avatarFile?.size) {
        const avatarDataUrl = await prepareAvatarDataUrl(avatarFile);
        await api(`/api/admin/profiles/${encodeURIComponent(profileId)}/avatar`, {
          method: "POST",
          body: JSON.stringify({ avatarDataUrl })
        });
      }
    }
    adminData = await api("/api/admin/accounts");
    profiles = adminData.profiles || [];
    profilesLoaded = true;
    setMessage(`已统一保存 ${changedRows.length} 位玩家的资料。`, false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    setModuleSaveState(formEl, false);
  }
}

async function purchaseShopItem(productId) {
  if (!productId || shopPurchaseInFlight) return;
  shopPurchaseInFlight = productId;
  render();
  try {
    const data = await api("/api/shop/purchases", {
      method: "POST",
      body: JSON.stringify({ productId, requestId: requestId() })
    });
    shopState = data;
    if (diamondWallet) diamondWallet.balance = data.balance;
    setMessage("购买成功，商品已经发放。", false);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    shopPurchaseInFlight = "";
    render();
  }
}

async function purchaseEnergy() {
  if (energyPurchaseInFlight || energyState?.unavailable) return;
  const diamondCost = Number(energyState?.purchaseDiamondCost) || 200;
  const energyAmount = Number(energyState?.purchaseAmount) || 6;
  if (!window.confirm(`花费 ${diamondCost} 钻石购买 ${energyAmount} 点体力？`)) return;
  energyPurchaseInFlight = true;
  render();
  try {
    const data = await api("/api/energy/purchase", {
      method: "POST",
      body: JSON.stringify({ requestId: requestId() })
    });
    energyState = data;
    if (diamondWallet) diamondWallet.balance = data.balance;
    setMessage(`已购买 ${energyAmount} 点体力。`, false);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    energyPurchaseInFlight = false;
    render();
  }
}

async function claimAchievementReward(achievementId) {
  if (!achievementId || achievementClaimInFlight) return;
  achievementClaimInFlight = achievementId;
  render();
  try {
    const data = await api("/api/achievements/claim", {
      method: "POST",
      body: JSON.stringify({ achievementId, requestId: requestId() })
    });
    achievementState = data.state;
    recentlyClaimedAchievements.add(achievementId);
    if (diamondWallet) diamondWallet.balance = data.balanceAfter;
    const rewards = [];
    if (data.rewardDiamonds) rewards.push(`${data.rewardDiamonds} 钻石`);
    if (data.rewardTitle?.name) rewards.push(`称号「${data.rewardTitle.name}」`);
    setMessage(`成就奖励已领取${rewards.length ? `：${rewards.join("、")}` : "。"}`, false);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    achievementClaimInFlight = "";
    render();
  }
}

async function claimVisibleAchievementRewards() {
  if (achievementClaimInFlight || authState.account?.role !== "player") return;
  const accountId = authState.account.id;
  const ids = claimableAchievementIds(achievementState?.achievements || [], achievementCategory);
  if (!ids.length) return;
  achievementClaimInFlight = "batch";
  render();
  try {
    const result = await claimSequentially(ids, async (achievementId) => {
      if (authState.account?.id !== accountId) throw new Error("账号已切换，已停止领取");
      const data = await api("/api/achievements/claim", {
        method: "POST", body: JSON.stringify({ achievementId, requestId: requestId() })
      });
      if (authState.account?.id !== accountId) throw new Error("账号已切换，已停止领取");
      achievementState = data.state;
      recentlyClaimedAchievements.add(achievementId);
      if (diamondWallet) diamondWallet.balance = data.balanceAfter;
    });
    if (authState.account?.id !== accountId) return;
    setMessage(result.failed.length
      ? `已领取 ${result.successful.length} 项，${result.failed.length} 项未成功，可重试：${result.failed[0].message}`
      : `已领取 ${result.successful.length} 项成就奖励`, Boolean(result.failed.length));
  } finally {
    if (authState.account?.id === accountId) {
      achievementClaimInFlight = "";
      render();
    }
  }
}

async function equipOwnedTitle(titleId) {
  if (titleEquipInFlight || titleId === (achievementState?.equippedTitleId || "")) return;
  titleEquipInFlight = true;
  render();
  try {
    const data = await api("/api/achievements/title", {
      method: "PATCH",
      body: JSON.stringify({ titleId })
    });
    achievementState = data.state;
    authState.account = data.account;
    pendingTitleId = null;
    setMessage(titleId ? "称号已装备。" : "已取消装备称号。", false);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    titleEquipInFlight = false;
    render();
  }
}

async function equipAvatarFrame(avatarFrame) {
  const profile = authState.account?.profile;
  if (!profile || avatarFrameEquipInFlight || profile.avatarFrame === avatarFrame) return;
  avatarFrameEquipInFlight = avatarFrame;
  render();
  try {
    const data = await api("/api/cosmetics/me", {
      method: "PATCH",
      body: JSON.stringify({ avatarFrame, cardSkin: profile.cardSkin || "" })
    });
    shopState = data;
    authState.account = data.account;
    setMessage("头像框已经佩戴，牌桌和房间列表会同步展示。", false);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    avatarFrameEquipInFlight = "";
    render();
  }
}

async function saveOwnCosmetics(event) {
  event.preventDefault();
  const form = new FormData(event.target.closest("form"));
  try {
    const data = await api("/api/cosmetics/me", {
      method: "PATCH",
      body: JSON.stringify({ avatarFrame: form.get("avatarFrame"), cardSkin: form.get("cardSkin") })
    });
    shopState = data;
    authState.account = data.account;
    setMessage("当前皮肤已经保存。", false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function saveShopProducts(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const changes = [...formEl.querySelectorAll("[data-product-id]")].map((row) => ({
    productId: row.dataset.productId || "",
    price: Number(row.querySelector('[name="price"]')?.value),
    isListed: Boolean(row.querySelector('[name="isListed"]')?.checked),
    originalPrice: Number(row.dataset.originalPrice),
    originalListed: row.dataset.originalListed === "true"
  })).filter((product) =>
    product.price !== product.originalPrice || product.isListed !== product.originalListed
  );
  if (!changes.length) return setMessage("商品设置没有需要保存的修改。", false);
  setModuleSaveState(formEl, true);
  try {
    adminShop = await api("/api/admin/shop", {
      method: "PATCH",
      body: JSON.stringify({
        products: changes.map(({ productId, price, isListed }) => ({ productId, price, isListed }))
      })
    });
    setMessage(`已统一保存 ${changes.length} 项商品修改。`, false);
    render();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    setModuleSaveState(formEl, false);
  }
}

async function grantShopCosmetic(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const form = new FormData(formEl);
  try {
    const result = await api("/api/admin/cosmetics/grants", {
      method: "POST",
      body: JSON.stringify({
        accountId: form.get("accountId"),
        productId: form.get("productId"),
        reason: form.get("reason"),
        requestId: requestId()
      })
    });
    if (result.products) adminShop.products = result.products;
    setMessage(result.granted ? "皮肤已经发放。" : "该玩家已经拥有这件皮肤。", false);
    formEl.reset();
    render();
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function grantAdminDiamonds(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const form = new FormData(formEl);
  const accountId = String(form.get("accountId") || "");
  const amount = Number(form.get("amount"));
  const note = String(form.get("note") || "").trim();
  const accountLabel = formEl.querySelector('[name="accountId"]')?.selectedOptions?.[0]?.textContent?.trim() || "该玩家";
  if (!accountId || !Number.isInteger(amount) || amount <= 0) {
    return setMessage("请选择玩家并填写正确的钻石数量。", true);
  }
  if (!window.confirm(`确认给 ${accountLabel} 发放 ${amount} 钻石吗？发放后会立即到账并写入流水。`)) return;
  const signature = JSON.stringify({ accountId, amount, note });
  if (formEl.dataset.grantSignature !== signature) {
    formEl.dataset.grantSignature = signature;
    formEl.dataset.requestId = requestId();
  }
  setModuleSaveState(formEl, true);
  try {
    const result = await api("/api/admin/diamonds/grants", {
      method: "POST",
      body: JSON.stringify({
        accountId,
        amount,
        note,
        requestId: formEl.dataset.requestId
      })
    });
    const grant = result.grant || {};
    setMessage(
      grant.repeated
        ? `该笔发放已经处理，玩家当前余额为 ${grant.balanceAfter || 0} 钻石。`
        : `已向 ${result.account?.profile?.name || result.account?.username || accountLabel} 发放 ${grant.amount || amount} 钻石，余额 ${grant.balanceAfter || 0}。`,
      false
    );
    formEl.reset();
    delete formEl.dataset.grantSignature;
    delete formEl.dataset.requestId;
    render();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    setModuleSaveState(formEl, false);
  }
}

async function useGameItem(itemId) {
  if (!session || isSpectating() || itemUseInFlight) return;
  if (itemId === "restart-card" && !window.confirm("使用重开卡会立即作废当前牌局并重新发牌，确定使用吗？")) return;
  const freeUse = Boolean(state?.gameItems?.freeUse);
  itemUseInFlight = itemId;
  render();
  try {
    await roomAction(`/api/rooms/${session.roomId}/item-use`, {
      method: "POST",
      body: JSON.stringify({
        playerId: session.playerId,
        token: session.token,
        itemId,
        requestId: requestId()
      })
    });
    if (itemId === "restart-card") activeDialog = null;
    ensureShopState(true);
    const successText = state?.notice?.text || (itemId === "restart-card" ? "重开卡已生效，牌局已经重新发牌。" : "对局道具已生效。");
    setMessage(freeUse ? `${successText} 本局为测试机器人局，不消耗卡片。` : successText, false);
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    itemUseInFlight = "";
    render();
  }
}

async function completeGameItemStage() {
  if (!session || isSpectating() || state?.gameItems?.viewerCompleted) return;
  const completedStage = state?.stage;
  try {
    await roomAction(`/api/rooms/${session.roomId}/item-stage-complete`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    activeDialog = null;
    setMessage(completedStage === RESTART_CARD_STAGE ? "已完成重开卡选择。" : "已完成其他卡牌选择。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function submitBoardHeroSkill(action, investment = null, targetPlayerId = null) {
  if (!session || isSpectating()) return;
  const costs = state?.boardHeroSkills || {};
  const cost = action === "jie-ranchen-invest" ? Number(investment) || 0 : 0;
  if (action === "jie-ranchen-invest") {
    const multiplier = Number(costs.jieRanchen?.winMultiplier) || 0;
    if (!window.confirm(`投资 ${cost} 钻石将公开锁定狗腿或闲家身份，并跳过叫庄。获胜额外获得 ${Math.round(cost * multiplier)} 钻石，确认投资吗？`)) return;
  }
  try {
    await roomAction(`/api/rooms/${session.roomId}/board-hero-skill`, {
      method: "POST",
      body: JSON.stringify({
        playerId: session.playerId,
        token: session.token,
        action,
        investment,
        targetPlayerId,
        requestId: requestId()
      })
    });
    if (cost) {
      ensureShopState(true);
    }
    if (action.startsWith("shen-biesan") || action.startsWith("shen-haohao") || action.startsWith("shen-jiangwen") || action.startsWith("shen-gelu")) ensureHeroHomeState(true);
    if (action === "shen-jiangwen-transfer") {
      activeDialog = null;
      selectedCardIds.clear();
      throwDraftComponents = null;
    }
    const message = action === "shen-kaxiang-activate" ? "逆转未来已发动，行动顺序已逆转" : action === "shen-jiangwen-transfer" ? "已移交本轮首出权" : action === "shen-gelu-activate" ? "釜底抽薪已发动，请扣回底牌"
      : action === "jie-ranchen-pass" ? "已放弃奇货可居"
      : action === "jie-ranchen-invest" ? "奇货可居已发动，身份已公开锁定"
      : action === "shen-biesan-pass" ? "已放弃偷梁换柱"
      : action === "shen-haohao-pass" ? "已放弃丹书铁券"
        : action === "shen-haohao-activate" ? "丹书铁券已发动，本局你不会拖到最终队友的红五/方五"
      : action === "yokoyama-pass" ? (costs.yokoyama?.viewerCandidatePlayerIds ? "已锁定候选座位" : "已放弃斗转星移")
        : action === "yokoyama-activate" ? "已生成新的候选座位；最终抽取前不会改变全桌座位"
          : "已提交英雄技能操作";
    setMessage(message);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function startGame() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/start`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    if (state?.stage === "hero-selecting") {
      if (state.gameMode === "pve") ensureEnergyState(true);
      setMessage("游戏已开始，请选择本局英雄。");
      return;
    }
    if (state?.gameMode === "pve") {
      ensureEnergyState(true);
      const viewer = viewerPlayer();
      setMessage(viewer?.pveEnergyEligible === false
        ? "已发牌。你的体力不足或暂不可用，本局不发钻石且不计每日任务和 PVE 成就。"
        : "已发牌，本次 PVE 开局已消耗 6 点体力。");
    } else {
      setMessage("已发牌。每个玩家现在只会看到自己的手牌。");
    }
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function randomizeSeats() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/random-seats`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    setMessage("玩家座位已重新随机。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setGameMode(mode) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/game-mode`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, mode })
    });
    setMessage(`已切换为${state.gameModeName || mode.toUpperCase()}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setPlayMode(mode) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/play-mode`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, mode })
    });
    setMessage(`已切换为${state.playModeName || (mode === "team" ? "战队模式" : "乱斗模式")}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setPveHumanCount(count) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/pve-human-count`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, count })
    });
    setMessage(`PVE 已调整为 ${count}v${count}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function selectLobbyTeam(team) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/team`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, team })
    });
    setMessage(`已加入${team === "a" ? "红队" : "蓝队"}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function randomizeTeams() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/random-teams`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    setMessage("两队人员已重新随机。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setAutoRandomTeams(enabled) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/auto-random-teams`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, enabled })
    });
    setMessage(enabled ? "每局结束后将自动随机分队。" : "后续牌局将保持固定队伍。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setDoglegCount(count) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/doglegs`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, count })
    });
    setMessage(`本局狗腿数量已设为 ${state.setup?.doglegNeeded ?? count} 个。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setDoglegMode(mode) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/dogleg-mode`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, mode })
    });
    const modeNames = { traditional: "传统狗腿", dynamic: "动态狗腿", hidden: "暗狗腿", "random-order": "顺位狗腿" };
    setMessage(`本局已切换为${state.doglegModeName || modeNames[mode] || "传统狗腿"}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setBankerScoreMode(mode) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/banker-score-mode`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, mode })
    });
    setMessage(`庄腿积分已切换为${state.bankerScoreModeName || (mode === "team-average" ? "庄队均摊" : "庄家承余")}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function bidSelectedCards() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/bid`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, cardIds: [...selectedCardIds] })
    });
    clearSelectionUnlessKitty(false);
    activeDialog = null;
    setMessage(state.stage === "burying"
      ? `叫主成功：${state.setup?.bankerName || "庄家"} 成为庄家，已拿底等待贴底。`
      : "已亮 2 叫/抢主。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function passBid() {
  if (!session || actionPassInFlight) return;
  actionPassInFlight = true;
  actionDialogTemporarilyBlocked = true;
  activeDialog = null;
  setMessage("正在提交“过”…", false, false);
  try {
    await roomAction(`/api/rooms/${session.roomId}/bid-pass`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    clearSelectionUnlessKitty(false);
    actionPassInFlight = false;
    temporarilyDismissActionDialog();
    setMessage(state.stage === "burying"
      ? `叫主成功：${state.setup?.bankerName || "庄家"} 成为庄家，已拿底等待贴底。`
      : viewerCanBid()
        ? "已过，其他玩家操作后再次轮到你。"
        : "已过，等待其他玩家操作。");
  } catch (error) {
    actionPassInFlight = false;
    actionDialogTemporarilyBlocked = false;
    activeDialog = viewerCanBid() ? "bid" : null;
    setMessage(error.message, true);
  }
}

async function randomBid() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/random-bid`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    clearSelectionUnlessKitty(false);
    activeDialog = null;
    setMessage(state.stage === "burying"
      ? `叫主成功：${state.setup?.bankerName || "庄家"} 成为庄家，已拿底等待贴底。`
      : "已随机指定主。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setOpeningBidPercent(percent) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/opening-bid-percent`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, percent })
    });
    setMessage(`起始叫分已设置为总牌分的 ${state.openingBidPercent || percent}%。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function scoreBid(increment = 0) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/score-bid`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, increment })
    });
    clearSelectionUnlessKitty(false);
    setMessage(state.stage === "trump-selecting"
      ? `叫分结束：${state.setup?.bankerName || "庄家"} 成为庄家，等待选择主花色。`
      : "已提交叫分。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function passScoreBid() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/score-pass`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    clearSelectionUnlessKitty(false);
    setMessage(state.stage === "trump-selecting"
      ? `叫分结束：${state.setup?.bankerName || "庄家"} 成为庄家，等待选择主花色。`
      : "已过，不加分。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function selectTrumpSuit(suit) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/trump`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, suit })
    });
    clearSelectionUnlessKitty(false);
    activeDialog = null;
    setMessage(`定主成功：${state.setup?.bankerName || "庄家"} 已拿底等待贴底。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function burySelectedCards() {
  if (!session || buryInFlight) return;
  const cardIds = [...selectedCardIds];
  buryInFlight = true;
  setMessage(`正在贴底（${cardIds.length} 张）…`, false, false);
  try {
    await roomAction(`/api/rooms/${session.roomId}/bury`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, cardIds })
    });
    selectedCardIds = new Set();
    buryInFlight = false;
    setMessage(state.stage === "frying" ? "已贴底，进入炒底阶段。" : "已贴底。");
  } catch (error) {
    buryInFlight = false;
    setMessage(error.message, true);
  }
}

async function frySelectedCards() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/fry`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, cardIds: [...selectedCardIds] })
    });
    clearSelectionUnlessKitty(false);
    activeDialog = null;
    setMessage("已炒底，请选择同数量牌贴底。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function passFry() {
  if (!session || actionPassInFlight) return;
  actionPassInFlight = true;
  actionDialogTemporarilyBlocked = true;
  activeDialog = null;
  setMessage("正在提交“不炒”…", false, false);
  try {
    await roomAction(`/api/rooms/${session.roomId}/fry-pass`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    clearSelectionUnlessKitty(false);
    actionPassInFlight = false;
    temporarilyDismissActionDialog();
    setMessage(state.stage === "dogleg"
      ? `炒底结束：主牌确定为${state.setup?.currentTrumpSuitName || state.setup?.trumpSuitName || "主牌"}，等待庄家选择狗腿牌。`
      : viewerCanFry()
        ? "已选择不炒，其他玩家操作后再次轮到你。"
        : "已选择不炒，等待其他玩家操作。");
  } catch (error) {
    actionPassInFlight = false;
    actionDialogTemporarilyBlocked = false;
    activeDialog = viewerCanFry() ? "fry" : null;
    setMessage(error.message, true);
  }
}

async function chooseDoglegSelectedCard() {
  if (!session) return;
  try {
    const doglegSelection = new Set(selectedCardIds);
    await roomAction(`/api/rooms/${session.roomId}/dogleg`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, cardIds: [...selectedCardIds] })
    });
    if (viewerCanPlayCurrent()) {
      const handIds = new Set((state.hand || []).map((card) => card.id));
      selectedCardIds = new Set([...doglegSelection].filter((cardId) => handIds.has(cardId)));
    } else {
      selectedCardIds = new Set();
    }
    setMessage(`开始出牌：主牌为${state.setup?.currentTrumpSuitName || state.setup?.trumpSuitName || "主牌"}。`);
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function playSelectedCards() {
  if (!session) return;
  try {
    const cardIds = [...selectedCardIds];
    await roomAction(`/api/rooms/${session.roomId}/play`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, cardIds, throwPlay: false })
    });
    const playedIds = new Set(cardIds);
    const handIds = new Set((state.hand || []).map((card) => card.id));
    selectedCardIds = new Set([...selectedCardIds].filter((cardId) => !playedIds.has(cardId) && handIds.has(cardId)));
    setMessage("已出牌，其他玩家会在当前轮看到。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function playThrowDraft() {
  if (!session || !throwDraftComponents) return;
  const validation = validateThrowDraft();
  if (!validation.ok) return setMessage(validation.reason, true);
  const components = throwDraftComponents.map((component) => [...component]);
  const cardIds = components.flat();
  try {
    await roomAction(`/api/rooms/${session.roomId}/play`, {
      method: "POST",
      body: JSON.stringify({
        playerId: session.playerId,
        token: session.token,
        cardIds,
        throwPlay: true,
        throwComponents: components
      })
    });
    throwDraftComponents = null;
    selectedCardIds = new Set();
    setMessage("甩牌已提交，结果以桌面和日志为准。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function setAutoPlay(enabled) {
  if (!session || isSpectating()) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/auto-play`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, enabled })
    });
    if (enabled) {
      selectedCardIds = new Set();
      throwDraftComponents = null;
    }
    setMessage(enabled ? "已开启托管，轮到你时会从小到大自动出牌。" : "已取消托管。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function sendTaunt(presetId) {
  if (!session || isSpectating() || tauntInFlight) return;
  tauntInFlight = true;
  render();
  try {
    await roomAction(`/api/rooms/${session.roomId}/taunt`, {
      method: "POST",
      body: JSON.stringify({
        playerId: session.playerId,
        token: session.token,
        presetId
      })
    });
    activeDialog = null;
    setMessage("嘲讽已发送，牌桌上的玩家都能看到。");
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    tauntInFlight = false;
    render();
  }
}

async function setReady(ready) {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/ready`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, ready })
    });
    if (state?.stage === "finished") {
      dismissedResultRoomId = ready ? state.roomId : null;
      activeDialog = null;
    }
    setMessage(ready ? "已准备。" : "已取消准备。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function playAgain() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/again`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    activeDialog = null;
    dismissedResultRoomId = state?.stage === "finished" ? state?.roomId || null : null;
    setMessage("已进入下一局准备页。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

function openRoomActionConfirm(action) {
  if (isSpectating() || !state?.viewer?.host) return;
  if (action === "reset" && state.status !== "dealt") return;
  if (action !== "reset" && action !== "dissolve") return;
  pendingRoomAction = action;
  activeDialog = "room-action-confirm";
  render();
}

async function confirmRoomAction() {
  const action = pendingRoomAction;
  pendingRoomAction = "";
  activeDialog = null;
  if (action === "reset") await resetRoom();
  if (action === "dissolve") await dissolveRoom();
}

async function resetRoom() {
  if (!session) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/reset`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    setMessage("房间已重置，可以重新开始。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function leaveRoom() {
  if (!session) return clearSession();
  try {
    await api(`/api/rooms/${session.roomId}/leave-room`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    clearSession();
    setMessage("已退出房间。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function dissolveRoom() {
  if (!session) return clearSession();
  try {
    await api(`/api/rooms/${session.roomId}/dissolve`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token })
    });
    clearSession();
    setMessage("房间已解散。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

async function kickPlayer(targetPlayerId) {
  if (!session || !targetPlayerId) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/kick`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, targetPlayerId })
    });
    setMessage("已移出玩家。");
  } catch (error) {
    setMessage(error.message, true);
  }
}

function copyShare() {
  if (!state) return;
  navigator.clipboard?.writeText(shareUrl(state.roomId));
  setMessage("房间链接已复制。");
}

function fmtTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(value));
}

function fmtDateTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function canStart() {
  return !isSpectating()
    && state?.viewer?.host
    && state.status === "lobby"
    && state.stage === "lobby"
    && Boolean(state.canStart);
}

function isViewer(playerId) {
  return !isSpectating() && state?.viewer?.id === playerId;
}

function viewerPlayer() {
  return state?.players?.find((player) => player.id === state.viewer?.id) || null;
}

function viewerEnteredNextRound() {
  return !isSpectating() && state?.stage === "finished" && Boolean(state?.viewer?.nextRoundEntered);
}

function readyStatusText() {
  if (!state) return "";
  const required = state.players.filter((player) => !player.host);
  const readyCount = state.readyCount ?? required.filter((player) => player.ready).length;
  return `已准备 ${readyCount}/${state.readyNeededCount ?? required.length}`;
}

function viewerPlayedCurrent() {
  return Boolean(state?.currentTrick?.plays?.find((play) => play.playerId === state.viewer?.id && play.played));
}

function viewerCanPlayCurrent() {
  return !isSpectating() && state?.currentTrick?.currentTurnPlayerId === state.viewer?.id && !viewerPlayedCurrent();
}

function viewerCanBid() {
  if (isSpectating() || state?.stage !== "bidding") return false;
  return !state.setup?.bid || state.setup?.biddingTurnPlayerId === state.viewer?.id;
}

function viewerCanPassBid() {
  return !isSpectating() && state?.stage === "bidding" && state.setup?.bid && state.setup?.biddingTurnPlayerId === state.viewer?.id;
}

function viewerCanScoreBid() {
  if (isSpectating() || state?.stage !== "score-bidding") return false;
  if (state.setup?.ranchenRoleLocks?.[state.viewer?.id]) return false;
  const currentId = state.setup?.scoreBid?.currentPlayerId || null;
  if (currentId === state.viewer?.id) return false;
  return !(state.setup?.scoreBid?.passIds || []).includes(state.viewer?.id);
}

function viewerCanPassScoreBid() {
  return viewerCanScoreBid() && Boolean(state.setup?.scoreBid?.currentPlayerId);
}

function setupSecondsLeft(deadline) {
  if (!deadline) return null;
  const deadlineMs = new Date(deadline).getTime();
  if (!Number.isFinite(deadlineMs)) return null;
  return Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
}

function setupCountdownText(deadline, suffix = "", prefix = "") {
  const secondsLeft = setupSecondsLeft(deadline);
  if (secondsLeft === null) return "";
  return `${prefix}${secondsLeft}s${suffix}`;
}

function setupCountdownAttributes(deadline, suffix = "", prefix = "") {
  if (!deadline) return "";
  return `data-countdown-deadline="${escapeHtml(deadline)}" data-countdown-suffix="${escapeHtml(suffix)}" data-countdown-prefix="${escapeHtml(prefix)}"`;
}

function setupCountdownTag(deadline, suffix = "", prefix = "") {
  const text = setupCountdownText(deadline, suffix, prefix);
  if (!text) return "";
  return `<span class="tag" ${setupCountdownAttributes(deadline, suffix, prefix)}>${escapeHtml(text)}</span>`;
}

function refreshSetupCountdownDisplays() {
  document.querySelectorAll("[data-countdown-deadline]").forEach((element) => {
    const text = setupCountdownText(
      element.dataset.countdownDeadline || "",
      element.dataset.countdownSuffix || "",
      element.dataset.countdownPrefix || ""
    );
    if (text) element.textContent = text;
  });
}

function scoreBidSecondsLeft() {
  return setupSecondsLeft(state?.setup?.scoreBid?.deadlineAt);
}

function frySecondsLeft() {
  return setupSecondsLeft(state?.setup?.fry?.deadlineAt);
}

function scheduleScoreBidAutoPass() {
  if (scoreBidAutoPassTimer) window.clearTimeout(scoreBidAutoPassTimer);
  scoreBidAutoPassTimer = null;
  if (!viewerCanPassScoreBid()) return;
  const deadline = state?.setup?.scoreBid?.deadlineAt;
  if (!deadline) return;
  const wait = Math.max(0, new Date(deadline).getTime() - Date.now()) + 120;
  scoreBidAutoPassTimer = window.setTimeout(() => {
    scoreBidAutoPassTimer = null;
    if (viewerCanPassScoreBid()) passScoreBid();
  }, wait);
}

function currentSetupCountdownDeadline() {
  if (state?.stage === "hero-selecting") return state.heroDraft?.deadlineAt || null;
  if (["jie-denghuang-skill", "jie-jiangzha-skill", "shen-xiaoxu-skill"].includes(state?.stage)) return state.boardHeroSkills?.advanced?.deadlineAt || null;
  if (state?.stage === RESTART_CARD_STAGE || state?.stage === OTHER_CARDS_STAGE) {
    return state.gameItems?.deadlineAt || null;
  }
  if (state?.stage === SHEN_BIESAN_SKILL_STAGE) return state.boardHeroSkills?.shenBiesan?.deadlineAt || null;
  if (state?.stage === JIE_RANCHEN_SKILL_STAGE) return state.boardHeroSkills?.jieRanchen?.deadlineAt || null;
  if (state?.stage === "score-bidding") return state.setup?.scoreBid?.deadlineAt || null;
  if (state?.stage === "frying") return state.setup?.fry?.deadlineAt || null;
  if (state?.stage === "yokoyama-skill") return state.boardHeroSkills?.yokoyama?.deadlineAt || null;
  if (state?.stage === "shen-haohao-skill") return state.boardHeroSkills?.shenHaohao?.deadlineAt || null;
  return null;
}

function currentSetupCountdownKey() {
  const deadline = currentSetupCountdownDeadline();
  if (!deadline) return "";
  return `${state?.roomId || ""}:${state?.stage || ""}:${deadline}`;
}

function clearSetupCountdownRenderTimer() {
  if (setupCountdownRenderTimer) window.clearInterval(setupCountdownRenderTimer);
  setupCountdownRenderTimer = null;
  setupCountdownRenderKey = "";
  setupCountdownExpiredSyncKey = "";
}

function scheduleSetupCountdownRender() {
  const key = currentSetupCountdownKey();
  if (!key) {
    clearSetupCountdownRenderTimer();
    return;
  }
  if (setupCountdownRenderTimer && setupCountdownRenderKey === key) return;
  if (setupCountdownRenderTimer) window.clearInterval(setupCountdownRenderTimer);
  setupCountdownRenderKey = key;
  setupCountdownExpiredSyncKey = "";
  refreshSetupCountdownDisplays();
  setupCountdownRenderTimer = window.setInterval(() => {
    const nextKey = currentSetupCountdownKey();
    if (!nextKey) {
      clearSetupCountdownRenderTimer();
      return;
    }
    refreshSetupCountdownDisplays();
    const secondsLeft = setupSecondsLeft(currentSetupCountdownDeadline());
    if (secondsLeft === 0 && setupCountdownExpiredSyncKey !== nextKey) {
      setupCountdownExpiredSyncKey = nextKey;
      scheduleStateSync(0);
    }
  }, 1000);
}

function viewerCanBury() {
  if (state?.stage === "burying") return isViewer(state.setup?.bankerId);
  if (state?.stage === "fry-burying") return isViewer(state.setup?.fry?.currentPlayerId);
  return false;
}

function viewerCanFry() {
  return state?.stage === "frying" && isViewer(state.setup?.fry?.currentPlayerId);
}

function viewerCanChooseDogleg() {
  return state?.stage === "dogleg" && isViewer(state.setup?.bankerId);
}

function viewerCanRevealTrump() {
  return state?.stage === "trump-selecting" && isViewer(state.setup?.bankerId);
}

function viewerCanChooseAdvancedCards() {
  const skill = state?.boardHeroSkills?.advanced;
  return Boolean(skill?.canChoose && (state.stage === "shen-xiaoxu-skill" || state.stage === "jie-jiangzha-skill" || (state.stage === "jie-denghuang-skill" && skill.hasDrawn)));
}

function viewerCanSelectCards() {
  return !isSpectating() && (state?.stage === "playing" || viewerCanBid() || viewerCanBury() || viewerCanFry() || viewerCanChooseDogleg() || viewerCanChooseAdvancedCards());
}

function selectedCards() {
  const ids = new Set(selectedCardIds);
  return (state?.hand || []).filter((card) => ids.has(card.id));
}

function throwDraftCardIds() {
  return new Set((throwDraftComponents || []).flat());
}

function isThrowDraftCard(cardId) {
  return Boolean(throwDraftComponents && throwDraftCardIds().has(cardId));
}

function cardsFromIds(cardIds) {
  const ids = new Set(cardIds || []);
  return (state?.hand || []).filter((card) => ids.has(card.id));
}

function syncThrowDraftForState() {
  if (!throwDraftComponents) return;
  if (!viewerCanThrowLead()) {
    throwDraftComponents = null;
    return;
  }
  const handIds = new Set((state?.hand || []).map((card) => card.id));
  const complete = throwDraftComponents.every((component) =>
    component.length > 0 && component.every((cardId) => handIds.has(cardId))
  );
  if (!complete) throwDraftComponents = null;
}

function enterThrowMode() {
  if (!viewerCanThrowLead()) return setMessage("只有首家出牌时可以甩牌", true);
  throwDraftComponents = [];
  selectedCardIds = new Set();
  render();
}

function cancelThrowMode() {
  throwDraftComponents = null;
  selectedCardIds = new Set();
  render();
}

function throwDraftRoute() {
  const firstCardId = throwDraftComponents?.[0]?.[0];
  return playSuit(cardsFromIds([firstCardId])[0]);
}

function playPatternLabel(pattern) {
  if (!pattern) return "不合法牌型";
  if (pattern.type === "single") return "单张";
  if (pattern.type === "multi") return `${pattern.width} 张同点牌`;
  if (pattern.type === "tractor") return `${pattern.width} 张头拖拉机`;
  return "牌型";
}

function validateThrowComponentSelection() {
  if (!viewerCanThrowLead()) return { ok: false, reason: "只有首家出牌时可以甩牌" };
  if (!throwDraftComponents) return { ok: false, reason: "请先进入甩牌模式" };
  const cards = selectedCards();
  if (!cards.length) return { ok: false, reason: "请选择一手要加入的牌型" };
  if (cards.some((card) => isThrowDraftCard(card.id))) return { ok: false, reason: "甩牌框中已有这些牌" };
  const suits = uniquePlaySuits(cards);
  if (suits.length !== 1) return { ok: false, reason: "每一手牌型必须属于同一路牌" };
  const pattern = detectPlayPattern(cards);
  if (!pattern) return { ok: false, reason: "当前选择不是合法的单张、多张或拖拉机" };
  const route = throwDraftRoute();
  if (route && suits[0] !== route) {
    return { ok: false, reason: `甩牌框内是${followSuitName(route)}，只能继续加入同一路牌` };
  }
  return { ok: true, reason: "", pattern };
}

function addSelectedThrowComponent() {
  const validation = validateThrowComponentSelection();
  if (!validation.ok) return setMessage(validation.reason, true);
  throwDraftComponents.push([...selectedCardIds]);
  selectedCardIds = new Set();
  setMessage(`已加入第 ${throwDraftComponents.length} 手牌型：${playPatternLabel(validation.pattern)}。`);
}

function removeThrowComponent(index) {
  if (!throwDraftComponents || !Number.isInteger(index) || index < 0 || index >= throwDraftComponents.length) return;
  throwDraftComponents.splice(index, 1);
  selectedCardIds = new Set();
  render();
}

function validateThrowDraft() {
  if (!viewerCanThrowLead()) return { ok: false, reason: "只有首家出牌时可以甩牌" };
  if (!throwDraftComponents?.length) return { ok: false, reason: "请至少加入一手牌型" };
  if (selectedCardIds.size) return { ok: false, reason: "请先把当前选牌加入甩牌框，或取消选中" };
  const routes = new Set();
  const used = new Set();
  for (const component of throwDraftComponents) {
    const cards = cardsFromIds(component);
    if (cards.length !== component.length || !detectPlayPattern(cards)) {
      return { ok: false, reason: "甩牌框中存在已经失效的牌型" };
    }
    const suits = uniquePlaySuits(cards);
    if (suits.length !== 1) return { ok: false, reason: "甩牌框中的牌型必须属于同一路牌" };
    routes.add(suits[0]);
    for (const card of cards) {
      if (used.has(card.id)) return { ok: false, reason: "甩牌框中不能重复使用同一张牌" };
      used.add(card.id);
    }
  }
  if (routes.size !== 1) return { ok: false, reason: "甩牌框中的所有牌型必须属于同一路牌" };
  return { ok: true, reason: "" };
}

function isTwoCard(card) {
  return card?.type === "normal" && gameCardRank(card) === "2";
}

function gameCardRank(card) {
  return card?.rulesRank || card?.rank || "";
}

function currentBidRankName() {
  return state?.boardHeroSkills?.replacementRank || "2";
}

function followSuit(card) {
  return card?.type === "joker" ? "JOKER" : card?.suit;
}

function followSuitName(suit) {
  if (suit === "TRUMP") return "主牌";
  if (suit === "JOKER") return "王";
  return { S: "黑桃", H: "红桃", C: "草花", D: "方块" }[suit] || "该花色";
}

function uniqueFollowSuits(cards) {
  return [...new Set(cards.map(followSuit).filter(Boolean))];
}

function isMainPlayCard(card, trumpSuit = currentTrumpSuit()) {
  if (!card) return false;
  if (isComparePlayCard(card, trumpSuit) || isShenBenleiTrump(card, trumpSuit)) return true;
  return card.type === "normal" && trumpSuit && card.suit === trumpSuit;
}

function isComparePlayCard(card, trumpSuit = currentTrumpSuit()) {
  if (!card) return false;
  if (card.type === "joker") return true;
  if (gameCardRank(card) === "2") return true;
  if ((card.suit === "H" || card.suit === "D") && card.rank === "5") return true;
  if (card.rank === "3" && trumpSuit && suitColor(card.suit) === suitColor(trumpSuit)) return true;
  return false;
}

function playSuit(card, trumpSuit = currentTrumpSuit()) {
  if (isMainPlayCard(card, trumpSuit)) return "TRUMP";
  return followSuit(card);
}

function uniquePlaySuits(cards, trumpSuit = currentTrumpSuit()) {
  return [...new Set(cards.map((card) => playSuit(card, trumpSuit)).filter(Boolean))];
}

function mainCardPower(card, trumpSuit = currentTrumpSuit()) {
  if (isShenBenleiTrump(card, trumpSuit)) return 30;
  if (card.type === "normal" && card.suit === "H" && card.rank === "5") return 0;
  if (card.type === "normal" && card.suit === "D" && card.rank === "5") return 1;
  if (card.joker === "big") return 2;
  if (card.joker === "small") return 3;
  if (card.type === "normal" && card.rank === "3" && trumpSuit) {
    if (card.suit === trumpSuit) return 4;
    if (suitColor(card.suit) === suitColor(trumpSuit)) return 5;
  }
  if (card.type === "normal" && gameCardRank(card) === "2") {
    if (card.suit === trumpSuit) return 6;
    return 7;
  }
  if (card.type === "normal" && trumpSuit && card.suit === trumpSuit) {
    return 8 + (rankSort[gameCardRank(card)] ?? 99);
  }
  return 99;
}

function patternValue(card, trumpSuit = currentTrumpSuit()) {
  if (isMainPlayCard(card, trumpSuit)) return mainCardPower(card, trumpSuit);
  return rankSort[gameCardRank(card)] ?? 99;
}

function patternKey(card, trumpSuit = currentTrumpSuit()) {
  return `${playSuit(card, trumpSuit)}:${patternValue(card, trumpSuit)}`;
}

function currentFrySuitStrength() {
  const order = state?.gameItems?.frySuitOrder;
  if (!Array.isArray(order) || order.length !== 4 || new Set(order).size !== 4) return null;
  return Object.fromEntries(order.map((suit, index) => [suit, order.length - index - 1]));
}

function colorfulFryOrderText() {
  const names = state?.gameItems?.frySuitOrderNames;
  return Array.isArray(names) && names.length === 4 ? names.join(" ＞ ") : "";
}

const COLORFUL_FRY_ORDER_VISIBLE_STAGES = new Set([
  OTHER_CARDS_STAGE,
  JIE_RANCHEN_SKILL_STAGE,
  "bidding",
  "score-bidding",
  "yokoyama-skill",
  "trump-selecting",
  "burying",
  "shen-haohao-skill",
  "frying",
  "fry-burying"
]);

function renderColorfulFryOrderBanner() {
  const order = colorfulFryOrderText();
  if (!order || !COLORFUL_FRY_ORDER_VISIBLE_STAGES.has(state?.stage)) return "";
  return `
    <div class="colorful-fry-order-banner" role="note">
      <span>✦ 缤纷顺序已生效</span>
      <strong>花色 ${escapeHtml(currentBidRankName())}：${escapeHtml(order)}</strong>
      <em>由大到小</em>
    </div>
  `;
}

function bidBeats(current, next, suitStrength = { D: 0, C: 1, H: 2, S: 3 }) {
  if (!current) return next.count >= 1;
  if (current.direct) return next.count >= 2;
  if (current.count === 1) return next.count >= 2;
  if (next.count > current.count) return true;
  if (next.count < current.count) return false;
  return (suitStrength[next.suit] ?? -1) > (suitStrength[current.suit] ?? -1);
}

function validateBidLikeSelection(type) {
  if (type === "bid" && !viewerCanBid()) return { ok: false, reason: "还没轮到你叫主/抢主" };
  if (type === "fry" && !viewerCanFry()) return { ok: false, reason: "还没轮到你炒底" };
  if (type === "trump" && !viewerCanRevealTrump()) return { ok: false, reason: "还没轮到你选择主花色" };

  const cards = selectedCards();
  if (!cards.length) return { ok: false, reason: `请选择同一花色的 ${currentBidRankName()}` };
  if (!cards.every(isTwoCard)) return { ok: false, reason: `只能选择 ${currentBidRankName()}` };
  const suits = uniqueFollowSuits(cards);
  if (suits.length !== 1) return { ok: false, reason: `必须选择同一花色的 ${currentBidRankName()}` };

  const bid = { count: cards.length, suit: suits[0] };
  const current = type === "bid" ? state.setup?.bid : type === "fry" ? state.setup?.fry?.lastBid : null;
  const frySuitStrength = type === "fry" ? currentFrySuitStrength() : null;
  const equalFry = type === "fry" && state.setup?.lafang?.canEqualFry && current && !current.direct
    && current.count >= 2 && bid.count === current.count && bid.suit === current.suit;
  if (!bidBeats(current, bid, frySuitStrength || undefined) && !equalFry) {
    if (current?.direct) return { ok: false, reason: `定主后首轮炒底至少需要 2 张同花色 ${currentBidRankName()}` };
    if (current?.count === 1) return { ok: false, reason: `当前是 1 张叫主，至少 2 张 ${currentBidRankName()} 才能抢` };
    return { ok: false, reason: `需要比 ${bidText(current)} 更大` };
  }
  return { ok: true, reason: "" };
}

function rankValue(card, trumpSuit = currentTrumpSuit()) {
  return patternValue(card, trumpSuit);
}

function nonMainRankOrderValue(card, trumpSuit = currentTrumpSuit()) {
  return suitTractorOrderValue(card, trumpSuit);
}

function mainTractorOrderValue(card, trumpSuit = currentTrumpSuit()) {
  if (!card) return 99;
  if (isShenBenleiTrump(card, trumpSuit)) return shenBenleiTractorOrderValue(card, trumpSuit);
  if (card.type === "normal" && trumpSuit && card.suit === trumpSuit && !isComparePlayCard(card, trumpSuit)) {
    const index = suitTractorOrderValue(card, trumpSuit);
    return index < 99 ? 8 + index : 99;
  }
  return patternValue(card, trumpSuit);
}

function tractorOrderValue(group, trumpSuit = currentTrumpSuit()) {
  const card = group.cards[0];
  if (!card) return 99;
  if (playSuit(card, trumpSuit) === "TRUMP") return mainTractorOrderValue(card, trumpSuit);
  return nonMainRankOrderValue(card, trumpSuit);
}

function consecutiveTractorGroups(previous, next, trumpSuit = currentTrumpSuit()) {
  const previousCard = previous.cards[0];
  const nextCard = next.cards[0];
  if (!previousCard || !nextCard) return false;
  if (playSuit(previousCard, trumpSuit) !== playSuit(nextCard, trumpSuit)) return false;
  return tractorOrderValue(next, trumpSuit) === tractorOrderValue(previous, trumpSuit) + 1;
}

function rankKey(card, trumpSuit = currentTrumpSuit()) {
  if (card.type === "joker") return `${playSuit(card, trumpSuit)}:JOKER:${card.joker}`;
  return `${playSuit(card, trumpSuit)}:${card.suit}:${gameCardRank(card)}`;
}

function cardsByRank(cards, trumpSuit = currentTrumpSuit()) {
  const map = new Map();
  cards.forEach((card) => {
    const key = rankKey(card, trumpSuit);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(card);
  });
  return [...map.entries()].map(([rank, rankCards]) => ({
    rank,
    cards: rankCards,
    count: rankCards.length,
    value: rankValue(rankCards[0], trumpSuit)
  }));
}

function detectPlayPattern(cards, trumpSuit = currentTrumpSuit()) {
  if (!cards.length) return null;
  if (cards.length === 1) return { type: "single", count: 1 };

  const suits = uniquePlaySuits(cards, trumpSuit);
  const groups = cardsByRank(cards, trumpSuit).sort((a, b) => tractorOrderValue(a, trumpSuit) - tractorOrderValue(b, trumpSuit) || a.value - b.value);
  if (groups.length === 1) {
    if (suits.length !== 1) return null;
    return { type: "multi", count: cards.length, width: cards.length, ranks: [groups[0].rank] };
  }

  if (suits.length !== 1) return null;
  const width = groups[0].count;
  if (width < 2) return null;
  if (!groups.every((group) => group.count === width)) return null;
  if (groups.some((group) => tractorOrderValue(group, trumpSuit) >= 99)) return null;
  for (let i = 1; i < groups.length; i += 1) {
    if (!consecutiveTractorGroups(groups[i - 1], groups[i], trumpSuit)) return null;
  }
  return {
    type: "tractor",
    count: cards.length,
    width,
    length: groups.length,
    ranks: groups.map((group) => group.rank)
  };
}

function leadInfoFromSnapshot(trick) {
  const lead = (trick?.plays || [])
    .filter((play) => play.played && play.cards?.length)
    .sort((a, b) => {
      const aIndex = Number.isFinite(a.turnIndex) ? a.turnIndex : Number.MAX_SAFE_INTEGER;
      const bIndex = Number.isFinite(b.turnIndex) ? b.turnIndex : Number.MAX_SAFE_INTEGER;
      return aIndex - bIndex;
    })[0];
  if (!lead) return null;
  const suits = uniquePlaySuits(lead.cards);
  return {
    playerId: lead.playerId,
    count: lead.cards.length,
    suit: suits.length === 1 ? suits[0] : null,
    pattern: detectPlayPattern(lead.cards)
  };
}

function viewerNeedsFollow(lead) {
  return Boolean(
    lead
    && !isSpectating()
    && lead.playerId !== state?.viewer?.id
    && !viewerPlayedCurrent()
  );
}

function validatePlaySelection() {
  if (!viewerCanPlayCurrent()) return { ok: false, reason: "还没轮到你出牌" };
  const cards = selectedCards();
  if (!cards.length) return { ok: false, reason: "请选择要出的牌" };

  const lead = leadInfoFromSnapshot(state.currentTrick);
  if (!lead) {
    if (!detectPlayPattern(cards)) {
      return { ok: false, reason: "首家只能出单张、同牌力多张，或连续牌力拖拉机" };
    }
    if (uniquePlaySuits(cards).length > 1) {
      return { ok: false, reason: "首家暂时必须出同一花色或同一主牌牌组" };
    }
    return { ok: true, reason: "" };
  }

  if (cards.length !== lead.count) {
    return { ok: false, reason: `本轮首家出了 ${lead.count} 张，必须跟 ${lead.count} 张` };
  }
  if (!lead.suit) return { ok: true, reason: "" };

  const sameSuitInHand = (state.hand || []).filter((card) => playSuit(card) === lead.suit).length;
  const sameSuitSelected = cards.filter((card) => playSuit(card) === lead.suit).length;
  const requiredSameSuit = Math.min(lead.count, sameSuitInHand);
  if (sameSuitSelected < requiredSameSuit) {
    if (sameSuitInHand >= lead.count) {
      return { ok: false, reason: `你有足够的${followSuitName(lead.suit)}，必须优先跟该花色` };
    }
    return { ok: false, reason: `你还有 ${sameSuitInHand} 张${followSuitName(lead.suit)}，必须先跟完` };
  }
  return { ok: true, reason: "" };
}

function viewerCanThrowLead() {
  return viewerCanPlayCurrent() && !leadInfoFromSnapshot(state.currentTrick);
}

function selectionAction() {
  if (viewerCanChooseAdvancedCards()) {
    if (state.stage === "shen-xiaoxu-skill") {
      const max = state.boardHeroSkills.advanced.reserveCount;
      const enabled = selectedCardIds.size > 0 && selectedCardIds.size <= max;
      return { action: "shen-xiaoxu-reserve", label: "横置选中的牌", enabled, reason: enabled ? "" : `请选择1～${max}张手牌` };
    }
    const isDeng = state.stage === "jie-denghuang-skill";
    const count = isDeng ? state.boardHeroSkills.advanced.exchangeCount : 1;
    return { action: isDeng ? "jie-denghuang-bury" : "jie-jiangzha-select", label: isDeng ? "扣回选中的牌" : "选为专属狗腿牌", enabled: selectedCardIds.size === count, reason: selectedCardIds.size === count ? "" : `请选择 ${count} 张${isDeng ? "手牌" : "非比牌"}` };
  }
  if (viewerCanBid()) {
    const validation = validateBidLikeSelection("bid");
    return { action: "bid-selected", label: "亮选中的2叫/抢主", enabled: validation.ok, reason: validation.reason };
  }
  if (viewerCanBury()) {
    const complete = selectedCardIds.size === state.kittySize;
    return {
      action: "bury-selected",
      label: buryInFlight ? "正在贴底…" : "贴底选中的牌",
      enabled: complete && !buryInFlight,
      reason: buryInFlight ? "贴底已提交，请稍候" : complete ? "" : `需要选择 ${state.kittySize} 张牌`
    };
  }
  if (viewerCanFry()) {
    const validation = validateBidLikeSelection("fry");
    return { action: "fry-selected", label: "用选中的2炒底", enabled: validation.ok, reason: validation.reason };
  }
  if (viewerCanChooseDogleg()) {
    return {
      action: "dogleg-selected",
      label: "选为狗腿牌",
      enabled: selectedCardIds.size === 1,
      reason: selectedCardIds.size === 1 ? "" : (state.setup?.lafang?.canChooseAnyCard ? "请选择1张手牌（允许比牌）" : "请选择1张非比牌")
    };
  }
  if (viewerCanPlayCurrent()) {
    if (throwDraftComponents) {
      const componentValidation = validateThrowComponentSelection();
      const throwValidation = validateThrowDraft();
      return {
        action: "add-throw-component",
        label: "加入甩牌框",
        enabled: componentValidation.ok,
        reason: componentValidation.reason,
        throwMode: true,
        throwEnabled: throwValidation.ok,
        throwReason: throwValidation.reason
      };
    }
    const validation = validatePlaySelection();
    return {
      action: "play-selected",
      label: "出选中的牌",
      enabled: validation.ok,
      reason: validation.reason,
      canEnterThrow: viewerCanThrowLead()
    };
  }
  return null;
}

function viewerAutoPlayEnabled() {
  return Boolean(viewerPlayer()?.autoPlayEnabled);
}

function renderAutoPlayControl() {
  if (isSpectating() || state?.stage !== "playing") return "";
  const enabled = viewerAutoPlayEnabled();
  return `
    <button
      type="button"
      class="secondary auto-play-toggle ${enabled ? "active" : ""}"
      data-action="${enabled ? "auto-play-off" : "auto-play-on"}"
      aria-pressed="${enabled ? "true" : "false"}"
      title="${enabled ? "取消后恢复手动出牌" : "轮到你时按规则从小到大自动出牌"}"
    >${enabled ? "取消托管" : "托管"}</button>
  `;
}

function renderAutoPlayMark(player) {
  return player?.autoPlayEnabled
    ? `<span class="auto-play-mark" title="该玩家已开启自动出牌">托管中</span>`
    : "";
}

function renderKaxiangControl() {
  if (isSpectating() || !state?.boardHeroSkills?.shenKaxiang?.canActivate) return "";
  return `<button type="button" class="secondary" data-action="shen-kaxiang-activate" title="每局一次，逆转当前炒底阶段或本轮剩余出牌顺序">逆转未来 · 发动</button>`;
}

function renderTurnPrompt() {
  if (isSpectating() || !viewerCanPlayCurrent()) return "";
  const lead = leadInfoFromSnapshot(state.currentTrick);
  return `<div class="my-turn-prompt" role="status"><span class="my-turn-arrow" aria-hidden="true">▶</span><strong>${viewerAutoPlayEnabled() ? "轮到你 · 托管中" : "轮到你出牌"}</strong><span>${viewerAutoPlayEnabled() ? "系统将自动出牌，可随时取消托管" : lead ? `本轮需跟 ${lead.count} 张` : "你先出牌 · 请选择要打出的牌"}</span></div>`;
}

function renderJiangwenTransferControl() {
  if (isSpectating() || !state?.boardHeroSkills?.shenJiangwen?.canActivate) return "";
  return `<button type="button" class="secondary" data-action="open-jiangwen-transfer">诈疾藏锋 · 移交首出权</button>`;
}

function renderJiangwenTransferDialog() {
  const targets = new Set(state.boardHeroSkills?.shenJiangwen?.targetPlayerIds || []);
  return `<div class="modal-backdrop"><section class="modal-card" role="dialog" aria-modal="true" aria-label="移交首出权">
    <div class="section-head"><h2>诈疾藏锋</h2><button type="button" class="secondary" data-action="close-dialog">取消</button></div>
    <p>选择一名其他玩家，由其领出本轮第一手牌。每局只能移交一次，本次计入丢失首出权次数。</p>
    <div class="dialog-actions">${(state.players || []).filter((player) => targets.has(player.id)).map((player) =>
      `<button type="button" data-action="shen-jiangwen-transfer" data-target-player-id="${escapeHtml(player.id)}">移交给 ${escapeHtml(player.name)}</button>`).join("")}</div>
  </section></div>`;
}

function renderTauntControl() {
  if (isSpectating() || state?.stage !== "playing") return "";
  return `
    <button
      type="button"
      class="secondary taunt-toggle"
      data-action="open-taunts"
      aria-haspopup="dialog"
      title="发送一条预设嘲讽词"
    >嘲讽</button>
  `;
}

function renderGameItemControl() {
  if (isSpectating() || !state?.gameItems?.canUse) return "";
  const available = Object.values(shopState?.inventory || {}).reduce((total, item) => total + Number(item?.available || 0), 0);
  const stageLabel = state.gameItems?.stageType === RESTART_CARD_STAGE ? "选择重开卡" : "选择卡牌";
  return `
    <button
      type="button"
      class="secondary item-use-toggle"
      data-action="open-items"
      aria-haspopup="dialog"
      title="在当前卡牌使用阶段选择对局道具"
    >${escapeHtml(stageLabel)}${available ? ` ${available}` : ""}</button>
  `;
}

function followSelectionLimit() {
  if (state?.stage !== "playing") return null;
  const lead = leadInfoFromSnapshot(state.currentTrick);
  return viewerNeedsFollow(lead) ? lead.count : null;
}

function selectedCountLabel() {
  const limit = followSelectionLimit();
  return limit === null ? `${selectedCardIds.size} 张已选` : `已选 ${selectedCardIds.size}/${limit}`;
}

function selectionLimitMessage() {
  const limit = followSelectionLimit();
  return limit === null ? "" : `本轮需跟 ${limit} 张，不能继续选牌`;
}

function renderHandMoreDialog() {
  return `<div class="modal-backdrop"><section class="modal-card hand-more-dialog" role="dialog" aria-modal="true" aria-label="牌局更多操作"><div class="section-head"><h2>更多操作</h2><button type="button" class="secondary" data-action="close-dialog">返回牌桌</button></div><p class="meta">查看和关闭面板不会清空已选手牌。</p><div class="hand-more-actions">${renderAutoPlayControl()}${renderTauntControl()}${renderGameItemControl()}<button type="button" class="secondary" data-action="open-history">出牌记录</button></div></section></div>`;
}

function renderHandControls(action) {
  if (isSpectating()) return `<div class="hand-waiting-controls"><span class="meta">观战中 · 仅查看手牌</span></div>`;
  if (!action && state?.stage !== "playing") {
    return (state?.gameItems?.canUse || state?.boardHeroSkills?.shenKaxiang?.canActivate) ? `<div class="hand-waiting-controls">${renderKaxiangControl()}${renderGameItemControl()}</div>` : "";
  }
  const clear = `<button type="button" class="secondary" data-action="clear-selection" ${!selectedCardIds.size ? "disabled" : ""}>清空</button>`;
  const more = `<button type="button" class="secondary" data-action="open-hand-more" aria-haspopup="dialog">更多</button>`;
  const skills = `${renderKaxiangControl()}${renderJiangwenTransferControl()}${viewerAutoPlayEnabled() ? renderAutoPlayControl() : ""}${renderGameItemControl()}`;
  let buttons = "", reason = "", waiting = "";
  if (action?.throwMode) {
    buttons = `${clear}<button type="button" data-action="add-throw-component" ${action.enabled ? "" : "disabled"}>加入牌型</button><button type="button" data-action="confirm-throw" ${action.throwEnabled ? "" : "disabled"}>确认甩牌</button><button type="button" class="secondary" data-action="cancel-throw">取消甩牌</button>`;
    reason = selectedCardIds.size ? (!action.enabled ? action.reason : "") : (!action.throwEnabled ? action.throwReason : "");
  } else if (action) {
    const label = action.action === "play-selected" ? `出牌${selectedCardIds.size ? ` · ${selectedCardIds.size}张` : ""}` : action.label;
    buttons = `${clear}<button type="button" data-action="${action.action}" ${action.enabled ? "" : "disabled"}>${escapeHtml(label)}</button>${more}`;
    reason = !action.enabled ? action.reason || "" : "";
  } else {
    const name = state.currentTrick?.currentTurnPlayerName || "其他玩家";
    waiting = viewerPlayedCurrent() ? `本轮已出，等待${name}` : `等待${name}出牌`;
    buttons = `${clear}<button type="button" data-action="play-selected" disabled>等待出牌</button>${more}`;
  }
  const throwEntry = action?.action === "play-selected" && action.canEnterThrow ? `<button type="button" class="secondary throw-entry" data-action="enter-throw">甩牌</button>` : "";
  return `<div class="hand-controls hand-action-bar ${action?.throwMode ? "throw-controls" : ""} ${action?.action === "play-selected" || action?.throwMode ? "my-turn-controls" : ""}">
    <div class="hand-action-meta"><span class="tag">${escapeHtml(selectedCountLabel())}</span>${waiting ? `<span class="turn-waiting">${escapeHtml(waiting)}</span>` : ""}</div>
    <div class="hand-primary-actions">${buttons}</div>
    ${throwEntry || skills ? `<div class="hand-skill-actions">${throwEntry}${skills}</div>` : ""}
    <span class="action-reason" role="status">${escapeHtml(reason)}</span>
  </div>`;
}

function renderThrowDraft() {
  if (!throwDraftComponents) return "";
  const totalCards = throwDraftComponents.reduce((total, component) => total + component.length, 0);
  return `
    <div class="throw-draft">
      <div class="throw-draft-head">
        <strong>甩牌框</strong>
        <span>${throwDraftComponents.length} 手 · ${totalCards} 张</span>
      </div>
      <div class="throw-components">
        ${throwDraftComponents.length ? throwDraftComponents.map((component, index) => {
          const cards = cardsFromIds(component);
          const pattern = detectPlayPattern(cards);
          return `
            <div class="throw-component">
              <div class="throw-component-title">
                <span>第 ${index + 1} 手 · ${escapeHtml(playPatternLabel(pattern))}</span>
                <button type="button" class="secondary" data-action="remove-throw-component" data-component-index="${index}">移除</button>
              </div>
              ${renderMiniCards(cards)}
            </div>
          `;
        }).join("") : `<div class="throw-draft-empty">尚未加入牌型</div>`}
      </div>
    </div>
  `;
}

function renderReadyControls({ waitingNextRound = false } = {}) {
  const viewer = viewerPlayer();
  if (!viewer || viewer.host) return "";
  const ready = Boolean(viewer.ready);
  const label = ready ? (waitingNextRound ? "取消下一局准备" : "取消准备") : "准备";
  return `<button type="button" class="${ready ? "secondary" : ""}" data-action="${ready ? "ready-off" : "ready-on"}">${escapeHtml(label)}</button>`;
}

function renderGameModeControls() {
  const gameMode = state.gameMode === "pve" ? "pve" : "pvp";
  const playMode = state.playMode === "team" ? "team" : "brawl";
  return `
    <div class="room-setting game-mode-control">
      <span class="meta">对战</span>
      <div class="segmented" role="group" aria-label="对战模式">
        <button type="button" data-action="game-mode" data-mode="pvp" aria-pressed="${gameMode === "pvp"}" class="${gameMode === "pvp" ? "" : "secondary"}" ${gameMode === "pvp" ? "disabled" : ""}>PVP</button>
        <button type="button" data-action="game-mode" data-mode="pve" aria-pressed="${gameMode === "pve"}" class="${gameMode === "pve" ? "" : "secondary"}" ${gameMode === "pve" ? "disabled" : ""}>PVE</button>
      </div>
    </div>
    ${gameMode === "pvp" ? `
      <div class="room-setting game-mode-control">
        <span class="meta">玩法</span>
        <div class="segmented" role="group" aria-label="PVP 玩法">
          <button type="button" data-action="play-mode" data-mode="brawl" aria-pressed="${playMode === "brawl"}" class="${playMode === "brawl" ? "" : "secondary"}" ${playMode === "brawl" ? "disabled" : ""}>乱斗</button>
          <button type="button" data-action="play-mode" data-mode="team" aria-pressed="${playMode === "team"}" class="${playMode === "team" ? "" : "secondary"}" ${playMode === "team" ? "disabled" : ""}>战队</button>
        </div>
      </div>
    ` : `
      <div class="room-setting game-mode-control">
        <span class="meta">真人队</span>
        <div class="segmented" role="group" aria-label="PVE 对战人数">
          ${[2, 3, 4].map((count) => `<button type="button" data-action="pve-human-count" data-count="${count}" aria-pressed="${Number(state.pveHumanCount) === count}" class="${Number(state.pveHumanCount) === count ? "" : "secondary"}" ${Number(state.pveHumanCount) === count ? "disabled" : ""}>${count}v${count}</button>`).join("")}
        </div>
      </div>
    `}
  `;
}

function renderTeamLobbyControls() {
  if (state.gameMode !== "pvp" || state.playMode !== "team") return "";
  return `<div class="lobby-team-options">
    <button type="button" class="secondary" data-action="random-teams">随机分队</button>
    <label class="team-random-toggle room-team-toggle">
      <input type="checkbox" role="switch" data-action="auto-random-teams" ${state.autoRandomTeams ? "checked" : ""}>
      <span>每局自动随机</span>
    </label><small class="room-setting-hint">${state.autoRandomTeams ? "每局结束后重新分队" : "下一局保持当前队伍"}</small>
  </div>`;
}

function renderOpeningBidPercentControl() {
  const options = [10, 15, 20, 25, 30, 35, 40, 45, 50];
  const current = options.includes(Number(state.openingBidPercent)) ? Number(state.openingBidPercent) : 40;
  return `<label class="room-setting opening-bid-control"><span class="meta">起始叫分</span>
    <select data-room-setting data-action="opening-bid-percent" data-opening-bid-percent aria-label="起始叫分占总牌分比例">
      ${options.map((percent) => `<option value="${percent}" ${percent === current ? "selected" : ""}>${percent}%${percent === 40 ? "（默认）" : ""}</option>`).join("")}
    </select><small class="room-setting-hint">占总牌分的比例，每档 5%</small></label>`;
}

function renderBankerScoreModeControl() {
  const current = state.bankerScoreMode === "team-average" ? "team-average" : "banker-remainder";
  return `<label class="room-setting"><span class="meta">庄腿积分</span>
    <select data-room-setting data-action="banker-score-mode" aria-label="庄腿积分模式">
      <option value="banker-remainder" ${current === "banker-remainder" ? "selected" : ""}>庄家承余</option>
      <option value="team-average" ${current === "team-average" ? "selected" : ""}>庄队均摊</option>
    </select><small class="room-setting-hint">${current === "team-average" ? "庄家与狗腿平均分摊积分" : "庄家承担庄队剩余积分"}</small></label>`;
}

function renderDoglegCountControl() {
  const max = Number.isFinite(state.setup?.doglegMax) ? state.setup.doglegMax : Math.max(0, state.players.length - 3);
  const current = Math.max(0, Math.min(max, state.setup?.doglegNeeded ?? 0));
  return `<label class="room-setting"><span class="meta">狗腿人数</span>
    <select data-room-setting data-action="dogleg-count" aria-label="狗腿人数">
      ${Array.from({ length: max + 1 }, (_, count) => `<option value="${count}" ${count === current ? "selected" : ""}>${count} 人</option>`).join("")}
    </select></label>`;
}

function renderDoglegModeControl() {
  const current = ["traditional", "dynamic", "hidden", "random-order"].includes(state.doglegMode)
    ? state.doglegMode : "traditional";
  const options = [
    { id: "traditional", label: "传统狗腿", title: "由庄家选择统一狗腿牌" },
    { id: "dynamic", label: "动态狗腿", title: "每名非庄家玩家独立随机狗腿牌，按标记数实时排名" },
    { id: "hidden", label: "暗狗腿", title: "随机确定固定狗腿，专属狗腿牌打出后公开身份" },
    { id: "random-order", label: "顺位狗腿", title: "随机同色同点牌组或正副皇牌组，并随机指定生效出牌顺位" }
  ];
  return `<label class="room-setting"><span class="meta">狗腿机制</span>
    <select data-room-setting data-action="dogleg-mode" aria-label="狗腿机制" aria-describedby="room-dogleg-mode-hint">
      ${options.map((option) => `<option value="${option.id}" ${option.id === current ? "selected" : ""}>${option.label}</option>`).join("")}
    </select><small id="room-dogleg-mode-hint" class="room-setting-hint">${options.find((option) => option.id === current).title}</small></label>`;
}

function renderRoomSettings() {
  return `<div class="room-settings-grid" role="group" aria-label="房间规则设置">
    ${renderGameModeControls()}
    ${state.playMode !== "team" ? `${renderOpeningBidPercentControl()}${renderBankerScoreModeControl()}${renderDoglegModeControl()}${renderDoglegCountControl()}` : ""}
  </div>`;
}

function renderLobbyStartControls(waitingNextRound) {
  if (isSpectating() || state.status !== "lobby") return "";
  const requirement = waitingNextRound
    ? "等待其他玩家进入下一局"
    : state.startRequirement || (state.canStart ? (state.viewer?.host ? "其他玩家已准备，可以开始游戏" : "玩家已准备，等待房主开始游戏") : "等待其他玩家准备");
  return `<div class="room-start-panel" role="group" aria-label="准备与开始游戏">
    <div class="room-start-status"><strong>${escapeHtml(readyStatusText())}</strong><span>${escapeHtml(requirement)}</span></div>
    <div class="room-start-buttons">${renderReadyControls({ waitingNextRound })}
      ${state.viewer?.host ? `<button type="button" class="room-start-button" data-action="start" ${canStart() ? "" : "disabled"}>开始游戏</button>` : ""}
    </div>
  </div>`;
}

function lobbyEmptyText(waitingNextRound) {
  if (waitingNextRound) return `${state.viewer?.host ? "你已返回房间" : "你已准备下一局"}，等待其他玩家确认。${readyStatusText()}。`;
  return "房主开始后，这里会显示你的 53 张手牌。";
}

function capturePersistentHeroImages() {
  const images = new Map();
  app.querySelectorAll("img[data-persistent-hero-image]").forEach((image) => {
    const key = image.dataset.persistentHeroImage;
    if (!key) return;
    const queue = images.get(key) || [];
    queue.push(image);
    images.set(key, queue);
  });
  return images;
}

function restorePersistentHeroImages(images, root = app) {
  root.querySelectorAll("img[data-persistent-hero-image]").forEach((placeholder) => {
    const queue = images.get(placeholder.dataset.persistentHeroImage) || [];
    const existing = queue.shift();
    if (!existing || existing.getAttribute("src") !== placeholder.getAttribute("src")) return;
    placeholder.replaceWith(existing);
  });
}

function renderPrimaryNavigation() {
  if (session || authState.account?.role !== "player") return "";
  const selected = homeView === "hero-home" ? "home"
    : ["hero-catalog", "hero-gacha"].includes(homeView) ? "heroes"
      : homeView === "achievements" ? "achievements"
        : ["rooms", "war-effort"].includes(homeView) ? "rooms" : "mine";
  return `<nav class="primary-navigation" aria-label="主要功能">${[
    ["rooms", "对局", "show-rooms"], ["home", "家园", "show-hero-home"],
    ["heroes", "英雄", "show-hero-catalog"], ["achievements", "成就", "show-achievements"],
    ["mine", "我的", "show-personal-hub"]
  ].map(([id, label, action]) => `<button type="button" class="${id === selected ? "active" : "secondary"}" data-action="${action}" ${id === selected ? 'aria-current="page"' : ""}>${label}</button>`).join("")}</nav>`;
}

function renderEnergyPanel() {
  const energy = energyState;
  return `<section class="panel energy-panel">
    <div class="section-head"><h2>PVE 体力</h2><strong>⚡ ${!energy || energy.unavailable ? "—" : `${escapeHtml(energy.energy)} / ${escapeHtml(energy.maximum)}`}</strong></div>
    <p>每次开局消耗 ${escapeHtml(energy?.pveStartCost || 6)} 点。体力不足仍可参战，但本局不发钻石、不计每日任务和 PVE 成就；重开不返还体力。</p>
    <div class="energy-actions"><span>${energy ? escapeHtml(energyRecoveryText(energy)) : "正在读取…"}</span>
    <button type="button" data-action="purchase-energy" ${!energy || energy.unavailable || !energy.canPurchase || energyPurchaseInFlight ? "disabled" : ""}>${energyPurchaseInFlight ? "购买中…" : `${escapeHtml(energy?.purchaseDiamondCost || 200)}💎 购买 ${escapeHtml(energy?.purchaseAmount || 6)} 点`}</button></div>
    ${energy && !energy.unavailable && !energy.canPurchase ? `<p class="meta">当前体力接近上限，无需购买。</p>` : ""}
  </section>`;
}

function renderPersonalHub() {
  return renderShell(`<section class="home-toolbar"><div><span class="eyebrow">PROFILE</span><h2>我的</h2></div></section>
    <section class="personal-entry-grid">${[
      ["数据与战绩", "查看排行和历史牌局", "show-statistics"],
      ["背包", "道具、皮肤与当前装备", "show-inventory"],
      ["钻石商城", "浏览和购买外观道具", "show-shop"],
      ["个人资料", "头像与账号设置", "show-account"],
      ["全服任务", "贡献进度和活动奖励", "show-war-effort"]
    ].map(([name, description, action]) => `<button type="button" class="panel personal-entry secondary" data-action="${action}"><strong>${name}</strong><span>${description}</span><b aria-hidden="true">›</b></button>`).join("")}</section>
    ${renderEnergyPanel()}<button type="button" class="secondary" data-action="logout-account">退出登录</button>`);
}

function homePageKey() {
  return `${homeView}:${homeView === "hero-home" ? heroHomeTab : homeView === "achievements" ? achievementPageTab : homeView === "hero-gacha" ? heroGachaTab : ""}`;
}

function renderShell(content) {
  const account = authState.account;
  const gameView = Boolean(state && state.stage !== "lobby");
  ensureDiamondWallet();
  ensureEnergyState();
  const accountLabel = account?.profile?.name || account?.username || "";
  const canLeaveCurrentRoom = Boolean(session && !session.spectator && state?.status === "lobby");
  const homeNavigation = !session && account?.role === "player";
  const nextViewKey = homeNavigation ? homePageKey() : "";
  if (shellViewKey) homeScrollPositions.set(shellViewKey, window.scrollY);
  app.querySelectorAll("details[data-ui-details]").forEach((element) => {
    uiDetailsState.set(`${shellViewKey}:${element.dataset.uiDetails}`, element.open);
  });
  app.querySelectorAll("input[data-task-hero]").forEach((input) => {
    uiTaskSelections.set(`${input.closest("[data-hero-task-id]")?.dataset.heroTaskId}:${input.value}`, input.checked);
  });
  const preservedScroll = new Map(
    [...app.querySelectorAll("[data-preserve-scroll]")].map((element) => [
      element.dataset.preserveScroll,
      { top: element.scrollTop, left: element.scrollLeft }
    ])
  );
  const persistentHeroImages = capturePersistentHeroImages();
  const nextShell = document.createElement("template");
  nextShell.innerHTML = `
    <div class="page ${gameView ? "game-page" : ""} ${homeNavigation ? "growth-page" : ""}">
      <header class="topbar ${gameView ? "game-topbar" : ""}">
        <div class="brand">
          <h1>炒地皮在线房间</h1>
          <p>多人在线牌桌，支持真人和机器人同局参与。</p>
        </div>
        <div class="topbar-actions">
          ${account ? `
            <span class="account-chip">
              ${account.profile ? avatarHtml(account.profile.name, account.profile.avatarUrl, "small", account.profile.avatarFrame) : `<span class="avatar small">管</span>`}
              ${renderEquippedTitle(account.profile?.equippedTitle)}
              <span>${escapeHtml(accountLabel)}</span>
              ${account.role === "admin" ? `<b>管理员</b>` : ""}
            </span>
            ${account.role === "player" ? `<span class="diamond-balance" title="当前钻石余额">💎 ${diamondWallet?.unavailable ? "暂不可用" : diamondWallet ? escapeHtml(diamondWallet.balance) : "…"}</span>` : ""}
            ${account.role === "player" ? `<span class="energy-balance" title="PVE 每次开局消耗 6 点体力">⚡ ${energyState?.unavailable ? "暂不可用" : energyState ? `${escapeHtml(energyState.energy)}/${escapeHtml(energyState.maximum)}` : "…"}</span>` : ""}
            ${!session ? `<button class="secondary compact-button" data-action="${account.role === "admin" ? "show-admin" : "show-account"}">${account.role === "admin" ? "管理后台" : "我的资料"}</button>` : ""}
            ${!session ? `<button class="secondary compact-button" data-action="logout-account">退出登录</button>` : ""}
          ` : `<button class="secondary compact-button" data-action="show-login">玩家登录</button>`}
          ${session ? `<button class="secondary compact-button" data-action="${session.spectator ? "leave-spectating" : canLeaveCurrentRoom ? "room-leave" : "leave"}" ${!session.spectator && !canLeaveCurrentRoom ? `title="席位会保留，可使用同一账号重新进入"` : ""}>${session.spectator ? "退出观战" : canLeaveCurrentRoom ? "退出房间" : "暂离牌桌"}</button>` : ""}
        </div>
      </header>
      ${renderPrimaryNavigation()}
      ${message ? `<div class="status toast ${messageBad ? "bad" : ""}" role="status">${escapeHtml(message)}</div>` : ""}
      ${state?.judgment && (activeDialog !== "result" || viewerEnteredNextRound()) ? renderJudgmentPanel() : ""}
      ${content}
      ${homeNavigation && !heroCardPreviewUnitId ? renderGrowthDialog() : ""}
      ${homeNavigation ? renderHeroCardPreview(heroUnitById(heroCardPreviewUnitId)) : ""}
    </div>
  `;
  restorePersistentHeroImages(persistentHeroImages, nextShell.content);
  app.replaceChildren(nextShell.content);
  shellViewKey = nextViewKey;
  app.querySelectorAll("details[data-ui-details]").forEach((element) => {
    const key = `${nextViewKey}:${element.dataset.uiDetails}`;
    if (uiDetailsState.has(key)) element.open = uiDetailsState.get(key);
  });
  app.querySelectorAll("input[data-task-hero]").forEach((input) => {
    const key = `${input.closest("[data-hero-task-id]")?.dataset.heroTaskId}:${input.value}`;
    if (uiTaskSelections.has(key) && !input.disabled) input.checked = uiTaskSelections.get(key);
  });
  app.querySelectorAll("[data-preserve-scroll]").forEach((element) => {
    const position = preservedScroll.get(element.dataset.preserveScroll);
    if (!position) return;
    element.scrollTop = position.top;
    element.scrollLeft = position.left;
  });
  updateHeroFreePullCountdown();
  if (nextViewKey) {
    const scrollY = homeScrollPositions.get(nextViewKey) || 0;
    window.requestAnimationFrame(() => {
      if (shellViewKey === nextViewKey) window.scrollTo({ top: scrollY, behavior: "instant" });
    });
  }
}

function renderHome() {
  ensureAuth();
  ensureJoinableRooms();
  ensurePlayerStatistics();
  if (homeView === "login") return renderLogin();
  if (homeView === "account") return renderAccountSettings();
  if (homeView === "personal-hub") return renderPersonalHub();
  if (homeView === "admin" || homeView === "players") return renderProfileManager();
  if (homeView === "shop") return renderShopPage();
  if (homeView === "inventory") return renderInventoryPage();
  if (homeView === "hero-home") return renderHeroHomePage();
  if (homeView === "hero-catalog") return renderHeroCatalogPage();
  if (homeView === "hero-gacha") return renderHeroGachaPage();
  if (homeView === "achievements") return renderAchievementPage();
  if (homeView === "war-effort") return renderWarEffortPage();
  renderShell(`
    <section class="home-toolbar">
      <div class="segmented home-tabs" role="tablist" aria-label="首页模块">
        <button type="button" class="${homeView === "rooms" ? "active" : "secondary"}" data-action="show-rooms">房间</button>
        <button type="button" class="${homeView === "stats" ? "active" : "secondary"}" data-action="show-statistics">数据</button>
        ${authState.account?.role === "player" ? `<button type="button" class="accent" data-action="show-war-effort">全服任务</button>` : ""}
      </div>
      ${homeView === "rooms" ? `
        <div class="home-room-actions">
          <button type="button" data-action="quick-create-room">创建房间</button>
          <button type="button" class="secondary" data-action="open-join-room">加入房间</button>
        </div>
      ` : ""}
    </section>
    ${homeView === "stats" ? renderHomeStatistics() : `
      ${renderSignedInIdentity()}
      ${renderJoinableRooms()}
    `}
    ${homeJoinOpen ? renderHomeJoinDialog() : ""}
  `);
}

function energyRecoveryText(energy) {
  if (!energy || energy.unavailable) return "体力服务暂不可用";
  if (!energy.nextRecoveryAt) return "体力已满";
  const remaining = Math.max(0, new Date(energy.nextRecoveryAt).getTime() - Date.now());
  const minutes = Math.max(1, Math.ceil(remaining / 60_000));
  return `${minutes} 分钟后恢复 1 点`;
}

function renderAchievementReward(achievement) {
  const rewards = [];
  if (achievement.rewardDiamonds) rewards.push(`💎 ${achievement.rewardDiamonds}`);
  if (achievement.title?.name) rewards.push(`称号「${achievement.title.name}」`);
  return rewards.join(" · ") || "纪念成就";
}

function renderAchievementCard(achievement) {
  const progress = Math.min(achievement.target, Number(achievement.progress) || 0);
  const progressPercent = achievement.target ? Math.min(100, Math.round(progress * 100 / achievement.target)) : 0;
  const status = achievement.claimed ? "claimed" : achievement.completed ? "claimable" : "locked";
  return `
    <article class="achievement-card ${status}">
      <div class="achievement-card-head">
        <div><span>${escapeHtml(achievement.categoryLabel || "")}</span><h3>${escapeHtml(achievement.name)}</h3><p class="meta">${escapeHtml(achievement.description)}</p></div>
        <b>${escapeHtml(progress)} / ${escapeHtml(achievement.target)}</b>
      </div>
      <div class="achievement-progress" aria-label="完成进度 ${progressPercent}%"><i style="width:${progressPercent}%"></i></div>
      <div class="achievement-card-foot">
        <span>${escapeHtml(renderAchievementReward(achievement))}</span>
        ${achievement.claimed
          ? `<span class="tag good">已领取</span>`
          : achievement.completed
            ? `<button type="button" data-action="claim-achievement" data-achievement-id="${escapeHtml(achievement.id)}" ${achievementClaimInFlight ? "disabled" : ""}>${achievementClaimInFlight === achievement.id ? "领取中…" : "领取"}</button>`
            : `<span class="tag">进行中</span>`}
      </div>
    </article>
  `;
}

function filteredAndSortedAchievements(achievements = []) {
  return achievementList(achievements, { filter: achievementFilter || "all", category: achievementCategory, retained: recentlyClaimedAchievements });
}

function renderAchievementTitles() {
  const titles = achievementState.ownedTitles || [];
  const selected = pendingTitleId === null ? (achievementState.equippedTitleId || "") : pendingTitleId;
  const title = titles.find((item) => item.id === selected);
  return `<section class="panel title-equipment-panel">
    <div class="section-head"><div><h2>称号预览</h2><p>选择后预览，点击装备才会更新。</p></div><span class="tag">已拥有 ${titles.length}</span></div>
    <div class="title-preview">${renderEquippedTitle(title)}<strong>${escapeHtml(authState.account?.profile?.name || authState.account?.username || "我")}</strong>${!title ? `<span class="meta">不装备称号</span>` : ""}</div>
    <div class="title-choice-list">${[{ id: "", name: "不装备" }, ...titles].map((item) => `<button type="button" class="title-choice ${selected === item.id ? "active" : "secondary"}" data-action="preview-title" data-title-id="${escapeHtml(item.id)}" aria-pressed="${selected === item.id}">${item.id ? renderEquippedTitle(item) : item.name}</button>`).join("")}</div>
    <button type="button" data-action="equip-title" data-title-id="${escapeHtml(selected)}" ${titleEquipInFlight || selected === (achievementState.equippedTitleId || "") ? "disabled" : ""}>${titleEquipInFlight ? "装备中…" : "确认装备"}</button>
    ${!titles.length ? `<p class="meta">获得成就或活动称号后，可在这里装备。</p>` : ""}
  </section>`;
}

function renderAchievementPage() {
  ensureAchievementState();
  if (authState.account?.role !== "player") { homeView = "rooms"; return renderHome(); }
  if (!achievementState) return renderShell(`<section class="panel"><div class="empty">正在读取成就…</div></section>`);
  if (achievementState.unavailable) return renderShell(`<section class="panel stack"><p>成就暂不可用，请重试。</p><button type="button" data-action="retry-achievements">重新读取</button></section>`);
  const achievements = achievementState.achievements || [];
  const categories = achievementState.categories || [];
  if (!achievementFilter) achievementFilter = achievements.some((item) => item.completed && !item.claimed) ? "claimable" : "unfinished";
  const visible = filteredAndSortedAchievements(achievements);
  const pending = claimableAchievementIds(achievements, achievementCategory);
  const categoryItems = achievementCategory ? achievements.filter((item) => item.category === achievementCategory) : achievements;
  const options = [
    { id: "claimable", label: "可领取", count: categoryItems.filter((item) => item.completed && !item.claimed).length },
    { id: "unfinished", label: "进行中", count: categoryItems.filter((item) => !item.completed).length },
    { id: "completed", label: "已领取", count: categoryItems.filter((item) => item.claimed).length },
    { id: "all", label: "全部", count: categoryItems.length }
  ];
  renderShell(`<section class="home-toolbar growth-heading"><div><span class="eyebrow">CAREER</span><h2>成就与称号</h2><p class="meta">已领取 ${escapeHtml(achievementState.claimedCount || 0)} / ${escapeHtml(achievementState.totalCount || achievements.length)} 项</p></div></section>
    <div class="segmented growth-tabs" aria-label="成就页面"><button type="button" class="${achievementPageTab === "goals" ? "active" : "secondary"}" data-action="achievement-tab" data-tab="goals">成就目标</button><button type="button" class="${achievementPageTab === "titles" ? "active" : "secondary"}" data-action="achievement-tab" data-tab="titles">我的称号</button></div>
    ${achievementPageTab === "titles" ? renderAchievementTitles() : `
      <section class="panel achievement-filters">
        <div class="segmented achievement-status-tabs" aria-label="成就状态">${options.map((option) => `<button type="button" class="${achievementFilter === option.id ? "active" : "secondary"}" data-action="filter-achievements" data-filter="${option.id}" aria-pressed="${achievementFilter === option.id}">${option.label} <small>${option.count}</small></button>`).join("")}</div>
        <div class="achievement-filter-tools"><label>分类<select data-action="achievement-category" aria-label="成就分类"><option value="">全部分类</option>${categories.map((category) => `<option value="${escapeHtml(category.id)}" ${achievementCategory === category.id ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("")}</select></label>
        ${pending.length || (achievementFilter === "claimable" && recentlyClaimedAchievements.size) ? `<button type="button" data-action="claim-visible-achievements" ${achievementClaimInFlight || !pending.length ? "disabled" : ""}>${achievementClaimInFlight === "batch" ? "领取中…" : pending.length ? `领取当前分类全部 · ${pending.length}项` : "当前分类奖励已领取"}</button>` : ""}</div>
      </section>
      <section class="achievement-list" aria-label="成就目标">${visible.slice(0, achievementVisibleCount).map((item) => renderAchievementCard({ ...item, categoryLabel: categories.find((category) => category.id === item.category)?.name })).join("") || `<div class="panel empty">${achievementFilter === "claimable" ? "当前分类没有待领奖励，可查看进行中的目标。" : "当前筛选下没有成就。"}</div>`}</section>
      ${visible.length > achievementVisibleCount ? `<button type="button" class="secondary growth-load-more" data-action="more-achievements">显示更多 · 还有 ${visible.length - achievementVisibleCount} 项</button>` : ""}
    `}`);
}

const warEffortResourceCopy = Object.freeze({
  red_cloth: { icon: "▦", earn: "本人每获得 40 牌分产出 1 个，单局最多 5 个", unit: "个" },
  bounty_order: { icon: "⚔", earn: "拖到敌方红五得 2 个、方五得 1 个，单局最多 5 个", unit: "个" },
  dreamleaf: { icon: "❧", earn: "首发至少 6 张并赢得本轮时产出 1 个，单局最多 2 个", unit: "个" },
  dark_iron: { icon: "◆", earn: "每次正常炒底产出 1 个，单局最多 2 个", unit: "个" },
  diamonds: { icon: "💎", earn: "每捐 20 钻石获得 1 贡献值", unit: "" },
  universal_fragments: { icon: "✦", earn: "每捐 1 个通用碎片获得 6 贡献值", unit: "个" },
  building_materials: { icon: "▰", earn: "每捐 25 建材获得 2 贡献值", unit: "" }
});

function warEffortStatusLabel(statusValue) {
  if (statusValue === "upcoming") return "即将开启";
  if (statusValue === "active") return "全服筹备中";
  if (statusValue === "completed") return "全服已完成";
  if (statusValue === "ended") return "活动已结束";
  return "暂不可用";
}

function renderWarEffortResource(resource, inventory, active) {
  const copy = warEffortResourceCopy[resource.id] || { icon: "◇", earn: "", unit: "" };
  const current = Math.min(Number(resource.current) || 0, Number(resource.target) || 0);
  const target = Number(resource.target) || 0;
  const progress = target ? Math.min(100, current * 100 / target) : 0;
  const available = Math.max(0, Number(inventory?.[resource.id]) || 0);
  const remaining = Math.max(0, target - current);
  const step = Number(resource.donationStep) || 1;
  const maxDonation = Math.min(available, remaining);
  const disabled = !active || remaining <= 0 || maxDonation < step || Boolean(warEffortDonationInFlight);
  return `
    <article class="war-effort-resource ${remaining <= 0 ? "completed" : ""}">
      <div class="war-effort-resource-head">
        <span class="war-effort-resource-icon" aria-hidden="true">${copy.icon}</span>
        <div><h3>${escapeHtml(resource.name)}</h3><p>${escapeHtml(copy.earn)}</p></div>
        <b>${current.toLocaleString("zh-CN")} / ${target.toLocaleString("zh-CN")}</b>
      </div>
      <div class="war-effort-progress" aria-label="${escapeHtml(resource.name)}进度 ${Math.floor(progress)}%"><i style="width:${progress.toFixed(2)}%"></i></div>
      <form class="war-effort-donation" data-form="war-effort-donation" data-resource-type="${escapeHtml(resource.id)}">
        <span>持有 <strong>${available.toLocaleString("zh-CN")}${copy.unit}</strong></span>
        <input name="amount" type="number" inputmode="numeric" min="${step}" step="${step}" max="${maxDonation}" value="${Math.min(maxDonation, step)}" aria-label="捐献${escapeHtml(resource.name)}数量" ${disabled ? "disabled" : ""}>
        <button type="submit" ${disabled ? "disabled" : ""}>${warEffortDonationInFlight === resource.id ? "捐献中…" : remaining <= 0 ? "已完成" : "捐献"}</button>
      </form>
    </article>
  `;
}

function renderWarEffortPage() {
  ensureWarEffortState();
  const account = authState.account;
  if (!account || account.role !== "player") {
    homeView = "rooms";
    return renderHome();
  }
  if (!warEffortState || warEffortLoading) {
    return renderShell(`<section class="panel"><div class="empty">正在读取全服筹备进度…</div></section>`);
  }
  if (warEffortState.unavailable) {
    return renderShell(`<section class="panel"><div class="empty">全服任务暂不可用，请稍后重试。</div></section>`);
  }
  const campaign = warEffortState.campaign || {};
  const active = campaign.status === "active";
  const totalCurrent = (campaign.resources || []).reduce((sum, resource) => sum + Math.min(1, (Number(resource.current) || 0) / (Number(resource.target) || 1)), 0);
  const totalProgress = (campaign.resources || []).length ? Math.floor(totalCurrent * 100 / campaign.resources.length) : 0;
  const timeText = `${new Date(campaign.startsAt).toLocaleString("zh-CN", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} — ${new Date(campaign.endsAt).toLocaleString("zh-CN", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
  return renderShell(`
    <section class="home-toolbar war-effort-toolbar">
      <div><span class="eyebrow">SERVER CAMPAIGN</span><h2>${escapeHtml(campaign.name)}</h2></div>
      <button type="button" class="secondary compact-button" data-action="show-rooms">返回房间</button>
    </section>
    <section class="war-effort-hero">
      <div>
        <span class="tag accent">${escapeHtml(warEffortStatusLabel(campaign.status))}</span>
        <h2>集全服之力，备战黑石关</h2>
        <p>牌局行为会产出四种筹备物资；也可捐献钻石、通用碎片和建材。七项目标全部完成后，任务才算完成。</p>
        <small>${escapeHtml(timeText)} · PVE 胜负均可产出，体力不足的牌局除外</small>
      </div>
      <div class="war-effort-summary">
        <span><small>综合进度</small><b>${escapeHtml(totalProgress)}%</b></span>
        <span><small>我的贡献</small><b>${Number(warEffortState.player?.contribution || 0).toLocaleString("zh-CN")}</b></span>
        <span><small>已参与玩家</small><b>${Number(campaign.contributorCount || 0).toLocaleString("zh-CN")}</b></span>
      </div>
    </section>
    ${campaign.status === "upcoming" ? `<div class="status">任务已上线，将在下一赛季开始时开放牌局产出与捐献。</div>` : ""}
    ${renderWarEffortRewards()}
    ${renderWarEffortChampion()}
    <section class="war-effort-grid">
      ${(campaign.resources || []).map((resource) => renderWarEffortResource(resource, warEffortState.player?.inventory, active)).join("")}
    </section>
    <section class="panel war-effort-rules">
      <div class="section-head"><div><h2>贡献值换算</h2><p>累计捐献贡献保留，兑换只消耗可用贡献。七项目标完成后，所有玩家均可领取 1,500 贡献并兑换奖励。</p></div></div>
      <div><span>红纹布 ×1</span><span>悬赏令 ×4</span><span>梦叶草 ×5</span><span>黑铁矿石 ×4</span><span>20钻石 = 1</span><span>通用碎片 ×6</span><span>25建材 = 2</span></div>
    </section>
  `);
}

function renderWarEffortChampion() {
  const champion = warEffortState?.champion;
  if (!champion) return "";
  const names = (champion.winners || []).map((winner) => escapeHtml(winner.name)).join("、");
  return `<section class="panel war-effort-champion">
    <div class="war-effort-champion-art">${avatarFrameArtworkHtml(champion.frameKey, "shop-feature", champion.frameName)}</div>
    <div class="war-effort-champion-copy"><span class="eyebrow">BLACKSTONE COMMANDER</span><h2>贡献冠军专属荣耀</h2>
      <div class="war-effort-champion-title">${renderEquippedTitle(champion.title)}<strong>${escapeHtml(champion.frameName)}</strong></div>
      <p>本期累计捐献贡献最高的玩家，额外获得永久专属头像框与称号。并列最高同奖；兑换和完成奖励不影响排名。</p>
      ${champion.settled ? names ? `<p class="war-effort-champion-winners">本期贡献冠军：<strong>${names}</strong> · ${Number(champion.winners[0]?.contribution || 0).toLocaleString("zh-CN")} 贡献</p>` : `<p>本期没有符合条件的贡献冠军。</p>` : `<p>全服筹备完成后确定获奖玩家，并自动发放奖励。</p>`}
      ${champion.awardedToMe ? `<div class="status good">你已获得冠军奖励，可分别在「我的皮肤」和「成就与称号」中装备。</div><div class="row"><button type="button" class="secondary compact-button" data-action="show-shop">我的皮肤</button><button type="button" class="secondary compact-button" data-action="show-achievements">装备称号</button></div>` : ""}
    </div></section>`;
}

function warEffortHeroReceived(hero, quantity = 1) {
  if (!hero) return "请选择一名 SSR 英雄";
  if (hero.stars >= 5) return `已满星，获得 ${quantity * 200} 通用碎片`;
  if (hero.stars) return `已拥有，获得 ${quantity * 40} 个该英雄专属碎片`;
  return `获得 1 星英雄${quantity > 1 ? `及 ${(quantity - 1) * 40} 个专属碎片` : ""}`;
}

function renderWarEffortRewards() {
  const { player = {}, shop = {}, reward = {} } = warEffortState || {};
  const unlocked = Boolean(shop.unlocked);
  const balance = Number(player.availableContribution || 0);
  const busy = Boolean(warEffortActionInFlight);
  return `<section class="panel war-effort-rewards">
    <div class="section-head"><div><h2>全服完成奖励</h2><p>所有玩家均可领取，无需捐献；每个账号限领一次。</p></div>
      <button type="button" data-action="claim-war-effort" ${!reward.available || busy ? "disabled" : ""}>${player.rewardClaimed ? "已领取 1,500 贡献" : !unlocked ? "全服完成后领取" : busy ? "处理中…" : "领取 1,500 贡献"}</button></div>
    <div class="war-effort-credit"><span>可用贡献 <b>${balance.toLocaleString("zh-CN")}</b></span><span>累计捐献贡献 ${Number(player.contribution || 0).toLocaleString("zh-CN")}</span></div>
  </section>
  <section class="panel war-effort-rewards"><div class="section-head"><div><h2>贡献兑换</h2><p>${unlocked ? "筹备已完成，捐献已关闭。兑换直接发放到英雄收藏、背包或我的皮肤。" : "七项目标全部完成后开放兑换，当前可预览奖励。"}</p></div><button type="button" class="secondary compact-button" data-action="refresh-war-effort" ${busy ? "disabled" : ""}>刷新进度</button></div>
    <div class="war-effort-shop-grid">${(shop.products || []).map((product) => {
      const hero = shop.heroes?.[0];
      const maxQuantity = Math.max(0, Math.min(Math.floor(balance / product.price), product.remaining ?? Infinity));
      const disabled = !unlocked || busy || maxQuantity < 1 || product.owned;
      const summary = product.type === "hero" ? `本期还可兑换 ${product.remaining} / ${product.limit} 张，所有 SSR 合计` : product.type === "frame" ? "永久拥有，每个账号兑换一次" : "不限总兑换数量";
      return `<article class="war-effort-shop-card">
        ${product.type === "frame" ? avatarFrameArtworkHtml(product.id, "shop-feature", product.name) : `<div class="war-effort-shop-icon" aria-hidden="true">${product.type === "hero" ? "SSR" : product.id === "restart-card" ? "↻" : product.id === "war-god-card" ? "⚔" : "♠♥♣♦"}</div>`}
        <h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(summary)}</p><strong>${product.price.toLocaleString("zh-CN")} 贡献 / ${product.type === "frame" ? "个" : "张"}</strong>
        <form data-form="war-effort-exchange" data-product-id="${escapeHtml(product.id)}" data-price="${product.price}">
          ${product.type === "hero" ? `<label>选择英雄<select name="heroId" ${disabled ? "disabled" : ""}>${(shop.heroes || []).map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}${item.stars ? ` · ${item.stars}星` : " · 未拥有"}</option>`).join("")}</select></label><small data-exchange-received>${escapeHtml(warEffortHeroReceived(hero))}</small>` : ""}
          ${product.type !== "frame" ? `<label>兑换数量<input name="quantity" type="number" inputmode="numeric" min="1" max="${Math.max(1, maxQuantity)}" step="1" value="1" ${disabled ? "disabled" : ""}></label>` : `<input name="quantity" type="hidden" value="1">`}
          <small data-exchange-cost>合计 ${product.price} 贡献</small>
          <button type="submit" ${disabled ? "disabled" : ""}>${product.owned ? "已拥有" : !unlocked ? "完成后开放" : product.remaining === 0 ? "已达兑换上限" : maxQuantity < 1 ? "贡献不足" : "兑换"}</button>
        </form></article>`;
    }).join("")}</div>
  </section>`;
}

function updateWarEffortExchangePreview(form) {
  const quantity = Number(form.elements.quantity?.value || 1);
  const cost = form.querySelector("[data-exchange-cost]");
  if (cost) cost.textContent = `合计 ${Number.isSafeInteger(quantity) && quantity > 0 ? (quantity * Number(form.dataset.price)).toLocaleString("zh-CN") : "—"} 贡献`;
  const received = form.querySelector("[data-exchange-received]");
  if (received) received.textContent = warEffortHeroReceived(warEffortState?.shop?.heroes?.find((hero) => hero.id === form.elements.heroId?.value), quantity);
}

async function mutateWarEffortRewards(action, payload = {}) {
  if (warEffortActionInFlight) return;
  const accountId = authState.account?.id;
  warEffortActionInFlight = action;
  render();
  try {
    const data = await api(`/api/war-effort/${action}`, { method: "POST", body: JSON.stringify(payload) });
    if (authState.account?.id !== accountId) return;
    warEffortState = data;
    if (action === "exchange") warEffortPendingExchange = null;
    resetShopState();
    resetHeroHomeState();
    setMessage(action === "claim" ? data.repeated ? "完成奖励已领取" : "已领取 1,500 贡献" : `已兑换：${data.exchange?.received || "奖励"}`);
  } catch (error) {
    if (authState.account?.id === accountId) {
      setMessage(error.message || "操作失败，请重试", true);
      ensureWarEffortState(true);
    }
  } finally {
    if (authState.account?.id === accountId) warEffortActionInFlight = "";
    render();
  }
}

function exchangeWarEffort(event) {
  event.preventDefault();
  const form = event.target.closest("form");
  const quantity = Number(form.elements.quantity?.value || 1);
  const productId = form.dataset.productId;
  const heroId = form.elements.heroId?.value || "";
  const product = warEffortState?.shop?.products?.find((item) => item.id === productId);
  const received = heroId ? warEffortHeroReceived(warEffortState.shop.heroes.find((hero) => hero.id === heroId), quantity) : `${product?.name} ×${quantity}`;
  if (!product || !Number.isSafeInteger(quantity) || quantity < 1) return;
  if (!window.confirm(`花费 ${product.price * quantity} 贡献兑换${product.name}？\n${received}`)) return;
  const signature = JSON.stringify({ productId, heroId, quantity });
  if (warEffortPendingExchange?.signature !== signature) warEffortPendingExchange = { signature, requestId: requestId() };
  mutateWarEffortRewards("exchange", { productId, heroId, quantity, requestId: warEffortPendingExchange.requestId });
}

async function donateWarEffort(event) {
  event.preventDefault();
  const formEl = event.target.closest("form");
  const resourceType = formEl?.dataset.resourceType || "";
  const amount = Number(new FormData(formEl).get("amount"));
  if (!resourceType || !Number.isSafeInteger(amount) || amount <= 0 || warEffortDonationInFlight) return;
  warEffortDonationInFlight = resourceType;
  render();
  try {
    const data = await api("/api/war-effort/donate", {
      method: "POST",
      body: JSON.stringify({ resourceType, amount, requestId: requestId() })
    });
    warEffortState = data;
    if (resourceType === "diamonds" && diamondWallet) diamondWallet.balance = data.player?.inventory?.diamonds;
    if (["universal_fragments", "building_materials"].includes(resourceType) && heroHomeState) {
      heroHomeState.universalFragments = data.player?.inventory?.universal_fragments;
      heroHomeState.buildingMaterials = data.player?.inventory?.building_materials;
    }
    const resourceName = data.campaign?.resources?.find((resource) => resource.id === resourceType)?.name || "资源";
    setMessage(`已捐献 ${data.donation?.amount || amount} ${resourceName}，获得 ${data.donation?.contribution || 0} 贡献值`);
  } catch (error) {
    setMessage(error.message || "捐献失败", true);
  } finally {
    warEffortDonationInFlight = "";
    render();
  }
}

function renderPveEnergyNotice() {
  if (state?.gameMode !== "pve" || isSpectating()) return "";
  ensureEnergyState();
  const unavailable = energyState?.unavailable;
  const current = unavailable ? null : Number(energyState?.energy);
  const cost = Number(energyState?.pveStartCost) || 6;
  const insufficient = Number.isFinite(current) && current < cost;
  const title = insufficient ? "体力不足，仍可参战" : unavailable ? "体力暂时无法确认" : "PVE 开局体力";
  const detail = insufficient || unavailable
    ? "本局将不发放钻石，也不计入每日任务和 PVE 成就。"
    : `开局后消耗 ${cost} 点，重开不返还。${energyRecoveryText(energyState)}。`;
  return `
    <div class="pve-energy-notice ${insufficient || unavailable ? "warning" : ""}">
      <span class="pve-energy-icon">⚡</span>
      <span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></span>
      <b>${unavailable ? "—" : energyState ? `${escapeHtml(energyState.energy)}/${escapeHtml(energyState.maximum)}` : "读取中"}</b>
      ${energyState && !unavailable && energyState.canPurchase ? `<button type="button" class="secondary compact-button" data-action="purchase-energy" ${energyPurchaseInFlight ? "disabled" : ""}>${energyPurchaseInFlight ? "购买中…" : "购买体力"}</button>` : ""}
    </div>
  `;
}

function renderHomeJoinDialog() {
  const account = authState.account;
  return `
    <div class="modal-backdrop">
      <section class="modal-card home-join-modal" role="dialog" aria-modal="true" aria-label="加入房间">
        <div class="section-head">
          <div>
            <h2>加入房间</h2>
            <div class="meta">输入朋友分享的 6 位房间号</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-home-dialog">关闭</button>
        </div>
        <form class="form" data-form="join">
          <label>
            房间号
            <input name="roomId" maxlength="6" required autofocus value="${escapeHtml(roomFromUrl())}" placeholder="例如：A7K2QD">
          </label>
          ${account?.profile ? `
            <div class="home-join-player">
              ${avatarHtml(account.profile.name, account.profile.avatarUrl, "normal", account.profile.avatarFrame)}
              <span>将以 <b>${escapeHtml(account.profile.name)}</b> 加入</span>
            </div>
          ` : `<div class="status bad">需要先登录玩家账号。</div>`}
          <button type="submit">${account?.profile ? "加入房间" : "前往登录"}</button>
        </form>
      </section>
    </div>
  `;
}

function renderSignedInIdentity() {
  const account = authState.account;
  if (!account?.profile) return account?.role === "admin"
    ? `<section class="account-banner admin"><b>管理员模式</b><span>管理员账号不绑定牌桌身份，可管理玩家或进行观战。</span></section>`
    : `<section class="account-banner login-required"><b>登录后参与牌局</b><span>未登录可以查看房间和数据；创建、加入和观战均需登录。</span><button type="button" data-action="show-login">玩家登录</button></section>`;
  return `
    <section class="account-banner">
      ${avatarHtml(account.profile.name, account.profile.avatarUrl, "normal", account.profile.avatarFrame)}
      <div><b>${escapeHtml(account.profile.name)}</b><span>玩家账号 ${escapeHtml(account.username)}</span></div>
    </section>
  `;
}

function renderJoinableRooms() {
  const content = joinableRoomsLoading && !joinableRoomsLoaded
    ? `<div class="empty">正在查找可加入房间...</div>`
    : joinableRooms.length
      ? `<div class="joinable-room-list">${joinableRooms.map(renderJoinableRoom).join("")}</div>`
      : `<div class="empty">暂无房间。可以先创建一个房间，再让朋友从这里加入。</div>`;

  return `
    <section class="panel stack joinable-rooms-panel">
      <div class="section-head">
        <div>
          <h2>当前房间</h2>
          <div class="meta">等待中的房间可加入；进行中的玩家可返回原席位，其他玩家可选择视角观战。</div>
        </div>
        <button type="button" class="secondary compact-button" data-action="refresh-rooms" ${joinableRoomsLoading ? "disabled" : ""}>
          ${joinableRoomsLoading ? "刷新中" : "刷新"}
        </button>
      </div>
      ${content}
    </section>
  `;
}

function renderJoinableRoom(room) {
  const players = room.players || [];
  const joinable = Boolean(room.joinable);
  const currentProfileId = authState.account?.profile?.id || authState.account?.profileId || "";
  const rejoinable = Boolean(currentProfileId && players.some((player) => player.profileId === currentProfileId));
  return `
    <article class="joinable-room-card ${joinable ? "" : "in-progress"}">
      <div class="joinable-room-main">
        <div>
          <div class="meta">房间号</div>
          <div class="joinable-room-code">${escapeHtml(room.roomId)}</div>
        </div>
        <div class="tags">
          <span class="tag ${joinable ? "good" : "accent"}">${escapeHtml(room.statusLabel || (joinable ? "可加入" : "进行中"))}</span>
          <span class="tag accent">${escapeHtml(room.playerCount)}/${escapeHtml(room.maxPlayers)} 人</span>
          <span class="tag accent">${escapeHtml(room.gameModeName || "PVP")} · ${escapeHtml(room.playModeName || "乱斗模式")}</span>
          ${room.gameMode === "pve" ? `<span class="tag">真人 ${escapeHtml(room.humanPlayerCount || 0)}/${escapeHtml(room.humanTarget || 2)}</span>` : ""}
          ${room.status === "lobby" ? `<span class="tag good">准备 ${escapeHtml(room.readyCount)}/${escapeHtml(room.readyNeededCount ?? (room.players || []).filter((player) => !player.host).length)}</span>` : ""}
          <span class="tag">房主 ${escapeHtml(room.hostName || "未知")}</span>
          ${room.playMode !== "team" ? `<span class="tag">起叫 ${escapeHtml(room.openingBidPercent || 40)}%</span>` : ""}
          ${room.playMode !== "team" ? `<span class="tag">${escapeHtml(room.bankerScoreModeName || "庄家承余")}</span>` : ""}
          ${room.phase ? `<span class="tag">${escapeHtml(room.phase)}</span>` : ""}
          <span class="tag">${escapeHtml(fmtTime(room.createdAt))}</span>
        </div>
      </div>
      <div class="joinable-room-players">
        ${players.map((player) => {
          const ownSeat = Boolean(currentProfileId && player.profileId === currentProfileId);
          return room.status === "dealt" ? `
          <button
            type="button"
            class="joinable-room-player spectate-player ${ownSeat ? "own-seat" : ""}"
            data-action="${ownSeat ? "join-listed-room" : "spectate-player"}"
            data-room-id="${escapeHtml(room.roomId)}"
            data-player-id="${escapeHtml(player.id)}"
            title="${ownSeat ? "返回自己的牌桌席位" : `以${escapeHtml(player.name)}的视角观战`}"
          >
            ${avatarHtml(player.name, player.avatarUrl, "normal", player.avatarFrame)}
            ${renderEquippedTitle(player.equippedTitle)}
            <span class="joinable-room-player-name">${escapeHtml(player.name)}</span>
            <span class="spectate-player-label">${ownSeat ? "返回" : authState.account ? "观战" : "登录后观战"}</span>
          </button>
        ` : `
          <span class="joinable-room-player ${player.ready ? "ready" : ""} ${ownSeat ? "own-seat" : ""}">
            ${avatarHtml(player.name, player.avatarUrl, "normal", player.avatarFrame)}
            ${renderEquippedTitle(player.equippedTitle)}
            <span class="joinable-room-player-name">${escapeHtml(player.name)}</span>
          </span>
        `;
        }).join("")}
      </div>
      <div class="joinable-room-actions">
        ${rejoinable ? `
          <button type="button" data-action="join-listed-room" data-room-id="${escapeHtml(room.roomId)}">
            ${room.status === "dealt" ? "返回牌桌" : "返回房间"}
          </button>
        ` : joinable ? `
          <button type="button" data-action="join-listed-room" data-room-id="${escapeHtml(room.roomId)}">
            ${authState.account?.profile ? "加入房间" : "登录后加入"}
          </button>
        ` : `
          <div class="meta">牌局已开始，点击上方玩家即可观战。</div>
        `}
      </div>
    </article>
  `;
}

function renderHomeStatistics() {
  const selectedRow = statisticsSelectedAccountId
    ? playerStatisticsRows.find((row) => row.account_id === statisticsSelectedAccountId)
    : null;
  if (selectedRow) return renderPlayerStatisticsDetail(selectedRow);

  const rows = sortedStatisticsRows();
  const appearances = rows.reduce((sum, row) => sum + (Number(row.games_played) || 0), 0);
  const recordedState = historyStatus?.enabled ? "记录中" : "未开启";
  const selectedSeason = statisticsSeasons.find((season) => String(season.season_id) === statisticsSeasonId) || null;
  const modeLabel = statisticsGameMode === "pve" ? "PVE" : "PVP";
  const rankingTitle = selectedSeason ? `${selectedSeason.name} · ${modeLabel} 数据榜` : `${modeLabel} 历史数据总榜`;
  const currentColumn = statisticsColumns().find((column) => column.key === statisticsSortKey) || statisticsColumns()[0];
  const body = playerStatisticsLoading && !playerStatisticsLoaded
    ? `<div class="empty">正在加载数据...</div>`
    : rows.length ? renderStatisticsTable(rows) : `<div class="empty">暂无符合当前模式、玩法和人数筛选的已记录牌局。</div>`;
  return `
    <section class="panel stack statistics-panel">
      <div class="section-head">
        <div>
          <h2>${escapeHtml(rankingTitle)}</h2>
          <div class="meta">列顺序保持固定；点击任意参数名称即可排行，再次点击切换升序或降序。</div>
        </div>
        <div class="statistics-header-tools">
          <label>模式
            <select data-action="select-statistics-game-mode">
              <option value="pvp" ${statisticsGameMode === "pvp" ? "selected" : ""}>PVP</option>
              <option value="pve" ${statisticsGameMode === "pve" ? "selected" : ""}>PVE</option>
            </select>
          </label>
          ${statisticsGameMode === "pvp" ? `<label>玩法
            <select data-action="select-statistics-play-mode">
              <option value="all" ${statisticsPlayMode === "all" ? "selected" : ""}>全部玩法</option>
              <option value="brawl" ${statisticsPlayMode === "brawl" ? "selected" : ""}>乱斗模式</option>
              <option value="team" ${statisticsPlayMode === "team" ? "selected" : ""}>战队模式</option>
            </select>
          </label>` : ""}
          <label>人数
            <select data-action="select-statistics-player-count">
              <option value="all" ${statisticsPlayerCount === "all" ? "selected" : ""}>全部人数</option>
              ${statisticsPlayerCountOptions().map((count) => `<option value="${count}" ${statisticsPlayerCount === String(count) ? "selected" : ""}>${count} 人</option>`).join("")}
            </select>
          </label>
          <label>统计范围
            <select data-action="select-statistics-season">
              <option value="all" ${statisticsSeasonId === "all" ? "selected" : ""}>历史总榜</option>
              ${statisticsSeasons.map((season) => `<option value="${escapeHtml(season.season_id)}" ${String(season.season_id) === statisticsSeasonId ? "selected" : ""}>${escapeHtml(season.name)}${season.is_active ? "（当前）" : ""}</option>`).join("")}
            </select>
          </label>
          <div class="statistics-sort-status"><span>当前排序</span><strong>${escapeHtml(currentColumn.label)} ${statisticsSortDirection === "desc" ? "↓" : "↑"}</strong></div>
        </div>
      </div>
      <div class="statistics-summary statistics-summary-wide">
        <div class="statistics-current-leader">
          ${rows[0] ? avatarHtml(rows[0].latest_name || "玩家", rows[0].latest_avatar_url || "", "normal", rows[0].avatar_frame || "") : ""}
          <span><i>当前排名第一</i><b class="player-name-copy">${renderEquippedTitle(rows[0]?.equipped_title)}<span class="name-text">${escapeHtml(rows[0]?.latest_name || "暂无")}</span></b><em>${rows[0] ? escapeHtml(currentColumn.format(currentColumn.value(rows[0]), rows[0])) : "-"}</em></span>
        </div>
        <div><span>上榜玩家</span><strong>${rows.length}</strong></div>
        <div><span>参赛人次</span><strong>${appearances}</strong></div>
        <div><span>${selectedSeason ? "赛季时间" : "记录状态"}</span><strong class="${!selectedSeason && historyStatus?.enabled ? "positive" : ""}">${selectedSeason ? escapeHtml(seasonDateRange(selectedSeason)) : recordedState}</strong></div>
      </div>
      ${!historyStatus?.enabled && historyStatus ? `<div class="status bad">线上牌局记录开关尚未开启，当前结算不会写入统计。</div>` : ""}
      ${body}
    </section>
  `;
}

function statisticsPlayerCountOptions() {
  if (statisticsGameMode === "pve") return [4, 6, 8];
  if (statisticsPlayMode === "brawl") return [5, 6, 7, 8, 9];
  return [4, 5, 6, 7, 8, 9];
}

function statisticNumber(value) {
  return Number(value) || 0;
}

function shortDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "未设置";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

function seasonDateRange(season) {
  return `${shortDate(season?.starts_at)} - ${season?.ends_at ? shortDate(season.ends_at) : "进行中"}`;
}

function dateTimeLocalValue(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function statisticDecimal(value, digits = 2) {
  return statisticNumber(value).toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

function statisticFixed2(value) {
  return statisticNumber(value).toFixed(2);
}

function statisticSigned(value, digits = 2) {
  const numeric = statisticNumber(value);
  return signedScore(statisticDecimal(numeric, digits), numeric);
}

function statisticPercent(value) {
  return `${statisticNumber(value).toFixed(1)}%`;
}

function statisticRate(wins, games) {
  const total = statisticNumber(games);
  return total ? statisticNumber(wins) * 100 / total : 0;
}

function statisticsColumns() {
  const column = (key, label, group, value, format = (item) => statisticDecimal(item, 0), signed = false, sortTitle = "") => ({ key, label, group, value, format, signed, sortTitle });
  const roleColumn = (key, label, group, field, format, signed = false) => column(key, label, group, (row) => statisticNumber(row[field]), format, signed);
  const fivePoints = (row, redField, diamondField, average = false) => {
    const points = statisticNumber(row[redField]) * 2 + statisticNumber(row[diamondField]);
    return average && statisticNumber(row.games_played) ? points / statisticNumber(row.games_played) : average ? 0 : points;
  };
  const fivePair = (row, redField, diamondField, average = false) => {
    const games = statisticNumber(row.games_played);
    const divisor = average && games ? games : 1;
    const digits = average ? 2 : 0;
    return `${statisticDecimal(statisticNumber(row[redField]) / divisor, digits)}/${statisticDecimal(statisticNumber(row[diamondField]) / divisor, digits)}`;
  };
  const fiveColumn = (key, label, redField, diamondField, average = false) => column(
    key,
    label,
    "牌局",
    (row) => fivePoints(row, redField, diamondField, average),
    (_value, row) => fivePair(row, redField, diamondField, average),
    false,
    `按${label}积分排行（红五×2 + 方五×1）`
  );
  const allyRole = statisticsGameMode === "pvp" && statisticsPlayMode === "brawl"
    ? { key: "dogleg", label: "狗腿" }
    : statisticsGameMode === "pvp" && statisticsPlayMode === "all"
      ? { key: "ally", label: "友方" }
      : { key: "teammate", label: "腿" };
  return [
    column("total_score", "总积分", "综合", (row) => statisticNumber(row.total_score), (value) => statisticSigned(value), true),
    column("games_played", "场次", "综合", (row) => statisticNumber(row.games_played)),
    column("wins", "胜场", "综合", (row) => statisticNumber(row.wins)),
    column("win_rate", "胜率", "综合", (row) => statisticNumber(row.win_rate), statisticPercent),
    column("average_score", "场均积分", "综合", (row) => statisticNumber(row.average_score), (value) => statisticSigned(value), true),
    column("mvp_count", "MVP次数", "综合", (row) => statisticNumber(row.mvp_count)),
    roleColumn("banker_games", "庄家场次", "庄家", "banker_games"),
    roleColumn("banker_score", "庄家积分", "庄家", "banker_score", (value) => statisticSigned(value), true),
    column("banker_win_rate", "庄家胜率", "庄家", (row) => statisticRate(row.banker_wins, row.banker_games), statisticPercent),
    roleColumn(`${allyRole.key}_games`, `${allyRole.label}场次`, allyRole.label, `${allyRole.key}_games`),
    roleColumn(`${allyRole.key}_score`, `${allyRole.label}积分`, allyRole.label, `${allyRole.key}_score`, (value) => statisticSigned(value), true),
    column(`${allyRole.key}_win_rate`, `${allyRole.label}胜率`, allyRole.label, (row) => statisticRate(row[`${allyRole.key}_wins`], row[`${allyRole.key}_games`]), statisticPercent),
    roleColumn("idle_games", "闲家场次", "闲家", "idle_games"),
    roleColumn("idle_score", "闲家积分", "闲家", "idle_score", (value) => statisticSigned(value), true),
    column("idle_win_rate", "闲家胜率", "闲家", (row) => statisticRate(row.idle_wins, row.idle_games), statisticPercent),
    fiveColumn("dragged_fives", "被拖红五/方五", "dragged_red_fives", "dragged_diamond_fives"),
    fiveColumn("dragged_average", "场均被拖红五/方五", "dragged_red_fives", "dragged_diamond_fives", true),
    column("total_trick_score", "累计牌分", "牌局", (row) => statisticNumber(row.total_trick_score)),
    column("trick_score_average", "场均牌分", "牌局", (row) => statisticNumber(row.games_played) ? statisticNumber(row.total_trick_score) / statisticNumber(row.games_played) : 0, statisticDecimal),
    fiveColumn("opponent_dragged_fives", "拖对方红五/方五", "opponent_dragged_red_fives", "opponent_dragged_diamond_fives"),
    fiveColumn("opponent_dragged_average", "场均拖对方红五/方五", "opponent_dragged_red_fives", "opponent_dragged_diamond_fives", true),
    fiveColumn("teammate_dragged_fives", "拖队友红五/方五", "teammate_dragged_red_fives", "teammate_dragged_diamond_fives"),
    fiveColumn("teammate_dragged_average", "场均拖队友红五/方五", "teammate_dragged_red_fives", "teammate_dragged_diamond_fives", true),
    column("won_tricks", "获胜轮次", "牌局", (row) => statisticNumber(row.won_tricks)),
    column("total_tricks", "总轮次", "牌局", (row) => statisticNumber(row.total_tricks)),
    column("round_win_rate", "轮次胜率", "牌局", (row) => statisticRate(row.won_tricks, row.total_tricks), statisticPercent),
    column("fry_count", "炒底次数", "牌局", (row) => statisticNumber(row.fry_count)),
    column("fry_average", "场均炒底数", "牌局", (row) => statisticNumber(row.games_played) ? statisticNumber(row.fry_count) / statisticNumber(row.games_played) : 0, statisticFixed2),
    column("won_trick_card_rate", "获胜张数占比", "牌局", (row) => statisticRate(row.won_trick_cards, row.total_hand_cards), statisticPercent),
    column("bottom_wins", "保底数", "牌局", (row) => statisticNumber(row.bottom_wins)),
    column("bottom_win_average", "场均保底数", "牌局", (row) => statisticNumber(row.games_played) ? statisticNumber(row.bottom_wins) / statisticNumber(row.games_played) : 0, statisticFixed2)
  ];
}

function sortedStatisticsRows() {
  const column = statisticsColumns().find((item) => item.key === statisticsSortKey) || statisticsColumns()[0];
  const direction = statisticsSortDirection === "asc" ? 1 : -1;
  return [...playerStatisticsRows].sort((left, right) => {
    const difference = column.value(left) - column.value(right);
    if (difference) return difference * direction;
    const scoreDifference = statisticNumber(right.total_score) - statisticNumber(left.total_score);
    if (scoreDifference) return scoreDifference;
    return String(left.latest_name || "").localeCompare(String(right.latest_name || ""), "zh-CN");
  });
}

function statisticsSectionStart(columns, index) {
  return index > 0 && columns[index - 1].group !== columns[index].group;
}

function renderStatisticsTable(rows) {
  const columns = statisticsColumns();
  return `
    <div class="statistics-table-note"><span>当前按 <b>${escapeHtml(columns.find((column) => column.key === statisticsSortKey)?.label || "总积分")}</b> ${statisticsSortDirection === "desc" ? "从高到低" : "从低到高"}排列</span><span>横向滑动可查看全部 ${columns.length} 项数据</span></div>
    <div class="statistics-table-wrap">
      <table class="statistics-table statistics-data-table">
        <thead><tr>
          <th class="statistics-user-column">排名 · 玩家</th>
          ${columns.map((column, index) => `
            <th class="${column.key === statisticsSortKey ? "selected-column" : ""} ${statisticsSectionStart(columns, index) ? "section-start" : ""}" ${column.key === statisticsSortKey ? `aria-sort="${statisticsSortDirection === "desc" ? "descending" : "ascending"}"` : ""}>
              <button type="button" class="statistics-column-button" data-action="sort-statistics" data-stat-key="${column.key}" title="${escapeHtml(column.sortTitle || `按${column.label}排行`)}">
                <span>${escapeHtml(column.label)}</span><i>${column.key === statisticsSortKey ? (statisticsSortDirection === "desc" ? "↓" : "↑") : ""}</i>
              </button>
            </th>
          `).join("")}
          <th></th>
        </tr></thead>
        <tbody>
          ${rows.map((row, rowIndex) => `
            <tr>
              <td class="statistics-user-column">
                <div class="statistics-user-cell">
                  <span class="rank-number rank-${rowIndex + 1}">${rowIndex + 1}</span>
                ${row.account_id ? `
                  <button type="button" class="statistics-player-button" data-action="show-player-statistics" data-account-id="${escapeHtml(row.account_id)}" title="${escapeHtml(row.latest_name || "玩家")} · @${escapeHtml(row.username || "player")}">
                    ${avatarHtml(row.latest_name || "玩家", row.latest_avatar_url || "", "small", row.avatar_frame || "")}
                    <span class="player-name-copy">${renderEquippedTitle(row.equipped_title)}<b>${escapeHtml(row.latest_name || "玩家")}</b></span>
                  </button>
                ` : `
                  <span class="statistics-player">
                    ${avatarHtml(row.latest_name || "玩家", row.latest_avatar_url || "", "small", row.avatar_frame || "")}
                    <span class="player-name-copy">${renderEquippedTitle(row.equipped_title)}<b>${escapeHtml(row.latest_name || "玩家")}</b></span>
                  </span>
                `}
                </div>
              </td>
              ${columns.map((column, columnIndex) => {
                const value = column.value(row);
                const tone = column.signed && value > 0 ? "positive" : column.signed && value < 0 ? "negative" : "";
                return `<td class="${column.key === statisticsSortKey ? "selected-column statistics-score" : ""} ${statisticsSectionStart(columns, columnIndex) ? "section-start" : ""} ${tone}">${escapeHtml(column.format(value, row))}</td>`;
              }).join("")}
              <td>${row.account_id ? `<button type="button" class="secondary compact-button" data-action="show-player-statistics" data-account-id="${escapeHtml(row.account_id)}">查看</button>` : ""}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function statisticsPlayerDetailKey(accountId) {
  return `${statisticsSeasonId}:${statisticsFilterKey()}:${accountId}`;
}

function showPlayerStatistics(accountId) {
  if (!accountId) return;
  if (statisticsSelectedAccountId !== accountId) {
    statisticsGameDate = "";
    statisticsGameLogId = "";
    historyFilter = "all";
  }
  const detailKey = statisticsPlayerDetailKey(accountId);
  statisticsSelectedAccountId = accountId;
  ensurePlayerGameHistory(accountId);
  if (statisticsPlayerDetails.has(detailKey) || statisticsPlayerDetailLoadingId === detailKey) {
    render();
    return;
  }
  statisticsPlayerDetailLoadingId = detailKey;
  render();
  api(`/api/history/players/${encodeURIComponent(accountId)}?${statisticsQueryParams()}`)
    .then((detail) => {
      statisticsPlayerDetails.set(detailKey, detail);
    })
    .catch((error) => {
      setMessage(error.message || "玩家数据加载失败", true);
    })
    .finally(() => {
      if (statisticsPlayerDetailLoadingId === detailKey) statisticsPlayerDetailLoadingId = "";
      render();
    });
}

function playerGameHistoryKey(accountId, date = statisticsGameDate) {
  return `${statisticsSeasonId}:${statisticsFilterKey()}:${accountId}:${date || "all"}`;
}

function playerGameDateRange(dateText) {
  if (!dateText) return null;
  const start = new Date(`${dateText}T00:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

function ensurePlayerGameHistory(accountId, force = false) {
  if (!accountId) return;
  const key = playerGameHistoryKey(accountId);
  if ((!force && statisticsPlayerGameLists.has(key)) || statisticsPlayerGamesLoadingKey === key) return;
  statisticsPlayerGamesLoadingKey = key;
  const params = new URLSearchParams({
    seasonId: statisticsSeasonId,
    gameMode: statisticsGameMode,
    limit: "100"
  });
  if (statisticsPlayMode !== "all") params.set("playMode", statisticsPlayMode);
  if (statisticsPlayerCount !== "all") params.set("playerCount", statisticsPlayerCount);
  const range = playerGameDateRange(statisticsGameDate);
  if (range) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  api(`/api/history/players/${encodeURIComponent(accountId)}/games?${params.toString()}`)
    .then((data) => {
      statisticsPlayerGameLists.set(key, data.games || []);
    })
    .catch((error) => {
      setMessage(error.message || "对局历史加载失败", true);
    })
    .finally(() => {
      if (statisticsPlayerGamesLoadingKey === key) statisticsPlayerGamesLoadingKey = "";
      render();
    });
}

function openStoredGameHistory(gameId, view = "settlement") {
  if (!gameId) return;
  statisticsGameLogId = gameId;
  statisticsGameLogView = view === "history" ? "history" : "settlement";
  historyFilter = "all";
  if (statisticsGameLogs.has(gameId) || statisticsGameLogLoadingId === gameId) {
    render();
    return;
  }
  statisticsGameLogLoadingId = gameId;
  render();
  api(`/api/history/games/${encodeURIComponent(gameId)}`)
    .then((data) => {
      if (data.game) statisticsGameLogs.set(gameId, data.game);
    })
    .catch((error) => {
      statisticsGameLogId = "";
      setMessage(error.message || "牌局记录加载失败", true);
    })
    .finally(() => {
      if (statisticsGameLogLoadingId === gameId) statisticsGameLogLoadingId = "";
      render();
    });
}

function statisticsRoleRow(row, key, label) {
  const games = statisticNumber(row[`${key}_games`]);
  const wins = statisticNumber(row[`${key}_wins`]);
  const score = statisticNumber(row[`${key}_score`]);
  return `<tr><td><span class="statistics-role-label role-${key}">${label}</span></td><td>${games}</td><td>${wins}</td><td>${statisticPercent(statisticRate(wins, games))}</td><td class="${score > 0 ? "positive" : score < 0 ? "negative" : ""}">${statisticSigned(score)}</td><td>${statisticSigned(games ? score / games : 0)}</td></tr>`;
}

function statisticsPerformanceItem(label, value, note) {
  return `<div class="statistics-performance-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(note)}</small></div>`;
}

function renderStatisticsTrend(trend = []) {
  const values = trend.map((item) => statisticNumber(item.running_score));
  if (!values.length) return `<div class="empty">暂无积分走势</div>`;
  const width = 760;
  const height = 210;
  const padding = 18;
  const minimum = Math.min(...values, 0);
  const maximum = Math.max(...values, 0);
  const range = Math.max(1, maximum - minimum);
  const points = values.map((value, index) => {
    const x = padding + index * ((width - padding * 2) / Math.max(1, values.length - 1));
    const y = height - padding - (value - minimum) / range * (height - padding * 2);
    return [x, y];
  });
  const pointString = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaPoints = `${padding},${height - padding} ${pointString} ${width - padding},${height - padding}`;
  const grid = [0.2, 0.5, 0.8].map((ratio) => `<line x1="${padding}" y1="${height * ratio}" x2="${width - padding}" y2="${height * ratio}"></line>`).join("");
  const dots = points.map(([x, y], index) => index === points.length - 1 || index === 0 || index % Math.max(1, Math.ceil(points.length / 8)) === 0 ? `<circle cx="${x}" cy="${y}" r="4"></circle>` : "").join("");
  return `
    <svg class="statistics-trend-chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="积分走势">
      <defs><linearGradient id="statistics-trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d8a6d" stop-opacity="0.24"></stop><stop offset="1" stop-color="#1d8a6d" stop-opacity="0.02"></stop></linearGradient></defs>
      <g class="chart-grid">${grid}</g><polygon class="chart-area" points="${areaPoints}"></polygon><polyline class="chart-line" points="${pointString}"></polyline><g class="chart-dots">${dots}</g>
    </svg>
  `;
}

function sortedPlayerRelationships(type, rows = []) {
  const sort = statisticsRelationshipSorts[type] || statisticsRelationshipSorts.bonds;
  const direction = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    const difference = statisticNumber(left[sort.key]) - statisticNumber(right[sort.key]);
    if (difference) return difference * direction;
    const gamesDifference = statisticNumber(right.games_played) - statisticNumber(left.games_played);
    if (gamesDifference) return gamesDifference;
    const scoreDifference = statisticNumber(right.own_score) - statisticNumber(left.own_score);
    if (scoreDifference) return scoreDifference;
    return String(left.latest_name || "").localeCompare(String(right.latest_name || ""), "zh-CN");
  });
}

function relationshipSortButton(type, key, label) {
  const sort = statisticsRelationshipSorts[type];
  const selected = sort.key === key;
  return `
    <button
      type="button"
      class="statistics-relationship-sort ${selected ? "selected" : ""}"
      data-action="sort-player-relationships"
      data-relationship-type="${type}"
      data-stat-key="${key}"
      ${selected ? `aria-sort="${sort.direction === "desc" ? "descending" : "ascending"}"` : ""}
    >${escapeHtml(label)} <i>${selected ? (sort.direction === "desc" ? "↓" : "↑") : ""}</i></button>
  `;
}

function renderPlayerRelationshipBoard(type, rows = [], loading = false) {
  const isBond = type === "bonds";
  const sortedRows = sortedPlayerRelationships(type, rows);
  const title = isBond ? "羁绊榜" : "对手榜";
  const note = isBond ? "最终阵营相同的牌局" : "最终阵营不同的牌局";
  return `
    <section class="statistics-detail-section statistics-relationship-section">
      <header>
        <div><h3>${title}</h3><span>${note}</span></div>
        <div class="statistics-relationship-sorters">
          ${relationshipSortButton(type, "games_played", "场数")}
          ${relationshipSortButton(type, "own_score", "本人积分")}
        </div>
      </header>
      ${loading ? `<div class="empty">正在读取...</div>` : sortedRows.length ? `
        <div class="statistics-relationship-table-wrap">
          <table class="statistics-relationship-table">
            <thead><tr><th>玩家</th><th>场数</th><th>本人积分</th></tr></thead>
            <tbody>${sortedRows.map((relationship) => {
              const score = statisticNumber(relationship.own_score);
              const identity = `
                ${avatarHtml(relationship.latest_name || "玩家", relationship.latest_avatar_url || "", "small", relationship.avatar_frame || "")}
                ${renderEquippedTitle(relationship.equipped_title)}
                <b>${escapeHtml(relationship.latest_name || "玩家")}</b>
              `;
              return `
                <tr>
                  <td>${relationship.account_id ? `
                    <button type="button" class="statistics-player-button" data-action="show-player-statistics" data-account-id="${escapeHtml(relationship.account_id)}">
                      ${identity}
                    </button>
                  ` : `<span class="statistics-player">${identity}</span>`}</td>
                  <td>${statisticNumber(relationship.games_played)}</td>
                  <td class="${score > 0 ? "positive" : score < 0 ? "negative" : ""}">${statisticSigned(score)}</td>
                </tr>
              `;
            }).join("")}</tbody>
          </table>
        </div>
      ` : `<div class="empty">${isBond ? "暂无同队记录" : "暂无对阵记录"}</div>`}
    </section>
  `;
}

function renderPlayerGameHistorySection(accountId) {
  const key = playerGameHistoryKey(accountId);
  const games = statisticsPlayerGameLists.get(key) || [];
  const loading = statisticsPlayerGamesLoadingKey === key;
  return `
    <section class="statistics-detail-section statistics-game-history-section">
      <header>
        <div>
          <h3>对局历史</h3>
          <span>按结束时间倒序，可查看完整牌局记录</span>
        </div>
        <label class="statistics-game-date-filter">
          <span>筛选日期</span>
          <input type="date" value="${escapeHtml(statisticsGameDate)}" data-action="filter-player-game-date">
          ${statisticsGameDate ? `<button type="button" class="secondary compact-button" data-action="clear-player-game-date">查看全部</button>` : ""}
        </label>
      </header>
      ${loading && !statisticsPlayerGameLists.has(key) ? `<div class="empty">正在读取对局历史...</div>` : games.length ? `
        <div class="statistics-game-list">
          ${games.map((game) => {
            const gameScore = statisticNumber(game.game_score);
            const outcome = game.won === true ? "胜" : game.won === false ? "负" : "平";
            const teammates = (game.players || []).map((player) => player.name).filter(Boolean).join("、");
            return `
              <article class="statistics-game-row">
                <div class="statistics-game-time">
                  <strong>${escapeHtml(fmtDateTime(game.finished_at))}</strong>
                  <span>房间 ${escapeHtml(game.room_code || "-")} · ${escapeHtml(game.game_mode === "pve" ? "PVE" : "PVP")} · ${escapeHtml(game.play_mode === "team" ? "战队模式" : "乱斗模式")}</span>
                </div>
                <div class="statistics-game-result">
                  <span class="tag ${game.won === true ? "good" : ""}">${outcome}</span>
                  <strong>${escapeHtml(displayRoleName(game.role || ""))}</strong>
                  <b class="${gameScore > 0 ? "positive" : gameScore < 0 ? "negative" : ""}">${escapeHtml(statisticSigned(gameScore))}</b>
                  <small>牌分 ${escapeHtml(game.trick_score || 0)} · 闲家 ${escapeHtml(game.idle_score || 0)}/${escapeHtml(game.threshold || 0)}</small>
                </div>
                <div class="statistics-game-players" title="${escapeHtml(teammates)}">${escapeHtml(teammates)}</div>
                <div class="statistics-game-actions">
                  <button type="button" class="compact-button" data-action="open-stored-game-history" data-history-view="settlement" data-game-id="${escapeHtml(game.game_id)}">查看结算</button>
                  <button type="button" class="secondary compact-button" data-action="open-stored-game-history" data-history-view="history" data-game-id="${escapeHtml(game.game_id)}">出牌记录</button>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : `<div class="empty">${statisticsGameDate ? "这一天没有已记录的牌局" : "暂无已记录的对局"}</div>`}
    </section>
    ${statisticsGameLogId ? renderStoredGameHistoryDialog() : ""}
  `;
}

function renderPlayerStatisticsDetail(baseRow) {
  const detailKey = statisticsPlayerDetailKey(baseRow.account_id);
  const detail = statisticsPlayerDetails.get(detailKey);
  const row = { ...baseRow, ...(detail?.player || {}) };
  const trend = detail?.trend || [];
  const relationships = detail?.relationships || {};
  const rank = [...playerStatisticsRows].sort((left, right) => statisticNumber(right.total_score) - statisticNumber(left.total_score)).findIndex((item) => item.account_id === row.account_id) + 1;
  const games = statisticNumber(row.games_played);
  const dragged = statisticNumber(row.dragged_red_fives) + statisticNumber(row.dragged_diamond_fives);
  const opponentDragged = statisticNumber(row.opponent_dragged_red_fives) + statisticNumber(row.opponent_dragged_diamond_fives);
  const teammateDragged = statisticNumber(row.teammate_dragged_red_fives) + statisticNumber(row.teammate_dragged_diamond_fives);
  const wonTricks = statisticNumber(row.won_tricks);
  const totalTricks = statisticNumber(row.total_tricks);
  const wonTrickCards = statisticNumber(row.won_trick_cards);
  const totalHandCards = statisticNumber(row.total_hand_cards);
  const selectedSeason = statisticsSeasons.find((season) => String(season.season_id) === statisticsSeasonId) || null;
  const allyRole = statisticsGameMode === "pvp" && statisticsPlayMode === "brawl"
    ? { key: "dogleg", label: "狗腿" }
    : statisticsGameMode === "pvp" && statisticsPlayMode === "all"
      ? { key: "ally", label: "友方" }
      : { key: "teammate", label: "腿" };
  const titleItems = [
    ["MVP", "mvp_count"], ["辅", "support_count"], ["躺", "couch_count"], ["坑", "pit_count"],
    ["僵", "stiff_count"], ["僵中僵", "stiffest_count"], ["雷", "thunder_count"], ["精", "precision_count"],
    ["神", "god_count"], ["天之上", "heaven_count"], ["神坑", "god_pit_count"], ["尽", "exhausted_count"], ["擎", "pillar_count"]
  ].filter(([, key]) => statisticNumber(row[key]) > 0);
  return `
    <div class="statistics-detail-page">
      <button type="button" class="secondary statistics-back-button" data-action="back-statistics">返回排行榜</button>
      <section class="statistics-detail-hero">
        <div class="statistics-detail-identity">
          ${avatarHtml(row.latest_name || "玩家", row.latest_avatar_url || "", "large", row.avatar_frame || "")}
          <div><span>${escapeHtml(selectedSeason?.name || "历史总榜")}第 ${rank || "-"} 名</span><h2>${renderEquippedTitle(row.equipped_title)}${escapeHtml(row.latest_name || "玩家")}</h2><small>@${escapeHtml(row.username || "player")} · ${games} 场 · 仅统计真人玩家</small></div>
        </div>
        <div class="statistics-headline"><span>总积分</span><strong class="${statisticNumber(row.total_score) > 0 ? "positive" : statisticNumber(row.total_score) < 0 ? "negative" : ""}">${statisticSigned(row.total_score)}</strong><small>场均 ${statisticSigned(row.average_score)}</small></div>
        <div class="statistics-headline"><span>胜率</span><strong>${statisticPercent(row.win_rate)}</strong><small>${statisticNumber(row.wins)} 胜 / ${statisticNumber(row.losses)} 负</small></div>
        <div class="statistics-headline"><span>累计牌分</span><strong>${statisticNumber(row.total_trick_score)}</strong><small>场均 ${statisticDecimal(games ? statisticNumber(row.total_trick_score) / games : 0, 1)}</small></div>
      </section>
      <div class="statistics-detail-grid">
        <div>
          <section class="statistics-detail-section">
            <header><h3>积分走势</h3><span>${statisticsPlayerDetailLoadingId === detailKey ? "读取中" : `最近 ${trend.length} 场`}</span></header>
            <div class="statistics-trend-wrap">${renderStatisticsTrend(trend)}<div><span>较早</span><span>当前 ${statisticSigned(row.total_score)} 分</span></div></div>
          </section>
          <section class="statistics-detail-section">
            <header><h3>身份表现</h3><span>积分、场次与胜率独立计算</span></header>
            <div class="statistics-role-table-wrap"><table class="statistics-role-table"><thead><tr><th>身份</th><th>场次</th><th>胜场</th><th>胜率</th><th>积分</th><th>场均</th></tr></thead><tbody>${statisticsRoleRow(row, "banker", "庄家")}${statisticsRoleRow(row, allyRole.key, allyRole.label)}${statisticsRoleRow(row, "idle", "闲家")}</tbody></table></div>
          </section>
        </div>
        <div>
          <section class="statistics-detail-section">
            <header><h3>牌局表现</h3><span>历史累计 / 场均</span></header>
            <div class="statistics-performance-grid">
              ${statisticsPerformanceItem("被拖红方五", dragged, `${statisticDecimal(games ? dragged / games : 0)} / 场`)}
              ${statisticsPerformanceItem("拖对方红方五", opponentDragged, `${statisticDecimal(games ? opponentDragged / games : 0)} / 场`)}
              ${statisticsPerformanceItem("拖队友红方五", teammateDragged, `${statisticDecimal(games ? teammateDragged / games : 0)} / 场`)}
              ${statisticsPerformanceItem("获胜轮次", wonTricks, `总轮次 ${totalTricks} · 轮次胜率 ${statisticPercent(statisticRate(wonTricks, totalTricks))}`)}
              ${statisticsPerformanceItem("获胜张数", wonTrickCards, `总手牌 ${totalHandCards} · 占比 ${statisticPercent(statisticRate(wonTrickCards, totalHandCards))}`)}
              ${statisticsPerformanceItem("炒底次数", statisticNumber(row.fry_count), `${statisticDecimal(games ? statisticNumber(row.fry_count) / games : 0)} / 场`)}
              ${statisticsPerformanceItem("保底", statisticNumber(row.bottom_wins), `${statisticDecimal(games ? statisticNumber(row.bottom_wins) / games : 0)} / 场`)}
            </div>
          </section>
          <section class="statistics-detail-section">
            <header><h3>称号记录</h3><span>可同时获得多个称号</span></header>
            ${titleItems.length ? `<div class="statistics-title-list">${titleItems.map(([label, key]) => `<div><span>${label}</span><b>${statisticNumber(row[key])}</b></div>`).join("")}</div>` : `<div class="empty">暂无称号记录</div>`}
          </section>
        </div>
      </div>
      <div class="statistics-relationship-grid">
        ${renderPlayerRelationshipBoard("bonds", relationships.bonds || [], statisticsPlayerDetailLoadingId === detailKey)}
        ${renderPlayerRelationshipBoard("opponents", relationships.opponents || [], statisticsPlayerDetailLoadingId === detailKey)}
      </div>
      ${renderPlayerGameHistorySection(row.account_id)}
    </div>
  `;
}

function renderLogin() {
  renderShell(`
    <div class="auth-page-grid">
      <section class="panel stack auth-panel">
        <div class="section-head">
          <h2>玩家登录</h2>
          <button type="button" class="secondary compact-button" data-action="show-rooms">返回房间</button>
        </div>
        ${authState.bootstrapRequired ? `<div class="status bad">管理员账号尚未创建，请先完成服务器初始化设置。</div>` : ""}
        <form class="form" data-form="account-login">
          <label>用户名<input name="username" autocomplete="username" required maxlength="24"></label>
          <label>密码<input name="password" type="password" autocomplete="current-password" required maxlength="72"></label>
          <button type="submit" ${!authState.configured || !authState.initialized ? "disabled" : ""}>登录</button>
        </form>
      </section>
    </div>
  `);
}

function renderAccountSettings() {
  const account = authState.account;
  if (!account) {
    homeView = "login";
    return renderLogin();
  }
  const profile = account.profile;
  const nextAvatarAt = account.nextAvatarChangeAt ? new Date(account.nextAvatarChangeAt) : null;
  const avatarLocked = nextAvatarAt && nextAvatarAt.getTime() > Date.now();
  renderShell(`
    <div class="settings-grid">
      ${profile ? `
        <section class="panel stack">
          <div class="section-head">
            <div><h2>我的头像</h2><div class="meta">头像由浏览器压缩后上传，每 7 天可以更换一次。</div></div>
            <button type="button" class="secondary compact-button" data-action="show-rooms">返回房间</button>
          </div>
          <div class="account-profile-preview">
            ${avatarHtml(profile.name, profile.avatarUrl, "normal", profile.avatarFrame)}
            <div><b>${escapeHtml(profile.name)}</b><span>用户名 ${escapeHtml(account.username)}</span></div>
          </div>
          <form class="form" data-form="own-avatar">
            <label>选择新头像<input type="file" name="avatar" accept="image/png,image/jpeg,image/webp" required ${avatarLocked ? "disabled" : ""}></label>
            ${avatarLocked ? `<div class="status">下次可更换：${escapeHtml(fmtDateTime(account.nextAvatarChangeAt))}</div>` : ""}
            <button type="submit" ${avatarLocked ? "disabled" : ""}>更换头像</button>
          </form>
        </section>
      ` : ""}
      <section class="panel stack">
        <h2>修改密码</h2>
        <form class="form" data-form="change-password">
          <label>当前密码<input type="password" name="currentPassword" autocomplete="current-password" required maxlength="72"></label>
          <label>新密码<input type="password" name="newPassword" autocomplete="new-password" required minlength="6" maxlength="72"></label>
          <label>确认新密码<input type="password" name="confirmPassword" autocomplete="new-password" required minlength="6" maxlength="72"></label>
          <button type="submit">保存新密码</button>
        </form>
      </section>
    </div>
  `);
}

function heroUnitById(unitId) {
  return (heroHomeState?.units || []).find((unit) => unit.id === unitId) || null;
}

function ownedHeroUnit(unitId) {
  return (heroHomeState?.ownedUnits || []).find((unit) => unit.id === unitId) || null;
}

function heroStars(stars) {
  const count = Math.max(0, Math.min(5, Number(stars) || 0));
  return `<span class="hero-stars" aria-label="${count}星">${"★".repeat(count)}${"☆".repeat(5 - count)}</span>`;
}

function formatHeroProductionNumber(value, maximumFractionDigits = 2) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return String(Number(number.toFixed(maximumFractionDigits)));
}

function heroProductionRuleDescription() {
  const rules = heroHomeState?.rules || {};
  const rates = (value) => (Array.isArray(value) ? value : []).map((item) => formatHeroProductionNumber(item)).join("/");
  const bonusPerLevel = formatHeroProductionNumber(Number(rules.productionBonusPerLevel || 0) * 100, 1);
  return `1～5星基础时薪：SR ${rates(rules.srProduction)}，SSR ${rates(rules.ssrProduction)}，小兵 ${rates(rules.minionProduction)}；区域每级增加${bonusPerLevel}%。领取只发整数，小数继续留在对应区域。`;
}

function heroDisplayName(unit) {
  if (!unit?.namePrefix) return `<span class="hero-base-name">${escapeHtml(unit?.name || "")}</span>`;
  return `<span class="hero-name-prefix">${escapeHtml(unit.namePrefix)}</span><span class="hero-base-name">${escapeHtml(unit.baseName || unit.name)}</span>`;
}

function heroCardVariantPath(value, size = "full") {
  const path = String(value || "");
  if (!/-card-v\d+\.png$/.test(path)) return path;
  const suffix = size === "thumb" ? "-thumb.webp" : size === "medium" ? "-medium.webp" : ".webp";
  return `${path.slice(0, -4)}${suffix}`;
}

function heroCardArtwork(unit, className = "", persistentKey = "", size = "full") {
  if (!unit?.cardImage) return "";
  const persistentAttribute = persistentKey
    ? ` data-persistent-hero-image="${escapeHtml(persistentKey)}"`
    : "";
  const source = heroCardVariantPath(unit.cardImage, size);
  return `<img class="hero-card-art ${escapeHtml(className)}" src="${escapeHtml(versionedAssetUrl(source))}" alt="${escapeHtml(unit.name)}英雄卡面" loading="lazy" decoding="async"${persistentAttribute}>`;
}

function heroUnitBadge(unit, size = "normal") {
  if (!unit) return `<span class="hero-unit-badge ${size} empty">空</span>`;
  const color = unit.color || "#527b70";
  return `<span class="hero-unit-badge ${size}" style="--hero-color:${escapeHtml(color)}" title="${escapeHtml(unit.name)}">${heroCardArtwork(unit, "hero-unit-badge-art", "", "thumb") || `<b>${escapeHtml(unit.shortName || unit.name?.slice(0, 1) || "英")}</b>`}</span>`;
}

function renderHeroCardPreview(unit) {
  if (!unit) return "";
  const owned = ownedHeroUnit(unit.id);
  return `
    <div class="modal-backdrop hero-card-preview-backdrop">
      <section class="modal-card hero-card-preview-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(`${unit.name}英雄卡详情`)}">
        <div class="section-head">
          <div>
            <span class="eyebrow">HERO CARD</span>
            <h2 class="hero-display-name">${heroDisplayName(unit)}</h2>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-hero-card-preview">关闭</button>
        </div>
        <div class="hero-card-preview-layout">
          ${heroCardArtwork(unit, "hero-card-preview-art") || heroUnitBadge(unit, "catalog")}
          <div class="hero-card-preview-copy">
            ${owned ? heroStars(owned.stars) : `<span class="hero-locked-label">未获得</span>`}
            <div><span class="tag ${unit.rarity === "ssr" ? "good" : ""}">${escapeHtml(String(unit.rarity || unit.type).toUpperCase())}</span>${unit.gender ? `<span class="tag">${unit.gender === "female" ? "女" : "男"}</span>` : ""}</div>
            <div class="hero-card-preview-skill">
              <span>英雄技能</span>
              <h3>${escapeHtml(unit.skillName || "暂无技能")}</h3>
              <p>${escapeHtml(unit.skillDescription || "暂无技能说明")}</p>
            </div>
            <p class="meta">开局从随机候选中选择英雄，不影响家园产出；已拥有英雄沿用实际星级。</p>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderBattleHeroMark(snapshot, compact = false, playerId = "") {
  if (!snapshot) return "";
  const imageKey = `battle:${playerId || "unknown"}:${snapshot.heroId || snapshot.name}:${compact ? "compact" : "full"}`;
  return `
    <button type="button" class="battle-hero-mark ${compact ? "compact" : ""}" style="--hero-color:${escapeHtml(snapshot.color || "#527b70")}" title="${escapeHtml(`${snapshot.name} · ${snapshot.skillName} · 点击查看详情`)}" aria-label="${escapeHtml(`查看${snapshot.name}英雄图片和技能`)}" data-action="open-battle-hero-preview" data-player-id="${escapeHtml(playerId)}">
      ${heroCardArtwork(snapshot, "battle-hero-art", imageKey, "thumb") || `<b>${escapeHtml(snapshot.shortName || snapshot.name?.slice(0, 1) || "英")}</b>`}
      <span>${escapeHtml(snapshot.name)}</span>
    </button>
  `;
}

function battleHeroSnapshotForPlayer(playerId) {
  return state?.players?.find((player) => player.id === playerId)?.battleHeroSnapshot || null;
}

function renderBattleHeroPreview() {
  const snapshot = battleHeroSnapshotForPlayer(battleHeroPreviewPlayerId);
  if (!snapshot) return "";
  return `
    <div class="modal-backdrop hero-card-preview-backdrop">
      <section class="modal-card hero-card-preview-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(`${snapshot.name}英雄详情`)}">
        <div class="section-head">
          <div>
            <span class="eyebrow">BATTLE HERO</span>
            <h2>${escapeHtml(snapshot.name)}</h2>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        <div class="hero-card-preview-layout">
          ${heroCardArtwork(snapshot, "hero-card-preview-art") || heroUnitBadge(snapshot, "catalog")}
          <div class="hero-card-preview-copy">
            ${heroStars(snapshot.stars)}
            <span class="tag good">本局锁定 ${escapeHtml(snapshot.stars)} 星</span>
            <div class="hero-card-preview-skill">
              <span>英雄技能</span>
              <h3>${escapeHtml(snapshot.skillName || "暂无技能")}</h3>
              <p>${escapeHtml(snapshot.skillDescription || "本局快照未保存技能说明，请在英雄图鉴查看完整规则。")}</p>
            </div>
            <p class="meta">本局已锁定该英雄、星级和技能版本。</p>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderHeroSectionNav(active) {
  if (active === "hero-home") return "";
  return `<div class="segmented growth-tabs" aria-label="英雄系统模块"><button type="button" class="${active === "hero-catalog" ? "active" : "secondary"}" data-action="show-hero-catalog">英雄图鉴</button><button type="button" class="${active === "hero-gacha" ? "active" : "secondary"}" data-action="show-hero-gacha">抽卡与兑换</button></div>`;
}

function renderHeroLoadingPage(active) {
  renderShell(`${renderHeroSectionNav(active)}<section class="panel"><div class="empty">${heroHomeLoading ? "正在读取英雄家园…" : "英雄家园暂不可用"}</div></section>`);
}

function renderHomeRegionCard(region) {
  const slots = regionSlots(region).filter((slot) => slot.unlocked);
  const placed = slots.find((slot) => slot.unit)?.unit;
  const hours = Number(region.productionHours || 0), maximum = Number(region.maxProductionHours || 6);
  return `<article class="home-region-card region-${escapeHtml(region.id)} compact-region-card">
    <div class="region-card-overview">
      ${placed?.cardImage ? `<button type="button" class="home-hero-card-button" data-action="open-hero-card-preview" data-unit-id="${escapeHtml(placed.id)}" aria-label="查看${escapeHtml(placed.name)}完整卡面">${heroCardArtwork(placed, "region-summary-art", "", "medium")}</button>` : heroUnitBadge(placed, "large")}
      <div class="region-summary-copy"><div class="section-head"><h3>${escapeHtml(region.name)} · Lv.${escapeHtml(region.level)}</h3>${region.isFull ? `<span class="tag accent">已满仓</span>` : ""}</div>
        <p>${escapeHtml(placed?.name || "尚未派驻角色")}${placed ? heroStars(placed.stars) : ""}</p>
        <p class="meta">总计 ${formatHeroProductionNumber(region.ratePerHour)} 钻/小时 · ${slots.filter((slot) => slot.unit).length}/${slots.length} 槽已派驻</p>
        <div class="home-production-track"><i style="width:${Math.min(100, hours / maximum * 100).toFixed(2)}%"></i></div>
        <span class="meta">${hours.toFixed(1)} / ${maximum} 小时${!Number(region.ratePerHour) ? " · 暂无产出" : ""}</span>
      </div>
    </div>
    <div class="region-summary-actions"><strong>可领取 ${escapeHtml(region.collectableDiamonds || 0)} 💎</strong><button type="button" data-action="collect-home" data-region-id="${escapeHtml(region.id)}" ${heroActionInFlight || !Number(region.collectableDiamonds) ? "disabled" : ""}>领取</button><button type="button" class="secondary" data-action="manage-home-region" data-region-id="${escapeHtml(region.id)}">管理</button></div>
  </article>`;
}

function homeCandidateRate(region, slot, unit) {
  if (!unit) return Number(region.ratePerHour || 0) - Number(slot.rate || 0);
  const rules = heroHomeState.rules || {};
  const rates = unit.type !== "hero" ? rules.minionProduction : unit.rarity === "ssr" ? rules.ssrProduction : rules.srProduction;
  const base = Number(rates?.[Math.max(0, Number(unit.stars || 1) - 1)] || 0);
  const efficiency = slot.id === "primary" ? 1 : Number(rules.extraSlotProductionEfficiency ?? 0.5);
  return Number(region.ratePerHour || 0) - Number(slot.rate || 0) + base * efficiency * Number(region.productionMultiplier || 1);
}

function renderGrowthDialog() {
  if (!growthDialog || authState.account?.role !== "player") return "";
  const dialog = growthDialog;
  let title = "确认操作", body = "";
  const region = (heroHomeState?.regions || []).find((item) => item.id === dialog.regionId);
  if (["region", "assign", "region-upgrade"].includes(dialog.type) && !region) return "";
  const locked = Boolean(heroActionInFlight);
  const close = `<button type="button" class="secondary" data-action="close-growth-dialog">关闭</button>`;
  const back = region && dialog.type !== "region" ? `<button type="button" class="secondary" data-action="manage-home-region" data-region-id="${escapeHtml(region.id)}">返回区域</button>` : "";
  if (dialog.type === "region") {
    title = `${region.name} · Lv.${region.level}`;
    body = `<div class="region-management-summary"><strong>${formatHeroProductionNumber(region.ratePerHour)} 钻/小时</strong><span>最多累计 ${escapeHtml(region.maxProductionHours)} 小时</span><span>建材 ${escapeHtml(heroHomeState.buildingMaterials || 0)}</span></div>
      <div class="region-slot-list">${regionSlots(region).map((slot) => `<article class="region-slot"><div>${slot.unit ? heroUnitBadge(slot.unit) : `<span class="hero-unit-badge empty">空</span>`}</div><div><strong>${slot.label}</strong><p>${escapeHtml(slot.unit?.name || (slot.unlocked ? "尚未派驻" : `${slot.level}级解锁`))}</p>${slot.unit ? `${heroStars(slot.unit.stars)}<span class="meta">${formatHeroProductionNumber(slot.rate)} 钻/小时</span>` : ""}</div>${slot.unlocked ? `<button type="button" class="secondary" data-action="open-home-assignment" data-region-id="${escapeHtml(region.id)}" data-slot="${slot.id}" ${locked ? "disabled" : ""}>${slot.unit ? "更换" : "派驻"}</button>` : `<span class="tag">未解锁</span>`}</article>`).join("")}</div>
      <div class="region-upgrade-summary"><div><strong>区域升级</strong><p class="meta">当前产出加成 +${formatHeroProductionNumber((Number(region.productionMultiplier || 1) - 1) * 100, 1)}%</p>${region.upgradeCost && Number(heroHomeState.buildingMaterials || 0) < Number(region.upgradeCost) ? `<p class="meta">还差 ${Number(region.upgradeCost) - Number(heroHomeState.buildingMaterials || 0)} 建材</p>` : ""}</div><button type="button" data-action="upgrade-home-region" data-region-id="${escapeHtml(region.id)}" ${locked || !region.upgradeCost || Number(heroHomeState.buildingMaterials || 0) < Number(region.upgradeCost) ? "disabled" : ""}>${region.upgradeCost ? `查看升级 · ${region.upgradeCost}建材` : "已满级"}</button></div>
      <details data-ui-details="production-rule"><summary>生产规则</summary><p class="meta">${escapeHtml(heroProductionRuleDescription())}</p><p class="meta">更换或移除角色会自动结算并领取旧产出。出战英雄在每局开局时选择。</p></details>`;
  } else if (dialog.type === "assign") {
    const slot = regionSlots(region).find((item) => item.id === dialog.slot && item.unlocked);
    if (!slot) return "";
    title = `${region.name} · ${slot.label}`;
    const occupied = new Set((heroHomeState.regions || []).flatMap((item) => regionSlots(item).filter((other) => item.id !== region.id || other.id !== slot.id).map((other) => other.unit?.id).filter(Boolean)));
    const candidates = (heroHomeState.ownedUnits || []).filter((unit) => unit.regionId === region.id && (slot.id === "primary" || unit.type === "hero"));
    const selected = candidates.find((unit) => unit.id === dialog.unitId);
    body = `<p class="meta">选好后确认派驻；同一角色不能重复派驻。更换会结算并领取旧角色的整数产出。</p>
      <div class="home-candidate-list" data-preserve-scroll="home-candidates">${candidates.map((unit) => `<button type="button" class="secondary home-candidate ${unit.id === dialog.unitId ? "active" : ""}" data-action="choose-home-candidate" data-unit-id="${escapeHtml(unit.id)}" aria-pressed="${unit.id === dialog.unitId}" ${occupied.has(unit.id) || locked ? "disabled" : ""}>${heroUnitBadge(unit)}<span><strong>${escapeHtml(unit.name)}</strong>${heroStars(unit.stars)}<small>${occupied.has(unit.id) ? "已在其他槽位派驻" : `区域总时薪 → ${formatHeroProductionNumber(homeCandidateRate(region, slot, unit))} 钻`}</small></span></button>`).join("") || `<div class="empty">尚未拥有可派驻角色，可前往英雄图鉴或抽卡。</div>`}</div>
      <div class="dialog-actions">${slot.unit ? `<button type="button" class="secondary" data-action="choose-home-candidate" data-unit-id="" ${locked ? "disabled" : ""}>${dialog.unitId === "" ? "已选择移除" : "移除本槽角色"}</button>` : ""}<button type="button" data-action="confirm-home-assignment" ${locked || dialog.unitId === (slot.unit?.id || "") || (dialog.unitId && (!selected || occupied.has(dialog.unitId))) ? "disabled" : ""}>${locked ? "派驻中…" : dialog.unitId ? `确认派驻${escapeHtml(selected?.name || "")}` : "确认移除"}</button></div>`;
  } else if (dialog.type === "region-upgrade") {
    title = `${region.name} · 升级一级`;
    const nextLevel = Number(region.level) + 1;
    const nextMultiplier = Number(region.productionMultiplier || 1) + Number(heroHomeState.rules?.productionBonusPerLevel || 0.005);
    body = `<div class="growth-confirm-summary"><strong>Lv.${region.level} → Lv.${nextLevel}</strong><p>区域时薪：${formatHeroProductionNumber(region.ratePerHour)} → ${formatHeroProductionNumber(Number(region.ratePerHour || 0) / Number(region.productionMultiplier || 1) * nextMultiplier)} 钻石</p><p>累计上限：${region.maxProductionHours} → ${Number(region.maxProductionHours) + (nextLevel % 10 === 0 ? 0.5 : 0)} 小时</p>${[100, 200].includes(nextLevel) ? `<p>解锁${nextLevel === 200 ? "第二个" : "第一个"}附加英雄槽</p>` : ""}<p>消耗 ${escapeHtml(region.upgradeCost)} 建材 · 当前持有 ${escapeHtml(heroHomeState.buildingMaterials || 0)}</p></div><button type="button" data-action="confirm-region-upgrade" ${locked || !region.upgradeCost || Number(heroHomeState.buildingMaterials || 0) < Number(region.upgradeCost) ? "disabled" : ""}>${locked ? "升级中…" : "确认升级一级"}</button>`;
  } else if (dialog.type === "gacha") {
    title = "确认抽卡";
    const cost = gachaPullCost(heroHomeState, dialog.count);
    body = `<div class="growth-confirm-summary"><strong>${dialog.count === 100 ? "百连" : dialog.count === 10 ? "十连" : "单抽"}</strong><p>本次消耗 ${escapeHtml(cost)} 钻石</p><p>当前余额 ${escapeHtml(heroHomeState?.balance || 0)} 钻石</p><p class="meta">结果将直接计入账号，完成后可查看本次结果。</p></div><button type="button" data-action="confirm-gacha-pull" ${locked || cost === null || Number(heroHomeState?.balance || 0) < cost ? "disabled" : ""}>${locked ? "抽取中…" : `确认花费 ${cost} 钻石`}</button>`;
  } else if (dialog.type === "points") {
    const unit = heroUnitById(dialog.unitId);
    if (!unit) return "";
    title = `兑换${unit.name}`;
    const owned = ownedHeroUnit(unit.id), cost = Number(heroHomeState.rules?.ssrChoicePointCost || 1000);
    const unlocked = !unit.advancementFrom || (heroHomeState.advancements || []).some((item) => item.ssrId === unit.id && item.claimed);
    body = `<div class="growth-confirm-summary"><p>消耗 ${cost} 抽卡积分 · 当前 ${escapeHtml(heroHomeState.gachaPoints || 0)} 积分</p><strong>${!owned ? "解锁1星英雄" : Number(owned.stars) >= 5 ? "获得200通用碎片" : "获得40专属碎片"}</strong><p class="meta">兑换不改变抽卡保底；进阶专属英雄仍需先领取进阶。</p></div><button type="button" data-action="confirm-hero-point-exchange" ${locked || !unlocked || Number(heroHomeState.gachaPoints || 0) < cost ? "disabled" : ""}>${locked ? "兑换中…" : "确认兑换"}</button>`;
  }
  return `<div class="modal-backdrop growth-dialog-backdrop"><section class="modal-card growth-dialog" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}"><div class="section-head"><h2>${escapeHtml(title)}</h2>${close}</div>${back}${dialog.error ? `<p class="status bad" role="alert">${escapeHtml(dialog.error)}</p>` : ""}${body}</section></div>`;
}

function handleGrowthAction(action, target) {
  if (authState.account?.role !== "player" || session) return false;
  const tab = target.dataset.tab;
  if (action === "show-personal-hub") { homeView = "personal-hub"; homeJoinOpen = false; }
  else if (action === "home-content-tab") {
    if (!["production", "daily", "dispatch"].includes(tab)) return true;
    heroHomeTab = tab; growthDialog = null;
  } else if (action === "achievement-tab") {
    if (!["goals", "titles"].includes(tab)) return true;
    achievementPageTab = tab;
  } else if (action === "preview-title") pendingTitleId = target.dataset.titleId || "";
  else if (action === "hero-catalog-filter") {
    if (!["owned", "all", "upgrade"].includes(target.dataset.filter)) return true;
    heroCatalogFilter = target.dataset.filter;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  else if (action === "more-achievements") achievementVisibleCount += 24;
  else if (action === "claim-visible-achievements") { claimVisibleAchievementRewards(); return true; }
  else if (action === "retry-achievements") { achievementState = null; ensureAchievementState(true); }
  else if (action === "retry-heroes") { heroHomeState = null; ensureHeroHomeState(true); }
  else if (action === "manage-home-region") growthDialog = { type: "region", regionId: target.dataset.regionId };
  else if (action === "open-home-assignment") {
    const region = (heroHomeState?.regions || []).find((item) => item.id === target.dataset.regionId);
    const slot = region && regionSlots(region).find((item) => item.id === target.dataset.slot && item.unlocked);
    if (!slot) return true;
    growthDialog = { type: "assign", regionId: region.id, slot: slot.id, unitId: slot.unit?.id || "" };
  } else if (action === "choose-home-candidate" && growthDialog?.type === "assign") {
    growthDialog.unitId = target.dataset.unitId || ""; growthDialog.error = "";
  } else if (action === "confirm-home-assignment" && growthDialog?.type === "assign") {
    assignHeroHomeUnit(growthDialog.regionId, growthDialog.unitId, growthDialog.slot); return true;
  } else if (action === "upgrade-home-region") growthDialog = { type: "region-upgrade", regionId: target.dataset.regionId };
  else if (action === "confirm-region-upgrade" && growthDialog?.type === "region-upgrade") {
    upgradeHeroHomeRegion(growthDialog.regionId); return true;
  } else if (action === "close-growth-dialog") growthDialog = null;
  else if (action === "gacha-tab") {
    if (!["draw", "exchange"].includes(tab)) return true;
    heroGachaTab = tab;
  } else if (action === "gacha-result-filter") {
    if (!["all", "heroes", "materials", "minions"].includes(target.dataset.filter)) return true;
    gachaResultFilter = target.dataset.filter; gachaVisibleCount = 20;
  } else if (action === "more-gacha-results") gachaVisibleCount += 20;
  else if (action === "pull-hero-gacha") {
    if (heroActionInFlight) return true;
    const count = Number(target.dataset.pullCount || 1), cost = gachaPullCost(heroHomeState, count);
    if (cost === null) return true;
    if (cost === 0) { pullHeroCards(count); return true; }
    growthDialog = { type: "gacha", count };
  } else if (action === "confirm-gacha-pull" && growthDialog?.type === "gacha") {
    pullHeroCards(growthDialog.count); return true;
  } else if (action === "exchange-hero-points") growthDialog = { type: "points", unitId: target.dataset.unitId };
  else if (action === "confirm-hero-point-exchange" && growthDialog?.type === "points") {
    exchangeHeroPoints(growthDialog.unitId); return true;
  } else return false;
  render();
  return true;
}

const HERO_TASK_COLOR_META = Object.freeze({
  white: Object.freeze({ name: "普通", label: "普通委托" }),
  green: Object.freeze({ name: "精良", label: "精良委托" }),
  blue: Object.freeze({ name: "稀有", label: "稀有委托" }),
  purple: Object.freeze({ name: "史诗", label: "史诗委托" }),
  orange: Object.freeze({ name: "传说", label: "传说委托" })
});

function heroTaskRequirementParts(task) {
  const regionNames = new Map((heroHomeState?.regions || []).map((region) => [region.id, region.name]));
  const parts = [];
  Object.entries(task.requirements?.regions || {}).forEach(([regionId, count]) => {
    parts.push(`${regionNames.get(regionId) || regionId}${count}名`);
  });
  Object.entries(task.requirements?.genders || {}).forEach(([gender, count]) => {
    parts.push(`${gender === "female" ? "女" : "男"}英雄${count}名`);
  });
  return parts.length ? parts : [`任意${task.heroCount}名英雄`];
}

function heroTaskUnitMeta(hero) {
  const region = (heroHomeState?.regions || []).find((candidate) => candidate.id === hero.regionId);
  return `${region?.name || hero.regionId} · ${hero.gender === "female" ? "女" : "男"}`;
}

function renderHeroTaskAssignedUnits(task) {
  return (task.assignedUnitIds || []).map((unitId) => {
    const hero = heroUnitById(unitId);
    return `<span class="hero-task-assigned-unit">${heroUnitBadge(hero, "tiny")}<b>${escapeHtml(hero?.name || unitId)}</b></span>`;
  }).join("");
}

function renderHeroTask(task, occupiedHeroIds) {
  const heroes = (heroHomeState?.ownedUnits || []).filter((unit) => unit.type === "hero");
  const availableHeroCount = heroes.filter((hero) => !occupiedHeroIds.has(hero.id)).length;
  const requirementParts = heroTaskRequirementParts(task);
  const colorMeta = HERO_TASK_COLOR_META[task.color] || HERO_TASK_COLOR_META.white;
  const taskInFlight = heroActionInFlight === `task-dispatch:${task.taskId}`;
  const progress = task.status === "running" && task.startedAt && task.completesAt
    ? Math.max(0, Math.min(100, (Date.now() - new Date(task.startedAt).getTime()) / (new Date(task.completesAt).getTime() - new Date(task.startedAt).getTime()) * 100))
    : 0;
  return `
    <article class="hero-task-card task-${escapeHtml(task.color)}" data-hero-task-id="${escapeHtml(task.taskId)}">
      <header class="hero-task-card-head">
        <div><span class="hero-task-rarity">${escapeHtml(colorMeta.label)}</span><span class="hero-task-state-tag">${task.status === "available" ? "待派遣" : task.status === "running" ? "进行中" : "可领取"}</span></div>
        <span class="hero-task-reward"><small>任务奖励</small><b>+${escapeHtml(task.rewardMaterials)} 建材</b></span>
      </header>
      <div class="hero-task-summary"><strong>${escapeHtml(task.heroCount)} 名英雄</strong><span>${escapeHtml(task.durationSeconds / 3600)} 小时</span></div>
      <div class="hero-task-requirements">
        <small>派遣条件</small>
        <div>${requirementParts.map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</div>
        <p>满足条件后，其余名额可任意补足</p>
      </div>
      ${task.status === "available" ? `
        <div class="hero-task-actions"><button type="button" data-action="dispatch-hero-task" data-auto-select="true" data-task-id="${escapeHtml(task.taskId)}" ${heroActionInFlight || availableHeroCount < Number(task.heroCount) ? "disabled" : ""}>${taskInFlight ? "正在派遣…" : "一键派遣"}</button></div>
        <details class="growth-disclosure" data-ui-details="task-${escapeHtml(task.taskId)}"><summary>手动选择英雄</summary>
        <div class="hero-task-roster-head"><b>选择英雄</b><span>${escapeHtml(availableHeroCount)} 名空闲 · 可手动搭配</span></div>
        <div class="hero-task-choices">${heroes.map((hero) => {
          const occupied = occupiedHeroIds.has(hero.id);
          return `<label class="hero-task-choice ${occupied ? "occupied" : ""}">
            <input type="checkbox" data-task-hero value="${escapeHtml(hero.id)}" ${occupied ? "disabled" : ""}>
            <span class="hero-task-choice-card">
              ${heroUnitBadge(hero)}
              <span><b>${escapeHtml(hero.name)}</b><small>${escapeHtml(heroTaskUnitMeta(hero))}</small></span>
              <i>${occupied ? "任务中" : "✓"}</i>
            </span>
          </label>`;
        }).join("")}</div>
        <div class="hero-task-actions">
          <button type="button" class="secondary" data-action="dispatch-hero-task" data-task-id="${escapeHtml(task.taskId)}" ${heroActionInFlight || availableHeroCount < Number(task.heroCount) ? "disabled" : ""}>派遣已选英雄</button>
        </div></details>
      ` : ""}
      ${task.status === "running" ? `
        <div class="hero-task-status-box running">
          <div class="hero-task-status-title"><span></span><b>英雄执行中</b></div>
          <div class="hero-task-assigned-list">${renderHeroTaskAssignedUnits(task)}</div>
          <div class="hero-task-progress"><i style="width:${progress.toFixed(2)}%"></i></div>
          <time>预计 ${escapeHtml(new Date(task.completesAt).toLocaleString("zh-CN"))} 完成</time>
        </div>
      ` : ""}
      ${task.status === "completed" ? `
        <div class="hero-task-status-box completed">
          <div class="hero-task-status-title"><span>✓</span><b>任务完成</b></div>
          <div class="hero-task-assigned-list">${renderHeroTaskAssignedUnits(task)}</div>
          <button type="button" data-action="collect-hero-task" data-task-id="${escapeHtml(task.taskId)}" ${heroActionInFlight ? "disabled" : ""}>领取 ${escapeHtml(task.rewardMaterials)} 建材</button>
        </div>
      ` : ""}
    </article>
  `;
}

function renderHeroTasks() {
  const tasks = heroHomeState?.tasks || [];
  const occupiedHeroIds = new Set(tasks.filter((task) => task.status === "running").flatMap((task) => task.assignedUnitIds || []));
  return `
    <section class="panel hero-task-section">
      <div class="section-head"><div><span class="eyebrow">DAILY DISPATCH</span><h2>每日英雄任务</h2><p>每天北京时间06:00生成最多3个新任务；当天完成或领取后不补位。</p></div><div class="fragment-wallet"><small>建材</small><b>▰ ${escapeHtml(heroHomeState?.buildingMaterials || 0)}</b></div></div>
      <div class="hero-task-grid">${tasks.length ? tasks.map((task) => renderHeroTask(task, occupiedHeroIds)).join("") : `<div class="empty">获得至少一名英雄后生成可执行任务</div>`}</div>
    </section>
  `;
}

function renderDailyGameTask(task) {
  const progress = Math.min(Number(task.target) || 0, Number(task.progress) || 0);
  const progressPercent = task.target ? Math.min(100, Math.round(progress / Number(task.target) * 100)) : 0;
  const taskInFlight = heroActionInFlight === `daily-task:${task.id}`;
  const stateLabel = task.claimed ? "已领取" : task.completed ? "可领取" : "进行中";
  return `
    <article class="daily-game-task ${task.completed ? "completed" : ""} ${task.claimed ? "claimed" : ""}">
      <div class="daily-game-task-head">
        <div><span>${escapeHtml(stateLabel)}</span><h3>${escapeHtml(task.name)}</h3></div>
        <div class="daily-game-task-reward"><b>💎 ${escapeHtml(task.rewardDiamonds)}</b><b>▰ ${escapeHtml(task.rewardMaterials)}</b></div>
      </div>
      <div class="daily-game-task-progress"><i style="width:${escapeHtml(progressPercent)}%"></i></div>
      <div class="daily-game-task-foot">
        <span>进度 ${escapeHtml(progress)} / ${escapeHtml(task.target)}</span>
        <button type="button" data-action="claim-daily-task" data-task-id="${escapeHtml(task.id)}" ${!task.completed || task.claimed || heroActionInFlight ? "disabled" : ""}>${taskInFlight ? "领取中…" : task.claimed ? "已领取" : task.completed ? "领取奖励" : "未完成"}</button>
      </div>
    </article>
  `;
}

function renderDailyGameTasks() {
  const dailyTasks = heroHomeState?.dailyTasks;
  const tasks = dailyTasks?.tasks || [];
  const claimedCount = tasks.filter((task) => task.claimed).length;
  return `
    <section class="panel daily-game-task-section">
      <div class="section-head"><div><span class="eyebrow">DAILY QUESTS</span><h2>每日任务</h2><p>每天北京时间06:00刷新；进度统计自然完成的有效 PVP 与正式 PVE，奖励需在刷新前领取。</p></div><div class="daily-game-task-total"><small>今日领取</small><b>${escapeHtml(claimedCount)} / ${escapeHtml(tasks.length)}</b></div></div>
      <div class="daily-game-task-grid">${tasks.map(renderDailyGameTask).join("")}</div>
      ${dailyTasks?.completionBonus ? `<div class="daily-game-task-bonus">
        <div><strong>六任务完成奖励 · ${escapeHtml(dailyTasks.completionBonus.completedCount)} / ${escapeHtml(dailyTasks.completionBonus.requiredCount)}</strong><p>完成全部6个每日任务，额外获得1张随机道具卡：缤纷、战神、重开各1/3概率。</p>${dailyTasks.completionBonus.claimed ? `<span class="meta">已领取：${escapeHtml(dailyTasks.completionBonus.rewardItemName)} ×1，已放入背包</span>` : `<span class="meta">每天限领一次，请在次日06:00刷新前领取。</span>`}</div>
        <button type="button" data-action="claim-daily-task-bonus" ${!dailyTasks.completionBonus.completed || dailyTasks.completionBonus.claimed || heroActionInFlight ? "disabled" : ""}>${dailyTasks.completionBonus.claimed ? "已领取" : dailyTasks.completionBonus.completed ? "领取随机道具卡" : "完成6个任务后领取"}</button>
      </div>` : ""}
    </section>
  `;
}

function renderHeroHomePage() {
  if (authState.account?.role !== "player") { homeView = "login"; return renderLogin(); }
  ensureHeroHomeState();
  if (!heroHomeState || heroHomeState.unavailable) return renderHeroLoadingPage("hero-home");
  const total = (heroHomeState.regions || []).reduce((sum, region) => sum + Number(region.collectableDiamonds || 0), 0);
  const dailyPending = (heroHomeState.dailyTasks?.tasks || []).filter((task) => task.completed && !task.claimed).length + Number(Boolean(heroHomeState.dailyTasks?.completionBonus?.completed && !heroHomeState.dailyTasks?.completionBonus?.claimed));
  const dispatchPending = (heroHomeState.tasks || []).filter((task) => task.status === "completed").length;
  renderShell(`<section class="home-toolbar growth-heading"><div><span class="eyebrow">HERO HOME</span><h2>英雄家园</h2></div><div class="growth-wallet"><span>💎 ${escapeHtml(heroHomeState.balance || 0)}</span><span>建材 ${escapeHtml(heroHomeState.buildingMaterials || 0)}</span></div></section>
    <div class="segmented growth-tabs" aria-label="家园内容">${[["production", "生产", 0], ["daily", "每日", dailyPending], ["dispatch", "派遣", dispatchPending]].map(([id, label, pending]) => `<button type="button" class="${heroHomeTab === id ? "active" : "secondary"}" data-action="home-content-tab" data-tab="${id}" aria-pressed="${heroHomeTab === id}">${label}${pending ? ` · ${pending}` : ""}</button>`).join("")}</div>
    ${heroHomeTab === "production" ? `<section class="panel home-collect-summary"><div><span class="meta">三区合计可领取</span><strong>${total} 💎</strong><span class="meta">生产持续累计，满仓后暂停增加</span></div><button type="button" data-action="collect-home" data-region-id="all" ${heroActionInFlight || !total ? "disabled" : ""}>${heroActionInFlight.startsWith("collect:") ? "领取中…" : "一键领取"}</button></section><section class="home-region-grid compact-region-grid">${(heroHomeState.regions || []).map(renderHomeRegionCard).join("")}</section>` : heroHomeTab === "daily" ? renderDailyGameTasks() : renderHeroTasks()}`);
}

function renderAdvancementTasks(unit) {
  const advancement = (heroHomeState?.advancements || []).find((item) => item.srId === unit.id);
  if (!advancement) return "";
  if (advancement.claimed) return `<p class="tag good">已完成进阶 · 对应SSR已加入抽卡池</p>`;
  return `<div class="hero-advancement"><b>五星进阶 · ${escapeHtml(heroUnitById(advancement.ssrId)?.name || "SSR")}</b>
    <p>${advancement.unlocked ? "无需出战本英雄，满足任务条件即可累计；PVP按100%、正式PVE按20%，小数进度永久保留。" : "拥有本英雄五星后开始累计任务，无需出战；PVP按100%、正式PVE按20%，小数进度保留。"}</p>
    ${advancement.tasks.map((task) => `<p>${escapeHtml(task.label)} <b>${escapeHtml(formatHeroProductionNumber(task.progress, 1))}/${escapeHtml(task.target)}</b></p>`).join("")}
    <p class="meta">PVE需本局体力资格有效；原任务条件不变，未达成的任务不增加进度。</p>
    <p>奖励：对应SSR×1＋40专属碎片；保留原SR。</p>
    <button type="button" data-action="claim-hero-advancement" data-unit-id="${escapeHtml(unit.id)}" ${!advancement.unlocked || !advancement.complete || heroActionInFlight ? "disabled" : ""}>${advancement.complete ? "完成进阶并领取SSR" : "进阶任务进行中"}</button></div>`;
}

function heroCanUpgrade(unit) {
  const owned = ownedHeroUnit(unit.id);
  if (!owned || owned.stars >= 5 || !owned.upgradeCost) return false;
  const universal = unit.type !== "hero" ? 0 : unit.rarity === "ssr" ? Math.floor(Number(heroHomeState.universalFragments || 0) / 10) : Number(heroHomeState.universalFragments || 0);
  return Number(owned.exclusiveFragments || 0) + universal >= owned.upgradeCost;
}

function renderCatalogUnit(unit) {
  const owned = ownedHeroUnit(unit.id), enough = heroCanUpgrade(unit), cost = owned?.upgradeCost;
  const advancement = (heroHomeState.advancements || []).find((item) => item.srId === unit.id);
  return `<article class="hero-catalog-card compact-catalog-card ${owned ? "owned" : "locked"}">
    ${unit.cardImage ? `<button type="button" class="hero-catalog-art" data-action="open-hero-card-preview" data-unit-id="${escapeHtml(unit.id)}" aria-label="查看${escapeHtml(unit.name)}完整卡面">${heroCardArtwork(unit, "hero-catalog-card-art", "", "medium")}</button>` : heroUnitBadge({ ...unit, stars: owned?.stars }, "catalog")}
    <div class="hero-catalog-copy"><div class="hero-catalog-title"><strong class="hero-display-name">${heroDisplayName(unit)}</strong><span class="tag ${unit.rarity === "ssr" ? "good" : ""}">${unit.type === "hero" ? escapeHtml(String(unit.rarity || "sr").toUpperCase()) : "小兵"}</span></div>${owned ? heroStars(owned.stars) : `<span class="hero-locked-label">未获得</span>`}${enough ? `<span class="tag good">可升星</span>` : advancement?.complete && !advancement.claimed ? `<span class="tag good">可领取进阶</span>` : ""}</div>
    <details class="hero-catalog-details" data-ui-details="hero-${escapeHtml(unit.id)}"><summary>技能与养成</summary><p class="meta">${escapeHtml(heroHomeState.regions.find((region) => region.id === unit.regionId)?.name || "")}${unit.gender ? ` · ${unit.gender === "female" ? "女" : "男"}` : ""}</p>
      ${unit.skillName ? `<p><b>${escapeHtml(unit.skillName)}</b> · ${escapeHtml(unit.skillDescription)}</p>` : `<p>无牌局技能，稳定生产少量钻石。</p>`}
      <div class="hero-fragment-line"><span>专属碎片 <b>${owned ? escapeHtml(owned.exclusiveFragments || 0) : "—"}</b></span>${unit.type === "hero" ? `<span>通用碎片 <b>${escapeHtml(heroHomeState.universalFragments || 0)}</b></span>` : ""}</div>
      ${renderAdvancementTasks(unit)}
      <div class="hero-upgrade-action">${!owned ? `<span>${unit.advancementFrom ? "完成对应五星SR进阶后获得并解锁抽取" : "抽到完整角色后解锁1星"}</span>` : owned.stars >= 5 ? `<b>已满5星</b>` : `<span>升${owned.stars + 1}星需要 ${cost} 专属碎片${unit.rarity === "ssr" ? "（不足部分10通用=1专属）" : ""}</span><button type="button" data-action="upgrade-hero-unit" data-unit-id="${escapeHtml(unit.id)}" ${!enough || heroActionInFlight ? "disabled" : ""}>${enough ? "确认升星" : "碎片不足"}</button>`}</div>
    </details>
  </article>`;
}

function renderHeroCatalogPage() {
  if (authState.account?.role !== "player") { homeView = "login"; return renderLogin(); }
  ensureHeroHomeState();
  if (!heroHomeState || heroHomeState.unavailable) return renderHeroLoadingPage("hero-catalog");
  const units = heroHomeState.units || [];
  const filtered = units.filter((unit) => heroCatalogFilter === "owned" ? Boolean(ownedHeroUnit(unit.id)) : heroCatalogFilter === "upgrade" ? heroCanUpgrade(unit) : true);
  renderShell(`${renderHeroSectionNav("hero-catalog")}
    <section class="home-toolbar growth-heading"><div><span class="eyebrow">COLLECTION</span><h2>英雄图鉴</h2></div><div class="growth-wallet">通用碎片 ${escapeHtml(heroHomeState.universalFragments || 0)}</div></section>
    <div class="segmented growth-tabs" aria-label="英雄筛选">${[["owned", "已拥有"], ["all", "全部图鉴"], ["upgrade", "可升星"]].map(([id, name]) => `<button type="button" class="${heroCatalogFilter === id ? "active" : "secondary"}" data-action="hero-catalog-filter" data-filter="${id}">${name}</button>`).join("")}</div>
    <section class="hero-catalog-grid compact-catalog-grid">${filtered.map(renderCatalogUnit).join("") || `<div class="panel empty">${heroCatalogFilter === "owned" ? "尚未拥有角色，可查看全部图鉴或前往抽卡。" : "当前没有可升星的角色。"}</div>`}</section>`);
}

function renderGachaResult(result) {
  const heroPityPulls = Number(heroHomeState?.rules?.pityPulls) || 50;
  const ssrPityPulls = Number(heroHomeState?.rules?.ssrPityPulls) || 200;
  const guaranteedLabels = { "first-sr": "首抽SR", "hero-pity": `${heroPityPulls}抽保底`, "ssr-pity": `${ssrPityPulls}抽SSR保底` };
  if (result.type === "materials") {
    return `
      <article class="gacha-result-card materials">
        <span class="gacha-result-index">${escapeHtml(result.index)}</span>
        <span class="gacha-material-icon" aria-hidden="true">▰</span>
        <strong>建材</strong>
        <span>区域升级资源</span>
        <b>+${escapeHtml(result.amount || 0)} 建材</b>
      </article>
    `;
  }
  return `
    <article class="gacha-result-card ${result.unit.type} ${result.conversion.type === "new" ? "new" : ""}">
      <span class="gacha-result-index">${escapeHtml(result.index)}</span>
      ${result.unit.cardImage ? heroCardArtwork(result.unit, "gacha-card-art", "", "medium") : heroUnitBadge(result.unit, "gacha")}
      <strong class="hero-display-name">${heroDisplayName(result.unit)}</strong>
      <span>${result.unit.type === "hero" ? escapeHtml(String(result.unit.rarity || "sr").toUpperCase()) : "小兵"}${result.guaranteed ? ` · ${escapeHtml(guaranteedLabels[result.guaranteed] || result.guaranteed)}` : ""}</span>
      <b>${escapeHtml(result.conversion.label)}</b>
    </article>
  `;
}

function heroFreePullCountdownText(deadlineAt) {
  const remainingSeconds = Math.max(0, Math.ceil((new Date(deadlineAt).getTime() - Date.now()) / 1000));
  if (!Number.isFinite(remainingSeconds)) return "--:--:--";
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor(remainingSeconds % 3600 / 60);
  const seconds = remainingSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function updateHeroFreePullCountdown() {
  if (heroFreePullCountdownTimer) window.clearTimeout(heroFreePullCountdownTimer);
  heroFreePullCountdownTimer = null;
  const countdown = document.querySelector("[data-hero-free-pull-countdown]");
  if (!countdown) return;
  const deadlineAt = countdown.dataset.deadlineAt || "";
  const remainingMs = new Date(deadlineAt).getTime() - Date.now();
  if (!Number.isFinite(remainingMs)) {
    countdown.textContent = "--:--:--";
    return;
  }
  if (remainingMs <= 0) {
    countdown.textContent = "正在更新…";
    ensureHeroHomeState(true);
    return;
  }
  countdown.textContent = heroFreePullCountdownText(deadlineAt);
  heroFreePullCountdownTimer = window.setTimeout(updateHeroFreePullCountdown, Math.min(1000, remainingMs));
}

function renderHeroPointExchange() {
  const points = Number(heroHomeState.gachaPoints || 0);
  const cost = Number(heroHomeState.rules?.ssrChoicePointCost) || 1000;
  const heroes = (heroHomeState.units || []).filter((unit) => unit.rarity === "ssr");
  return `<section class="panel stack">
    <div class="section-head"><div><h2>积分自选 SSR</h2><p>每抽获得 1 积分，免费抽也计入；已补计历史抽卡。每 ${cost} 积分兑换 1 张，可多次兑换。</p></div><span class="tag">可用 ${points} 积分</span></div>
    <p class="meta">兑换不计抽卡次数、不增加积分、不改变保底。进阶专属 SSR 需先完成并领取进阶。</p>
    <details class="hero-point-choice" data-ui-details="point-choice"><summary>选择要兑换的 SSR · ${heroes.length} 名</summary><div class="gacha-result-grid">${heroes.map((hero) => {
      const owned = ownedHeroUnit(hero.id);
      const unlocked = !hero.advancementFrom || (heroHomeState.advancements || []).some((item) => item.ssrId === hero.id && item.claimed);
      const received = !owned ? "解锁 1 星英雄" : Number(owned.stars) >= 5 ? "获得 200 通用碎片" : "获得 40 专属碎片";
      return `<article class="gacha-result-card hero">
        ${heroCardArtwork(hero, "gacha-card-art", "", "medium")}
        <strong>${escapeHtml(hero.name)}</strong><span>${owned ? heroStars(owned.stars) : "尚未拥有"}</span>
        <small>${escapeHtml(received)}</small>
        <button type="button" data-action="exchange-hero-points" data-unit-id="${escapeHtml(hero.id)}" ${heroActionInFlight || !unlocked || points < cost ? "disabled" : ""}>${!unlocked ? "需先领取 SR 进阶" : points < cost ? `还差 ${cost - points} 积分` : `${cost} 积分兑换`}</button>
      </article>`;
    }).join("")}</div></details>
  </section>`;
}

function renderGachaResults() {
  if (!heroGachaResults.length) return "";
  const sum = gachaSummary(heroGachaResults);
  const filtered = heroGachaResults.filter((result) => gachaResultFilter === "heroes" ? result.unit?.type === "hero" : gachaResultFilter === "materials" ? result.type === "materials" : gachaResultFilter === "minions" ? result.unit?.type === "minion" : true);
  const priority = (result) => result.unit?.rarity === "ssr" ? 0 : result.unit?.type === "hero" ? 1 : result.type === "materials" ? 3 : 2;
  const ordered = [...filtered].sort((left, right) => priority(left) - priority(right) || Number(left.index) - Number(right.index));
  return `<section class="panel stack gacha-results-panel" id="gacha-results"><div class="section-head"><div><h2>${heroGachaResultKind === "exchange" ? "本次兑换结果" : `本次结果 · ${sum.total} 抽`}</h2><p>已由服务端入账 · 新获得角色 ${sum.newUnits} 名</p></div></div>
    <div class="gacha-result-summary"><span>SSR <b>${sum.ssr}</b></span><span>SR <b>${sum.sr}</b></span><span>小兵 <b>${sum.minions}</b></span><span>建材 <b>${sum.materialAmount}</b></span></div>
    <div class="segmented growth-tabs" aria-label="抽卡结果筛选">${[["all", "全部", sum.total], ["heroes", "英雄", sum.ssr + sum.sr], ["minions", "小兵", sum.minions], ["materials", "建材", sum.materials]].map(([id, name, count]) => `<button type="button" class="${gachaResultFilter === id ? "active" : "secondary"}" data-action="gacha-result-filter" data-filter="${id}">${name} ${count}</button>`).join("")}</div>
    <div class="gacha-result-grid">${ordered.slice(0, gachaVisibleCount).map(renderGachaResult).join("") || `<div class="empty">本次没有此类结果。</div>`}</div>
    ${ordered.length > gachaVisibleCount ? `<button type="button" class="secondary" data-action="more-gacha-results">显示更多 · 还有 ${ordered.length - gachaVisibleCount} 项</button>` : ""}
  </section>`;
}

function renderHeroGachaPage() {
  if (authState.account?.role !== "player") { homeView = "login"; return renderLogin(); }
  ensureHeroHomeState();
  if (!heroHomeState || heroHomeState.unavailable) return renderHeroLoadingPage("hero-gacha");
  const free = Boolean(heroHomeState.freePullAvailable), balance = Number(heroHomeState.balance || 0);
  const prices = { single: gachaPullCost(heroHomeState, 1), ten: gachaPullCost(heroHomeState, 10), hundred: gachaPullCost(heroHomeState, 100) };
  const locked = Boolean(heroActionInFlight), next = heroHomeState.nextFreePullAt || "";
  const featured = (heroHomeState.ownedUnits || []).find((unit) => unit.type === "hero" && unit.cardImage) || (heroHomeState.units || []).find((unit) => unit.rarity === "ssr");
  renderShell(`${renderHeroSectionNav("hero-gacha")}
    <section class="home-toolbar growth-heading"><div><span class="eyebrow">SUMMON</span><h2>英雄召集</h2></div><div class="growth-wallet"><span>💎 ${balance}</span><span>${escapeHtml(heroHomeState.gachaPoints || 0)} 积分</span></div></section>
    <div class="segmented growth-tabs" aria-label="抽卡与积分"><button type="button" class="${heroGachaTab === "draw" ? "active" : "secondary"}" data-action="gacha-tab" data-tab="draw">抽卡</button><button type="button" class="${heroGachaTab === "exchange" ? "active" : "secondary"}" data-action="gacha-tab" data-tab="exchange">积分自选 SSR</button></div>
    ${heroGachaTab === "exchange" ? renderHeroPointExchange() : `<section class="panel gacha-draw-panel">
      <div class="gacha-draw-overview">${featured ? `<button type="button" class="home-hero-card-button" data-action="open-hero-card-preview" data-unit-id="${escapeHtml(featured.id)}" aria-label="查看${escapeHtml(featured.name)}完整卡面">${heroCardArtwork(featured, "gacha-featured-art", "", "medium")}</button>` : ""}<div><h3>召集你的英雄</h3><p class="meta">每抽获得建材、英雄或小兵中的一种。</p><div class="gacha-pity-summary"><span>SR保底还剩 <b>${escapeHtml(heroHomeState.pityRemaining)}</b> 抽</span><span>SSR保底还剩 <b>${escapeHtml(heroHomeState.ssrPityRemaining)}</b> 抽</span></div>${heroHomeState.firstPullGuaranteed ? `<p class="tag good">首次抽取必得未拥有SR</p>` : ""}</div></div>
      <div class="gacha-free-summary"><strong>${free ? "免费单抽可用" : "今日免费单抽已使用"}</strong><span class="meta">距北京时间06:00更新 <time data-hero-free-pull-countdown data-deadline-at="${escapeHtml(next)}">${escapeHtml(heroFreePullCountdownText(next))}</time></span></div>
      <div class="gacha-primary-actions"><button type="button" data-action="pull-hero-gacha" data-pull-count="1" ${locked || balance < prices.single ? "disabled" : ""}>${free ? "免费单抽" : `单抽 · ${prices.single}💎`}</button><button type="button" class="accent" data-action="pull-hero-gacha" data-pull-count="10" ${locked || balance < prices.ten ? "disabled" : ""}>十连 · ${prices.ten}💎</button></div>
      ${!free && balance < prices.single ? `<p class="meta">钻石不足，免费单抽在北京时间06:00恢复。</p>` : balance < prices.ten ? `<p class="meta">十连还差 ${prices.ten - balance} 钻石。</p>` : ""}
      <details class="growth-disclosure" data-ui-details="hundred-pull"><summary>百连抽取</summary><p class="meta">一次抽取100次，固定9折，消耗 ${prices.hundred} 钻石。</p><button type="button" class="secondary" data-action="pull-hero-gacha" data-pull-count="100" ${locked || balance < prices.hundred ? "disabled" : ""}>百连 · ${prices.hundred}💎</button>${balance < prices.hundred ? `<p class="meta">还差 ${prices.hundred - balance} 钻石。</p>` : ""}</details>
      <details class="growth-disclosure" data-ui-details="gacha-rules"><summary>概率、保底与免费规则</summary><div class="gacha-probability"><span>建材40%（50个）</span><span>小兵50%</span><span>SR 9%</span><span>SSR 1%</span><span>首抽必出未拥有SR且不会是SSR</span><span>第${escapeHtml(heroHomeState.rules?.pityPulls || 50)}抽至少SR</span><span>第${escapeHtml(heroHomeState.rules?.ssrPityPulls || 200)}抽必出SSR</span><span>十连、百连固定9折</span><span>免费单抽每天北京时间06:00更新，不累计</span></div></details>
    </section>`}
    ${renderGachaResults()}
  `);
}

function applyHeroMutationState(nextState) {
  if (!nextState) return;
  heroHomeState = nextState;
  achievementState = null;
  if (diamondWallet) diamondWallet.balance = nextState.balance;
}

async function collectHeroHome(regionId) {
  if (heroActionInFlight) return;
  heroActionInFlight = `collect:${regionId}`;
  render();
  try {
    const data = await api("/api/heroes/home/collect", {
      method: "POST",
      body: JSON.stringify({ regionId, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    setMessage(data.amount ? `已领取 ${data.amount} 钻石` : "当前整数钻石产出为0，小数进度已保留");
  } catch (error) {
    setMessage(error.message || "领取失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function assignHeroHomeUnit(regionId, unitId, slot = "primary") {
  if (heroActionInFlight) return;
  heroActionInFlight = `assign:${regionId}:${slot}`;
  render();
  try {
    const data = await api("/api/heroes/home/assign", {
      method: "POST",
      body: JSON.stringify({ regionId, unitId: unitId || null, slot, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    setMessage(data.autoCollectedAmount ? `已更换角色，并自动领取 ${data.autoCollectedAmount} 钻石` : unitId ? "角色已派驻" : "角色已移除");
    if (growthDialog?.type === "assign" && growthDialog.regionId === regionId) growthDialog = { type: "region", regionId };
  } catch (error) {
    if (growthDialog?.type === "assign") growthDialog.error = error.message || "派驻失败";
    setMessage(error.message || "派驻失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function upgradeHeroHomeRegion(regionId) {
  if (heroActionInFlight) return;
  heroActionInFlight = `region-upgrade:${regionId}`;
  render();
  try {
    const data = await api("/api/heroes/home/upgrade", {
      method: "POST",
      body: JSON.stringify({ regionId, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    setMessage(`${heroHomeState?.regions?.find((region) => region.id === regionId)?.name || "区域"}已升至${data.level}级`);
    if (growthDialog?.type === "region-upgrade" && growthDialog.regionId === regionId) growthDialog = { type: "region", regionId };
  } catch (error) {
    if (growthDialog?.type === "region-upgrade") growthDialog.error = error.message || "区域升级失败";
    setMessage(error.message || "区域升级失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function dispatchDailyHeroTask(taskId, card, autoSelect = false) {
  if (heroActionInFlight) return;
  const unitIds = [...(card?.querySelectorAll("input[data-task-hero]:checked") || [])].map((input) => input.value);
  heroActionInFlight = `task-dispatch:${taskId}`;
  render();
  try {
    const data = await api("/api/heroes/tasks/dispatch", {
      method: "POST",
      body: JSON.stringify({ taskId, unitIds, autoSelect, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    const assignedNames = (data.assignedUnitIds || []).map((unitId) => heroUnitById(unitId)?.name || unitId).join("、");
    setMessage(autoSelect ? `已自动派遣：${assignedNames}` : "英雄任务已经开始");
  } catch (error) {
    setMessage(error.message || "派遣失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function collectDailyHeroTask(taskId) {
  if (heroActionInFlight) return;
  heroActionInFlight = `task-collect:${taskId}`;
  render();
  try {
    const data = await api("/api/heroes/tasks/collect", {
      method: "POST",
      body: JSON.stringify({ taskId, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    setMessage(`已领取 ${data.rewardMaterials} 建材`);
  } catch (error) {
    setMessage(error.message || "领取任务奖励失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function claimDailyGameTask(taskId) {
  if (heroActionInFlight) return;
  heroActionInFlight = `daily-task:${taskId}`;
  render();
  try {
    const data = await api("/api/heroes/daily-tasks/claim", {
      method: "POST",
      body: JSON.stringify({ taskId, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    setMessage(`已领取 ${data.rewardDiamonds} 钻石和 ${data.rewardMaterials} 建材`);
  } catch (error) {
    setMessage(error.message || "领取每日任务奖励失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function claimDailyGameTaskBonus() {
  if (heroActionInFlight) return;
  heroActionInFlight = "daily-task-bonus";
  render();
  try {
    const data = await api("/api/heroes/daily-tasks/bonus", { method: "POST", body: JSON.stringify({ requestId: requestId() }) });
    applyHeroMutationState(data.state);
    resetShopState();
    ensureShopState(true);
    setMessage(`已领取 ${data.rewardItemName} ×${data.quantity}，已放入背包`);
  } catch (error) {
    setMessage(error.message || "领取额外奖励失败，请重试", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

async function selectHeroForBattle(heroId, hire = false) {
  if (heroActionInFlight || !state?.heroDraft?.canChoose || isSpectating()) return;
  const expectedHireCost = hire ? state.heroDraft.choices?.find((hero) => hero.heroId === heroId)?.hireCost : null;
  heroActionInFlight = "draft";
  render();
  try {
    await roomAction(`/api/rooms/${session.roomId}/hero-select`, {
      method: "POST",
      body: JSON.stringify({ playerId: session.playerId, token: session.token, heroId: heroId || null, hire, expectedHireCost, draftId: state.heroDraft.id })
    });
    if (hire) {
      ensureDiamondWallet(true);
      heroHomeState = null;
    }
  } catch (error) {
    setMessage(error.message || "选将失败，请重试", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

function revealGachaResults() {
  window.requestAnimationFrame(() => {
    if (!session && homeView === "hero-gacha") document.getElementById("gacha-results")?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
}

async function pullHeroCards(pullCount) {
  if (heroActionInFlight) return;
  let received = false;
  heroActionInFlight = `gacha:${pullCount}`;
  heroGachaResults = [];
  render();
  try {
    const data = await api("/api/heroes/gacha", {
      method: "POST",
      body: JSON.stringify({ pullCount, requestId: requestId() })
    });
    heroGachaResults = data.results || [];
    heroGachaResultKind = "draw";
    received = true;
    gachaResultFilter = "all";
    gachaVisibleCount = 20;
    if (growthDialog?.type === "gacha") growthDialog = null;
    applyHeroMutationState(data.state);
    setMessage(`${pullCount === 100 ? "百连" : pullCount === 10 ? "十连" : "单抽"}完成，获得 ${data.pointsAwarded} 积分`);
  } catch (error) {
    setMessage(error.message || "抽卡失败", true);
    if (growthDialog?.type === "gacha") growthDialog.error = error.message || "抽卡失败";
  } finally {
    heroActionInFlight = "";
    render();
    if (received) revealGachaResults();
  }
}

const pendingHeroPointExchanges = new Map();
async function exchangeHeroPoints(unitId) {
  if (heroActionInFlight) return;
  let received = false;
  if (!pendingHeroPointExchanges.has(unitId)) pendingHeroPointExchanges.set(unitId, requestId());
  heroActionInFlight = `points:${unitId}`;
  render();
  try {
    const data = await api("/api/heroes/points/exchange", {
      method: "POST", body: JSON.stringify({ unitId, requestId: pendingHeroPointExchanges.get(unitId) })
    });
    pendingHeroPointExchanges.delete(unitId);
    heroGachaResults = [{ index: 1, type: "unit", unit: data.unit, conversion: data.conversion }];
    heroGachaResultKind = "exchange";
    received = true;
    gachaResultFilter = "all";
    gachaVisibleCount = 20;
    heroGachaTab = "draw";
    if (growthDialog?.type === "points") growthDialog = null;
    applyHeroMutationState(data.state);
    setMessage(`已兑换 ${data.unit.name}，${data.conversion.label}`);
  } catch (error) {
    setMessage(error.message || "积分兑换失败，请重试", true);
    if (growthDialog?.type === "points") growthDialog.error = error.message || "积分兑换失败";
  } finally {
    heroActionInFlight = "";
    render();
    if (received) revealGachaResults();
  }
}

async function upgradeHeroCard(unitId) {
  if (heroActionInFlight) return;
  heroActionInFlight = `upgrade:${unitId}`;
  render();
  try {
    const data = await api("/api/heroes/upgrade", {
      method: "POST",
      body: JSON.stringify({ unitId, requestId: requestId() })
    });
    applyHeroMutationState(data.state);
    setMessage(`${data.unit?.name || "角色"}已升至${data.stars}星`);
  } catch (error) {
    setMessage(error.message || "升星失败", true);
  } finally {
    heroActionInFlight = "";
    render();
  }
}

function ownedShopProduct(product) {
  if (product.productType === "avatar_frame") {
    return (shopState?.entitlements?.avatarFrames || []).includes(product.assetKey);
  }
  if (product.productType === "card_skin") {
    return (shopState?.entitlements?.cardSkins || []).includes(product.assetKey);
  }
  return false;
}

function avatarFrameArtworkHtml(avatarFrame, size = "normal", label = "头像框素材", sourceUrl = "") {
  const frameUrl = sourceUrl || avatarFrameAssetUrl(avatarFrame);
  if (!frameUrl) {
    return `<span class="avatar-frame-material-preview ${size} empty" aria-label="无头像框">无</span>`;
  }
  return `
    <span class="avatar-frame-material-preview ${size}">
      <img src="${escapeHtml(frameUrl)}" alt="${escapeHtml(label)}" loading="lazy" decoding="async" draggable="false">
    </span>
  `;
}

function shopProductPreview(product) {
  if (product.productType === "avatar_frame") {
    return `
      <div class="shop-avatar-preview">
        <span class="shop-preview-label">透明素材</span>
        ${avatarFrameArtworkHtml(product.assetKey, "shop-feature", `${product.name}头像框素材`)}
      </div>
    `;
  }
  if (product.productType === "card_skin") {
    return `
      <div class="shop-card-preview" aria-hidden="true">
        <span class="shop-preview-card black ${cardSkinClass(product.assetKey)}"><span><b>K</b><i>♠</i></span></span>
        <span class="shop-preview-card red ${cardSkinClass(product.assetKey)}"><span><b>Q</b><i>♦</i></span></span>
        <span class="shop-preview-card red ${cardSkinClass(product.assetKey)}"><span><b>A</b><i>♥</i></span></span>
      </div>
    `;
  }
  const icon = {
    "restart-card": "↻",
    "war-god-card": "⚔",
    "colorful-card": "✦",
    "luck-card": "☘"
  }[product.assetKey] || "◇";
  return `<div class="shop-item-preview shop-item-${escapeHtml(product.assetKey)}" aria-hidden="true">${icon}</div>`;
}

function renderShopProduct(product) {
  const owned = ownedShopProduct(product);
  const profile = authState.account?.profile;
  const isAvatarFrame = product.productType === "avatar_frame";
  const equipped = isAvatarFrame && profile?.avatarFrame === product.assetKey;
  const itemCount = product.productType === "consumable_item"
    ? Number(shopState?.inventory?.[product.assetKey]?.available || 0)
    : 0;
  const purchasing = shopPurchaseInFlight === product.id;
  const equipping = avatarFrameEquipInFlight === product.assetKey;
  const cannotAfford = Number(shopState?.balance || 0) < Number(product.price || 0);
  return `
    <article class="shop-product-card ${isAvatarFrame ? "avatar-frame-product" : ""} ${owned ? "owned" : ""} ${equipped ? "equipped" : ""}">
      ${shopProductPreview(product)}
      <div class="shop-product-copy">
        <div class="shop-product-title">
          <strong>${escapeHtml(product.name)}</strong>
          ${equipped ? `<span class="tag good">佩戴中</span>` : owned ? `<span class="tag good">已拥有</span>` : itemCount ? `<span class="tag">背包 ${itemCount}</span>` : ""}
        </div>
        <p>${escapeHtml(product.description)}</p>
        ${isAvatarFrame ? `<div class="shop-avatar-visibility"><span>牌桌头像</span><span>房间列表</span><span>数据榜单</span></div>` : ""}
      </div>
      <div class="shop-product-buy">
        <b>${owned && isAvatarFrame ? "永久拥有" : `💎 ${escapeHtml(product.price)}`}</b>
        ${owned && isAvatarFrame ? `
          <button
            type="button"
            data-action="equip-avatar-frame"
            data-avatar-frame="${escapeHtml(product.assetKey)}"
            ${equipped || equipping || avatarFrameEquipInFlight ? "disabled" : ""}
          >${equipped ? "当前佩戴" : equipping ? "佩戴中…" : "立即佩戴"}</button>
        ` : `
          <button
            type="button"
            data-action="buy-shop-product"
            data-product-id="${escapeHtml(product.id)}"
            ${owned || purchasing || shopPurchaseInFlight || cannotAfford ? "disabled" : ""}
          >${owned ? "已解锁" : purchasing ? "购买中…" : cannotAfford ? "钻石不足" : "购买"}</button>
        `}
      </div>
    </article>
  `;
}

function renderOwnedCosmetics() {
  const profile = authState.account?.profile;
  if (!profile) return "";
  const avatarFrameKeys = ["", ...new Set((shopState?.entitlements?.avatarFrames || [])
    .filter((key) => key && avatarFrameAssetUrl(key)))];
  const cardSkinKeys = ["", ...new Set((shopState?.entitlements?.cardSkins || [])
    .filter((key) => key && CARD_SKIN_VALUES.has(key)))];
  const avatarLabels = new Map([
    ...AVATAR_FRAME_OPTIONS.map((option) => [option.value, option.label]),
    ...(shopState?.products || [])
      .filter((product) => product.productType === "avatar_frame")
      .map((product) => [product.assetKey, product.name])
  ]);
  const cardLabels = new Map(CARD_SKIN_OPTIONS.map((option) => [option.value, option.label]));
  return `
    <section class="panel stack owned-cosmetics-panel">
      <div class="section-head">
        <div><h2>我的头像框</h2><div class="meta">这里只展示头像框透明素材；保存后会自动叠加到牌桌、房间列表和数据榜单的头像上。</div></div>
      </div>
      <form class="owned-cosmetics-form" data-form="own-cosmetics">
        <div class="owned-avatar-current">
          <span>当前佩戴</span>
          <span class="owned-avatar-current-stage">
            ${avatarFrameArtworkHtml(profile.avatarFrame, "shop-feature", `${avatarLabels.get(profile.avatarFrame) || "当前"}头像框素材`)}
          </span>
          <div><b>${escapeHtml(avatarLabels.get(profile.avatarFrame) || profile.avatarFrame)}</b><small>透明素材原图</small></div>
        </div>
        <fieldset class="owned-avatar-frame-picker">
          <legend>选择头像框</legend>
          <div class="owned-avatar-frame-grid">
            ${avatarFrameKeys.map((key) => `
              <label class="owned-avatar-frame-option ${profile.avatarFrame === key ? "selected" : ""}">
                <input type="radio" name="avatarFrame" value="${escapeHtml(key)}" ${profile.avatarFrame === key ? "checked" : ""}>
                <span class="owned-avatar-frame-stage">${avatarFrameArtworkHtml(key, "normal", `${avatarLabels.get(key) || key}头像框素材`)}</span>
                <b>${escapeHtml(avatarLabels.get(key) || key)}</b>
                <small>${profile.avatarFrame === key ? "当前佩戴" : "点击选择"}</small>
              </label>
            `).join("")}
          </div>
        </fieldset>
        <details class="owned-card-skin-setting">
          <summary>牌面边框</summary>
          <label>
            保留现有设置
            <select name="cardSkin">
              ${cardSkinKeys.map((key) => `<option value="${escapeHtml(key)}" ${profile.cardSkin === key ? "selected" : ""}>${escapeHtml(cardLabels.get(key) || key)}</option>`).join("")}
            </select>
          </label>
        </details>
        <button class="owned-avatar-save" type="submit">保存佩戴</button>
      </form>
    </section>
  `;
}

function renderShopPage() {
  const account = authState.account;
  if (!account) {
    homeView = "login";
    return renderLogin();
  }
  if (account.role !== "player") {
    homeView = "admin";
    return renderProfileManager();
  }
  ensureShopState();
  const products = shopState?.products || [];
  const avatarFrames = products.filter((product) => product.isListed && product.productType === "avatar_frame");
  const cardSkins = products.filter((product) => product.isListed && product.productType === "card_skin");
  const consumables = products.filter((product) => product.isListed && product.productType === "consumable_item");
  renderShell(`
    <section class="shop-hero panel">
      <div>
        <span class="eyebrow">DIAMOND SHOP</span>
        <h2>钻石商城</h2>
        <p>用牌局获得的钻石解锁永久皮肤，或补充对局中使用的消耗型道具。</p>
      </div>
      <div class="shop-balance"><span>当前余额</span><strong>💎 ${escapeHtml(shopState?.balance ?? diamondWallet?.balance ?? "…")}</strong></div>
      <button type="button" class="secondary compact-button" data-action="show-rooms">返回房间</button>
    </section>
    ${shopStateLoading && !shopState ? `<section class="panel"><div class="empty">正在读取商品与背包...</div></section>` : shopState?.unavailable ? `<section class="panel"><div class="empty">商城暂不可用，请稍后再试。</div></section>` : `
      ${renderOwnedCosmetics()}
      <section class="panel stack shop-catalog">
        <div class="section-head"><div><h2>头像框</h2><div class="meta">使用你的真实头像预览；购买一次永久拥有，并可立即佩戴。</div></div><span class="tag">${avatarFrames.length} 款</span></div>
        <div class="shop-product-grid avatar-frame-grid">${avatarFrames.map(renderShopProduct).join("") || `<div class="empty">暂无上架头像框。</div>`}</div>
      </section>
      ${cardSkins.length ? `
        <section class="panel stack shop-catalog shop-card-skin-catalog">
          <div class="section-head"><div><h2>牌面边框</h2><div class="meta">改为低饱和哑光边线；重叠手牌靠左侧主题色识别，不使用持续闪烁光效。</div></div><span class="tag">${cardSkins.length} 款</span></div>
          <div class="shop-product-grid">${cardSkins.map(renderShopProduct).join("")}</div>
        </section>
      ` : ""}
      <section class="panel stack shop-catalog">
        <div class="section-head"><div><h2>对局道具</h2><div class="meta">每次购买增加 1 张；PVP 真人局与 PVE 挑战正常消耗，仅测试机器人局可免费使用。</div></div><span class="tag">${consumables.length} 种</span></div>
        <div class="shop-product-grid consumables">${consumables.map(renderShopProduct).join("") || `<div class="empty">暂无上架道具。</div>`}</div>
      </section>
    `}
  `);
}

function backpackConsumables() {
  const productsByItemId = new Map([
    ...CONSUMABLE_ITEM_FALLBACKS.map((item, index) => [item.assetKey, {
      ...item,
      productType: "consumable_item",
      sortOrder: 100 + index
    }]),
    ...(shopState?.products || [])
      .filter((product) => product.productType === "consumable_item")
      .map((product) => [product.assetKey, product])
  ]);
  return Object.entries(shopState?.inventory || {}).map(([itemId, inventory]) => {
    const available = Number(inventory?.available || 0);
    const reserved = Number(inventory?.reserved || 0);
    const product = productsByItemId.get(itemId) || {
      assetKey: itemId,
      name: itemId,
      description: "已拥有的对局道具。",
      productType: "consumable_item",
      sortOrder: 999
    };
    return { ...product, available, reserved };
  }).filter((item) => item.available > 0 || item.reserved > 0)
    .sort((left, right) => Number(left.sortOrder || 0) - Number(right.sortOrder || 0));
}

function renderBackpackItem(item) {
  return `
    <article class="game-item-row backpack-item">
      ${shopProductPreview(item)}
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <p>${escapeHtml(item.description || "")}</p>
        ${item.isListed === false ? `<span class="tag">已下架 · 已拥有仍可使用</span>` : ""}
      </div>
      <div class="backpack-item-counts">
        <span class="tag good">可用 ${escapeHtml(item.available)}</span>
        ${item.reserved ? `<span class="tag accent">预占中 ${escapeHtml(item.reserved)}</span>` : ""}
      </div>
    </article>
  `;
}

function renderInventoryPage() {
  if (authState.account?.role !== "player") {
    homeView = "rooms";
    return renderHome();
  }
  ensureShopState();
  const items = backpackConsumables();
  const availableCount = items.reduce((total, item) => total + item.available, 0);
  const reservedCount = items.reduce((total, item) => total + item.reserved, 0);
  renderShell(`
    <section class="shop-hero panel">
      <div>
        <span class="eyebrow">PLAYER INVENTORY</span>
        <h2>我的背包</h2>
        <p>查看已拥有的对局道具卡。预占中的卡会在牌局自然结束时消耗，房间重置或解散时返还。</p>
      </div>
      <div class="shop-balance"><span>当前卡片</span><strong>${escapeHtml(availableCount)} 可用${reservedCount ? ` · ${escapeHtml(reservedCount)} 预占` : ""}</strong></div>
      <button type="button" class="secondary compact-button" data-action="show-rooms">返回房间</button>
    </section>
    ${shopStateLoading && !shopState
      ? `<section class="panel"><div class="empty">正在读取背包...</div></section>`
      : shopState?.unavailable
        ? `<section class="panel"><div class="empty">背包暂不可用，请稍后再试。</div></section>`
        : `
          <section class="panel stack">
            <div class="section-head">
              <div><h2>对局道具卡</h2><div class="meta">与未来的英雄卡系统相互独立；符合牌局条件时在叫庄前的对应卡牌阶段使用。</div></div>
              <span class="tag">${items.length} 种</span>
            </div>
            <div class="game-items-list">
              ${items.map(renderBackpackItem).join("") || `
                <div class="empty">
                  背包里还没有对局道具卡。
                  <button type="button" data-action="show-shop">前往钻石商城</button>
                </div>
              `}
            </div>
          </section>
        `}
  `);
}

function renderAdminModule(id, title, description, status, content) {
  return `
    <details class="admin-module panel" data-admin-module="${escapeHtml(id)}" ${adminOpenModules.has(id) ? "open" : ""}>
      <summary class="admin-module-summary">
        <div>
          <h2>${escapeHtml(title)}</h2>
          <p>${escapeHtml(description)}</p>
        </div>
        <div class="admin-module-summary-status">
          ${status}
          <span class="admin-disclosure-icon" aria-hidden="true">⌄</span>
        </div>
      </summary>
      <div class="admin-module-body">${content}</div>
    </details>
  `;
}

function renderManagedAccount(account) {
  const profileName = account.profile?.name || "未绑定玩家";
  return `
    <article class="managed-account-row">
      <div class="managed-account-main">
        ${account.profile ? avatarHtml(account.profile.name, account.profile.avatarUrl, "small", account.profile.avatarFrame) : `<span class="avatar small">玩</span>`}
        <div><b>${escapeHtml(profileName)}</b><span>${escapeHtml(account.username)}</span></div>
      </div>
      <span class="tag ${account.enabled ? "good" : ""}">${account.enabled ? "已启用" : "已停用"}</span>
      <details class="managed-account-tools">
        <summary class="secondary compact-button">账号操作</summary>
        <div class="managed-account-actions">
          <form class="managed-password-reset" data-form="reset-password" data-account-id="${escapeHtml(account.id)}">
            <label>重置密码<input name="password" type="password" minlength="6" maxlength="72" placeholder="至少 6 位" required></label>
            <button type="submit" class="secondary compact-button">确认重置</button>
          </form>
          <button type="button" class="${account.enabled ? "danger" : "secondary"} compact-button" data-action="toggle-account" data-account-id="${escapeHtml(account.id)}" data-enabled="${account.enabled ? "false" : "true"}">${account.enabled ? "停用账号" : "重新启用"}</button>
        </div>
      </details>
    </article>
  `;
}

function renderSeasonForm(season = null) {
  const seasonId = season?.season_id ? String(season.season_id) : "";
  if (season) {
    return `
      <div class="season-form" data-season-id="${escapeHtml(seasonId)}">
        <label>赛季名称<input name="name" required maxlength="64" value="${escapeHtml(season.name || "")}"></label>
        <label>开始时间<input name="startsAt" type="datetime-local" required value="${escapeHtml(dateTimeLocalValue(season.starts_at))}"></label>
        <label>结束时间<input name="endsAt" type="datetime-local" value="${escapeHtml(dateTimeLocalValue(season.ends_at))}"></label>
        <div class="season-form-action"><span class="tag ${season.is_active ? "good" : ""}">${season.is_active ? "当前赛季" : seasonDateRange(season)}</span></div>
      </div>
    `;
  }
  return `
    <form class="season-form season-create-form" data-form="save-season">
      <label>赛季名称<input name="name" required maxlength="64" value="" placeholder="例如 2026 夏季赛"></label>
      <label>开始时间<input name="startsAt" type="datetime-local" required value="${escapeHtml(dateTimeLocalValue(new Date()))}"></label>
      <label>结束时间<input name="endsAt" type="datetime-local" value=""></label>
      <div class="season-form-action">
        <span class="meta">当前赛季由时间自动判断，结束时间可留空</span>
        <button type="submit">创建赛季</button>
      </div>
    </form>
  `;
}

function renderSeasonManager() {
  const currentSeason = statisticsSeasons.find((season) => season.is_active);
  return `
    <section class="admin-module-section season-manager">
      <div class="admin-module-section-head">
        <div><h3>赛季</h3><div class="meta">按牌局结束时间归入赛季，当前赛季由时间自动判断。</div></div>
        <span class="tag ${currentSeason ? "good" : ""}">${currentSeason ? `当前：${escapeHtml(currentSeason.name)}` : "暂无当前赛季"}</span>
      </div>
      <details class="admin-inline-tool">
        <summary><span>创建新赛季</span><small>需要时展开</small></summary>
        <div class="admin-inline-tool-body">${renderSeasonForm()}</div>
      </details>
      <form class="module-settings-form" data-form="save-seasons">
        <div class="season-list">
          ${statisticsSeasonsLoaded
            ? statisticsSeasons.map((season) => renderSeasonForm(season)).join("") || `<div class="empty">暂无赛季，先创建一个赛季。</div>`
            : `<div class="empty">正在读取赛季...</div>`}
        </div>
        <div class="module-save-actions"><button type="submit" data-module-save ${statisticsSeasons.length ? "" : "disabled"}>统一保存赛季设置</button></div>
      </form>
    </section>
  `;
}

function renderAdminShopManager() {
  const products = adminShop?.products || [];
  const accounts = adminShop?.accounts || [];
  const cosmetics = products.filter((product) => product.productType === "avatar_frame" || product.productType === "card_skin");
  const avatarFrameProductPreview = (product) => {
    const assetUrl = avatarFrameAssetUrl(product.assetKey) || product.assetUrl || "";
    if (!assetUrl) return `<div class="admin-avatar-frame-missing">暂无素材预览</div>`;
    return `
      <div class="admin-avatar-frame-product-preview">
        ${avatarFrameArtworkHtml(product.assetKey, "admin", `${product.name}头像框素材`, assetUrl)}
      </div>
    `;
  };
  const sampleAvatarUrl = versionedAssetUrl("/assets/avatars/kaxiang.png");
  const uploadCompositePreview = (sizeClass, label) => `
    <div class="avatar-frame-upload-sample">
      <span class="avatar ${sizeClass} avatar-frame avatar-frame-purchased" aria-label="${escapeHtml(label)}">
        <span class="avatar-core"><img src="${escapeHtml(sampleAvatarUrl)}" alt=""></span>
        <img class="avatar-frame-art" data-avatar-frame-preview-image alt="待上传头像框叠加效果">
      </span>
      <small>${escapeHtml(label)}</small>
    </div>
  `;
  return `
    <section class="admin-module-section shop-admin-manager">
      <div class="admin-module-section-head">
        <div><h3>商品设置</h3><div class="meta">价格与上下架支持批量编辑、统一保存。</div></div>
        <span class="tag">${products.filter((product) => product.isListed).length}/${products.length} 上架</span>
      </div>
      ${adminShopLoading && !adminShop ? `<div class="empty">正在读取商品...</div>` : `
        <form class="module-settings-form" data-form="save-shop-products">
          <div class="shop-admin-products">
            ${products.map((product) => `
              <div
                class="shop-admin-product ${product.productType === "avatar_frame" ? "avatar-frame-admin-product" : ""}"
                data-product-id="${escapeHtml(product.id)}"
                data-original-price="${escapeHtml(product.price)}"
                data-original-listed="${product.isListed ? "true" : "false"}"
              >
                ${product.productType === "avatar_frame" ? avatarFrameProductPreview(product) : ""}
                <div class="shop-admin-product-copy">
                  <strong>${escapeHtml(product.name)}</strong>
                  <span>${product.productType === "consumable_item" ? "对局道具" : product.productType === "avatar_frame" ? `头像框 · ${escapeHtml(product.assetKey)}` : "牌面边框"}</span>
                  ${product.productType === "avatar_frame" && product.assetVersion ? `<small>素材版本 ${escapeHtml(product.assetVersion)}</small>` : ""}
                </div>
                <label>价格<input name="price" type="number" min="1" step="1" required value="${escapeHtml(product.price)}"></label>
                <label class="check-label"><input name="isListed" type="checkbox" ${product.isListed ? "checked" : ""}>上架</label>
              </div>
            `).join("") || `<div class="empty">暂无商品。</div>`}
          </div>
          <div class="module-save-actions"><button type="submit" data-module-save ${products.length ? "" : "disabled"}>统一保存商品设置</button></div>
        </form>
        <details class="admin-inline-tool">
          <summary><span>上传聊天生成头像框</span><small>先校验，默认草稿</small></summary>
          <div class="admin-inline-tool-body">
            <form class="avatar-frame-upload-form" data-form="upload-avatar-frame">
              <div class="admin-action-warning avatar-frame-upload-wide">仅接受 PNG：512 × 512 px、最多 1.2MB、四边 8 px 透明。素材内部不设强制透明区，完整图稿会叠加在头像上方。</div>
              <label>主题编号<input name="assetKey" pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" minlength="3" maxlength="40" required placeholder="jade-dragon"></label>
              <label>显示名称<input name="name" maxlength="80" required placeholder="玉龙祥瑞"></label>
              <label>价格<input name="price" type="number" min="1" max="1000000" step="1" required value="300"></label>
              <label class="avatar-frame-upload-wide">说明<textarea name="description" maxlength="240" required placeholder="在聊天中生成后导出的头像框。"></textarea></label>
              <label>PNG 素材<input name="avatarFrame" type="file" accept="image/png" required></label>
              <label class="check-label"><input name="isListed" type="checkbox">立即上架</label>
              <div class="avatar-frame-upload-status avatar-frame-upload-wide" data-avatar-frame-upload-status>选择 PNG 后显示预览。</div>
              <div class="avatar-frame-upload-preview avatar-frame-upload-wide" data-avatar-frame-upload-preview hidden>
                <div class="avatar-frame-upload-raw-preview">
                  <span>透明素材原图</span>
                  <span class="avatar-frame-upload-raw-stage">
                    <img data-avatar-frame-preview-image alt="待上传头像框素材">
                    <i aria-hidden="true"></i>
                  </span>
                </div>
                <div class="avatar-frame-upload-preview-groups">
                  <section>
                    <strong>纯素材缩放</strong>
                    <div class="avatar-frame-upload-size-previews">
                      ${[
                        ["small", "52 px 紧凑展示区"],
                        ["upload-table", "110 px 牌桌展示区"],
                        ["upload-large", "143 px 大展示区"]
                      ].map(([sizeClass, label]) => `
                        <div class="avatar-frame-upload-sample">
                          <span class="avatar-frame-material-preview ${sizeClass}">
                            <img data-avatar-frame-preview-image alt="待上传头像框缩放素材">
                          </span>
                          <small>${label}</small>
                        </div>
                      `).join("")}
                    </div>
                  </section>
                  <section>
                    <strong>真实头像叠加</strong>
                    <div class="avatar-frame-upload-size-previews avatar-frame-upload-composite-previews">
                      ${uploadCompositePreview("small", "紧凑头像")}
                      ${uploadCompositePreview("avatar-frame-upload-table", "牌桌头像")}
                      ${uploadCompositePreview("avatar-frame-upload-large", "大头像")}
                    </div>
                  </section>
                </div>
              </div>
              <label class="check-label avatar-frame-upload-wide avatar-frame-spec-confirmation"><input name="specConfirmed" type="checkbox" required>我已确认素材沿 372 × 372、R32 的正方形虚拟骨架设计，并检查了真实叠加效果</label>
              <button type="submit">校验并上传</button>
            </form>
          </div>
        </details>
        <details class="admin-inline-tool">
          <summary><span>直接发放皮肤</span><small>只增加拥有权</small></summary>
          <div class="admin-inline-tool-body">
            <form class="shop-grant-form" data-form="grant-cosmetic">
              <label>玩家<select name="accountId" required><option value="">选择玩家</option>${accounts.filter((account) => account.role === "player").map((account) => `<option value="${escapeHtml(account.id)}">${escapeHtml(account.profile?.name || account.username)}（${escapeHtml(account.username)}）</option>`).join("")}</select></label>
              <label>皮肤<select name="productId" required><option value="">选择皮肤</option>${cosmetics.map((product) => `<option value="${escapeHtml(product.id)}">${escapeHtml(product.name)}</option>`).join("")}</select></label>
              <label>备注<input name="reason" maxlength="160" placeholder="可选，例如：活动奖励"></label>
              <button type="submit">确认发放</button>
            </form>
          </div>
        </details>
      `}
    </section>
  `;
}

function renderAdminDiamondGrant() {
  const accounts = (adminData?.accounts || []).filter((account) => account.role === "player");
  return `
    <details class="admin-inline-tool admin-risk-tool">
      <summary><span>发放钻石</span><small>到账后不可撤回</small></summary>
      <div class="admin-inline-tool-body">
        <div class="admin-action-warning">每笔操作都会写入钻石流水，提交前会再次确认。</div>
        <form class="shop-grant-form admin-diamond-grant-form" data-form="grant-diamonds">
          <label>玩家<select name="accountId" required><option value="">选择玩家</option>${accounts.map((account) => `<option value="${escapeHtml(account.id)}">${escapeHtml(account.profile?.name || account.username)}（${escapeHtml(account.username)}）</option>`).join("")}</select></label>
          <label>数量<input name="amount" type="number" min="1" max="1000000" step="1" required placeholder="1～1000000"></label>
          <label>备注<input name="note" maxlength="160" placeholder="可选，例如：活动奖励"></label>
          <button type="submit" data-module-save ${accounts.length ? "" : "disabled"}>确认发放</button>
        </form>
      </div>
    </details>
  `;
}

function renderProfileManager() {
  if (authState.account?.role !== "admin") {
    homeView = "login";
    return renderLogin();
  }
  ensureAdminData();
  ensureAdminTaunts();
  ensureAdminShop();
  const managedProfiles = adminData?.profiles || [];
  const managedAccounts = (adminData?.accounts || []).filter((account) => account.role === "player");
  const enabledAccountCount = managedAccounts.filter((account) => account.enabled).length;
  const products = adminShop?.products || [];
  const listedProductCount = products.filter((product) => product.isListed).length;
  const taunts = adminTaunts?.taunts || [];
  const enabledTauntCount = taunts.filter((taunt) => taunt.enabled).length;
  const currentSeason = statisticsSeasons.find((season) => season.is_active);
  renderShell(`
    <section class="panel admin-hero">
      <div class="admin-hero-head">
        <div>
          <span class="eyebrow">ADMIN CONSOLE</span>
          <h2>管理后台</h2>
          <p>先看概览，再按业务模块展开操作；修改类配置仍在模块内统一保存。</p>
        </div>
        <button type="button" class="secondary compact-button" data-action="show-rooms">返回房间</button>
      </div>
      <div class="admin-overview-grid">
        <button type="button" class="admin-overview-card" data-action="open-admin-module" data-admin-module-id="accounts">
          <span>玩家账号</span><strong>${adminData ? managedAccounts.length : "…"}</strong><small>${adminData ? `${enabledAccountCount} 启用 · ${managedAccounts.length - enabledAccountCount} 停用` : "正在读取"}</small>
        </button>
        <button type="button" class="admin-overview-card" data-action="open-admin-module" data-admin-module-id="profiles">
          <span>玩家资料</span><strong>${adminData ? managedProfiles.length : "…"}</strong><small>昵称、头像、出牌特效</small>
        </button>
        <button type="button" class="admin-overview-card" data-action="open-admin-module" data-admin-module-id="economy">
          <span>商城商品</span><strong>${adminShop ? products.length : "…"}</strong><small>${adminShop ? `${listedProductCount} 件上架` : "正在读取"}</small>
        </button>
        <button type="button" class="admin-overview-card" data-action="open-admin-module" data-admin-module-id="content">
          <span>牌局内容</span><strong>${adminTaunts ? taunts.length : "…"}</strong><small>${adminTaunts ? `${enabledTauntCount} 条嘲讽启用` : "正在读取"}</small>
        </button>
        <button type="button" class="admin-overview-card" data-action="open-admin-module" data-admin-module-id="content">
          <span>当前赛季</span><strong class="admin-overview-text">${statisticsSeasonsLoaded ? escapeHtml(currentSeason?.name || "未设置") : "…"}</strong><small>${statisticsSeasonsLoaded ? `${statisticsSeasons.length} 个赛季` : "正在读取"}</small>
        </button>
      </div>
    </section>

    <div class="admin-module-list">
      ${renderAdminModule(
        "accounts",
        "玩家账号",
        "管理登录账号的创建、启停与密码重置。",
        `<span class="tag ${managedAccounts.length && enabledAccountCount === managedAccounts.length ? "good" : ""}">${adminData ? `${enabledAccountCount}/${managedAccounts.length} 启用` : "加载中"}</span>`,
        `
          <details class="admin-inline-tool">
            <summary><span>创建玩家账号</span><small>同时生成玩家资料</small></summary>
            <div class="admin-inline-tool-body">
              <form class="admin-create-form" data-form="create-account">
                <label>玩家昵称<input name="displayName" required maxlength="16" placeholder="例如 新玩家"></label>
                <label>登录用户名<input name="username" required minlength="3" maxlength="24" pattern="[a-z0-9_-]+" placeholder="例如 benlei"></label>
                <label>初始密码<input name="password" type="password" required minlength="6" maxlength="72"></label>
                <button type="submit">创建账号</button>
              </form>
            </div>
          </details>
          <div class="admin-module-section-head compact">
            <h3>账号状态</h3><span class="meta">点“账号操作”后重置密码或停用账号。</span>
          </div>
          <div class="managed-account-list">
            ${adminDataLoading && !adminData ? `<div class="empty">正在加载账号...</div>` : managedAccounts.map(renderManagedAccount).join("") || `<div class="empty">暂无玩家账号。</div>`}
          </div>
        `
      )}

      ${renderAdminModule(
        "profiles",
        "玩家资料",
        "编辑昵称、头像和出牌特效；皮肤由玩家自行装备。",
        `<span class="tag">${adminData ? `${managedProfiles.length} 位玩家` : "加载中"}</span>`,
        `
          <form class="module-settings-form" data-form="save-profiles">
            <div class="profile-list">
              ${managedProfiles.length ? managedProfiles.map(renderProfileRow).join("") : `<div class="empty">暂无玩家。</div>`}
            </div>
            <div class="module-save-actions"><button type="submit" data-module-save ${managedProfiles.length ? "" : "disabled"}>统一保存玩家资料</button></div>
          </form>
        `
      )}

      ${renderAdminModule(
        "economy",
        "钻石与商城",
        "批量管理商品；钻石和皮肤发放按需展开。",
        `<span class="tag">${adminShop ? `${listedProductCount}/${products.length} 上架` : "加载中"}</span>`,
        `${renderAdminShopManager()}${renderAdminDiamondGrant()}`
      )}

      ${renderAdminModule(
        "content",
        "牌局内容配置",
        "集中管理赛季与预设嘲讽词。",
        `<span class="tag">${statisticsSeasonsLoaded ? `${statisticsSeasons.length} 赛季` : "…"} · ${adminTaunts ? `${enabledTauntCount}/${taunts.length} 嘲讽启用` : "加载中"}</span>`,
        `${renderSeasonManager()}${renderTauntManager()}`
      )}

      ${renderAdminModule(
        "security",
        "管理员安全",
        "仅用于修改当前管理员账号密码。",
        `<span class="tag accent">${escapeHtml(authState.account?.username || "管理员")}</span>`,
        `
          <form class="admin-password-form" data-form="change-password">
            <label>当前密码<input type="password" name="currentPassword" autocomplete="current-password" required maxlength="72"></label>
            <label>新密码<input type="password" name="newPassword" autocomplete="new-password" required minlength="6" maxlength="72"></label>
            <label>确认新密码<input type="password" name="confirmPassword" autocomplete="new-password" required minlength="6" maxlength="72"></label>
            <button type="submit">保存新密码</button>
          </form>
        `
      )}
    </div>
  `);
}

function renderTauntManager() {
  const accounts = adminTaunts?.accounts || [];
  const taunts = adminTaunts?.taunts || [];
  const loading = adminTauntsLoading && !adminTaunts;
  return `
    <section class="admin-module-section taunt-admin-manager">
      <div class="admin-module-section-head">
        <div>
          <h3>牌局嘲讽词</h3>
          <div class="meta">文案、启停与使用范围支持统一保存。</div>
        </div>
        <span class="tag">${taunts.filter((taunt) => taunt.enabled).length}/${taunts.length} 启用</span>
      </div>
      ${loading ? `<div class="empty">正在读取嘲讽词...</div>` : `
        <details class="admin-inline-tool">
          <summary><span>添加嘲讽词</span><small>新增后立即生效</small></summary>
          <div class="admin-inline-tool-body">
            <form class="taunt-admin-card taunt-admin-create" data-form="create-taunt">
              <div class="taunt-admin-head">
                <label class="taunt-text-field">
                  新嘲讽词
                  <input name="text" required maxlength="40" placeholder="输入不超过 40 个字符的固定文案">
                </label>
                <label class="check-label">
                  <input type="checkbox" name="enabled" checked>
                  立即启用
                </label>
                <button type="submit">添加</button>
              </div>
              ${renderTauntAudienceControls(null, accounts)}
            </form>
          </div>
        </details>
        <form class="module-settings-form" data-form="save-taunts">
          <div class="taunt-admin-list">
            ${taunts.length
              ? taunts.map((taunt) => renderTauntAdminRow(taunt, accounts)).join("")
              : `<div class="empty">暂无嘲讽词，可以先添加一条。</div>`}
          </div>
          <div class="module-save-actions"><button type="submit" data-module-save ${taunts.length ? "" : "disabled"}>统一保存嘲讽词设置</button></div>
        </form>
      `}
    </section>
  `;
}

function renderTauntAudienceControls(taunt, accounts) {
  const availableToAll = taunt?.availableToAll !== false;
  const availableAccountIds = new Set(taunt?.availableAccountIds || []);
  return `
    <details class="taunt-audience">
      <summary>
        <span>使用范围</span>
        <span class="tag" data-taunt-audience-summary>${availableToAll ? "所有玩家" : `指定 ${availableAccountIds.size} 人`}</span>
      </summary>
      <div class="taunt-audience-body">
        <label class="check-label taunt-all-users">
          <input
            type="checkbox"
            name="availableToAll"
            data-action="taunt-all-users"
            ${availableToAll ? "checked" : ""}
          >
          所有玩家可用
        </label>
        <div class="taunt-account-grid ${availableToAll ? "is-disabled" : ""}">
          ${accounts.length ? accounts.map((account) => `
            <label class="check-label">
              <input
                type="checkbox"
                name="accountIds"
                value="${escapeHtml(account.id)}"
                ${availableAccountIds.has(account.id) ? "checked" : ""}
                ${availableToAll ? "disabled" : ""}
              >
              <span>${escapeHtml(account.profile?.name || account.username)}</span>
              <small>${escapeHtml(account.username)}${account.enabled ? "" : " · 已停用"}</small>
            </label>
          `).join("") : `<span class="meta">暂无玩家账号。</span>`}
        </div>
      </div>
    </details>
  `;
}

function renderTauntAdminRow(taunt, accounts) {
  return `
    <div class="taunt-admin-card" data-taunt-row data-taunt-id="${escapeHtml(taunt.id)}">
      <div class="taunt-admin-head">
        <label class="taunt-text-field">
          嘲讽词
          <input name="text" required maxlength="40" value="${escapeHtml(taunt.text)}">
        </label>
        <label class="check-label">
          <input type="checkbox" name="enabled" ${taunt.enabled ? "checked" : ""}>
          启用
        </label>
        <div class="taunt-admin-actions">
          <button
            type="button"
            class="secondary danger"
            data-action="delete-taunt"
            data-taunt-id="${escapeHtml(taunt.id)}"
          >删除</button>
        </div>
      </div>
      ${renderTauntAudienceControls(taunt, accounts)}
    </div>
  `;
}

function renderProfileRow(profile) {
  return `
    <article
      class="profile-row"
      data-profile-id="${escapeHtml(profile.id)}"
      data-original-name="${escapeHtml(profile.name)}"
      data-original-play-effect="${escapeHtml(profile.playEffect || "")}"
    >
      <div class="profile-row-summary">
        ${avatarHtml(profile.name, profile.avatarUrl, "small", profile.avatarFrame)}
        <div><b>${escapeHtml(profile.name)}</b><span>${escapeHtml(profile.account?.username || "未绑定账号")}</span></div>
        <span class="tag ${profile.account?.enabled ? "good" : ""}">${profile.playEffect ? "已设出牌特效" : "默认特效"}</span>
      </div>
      <details class="profile-editor">
        <summary class="secondary compact-button">编辑资料</summary>
        <div class="profile-fields">
          <label>
            玩家名称
            <input name="name" maxlength="16" required value="${escapeHtml(profile.name)}">
          </label>
          <label>
            出牌特效
            <select name="playEffect">
              <option value="" ${profile.playEffect ? "" : "selected"}>无</option>
              <option value="fireworks" ${profile.playEffect === "fireworks" ? "selected" : ""}>烟花（至少 8 张且当前最大）</option>
            </select>
          </label>
          <label>
            更换头像
            <input type="file" name="avatar" accept="image/png,image/jpeg,image/webp">
          </label>
        </div>
      </details>
    </article>
  `;
}

function renderRoom() {
  if (!isSpectating() && state.gameItems?.canUse) ensureShopState();
  const viewer = viewerPlayer();
  const spectating = isSpectating();
  const waitingNextRound = viewerEnteredNextRound();
  const inLobbyView = state.status === "lobby";
  const configuringLobby = state.stage === "lobby";
  const gameInProgress = state.status === "dealt";
  const showTable = state.stage !== "lobby" && !waitingNextRound;
  selectedCardIds = new Set([...selectedCardIds].filter((cardId) => state.hand.some((card) => card.id === cardId)));
  maybeAutoOpenActionDialog();

  renderShell(`
    ${!spectating && gameInProgress && Number(state.viewer?.doudouNumber) ? `<div class="status good doudou-point-notice" role="status"><strong>界·豆豆「守株待兔」：${escapeHtml(doudouPointLabel(state.viewer.doudouNumber))}</strong><span>本局技能按此点数结算</span></div>` : ""}
    <div class="room-layout ${spectating ? "spectator-mode" : ""}">
      <div class="stack room-main">
        <section class="panel stack room-overview ${showTable ? "game-room-overview" : ""}">
          <div class="row" style="justify-content:space-between">
            <div>
              <div class="meta">房间号</div>
              <div class="room-code">${escapeHtml(state.roomId)}</div>
            </div>
            <div class="tags">
              <span class="tag accent">${state.players.length}/${state.maxPlayers} 人</span>
              <span class="tag accent">${escapeHtml(state.gameModeName || "PVP")} · ${escapeHtml(state.playModeName || "乱斗模式")}</span>
              ${spectating ? `<span class="tag good">观战 · ${escapeHtml(state.spectator?.targetPlayerName || state.viewer?.name || "玩家")}</span>` : ""}
              <span class="tag">${escapeHtml(waitingNextRound ? "等待其他玩家进入下一局" : state.phase)}</span>
              ${Number(state.viewer?.doudouNumber) ? `<span class="tag accent">界·豆豆本局点数 ${escapeHtml(state.viewer.doudouNumber)}</span>` : ""}
              ${inLobbyView && state.playMode !== "team" ? `<span class="tag">起叫 ${escapeHtml(state.openingBidPercent || 40)}%</span>` : ""}
              ${inLobbyView && state.playMode !== "team" ? `<span class="tag">${escapeHtml(state.bankerScoreModeName || "庄家承余")}</span>` : ""}
              ${inLobbyView && state.playMode !== "team" ? `<span class="tag">狗腿模式：${escapeHtml(state.doglegModeName || state.setup?.doglegModeName || "传统狗腿")}</span>` : ""}
              ${inLobbyView && state.playMode !== "team" ? `<span class="tag">狗腿数：${escapeHtml(state.setup?.doglegNeeded ?? 0)} 个</span>` : ""}
              ${inLobbyView && state.playMode === "team" ? `<span class="tag">红队 ${state.teamCounts?.a || 0} · 蓝队 ${state.teamCounts?.b || 0}</span>` : ""}
              ${inLobbyView ? `<span class="tag good">${escapeHtml(readyStatusText())}</span>` : ""}
            </div>
          </div>
          <div class="room-invite-row">
            <div class="room-invite-link"><span class="meta">邀请好友</span><code>${escapeHtml(shareUrl(state.roomId))}</code></div>
            <button type="button" class="secondary" data-action="copy">复制邀请链接</button>
            ${state.status === "dealt" || state.events.length ? `<button type="button" class="secondary" data-action="open-history">牌局记录 ${state.trickHistory.length} 轮</button>` : ""}
          </div>
          ${!spectating && state.viewer.host && configuringLobby ? `<div class="room-rules-section"><h3>游戏规则</h3>${renderRoomSettings()}</div>` : ""}
          ${renderLobbyStartControls(waitingNextRound)}
          ${spectating ? `<div class="spectator-notice">只读观战中：你看到的是 ${escapeHtml(state.spectator?.targetPlayerName || state.viewer?.name || "该玩家")} 的完整视角，无法操作任何牌。</div>` : ""}
        </section>

        ${!showTable ? renderPveEnergyNotice() : ""}
        ${!showTable ? renderLobbyPlayersPanel() : ""}
        ${!showTable && !spectating && state.viewer?.host ? `<div class="lobby-room-management"><span class="meta">房间管理</span><button type="button" class="secondary danger compact-button" data-action="dissolve-room">解散房间</button></div>` : ""}
        ${showTable ? renderRoomManagementActions() : ""}
        ${state.stage === "hero-selecting" ? renderHeroDraftPanel() : ""}
        ${showTable ? renderPlayTable() : ""}
        ${!showTable ? `<section class="panel"><div class="empty">${escapeHtml(lobbyEmptyText(waitingNextRound))}</div></section>` : ""}
      </div>
    </div>
    ${renderSpectatorIndicator()}
    ${renderActiveDialog()}
  `);
}

function bidText(bid) {
  if (!bid) return "暂无";
  if (bid.direct) return `${bid.playerName}：${bid.suitName}主`;
  return `${bid.playerName}：${bid.count} 张${bid.suitName}${currentBidRankName()}${bid.random ? "（随机）" : ""}`;
}

function scoreBidText(scoreBid) {
  if (!scoreBid?.currentPlayerId) return `起叫 ${scoreBid?.minimum || 0} 分`;
  return `${scoreBid.currentPlayerName}：${scoreBid.currentScore} 分`;
}

function scoreBidActionButtons() {
  const scoreBidState = state.setup?.scoreBid || {};
  const deadline = scoreBidState.deadlineAt || "";
  const countdown = setupCountdownTag(deadline);
  const passLabel = setupCountdownText(deadline, "）", "过（") || "过";
  const passCountdownAttrs = setupCountdownAttributes(deadline, "）", "过（");
  if (!viewerCanScoreBid()) {
    if (scoreBidState.currentPlayerId === state.viewer?.id) return `<div class="turn-waiting">你是当前最高叫分，等待其他玩家加分或过 ${countdown}</div>`;
    if ((scoreBidState.passIds || []).includes(state.viewer?.id)) return `<div class="turn-waiting">你已过，等待叫分结束 ${countdown}</div>`;
    return `<div class="turn-waiting">等待其他玩家叫分 ${countdown}</div>`;
  }
  if (!scoreBidState.currentPlayerId) {
    return `<button type="button" data-action="score-bid-start">以 ${escapeHtml(scoreBidState.minimum || 0)} 分叫庄</button>`;
  }
  return `
    <span class="score-bid-actions">
      <button type="button" data-action="score-bid-10">+10</button>
      <button type="button" data-action="score-bid-20">+20</button>
      <button type="button" data-action="score-bid-30">+30</button>
      <button type="button" class="secondary" data-action="score-pass" ${passCountdownAttrs}>${escapeHtml(passLabel)}</button>
    </span>
  `;
}

function trumpSuitActionButtons() {
  const options = [
    { id: "S", label: "黑桃", symbol: "♠" },
    { id: "H", label: "红桃", symbol: "♥" },
    { id: "C", label: "草花", symbol: "♣" },
    { id: "D", label: "方块", symbol: "♦" }
  ];
  if (!viewerCanRevealTrump()) return `<div class="turn-waiting">等待庄家选择主花色</div>`;
  return `
    <span class="trump-suit-actions">
      ${options.map((suit) => `
        <button type="button" class="secondary trump-suit-button suit-${suit.id}" data-action="trump-suit-${suit.id}">
          <span>${escapeHtml(suit.symbol)}</span>${escapeHtml(suit.label)}
        </button>
      `).join("")}
    </span>
  `;
}

function doglegCardText(card) {
  if (!card) return "未确定";
  if (Array.isArray(card.suits) && card.suits.length > 1 && card.rank) {
    const symbols = { S: "♠", H: "♥", C: "♣", D: "♦" };
    return card.suits.map((suit) => `${symbols[suit] || ""}${card.rank}`).join(" / ");
  }
  return displayCardLabel(card);
}

function renderDoglegPanel() {
  const card = state.setup?.doglegCard;
  const names = state.setup?.doglegPlayerNames || [];
  return `
    <section class="panel dogleg-panel">
      <div>
        <div class="meta">狗腿牌</div>
        <strong class="${card?.color || (card?.suit === "H" || card?.suit === "D" ? "red" : "black")}">${escapeHtml(doglegCardText(card))}</strong>
      </div>
      <div>
        <div class="meta">已暴露狗腿</div>
        <strong>${names.length ? escapeHtml(names.join("、")) : "等待玩家打出"}</strong>
      </div>
      <span class="tag accent">${names.length}/${state.setup?.doglegNeeded || 0}</span>
    </section>
  `;
}

function renderSetupPlayers(type) {
  const setup = state.setup || {};
  const fry = setup.fry || {};
  return `
    <div class="setup-players">
      ${state.players.map((player) => {
        let label = "等待";
        let tone = "";
        if (type === "bid") {
          if (!setup.bid) {
            label = "等待叫主";
          } else if (setup.biddingTurnPlayerId === player.id) {
            label = "抢主/过";
            tone = "good";
          } else if (setup.bid?.playerId === player.id) {
            label = setup.bid.random ? "随机主" : "当前叫主";
            tone = "accent";
          } else if ((setup.bidPassIds || []).includes(player.id)) {
            label = "已过";
          } else {
            label = "等待抢主";
          }
        }
        if (type === "fry") {
          if (fry.currentPlayerId === player.id) {
            label = "炒底/过";
            tone = "good";
          } else if (fry.lastFryerId === player.id) {
            label = "当前底牌";
            tone = "accent";
          } else if ((fry.passIds || []).includes(player.id)) {
            label = "已过";
          } else {
            label = "等待炒底";
          }
        }
        return `
          <div class="setup-player">
            <strong>${escapeHtml(player.name)}</strong>
            <span class="tag ${tone}">${escapeHtml(label)}</span>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderSetupLines(items) {
  const visibleItems = items.filter((item) => item?.value);
  if (!visibleItems.length) return "";
  return `
    <div class="setup-lines">
      ${visibleItems.map((item) => `
        <span><em>${escapeHtml(item.label)}</em><strong>${item.value}</strong></span>
      `).join("")}
    </div>
  `;
}

function renderHeroDraftPanel() {
  const draft = state.heroDraft || {};
  const selected = state.viewer?.battleHeroSnapshot;
  return `<section class="panel hero-draft-panel" aria-label="选择出战英雄">
    <div class="hero-draft-heading"><div><h2>选择本局英雄</h2><p>已拥有英雄按实际星数免费出战；${draft.hirePromotion ? `本赛季未拥有候选可免费雇佣1星，仅限本局；截至北京时间12月1日03:00。` : `未拥有候选可花${escapeHtml(draft.hireCost ?? 300)}钻石雇佣1星，仅限本局。`}</p></div>${setupCountdownTag(draft.deadlineAt, " 后结束选将")}</div>
    ${draft.canChoose && !isSpectating() ? `<div class="hero-draft-grid">${(draft.choices || []).map((hero) => `<article class="hero-draft-choice ${hero.owned ? "" : "is-unowned"}">
      ${heroCardArtwork(hero, "hero-draft-art", `draft:${hero.heroId}`, "medium")}
      <div class="hero-draft-details"><span class="tag ${hero.rarity === "ssr" ? "accent" : ""}">${escapeHtml(hero.rarity.toUpperCase())}</span><h3>${escapeHtml(hero.name)}</h3><div>${hero.owned ? heroStars(hero.stars) : "未拥有 · 可雇佣1星"}${hero.selectedElsewhere ? " · 本局已有人选择" : ""}</div>
      <strong>${escapeHtml(hero.skillName)}</strong><p>${escapeHtml(hero.skillDescription)}</p>
      <button type="button" data-action="select-battle-hero" data-unit-id="${escapeHtml(hero.heroId)}" data-hire="${!hero.owned}" ${heroActionInFlight || !(hero.canSelect || hero.canHire) ? "disabled" : ""}>${hero.selectedElsewhere && !(hero.canSelect || hero.canHire) ? "请优先选择其他候选" : !hero.owned ? hero.hireCost === 0 ? `免费雇佣 · 1星` : `${escapeHtml(hero.hireCost ?? 300)}💎 雇佣 · 1星` : `选择 ${escapeHtml(hero.name)}`}</button></div>
    </article>`).join("")}</div><div class="hero-draft-footer"><span>候选固定，不因拥有情况重抽；超时从可免费出战的候选中随机选一名；无免费候选时不出战。</span><button type="button" class="secondary" data-action="select-battle-hero" data-unit-id="" ${heroActionInFlight ? "disabled" : ""}>本局不出战</button></div>`
      : `<p role="status">${isSpectating() ? "等待玩家选择英雄" : draft.hiring ? "正在雇佣英雄，请稍候…" : selected ? `${selected.hired ? "已雇佣" : "已选择"} ${escapeHtml(selected.name)} · ${selected.stars} 星，等待其他玩家` : "本局不出战，等待其他玩家"}</p>`}
    <div class="meta">已完成 ${draft.completedPlayerIds?.length || 0}/${state.players.length}</div>
  </section>`;
}

function renderSetupCenter() {
  const setup = state.setup || {};
  const stage = state.stage;
  let body = "";
  const currentTrumpItem = setup.currentTrumpSuitName
    ? { label: "当前主牌", value: escapeHtml(setup.currentTrumpSuitName) }
    : null;

  if (stage === "hero-selecting") body = `<p>所有玩家选将完成后发牌</p><span class="tag">已完成 ${state.heroDraft?.completedPlayerIds?.length || 0}/${state.players.length}</span>`;

  if (stage === "shen-xiaoxu-skill") {
    const skill = state.boardHeroSkills?.advanced || {};
    const actor = state.players.find((player) => player.id === skill.currentPlayerId)?.name || "玩家";
    body = `${renderSetupLines([
      { label: "英雄技能", value: "蓄势待发" },
      { label: "当前操作", value: escapeHtml(actor) },
      { label: "倒计时", value: setupCountdownTag(skill.deadlineAt, " 后自动放弃") }
    ])}<p>可选择最多${skill.reserveCount || "对应星级数量的"}张手牌横置；横置牌不参与出牌规则判定。赢得出牌权或手牌不足时全部收回。</p>
      <div class="row">${!isSpectating() && skill.canChoose
        ? `<button type="button" data-action="shen-xiaoxu-reserve">确认横置</button><button type="button" class="secondary" data-action="shen-xiaoxu-pass">不横置</button>`
        : `<span class="tag">等待 ${escapeHtml(actor)} 操作</span>`}</div>`;
  }

  if (stage === "jie-denghuang-skill" || stage === "jie-jiangzha-skill") {
    const skill = state.boardHeroSkills?.advanced || {};
    const isDeng = stage === "jie-denghuang-skill";
    const actor = state.players.find((player) => player.id === skill.currentPlayerId)?.name || "玩家";
    body = `${renderSetupLines([
      { label: "英雄技能", value: isDeng ? "探囊取物" : "择木而栖" },
      { label: "当前操作", value: escapeHtml(actor) },
      ...(isDeng ? [] : [{ label: "倒计时", value: setupCountdownTag(skill.deadlineAt, " 后自动完成") }])
    ])}<p>${isDeng ? (skill.hasDrawn ? `已随机拿取${skill.exchangeCount}张底牌，拿到的牌已抬起，请选择相同数量的手牌扣回，确认后继续。` : "可随机拿取底牌，再从手牌中扣回相同数量的牌。") : "选择手中一张非比牌作为专属狗腿牌，仅改变自己的狗腿判定；放弃则沿用庄家选择。"}</p>
    <div class="row">${!isSpectating() && skill.canChoose ? (isDeng
      ? (skill.hasDrawn ? `<button type="button" data-action="jie-denghuang-bury">扣回选中的 ${skill.exchangeCount} 张牌</button>` : `<button type="button" data-action="jie-denghuang-draw">随机拿取 ${skill.exchangeCount} 张底牌</button><button type="button" class="secondary" data-action="jie-denghuang-pass">放弃</button>`)
      : `<button type="button" data-action="jie-jiangzha-select">确认专属狗腿牌</button><button type="button" class="secondary" data-action="jie-jiangzha-pass">沿用庄家选择</button>`) : `<span class="tag">等待 ${escapeHtml(actor)} 操作</span>`}</div>`;
  }

  if (stage === RESTART_CARD_STAGE || stage === OTHER_CARDS_STAGE) {
    const completedIds = state.gameItems?.completedPlayerIds || [];
    const uses = state.gameItems?.uses || [];
    const viewerUses = uses.filter((use) => use.playerId === state.viewer?.id);
    const restartNames = (state.gameItems?.restartUsedPlayerIds || [])
      .map((playerId) => state.players.find((player) => player.id === playerId)?.name)
      .filter(Boolean);
    const useSummary = stage === RESTART_CARD_STAGE
      ? restartNames.map((name) => `${name}已重开`)
      : uses.map((use) => `${use.playerName}使用${use.itemName}`);
    const completed = Boolean(state.gameItems?.viewerCompleted);
    const completeLabel = viewerUses.length ? "完成卡牌使用" : "不使用卡牌";
    body = `
      ${renderSetupLines([
        { label: "当前阶段", value: stage === RESTART_CARD_STAGE ? "重开卡" : "其他卡牌" },
        { label: "倒计时", value: setupCountdownTag(state.gameItems?.deadlineAt, " 后自动完成") },
        { label: "卡牌选择", value: `${completedIds.length}/${state.players.length}` }
      ])}
      ${useSummary.length ? `<div class="game-item-use-summary">${useSummary.map((text) => `<span>${escapeHtml(text)}</span>`).join("")}</div>` : `<div class="meta">尚无玩家使用本阶段卡牌</div>`}
      <div class="row">
        ${!isSpectating() && !completed ? renderGameItemControl() : ""}
        ${!isSpectating() && !completed ? `<button type="button" class="secondary" data-action="complete-item-stage">${escapeHtml(completeLabel)}</button>` : ""}
        ${!isSpectating() && completed ? `<span class="tag good">你已完成卡牌选择</span>` : ""}
        ${isSpectating() ? `<span class="tag">观战中</span>` : ""}
      </div>
    `;
  }

  if (stage === SHEN_BIESAN_SKILL_STAGE) {
    const biesan = state.boardHeroSkills?.shenBiesan || {};
    const eligibleIds = biesan.eligiblePlayerIds || [];
    const completedIds = biesan.completedPlayerIds || [];
    const applicantNames = (biesan.applicantPlayerIds || [])
      .map((playerId) => state.players.find((player) => player.id === playerId)?.name)
      .filter(Boolean);
    body = `
      ${renderSetupLines([
        { label: "当前阶段", value: "神 · 瘪三 · 偷梁换柱" },
        { label: "倒计时", value: setupCountdownTag(biesan.deadlineAt, " 后自动放弃") },
        { label: "技能选择", value: `${completedIds.length}/${eligibleIds.length}` }
      ])}
      <div class="meta">多名神 · 瘪三可同时申请；全部完成后由服务端随机选 1 人成功。所有人免费申请，技能结算完成后才进入其他卡牌阶段。</div>
      ${applicantNames.length ? `<div class="game-item-use-summary"><span>${escapeHtml(applicantNames.join("、"))} 已申请偷梁换柱</span></div>` : ""}
      <div class="row">
        ${!isSpectating() && biesan.canChoose ? `<button type="button" data-action="shen-biesan-activate">免费申请偷梁换柱</button><button type="button" class="secondary" data-action="shen-biesan-pass">不发动偷梁换柱</button>` : ""}
        ${!isSpectating() && biesan.viewerCompleted ? `<span class="tag good">你已完成偷梁换柱选择</span>` : ""}
        ${isSpectating() || !biesan.viewerEligible ? `<span class="tag">等待符合条件的玩家完成选择</span>` : ""}
      </div>
    `;
  }

  if (stage === JIE_RANCHEN_SKILL_STAGE) {
    const skill = state.boardHeroSkills?.jieRanchen || {};
    const rolesAvailable = (skill.availableRoles || []).length > 0;
    body = `
      ${renderSetupLines([
        { label: "当前阶段", value: "界 · 然陈 · 奇货可居" },
        { label: "倒计时", value: setupCountdownTag(skill.deadlineAt, " 后自动放弃") },
        { label: "完成进度", value: `${escapeHtml((skill.completedPlayerIds || []).length)} / ${escapeHtml((skill.eligiblePlayerIds || []).length)}` },
        skill.viewerEligible ? { label: "获胜倍率", value: `${escapeHtml(skill.winMultiplier || 0)} 倍投资额` } : null
      ])}
      <div class="meta">可投资 100、200 或 300 钻石，服务端随机公开锁定狗腿或闲家身份，本人跳过叫庄。获胜按投资额获得额外钻石；名额已满时不能发动。</div>
      <div class="row">
        ${!isSpectating() && skill.canChoose && rolesAvailable ? (skill.investmentOptions || []).map((amount) => `<button type="button" data-action="jie-ranchen-invest" data-investment="${escapeHtml(amount)}">投资 ${escapeHtml(amount)} 钻</button>`).join("") : ""}
        ${!isSpectating() && skill.canChoose ? `<button type="button" class="secondary" data-action="jie-ranchen-pass">不投资</button>` : ""}
        ${!isSpectating() && skill.viewerCompleted ? `<span class="tag good">你已完成选择</span>` : ""}
        ${isSpectating() || !skill.viewerEligible ? `<span class="tag">等待界 · 然陈玩家选择</span>` : ""}
        ${skill.canChoose && !rolesAvailable ? `<span class="tag">身份名额已满</span>` : ""}
      </div>
    `;
  }

  if (stage === "bidding") {
    const turnText = setup.bid
      ? `轮到 ${setup.biddingTurnPlayerName} 抢主或过`
      : `任意玩家可先亮 ${currentBidRankName()} 叫主`;
    body = `
      ${renderSetupLines([
        { label: "当前叫主", value: escapeHtml(bidText(setup.bid)) },
        { label: "当前动作", value: escapeHtml(turnText) },
        currentTrumpItem
      ])}
      <div class="row">
        ${viewerCanBid() ? `<button type="button" data-action="open-bid-dialog" ${actionPassInFlight ? "disabled" : ""}>${setup.bid ? `选择${escapeHtml(currentBidRankName())}抢主` : `选择${escapeHtml(currentBidRankName())}叫主`}</button>` : ""}
        ${viewerCanPassBid() ? `<button type="button" class="secondary" data-action="bid-pass" ${actionPassInFlight ? "disabled" : ""}>${actionPassInFlight ? "提交中…" : "过"}</button>` : ""}
        ${!isSpectating() && state.viewer.host && !setup.bid ? `<button type="button" class="secondary" data-action="random-bid">无人叫主，随机指定</button>` : ""}
      </div>
    `;
  }

  if (stage === "score-bidding") {
    const scoreBidState = setup.scoreBid || {};
    const idleTarget = scoreBidState.currentScore
      ? (state.players.length * 100 - scoreBidState.currentScore)
      : (state.players.length * 100 - (scoreBidState.minimum || 0));
    body = `
      ${renderSetupLines([
        { label: "当前叫分", value: escapeHtml(scoreBidText(scoreBidState)) },
        { label: "闲家线", value: `${escapeHtml(idleTarget)} 分` },
        scoreBidState.deadlineAt ? { label: "倒计时", value: setupCountdownTag(scoreBidState.deadlineAt) } : null
      ])}
      <div class="row">${scoreBidActionButtons()}</div>
    `;
  }

  if (stage === "yokoyama-skill") {
    const skill = state.boardHeroSkills?.yokoyama || {};
    const candidateNames = (skill.viewerCandidatePlayerIds || []).map((playerId) => (
      state.players.find((player) => player.id === playerId)?.name || "玩家"
    ));
    const completedCount = (skill.completedPlayerIds || []).length;
    const eligibleCount = (skill.eligiblePlayerIds || []).length;
    body = `
      ${renderSetupLines([
        { label: "当前阶段", value: "横山由依 · 斗转星移" },
        { label: "完成进度", value: `${escapeHtml(completedCount)} / ${escapeHtml(eligibleCount)}` },
        { label: "倒计时", value: setupCountdownTag(skill.deadlineAt, " 后自动锁定") },
        skill.viewerEligible ? { label: "我的次数", value: `${escapeHtml(skill.usedCount || 0)} / ${escapeHtml(skill.maxUses || 1)}（剩余 ${escapeHtml(skill.remainingUses || 0)} 次）` } : null
      ])}
      ${candidateNames.length ? `<div class="meta"><strong>我的候选：</strong>${candidateNames.map(escapeHtml).join(" → ")}</div>` : ""}
      <div class="meta">每名由依各自生成并锁定一套候选座位；全部完成后，服务端在提交候选的由依玩家中等概率抽取一人，并只应用其最后一套候选。星级只增加个人重抽次数，不提高被抽中概率。</div>
      <div class="row">
        ${!isSpectating() && skill.canActivate ? `<button type="button" data-action="yokoyama-activate">${candidateNames.length ? "免费重抽候选座位" : "免费生成候选座位"}</button>` : ""}
        ${!isSpectating() && skill.canFinish ? `<button type="button" class="secondary" data-action="yokoyama-pass">${candidateNames.length ? "锁定候选" : "不发动"}</button>` : ""}
        ${skill.viewerCompleted ? `<span class="tag">${candidateNames.length ? "候选已锁定" : "已放弃发动"}</span>` : ""}
        ${!skill.viewerEligible ? `<span class="tag">等待由依玩家完成选择</span>` : ""}
      </div>
    `;
  }

  if (stage === "trump-selecting") {
    body = `
      ${renderSetupLines([
        { label: "庄家", value: escapeHtml(setup.bankerName) },
        { label: "最终叫分", value: `${escapeHtml(setup.scoreBid?.currentScore || 0)} 分` }
      ])}
      <div class="row">${trumpSuitActionButtons()}</div>
    `;
  }

  if (stage === "burying") {
    body = `
      ${renderSetupLines([
        { label: "庄家", value: escapeHtml(setup.bankerName) },
        { label: "贴底", value: `选择 ${escapeHtml(state.kittySize)} 张` },
        currentTrumpItem
      ])}
    `;
  }

  if (stage === "shen-haohao-skill") {
    const skill = state.boardHeroSkills?.shenHaohao || {};
    const activationText = "免费发动";
    body = `
      ${renderSetupLines([
        { label: "当前阶段", value: "神 · 浩浩 · 丹书铁券" },
        { label: "倒计时", value: setupCountdownTag(skill.deadlineAt, " 后自动放弃") },
      ])}
      <div class="meta">发动后，本局按结算时的最终阵营回看整局拖五；只有你本人拖到最终队友的红五/方五不计入积分和统计。未被拖五友方的钻石属于独立被动，无需发动也会结算。</div>
      <div class="row">
        ${!isSpectating() && skill.canChoose ? `<button type="button" data-action="shen-haohao-activate">${activationText}</button><button type="button" class="secondary" data-action="shen-haohao-pass">不发动</button>` : ""}
        ${!isSpectating() && skill.viewerCompleted ? `<span class="tag good">你已完成选择</span>` : ""}
        ${isSpectating() || (!skill.viewerEligible && !skill.viewerCompleted) ? `<span class="tag">等待神 · 浩浩玩家选择</span>` : ""}
      </div>
    `;
  }

  if (stage === "frying") {
    const fry = setup.fry || {};
    const deadline = fry.deadlineAt || "";
    const passLabel = actionPassInFlight ? "提交中…" : (setupCountdownText(deadline, "）", "不炒（") || "不炒");
    const passCountdownAttrs = actionPassInFlight ? "" : setupCountdownAttributes(deadline, "）", "不炒（");
    body = `
      ${renderSetupLines([
        { label: "控底", value: escapeHtml(fry.lastFryerName || setup.bankerName) },
        { label: "门槛", value: escapeHtml(bidText(fry.lastBid)) },
        { label: "顺序", value: fry.direction === -1 ? "↶ 已逆转" : "正常顺序" },
        { label: "当前", value: `轮到 ${escapeHtml(fry.currentPlayerName)} ${setupCountdownTag(deadline, " 后自动不炒")}` },
        currentTrumpItem
      ])}
      <div class="row">
        ${viewerCanFry() ? `<button type="button" data-action="open-fry-dialog" ${actionPassInFlight ? "disabled" : ""}>选择${escapeHtml(currentBidRankName())}炒底</button>` : ""}
        ${viewerCanFry() ? `<button type="button" class="secondary" data-action="fry-pass" ${actionPassInFlight ? "disabled" : ""} ${passCountdownAttrs}>${escapeHtml(passLabel)}</button>` : ""}
      </div>
    `;
  }

  if (stage === "fry-burying") {
    const fry = setup.fry || {};
    body = `
      ${renderSetupLines([
        { label: "炒底玩家", value: escapeHtml(fry.currentPlayerName) },
        { label: "贴底", value: `选择 ${escapeHtml(state.kittySize)} 张` },
        currentTrumpItem
      ])}
    `;
  }

  if (stage === "dogleg") {
    body = `
      ${renderSetupLines([
        { label: "庄家", value: escapeHtml(setup.bankerName) },
        { label: "主牌", value: escapeHtml(setup.currentTrumpSuitName || setup.trumpSuitName) },
        { label: "狗腿", value: `${escapeHtml(setup.doglegNeeded)} 个` }
      ])}
      <div class="meta">${setup.lafang?.canChooseAnyCard ? "庄志凌云已解锁：可从自己手牌任选1张狗腿牌，包含王、2、红方五等比牌。" : "庄家需要选择1张非比牌作为狗腿牌。"}打牌中最先打出该牌的其他玩家成为狗腿。</div>
    `;
  }

  return `
    <div class="setup-center-content">
      ${renderColorfulFryOrderBanner()}
      ${body}
    </div>
  `;
}

function actionDialogKey() {
  if (viewerCanBid()) {
    const bid = state.setup?.bid;
    return `bid:${state.roomId}:${bid?.count || 0}:${bid?.suit || "none"}:${state.setup?.biddingTurnPlayerId || "open"}`;
  }
  if (viewerCanFry()) {
    const bid = state.setup?.fry?.lastBid;
    return `fry:${state.roomId}:${state.setup?.fry?.currentPlayerId || "none"}:${bid?.count || 0}:${bid?.suit || "none"}`;
  }
  return "";
}

function maybeAutoOpenActionDialog() {
  const key = actionDialogKey();
  if (!key) {
    if (activeDialog === "bid" || activeDialog === "fry") activeDialog = null;
    dismissedActionDialogKey = null;
    return;
  }
  if (actionDialogTemporarilyBlocked) {
    if (activeDialog === "bid" || activeDialog === "fry") activeDialog = null;
    return;
  }
  if (activeDialog) return;
  if (dismissedActionDialogKey === key) return;
  activeDialog = key.startsWith("bid:") ? "bid" : "fry";
}

function temporarilyDismissActionDialog(delay = 900) {
  if (actionDialogResumeTimer) window.clearTimeout(actionDialogResumeTimer);
  const key = actionDialogKey();
  activeDialog = null;
  dismissedActionDialogKey = key || null;
  actionDialogTemporarilyBlocked = true;
  actionDialogResumeTimer = window.setTimeout(() => {
    actionDialogResumeTimer = null;
    actionDialogTemporarilyBlocked = false;
    if (dismissedActionDialogKey === actionDialogKey()) dismissedActionDialogKey = null;
    render();
  }, delay);
}

function renderActiveDialog() {
  if (activeDialog === "hand-more" && state.stage === "finished") activeDialog = null;
  if (activeDialog === "jiangwen-transfer" && !state.boardHeroSkills?.shenJiangwen?.canActivate) activeDialog = null;
  if (activeDialog === "items" && (!state.gameItems?.canUse || isSpectating())) activeDialog = null;
  if (activeDialog === "battle-hero") {
    const preview = renderBattleHeroPreview();
    if (preview) return preview;
    activeDialog = null;
    battleHeroPreviewPlayerId = "";
  }
  if (activeDialog === "hand-more" && !isSpectating()) return renderHandMoreDialog();
  if (activeDialog === "bid" && viewerCanBid()) return renderBidFryDialog("bid");
  if (activeDialog === "fry" && viewerCanFry()) return renderBidFryDialog("fry");
  if (activeDialog === "room-action-confirm" && pendingRoomAction) return renderRoomActionConfirmDialog();
  if (activeDialog === "items" && state.gameItems?.canUse && !isSpectating()) return renderGameItemsDialog();
  if (activeDialog === "jiangwen-transfer" && !isSpectating()) return renderJiangwenTransferDialog();
  if (activeDialog === "taunts" && state.stage === "playing" && !isSpectating()) return renderTauntDialog();
  if (activeDialog === "kitty" && state.canViewKitty) return renderKittyDialog();
  if (activeDialog === "history") return renderHistoryDialog();
  if (activeDialog === "players") return renderPlayersDialog();
  if (activeDialog === "events") return renderHistoryDialog();
  if (activeDialog === "spectators") return renderSpectatorsDialog();
  if (activeDialog === "result" && state.stage === "finished" && !viewerEnteredNextRound()) return renderResultPanel();
  return "";
}

function renderRoomActionConfirmDialog() {
  const resetting = pendingRoomAction === "reset";
  const title = resetting ? "确认重开房间？" : "确认解散房间？";
  const description = resetting
    ? "当前牌局会立即作废，本局已使用的对局道具和实际扣除的英雄技能钻石会返还；PVE 已消耗的体力不返还。所有玩家回到房间等待状态。"
    : "房间会立即解散，所有玩家和观战者都会离开，之后无法返回本房间。";
  return `
    <div class="modal-backdrop">
      <section class="modal-card room-action-confirm-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="stack">
          <div>
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(description)}</p>
          </div>
          <div class="row room-action-confirm-buttons">
            <button type="button" class="secondary" data-action="close-dialog">取消</button>
            <button type="button" class="danger" data-action="confirm-room-action">${resetting ? "确认重开" : "确认解散"}</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderGameItemsDialog() {
  const stageType = state.gameItems?.stageType;
  const itemMatchesStage = (item) => stageType === RESTART_CARD_STAGE
    ? item.assetKey === "restart-card"
    : item.assetKey !== "restart-card";
  const catalog = (shopState?.products || []).filter((product) =>
    product.productType === "consumable_item"
    && (product.isListed || Number(shopState?.inventory?.[product.assetKey]?.available || 0) > 0)
    && itemMatchesStage(product)
  );
  const fallbackItems = CONSUMABLE_ITEM_FALLBACKS.filter(itemMatchesStage);
  const items = catalog.length ? catalog : fallbackItems;
  const uses = state.gameItems?.uses || [];
  const viewerId = state.viewer?.id;
  return `
    <div class="modal-backdrop">
      <section class="modal-card game-items-modal" role="dialog" aria-modal="true" aria-label="使用对局道具">
        <div class="section-head">
          <div><h2>${stageType === RESTART_CARD_STAGE ? "重开卡阶段" : "其他卡牌阶段"}</h2><div class="meta">${state.gameItems?.freeUse ? "本局为测试机器人局，使用后不消耗卡片；" : ""}每位玩家每局每种卡牌限用一次，可使用多种。</div></div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        ${colorfulFryOrderText() ? `<div class="colorful-order">缤纷卡顺序（大 → 小）：<strong>${escapeHtml(colorfulFryOrderText())}</strong></div>` : ""}
        <div class="game-items-list">
          ${items.map((item) => {
            const count = Number(shopState?.inventory?.[item.assetKey]?.available || 0);
            const usedByViewer = uses.some((use) => use.playerId === viewerId && use.itemId === item.assetKey);
            const restartUsed = item.assetKey === "restart-card" && (state.gameItems?.restartUsedPlayerIds || []).includes(viewerId);
            const disabled = !count || usedByViewer || restartUsed || state.gameItems?.viewerCompleted || Boolean(itemUseInFlight);
            return `
              <article class="game-item-row">
                ${shopProductPreview({ ...item, productType: "consumable_item" })}
                <div><strong>${escapeHtml(item.name)}</strong><p>${escapeHtml(item.description)}</p><span class="tag">${state.gameItems?.freeUse ? "AI 局免费使用 · " : ""}背包 ${count}</span></div>
                <button type="button" data-action="use-game-item" data-item-id="${escapeHtml(item.assetKey)}" ${disabled ? "disabled" : ""}>${itemUseInFlight === item.assetKey ? "使用中…" : usedByViewer || restartUsed ? "本局已用" : count ? "使用" : "暂无"}</button>
              </article>
            `;
          }).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderTauntDialog() {
  const presets = state.tauntPresets || [];
  return `
    <div class="modal-backdrop">
      <section class="modal-card taunt-modal" role="dialog" aria-modal="true" aria-label="发送嘲讽">
        <div class="section-head">
          <div>
            <h2>发送嘲讽</h2>
            <div class="meta">发送后会在你的头像上显示几秒，牌桌内所有人都能看到。</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        <div class="taunt-preset-list">
          ${presets.map((preset) => `
            <button
              type="button"
              class="secondary taunt-preset"
              data-action="send-taunt"
              data-preset-id="${escapeHtml(preset.id)}"
              ${tauntInFlight ? "disabled" : ""}
            >${escapeHtml(preset.text)}</button>
          `).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderSpectatorIndicator() {
  const spectators = state.spectators || [];
  if (!spectators.length) return "";
  return `
    <button type="button" class="spectator-indicator" data-action="open-spectators" title="查看观战玩家" aria-label="${spectators.length} 人正在观战">
      <span class="spectator-eye" aria-hidden="true"></span>
      <span class="spectator-count">${spectators.length}</span>
    </button>
  `;
}

function renderSpectatorsDialog() {
  const spectators = state.spectators || [];
  return `
    <div class="modal-backdrop">
      <section class="modal-card spectators-modal" role="dialog" aria-modal="true" aria-label="观战玩家">
        <div class="section-head">
          <div>
            <h2>观战玩家</h2>
            <div class="meta">${spectators.length} 人正在观看本局</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        <div class="spectator-list">
          ${spectators.length ? spectators.map((spectator) => `
            <div class="spectator-list-item">
              ${avatarHtml(spectator.name || "路人", spectator.avatarUrl || "", "normal", spectator.avatarFrame || "")}
              <div>
                <strong>${escapeHtml(spectator.name || "路人")}</strong>
                <span>正在观看 ${escapeHtml(spectator.targetPlayerName || "玩家")}</span>
              </div>
            </div>
          `).join("") : `<div class="empty">当前没有人观战</div>`}
        </div>
      </section>
    </div>
  `;
}

function renderLobbyPlayersPanel() {
  const canArrange = !isSpectating() && state.viewer?.host && state.stage === "lobby";
  const fixedTeams = state.playMode === "team";
  if (fixedTeams) {
    const teamLabel = (team) => state.gameMode === "pve"
      ? (team === "a" ? "玩家队" : "电脑队")
      : (team === "a" ? "红队" : "蓝队");
    return `
      <section class="panel">
        <div class="section-head">
          <div><h2>战队</h2><div class="meta">队伍身份公开；开局后系统自动穿插排座</div></div>
          <span class="tag">${state.players.length}/${state.maxPlayers}</span>
        </div>
        ${canArrange ? renderTeamLobbyControls() : ""}
        <div class="team-lobby-grid">
          ${["a", "b"].map((team) => `
            <div class="team-lobby-column team-${team}">
              <header><strong>${teamLabel(team)}</strong><span>${state.players.filter((player) => player.squad === team).length} 人</span></header>
              <div class="players lobby-players">${state.players.filter((player) => player.squad === team).map(renderPlayer).join("") || `<div class="empty">等待玩家加入</div>`}</div>
            </div>
          `).join("")}
        </div>
      </section>
    `;
  }
  return `
    <section class="panel">
      <div class="section-head">
        <h2>玩家</h2>
        <div class="row lobby-player-tools"><span class="tag">${state.players.length}/${state.maxPlayers}</span>
          ${canArrange && state.playMode === "brawl" ? `<button type="button" class="secondary compact-button" data-action="random-seats" ${state.players.length < 2 ? "disabled" : ""}>随机座位</button>` : ""}
        </div>
      </div>
      <div class="players lobby-players">
        ${state.players.map(renderPlayer).join("")}
      </div>
    </section>
  `;
}

function renderPlayersDialog() {
  return `
    <div class="modal-backdrop">
      <section class="modal-card players-modal" role="dialog" aria-modal="true" aria-label="玩家">
        <div class="section-head">
          <div>
            <h2>玩家</h2>
            <div class="meta">${state.players.length}/${state.maxPlayers} 人</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        <div class="players">
          ${state.players.map(renderPlayer).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderEventsDialog() {
  return `
    <div class="modal-backdrop">
      <section class="modal-card events-modal" role="dialog" aria-modal="true" aria-label="房间日志">
        <div class="section-head">
          <div>
            <h2>房间日志</h2>
            <div class="meta">本局完整记录 · ${state.events.length} 条，下一局开始时清空</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        <div class="events">
          ${state.events.length ? state.events.map(renderEvent).join("") : `<div class="empty">暂无记录</div>`}
        </div>
      </section>
    </div>
  `;
}

function signedScore(valueText, value) {
  const numeric = Number(value);
  const text = valueText ?? String(value ?? 0);
  if (numeric > 0) return `+${text}`;
  return text;
}

function resultScoreStatus(value) {
  const numeric = Number(value);
  if (numeric > 0) return { className: "winner", label: "积分加" };
  if (numeric < 0) return { className: "loser", label: "积分扣" };
  return { className: "neutral", label: "积分平" };
}

function renderEvaluationTags(tags) {
  if (!Array.isArray(tags) || !tags.length) return "";
  return `
    <span class="result-evaluations">
      ${tags.map((tag) => `
        <span
          class="result-evaluation result-evaluation-${escapeHtml(tag.code || "default")}"
          title="${escapeHtml(tag.title || tag.label || "本局评价")}"
          aria-label="${escapeHtml(tag.title || tag.label || "本局评价")}"
        >${escapeHtml(tag.label || "评")}</span>
      `).join("")}
    </span>
  `;
}

function diamondRewardTitle(reward) {
  if (!reward) return "";
  const parts = [`基础 ${reward.baseAmount || 0}`];
  if (reward.winBonus) parts.push(`胜利 +${reward.winBonus}`);
  if (reward.titleBonus) {
    const titles = (reward.titleRewards || []).map((item) => `${item.label} +${item.amount}`).join("、");
    const capped = Number(reward.titleBonusBeforeCap) > Number(reward.titleBonus)
      ? `，原合计 ${reward.titleBonusBeforeCap}，封顶 ${reward.titleBonus}`
      : "";
    parts.push(`称号 +${reward.titleBonus}${titles ? `（${titles}${capped}）` : ""}`);
  }
  if (reward.heroSkillReward) {
    const skill = reward.heroSkillReward;
    parts.push(`${skill.hero?.name || "英雄"}·${skill.skillName || "技能"} +${skill.amount || 0}（${skill.detail || "未触发"}）`);
  }
  if (reward.judgmentBonus) parts.push(`战犯审判 +${reward.judgmentBonus}（含审判成立与投票奖励）`);
  return parts.join("，");
}

function renderDiamondReward(reward) {
  if (!reward) return `<span class="result-diamond muted">💎 —</span>`;
  const title = diamondRewardTitle(reward);
  if (reward.status === "ineligible") {
    const ineligibleTitle = reward.reason === "spectator"
      ? "观战身份不参与本局钻石结算"
      : reward.reason === "robot"
        ? "电脑不参与钻石结算"
        : reward.reason === "insufficient-energy"
          ? "开局时体力不足，本局不发钻石且不计每日任务和 PVE 成就"
          : reward.reason === "energy-unavailable"
            ? "开局时体力服务不可用，本局不发钻石且不计每日任务和 PVE 成就"
        : "当前牌局或账号不符合钻石奖励条件";
    return `<span class="result-diamond muted" title="${escapeHtml(ineligibleTitle)}">💎 不发放</span>`;
  }
  if (reward.winRequired && !reward.won) {
    return `<span class="result-diamond muted" title="PVE 仅在真人队获胜时发放钻石">💎 未获胜不发放</span>`;
  }
  if (reward.status === "awarded") {
    return `<span class="result-diamond awarded" title="${escapeHtml(title)}">💎 +${escapeHtml(reward.awardedAmount ?? reward.totalAmount ?? 0)}</span>`;
  }
  if (reward.status === "pending") {
    return `<span class="result-diamond pending" title="${escapeHtml(title)}">💎 +${escapeHtml(reward.totalAmount || 0)} 处理中</span>`;
  }
  return `<span class="result-diamond muted" title="钻石奖励暂未入账">💎 未入账</span>`;
}

function renderViewerDiamondSummary(result) {
  if (isSpectating()) {
    return `<div class="diamond-reward-summary muted"><strong>观战不获得钻石</strong><span>观战用户只查看牌局，不参与本局奖励结算。</span></div>`;
  }
  const player = result?.playerResults?.find((item) => item.playerId === state?.viewer?.id);
  const reward = player?.diamondReward;
  if (!reward) return "";
  if (reward.status === "ineligible") {
    return reward.reason === "spectator"
      ? `<div class="diamond-reward-summary muted"><strong>观战不获得钻石</strong><span>观战用户只查看牌局，不参与本局奖励结算。</span></div>`
      : reward.reason === "robot"
        ? `<div class="diamond-reward-summary muted"><strong>电脑不获得钻石</strong><span>PVE 仅向符合条件的真人玩家发放奖励。</span></div>`
        : reward.reason === "insufficient-energy" || reward.reason === "energy-unavailable"
          ? `<div class="diamond-reward-summary muted"><strong>体力不足，本局不发钻石</strong><span>本局仍可正常完成，但不获得钻石、也不计入每日任务和 PVE 成就。</span></div>`
        : `<div class="diamond-reward-summary muted"><strong>本局不发钻石</strong><span>当前牌局或账号不符合钻石奖励条件。</span></div>`;
  }
  if (reward.winRequired && !reward.won) {
    return `<div class="diamond-reward-summary muted"><strong>PVE 未获胜，本局不发钻石</strong><span>PVE 仅在真人队获胜时发放，获胜收益为同等 PVP 奖励的 50%。</span></div>`;
  }
  const amount = reward.status === "awarded"
    ? reward.awardedAmount ?? reward.totalAmount ?? 0
    : reward.totalAmount || 0;
  const stateText = reward.status === "awarded"
    ? `已入账，当前余额 ${escapeHtml(reward.balanceAfter ?? diamondWallet?.balance ?? "—")}`
    : "正在写入钱包";
  return `
    <div class="diamond-reward-summary ${reward.status === "awarded" ? "awarded" : "pending"}">
      <strong>💎 本局 ${reward.status === "awarded" ? "获得" : "预计获得"} +${escapeHtml(amount)}</strong>
      <span>${escapeHtml(diamondRewardTitle(reward))} · ${stateText}</span>
      ${reward.heroSkillReward ? `<span class="hero-skill-settlement"><b>${escapeHtml(reward.heroSkillReward.hero?.name || "英雄")} · ${escapeHtml(reward.heroSkillReward.skillName || "技能")}</b>：${escapeHtml(reward.heroSkillReward.detail || "未触发")}；技能额外 +${escapeHtml(reward.heroSkillReward.amount || 0)} 💎</span>` : ""}
    </div>
  `;
}

function renderJudgmentPanel() {
  const judgment = state?.judgment;
  if (!judgment?.trials?.length) return '';
  const voteLabels = { support: '支持', oppose: '反对', abstain: '弃权' };
  return `<section class="judgment-panel panel" aria-label="战犯审判">
    <div class="section-head"><div><h3>⚖ 战犯审判</h3><p>${judgment.complete ? '审判已结束，以下为本局最终结果。' : '投票限时30秒，超时未投票视为弃权。全部审判结束后确认最终积分与钻石。'}</p></div></div>
    <div class="judgment-trials">${judgment.trials.map(trial => `<article class="judgment-trial" data-trial-id="${escapeHtml(trial.id)}">
      <header><strong>${escapeHtml(trial.ownerName)}${trial.targetName ? ` 审判 ${escapeHtml(trial.targetName)}` : ' · 神鹦鹉'}</strong>
      ${['choosing', 'voting'].includes(trial.status) ? setupCountdownTag(trial.deadlineAt, '', trial.status === 'voting' ? '投票剩余 ' : '选择剩余 ') : ''}</header>
      <p>${trial.status === 'choosing' ? `选定后扣除${trial.entryFee}钻石；成立返还，不成立不返还。放弃或选择超时不扣费。` : trial.status === 'charging' ? `正在扣除${trial.entryFee}钻石发起费，请稍候。` : trial.status === 'voting' ? `需至少 ${trial.requiredSupport}/${trial.eligibleCount} 人支持，当前 ${trial.castCount} 人已提交；鹦鹉与被审判者不能投票。` : trial.status === 'skipped' ? '已放弃审判（含选择超时）。' : `审判${trial.passed ? '成立' : '不成立'} · 支持 ${trial.supportCount} / 反对 ${trial.opposeCount} / 弃权 ${trial.abstainCount}`}</p>
      ${trial.canChoose ? `<div class="judgment-actions">${judgment.participants.filter(player => player.id !== trial.ownerId).map(player => `<button type="button" class="secondary" data-action="judgment-target" data-trial-id="${escapeHtml(trial.id)}" data-target-player-id="${escapeHtml(player.id)}" ${judgmentInFlight ? 'disabled' : ''}>审判 ${escapeHtml(player.name)} · ${trial.entryFee}💎</button>`).join('')}<button type="button" class="secondary" data-action="judgment-pass" data-trial-id="${escapeHtml(trial.id)}" ${judgmentInFlight ? 'disabled' : ''}>放弃</button></div>` : ''}
      ${trial.canVote && !isSpectating() ? `<div class="judgment-actions">${Object.entries(voteLabels).map(([choice, label]) => `<button type="button" class="${choice === 'support' ? '' : 'secondary'}" data-action="judgment-vote" data-trial-id="${escapeHtml(trial.id)}" data-choice="${choice}" ${judgmentInFlight ? 'disabled' : ''}>${label}</button>`).join('')}</div>` : ''}
      ${trial.viewerVote ? `<span class="tag">你已选择${voteLabels[trial.viewerVote]}</span>` : ''}
      ${trial.status === 'completed' ? `<p class="judgment-outcome">${trial.passed ? `${escapeHtml(trial.ownerName)} 减免 ${trial.scoreReduction} 积分，额外获得 ${trial.successDiamonds} 钻石，并返还发起费 ${trial.entryFeePaid} 钻石。` : `审判不成立，发起费 ${trial.entryFeePaid} 钻石不返还；鹦鹉未获得减分及成立奖励。`}${trial.supportCount === trial.opposeCount ? ' 票数相同，无投票奖励。' : ` ${trial.supportCount > trial.opposeCount ? '支持' : '反对'}方投票者每人额外获得50钻石。`}</p>` : `<small>发起费${trial.entryFee}钻石，成立返还、不成立不返还。成立后：减免鹦鹉本局扣分的${Math.round(trial.reductionRate * 100)}%，额外获得${trial.successDiamonds}钻石；票数较多一方的投票者每人额外获得50钻石，平票无此奖励。</small>`}
    </article>`).join('')}</div>
  </section>`;
}

async function submitJudgmentAction(target, action) {
  if (!session || isSpectating() || judgmentInFlight) return;
  judgmentInFlight = true; render();
  try {
    await roomAction(`/api/rooms/${session.roomId}/judgment`, { method: 'POST', body: JSON.stringify({
      playerId: session.playerId, token: session.token, gameId: state.judgment?.gameId,
      trialId: target.dataset.trialId, action: action.slice('judgment-'.length),
      targetPlayerId: target.dataset.targetPlayerId, choice: target.dataset.choice
    }) });
  } catch (error) { setMessage(error.message || '审判操作失败', true); }
  finally { judgmentInFlight = false; ensureDiamondWallet(true); render(); }
}

function renderResultPanel() {
  const result = state.result;
  if (!result) return `
    <div class="modal-backdrop">
      <section class="modal-card result-modal" role="dialog" aria-modal="true" aria-label="总结看板">
        <div class="empty">本局已结束，暂无结算数据。</div>
      </section>
    </div>
  `;
  const spectating = isSpectating();
  return `
    <div class="modal-backdrop">
      <section class="modal-card result-modal stack" role="dialog" aria-modal="true" aria-label="总结看板">
        <div class="section-head">
          <div>
            <h2>总结看板</h2>
            <div class="meta">${escapeHtml(spectating ? "观战用户不参与下一局准备和钻石结算。" : "点击再来一局后，只有你自己进入准备页并自动准备，其他玩家仍可继续查看结算。")}</div>
          </div>
          <div class="row">
            ${spectating
              ? `<button type="button" class="secondary" data-action="leave-spectating">结束观战</button>`
              : `<button type="button" data-action="play-again">再来一局</button>
                 <button type="button" class="secondary" data-action="room-leave">退出房间</button>`}
            <button type="button" class="secondary compact-button" data-action="close-dialog">隐藏结算</button>
          </div>
        </div>
        ${renderJudgmentPanel()}
        <div class="tags">
          <span class="tag accent">${escapeHtml(result.gameModeName || (result.gameMode === "pve" ? "PVE" : "PVP"))} · ${escapeHtml(result.playModeName || (result.playMode === "team" ? "战队模式" : "乱斗模式"))}</span>
          <span class="tag accent">${result.winnerTeam ? `牌局胜方：${escapeHtml(result.winnerTeamName)}` : "牌局结果：平局"}</span>
          <span class="tag good">闲家 ${result.idleScore}/${result.threshold} 分</span>
          ${result.bankerBidScore ? `<span class="tag">叫分 ${escapeHtml(result.bankerBidScore)} / 总分 ${escapeHtml(result.totalGamePoints)}</span>` : ""}
          <span class="tag">${result.playMode === "team" ? "庄队积分" : "庄腿积分"}：${escapeHtml(result.bankerScoreModeName || "庄队均摊（旧规则）")}</span>
          <span class="tag">${state.trickHistory.length} 轮</span>
        </div>
        <div class="result-grid">
          <div>
            <div class="meta">庄家队</div>
            <strong>${escapeHtml(result.bankerTeamNames.join("、") || "无")}</strong>
          </div>
          <div>
            <div class="meta">闲家队</div>
            <strong>${escapeHtml(result.idleTeamNames.join("、") || "无")}</strong>
          </div>
          <div>
            <div class="meta">保底</div>
            <strong>${escapeHtml(result.bottomWinnerName)}（${escapeHtml(result.bottomWinnerTeamName)}）</strong>
            <span>${result.bottomPoints} 底分${result.bottomScoreAddedToIdle ? `，闲家加 ${result.bottomScoreAddedToIdle}` : ""}</span>
          </div>
          <div>
            <div class="meta">身份积分</div>
            <strong>闲家 ${signedScore(result.idleEachScoreText, result.idleEachScore)} / 庄家 ${signedScore(result.bankerScoreText, result.bankerScore ?? result.bankerEachScore)}</strong>
            ${(result.playerResults || []).some((player) => player.role === "狗腿") ? `<span>狗腿每人 ${signedScore(result.doglegEachScoreText, result.doglegEachScore ?? result.bankerEachScore)}</span>` : ""}
            ${(result.playerResults || []).some((player) => player.role === "庄家队友") ? `<span>腿每人 ${signedScore(result.teammateEachScoreText, result.teammateEachScore ?? result.bankerEachScore)}</span>` : ""}
          </div>
        </div>
        <div class="result-score-note">
          胜负按牌分、上下台阶、保底、拖五和甩牌调整后的原始积分判断；原始积分为 0 时记为平局，不计胜负。
          ${result.itemAdjustments?.length ? " 战神卡调整单独计算，并已计入下方个人最终积分。" : ""}
        </div>
        <div class="score-breakdown">
          <span class="tag">胜负 ${signedScore(null, result.baseScore)}</span>
          <span class="tag">上下台阶 ${signedScore(null, result.scoreStep)}</span>
          <span class="tag">保底 ${signedScore(null, result.bottomDelta)}</span>
          <span class="tag">拖五 ${signedScore(null, result.draggedDelta)}</span>
          <span class="tag">甩牌 ${signedScore(null, result.throwFailureDelta || 0)}</span>
          ${result.teammateFiveProtection?.active ? `<span class="tag good">丹书铁券：发动者免除拖队友五 红${escapeHtml(result.teammateFiveProtection.redFives || 0)} / 方${escapeHtml(result.teammateFiveProtection.diamondFives || 0)}</span>` : ""}
          ${result.bottomDraggedRedFives || result.bottomDraggedDiamondFives ? `<span class="tag accent">底牌拖主：红五 ${result.bottomDraggedRedFives}，方五 ${result.bottomDraggedDiamondFives}</span>` : ""}
        </div>
        ${renderViewerDiamondSummary(result)}
        <div class="result-bottom">
          <div class="section-head compact">
            <h3>底牌</h3>
            <span class="tag">${result.bottomCards?.length || 0} 张</span>
          </div>
          <div class="kitty-cards">
            ${(result.bottomCards || []).length ? sortCardsForPlay(result.bottomCards).map(renderStaticCard).join("") : `<div class="empty">无底牌记录</div>`}
          </div>
        </div>
        <div class="result-table">
          ${result.playerResults.map((player) => {
            const baseGameScore = Number(player.baseGameScore ?? player.gameScore ?? 0);
            const gameOutcome = baseGameScore > 0 ? "牌胜" : baseGameScore < 0 ? "牌负" : "牌平";
            const scoreStatus = resultScoreStatus(player.gameScore);
            const roomPlayer = state.players.find((item) => item.id === player.playerId);
            return `
            <div class="result-row ${scoreStatus.className}">
              <strong class="result-player-name">
                ${renderEquippedTitle(roomPlayer?.equippedTitle)}
                <span>${escapeHtml(player.name)}</span>
                ${renderEvaluationTags(player.evaluationTags)}
                <span class="result-outcome">${scoreStatus.label}</span>
              </strong>
              <span>${escapeHtml(displayRoleName(player.role || player.teamName))} · ${gameOutcome}</span>
              <span>牌分 ${player.trickScore}</span>
              <span>红五 ${player.draggedRedFives}</span>
              <span>方五 ${player.draggedDiamondFives}</span>
              <span>甩失 ${player.throwFailures || 0}</span>
              ${player.heroSkillReward ? `<span class="result-hero-skill" title="${escapeHtml(player.heroSkillReward.detail || "")}">${escapeHtml(player.heroSkillReward.hero?.name || "英雄")} +${escapeHtml(player.diamondReward?.heroBonus || 0)}💎</span>` : ""}
              ${player.judgmentReward?.amount ? `<span class="result-hero-skill">战犯审判 +${escapeHtml(player.judgmentReward.amount)}💎</span>` : ""}
              ${renderDiamondReward(player.diamondReward)}
              <span class="result-final-score">
                <b>${signedScore(player.gameScoreText, player.gameScore)}</b>
                ${Number(player.itemScoreDelta || 0) ? `<small>原始 ${signedScore(player.baseGameScoreText, player.baseGameScore)} · 道具 ${signedScore(player.itemScoreDeltaText, player.itemScoreDelta)}</small>` : ""}
                ${Number(player.heroScoreDelta || 0) ? `<small>英雄技能 ${signedScore(player.heroScoreDeltaText, player.heroScoreDelta)}</small>` : ""}
              </span>
            </div>
          `;
          }).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderBidFryDialog(type) {
  const isBid = type === "bid";
  const shenGeluSkill = state.boardHeroSkills?.shenGelu || {};
  const title = isBid ? (state.setup?.bid ? "抢主" : "叫主") : "炒底";
  const colorfulOrder = isBid ? "" : colorfulFryOrderText();
  const validation = validateBidLikeSelection(type);
  const currentBid = isBid ? state.setup?.bid : state.setup?.fry?.lastBid;
  const twoCards = sortCardsForGroup("rank", (state.hand || []).filter(isTwoCard));
  const passAction = isBid ? "bid-pass" : "fry-pass";
  const canPass = isBid ? viewerCanPassBid() : viewerCanFry();
  const fryDeadline = state.setup?.fry?.deadlineAt || "";
  const passLabel = isBid ? "过" : (setupCountdownText(fryDeadline, "）", "不炒（") || "不炒");
  const passCountdownAttrs = isBid ? "" : setupCountdownAttributes(fryDeadline, "）", "不炒（");
  const geluActivationText = "免费发动";
  return `
    <div class="modal-backdrop">
      <section class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="section-head">
          <div>
            <h2>${escapeHtml(title)}</h2>
            <div class="meta">当前门槛：${escapeHtml(bidText(currentBid))}</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        ${!isBid && state.setup?.lafang?.canEqualFry ? `<p class="meta">庄志凌云：可用与上一手同张数、同花色的比牌炒底。</p>` : ""}
        ${colorfulOrder ? `<div class="colorful-order">花色 ${escapeHtml(currentBidRankName())} 大小（大 → 小）：<strong>${escapeHtml(colorfulOrder)}</strong></div>` : ""}
        <div class="choice-panel">
          <div class="choice-title">
            <strong>我的 ${escapeHtml(currentBidRankName())}</strong>
            <span class="tag">${twoCards.length} 张</span>
          </div>
          ${twoCards.length ? renderTwoCardChoices(twoCards) : `<div class="empty">手里没有可用于${escapeHtml(title)}的 ${escapeHtml(currentBidRankName())}。</div>`}
        </div>
        <div class="dialog-actions">
          ${renderGameItemControl()}
          ${!isBid && shenGeluSkill.canActivate ? `<button type="button" data-action="shen-gelu-activate">英雄技能 · 釜底抽薪（${geluActivationText}）</button>` : ""}
          ${canPass ? `<button type="button" class="secondary" data-action="${passAction}" ${passCountdownAttrs}>${escapeHtml(passLabel)}</button>` : `<button type="button" class="secondary" data-action="close-dialog">过</button>`}
          <button type="button" data-action="${isBid ? "bid-selected" : "fry-selected"}" ${validation.ok ? "" : "disabled"}>${escapeHtml(title)}</button>
          ${!validation.ok && validation.reason ? `<span class="action-reason">${escapeHtml(validation.reason)}</span>` : ""}
        </div>
      </section>
    </div>
  `;
}

function renderTwoCardChoices(cards) {
  const groups = ["S", "H", "C", "D"].map((suit) => ({
    suit,
    label: { S: "黑桃", H: "红桃", C: "草花", D: "方块" }[suit],
    cards: cards.filter((card) => card.suit === suit),
    routeCount: (state.hand || []).filter((card) => card.type === "normal" && card.suit === suit).length
  })).filter((group) => group.cards.length);
  return `
    <div class="two-card-groups">
      ${groups.map((group) => `
        <div class="two-card-group">
          <div class="hand-group-title">
            <strong>${escapeHtml(group.label)}</strong>
            <span>该路 ${group.routeCount} 张</span>
          </div>
          <div class="choice-cards">
            ${group.cards.map((card, index) => `
              <button
                type="button"
                class="card choice-card ${card.color} ${cardSuitClass(card)} ${cardSkinClass(viewerCardSkin())} ${selectedCardIds.has(card.id) ? "selected" : ""}"
                style="--i:${index}"
                title="${escapeHtml(displayCardLabel(card))}"
                aria-pressed="${selectedCardIds.has(card.id) ? "true" : "false"}"
                data-action="toggle-card"
                data-card-id="${escapeHtml(card.id)}"
              >
                ${cardCorner(card)}
              </button>
            `).join("")}
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderStaticCard(card) {
  return `
    <div class="card static ${card.color} ${cardSuitClass(card)} ${cardSkinClass(viewerCardSkin())}" title="${escapeHtml(displayCardLabel(card))}">
      ${cardCorner(card)}
    </div>
  `;
}

function renderKittyDialog() {
  const cards = sortCardsForGroup("rank", state.kitty || []);
  return `
    <div class="modal-backdrop">
      <section class="modal-card" role="dialog" aria-modal="true" aria-label="查看底牌">
        <div class="section-head">
          <div>
            <h2>底牌</h2>
            <div class="meta">当前只有最后贴底的人可查看。</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-dialog">关闭</button>
        </div>
        ${cards.length ? `
          <div class="kitty-cards">
            ${cards.map(renderStaticCard).join("")}
          </div>
        ` : `<div class="empty">当前没有可查看的底牌。</div>`}
      </section>
    </div>
  `;
}

function renderPlayedFiveStats() {
  const counts = state.playedProtectedFives || {};
  const animate = Boolean(draggedFiveEffect?.animateUntil > Date.now());
  const redBump = animate && draggedFiveEffect.entries.some((entry) => entry.suit === "H");
  const diamondBump = animate && draggedFiveEffect.entries.some((entry) => entry.suit === "D");
  return `
    <div class="played-five-stats" title="只统计已打到桌面上的红五和方五">
      <span class="${redBump ? "five-stat-bump" : ""}">已出红五 <b>${counts.red || 0}</b></span>
      <span class="${diamondBump ? "five-stat-bump" : ""}">已出方五 <b>${counts.diamond || 0}</b></span>
    </div>
  `;
}

function idleTargetScore() {
  if (!state) return "";
  if (state.stage === "finished" && state.result) return Number(state.result.threshold) || 0;
  if (state.playMode === "team") {
    const equalTeams = Number(state.teamCounts?.a || 0) === Number(state.teamCounts?.b || 0);
    return Math.round(state.players.length * 100 * (equalTeams ? 0.4 : 0.5));
  }
  if (state.callMode === "score" && state.setup?.scoreBid?.currentScore) {
    return state.players.length * 100 - state.setup.scoreBid.currentScore;
  }
  if (state.players.length === 5) return 250;
  if (state.players.length === 6) return 360;
  if (state.players.length === 7) return 350;
  return Math.round(state.players.length * 100 * 0.5);
}

function currentIdleScore() {
  if (!state) return 0;
  if (state.stage === "finished" && state.result) return Number(state.result.idleScore) || 0;
  return (state.players || [])
    .filter((player) => player.role === "闲家")
    .reduce((total, player) => total + (Number(player.score) || 0), 0);
}

function renderGameInfoTags() {
  const setup = state.setup || {};
  const tags = [];
  if (setup.currentTrumpSuitName || setup.trumpSuitName) tags.push(`<span class="tag good">主牌 ${escapeHtml(setup.currentTrumpSuitName || setup.trumpSuitName)}</span>`);
  tags.push(`<span class="tag idle-score-tag">闲家 <strong>${escapeHtml(currentIdleScore())}</strong> / ${escapeHtml(idleTargetScore())} 分</span>`);
  return tags.join("");
}

function renderDoglegTableTag() {
  if (state.playMode === "team") {
    return `<span class="tag table-dogleg-tag fixed-team" title="本局队伍身份从开局起全部公开">战队公开 <i>${state.teamCounts?.a || 0}v${state.teamCounts?.b || 0}</i></span>`;
  }
  const setup = state.setup || {};
  const names = setup.doglegPlayerNames || [];
  const configuredCount = Number(setup.doglegNeeded) || 0;
  const needed = setup.doglegMode === "random-order"
    ? Number(setup.doglegTargetCount) || configuredCount
    : configuredCount;
  const activeIdentityStage = state.stage === "playing" || state.stage === "finished";
  const preparationTag = (modeName, modeClass = "") => `
    <span class="tag table-dogleg-tag ${escapeHtml(modeClass)}" title="本局设置：${escapeHtml(modeName)}，狗腿数 ${needed} 个">
      ${escapeHtml(modeName)} <i>狗腿数 ${needed}</i>
    </span>
  `;
  if (setup.doglegMode === "dynamic") {
    if (!needed || !activeIdentityStage) return preparationTag("动态狗腿", "dynamic");
    const revealText = names.length ? `当前狗腿：${names.join("、")}` : "尚无玩家获得狗腿标记";
    return `
      <span class="tag table-dogleg-tag dynamic" title="${escapeHtml(revealText)}">
        动态狗腿 <i>${names.length}/${needed}</i>
      </span>
    `;
  }
  if (setup.doglegMode === "hidden") {
    if (!needed || !activeIdentityStage) return preparationTag("暗狗腿", "hidden");
    const revealText = names.length ? `已公开：${names.join("、")}` : "暗狗腿身份尚未公开";
    return `
      <span class="tag table-dogleg-tag hidden" title="${escapeHtml(revealText)}">
        暗狗腿 <i>${names.length}/${needed}</i>
      </span>
    `;
  }
  if (setup.doglegMode === "random-order") {
    const card = setup.personalDoglegCard || setup.doglegCard;
    if (!card || !activeIdentityStage) return preparationTag("顺位狗腿", "random-order");
    const targetPositions = setup.doglegTargetPositions || [];
    const positions = targetPositions.map((position) => `第${position}次`).join("、") || "无";
    const compactPositions = targetPositions.join("、") || "无";
    const sequence = Number(setup.doglegHitSequence) || 0;
    const doglegNames = names.length ? names.join("、") : "尚未出现";
    const compactDoglegNames = names.length ? names.join("、") : "无";
    const revealText = `生效顺位：${positions}；当前已计 ${sequence} 次；狗腿：${doglegNames}`;
    return `
      <span class="tag table-dogleg-tag random-order" title="${escapeHtml(revealText)}">
        <span>顺位狗腿 <strong class="${escapeHtml(card.color || suitColor(card.suit))}">${escapeHtml(doglegCardText(card))}</strong></span>
        <span>狗腿数 ${needed}</span>
        <span>顺位 ${escapeHtml(compactPositions)}</span>
        <span>计 ${sequence}</span>
        <span>狗腿 ${escapeHtml(compactDoglegNames)}</span>
      </span>
    `;
  }
  const card = setup.personalDoglegCard || setup.doglegCard;
  if (!card) return preparationTag("传统狗腿");
  const revealText = names.length ? `已出现：${names.join("、")}` : "尚未出现";
  return `
    <span class="tag table-dogleg-tag" title="${escapeHtml(revealText)}">
      ${setup.personalDoglegCard ? "我的狗腿牌" : "狗腿牌"} <strong class="${escapeHtml(card.color || suitColor(card.suit))}">${escapeHtml(doglegCardText(card))}</strong>
      <i>${names.length}/${needed}</i>
    </span>
  `;
}

function renderTableToolbar(title, statusTag = "") {
  const spectating = isSpectating();
  return `
    <div class="game-table-toolbar">
      <div class="game-table-heading">
        <h2>${escapeHtml(title)}</h2>
        <span class="table-room-code" title="房间号">#${escapeHtml(state.roomId)}</span>
        <span class="tag accent">${state.players.length}/${state.maxPlayers} 人</span>
        <span class="tag">${escapeHtml(state.phase)}</span>
        ${spectating ? `<span class="tag good">观战 · ${escapeHtml(state.spectator?.targetPlayerName || state.viewer?.name || "玩家")}</span>` : ""}
      </div>
      <div class="game-table-status tags">
        ${renderGameInfoTags()}
        ${renderDoglegTableTag()}
        ${statusTag}
      </div>
      <div class="game-table-actions">
        <button type="button" class="secondary compact-button" data-action="copy">复制邀请</button>
        <button type="button" class="secondary compact-button" data-action="open-players">玩家</button>
        <button type="button" class="secondary compact-button" data-action="open-history">记录 ${state.trickHistory.length} 轮</button>
        ${state.canViewKitty ? `<button type="button" class="secondary compact-button" data-action="open-kitty">底牌</button>` : ""}
      </div>
    </div>
  `;
}

function renderRoomManagementActions() {
  if (isSpectating() || !state.viewer?.host) return "";
  return `
    <div class="room-table-management">
      <span>房间管理</span>
      ${state.status === "dealt" ? `<button type="button" class="secondary compact-button" data-action="reset">重开房间</button>` : ""}
      <button type="button" class="danger compact-button" data-action="dissolve-room">解散房间</button>
    </div>
  `;
}

function renderPlayTable() {
  if (state.stage === "finished") {
    const finalTrick = state.trickHistory?.[state.trickHistory.length - 1] || null;
    return `
      <section class="panel stack game-table-panel">
        ${renderTableToolbar("打牌桌面", `<span class="tag accent">本局结束</span>`)}
        ${finalTrick
          ? renderTrick(finalTrick, true, { heldResult: true, finishedResult: true })
          : `<div class="empty finished-result-empty"><span>本局已结束</span><button type="button" data-action="open-result">查看结算</button></div>`}
      </section>
    `;
  }
  if (state.stage !== "playing") return renderSetupTable();
  const turnText = state.currentTrick?.currentTurnPlayerName
    ? `轮到 ${state.currentTrick.currentTurnPlayerName}`
    : "等待下一轮";
  const tableTrick = visibleTableTrick();
  const holdingPreviousResult = tableTrick && tableTrick !== state.currentTrick;
  return `
    <section class="panel stack game-table-panel">
      ${renderTableToolbar("打牌桌面", `<span class="tag good">${state.currentTrick?.direction === -1 ? "↶ 本轮反向 · " : ""}${escapeHtml(holdingPreviousResult ? `${turnText}，上一轮结果暂留` : turnText)}</span>`)}
      ${renderTrick(tableTrick, true, { heldResult: holdingPreviousResult })}
    </section>
  `;
}

function renderSetupTable() {
  const setup = state.setup || {};
  const titleByStage = {
    "hero-selecting": "开局选将",
    [RESTART_CARD_STAGE]: "重开卡阶段",
    [SHEN_BIESAN_SKILL_STAGE]: "偷梁换柱阶段",
    [OTHER_CARDS_STAGE]: "其他卡牌阶段",
    bidding: "叫主牌桌",
    "score-bidding": "叫分牌桌",
    [JIE_RANCHEN_SKILL_STAGE]: "奇货可居阶段",
    "yokoyama-skill": "斗转星移阶段",
    "trump-selecting": "定主牌桌",
    burying: "贴底牌桌",
    "shen-haohao-skill": "丹书铁券阶段",
    frying: "炒底牌桌",
    "fry-burying": "炒底贴底",
    "jie-denghuang-skill": "界·灯皇换底",
    "jie-jiangzha-skill": "界·蒋渣专属狗腿牌",
    "shen-xiaoxu-skill": "神·小旭横置",
    dogleg: "狗腿牌"
  };
  const seats = state.players.map((player) => {
    const status = setupSeatStatus(player);
    return {
      playerId: player.id,
      playerName: player.name,
      role: player.role,
      avatarUrl: player.avatarUrl || "",
      avatarFrame: player.avatarFrame || "",
      playEffect: player.playEffect || "",
      played: false,
      winning: false,
      lead: false,
      currentTurn: false,
      cards: [],
      cardCount: player.cardCount,
      score: player.score || 0,
      draggedRedFives: player.draggedRedFives || 0,
      draggedDiamondFives: player.draggedDiamondFives || 0,
      throwFailures: player.throwFailures || 0,
      setupActions: setupActionsForPlayer(player.id),
      statusText: status.text,
      statusTone: status.tone
    };
  });
  const tableTrick = {
    number: state.currentTrick?.number || 1,
    leaderId: state.hostId,
    leaderName: "",
    points: 0,
    plays: seats
  };
  return `
    <section class="panel stack game-table-panel setup-stage setup-stage-${escapeHtml(state.stage)}">
      ${renderTableToolbar(titleByStage[state.stage] || "牌桌")}
      ${renderTrick(tableTrick, true, { setupTable: true })}
    </section>
  `;
}

function setupSeatStatus(player) {
  if (state.stage === "hero-selecting") return { text: state.heroDraft?.completedPlayerIds?.includes(player.id) ? "已完成选将" : "正在选将", tone: state.heroDraft?.completedPlayerIds?.includes(player.id) ? "good" : "" };
  if (["jie-denghuang-skill", "jie-jiangzha-skill", "shen-xiaoxu-skill"].includes(state.stage)) return {
    text: state.boardHeroSkills?.advanced?.currentPlayerId === player.id ? "技能操作" : "等待技能", tone: state.boardHeroSkills?.advanced?.currentPlayerId === player.id ? "good" : ""
  };
  const setup = state.setup || {};
  const fry = setup.fry || {};
  if (state.stage === RESTART_CARD_STAGE || state.stage === OTHER_CARDS_STAGE) {
    const cardCompleted = (state.gameItems?.completedPlayerIds || []).includes(player.id);
    if (cardCompleted) return { text: "已完成", tone: "good" };
    const usedCount = state.stage === RESTART_CARD_STAGE
      ? ((state.gameItems?.restartUsedPlayerIds || []).includes(player.id) ? 1 : 0)
      : (state.gameItems?.uses || []).filter((use) => use.playerId === player.id).length;
    return usedCount ? { text: `已用 ${usedCount} 张`, tone: "accent" } : { text: "选择卡牌", tone: "" };
  }
  if (state.stage === SHEN_BIESAN_SKILL_STAGE) {
    const biesan = state.boardHeroSkills?.shenBiesan || {};
    if (!(biesan.eligiblePlayerIds || []).includes(player.id)) return { text: "等待技能", tone: "" };
    if ((biesan.completedPlayerIds || []).includes(player.id)) {
      return (biesan.applicantPlayerIds || []).includes(player.id)
        ? { text: "已申请发动", tone: "accent" }
        : { text: "已放弃", tone: "" };
    }
    return { text: "发动/放弃", tone: "good" };
  }
  if (state.stage === JIE_RANCHEN_SKILL_STAGE) {
    const skill = state.boardHeroSkills?.jieRanchen || {};
    if (!(skill.eligiblePlayerIds || []).includes(player.id)) return { text: "等待选择", tone: "" };
    if ((skill.completedPlayerIds || []).includes(player.id)) {
      const role = setup.ranchenRoleLocks?.[player.id];
      return { text: role === "dogleg" ? "锁定狗腿" : role === "idle" ? "锁定闲家" : "未投资", tone: role ? "accent" : "" };
    }
    return { text: "投资/放弃", tone: "good" };
  }
  if (state.stage === "bidding") {
    if (!setup.bid) return { text: "等待叫主", tone: "" };
    if (setup.biddingTurnPlayerId === player.id) return { text: "抢主/过", tone: "good" };
    if (setup.bid?.playerId === player.id) return { text: setup.bid.random ? "随机主" : "当前叫主", tone: "accent" };
    if ((setup.bidPassIds || []).includes(player.id)) return { text: "已过", tone: "" };
    return { text: "等待抢主", tone: "" };
  }
  if (state.stage === "score-bidding") {
    const scoreBidState = setup.scoreBid || {};
    if (setup.ranchenRoleLocks?.[player.id]) return { text: "身份锁定", tone: "accent" };
    if (scoreBidState.currentPlayerId === player.id) return { text: `${scoreBidState.currentScore}分`, tone: "accent" };
    if ((scoreBidState.passIds || []).includes(player.id)) return { text: "已过", tone: "" };
    return { text: scoreBidState.currentPlayerId ? "可加分/过" : "可起叫", tone: scoreBidState.currentPlayerId ? "good" : "" };
  }
  if (state.stage === "yokoyama-skill") {
    const skill = state.boardHeroSkills?.yokoyama || {};
    if ((skill.eligiblePlayerIds || []).includes(player.id)) {
      if ((skill.completedPlayerIds || []).includes(player.id)) {
        return (skill.candidatePlayerIds || []).includes(player.id)
          ? { text: "已锁定候选", tone: "good" }
          : { text: "未发动", tone: "" };
      }
      return { text: "生成/锁定候选", tone: "good" };
    }
    return { text: "等待候选抽取", tone: "" };
  }
  if (state.stage === "trump-selecting") {
    if (setup.bankerId === player.id) return { text: "选主花色", tone: "good" };
    return { text: "等待定主", tone: "" };
  }
  if (state.stage === "burying") {
    if (setup.bankerId === player.id) return { text: "贴底", tone: "good" };
    return { text: "等待贴底", tone: "" };
  }
  if (state.stage === "shen-haohao-skill") {
    const skill = state.boardHeroSkills?.shenHaohao || {};
    if ((skill.eligiblePlayerIds || []).includes(player.id)) {
      const completed = player.id === state.viewer?.id && skill.viewerCompleted;
      return { text: completed ? "已选择" : "发动/放弃", tone: "good" };
    }
    return { text: "等待技能", tone: "" };
  }
  if (state.stage === "frying") {
    if (fry.currentPlayerId === player.id) return { text: "炒底/过", tone: "good" };
    if (fry.lastFryerId === player.id) return { text: "当前底牌", tone: "accent" };
    if ((fry.passIds || []).includes(player.id)) return { text: "已过", tone: "" };
    return { text: "等待炒底", tone: "" };
  }
  if (state.stage === "fry-burying") {
    if (fry.currentPlayerId === player.id) return { text: "贴底", tone: "good" };
    return { text: "等待贴底", tone: "" };
  }
  if (state.stage === "dogleg") {
    if (setup.bankerId === player.id) return { text: "选狗腿牌", tone: "good" };
    return { text: "等待选择", tone: "" };
  }
  return { text: "等待", tone: "" };
}

function currentSetupActionId() {
  const setup = state.setup || {};
  if (state.stage === "bidding") return setup.bid?.actionId || "";
  if (state.stage === "trump-selecting") return setup.bid?.actionId || "";
  if (state.stage === "fry-burying") return setup.fry?.directSkillActionId || setup.fry?.pendingBid?.actionId || "";
  if (state.stage === "frying") return setup.fry?.lastBid?.actionId || "";
  return "";
}

function setupActionsForPlayer(playerId) {
  const setup = state.setup || {};
  if (state.stage === "score-bidding") {
    const currentPlayerId = setup.scoreBid?.currentPlayerId || "";
    return (setup.scoreBid?.history || [])
      .filter((action) => action.playerId === playerId)
      .map((action) => ({
        ...action,
        kind: "score",
        current: currentPlayerId === playerId && action.score === setup.scoreBid?.currentScore
      }));
  }
  const currentId = currentSetupActionId();
  const source = state.stage === "bidding" || state.stage === "trump-selecting"
    ? (setup.bidHistory || [])
    : setupFryActions(setup);
  return source
    .filter((action) => action.playerId === playerId)
    .map((action) => ({
      ...action,
      current: Boolean(action.actionId && action.actionId === currentId)
    }));
}

function renderSetupActionTrail(actions, cardSkin = "") {
  if (!actions?.length) return "";
  return `
    <div class="setup-action-trail">
      ${actions.map((action) => `
        <div class="setup-action ${action.current ? "current" : ""}">
          <span>${escapeHtml(action.kind === "score"
            ? `${action.score}分`
            : action.directSkill
              ? `${action.heroId === "shen-gelu" ? "神格鲁" : "神姜文"}炒底`
              : action.direct
                ? `${action.suitName}主`
                : `${action.count}张${action.suitName}2${action.random ? " 随机" : ""}`)}</span>
          ${action.cards?.length ? renderMiniCards(action.cards, { cardSkin }) : ""}
        </div>
      `).join("")}
    </div>
  `;
}

function renderSeatHand(action, play, trick, index, options = {}) {
  if (!state?.viewer?.id || !Array.isArray(state.hand)) return "";
  const statusText = playStatusText(trick, play, index, true, options);
  const statusTone = playStatusTone(trick, play, true, options);
  const myTurn = state.stage === "playing" && viewerCanPlayCurrent();
  const roomPlayer = state.players.find((player) => player.id === play.playerId) || play;
  return `
    <div class="seat-hand ${myTurn ? "is-my-turn" : ""}" data-action="clear-selection">
      ${myTurn ? renderTurnPrompt() : ""}
      <div class="seat-hand-layout">
        <aside class="seat-hand-profile-card">
          <div class="seat-hand-avatar-stage" tabindex="0" aria-label="查看${escapeHtml(play.playerName)}的历史数据">
            ${avatarHtml(play.playerName, play.avatarUrl, "seat-profile", play.avatarFrame || roomPlayer.avatarFrame)}
            ${renderDoglegMarks(play.playerId)}
            ${renderLuckyMark(play.playerId)}
            ${renderWarGodMark(play.playerId)}
            ${renderTauntBubble(play.playerId, true)}
            ${renderPlayerHistoryMini(play.playerId, { overlay: true })}
          </div>
          <div class="seat-hand-profile-copy">
            ${renderBattleHeroMark(play.battleHeroSnapshot || roomPlayer.battleHeroSnapshot, true, play.playerId)}
            <div class="seat-hand-player-line">
              <strong><span class="player-name-copy">${renderEquippedTitle(play.equippedTitle || roomPlayer.equippedTitle)}<span class="seat-hand-name">${escapeHtml(play.playerName)}</span></span>${roleMark(play.role, play.playerId)}${renderAutoPlayMark(roomPlayer)}</strong>
              <span class="seat-status ${escapeHtml(statusTone)}">${escapeHtml(statusText)}</span>
            </div>
          </div>
        </aside>
        <div class="seat-hand-main">
          <div class="seat-hand-head">
            ${renderCompactPlayerStats(play)}
            ${renderHandControls(action)}
          </div>
          ${renderThrowDraft()}
          ${(state.setup?.reservedCards || []).length ? `<div class="hero-reserved-cards" aria-label="横置牌"><span>横置 ${(state.setup.reservedCards || []).length} 张 · 收回前已出 ${state.setup.reservedPlayedCount || 0} 张</span><div>${state.setup.reservedCards.map((card) => `<span class="hero-reserved-card ${escapeHtml(card.color || "black")}">${escapeHtml(card.label)}</span>`).join("")}</div></div>` : ""}
          ${renderHand(state.hand, { compact: true })}
        </div>
      </div>
    </div>
  `;
}

function visibleTableTrick() {
  const currentTrick = state.currentTrick;
  if (!currentTrick) return null;
  const hasCurrentPlay = (currentTrick.plays || []).some((play) => play.played && play.cards?.length);
  const latestCompleted = state.trickHistory?.[state.trickHistory.length - 1] || null;
  if (!hasCurrentPlay && latestCompleted) return latestCompleted;
  return currentTrick;
}

function renderTrick(trick, current, options = {}) {
  if (!trick) return `<div class="empty">等待发牌。</div>`;
  const plays = trick.plays || [];
  const displayPlays = current ? orientPlaysForViewer(plays) : plays;
  const heldResult = Boolean(options.heldResult);
  const setupTable = Boolean(options.setupTable);
  const finishedResult = Boolean(options.finishedResult);
  const viewerAction = current && !finishedResult ? selectionAction() : null;
  const titleMeta = current
    ? finishedResult
      ? `${trick.winnerName ? `胜者 ${trick.winnerName} · ${trick.points} 分` : "本局最后一轮"}`
      : setupTable
      ? state.phase
      : heldResult
      ? `${trick.winnerName ? `胜者 ${trick.winnerName} · ${trick.points} 分` : "上一轮结果"}`
      : `${trick.leaderName ? `首家 ${trick.leaderName}` : "等待首家"}`
    : `${trick.winnerName ? `胜者 ${trick.winnerName} · ${trick.points} 分` : "已完成"}`;
  return `
    <div class="trick ${current ? "current" : ""} ${heldResult ? "held-result" : ""} ${setupTable ? "setup-table" : ""} ${finishedResult ? "finished-table" : ""}">
      ${setupTable ? "" : `
        <div class="trick-title">
          <span>${current ? (finishedResult ? "最后一轮" : heldResult ? "上一轮结果" : "当前轮") : `第 ${trick.number} 轮`}</span>
          <span>${escapeHtml(titleMeta)}</span>
        </div>
      `}
      <div class="trick-grid ${current ? `table-circle table-seats-${displayPlays.length}` : ""}">
        ${current ? `
          <div class="table-corner-stats">${renderPlayedFiveStats()}</div>
          <div class="table-center ${setupTable ? "setup-center" : ""} ${finishedResult ? "result-center" : ""}">
            ${setupTable ? "" : `<strong>${finishedResult ? "本局结束" : heldResult ? `第 ${trick.number} 轮结果` : `第 ${trick.number} 轮`}</strong>`}
            ${setupTable ? renderSetupCenter() : `<span>${escapeHtml(finishedResult ? (state.result?.winnerTeam ? `${state.result?.winnerTeamName || "胜方"}获胜` : "本局平局") : titleMeta)}</span>`}
            ${finishedResult ? `<button type="button" data-action="open-result">查看结算</button>` : ""}
          </div>
        ` : ""}
        ${displayPlays.map((play, index) => {
          const playCards = displayedPlayCards(play);
          const playContent = setupTable ? renderSetupActionTrail(play.setupActions, play.cardSkin || cardSkinForPlayer(play.playerId)) : (play.played ? renderPlayedCards(play, playCards, trick.number) : "");
          const isViewerSeat = current && play.playerId === state.viewer?.id;
          const showViewerHand = isViewerSeat && !finishedResult;
          const hasActiveTaunt = Boolean(activeTauntForPlayer(play.playerId));
          const playIndex = play.turnIndex ?? index;
          const statusText = playStatusText(trick, play, playIndex, current, { heldResult, setupTable });
          const statusTone = playStatusTone(trick, play, current, { heldResult, setupTable });
          const seatHand = showViewerHand ? renderSeatHand(viewerAction, play, trick, playIndex, { heldResult, setupTable }) : "";
          const playEffect = setupTable ? "" : renderLargePlayEffect(play, trick.number);
          const playerCard = `
            <div class="trick-player ${roleClass(play.role)} ${play.played ? "played" : ""} ${play.lead ? "lead" : ""} ${(current && !setupTable && !finishedResult ? state.currentTrick?.currentTurnPlayerId === play.playerId : play.currentTurn) ? "current-turn" : ""} ${play.winning ? "winning" : ""}">
              ${renderTablePlayerSummary(play, statusText, statusTone)}
              ${!current && play.played ? renderPlayedCards(play, playCards, trick.number) : ""}
            </div>
          `;
          if (!current) return playerCard;
          return `
            <div class="trick-seat ${seatZone(index, displayPlays.length)} ${isViewerSeat ? "viewer-seat" : ""} ${hasActiveTaunt ? "taunt-active" : ""}" style="${seatStyle(index, displayPlays.length)}">
              ${showViewerHand ? "" : playerCard}
              <div class="seat-play ${playContent ? "has-play" : "empty-play"} ${playEffect ? "large-play-effect-active" : ""}">${playContent}${playEffect}</div>
              ${seatHand}
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function playStatusText(trick, play, index, current, options = {}) {
  if (options.setupTable) return play.statusText || "等待";
  if (isThrowAttemptVisible(play)) return "甩牌判断中";
  if (!current) {
    if (play.throwFailed) return "甩牌失败";
    if (play.throwPlay) return "甩牌成功";
    if (play.winning) return "本轮最大";
    return play.played ? fmtTime(play.at) : "未出牌";
  }
  if (current && !options.finishedResult && state.stage === "playing" && state.currentTrick?.currentTurnPlayerId === play.playerId) return "出牌中";
  if (options.heldResult) {
    if (play.throwFailed) return "甩牌失败";
    if (play.throwPlay) return "甩牌成功";
    if (play.winning) return "本轮最大";
    return play.played ? "已出" : "未出牌";
  }
  if (trick.currentTurnPlayerId === play.playerId) return "出牌中";
  if (play.throwFailed) return "甩牌失败";
  if (play.throwPlay) return "甩牌成功";
  if (play.winning && play.played) return "当前最大";
  if (play.lead) return play.played ? "首家已出" : "首家";
  if (play.played) return `${index + 1}手已出`;
  return `${index + 1}手`;
}

function playStatusTone(trick, play, current, options = {}) {
  if (options.setupTable) return play.statusTone || "";
  if (options.heldResult && play.winning) return "accent";
  if (current && trick.currentTurnPlayerId === play.playerId) return "good";
  if (play.winning) return "accent";
  if (play.lead) return "lead";
  return "";
}

function orientPlaysForViewer(plays) {
  const viewerId = state?.viewer?.id;
  if (!viewerId || !plays.length) return plays;
  const index = plays.findIndex((play) => play.playerId === viewerId);
  if (index < 0) return plays;
  return [...plays.slice(index), ...plays.slice(0, index)];
}

function roleMark(role, playerId = "") {
  if (!role) return "";
  const text = role === "狗腿" ? "狗腿" : role === "庄家队友" ? "腿" : role === "庄家" || role === "主" ? "庄家" : "闲";
  const tone = role === "狗腿" || role === "庄家队友" ? "dogleg" : role === "庄家" || role === "主" ? "accent" : "idle";
  const reveal = role === "狗腿" && doglegRevealEffects.some((effect) =>
    effect.playerId === playerId && effect.roleChanged && effect.until > Date.now()
  );
  return `<span class="role-mark ${tone} ${reveal ? "dogleg-role-reveal" : ""}" title="${escapeHtml(displayRoleName(role))}">${escapeHtml(text)}</span>`;
}

function displayRoleName(role) {
  return role === "庄家队友" ? "腿" : role;
}

function doglegPawSvg() {
  return `
    <svg viewBox="0 0 32 30" aria-hidden="true" focusable="false">
      <ellipse cx="16" cy="20" rx="8" ry="7"></ellipse>
      <circle cx="6.5" cy="12" r="3.4"></circle>
      <circle cx="12.5" cy="6" r="3.4"></circle>
      <circle cx="20" cy="5.5" r="3.4"></circle>
      <circle cx="26" cy="11.5" r="3.4"></circle>
    </svg>
  `;
}

function renderDoglegMarks(playerId) {
  if (state?.setup?.doglegMode !== "dynamic") return "";
  const count = Math.max(0, Number(state.players?.find((player) => player.id === playerId)?.doglegMarkCount) || 0);
  if (!count) return "";
  const revealing = doglegRevealEffects.some((effect) => effect.playerId === playerId && effect.until > Date.now());
  return `
    <span class="dogleg-mark-icons ${revealing ? "dogleg-mark-icons-reveal" : ""}" title="${escapeHtml(`狗腿标记 ${count} 个`)}" aria-label="${escapeHtml(`狗腿标记 ${count} 个`)}">
      ${Array.from({ length: count }, () => `<span class="dogleg-mark-icon" aria-hidden="true">${doglegPawSvg()}</span>`).join("")}
    </span>
  `;
}

function roleClass(role) {
  if (role === "狗腿") return "banker-team dogleg-team";
  if (role === "庄家" || role === "庄家队友" || role === "狗腿" || role === "主") return "banker-team";
  if (role === "闲家") return "idle-team";
  return "";
}

function avatarHtml(name, avatarUrl = "", size = "normal", avatarFrame = "") {
  const initial = String(name || "玩").trim().slice(0, 1) || "玩";
  const frameUrl = avatarFrameAssetUrl(avatarFrame);
  const frameClass = frameUrl ? "avatar-frame avatar-frame-purchased" : "avatar-frame-default";
  const content = avatarUrl
    ? `<img src="${escapeHtml(avatarUrl)}" alt="" decoding="async" draggable="false">`
    : escapeHtml(initial);
  const frameArt = frameUrl
    ? `<img class="avatar-frame-art" src="${escapeHtml(frameUrl)}" alt="" aria-hidden="true" decoding="async" draggable="false">`
    : "";
  return `<span class="avatar ${size} ${frameClass}" title="${escapeHtml(name)}"><span class="avatar-core">${content}</span>${frameArt}</span>`;
}

function activeTauntForPlayer(playerId) {
  return (state?.taunts || []).find((item) =>
    item.playerId === playerId && new Date(item.expiresAt).getTime() > Date.now()
  );
}

function renderTauntBubble(playerId, large = false) {
  const taunt = activeTauntForPlayer(playerId);
  if (!taunt) return "";
  return `
    <span class="player-taunt ${large ? "large" : ""}" role="status" aria-live="polite">
      ${escapeHtml(taunt.text)}
    </span>
  `;
}

function renderLuckyMark(playerId) {
  if (!(state?.gameItems?.luckyPlayerIds || []).includes(playerId)) return "";
  const self = !isSpectating() && state?.viewer?.id === playerId;
  const playerName = state?.players?.find((player) => player.id === playerId)?.name || "他";
  const text = self ? "牌运之神庇佑着你" : "牌运之神庇佑着他";
  return `
    <span class="lucky-deity-mark" title="${escapeHtml(self ? text : `牌运之神庇佑着${playerName}`)}">
      <span class="lucky-deity-figure" aria-hidden="true">🧚</span>
      <small>${escapeHtml(text)}</small>
    </span>
  `;
}

function renderWarGodMark(playerId) {
  if (!(state?.gameItems?.warGodPlayerIds || []).includes(playerId)) return "";
  const playerName = state?.players?.find((player) => player.id === playerId)?.name || "该玩家";
  return `
    <span class="war-god-mark" title="${escapeHtml(`${playerName}已使用战神卡`)}" aria-label="${escapeHtml(`${playerName}已使用战神卡`)}">
      <span aria-hidden="true">⚔</span>
      <small>战神</small>
    </span>
  `;
}

function normalizedCardSkin(value) {
  return CARD_SKIN_VALUES.has(value) ? value : "";
}

function cardSkinClass(value) {
  const skin = normalizedCardSkin(value);
  return skin ? `card-skin card-skin-${skin}` : "";
}

function cardSkinForPlayer(playerId) {
  return normalizedCardSkin(state?.players?.find((player) => player.id === playerId)?.cardSkin || "");
}

function viewerCardSkin() {
  return cardSkinForPlayer(state?.viewer?.id);
}

function renderEquippedTitle(title) {
  return title?.name
    ? `<span class="equipped-title${title.id === "war-effort-s4-commander" ? " champion-title" : ""}" title="${escapeHtml(title.source || "已装备称号")}">${escapeHtml(title.name)}</span>`
    : "";
}

function playerIdentity(name, role, avatarUrl = "", suffix = "", playerId = "", avatarFrame = "", equippedTitle = null) {
  return `
    <span class="player-identity">
      ${avatarHtml(name, avatarUrl, "small", avatarFrame)}
      ${renderDoglegMarks(playerId)}
      ${renderLuckyMark(playerId)}
      ${renderWarGodMark(playerId)}
      ${roleMark(role, playerId)}
      <span class="player-name-copy">${renderEquippedTitle(equippedTitle)}<span class="name-text">${escapeHtml(`${name}${suffix}`)}</span></span>
    </span>
  `;
}

function playerNameWithRole(play) {
  const player = state?.players?.find((item) => item.id === play.playerId);
  return playerIdentity(play.playerName, play.role, play.avatarUrl, "", play.playerId, play.avatarFrame || player?.avatarFrame, play.equippedTitle || player?.equippedTitle);
}

function tablePlayerIdentity(play) {
  const player = state?.players?.find((item) => item.id === play.playerId);
  const avatarFrame = play.avatarFrame || player?.avatarFrame || "";
  return `
    <span class="player-identity table-player-identity">
      <span class="table-player-avatar-stage ${tableHistoryPlayerId === play.playerId ? "history-open" : ""}" tabindex="0" role="button" aria-label="查看${escapeHtml(play.playerName)}的历史数据" data-action="load-player-history" data-player-id="${escapeHtml(play.playerId)}">
        ${avatarHtml(play.playerName, play.avatarUrl, "small", avatarFrame)}
        ${renderDoglegMarks(play.playerId)}
        ${renderLuckyMark(play.playerId)}
        ${renderWarGodMark(play.playerId)}
        ${renderTauntBubble(play.playerId)}
        ${renderPlayerHistoryMini(play.playerId, { overlay: true })}
      </span>
      ${roleMark(play.role, play.playerId)}
      <span class="player-name-copy">${renderEquippedTitle(play.equippedTitle || player?.equippedTitle)}<span class="name-text">${escapeHtml(play.playerName)}</span></span>
      ${renderBattleHeroMark(play.battleHeroSnapshot || player?.battleHeroSnapshot, true, play.playerId)}
    </span>
  `;
}

function renderTablePlayerSummary(play, statusText, statusTone) {
  const player = state?.players?.find((item) => item.id === play.playerId);
  const avatarFrame = play.avatarFrame || player?.avatarFrame || "";
  return `
    <div class="trick-player-main">
      <span class="trick-player-meta">
        ${roleMark(play.role, play.playerId)}
        <span class="seat-status ${escapeHtml(statusTone)}">${escapeHtml(statusText)}</span>
      </span>
      <span class="table-player-avatar-stage ${tableHistoryPlayerId === play.playerId ? "history-open" : ""}" tabindex="0" role="button" aria-label="查看${escapeHtml(play.playerName)}的历史数据" data-action="load-player-history" data-player-id="${escapeHtml(play.playerId)}">
        ${avatarHtml(play.playerName, play.avatarUrl, "small", avatarFrame)}
        ${renderDoglegMarks(play.playerId)}
        ${renderLuckyMark(play.playerId)}
        ${renderWarGodMark(play.playerId)}
        ${renderTauntBubble(play.playerId)}
        ${renderPlayerHistoryMini(play.playerId, { overlay: true })}
      </span>
      <span class="trick-player-summary">
        <span class="trick-player-line">
          <span class="player-name-copy">${renderEquippedTitle(play.equippedTitle || player?.equippedTitle)}<strong class="trick-player-display-name">${escapeHtml(play.playerName)}</strong></span>
          ${renderBattleHeroMark(play.battleHeroSnapshot || player?.battleHeroSnapshot, true, play.playerId)}
          ${renderAutoPlayMark(player || play)}
        </span>
        ${renderCompactPlayerStats(play)}
      </span>
    </div>
  `;
}

function renderPlayerHistoryMini(roomPlayerId, { overlay = false } = {}) {
  const player = state?.players?.find((item) => item.id === roomPlayerId);
  const className = `player-history-mini${overlay ? " overlay" : ""}`;
  if (!player || player.test) return `<div class="${className} unavailable">AI 不计历史</div>`;
  if (playerStatisticsLoading || tablePlayerStatisticsLoading) return `<div class="${className} unavailable">历史读取中</div>`;
  if (!playerStatisticsLoaded && !tablePlayerStatisticsLoaded) return `<div class="${className} pending">点击加载历史</div>`;
  const statistics = player.profileId ? playerStatistics.get(player.profileId) : null;
  if (!statistics) return `<div class="${className} unavailable">暂无历史</div>`;
  return `
    <div class="${className}" title="仅统计真人玩家数据">
      <span><i>${overlay ? "局" : "总局"}</i><b>${statistics.games}</b></span>
      <span><i>${overlay ? "分" : "积分"}</i><b class="${statistics.score > 0 ? "positive" : statistics.score < 0 ? "negative" : ""}">${signedScore(null, statistics.score)}</b></span>
    </div>
  `;
}

function renderCompactPlayerStats(play) {
  const draggedRedFives = Number(play.draggedRedFives) || 0;
  const draggedDiamondFives = Number(play.draggedDiamondFives) || 0;
  const throwFailures = Number(play.throwFailures) || 0;
  return `
    <div class="trick-player-stats" aria-label="${escapeHtml(`${play.playerName || "玩家"}本局表现`)}">
      <span class="player-stat-score" title="本局获得牌分"><i>牌</i><b>${play.score || 0}</b></span>
      ${draggedRedFives ? `<span class="player-stat-red" title="被拖红五"><i>红</i><b>${draggedRedFives}</b></span>` : ""}
      ${draggedDiamondFives ? `<span class="player-stat-diamond" title="被拖方五"><i>方</i><b>${draggedDiamondFives}</b></span>` : ""}
      ${throwFailures ? `<span class="player-stat-throw" title="甩牌失败"><i>甩</i><b>${throwFailures}</b></span>` : ""}
    </div>
  `;
}

function seatStyle(index, total) {
  if (index === 0) return "--seat-x:50%;--seat-y:100%;";
  const counts = sideSeatCounts(total);
  const side = sideSeatInfo(index, counts);
  if (side.name === "right") {
    const y = sideSeatY(side.slot, counts.right, true);
    return `--seat-x:88%;--seat-y:${y.toFixed(2)}%;`;
  }
  if (side.name === "top") {
    const x = 94 - ((side.slot + 0.5) * 88) / counts.top;
    return `--seat-x:${x.toFixed(2)}%;--seat-y:9%;`;
  }
  const y = sideSeatY(side.slot, counts.left);
  return `--seat-x:12%;--seat-y:${y.toFixed(2)}%;`;
}

function sideSeatY(slot, count, reverse = false) {
  const positions = count <= 1 ? [42] : [35, 54];
  const positionIndex = reverse ? positions.length - 1 - slot : slot;
  return positions[Math.max(0, Math.min(positionIndex, positions.length - 1))];
}

function seatZone(index, total) {
  if (index === 0) return "seat-bottom";
  return `seat-${sideSeatInfo(index, sideSeatCounts(total)).name}`;
}

function sideSeatCounts(total) {
  const others = Math.max(0, total - 1);
  const side = Math.floor(others / 3);
  const right = side;
  const left = side;
  const top = others - right - left;
  return { left, top, right };
}

function sideSeatInfo(index, counts) {
  let offset = index - 1;
  if (offset < counts.right) return { name: "right", slot: offset };
  offset -= counts.right;
  if (offset < counts.top) return { name: "top", slot: offset };
  offset -= counts.top;
  return { name: "left", slot: offset };
}

function historySuitDetail(suit) {
  return {
    S: { name: "黑桃", symbol: "♠" },
    H: { name: "红桃", symbol: "♥" },
    C: { name: "草花", symbol: "♣" },
    D: { name: "方块", symbol: "♦" }
  }[suit] || { name: "未定", symbol: "" };
}

function historySourceFromState() {
  const tricks = [...(state.trickHistory || [])];
  if (state.currentTrick && (state.currentTrick.plays || []).some((play) => play.played && play.cards?.length)) {
    tricks.push(state.currentTrick);
  }
  return {
    setup: state.setup || {},
    events: state.events || [],
    trickHistory: tricks,
    removedCards: state.removedCards || [],
    trumpSuit: currentTrumpSuit(),
    players: state.players || [],
    finishedAt: state.result?.finishedAt || null
  };
}

function historySourceFromStoredGame(game) {
  return {
    setup: game.setup_data || {},
    events: game.setup_data?.events || [],
    trickHistory: game.trick_history || [],
    removedCards: game.removed_cards || [],
    trumpSuit: game.trump_suit || null,
    players: game.players || [],
    finishedAt: game.finished_at || null
  };
}

function historyPlayerName(source, playerId) {
  const player = (source.players || []).find((item) => (item.id || item.roomPlayerId) === playerId);
  return player?.name || "玩家";
}

function historyPlayerRole(source, playerId) {
  const player = (source.players || []).find((item) => (item.id || item.roomPlayerId) === playerId);
  return player?.role || "";
}

function setupFryActions(setup) {
  return [...(setup?.fry?.history || []), ...(setup?.fry?.skillHistory || [])]
    .sort((left, right) => new Date(left?.at || 0).getTime() - new Date(right?.at || 0).getTime());
}

function setupHistoryEntries(source) {
  const setup = source.setup || {};
  const entries = [];
  (setup.scoreBid?.history || []).forEach((action) => {
    entries.push({
      kind: "setup",
      label: "叫分",
      at: action.at || null,
      text: `${action.playerName || historyPlayerName(source, action.playerId)} 叫到 ${action.score} 分`
    });
  });
  (setup.bidHistory || []).forEach((action) => {
    const playerName = action.playerName || historyPlayerName(source, action.playerId);
    entries.push({
      kind: "setup",
      label: action.direct ? "定主" : "叫主",
      at: action.at || null,
      text: action.direct
        ? `${playerName} 选择${action.suitName || historySuitDetail(action.suit).name}为主`
        : `${playerName} ${action.random ? "被随机指定" : "亮出"}${action.count || 1}张${action.suitName || historySuitDetail(action.suit).name}2`
    });
  });
  setupFryActions(setup).forEach((action) => {
    if (action.directSkill) {
      entries.push({
        kind: "fry",
        label: "炒底",
        at: action.at || null,
        text: `${action.playerName || historyPlayerName(source, action.playerId)} 使用${action.heroId === "shen-gelu" ? "神 · 格鲁" : "神 · 姜文"}发动${action.skillName || "釜底抽薪"}炒底`
      });
      return;
    }
    entries.push({
      kind: "fry",
      label: "炒底",
      at: action.at || null,
      text: `${action.playerName || historyPlayerName(source, action.playerId)} 用 ${action.count} 张${action.suitName || historySuitDetail(action.suit).name}2 炒底`
    });
  });
  return entries;
}

function timelineEventKind(text) {
  if (/炒底|不炒/.test(text)) return "fry";
  if (/叫分|叫主|抢主|庄家|主牌|贴底|底牌|狗腿/.test(text)) return "setup";
  return "event";
}

function isDuplicatedPlayEvent(text) {
  return / 第 \d+ 轮出了 /.test(text) || /^第 \d+ 轮结束：/.test(text);
}

function isHiddenHistoryEvent(text) {
  return /选择不炒底|炒底倒计时结束，自动不炒/.test(text);
}

function historyTimelineEntries(source) {
  let sequence = 0;
  const events = (source.events || [])
    .filter((event) => event?.text && !isDuplicatedPlayEvent(event.text) && !isHiddenHistoryEvent(event.text))
    .map((event) => ({
      kind: timelineEventKind(event.text),
      label: timelineEventKind(event.text) === "fry" ? "炒底" : "牌局",
      at: event.at || null,
      text: event.text,
      sequence: sequence += 1
    }));
  if (!events.length) {
    setupHistoryEntries(source).forEach((entry) => events.push({ ...entry, sequence: sequence += 1 }));
  }

  (source.trickHistory || []).forEach((trick) => {
    const entry = createHistoryTrickEntry(trick, {
      sequence: sequence += 1,
      playerName: (playerId) => historyPlayerName(source, playerId),
      playerRole: (playerId) => historyPlayerRole(source, playerId),
      playSuits: (cards) => uniquePlaySuits(cards, source.trumpSuit)
    });
    if (entry.plays.length) events.push(entry);
  });

  return events.sort((left, right) => {
    const leftAt = left.at ? new Date(left.at).getTime() : Number.MAX_SAFE_INTEGER;
    const rightAt = right.at ? new Date(right.at).getTime() : Number.MAX_SAFE_INTEGER;
    if (leftAt !== rightAt) return leftAt - rightAt;
    return left.sequence - right.sequence;
  });
}

function historyFilterOptions(source) {
  const options = [
    { value: "all", label: "全部" },
    { value: "fry", label: "炒底" }
  ];
  if (!source.trumpSuit) return options;
  const trump = historySuitDetail(source.trumpSuit);
  options.push({ value: "suit:TRUMP", label: `主牌 ${trump.symbol}${trump.name}` });
  ["S", "H", "C", "D"].filter((suit) => suit !== source.trumpSuit).forEach((suit) => {
    const detail = historySuitDetail(suit);
    options.push({ value: `suit:${suit}`, label: `${detail.symbol}${detail.name}` });
  });
  return options;
}

function filteredHistoryEntries(entries) {
  return filterHistoryTimelineEntries(entries, historyFilter);
}

function renderHistoryTimelineEntry(entry, source) {
  if (entry.kind !== "trick") {
    return `
      <article class="history-timeline-entry history-${escapeHtml(entry.kind)}">
        <time>${escapeHtml(fmtTime(entry.at))}</time>
        <div class="history-entry-body">
          <p>${escapeHtml(entry.text)}</p>
        </div>
      </article>
    `;
  }
  return `
    <article class="history-timeline-entry history-trick">
      <time>${escapeHtml(fmtTime(entry.at))}</time>
      <div class="history-entry-body">
        <div class="history-entry-head history-trick-head">
          <span class="tag">${escapeHtml(entry.label)}</span>
          <span class="meta">${entry.plays.length} 人出牌 · 按出牌顺序${entry.points ? ` · 本轮 ${entry.points} 分` : ""}</span>
        </div>
        <div class="history-trick-plays">
          ${entry.plays.map((play) => `
            <section class="history-trick-play">
              <div class="history-entry-head">
                <span class="history-play-order">第 ${play.order} 手</span>
                <strong>${escapeHtml(play.playerName)}</strong>
                ${play.role ? `<span class="history-role">${escapeHtml(displayRoleName(play.role))}</span>` : ""}
                ${play.lead ? `<span class="tag lead">首家</span>` : ""}
                ${play.winning ? `<span class="tag good">本轮最大${entry.points ? ` · ${entry.points}分` : ""}</span>` : ""}
                ${play.throwPlay ? `<span class="tag accent">甩牌成功</span>` : ""}
                ${play.throwFailed ? `<span class="tag bad">甩牌失败</span>` : ""}
              </div>
              ${renderMiniCards(play.cards, { trumpSuit: source.trumpSuit, cardSkin: "" })}
            </section>
          `).join("")}
        </div>
      </div>
    </article>
  `;
}

function renderHistoryRecordDialog(source, options = {}) {
  const entries = historyTimelineEntries(source);
  const removedCards = source.removedCards || [];
  const filters = historyFilterOptions(source);
  if (!filters.some((option) => option.value === historyFilter)) historyFilter = "all";
  const visibleEntries = filteredHistoryEntries(entries);
  const playCount = entries
    .filter((entry) => entry.kind === "trick")
    .reduce((total, entry) => total + entry.plays.length, 0);
  return `
    <div class="modal-backdrop">
      <section class="modal-card history-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(options.title || "牌局记录")}">
        <div class="section-head">
          <div>
            <h2>${escapeHtml(options.title || "牌局记录")}</h2>
            <div class="meta">${escapeHtml(options.meta || `${playCount} 次出牌 · 每轮按出牌顺序展示`)}</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="${escapeHtml(options.closeAction || "close-dialog")}">关闭</button>
        </div>
        ${options.toolbar || ""}
        <div class="history-filters" role="group" aria-label="筛选牌局记录">
          ${filters.map((filter) => `
            <button type="button" class="${historyFilter === filter.value ? "" : "secondary"} compact-button" data-action="filter-history" data-history-filter="${escapeHtml(filter.value)}">${escapeHtml(filter.label)}</button>
          `).join("")}
        </div>
        ${removedCards.length && historyFilter === "all" ? `
          <div class="history-removed-cards">
            <div class="section-head compact">
              <h3>开局移除的牌</h3>
              <span class="tag">${removedCards.length} 张</span>
            </div>
            <div class="kitty-cards">${sortCardsForPlay(removedCards, source.trumpSuit).map(renderStaticCard).join("")}</div>
          </div>
        ` : ""}
        ${visibleEntries.length ? `
          <div class="history-timeline" data-preserve-scroll="${escapeHtml(options.scrollKey || "live-game-history")}">
            ${visibleEntries.map((entry) => renderHistoryTimelineEntry(entry, source)).join("")}
          </div>
        ` : `<div class="empty">${historyFilter === "all" ? "本局还没有记录" : "没有符合当前筛选的记录"}</div>`}
      </section>
    </div>
  `;
}

function renderHistoryDialog() {
  return renderHistoryRecordDialog(historySourceFromState());
}

function renderStoredGameViewTabs() {
  return `
    <div class="stored-game-view-tabs segmented" role="tablist" aria-label="牌局详情视图">
      <button type="button" class="${statisticsGameLogView === "settlement" ? "" : "secondary"}" data-action="switch-stored-game-view" data-history-view="settlement">结算</button>
      <button type="button" class="${statisticsGameLogView === "history" ? "" : "secondary"}" data-action="switch-stored-game-view" data-history-view="history">出牌记录</button>
    </div>
  `;
}

function renderStoredGameSettlement(game) {
  const result = game.result_data || {};
  const players = game.players || [];
  const winnerTeam = result.winnerTeam || game.winner_team || "";
  const winnerTeamName = result.winnerTeamName || (winnerTeam === "idle" ? "闲家" : winnerTeam === "banker" ? "庄队" : "");
  const bankerPlayers = players.filter((player) => player.team === "banker");
  const idlePlayers = players.filter((player) => player.team === "idle");
  const banker = bankerPlayers.find((player) => player.role === "庄家") || bankerPlayers[0] || null;
  const doglegs = bankerPlayers.filter((player) => player.role === "狗腿");
  const teammates = bankerPlayers.filter((player) => player.role === "庄家队友");
  const bottomWinner = players.find((player) => player.roomPlayerId === game.bottom_winner_room_player_id);
  const scoreModeName = result.bankerScoreModeName
    || (game.setup_data?.bankerScoreMode === "banker-remainder" ? "庄家承余" : "庄队均摊（旧记录）");
  const trump = historySuitDetail(game.trump_suit);
  return `
    <div class="modal-backdrop">
      <section class="modal-card history-modal stored-game-settlement-modal" role="dialog" aria-modal="true" aria-label="牌局结算">
        <div class="section-head">
          <div>
            <h2>牌局结算 · ${escapeHtml(fmtDateTime(game.finished_at))}</h2>
            <div class="meta">房间 ${escapeHtml(game.room_code || "-")} · 主牌 ${escapeHtml(`${trump.symbol}${trump.name}`)} · 使用当局保存结果，不重新计算</div>
          </div>
          <button type="button" class="secondary compact-button" data-action="close-stored-game-history">关闭</button>
        </div>
        ${renderStoredGameViewTabs()}
        <div class="tags stored-settlement-tags">
          <span class="tag accent">${escapeHtml(game.game_mode === "pve" ? "PVE" : "PVP")} · ${escapeHtml(game.play_mode === "team" ? "战队模式" : "乱斗模式")}</span>
          <span class="tag accent">${winnerTeam ? `牌局胜方：${escapeHtml(winnerTeamName)}` : "牌局结果：平局"}</span>
          <span class="tag good">闲家 ${escapeHtml(game.idle_score || 0)}/${escapeHtml(game.threshold || 0)} 分</span>
          ${game.banker_bid_score ? `<span class="tag">叫分 ${escapeHtml(game.banker_bid_score)} / 总分 ${escapeHtml(game.total_game_points || 0)}</span>` : ""}
          <span class="tag">庄腿积分：${escapeHtml(scoreModeName)}</span>
        </div>
        <div class="result-grid stored-result-grid">
          <div><div class="meta">庄家队</div><strong>${escapeHtml(bankerPlayers.map((player) => player.name).join("、") || "无")}</strong></div>
          <div><div class="meta">闲家队</div><strong>${escapeHtml(idlePlayers.map((player) => player.name).join("、") || "无")}</strong></div>
          <div>
            <div class="meta">保底</div>
            <strong>${escapeHtml(bottomWinner?.name || "未知")}（${escapeHtml(result.bottomWinnerTeamName || (game.bottom_winner_team === "idle" ? "闲家" : "庄队"))}）</strong>
            <span>${escapeHtml(game.bottom_points || 0)} 底分${result.bottomScoreAddedToIdle ? `，闲家加 ${escapeHtml(result.bottomScoreAddedToIdle)}` : ""}</span>
          </div>
          <div>
            <div class="meta">身份积分</div>
            <strong>闲家 ${statisticSigned(idlePlayers[0]?.baseGameScore ?? idlePlayers[0]?.gameScore ?? result.idleEachScore ?? 0)} / 庄家 ${statisticSigned(banker?.baseGameScore ?? banker?.gameScore ?? result.bankerScore ?? result.bankerEachScore ?? 0)}</strong>
            ${doglegs.length ? `<span>狗腿每人 ${statisticSigned(doglegs[0]?.baseGameScore ?? doglegs[0]?.gameScore ?? result.doglegEachScore ?? result.bankerEachScore ?? 0)}</span>` : ""}
            ${teammates.length ? `<span>腿每人 ${statisticSigned(teammates[0]?.baseGameScore ?? teammates[0]?.gameScore ?? result.teammateEachScore ?? result.bankerEachScore ?? 0)}</span>` : ""}
          </div>
        </div>
        <div class="score-breakdown">
          <span class="tag">胜负 ${statisticSigned(result.baseScore || 0)}</span>
          <span class="tag">上下台阶 ${statisticSigned(result.scoreStep || 0)}</span>
          <span class="tag">保底 ${statisticSigned(result.bottomDelta || 0)}</span>
          <span class="tag">拖五 ${statisticSigned(result.draggedDelta || 0)}</span>
          <span class="tag">甩牌 ${statisticSigned(result.throwFailureDelta || 0)}</span>
        </div>
        <div class="result-bottom">
          <div class="section-head compact"><h3>底牌</h3><span class="tag">${game.bottom_cards?.length || 0} 张</span></div>
          <div class="kitty-cards">
            ${(game.bottom_cards || []).length ? sortCardsForPlay(game.bottom_cards, game.trump_suit).map(renderStaticCard).join("") : `<div class="empty">无底牌记录</div>`}
          </div>
        </div>
        <div class="result-table stored-result-table">
          ${players.map((player) => {
            const gameScore = statisticNumber(player.gameScore);
            const gameOutcome = player.won === true ? "牌胜" : player.won === false ? "牌负" : "牌平";
            const scoreStatus = resultScoreStatus(gameScore);
            const heroScoreDelta = (result.heroScoreAdjustments || [])
              .filter((adjustment) => adjustment.recipientPlayerId === player.roomPlayerId)
              .reduce((sum, adjustment) => sum + statisticNumber(adjustment.delta), 0);
            return `
              <div class="result-row ${scoreStatus.className}">
                <strong class="result-player-name">
                  <span>${escapeHtml(player.name || "玩家")}</span>
                  ${renderEvaluationTags(player.evaluation?.tags || [])}
                  <span class="result-outcome">${scoreStatus.label}</span>
                </strong>
                <span>${escapeHtml(displayRoleName(player.role || (player.team === "idle" ? "闲家" : "庄队")))} · ${gameOutcome}</span>
                <span>牌分 ${escapeHtml(player.trickScore || 0)}</span>
                <span>红五 ${escapeHtml(player.draggedRedFives || 0)}</span>
                <span>方五 ${escapeHtml(player.draggedDiamondFives || 0)}</span>
                <span>甩失 ${escapeHtml(player.throwFailures || 0)}</span>
                <span class="result-final-score">
                  <b>${statisticSigned(gameScore)}</b>
                  ${Number(player.itemScoreDelta || 0) ? `<small>原始 ${statisticSigned(player.baseGameScore)} · 道具 ${statisticSigned(player.itemScoreDelta)}</small>` : ""}
                  ${heroScoreDelta ? `<small>英雄技能 ${statisticSigned(heroScoreDelta)}</small>` : ""}
                </span>
              </div>
            `;
          }).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderStoredGameHistoryDialog() {
  if (statisticsGameLogLoadingId === statisticsGameLogId && !statisticsGameLogs.has(statisticsGameLogId)) {
    return `
      <div class="modal-backdrop">
        <section class="modal-card history-modal" role="dialog" aria-modal="true" aria-label="牌局记录">
          <div class="section-head"><h2>牌局记录</h2><button type="button" class="secondary compact-button" data-action="close-stored-game-history">关闭</button></div>
          <div class="empty">正在读取牌局记录...</div>
        </section>
      </div>
    `;
  }
  const game = statisticsGameLogs.get(statisticsGameLogId);
  if (!game) return "";
  if (statisticsGameLogView === "settlement") return renderStoredGameSettlement(game);
  const trump = historySuitDetail(game.trump_suit);
  return renderHistoryRecordDialog(historySourceFromStoredGame(game), {
    title: `牌局记录 · ${fmtDateTime(game.finished_at)}`,
    meta: `房间 ${game.room_code || "-"} · 主牌 ${trump.symbol}${trump.name} · 闲家 ${game.idle_score}/${game.threshold} 分`,
    closeAction: "close-stored-game-history",
    toolbar: renderStoredGameViewTabs(),
    scrollKey: `stored-game-history-${game.game_id}`
  });
}

function renderPlayer(player) {
  const isMe = state.viewer?.id === player.id;
  const isTurn = state.currentTrick?.currentTurnPlayerId === player.id;
  const isSetupTurn = state.setup?.biddingTurnPlayerId === player.id
    || state.setup?.fry?.currentPlayerId === player.id
    || (state.stage === "yokoyama-skill"
      && (state.boardHeroSkills?.yokoyama?.eligiblePlayerIds || []).includes(player.id)
      && !(state.boardHeroSkills?.yokoyama?.completedPlayerIds || []).includes(player.id))
    || (state.stage === SHEN_BIESAN_SKILL_STAGE
      && (state.boardHeroSkills?.shenBiesan?.eligiblePlayerIds || []).includes(player.id)
      && !(state.boardHeroSkills?.shenBiesan?.completedPlayerIds || []).includes(player.id))
    || (state.stage === JIE_RANCHEN_SKILL_STAGE
      && (state.boardHeroSkills?.jieRanchen?.eligiblePlayerIds || []).includes(player.id)
      && !(state.boardHeroSkills?.jieRanchen?.completedPlayerIds || []).includes(player.id))
    || (state.stage === "shen-haohao-skill" && (state.boardHeroSkills?.shenHaohao?.eligiblePlayerIds || []).includes(player.id));
  const isBankerAction = (state.stage === "burying" || state.stage === "dogleg") && state.setup?.bankerId === player.id;
  const canKick = !isSpectating() && state.viewer?.host && !isMe && state.status === "lobby" && !player.pveRobot;
  return `
    <div class="player ${roleClass(player.role)}" data-player-id="${escapeHtml(player.id)}">
      <div>
        <strong class="player-name-line">${playerIdentity(player.name, player.role, player.avatarUrl, isMe ? "（我）" : "", player.id, player.avatarFrame, player.equippedTitle)}</strong>
        ${renderBattleHeroMark(player.battleHeroSnapshot, true, player.id)}
        <div class="tags">
          ${player.host ? `<span class="tag accent">房主</span>` : ""}
          ${player.test ? `<span class="tag">${player.pveRobot ? "电脑" : "机器人"}</span>` : ""}
          ${player.squad ? `<span class="tag team-tag team-${escapeHtml(player.squad)}">${state.gameMode === "pve" ? (player.squad === "a" ? "玩家队" : "电脑队") : (player.squad === "a" ? "红队" : "蓝队")}</span>` : ""}
          ${player.autoPlayEnabled ? `<span class="tag auto-play-mark">托管中</span>` : ""}
          ${state.status === "lobby" && !player.host ? `<span class="tag ${player.ready ? "good" : ""}">${player.ready ? "已准备" : "未准备"}</span>` : ""}
          ${isTurn ? `<span class="tag good">出牌</span>` : ""}
          ${isSetupTurn || isBankerAction ? `<span class="tag good">操作</span>` : ""}
          <span class="tag ${player.connected ? "good" : ""}">${player.connected ? "在线" : "未连接"}</span>
        </div>
        ${state.status !== "lobby" ? `
          <div class="player-stats">
            <span>得分 <strong>${player.score || 0}</strong></span>
            <span>被拖红五 <strong>${player.draggedRedFives || 0}</strong></span>
            <span>被拖方五 <strong>${player.draggedDiamondFives || 0}</strong></span>
            <span>甩牌失败 <strong>${player.throwFailures || 0}</strong></span>
          </div>
        ` : ""}
      </div>
      <div class="player-side">
        ${isMe && state.stage === "lobby" && state.gameMode === "pvp" && state.playMode === "team" ? `
          <span class="segmented team-choice" aria-label="选择队伍">
            <button type="button" data-action="select-team" data-team="a" class="${player.squad === "a" ? "" : "secondary"}" ${player.squad === "a" ? "disabled" : ""}>红队</button>
            <button type="button" data-action="select-team" data-team="b" class="${player.squad === "b" ? "" : "secondary"}" ${player.squad === "b" ? "disabled" : ""}>蓝队</button>
          </span>
        ` : ""}
        ${canKick ? `<button type="button" class="secondary compact-button" data-action="kick-player">踢出</button>` : ""}
      </div>
    </div>
  `;
}

function suitColor(suit) {
  return suit === "H" || suit === "D" ? "red" : "black";
}

function currentTrumpSuit() {
  return state?.setup?.currentTrumpSuit || state?.setup?.trumpSuit || null;
}

function handUsesFinalTrumpOrder() {
  return state?.stage === "dogleg" || state?.stage === "playing" || state?.stage === "jie-denghuang-skill" || state?.stage === "jie-jiangzha-skill" || state?.stage === "shen-xiaoxu-skill";
}

function isCounselor(card, trumpSuit) {
  return card.type === "normal" && card.rank === "3" && trumpSuit && suitColor(card.suit) === suitColor(trumpSuit);
}

function isFixedRankCard(card) {
  const trumpSuit = currentTrumpSuit();
  const usesFinalTrumpOrder = handUsesFinalTrumpOrder();
  if (card.type === "joker") return true;
  if (gameCardRank(card) === "2") return true;
  if (usesFinalTrumpOrder && isCounselor(card, trumpSuit)) return true;
  if (usesFinalTrumpOrder && trumpSuit && (card.suit === trumpSuit || isShenBenleiTrump(card, trumpSuit))) return true;
  return (card.suit === "H" && card.rank === "5") || (card.suit === "D" && card.rank === "5");
}

const suitSort = { S: 0, H: 1, C: 2, D: 3 };
const rankOrder = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];
const rankSort = {
  A: 0,
  K: 1,
  Q: 2,
  J: 3,
  "10": 4,
  "9": 5,
  "8": 6,
  "7": 7,
  "6": 8,
  "5": 9,
  "4": 10,
  "3": 11,
  "2": 12,
  LOW_2: 13
};

function fixedRankSort(card) {
  const trumpSuit = currentTrumpSuit();
  if (isMainPlayCard(card, trumpSuit)) return mainCardPower(card, trumpSuit);
  return 99;
}

function sortCardsForGroup(groupId, cards) {
  return [...cards].sort((a, b) => {
    if (groupId === "rank") {
      return fixedRankSort(a) - fixedRankSort(b) || fixedRankTieSort(a, b) || a.deck - b.deck || a.id.localeCompare(b.id);
    }
    return (rankSort[gameCardRank(a)] ?? 99) - (rankSort[gameCardRank(b)] ?? 99) || a.deck - b.deck || a.id.localeCompare(b.id);
  });
}

function sortCardsForPlay(cards, trumpSuit = currentTrumpSuit()) {
  const suitOrder = { TRUMP: 0, S: 1, H: 2, C: 3, D: 4, JOKER: 5 };
  return [...cards].sort((a, b) => {
    const aSuit = playSuit(a, trumpSuit);
    const bSuit = playSuit(b, trumpSuit);
    return (suitOrder[aSuit] ?? 9) - (suitOrder[bSuit] ?? 9)
      || patternValue(a, trumpSuit) - patternValue(b, trumpSuit)
      || fixedRankTieSort(a, b)
      || (rankSort[gameCardRank(a)] ?? 99) - (rankSort[gameCardRank(b)] ?? 99)
      || (suitSort[a.suit] ?? 99) - (suitSort[b.suit] ?? 99)
      || a.deck - b.deck
      || a.id.localeCompare(b.id);
  });
}

function fixedRankTieSort(a, b) {
  const trumpSuit = currentTrumpSuit();
  if (gameCardRank(a) === "2" && gameCardRank(b) === "2") {
    const aMain = a.suit === trumpSuit ? 0 : 1;
    const bMain = b.suit === trumpSuit ? 0 : 1;
    return aMain - bMain || (suitSort[a.suit] ?? 99) - (suitSort[b.suit] ?? 99);
  }
  return 0;
}

function handGroups(hand) {
  const trumpSuit = currentTrumpSuit();
  const rankGroupLabel = handUsesFinalTrumpOrder() && trumpSuit ? "主牌/比牌" : "比牌";
  const groups = [
    { id: "rank", label: rankGroupLabel, cards: [] },
    { id: "S", label: trumpSuit === "S" ? "主牌（黑桃）" : "黑桃", cards: [] },
    { id: "H", label: trumpSuit === "H" ? "主牌（红桃）" : "红桃", cards: [] },
    { id: "C", label: trumpSuit === "C" ? "主牌（草花）" : "草花", cards: [] },
    { id: "D", label: trumpSuit === "D" ? "主牌（方块）" : "方块", cards: [] }
  ];
  const byId = new Map(groups.map((group) => [group.id, group]));
  hand.forEach((card) => {
    if (isFixedRankCard(card)) byId.get("rank").cards.push(card);
    else if (byId.has(card.suit)) byId.get(card.suit).cards.push(card);
  });
  return groups
    .filter((group) => group.cards.length)
    .map((group) => ({ ...group, cards: sortCardsForGroup(group.id, group.cards) }));
}

function cardCorner(card) {
  if (card.type === "joker") {
    return `
      <span class="card-joker-face ${card.joker === "small" ? "small" : "big"}" aria-hidden="true"></span>
      <span class="card-corner joker ${card.joker === "small" ? "small" : "big"}">
        <span>JOKER</span>
      </span>
    `;
  }
  return `
    <span class="card-corner">
      <span class="card-rank">${escapeHtml(card.rank)}</span>
      ${renderCardSuit(card)}
    </span>
    ${isShenBenleiTrump(card, currentTrumpSuit()) ? `<span class="card-rules-rank">主6</span>` : card.rulesRank === "2" ? `<span class="card-rules-rank">代2</span>` : card.rulesRank === "LOW_2" ? `<span class="card-rules-rank muted">原2</span>` : ""}
  `;
}

function renderCardSuit(card) {
  if (card?.suit !== "C") return `<span class="card-suit">${escapeHtml(displayCardSymbol(card))}</span>`;
  return `
    <svg class="card-suit card-suit-club" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <ellipse cx="12" cy="5.5" rx="3.1" ry="4.3"></ellipse>
      <ellipse cx="6.6" cy="10.5" rx="3.1" ry="4.1" transform="rotate(-38 6.6 10.5)"></ellipse>
      <ellipse cx="17.4" cy="10.5" rx="3.1" ry="4.1" transform="rotate(38 17.4 10.5)"></ellipse>
      <path d="M10.5 11.5c.2 3.9-1 6.7-2.8 8.5h8.6c-1.8-1.8-3-4.6-2.8-8.5z"></path>
    </svg>
  `;
}

function displayCardSymbol(card) {
  return card?.suit === "C" ? "♣" : card?.symbol || "";
}

function displayCardLabel(card) {
  if (!card) return "";
  if (card.type === "normal") {
    const mark = isShenBenleiTrump(card, currentTrumpSuit()) ? "（最小主牌）" : card.rulesRank === "2" ? "（代2）" : card.rulesRank === "LOW_2" ? "（普通2）" : "";
    return `${displayCardSymbol(card)}${card.rank || ""}${mark}`;
  }
  return card.label || `${card.symbol || ""}${card.rank || ""}`;
}

function cardSuitClass(card) {
  return card?.type === "normal" && card.suit ? `suit-${card.suit}` : "";
}

function compactHandGroupLabel(group) {
  if (group.id === "rank") return handUsesFinalTrumpOrder() ? "主" : "比";
  return ({ S: "♠", H: "♥", C: "♣", D: "♦" })[group.id] || group.label;
}

function renderCompactHandGroupLabel(group) {
  if (group.id !== "rank" || !handUsesFinalTrumpOrder()) {
    return escapeHtml(compactHandGroupLabel(group));
  }
  const trumpSuit = currentTrumpSuit();
  const symbol = ({ S: "♠", H: "♥", C: "♣", D: "♦" })[trumpSuit] || "";
  return `主牌${symbol ? `<em class="hand-trump-suit suit-${escapeHtml(trumpSuit)}">${escapeHtml(symbol)}</em>` : ""}`;
}

function isDoglegHandCard(card) {
  const setup = state?.setup || {};
  if (setup.doglegMode === "dynamic" || setup.doglegMode === "hidden") {
    return Boolean(state?.stage === "playing" && setup.doglegMarkedCardId && card?.id === setup.doglegMarkedCardId);
  }
  const doglegCard = setup.personalDoglegCard || setup.doglegCard;
  const revealedIds = setup.doglegPlayerIds || [];
  const needed = setup.doglegMode === "random-order"
    ? Number(setup.doglegTargetCount) || 0
    : Number(setup.doglegNeeded) || 0;
  const viewerId = state?.viewer?.id;
  if (state?.stage !== "playing" || !doglegCard || !viewerId || !needed) return false;
  if (revealedIds.length >= needed || viewerId === setup.bankerId || revealedIds.includes(viewerId)) return false;
  if (setup.doglegMode === "random-order") {
    if (doglegCard.type === "joker") return card?.type === "joker";
    return card?.type === "normal" && card.rank === doglegCard.rank && card.color === doglegCard.color;
  }
  if (doglegCard.type === "joker") return card?.type === "joker" && card.joker === doglegCard.joker;
  return card?.type === "normal" && card.suit === doglegCard.suit && card.rank === doglegCard.rank;
}

function renderDoglegHandMark(card) {
  if (!isDoglegHandCard(card)) return "";
  return `
    <span class="dogleg-hand-mark" aria-label="狗腿牌" title="狗腿牌">
      ${doglegPawSvg()}
    </span>
  `;
}

function renderHand(hand, options = {}) {
  if (!hand.length) return `<div class="empty">暂无手牌</div>`;
  const groups = handGroups(hand);
  if (options.compact) {
    const compactCards = groups.flatMap((group) => group.cards);
    return `
      <div class="hand hand-compact">
        <div class="hand-summary-line">
          <div class="hand-counts">
            ${groups.map((group) => `
              <span class="hand-count-badge suit-${escapeHtml(group.id)}" title="${escapeHtml(group.label)}">
                <span>${renderCompactHandGroupLabel(group)}</span>
                <strong>${group.cards.length}</strong>
              </span>
            `).join("")}
          </div>
          ${options.stats ? `
            <div class="hand-inline-stats">
              <span>牌分 <b>${options.stats.score || 0}</b></span>
              <span>红五 <b>${options.stats.draggedRedFives || 0}</b></span>
              <span>方五 <b>${options.stats.draggedDiamondFives || 0}</b></span>
              <span>甩失 <b>${options.stats.throwFailures || 0}</b></span>
              <span>手牌 <b>${hand.length}</b></span>
            </div>
          ` : ""}
        </div>
        <div class="hand-row hand-row-compact" data-action="clear-selection">
          ${compactCards.map((card, index) => `
            <button
              type="button"
              class="card ${card.color} ${cardSuitClass(card)} ${cardSkinClass(viewerCardSkin())} ${isDoglegHandCard(card) ? "dogleg-hand-card" : ""} ${selectedCardIds.has(card.id) ? "selected" : ""} ${isThrowDraftCard(card.id) ? "throw-queued" : ""}"
              style="--i:${index}"
              title="${escapeHtml(`${displayCardLabel(card)}${isDoglegHandCard(card) ? " · 狗腿牌" : ""}`)}"
              aria-pressed="${selectedCardIds.has(card.id) ? "true" : "false"}"
              aria-disabled="${isSpectating() || isThrowDraftCard(card.id) ? "true" : "false"}"
              ${isSpectating() ? 'tabindex="-1"' : ""}
              data-action="toggle-card"
              data-card-id="${escapeHtml(card.id)}"
            >
              ${cardCorner(card)}
              ${renderDoglegHandMark(card)}
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }
  return `
    <div class="hand">
      ${groups.map((group) => `
        <div class="hand-group">
          <div class="hand-group-title">
            <strong>${escapeHtml(group.label)}</strong>
            <span>${group.cards.length} 张</span>
          </div>
          <div class="hand-row" data-action="clear-selection">
            ${group.cards.map((card, index) => `
              <button
                type="button"
                class="card ${card.color} ${cardSuitClass(card)} ${cardSkinClass(viewerCardSkin())} ${isDoglegHandCard(card) ? "dogleg-hand-card" : ""} ${selectedCardIds.has(card.id) ? "selected" : ""} ${isThrowDraftCard(card.id) ? "throw-queued" : ""}"
                style="--i:${index}"
                title="${escapeHtml(`${displayCardLabel(card)}${isDoglegHandCard(card) ? " · 狗腿牌" : ""}`)}"
                aria-pressed="${selectedCardIds.has(card.id) ? "true" : "false"}"
                aria-disabled="${isSpectating() || isThrowDraftCard(card.id) ? "true" : "false"}"
                ${isSpectating() ? 'tabindex="-1"' : ""}
                data-action="toggle-card"
                data-card-id="${escapeHtml(card.id)}"
              >
                ${cardCorner(card)}
                ${renderDoglegHandMark(card)}
              </button>
            `).join("")}
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function playedCardEffectClass(play, card, trickNumber) {
  const classes = [];
  const doglegEffect = doglegRevealEffects.find((effect) =>
    effect.until > Date.now() && effect.playerId === play?.playerId && effect.cardId === card.id
  );
  if (doglegEffect) classes.push("dogleg-card-reveal");
  const dragged = Boolean(
    draggedFiveEffect
      && draggedFiveEffect.trickNumber === trickNumber
      && draggedFiveEffect.entries.some((entry) => entry.playerId === play?.playerId && entry.cardId === card.id)
  );
  if (dragged) {
    classes.push("dragged-five-marked");
    if (draggedFiveEffect.animateUntil > Date.now()) classes.push("dragged-five-animated");
  }
  return classes.join(" ");
}

function renderMiniCards(cards, options = {}) {
  if (!cards.length) return `<div class="meta">未出牌</div>`;
  const sortedCards = sortCardsForPlay(cards, options.trumpSuit ?? currentTrumpSuit());
  const densityClass = sortedCards.length >= 18
    ? "mini-cards-packed"
    : sortedCards.length >= 10
    ? "mini-cards-dense"
    : sortedCards.length >= 6
      ? "mini-cards-folded"
      : "";
  const skin = options.cardSkin
    ?? options.play?.cardSkin
    ?? (options.play?.playerId ? cardSkinForPlayer(options.play.playerId) : viewerCardSkin());
  return `
    <div class="mini-cards ${densityClass}">
      ${sortedCards.map((card, index) => `
        <span class="mini-card ${card.color} ${cardSuitClass(card)} ${cardSkinClass(skin)} ${playedCardEffectClass(options.play, card, options.trickNumber)}" style="--i:${index}" title="${escapeHtml(displayCardLabel(card))}">${cardCorner(card)}</span>
      `).join("")}
    </div>
  `;
}

function throwComponentLabel(component) {
  const pattern = component?.pattern;
  if (!pattern) return `${component?.count || 0} 张`;
  if (pattern.type === "single") return "单张";
  if (pattern.type === "multi") {
    if (pattern.width === 2) return "对子";
    if (pattern.width === 3) return "三张";
    return `${pattern.width} 张同点`;
  }
  if (pattern.type === "tractor") {
    const unit = pattern.width === 2 ? "对" : `${pattern.width}张头`;
    return `${pattern.length} 连${unit}（${pattern.count} 张）`;
  }
  return `${component?.count || pattern.count || 0} 张牌型`;
}

function renderPlayedCards(play, fallbackCards = [], trickNumber = null) {
  if (!play?.throwPlay || !play.throwComponents?.length) return renderMiniCards(fallbackCards, { play, trickNumber });
  return `
    <div class="played-throw-components" aria-label="甩牌牌型">
      ${play.throwComponents.map((component) => `
        <div class="played-throw-component">
          <span class="played-throw-label">${escapeHtml(throwComponentLabel(component))}</span>
          ${renderMiniCards(component.cards || [], { play, trickNumber })}
        </div>
      `).join("")}
    </div>
  `;
}

function renderLargePlayEffect(play, trickNumber) {
  const active = largePlayEffects.some((effect) =>
    effect.trickNumber === trickNumber && effect.playerId === play.playerId && effect.until > Date.now()
  );
  if (!active) return "";
  const rays = Array.from({ length: 8 }, (_, index) => `<i style="--ray:${index}"></i>`).join("");
  return `
    <span class="play-fireworks" aria-hidden="true">
      <span class="firework-burst firework-one">${rays}</span>
      <span class="firework-burst firework-two">${rays}</span>
      <span class="firework-burst firework-three">${rays}</span>
    </span>
  `;
}

const HERO_SKILL_THEMES = {
  "shen-biesan": ["#aa9cff", "雷", "storm"],
  "shen-gelu": ["#ffb357", "破", "strike"],
  "shen-jiangwen": ["#7cbcff", "让", "orbit"],
  "shen-kaxiang": ["#b89bff", "逆", "reverse"],
  "jie-denghuang": ["#5ce4ba", "取", "strike"],
  "jie-jiangzha": ["#6ecfff", "择", "orbit"],
  "shen-xiaoxu": ["#ffcf70", "蓄", "orbit"],
  "yokoyama-yui": ["#f5a0e4", "移", "reverse"],
  "jie-ranchen": ["#f6ce6d", "契", "strike"],
  "shen-haohao": ["#ffd880", "御", "orbit"],
  "shen-yingwu": ["#ff7d76", "判", "strike"]
};

function renderHeroSkillEffect() {
  const effect = heroSkillEffects.find((item) => item.startsAt <= Date.now() && item.until > Date.now());
  const existing = document.querySelector(".hero-skill-cinematic");
  if (!effect) { existing?.remove(); return; }
  if (existing?.dataset.effectKey === effect.key) return;
  existing?.remove();
  const [color, glyph, motion] = HERO_SKILL_THEMES[effect.heroId] || ["#f5d17f", "技", "strike"];
  const layer = document.createElement("div");
  layer.className = `hero-skill-cinematic skill-motion-${motion}`;
  layer.dataset.effectKey = effect.key;
  layer.style.setProperty("--skill-color", color);
  layer.setAttribute("role", "status");
  layer.setAttribute("aria-live", "polite");
  layer.innerHTML = `<div class="skill-impact-ring" aria-hidden="true"></div>
    <div class="skill-cut-in"><div class="skill-speedlines" aria-hidden="true"></div>
      <span class="skill-seal" aria-hidden="true">${glyph}</span>
      ${effect.hero?.cardImage ? heroCardArtwork(effect.hero, "skill-hero-art", "", "medium").replace('loading="lazy"', 'loading="eager"') : ""}
      <div class="skill-title"><span class="skill-kicker">限定技 · 发动</span>
        <strong>${escapeHtml(effect.skillName)}</strong>
        <span class="skill-actor">${escapeHtml(effect.playerName)} · ${escapeHtml(effect.hero?.name || "英雄")}</span>
      </div><span class="skill-sweep" aria-hidden="true"></span>
    </div>`;
  document.body.append(layer);
}

function renderEvent(event) {
  return `
    <div class="event">
      <time>${fmtTime(event.at)}</time>
      <div>${escapeHtml(event.text)}</div>
    </div>
  `;
}

function render() {
  if (!session || !state) {
    clearSetupCountdownRenderTimer();
    document.querySelector(".hero-skill-cinematic")?.remove();
    return renderHome();
  }
  renderRoom();
  renderHeroSkillEffect();
  scheduleSetupCountdownRender();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function cardIdFromEvent(event) {
  return event.target.closest("[data-card-id]")?.dataset.cardId || null;
}

function syncCardSelectionVisual(cardId) {
  if (!cardId) return;
  const selected = selectedCardIds.has(cardId);
  document.querySelectorAll("[data-card-id]").forEach((element) => {
    if (element.dataset.cardId !== cardId) return;
    element.classList.toggle("selected", selected);
    element.setAttribute("aria-pressed", selected ? "true" : "false");
  });
}

function setCardSelected(cardId, selected, syncVisual = false) {
  if (!cardId) return false;
  if (selectedCardIds.has(cardId) === selected) return false;
  const limit = followSelectionLimit();
  if (selected && limit !== null && selectedCardIds.size >= limit) return false;
  if (selected) selectedCardIds.add(cardId);
  else selectedCardIds.delete(cardId);
  if (syncVisual) syncCardSelectionVisual(cardId);
  return true;
}

function suppressNextCardClick() {
  suppressCardClickUntil = Date.now() + 500;
}

function shouldSuppressCardClick() {
  if (!suppressCardClickUntil) return false;
  if (Date.now() > suppressCardClickUntil) {
    suppressCardClickUntil = 0;
    return false;
  }
  suppressCardClickUntil = 0;
  return true;
}

function toggleCard(cardId) {
  if (!cardId || !viewerCanSelectCards() || isThrowDraftCard(cardId)) return;
  const selected = !selectedCardIds.has(cardId);
  if (selected && !setCardSelected(cardId, true)) {
    const limitMessage = selectionLimitMessage();
    if (limitMessage) return setMessage(limitMessage, true);
  } else if (!selected) {
    setCardSelected(cardId, false);
  }
  render();
}

function beginDragSelect(event) {
  const cardElement = event.target.closest("[data-card-id]");
  const cardId = cardElement?.dataset.cardId;
  if (!cardId || !viewerCanSelectCards() || isThrowDraftCard(cardId)) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  if (!selectedCardIds.has(cardId)) {
    const limit = followSelectionLimit();
    if (limit !== null && selectedCardIds.size >= limit) {
      const limitMessage = selectionLimitMessage();
      if (limitMessage) setMessage(limitMessage, true);
      return;
    }
  }
  suppressNextCardClick();
  dragSelect = {
    pointerId: event.pointerId,
    add: !selectedCardIds.has(cardId),
    moved: false,
    active: false,
    startCardId: cardId,
    lastCardId: cardId,
    startX: event.clientX,
    startY: event.clientY
  };
  setCardSelected(cardId, dragSelect.add, true);
  cardElement.setPointerCapture?.(event.pointerId);
  event.preventDefault();
}

function continueDragSelect(event) {
  if (!dragSelect || event.pointerId !== dragSelect.pointerId) return;
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-card-id]");
  const cardId = target?.dataset.cardId;
  if (!cardId || !viewerCanSelectCards() || isThrowDraftCard(cardId)) return;
  if (!dragSelect.active) {
    const dx = event.clientX - dragSelect.startX;
    const dy = event.clientY - dragSelect.startY;
    if (Math.hypot(dx, dy) < dragSelectThreshold) return;
    dragSelect.active = true;
  }
  if (cardId === dragSelect.lastCardId) return;
  if (cardId !== dragSelect.startCardId) dragSelect.moved = true;
  dragSelect.lastCardId = cardId;
  setCardSelected(cardId, dragSelect.add, true);
}

function endDragSelect(event) {
  if (!dragSelect || event.pointerId !== dragSelect.pointerId) return;
  suppressNextCardClick();
  dragSelect = null;
  render();
}

function clearSelectionFromPageClick(event) {
  if (!selectedCardIds.size) return false;
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (target.closest('[data-card-id], button, a, input, select, textarea, label, [role="button"], [contenteditable="true"]')) {
    return false;
  }
  selectedCardIds = new Set();
  render();
  return true;
}

const mutatingActions = new Set([
  "room-leave", "confirm-room-action", "game-mode", "play-mode", "pve-human-count", "select-team", "random-teams",
  "opening-bid-percent", "banker-score-mode", "dogleg-mode", "dogleg-count",
  "random-seats", "start", "ready-on", "ready-off", "bid-selected",
  "bid-pass", "random-bid", "score-bid-start", "score-bid-10", "score-bid-20",
  "score-bid-30", "score-pass", "trump-suit-S", "trump-suit-H", "trump-suit-C",
  "trump-suit-D", "bury-selected", "fry-selected",
  "fry-pass", "dogleg-selected", "play-selected", "confirm-throw", "play-again",
  "send-taunt", "delete-taunt", "kick-player", "buy-shop-product", "equip-avatar-frame", "use-game-item",
  "complete-item-stage", "collect-home", "assign-home-unit", "select-battle-hero",
  "pull-hero-gacha", "exchange-hero-points", "upgrade-hero-unit", "upgrade-home-region", "dispatch-hero-task", "collect-hero-task", "claim-daily-task", "claim-daily-task-bonus",
  "shen-xiaoxu-reserve", "shen-xiaoxu-pass",
  "claim-hero-advancement", "jie-denghuang-draw", "jie-denghuang-bury", "jie-denghuang-pass", "jie-jiangzha-select", "jie-jiangzha-pass",
  "purchase-energy", "claim-achievement", "equip-title",
  "shen-biesan-activate", "shen-biesan-pass", "jie-ranchen-invest", "jie-ranchen-pass", "yokoyama-activate", "yokoyama-pass",
  "shen-haohao-activate", "shen-haohao-pass", "shen-gelu-activate", "shen-jiangwen-transfer", "shen-kaxiang-activate"
]);

function isRapidMutatingAction(action) {
  if (!mutatingActions.has(action)) return false;
  const actionAt = Date.now();
  if (actionAt - lastMutatingActionAt < 450) return true;
  lastMutatingActionAt = actionAt;
  return false;
}

document.addEventListener("submit", (event) => {
  const form = event.target.closest("form");
  if (!form) return;
  if (form.dataset.form === "create") return createRoom(event);
  if (form.dataset.form === "join") return joinRoom(event);
  if (form.dataset.form === "account-login") return loginAccount(event);
  if (form.dataset.form === "change-password") return changeAccountPassword(event);
  if (form.dataset.form === "own-avatar") return uploadOwnAvatar(event);
  if (form.dataset.form === "upload-avatar-frame") return uploadAvatarFrame(event);
  if (form.dataset.form === "own-cosmetics") return saveOwnCosmetics(event);
  if (form.dataset.form === "create-account") return createManagedAccount(event);
  if (form.dataset.form === "create-taunt") return createManagedTaunt(event);
  if (form.dataset.form === "save-taunts") return saveManagedTaunts(event);
  if (form.dataset.form === "reset-password") return resetManagedPassword(event);
  if (form.dataset.form === "save-season") return saveSeasonForm(event);
  if (form.dataset.form === "save-seasons") return saveManagedSeasons(event);
  if (form.dataset.form === "save-shop-products") return saveShopProducts(event);
  if (form.dataset.form === "save-profiles") return saveManagedProfiles(event);
  if (form.dataset.form === "grant-cosmetic") return grantShopCosmetic(event);
  if (form.dataset.form === "grant-diamonds") return grantAdminDiamonds(event);
  if (form.dataset.form === "war-effort-donation") return donateWarEffort(event);
  if (form.dataset.form === "war-effort-exchange") return exchangeWarEffort(event);
});

document.addEventListener("change", (event) => {
  const roomSetting = event.target.closest("select[data-room-setting]");
  if (roomSetting) {
    const action = roomSetting.dataset.action;
    if (action === "opening-bid-percent") setOpeningBidPercent(Number(roomSetting.value));
    if (action === "banker-score-mode") setBankerScoreMode(roomSetting.value);
    if (action === "dogleg-mode") setDoglegMode(roomSetting.value);
    if (action === "dogleg-count") setDoglegCount(Number(roomSetting.value));
    return;
  }
  const exchangeForm = event.target.closest('[data-form="war-effort-exchange"]');
  if (exchangeForm) { updateWarEffortExchangePreview(exchangeForm); return; }
  const avatarFrameUploadTarget = event.target.closest('input[name="avatarFrame"]');
  if (avatarFrameUploadTarget) {
    previewAvatarFrameUpload(avatarFrameUploadTarget);
    return;
  }
  const tauntAudienceTarget = event.target.closest('[data-action="taunt-all-users"]');
  if (tauntAudienceTarget) {
    const cardEl = tauntAudienceTarget.closest(".taunt-admin-card");
    syncTauntAudienceInputs(cardEl);
    cardEl?.querySelector(".taunt-account-grid")?.classList.toggle("is-disabled", tauntAudienceTarget.checked);
    updateTauntAudienceSummary(cardEl);
    return;
  }
  const tauntAccountTarget = event.target.closest('input[name="accountIds"]');
  if (tauntAccountTarget) {
    updateTauntAudienceSummary(tauntAccountTarget.closest(".taunt-admin-card"));
    return;
  }
  const gameDateTarget = event.target.closest('[data-action="filter-player-game-date"]');
  if (gameDateTarget) {
    statisticsGameDate = gameDateTarget.value || "";
    statisticsGameLogId = "";
    ensurePlayerGameHistory(statisticsSelectedAccountId, true);
    render();
    return;
  }
  const autoRandomTarget = event.target.closest('[data-action="auto-random-teams"]');
  if (autoRandomTarget) {
    setAutoRandomTeams(autoRandomTarget.checked);
    return;
  }
  const gameModeTarget = event.target.closest('[data-action="select-statistics-game-mode"]');
  if (gameModeTarget) {
    statisticsGameMode = gameModeTarget.value === "pve" ? "pve" : "pvp";
    if (statisticsGameMode === "pve") statisticsPlayMode = "team";
    else if (statisticsPlayMode === "team") statisticsPlayMode = "all";
    if (!statisticsPlayerCountOptions().includes(Number(statisticsPlayerCount))) statisticsPlayerCount = "all";
    resetStatisticsViewForFilters();
    ensurePlayerStatistics(true);
    render();
    return;
  }
  const playModeTarget = event.target.closest('[data-action="select-statistics-play-mode"]');
  if (playModeTarget) {
    statisticsPlayMode = ["brawl", "team"].includes(playModeTarget.value) ? playModeTarget.value : "all";
    if (!statisticsPlayerCountOptions().includes(Number(statisticsPlayerCount))) statisticsPlayerCount = "all";
    resetStatisticsViewForFilters();
    ensurePlayerStatistics(true);
    render();
    return;
  }
  const playerCountTarget = event.target.closest('[data-action="select-statistics-player-count"]');
  if (playerCountTarget) {
    statisticsPlayerCount = statisticsPlayerCountOptions().includes(Number(playerCountTarget.value)) ? playerCountTarget.value : "all";
    resetStatisticsViewForFilters();
    ensurePlayerStatistics(true);
    render();
    return;
  }
  const target = event.target.closest('[data-action="select-statistics-season"]');
  if (!target) return;
  const nextSeasonId = target.value || "all";
  const valid = nextSeasonId === "all" || statisticsSeasons.some((season) => String(season.season_id) === nextSeasonId);
  if (!valid || nextSeasonId === statisticsSeasonId) return;
  statisticsSeasonInitialized = true;
  statisticsSeasonId = nextSeasonId;
  resetStatisticsViewForFilters();
  ensurePlayerStatistics(true);
  render();
});

document.addEventListener("toggle", (event) => {
  const module = event.target.closest?.("details[data-admin-module]");
  if (!module || module !== event.target) return;
  const moduleId = module.dataset.adminModule || "";
  if (!moduleId) return;
  if (module.open) adminOpenModules.add(moduleId);
  else adminOpenModules.delete(moduleId);
}, true);

document.addEventListener("change", (event) => {
  if (!event.target.matches('select[data-action="achievement-category"]')) return;
  achievementCategory = event.target.value;
  achievementVisibleCount = 24;
  recentlyClaimedAchievements.clear();
  window.scrollTo({ top: 0, behavior: "instant" });
  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (heroCardPreviewUnitId) { heroCardPreviewUnitId = ""; render(); return; }
  if (!growthDialog || heroActionInFlight) return;
  growthDialog = null;
  render();
});

document.addEventListener("click", (event) => {
  if (event.target.closest("select[data-room-setting]")) return;
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) {
    const selectionCleared = clearSelectionFromPageClick(event);
    if (tableHistoryPlayerId) {
      tableHistoryPlayerId = "";
      if (!selectionCleared) render();
    }
    return;
  }
  if (isSpectating() && !new Set([
    "leave-spectating",
    "copy",
    "open-kitty",
    "open-history",
    "open-players",
    "open-events",
    "open-spectators",
    "open-result",
    "open-battle-hero-preview",
    "load-player-history",
    "close-dialog",
    "clear-selection"
  ]).has(action)) return;
  if (isRapidMutatingAction(action)) return;
  if (action.startsWith("show-")) { growthDialog = null; heroCardPreviewUnitId = ""; }
  if (handleGrowthAction(action, event.target.closest("[data-action]"))) return;
  if (action === "open-hand-more") { activeDialog = "hand-more"; render(); return; }
  if (action.startsWith("judgment-")) { submitJudgmentAction(event.target.closest("[data-action]"), action); return; }
  if (action === "leave") clearSession();
  if (action === "leave-spectating") leaveSpectating();
  if (action === "room-leave") leaveRoom();
  if (action === "dissolve-room") openRoomActionConfirm("dissolve");
  if (action === "confirm-room-action") confirmRoomAction();
  if (action === "show-profiles") {
    homeView = "admin";
    render();
  }
  if (action === "show-login") {
    homeView = "login";
    render();
  }
  if (action === "show-account") {
    homeView = "account";
    render();
  }
  if (action === "show-shop") {
    homeView = "shop";
    homeJoinOpen = false;
    render();
  }
  if (action === "show-inventory") {
    homeView = "inventory";
    homeJoinOpen = false;
    render();
  }
  if (action === "show-achievements") {
    homeView = "achievements";
    homeJoinOpen = false;
    render();
  }
  if (action === "show-war-effort") {
    homeView = "war-effort";
    homeJoinOpen = false;
    render();
  }
  if (action === "claim-war-effort") mutateWarEffortRewards("claim");
  if (action === "refresh-war-effort") ensureWarEffortState(true);
  if (action === "filter-achievements") {
    const filter = event.target.closest("[data-filter]")?.dataset.filter || "all";
    achievementFilter = new Set(["all", "unfinished", "claimable", "completed"]).has(filter) ? filter : "all";
    recentlyClaimedAchievements.clear();
    achievementVisibleCount = 24;
    window.scrollTo({ top: 0, behavior: "instant" });
    render();
  }
  if (action === "show-hero-home") {
    homeView = "hero-home";
    homeJoinOpen = false;
    heroCardPreviewUnitId = "";
    render();
  }
  if (action === "show-hero-catalog") {
    homeView = "hero-catalog";
    homeJoinOpen = false;
    heroCardPreviewUnitId = "";
    render();
  }
  if (action === "show-hero-gacha") {
    homeView = "hero-gacha";
    homeJoinOpen = false;
    heroCardPreviewUnitId = "";
    render();
  }
  if (action === "open-hero-card-preview") {
    const unitId = event.target.closest("[data-unit-id]")?.dataset.unitId || "";
    const unit = heroUnitById(unitId);
    if (unit) {
      heroCardPreviewUnitId = unit.id;
      render();
    }
  }
  if (action === "close-hero-card-preview") {
    heroCardPreviewUnitId = "";
    render();
  }
  if (action === "open-battle-hero-preview") {
    const playerId = event.target.closest("[data-player-id]")?.dataset.playerId || "";
    if (battleHeroSnapshotForPlayer(playerId)) {
      battleHeroPreviewPlayerId = playerId;
      activeDialog = "battle-hero";
      render();
    }
  }
  if (action === "load-player-history") {
    tableHistoryPlayerId = event.target.closest("[data-player-id]")?.dataset.playerId || "";
    ensureTablePlayerStatistics();
    render();
  }
  if (action === "show-admin") {
    homeView = "admin";
    render();
  }
  if (action === "open-admin-module") {
    const moduleId = event.target.closest("[data-admin-module-id]")?.dataset.adminModuleId || "";
    if (moduleId) {
      adminOpenModules.add(moduleId);
      render();
      document.querySelector(`details[data-admin-module="${moduleId}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  if (action === "logout-account") logoutAccount();
  if (action === "buy-shop-product") {
    purchaseShopItem(event.target.closest("[data-product-id]")?.dataset.productId || "");
  }
  if (action === "purchase-energy") purchaseEnergy();
  if (action === "claim-achievement") {
    claimAchievementReward(event.target.closest("[data-achievement-id]")?.dataset.achievementId || "");
  }
  if (action === "equip-title") {
    equipOwnedTitle(event.target.closest("[data-title-id]")?.dataset.titleId || "");
  }
  if (action === "equip-avatar-frame") {
    equipAvatarFrame(event.target.closest("[data-avatar-frame]")?.dataset.avatarFrame || "");
  }
  if (action === "collect-home") {
    collectHeroHome(event.target.closest("[data-region-id]")?.dataset.regionId || "all");
  }
  if (action === "assign-home-unit") {
    const target = event.target.closest("[data-region-id]");
    assignHeroHomeUnit(target?.dataset.regionId || "", target?.dataset.unitId || "", target?.dataset.slot || "primary");
  }
  if (action === "upgrade-home-region") {
    upgradeHeroHomeRegion(event.target.closest("[data-region-id]")?.dataset.regionId || "");
  }
  if (action === "dispatch-hero-task") {
    const target = event.target.closest("[data-task-id]");
    dispatchDailyHeroTask(target?.dataset.taskId || "", target?.closest("[data-hero-task-id]"), target?.dataset.autoSelect === "true");
  }
  if (action === "collect-hero-task") {
    collectDailyHeroTask(event.target.closest("[data-task-id]")?.dataset.taskId || "");
  }
  if (action === "claim-daily-task-bonus") {
    claimDailyGameTaskBonus();
  }
  if (action === "claim-daily-task") {
    claimDailyGameTask(event.target.closest("[data-task-id]")?.dataset.taskId || "");
  }
  if (action === "select-battle-hero") {
    const button = event.target.closest("[data-unit-id]");
    selectHeroForBattle(button?.dataset.unitId || "", button?.dataset.hire === "true");
  }
  if (action === "exchange-hero-points") {
    exchangeHeroPoints(event.target.closest("[data-unit-id]")?.dataset.unitId);
    return;
  }
  if (action === "pull-hero-gacha") {
    pullHeroCards(Number(event.target.closest("[data-pull-count]")?.dataset.pullCount || 1));
  }
  if (action === "claim-hero-advancement") {
    claimAdvancedHero(event.target.closest("[data-unit-id]")?.dataset.unitId || "");
  }
  if (["jie-denghuang-draw", "jie-denghuang-bury", "jie-denghuang-pass", "jie-jiangzha-select", "jie-jiangzha-pass", "shen-xiaoxu-reserve", "shen-xiaoxu-pass"].includes(action)) {
    submitAdvancedHeroAction(action);
  }
  if (action === "upgrade-hero-unit") {
    upgradeHeroCard(event.target.closest("[data-unit-id]")?.dataset.unitId || "");
  }
  if (action === "toggle-account") {
    const target = event.target.closest("[data-account-id]");
    toggleManagedAccount(target?.dataset.accountId || "", target?.dataset.enabled === "true");
  }
  if (action === "delete-taunt") {
    deleteManagedTaunt(event.target.closest("[data-taunt-id]")?.dataset.tauntId || "");
  }
  if (action === "show-rooms") {
    homeView = "rooms";
    homeJoinOpen = false;
    render();
  }
  if (action === "show-statistics") {
    homeView = "stats";
    homeJoinOpen = false;
    render();
  }
  if (action === "sort-statistics") {
    const key = event.target.closest("[data-stat-key]")?.dataset.statKey || "";
    if (statisticsColumns().some((column) => column.key === key)) {
      if (statisticsSortKey === key) statisticsSortDirection = statisticsSortDirection === "desc" ? "asc" : "desc";
      else {
        statisticsSortKey = key;
        statisticsSortDirection = "desc";
      }
      render();
    }
  }
  if (action === "sort-player-relationships") {
    const target = event.target.closest("[data-relationship-type][data-stat-key]");
    const type = target?.dataset.relationshipType || "";
    const key = target?.dataset.statKey || "";
    const sort = statisticsRelationshipSorts[type];
    if (sort && new Set(["games_played", "own_score"]).has(key)) {
      if (sort.key === key) sort.direction = sort.direction === "desc" ? "asc" : "desc";
      else {
        sort.key = key;
        sort.direction = "desc";
      }
      render();
    }
  }
  if (action === "show-player-statistics") {
    showPlayerStatistics(event.target.closest("[data-account-id]")?.dataset.accountId || "");
  }
  if (action === "back-statistics") {
    statisticsSelectedAccountId = "";
    statisticsGameDate = "";
    statisticsGameLogId = "";
    render();
  }
  if (action === "clear-player-game-date") {
    statisticsGameDate = "";
    statisticsGameLogId = "";
    ensurePlayerGameHistory(statisticsSelectedAccountId);
    render();
  }
  if (action === "open-stored-game-history") {
    const target = event.target.closest("[data-game-id]");
    openStoredGameHistory(target?.dataset.gameId || "", target?.dataset.historyView || "settlement");
  }
  if (action === "switch-stored-game-view") {
    statisticsGameLogView = event.target.closest("[data-history-view]")?.dataset.historyView === "history" ? "history" : "settlement";
    historyFilter = "all";
    render();
  }
  if (action === "close-stored-game-history") {
    statisticsGameLogId = "";
    statisticsGameLogView = "settlement";
    historyFilter = "all";
    render();
  }
  if (action === "quick-create-room") createRoom();
  if (action === "open-join-room") {
    homeJoinOpen = true;
    render();
  }
  if (action === "close-home-dialog") {
    homeJoinOpen = false;
    render();
  }
  if (action === "join-listed-room") {
    const target = event.target.closest("[data-room-id]");
    joinRoomById(target?.dataset.roomId || "");
  }
  if (action === "refresh-rooms") refreshJoinableRooms();
  if (action === "spectate-player") {
    const target = event.target.closest("[data-player-id]");
    spectatePlayer(target?.dataset.roomId || "", target?.dataset.playerId || "");
  }
  if (action === "copy") copyShare();
  if (action === "game-mode") setGameMode(event.target.closest("[data-mode]")?.dataset.mode || "pvp");
  if (action === "play-mode") setPlayMode(event.target.closest("[data-mode]")?.dataset.mode || "brawl");
  if (action === "pve-human-count") setPveHumanCount(Number(event.target.closest("[data-count]")?.dataset.count || 2));
  if (action === "select-team") selectLobbyTeam(event.target.closest("[data-team]")?.dataset.team || "a");
  if (action === "random-teams") randomizeTeams();
  if (action === "opening-bid-percent") {
    setOpeningBidPercent(Number(event.target.closest("[data-percent]")?.dataset.percent || 0));
  }
  if (action === "banker-score-mode") setBankerScoreMode(event.target.closest("[data-mode]")?.dataset.mode || "banker-remainder");
  if (action === "dogleg-mode") setDoglegMode(event.target.closest("[data-mode]")?.dataset.mode || "traditional");
  if (action === "dogleg-count") setDoglegCount(Number(event.target.closest("[data-count]")?.dataset.count || 0));
  if (action === "random-seats") randomizeSeats();
  if (action === "start") startGame();
  if (action === "ready-on") setReady(true);
  if (action === "ready-off") setReady(false);
  if (action === "bid-selected") bidSelectedCards();
  if (action === "bid-pass") passBid();
  if (action === "random-bid") randomBid();
  if (action === "score-bid-start") scoreBid(0);
  if (action === "score-bid-10") scoreBid(10);
  if (action === "score-bid-20") scoreBid(20);
  if (action === "score-bid-30") scoreBid(30);
  if (action === "score-pass") passScoreBid();
  if (action.startsWith("trump-suit-")) selectTrumpSuit(action.slice("trump-suit-".length));
  if (action === "open-bid-dialog") {
    activeDialog = "bid";
    render();
  }
  if (action === "bury-selected") burySelectedCards();
  if (action === "fry-selected") frySelectedCards();
  if (action === "fry-pass") passFry();
  if (action === "open-fry-dialog") {
    activeDialog = "fry";
    render();
  }
  if (action === "dogleg-selected") chooseDoglegSelectedCard();
  if (action === "play-selected") playSelectedCards();
  if (action === "open-taunts") {
    activeDialog = "taunts";
    render();
  }
  if (action === "open-items") {
    activeDialog = "items";
    render();
  }
  if (action === "use-game-item") {
    useGameItem(event.target.closest("[data-item-id]")?.dataset.itemId || "");
  }
  if (action === "complete-item-stage") completeGameItemStage();
  if (action === "shen-biesan-activate") submitBoardHeroSkill(action);
  if (action === "shen-biesan-pass") submitBoardHeroSkill(action);
  if (action === "jie-ranchen-invest") submitBoardHeroSkill(action, Number(event.target.closest("[data-investment]")?.dataset.investment));
  if (action === "jie-ranchen-pass") submitBoardHeroSkill(action);
  if (action === "yokoyama-activate") submitBoardHeroSkill(action);
  if (action === "yokoyama-pass") submitBoardHeroSkill(action);
  if (action === "shen-haohao-activate") submitBoardHeroSkill(action);
  if (action === "shen-haohao-pass") submitBoardHeroSkill(action);
  if (action === "shen-kaxiang-activate") submitBoardHeroSkill(action);
  if (action === "shen-gelu-activate") submitBoardHeroSkill(action);
  if (action === "open-jiangwen-transfer") {
    activeDialog = "jiangwen-transfer";
    render();
  }
  if (action === "shen-jiangwen-transfer") submitBoardHeroSkill(action, null, event.target.closest("[data-target-player-id]")?.dataset.targetPlayerId);
  if (action === "send-taunt") {
    sendTaunt(event.target.closest("[data-preset-id]")?.dataset.presetId || "");
  }
  if (action === "auto-play-on") setAutoPlay(true);
  if (action === "auto-play-off") setAutoPlay(false);
  if (action === "enter-throw") enterThrowMode();
  if (action === "add-throw-component") addSelectedThrowComponent();
  if (action === "remove-throw-component") {
    removeThrowComponent(Number(event.target.closest("[data-component-index]")?.dataset.componentIndex));
  }
  if (action === "confirm-throw") playThrowDraft();
  if (action === "cancel-throw") cancelThrowMode();
  if (action === "reset") openRoomActionConfirm("reset");
  if (action === "play-again") playAgain();
  if (action === "open-kitty") {
    activeDialog = "kitty";
    render();
  }
  if (action === "open-history") {
    historyFilter = "all";
    activeDialog = "history";
    render();
  }
  if (action === "open-players") {
    activeDialog = "players";
    render();
  }
  if (action === "open-spectators") {
    activeDialog = "spectators";
    render();
  }
  if (action === "open-events") {
    historyFilter = "all";
    activeDialog = "history";
    render();
  }
  if (action === "filter-history") {
    const nextFilter = event.target.closest("[data-history-filter]")?.dataset.historyFilter || "all";
    historyFilter = nextFilter;
    const timeline = app.querySelector(".history-timeline");
    if (timeline) timeline.scrollTop = 0;
    render();
  }
  if (action === "open-result") {
    activeDialog = "result";
    dismissedResultRoomId = null;
    render();
  }
  if (action === "kick-player") {
    kickPlayer(event.target.closest("[data-player-id]")?.dataset.playerId || "");
  }
  if (action === "close-dialog") {
    if (activeDialog === "bid" || activeDialog === "fry") dismissedActionDialogKey = actionDialogKey();
    if (activeDialog === "result" || (!activeDialog && state?.stage === "finished")) dismissedResultRoomId = state?.roomId || null;
    if (activeDialog === "room-action-confirm") pendingRoomAction = "";
    if (activeDialog === "battle-hero") battleHeroPreviewPlayerId = "";
    activeDialog = null;
    render();
  }
  if (action === "toggle-card") {
    const cardId = cardIdFromEvent(event);
    if (shouldSuppressCardClick()) return;
    toggleCard(cardId);
  }
  if (action === "clear-selection") {
    if (event.target.closest("[data-card-id]")) return;
    selectedCardIds = new Set();
    render();
  }
});

document.addEventListener("pointerover", (event) => {
  if (event.target.closest?.('[data-action="load-player-history"]')) ensureTablePlayerStatistics();
});

document.addEventListener("focusin", (event) => {
  if (event.target.closest?.('[data-action="load-player-history"]')) ensureTablePlayerStatistics();
});

document.addEventListener("pointerdown", (event) => {
  if (event.target.closest("[data-card-id]")) beginDragSelect(event);
});

document.addEventListener("pointermove", continueDragSelect);
document.addEventListener("pointerup", endDragSelect);
document.addEventListener("pointercancel", endDragSelect);

document.addEventListener("visibilitychange", () => {
  if (document.hidden || !session) return;
  scheduleStateSync(0);
  if (!source) connectEvents();
});

window.addEventListener("online", () => {
  if (!session) return;
  scheduleStateSync(0);
  if (!source) connectEvents();
});

window.addEventListener("pageshow", () => {
  if (session) scheduleStateSync(0);
});

async function resume() {
  ensureAvatarFrameAssets();
  await refreshAuth().catch(() => {});
  if (!session) return render();
  try {
    applyState(await api(stateUrl(session)));
    connectEvents();
  } catch {
    const wasSpectating = Boolean(session?.spectator);
    clearSession();
    setMessage(wasSpectating ? "观战已结束，请重新选择房间和玩家。" : "本机没有可恢复的房间身份，请重新创建或加入。", true);
  }
  render();
}

resume();

async function claimAdvancedHero(unitId) {
  if (heroActionInFlight) return;
  heroActionInFlight = `advancement:${unitId}`;
  render();
  try {
    const data = await api("/api/heroes/advancement/claim", { method: "POST", body: JSON.stringify({ unitId }) });
    applyHeroMutationState(data.state);
    setMessage("进阶完成，SSR与专属碎片已到账，可立即升至2星");
  } catch (error) { setMessage(error.message || "进阶失败", true); }
  finally { heroActionInFlight = ""; render(); }
}

async function submitAdvancedHeroAction(action) {
  if (!session || isSpectating()) return;
  try {
    await roomAction(`/api/rooms/${session.roomId}/board-hero-skill`, {
      method: "POST", body: JSON.stringify({ playerId: session.playerId, token: session.token, action, cardIds: [...selectedCardIds] })
    });
    if (action !== "jie-denghuang-draw") selectedCardIds = new Set();
    render();
  } catch (error) { setMessage(error.message || "技能操作失败", true); }
}

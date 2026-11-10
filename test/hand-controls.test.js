import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
const controls = source.slice(source.indexOf("function renderHandMoreDialog()"), source.indexOf("function renderThrowDraft()"));
function render(action, overrides = {}) {
  const context = {
    action, state: { stage: "playing", currentTrick: { currentTurnPlayerName: "另一玩家" } },
    selectedCardIds: new Set(["a", "b"]), isSpectating: () => false,
    viewerAutoPlayEnabled: () => false, viewerPlayedCurrent: () => false,
    renderKaxiangControl: () => '<button data-action="hero-skill">英雄技能</button>',
    renderJiangwenTransferControl: () => "", renderAutoPlayControl: () => '<button data-action="auto-play">托管</button>',
    renderTauntControl: () => '<button data-action="taunt">嘲讽</button>', renderGameItemControl: () => "",
    selectedCountLabel: () => "已选2张", escapeHtml: (value) => String(value ?? ""), ...overrides
  };
  return vm.runInNewContext(`${controls}\nrenderHandControls(action)`, context);
}

test("spectators have no playable, skill or auto-play controls", () => {
  const html = render({ action: "play-selected", enabled: true }, { isSpectating: () => true });
  assert.match(html, /观战中/);
  assert.doesNotMatch(html, /<button/);
});

test("waiting players can clear preselection and use skills but cannot play", () => {
  const html = render(null, { viewerAutoPlayEnabled: () => true });
  assert.match(html, /data-action="clear-selection" >清空/);
  assert.match(html, /data-action="play-selected" disabled/);
  assert.match(html, /data-action="hero-skill"/);
  assert.match(html, /data-action="auto-play"/);
  assert.match(html, /等待另一玩家出牌/);
});

test("invalid play stays disabled with its reason while throw entry remains available", () => {
  const html = render({ action: "play-selected", enabled: false, reason: "本轮需跟3张", canEnterThrow: true });
  assert.match(html, /data-action="play-selected" disabled>出牌 · 2张/);
  assert.match(html, /data-action="enter-throw"/);
  assert.match(html, /role="status">本轮需跟3张/);
  assert.match(html, /data-action="open-hand-more"/);
});

test("throw confirmation follows draft validity independently of adding the selected cards", () => {
  const html = render({ throwMode: true, enabled: false, throwEnabled: true, reason: "不能加入此牌型" });
  assert.match(html, /data-action="add-throw-component" disabled/);
  assert.match(html, /data-action="confirm-throw" >确认甩牌/);
  assert.match(html, /data-action="cancel-throw"/);
  assert.doesNotMatch(html, /data-action="play-selected"/);
});

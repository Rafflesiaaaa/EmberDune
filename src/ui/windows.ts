import { EmberEvents } from '../core/events';
import {
  SPOT_BOSS_KILLS,
  WIN_POS_KEY,
  escapeHtml,
  formatNum,
} from '../core/utils';
import {
  CLASS_PASSIVES_CONFIG,
  CLASSES_CONFIG,
  FLOW_REQ_RANK,
  FLOW_SP_COST,
  SHARED_PASSIVES_CONFIG,
  SKILL_MAX_RANK,
  SKILL_RANK_ROMAN,
  getEffectiveSkill,
  getPassiveUpgradeCost,
  getSkillUpgradeCost,
} from '../data/classes';
import {
  ENHANCEMENT_LEVELS,
  GEAR_CATALOG,
  SLOT_LABELS,
  SLOTS_ORDER,
  WEAPON_SLOTS,
  getEnhanceLabel,
} from '../data/gear';
import { TERRITORIES_CONFIG } from '../data/world';
import { EmberAudio, updateSoundButtonLabel } from '../engine/audio';
import {
  claimCurrentQuest,
  executeEnhancement,
  resetClassSkillsFree,
} from '../engine/combat';
import {
  drawStickmanCharacter,
  pxClassPreview,
  pxIcon,
  pxSkillIcon,
  pxSpirit,
} from '../engine/pixelArt';
import { ROAM } from '../engine/roam';
import {
  clearBackupDirectory,
  decodeSaveBase64,
  downloadSaveJsonFile,
  encodeSaveBase64,
  importSaveJson,
  mergeLoadedState,
  pickBackupDirectory,
  saveGame,
  writeJsonSnapshotToFolder,
} from '../state/persistence';
import {
  calculatePlayerStats,
  clearedSpotCount,
  computeGearItemStats,
  curSpotCfg,
  curTerr,
  freshCombo,
  gameState,
  getAvailableSp,
  getBlackSpiritStageIndex,
  getBlackSpiritStageName,
  getSelectedEnhanceItem,
  getSkillExpForNextLevel,
  runtime,
  spotBossReady,
  syncAvailableSp,
  territoryBossUnlocked,
} from '../state/store';
import type {
  ClassId,
  GearInstance,
  GearSlot,
  GearStatsMap,
  LogFilter,
  PassiveConfig,
  SkillFilter,
  SpecMode,
  TabId,
} from '../types/game';
import {
  renderAdventureLog,
  showSpiritBubble,
  showToast,
  updateHudAndArenaOverlay,
  updateVaultStatusUI,
} from './hud';

type WinPosMap = Record<string, { x: number; y: number }>;

const WIN_SIZES: Record<TabId, { w: number; h: number }> = {
  character: { w: 740, h: 520 },
  inventory: { w: 780, h: 560 },
  worldmap: { w: 780, h: 520 },
  skills: { w: 840, h: 560 },
};

let winPos: WinPosMap = {};
try {
  winPos = JSON.parse(localStorage.getItem(WIN_POS_KEY) || '{}') || {};
} catch {
  winPos = {};
}
let topZ = 34;
let worldMapSelectedTerrIdx: number | null = null;
let windowsBound = false;

function saveWinPositions(): void {
  try {
    localStorage.setItem(WIN_POS_KEY, JSON.stringify(winPos));
  } catch {
    /* ignore */
  }
}

export const EmberWin = {
  wins(): NodeListOf<HTMLElement> {
    return document.querySelectorAll<HTMLElement>('.bdo-win');
  },

  el(name: TabId): HTMLElement | null {
    return document.querySelector<HTMLElement>(`.bdo-win[data-win="${name}"]`);
  },

  isOpen(name: TabId): boolean {
    const el = this.el(name);
    return !!el && !el.hidden;
  },

  open(name: TabId): void {
    const el = this.el(name);
    if (!el) return;

    runtime.activeTab = name;
    const sz = WIN_SIZES[name] || { w: 740, h: 520 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(sz.w, vw - 24);
    const h = Math.min(sz.h, vh - 88);

    const saved = winPos[name];
    let x = saved ? saved.x : Math.round((vw - w) * 0.5);
    let y = saved ? saved.y : Math.round(Math.max(60, (vh - h) * 0.45));
    x = Math.max(8, Math.min(vw - w - 8, x));
    y = Math.max(8, Math.min(vh - h - 8, y));

    el.style.width = `${w}px`;
    el.style.maxHeight = `${h}px`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.hidden = false;
    this.bringFront(el);

    syncBottomNavActiveStates();
    renderWindowByName(name);
  },

  close(name: TabId): void {
    const el = this.el(name);
    if (!el) return;
    el.hidden = true;
    syncBottomNavActiveStates();
  },

  toggle(name: TabId): void {
    if (this.isOpen(name)) this.close(name);
    else this.open(name);
  },

  closeAll(): void {
    this.wins().forEach((el) => {
      el.hidden = true;
    });
    syncBottomNavActiveStates();
  },

  bringFront(el: HTMLElement): void {
    this.wins().forEach((w) => w.classList.remove('is-front'));
    topZ += 1;
    el.style.zIndex = String(topZ);
    el.classList.add('is-front');
  },

  initDrag(): void {
    this.wins().forEach((winEl) => {
      const titleBar = winEl.querySelector<HTMLElement>('.bdo-win-title');
      if (!titleBar) return;

      winEl.addEventListener('pointerdown', () => this.bringFront(winEl));

      titleBar.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        this.bringFront(winEl);

        const startX = e.clientX;
        const startY = e.clientY;
        const rect = winEl.getBoundingClientRect();
        const origX = rect.left;
        const origY = rect.top;

        const onMove = (ev: PointerEvent) => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const nx = Math.max(8, Math.min(vw - rect.width - 8, origX + (ev.clientX - startX)));
          const ny = Math.max(8, Math.min(vh - 60, origY + (ev.clientY - startY)));
          winEl.style.left = `${Math.round(nx)}px`;
          winEl.style.top = `${Math.round(ny)}px`;
          const key = winEl.dataset.win;
          if (key) winPos[key] = { x: Math.round(nx), y: Math.round(ny) };
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          saveWinPositions();
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });
  },
};

function syncBottomNavActiveStates(): void {
  document.querySelectorAll<HTMLElement>('[data-tab-btn]').forEach((btn) => {
    const t = btn.dataset.tabBtn as TabId | undefined;
    btn.classList.toggle('hx-tab-on', !!t && EmberWin.isOpen(t));
  });
}

function formatStatsLine(stats: GearStatsMap): string {
  const parts: string[] = [];
  if (stats.ap) parts.push(`AP +${stats.ap}`);
  if (stats.aap) parts.push(`AAP +${stats.aap}`);
  if (stats.dp) parts.push(`DP +${stats.dp}`);
  if (stats.hp) parts.push(`HP +${stats.hp}`);
  if (stats.acc) parts.push(`ACC +${stats.acc}`);
  if (stats.eva) parts.push(`EVA +${stats.eva}`);
  if (stats.crit) parts.push(`Crit +${(stats.crit * 100).toFixed(1)}%`);
  if (stats.spd) parts.push(`Spd +${(stats.spd * 100).toFixed(1)}%`);
  return parts.join(' · ') || 'No bonuses';
}

export function renderCharacterTab(): void {
  const cls = CLASSES_CONFIG[gameState.classId];
  const pStats = calculatePlayerStats();

  // Draw character preview sprite
  const heroCvs = document.getElementById('char-hero-canvas') as HTMLCanvasElement | null;
  if (heroCvs) {
    const ctx = heroCvs.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, heroCvs.width, heroCvs.height);
      drawStickmanCharacter(ctx, heroCvs.width * 0.5, heroCvs.height - 10, {
        isPlayer: true,
        classId: gameState.classId,
        isAwakened: gameState.level >= 56 && gameState.specMode === 'awakening',
        isSuccession: gameState.level >= 56 && gameState.specMode === 'succession',
        scale: 1.35,
        phase: 0.4,
        attackProgress: 0,
        hitFlash: 0,
      });
    }
  }

  const spPreview = document.getElementById('char-spirit-preview');
  if (spPreview) {
    spPreview.innerHTML = `<img src="${pxSpirit(getBlackSpiritStageIndex() + 1)}" alt="Black Spirit" />`;
  }

  const titleEl = document.getElementById('char-class-title');
  const stageEl = document.getElementById('char-spirit-stage');
  const rotEl = document.getElementById('char-rotation-summary');
  if (titleEl) titleEl.textContent = `${cls.name} — Lv. ${gameState.level} (${cls.role})`;
  if (stageEl) stageEl.textContent = `Black Spirit: ${getBlackSpiritStageName()}`;
  if (rotEl) {
    rotEl.textContent =
      gameState.level >= 56 && gameState.specMode === 'awakening'
        ? `Awakening (${cls.awakeningWeaponName}): Priority Awakening -> A -> B -> C`
        : gameState.level >= 56 && gameState.specMode === 'succession'
          ? 'Succession: Prime Sequence A -> B -> C (+12% AP, +15% Acc, Twists)'
          : 'Pre-56 Combat: Sequence A -> B -> C';
  }

  const statsGrid = document.getElementById('char-stats-grid');
  if (statsGrid) {
    statsGrid.innerHTML = `
      <div class="hx-stat-cell"><span>Gear Score (GS)</span><span class="hx-amb">${pStats.gs}</span></div>
      <div class="hx-stat-cell"><span>Main AP</span><span>${pStats.ap}</span></div>
      <div class="hx-stat-cell"><span>Awakening AP</span><span>${pStats.aap}</span></div>
      <div class="hx-stat-cell"><span>Total DP</span><span>${pStats.dp}</span></div>
      <div class="hx-stat-cell"><span>Max HP</span><span>${formatNum(pStats.hp)}</span></div>
      <div class="hx-stat-cell"><span>Accuracy</span><span>${pStats.acc}</span></div>
      <div class="hx-stat-cell"><span>Evasion</span><span>${pStats.eva}</span></div>
      <div class="hx-stat-cell"><span>Crit Rate</span><span>${(pStats.crit * 100).toFixed(1)}%</span></div>
      <div class="hx-stat-cell"><span>Atk / Cast Spd</span><span>+${(pStats.spd * 100).toFixed(1)}%</span></div>
      <div class="hx-stat-cell"><span>HP Regen</span><span>${(pStats.hpRegen * 100).toFixed(1)}%/s</span></div>
    `;
  }

  const specPanel = document.getElementById('char-spec-panel');
  if (specPanel) {
    const unlocked56 = gameState.level >= 56;
    specPanel.innerHTML = `
      <div class="hx-dim" style="margin-bottom:8px">
        ${
          unlocked56
            ? 'You can freely switch between Awakening and Succession anytime at Lv. 56+.'
            : `Reach Character Lv. 56 (currently Lv. ${gameState.level}) to unlock Awakening &amp; Succession.`
        }
      </div>
      <div class="hx-spec-grid">
        <button id="btn-choose-awk" class="hx-spec-btn ${gameState.specMode === 'awakening' ? 'is-awk' : ''}" type="button" ${unlocked56 ? '' : 'disabled'}>
          <div style="color:var(--bdo-ember-hi);font-weight:700">AWAKENING</div>
          <div class="hx-dim" style="margin-top:4px">+12% AAP, unlocks ${escapeHtml(cls.awakeningWeaponName)} Sequence + Step 2 Awk Twist.</div>
        </button>
        <button id="btn-choose-suc" class="hx-spec-btn ${gameState.specMode === 'succession' ? 'is-suc' : ''}" type="button" ${unlocked56 ? '' : 'disabled'}>
          <div style="color:var(--bdo-steel-hi);font-weight:700">SUCCESSION</div>
          <div class="hx-dim" style="margin-top:4px">+12% AP, +15% Acc, upgrades Seq A/B/C into Prime skills.</div>
        </button>
      </div>
    `;
  }

  const loadoutGrid = document.getElementById('char-loadout-grid');
  if (loadoutGrid) {
    loadoutGrid.innerHTML = SLOTS_ORDER.map((slot) => {
      const item = gameState.equipped[slot];
      const lockedAwk = slot === 'awakening' && gameState.level < 56;
      if (!item) {
        return `
          <div class="hx-loadout-item" data-char-slot="${slot}">
            <div>
              <div class="hx-dim" style="font-size:10px">${SLOT_LABELS[slot]}</div>
              <div class="hx-dim">${lockedAwk ? 'Lv. 56 Lock' : 'Empty'}</div>
            </div>
          </div>`;
      }
      const tpl = GEAR_CATALOG[item.templateId];
      const enh = getEnhanceLabel(item.enhanceLevel);
      return `
        <div class="hx-loadout-item hx-t-${tpl.tier}" data-char-slot="${slot}" title="${escapeHtml(tpl.name)}">
          <img src="${pxIcon(tpl.id, tpl.tier)}" alt="" />
          <div style="min-width:0">
            <div class="hx-dim" style="font-size:10px">${SLOT_LABELS[slot]}</div>
            <div class="hx-iname">${enh ? `[${enh}] ` : ''}${escapeHtml(tpl.name)}</div>
          </div>
        </div>`;
    }).join('');
  }

  const chronGrid = document.getElementById('char-chronicle-grid');
  if (chronGrid) {
    const t = curTerr();
    const st = gameState.bossDropStreak[t.id] || 0;
    const dropPct = Math.round(Math.min(1, 0.2 * (st + 1)) * 100);
    chronGrid.innerHTML = `
      <div class="hx-stat-cell"><span>Total Kills</span><span>${formatNum(gameState.stats.totalKills)}</span></div>
      <div class="hx-stat-cell"><span>Bosses Slain</span><span>${formatNum(gameState.stats.totalBossKills)}</span></div>
      <div class="hx-stat-cell"><span>Enhancements</span><span>${formatNum(gameState.stats.totalEnhances)}</span></div>
      <div class="hx-stat-cell"><span>Skill Mastery</span><span>Lv. ${gameState.skillLevel}</span></div>
      <div class="hx-stat-cell"><span>Total SP Earned</span><span>${gameState.totalSp}</span></div>
      <div class="hx-stat-cell"><span>${escapeHtml(t.name)} Boss Drop</span><span class="hx-amb">${dropPct}%</span></div>
    `;
  }
}

export function renderEnhancementAnvil(): void {
  const fsBadge = document.getElementById('anvil-fs-badge');
  const targetBox = document.getElementById('enhance-target-box');
  const previewBox = document.getElementById('anvil-preview-box');
  const enhBtn = document.getElementById('btn-enhance-now') as HTMLButtonElement | null;
  const maxNotice = document.getElementById('anvil-max-notice');
  if (!targetBox || !previewBox || !enhBtn || !maxNotice) return;

  if (fsBadge) fsBadge.textContent = `FS +${gameState.currencies.failstacks}`;

  const item = getSelectedEnhanceItem();
  if (!item) {
    targetBox.innerHTML = '<div class="hx-dim">Select any gear piece to enhance.</div>';
    previewBox.innerHTML = '';
    enhBtn.classList.add('hidden');
    maxNotice.classList.add('hidden');
    return;
  }

  const tpl = GEAR_CATALOG[item.templateId];
  const curEnh = getEnhanceLabel(item.enhanceLevel);
  const curStats = computeGearItemStats(item);

  targetBox.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px">
      <img src="${pxIcon(tpl.id, tpl.tier)}" style="width:36px;height:36px;image-rendering:pixelated" alt="" />
      <div style="min-width:0;flex:1">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span class="hx-step">${SLOT_LABELS[tpl.slot]}</span>
          ${tpl.isBoss ? '<span class="hx-boss-tag">BOSS GEAR</span>' : ''}
        </div>
        <div class="hx-tname">${curEnh ? `[${curEnh}] ` : ''}${escapeHtml(tpl.name)}</div>
        <div class="hx-dim" style="margin-top:2px">${formatStatsLine(curStats)}</div>
      </div>
    </div>
  `;

  if (item.enhanceLevel >= 20) {
    previewBox.innerHTML = '';
    enhBtn.classList.add('hidden');
    maxNotice.classList.remove('hidden');
    return;
  }

  enhBtn.classList.remove('hidden');
  maxNotice.classList.add('hidden');

  const nextLv = item.enhanceLevel + 1;
  const lvCfg = ENHANCEMENT_LEVELS[nextLv];
  const nextStats = computeGearItemStats({ ...item, enhanceLevel: nextLv });
  const isWeapon = WEAPON_SLOTS.has(tpl.slot);
  const stoneKey = isWeapon ? 'blackStoneWeapon' : 'blackStoneArmor';
  const stoneName = isWeapon ? 'Weapon Black Stone' : 'Armor Black Stone';
  const chance = Math.min(0.95, lvCfg.baseChance + gameState.currencies.failstacks * 0.015);
  const hasStone = gameState.currencies[stoneKey] >= lvCfg.stones;
  const hasSilver = gameState.currencies.silver >= lvCfg.silver;
  const hasMem = gameState.currencies.memoryFragments >= lvCfg.mem;

  previewBox.innerHTML = `
    <div class="hx-chance">
      <span class="hx-big tabular-nums">${(chance * 100).toFixed(1)}%</span>
      <div>
        <div>Next Rank: <strong class="hx-amb">${getEnhanceLabel(nextLv)} (+${nextLv})</strong></div>
        <div class="hx-dim">Base ${(lvCfg.baseChance * 100).toFixed(0)}% + ${(gameState.currencies.failstacks * 1.5).toFixed(1)}% from Failstacks (+${lvCfg.fsGain} FS on fail)</div>
      </div>
    </div>
    ${
      item.enhanceLevel >= 16
        ? '<div class="hx-short" style="font-size:12px">Warning: Failing at +16 or higher downgrades 1 rank!</div>'
        : ''
    }
    <div class="hx-cost">
      <span>${stoneName}</span>
      <span class="${hasStone ? '' : 'hx-short'}">${formatNum(gameState.currencies[stoneKey])} / ${lvCfg.stones}</span>
    </div>
    <div class="hx-cost">
      <span>Silver</span>
      <span class="${hasSilver ? '' : 'hx-short'}">${formatNum(gameState.currencies.silver)} / ${formatNum(lvCfg.silver)}</span>
    </div>
    ${
      lvCfg.mem > 0
        ? `<div class="hx-cost"><span>Memory Fragments</span><span class="${hasMem ? '' : 'hx-short'}">${formatNum(gameState.currencies.memoryFragments)} / ${lvCfg.mem}</span></div>`
        : ''
    }
    <div class="hx-next">Next Stats: <strong>${formatStatsLine(nextStats)}</strong></div>
  `;

  enhBtn.disabled = !(hasStone && hasSilver && hasMem);
  enhBtn.textContent = `ENHANCE TO ${getEnhanceLabel(nextLv)}`;
}

export function renderInventoryTab(): void {
  const eqGrid = document.getElementById('equipped-gear-grid');
  const bagGrid = document.getElementById('inventory-bag-grid');
  const bagCount = document.getElementById('bag-count-label');
  const trashCount = document.getElementById('trash-count-text');
  const trashVal = document.getElementById('trash-val-text');
  const sellTrashBtn = document.getElementById('btn-sell-trash') as HTMLButtonElement | null;
  const autoSellChk = document.getElementById('chk-auto-sell') as HTMLInputElement | null;

  if (eqGrid) {
    eqGrid.innerHTML = SLOTS_ORDER.map((slot) => {
      const item = gameState.equipped[slot];
      const isSelected =
        gameState.enhanceSelection?.source === 'equipped' &&
        gameState.enhanceSelection?.key === slot;
      if (!item) {
        return `
          <div class="hx-card hx-empty-slot ${isSelected ? 'hx-sel' : ''}">
            <div class="hx-dim">${SLOT_LABELS[slot]}</div>
            <div class="hx-dim">${slot === 'awakening' && gameState.level < 56 ? 'Unlocks Lv.56' : 'Empty Slot'}</div>
          </div>`;
      }
      const tpl = GEAR_CATALOG[item.templateId];
      const stats = computeGearItemStats(item);
      const enh = getEnhanceLabel(item.enhanceLevel);
      return `
        <div class="hx-card hx-t-${tpl.tier} ${isSelected ? 'hx-sel' : ''}" data-select-equipped="${slot}">
          <div class="hx-row">
            <span class="hx-dim" style="font-size:10px">${SLOT_LABELS[slot]}</span>
            ${enh ? `<span class="hx-enh">${enh}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <img src="${pxIcon(tpl.id, tpl.tier)}" style="width:24px;height:24px;image-rendering:pixelated" alt="" />
            <div class="hx-iname">${escapeHtml(tpl.name)}</div>
          </div>
          <div class="hx-dim hx-stats" style="font-size:11px">${formatStatsLine(stats)}</div>
        </div>`;
    }).join('');
  }

  if (bagCount) bagCount.textContent = `${gameState.inventory.length} / 60`;
  if (trashCount) trashCount.textContent = formatNum(gameState.trashLoot.count);
  if (trashVal) trashVal.textContent = formatNum(gameState.trashLoot.value);
  if (sellTrashBtn) sellTrashBtn.disabled = gameState.trashLoot.count <= 0;
  if (autoSellChk) autoSellChk.checked = gameState.autoSellTrash;

  if (bagGrid) {
    if (!gameState.inventory.length) {
      bagGrid.innerHTML = '<div class="hx-empty">Your inventory bag is empty. Monsters and Bosses drop new gear!</div>';
    } else {
      bagGrid.innerHTML = gameState.inventory
        .map((item) => {
          const tpl = GEAR_CATALOG[item.templateId];
          if (!tpl) return '';
          const stats = computeGearItemStats(item);
          const enh = getEnhanceLabel(item.enhanceLevel);
          const isSelected =
            gameState.enhanceSelection?.source === 'inventory' &&
            gameState.enhanceSelection?.key === item.uid;
          return `
            <div class="hx-card hx-bagitem hx-t-${tpl.tier} ${isSelected ? 'hx-sel' : ''}">
              <div class="hx-row">
                <span class="hx-dim" style="font-size:10px">${SLOT_LABELS[tpl.slot]}</span>
                ${enh ? `<span class="hx-enh">${enh}</span>` : ''}
              </div>
              <div style="display:flex;align-items:center;gap:6px">
                <img src="${pxIcon(tpl.id, tpl.tier)}" style="width:24px;height:24px;image-rendering:pixelated" alt="" />
                <div class="hx-iname">${escapeHtml(tpl.name)}</div>
              </div>
              <div class="hx-dim hx-stats" style="font-size:11px">${formatStatsLine(stats)}</div>
              <div class="hx-acts">
                <button class="hx-sbtn hx-go" data-equip-uid="${item.uid}" type="button">Equip</button>
                <button class="hx-sbtn" data-anvil-uid="${item.uid}" type="button">Anvil</button>
                <button class="hx-sbtn hx-no" data-sell-uid="${item.uid}" type="button">Sell (${formatNum(tpl.sell)})</button>
              </div>
            </div>`;
        })
        .join('');
    }
  }

  renderEnhancementAnvil();
}

export function renderWorldMapTab(): void {
  const tabsRow = document.getElementById('territory-tabs-row');
  const terrHeader = document.getElementById('worldmap-terr-header');
  const riftBox = document.getElementById('worldmap-rift-box');
  const spotsGrid = document.getElementById('worldmap-spots-grid');
  if (!tabsRow || !terrHeader || !riftBox || !spotsGrid) return;

  if (worldMapSelectedTerrIdx === null || worldMapSelectedTerrIdx >= gameState.unlockedTerritories) {
    worldMapSelectedTerrIdx = gameState.territoryIndex;
  }

  const pStats = calculatePlayerStats();

  tabsRow.innerHTML = TERRITORIES_CONFIG.map((t, idx) => {
    const unlocked = idx < gameState.unlockedTerritories;
    const isSel = idx === worldMapSelectedTerrIdx;
    return `
      <button class="hx-terr-btn ${isSel ? 'is-on' : ''}" data-select-terr="${idx}" type="button" ${unlocked ? '' : 'disabled'}>
        <div style="font-weight:700;font-size:13px">${escapeHtml(t.name)}</div>
        <div class="hx-dim" style="font-size:11px">${unlocked ? `Rec GS ${t.recGS}` : 'Locked'}</div>
      </button>`;
  }).join('');

  const t = TERRITORIES_CONFIG[worldMapSelectedTerrIdx] || curTerr();
  const st = gameState.bossDropStreak[t.id] || 0;
  const dropPct = Math.round(Math.min(1, 0.2 * (st + 1)) * 100);
  const clearedSpots = clearedSpotCount(t.id);
  const terrReady = territoryBossUnlocked(t.id);

  terrHeader.innerHTML = `
    <div class="hx-body">
      <div class="hx-row" style="align-items:center;flex-wrap:wrap">
        <div>
          <strong style="font-size:16px;color:var(--bdo-gold-hi);font-family:var(--bdo-display)">${escapeHtml(t.name)}</strong>
          <span class="hx-dim" style="margin-left:8px">Rec GS: <strong class="${pStats.gs >= t.recGS ? 'hx-amb' : 'hx-short'}">${t.recGS}</strong> (Yours: ${pStats.gs})</span>
        </div>
        <div class="hx-dim">Boss Kills: <strong>${gameState.bossKills[t.id] || 0}</strong> · Next Boss Gear Drop: <strong class="hx-amb">${dropPct}%</strong></div>
      </div>
      <div class="hx-dim" style="margin-top:6px">${escapeHtml(t.desc)}</div>
    </div>
  `;

  const isHereTerr = gameState.territoryIndex === worldMapSelectedTerrIdx;
  const hasBoss = runtime.isBossFight || !!ROAM.getTelemetry().bossName;

  riftBox.innerHTML = `
    <div style="flex:1;min-width:0">
      <div style="font-family:var(--bdo-display);font-weight:700;color:var(--bdo-ember-hi)">DARK RIFT TERRITORY BOSS: ${escapeHtml(t.boss.name.toUpperCase())}</div>
      <div class="hx-dim">Cleared Spot Bosses: <strong>${clearedSpots} / ${t.spots.length}</strong> · Drops: ${t.boss.drops.map((id) => escapeHtml(GEAR_CATALOG[id]?.name || id)).join(', ')}</div>
    </div>
    <button id="btn-summon-terr-boss-map" class="hx-boss" type="button" ${terrReady && !hasBoss ? '' : 'disabled'}>
      ${terrReady ? (isHereTerr ? `Summon ${escapeHtml(t.boss.name)}` : 'Travel & Summon') : `Clear ${t.spots.length - clearedSpots} More Spot(s)`}
    </button>
  `;

  spotsGrid.innerHTML = t.spots
    .map((sp, sIdx) => {
      const isActive = isHereTerr && gameState.spotIndex === sIdx;
      const kills = gameState.spotKills[sp.id] || 0;
      const ready = kills >= SPOT_BOSS_KILLS;
      const cleared = !!gameState.spotBossCleared[sp.id];
      return `
        <div class="hx-spot-card ${isActive ? 'is-on' : ''}">
          <div>
            <div class="hx-row" style="align-items:center">
              <strong style="font-family:var(--bdo-display);color:var(--bdo-gold-hi)">${escapeHtml(sp.name)}</strong>
              <span class="hx-enh">Lv.${sp.lv}</span>
            </div>
            <div class="hx-dim" style="margin-top:4px">HP ${formatNum(sp.hp)} · AP ${sp.ap} · DP ${sp.dp}</div>
            <div class="hx-dim" style="margin-top:4px">Drops: ${sp.drops.map((d) => escapeHtml(GEAR_CATALOG[d]?.name || d)).join(', ')}</div>
          </div>

          <div class="hx-spot-boss">
            <div class="hx-row">
              <span>Spot Boss: <strong>${escapeHtml(sp.sb.name)}</strong></span>
              <span class="tabular-nums">${Math.min(SPOT_BOSS_KILLS, kills)}/${SPOT_BOSS_KILLS}${cleared ? ' · <span class="hx-cleared">Cleared</span>' : ''}</span>
            </div>
            <div class="hx-track"><div class="hx-fill" style="width:${Math.min(100, (kills / SPOT_BOSS_KILLS) * 100).toFixed(0)}%"></div></div>
            <div style="display:flex;gap:6px;margin-top:4px">
              <button class="hx-btn hx-sm" style="flex:1" data-travel-spot="${worldMapSelectedTerrIdx}:${sIdx}" type="button" ${isActive ? 'disabled' : ''}>
                ${isActive ? 'Farming Here' : 'Travel'}
              </button>
              <button class="hx-boss" style="flex:1" data-summon-spot="${worldMapSelectedTerrIdx}:${sIdx}" type="button" ${ready && !hasBoss ? '' : 'disabled'}>
                ${ready ? 'Summon Boss' : `${SPOT_BOSS_KILLS - Math.min(SPOT_BOSS_KILLS, kills)} Left`}
              </button>
            </div>
          </div>
        </div>`;
    })
    .join('');
}

export function renderSkillsTab(): void {
  const cls = CLASSES_CONFIG[gameState.classId];
  const spAvail = getAvailableSp();
  const isAwkUnlocked = gameState.level >= 56 && gameState.specMode === 'awakening';

  const spHeader = document.getElementById('skills-sp-header');
  if (spHeader) {
    spHeader.innerHTML = `
      <div class="st-sp-box">
        <div class="st-sp-chip">Available SP: <strong>${spAvail}</strong></div>
        <div class="st-sp-chip">Total SP: <strong>${gameState.totalSp}</strong></div>
        <div class="st-sp-chip">Spec: <strong>${gameState.level >= 56 ? (gameState.specMode === 'none' ? 'Unchosen (Open Char)' : gameState.specMode.toUpperCase()) : 'Pre-56'}</strong></div>
      </div>
      <button id="btn-reset-skills" class="st-reset-btn" type="button">Reset All SP (Free)</button>
    `;
  }

  const expCard = document.getElementById('skills-exp-card');
  if (expCard) {
    const nextSk = getSkillExpForNextLevel(gameState.skillLevel);
    const pct = Math.min(100, (gameState.skillExp / nextSk) * 100);
    expCard.innerHTML = `
      <strong>Skill Mastery Lv.${gameState.skillLevel}</strong>
      <div class="hx-track"><div class="hx-fill hx-skxp" style="width:${pct.toFixed(1)}%"></div></div>
      <span class="tabular-nums">${formatNum(gameState.skillExp)} / ${formatNum(nextSk)} (+2 SP/Lv)</span>
      <span class="st-prio">Priority: <strong>${isAwkUnlocked ? 'Awk -> A -> B -> C' : 'A -> B -> C'}</strong></span>
    `;
  }

  const filterBar = document.getElementById('skills-filter-bar');
  if (filterBar) {
    const tabs: Array<{ key: SkillFilter; label: string; awk?: boolean }> = [
      { key: 'all', label: 'All Trees' },
      ...(isAwkUnlocked ? [{ key: 'awakening' as SkillFilter, label: 'Awakening', awk: true }] : []),
      { key: 'A', label: 'Sequence A' },
      { key: 'B', label: 'Sequence B' },
      { key: 'C', label: 'Sequence C' },
      { key: 'passives', label: 'Passives' },
    ];
    filterBar.innerHTML = tabs
      .map(
        (t) =>
          `<button class="st-fbtn ${t.awk ? 'is-awk' : ''} ${runtime.skillFilter === t.key ? 'is-on' : ''}" data-skill-filter="${t.key}" type="button">${t.label}</button>`,
      )
      .join('');
  }

  const container = document.getElementById('skills-sequences-container');
  if (!container) return;

  const seqKeys: Array<'awakening' | 'A' | 'B' | 'C'> = [];
  if (runtime.skillFilter === 'all') {
    if (isAwkUnlocked) seqKeys.push('awakening');
    seqKeys.push('A', 'B', 'C');
  } else if (
    runtime.skillFilter === 'awakening' ||
    runtime.skillFilter === 'A' ||
    runtime.skillFilter === 'B' ||
    runtime.skillFilter === 'C'
  ) {
    if (runtime.skillFilter !== 'awakening' || isAwkUnlocked) {
      seqKeys.push(runtime.skillFilter);
    }
  }

  let html = seqKeys
    .map((seqKey) => {
      const seq = cls.sequences[seqKey];
      if (!seq) return '';
      const prioLabel = seq.isAwakening ? 'Priority #1' : seqKey === 'A' ? 'Primary' : seqKey === 'B' ? 'Secondary' : 'Tertiary';
      return `
        <div class="st-seq ${seq.isAwakening ? 'is-awk' : ''}">
          <div class="st-seq-head">
            <div class="st-seq-title">
              <span class="st-tag">${seq.isAwakening ? 'AWAKENING' : `SEQ ${seq.key}`}</span>
              <span>${escapeHtml(seq.name)}</span>
              <span class="st-sub">${escapeHtml(seq.subtitle)}</span>
            </div>
            <div class="st-seq-right">
              <span class="st-prio-tag">${prioLabel}</span>
            </div>
          </div>
          <div class="st-chain">
            ${seq.skills
              .map((rawSk, idx) => {
                const eff = getEffectiveSkill(rawSk, gameState.classId, gameState.specMode, gameState.level);
                const rank = gameState.skillLevels[rawSk.id] || 0;
                const learned = rank > 0;
                const lvOk = gameState.level >= rawSk.unlockLv && (!rawSk.isAwakening || isAwkUnlocked);
                const prevLearned = idx === 0 || (gameState.skillLevels[seq.skills[idx - 1].id] || 0) > 0;
                const cost = getSkillUpgradeCost(rank);
                const canUpgrade = lvOk && prevLearned && rank < SKILL_MAX_RANK && spAvail >= cost;
                const flowUnlocked = !!gameState.flowUnlocks[rawSk.id];
                const flowReady = rank >= FLOW_REQ_RANK;
                const canUnlockFlow = !flowUnlocked && flowReady && spAvail >= FLOW_SP_COST;
                const twistBadge = eff.twistKind
                  ? `<span class="st-twist-badge ${eff.twistKind === 'awakening' ? 'is-awk' : 'is-suc'}">${eff.twistKind === 'awakening' ? 'AWK' : 'PRIME'}</span>`
                  : '';

                return `
                  <div class="st-col ${learned ? '' : 'is-locked-col'}">
                    <div class="st-node ${learned ? 'is-learned' : ''} ${lvOk ? '' : 'is-lvlocked'}">
                      <div class="st-node-top">
                        <span class="st-step-lbl">Step ${idx + 1}</span>
                        <span class="st-lv-badge ${lvOk ? '' : 'is-missing'}">Lv.${rawSk.unlockLv}</span>
                      </div>
                      <div class="st-node-id">
                        <img src="${pxSkillIcon(rawSk.id, cls.accentHex)}" alt="" />
                        <div style="min-width:0">
                          <div class="st-node-name">${escapeHtml(eff.name)}${twistBadge}</div>
                          <div class="st-node-rank">Rank ${SKILL_RANK_ROMAN[rank] || 'Locked'} (${rank}/${SKILL_MAX_RANK})</div>
                        </div>
                      </div>
                      <div class="st-node-stats">${(eff.mult * 100).toFixed(0)}% DMG · CD ${eff.cd}s · ${eff.aoe ? 'AoE' : 'Single'}</div>
                      <div class="st-node-desc">${escapeHtml(eff.desc)}</div>
                      <button class="st-btn ${rank >= SKILL_MAX_RANK ? 'is-max' : ''}" data-upgrade-skill="${rawSk.id}" type="button" ${canUpgrade ? '' : 'disabled'}>
                        ${
                          rank >= SKILL_MAX_RANK
                            ? 'MAX RANK'
                            : !lvOk
                              ? `Need Lv.${rawSk.unlockLv}`
                              : !prevLearned
                                ? `Need Step ${idx}`
                                : `${learned ? 'Rank Up' : 'Learn'} (${cost} SP)`
                        }
                      </button>
                    </div>
                    <div class="st-stem ${flowReady ? 'is-ready' : ''}"></div>
                    <div class="st-flow ${flowUnlocked ? 'is-open' : ''}">
                      <div class="st-flow-title">
                        <span>${escapeHtml(rawSk.flow.name)}</span>
                        <span>${flowUnlocked ? 'Active' : `R${FLOW_REQ_RANK}+`}</span>
                      </div>
                      <div class="st-flow-desc">${escapeHtml(rawSk.flow.desc)}</div>
                      <button class="st-f-btn ${flowUnlocked ? 'is-active' : ''}" data-unlock-flow="${rawSk.id}" type="button" ${canUnlockFlow ? '' : 'disabled'}>
                        ${flowUnlocked ? 'FLOW UNLOCKED' : `Unlock Flow (${FLOW_SP_COST} SP)`}
                      </button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>`;
    })
    .join('');

  if (runtime.skillFilter === 'all' || runtime.skillFilter === 'passives') {
    const classPassives = CLASS_PASSIVES_CONFIG[gameState.classId] || [];
    const renderPassives = (list: PassiveConfig[], isClass: boolean) =>
      list
        .map((p) => {
          const rank = gameState.passives[p.id] || 0;
          const cost = getPassiveUpgradeCost(rank, p);
          const isMax = rank >= p.maxRank;
          const canBuy = !isMax && spAvail >= cost;
          return `
            <div class="st-pass-card ${isClass ? 'is-class' : ''} ${rank > 0 ? 'is-learned' : ''}">
              <div>
                <div class="hx-row" style="align-items:center">
                  <strong style="font-size:13px;color:var(--bdo-gold-hi)">${escapeHtml(p.name)}</strong>
                  <span class="st-node-rank">${rank}/${p.maxRank}</span>
                </div>
                <div class="hx-dim" style="margin-top:4px">${escapeHtml(p.desc)}</div>
              </div>
              <button class="st-btn ${isMax ? 'is-max' : ''}" data-upgrade-passive="${p.id}" type="button" ${canBuy ? '' : 'disabled'}>
                ${isMax ? 'MAX RANK' : `${rank > 0 ? 'Upgrade' : 'Learn'} (${cost} SP)`}
              </button>
            </div>`;
        })
        .join('');

    html += `
      <div class="st-seq">
        <div class="st-seq-head">
          <div class="st-seq-title">
            <span class="st-tag">PASSIVES</span>
            <span>${escapeHtml(cls.name)} Mastery &amp; Combat Conditioning</span>
          </div>
        </div>
        <div class="st-pass-grid">
          ${renderPassives(classPassives, true)}
          ${renderPassives(SHARED_PASSIVES_CONFIG, false)}
        </div>
      </div>`;
  }

  container.innerHTML = html;
}

function renderWindowByName(name: TabId): void {
  if (name === 'character') renderCharacterTab();
  else if (name === 'inventory') renderInventoryTab();
  else if (name === 'worldmap') renderWorldMapTab();
  else if (name === 'skills') renderSkillsTab();
}

export function switchToTab(name: TabId): void {
  EmberWin.open(name);
}

export function openClassSelectionModal(): void {
  const modal = document.getElementById('modal-class-select');
  const grid = document.getElementById('class-select-grid');
  if (!modal || !grid) return;

  grid.innerHTML = (Object.keys(CLASSES_CONFIG) as ClassId[])
    .map((cid) => {
      const cls = CLASSES_CONFIG[cid];
      const active = gameState.classId === cid;
      return `
        <div class="hx-class-card ${active ? 'is-on' : ''}">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
              <img src="${pxClassPreview(cid, active && gameState.level >= 56 && gameState.specMode === 'awakening' ? 1 : 0).toDataURL()}" style="width:42px;height:48px;image-rendering:pixelated" alt="" />
              <div>
                <div style="font:700 15px/1.1 var(--bdo-display);color:var(--bdo-gold-hi)">${escapeHtml(cls.name)}</div>
                <div class="hx-dim">${escapeHtml(cls.role)} · ${escapeHtml(cls.awakeningWeaponName)}</div>
              </div>
            </div>
            <div class="hx-dim" style="font-size:12px;line-height:1.4">${escapeHtml(cls.description)}</div>
          </div>
          <button class="hx-btn hx-wide" data-pick-class="${cid}" type="button">
            ${active ? 'Current Class' : `Select ${escapeHtml(cls.name)}`}
          </button>
        </div>`;
    })
    .join('');

  modal.classList.remove('hidden');
}

export function refreshFullUI(): void {
  updateHudAndArenaOverlay();
  if (EmberWin.isOpen('character')) renderCharacterTab();
  if (EmberWin.isOpen('inventory')) renderInventoryTab();
  if (EmberWin.isOpen('worldmap')) renderWorldMapTab();
  if (EmberWin.isOpen('skills')) renderSkillsTab();

  const speedBtn = document.getElementById('btn-speed-toggle');
  if (speedBtn) speedBtn.textContent = `${runtime.simSpeed}x`;
  updateSoundButtonLabel();
  updateVaultStatusUI();
}

function setSpecMode(mode: SpecMode): void {
  if (gameState.level < 56) return;
  gameState.specMode = mode;
  const cls = CLASSES_CONFIG[gameState.classId];
  if (mode === 'awakening' && !gameState.equipped.awakening) {
    gameState.equipped.awakening = {
      uid: 'itm_awk_' + Date.now().toString(36),
      templateId: 'sura_awk',
      enhanceLevel: 0,
    };
  }
  if (mode === 'awakening') {
    const firstAwk = cls.sequences.awakening.skills[0];
    if (firstAwk && (gameState.skillLevels[firstAwk.id] || 0) <= 0) {
      gameState.skillLevels[firstAwk.id] = 1;
    }
  }
  runtime.combo = freshCombo(mode === 'awakening' ? 'awakening' : 'A');
  showToast(
    mode === 'awakening'
      ? `Awakening active! Wielding ${cls.awakeningWeaponName}.`
      : 'Succession active! Prime skill enhancements enabled.',
    'boss',
  );
  saveGame(true);
  refreshFullUI();
}

export function bindGameUIEvents(
  openMenuFn: () => void,
  onHardResetFn: () => void,
): void {
  if (windowsBound) return;
  windowsBound = true;

  EmberWin.initDrag();

  // Window close buttons & bottom nav
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;

    const closeWinBtn = t.closest<HTMLElement>('[data-win-close]');
    if (closeWinBtn?.dataset.winClose) {
      EmberWin.close(closeWinBtn.dataset.winClose as TabId);
      return;
    }

    const tabBtn = t.closest<HTMLElement>('[data-tab-btn]');
    if (tabBtn?.dataset.tabBtn) {
      EmberWin.toggle(tabBtn.dataset.tabBtn as TabId);
      return;
    }

    // Character slot click -> jump to Inventory/Anvil
    const charSlot = t.closest<HTMLElement>('[data-char-slot]');
    if (charSlot?.dataset.charSlot) {
      const slot = charSlot.dataset.charSlot as GearSlot;
      if (gameState.equipped[slot]) {
        gameState.enhanceSelection = { source: 'equipped', key: slot };
      }
      EmberWin.open('inventory');
      return;
    }

    // Inventory select equipped
    const eqCard = t.closest<HTMLElement>('[data-select-equipped]');
    if (eqCard?.dataset.selectEquipped) {
      const slot = eqCard.dataset.selectEquipped as GearSlot;
      if (gameState.equipped[slot]) {
        gameState.enhanceSelection = { source: 'equipped', key: slot };
        renderInventoryTab();
      }
      return;
    }

    // Bag actions
    const equipBtn = t.closest<HTMLElement>('[data-equip-uid]');
    if (equipBtn?.dataset.equipUid) {
      const uid = equipBtn.dataset.equipUid;
      const idx = gameState.inventory.findIndex((i) => i.uid === uid);
      if (idx !== -1) {
        const item = gameState.inventory[idx];
        const tpl = GEAR_CATALOG[item.templateId];
        if (tpl.slot === 'awakening' && gameState.level < 56) {
          showToast('Awakening Weapon unlocks at Character Lv. 56.', 'error');
          return;
        }
        const prev = gameState.equipped[tpl.slot];
        gameState.equipped[tpl.slot] = item;
        gameState.inventory.splice(idx, 1);
        if (prev) gameState.inventory.push(prev);
        gameState.enhanceSelection = { source: 'equipped', key: tpl.slot };
        showToast(`Equipped ${tpl.name}!`, 'success');
        saveGame(true);
        refreshFullUI();
      }
      return;
    }

    const anvilBtn = t.closest<HTMLElement>('[data-anvil-uid]');
    if (anvilBtn?.dataset.anvilUid) {
      gameState.enhanceSelection = { source: 'inventory', key: anvilBtn.dataset.anvilUid };
      renderInventoryTab();
      return;
    }

    const sellBtn = t.closest<HTMLElement>('[data-sell-uid]');
    if (sellBtn?.dataset.sellUid) {
      const uid = sellBtn.dataset.sellUid;
      const idx = gameState.inventory.findIndex((i) => i.uid === uid);
      if (idx !== -1) {
        const item = gameState.inventory[idx];
        const tpl = GEAR_CATALOG[item.templateId];
        const val = (tpl?.sell || 400) + item.enhanceLevel * 250;
        gameState.currencies.silver += val;
        gameState.inventory.splice(idx, 1);
        if (
          gameState.enhanceSelection?.source === 'inventory' &&
          gameState.enhanceSelection?.key === uid
        ) {
          gameState.enhanceSelection = { source: 'equipped', key: 'mainhand' };
        }
        showToast(`Sold ${tpl?.name || 'item'} for ${formatNum(val)} Silver.`, 'info');
        saveGame(true);
        refreshFullUI();
      }
      return;
    }

    // World Map territory select
    const terrTab = t.closest<HTMLElement>('[data-select-terr]');
    if (terrTab?.dataset.selectTerr !== undefined) {
      const idx = Number(terrTab.dataset.selectTerr);
      if (idx >= 0 && idx < gameState.unlockedTerritories) {
        worldMapSelectedTerrIdx = idx;
        renderWorldMapTab();
      }
      return;
    }

    // World Map travel
    const travelBtn = t.closest<HTMLElement>('[data-travel-spot]');
    if (travelBtn?.dataset.travelSpot) {
      const [tIdx, sIdx] = travelBtn.dataset.travelSpot.split(':').map(Number);
      gameState.territoryIndex = tIdx;
      gameState.spotIndex = sIdx;
      ROAM.onSpotChanged();
      EmberAudio.sync();
      showToast(`Traveled to ${curTerr().name} — ${curSpotCfg().name}.`, 'info');
      saveGame(true);
      refreshFullUI();
      return;
    }

    // World Map summon spot boss
    const spotBossMapBtn = t.closest<HTMLElement>('[data-summon-spot]');
    if (spotBossMapBtn?.dataset.summonSpot) {
      const [tIdx, sIdx] = spotBossMapBtn.dataset.summonSpot.split(':').map(Number);
      if (gameState.territoryIndex !== tIdx || gameState.spotIndex !== sIdx) {
        gameState.territoryIndex = tIdx;
        gameState.spotIndex = sIdx;
        ROAM.onSpotChanged();
      }
      if (ROAM.startBoss('spot')) {
        EmberWin.close('worldmap');
        EmberAudio.sync();
      }
      return;
    }

    // Skill Filter
    const skFBtn = t.closest<HTMLElement>('[data-skill-filter]');
    if (skFBtn?.dataset.skillFilter) {
      runtime.skillFilter = skFBtn.dataset.skillFilter as SkillFilter;
      renderSkillsTab();
      return;
    }

    // Upgrade Skill
    const upgSk = t.closest<HTMLElement>('[data-upgrade-skill]');
    if (upgSk?.dataset.upgradeSkill) {
      const skId = upgSk.dataset.upgradeSkill;
      const curRank = gameState.skillLevels[skId] || 0;
      const cost = getSkillUpgradeCost(curRank);
      if (curRank < SKILL_MAX_RANK && getAvailableSp() >= cost) {
        gameState.skillLevels[skId] = curRank + 1;
        syncAvailableSp();
        saveGame(true);
        refreshFullUI();
      }
      return;
    }

    // Unlock Flow
    const flowBtn = t.closest<HTMLElement>('[data-unlock-flow]');
    if (flowBtn?.dataset.unlockFlow) {
      const skId = flowBtn.dataset.unlockFlow;
      if (!gameState.flowUnlocks[skId] && (gameState.skillLevels[skId] || 0) >= FLOW_REQ_RANK && getAvailableSp() >= FLOW_SP_COST) {
        gameState.flowUnlocks[skId] = true;
        syncAvailableSp();
        showToast('Flow extension unlocked!', 'success');
        saveGame(true);
        refreshFullUI();
      }
      return;
    }

    // Upgrade Passive
    const passBtn = t.closest<HTMLElement>('[data-upgrade-passive]');
    if (passBtn?.dataset.upgradePassive) {
      const pid = passBtn.dataset.upgradePassive;
      const all = [...SHARED_PASSIVES_CONFIG, ...(CLASS_PASSIVES_CONFIG[gameState.classId] || [])];
      const pCfg = all.find((x) => x.id === pid);
      if (!pCfg) return;
      const curRank = gameState.passives[pid] || 0;
      const cost = getPassiveUpgradeCost(curRank, pCfg);
      if (curRank < pCfg.maxRank && getAvailableSp() >= cost) {
        gameState.passives[pid] = curRank + 1;
        syncAvailableSp();
        saveGame(true);
        refreshFullUI();
      }
      return;
    }

    // Class pick
    const pickCls = t.closest<HTMLElement>('[data-pick-class]');
    if (pickCls?.dataset.pickClass) {
      const cid = pickCls.dataset.pickClass as ClassId;
      gameState.classId = cid;
      gameState.hasChosenClass = true;
      const cls = CLASSES_CONFIG[cid];
      const opener = cls.sequences.A.skills[0];
      if (opener && (gameState.skillLevels[opener.id] || 0) <= 0) {
        gameState.skillLevels[opener.id] = 1;
      }
      syncAvailableSp();
      runtime.combo = freshCombo();
      runtime.playerHp = calculatePlayerStats().hp;
      document.getElementById('modal-class-select')?.classList.add('hidden');
      showToast(`Class changed to ${cls.name}!`, 'success');
      saveGame(true);
      refreshFullUI();
      return;
    }

    // Speed buttons in Settings
    const spdBtn = t.closest<HTMLElement>('[data-set-speed]');
    if (spdBtn?.dataset.setSpeed) {
      runtime.simSpeed = Number(spdBtn.dataset.setSpeed) || 1;
      refreshFullUI();
      return;
    }

    // Spec buttons in Character
    if (t.closest('#btn-choose-awk')) {
      setSpecMode('awakening');
      return;
    }
    if (t.closest('#btn-choose-suc')) {
      setSpecMode('succession');
      return;
    }
    if (t.closest('#btn-reset-skills')) {
      resetClassSkillsFree();
      return;
    }
    if (t.closest('#btn-summon-terr-boss-map')) {
      const idx = worldMapSelectedTerrIdx ?? gameState.territoryIndex;
      if (gameState.territoryIndex !== idx) {
        gameState.territoryIndex = idx;
        gameState.spotIndex = 0;
        ROAM.onSpotChanged();
      }
      if (ROAM.startBoss('terr')) {
        EmberWin.close('worldmap');
        EmberAudio.sync();
      }
      return;
    }
  });

  // Top HUD controls
  document.getElementById('arena-sp-pill')?.addEventListener('click', () => EmberWin.open('skills'));
  document.getElementById('btn-claim-quest')?.addEventListener('click', claimCurrentQuest);
  document.getElementById('btn-speed-toggle')?.addEventListener('click', () => {
    const speeds = [1, 2, 4, 8];
    const nextIdx = (speeds.indexOf(runtime.simSpeed) + 1) % speeds.length;
    runtime.simSpeed = speeds[nextIdx];
    refreshFullUI();
  });
  document.getElementById('btn-sound-toggle')?.addEventListener('click', () => {
    EmberAudio.unlock();
    const cur = EmberAudio.get();
    if (cur.music || cur.sfx) {
      EmberAudio.set({ music: false, sfx: false });
    } else {
      EmberAudio.set({ music: true, sfx: true });
    }
    updateSoundButtonLabel();
  });

  document.getElementById('btn-dev-workbench')?.addEventListener('click', () => {
    EmberEvents.emit('dev:workbenchToggle', {});
  });
  document.getElementById('btn-open-settings')?.addEventListener('click', () => {
    updateVaultStatusUI();
    document.getElementById('modal-settings')?.classList.remove('hidden');
  });
  document.getElementById('btn-open-menu')?.addEventListener('click', () => {
    saveGame(true);
    openMenuFn();
  });

  // Stage buttons
  document.getElementById('arena-summon-boss-btn')?.addEventListener('click', () => {
    if (ROAM.startBoss('spot')) EmberAudio.sync();
  });
  document.getElementById('arena-summon-terr-btn')?.addEventListener('click', () => {
    if (ROAM.startBoss('terr')) EmberAudio.sync();
  });
  document.getElementById('btn-spirit-talk')?.addEventListener('click', () => {
    showSpiritBubble();
  });

  // Adventure Log toggle & filters
  document.getElementById('arena-log-widget')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const fBtn = target.closest<HTMLElement>('[data-log-filter]');
    if (fBtn?.dataset.logFilter) {
      e.stopPropagation();
      runtime.logFilter = fBtn.dataset.logFilter as LogFilter;
      document.querySelectorAll<HTMLElement>('[data-log-filter]').forEach((b) => {
        b.classList.toggle('is-on', b.dataset.logFilter === runtime.logFilter);
      });
      renderAdventureLog();
      return;
    }
    if (target.closest('#btn-clear-log')) {
      e.stopPropagation();
      runtime.logs = [];
      renderAdventureLog();
      return;
    }
    if (!target.closest('.hx-log-list')) {
      runtime.logExpanded = !runtime.logExpanded;
      renderAdventureLog();
    }
  });

  // Character & Inventory controls
  document.getElementById('btn-open-class-modal')?.addEventListener('click', openClassSelectionModal);
  document.getElementById('btn-close-class-modal')?.addEventListener('click', () => {
    document.getElementById('modal-class-select')?.classList.add('hidden');
  });
  document.getElementById('btn-enhance-now')?.addEventListener('click', executeEnhancement);
  document.getElementById('btn-sell-trash')?.addEventListener('click', () => {
    if (gameState.trashLoot.count <= 0) return;
    const earned = gameState.trashLoot.value;
    gameState.currencies.silver += earned;
    gameState.trashLoot.count = 0;
    gameState.trashLoot.value = 0;
    showToast(`Sold all trash loot for ${formatNum(earned)} Silver!`, 'success');
    saveGame(true);
    refreshFullUI();
  });
  document.getElementById('chk-auto-sell')?.addEventListener('change', (e) => {
    gameState.autoSellTrash = (e.target as HTMLInputElement).checked;
    saveGame(true);
  });

  // Offline modal
  document.getElementById('btn-claim-offline')?.addEventListener('click', () => {
    document.getElementById('modal-offline')?.classList.add('hidden');
    refreshFullUI();
  });

  // Settings modal & Save Vault
  document.getElementById('btn-close-settings')?.addEventListener('click', () => {
    document.getElementById('modal-settings')?.classList.add('hidden');
  });
  const autoBossChk = document.getElementById('chk-auto-spot-boss') as HTMLInputElement | null;
  if (autoBossChk) {
    autoBossChk.checked = ROAM.autoBossEnabled();
    autoBossChk.addEventListener('change', () => {
      ROAM.setAutoBoss(autoBossChk.checked);
    });
  }
  const musicBtn = document.getElementById('btn-set-music');
  const sfxBtn = document.getElementById('btn-set-sfx');
  const syncAudioModalBtns = () => {
    const a = EmberAudio.get();
    if (musicBtn) musicBtn.textContent = `Music: ${a.music ? 'On' : 'Off'}`;
    if (sfxBtn) sfxBtn.textContent = `SFX: ${a.sfx ? 'On' : 'Off'}`;
  };
  syncAudioModalBtns();
  musicBtn?.addEventListener('click', () => {
    EmberAudio.unlock();
    EmberAudio.set({ music: !EmberAudio.get().music });
    syncAudioModalBtns();
    updateSoundButtonLabel();
  });
  sfxBtn?.addEventListener('click', () => {
    EmberAudio.unlock();
    EmberAudio.set({ sfx: !EmberAudio.get().sfx });
    syncAudioModalBtns();
    updateSoundButtonLabel();
  });

  document.getElementById('btn-open-dev-from-settings')?.addEventListener('click', () => {
    document.getElementById('modal-settings')?.classList.add('hidden');
    EmberEvents.emit('dev:workbenchToggle', { open: true });
  });

  document.getElementById('btn-save-now')?.addEventListener('click', () => saveGame(false));
  document.getElementById('btn-download-json')?.addEventListener('click', () => {
    downloadSaveJsonFile();
    showToast('Downloaded JSON save snapshot!', 'success');
  });

  const jsonInput = document.getElementById('input-import-json') as HTMLInputElement | null;
  document.getElementById('btn-import-json-trigger')?.addEventListener('click', () => {
    jsonInput?.click();
  });
  jsonInput?.addEventListener('change', async () => {
    const file = jsonInput.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = importSaveJson(txt);
      mergeLoadedState(parsed);
      runtime.playerHp = calculatePlayerStats().hp;
      ROAM.onSpotChanged();
      saveGame(true);
      refreshFullUI();
      showToast(`Imported save file: ${file.name}`, 'success');
    } catch {
      showToast('Invalid JSON or Base64 save file.', 'error');
    } finally {
      jsonInput.value = '';
    }
  });

  document.getElementById('btn-pick-backup-folder')?.addEventListener('click', async () => {
    try {
      const name = await pickBackupDirectory();
      showToast(`Auto-backup connected to folder: ${name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Folder backup cancelled.', 'info');
    }
  });
  document.getElementById('btn-write-backup-now')?.addEventListener('click', async () => {
    try {
      await writeJsonSnapshotToFolder();
      showToast('Wrote emberdune-latest.json to backup folder.', 'success');
    } catch {
      showToast('Failed to write backup snapshot.', 'error');
    }
  });
  document.getElementById('btn-disconnect-backup')?.addEventListener('click', () => {
    clearBackupDirectory();
    showToast('Backup folder disconnected.', 'info');
  });

  const saveTa = document.getElementById('settings-save-textarea') as HTMLTextAreaElement | null;
  document.getElementById('btn-export-save')?.addEventListener('click', async () => {
    if (!saveTa) return;
    const b64 = encodeSaveBase64();
    saveTa.value = b64;
    saveTa.select();
    try {
      await navigator.clipboard.writeText(b64);
      showToast('Save string exported & copied to clipboard!', 'success');
    } catch {
      showToast('Save string exported below — copy manually.', 'info');
    }
  });
  document.getElementById('btn-import-save')?.addEventListener('click', () => {
    if (!saveTa) return;
    try {
      const parsed = saveTa.value.trim().startsWith('{')
        ? importSaveJson(saveTa.value)
        : decodeSaveBase64(saveTa.value);
      mergeLoadedState(parsed);
      runtime.playerHp = calculatePlayerStats().hp;
      ROAM.onSpotChanged();
      saveGame(true);
      refreshFullUI();
      showToast('Save loaded successfully!', 'success');
    } catch {
      showToast('Could not parse save text.', 'error');
    }
  });

  // Inline 2-step Hard Reset
  const resetConfirmRow = document.getElementById('hard-reset-confirm-row');
  document.getElementById('btn-hard-reset-init')?.addEventListener('click', () => {
    resetConfirmRow?.classList.remove('hidden');
  });
  document.getElementById('btn-hard-reset-cancel')?.addEventListener('click', () => {
    resetConfirmRow?.classList.add('hidden');
  });
  document.getElementById('btn-hard-reset-confirm')?.addEventListener('click', () => {
    resetConfirmRow?.classList.add('hidden');
    document.getElementById('modal-settings')?.classList.add('hidden');
    onHardResetFn();
  });

  // Global keyboard shortcuts (C, I, M, K, Esc)
  window.addEventListener('keydown', (e) => {
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
      return;
    }
    const menuEl = document.getElementById('em-menu');
    if (menuEl && !menuEl.hidden) return;

    const k = e.key.toLowerCase();
    if (k === 'c') EmberWin.toggle('character');
    else if (k === 'i') EmberWin.toggle('inventory');
    else if (k === 'm') EmberWin.toggle('worldmap');
    else if (k === 'k') EmberWin.toggle('skills');
    else if (e.key === 'Escape') {
      const openModals = ['modal-settings', 'modal-class-select', 'modal-offline'];
      let closedModal = false;
      for (const id of openModals) {
        const m = document.getElementById(id);
        if (m && !m.classList.contains('hidden')) {
          m.classList.add('hidden');
          closedModal = true;
        }
      }
      if (!closedModal) EmberWin.closeAll();
    }
  });

  // Event bus listeners
  EmberEvents.on('ui:refresh', refreshFullUI);
  EmberEvents.on('enhance:result', ({ success }) => {
    const anvilCard = document.getElementById('anvil-card');
    if (!anvilCard) return;
    anvilCard.classList.remove('fx-enhance-success', 'fx-enhance-fail');
    void anvilCard.offsetWidth;
    anvilCard.classList.add(success ? 'fx-enhance-success' : 'fx-enhance-fail');
  });
}

import { EmberEvents } from '../core/events';
import { SPOT_BOSS_KILLS, escapeHtml, formatNum } from '../core/utils';
import { CLASSES_CONFIG, FLOW_COMBO_MULTS, getEffectiveSkill } from '../data/classes';
import {
  MAIN_QUESTLINE,
  SIDE_QUESTS,
  formatRewardTokens,
  getEffectiveTrackedSideQuest,
  getSideQuestProgress,
  isSideQuestReady,
} from '../data/quests';
import { BLACK_SPIRIT_QUOTES } from '../data/world';
import { ROAM } from '../engine/roam';
import { pxSkillIcon, pxSpirit } from '../engine/pixelArt';
import {
  getBackupFolderName,
  getLastBackupAt,
  isFileBackupSupported,
} from '../state/persistence';
import {
  calculatePlayerStats,
  clearedSpotCount,
  curSpotCfg,
  curTerr,
  gameState,
  getAvailableSp,
  getBlackSpiritStageIndex,
  getBlackSpiritStageName,
  getExpForNextLevel,
  getSkillExpForNextLevel,
  isSpotUnlocked,
  runtime,
  spotBossReady,
  territoryBossUnlocked,
} from '../state/store';
import type { LogCategory, OfflineReport, ToastKind } from '../types/game';

let lastRenderedSpiritStage = -1;
let lastChainSignature = '';
let hudListenersInitialized = false;
let lastBuffsHtml = '';
let lastSbBadgeHtml = '';
let chainSlotEls: Array<{
  slotEl: Element;
  flowEl: Element | null;
  sweepEl: HTMLElement;
  secEl: Element;
}> = [];

export function showToast(message: string, type: ToastKind = 'info'): void {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `hx-toast t-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  while (container.children.length > 4 && container.firstChild) {
    container.removeChild(container.firstChild);
  }

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(12px)';
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

export function addLog(message: string, category: LogCategory = 'combat'): void {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  runtime.logs.unshift({ time: `${hh}:${mm}:${ss}`, message, category });
  if (runtime.logs.length > 40) runtime.logs.pop();
  renderAdventureLog();
}

export function renderAdventureLog(): void {
  const preview = document.getElementById('arena-log-preview');
  const list = document.getElementById('arena-log-list');
  const widget = document.getElementById('arena-log-widget');
  if (widget) {
    widget.classList.toggle('is-open', runtime.logExpanded);
  }

  const filtered =
    runtime.logFilter === 'all'
      ? runtime.logs
      : runtime.logs.filter((l) => l.category === runtime.logFilter);

  if (preview) {
    preview.textContent = filtered.length
      ? `[${filtered[0].time}] ${filtered[0].message}`
      : 'No adventure events recorded yet.';
  }

  if (list) {
    if (!filtered.length) {
      list.innerHTML = `<div class="obs-muted" style="padding:6px">No ${runtime.logFilter === 'all' ? '' : runtime.logFilter + ' '}entries yet.</div>`;
    } else {
      list.innerHTML = filtered
        .slice(0, 28)
        .map(
          (entry) => `
        <div class="hx-log-item cat-${entry.category}">
          <span class="hx-log-time">${entry.time}</span>
          <span>${escapeHtml(entry.message)}</span>
        </div>`,
        )
        .join('');
    }
  }
}

const ACT_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

export function renderQuestTracker(): void {
  const bar = document.getElementById('quest-tracker-bar');
  const tagEl = document.getElementById('quest-chapter-tag');
  const readyPill = document.getElementById('quest-rail-ready-pill');
  const railBody = document.getElementById('quest-rail-body');
  const toggleBtn = document.getElementById('btn-toggle-quest-rail');
  const titleEl = document.getElementById('quest-title-text');
  const progEl = document.getElementById('quest-progress-text');
  const progFill = document.getElementById('quest-progress-fill') as HTMLElement | null;
  const descEl = document.getElementById('quest-desc-text');
  const rewEl = document.getElementById('quest-reward-text');
  const travelBtn = document.getElementById('btn-travel-quest') as HTMLButtonElement | null;
  const claimBtn = document.getElementById('btn-claim-quest') as HTMLButtonElement | null;
  if (!bar || !titleEl || !progEl || !descEl || !rewEl || !claimBtn) return;

  if (railBody) railBody.hidden = runtime.questRailCollapsed;
  if (toggleBtn) toggleBtn.textContent = runtime.questRailCollapsed ? 'Show' : 'Hide';
  bar.classList.toggle('is-collapsed', runtime.questRailCollapsed);

  const curSpot = curSpotCfg();
  const q = MAIN_QUESTLINE[gameState.questIndex];
  let mainReady = false;

  if (!q) {
    bar.classList.remove('is-ready');
    if (tagEl) tagEl.textContent = `Done · ${MAIN_QUESTLINE.length}/${MAIN_QUESTLINE.length}`;
    titleEl.textContent = 'All 5 Acts Completed';
    progEl.textContent = 'MAX';
    if (progFill) progFill.style.width = '100%';
    descEl.textContent = 'Conquer Dark Rifts, Side Bounties, and enhance gear toward PEN (+20).';
    rewEl.textContent = 'Sovereign of Emberdune';
    claimBtn.disabled = true;
    claimBtn.textContent = 'Done';
    if (travelBtn) {
      travelBtn.classList.add('hidden');
      delete travelBtn.dataset.questSpot;
    }
  } else {
    const cur = Math.min(q.target, Math.floor(q.progress()));
    mainReady = cur >= q.target;
    bar.classList.toggle('is-ready', mainReady);
    if (tagEl) tagEl.textContent = `Act ${ACT_ROMAN[q.act] || q.act} · ${gameState.questIndex + 1}/${MAIN_QUESTLINE.length}`;
    titleEl.textContent = q.title;
    progEl.textContent = `${formatNum(cur)} / ${formatNum(q.target)}`;
    if (progFill) progFill.style.width = `${Math.min(100, (cur / q.target) * 100).toFixed(1)}%`;
    descEl.textContent = q.desc;

    const rwParts = formatRewardTokens(q.reward, true).slice(0, 3);
    if (q.unlockTerritoryIdx !== undefined) rwParts.unshift('Unlocks Territory');
    else if (q.unlockSpotId) rwParts.unshift('Unlocks Spot');
    rewEl.textContent = rwParts.join(' · ');

    claimBtn.disabled = !mainReady;
    claimBtn.textContent = mainReady ? 'Claim' : 'Active';
    claimBtn.classList.toggle('is-gold', mainReady);

    if (travelBtn) {
      const canTravel = !mainReady && !!q.spotId && q.spotId !== curSpot.id && isSpotUnlocked(q.spotId);
      travelBtn.classList.toggle('hidden', !canTravel);
      if (canTravel && q.spotId) travelBtn.dataset.questSpot = q.spotId;
      else delete travelBtn.dataset.questSpot;
    }
  }

  // Pinned Side Quest strip
  const sideWrap = document.getElementById('side-quest-mini');
  const sideTitleEl = document.getElementById('side-quest-title');
  const sideProgEl = document.getElementById('side-quest-prog');
  const sideRewEl = document.getElementById('side-quest-rew');
  const sideTravelBtn = document.getElementById('btn-travel-side-quest') as HTMLButtonElement | null;
  const sideClaimBtn = document.getElementById('btn-claim-side-quest') as HTMLButtonElement | null;

  const sq = getEffectiveTrackedSideQuest();
  if (sideWrap && sideTitleEl && sideProgEl && sideRewEl && sideClaimBtn) {
    if (!sq) {
      sideWrap.classList.remove('is-ready');
      sideTitleEl.textContent = 'All Unlocked Trials Cleared';
      sideProgEl.textContent = '—';
      sideRewEl.textContent = 'Advance story to unlock new zone errands';
      sideClaimBtn.disabled = true;
      sideClaimBtn.textContent = 'Done';
      sideClaimBtn.classList.remove('is-gold');
      delete sideClaimBtn.dataset.sideQuestId;
      sideTravelBtn?.classList.add('hidden');
    } else {
      const sqCur = getSideQuestProgress(sq);
      const sqReady = isSideQuestReady(sq);
      sideWrap.classList.toggle('is-ready', sqReady);
      sideTitleEl.textContent = sq.title;
      sideProgEl.textContent = `${formatNum(sqCur)} / ${formatNum(sq.target)}`;
      const rwPreview = formatRewardTokens(sq.reward, true).slice(0, 3).join(' · ');
      sideRewEl.textContent = rwPreview;

      sideClaimBtn.disabled = !sqReady;
      sideClaimBtn.textContent = sqReady ? 'Claim' : sq.kind === 'repeatable' ? 'Bounty' : 'Trial';
      sideClaimBtn.classList.toggle('is-gold', sqReady);
      sideClaimBtn.dataset.sideQuestId = sq.id;

      if (sideTravelBtn) {
        const canGoSide = !sqReady && !!sq.spotId && sq.spotId !== curSpot.id && isSpotUnlocked(sq.spotId);
        sideTravelBtn.classList.toggle('hidden', !canGoSide);
        if (canGoSide && sq.spotId) sideTravelBtn.dataset.questSpot = sq.spotId;
        else delete sideTravelBtn.dataset.questSpot;
      }
    }
  }

  const readySideCount = SIDE_QUESTS.filter((s) => isSideQuestReady(s)).length;
  const totalReady = (mainReady ? 1 : 0) + readySideCount;
  if (readyPill) {
    readyPill.textContent = `${totalReady} Ready`;
    readyPill.classList.toggle('hidden', totalReady <= 0);
  }
  const qBadge = document.getElementById('badge-quest-nav');
  if (qBadge) {
    qBadge.textContent = `${totalReady}`;
    qBadge.classList.toggle('hidden', totalReady <= 0);
  }
}

export function getBlackSpiritAdvice(): string {
  const pStats = calculatePlayerStats();
  const terr = curTerr();
  const sp = getAvailableSp();
  const mq = MAIN_QUESTLINE[gameState.questIndex];
  if (mq && mq.progress() >= mq.target) {
    return `Hehe... "${mq.title}" is complete! Claim your Main Quest reward to push forward!`;
  }
  if (gameState.level >= 56 && gameState.specMode === 'none') {
    return 'Lv. 56 awakened! Open Character (C) or Skills (K) to pick Awakening or Succession.';
  }
  if (spotBossReady()) {
    return `${curSpotCfg().sb.name} is ready at this Spot! Summon the Spot Boss now!`;
  }
  if (territoryBossUnlocked(terr.id)) {
    return `All 3 spots cleared! Challenge ${terr.boss.name} in ${terr.name}!`;
  }
  if (mq) {
    return `Active Story: ${mq.desc}. Check the Quest Journal (J) for permanent stat trials too!`;
  }
  if (pStats.gs < terr.recGS - 12) {
    return `Your GS (${pStats.gs}) is below ${terr.name}'s Rec GS (${terr.recGS}). Enhance gear at the Anvil (I)!`;
  }
  if (sp >= 5) {
    return `You have ${sp} unspent SP! Upgrade your 4-step skill sequences & Passives (K).`;
  }
  return BLACK_SPIRIT_QUOTES[Math.floor(Math.random() * BLACK_SPIRIT_QUOTES.length)];
}

export function showSpiritBubble(textOverride?: string): void {
  const bubble = document.getElementById('black-spirit-bubble');
  const stageTag = document.getElementById('black-spirit-stage-tag');
  const textEl = document.getElementById('black-spirit-text');
  if (!bubble || !stageTag || !textEl) return;

  stageTag.textContent = getBlackSpiritStageName().toUpperCase();
  textEl.textContent = textOverride || getBlackSpiritAdvice();
  bubble.classList.add('is-visible');

  if (runtime.spiritBubbleTimer !== null) {
    clearTimeout(runtime.spiritBubbleTimer);
  }
  runtime.spiritBubbleTimer = window.setTimeout(() => {
    bubble.classList.remove('is-visible');
    runtime.spiritBubbleTimer = null;
  }, 5200);
}

export function updateVaultStatusUI(): void {
  const statusEl = document.getElementById('vault-folder-status');
  const pickBtn = document.getElementById('btn-pick-backup-folder') as HTMLButtonElement | null;
  const writeBtn = document.getElementById('btn-write-backup-now');
  const discBtn = document.getElementById('btn-disconnect-backup');
  if (!statusEl) return;

  const folderName = getBackupFolderName();
  const lastAt = getLastBackupAt();
  if (!isFileBackupSupported()) {
    statusEl.textContent = 'Folder Auto-Backup: Browser unsupported (use .json download)';
    if (pickBtn) pickBtn.disabled = true;
    writeBtn?.classList.add('hidden');
    discBtn?.classList.add('hidden');
    return;
  }

  if (folderName) {
    const timeStr = lastAt ? ` · Last synced ${new Date(lastAt).toLocaleTimeString()}` : '';
    statusEl.textContent = `Connected: ${folderName}/emberdune-latest.json${timeStr}`;
    if (pickBtn) pickBtn.textContent = 'Change Folder';
    writeBtn?.classList.remove('hidden');
    discBtn?.classList.remove('hidden');
  } else {
    statusEl.textContent = 'Folder Auto-Backup: Not connected';
    if (pickBtn) pickBtn.textContent = 'Connect Folder';
    writeBtn?.classList.add('hidden');
    discBtn?.classList.add('hidden');
  }
}

export function renderOfflineModal(report: OfflineReport): void {
  const modal = document.getElementById('modal-offline');
  const body = document.getElementById('offline-report-body');
  if (!modal || !body) return;

  const hrs = Math.floor(report.seconds / 3600);
  const mins = Math.floor((report.seconds % 3600) / 60);
  const durStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m ${report.seconds % 60}s`;

  body.innerHTML = `
    <div class="obs-well">
      <div>Grinded <strong>${escapeHtml(report.spotName)}</strong> for <strong>${durStr}</strong></div>
      <div class="obs-muted" style="margin-top:3px">Total Monsters Slain: <strong class="tabular-nums" style="color:var(--obs-ink)">${formatNum(report.kills)}</strong></div>
    </div>
    <div class="hx-stat-grid">
      <div class="obs-stat-cell"><span>Silver</span><span class="obs-gold tabular-nums">+${formatNum(report.earnedSilver)}</span></div>
      <div class="obs-stat-cell"><span>Combat EXP</span><span class="tabular-nums">+${formatNum(report.earnedExp)} (${report.levelsGained > 0 ? `+${report.levelsGained} Lv` : 'Same Lv'})</span></div>
      <div class="obs-stat-cell"><span>Skill EXP</span><span class="tabular-nums">+${formatNum(report.earnedSkillExp)} (+${report.earnedSp} SP)</span></div>
      <div class="obs-stat-cell"><span>Enhance Mats</span><span class="tabular-nums">+${report.earnedBsW} W / +${report.earnedBsA} A / +${report.earnedMem} M</span></div>
    </div>
    ${
      report.droppedItems.length > 0
        ? `<div class="obs-well"><strong>Gear Drops:</strong> ${report.droppedItems.map(escapeHtml).join(', ')}${report.extraDroppedCount > 0 ? ` (+${report.extraDroppedCount} more)` : ''}</div>`
        : ''
    }
  `;
  modal.classList.remove('hidden');
}

export function updateHudAndArenaOverlay(): void {
  const cls = CLASSES_CONFIG[gameState.classId];
  const pStats = calculatePlayerStats();
  const terr = curTerr();
  const spot = curSpotCfg();
  const spAvail = getAvailableSp();

  // Top-left profile
  const emblem = document.getElementById('hud-class-emblem');
  if (emblem) {
    emblem.textContent = cls.name[0];
    emblem.style.color = cls.accentHex;
  }
  const cName = document.getElementById('hud-class-name');
  if (cName) cName.textContent = cls.name;
  const lvEl = document.getElementById('hud-level');
  if (lvEl) lvEl.textContent = `Lv. ${gameState.level}`;
  const specBadge = document.getElementById('hud-spec-badge');
  if (specBadge) {
    if (gameState.level >= 56) {
      const label =
        gameState.specMode === 'awakening'
          ? 'Awakening'
          : gameState.specMode === 'succession'
            ? 'Succession'
            : 'Choose Spec!';
      specBadge.textContent = label;
      specBadge.classList.toggle('hx-spec-on', gameState.specMode !== 'none');
    } else {
      specBadge.textContent = 'Pre-56';
      specBadge.classList.remove('hx-spec-on');
    }
  }

  const nextExp = getExpForNextLevel(gameState.level);
  const expPct = Math.min(100, (gameState.exp / nextExp) * 100);
  const expBar = document.getElementById('hud-exp-bar');
  const expPctEl = document.getElementById('hud-exp-pct');
  if (expBar) expBar.style.width = `${expPct.toFixed(1)}%`;
  if (expPctEl) expPctEl.textContent = `${expPct.toFixed(1)}%`;

  const nextSkExp = getSkillExpForNextLevel(gameState.skillLevel);
  const skPct = Math.min(100, (gameState.skillExp / nextSkExp) * 100);
  const skLvEl = document.getElementById('hud-skill-lv');
  const skBarEl = document.getElementById('hud-skexp-bar');
  const skPctEl = document.getElementById('hud-skexp-pct');
  if (skLvEl) skLvEl.textContent = `Sk.${gameState.skillLevel}`;
  if (skBarEl) skBarEl.style.width = `${skPct.toFixed(1)}%`;
  if (skPctEl) skPctEl.textContent = `${skPct.toFixed(1)}%`;

  // Top-right resources & SP pill
  const spPill = document.getElementById('arena-sp-pill');
  if (spPill) spPill.textContent = `SP: ${spAvail}`;
  const resSilver = document.getElementById('res-silver');
  const resBsW = document.getElementById('res-bs-w');
  const resBsA = document.getElementById('res-bs-a');
  const resMem = document.getElementById('res-mem');
  const resFs = document.getElementById('res-fs');
  if (resSilver) resSilver.textContent = formatNum(gameState.currencies.silver);
  if (resBsW) resBsW.textContent = formatNum(gameState.currencies.blackStoneWeapon);
  if (resBsA) resBsA.textContent = formatNum(gameState.currencies.blackStoneArmor);
  if (resMem) resMem.textContent = formatNum(gameState.currencies.memoryFragments);
  if (resFs) resFs.textContent = `+${gameState.currencies.failstacks}`;

  // Location widget
  const tNameEl = document.getElementById('arena-territory-name');
  const sNameEl = document.getElementById('arena-spot-name');
  const recGsEl = document.getElementById('arena-rec-gs');
  const killsEl = document.getElementById('arena-spot-kills');
  const sbBadgeEl = document.getElementById('arena-spot-boss-badge');
  const tbStatEl = document.getElementById('arena-terr-boss-status');

  const sKills = gameState.spotKills[spot.id] || 0;
  const clearedSpots = clearedSpotCount(terr.id);
  const spotReady = spotBossReady();
  const terrReady = territoryBossUnlocked(terr.id);

  if (tNameEl) tNameEl.textContent = terr.name;
  if (sNameEl) sNameEl.textContent = spot.name;
  if (recGsEl) {
    recGsEl.textContent = `${terr.recGS} (You: ${pStats.gs})`;
    recGsEl.style.color = pStats.gs >= terr.recGS ? '#6ee7b7' : '#f87171';
  }
  if (killsEl) killsEl.textContent = `${Math.min(SPOT_BOSS_KILLS, sKills)}/${SPOT_BOSS_KILLS}`;
  if (sbBadgeEl) {
    const nextBadgeHtml = spotReady
      ? `<span class="obs-ember" style="font-weight:700">· Boss Ready</span>`
      : gameState.spotBossCleared[spot.id]
        ? `<span class="obs-emerald" style="font-weight:600">· Cleared</span>`
        : '';
    if (nextBadgeHtml !== lastSbBadgeHtml) {
      lastSbBadgeHtml = nextBadgeHtml;
      sbBadgeEl.innerHTML = nextBadgeHtml;
    }
  }
  if (tbStatEl) {
    tbStatEl.textContent = terrReady
      ? `Boss Ready: ${terr.boss.name}`
      : `Terr Boss ${clearedSpots}/3`;
    tbStatEl.classList.toggle('is-on', terrReady);
  }

  // Boss summon buttons on stage
  const spotBossBtn = document.getElementById('arena-summon-boss-btn') as HTMLButtonElement | null;
  const terrBossBtn = document.getElementById('arena-summon-terr-btn') as HTMLButtonElement | null;
  const hasActiveBoss = runtime.isBossFight || !!ROAM.getTelemetry().bossName;

  if (spotBossBtn) {
    const showSpot = spotReady && !hasActiveBoss;
    spotBossBtn.classList.toggle('hidden', !showSpot);
    spotBossBtn.textContent = `Summon ${spot.sb.name}`;
  }
  if (terrBossBtn) {
    const showTerr = terrReady && !hasActiveBoss;
    terrBossBtn.classList.toggle('hidden', !showTerr);
    terrBossBtn.textContent = `Summon ${terr.boss.name}`;
  }

  // Bottom dock vitals & buffs
  const hpPct = Math.min(100, Math.max(0, (runtime.playerHp / pStats.hp) * 100));
  const hpBar = document.getElementById('arena-hp-bar');
  const hpText = document.getElementById('arena-hp-text');
  if (hpBar) hpBar.style.width = `${hpPct.toFixed(1)}%`;
  if (hpText) hpText.textContent = `${Math.ceil(runtime.playerHp)} / ${pStats.hp}`;

  const resLabel = document.getElementById('arena-res-label');
  const resText = document.getElementById('arena-res-text');
  const resBar = document.getElementById('arena-res-bar');
  if (resLabel) resLabel.textContent = cls.resourceName.slice(0, 3).toUpperCase();
  if (resBar) resBar.style.width = `${Math.min(100, (runtime.playerRes / pStats.res) * 100).toFixed(1)}%`;
  if (resText) resText.textContent = `${Math.round(runtime.playerRes)} / ${pStats.res}`;

  const buffsStrip = document.getElementById('arena-buffs-strip');
  if (buffsStrip) {
    const buffs: string[] = [];
    if (runtime.playerBuffs.spdTimer > 0) {
      buffs.push(`<span class="hx-buff">+${Math.round(runtime.playerBuffs.spdBonus * 100)}% Spd (${runtime.playerBuffs.spdTimer.toFixed(1)}s)</span>`);
    }
    if (gameState.level >= 56 && gameState.specMode !== 'none') {
      buffs.push(
        `<span class="hx-buff is-amb">${gameState.specMode === 'awakening' ? 'Awakened' : 'Succession'}</span>`,
      );
    }
    if (ROAM.autoBossEnabled()) {
      buffs.push(`<span class="hx-buff">Auto-Boss ON</span>`);
    }
    const nextBuffsHtml = buffs.join('');
    if (nextBuffsHtml !== lastBuffsHtml) {
      lastBuffsHtml = nextBuffsHtml;
      buffsStrip.innerHTML = nextBuffsHtml;
    }
  }

  // Bottom dock combo chain bar
  const seqKey = runtime.combo.seqKey || runtime.combo.lastCastSeq || 'A';
  const seq = cls.sequences[seqKey] || cls.sequences.A;
  const seqBadge = document.getElementById('arena-seq-badge');
  const flowBadge = document.getElementById('arena-flow-badge');
  const chainSlots = document.getElementById('arena-chain-slots');

  if (seqBadge) {
    seqBadge.textContent = seq.isAwakening ? 'AWAKENING' : `SEQ ${seq.key}`;
    seqBadge.classList.toggle('is-awk', seq.isAwakening);
  }
  if (flowBadge) {
    const chainMult = FLOW_COMBO_MULTS[Math.min(3, Math.max(0, runtime.combo.stepIndex))] || 1.0;
    flowBadge.textContent = `FLOW x${chainMult.toFixed(2)}`;
    flowBadge.classList.toggle('is-high', chainMult >= 1.3);
  }

  if (chainSlots && seq) {
    const sig = `${gameState.classId}:${seq.key}:${gameState.specMode}:${gameState.level >= 56}`;
    if (sig !== lastChainSignature) {
      lastChainSignature = sig;
      chainSlots.innerHTML = seq.skills
        .map((sk, idx) => {
          const eff = getEffectiveSkill(sk, gameState.classId, gameState.specMode, gameState.level);
          const arrow =
            idx < seq.skills.length - 1
              ? `<span class="hx-chain-arrow ${seq.isAwakening ? 'is-awk' : ''}">&rarr;</span>`
              : '';
          return `
            <div class="hx-slot ${seq.isAwakening ? 'hx-awake' : ''}" data-chain-idx="${idx}" title="${escapeHtml(eff.name)}">
              <img src="${pxSkillIcon(sk.id, cls.accentHex)}" alt="" />
              <span class="hx-step-num">${idx + 1}</span>
              <span class="hx-flow-gem hidden" data-chain-flow="${idx}"></span>
              <div class="hx-sweep" data-chain-sweep="${idx}" style="height:0%"></div>
              <div class="hx-sec" data-chain-sec="${idx}"></div>
            </div>${arrow}
          `;
        })
        .join('');
      chainSlotEls = seq.skills.map((_, idx) => ({
        slotEl: chainSlots.querySelector(`[data-chain-idx="${idx}"]`)!,
        flowEl: chainSlots.querySelector(`[data-chain-flow="${idx}"]`),
        sweepEl: chainSlots.querySelector(`[data-chain-sweep="${idx}"]`) as HTMLElement,
        secEl: chainSlots.querySelector(`[data-chain-sec="${idx}"]`)!,
      }));
    }

    seq.skills.forEach((sk, idx) => {
      const refs = chainSlotEls[idx];
      if (!refs || !refs.slotEl || !refs.sweepEl || !refs.secEl) return;

      const unlocked =
        (!sk.isAwakening || (gameState.level >= 56 && gameState.specMode === 'awakening')) &&
        gameState.level >= sk.unlockLv &&
        (gameState.skillLevels[sk.id] || 0) > 0;
      const cd = runtime.skillCooldowns[sk.id] || 0;
      const isActiveStep = runtime.combo.seqKey === seq.key && runtime.combo.stepIndex === idx;

      refs.slotEl.classList.toggle('hx-locked', !unlocked);
      refs.slotEl.classList.toggle('hx-cool', unlocked && cd > 0);
      refs.slotEl.classList.toggle('hx-active-step', isActiveStep);
      refs.flowEl?.classList.toggle('hidden', !gameState.flowUnlocks[sk.id]);

      if (unlocked && cd > 0) {
        refs.sweepEl.style.height = `${Math.min(100, (cd / sk.cd) * 100).toFixed(0)}%`;
        refs.secEl.textContent = cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1);
      } else {
        refs.sweepEl.style.height = '0%';
        refs.secEl.textContent = '';
      }
    });
  }

  // Black Spirit Pixel Avatar cache
  const spiritStage = getBlackSpiritStageIndex();
  if (spiritStage !== lastRenderedSpiritStage) {
    lastRenderedSpiritStage = spiritStage;
    const avatarWrap = document.getElementById('black-spirit-avatar');
    if (avatarWrap) {
      avatarWrap.innerHTML = `<img class="pxi-big" src="${pxSpirit(spiritStage + 1)}" alt="Black Spirit" />`;
    }
  }

  // Bottom-right nav alerts
  const spNav = document.getElementById('badge-sp-nav');
  if (spNav) {
    spNav.textContent = `${spAvail}`;
    spNav.classList.toggle('hidden', spAvail <= 0);
  }
  const awkDot = document.getElementById('dot-awakening-nav');
  if (awkDot) {
    awkDot.classList.toggle('hidden', !(gameState.level >= 56 && gameState.specMode === 'none'));
  }

  renderQuestTracker();
}

export function initHudListeners(): void {
  if (hudListenersInitialized) return;
  hudListenersInitialized = true;

  EmberEvents.on('toast:shown', ({ message, type }) => {
    showToast(message, type);
  });
  EmberEvents.on('log:added', ({ message, category }) => {
    addLog(message, category);
  });
  EmberEvents.on('offline:report', (report) => {
    renderOfflineModal(report);
  });
  EmberEvents.on('save:vaultChanged', () => {
    updateVaultStatusUI();
  });
}

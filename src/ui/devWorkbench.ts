import { EmberEvents } from '../core/events';
import { SPOT_BOSS_KILLS, escapeHtml } from '../core/utils';
import { GEAR_CATALOG, getEnhanceLabel } from '../data/gear';
import { SPOT_IDS, TERRITORIES_CONFIG } from '../data/world';
import { grantPlayerExp } from '../engine/combat';
import { ROAM } from '../engine/roam';
import {
  downloadSaveJsonFile,
  getBackupFolderName,
  isFileBackupSupported,
  pickBackupDirectory,
  processOfflineProgress,
  saveGame,
  writeJsonSnapshotToFolder,
} from '../state/persistence';
import {
  calculatePlayerStats,
  createGearInstance,
  curSpotCfg,
  curTerr,
  gameState,
  runtime,
  syncAvailableSp,
} from '../state/store';
import { renderOfflineModal, showToast } from './hud';

let devOpen = false;
let devPollTimer: number | null = null;
let devInitialized = false;
let selectedGrantTpl = Object.keys(GEAR_CATALOG)[0];
let selectedGrantEnh = 15;

function renderWorkbench(): void {
  const body = document.getElementById('dev-workbench-body');
  if (!body) return;

  const pStats = calculatePlayerStats();
  const tele = ROAM.getTelemetry();
  const spot = curSpotCfg();
  const terr = curTerr();
  const kills = gameState.spotKills[spot.id] || 0;
  const folderName = getBackupFolderName();

  const gearOptions = Object.values(GEAR_CATALOG)
    .map(
      (g) =>
        `<option value="${g.id}" ${g.id === selectedGrantTpl ? 'selected' : ''}>[${g.tier.toUpperCase()}] ${escapeHtml(g.name)} (${g.slot})</option>`,
    )
    .join('');

  body.innerHTML = `
    <div class="dev-sec">
      <div class="dev-sec-title">LIVE TELEMETRY</div>
      <div class="dev-grid">
        <div class="dev-kv"><span>Hero Lv / GS</span><strong>Lv.${gameState.level} / ${pStats.gs}</strong></div>
        <div class="dev-kv"><span>AP / AAP / DP</span><strong>${pStats.ap} / ${pStats.aap} / ${pStats.dp}</strong></div>
        <div class="dev-kv"><span>Roam Pos</span><strong>${tele.x}, ${tele.y}</strong></div>
        <div class="dev-kv"><span>Roam AI</span><strong>${tele.state}${tele.bossName ? ' (BOSS)' : ''}</strong></div>
        <div class="dev-kv"><span>Mobs / Cells</span><strong>${tele.mobs} / ${tele.cells}</strong></div>
        <div class="dev-kv"><span>Pickups</span><strong>${tele.pickups}</strong></div>
        <div class="dev-kv"><span>Spot Kills</span><strong>${kills}/${SPOT_BOSS_KILLS}</strong></div>
        <div class="dev-kv"><span>Spot</span><strong>${escapeHtml(spot.name)}</strong></div>
      </div>
    </div>

    <div class="dev-sec">
      <div class="dev-sec-title">Simulation &amp; Toggles</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${[1, 2, 4, 8, 16]
          .map(
            (s) =>
              `<button class="obs-btn is-sm ${runtime.simSpeed === s ? 'is-gold' : ''}" data-dev-speed="${s}" type="button">${s}x</button>`,
          )
          .join('')}
      </div>
      <div class="dev-grid">
        <button class="obs-btn is-sm" data-dev-act="toggle-debug" type="button">Roam Debug: ${tele.debugOverlay ? 'ON' : 'OFF'}</button>
        <button class="obs-btn is-sm" data-dev-act="toggle-autoboss" type="button">Auto Spot Boss: ${tele.autoBoss ? 'ON' : 'OFF'}</button>
      </div>
    </div>

    <div class="dev-sec">
      <div class="dev-sec-title">Progression Cheats</div>
      <div class="dev-grid">
        <button class="obs-btn is-sm" data-dev-act="lv-plus" type="button">+1 Level</button>
        <button class="obs-btn is-sm" data-dev-act="lv-56" type="button">Set Lv. 56</button>
        <button class="obs-btn is-sm" data-dev-act="lv-62" type="button">Lv. 62 + Boost</button>
        <button class="obs-btn is-sm" data-dev-act="add-sp" type="button">+20 SP</button>
        <button class="obs-btn is-sm" data-dev-act="add-silver" type="button">+500K Silver</button>
        <button class="obs-btn is-sm" data-dev-act="add-stones" type="button">+50 W/A Stones</button>
        <button class="obs-btn is-sm" data-dev-act="add-mem" type="button">+25 Mem Frags</button>
        <button class="obs-btn is-sm" data-dev-act="add-fs" type="button">+20 Failstacks</button>
      </div>
    </div>

    <div class="dev-sec">
      <div class="dev-sec-title">World &amp; Boss Cheats (${escapeHtml(terr.name)})</div>
      <div class="dev-grid">
        <button class="obs-btn is-sm" data-dev-act="unlock-all-terr" type="button">Unlock All 5 Terrs</button>
        <button class="obs-btn is-sm" data-dev-act="fill-spot-kills" type="button">Fill 100 Spot Kills</button>
        <button class="obs-btn is-sm" data-dev-act="clear-3-spots" type="button">Clear 3 Spot Bosses</button>
        <button class="obs-btn is-sm" data-dev-act="summon-spot" type="button">Summon Spot Boss</button>
        <button class="obs-btn is-sm" data-dev-act="summon-terr" type="button">Summon Terr Boss</button>
        <button class="obs-btn is-sm" data-dev-act="reset-fs" type="button">Reset Failstacks</button>
      </div>
    </div>

    <div class="dev-sec">
      <div class="dev-sec-title">Gear Granter (${Object.keys(GEAR_CATALOG).length} Items)</div>
      <select id="dev-gear-select" class="obs-input">${gearOptions}</select>
      <div style="display:flex;gap:6px;align-items:center">
        <select id="dev-enh-select" class="obs-input" style="width:116px">
          ${Array.from({ length: 21 }, (_, lv) => {
            const lbl = getEnhanceLabel(lv) || '+0';
            return `<option value="${lv}" ${lv === selectedGrantEnh ? 'selected' : ''}>+${lv} (${lbl})</option>`;
          }).join('')}
        </select>
        <button class="obs-btn is-sm is-gold" style="flex:1" data-dev-act="grant-gear" type="button">Grant to Bag</button>
      </div>
    </div>

    <div class="dev-sec">
      <div class="dev-sec-title">Offline Sim &amp; Save Vault</div>
      <div class="dev-grid">
        <button class="obs-btn is-sm" data-dev-act="sim-1h" type="button">Sim +1h Offline</button>
        <button class="obs-btn is-sm" data-dev-act="sim-12h" type="button">Sim +12h Offline</button>
        <button class="obs-btn is-sm" data-dev-act="dl-json" type="button">Download .json</button>
        <button class="obs-btn is-sm" data-dev-act="folder-sync" type="button" ${isFileBackupSupported() ? '' : 'disabled'}>
          ${folderName ? 'Sync Folder Now' : 'Connect Backup Dir'}
        </button>
      </div>
    </div>
  `;
}

function applyDevAction(action: string): void {
  const t = curTerr();
  const sp = curSpotCfg();

  switch (action) {
    case 'toggle-debug': {
      const next = ROAM.toggleDebug();
      showToast(`Roam debug overlay ${next ? 'enabled' : 'disabled'}.`, 'info');
      break;
    }
    case 'toggle-autoboss': {
      const next = !ROAM.autoBossEnabled();
      ROAM.setAutoBoss(next);
      showToast(`Auto-Summon Spot Boss ${next ? 'enabled' : 'disabled'}.`, 'info');
      break;
    }
    case 'lv-plus': {
      const needed = Math.floor(135 * Math.pow(gameState.level, 1.72) + gameState.level * 60) - gameState.exp + 5;
      grantPlayerExp(Math.max(1, needed));
      break;
    }
    case 'lv-56': {
      if (gameState.level < 56) {
        gameState.totalSp += (56 - gameState.level) * 2;
        gameState.level = 56;
        gameState.exp = 0;
        syncAvailableSp();
        runtime.playerHp = calculatePlayerStats().hp;
        showToast('Character set to Lv. 56! Awakening & Succession unlocked.', 'boss');
      } else {
        showToast(`Already Lv. ${gameState.level}.`, 'info');
      }
      break;
    }
    case 'lv-62': {
      if (gameState.level < 62) {
        gameState.totalSp += (62 - gameState.level) * 3;
        gameState.level = 62;
        gameState.exp = 0;
      }
      gameState.totalSp += 30;
      gameState.currencies.silver += 2000000;
      gameState.currencies.blackStoneWeapon += 100;
      gameState.currencies.blackStoneArmor += 100;
      gameState.currencies.memoryFragments += 50;
      syncAvailableSp();
      runtime.playerHp = calculatePlayerStats().hp;
      showToast('Boosted to Lv. 62 + endgame material pack!', 'boss');
      break;
    }
    case 'add-sp':
      gameState.totalSp += 20;
      syncAvailableSp();
      showToast('+20 SP granted!', 'success');
      break;
    case 'add-silver':
      gameState.currencies.silver += 500000;
      showToast('+500,000 Silver granted!', 'success');
      break;
    case 'add-stones':
      gameState.currencies.blackStoneWeapon += 50;
      gameState.currencies.blackStoneArmor += 50;
      showToast('+50 Weapon & Armor Black Stones granted!', 'success');
      break;
    case 'add-mem':
      gameState.currencies.memoryFragments += 25;
      showToast('+25 Memory Fragments granted!', 'success');
      break;
    case 'add-fs':
      gameState.currencies.failstacks += 20;
      showToast('+20 Failstacks added!', 'success');
      break;
    case 'reset-fs':
      gameState.currencies.failstacks = 0;
      showToast('Failstacks reset to 0.', 'info');
      break;
    case 'unlock-all-terr':
      gameState.unlockedTerritories = TERRITORIES_CONFIG.length;
      SPOT_IDS.forEach((id) => {
        gameState.unlockedSpots[id] = true;
      });
      showToast('All 5 territories & 15 hunting spots unlocked on World Map!', 'success');
      break;
    case 'fill-spot-kills':
      gameState.spotKills[sp.id] = SPOT_BOSS_KILLS;
      showToast(`${sp.name} kill bar filled (${SPOT_BOSS_KILLS}/${SPOT_BOSS_KILLS})!`, 'boss');
      break;
    case 'clear-3-spots':
      t.spots.forEach((s) => {
        gameState.spotBossCleared[s.id] = true;
      });
      showToast(`All 3 spots marked cleared in ${t.name}! Territory Boss unlocked.`, 'boss');
      break;
    case 'summon-spot':
      gameState.spotKills[sp.id] = SPOT_BOSS_KILLS;
      ROAM.startBoss('spot');
      break;
    case 'summon-terr':
      t.spots.forEach((s) => {
        gameState.spotBossCleared[s.id] = true;
      });
      ROAM.startBoss('terr');
      break;
    case 'grant-gear': {
      if (gameState.inventory.length >= 60) {
        showToast('Bag is full (60/60). Sell something first!', 'error');
        break;
      }
      const tpl = GEAR_CATALOG[selectedGrantTpl];
      if (tpl) {
        gameState.inventory.push(createGearInstance(selectedGrantTpl, selectedGrantEnh));
        showToast(`Granted +${selectedGrantEnh} ${tpl.name} to Bag!`, 'success');
      }
      break;
    }
    case 'sim-1h': {
      const rep = processOfflineProgress(3600);
      renderOfflineModal(rep);
      break;
    }
    case 'sim-12h': {
      const rep = processOfflineProgress(43200);
      renderOfflineModal(rep);
      break;
    }
    case 'dl-json':
      downloadSaveJsonFile();
      showToast('Downloaded JSON save snapshot.', 'success');
      break;
    case 'folder-sync':
      if (getBackupFolderName()) {
        void writeJsonSnapshotToFolder()
          .then(() => showToast('Backup folder snapshot written!', 'success'))
          .catch(() => showToast('Snapshot failed.', 'error'));
      } else {
        void pickBackupDirectory()
          .then((name) => showToast(`Connected backup folder: ${name}`, 'success'))
          .catch(() => showToast('Folder picker cancelled.', 'info'));
      }
      break;
  }

  saveGame(true);
  EmberEvents.emit('ui:refresh', undefined);
  renderWorkbench();
}

export function setDevWorkbenchOpen(open?: boolean): void {
  const drawer = document.getElementById('dev-workbench-drawer');
  if (!drawer) return;
  devOpen = typeof open === 'boolean' ? open : !devOpen;
  drawer.hidden = !devOpen;

  if (devOpen) {
    renderWorkbench();
    if (devPollTimer === null) {
      devPollTimer = window.setInterval(() => {
        if (!devOpen) return;
        const active = document.activeElement as HTMLElement | null;
        if (active && active.closest('#dev-workbench-drawer') && active.tagName === 'SELECT') return;
        renderWorkbench();
      }, 250);
    }
  } else if (devPollTimer !== null) {
    clearInterval(devPollTimer);
    devPollTimer = null;
  }
}

export function initDevWorkbench(): void {
  if (devInitialized) return;
  devInitialized = true;

  const drawer = document.getElementById('dev-workbench-drawer');
  document.getElementById('btn-close-dev-workbench')?.addEventListener('click', () => {
    setDevWorkbenchOpen(false);
  });

  drawer?.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const spd = t.closest<HTMLElement>('[data-dev-speed]');
    if (spd?.dataset.devSpeed) {
      runtime.simSpeed = Number(spd.dataset.devSpeed) || 1;
      EmberEvents.emit('ui:refresh', undefined);
      renderWorkbench();
      return;
    }

    const actBtn = t.closest<HTMLElement>('[data-dev-act]');
    if (actBtn?.dataset.devAct) {
      applyDevAction(actBtn.dataset.devAct);
    }
  });

  drawer?.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if (t.id === 'dev-gear-select') {
      selectedGrantTpl = (t as HTMLSelectElement).value;
    } else if (t.id === 'dev-enh-select') {
      selectedGrantEnh = Math.min(20, Math.max(0, Number((t as HTMLSelectElement).value) || 0));
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'F9') {
      e.preventDefault();
      setDevWorkbenchOpen();
    }
  });

  EmberEvents.on('dev:workbenchToggle', ({ open }) => {
    setDevWorkbenchOpen(open);
  });
}

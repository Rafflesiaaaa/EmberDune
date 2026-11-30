import { EmberEvents } from '../core/events';
import { MAX_OFFLINE_SECONDS, SPOT_BOSS_KILLS, STORAGE_KEY } from '../core/utils';
import {
  CLASS_PASSIVES_CONFIG,
  CLASSES_CONFIG,
  FLOW_REQ_RANK,
  SHARED_PASSIVES_CONFIG,
  SKILL_MAX_RANK,
} from '../data/classes';
import { GEAR_CATALOG } from '../data/gear';
import {
  MAIN_QUESTLINE,
  SIDE_QUESTS,
  isSideQuestCompletedOnce,
} from '../data/quests';
import {
  SPOT_IDS,
  TERR_IDS,
  TERRITORIES_CONFIG,
} from '../data/world';
import type { GameState, GearInstance, GearSlot, OfflineReport } from '../types/game';
import {
  calculatePlayerStats,
  createDefaultPermanentBonuses,
  createDefaultState,
  createGearInstance,
  gameState,
  generateUid,
  getClassSpentSp,
  getExpForNextLevel,
  getSkillExpForNextLevel,
  replaceGameState,
  runtime,
  syncAvailableSp,
} from './store';

interface DirectoryHandleLike {
  name: string;
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<{
    createWritable(): Promise<{
      write(data: string): Promise<void>;
      close(): Promise<void>;
    }>;
  }>;
}

let backupDirHandle: DirectoryHandleLike | null = null;
let lastBackupAt: number | null = null;

function sanitizeGearItem(item: unknown): GearInstance | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  if (typeof raw.templateId !== 'string' || !GEAR_CATALOG[raw.templateId]) return null;
  const lv = Math.min(20, Math.max(0, Math.floor(Number(raw.enhanceLevel) || 0)));
  return {
    uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : generateUid(),
    templateId: raw.templateId,
    enhanceLevel: lv,
  };
}

function cleanTypedMap<T>(
  o: unknown,
  keys: string[],
  fn: (v: unknown) => T,
): Record<string, T> {
  if (!o || typeof o !== 'object') return {};
  const keySet = new Set(keys);
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(o)) {
    if (!keySet.has(k)) continue;
    const mapped = fn(v);
    if (mapped) out[k] = mapped;
  }
  return out;
}

export function mergeLoadedState(rawLoaded: Partial<GameState> & Record<string, any>): void {
  const fresh = createDefaultState();

  const mergedSkillLevels = { ...fresh.skillLevels };
  const mergedFlowUnlocks = { ...fresh.flowUnlocks };
  const rawSkills = rawLoaded.skillLevels;
  if (rawSkills && typeof rawSkills === 'object') {
    Object.keys(fresh.skillLevels).forEach((skId) => {
      if (typeof rawSkills[skId] === 'number') {
        mergedSkillLevels[skId] = Math.min(
          SKILL_MAX_RANK,
          Math.max(0, Math.floor(rawSkills[skId])),
        );
      }
    });
  }
  const rawFlows = rawLoaded.flowUnlocks;
  if (rawFlows && typeof rawFlows === 'object') {
    Object.keys(fresh.flowUnlocks).forEach((skId) => {
      if (typeof rawFlows[skId] === 'boolean') {
        mergedFlowUnlocks[skId] =
          rawFlows[skId] && mergedSkillLevels[skId] >= FLOW_REQ_RANK;
      }
    });
  }

  const mergedEquipped = { ...fresh.equipped };
  const rawEquipped = rawLoaded.equipped;
  if (rawEquipped && typeof rawEquipped === 'object') {
    (Object.keys(fresh.equipped) as GearSlot[]).forEach((slot) => {
      if (rawEquipped[slot] === null) {
        mergedEquipped[slot] = slot === 'awakening' ? null : fresh.equipped[slot];
      } else {
        const clean = sanitizeGearItem(rawEquipped[slot]);
        if (clean && GEAR_CATALOG[clean.templateId].slot === slot) {
          mergedEquipped[slot] = clean;
        }
      }
    });
  }

  const mergedInventory = Array.isArray(rawLoaded.inventory)
    ? (rawLoaded.inventory.map(sanitizeGearItem).filter(Boolean) as GearInstance[]).slice(0, 60)
    : [];

  const mergedPassives: Record<string, number> = {};
  const rawPassives = rawLoaded.passives;
  if (rawPassives && typeof rawPassives === 'object') {
    const allPassives = [
      ...SHARED_PASSIVES_CONFIG,
      ...Object.values(CLASS_PASSIVES_CONFIG).flat(),
    ];
    allPassives.forEach((p) => {
      if (typeof rawPassives[p.id] === 'number') {
        mergedPassives[p.id] = Math.min(
          p.maxRank,
          Math.max(0, Math.floor(rawPassives[p.id])),
        );
      }
    });
  }

  const sideQuestIds = SIDE_QUESTS.map((sq) => sq.id);
  const rawPerm = rawLoaded.permanentBonuses;
  const mergedPerm = createDefaultPermanentBonuses();
  if (rawPerm && typeof rawPerm === 'object') {
    (Object.keys(mergedPerm) as Array<keyof typeof mergedPerm>).forEach((k) => {
      if (typeof rawPerm[k] === 'number' && Number.isFinite(rawPerm[k])) {
        mergedPerm[k] = Math.max(0, rawPerm[k]);
      }
    });
  }

  const next: GameState = {
    ...fresh,
    ...rawLoaded,
    questSchemaVersion: 2,
    permanentBonuses: mergedPerm,
    currencies: { ...fresh.currencies, ...(rawLoaded.currencies || {}) },
    trashLoot: { ...fresh.trashLoot, ...(rawLoaded.trashLoot || {}) },
    equipped: mergedEquipped,
    inventory: mergedInventory,
    skillLevels: mergedSkillLevels,
    flowUnlocks: mergedFlowUnlocks,
    passives: mergedPassives,
    regionKills: { ...fresh.regionKills, ...(rawLoaded.regionKills || {}) },
    bossKills: { ...fresh.bossKills, ...(rawLoaded.bossKills || {}) },
    spotKills: cleanTypedMap(rawLoaded.spotKills, SPOT_IDS, (v) =>
      Math.min(SPOT_BOSS_KILLS, Math.max(0, Math.floor(Number(v) || 0))),
    ),
    spotTotalKills: cleanTypedMap(rawLoaded.spotTotalKills, SPOT_IDS, (v) =>
      Math.max(0, Math.floor(Number(v) || 0)),
    ),
    spotBossCleared: cleanTypedMap(rawLoaded.spotBossCleared, SPOT_IDS, (v) => v === true),
    spotBossKills: cleanTypedMap(rawLoaded.spotBossKills, SPOT_IDS, (v) =>
      Math.max(0, Math.floor(Number(v) || 0)),
    ),
    unlockedSpots: {
      bal_1: true,
      ...cleanTypedMap(rawLoaded.unlockedSpots, SPOT_IDS, (v) => v === true),
    },
    sideQuestProgress: cleanTypedMap(rawLoaded.sideQuestProgress, sideQuestIds, (v) =>
      Math.max(0, Math.floor(Number(v) || 0)),
    ),
    sideQuestCompletions: cleanTypedMap(rawLoaded.sideQuestCompletions, sideQuestIds, (v) =>
      Math.max(0, Math.floor(Number(v) || 0)),
    ),
    trackedSideQuestId:
      typeof rawLoaded.trackedSideQuestId === 'string' && sideQuestIds.includes(rawLoaded.trackedSideQuestId)
        ? rawLoaded.trackedSideQuestId
        : null,
    bossDropStreak: cleanTypedMap(rawLoaded.bossDropStreak, TERR_IDS, (v) =>
      Math.min(4, Math.max(0, Math.floor(Number(v) || 0))),
    ),
    stats: { ...fresh.stats, ...(rawLoaded.stats || {}) },
  };

  if (!CLASSES_CONFIG[next.classId]) next.classId = 'warrior';
  next.unlockedTerritories = Math.min(
    TERRITORIES_CONFIG.length,
    Math.max(1, Math.floor(Number(next.unlockedTerritories) || 1)),
  );
  next.territoryIndex = Math.min(
    next.unlockedTerritories - 1,
    Math.max(0, Math.floor(Number(next.territoryIndex) || 0)),
  );
  const tCfg = TERRITORIES_CONFIG[next.territoryIndex] || TERRITORIES_CONFIG[0];
  next.spotIndex = Math.min(
    tCfg.spots.length - 1,
    Math.max(0, Math.floor(Number(next.spotIndex) || 0)),
  );

  // Migrate pre-overhaul v1 saves gracefully so unlocked zones/spots stay accessible
  if (!rawLoaded.questSchemaVersion) {
    for (let ti = 0; ti < next.unlockedTerritories; ti += 1) {
      const terr = TERRITORIES_CONFIG[ti];
      if (!terr) continue;
      terr.spots.forEach((sp, si) => {
        const prevCleared =
          ti < next.unlockedTerritories - 1 ||
          si === 0 ||
          (next.spotKills[sp.id] || 0) > 0 ||
          !!next.spotBossCleared[sp.id] ||
          (ti === next.territoryIndex && si <= next.spotIndex);
        if (prevCleared) next.unlockedSpots[sp.id] = true;
        if ((next.spotKills[sp.id] || 0) > (next.spotTotalKills[sp.id] || 0)) {
          next.spotTotalKills[sp.id] = next.spotKills[sp.id];
        }
        if (next.spotBossCleared[sp.id] && !(next.spotBossKills[sp.id] > 0)) {
          next.spotBossKills[sp.id] = 1;
        }
      });
    }
    const legacyIdx = Math.max(0, Math.floor(Number(rawLoaded.questIndex) || 0));
    const actBaseIdx = Math.min(MAIN_QUESTLINE.length, (next.unlockedTerritories - 1) * 6);
    next.questIndex = legacyIdx >= 14 ? Math.max(24, actBaseIdx) : Math.max(actBaseIdx, Math.min(legacyIdx, MAIN_QUESTLINE.length));
  }

  next.questIndex = Math.min(
    MAIN_QUESTLINE.length,
    Math.max(0, Math.floor(Number(next.questIndex) || 0)),
  );

  // Ensure every claimed chapter's spot/territory unlocks are reflected
  for (let i = 0; i < next.questIndex; i += 1) {
    const mq = MAIN_QUESTLINE[i];
    if (!mq) continue;
    if (mq.unlockSpotId) next.unlockedSpots[mq.unlockSpotId] = true;
    if (mq.unlockTerritoryIdx !== undefined) {
      next.unlockedTerritories = Math.max(next.unlockedTerritories, Math.min(TERRITORIES_CONFIG.length, mq.unlockTerritoryIdx + 1));
      const unlockedT = TERRITORIES_CONFIG[mq.unlockTerritoryIdx];
      if (unlockedT?.spots[0]) next.unlockedSpots[unlockedT.spots[0].id] = true;
    }
  }
  for (let ti = 0; ti < next.unlockedTerritories; ti += 1) {
    const firstSpot = TERRITORIES_CONFIG[ti]?.spots[0];
    if (firstSpot) next.unlockedSpots[firstSpot.id] = true;
  }

  if (
    !next.enhanceSelection ||
    (next.enhanceSelection.source === 'inventory' &&
      !next.inventory.some((i) => i.uid === next.enhanceSelection.key))
  ) {
    next.enhanceSelection = { source: 'equipped', key: 'mainhand' };
  }

  if (typeof rawLoaded.totalSp !== 'number') {
    const legacySp = Math.max(0, Number(rawLoaded.sp) || 0);
    next.totalSp = Math.max(4, legacySp + Math.max(1, next.level) * 2);
  }
  if (typeof rawLoaded.skillLevel !== 'number') {
    next.skillLevel = Math.max(1, next.level);
    next.skillExp = 0;
  }

  replaceGameState(next);

  const activeSpent = getClassSpentSp(gameState.classId);
  if (activeSpent > gameState.totalSp) {
    gameState.totalSp = activeSpent;
  }
  syncAvailableSp();
}

export function registerOfflineKills(n: number): boolean {
  const t = TERRITORIES_CONFIG[gameState.territoryIndex] || TERRITORIES_CONFIG[0];
  const s = t.spots[gameState.spotIndex] || t.spots[0];
  const prev = gameState.spotKills[s.id] || 0;
  gameState.regionKills[t.id] = (gameState.regionKills[t.id] || 0) + n;
  gameState.spotKills[s.id] = Math.min(SPOT_BOSS_KILLS, prev + n);
  gameState.spotTotalKills[s.id] = (gameState.spotTotalKills[s.id] || 0) + n;

  SIDE_QUESTS.forEach((sq) => {
    const minT = sq.unlockReq.minTerritoryIdx ?? 0;
    if (gameState.unlockedTerritories <= minT) return;
    if (sq.unlockReq.spotId && !gameState.unlockedSpots[sq.unlockReq.spotId]) return;
    if (isSideQuestCompletedOnce(sq)) return;
    if (
      (sq.objectiveType === 'kills_in_territory' && sq.objectiveTargetId === t.id) ||
      (sq.objectiveType === 'kills_in_spot' && sq.objectiveTargetId === s.id) ||
      sq.objectiveType === 'total_kills'
    ) {
      gameState.sideQuestProgress[sq.id] = Math.min(
        sq.target,
        (gameState.sideQuestProgress[sq.id] || 0) + n,
      );
    }
  });

  return prev < SPOT_BOSS_KILLS && prev + n >= SPOT_BOSS_KILLS;
}

export function processOfflineProgress(seconds: number): OfflineReport {
  const stats = calculatePlayerStats();
  const territory = TERRITORIES_CONFIG[gameState.territoryIndex] || TERRITORIES_CONFIG[0];
  const spot = territory.spots[gameState.spotIndex] || territory.spots[0];
  const isAwk = gameState.level >= 56 && gameState.specMode === 'awakening';
  const isSucc = gameState.level >= 56 && gameState.specMode === 'succession';
  const effectiveAp = isAwk
    ? stats.aap * 0.65 + stats.ap * 0.35
    : stats.ap * (isSucc ? 1.45 : 1.0);
  const dpMit = 100 / (100 + spot.dp * 0.65);
  const dmgPerSec = Math.max(
    12,
    effectiveAp * 1.55 * dpMit * (1 + stats.crit * 0.65) * (1 + stats.spd),
  );
  const secPerKill = Math.max(1.2, spot.hp / dmgPerSec + 0.65);
  const kills = Math.max(1, Math.floor(seconds / secPerKill));

  const startLevel = gameState.level;
  const startSkillLevel = gameState.skillLevel;
  let earnedSilver = 0;
  let earnedExp = 0;
  let earnedSkillExp = 0;
  let earnedSp = 0;
  let earnedBsW = 0;
  let earnedBsA = 0;
  let earnedMem = 0;
  const droppedItems: string[] = [];
  let extraDroppedCount = 0;

  for (let i = 0; i < kills; i++) {
    earnedSilver += Math.round(spot.silver * (0.9 + Math.random() * 0.25));
    earnedExp += spot.exp;
    earnedSkillExp += Math.round(spot.exp * 0.85);
    if (Math.random() < 0.08) earnedBsW += 1;
    if (Math.random() < 0.08) earnedBsA += 1;
    if (Math.random() < 0.025) earnedMem += 1;
    if (gameState.autoSellTrash) {
      earnedSilver += spot.trashVal;
    } else {
      gameState.trashLoot.count += 1;
      gameState.trashLoot.value += spot.trashVal;
    }
    if (Math.random() < 0.012 && gameState.inventory.length < 60) {
      const tplId = spot.drops[Math.floor(Math.random() * spot.drops.length)];
      if (GEAR_CATALOG[tplId]) {
        gameState.inventory.push(createGearInstance(tplId, 0));
        if (droppedItems.length < 8) droppedItems.push(GEAR_CATALOG[tplId].name);
        else extraDroppedCount += 1;
      }
    }
  }

  gameState.currencies.silver += earnedSilver;
  gameState.currencies.blackStoneWeapon += earnedBsW;
  gameState.currencies.blackStoneArmor += earnedBsA;
  gameState.currencies.memoryFragments += earnedMem;
  gameState.stats.totalKills += kills;
  registerOfflineKills(kills);

  gameState.exp += earnedExp;
  while (gameState.exp >= getExpForNextLevel(gameState.level)) {
    gameState.exp -= getExpForNextLevel(gameState.level);
    gameState.level += 1;
    earnedSp += 1;
  }

  gameState.skillExp += earnedSkillExp;
  while (gameState.skillExp >= getSkillExpForNextLevel(gameState.skillLevel)) {
    gameState.skillExp -= getSkillExpForNextLevel(gameState.skillLevel);
    gameState.skillLevel += 1;
    earnedSp += 2;
  }

  gameState.totalSp += earnedSp;
  syncAvailableSp();

  const report: OfflineReport = {
    seconds,
    spotName: spot.name,
    kills,
    earnedSilver,
    earnedExp,
    levelsGained: gameState.level - startLevel,
    earnedSkillExp,
    skillLevelsGained: gameState.skillLevel - startSkillLevel,
    earnedSp,
    earnedBsW,
    earnedBsA,
    earnedMem,
    droppedItems,
    extraDroppedCount,
  };

  EmberEvents.emit('offline:report', report);
  saveGame(true);
  return report;
}

export function saveGame(silent = true): void {
  if (!runtime.sessionStarted) return;
  try {
    gameState.lastSaveTimestamp = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    if (!silent) {
      EmberEvents.emit('toast:shown', {
        message: 'Game progress saved to browser storage.',
        type: 'success',
      });
    }
    if (backupDirHandle) {
      void writeJsonSnapshotToFolder().catch(() => {
        /* ignore background snapshot error */
      });
    }
  } catch (err) {
    console.error('Save error:', err);
  }
}

export function loadGameAndProcessOffline(): boolean {
  try {
    const savedRaw = localStorage.getItem(STORAGE_KEY);
    if (!savedRaw) return false;
    const parsed = JSON.parse(savedRaw);
    mergeLoadedState(parsed);
    const now = Date.now();
    const elapsedSec = Math.floor((now - (gameState.lastSaveTimestamp || now)) / 1000);
    if (elapsedSec >= 30) {
      processOfflineProgress(Math.min(elapsedSec, MAX_OFFLINE_SECONDS));
    }
    return true;
  } catch (err) {
    console.error('Failed to load save:', err);
    return false;
  }
}

function encodeUtf8Base64(str: string): string {
  if (typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  return btoa(str);
}

function decodeUtf8Base64(b64: string): string {
  const bin = atob(b64.trim());
  if (typeof TextDecoder !== 'undefined') {
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return bin;
}

export function encodeSaveBase64(): string {
  gameState.lastSaveTimestamp = Date.now();
  return encodeUtf8Base64(JSON.stringify(gameState));
}

export function decodeSaveBase64(b64Str: string): Record<string, any> {
  const jsonStr = decodeUtf8Base64(b64Str);
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== 'object' || !parsed.classId || !parsed.currencies) {
    throw new Error('Invalid save structure');
  }
  return parsed;
}

export function exportSaveJson(): string {
  gameState.lastSaveTimestamp = Date.now();
  return JSON.stringify(gameState, null, 2);
}

export function importSaveJson(rawText: string): Record<string, any> {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error('Empty save payload');
  const parsed = trimmed.startsWith('{') ? JSON.parse(trimmed) : decodeSaveBase64(trimmed);
  if (!parsed || typeof parsed !== 'object' || !parsed.classId || !parsed.currencies) {
    throw new Error('Invalid save structure');
  }
  return parsed;
}

export function downloadSaveJsonFile(): void {
  const json = exportSaveJson();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  a.href = url;
  a.download = `emberdune-${gameState.classId}-lv${gameState.level}-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function isFileBackupSupported(): boolean {
  return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export function getBackupFolderName(): string | null {
  return backupDirHandle ? backupDirHandle.name : null;
}

export function getLastBackupAt(): number | null {
  return lastBackupAt;
}

export async function pickBackupDirectory(): Promise<string> {
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: string }) => Promise<DirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  if (!picker) {
    throw new Error('Folder backup requires a Chromium browser with File System Access support.');
  }
  const handle = await picker({ mode: 'readwrite' });
  backupDirHandle = handle;
  await writeJsonSnapshotToFolder();
  EmberEvents.emit('save:vaultChanged', { reason: 'connected' });
  return handle.name;
}

export async function writeJsonSnapshotToFolder(): Promise<void> {
  if (!backupDirHandle) return;
  const json = exportSaveJson();
  const latestHandle = await backupDirHandle.getFileHandle('emberdune-latest.json', { create: true });
  const writable = await latestHandle.createWritable();
  await writable.write(json);
  await writable.close();
  lastBackupAt = Date.now();
  EmberEvents.emit('save:vaultChanged', { reason: 'snapshot' });
}

export function clearBackupDirectory(): void {
  backupDirHandle = null;
  EmberEvents.emit('save:vaultChanged', { reason: 'disconnected' });
}

import { GEAR_CATALOG } from './gear';
import { calculatePlayerStats, gameState } from '../state/store';
import type { QuestConfig, TerritoryConfig } from '../types/game';

export const SPOT_BOSS_NAMES: Record<string, [string, string, string]> = {
  bal: ['Dim Tree Spirit', "Giath's Echo", 'Offin'],
  ser: ['Muraka', 'Quint', 'Karanda'],
  cal: ['Kzarka', "Muskan's Echo", 'Vell'],
  med: ["Kutum's Echo", "Hexe Marie's Echo", 'Red Nose Champion'],
  val: ["Ferrid's Echo", "Dastard Bheg's Echo", 'Garmoth'],
};

type RawSpotTuple = [
  string,
  string[],
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  string[],
];

interface RawTerritoryInput {
  id: string;
  pfx: string;
  name: string;
  recGS: number;
  desc: string;
  boss: {
    name: string;
    hp: number;
    ap: number;
    dp: number;
    eva: number;
    acc: number;
    silver: number;
    exp: number;
    sp: number;
    drops: string[];
  };
  spots: RawSpotTuple[];
}

const RAW_TERRITORIES: RawTerritoryInput[] = [
  {
    id: 'balenos',
    pfx: 'bal',
    name: 'Balenos',
    recGS: 25,
    desc: 'Sunlit coastal hills and ancient stone ruins inhabited by beetles, wolves, and rebellious imps.',
    boss: {
      name: 'Red Nose & Giath',
      hp: 2600,
      ap: 38,
      dp: 18,
      eva: 25,
      acc: 85,
      silver: 4500,
      exp: 1200,
      sp: 3,
      drops: ['giath_helmet', 'rednose_main', 'rednose_ring', 'yuria_main', 'liverto_main', 'bares_ring', 'bares_neck'],
    },
    spots: [
      ['Grass Beetle Plains', ['Grass Beetle', 'Parasitic Bee'], 3, 110, 10, 4, 10, 65, 45, 28, 'Beetle Carapace', 18, ['taritas_armor', 'taritas_helmet', 'bares_ring']],
      ['Wolf Hills', ['Gray Wolf', 'Steel Imp'], 9, 240, 18, 8, 16, 72, 95, 58, 'Wolf Pelt', 36, ['taritas_gloves', 'taritas_shoes', 'yuria_main', 'rosar_sub']],
      ['Cron Castle Outskirts', ['Altar Imp', 'Rebel Soldier'], 16, 460, 28, 13, 22, 80, 175, 110, 'Broken Blade', 65, ['yuria_main', 'grunil_helmet', 'bares_neck']],
    ],
  },
  {
    id: 'serendia',
    pfx: 'ser',
    name: 'Serendia',
    recGS: 75,
    desc: 'Fog-shrouded marshes and corrupted monasteries teeming with Fogans and fanatic cultists.',
    boss: {
      name: 'Dastard Bheg & Muskan',
      hp: 9500,
      ap: 88,
      dp: 45,
      eva: 45,
      acc: 115,
      silver: 18000,
      exp: 4800,
      sp: 4,
      drops: ['bheg_gloves', 'muskan_shoes', 'liverto_main', 'grunil_armor'],
    },
    spots: [
      ['Southern Swamp', ['Swamp Fogan', 'Marsh Naga'], 21, 820, 42, 20, 28, 90, 310, 195, 'Fogan Webfoot', 115, ['grunil_armor', 'grunil_gloves', 'rosar_sub']],
      ['Bloody Monastery', ['Monastery Cultist', 'Crimson Zealot'], 27, 1450, 58, 28, 34, 98, 520, 320, 'Cultist Token', 190, ['grunil_shoes', 'liverto_main', 'bares_ring']],
      ['Biraghi Den', ['Bandit Bruiser', 'Swamp Commander'], 32, 2300, 74, 36, 40, 106, 820, 490, 'Bandit Gold Coin', 290, ['liverto_main', 'grunil_helmet', 'shultz_neck']],
    ],
  },
  {
    id: 'calpheon',
    pfx: 'cal',
    name: 'Calpheon',
    recGS: 145,
    desc: 'Ancient forests, Lake Kaia, and the cursed Hexe Sanctuary under a pale twilight moon.',
    boss: {
      name: 'Hexe Marie',
      hp: 32000,
      ap: 165,
      dp: 85,
      eva: 68,
      acc: 150,
      silver: 65000,
      exp: 16500,
      sp: 5,
      drops: ['mark_of_shadow', 'kzarka_main', 'giath_helmet', 'shultz_neck'],
    },
    spots: [
      ['Mansha Forest', ['Mansha Goblin', 'Mansha Warrior'], 36, 3800, 96, 48, 46, 118, 1250, 760, 'Mansha Javelin', 440, ['grunil_armor', 'grunil_gloves', 'shultz_neck']],
      ['Lake Kaia', ['Catfishman', 'Fat Catfishman'], 41, 6100, 122, 62, 54, 130, 1950, 1180, 'Catfishman Scale', 680, ['liverto_main', 'rosar_sub', 'mark_of_shadow']],
      ['Hexe Sanctuary', ['Hexe Skeleton', 'Skeleton Witmirth'], 45, 9200, 148, 74, 62, 142, 2900, 1750, 'Cursed Bone', 980, ['mark_of_shadow', 'grunil_shoes', 'merc_awakening']],
    ],
  },
  {
    id: 'mediah',
    pfx: 'med',
    name: 'Mediah',
    recGS: 240,
    desc: 'Scorched crimson mesas and iron fortresses ruled by the Helms clan and Sausan mercenaries.',
    boss: {
      name: "Ferrid & Illezra's Shadow",
      hp: 105000,
      ap: 295,
      dp: 150,
      eva: 95,
      acc: 195,
      silver: 220000,
      exp: 52000,
      sp: 6,
      drops: ['dim_tree_armor', 'dandelion_awk', 'kzarka_main', 'bheg_gloves'],
    },
    spots: [
      ['Helms Post', ['Helms Golem', 'Helms Destroyer'], 49, 14800, 185, 95, 72, 158, 4400, 2650, 'Helms Broken Mace', 1450, ['merc_awakening', 'ult_awakening', 'grunil_helmet']],
      ['Sausan Garrison', ['Sausan Guard', 'Sausan Cannoneer'], 52, 23500, 225, 118, 82, 172, 6800, 4100, 'Sausan Supply Crate', 2200, ['ult_awakening', 'mark_of_shadow', 'shultz_neck']],
      ['Abandoned Iron Mine', ['Rhutum Sentry', 'Shadow Knight'], 55, 36000, 265, 136, 90, 185, 10200, 6300, 'Dark Iron Ore', 3300, ['ult_awakening', 'dim_tree_armor', 'kzarka_main']],
    ],
  },
  {
    id: 'valencia',
    pfx: 'val',
    name: 'Valencia',
    recGS: 360,
    desc: 'Vast starlit desert dunes where ancient Aakman guardians and dragon-lords Nouver & Kutum awaken.',
    boss: {
      name: 'Nouver & Kutum',
      hp: 340000,
      ap: 510,
      dp: 260,
      eva: 135,
      acc: 250,
      silver: 750000,
      exp: 165000,
      sp: 8,
      drops: ['nouver_sub', 'kutum_sub', 'ogre_ring', 'crescent_ring', 'dandelion_awk'],
    },
    spots: [
      ['Bashim Base', ['Bashim Warrior', 'Bashim Skirmisher'], 57, 58000, 330, 175, 102, 205, 16500, 9800, 'Bashim Brass Emblem', 5200, ['ult_awakening', 'crescent_ring', 'muskan_shoes']],
      ["Gahaz Bandit's Lair", ['Gahaz Assassin', 'Shadow of Gahaz'], 60, 92000, 405, 210, 116, 225, 26000, 15500, 'Gahaz Bandit Seal', 8400, ['crescent_ring', 'nouver_sub', 'kutum_sub']],
      ['Aakman Temple Ruins', ['Aakman Punisher', 'Ancient Guardian'], 63, 145000, 475, 245, 128, 240, 41000, 24000, 'Ancient Power Core', 13200, ['ogre_ring', 'dandelion_awk', 'kzarka_main', 'kutum_sub']],
    ],
  },
];

export const TERRITORIES_CONFIG: TerritoryConfig[] = RAW_TERRITORIES.map(({ pfx, spots, boss, ...t }) => {
  const B = {
    ...boss,
    hp: Math.round(boss.hp * 1.6),
    ap: Math.round(boss.ap * 1.55),
    dp: Math.round(boss.dp * 1.45),
    sp: Math.max(2, Math.ceil(boss.sp * 0.65)),
    bars: 2,
  };
  const HF = [0.25, 0.45, 0.7] as const;
  const AF = [0.7, 0.85, 1.0] as const;
  const RF = [0.2, 0.35, 0.55] as const;
  return {
    ...t,
    theme: t.id,
    boss: B,
    spots: spots.map(([name, mobNames, lv, hp, ap, dp, eva, acc, silver, exp, trashName, trashVal, drops], i) => ({
      id: `${pfx}_${i + 1}`,
      name,
      mobNames,
      lv,
      hp: Math.round(hp * 1.35),
      ap: Math.round(ap * 1.45),
      dp: Math.round(dp * 1.35),
      eva: Math.round(eva * 1.15),
      acc,
      silver,
      exp,
      trashName,
      trashVal,
      drops,
      sb: {
        name: SPOT_BOSS_NAMES[pfx][i],
        hp: Math.round(B.hp * HF[i]),
        ap: Math.round(B.ap * AF[i]),
        dp: Math.round(B.dp * AF[i]),
        eva: Math.round(B.eva * AF[i]),
        acc: B.acc,
        silver: Math.round(B.silver * RF[i]),
        exp: Math.round(B.exp * RF[i]),
        sp: 1,
        bs: 2 + i,
      },
    })),
  };
});

export const SPOT_IDS: string[] = TERRITORIES_CONFIG.flatMap((t) => t.spots.map((s) => s.id));
export const TERR_IDS: string[] = TERRITORIES_CONFIG.map((t) => t.id);

export function terrById(id: string): TerritoryConfig {
  return TERRITORIES_CONFIG.find((t) => t.id === id) || TERRITORIES_CONFIG[0];
}

export function bossGear(tid: string): string[] {
  return terrById(tid).boss.drops.filter((id) => GEAR_CATALOG[id]?.tier === 'boss');
}

export function spotBossGear(tid: string, si: number): string[] {
  const t = terrById(tid);
  const ok = (ids: string[]) => ids.filter((id) => GEAR_CATALOG[id] && /^(green|blue)$/.test(GEAR_CATALOG[id].tier));
  const own = ok(t.spots[si]?.drops || []);
  return own.length ? own : ok(t.spots.flatMap((s) => s.drops));
}

export const MAIN_QUESTLINE: QuestConfig[] = [
  { id: 'q1', title: 'First Blood', desc: 'Defeat 15 monsters', target: 15, progress: () => gameState.stats.totalKills || 0, reward: { silver: 800, bsW: 2, bsA: 2, sp: 1 } },
  { id: 'q2', title: 'Black Stone Tempering', desc: 'Attempt 3 gear enhancements', target: 3, progress: () => gameState.stats.totalEnhances || 0, reward: { silver: 1500, bsW: 3, bsA: 3, sp: 1 } },
  { id: 'q3', title: 'Balenos Cleansing', desc: 'Reach 100 kills in Balenos', target: 100, progress: () => gameState.regionKills.balenos || 0, reward: { silver: 3000, mem: 2, sp: 2 } },
  { id: 'q4', title: 'Rift of Red Nose', desc: 'Defeat the Balenos Territory Boss', target: 1, progress: () => gameState.bossKills.balenos || 0, reward: { silver: 6000, bsW: 5, bsA: 5, sp: 2 } },
  { id: 'q5', title: 'Growing Shadow', desc: 'Reach Combat Level 15', target: 15, progress: () => gameState.level || 1, reward: { silver: 8000, mem: 4, sp: 2 } },
  { id: 'q6', title: 'Marshland Purge', desc: 'Defeat the Serendia Territory Boss', target: 1, progress: () => gameState.bossKills.serendia || 0, reward: { silver: 20000, bsW: 8, bsA: 8, sp: 3 } },
  { id: 'q7', title: 'Forged in Fire', desc: 'Attempt 15 gear enhancements', target: 15, progress: () => gameState.stats.totalEnhances || 0, reward: { silver: 25000, mem: 6, sp: 2 } },
  { id: 'q8', title: 'Twilight Witch', desc: 'Defeat Hexe Marie in Calpheon', target: 1, progress: () => gameState.bossKills.calpheon || 0, reward: { silver: 60000, bsW: 12, bsA: 12, sp: 3 } },
  { id: 'q9', title: 'Iron & Ruin', desc: 'Reach Combat Level 45', target: 45, progress: () => gameState.level || 1, reward: { silver: 85000, mem: 10, sp: 3 } },
  { id: 'q10', title: 'Shadow of Mediah', desc: 'Defeat the Mediah Territory Boss', target: 1, progress: () => gameState.bossKills.mediah || 0, reward: { silver: 180000, bsW: 18, bsA: 18, sp: 4 } },
  { id: 'q11', title: 'The True Ascension', desc: 'Reach Lv. 56 & choose Awakening or Succession', target: 1, progress: () => (gameState.level >= 56 && gameState.specMode !== 'none' ? 1 : 0), reward: { silver: 250000, mem: 15, sp: 5 } },
  { id: 'q12', title: 'Dune Conqueror', desc: 'Reach 100 kills in Valencia', target: 100, progress: () => gameState.regionKills.valencia || 0, reward: { silver: 400000, bsW: 25, bsA: 25, sp: 4 } },
  { id: 'q13', title: 'Lords of the Desert', desc: 'Defeat Nouver & Kutum in Valencia', target: 1, progress: () => gameState.bossKills.valencia || 0, reward: { silver: 800000, mem: 25, sp: 6 } },
  { id: 'q14', title: "Sovereign's Ascent", desc: 'Reach 350 Gear Score', target: 350, progress: () => calculatePlayerStats().gs, reward: { silver: 1500000, bsW: 40, bsA: 40, sp: 8 } },
];

export const BLACK_SPIRIT_QUOTES: string[] = [
  "Hehehe... Look at those shiny Black Stones! Let's feed them to your gear and watch it glow!",
  'Power is all that matters in this world. Hunt more monsters and feed me their dark energy!',
  "Failed an enhancement? Don't sulk! Those Failstacks are pure concentrated luck waiting to burst!",
  "At Level 56, I'll show you the true power slumbering inside your weapon. Keep grinding!",
  'Every grind spot hides a boss. Claim 100 kills there and tear open a Dark Rift!',
  'Why carry heavy Trash Loot when you can turn it into gleaming Silver coins? Hehehe!',
];

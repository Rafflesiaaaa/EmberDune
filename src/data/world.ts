import { GEAR_CATALOG } from './gear';
import type { SpotEnemyDef, TerritoryConfig } from '../types/game';

export const SPOT_BOSS_NAMES: Record<string, [string, string, string]> = {
  bal: ['Dim Tree Spirit', "Giath's Echo", 'Offin'],
  ser: ['Muraka', 'Quint', 'Karanda'],
  cal: ['Kzarka', "Muskan's Echo", 'Vell'],
  med: ["Kutum's Echo", "Hexe Marie's Echo", 'Red Nose Champion'],
  val: ["Ferrid's Echo", "Dastard Bheg's Echo", 'Garmoth'],
};

type RawSpotTuple = [
  string,
  SpotEnemyDef[],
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
      [
        'Grass Beetle Plains',
        [
          { name: 'Grass Beetle', role: 'skirmisher', arch: 'beetle', color: '#4d7c0f', accent: '#bef264' },
          { name: 'Parasitic Bee', role: 'skirmisher', arch: 'bee', color: '#ca8a04', accent: '#38bdf8' },
          { name: 'Sly Fox', role: 'charger', arch: 'fox', color: '#c2410c', accent: '#fed7aa' },
          { name: 'Stoneback Crab', role: 'bruiser', arch: 'crab', color: '#78716c', accent: '#f97316' },
          { name: 'Grass Hedgehog', role: 'bruiser', arch: 'hedgehog', color: '#57534e', accent: '#a3e635' },
        ],
        3, 110, 10, 4, 10, 65, 45, 28, 'Beetle Carapace', 18, ['taritas_armor', 'taritas_helmet', 'bares_ring'],
      ],
      [
        'Wolf Hills',
        [
          { name: 'Gray Wolf', role: 'charger', arch: 'wolf', color: '#64748b', accent: '#e2e8f0' },
          { name: 'Red Wolf', role: 'charger', arch: 'wolf', color: '#991b1b', accent: '#fca5a5' },
          { name: 'Steel Imp', role: 'skirmisher', arch: 'imp', color: '#475569', accent: '#f87171' },
          { name: 'Steel Imp Warrior', role: 'bruiser', arch: 'imp', color: '#334155', accent: '#fb923c' },
          { name: 'Steel Imp Wizard', role: 'caster', arch: 'imp', color: '#7f1d1d', accent: '#f43f5e', projKind: 'orb' },
        ],
        9, 240, 18, 8, 16, 72, 95, 58, 'Wolf Pelt', 36, ['taritas_gloves', 'taritas_shoes', 'yuria_main', 'rosar_sub'],
      ],
      [
        'Cron Castle Outskirts',
        [
          { name: 'Altar Imp', role: 'skirmisher', arch: 'imp', color: '#9f1239', accent: '#fde047' },
          { name: 'Altar Imp Thrower', role: 'archer', arch: 'imp', color: '#be123c', accent: '#fbbf24', projKind: 'bolt' },
          { name: 'Cron Rebel Soldier', role: 'bruiser', arch: 'rebel', color: '#475569', accent: '#dc2626' },
          { name: 'Cron Rebel Scout', role: 'archer', arch: 'rebel', color: '#334155', accent: '#fb7185', projKind: 'arrow' },
          { name: 'Cron Castle Guard', role: 'bruiser', arch: 'rebel', color: '#1e293b', accent: '#f59e0b' },
        ],
        16, 460, 28, 13, 22, 80, 175, 110, 'Broken Blade', 65, ['yuria_main', 'grunil_helmet', 'bares_neck'],
      ],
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
      [
        'Southern Swamp',
        [
          { name: 'Swamp Fogan', role: 'skirmisher', arch: 'fogan', color: '#0d9488', accent: '#bef264' },
          { name: 'Fogan Bruiser', role: 'bruiser', arch: 'fogan', color: '#0f766e', accent: '#facc15' },
          { name: 'Fogan Seer', role: 'caster', arch: 'fogan', color: '#14b8a6', accent: '#5eead4', projKind: 'orb' },
          { name: 'Marsh Naga', role: 'skirmisher', arch: 'naga', color: '#15803d', accent: '#a3e635' },
          { name: 'Marsh Naga Axeman', role: 'bruiser', arch: 'naga', color: '#166534', accent: '#fbbf24' },
        ],
        21, 820, 42, 20, 28, 90, 310, 195, 'Fogan Webfoot', 115, ['grunil_armor', 'grunil_gloves', 'rosar_sub'],
      ],
      [
        'Bloody Monastery',
        [
          { name: 'Monastery Cultist', role: 'skirmisher', arch: 'cultist', color: '#7f1d1d', accent: '#fda4af' },
          { name: 'Cultist Warrior', role: 'bruiser', arch: 'cultist', color: '#881337', accent: '#e2e8f0' },
          { name: 'Cultist Shaman', role: 'caster', arch: 'cultist', color: '#581c87', accent: '#f43f5e', projKind: 'orb' },
          { name: 'Crimson Zealot', role: 'charger', arch: 'cultist', color: '#be123c', accent: '#fef08a' },
          { name: 'Monastery Giant', role: 'bruiser', arch: 'cultist_giant', color: '#4c0519', accent: '#fb7185' },
        ],
        27, 1450, 58, 28, 34, 98, 520, 320, 'Cultist Token', 190, ['grunil_shoes', 'liverto_main', 'bares_ring'],
      ],
      [
        'Biraghi Den',
        [
          { name: 'Biraghi Highwayman', role: 'skirmisher', arch: 'bandit', color: '#78350f', accent: '#fbbf24' },
          { name: 'Bandit Bruiser', role: 'bruiser', arch: 'bandit', color: '#451a03', accent: '#f97316' },
          { name: 'Bandit Lookout', role: 'archer', arch: 'bandit', color: '#3f6212', accent: '#fde047', projKind: 'arrow' },
          { name: 'Bandit Wizard', role: 'caster', arch: 'bandit', color: '#4c1d95', accent: '#c084fc', projKind: 'orb' },
          { name: 'Swamp Commander', role: 'charger', arch: 'bandit', color: '#991b1b', accent: '#fcd34d' },
        ],
        32, 2300, 74, 36, 40, 106, 820, 490, 'Bandit Gold Coin', 290, ['liverto_main', 'grunil_helmet', 'shultz_neck'],
      ],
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
      [
        'Mansha Forest',
        [
          { name: 'Mansha Goblin', role: 'skirmisher', arch: 'mansha', color: '#65a30d', accent: '#d97706' },
          { name: 'Mansha Javelin Thrower', role: 'archer', arch: 'mansha', color: '#4d7c0f', accent: '#fde047', projKind: 'bolt' },
          { name: 'Mansha Warrior', role: 'bruiser', arch: 'mansha', color: '#3f6212', accent: '#f59e0b' },
          { name: 'Mansha Shaman', role: 'caster', arch: 'mansha', color: '#0f766e', accent: '#5eead4', projKind: 'orb' },
          { name: 'Wild Mansha Boar', role: 'charger', arch: 'boar', color: '#573b26', accent: '#fef3c7' },
        ],
        36, 3800, 96, 48, 46, 118, 1250, 760, 'Mansha Javelin', 440, ['grunil_armor', 'grunil_gloves', 'shultz_neck'],
      ],
      [
        'Lake Kaia',
        [
          { name: 'Catfishman', role: 'skirmisher', arch: 'catfish', color: '#0e7490', accent: '#5eead4' },
          { name: 'Catfishman Harpooner', role: 'archer', arch: 'catfish', color: '#155e75', accent: '#7dd3fc', projKind: 'bolt' },
          { name: 'Fat Catfishman', role: 'bruiser', arch: 'catfish_fat', color: '#164e63', accent: '#f472b6' },
          { name: 'Otter Marauder', role: 'charger', arch: 'otter', color: '#92400e', accent: '#38bdf8' },
          { name: 'Catfishman Shaman', role: 'caster', arch: 'catfish', color: '#0f766e', accent: '#a7f3d0', projKind: 'orb' },
        ],
        41, 6100, 122, 62, 54, 130, 1950, 1180, 'Catfishman Scale', 680, ['liverto_main', 'rosar_sub', 'mark_of_shadow'],
      ],
      [
        'Hexe Sanctuary',
        [
          { name: 'Hexe Skeleton', role: 'skirmisher', arch: 'bone', color: '#e2e8f0', accent: '#34d399' },
          { name: 'Skeleton Wolf', role: 'charger', arch: 'bone_wolf', color: '#cbd5e1', accent: '#a855f7' },
          { name: 'Skeleton Archer', role: 'archer', arch: 'bone', color: '#cbd5e1', accent: '#5eead4', projKind: 'arrow' },
          { name: 'Skeleton Witmirth', role: 'caster', arch: 'bone', color: '#a855f7', accent: '#c084fc', projKind: 'orb' },
          { name: 'Green Orc Skeleton', role: 'bruiser', arch: 'bone_orc', color: '#84cc16', accent: '#34d399' },
        ],
        45, 9200, 148, 74, 62, 142, 2900, 1750, 'Cursed Bone', 980, ['mark_of_shadow', 'grunil_shoes', 'merc_awakening'],
      ],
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
      [
        'Helms Post',
        [
          { name: 'Helms Miner', role: 'skirmisher', arch: 'helms', color: '#7c2d12', accent: '#fbbf24' },
          { name: 'Helms Hammer', role: 'bruiser', arch: 'helms', color: '#9a3412', accent: '#f97316' },
          { name: 'Helms Hunter', role: 'archer', arch: 'helms', color: '#57534e', accent: '#fde047', projKind: 'arrow' },
          { name: 'Helms Destroyer', role: 'charger', arch: 'helms', color: '#44403c', accent: '#ef4444' },
          { name: 'Helms Golem', role: 'bruiser', arch: 'golem', color: '#78716c', accent: '#f97316' },
        ],
        49, 14800, 185, 95, 72, 158, 4400, 2650, 'Helms Broken Mace', 1450, ['merc_awakening', 'ult_awakening', 'grunil_helmet'],
      ],
      [
        'Sausan Garrison',
        [
          { name: 'Sausan Guard', role: 'bruiser', arch: 'sausan', color: '#334155', accent: '#f59e0b' },
          { name: 'Sausan Sniper', role: 'archer', arch: 'sausan', color: '#1e293b', accent: '#fbbf24', projKind: 'bullet' },
          { name: 'Sausan Assassin', role: 'charger', arch: 'sausan', color: '#4c1d95', accent: '#f43f5e' },
          { name: 'Sausan Cannoneer', role: 'caster', arch: 'sausan', color: '#7c2d12', accent: '#fb923c', projKind: 'cannon' },
          { name: 'Tough Sausan Soldier', role: 'bruiser', arch: 'sausan', color: '#0f172a', accent: '#ef4444' },
        ],
        52, 23500, 225, 118, 82, 172, 6800, 4100, 'Sausan Supply Crate', 2200, ['ult_awakening', 'mark_of_shadow', 'shultz_neck'],
      ],
      [
        'Abandoned Iron Mine',
        [
          { name: 'Rhutum Sentry', role: 'bruiser', arch: 'rhutum', color: '#475569', accent: '#fb923c' },
          { name: 'Rhutum Fighter', role: 'bruiser', arch: 'rhutum', color: '#334155', accent: '#f97316' },
          { name: 'Mine Supervisor', role: 'charger', arch: 'bandit', color: '#78350f', accent: '#fbbf24' },
          { name: 'Black Robed Mage', role: 'caster', arch: 'cultist', color: '#1e1b4b', accent: '#a855f7', projKind: 'orb' },
          { name: 'Shadow Knight', role: 'charger', arch: 'shade', color: '#3b0764', accent: '#f43f5e' },
        ],
        55, 36000, 265, 136, 90, 185, 10200, 6300, 'Dark Iron Ore', 3300, ['ult_awakening', 'dim_tree_armor', 'kzarka_main'],
      ],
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
      [
        'Bashim Base',
        [
          { name: 'Bashim Skirmisher', role: 'skirmisher', arch: 'bashim', color: '#b45309', accent: '#fde047' },
          { name: 'Bashim Warrior', role: 'bruiser', arch: 'bashim', color: '#9a3412', accent: '#f59e0b' },
          { name: 'Bashim Bow-Scout', role: 'archer', arch: 'bashim', color: '#78350f', accent: '#fef08a', projKind: 'arrow' },
          { name: 'Bashim Horn-Caller', role: 'caster', arch: 'bashim', color: '#991b1b', accent: '#fbbf24', projKind: 'orb' },
          { name: 'Centaur Lancer', role: 'charger', arch: 'centaur', color: '#7c2d12', accent: '#fbbf24' },
        ],
        57, 58000, 330, 175, 102, 205, 16500, 9800, 'Bashim Brass Emblem', 5200, ['ult_awakening', 'crescent_ring', 'muskan_shoes'],
      ],
      [
        "Gahaz Bandit's Lair",
        [
          { name: 'Gahaz Raider', role: 'skirmisher', arch: 'gahaz', color: '#9f1239', accent: '#fbbf24' },
          { name: 'Gahaz Rifleman', role: 'archer', arch: 'gahaz', color: '#451a03', accent: '#fde047', projKind: 'bullet' },
          { name: 'Gahaz Assassin', role: 'charger', arch: 'gahaz', color: '#1e1b4b', accent: '#f43f5e' },
          { name: 'Gahaz Plunderer', role: 'bruiser', arch: 'gahaz', color: '#7f1d1d', accent: '#f59e0b' },
          { name: 'Shadow of Gahaz', role: 'charger', arch: 'shade', color: '#312e81', accent: '#fb7185' },
        ],
        60, 92000, 405, 210, 116, 225, 26000, 15500, 'Gahaz Bandit Seal', 8400, ['crescent_ring', 'nouver_sub', 'kutum_sub'],
      ],
      [
        'Aakman Temple Ruins',
        [
          { name: 'Aakman Punisher', role: 'bruiser', arch: 'aakman', color: '#33294a', accent: '#2dd4bf' },
          { name: 'Aakman Watcher', role: 'caster', arch: 'aakman', color: '#1e1b4b', accent: '#5fd6c4', projKind: 'orb' },
          { name: 'Aakman Airman', role: 'caster', arch: 'aakman_air', color: '#312e81', accent: '#99f6e4', projKind: 'orb' },
          { name: 'Aakman Elite Watcher', role: 'caster', arch: 'aakman', color: '#4c1d95', accent: '#fde047', projKind: 'orb' },
          { name: 'Ancient Guardian', role: 'bruiser', arch: 'golem_aakman', color: '#2e2544', accent: '#2dd4bf' },
        ],
        63, 145000, 475, 245, 128, 240, 41000, 24000, 'Ancient Power Core', 13200, ['ogre_ring', 'dandelion_awk', 'kzarka_main', 'kutum_sub'],
      ],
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
    spots: spots.map(([name, mobDefs, lv, hp, ap, dp, eva, acc, silver, exp, trashName, trashVal, drops], i) => ({
      id: `${pfx}_${i + 1}`,
      name,
      mobNames: mobDefs.map((m) => m.name),
      mobDefs,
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

export const BLACK_SPIRIT_QUOTES: string[] = [
  "Hehehe... Look at those shiny Black Stones! Let's feed them to your gear and watch it glow!",
  'Power is all that matters in this world. Hunt more monsters and feed me their dark energy!',
  "Failed an enhancement? Don't sulk! Those Failstacks are pure concentrated luck waiting to burst!",
  "At Level 56, I'll show you the true power slumbering inside your weapon. Keep grinding!",
  'Every grind spot hides a boss. Claim 100 kills there and tear open a Dark Rift!',
  'Why carry heavy Trash Loot when you can turn it into gleaming Silver coins? Hehehe!',
];

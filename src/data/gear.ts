import type {
  EnhanceLevelConfig,
  GearSlot,
  GearStatsMap,
  GearTemplate,
  GearTier,
} from '../types/game';

export const SLOT_LABELS: Record<GearSlot, string> = {
  mainhand: 'Main Weapon',
  subhand: 'Sub-Weapon',
  awakening: 'Awakening',
  helmet: 'Helmet',
  armor: 'Armor',
  gloves: 'Gloves',
  shoes: 'Shoes',
  ring: 'Ring',
  necklace: 'Necklace',
};

export const SLOTS_ORDER: GearSlot[] = [
  'mainhand',
  'subhand',
  'awakening',
  'helmet',
  'armor',
  'gloves',
  'shoes',
  'ring',
  'necklace',
];

export const WEAPON_SLOTS = new Set<GearSlot>(['mainhand', 'subhand', 'awakening']);

type GearTuple = [string, string, GearSlot, GearTier, GearStatsMap, GearStatsMap, number];

const RAW_GEAR: GearTuple[] = [
  ['militia_main', 'Militia Main Weapon', 'mainhand', 'common', { ap: 8, acc: 6 }, { ap: 2.2, acc: 1.2 }, 150],
  ['yuria_main', 'Yuria Main Weapon', 'mainhand', 'green', { ap: 16, acc: 14 }, { ap: 3.4, acc: 1.8 }, 1200],
  ['liverto_main', 'Liverto Main Weapon', 'mainhand', 'blue', { ap: 26, acc: 24, crit: 0.04 }, { ap: 4.8, acc: 2.5 }, 6500],
  ['kzarka_main', 'Kzarka Main Weapon', 'mainhand', 'boss', { ap: 38, acc: 36, crit: 0.06, spd: 0.05 }, { ap: 6.5, acc: 3.4 }, 45000],
  ['bronze_sub', 'Bronze Offhand', 'subhand', 'common', { ap: 4, dp: 4, acc: 5 }, { ap: 1.2, dp: 1.2, acc: 1 }, 150],
  ['rosar_sub', 'Rosar Offhand', 'subhand', 'green', { ap: 10, dp: 9, eva: 8 }, { ap: 2.2, dp: 2, eva: 1.5 }, 1100],
  ['nouver_sub', 'Nouver Offhand', 'subhand', 'boss', { ap: 28, aap: 16, dp: 8, crit: 0.04 }, { ap: 4.6, aap: 2.4, dp: 1.2 }, 48000],
  ['kutum_sub', 'Kutum Offhand', 'subhand', 'boss', { ap: 22, aap: 12, dp: 20, acc: 22 }, { ap: 3.6, aap: 2, dp: 3.2, acc: 2.2 }, 48000],
  ['merc_awakening', "Mercenary's Awakening", 'awakening', 'green', { aap: 24, acc: 12 }, { aap: 4, acc: 1.5 }, 2500],
  ['ult_awakening', 'Ultimate Awakening', 'awakening', 'blue', { aap: 36, acc: 20 }, { aap: 5.5, acc: 2.2 }, 9500],
  ['dandelion_awk', 'Dandelion Awakening', 'awakening', 'boss', { aap: 52, acc: 30, spd: 0.04 }, { aap: 7.4, acc: 3 }, 55000],
  ['militia_helmet', 'Iron Helmet', 'helmet', 'common', { dp: 5, hp: 20 }, { dp: 1.5, hp: 6 }, 120],
  ['taritas_helmet', 'Taritas Helmet', 'helmet', 'green', { dp: 11, hp: 45, eva: 6 }, { dp: 2.4, hp: 12, eva: 1.2 }, 900],
  ['grunil_helmet', 'Grunil Helmet', 'helmet', 'blue', { dp: 17, hp: 75, ap: 4 }, { dp: 3.3, hp: 18, ap: 0.5 }, 3800],
  ['giath_helmet', "Giath's Helmet", 'helmet', 'boss', { dp: 26, hp: 150, eva: 16 }, { dp: 4.6, hp: 32, eva: 2.4 }, 38000],
  ['militia_armor', 'Padded Gambeson', 'armor', 'common', { dp: 7, hp: 35 }, { dp: 1.8, hp: 10 }, 140],
  ['taritas_armor', 'Taritas Armor', 'armor', 'green', { dp: 15, hp: 75, eva: 8 }, { dp: 2.8, hp: 18, eva: 1.4 }, 1100],
  ['grunil_armor', 'Grunil Armor', 'armor', 'blue', { dp: 22, hp: 125, ap: 4 }, { dp: 3.8, hp: 26, ap: 0.5 }, 4200],
  ['dim_tree_armor', "Dim Tree Spirit's Armor", 'armor', 'boss', { dp: 34, hp: 240, eva: 20 }, { dp: 5.4, hp: 45, eva: 2.8 }, 46000],
  ['militia_gloves', 'Leather Gloves', 'gloves', 'common', { dp: 4, acc: 4 }, { dp: 1.3, acc: 1 }, 110],
  ['taritas_gloves', 'Taritas Gloves', 'gloves', 'green', { dp: 9, acc: 10 }, { dp: 2.1, acc: 1.8 }, 850],
  ['grunil_gloves', 'Grunil Gloves', 'gloves', 'blue', { dp: 14, acc: 16, ap: 4 }, { dp: 2.9, acc: 2.4, ap: 0.5 }, 3500],
  ['bheg_gloves', "Bheg's Gloves", 'gloves', 'boss', { dp: 22, acc: 34, crit: 0.03 }, { dp: 4.1, acc: 3.8 }, 40000],
  ['militia_shoes', 'Worn Boots', 'shoes', 'common', { dp: 4, eva: 4 }, { dp: 1.3, eva: 1 }, 110],
  ['taritas_shoes', 'Taritas Shoes', 'shoes', 'green', { dp: 9, eva: 10 }, { dp: 2.1, eva: 1.8 }, 850],
  ['grunil_shoes', 'Grunil Shoes', 'shoes', 'blue', { dp: 14, eva: 16, hp: 40 }, { dp: 2.9, eva: 2.4, hp: 10 }, 3500],
  ['muskan_shoes', "Muskan's Shoes", 'shoes', 'boss', { dp: 22, eva: 34, spd: 0.03 }, { dp: 4.1, eva: 3.8 }, 40000],
  ['bares_ring', 'Bares Ring', 'ring', 'green', { ap: 5 }, { ap: 1.8 }, 800],
  ['mark_of_shadow', 'Mark of Shadow', 'ring', 'blue', { ap: 10, acc: 6 }, { ap: 2.8, acc: 1.2 }, 5500],
  ['crescent_ring', 'Ring of Crescent Guardian', 'ring', 'boss', { ap: 16, aap: 12, acc: 10 }, { ap: 4, aap: 3, acc: 1.8 }, 42000],
  ['bares_neck', 'Bares Necklace', 'necklace', 'green', { ap: 6, dp: 2 }, { ap: 2, dp: 0.8 }, 900],
  ['shultz_neck', 'Necklace of Shultz', 'necklace', 'blue', { ap: 12, dp: 5, hp: 40 }, { ap: 3.2, dp: 1.4, hp: 12 }, 6000],
  ['ogre_ring', 'Ogre Ring', 'necklace', 'boss', { ap: 22, aap: 18, acc: 14 }, { ap: 5.2, aap: 4.2, acc: 2.2 }, 65000],
  ['rednose_main', "Red Nose's Main Weapon", 'mainhand', 'boss', { ap: 30, acc: 28, crit: 0.05 }, { ap: 5.2, acc: 2.8 }, 30000],
  ['rednose_ring', "Red Nose's Ring", 'ring', 'boss', { ap: 12, aap: 8, acc: 8 }, { ap: 3.2, aap: 2.2, acc: 1.4 }, 28000],
];

export const GEAR_CATALOG: Record<string, GearTemplate> = Object.fromEntries(
  RAW_GEAR.map(([id, name, slot, tier, base, scale, sell]) => [
    id,
    { id, name, slot, tier, isBoss: tier === 'boss', base, scale, sell },
  ]),
);

const RAW_ENHANCE: Array<[string, number, number, number, number, number]> = [
  ['+0', 1, 0, 1, 250, 0],
  ['+1', 1, 0, 1, 400, 0],
  ['+2', 1, 0, 1, 600, 0],
  ['+3', 1, 0, 1, 900, 0],
  ['+4', 1, 0, 1, 1200, 0],
  ['+5', 1, 0, 2, 1800, 0],
  ['+6', 1, 0, 2, 2500, 0],
  ['+7', 0.72, 1, 2, 3500, 1],
  ['+8', 0.62, 1, 3, 5000, 1],
  ['+9', 0.52, 1, 3, 7000, 1],
  ['+10', 0.44, 1, 4, 9500, 2],
  ['+11', 0.36, 1, 4, 13000, 2],
  ['+12', 0.3, 1, 5, 17500, 2],
  ['+13', 0.24, 1, 5, 23000, 3],
  ['+14', 0.19, 1, 6, 30000, 3],
  ['+15', 0.15, 2, 8, 45000, 4],
  ['PRI (I)', 0.12, 2, 10, 75000, 5],
  ['DUO (II)', 0.085, 3, 12, 125000, 6],
  ['TRI (III)', 0.055, 4, 15, 220000, 8],
  ['TET (IV)', 0.028, 5, 20, 400000, 10],
  ['PEN (V)', 0.012, 6, 25, 750000, 15],
];

export const ENHANCEMENT_LEVELS: EnhanceLevelConfig[] = RAW_ENHANCE.map(
  ([label, baseChance, fsGain, stones, silver, mem], lv) => ({
    lv,
    label,
    baseChance,
    fsGain,
    stones,
    silver,
    mem,
  }),
);

export function getEnhanceLabel(lv: number): string {
  return ENHANCEMENT_LEVELS[Math.min(Math.max(0, lv), 20)]?.label || '+0';
}

export function getTransferCost(enhanceLevel: number, isBoss: boolean): number {
  return 5000 + Math.max(0, enhanceLevel) * 1500 * (isBoss ? 2 : 1);
}

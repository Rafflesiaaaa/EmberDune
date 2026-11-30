import { formatNum } from '../core/utils';
import { GEAR_CATALOG, getEnhanceLabel } from './gear';
import { TERRITORIES_CONFIG } from './world';
import { calculatePlayerStats, gameState } from '../state/store';
import type {
  PermanentBonuses,
  QuestConfig,
  QuestReward,
  SideQuestConfig,
} from '../types/game';

function spotProgress(spotId: string, terrId: string, target: number): number {
  if ((gameState.bossKills[terrId] || 0) >= 1) return target;
  return gameState.spotTotalKills[spotId] || 0;
}

function anySpotBossInProgress(spotIds: string[], terrId: string): number {
  if ((gameState.bossKills[terrId] || 0) >= 1) return 1;
  return spotIds.some((id) => (gameState.spotBossKills[id] || 0) >= 1) ? 1 : 0;
}

export const MAIN_QUESTLINE: QuestConfig[] = [
  // ===== ACT I: BALENOS =====
  {
    id: 'mq_01',
    act: 1,
    actTitle: 'Act I · Shadows Over Balenos',
    territoryId: 'balenos',
    spotId: 'bal_1',
    lore: 'The Black Spirit stirs near Velia. Clear the mutated beetles and foxes swarming Grass Beetle Plains.',
    title: 'Awakening in the Plains',
    desc: 'Slay 15 monsters in Grass Beetle Plains',
    target: 15,
    progress: () => spotProgress('bal_1', 'balenos', 15),
    reward: { silver: 1200, exp: 350, skillExp: 250, bsW: 2, bsA: 2, sp: 2 },
  },
  {
    id: 'mq_02',
    act: 1,
    actTitle: 'Act I · Shadows Over Balenos',
    territoryId: 'balenos',
    spotId: 'bal_1',
    lore: 'Feed Black Stones into your gear at the Anvil (I) to awaken hidden strength before climbing Wolf Hills.',
    title: "Black Spirit's Tempering",
    desc: 'Attempt 3 gear enhancements at the Anvil (I)',
    target: 3,
    progress: () => Math.max(gameState.stats.totalEnhances || 0, (gameState.bossKills.balenos || 0) > 0 ? 3 : 0),
    reward: {
      silver: 2200,
      exp: 550,
      skillExp: 350,
      bsW: 3,
      bsA: 3,
      failstacks: 2,
      sp: 1,
      gearId: 'taritas_armor',
    },
    unlockSpotId: 'bal_2',
  },
  {
    id: 'mq_03',
    act: 1,
    actTitle: 'Act I · Shadows Over Balenos',
    territoryId: 'balenos',
    spotId: 'bal_2',
    lore: 'Packs of Gray and Red Wolves have rallied alongside Steel Imps along the rocky ridges.',
    title: 'Howls on Wolf Hills',
    desc: 'Slay 30 monsters in Wolf Hills',
    target: 30,
    progress: () => spotProgress('bal_2', 'balenos', 30),
    reward: {
      silver: 3600,
      exp: 1200,
      skillExp: 800,
      bsW: 4,
      bsA: 4,
      sp: 2,
      gearId: 'taritas_helmet',
    },
  },
  {
    id: 'mq_04',
    act: 1,
    actTitle: 'Act I · Shadows Over Balenos',
    territoryId: 'balenos',
    spotId: 'bal_2',
    lore: 'Reach 100 kills at Grass Beetle Plains or Wolf Hills to tear open a Dark Rift and defeat its Spot Boss.',
    title: 'Rift Beneath the Hills',
    desc: 'Defeat a Balenos Spot Boss (Grass Beetle Plains or Wolf Hills)',
    target: 1,
    progress: () => anySpotBossInProgress(['bal_1', 'bal_2'], 'balenos'),
    reward: {
      silver: 6000,
      exp: 2200,
      skillExp: 1400,
      mem: 3,
      failstacks: 2,
      sp: 2,
      gearId: 'yuria_main',
    },
    unlockSpotId: 'bal_3',
  },
  {
    id: 'mq_05',
    act: 1,
    actTitle: 'Act I · Shadows Over Balenos',
    territoryId: 'balenos',
    spotId: 'bal_3',
    lore: 'Cron Rebels and Altar Imps guard the ruined battlements overlooking the northern sea.',
    title: 'Storming Cron Outskirts',
    desc: 'Slay 40 monsters in Cron Castle Outskirts',
    target: 40,
    progress: () => spotProgress('bal_3', 'balenos', 40),
    reward: {
      silver: 9000,
      exp: 3600,
      skillExp: 2400,
      bsW: 5,
      bsA: 5,
      sp: 2,
      gearId: 'rosar_sub',
    },
  },
  {
    id: 'mq_06',
    act: 1,
    actTitle: 'Act I · Shadows Over Balenos',
    territoryId: 'balenos',
    spotId: 'bal_3',
    lore: 'Clear all 3 Balenos Spot Bosses on the World Map (M) to summon Red Nose & Giath and open the road to Serendia.',
    title: 'Fall of Red Nose & Giath',
    desc: 'Defeat the Balenos Territory Boss (Red Nose & Giath)',
    target: 1,
    progress: () => gameState.bossKills.balenos || 0,
    reward: {
      silver: 16000,
      exp: 6500,
      skillExp: 4200,
      mem: 4,
      failstacks: 3,
      sp: 3,
      permStats: { ap: 2, dp: 2, hp: 40 },
    },
    unlockTerritoryIdx: 1,
  },

  // ===== ACT II: SERENDIA =====
  {
    id: 'mq_07',
    act: 2,
    actTitle: 'Act II · Fog Over Serendia',
    territoryId: 'serendia',
    spotId: 'ser_1',
    lore: 'Beyond Heidel Pass lies the Southern Swamp, overrun by Fogan Seers and Marsh Nagas.',
    title: 'Into the Southern Swamp',
    desc: 'Slay 40 monsters in Southern Swamp',
    target: 40,
    progress: () => spotProgress('ser_1', 'serendia', 40),
    reward: {
      silver: 19000,
      exp: 8500,
      skillExp: 5600,
      bsW: 6,
      bsA: 6,
      sp: 2,
      gearId: 'grunil_gloves',
    },
    unlockSpotId: 'ser_2',
  },
  {
    id: 'mq_08',
    act: 2,
    actTitle: 'Act II · Fog Over Serendia',
    territoryId: 'serendia',
    spotId: 'ser_2',
    lore: 'Crimson Zealots and Monastery Giants conduct dark rituals in the ruined abbey of Serendia.',
    title: 'Fanatics of the Monastery',
    desc: 'Slay 50 monsters in Bloody Monastery',
    target: 50,
    progress: () => spotProgress('ser_2', 'serendia', 50),
    reward: {
      silver: 25000,
      exp: 12500,
      skillExp: 8400,
      mem: 5,
      failstacks: 3,
      sp: 2,
      gearId: 'grunil_armor',
    },
  },
  {
    id: 'mq_09',
    act: 2,
    actTitle: 'Act II · Fog Over Serendia',
    territoryId: 'serendia',
    spotId: 'ser_2',
    lore: 'Shatter a Serendian Rift Boss to scatter the cultist scouts guarding Biraghi Den.',
    title: 'Purge of the Marsh Shrines',
    desc: 'Defeat a Serendia Spot Boss (Southern Swamp or Bloody Monastery)',
    target: 1,
    progress: () => anySpotBossInProgress(['ser_1', 'ser_2'], 'serendia'),
    reward: {
      silver: 34000,
      exp: 17000,
      skillExp: 11500,
      bsW: 8,
      bsA: 8,
      sp: 3,
      gearId: 'grunil_shoes',
    },
    unlockSpotId: 'ser_3',
  },
  {
    id: 'mq_10',
    act: 2,
    actTitle: 'Act II · Fog Over Serendia',
    territoryId: 'serendia',
    spotId: 'ser_3',
    lore: 'Swamp Commanders and Brigand Wizards hoard stolen Heidel silver inside Biraghi Den.',
    title: "Highwaymen's Toll",
    desc: 'Slay 55 monsters in Biraghi Den',
    target: 55,
    progress: () => spotProgress('ser_3', 'serendia', 55),
    reward: {
      silver: 44000,
      exp: 24000,
      skillExp: 16000,
      mem: 6,
      failstacks: 4,
      sp: 3,
      gearId: 'liverto_main',
    },
  },
  {
    id: 'mq_11',
    act: 2,
    actTitle: 'Act II · Fog Over Serendia',
    territoryId: 'serendia',
    spotId: 'ser_3',
    lore: 'Strengthen your arsenal before challenging Serendia’s twin warlords.',
    title: 'Steel Sharpened in War',
    desc: 'Reach 80 Gear Score (GS)',
    target: 80,
    progress: () => Math.max(calculatePlayerStats().gs, (gameState.bossKills.serendia || 0) > 0 ? 80 : 0),
    reward: {
      silver: 52000,
      exp: 28000,
      skillExp: 18500,
      bsW: 10,
      bsA: 10,
      failstacks: 5,
      sp: 3,
      gearId: 'shultz_neck',
    },
  },
  {
    id: 'mq_12',
    act: 2,
    actTitle: 'Act II · Fog Over Serendia',
    territoryId: 'serendia',
    spotId: 'ser_3',
    lore: 'Clear all 3 Serendia Spot Bosses and vanquish Dastard Bheg & Muskan to enter Calpheon.',
    title: 'Rift of Bheg & Muskan',
    desc: 'Defeat the Serendia Territory Boss (Dastard Bheg & Muskan)',
    target: 1,
    progress: () => gameState.bossKills.serendia || 0,
    reward: {
      silver: 80000,
      exp: 46000,
      skillExp: 30000,
      mem: 8,
      failstacks: 5,
      sp: 4,
      permStats: { ap: 4, dp: 4, hp: 80 },
    },
    unlockTerritoryIdx: 2,
  },

  // ===== ACT III: CALPHEON =====
  {
    id: 'mq_13',
    act: 3,
    actTitle: 'Act III · Twilight of Calpheon',
    territoryId: 'calpheon',
    spotId: 'cal_1',
    lore: 'Beneath Calpheon’s pale moon, Mansha Goblins and Wild Boars patrol the ancient woods.',
    title: 'Echoes in Mansha Forest',
    desc: 'Slay 60 monsters in Mansha Forest',
    target: 60,
    progress: () => spotProgress('cal_1', 'calpheon', 60),
    reward: {
      silver: 90000,
      exp: 52000,
      skillExp: 34000,
      bsW: 10,
      bsA: 10,
      sp: 3,
      gearId: 'grunil_helmet',
    },
    unlockSpotId: 'cal_2',
  },
  {
    id: 'mq_14',
    act: 3,
    actTitle: 'Act III · Twilight of Calpheon',
    territoryId: 'calpheon',
    spotId: 'cal_2',
    lore: 'Catfishmen harpooners and Otter Marauders have seized the shores of Lake Kaia.',
    title: 'Raiders of Lake Kaia',
    desc: 'Slay 65 monsters in Lake Kaia',
    target: 65,
    progress: () => spotProgress('cal_2', 'calpheon', 65),
    reward: {
      silver: 118000,
      exp: 72000,
      skillExp: 48000,
      mem: 8,
      failstacks: 5,
      sp: 3,
      gearId: 'mark_of_shadow',
    },
  },
  {
    id: 'mq_15',
    act: 3,
    actTitle: 'Act III · Twilight of Calpheon',
    territoryId: 'calpheon',
    spotId: 'cal_2',
    lore: 'Disrupt the western Dark Rift to break the barrier sealing Hexe Sanctuary.',
    title: 'Waters Beneath the Rift',
    desc: 'Defeat a Calpheon Spot Boss (Mansha Forest or Lake Kaia)',
    target: 1,
    progress: () => anySpotBossInProgress(['cal_1', 'cal_2'], 'calpheon'),
    reward: {
      silver: 145000,
      exp: 92000,
      skillExp: 60000,
      bsW: 12,
      bsA: 12,
      sp: 4,
    },
    unlockSpotId: 'cal_3',
  },
  {
    id: 'mq_16',
    act: 3,
    actTitle: 'Act III · Twilight of Calpheon',
    territoryId: 'calpheon',
    spotId: 'cal_3',
    lore: 'Risen skeletons and Green Orc bones stir inside the fog-choked graves of Hexe Sanctuary.',
    title: 'Cursed Bones of Hexe',
    desc: 'Slay 75 monsters in Hexe Sanctuary',
    target: 75,
    progress: () => spotProgress('cal_3', 'calpheon', 75),
    reward: {
      silver: 185000,
      exp: 125000,
      skillExp: 82000,
      mem: 10,
      failstacks: 6,
      sp: 4,
      gearId: 'merc_awakening',
    },
  },
  {
    id: 'mq_17',
    act: 3,
    actTitle: 'Act III · Twilight of Calpheon',
    territoryId: 'calpheon',
    spotId: 'cal_3',
    lore: 'Prepare your weapons and armor to survive Hexe Marie’s spectral wrath.',
    title: 'Ascendant Gear Craft',
    desc: 'Reach 150 Gear Score (GS)',
    target: 150,
    progress: () => Math.max(calculatePlayerStats().gs, (gameState.bossKills.calpheon || 0) > 0 ? 150 : 0),
    reward: {
      silver: 215000,
      exp: 140000,
      skillExp: 92000,
      bsW: 14,
      bsA: 14,
      failstacks: 8,
      sp: 4,
    },
  },
  {
    id: 'mq_18',
    act: 3,
    actTitle: 'Act III · Twilight of Calpheon',
    territoryId: 'calpheon',
    spotId: 'cal_3',
    lore: 'Clear all 3 Calpheon Spot Bosses and banish Hexe Marie to cross into Mediah.',
    title: 'Witch of Hexe Sanctuary',
    desc: 'Defeat Hexe Marie in Calpheon',
    target: 1,
    progress: () => gameState.bossKills.calpheon || 0,
    reward: {
      silver: 300000,
      exp: 205000,
      skillExp: 135000,
      mem: 14,
      failstacks: 8,
      sp: 5,
      permStats: { ap: 6, aap: 6, dp: 5, hp: 140 },
    },
    unlockTerritoryIdx: 3,
  },

  // ===== ACT IV: MEDIAH =====
  {
    id: 'mq_19',
    act: 4,
    actTitle: 'Act IV · Iron & Flame of Mediah',
    territoryId: 'mediah',
    spotId: 'med_1',
    lore: 'Helms Destroyers and Stone Golems guard the crimson passes leading toward Altinova.',
    title: 'Iron Vanguard at Helms',
    desc: 'Slay 80 monsters in Helms Post',
    target: 80,
    progress: () => spotProgress('med_1', 'mediah', 80),
    reward: {
      silver: 340000,
      exp: 255000,
      skillExp: 170000,
      bsW: 15,
      bsA: 15,
      sp: 4,
      gearId: 'ult_awakening',
    },
    unlockSpotId: 'med_2',
  },
  {
    id: 'mq_20',
    act: 4,
    actTitle: 'Act IV · Iron & Flame of Mediah',
    territoryId: 'mediah',
    spotId: 'med_2',
    lore: 'Sausan mercenaries field snipers, assassins, and siege cannoneers along the coastal fortress.',
    title: 'Breaching Sausan Garrison',
    desc: 'Slay 85 monsters in Sausan Garrison',
    target: 85,
    progress: () => spotProgress('med_2', 'mediah', 85),
    reward: {
      silver: 440000,
      exp: 350000,
      skillExp: 230000,
      mem: 14,
      failstacks: 8,
      sp: 4,
    },
  },
  {
    id: 'mq_21',
    act: 4,
    actTitle: 'Act IV · Iron & Flame of Mediah',
    territoryId: 'mediah',
    spotId: 'med_2',
    lore: 'Crush a Mediahan Spot Boss to force open the gates of the Abandoned Iron Mine.',
    title: 'Garrison Warlord',
    desc: 'Defeat a Mediah Spot Boss (Helms Post or Sausan Garrison)',
    target: 1,
    progress: () => anySpotBossInProgress(['med_1', 'med_2'], 'mediah'),
    reward: {
      silver: 520000,
      exp: 440000,
      skillExp: 290000,
      bsW: 18,
      bsA: 18,
      sp: 5,
    },
    unlockSpotId: 'med_3',
  },
  {
    id: 'mq_22',
    act: 4,
    actTitle: 'Act IV · Iron & Flame of Mediah',
    territoryId: 'mediah',
    spotId: 'med_3',
    lore: 'Rhutum sentries and Shadow Knights toil beside Black Robed Mages deep inside the Iron Mine.',
    title: 'Depths of the Iron Mine',
    desc: 'Slay 95 monsters in Abandoned Iron Mine',
    target: 95,
    progress: () => spotProgress('med_3', 'mediah', 95),
    reward: {
      silver: 640000,
      exp: 560000,
      skillExp: 375000,
      mem: 16,
      failstacks: 10,
      sp: 5,
      gearId: 'bheg_gloves',
    },
  },
  {
    id: 'mq_23',
    act: 4,
    actTitle: 'Act IV · Iron & Flame of Mediah',
    territoryId: 'mediah',
    spotId: 'med_3',
    lore: 'At Lv. 56, unlock your hidden class pinnacle—Awakening or Succession—in Character (C).',
    title: 'The True Ascension',
    desc: 'Reach Lv. 56 & choose Awakening or Succession',
    target: 1,
    progress: () => (gameState.level >= 56 && gameState.specMode !== 'none' ? 1 : 0),
    reward: {
      silver: 780000,
      exp: 680000,
      skillExp: 460000,
      bsW: 22,
      bsA: 22,
      failstacks: 12,
      sp: 6,
      permStats: { ap: 10, aap: 10, crit: 0.02 },
    },
  },
  {
    id: 'mq_24',
    act: 4,
    actTitle: 'Act IV · Iron & Flame of Mediah',
    territoryId: 'mediah',
    spotId: 'med_3',
    lore: 'Vanquish Ferrid & Illezra’s Shadow to claim Mediah and open the caravan road into Valencia.',
    title: 'Shadow of Mediah',
    desc: "Defeat Ferrid & Illezra's Shadow in Mediah",
    target: 1,
    progress: () => gameState.bossKills.mediah || 0,
    reward: {
      silver: 1050000,
      exp: 940000,
      skillExp: 620000,
      mem: 20,
      failstacks: 12,
      sp: 6,
      permStats: { ap: 10, aap: 10, dp: 8, hp: 240 },
    },
    unlockTerritoryIdx: 4,
  },

  // ===== ACT V: VALENCIA =====
  {
    id: 'mq_25',
    act: 5,
    actTitle: 'Act V · Sands of Valencia',
    territoryId: 'valencia',
    spotId: 'val_1',
    lore: 'Beyond the Sand Grain Bazaar, Bashim warriors and Centaur Lancers guard the desert gate.',
    title: 'March Across Bashim Base',
    desc: 'Slay 100 monsters in Bashim Base',
    target: 100,
    progress: () => spotProgress('val_1', 'valencia', 100),
    reward: {
      silver: 1300000,
      exp: 1250000,
      skillExp: 840000,
      bsW: 24,
      bsA: 24,
      sp: 5,
      gearId: 'crescent_ring',
    },
    unlockSpotId: 'val_2',
  },
  {
    id: 'mq_26',
    act: 5,
    actTitle: 'Act V · Sands of Valencia',
    territoryId: 'valencia',
    spotId: 'val_2',
    lore: 'Cut through Gahaz riflemen, assassins, and desert shades hiding in the canyon stronghold.',
    title: 'Lair of the Desert Bandits',
    desc: "Slay 110 monsters in Gahaz Bandit's Lair",
    target: 110,
    progress: () => spotProgress('val_2', 'valencia', 110),
    reward: {
      silver: 1650000,
      exp: 1700000,
      skillExp: 1150000,
      mem: 22,
      failstacks: 14,
      sp: 5,
    },
  },
  {
    id: 'mq_27',
    act: 5,
    actTitle: 'Act V · Sands of Valencia',
    territoryId: 'valencia',
    spotId: 'val_2',
    lore: 'Defeat a Valencian Rift Boss to unseal the ancient coordinates of Aakman Temple.',
    title: 'Shadows of Gahaz',
    desc: "Defeat a Valencia Spot Boss (Bashim Base or Gahaz Bandit's Lair)",
    target: 1,
    progress: () => anySpotBossInProgress(['val_1', 'val_2'], 'valencia'),
    reward: {
      silver: 2100000,
      exp: 2200000,
      skillExp: 1450000,
      bsW: 28,
      bsA: 28,
      sp: 6,
      gearId: 'kzarka_main',
    },
    unlockSpotId: 'val_3',
  },
  {
    id: 'mq_28',
    act: 5,
    actTitle: 'Act V · Sands of Valencia',
    territoryId: 'valencia',
    spotId: 'val_3',
    lore: 'Ancient Aakman Watchers and Punishers awaken inside the subterranean desert temple.',
    title: 'Guardians of Aakman',
    desc: 'Slay 120 monsters in Aakman Temple Ruins',
    target: 120,
    progress: () => spotProgress('val_3', 'valencia', 120),
    reward: {
      silver: 2600000,
      exp: 2800000,
      skillExp: 1850000,
      mem: 26,
      failstacks: 16,
      sp: 6,
      gearId: 'dandelion_awk',
    },
  },
  {
    id: 'mq_29',
    act: 5,
    actTitle: 'Act V · Sands of Valencia',
    territoryId: 'valencia',
    spotId: 'val_3',
    lore: 'Clear all 3 Valencia Spot Bosses and vanquish the twin desert titans Nouver & Kutum.',
    title: 'Lords of the Crimson Desert',
    desc: 'Defeat Nouver & Kutum in Valencia',
    target: 1,
    progress: () => gameState.bossKills.valencia || 0,
    reward: {
      silver: 3600000,
      exp: 4100000,
      skillExp: 2700000,
      bsW: 35,
      bsA: 35,
      mem: 30,
      failstacks: 18,
      sp: 8,
      permStats: { ap: 15, aap: 15, dp: 12, hp: 400 },
    },
  },
  {
    id: 'mq_30',
    act: 5,
    actTitle: 'Act V · Sands of Valencia',
    territoryId: 'valencia',
    spotId: 'val_3',
    lore: 'Temper Boss Gear toward TRI/TET/PEN at the Anvil to claim sovereignty over the Emberdune.',
    title: "Sovereign's Ascent",
    desc: 'Reach 420 Gear Score (GS)',
    target: 420,
    progress: () => calculatePlayerStats().gs,
    reward: {
      silver: 6000000,
      exp: 6000000,
      skillExp: 4000000,
      bsW: 50,
      bsA: 50,
      mem: 40,
      failstacks: 25,
      sp: 10,
      gearId: 'ogre_ring',
      permStats: { ap: 20, aap: 20, dp: 15, hp: 500, crit: 0.03 },
    },
  },
];

export const SIDE_QUESTS: SideQuestConfig[] = [
  // BALENOS
  {
    id: 'sq_bal_trial_1',
    territoryId: 'balenos',
    spotId: 'bal_1',
    kind: 'trial',
    giver: 'Skill Instructor Tachros',
    title: "Velia Hunter's Conditioning",
    desc: 'Slay 35 monsters anywhere in Balenos',
    lore: 'Tachros drills promising recruits on coastal wildlife to sharpen strike speed and vitality.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'balenos',
    target: 35,
    unlockReq: { minTerritoryIdx: 0 },
    reward: {
      silver: 2500,
      exp: 850,
      skillExp: 600,
      bsW: 3,
      bsA: 3,
      sp: 1,
      gearId: 'taritas_gloves',
      permStats: { ap: 3, hp: 30 },
    },
  },
  {
    id: 'sq_bal_trial_2',
    territoryId: 'balenos',
    spotId: 'bal_2',
    kind: 'trial',
    giver: 'Blacksmith Tranan Underfoe',
    title: "Tranan's Tempering Lesson",
    desc: 'Attempt 6 gear enhancements at the Anvil',
    lore: 'Master blacksmith Tranan rewards adventurers who temper their blades with Black Stones.',
    objectiveType: 'enhances',
    target: 6,
    unlockReq: { minTerritoryIdx: 0, spotId: 'bal_2' },
    reward: {
      silver: 4200,
      exp: 1300,
      mem: 4,
      failstacks: 3,
      sp: 1,
      gearId: 'taritas_shoes',
      permStats: { dp: 3, acc: 10 },
    },
  },
  {
    id: 'sq_bal_bounty',
    territoryId: 'balenos',
    spotId: 'bal_2',
    kind: 'repeatable',
    giver: 'Velia Bounty Board',
    title: 'Balenos Patrol Bounty',
    desc: 'Slay 40 monsters in Balenos',
    lore: 'Repeatable frontier commission paying steady Silver, EXP, and Black Stones.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'balenos',
    target: 40,
    unlockReq: { minTerritoryIdx: 0 },
    reward: {
      silver: 3200,
      exp: 950,
      skillExp: 650,
      bsW: 3,
      bsA: 3,
      sp: 1,
    },
  },

  // SERENDIA
  {
    id: 'sq_ser_trial_1',
    territoryId: 'serendia',
    spotId: 'ser_1',
    kind: 'trial',
    giver: 'Knight Cruhorn Wyrmsbane',
    title: 'Heidel Vanguard Drill',
    desc: 'Slay 75 monsters anywhere in Serendia',
    lore: 'Surviving Fogan ambushes and cultist blades permanently hardens your stance.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'serendia',
    target: 75,
    unlockReq: { minTerritoryIdx: 1 },
    reward: {
      silver: 22000,
      exp: 14000,
      skillExp: 9000,
      bsW: 6,
      bsA: 6,
      sp: 2,
      permStats: { ap: 5, dp: 5, hp: 65 },
    },
  },
  {
    id: 'sq_ser_trial_2',
    territoryId: 'serendia',
    spotId: 'ser_2',
    kind: 'trial',
    giver: 'Alchemist Alustin',
    title: 'Rift Breaker of Serendia',
    desc: 'Defeat 2 Spot Bosses in Serendia',
    lore: 'Purify Dark Rifts across the marshlands to distill permanent combat reflexes.',
    objectiveType: 'spot_bosses',
    objectiveTargetId: 'serendia',
    target: 2,
    unlockReq: { minTerritoryIdx: 1, spotId: 'ser_2' },
    reward: {
      silver: 36000,
      exp: 22000,
      skillExp: 14000,
      mem: 8,
      failstacks: 5,
      sp: 2,
      gearId: 'bares_ring',
      permStats: { eva: 12, crit: 0.015 },
    },
  },
  {
    id: 'sq_ser_bounty',
    territoryId: 'serendia',
    spotId: 'ser_1',
    kind: 'repeatable',
    giver: 'Heidel Mercenary Guild',
    title: 'Marshland Extermination',
    desc: 'Slay 65 monsters in Serendia',
    lore: 'Repeatable Serendia contract for extra Silver, EXP, and enhancement stones.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'serendia',
    target: 65,
    unlockReq: { minTerritoryIdx: 1 },
    reward: {
      silver: 25000,
      exp: 16500,
      skillExp: 11000,
      bsW: 6,
      bsA: 6,
      mem: 1,
      sp: 1,
    },
  },

  // CALPHEON
  {
    id: 'sq_cal_trial_1',
    territoryId: 'calpheon',
    spotId: 'cal_1',
    kind: 'trial',
    giver: 'Valkyrie Captain Valks',
    title: "Calpheon Knight's Trial",
    desc: 'Slay 110 monsters anywhere in Calpheon',
    lore: 'Valks shares battle discipline forged against Manshas, Catfishmen, and Hexe’s undead.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'calpheon',
    target: 110,
    unlockReq: { minTerritoryIdx: 2 },
    reward: {
      silver: 95000,
      exp: 68000,
      skillExp: 44000,
      bsW: 10,
      bsA: 10,
      sp: 3,
      permStats: { ap: 8, aap: 8, hp: 115 },
    },
  },
  {
    id: 'sq_cal_trial_2',
    territoryId: 'calpheon',
    spotId: 'cal_2',
    kind: 'trial',
    giver: 'Hunter Becker',
    title: 'Twilight Precision',
    desc: 'Defeat 2 Spot Bosses in Calpheon',
    lore: 'Tracking elite Rift beasts sharpen both strike speed and target accuracy permanently.',
    objectiveType: 'spot_bosses',
    objectiveTargetId: 'calpheon',
    target: 2,
    unlockReq: { minTerritoryIdx: 2, spotId: 'cal_2' },
    reward: {
      silver: 145000,
      exp: 98000,
      skillExp: 64000,
      mem: 12,
      failstacks: 7,
      sp: 3,
      permStats: { acc: 20, spd: 0.025 },
    },
  },
  {
    id: 'sq_cal_bounty',
    territoryId: 'calpheon',
    spotId: 'cal_2',
    kind: 'repeatable',
    giver: 'Calpheon Garrison Board',
    title: 'Kaia & Hexe Bounty',
    desc: 'Slay 85 monsters in Calpheon',
    lore: 'Repeatable Calpheon purge awarding Memory Fragments, Stones, and high EXP.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'calpheon',
    target: 85,
    unlockReq: { minTerritoryIdx: 2 },
    reward: {
      silver: 110000,
      exp: 76000,
      skillExp: 52000,
      bsW: 9,
      bsA: 9,
      mem: 3,
      sp: 2,
    },
  },

  // MEDIAH
  {
    id: 'sq_med_trial_1',
    territoryId: 'mediah',
    spotId: 'med_1',
    kind: 'trial',
    giver: 'Altinova Chief Neruda Shen',
    title: 'Altinova Mercenary Contract',
    desc: 'Slay 140 monsters anywhere in Mediah',
    lore: 'Proving your mettle against Helms and Sausans unlocks seasoned mercenary conditioning.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'mediah',
    target: 140,
    unlockReq: { minTerritoryIdx: 3 },
    reward: {
      silver: 360000,
      exp: 315000,
      skillExp: 210000,
      bsW: 15,
      bsA: 15,
      sp: 4,
      permStats: { ap: 12, aap: 12, dp: 10, hp: 200 },
    },
  },
  {
    id: 'sq_med_trial_2',
    territoryId: 'mediah',
    spotId: 'med_2',
    kind: 'trial',
    giver: 'Armorer Mevo Muranan',
    title: 'Anvil Master of Mediah',
    desc: 'Attempt 12 gear enhancements at the Anvil',
    lore: 'Mevo teaches high-pressure forging techniques that bolster critical precision and evasion.',
    objectiveType: 'enhances',
    target: 12,
    unlockReq: { minTerritoryIdx: 3, spotId: 'med_2' },
    reward: {
      silver: 460000,
      exp: 390000,
      mem: 18,
      failstacks: 10,
      sp: 4,
      permStats: { eva: 25, crit: 0.02 },
    },
  },
  {
    id: 'sq_med_bounty',
    territoryId: 'mediah',
    spotId: 'med_2',
    kind: 'repeatable',
    giver: 'Saracens Mercenary Post',
    title: 'Sausan & Helms Bounty',
    desc: 'Slay 110 monsters in Mediah',
    lore: 'Repeatable Mediah war bounty supplying Black Stones, Memory Fragments, and EXP.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'mediah',
    target: 110,
    unlockReq: { minTerritoryIdx: 3 },
    reward: {
      silver: 390000,
      exp: 345000,
      skillExp: 235000,
      bsW: 14,
      bsA: 14,
      mem: 5,
      sp: 2,
    },
  },

  // VALENCIA
  {
    id: 'sq_val_trial_1',
    territoryId: 'valencia',
    spotId: 'val_1',
    kind: 'trial',
    giver: 'Sand Grain Keeper Atui Balacs',
    title: 'Sandstorm Endurance',
    desc: 'Slay 175 monsters anywhere in Valencia',
    lore: 'Enduring the scorching desert wastes hardens every strike and defense permanently.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'valencia',
    target: 175,
    unlockReq: { minTerritoryIdx: 4 },
    reward: {
      silver: 1450000,
      exp: 1500000,
      skillExp: 980000,
      bsW: 22,
      bsA: 22,
      sp: 5,
      permStats: { ap: 16, aap: 16, dp: 14, hp: 350 },
    },
  },
  {
    id: 'sq_val_trial_2',
    territoryId: 'valencia',
    spotId: 'val_2',
    kind: 'trial',
    giver: 'Aakman Scholar Saya Nesser',
    title: 'Aakman Conqueror',
    desc: 'Defeat 3 Spot Bosses in Valencia',
    lore: 'Ancient relics resonate within you, granting permanent speed, accuracy, and critical power.',
    objectiveType: 'spot_bosses',
    objectiveTargetId: 'valencia',
    target: 3,
    unlockReq: { minTerritoryIdx: 4, spotId: 'val_2' },
    reward: {
      silver: 2250000,
      exp: 2150000,
      skillExp: 1400000,
      mem: 28,
      failstacks: 15,
      sp: 6,
      gearId: 'muskan_shoes',
      permStats: { acc: 35, crit: 0.025, spd: 0.035 },
    },
  },
  {
    id: 'sq_val_bounty',
    territoryId: 'valencia',
    spotId: 'val_1',
    kind: 'repeatable',
    giver: 'Valencia Royal Ledger',
    title: 'Valencia Desert Bounty',
    desc: 'Slay 130 monsters in Valencia',
    lore: 'Repeatable endgame desert commission for Silver, Memory Fragments, and Stones.',
    objectiveType: 'kills_in_territory',
    objectiveTargetId: 'valencia',
    target: 130,
    unlockReq: { minTerritoryIdx: 4 },
    reward: {
      silver: 1550000,
      exp: 1650000,
      skillExp: 1120000,
      bsW: 22,
      bsA: 22,
      mem: 8,
      sp: 3,
    },
  },
];

export const SIDE_QUEST_MAP: Record<string, SideQuestConfig> = Object.fromEntries(
  SIDE_QUESTS.map((sq) => [sq.id, sq]),
);

export function isSideQuestCompletedOnce(sq: SideQuestConfig): boolean {
  return sq.kind === 'trial' && (gameState.sideQuestCompletions[sq.id] || 0) >= 1;
}

export function isSideQuestUnlocked(sq: SideQuestConfig): boolean {
  const minT = sq.unlockReq.minTerritoryIdx ?? 0;
  if (gameState.unlockedTerritories <= minT) return false;
  if (sq.unlockReq.spotId && !gameState.unlockedSpots[sq.unlockReq.spotId]) return false;
  if (sq.unlockReq.minQuestIndex !== undefined && gameState.questIndex < sq.unlockReq.minQuestIndex) {
    return false;
  }
  return true;
}

export function getSideQuestProgress(sq: SideQuestConfig): number {
  if (isSideQuestCompletedOnce(sq)) return sq.target;
  return Math.min(sq.target, Math.max(0, Math.floor(gameState.sideQuestProgress[sq.id] || 0)));
}

export function isSideQuestReady(sq: SideQuestConfig): boolean {
  return isSideQuestUnlocked(sq) && !isSideQuestCompletedOnce(sq) && getSideQuestProgress(sq) >= sq.target;
}

export function getEffectiveTrackedSideQuest(): SideQuestConfig | null {
  if (gameState.trackedSideQuestId) {
    const pinned = SIDE_QUEST_MAP[gameState.trackedSideQuestId];
    if (pinned && isSideQuestUnlocked(pinned) && !isSideQuestCompletedOnce(pinned)) {
      return pinned;
    }
  }
  // Auto-pick first ready or active unlocked side quest in current territory, then any unlocked
  const unlocked = SIDE_QUESTS.filter((sq) => isSideQuestUnlocked(sq) && !isSideQuestCompletedOnce(sq));
  const curTerrId = TERRITORIES_CONFIG[gameState.territoryIndex]?.id;
  return (
    unlocked.find((sq) => isSideQuestReady(sq)) ||
    unlocked.find((sq) => sq.territoryId === curTerrId && sq.kind === 'trial') ||
    unlocked.find((sq) => sq.territoryId === curTerrId) ||
    unlocked[0] ||
    null
  );
}

export function getSpotUnlockHint(spotId: string): string {
  const q = MAIN_QUESTLINE.find((mq) => mq.unlockSpotId === spotId);
  if (q) {
    const idx = MAIN_QUESTLINE.indexOf(q) + 1;
    return `Unlocks via Main Quest ${idx}: ${q.title}`;
  }
  const tIdx = TERRITORIES_CONFIG.findIndex((t) => t.spots.some((s) => s.id === spotId));
  if (tIdx > 0) return getTerritoryUnlockHint(tIdx);
  return 'Unlocked at start';
}

export function getTerritoryUnlockHint(tIdx: number): string {
  if (tIdx <= 0) return 'Unlocked at start';
  const q = MAIN_QUESTLINE.find((mq) => mq.unlockTerritoryIdx === tIdx);
  if (q) {
    const idx = MAIN_QUESTLINE.indexOf(q) + 1;
    return `Main Quest ${idx}: ${q.title}`;
  }
  return 'Locked';
}

export function formatPermStatsList(ps?: Partial<PermanentBonuses>): string[] {
  if (!ps) return [];
  const out: string[] = [];
  if (ps.ap) out.push(`+${ps.ap} AP`);
  if (ps.aap) out.push(`+${ps.aap} AAP`);
  if (ps.dp) out.push(`+${ps.dp} DP`);
  if (ps.hp) out.push(`+${formatNum(ps.hp)} Max HP`);
  if (ps.acc) out.push(`+${ps.acc} ACC`);
  if (ps.eva) out.push(`+${ps.eva} EVA`);
  if (ps.crit) out.push(`+${(ps.crit * 100).toFixed(1)}% Crit`);
  if (ps.spd) out.push(`+${(ps.spd * 100).toFixed(1)}% Spd`);
  return out;
}

export function formatRewardTokens(rw: QuestReward, compact = false): string[] {
  const parts: string[] = [];
  if (rw.permStats) {
    const perm = formatPermStatsList(rw.permStats);
    if (perm.length) parts.push(`Perm: ${perm.join(' / ')}`);
  }
  if (rw.gearId && GEAR_CATALOG[rw.gearId]) {
    const enh = rw.gearEnhance ? `${getEnhanceLabel(rw.gearEnhance)} ` : '';
    parts.push(`${enh}${GEAR_CATALOG[rw.gearId].name}`);
  }
  if (rw.silver) parts.push(`${formatNum(rw.silver)} Silver`);
  if (rw.exp) parts.push(`+${formatNum(rw.exp)} EXP`);
  if (!compact && rw.skillExp) parts.push(`+${formatNum(rw.skillExp)} Sk.EXP`);
  if (rw.sp) parts.push(`+${rw.sp} SP`);
  if (rw.failstacks) parts.push(`+${rw.failstacks} FS`);
  if (rw.bsW) parts.push(`+${rw.bsW} W.Stone`);
  if (rw.bsA) parts.push(`+${rw.bsA} A.Stone`);
  if (rw.mem) parts.push(`+${rw.mem} Mem`);
  return parts;
}

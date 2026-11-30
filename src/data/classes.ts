import type {
  ClassConfig,
  ClassGrowthStats,
  ClassBaseStats,
  ClassId,
  PassiveConfig,
  SequenceConfig,
  SequenceKey,
  SkillConfig,
  SkillEffectExtras,
  SpecMode,
} from '../types/game';

export const SKILL_MAX_RANK = 5;
export const SKILL_RANK_ROMAN = ['Locked', 'I', 'II', 'III', 'IV', 'V'] as const;
export const SKILL_UPGRADE_COSTS = [2, 3, 5, 7, 10] as const;
export const FLOW_REQ_RANK = 2;
export const FLOW_SP_COST = 3;
export const FLOW_COMBO_MULTS = [1.0, 1.15, 1.3, 1.5] as const;

export function getSkillUpgradeCost(currentRank: number): number {
  if (currentRank >= SKILL_MAX_RANK) return 0;
  return SKILL_UPGRADE_COSTS[currentRank] ?? (currentRank + 1) * 2;
}

export function getSkillTotalSpent(rank: number): number {
  let sum = 0;
  for (let r = 0; r < rank; r++) sum += getSkillUpgradeCost(r);
  return sum;
}

export function getPassiveUpgradeCost(currentRank: number, p?: PassiveConfig | null): number {
  if (!p || currentRank >= p.maxRank) return 0;
  return p.costBase + currentRank * p.costStep;
}

export function getPassiveTotalSpent(rank: number, p?: PassiveConfig | null): number {
  let sum = 0;
  for (let r = 0; r < rank; r++) sum += getPassiveUpgradeCost(r, p);
  return sum;
}

export const SHARED_PASSIVES_CONFIG: PassiveConfig[] = [
  { id: 'p_might', name: 'Brutal Might', maxRank: 10, costBase: 1, costStep: 1, perRank: { ap: 3, aap: 3 }, desc: '+3 AP & +3 AAP per rank.' },
  { id: 'p_iron', name: 'Iron Bastion', maxRank: 10, costBase: 1, costStep: 1, perRank: { dp: 3 }, desc: '+3 Total DP per rank.' },
  { id: 'p_vitality', name: 'Aether Vitality', maxRank: 10, costBase: 1, costStep: 1, perRank: { hp: 45, hpRegen: 0.004 }, desc: '+45 Max HP & +0.4% HP/s regen per rank.' },
  { id: 'p_precision', name: "Hawk's Eye", maxRank: 10, costBase: 1, costStep: 1, perRank: { acc: 5 }, desc: '+5 Accuracy per rank.' },
  { id: 'p_lethality', name: 'Lethal Edge', maxRank: 10, costBase: 1, costStep: 1, perRank: { crit: 0.015 }, desc: '+1.5% Crit Rate per rank.' },
  { id: 'p_alacrity', name: 'Wind Alacrity', maxRank: 10, costBase: 1, costStep: 1, perRank: { spd: 0.02 }, desc: '+2% Atk/Cast Spd per rank.' },
];

export const CLASS_PASSIVES_CONFIG: Record<ClassId, PassiveConfig[]> = {
  warrior: [
    { id: 'w_p1', name: 'Vanguard Resolve', maxRank: 8, costBase: 2, costStep: 2, perRank: { dp: 4, hp: 60 }, desc: '+4 DP & +60 Max HP per rank.' },
    { id: 'w_p2', name: "Goyen's Bloodlust", maxRank: 8, costBase: 2, costStep: 2, perRank: { apPct: 0.025, aapPct: 0.025 }, desc: '+2.5% Main AP & Awakening AP per rank.' },
  ],
  wizard: [
    { id: 'wz_p1', name: 'Arcane Conduit', maxRank: 8, costBase: 2, costStep: 2, perRank: { ap: 3.5, aap: 4 }, desc: '+3.5 AP & +4 AAP per rank.' },
    { id: 'wz_p2', name: 'Elemental Echo', maxRank: 8, costBase: 2, costStep: 2, perRank: { spd: 0.02, crit: 0.015 }, desc: '+2% Atk/Cast Spd & +1.5% Crit per rank.' },
  ],
  ninja: [
    { id: 'n_p1', name: 'Shadow Step', maxRank: 8, costBase: 2, costStep: 2, perRank: { eva: 5, crit: 0.02 }, desc: '+5 Evasion & +2% Crit Rate per rank.' },
    { id: 'n_p2', name: 'Sura Precision', maxRank: 8, costBase: 2, costStep: 2, perRank: { acc: 4, apPct: 0.025, aapPct: 0.025 }, desc: '+4 Acc & +2.5% AP/AAP per rank.' },
  ],
  striker: [
    { id: 's_p1', name: 'Iron Body', maxRank: 8, costBase: 2, costStep: 2, perRank: { dp: 3.5, hp: 45 }, desc: '+3.5 DP & +45 Max HP per rank.' },
    { id: 's_p2', name: 'Echo Spirit Mastery', maxRank: 8, costBase: 2, costStep: 2, perRank: { ap: 3, aap: 3, spd: 0.015 }, desc: '+3 AP/AAP & +1.5% Atk Spd per rank.' },
  ],
  archer: [
    { id: 'a_p1', name: "Sylvia's Sight", maxRank: 8, costBase: 2, costStep: 2, perRank: { acc: 6, crit: 0.02 }, desc: '+6 Accuracy & +2% Crit Rate per rank.' },
    { id: 'a_p2', name: 'Radiant Gale', maxRank: 8, costBase: 2, costStep: 2, perRank: { ap: 3, aap: 3, spd: 0.02 }, desc: '+3 AP/AAP & +2% Atk Spd per rank.' },
  ],
};

export const AWK_TWIST_META: Record<ClassId, { prefix: string; vfx: string; desc: string }> = {
  warrior: { prefix: 'Great Sword:', vfx: 'grave_lava', desc: 'Rending Great Sword burst using AAP' },
  wizard: { prefix: 'Sphera:', vfx: 'cataclysm', desc: 'Godr Sphera hydro-flame surge using AAP' },
  ninja: { prefix: 'Sura:', vfx: 'serpent_sura', desc: 'Six-blade Sura draw using AAP' },
  striker: { prefix: 'Gardbrace:', vfx: 'echo_clones', desc: 'Golden Echo Spirit strike using AAP' },
  archer: { prefix: 'Greatbow:', vfx: 'greatbow_blast', desc: 'Solar Greatbow lance using AAP' },
};

export function getEffectiveSkill(
  sk: SkillConfig,
  classId: ClassId,
  specMode: SpecMode,
  level: number,
): SkillConfig {
  if (!sk || sk.isAwakening || level < 56) return sk;
  if (specMode === 'awakening' && sk.step === 1) {
    const meta = AWK_TWIST_META[classId] || AWK_TWIST_META.warrior;
    return {
      ...sk,
      name: `${meta.prefix} ${sk.name}`,
      mult: +(sk.mult * 1.32).toFixed(2),
      aoe: true,
      vfx: meta.vfx,
      bonusCrit: (sk.bonusCrit || 0) + 0.12,
      useAap: true,
      twistKind: 'awakening',
      desc: `[Awk Twist] ${meta.desc} (+32% Mult, AoE, +12% Crit).`,
    };
  }
  if (specMode === 'succession' && (sk.step === 0 || sk.step === 2 || sk.step === 3)) {
    const multBoost = sk.step === 0 ? 1.15 : sk.step === 2 ? 1.2 : 1.3;
    const extra =
      sk.step === 0
        ? {
            buffSpd: Math.max(sk.buffSpd || 0, 0.08),
            buffSpdDur: Math.max(sk.buffSpdDur || 0, 3.0),
            bonusCrit: (sk.bonusCrit || 0) + 0.1,
            twistNote: '+15% Mult, +10% Crit, +8% Spd (3s)',
          }
        : sk.step === 2
          ? {
              aoe: true,
              dpShred: 0.1,
              dpShredDur: 3.5,
              twistNote: '+20% Mult, AoE, -10% Enemy DP (3.5s)',
            }
          : {
              aoe: true,
              bonusCrit: (sk.bonusCrit || 0) + 0.15,
              healPct: Math.max(sk.healPct || 0, 0.05),
              twistNote: '+30% Mult, +15% Crit, +5% Max HP heal',
            };
    return {
      ...sk,
      name: `Prime: ${sk.name}`,
      mult: +(sk.mult * multBoost).toFixed(2),
      aoe: 'aoe' in extra && extra.aoe !== undefined ? extra.aoe : sk.aoe,
      bonusCrit: 'bonusCrit' in extra && extra.bonusCrit !== undefined ? extra.bonusCrit : sk.bonusCrit,
      buffSpd: 'buffSpd' in extra && extra.buffSpd !== undefined ? extra.buffSpd : sk.buffSpd,
      buffSpdDur: 'buffSpdDur' in extra && extra.buffSpdDur !== undefined ? extra.buffSpdDur : sk.buffSpdDur,
      healPct: 'healPct' in extra && extra.healPct !== undefined ? extra.healPct : sk.healPct,
      dpShred: 'dpShred' in extra && extra.dpShred ? extra.dpShred : 0,
      dpShredDur: 'dpShredDur' in extra && extra.dpShredDur ? extra.dpShredDur : 0,
      twistKind: 'succession',
      desc: `[Prime Twist] ${extra.twistNote}.`,
    };
  }
  return sk;
}

type FlowTuple = [string, number, number, string, SkillEffectExtras?];
type SkillTuple = [string, number, number, number, number, string, string, SkillEffectExtras | 0, FlowTuple];
type SeqTuple = [string, SkillTuple[]];

interface ClassInfoInput {
  name: string;
  role: string;
  resourceName: string;
  awakeningWeaponName: string;
  color: string;
  accentHex: string;
  baseStats: ClassBaseStats;
  growth: ClassGrowthStats;
  description: string;
}

function mkClass(id: ClassId, prefix: string, info: ClassInfoInput, seqs: SeqTuple[]): ClassConfig {
  const sequences = {} as Record<SequenceKey, SequenceConfig>;
  const keys: SequenceKey[] = ['A', 'B', 'C', 'awakening'];
  keys.forEach((key, i) => {
    const awk = key === 'awakening';
    const [subtitle, rawSkills] = seqs[i];
    sequences[key] = {
      key,
      name: awk ? 'Awakening Sequence' : `Sequence ${key}`,
      subtitle,
      isAwakening: awk,
      skills: rawSkills.map(([name, unlockLv, mult, cd, aoe, vfx, desc, x, [fname, extraMult, faoe, fdesc, fx]], step) => {
        const sid = `${prefix}_${awk ? 'k' : key.toLowerCase()}${step + 1}`;
        return {
          id: sid,
          seqKey: key,
          step,
          unlockLv,
          name,
          mult,
          cd,
          aoe: !!aoe,
          vfx,
          ...(x || {}),
          isAwakening: awk,
          desc,
          flow: {
            id: `${sid}_f`,
            name: `Flow: ${fname}`,
            extraMult,
            aoe: !!faoe,
            ...(fx || {}),
            desc: fdesc,
          },
        };
      }),
    };
  });

  const skills = [
    ...sequences.A.skills,
    ...sequences.B.skills,
    ...sequences.C.skills,
    ...sequences.awakening.skills,
  ];

  return { id, ...info, sequences, skills };
}

export const CLASSES_CONFIG: Record<ClassId, ClassConfig> = {
  warrior: mkClass(
    'warrior',
    'w',
    {
      name: 'Warrior',
      role: 'Vanguard Bruiser • High DP',
      resourceName: 'WP',
      awakeningWeaponName: 'Great Sword',
      color: '#f43f5e',
      accentHex: '#fb7185',
      baseStats: { ap: 16, aap: 18, dp: 22, hp: 320, res: 100, acc: 85, eva: 35, crit: 0.12, spd: 0.05 },
      growth: { ap: 2.6, aap: 2.9, dp: 3.1, hp: 42, acc: 2.2, eva: 1.1 },
      description: "Masters of Longsword & Shield who ascend to Goyen's Great Sword. Relentless heavy cleave combos and iron defense.",
    },
    [
      [
        'Vanguard Cleave',
        [
          ['Slash', 1, 1.35, 3, 0, 'slash_red', 'Crisp opening longsword cleave.', 0, ['Chopping Kick', 0.48, 0, '+48% follow-up strike & +10% Atk Spd (3s).', { buffSpd: 0.1, buffSpdDur: 3 }]],
          ['Shield Charge', 10, 1.85, 6.5, 0, 'slam_earth', 'Rushes forward behind a fortified iron shield.', 0, ['Shield Bash', 0.58, 0, '+58% bash impact & -12% Enemy DP (4s).', { dpShred: 0.12, dpShredDur: 4 }]],
          ['Ground Roar', 20, 2.45, 13, 1, 'slam_earth', 'Battle cry that shakes nearby foes.', 0, ['Tremble', 0.72, 1, 'AoE shockwave dealing +72% extra damage.']],
          ['Spinning Slash', 40, 3.35, 24, 1, 'slash_red', 'Full 360-degree steel arc finisher.', { bonusCrit: 0.15 }, ['Spinning Cancel', 0.98, 1, 'AoE +98% rapid twin cleave (+25% Crit).', { bonusCrit: 0.25 }]],
        ],
      ],
      [
        'Crimson Breaker',
        [
          ['Forward Slash', 5, 1.45, 3.4, 0, 'slash_red', 'Stepping lunge cut to initiate pressure.', 0, ['Take Down', 0.52, 0, '+52% heavy slam follow-up.']],
          ['Heavy Strike', 13, 1.98, 7.2, 0, 'cross_red', 'Two-handed overhead cleave.', 0, ['Deep Thrust', 0.62, 0, '+62% piercing thrust (+15% Crit).', { bonusCrit: 0.15 }]],
          ['Ground Smash', 34, 2.75, 14.5, 1, 'slam_earth', 'Shatters the earth in a wide cone.', 0, ['Ground Slam', 0.82, 1, 'AoE +82% aftershock & restores 6% Max HP.', { healPct: 0.06 }]],
          ['Scars of Dusk', 44, 3.65, 26, 1, 'cross_red', 'Twin crimson cross-slashes tearing through packs.', { bonusCrit: 0.2 }, ['Twilight Scar', 1.15, 1, 'AoE +115% X-slash burst (+30% Crit).', { bonusCrit: 0.3 }]],
        ],
      ],
      [
        'Iron Guard',
        [
          ['Charging Thrust', 8, 1.52, 3.8, 0, 'slash_red', 'Explosive forward stab through enemy lines.', 0, ['Piercing Spear', 0.56, 0, '+56% ranged spear hurl follow-up.']],
          ['Shield Strike', 21, 2.1, 7.8, 0, 'slam_earth', 'Blunt shield slam that breaks guard.', 0, ['Counter', 0.65, 0, '+65% counter slash & restores 5% Max HP.', { healPct: 0.05 }]],
          ['Frenzied Strikes', 39, 2.9, 15, 1, 'cross_red', 'Relentless barrage of steel swings.', 0, ['Merciless Blade', 0.88, 1, 'AoE +88% slash & +15% Atk Spd (4s).', { buffSpd: 0.15, buffSpdDur: 4 }]],
          ['Seismic Strike', 50, 3.9, 27.5, 1, 'slam_earth', 'Cataclysmic sword plunge splitting the terrain.', 0, ['Tectonic Rift', 1.25, 1, 'AoE +125% fissure & -18% Enemy DP (5s).', { dpShred: 0.18, dpShredDur: 5 }]],
        ],
      ],
      [
        "Goyen's Great Sword",
        [
          ['Solar Flare', 56, 2.45, 5.5, 1, 'slash_red', '[Awk] Blazing Great Sword lunge cleave.', 0, ['Armor Break', 0.8, 1, 'AoE +80% AAP cleave & -20% Enemy DP (5s).', { dpShred: 0.2, dpShredDur: 5 }]],
          ['Grave Digging', 58, 3.35, 10.5, 1, 'slam_earth', '[Awk] Slams Great Sword down in a molten shockwave.', 0, ['Slashing the Dead', 1.12, 1, 'AoE +112% AAP leaping execution slam.']],
          ['Merciless', 60, 4.25, 18, 1, 'cross_red', '[Awk] Crushing downward Great Sword arc.', { bonusCrit: 0.2 }, ['Overwhelm', 1.35, 1, 'AoE +135% AAP heavy crush (+25% Crit).', { bonusCrit: 0.25 }]],
          ['Reckless Blow', 62, 5.45, 30, 1, 'grave_lava', '[Awk Finisher] Fully charged Great Sword eruption.', { bonusCrit: 0.25 }, ['Knee Kick Finisher', 1.7, 1, 'AoE +170% AAP lava burst & heals 10% Max HP.', { healPct: 0.1 }]],
        ],
      ],
    ],
  ),
  wizard: mkClass(
    'wizard',
    'wz',
    {
      name: 'Wizard',
      role: 'Elemental Sage • AoE & Sustain',
      resourceName: 'MP',
      awakeningWeaponName: 'Godr Sphera',
      color: '#38bdf8',
      accentHex: '#7dd3fc',
      baseStats: { ap: 21, aap: 24, dp: 12, hp: 230, res: 150, acc: 92, eva: 28, crit: 0.14, spd: 0.04 },
      growth: { ap: 3.3, aap: 3.6, dp: 1.8, hp: 28, acc: 2.5, eva: 0.9 },
      description: "Commands primordial fire, frost, and lightning with Staff & Dagger before channeling Arne and Marg's Godr Sphera.",
    },
    [
      [
        'Pyroclasm Chain',
        [
          ['Fireball', 1, 1.4, 3, 0, 'fireball', 'Hurls a concentrated sphere of flame.', 0, ['Fireball Explosion', 0.55, 1, 'AoE +55% fiery detonation blast.']],
          ["Earth's Response", 10, 1.9, 6.8, 1, 'slam_earth', 'Erupts stone spikes beneath advancing foes.', 0, ['Destruction', 0.6, 1, 'AoE +60% tremor & -12% Enemy DP (4s).', { dpShred: 0.12, dpShredDur: 4 }]],
          ['Residual Lightning', 20, 2.55, 13.5, 1, 'lightning', 'Releases arcing discharge across the field.', 0, ['Arc Discharge', 0.78, 1, 'AoE +78% storm burst (+15% Crit).', { bonusCrit: 0.15 }]],
          ['Meteor Shower', 40, 3.55, 25, 1, 'meteor', 'Calls burning meteors from the heavens.', 0, ['Focus Meteor', 1.2, 1, 'AoE +120% concentrated molten meteor.']],
        ],
      ],
      [
        'Tempest Conduit',
        [
          ['Lightning', 5, 1.48, 3.3, 0, 'lightning', 'Instant bolt of high-voltage thunder.', 0, ['High Voltage', 0.52, 0, '+52% spark & +12% Cast Spd (3.5s).', { buffSpd: 0.12, buffSpdDur: 3.5 }]],
          ['Lightning Chain', 13, 2.02, 7.2, 1, 'lightning', 'Leaping arcs of current hitting all enemies.', 0, ['Storm Surge', 0.68, 1, 'AoE +68% chaining overload.']],
          ['Lightning Storm', 34, 2.85, 14.5, 1, 'lightning', 'Violent tempest pillar striking from above.', { bonusCrit: 0.15 }, ['Thunderclap', 0.9, 1, 'AoE +90% shockwave (+20% Crit).', { bonusCrit: 0.2 }]],
          ['Blizzard', 44, 3.7, 26.5, 1, 'meteor', 'Freezing storm of jagged ice shards.', 0, ['Permafrost', 1.18, 1, 'AoE +118% frost shatter & -18% Enemy DP (5s).', { dpShred: 0.18, dpShredDur: 5 }]],
        ],
      ],
      [
        'Arcane Sage',
        [
          ['Magic Arrow', 8, 1.5, 3.6, 0, 'arrow_beam', 'Fires condensed bolts of pure mana.', 0, ['Concentrated Arrow', 0.56, 0, '+56% piercing arcane volley.']],
          ['Freeze', 21, 2.08, 7.6, 0, 'fireball', 'Encases the target in brittle arcane ice.', 0, ['Frigid Fog', 0.66, 1, 'AoE +66% chill mist & restores 6% Max HP.', { healPct: 0.06 }]],
          ['Healing Lighthouse', 39, 1.8, 15, 1, 'heal_aura', 'Restores 22% HP, +20% Cast Spd & sears foes.', { healPct: 0.22, buffSpd: 0.2, buffSpdDur: 5 }, ["Sage's Blessing", 0.85, 1, 'AoE +85% radiant pulse & extra +8% Max HP.', { healPct: 0.08 }]],
          ['Earthquake', 50, 3.95, 27, 1, 'slam_earth', 'Violent seismic collapse beneath all targets.', 0, ['Evade Quake', 1.28, 1, 'AoE +128% arcane fault rupture.']],
        ],
      ],
      [
        'Godr Sphera',
        [
          ['Aqua Jail Explosion', 56, 2.5, 5.5, 1, 'lightning', '[Awk] Traps enemies in pressurized water spheres.', 0, ["Arne's Guidance", 0.82, 1, 'AoE +82% AAP tidal burst & heals 8% Max HP.', { healPct: 0.08 }]],
          ['Bolide of Destruction', 58, 3.45, 10.5, 1, 'meteor', "[Awk] Summons Marg's blazing volcanic orb.", 0, ["Marg's Fury", 1.15, 1, 'AoE +115% AAP magma shockwave.']],
          ['Water Sphere', 60, 4.35, 18, 1, 'fireball', '[Awk] Launches a giant rushing hydro orb.', 0, ['Aqua Bomb', 1.38, 1, 'AoE +138% AAP implosion & -20% Enemy DP (5s).', { dpShred: 0.2, dpShredDur: 5 }]],
          ['Cataclysm', 62, 5.65, 31, 1, 'cataclysm', '[Awk Finisher] Dual-elemental Godr Sphera nova.', { bonusCrit: 0.25 }, ['Fire Breath', 1.78, 1, 'AoE +178% AAP inferno sweep (+30% Crit).', { bonusCrit: 0.3 }]],
        ],
      ],
    ],
  ),
  ninja: mkClass(
    'ninja',
    'n',
    {
      name: 'Ninja',
      role: 'Shadow Assassin • Crit & Evasion',
      resourceName: 'WP',
      awakeningWeaponName: 'Sura Katana',
      color: '#a855f7',
      accentHex: '#c084fc',
      baseStats: { ap: 19, aap: 21, dp: 15, hp: 255, res: 110, acc: 95, eva: 58, crit: 0.22, spd: 0.14 },
      growth: { ap: 3, aap: 3.2, dp: 2.1, hp: 32, acc: 2.6, eva: 2.1 },
      description: 'Blindingly fast Shortsword & Shuriken assassin who draws six Sura Katanas upon Awakening for lethal crit executions.',
    },
    [
      [
        'Shadow Arts',
        [
          ['Fox Claw', 1, 1.38, 2.8, 0, 'slash_purple', 'Rapid twin diagonal shortsword slashes.', { bonusCrit: 0.1 }, ['Claw Rend', 0.5, 0, '+50% rending cut (+15% Crit).', { bonusCrit: 0.15 }]],
          ['Ankle Cutter', 10, 1.88, 6.2, 0, 'slash_purple', 'Low spinning sweep that weakens stance.', 0, ['Crescent Cut', 0.6, 0, '+60% slash & -15% Enemy DP (4s).', { dpShred: 0.15, dpShredDur: 4 }]],
          ['Shadow Stomp', 20, 2.52, 12.5, 1, 'shadow_stomp', 'Vanishes in mist and slams down from above.', 0, ['Shadow Clone', 0.82, 1, 'AoE +82% shadow doppelganger strike.']],
          ['Beheading the Dead', 40, 3.48, 23.5, 1, 'behead_crimson', 'Crescent shadow execution with lethal precision.', { bonusCrit: 0.25 }, ['Executioner', 1.15, 1, 'AoE +115% fatal arc (+35% Crit).', { bonusCrit: 0.35 }]],
        ],
      ],
      [
        'Phantom Steel',
        [
          ['Fatal Blow', 5, 1.46, 3.2, 0, 'slash_purple', 'Explosive lunging double strike.', 0, ['Fatal Combo', 0.55, 0, '+55% twin cut & +12% Atk Spd (3.5s).', { buffSpd: 0.12, buffSpdDur: 3.5 }]],
          ['Heart Aiming', 13, 2.02, 7, 0, 'behead_crimson', 'Pinpoint thrust aimed at vital organs.', { bonusCrit: 0.15 }, ['Bleed Edge', 0.7, 0, '+70% hemorrhage strike (+20% Crit).', { bonusCrit: 0.2 }]],
          ['Blade Spin', 34, 2.82, 14, 1, 'slash_purple', 'Whirlwind vortex of dark steel.', 0, ['Cyclone Blade', 0.95, 1, 'AoE +95% secondary blade tornado.']],
          ['Black Moonlight', 44, 3.72, 25.5, 1, 'behead_crimson', 'Carves a glowing eclipse through surrounding foes.', { bonusCrit: 0.2 }, ['Lunar Eclipse', 1.25, 1, 'AoE +125% crescent burst & restores 7% Max HP.', { healPct: 0.07 }]],
        ],
      ],
      [
        'Ninjutsu Arts',
        [
          ['Shuriken Throw', 8, 1.5, 3.5, 0, 'slash_purple', 'Hurls razor-sharp throwing stars.', 0, ['Shuriken Malice', 0.56, 1, 'AoE +56% scattering star volley.']],
          ['Floor Sweeping', 21, 2.08, 7.4, 0, 'shadow_stomp', 'Acrobatic low sweep kicking up smoke.', 0, ['Smoke Screen', 0.66, 0, '+66% vanish cut & +18% Atk Spd (4s).', { buffSpd: 0.18, buffSpdDur: 4 }]],
          ['Ninjutsu: Shackles', 39, 2.9, 14.8, 1, 'shadow_stomp', 'Binds enemies in shadowy kunai chains.', 0, ['Shadow Slash', 0.92, 1, 'AoE +92% burst & -18% Enemy DP (5s).', { dpShred: 0.18, dpShredDur: 5 }]],
          ['Smokescreen Assault', 50, 3.92, 26.5, 1, 'behead_crimson', 'Flash-step ambush striking every foe in darkness.', { bonusCrit: 0.25 }, ['Ambush Finisher', 1.3, 1, 'AoE +130% execution (+30% Crit).', { bonusCrit: 0.3 }]],
        ],
      ],
      [
        'Six Sura Katanas',
        [
          ['Murderous Intent', 56, 2.48, 5.2, 1, 'slash_purple', '[Awk] Blink-dash iaijutsu draw slash.', { bonusCrit: 0.15 }, ['Mach Explosion', 0.85, 1, 'AoE +85% AAP sonic cut & +20% Atk Spd (4s).', { buffSpd: 0.2, buffSpdDur: 4 }]],
          ['Drastic Measure', 58, 3.38, 10, 1, 'behead_crimson', '[Awk] Charged Sura Katana cleaving draw.', { bonusCrit: 0.2 }, ['Executive', 1.15, 1, 'AoE +115% AAP lethal draw (+25% Crit).', { bonusCrit: 0.25 }]],
          ['Seamless', 60, 4.28, 17.5, 1, 'slash_purple', '[Awk] Continuous six-blade steel dance.', 0, ['Sura Chaospree', 1.4, 1, 'AoE +140% AAP 6-blade flurry & -20% Enemy DP (5s).', { dpShred: 0.2, dpShredDur: 5 }]],
          ['Serpent Ascension', 62, 5.55, 29.5, 1, 'serpent_sura', '[Awk Finisher] Draws all six Sura Katanas in a dragon coil.', { bonusCrit: 0.3 }, ['Dragon Coil', 1.75, 1, 'AoE +175% AAP serpent finisher (+35% Crit).', { bonusCrit: 0.35 }]],
        ],
      ],
    ],
  ),
  striker: mkClass(
    'striker',
    's',
    {
      name: 'Striker',
      role: 'Martial Brawler • Echo Clones',
      resourceName: 'WP',
      awakeningWeaponName: 'Gardbrace',
      color: '#f59e0b',
      accentHex: '#fbbf24',
      baseStats: { ap: 18, aap: 20, dp: 19, hp: 295, res: 110, acc: 88, eva: 42, crit: 0.16, spd: 0.1 },
      growth: { ap: 2.9, aap: 3.1, dp: 2.7, hp: 38, acc: 2.3, eva: 1.4 },
      description: 'Relentless Gauntlet martial artist whose awakened Gardbrace summons golden Echo Spirit clones to overwhelm foes.',
    },
    [
      [
        'Crimson Fang',
        [
          ['Adamantine', 1, 1.38, 2.9, 0, 'punch_gold', 'Heavy iron-fisted opener punch.', 0, ['Heavy Fist', 0.5, 0, '+50% bone-rattling follow-up punch.']],
          ['Crimson Fang', 10, 1.9, 6.4, 0, 'punch_gold', 'Blazing knee and uppercut combination.', 0, ['Explosive Blow', 0.65, 0, '+65% fiery uppercut (+15% Crit).', { bonusCrit: 0.15 }]],
          ["Wolf's Hunger", 20, 2.55, 13, 1, 'wolf_dash', 'Ferocious spirit-infused lunging maul.', 0, ['Prey Hunt', 0.85, 1, 'AoE +85% claw burst & restores 7% Max HP.', { healPct: 0.07 }]],
          ['Roaring Tiger', 40, 3.45, 24, 1, 'spiral_gold', 'Unleashes a golden martial shockwave.', 0, ["Tiger's Roar", 1.2, 1, 'AoE +120% concussion & -16% Enemy DP (5s).', { dpShred: 0.16, dpShredDur: 5 }]],
        ],
      ],
      [
        'Blazing Combo',
        [
          ['Knee Hammer', 5, 1.46, 3.3, 0, 'punch_gold', 'Driving flying knee strike.', 0, ['Rock Smash', 0.55, 0, '+55% elbow slam & +12% Atk Spd (3.5s).', { buffSpd: 0.12, buffSpdDur: 3.5 }]],
          ['Twisted Collision', 13, 2.02, 7, 0, 'wolf_dash', 'Spinning uppercut launching foes skyward.', 0, ['Bite Off', 0.7, 0, '+70% aerial takedown strike.']],
          ['Fist Fury', 34, 2.84, 14.2, 1, 'punch_gold', 'Blinding flurry of blazing gauntlet punches.', { bonusCrit: 0.15 }, ['Savage Barrage', 0.95, 1, 'AoE +95% rapid blitz (+20% Crit).', { bonusCrit: 0.2 }]],
          ['Hidden Claw', 44, 3.7, 25.5, 1, 'spiral_gold', 'Tears through enemies with burning palm strikes.', 0, ['Final Blow', 1.25, 1, 'AoE +125% crimson palm detonation.']],
        ],
      ],
      [
        'Martial Iron',
        [
          ['Somersault', 8, 1.5, 3.6, 0, 'punch_gold', 'Acrobatic axe-kick opener.', 0, ['Sweeping Kick', 0.56, 0, '+56% low kick & +14% Atk Spd (3.5s).', { buffSpd: 0.14, buffSpdDur: 3.5 }]],
          ['Triple Flying Kick', 21, 2.1, 7.5, 0, 'wolf_dash', 'Three consecutive airborne roundhouse kicks.', 0, ['Air Drop', 0.7, 0, '+70% dropkick & -14% Enemy DP (4s).', { dpShred: 0.14, dpShredDur: 4 }]],
          ['Raging Hammer', 39, 2.92, 15, 1, 'slam_earth', 'Overhead double-fist quake slam.', 0, ['Earthquake Fist', 0.95, 1, 'AoE +95% tremor & restores 8% Max HP.', { healPct: 0.08 }]],
          ['Ferocious Assault', 50, 3.92, 26.8, 1, 'spiral_gold', 'Leaps high and crashes down like a meteor.', 0, ['Golden Impact', 1.32, 1, 'AoE +132% golden shockwave crash.']],
        ],
      ],
      [
        'Echo Spirit Gardbrace',
        [
          ['Skull Crusher', 56, 2.5, 5.4, 1, 'slam_earth', '[Awk] Vaulting Gardbrace slam crushing armor.', 0, ['Land Buster', 0.85, 1, 'AoE +85% AAP golden clone shockwave.']],
          ['Spiral Cannon', 58, 3.4, 10.2, 1, 'spiral_gold', '[Awk] Propels forward in a spinning golden drill.', 0, ['Crosswind', 1.15, 1, 'AoE +115% AAP gale impact & +20% Atk Spd (4s).', { buffSpd: 0.2, buffSpdDur: 4 }]],
          ['Rampaging Predator', 60, 4.3, 17.8, 1, 'wolf_dash', '[Awk] Unleashes beast spirit shockwaves.', 0, ['Bite of the Beast', 1.42, 1, 'AoE +142% AAP maul & -22% Enemy DP (5s).', { dpShred: 0.22, dpShredDur: 5 }]],
          ['Endless Explosion', 62, 5.55, 30, 1, 'echo_clones', '[Awk Finisher] Echo Spirit clones unleash a cataclysmic pummel.', { bonusCrit: 0.25 }, ['Echo Spirit', 1.8, 1, 'AoE +180% AAP Echo Spirit strike & heals 10% Max HP.', { healPct: 0.1 }]],
        ],
      ],
    ],
  ),
  archer: mkClass(
    'archer',
    'a',
    {
      name: 'Archer',
      role: 'Radiant Marksman • Ranged Volley',
      resourceName: 'SP',
      awakeningWeaponName: 'Greatbow',
      color: '#10b981',
      accentHex: '#34d399',
      baseStats: { ap: 20, aap: 22, dp: 14, hp: 245, res: 120, acc: 105, eva: 45, crit: 0.2, spd: 0.11 },
      growth: { ap: 3.1, aap: 3.4, dp: 2, hp: 30, acc: 3, eva: 1.5 },
      description: 'Agile Crossbow sentinel who seamlessly draws the awakened Greatbow to unleash solar lances and arrow storms.',
    },
    [
      [
        'Sentinel Bolt',
        [
          ['Bolt of Radiance', 1, 1.38, 2.9, 0, 'arrow_beam', 'Fires a swift bolt of luminous energy.', 0, ["Light's Trail", 0.5, 0, '+50% follow-up light bolt.']],
          ['Glide', 10, 1.9, 6.4, 0, 'arrow_fan', 'Evading slide releasing twin crossbow shots.', 0, ['Winged Shot', 0.62, 0, '+62% shot & +14% Atk Spd (3.5s).', { buffSpd: 0.14, buffSpdDur: 3.5 }]],
          ['Meteor Dive', 20, 2.55, 12.8, 1, 'arrow_rain', 'Leaps skyward and rains arrows below.', 0, ['Starfall', 0.85, 1, 'AoE +85% falling star volley.']],
          ['Piercing Light', 40, 3.48, 23.8, 1, 'arrow_beam', 'Concentrated solar beam piercing all foes.', { bonusCrit: 0.2 }, ['Solar Pierce', 1.2, 1, 'AoE +120% radiant lance (+25% Crit).', { bonusCrit: 0.25 }]],
        ],
      ],
      [
        'Sylvan Volley',
        [
          ['Righteous Smite', 5, 1.46, 3.3, 0, 'arrow_beam', 'Snappy high-velocity bolt shot.', 0, ["Light's Path", 0.55, 0, '+55% guided bolt (+15% Crit).', { bonusCrit: 0.15 }]],
          ['Zephyr Leap', 13, 2.02, 7.1, 0, 'arrow_fan', 'Wind-borne vault loosing piercing arrows.', 0, ['Gale Arrow', 0.68, 0, '+68% gale bolt & -14% Enemy DP (4s).', { dpShred: 0.14, dpShredDur: 4 }]],
          ['Winged Strike', 34, 2.85, 14.2, 1, 'arrow_fan', 'Wide fan of luminous sylvan arrows.', 0, ['Verdant Volley', 0.92, 1, 'AoE +92% twin arrow spread.']],
          ['Verdure Clout', 44, 3.7, 25.5, 1, 'arrow_rain', 'Blinding emerald arrow detonation.', 0, ['Root Snare', 1.22, 1, 'AoE +122% burst & restores 7% Max HP.', { healPct: 0.07 }]],
        ],
      ],
      [
        "Sylvia's Precision",
        [
          ['Earth Shatter', 8, 1.5, 3.6, 0, 'arrow_beam', 'Heavy kinetic bolt shaking the ground.', 0, ['Tremor Shot', 0.56, 0, '+56% shock arrow impact.']],
          ['Storm of Light', 21, 2.1, 7.6, 1, 'arrow_rain', 'Sustained downpour of radiant shafts.', 0, ['Brilliant Hail', 0.72, 1, 'AoE +72% secondary hail of light.']],
          ['Winged Retribution', 39, 2.92, 14.8, 1, 'arrow_fan', 'Acrobatic retreat unleashing a glowing salvo.', { bonusCrit: 0.15 }, ['Radiant Arc', 0.95, 1, 'AoE +95% luminous arc (+20% Crit).', { bonusCrit: 0.2 }]],
          ['Spear of Sylvia', 50, 3.95, 26.8, 1, 'arrow_beam', 'Fires a divine spear of concentrated sunlight.', 0, ["Sylvia's Judgment", 1.32, 1, 'AoE +132% lance & -18% Enemy DP (5s).', { dpShred: 0.18, dpShredDur: 5 }]],
        ],
      ],
      [
        'Radiant Greatbow',
        [
          ["Luthraghon's Call", 56, 2.5, 5.4, 1, 'arrow_beam', '[Awk] Draws the Greatbow for a piercing shock arrow.', { bonusCrit: 0.15 }, ['Piercing Cry', 0.85, 1, 'AoE +85% AAP echo bolt (+20% Crit).', { bonusCrit: 0.2 }]],
          ['Full Bloom', 58, 3.42, 10.2, 1, 'arrow_fan', '[Awk] Unleashes a wide fan of seven solar arrows.', 0, ['Luminous Scatter', 1.15, 1, 'AoE +115% AAP spread & -20% Enemy DP (5s).', { dpShred: 0.2, dpShredDur: 5 }]],
          ['Uproot', 60, 4.32, 17.8, 1, 'arrow_rain', '[Awk] Seismic Greatbow volley shattering earth.', 0, ['Sunburst', 1.42, 1, 'AoE +142% AAP eruption & +20% Atk Spd (4s).', { buffSpd: 0.2, buffSpdDur: 4 }]],
          ['Radiant Explosion', 62, 5.6, 30, 1, 'greatbow_blast', '[Awk Finisher] Full-draw Greatbow detonating a solar arrow.', { bonusCrit: 0.25 }, ["Light's Extinction", 1.8, 1, 'AoE +180% AAP solar beam (+30% Crit).', { bonusCrit: 0.3 }]],
        ],
      ],
    ],
  ),
};

export const CLASS_IDS: ClassId[] = ['warrior', 'wizard', 'ninja', 'striker', 'archer'];

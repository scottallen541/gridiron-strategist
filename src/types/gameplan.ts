import type { PersonnelPackage, TempoStrategy } from './strategy';

export interface OpponentFormationTendency {
  formation: string; // e.g. "Shotgun 11 Personnel (3 WR, 1 TE)", "Singleback Ace (2 TE)"
  usagePercent: number; // e.g. 54%
  runPassSplit: { run: number; pass: number }; // e.g. { run: 25, pass: 75 }
  effectiveness: 'High' | 'Average' | 'Vulnerable';
}

export interface SituationalTendency {
  situation: string; // "1st & 10", "2nd & Short (1-3)", "2nd & Long (7+)", "3rd & Short (1-2)", "3rd & Long (6+)", "Red Zone (<20 yd)", "2-Minute Drill"
  runPercent: number;
  passPercent: number;
  blitzPercent?: number; // for defensive tendencies
  favoriteConcept: string; // e.g. "Inside Zone / Power", "PA Deep Over", "Quick Slant / Flat"
}

export interface TargetDistributionItem {
  playerId: string;
  playerName: string;
  position: string;
  overall: number;
  targetSharePercent: number; // e.g. 34%
  favoredRoutes: string[]; // ["Deep Post", "Out Route", "Crossing"]
  explosivePlayThreat: 'Extreme' | 'High' | 'Moderate' | 'Low';
  redzoneTargetRank: number; // 1 = Primary RZ option
}

export interface FavoredPlayTelemetry {
  playName: string;
  formation: string;
  type: 'Pass' | 'Run' | 'Screen' | 'PlayAction';
  situation: string; // e.g. "3rd & Medium", "Red Zone 10-Goal"
  frequency: number; // percentage when in that situation, e.g. 48%
  primaryRead: string; // player name
  counterStrategy: string; // e.g. "Cover 2 Sink or Bracket Safety"
  yardsPerPlayAvg: number;
}

export interface OpponentWeakness {
  id: string;
  area: 'Pass Protection' | 'Secondary Coverage' | 'Run Defense' | 'Linebacker Discipline' | 'Special Teams';
  title: string;
  description: string;
  severity: 'Critical' | 'Moderate' | 'Minor';
  recommendedCounter: string; // e.g. "Install: PA Bootleg Flood to punish biting LBs"
  targetPositionOrPlayer?: string;
  suggestedInstallPlayId: string;
}

export interface ScoutingReport {
  opponentTeamId: string;
  opponentTeamName: string;
  opponentRecord: string;
  offensiveRating: number;
  defensiveRating: number;
  scoutingTierUnlocked: number; // 1 to 5 based on coach skill rating

  // Tier 1: Basic Scouting
  baseOffensivePhilosophy: string; // "Spread Air Raid", "Shanahan Zone Run", "Smashmouth Power"
  baseDefensiveFront: string; // "3-4 Blitz Heavy", "4-3 Cover 3", "2-High Cover 4"
  overallRunPassSplit: { run: number; pass: number };
  topFormations: OpponentFormationTendency[];

  // Tier 2: Situational Splits
  situations: SituationalTendency[];
  defensiveBlitzTendency: {
    standardBlitzRate: number;
    thirdDownBlitzRate: number;
    favoredBlitzType: string;
  };

  // Tier 3: Personnel & Target Shares
  targetDistribution: TargetDistributionItem[];
  rbTouchSplit: { primaryRbName: string; primaryCarryShare: number; secondaryCarryShare: number };

  // Tier 4: Playbook Telemetry & Tells
  favoredPlays: FavoredPlayTelemetry[];
  signaturePlays: string[];

  // Tier 5: Exploit Radar & Vulnerabilities
  weaknesses: OpponentWeakness[];
  matchupAdvantages: {
    advantage: string;
    ourPlayer: string;
    theirPlayer: string;
    grade: 'A+' | 'A' | 'B+';
  }[];
}

// User's Gameplan
export interface SkillPlayerTouchTarget {
  playerId: string;
  playerName: string;
  position: 'RB' | 'WR' | 'TE';
  depthOrder: number;
  overall: number;
  targetCarries?: number; // For RBs (e.g. 18-24)
  targetSharePercent?: number; // For WR/TE/RB1 pass targets (e.g. 28%)
  redzonePriority: boolean;
  thirdDownDesignation?: boolean;
}

export interface WeeklyInstallPlay {
  id: string;
  name: string;
  type: 'Offense' | 'Defense';
  category: 'Counter Pass' | 'Counter Run' | 'Pass Rush Stunt' | 'Coverage Bracket' | 'Specialty RPO' | 'Screen Trap';
  formation: string;
  description: string;
  countersWeaknessId: string; // matches OpponentWeakness.id
  bonusEffect: string; // "+35% chunk play chance on 2nd down against Cover 3"
  installed: boolean;
  successRateBonus: number; // e.g. +25
}

export type GadgetRusherUsage =
  | 'Jet Sweep / Motion'
  | 'End Around / Reverse'
  | 'Backfield / Wildcat';

export interface GadgetRusherPlan {
  playerId: string;
  playerName: string;
  position: 'WR' | 'TE' | 'QB';
  targetCarries: number; // 0 to 12 designed non-RB carries per game
  usageStyle: GadgetRusherUsage;
}

export type QbRunStyle =
  | 'Read Option / Zone Read'
  | 'QB Power / Counter'
  | 'Designed Bootleg / QB Sweep';

export interface QbRunPlan {
  targetCarries: number; // 0 to 14 designed QB carries per game
  /** Legacy optional field; designed QB run concepts are now derived automatically from playbook/scheme/gameplan */
  style?: QbRunStyle;
}

export interface QbRunConceptMix {
  readOptionPct: number;
  qbPowerPct: number;
  bootlegSweepPct: number;
  primaryConcept: QbRunStyle;
}

/**
 * Automatically derives the team's Designed QB Run concept distribution
 * directly from the installed Playbook, Offensive Style, Personnel, Alignment, and QB traits.
 */
export function deriveQbRunConceptMix(
  gp: Pick<Gameplan, 'offensivePlaybookId' | 'offensiveStyle' | 'personnelPackage' | 'formationAlignment'>,
  qb: { weightLbs?: number; attributes: { speed: number; breakTackle?: number } },
  situational?: { down?: number; distance?: number; yardLine?: number }
): QbRunConceptMix {
  let readW = 35;
  let powerW = 35;
  let bootW = 30;

  // 1) Base Playbook Identity
  switch (gp.offensivePlaybookId) {
    case 'pb_bal': // Pistol Spread Option
      readW = 62; powerW = 26; bootW = 12;
      break;
    case 'pb_phi': // Modern RPO Spread
      readW = 48; powerW = 40; bootW = 12;
      break;
    case 'pb_sf': // Outside Zone & Boot
      readW = 18; powerW = 14; bootW = 68;
      break;
    case 'pb_mia': // Motion Track Speed
      readW = 30; powerW = 10; bootW = 60;
      break;
    case 'pb_det': // Power Gap Play-Action
      readW = 12; powerW = 54; bootW = 34;
      break;
    case 'pb_buf': // Vertical Spread Air
      readW = 34; powerW = 46; bootW = 20;
      break;
    case 'pb_kc': // West Coast Spread
      readW = 38; powerW = 22; bootW = 40;
      break;
    default: // Pro Multiple Hybrid
      readW = 35; powerW = 35; bootW = 30;
      break;
  }

  // 2) Weekly Offensive Style & Gameplan Alignment/Personnel
  if (gp.offensiveStyle === 'Power Ground') powerW += 24;
  else if (gp.offensiveStyle === 'Play Action Heavy') bootW += 24;
  else if (gp.offensiveStyle === 'Air Raid') readW += 16;
  else if (gp.offensiveStyle === 'Quick West Coast') bootW += 12;

  const isHeavy =
    gp.personnelPackage.startsWith('12') ||
    gp.personnelPackage.startsWith('13') ||
    gp.personnelPackage.startsWith('21') ||
    gp.personnelPackage.startsWith('22');
  if (isHeavy) powerW += 18;
  else if (gp.personnelPackage.startsWith('10')) readW += 16;

  if (gp.formationAlignment === 'Condensed / Heavy Box') powerW += 16;
  else if (gp.formationAlignment === 'Spread / Empty') readW += 16;
  else if (gp.formationAlignment === 'Balanced') bootW += 8;

  // 3) QB Physical Profile subtle tilt
  const wt = qb.weightLbs || 220;
  const btk = qb.attributes.breakTackle ?? 70;
  if (wt >= 230 || btk >= 78) powerW += 10;
  else if (qb.attributes.speed >= 88 && wt < 220) {
    readW += 8;
    bootW += 6;
  }

  // 4) In-game short-yardage / goal-line tilt
  if (situational) {
    if ((situational.down !== undefined && situational.down >= 3 && (situational.distance ?? 10) <= 2) ||
        (situational.yardLine !== undefined && situational.yardLine >= 94)) {
      powerW += 28;
    }
  }

  const total = Math.max(1, readW + powerW + bootW);
  const readOptionPct = Math.round((readW / total) * 100);
  const qbPowerPct = Math.round((powerW / total) * 100);
  const bootlegSweepPct = Math.max(0, 100 - readOptionPct - qbPowerPct);

  let primaryConcept: QbRunStyle = 'Read Option / Zone Read';
  if (qbPowerPct >= readOptionPct && qbPowerPct >= bootlegSweepPct) primaryConcept = 'QB Power / Counter';
  else if (bootlegSweepPct >= readOptionPct && bootlegSweepPct >= qbPowerPct) primaryConcept = 'Designed Bootleg / QB Sweep';

  return { readOptionPct, qbPowerPct, bootlegSweepPct, primaryConcept };
}

export function pickDerivedQbRunStyle(
  gp: Pick<Gameplan, 'offensivePlaybookId' | 'offensiveStyle' | 'personnelPackage' | 'formationAlignment'>,
  qb: { weightLbs?: number; attributes: { speed: number; breakTackle?: number } },
  situational?: { down?: number; distance?: number; yardLine?: number }
): QbRunStyle {
  const mix = deriveQbRunConceptMix(gp, qb, situational);
  const roll = Math.random() * 100;
  if (roll < mix.readOptionPct) return 'Read Option / Zone Read';
  if (roll < mix.readOptionPct + mix.qbPowerPct) return 'QB Power / Counter';
  return 'Designed Bootleg / QB Sweep';
}

export function getQbScrambleProfile(qb: { attributes: { speed: number; agility: number } }): {
  label: string;
  expectedRange: string;
  pressuredRate: number;
  cleanLaneRate: number;
} {
  const spd = qb.attributes.speed;
  const agi = qb.attributes.agility;
  const mobility = spd * 0.72 + agi * 0.28;

  if (spd >= 89 || mobility >= 89) {
    return {
      label: 'ELITE SCRAMBLER',
      expectedRange: '~3–6 unscripted/gm',
      pressuredRate: Math.min(0.42, 0.28 + (spd - 89) * 0.018),
      cleanLaneRate: Math.min(0.105, 0.062 + (spd - 89) * 0.006),
    };
  }
  if (spd >= 84 || mobility >= 84) {
    return {
      label: 'MOBILE PLAYMAKER',
      expectedRange: '~2–4 unscripted/gm',
      pressuredRate: 0.18 + (spd - 84) * 0.02,
      cleanLaneRate: 0.032 + (spd - 84) * 0.006,
    };
  }
  if (spd >= 78 || mobility >= 78) {
    return {
      label: 'ATHLETIC POCKET',
      expectedRange: '~1–2.5 unscripted/gm',
      pressuredRate: 0.09 + Math.max(0, spd - 78) * 0.015,
      cleanLaneRate: 0.012 + Math.max(0, spd - 78) * 0.003,
    };
  }
  if (spd >= 70) {
    return {
      label: 'POCKET MOVER',
      expectedRange: '~0.5–1.5 unscripted/gm',
      pressuredRate: 0.04 + (spd - 70) * 0.006,
      cleanLaneRate: 0.003,
    };
  }
  return {
    label: 'PURE POCKET',
    expectedRange: '~0–0.5 unscripted/gm',
    pressuredRate: 0.02,
    cleanLaneRate: 0,
  };
}

export type ScreenTargetGroup =
  | 'RB Screens'
  | 'WR Screens'
  | 'TE Screens'
  | 'Mixed (WR/RB/TE)';

export interface ScreenGamePlan {
  targetScreens: number; // 0 to 10 designed screen plays per game
  targetGroup: ScreenTargetGroup;
}

export interface Gameplan {
  teamId: string;
  week: number;
  opponentTeamId: string;
  
  // Playbooks & Identity (Base playbooks locked for the season; changed in Off-Season Hub)
  offensivePlaybookId: string;
  defensivePlaybookId: string;
  weeklyOffensiveFocus?: string; // Signature play/concept from installed offensive playbook to sharpen this week
  weeklyDefensiveFocus?: string; // Signature play/concept from installed defensive playbook to sharpen this week
  personnelPackage: PersonnelPackage;
  formationAlignment?: import('./strategy').FormationAlignment;
  tempo: TempoStrategy;
  subRotation?: import('./strategy').PositionSubRotation;
  activeSubStrategyRuleIds: string[];

  // Touches & Distribution
  skillTouches: SkillPlayerTouchTarget[];
  qbRunPlan?: QbRunPlan;
  gadgetRusher?: GadgetRusherPlan;
  tightEnd2TargetSharePercent?: number;
  screenPlan?: ScreenGamePlan;
  deepShotTarget?: number; // 0 to 10 designed vertical deep shots (20+ air yards) per game
  
  // Weekly Installs (Max active slots determined by Coach Prep Skill: 1 to 5)
  maxInstallSlots: number;
  installedPlays: WeeklyInstallPlay[];
  
  // Tactical Directives
  offensiveStyle: 'Balanced' | 'Air Raid' | 'Power Ground' | 'Quick West Coast' | 'Play Action Heavy';
  fourthDownAggressiveness: 'Conservative' | 'Analytics' | 'Ultra-Aggressive';
  redzoneFocus: 'Run Heavy' | 'Spread Pass' | 'Star Target ISO';
  
  defensivePrimaryCoverage: 'Cover 1 Man' | 'Cover 2 Zone' | 'Cover 3 Sky' | 'Cover 4 Quarters' | 'Cover 0 All-Out';
  defensiveBlitzRate: 'Conservative (15%)' | 'Balanced (30%)' | 'Aggressive (45%)' | 'House Blitz (60%)';
  shadowStarPlayerId?: string; // Bracket opponent's top WR
  stopTheRunPriority: boolean; // Stacks box on early downs
  
  gameplanReadinessScore: number; // 0 - 100 calculated from synergy
}

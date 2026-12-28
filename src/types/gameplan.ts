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
  style: QbRunStyle;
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

export type PersonnelPackage = 
  | '12 Personnel (2 TE, 1 RB, 2 WR)'
  | '11 Personnel (1 TE, 1 RB, 3 WR)'
  | '21 Personnel (1 TE, 2 RB, 2 WR)'
  | '13 Personnel (3 TE, 1 RB, 1 WR)'
  | '22 Personnel (2 TE, 2 RB, 1 WR)'
  | '10 Personnel (0 TE, 1 RB, 4 WR)';

export type FormationAlignment =
  | 'Balanced'
  | 'Condensed / Heavy Box'
  | 'Spread / Empty';

export type TempoStrategy = 
  | 'Turbo (No-Huddle / Tempo Trap)'
  | 'Up-Tempo (Hurry-Up)'
  | 'Balanced'
  | 'Chew Clock (Ground Control)';

export interface SubStrategyRule {
  id: string;
  name: string;
  side: 'Offense' | 'Defense';
  category: 'Personnel & Tempo' | 'Pass Matchup' | 'Run & Trenches' | 'Pass Rush Stunt' | 'Coverage Matchup' | 'Backfield Split' | 'Personnel Trap';
  triggerCondition: string;
  tacticalAction: string;
  bonusDescription: string;
  proDetail: string;
  conDetail: string;
  mediumHint: string;
  riskArea: string;
  active: boolean;
  mismatchAdvantageRating: number;
}

export interface MaddenPlaybook {
  id: string;
  teamName: string;
  playbookName: string;
  coordinatorTree: string; // Scheme family label (e.g. "West Coast Spread", "Outside Zone")
  type: 'Offense' | 'Defense';
  primaryPersonnel: PersonnelPackage;
  favoredTempo: TempoStrategy;
  baseRunRate?: number; // 0-100 baseline run% before weekly style/down adjustments (Offense only)
  idealRosterFit?: string;
  builtInVulnerability?: string;
  keyFormations: string[];
  signaturePlays: string[];
  description: string;
  maddenStrengths: string[];
}

export type SubRotationLevel =
  | 'Workhorse'
  | 'Balanced'
  | 'Heavy Rotation'
  | 'Wave / Committee';

export interface PositionSubRotation {
  rb: SubRotationLevel;
  wr: SubRotationLevel;
  te: SubRotationLevel;
  dl: SubRotationLevel;
  lb: SubRotationLevel;
  db: SubRotationLevel;
}

export const DEFAULT_SUB_ROTATION: PositionSubRotation = {
  rb: 'Balanced',
  wr: 'Balanced',
  te: 'Balanced',
  dl: 'Balanced',
  lb: 'Balanced',
  db: 'Workhorse',
};

export const SUB_ROTATION_PROFILES: Record<
  SubRotationLevel,
  {
    label: string;
    shortLabel: string;
    starterPct: number;
    backupPct: number;
    backupSnapChance: number;
    lateFatiguePenalty: number;
    freshnessBonus: number;
    description: string;
  }
> = {
  Workhorse: {
    label: 'Workhorse (~92% Starters)',
    shortLabel: 'Workhorse',
    starterPct: 92,
    backupPct: 8,
    backupSnapChance: 0.08,
    lateFatiguePenalty: 2.8,
    freshnessBonus: 0,
    description: 'Maximizes starter snaps, but builds heavy 2nd-half fatigue and barely plays backups.',
  },
  Balanced: {
    label: 'Balanced (~78% Starters)',
    shortLabel: 'Balanced',
    starterPct: 78,
    backupPct: 22,
    backupSnapChance: 0.22,
    lateFatiguePenalty: 1.2,
    freshnessBonus: 0.6,
    description: 'Standard NFL breather rotation — keeps starters steady while mixing in #2/#3 depth.',
  },
  'Heavy Rotation': {
    label: 'Heavy Rotation (~64% Starters)',
    shortLabel: 'Heavy',
    starterPct: 64,
    backupPct: 36,
    backupSnapChance: 0.36,
    lateFatiguePenalty: 0.3,
    freshnessBonus: 1.6,
    description: 'Frequent sub waves keep starters fresh in Q4 while backups log substantial snaps & stats.',
  },
  'Wave / Committee': {
    label: 'Hockey Waves / Committee (~52% Starters)',
    shortLabel: 'Waves',
    starterPct: 52,
    backupPct: 48,
    backupSnapChance: 0.48,
    lateFatiguePenalty: 0,
    freshnessBonus: 2.2,
    description: 'Full committee rotation — zero fatigue wear and maximum 4th-quarter burst, heavily relies on bench depth.',
  },
};

export interface SeasonStrategyPlan {
  offensivePlaybook: MaddenPlaybook;
  defensivePlaybook: MaddenPlaybook;
  basePersonnel: PersonnelPackage;
  tempo: TempoStrategy;
  subRotation?: PositionSubRotation;
  subStrategyRules: SubStrategyRule[];
  tightEndFlexMismatchActive: boolean; // 12-personnel spread mismatch trap!
  nascarPackageActive: boolean; // speed edge at DT on 3rd down
  thirdDownBackId?: string;
  redzoneMismatchPosition: 'TE1' | 'TE2' | 'WR1' | 'RB1';
  offensivePlaybookId?: string;
  defensivePlaybookId?: string;
  personnelPackage?: PersonnelPackage;
  activeSubStrategyRuleIds?: string[];
  dualTeTargetShareBonus?: number;
}

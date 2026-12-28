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

export interface SeasonStrategyPlan {
  offensivePlaybook: MaddenPlaybook;
  defensivePlaybook: MaddenPlaybook;
  basePersonnel: PersonnelPackage;
  tempo: TempoStrategy;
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

export type Position = 
  | 'QB' | 'RB' | 'FB' | 'WR' | 'TE' | 'OT' | 'OG' | 'C'
  | 'EDGE' | 'DT' | 'LB' | 'CB' | 'FS' | 'SS' | 'K' | 'P';

export interface PlayerAttributes {
  speed: number;
  strength: number;
  agility: number;
  awareness: number;
  // Offensive
  throwPower?: number;
  throwAccuracy?: number;
  carrying?: number;
  breakTackle?: number;
  catching?: number;
  routeRunning?: number;
  passBlock?: number;
  runBlock?: number;
  // Defensive
  tackle?: number;
  hitPower?: number;
  blockShedding?: number;
  passRush?: number;
  manCoverage?: number;
  zoneCoverage?: number;
  // Special
  kickPower?: number;
  kickAccuracy?: number;
}

export interface PlayerStats {
  gamesPlayed: number;
  passAttempts?: number;
  passCompletions?: number;
  passYards: number;
  passTDs: number;
  interceptionsThrown: number;
  rushAttempts: number;
  rushYards: number;
  rushTDs: number;
  receptions: number;
  targets: number;
  recYards: number;
  recTDs: number;
  tackles: number;
  sacks: number;
  interceptions: number;
  forcedFumbles: number;
  fgMade: number;
  fgAtt: number;
}

export interface PlayerContract {
  salaryPerYear: number; // in millions, e.g. 14.5
  yearsRemaining: number;
  guaranteed: number;
  totalValue: number;
}

export type DevTrait = 'Normal' | 'Star' | 'Superstar' | 'X-Factor';

export interface PlayerAttributeChange {
  attribute: keyof PlayerAttributes;
  label: string;
  oldValue: number;
  newValue: number;
  delta: number;
}

export interface PlayerUpgradeRecord {
  week: number;
  archetypeName: string;
  changes: PlayerAttributeChange[];
  overallBefore: number;
  overallAfter: number;
  schemeFitUpgraded?: boolean;
}

export interface Player {
  id: string;
  name: string;
  position: Position;
  age: number;
  heightInches: number; // e.g. 75 = 6'3"
  weightLbs: number;    // e.g. 245 lbs
  overall: number; // 50 - 99 (scouting summary only; engine resolves on granular attributes)
  potential: number; // 50 - 99
  attributes: PlayerAttributes;
  contract: PlayerContract;
  stats: PlayerStats;
  depthChartOrder: number; // 1 = Starter, 2 = 2nd string, etc.
  morale: number; // 0 - 100
  stamina: number; // 0 - 100
  injuryStatus: 'Healthy' | 'Questionable' | 'Doubtful' | 'Out';
  schemeFit: 'Scheme Fit' | 'Neutral' | 'Poor Fit';
  portraitUrl?: string;
  college?: string;
  // Madden-style Weekly Player Progression
  devTrait?: DevTrait;
  xp?: number;
  xpToNextUpgrade?: number;
  upgradePoints?: number;
  recentGains?: PlayerUpgradeRecord[];
}

export function formatHeight(inches?: number): string {
  if (!inches) return `6'1"`;
  const feet = Math.floor(inches / 12);
  const rem = inches % 12;
  return `${feet}'${rem}"`;
}

export function parseHeightToInches(heightStr?: string): number {
  if (!heightStr) return 73;
  const match = heightStr.match(/(\d+)'(\d+)/);
  if (!match) return 73;
  return parseInt(match[1], 10) * 12 + parseInt(match[2], 10);
}

import { PlayerStats } from './player';

export interface PlayStatDelta {
  playerId: string;
  playerName: string;
  position: string;
  teamId: string;
  passAttempts?: number;
  passCompletions?: number;
  passYards?: number;
  passTDs?: number;
  interceptionsThrown?: number;
  rushAttempts?: number;
  rushYards?: number;
  rushTDs?: number;
  targets?: number;
  receptions?: number;
  recYards?: number;
  recTDs?: number;
  tackles?: number;
  sacks?: number;
  interceptions?: number;
  forcedFumbles?: number;
  fgMade?: number;
  fgAtt?: number;
}

export type HalftimeOffenseCategory =
  | 'none'
  | 'offensiveStyle'
  | 'personnelPackage'
  | 'formationAlignment'
  | 'tempo'
  | 'featureWeapon';

export type HalftimeDefenseCategory =
  | 'none'
  | 'defensivePrimaryCoverage'
  | 'defensiveBlitzRate'
  | 'stopTheRunPriority'
  | 'bracketWr1'
  | 'frontPackage';

export interface HalftimeAdjustment {
  offense: {
    category: HalftimeOffenseCategory;
    value: string;
    label: string;
  };
  defense: {
    category: HalftimeDefenseCategory;
    value: string;
    label: string;
  };
}

export interface PlayEvent {
  playId: string;
  quarter: number;
  timeRemaining: string; // e.g. "11:42"
  down: number;
  distance: number;
  yardLine: number; // 1 to 99 (100 is opponent end zone)
  possessionTeamId: string;
  playType: 'Run' | 'Pass' | 'PlayAction' | 'Screen' | 'Punt' | 'FieldGoal' | 'Kickoff' | 'Penalty' | 'Turnover';
  description: string;
  yardsGained: number;
  isFirstDown: boolean;
  isTouchdown: boolean;
  isTurnover: boolean;
  isSack: boolean;
  isExplosivePlay: boolean; // 20+ yards
  counterTriggered?: string; // If user's installed play countered opponent tendency!
  involvedPlayers: {
    passer?: string;
    rusher?: string;
    receiver?: string;
    tackler?: string;
    sacker?: string;
    interceptor?: string;
  };
  scoreChange?: {
    homeScore: number;
    awayScore: number;
  };
  /** Per-play telemetry for real-time Live Box Score aggregation */
  statDeltas?: PlayStatDelta[];
  possessionSecs?: number;
  pointsScored?: number;
}

export interface DriveEvent {
  driveNumber: number;
  possessionTeamId: string;
  startQuarter: number;
  startTime: string;
  startYardLine: number;
  endQuarter: number;
  endTime: string;
  endYardLine: number;
  playCount: number;
  yardsGained: number;
  timeOfPossession: string;
  result: 'Touchdown' | 'Field Goal' | 'Punt' | 'Turnover on Downs' | 'Interception' | 'Fumble' | 'End of Half' | 'End of Game';
  plays: PlayEvent[];
}

export interface PlayerGameLog {
  playerId: string;
  playerName: string;
  position: string;
  teamId: string;
  stats: Partial<PlayerStats>;
  gameplanGrade?: 'A+' | 'A' | 'B' | 'C' | 'D';
}

export interface BoxScore {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  homeQuarterScores: number[]; // [Q1, Q2, Q3, Q4, OT?]
  awayQuarterScores: number[];
  totalYards: { home: number; away: number };
  passingYards: { home: number; away: number };
  rushingYards: { home: number; away: number };
  firstDowns: { home: number; away: number };
  turnovers: { home: number; away: number };
  sacks: { home: number; away: number };
  timeOfPossession: { home: string; away: string };
  playerGameLogs: PlayerGameLog[];
  drives: DriveEvent[];
}

export interface ScheduledGame {
  id: string;
  week: number;
  homeTeamId: string;
  awayTeamId: string;
  isCompleted: boolean;
  boxScore?: BoxScore;
  weather: 'Dome' | 'Clear 72°F' | 'Rain 54°F' | 'Windy 42°F' | 'Snow 28°F';
}

export interface PlayerWeeklyXpUpdate {
  playerId: string;
  playerName: string;
  position: string;
  age: number;
  devTrait: 'Normal' | 'Star' | 'Superstar' | 'X-Factor';
  statSummary: string;
  xpEarned: number;
  oldXp: number;
  newXp: number;
  xpToNextUpgrade: number;
  upgradePointsEarned: number;
  totalUpgradePoints: number;
  bonusTags: string[];
}

export interface CoachXpDebrief {
  baseXp: number;
  resultBonus: number; // +300 for win
  gameplanCounterBonus: number; // +100 for each countered play
  touchesFulfillmentBonus: number; // +150 if target touches achieved
  defensiveLockdownBonus: number; // +150 if star WR locked down
  totalXpEarned: number;
  oldXp: number;
  newXp: number;
  oldLevel: number;
  newLevel: number;
  skillPointsAwarded: number;
  gameplanNotes: string[];
}

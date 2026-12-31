import { Player, Position } from './player';

export type Conference = 'AFC' | 'NFC';
export type Division = 'East' | 'North' | 'South' | 'West';

export interface SalaryCapInfo {
  salaryCap: number; // e.g. 255.0 ($255M)
  totalPayroll: number;
  availableCap: number;
  deadMoney: number;
}

export interface TeamRecord {
  wins: number;
  losses: number;
  ties: number;
  divisionWins: number;
  divisionLosses: number;
  conferenceWins: number;
  conferenceLosses: number;
  pointsFor: number;
  pointsAgainst: number;
  streak: string; // e.g. "W3", "L1", "T1"
}

export function formatRecord(record: Pick<TeamRecord, 'wins' | 'losses' | 'ties'>): string {
  return record.ties > 0
    ? `${record.wins}-${record.losses}-${record.ties}`
    : `${record.wins}-${record.losses}`;
}

export function getWinPct(record: Pick<TeamRecord, 'wins' | 'losses' | 'ties'>): number {
  const games = record.wins + record.losses + (record.ties || 0);
  if (games === 0) return 0.5;
  return (record.wins + 0.5 * (record.ties || 0)) / games;
}

export interface TeamColors {
  primary: string; // Hex color
  secondary: string;
  accent: string;
}

import type { TeamCoachingStaff } from './staff';
import type { SeasonStrategyPlan } from './strategy';

export interface Team {
  id: string;
  city: string;
  name: string; // e.g. "Kansas City Chiefs"
  abbreviation: string; // e.g. "KC"
  conference: Conference;
  division: Division;
  colors: TeamColors;
  overallRating: number;
  offensiveRating: number;
  defensiveRating: number;
  record: TeamRecord;
  roster: Player[];
  capInfo: SalaryCapInfo;
  stadiumName: string;
  playbookStyle: {
    offense: string;
    defense: string;
  };
  coachingStaff?: TeamCoachingStaff;
  strategyPlan?: SeasonStrategyPlan;
  /** Custom per-position depth chart (ordered player IDs). Any player on the roster can occupy any slot. */
  depthChart?: Partial<Record<Position, string[]>>;
}

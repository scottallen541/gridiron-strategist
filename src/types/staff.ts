export type StaffRole = 
  | 'Offensive Coordinator'
  | 'Defensive Coordinator'
  | 'Special Teams Coordinator';

export interface StaffBonus {
  twoTightEndBoost?: number; // +% boost for 12 personnel TE mismatch plays
  tempoEfficiencyBoost?: number; // +% boost when running Turbo / Hurry-Up
  playActionBoost?: number;
  redZoneEfficiency?: number;
  passRushBoost?: number;
  coverageDisguiseBoost?: number;
  kickAccuracyBoost?: number;
  turnoverRateBoost?: number;
  bracketSuccessRate?: number;
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  age: number;
  overall: number; // 70 to 98
  scheme: string; // e.g. "Andy Reid Spread & Jet Motion", "Kyle Shanahan Outside Zone 21", "Todd Monken 12-Personnel Pistol Seams"
  salary: number; // in millions
  contractYears: number;
  reputation: 'Elite' | 'Proven' | 'Rising Star' | 'Veteran';
  traits: string[];
  bonuses: StaffBonus;
}

export interface TeamCoachingStaff {
  offensiveCoordinator: StaffMember;
  defensiveCoordinator: StaffMember;
  specialTeamsCoordinator: StaffMember;
}

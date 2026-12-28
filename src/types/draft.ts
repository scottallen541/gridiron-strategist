import { Position, PlayerAttributes } from './player';

export interface CombineDrills {
  fortyYardDash: number; // e.g. 4.38
  benchPressReps: number; // e.g. 24
  verticalJumpInches: number; // e.g. 38.5
  broadJumpInches: number; // e.g. 124
  threeConeDrillSeconds: number; // e.g. 6.85
  twentyYardShuttleSeconds: number; // e.g. 4.12
}

export interface DraftProspect {
  id: string;
  draftYear: number; // e.g. 2027, 2028, 2029, 2030, 2031
  bigBoardRank: number; // 1..N rank on public big board / recruiting class
  sourceTag: string; // e.g. "2027 Consensus Big Board #1"
  name: string;
  college: string;
  position: Position;
  age: number;
  height: string; // e.g. "6'2\""
  weight: number; // e.g. 215
  projectedRound: number; // 1 to 7
  projectedPickRange: string; // "Top 5", "Late 1st", "Round 3"
  overall: number; // True hidden OVR (editable within +/- 5 of baseOverall)
  potential: number; // True hidden potential (editable within +/- 5 of basePotential)
  baseOverall: number; // Immutable original OVR for +/- 5 edit enforcement
  basePotential: number; // Immutable original POT for +/- 5 edit enforcement
  scoutedOverallGrade?: 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | 'F' | '?';
  scoutedTier: number; // 0 = unscouted, 1 = basic combine, 2 = college film, 3 = true grade revealed
  combine: CombineDrills;
  collegeStatsSummary: string;
  strengths: string[];
  weaknesses: string[];
  attributes: PlayerAttributes;
  baseAttributes: PlayerAttributes; // Immutable baseline ratings for strict +/- 5 cap
  isUserEdited?: boolean;
}

export interface DraftClassInfo {
  year: number;
  title: string;
  sourceBasis: string;
  prospects: DraftProspect[];
}

export interface DraftPick {
  id: string;
  year: number; // 2026, 2027, etc.
  round: number; // 1 to 7
  originalTeamId: string;
  currentTeamId: string;
  pickNumber?: number; // 1 to 32 within round
}

export interface TradeOfferItem {
  type: 'player' | 'pick';
  playerId?: string;
  pickId?: string;
}

export interface TradeProposal {
  userTeamId: string;
  targetTeamId: string;
  userOffers: TradeOfferItem[];
  targetOffers: TradeOfferItem[];
}

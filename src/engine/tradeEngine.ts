import { Team } from '../types/team';
import { Player } from '../types/player';
import { DraftPick, TradeOfferItem } from '../types/draft';
import { CoachProfile } from '../types/coach';

export function calculatePlayerTradeValue(player: Player): number {
  let val = Math.pow(Math.max(0, player.overall - 65), 2.2) * 5;
  // Age factor
  if (player.age <= 23) val *= 1.35;
  else if (player.age <= 25) val *= 1.2;
  else if (player.age >= 30) val *= 0.65;
  else if (player.age >= 33) val *= 0.4;

  // Position value
  if (player.position === 'QB') val *= 1.6;
  else if (player.position === 'EDGE' || player.position === 'OT' || player.position === 'CB') val *= 1.25;
  else if (player.position === 'WR') val *= 1.15;
  else if (player.position === 'K' || player.position === 'P') val *= 0.2;

  return Math.round(val);
}

export function calculatePickTradeValue(round: number): number {
  switch (round) {
    case 1: return 1000;
    case 2: return 420;
    case 3: return 200;
    case 4: return 90;
    case 5: return 50;
    case 6: return 25;
    case 7: return 12;
    default: return 5;
  }
}

export interface TradeEvaluationResult {
  accepted: boolean;
  userValue: number;
  targetValue: number;
  feedback: string;
  diffPercent: number;
}

export function evaluateTrade(
  userTeam: Team,
  targetTeam: Team,
  userOffers: TradeOfferItem[],
  targetOffers: TradeOfferItem[],
  allPicks: DraftPick[],
  coach: CoachProfile
): TradeEvaluationResult {
  if (userOffers.length === 0 || targetOffers.length === 0) {
    return {
      accepted: false,
      userValue: 0,
      targetValue: 0,
      feedback: 'Select at least one asset from each team to propose a trade.',
      diffPercent: 0,
    };
  }

  let userTotal = 0;
  let targetTotal = 0;

  for (const item of userOffers) {
    if (item.type === 'player' && item.playerId) {
      const p = userTeam.roster.find(pl => pl.id === item.playerId);
      if (p) userTotal += calculatePlayerTradeValue(p);
    } else if (item.type === 'pick' && item.pickId) {
      const pick = allPicks.find(pk => pk.id === item.pickId);
      if (pick) userTotal += calculatePickTradeValue(pick.round);
    }
  }

  for (const item of targetOffers) {
    if (item.type === 'player' && item.playerId) {
      const p = targetTeam.roster.find(pl => pl.id === item.playerId);
      if (p) targetTotal += calculatePlayerTradeValue(p);
    } else if (item.type === 'pick' && item.pickId) {
      const pick = allPicks.find(pk => pk.id === item.pickId);
      if (pick) targetTotal += calculatePickTradeValue(pick.round);
    }
  }

  // Coach discount bonus
  const tradeBonus = coach.skills['lead_t2'] ? 0.90 : 1.0;
  const threshold = targetTotal * tradeBonus;

  const diffPercent = Math.round(((userTotal - targetTotal) / Math.max(1, targetTotal)) * 100);

  if (userTotal >= threshold) {
    return {
      accepted: true,
      userValue: userTotal,
      targetValue: targetTotal,
      feedback: `Trade Approved! The ${targetTeam.name} front office accepts your proposal.`,
      diffPercent,
    };
  } else if (userTotal >= threshold * 0.8) {
    return {
      accepted: false,
      userValue: userTotal,
      targetValue: targetTotal,
      feedback: `Close, but not quite. ${targetTeam.name} asks for another mid-round pick or prospect to seal the deal.`,
      diffPercent,
    };
  } else {
    return {
      accepted: false,
      userValue: userTotal,
      targetValue: targetTotal,
      feedback: `Rejected. ${targetTeam.name} GM states this offer significantly undervalues their talent.`,
      diffPercent,
    };
  }
}

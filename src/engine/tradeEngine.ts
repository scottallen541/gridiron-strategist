import { Team } from '../types/team';
import { Player, Position } from '../types/player';
import { DraftPick, TradeOfferItem } from '../types/draft';
import { CoachProfile } from '../types/coach';

export const MAX_TRADE_SLOTS = 6;

const CORE_NEED_POSITIONS: Position[] = [
  'QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS',
];

/**
 * Calibrated Madden-style player trade value curve (0 to ~3500+ pts).
 * Accounts for OVR, age curve, positional scarcity, and contract efficiency.
 */
export function calculatePlayerTradeValue(player: Player): number {
  let val = Math.pow(Math.max(0, player.overall - 62), 2.0) * 1.45;

  // Age curve
  if (player.age <= 23) val *= 1.25;
  else if (player.age <= 25) val *= 1.15;
  else if (player.age <= 27) val *= 1.04;
  else if (player.age >= 33) val *= 0.42;
  else if (player.age >= 30) val *= 0.68;

  // Authentic NFL / Madden positional scarcity multipliers
  if (player.position === 'QB') val *= 1.65;
  else if (player.position === 'EDGE' || player.position === 'OT' || player.position === 'CB') val *= 1.24;
  else if (player.position === 'WR' || player.position === 'DT') val *= 1.14;
  else if (player.position === 'RB') val *= 0.85;
  else if (player.position === 'K' || player.position === 'P') val *= 0.16;

  // Performance-earned Dev Trait & youth upside (no static Madden potential caps)
  if (player.age <= 25) {
    if (player.devTrait === 'X-Factor') val *= 1.18;
    else if (player.devTrait === 'Superstar') val *= 1.12;
    else if (player.devTrait === 'Star') val *= 1.06;
    val += Math.max(0, (26 - player.age) * 18);
  }

  return Math.max(15, Math.round(val));
}

export function calculatePickTradeValue(round: number, year: number = 2026): number {
  let base = 10;
  switch (round) {
    case 1: base = 1150; break;
    case 2: base = 520; break;
    case 3: base = 260; break;
    case 4: base = 130; break;
    case 5: base = 70; break;
    case 6: base = 35; break;
    case 7: base = 18; break;
    default: base = 10;
  }
  // Future-year picks discount slightly (~12% per year out)
  if (year > 2026) {
    base = Math.round(base * Math.pow(0.88, year - 2026));
  }
  return base;
}

export interface TeamNeedItem {
  position: Position;
  starterOvr: number;
  urgency: 'Critical' | 'High' | 'Moderate';
}

/**
 * Identifies a team's top positional needs by comparing starter OVR against NFL starter benchmarks.
 */
export function getTeamPositionNeeds(team: Team, count: number = 4): TeamNeedItem[] {
  const benchmarks: Partial<Record<Position, number>> = {
    QB: 84,
    RB: 82,
    WR: 85,
    TE: 81,
    OT: 83,
    OG: 81,
    C: 81,
    EDGE: 84,
    DT: 82,
    LB: 81,
    CB: 84,
    FS: 81,
    SS: 81,
  };

  const scored: { position: Position; starterOvr: number; deficit: number }[] = [];

  for (const pos of CORE_NEED_POSITIONS) {
    const players = team.roster
      .filter(p => p.position === pos)
      .sort((a, b) => b.overall - a.overall);

    // For multi-starter positions (WR, CB, OT, OG, EDGE, DT, LB), blend top 2 starters
    const multiPos = pos === 'WR' || pos === 'CB' || pos === 'OT' || pos === 'OG' || pos === 'EDGE' || pos === 'DT' || pos === 'LB';
    const starterOvr = multiPos && players.length >= 2
      ? Math.round((players[0].overall * 0.6 + players[1].overall * 0.4))
      : players[0]?.overall ?? 65;

    const bench = benchmarks[pos] ?? 81;
    const deficit = bench - starterOvr;
    scored.push({ position: pos, starterOvr, deficit });
  }

  scored.sort((a, b) => b.deficit - a.deficit);

  return scored.slice(0, count).map(s => ({
    position: s.position,
    starterOvr: s.starterOvr,
    urgency: s.deficit >= 8 ? 'Critical' : s.deficit >= 4 ? 'High' : 'Moderate',
  }));
}

export interface TradeEvaluationResult {
  accepted: boolean;
  userValue: number;
  targetValue: number;
  interestPercent: number; // 0 to 100 Madden-style interest meter
  needBonusApplied: boolean;
  capDeltaUser: number; // Positive = user gains cap space, Negative = user loses cap space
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
      interestPercent: 0,
      needBonusApplied: false,
      capDeltaUser: 0,
      feedback: 'Add at least one asset to each side of the trade block to evaluate a deal.',
      diffPercent: 0,
    };
  }

  const targetNeeds = new Set(getTeamPositionNeeds(targetTeam, 4).map(n => n.position));
  let userTotal = 0;
  let targetTotal = 0;
  let needBonusApplied = false;
  let userOutgoingSalary = 0;
  let userIncomingSalary = 0;

  for (const item of userOffers) {
    if (item.type === 'player' && item.playerId) {
      const p = userTeam.roster.find(pl => pl.id === item.playerId);
      if (p) {
        let pv = calculatePlayerTradeValue(p);
        if (targetNeeds.has(p.position) && p.overall >= 74) {
          pv = Math.round(pv * 1.12);
          needBonusApplied = true;
        }
        userTotal += pv;
        userOutgoingSalary += p.contract.salaryPerYear;
      }
    } else if (item.type === 'pick' && item.pickId) {
      const pick = allPicks.find(pk => pk.id === item.pickId);
      if (pick) userTotal += calculatePickTradeValue(pick.round, pick.year);
    }
  }

  for (const item of targetOffers) {
    if (item.type === 'player' && item.playerId) {
      const p = targetTeam.roster.find(pl => pl.id === item.playerId);
      if (p) {
        targetTotal += calculatePlayerTradeValue(p);
        userIncomingSalary += p.contract.salaryPerYear;
      }
    } else if (item.type === 'pick' && item.pickId) {
      const pick = allPicks.find(pk => pk.id === item.pickId);
      if (pick) targetTotal += calculatePickTradeValue(pick.round, pick.year);
    }
  }

  const capDeltaUser = Math.round((userOutgoingSalary - userIncomingSalary) * 10) / 10;

  // Coach Trade Guru skill gives 10% AI valuation discount
  const tradeBonus = coach.skills['lead_t2'] ? 0.90 : 1.0;
  const threshold = Math.max(1, targetTotal * tradeBonus);
  const ratio = userTotal / threshold;
  const interestPercent = Math.max(5, Math.min(100, Math.round(ratio * 100)));
  const diffPercent = Math.round(((userTotal - targetTotal) / Math.max(1, targetTotal)) * 100);

  if (userTotal >= threshold) {
    return {
      accepted: true,
      userValue: userTotal,
      targetValue: targetTotal,
      interestPercent: 100,
      needBonusApplied,
      capDeltaUser,
      feedback: needBonusApplied
        ? `Deal Accepted! ${targetTeam.name} loves the positional need fit and signs off.`
        : `Deal Accepted! The ${targetTeam.name} front office agrees to this package.`,
      diffPercent,
    };
  } else if (ratio >= 0.84) {
    return {
      accepted: false,
      userValue: userTotal,
      targetValue: targetTotal,
      interestPercent,
      needBonusApplied,
      capDeltaUser,
      feedback: `Very close (${interestPercent}% interest). ${targetTeam.name} wants a late/mid pick or depth piece to close the gap.`,
      diffPercent,
    };
  } else {
    return {
      accepted: false,
      userValue: userTotal,
      targetValue: targetTotal,
      interestPercent,
      needBonusApplied,
      capDeltaUser,
      feedback: `Not enough value (${interestPercent}% interest). ${targetTeam.name} isn't willing to move these assets for the current offer.`,
      diffPercent,
    };
  }
}

export interface GeneratedTradeOffer {
  id: string;
  offeringTeam: Team;
  offerType: 'Draft Capital' | 'Player + Pick' | 'Player Swap';
  interestLabel: 'High Interest' | 'Strong Fit' | 'Solid Offer';
  reason: string;
  incomingItems: TradeOfferItem[];
  incomingPlayers: Player[];
  incomingPicks: DraftPick[];
  totalOfferValue: number;
  userPackageValue: number;
  capDeltaUser: number;
}

/**
 * Madden-style "Find Offers" engine: shops the user's selected player(s) and/or pick(s)
 * to all 31 other NFL franchises and returns competing, realistic, pre-approved AI trade offers
 * tailored to each partner's positional needs, draft capital, and roster surplus.
 */
export function findTradeOffers(
  userTeam: Team,
  allTeams: Team[],
  allPicks: DraftPick[],
  userOutgoing: TradeOfferItem[],
  coach: CoachProfile
): GeneratedTradeOffer[] {
  if (userOutgoing.length === 0) return [];

  const outgoingPlayers = userOutgoing
    .filter(i => i.type === 'player' && i.playerId)
    .map(i => userTeam.roster.find(p => p.id === i.playerId))
    .filter((p): p is Player => Boolean(p));

  const outgoingPicks = userOutgoing
    .filter(i => i.type === 'pick' && i.pickId)
    .map(i => allPicks.find(pk => pk.id === i.pickId))
    .filter((pk): pk is DraftPick => Boolean(pk));

  if (outgoingPlayers.length === 0 && outgoingPicks.length === 0) return [];

  const basePackageValue =
    outgoingPlayers.reduce((sum, p) => sum + calculatePlayerTradeValue(p), 0) +
    outgoingPicks.reduce((sum, pk) => sum + calculatePickTradeValue(pk.round, pk.year), 0);

  const outgoingSalary = outgoingPlayers.reduce((s, p) => s + p.contract.salaryPerYear, 0);
  const userNeeds = getTeamPositionNeeds(userTeam, 5).map(n => n.position);
  const userNeedSet = new Set<Position>(userNeeds);

  const guruMult = coach.skills['lead_t2'] ? 1.08 : 1.0;
  const offers: GeneratedTradeOffer[] = [];
  const otherTeams = allTeams.filter(t => t.id !== userTeam.id);

  for (const team of otherTeams) {
    const teamNeeds = getTeamPositionNeeds(team, 4);
    const teamNeedPositions = new Set(teamNeeds.map(n => n.position));

    // Check which of the user's outgoing players fit this AI team's needs or upgrade their starter
    const matchingNeedPlayer = outgoingPlayers.find(p => teamNeedPositions.has(p.position) && p.overall >= 72);
    const upgradesStarter = outgoingPlayers.some(p => {
      const theirBest = team.roster
        .filter(tp => tp.position === p.position)
        .sort((a, b) => b.overall - a.overall)[0];
      return !theirBest || p.overall >= theirBest.overall + 2;
    });

    // Interest multiplier: AI teams pay closer to/slightly above market when addressing a clear need
    let interestMult = 0.88;
    let interestLabel: GeneratedTradeOffer['interestLabel'] = 'Solid Offer';
    let reason = `Adds proven depth to ${team.abbreviation}'s roster`;

    if (matchingNeedPlayer) {
      const needObj = teamNeeds.find(n => n.position === matchingNeedPlayer.position)!;
      interestMult = needObj.urgency === 'Critical' ? 1.06 : 1.01;
      interestLabel = needObj.urgency === 'Critical' ? 'High Interest' : 'Strong Fit';
      reason = `Fills ${team.abbreviation}'s ${needObj.urgency.toLowerCase()} ${matchingNeedPlayer.position} need (${matchingNeedPlayer.name})`;
    } else if (upgradesStarter) {
      interestMult = 0.98;
      interestLabel = 'Strong Fit';
      const star = [...outgoingPlayers].sort((a, b) => b.overall - a.overall)[0];
      reason = `${star.name} immediately upgrades ${team.abbreviation}'s ${star.position} room`;
    } else if (outgoingPicks.length > 0 && outgoingPlayers.length === 0) {
      interestMult = 0.96;
      interestLabel = 'Solid Offer';
      reason = `${team.abbreviation} is looking to move up in draft positioning`;
    } else {
      // Only some non-need teams submit offers so the market feels authentic
      const hash = (team.id.charCodeAt(0) * 31 + basePackageValue) % 5;
      if (hash > 2) continue;
    }

    const targetOfferBudget = Math.round(basePackageValue * interestMult * guruMult);
    const teamPicks = allPicks
      .filter(pk => pk.currentTeamId === team.id)
      .sort((a, b) => calculatePickTradeValue(b.round, b.year) - calculatePickTradeValue(a.round, a.year));

    // Helper: pick greedy set of draft picks closest to `budget` (max `maxPicks`)
    const selectPicksForBudget = (budget: number, maxPicks: number, excludeIds = new Set<string>()): DraftPick[] => {
      const chosen: DraftPick[] = [];
      let rem = budget;
      for (const pk of teamPicks) {
        if (chosen.length >= maxPicks) break;
        if (excludeIds.has(pk.id)) continue;
        const pv = calculatePickTradeValue(pk.round, pk.year);
        if (pv <= rem * 1.12 && pv >= Math.min(18, rem * 0.15)) {
          chosen.push(pk);
          rem -= pv;
        }
        if (rem <= 25) break;
      }
      return chosen;
    };

    // Candidate movable players on this AI team (avoid trading away their franchise QB1 unless user sends huge value)
    const teamQbs = team.roster.filter(p => p.position === 'QB').sort((a, b) => b.overall - a.overall);
    const franchiseQbId = teamQbs[0]?.overall >= 85 ? teamQbs[0].id : null;
    const outgoingPosSet = new Set(outgoingPlayers.map(p => p.position));

    const tradeablePlayers = team.roster
      .filter(p => {
        if (p.id === franchiseQbId && targetOfferBudget < 2600) return false;
        if (p.position === 'K' || p.position === 'P') return false;
        // Prefer not sending back the exact same position if it's a 1-player swap
        if (outgoingPlayers.length === 1 && outgoingPosSet.has(p.position)) return false;
        const v = calculatePlayerTradeValue(p);
        return v >= targetOfferBudget * 0.30 && v <= targetOfferBudget * 1.10;
      })
      .sort((a, b) => {
        const aNeed = userNeedSet.has(a.position) ? 1 : 0;
        const bNeed = userNeedSet.has(b.position) ? 1 : 0;
        if (aNeed !== bNeed) return bNeed - aNeed;
        return Math.abs(calculatePlayerTradeValue(a) - targetOfferBudget * 0.72) -
          Math.abs(calculatePlayerTradeValue(b) - targetOfferBudget * 0.72);
      });

    // Decide offer archetype cleanly so the market offers variety (Draft Capital, Player + Pick, Player Swap)
    const teamRoll = (team.id.charCodeAt(0) + (team.id.charCodeAt(1) || 7) + basePackageValue) % 3;
    const chosenPlayers: Player[] = [];
    let chosenPicks: DraftPick[] = [];
    let offerType: GeneratedTradeOffer['offerType'] = 'Draft Capital';

    if (teamRoll === 0 && teamPicks.length > 0 && targetOfferBudget <= 2100) {
      // Pure Draft Capital package
      chosenPicks = selectPicksForBudget(targetOfferBudget, 3);
      offerType = 'Draft Capital';
    } else if (tradeablePlayers.length > 0) {
      const leadPlayer = tradeablePlayers[0];
      const leadVal = calculatePlayerTradeValue(leadPlayer);
      chosenPlayers.push(leadPlayer);
      const remaining = targetOfferBudget - leadVal;

      if (remaining >= 30 && teamPicks.length > 0) {
        chosenPicks = selectPicksForBudget(remaining, 2);
        offerType = chosenPicks.length > 0 ? 'Player + Pick' : 'Player Swap';
      } else {
        offerType = 'Player Swap';
      }

      if (userNeedSet.has(leadPlayer.position)) {
        reason += ` • Sends you ${leadPlayer.name} (${leadPlayer.position}, ${leadPlayer.overall} OVR) for your ${leadPlayer.position} need`;
      }
    } else if (teamPicks.length > 0) {
      chosenPicks = selectPicksForBudget(targetOfferBudget, 4);
      offerType = 'Draft Capital';
    }

    const totalOfferValue =
      chosenPlayers.reduce((s, p) => s + calculatePlayerTradeValue(p), 0) +
      chosenPicks.reduce((s, pk) => s + calculatePickTradeValue(pk.round, pk.year), 0);

    // Filter out weak/empty packages (must be at least 72% of fair value and non-empty)
    if (
      (chosenPlayers.length === 0 && chosenPicks.length === 0) ||
      totalOfferValue < basePackageValue * 0.72 ||
      chosenPlayers.length + chosenPicks.length > MAX_TRADE_SLOTS
    ) {
      continue;
    }

    const incomingItems: TradeOfferItem[] = [
      ...chosenPlayers.map(p => ({ type: 'player' as const, playerId: p.id })),
      ...chosenPicks.map(pk => ({ type: 'pick' as const, pickId: pk.id })),
    ];

    const incomingSalary = chosenPlayers.reduce((s, p) => s + p.contract.salaryPerYear, 0);
    const capDeltaUser = Math.round((outgoingSalary - incomingSalary) * 10) / 10;

    offers.push({
      id: `offer_${team.id}_${chosenPlayers.map(p => p.id).join('_')}_${chosenPicks.map(pk => pk.id).join('_')}`,
      offeringTeam: team,
      offerType,
      interestLabel,
      reason,
      incomingItems,
      incomingPlayers: chosenPlayers,
      incomingPicks: chosenPicks,
      totalOfferValue,
      userPackageValue: basePackageValue,
      capDeltaUser,
    });
  }

  // Sort by highest offer value + highest interest, capped at top 10 competing offers
  offers.sort((a, b) => {
    const scoreA = a.totalOfferValue + (a.interestLabel === 'High Interest' ? 80 : a.interestLabel === 'Strong Fit' ? 35 : 0);
    const scoreB = b.totalOfferValue + (b.interestLabel === 'High Interest' ? 80 : b.interestLabel === 'Strong Fit' ? 35 : 0);
    return scoreB - scoreA;
  });

  return offers.slice(0, 10);
}

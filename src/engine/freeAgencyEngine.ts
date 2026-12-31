import { CoachProfile } from '../types/coach';
import { Player, Position } from '../types/player';
import { Team, getWinPct } from '../types/team';
import { getTeamPositionNeeds } from './tradeEngine';

export type PlayerMotivation =
  | 'Super Bowl Contender'
  | 'Top Dollar'
  | 'Scheme Fit'
  | 'Starter Role'
  | 'No Income Tax'
  | 'Big Market'
  | 'Coach Prestige'
  | 'QB Stability'
  | 'Warm Weather';

export interface MotivationMatch {
  motivation: PlayerMotivation;
  score: number; // 0..100
  status: 'strong' | 'neutral' | 'weak';
  reason: string;
}

export interface FreeAgentOffer {
  id: string;
  playerId: string;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  isUser: boolean;
  years: number; // 1..5
  salaryPerYear: number; // $M/yr
  guaranteedPct: number; // 25..90
  totalValue: number;
  guaranteedMoney: number;
  /** Madden-style combined Offer Evaluation Score (contract value + guarantees + motivation fit) */
  evaluationPoints: number;
  interestScore: number; // 0..100
  status: 'active' | 'accepted' | 'rejected' | 'withdrawn';
}

export interface FreeAgentMarketEntry {
  player: Player;
  previousTeamAbbr?: string; // e.g., 'KC', 'BAL', or 'FA'
  previousTeamId?: string;
  motivations: PlayerMotivation[];
  expectedYears: number;
  expectedSalary: number; // $M/yr
  expectedGuaranteedPct: number; // 45..70
  offers: FreeAgentOffer[];
  signedByTeamId?: string;
  signedByTeamAbbr?: string;
  signedContract?: { years: number; salaryPerYear: number; guaranteedPct: number; totalValue: number };
  signedInStage?: 1 | 2 | 3;
}

export interface FreeAgencyWaveEvent {
  type: 'user_signed' | 'user_outbid' | 'user_lost' | 'ai_signed' | 'ai_bid';
  playerId: string;
  playerName: string;
  position: Position;
  overall: number;
  teamAbbr: string;
  teamName: string;
  message: string;
}

export interface OffseasonFreeAgencyInit {
  market: FreeAgentMarketEntry[];
  /** Players who departed AI rosters (expired/cap casualty) to enter this FA class — must be removed from AI teams */
  departedByTeamId: Record<string, string[]>;
  /** Estimated available cap for each AI team after departing expiring players */
  aiTeamCapRemaining: Record<string, number>;
}

const NO_INCOME_TAX_TEAMS = new Set(['mia', 'tb', 'jax', 'dal', 'hou', 'ten', 'sea', 'lv']);
const WARM_WEATHER_TEAMS = new Set(['mia', 'tb', 'jax', 'dal', 'hou', 'ari', 'lar', 'lac', 'lv', 'no', 'atl', 'car', 'sf']);
const BIG_MARKET_TEAMS = new Set(['nyg', 'nyj', 'lar', 'lac', 'chi', 'dal', 'phi', 'sf', 'ne', 'mia', 'was', 'atl']);

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Strictly removes any free agent whose ID or name matches any player currently on ANY of the 32 NFL rosters.
 */
export function deduplicateFreeAgents(freeAgents: Player[], allTeams: Team[]): Player[] {
  const rosteredIds = new Set<string>();
  const rosteredNames = new Set<string>();
  for (const team of allTeams) {
    for (const p of team.roster) {
      rosteredIds.add(p.id);
      rosteredNames.add(p.name.trim().toLowerCase());
    }
  }

  const seenNames = new Set<string>();
  const clean: Player[] = [];
  for (const fa of freeAgents) {
    const key = fa.name.trim().toLowerCase();
    if (rosteredIds.has(fa.id) || rosteredNames.has(key) || seenNames.has(key)) {
      continue;
    }
    seenNames.add(key);
    clean.push(fa);
  }
  return clean;
}

/**
 * Computes realistic NFL market contract expectations for a free agent based on OVR, age, and position.
 */
export function computeMarketExpectations(player: Player): {
  expectedYears: number;
  expectedSalary: number;
  expectedGuaranteedPct: number;
} {
  const posMultiplier: Partial<Record<Position, number>> = {
    QB: 1.55,
    EDGE: 1.28,
    WR: 1.25,
    OT: 1.22,
    CB: 1.18,
    DT: 1.12,
    TE: 0.96,
    LB: 0.95,
    FS: 0.95,
    SS: 0.92,
    OG: 0.95,
    C: 0.92,
    RB: 0.80,
    FB: 0.45,
    K: 0.42,
    P: 0.36,
  };

  const mult = posMultiplier[player.position] ?? 1.0;
  let baseSalary: number;
  if (player.overall >= 90) baseSalary = 23.0;
  else if (player.overall >= 87) baseSalary = 18.5;
  else if (player.overall >= 84) baseSalary = 14.2;
  else if (player.overall >= 81) baseSalary = 10.5;
  else if (player.overall >= 78) baseSalary = 7.2;
  else if (player.overall >= 75) baseSalary = 4.5;
  else if (player.overall >= 72) baseSalary = 2.6;
  else baseSalary = 1.4;

  // Age discount for 31+ veterans
  const ageFactor = player.age >= 34 ? 0.62 : player.age >= 32 ? 0.76 : player.age >= 30 ? 0.88 : 1.0;
  const expectedSalary = Math.max(
    1.0,
    Math.round(baseSalary * mult * ageFactor * 2) / 2 // round to nearest $0.5M
  );

  let expectedYears: number;
  if (player.age >= 33) expectedYears = 1;
  else if (player.age >= 30) expectedYears = 2;
  else if (player.overall >= 83) expectedYears = 4;
  else if (player.overall >= 77) expectedYears = 3;
  else expectedYears = 2;

  const expectedGuaranteedPct =
    player.overall >= 85 ? 65 : player.overall >= 80 ? 58 : player.overall >= 75 ? 50 : 40;

  return { expectedYears, expectedSalary, expectedGuaranteedPct };
}

/**
 * Deterministically assigns 3 Madden-style Free Agency Motivations to a player based on age, position, and OVR.
 */
export function assignPlayerMotivations(player: Player): PlayerMotivation[] {
  const seed = hashString(`${player.id}_${player.name}`);
  const picked: PlayerMotivation[] = [];

  const addUnique = (m: PlayerMotivation) => {
    if (!picked.includes(m) && picked.length < 3) picked.push(m);
  };

  // Primary motivation driven by career stage
  if (player.age >= 31 && player.overall >= 78) {
    addUnique('Super Bowl Contender');
  } else if (player.age <= 26 && player.overall >= 81) {
    addUnique('Top Dollar');
  } else if (player.age <= 26 && player.overall < 80) {
    addUnique('Starter Role');
  } else if (seed % 3 === 0) {
    addUnique('Top Dollar');
  } else if (seed % 3 === 1) {
    addUnique('Super Bowl Contender');
  } else {
    addUnique('Scheme Fit');
  }

  // Position-flavored secondary motivation
  if (['WR', 'TE'].includes(player.position) && seed % 2 === 0) {
    addUnique('QB Stability');
  } else if (seed % 4 === 0) {
    addUnique('No Income Tax');
  } else if (seed % 4 === 1) {
    addUnique('Big Market');
  } else if (seed % 4 === 2) {
    addUnique('Coach Prestige');
  } else {
    addUnique('Scheme Fit');
  }

  // Fill to 3 unique motivations
  const pool: PlayerMotivation[] = [
    'Scheme Fit',
    'Starter Role',
    'Coach Prestige',
    'Super Bowl Contender',
    'Top Dollar',
    'No Income Tax',
    'Warm Weather',
    'Big Market',
  ];
  for (let i = 0; i < pool.length && picked.length < 3; i++) {
    addUnique(pool[(seed + i * 3) % pool.length]);
  }

  return picked;
}

/**
 * Evaluates how well a specific NFL team matches each of a free agent's 3 Motivations.
 */
export function evaluateTeamMotivationFit(
  player: Player,
  motivations: PlayerMotivation[],
  team: Team,
  coach?: CoachProfile
): { interestScore: number; matches: MotivationMatch[] } {
  const matches: MotivationMatch[] = motivations.map((m) => {
    switch (m) {
      case 'Super Bowl Contender': {
        const winPct = getWinPct(team.record);
        const played = team.record.wins + team.record.losses + team.record.ties;
        const effectiveStrength = played >= 6 ? winPct * 100 : (team.overallRating - 65) * 3.2;
        const score = Math.max(20, Math.min(98, Math.round(effectiveStrength * 0.65 + (team.overallRating - 60) * 1.15)));
        return {
          motivation: m,
          score,
          status: score >= 74 ? 'strong' : score >= 50 ? 'neutral' : 'weak',
          reason:
            score >= 74
              ? `${team.abbreviation} (${team.overallRating} OVR) is a legit title contender`
              : score >= 50
                ? `${team.abbreviation} is competitive but not yet a top contender`
                : `${team.abbreviation} is rebuilding`,
        };
      }
      case 'Top Dollar': {
        const score = team.capInfo.availableCap >= 30 ? 82 : team.capInfo.availableCap >= 15 ? 64 : 42;
        return {
          motivation: m,
          score,
          status: score >= 75 ? 'strong' : score >= 55 ? 'neutral' : 'weak',
          reason: `Values highest guaranteed money & AAV above all else`,
        };
      }
      case 'Scheme Fit': {
        const seed = hashString(`${player.id}_${team.id}_scheme`);
        const isHighFit = player.schemeFit === 'Scheme Fit' || seed % 10 < 6;
        const score = isHighFit ? 84 + (seed % 12) : 44 + (seed % 22);
        return {
          motivation: m,
          score,
          status: score >= 74 ? 'strong' : score >= 54 ? 'neutral' : 'weak',
          reason:
            score >= 74
              ? `Traits align cleanly with ${team.abbreviation}'s playbook`
              : `Mixed schematic fit in ${team.abbreviation}'s system`,
        };
      }
      case 'Starter Role': {
        const currentStarter = team.roster
          .filter((p) => p.position === player.position)
          .sort((a, b) => b.overall - a.overall)[0];
        const starterOvr = currentStarter?.overall ?? 68;
        const delta = player.overall - starterOvr;
        const score = delta >= 2 ? 95 : delta >= -1 ? 76 : delta >= -4 ? 52 : 28;
        return {
          motivation: m,
          score,
          status: score >= 75 ? 'strong' : score >= 50 ? 'neutral' : 'weak',
          reason:
            delta >= 2
              ? `Clear Day-1 starter over ${currentStarter?.name || 'current depth'} (${starterOvr} OVR)`
              : delta >= -1
                ? `Will compete immediately for starting snaps`
                : `Blocked behind ${currentStarter?.name} (${starterOvr} OVR)`,
        };
      }
      case 'No Income Tax': {
        const hasZeroTax = NO_INCOME_TAX_TEAMS.has(team.id);
        return {
          motivation: m,
          score: hasZeroTax ? 96 : 36,
          status: hasZeroTax ? 'strong' : 'weak',
          reason: hasZeroTax ? `${team.city} has 0% state income tax` : `State income tax reduces take-home pay`,
        };
      }
      case 'Warm Weather': {
        const isWarm = WARM_WEATHER_TEAMS.has(team.id);
        return {
          motivation: m,
          score: isWarm ? 92 : 42,
          status: isWarm ? 'strong' : 'weak',
          reason: isWarm ? `Warm-weather / dome home venue` : `Cold-weather outdoor home slate`,
        };
      }
      case 'Big Market': {
        const isBig = BIG_MARKET_TEAMS.has(team.id);
        return {
          motivation: m,
          score: isBig ? 92 : 48,
          status: isBig ? 'strong' : 'weak',
          reason: isBig ? `Major media market & endorsement upside` : `Smaller media market`,
        };
      }
      case 'Coach Prestige': {
        const rating = coach ? coach.skillRating : Math.min(92, Math.max(70, team.overallRating));
        const score = Math.max(35, Math.min(96, Math.round((rating - 55) * 2.2)));
        return {
          motivation: m,
          score,
          status: score >= 74 ? 'strong' : score >= 54 ? 'neutral' : 'weak',
          reason: coach
            ? `Coach ${coach.name} (Rating ${coach.skillRating}, Lvl ${coach.level})`
            : `${team.abbreviation} coaching reputation`,
        };
      }
      case 'QB Stability': {
        const qb1 = team.roster
          .filter((p) => p.position === 'QB')
          .sort((a, b) => b.overall - a.overall)[0];
        const qbOvr = qb1?.overall ?? 72;
        const score = qbOvr >= 88 ? 96 : qbOvr >= 83 ? 84 : qbOvr >= 78 ? 65 : 38;
        return {
          motivation: m,
          score,
          status: score >= 75 ? 'strong' : score >= 55 ? 'neutral' : 'weak',
          reason: qb1 ? `Paired with QB ${qb1.name} (${qb1.overall} OVR)` : `Uncertain QB room`,
        };
      }
    }
  });

  // Weight motivations: #1 (45%), #2 (32%), #3 (23%)
  const interestScore = Math.round(
    matches[0].score * 0.45 + matches[1].score * 0.32 + matches[2].score * 0.23
  );
  return { interestScore, matches };
}

/**
 * Madden-style Offer Evaluation Score:
 * Combines Salary vs Market, Guaranteed % (Signing Bonus), Years Fit, and Team Motivation Interest.
 */
export function calculateOfferEvaluationPoints(params: {
  entry: FreeAgentMarketEntry;
  years: number;
  salaryPerYear: number;
  guaranteedPct: number;
  interestScore: number;
  hasCapStrategistPerk?: boolean;
}): number {
  const { entry, years, salaryPerYear, guaranteedPct, interestScore, hasCapStrategistPerk } = params;
  const isMoneyFirst = entry.motivations.includes('Top Dollar');

  const salaryRatio = salaryPerYear / Math.max(0.8, entry.expectedSalary);
  const salaryPts = salaryRatio * (isMoneyFirst ? 66 : 54);

  // Signing Bonus / Guaranteed % bonus (Madden loves high signing bonus)
  const gtdDelta = (guaranteedPct - entry.expectedGuaranteedPct) / 10; // e.g., +20% -> +2.0
  const gtdPts = 14 + gtdDelta * (isMoneyFirst ? 4.2 : 3.2);

  // Contract length fit
  const yearsDiff = Math.abs(years - entry.expectedYears);
  const lengthPts = Math.max(2, 10 - yearsDiff * 3.5);

  // Team Motivation / Interest contribution (0..32 pts)
  const motivationWeight = isMoneyFirst ? 0.24 : 0.34;
  const motivationPts = interestScore * motivationWeight;

  // Cap Strategist coach skill perk (+7% perceived offer attractiveness)
  const perkMult = hasCapStrategistPerk ? 1.07 : 1.0;

  return Math.max(10, Math.round((salaryPts + gtdPts + lengthPts + motivationPts) * perkMult));
}

/**
 * Builds the Off-Season Free Agency market cleanly with ZERO duplicates against all 32 active rosters:
 * 1. Includes all real unsigned Madden 27 free agents (deduplicated against all rosters).
 * 2. Simulates realistic AI team off-season contract expirations & cap-casualty departures (14–22 notable
 *    78–89 OVR NFL veterans + 20+ role players) and returns `departedByTeamId` so they are REMOVED from
 *    their previous AI teams' rosters (guaranteeing zero duplicates!).
 * 3. Seeds realistic Stage 1 competing AI bids based on real AI team needs & remaining cap space.
 */
export function buildOffseasonFreeAgencyClass(
  allTeams: Team[],
  userTeamId: string,
  existingFreeAgents: Player[],
  userWalkedPlayers: Player[] = []
): OffseasonFreeAgencyInit {
  const departedByTeamId: Record<string, string[]> = {};
  const aiTeamCapRemaining: Record<string, number> = {};
  const departingMarketPlayers: { player: Player; prevTeamId: string; prevTeamAbbr: string }[] = [];

  // Track names already committed to market or remaining on rosters
  const userTeam = allTeams.find((t) => t.id === userTeamId);
  const userRosterNames = new Set((userTeam?.roster || []).map((p) => p.name.trim().toLowerCase()));

  // Step 1: Realistic AI team departures (expiring contracts + cap-squeeze veteran releases)
  // Guaranteed: never take a team's franchise QB1 (85+ OVR under age 33) or leave a team empty at a position.
  const aiTeams = allTeams.filter((t) => t.id !== userTeamId);

  for (const team of aiTeams) {
    const departedIds: string[] = [];
    const posCounts: Record<string, number> = {};
    for (const p of team.roster) {
      posCounts[p.position] = (posCounts[p.position] || 0) + 1;
    }

    // Candidates:
    // A) Genuine expiring deals (yearsRemaining <= 1) that AI decides not to re-sign
    // B) Realistic veteran free agents (age >= 26, OVR 79–89, yearsRemaining <= 2, salary >= 5M) simulating
    //    real NFL off-season free agency churn so every offseason has star FAs like Madden!
    const starCandidates = team.roster
      .filter((p) => {
        if (userRosterNames.has(p.name.trim().toLowerCase())) return false;
        if (p.position === 'QB' && p.overall >= 85 && p.age <= 32) return false;
        if ((posCounts[p.position] || 0) <= 1) return false;
        return p.overall >= 79 && p.overall <= 89 && p.age >= 26 && p.contract.yearsRemaining <= 2;
      })
      .sort((a, b) => a.contract.yearsRemaining - b.contract.yearsRemaining || b.contract.salaryPerYear - a.contract.salaryPerYear);

    // Let ~55% of AI teams have 1 marquee veteran hit the open market (creates ~16–18 real 80–89 OVR headline FAs!)
    const teamSeed = hashString(`${team.id}_fa_wave_${team.record.wins}_${team.record.losses}`);
    if (starCandidates.length > 0 && teamSeed % 10 < 6) {
      const chosenStar = starCandidates[teamSeed % Math.min(3, starCandidates.length)];
      departedIds.push(chosenStar.id);
      posCounts[chosenStar.position] = Math.max(0, (posCounts[chosenStar.position] || 1) - 1);
      departingMarketPlayers.push({
        player: {
          ...chosenStar,
          contract: { ...chosenStar.contract, yearsRemaining: 0 },
        },
        prevTeamId: team.id,
        prevTeamAbbr: team.abbreviation,
      });
    }

    // Also let 1 expiring role player (72–78 OVR, yearsRemaining <= 1) walk per team
    const expiringRole = team.roster
      .filter((p) => {
        if (departedIds.includes(p.id)) return false;
        if (userRosterNames.has(p.name.trim().toLowerCase())) return false;
        if ((posCounts[p.position] || 0) <= 1) return false;
        return p.contract.yearsRemaining <= 1 && p.overall >= 72 && p.overall <= 78;
      })
      .sort((a, b) => b.overall - a.overall);

    if (expiringRole.length > 0) {
      const walk = expiringRole[0];
      departedIds.push(walk.id);
      departingMarketPlayers.push({
        player: {
          ...walk,
          contract: { ...walk.contract, yearsRemaining: 0 },
        },
        prevTeamId: team.id,
        prevTeamAbbr: team.abbreviation,
      });
    }

    if (departedIds.length > 0) {
      departedByTeamId[team.id] = departedIds;
    }

    // Compute AI team available cap after departures (give teams a healthy realistic offseason FA budget)
    const remainingRoster = team.roster.filter((p) => !departedIds.includes(p.id));
    const payroll = remainingRoster.reduce((s, p) => s + p.contract.salaryPerYear, 0);
    const rawCap = Math.max(8, Math.round((team.capInfo.salaryCap - payroll + 14) * 10) / 10);
    aiTeamCapRemaining[team.id] = rawCap;
  }

  // Build updated post-departure AI teams for strict deduplication & initial AI bidding
  const postDepartureTeams: Team[] = allTeams.map((t) => {
    const dep = departedByTeamId[t.id];
    if (!dep || dep.length === 0) return t;
    const depSet = new Set(dep);
    const nextRoster = t.roster.filter((p) => !depSet.has(p.id));
    return {
      ...t,
      roster: nextRoster,
      capInfo: {
        ...t.capInfo,
        availableCap: aiTeamCapRemaining[t.id] ?? t.capInfo.availableCap,
      },
    };
  });

  // Deduplicate existing unsigned pool against post-departure rosters
  const cleanUnsigned = deduplicateFreeAgents(existingFreeAgents, postDepartureTeams);

  // Merge user-walked players + AI departed players + top unsigned FAs (unique by lowercase name)
  const seenNames = new Set<string>();
  const rawMarket: { player: Player; prevTeamId?: string; prevTeamAbbr?: string }[] = [];

  for (const p of userWalkedPlayers) {
    const k = p.name.trim().toLowerCase();
    if (seenNames.has(k)) continue;
    seenNames.add(k);
    rawMarket.push({ player: p, prevTeamId: userTeamId, prevTeamAbbr: userTeam?.abbreviation });
  }

  for (const item of departingMarketPlayers) {
    const k = item.player.name.trim().toLowerCase();
    if (seenNames.has(k)) continue;
    seenNames.add(k);
    rawMarket.push(item);
  }

  // Add top 60 unsigned Madden 27 free agents so market has rich depth across all positions
  for (const fa of cleanUnsigned.slice(0, 60)) {
    const k = fa.name.trim().toLowerCase();
    if (seenNames.has(k)) continue;
    seenNames.add(k);
    rawMarket.push({ player: fa, prevTeamAbbr: 'FA' });
  }

  // Convert into FreeAgentMarketEntry items
  const market: FreeAgentMarketEntry[] = rawMarket
    .map(({ player, prevTeamId, prevTeamAbbr }) => {
      const expectations = computeMarketExpectations(player);
      const motivations = assignPlayerMotivations(player);
      return {
        player,
        previousTeamId: prevTeamId,
        previousTeamAbbr: prevTeamAbbr || 'FA',
        motivations,
        expectedYears: expectations.expectedYears,
        expectedSalary: expectations.expectedSalary,
        expectedGuaranteedPct: expectations.expectedGuaranteedPct,
        offers: [],
      };
    })
    .sort((a, b) => b.player.overall - a.player.overall || b.expectedSalary - a.expectedSalary);

  // Seed Stage 1 AI initial bids on the top ~32 players so competition feels alive immediately!
  const seededMarket = seedAiCompetitiveOffers(
    market,
    postDepartureTeams,
    userTeamId,
    aiTeamCapRemaining,
    1
  );

  return {
    market: seededMarket,
    departedByTeamId,
    aiTeamCapRemaining,
  };
}

/**
 * Generates or escalates AI team bids for a given Free Agency wave (Stage 1, 2, or 3).
 * Respects AI cap space, positional need, and motivation fit so bidding wars feel authentic!
 */
export function seedAiCompetitiveOffers(
  market: FreeAgentMarketEntry[],
  allTeams: Team[],
  userTeamId: string,
  aiCapRemaining: Record<string, number>,
  stage: 1 | 2 | 3
): FreeAgentMarketEntry[] {
  const aiTeams = allTeams.filter((t) => t.id !== userTeamId);
  const teamNeedsMap = new Map<string, Set<Position>>();
  for (const t of aiTeams) {
    teamNeedsMap.set(t.id, new Set(getTeamPositionNeeds(t, 5).map((n) => n.position)));
  }

  // Track how much cap each AI team has already committed to active offers
  const aiCommittedCap: Record<string, number> = {};
  for (const entry of market) {
    if (entry.signedByTeamId) continue;
    for (const off of entry.offers) {
      if (!off.isUser && off.status === 'active') {
        aiCommittedCap[off.teamId] = (aiCommittedCap[off.teamId] || 0) + off.salaryPerYear;
      }
    }
  }

  return market.map((entry) => {
    if (entry.signedByTeamId) return entry;

    const existingOffers = [...entry.offers];
    const hasUserOffer = existingOffers.some((o) => o.isUser && o.status === 'active');
    const activeAiOffers = existingOffers.filter((o) => !o.isUser && o.status === 'active');
    const biddingTeamIds = new Set(existingOffers.map((o) => o.teamId));

    // How many AI bidders should contest this player?
    // Elite 83+ OVR FAs attract 2–3 bidders; solid 78–82 attract 1–2 bidders; depth 73–77 attract 0–1 (or 1–2 if user bids!).
    const targetAiBidders =
      entry.player.overall >= 84
        ? 3
        : entry.player.overall >= 80
          ? 2
          : entry.player.overall >= 76 || hasUserOffer
            ? hasUserOffer ? 2 : 1
            : 0;

    // 1) In Stage 2/3, existing AI bidders may COUNTER/ESCALATE if they are losing to the user or another AI team!
    const updatedOffers = existingOffers.map((off) => {
      if (off.isUser || off.status !== 'active' || stage === 1) return off;
      const topPoints = Math.max(...existingOffers.filter((o) => o.status === 'active').map((o) => o.evaluationPoints));
      const isTrailing = off.evaluationPoints < topPoints;
      if (!isTrailing) return off;

      const team = aiTeams.find((t) => t.id === off.teamId);
      if (!team) return off;
      const availCap = (aiCapRemaining[team.id] ?? 18) - (aiCommittedCap[team.id] || 0);
      const isBigNeed = teamNeedsMap.get(team.id)?.has(entry.player.position);
      const bump = isBigNeed ? Math.max(0.5, Math.round(entry.expectedSalary * 0.1 * 2) / 2) : 0.5;

      // Only escalate if within 130% of market value and team has cap room
      const nextSalary = Math.round((off.salaryPerYear + bump) * 2) / 2;
      if (nextSalary <= entry.expectedSalary * 1.28 && availCap >= bump) {
        const nextGtd = Math.min(80, off.guaranteedPct + 5);
        aiCommittedCap[team.id] = (aiCommittedCap[team.id] || 0) + bump;
        const evalPts = calculateOfferEvaluationPoints({
          entry,
          years: off.years,
          salaryPerYear: nextSalary,
          guaranteedPct: nextGtd,
          interestScore: off.interestScore,
        });
        return {
          ...off,
          salaryPerYear: nextSalary,
          guaranteedPct: nextGtd,
          totalValue: Math.round(nextSalary * off.years * 10) / 10,
          guaranteedMoney: Math.round(nextSalary * off.years * (nextGtd / 100) * 10) / 10,
          evaluationPoints: evalPts,
        };
      }
      return off;
    });

    // 2) Add new AI bidders up to targetAiBidders
    if (activeAiOffers.length < targetAiBidders) {
      const scoredTeams = aiTeams
        .filter((t) => !biddingTeamIds.has(t.id) && t.id !== entry.previousTeamId)
        .map((t) => {
          const availCap = (aiCapRemaining[t.id] ?? 18) - (aiCommittedCap[t.id] || 0);
          if (availCap < entry.expectedSalary * 0.92) return null;
          const needs = teamNeedsMap.get(t.id);
          const needBoost = needs?.has(entry.player.position) ? 24 : 0;
          const { interestScore } = evaluateTeamMotivationFit(entry.player, entry.motivations, t);
          const jitter = (hashString(`${entry.player.id}_${t.id}_s${stage}`) % 18) - 9;
          return { team: t, interestScore, score: interestScore + needBoost + jitter };
        })
        .filter((x): x is { team: Team; interestScore: number; score: number } => x !== null)
        .sort((a, b) => b.score - a.score);

      const toAdd = targetAiBidders - activeAiOffers.length;
      for (let i = 0; i < Math.min(toAdd, scoredTeams.length); i++) {
        const { team, interestScore } = scoredTeams[i];
        const bidSeed = hashString(`${entry.player.id}_${team.id}_bid_${stage}`);
        // Competitive bid around 94%–112% of expected salary
        const salaryMult = 0.94 + ((bidSeed % 19) * 0.01);
        const salaryPerYear = Math.max(
          1.0,
          Math.round(entry.expectedSalary * salaryMult * 2) / 2
        );
        const years = Math.max(1, Math.min(5, entry.expectedYears + ((bidSeed % 3) - 1)));
        const guaranteedPct = Math.max(
          35,
          Math.min(78, entry.expectedGuaranteedPct + ((bidSeed % 15) - 6))
        );
        const evaluationPoints = calculateOfferEvaluationPoints({
          entry,
          years,
          salaryPerYear,
          guaranteedPct,
          interestScore,
        });

        aiCommittedCap[team.id] = (aiCommittedCap[team.id] || 0) + salaryPerYear;
        updatedOffers.push({
          id: `offer_${entry.player.id}_${team.id}_s${stage}`,
          playerId: entry.player.id,
          teamId: team.id,
          teamName: team.name,
          teamAbbr: team.abbreviation,
          isUser: false,
          years,
          salaryPerYear,
          guaranteedPct,
          totalValue: Math.round(salaryPerYear * years * 10) / 10,
          guaranteedMoney: Math.round(salaryPerYear * years * (guaranteedPct / 100) * 10) / 10,
          evaluationPoints,
          interestScore,
          status: 'active',
        });
      }
    }

    updatedOffers.sort((a, b) => b.evaluationPoints - a.evaluationPoints);
    return { ...entry, offers: updatedOffers };
  });
}

/**
 * Resolves a Free Agency Evaluation Stage (1, 2, or 3):
 * - Stage 1 & 2: Blowout top offers sign immediately; tight bidding wars advance with AI counter-bids & Outbid alerts!
 * - Stage 3 (Signing Day): All players with at least one active offer sign with the highest-scoring bidder!
 */
export function resolveFreeAgencyStage(params: {
  stage: 1 | 2 | 3;
  market: FreeAgentMarketEntry[];
  allTeams: Team[];
  userTeamId: string;
  aiCapRemaining: Record<string, number>;
}): {
  updatedMarket: FreeAgentMarketEntry[];
  updatedAiCap: Record<string, number>;
  events: FreeAgencyWaveEvent[];
  newlySignedUserPlayers: Player[];
  newlySignedAiByTeam: Record<string, Player[]>;
} {
  const { stage, market, allTeams, userTeamId } = params;
  const updatedAiCap = { ...params.aiCapRemaining };
  const events: FreeAgencyWaveEvent[] = [];
  const newlySignedUserPlayers: Player[] = [];
  const newlySignedAiByTeam: Record<string, Player[]> = {};

  // First, in Stage 1 or 2, let AI respond/counter to user bids before evaluating signings
  const contestedMarket =
    stage < 3
      ? seedAiCompetitiveOffers(market, allTeams, userTeamId, updatedAiCap, (stage + 1) as 2 | 3)
      : market;

  const updatedMarket = contestedMarket.map((entry) => {
    if (entry.signedByTeamId) return entry;

    const activeOffers = entry.offers
      .filter((o) => o.status === 'active')
      .sort((a, b) => b.evaluationPoints - a.evaluationPoints);

    if (activeOffers.length === 0) return entry;

    const leader = activeOffers[0];
    const runnerUp = activeOffers[1];
    const leadMargin = runnerUp ? leader.evaluationPoints - runnerUp.evaluationPoints : 20;
    const userOffer = activeOffers.find((o) => o.isUser);

    // Decision logic (Madden-authentic):
    // - Stage 1: Only signs immediately if blown away (evalPts >= 104 AND clear lead >= 10) OR no competition & >= 92 pts
    // - Stage 2: Signs if evalPts >= 92 AND lead >= 6, OR (no user offer && stage 2 && evalPts >= 86)
    // - Stage 3: Final Decision Day — EVERY player with an active offer signs with their #1 offer!
    const shouldSignNow =
      stage === 3 ||
      (stage === 1 && leader.evaluationPoints >= 104 && leadMargin >= 10) ||
      (stage === 2 &&
        ((leader.evaluationPoints >= 92 && leadMargin >= 6) ||
          (!userOffer && leader.evaluationPoints >= 86)));

    if (shouldSignNow) {
      const signedPlayer: Player = {
        ...entry.player,
        depthChartOrder: entry.player.overall >= 80 ? 1 : 2,
        morale: 95,
        stamina: 94,
        contract: {
          salaryPerYear: leader.salaryPerYear,
          yearsRemaining: leader.years,
          guaranteed: leader.guaranteedMoney,
          totalValue: leader.totalValue,
        },
      };

      const resolvedOffers = entry.offers.map((o) => ({
        ...o,
        status: (o.id === leader.id ? 'accepted' : 'rejected') as FreeAgentOffer['status'],
      }));

      if (leader.isUser) {
        newlySignedUserPlayers.push(signedPlayer);
        events.push({
          type: 'user_signed',
          playerId: entry.player.id,
          playerName: entry.player.name,
          position: entry.player.position,
          overall: entry.player.overall,
          teamAbbr: leader.teamAbbr,
          teamName: leader.teamName,
          message: `ACCEPTED! ${entry.player.name} (${entry.player.position}, ${entry.player.overall} OVR) signed for ${leader.years} yrs / $${leader.totalValue.toFixed(1)}M (${leader.guaranteedPct}% gtd)!`,
        });
      } else {
        if (!newlySignedAiByTeam[leader.teamId]) newlySignedAiByTeam[leader.teamId] = [];
        newlySignedAiByTeam[leader.teamId].push(signedPlayer);
        updatedAiCap[leader.teamId] = Math.max(
          0,
          Math.round(((updatedAiCap[leader.teamId] ?? 15) - leader.salaryPerYear) * 10) / 10
        );

        if (userOffer) {
          events.push({
            type: 'user_lost',
            playerId: entry.player.id,
            playerName: entry.player.name,
            position: entry.player.position,
            overall: entry.player.overall,
            teamAbbr: leader.teamAbbr,
            teamName: leader.teamName,
            message: `SIGNED ELSEWHERE: ${entry.player.name} chose ${leader.teamName} (${leader.years} yrs, $${leader.salaryPerYear.toFixed(1)}M/yr, ${leader.guaranteedPct}% gtd) over your offer.`,
          });
        } else if (entry.player.overall >= 80) {
          events.push({
            type: 'ai_signed',
            playerId: entry.player.id,
            playerName: entry.player.name,
            position: entry.player.position,
            overall: entry.player.overall,
            teamAbbr: leader.teamAbbr,
            teamName: leader.teamName,
            message: `${leader.teamName} signed ${entry.player.name} (${entry.player.position}, ${entry.player.overall} OVR) — ${leader.years} yrs / $${leader.totalValue.toFixed(1)}M.`,
          });
        }
      }

      return {
        ...entry,
        offers: resolvedOffers,
        signedByTeamId: leader.teamId,
        signedByTeamAbbr: leader.teamAbbr,
        signedContract: {
          years: leader.years,
          salaryPerYear: leader.salaryPerYear,
          guaranteedPct: leader.guaranteedPct,
          totalValue: leader.totalValue,
        },
        signedInStage: stage,
      };
    }

    // Player did NOT sign yet — if user has an active offer and is NOT #1, emit a clear OUTBID alert!
    if (userOffer && leader.id !== userOffer.id) {
      events.push({
        type: 'user_outbid',
        playerId: entry.player.id,
        playerName: entry.player.name,
        position: entry.player.position,
        overall: entry.player.overall,
        teamAbbr: leader.teamAbbr,
        teamName: leader.teamName,
        message: `OUTBID! ${leader.teamName} leads for ${entry.player.name} (${leader.evaluationPoints} pts vs your ${userOffer.evaluationPoints} pts) — raise your salary or guaranteed % in Stage ${stage + 1}!`,
      });
    }

    return entry;
  });

  return {
    updatedMarket,
    updatedAiCap,
    events,
    newlySignedUserPlayers,
    newlySignedAiByTeam,
  };
}

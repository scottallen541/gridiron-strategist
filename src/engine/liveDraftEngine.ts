import { DraftPick, DraftProspect } from '../types/draft';
import { DevTrait, Player, PlayerAttributes, Position } from '../types/player';
import { Team, getWinPct } from '../types/team';
import { calculateXpToNextUpgrade, deriveDevTrait } from './progressionEngine';
import { getTeamPositionNeeds } from './tradeEngine';

export interface LiveDraftSlot {
  overallPick: number; // 1..224
  round: number; // 1..7
  pickInRound: number; // 1..32
  pickId: string;
  originalTeamId: string;
  currentTeamId: string;
  isCompleted: boolean;
  draftedProspectId?: string;
  draftedPlayerName?: string;
  draftedPosition?: Position;
  draftedCollege?: string;
  draftedOverall?: number;
  draftedDevTrait?: DevTrait;
  valueGrade?: 'STEAL!' | 'GREAT VALUE' | 'SOLID PICK' | 'SLIGHT REACH' | 'REACH';
}

export interface DraftTradeDownOffer {
  id: string;
  offeringTeamId: string;
  offeringTeamName: string;
  offeringTeamAbbr: string;
  offeredPicks: { round: number; overallPick: number; pickId: string }[];
  headline: string;
}

const LATE_FIRST_NAMES = [
  'Marcus', 'Devon', 'Trey', 'Caleb', 'Isaiah', 'Malik', 'Jalen', 'Darius', 'Jordan', 'Tanner',
  'Braden', 'Tyrese', 'Kobe', 'Kaden', 'Chase', 'Bryce', 'Nolan', 'Cole', 'Grant', 'Eli',
  'Xavier', 'Micah', 'Landon', 'Gavin', 'Trevor', 'Miles', 'Quentin', 'Kendall', 'Devin', 'Rashad',
  'Cam', 'Wyatt', 'Garrett', 'Carson', 'Braxton', 'Dillon', 'Corey', 'Terrell', 'Andre', 'Dominic',
  'Samson', 'Tyson', 'Aiden', 'Coby', 'Keegan', 'Zay', 'Jaxon', 'Brodie', 'Rylan', 'Toby',
];

const LATE_LAST_NAMES = [
  'Holloway', 'McAllister', 'Booker', 'Vance', 'Merriweather', 'Thornton', 'Caldwell', 'Pritchett',
  'Gaines', 'Shepard', 'Lowe', 'Harrell', 'Sutton', 'Frazier', 'Whitaker', 'Benson', 'Ramsey',
  'Keller', 'Vaughn', 'McKinney', 'Boone', 'Strickland', 'Pruitt', 'Hensley', 'Massey', 'Cobb',
  'Maddox', 'Dalton', 'Byrd', 'Graves', 'Horton', 'Norris', 'Barton', 'Gentry', 'Wilkins', 'Maynard',
  'Stanton', 'Goodwin', 'Langley', 'Hargrove', 'Prescott', 'Donovan', 'Riddle', 'Wiggins', 'Sellers',
  'Chambers', 'Hardin', 'Morrow', 'Browning', 'Finley',
];

const LATE_COLLEGES = [
  'Iowa', 'Wisconsin', 'Michigan State', 'Oklahoma State', 'Utah', 'TCU', 'Baylor', 'Kansas State',
  'Boise State', 'Cincinnati', 'Louisville', 'NC State', 'Virginia Tech', 'Pittsburgh', 'Maryland',
  'Minnesota', 'Illinois', 'Indiana', 'Nebraska', 'Arkansas', 'Mississippi State', 'Kentucky',
  'Missouri', 'South Carolina', 'Arizona State', 'Arizona', 'Oregon State', 'Washington State',
  'Fresno State', 'Tulane', 'SMU', 'Memphis', 'Appalachian State', 'North Dakota State', 'Toledo',
];

const DAY3_POSITIONS: Position[] = [
  'WR', 'CB', 'EDGE', 'OT', 'OG', 'LB', 'DT', 'RB', 'TE', 'FS', 'SS', 'QB', 'C', 'FB', 'K', 'P',
];

function seededHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function buildDay3Attributes(pos: Position, ovr: number, seed: number): PlayerAttributes {
  const jitter = (offset: number, span = 7) => ((seed >> offset) % (span * 2 + 1)) - span;
  const base: PlayerAttributes = {
    speed: clamp(ovr + jitter(1, 5), 55, 95),
    strength: clamp(ovr + jitter(2, 5), 52, 93),
    agility: clamp(ovr + jitter(3, 5), 55, 94),
    awareness: clamp(ovr - 2 + jitter(4, 5), 52, 86),
    throwPower: 42,
    throwAccuracy: 40,
    carrying: 58,
    breakTackle: 52,
    catching: 52,
    routeRunning: 48,
    passBlock: 45,
    runBlock: 45,
    tackle: 48,
    hitPower: 48,
    blockShedding: 45,
    passRush: 42,
    manCoverage: 40,
    zoneCoverage: 42,
    kickPower: 30,
    kickAccuracy: 30,
  };

  switch (pos) {
    case 'QB':
      base.throwPower = clamp(ovr + 8 + jitter(5, 4), 76, 94);
      base.throwAccuracy = clamp(ovr + 4 + jitter(6, 4), 68, 86);
      base.speed = clamp(75 + (seed % 14), 70, 89);
      base.carrying = clamp(62 + (seed % 12), 55, 76);
      base.breakTackle = clamp(60 + (seed % 14), 55, 78);
      break;
    case 'RB':
      base.speed = clamp(84 + (seed % 10), 82, 94);
      base.agility = clamp(ovr + 8 + jitter(5, 4), 74, 91);
      base.breakTackle = clamp(ovr + 5 + jitter(6, 4), 68, 86);
      base.carrying = clamp(ovr + 6 + jitter(7, 4), 70, 88);
      base.catching = clamp(64 + (seed % 14), 58, 80);
      base.routeRunning = clamp(60 + (seed % 14), 55, 76);
      base.passBlock = clamp(56 + (seed % 14), 50, 74);
      break;
    case 'FB':
      base.speed = clamp(76 + (seed % 8), 72, 85);
      base.strength = clamp(76 + (seed % 10), 72, 88);
      base.runBlock = clamp(ovr + 4 + jitter(5, 4), 62, 80);
      base.passBlock = clamp(ovr + 2 + jitter(6, 4), 60, 78);
      base.breakTackle = clamp(66 + (seed % 12), 60, 78);
      base.catching = clamp(64 + (seed % 12), 58, 78);
      base.carrying = clamp(72 + (seed % 10), 66, 84);
      break;
    case 'WR':
      base.speed = clamp(85 + (seed % 10), 83, 95);
      base.routeRunning = clamp(ovr + 5 + jitter(5, 4), 66, 85);
      base.catching = clamp(ovr + 6 + jitter(6, 4), 68, 86);
      base.agility = clamp(ovr + 8 + jitter(7, 4), 74, 92);
      base.breakTackle = clamp(64 + (seed % 14), 58, 80);
      break;
    case 'TE':
      base.speed = clamp(79 + (seed % 9), 75, 88);
      base.strength = clamp(74 + (seed % 10), 68, 85);
      base.catching = clamp(ovr + 5 + jitter(5, 4), 66, 84);
      base.routeRunning = clamp(ovr + 2 + jitter(6, 4), 62, 80);
      base.runBlock = clamp(ovr + 3 + jitter(7, 5), 60, 82);
      base.passBlock = clamp(ovr + 1 + jitter(8, 5), 58, 78);
      break;
    case 'OT':
    case 'OG':
    case 'C':
      base.speed = clamp(64 + (seed % 10), 58, 75);
      base.strength = clamp(ovr + 10 + jitter(5, 4), 76, 93);
      base.passBlock = clamp(ovr + 4 + jitter(6, 4), 64, 84);
      base.runBlock = clamp(ovr + 4 + jitter(7, 4), 64, 84);
      break;
    case 'EDGE':
      base.speed = clamp(81 + (seed % 9), 78, 90);
      base.strength = clamp(76 + (seed % 10), 72, 88);
      base.passRush = clamp(ovr + 5 + jitter(5, 4), 66, 85);
      base.blockShedding = clamp(ovr + 3 + jitter(6, 4), 64, 82);
      base.tackle = clamp(ovr + 3 + jitter(7, 4), 64, 82);
      base.hitPower = clamp(72 + (seed % 12), 66, 86);
      break;
    case 'DT':
      base.speed = clamp(69 + (seed % 9), 64, 79);
      base.strength = clamp(ovr + 11 + jitter(5, 4), 78, 94);
      base.blockShedding = clamp(ovr + 5 + jitter(6, 4), 66, 85);
      base.passRush = clamp(ovr + 2 + jitter(7, 5), 60, 82);
      base.tackle = clamp(ovr + 3 + jitter(8, 4), 64, 82);
      break;
    case 'LB':
      base.speed = clamp(82 + (seed % 8), 79, 90);
      base.tackle = clamp(ovr + 6 + jitter(5, 4), 68, 86);
      base.hitPower = clamp(ovr + 5 + jitter(6, 4), 66, 86);
      base.blockShedding = clamp(ovr + 3 + jitter(7, 4), 64, 82);
      base.zoneCoverage = clamp(ovr + 1 + jitter(8, 5), 60, 80);
      base.manCoverage = clamp(60 + (seed % 14), 54, 75);
      break;
    case 'CB':
      base.speed = clamp(87 + (seed % 8), 85, 95);
      base.agility = clamp(ovr + 8 + jitter(5, 4), 75, 92);
      base.manCoverage = clamp(ovr + 5 + jitter(6, 4), 66, 85);
      base.zoneCoverage = clamp(ovr + 5 + jitter(7, 4), 66, 85);
      base.tackle = clamp(60 + (seed % 14), 54, 76);
      break;
    case 'FS':
    case 'SS':
      base.speed = clamp(84 + (seed % 8), 82, 92);
      base.zoneCoverage = clamp(ovr + 5 + jitter(5, 4), 66, 85);
      base.manCoverage = clamp(ovr + 1 + jitter(6, 5), 60, 80);
      base.tackle = clamp(ovr + 4 + jitter(7, 4), 64, 84);
      base.hitPower = clamp(ovr + 5 + jitter(8, 4), 64, 86);
      break;
    case 'K':
    case 'P':
      base.speed = clamp(66 + (seed % 10), 60, 76);
      base.kickPower = clamp(83 + (seed % 12), 80, 96);
      base.kickAccuracy = clamp(74 + (seed % 12), 70, 88);
      break;
  }

  return base;
}

/**
 * Ensures the live draft pool has at least 240 unique prospects for a full 7-round (224-pick) NFL Draft,
 * keeping all 50 real big-board prospects at the top and generating realistic Day 2/3 depth beneath them.
 */
export function expandDraftPoolForSevenRounds(
  baseProspects: DraftProspect[],
  draftYear: number,
  allTeams: Team[]
): DraftProspect[] {
  const usedNames = new Set<string>([
    ...allTeams.flatMap(t => t.roster.map(p => p.name.toLowerCase())),
    ...baseProspects.map(p => p.name.toLowerCase()),
  ]);

  const result: DraftProspect[] = [...baseProspects];
  const targetCount = 240;
  let counter = 0;

  while (result.length < targetCount) {
    counter++;
    const rank = result.length + 1;
    const seed = seededHash(`day3_${draftYear}_${rank}_${counter}`);
    const fn = LATE_FIRST_NAMES[seed % LATE_FIRST_NAMES.length];
    const ln = LATE_LAST_NAMES[(seed >> 4) % LATE_LAST_NAMES.length];
    const fullName = `${fn} ${ln}`;
    if (usedNames.has(fullName.toLowerCase())) continue;
    usedNames.add(fullName.toLowerCase());

    const pos = DAY3_POSITIONS[(rank + (seed % 5)) % DAY3_POSITIONS.length];
    const round = Math.min(7, Math.ceil(rank / 32));
    // Realistic Day 2 / Day 3 talent distribution with occasional hidden gems!
    const isSleeper = seed % 13 === 0;
    const baseOvr =
      round === 2 ? 73 - (seed % 3)
      : round === 3 ? 71 - (seed % 4)
      : round === 4 ? 69 - (seed % 4)
      : round === 5 ? 67 - (seed % 4)
      : round === 6 ? 65 - (seed % 4)
      : 63 - (seed % 4);
    const overall = clamp(baseOvr + (isSleeper ? 5 : 0), 59, 77);
    const potential = clamp(overall + 4 + (seed % 8) + (isSleeper ? 5 : 0), overall + 2, 90);
    const attrs = buildDay3Attributes(pos, overall, seed);
    const college = LATE_COLLEGES[(seed >> 3) % LATE_COLLEGES.length];

    const heightByPos: Record<Position, string> = {
      QB: `6'3"`, RB: `5'11"`, FB: `6'1"`, WR: `6'1"`, TE: `6'5"`, OT: `6'6"`, OG: `6'4"`, C: `6'3"`,
      EDGE: `6'4"`, DT: `6'3"`, LB: `6'2"`, CB: `6'0"`, FS: `6'1"`, SS: `6'1"`, K: `6'0"`, P: `6'2"`,
    };
    const weightByPos: Record<Position, number> = {
      QB: 218, RB: 210, FB: 244, WR: 198, TE: 248, OT: 314, OG: 316, C: 304,
      EDGE: 254, DT: 306, LB: 234, CB: 194, FS: 204, SS: 210, K: 196, P: 212,
    };
    const forty = Math.max(4.32, Math.min(5.28, +(5.45 - attrs.speed * 0.0112).toFixed(2)));
    const grade: DraftProspect['scoutedOverallGrade'] =
      overall >= 74 ? 'B+' : overall >= 69 ? 'B' : overall >= 63 ? 'C' : 'D';

    result.push({
      id: `draft_${draftYear}_d3_${rank}`,
      draftYear,
      bigBoardRank: rank,
      name: fullName,
      position: pos,
      college,
      age: 21 + (seed % 3),
      height: heightByPos[pos],
      weight: weightByPos[pos] + ((seed % 11) - 5),
      overall,
      potential,
      baseOverall: overall,
      basePotential: potential,
      projectedRound: round,
      projectedPickRange: `Round ${round}`,
      scoutedTier: 0,
      scoutedOverallGrade: grade,
      sourceTag: `Day ${round <= 3 ? 2 : 3} Prospect`,
      combine: {
        fortyYardDash: forty,
        benchPressReps: clamp(12 + Math.round((attrs.strength - 60) * 0.55), 10, 36),
        verticalJumpInches: clamp(28 + Math.round((attrs.agility - 65) * 0.45), 26, 42),
        broadJumpInches: clamp(104 + Math.round((attrs.speed - 65) * 0.8), 96, 132),
        threeConeDrillSeconds: +(7.65 - (attrs.agility - 60) * 0.024).toFixed(2),
        twentyYardShuttleSeconds: +(4.68 - (attrs.agility - 60) * 0.017).toFixed(2),
      },
      attributes: attrs,
      baseAttributes: { ...attrs },
      strengths: isSleeper
        ? ['High-upside developmental traits', 'Flashes starter-caliber athleticism on tape']
        : ['Reliable collegiate production', 'Scheme-versatile depth contributor'],
      weaknesses: ['Needs NFL technical refinement', 'Consistency against top-tier competition'],
      collegeStatsSummary: `${college} multi-year starter (${pos})`,
    });
  }

  return result;
}

/**
 * Builds the official 7-round (224-pick) NFL Draft Order using reverse final standings
 * (worst record picks #1; Super Bowl runner-up #31; Super Bowl champion #32) while
 * honoring all traded picks from `allPicks`.
 */
export function buildLiveDraftOrder(
  allTeams: Team[],
  allPicks: DraftPick[],
  draftYear: number,
  championTeamId?: string,
  runnerUpTeamId?: string
): LiveDraftSlot[] {
  // Reverse standings order (worst team picks #1, Super Bowl winner picks #32)
  const orderedTeams = [...allTeams].sort((a, b) => {
    if (championTeamId) {
      if (a.id === championTeamId) return 1;
      if (b.id === championTeamId) return -1;
    }
    if (runnerUpTeamId) {
      if (a.id === runnerUpTeamId) return 1;
      if (b.id === runnerUpTeamId) return -1;
    }
    const pctDiff = getWinPct(a.record) - getWinPct(b.record);
    if (Math.abs(pctDiff) > 0.0001) return pctDiff;
    if (a.record.wins !== b.record.wins) return a.record.wins - b.record.wins;
    return (a.record.pointsFor - a.record.pointsAgainst) - (b.record.pointsFor - b.record.pointsAgainst);
  });

  // Lookup owned picks by (round, originalTeamId) for the active draft year
  const pickOwnerMap = new Map<string, DraftPick>();
  for (const pk of allPicks) {
    if (pk.year === draftYear) {
      pickOwnerMap.set(`${pk.round}_${pk.originalTeamId}`, pk);
    }
  }

  const slots: LiveDraftSlot[] = [];
  let overallPick = 1;

  for (let round = 1; round <= 7; round++) {
    orderedTeams.forEach((team, idx) => {
      const existing = pickOwnerMap.get(`${round}_${team.id}`);
      slots.push({
        overallPick,
        round,
        pickInRound: idx + 1,
        pickId: existing?.id || `pick_${draftYear}_r${round}_${team.id}`,
        originalTeamId: team.id,
        currentTeamId: existing?.currentTeamId || team.id,
        isCompleted: false,
      });
      overallPick++;
    });
  }

  return slots;
}

/**
 * Evaluates a drafted prospect's value grade relative to where they were selected.
 */
export function gradeDraftPick(
  prospect: DraftProspect,
  overallPick: number
): LiveDraftSlot['valueGrade'] {
  const rankDelta = overallPick - prospect.bigBoardRank; // positive = drafted LATER than rank (steal!)
  if (rankDelta >= 18 || (overallPick > 45 && prospect.overall >= 76)) return 'STEAL!';
  if (rankDelta >= 6 || prospect.overall >= 80) return 'GREAT VALUE';
  if (rankDelta >= -10) return 'SOLID PICK';
  if (rankDelta >= -22) return 'SLIGHT REACH';
  return 'REACH';
}

/**
 * Converts a drafted prospect into a full NFL Player on an authentic 4-year rookie scale contract.
 */
export function convertProspectToRookiePlayer(
  prospect: DraftProspect,
  round: number,
  overallPick: number
): Player {
  const heightMatch = prospect.height?.match(/(\d+)'(\d+)/);
  const heightInches = heightMatch
    ? parseInt(heightMatch[1], 10) * 12 + parseInt(heightMatch[2], 10)
    : 73;

  // Authentic NFL 4-year rookie wage scale
  let salaryPerYear: number;
  if (overallPick === 1) salaryPerYear = 9.8;
  else if (overallPick <= 5) salaryPerYear = Math.round((8.8 - (overallPick - 2) * 0.7) * 10) / 10;
  else if (overallPick <= 15) salaryPerYear = Math.round((6.0 - (overallPick - 6) * 0.22) * 10) / 10;
  else if (round === 1) salaryPerYear = Math.round((3.8 - (overallPick - 16) * 0.08) * 10) / 10;
  else if (round === 2) salaryPerYear = 2.1;
  else if (round === 3) salaryPerYear = 1.4;
  else if (round === 4) salaryPerYear = 1.1;
  else salaryPerYear = 0.9;

  const devTrait = deriveDevTrait(prospect.overall, prospect.potential, prospect.age);

  return {
    id: prospect.id,
    name: prospect.name,
    position: prospect.position,
    age: prospect.age,
    heightInches,
    weightLbs: prospect.weight || 215,
    overall: prospect.overall,
    potential: prospect.potential,
    depthChartOrder: round === 1 ? 1 : 2,
    morale: 96,
    stamina: 94,
    injuryStatus: 'Healthy',
    schemeFit: 'Scheme Fit',
    college: prospect.college,
    contract: {
      salaryPerYear,
      yearsRemaining: 4,
      guaranteed: Math.round(salaryPerYear * (round === 1 ? 4.0 : round === 2 ? 2.5 : 1.0) * 10) / 10,
      totalValue: Math.round(salaryPerYear * 4 * 10) / 10,
    },
    attributes: { ...prospect.attributes },
    stats: {
      gamesPlayed: 0,
      passAttempts: 0,
      passCompletions: 0,
      passYards: 0,
      passTDs: 0,
      interceptionsThrown: 0,
      rushAttempts: 0,
      rushYards: 0,
      rushTDs: 0,
      receptions: 0,
      targets: 0,
      recYards: 0,
      recTDs: 0,
      tackles: 0,
      sacks: 0,
      interceptions: 0,
      forcedFumbles: 0,
      fgMade: 0,
      fgAtt: 0,
    },
    devTrait,
    xp: 0,
    xpToNextUpgrade: calculateXpToNextUpgrade(prospect.age, prospect.overall, prospect.potential, prospect.position),
    upgradePoints: 0,
    recentGains: [],
  };
}

/**
 * Realistic AI Draft Selection Engine:
 * Balances Best Player Available (BPA) with genuine team positional needs + slight board variance.
 */
export function selectAiDraftProspect(
  team: Team,
  available: DraftProspect[],
  round: number
): DraftProspect {
  const needs = getTeamPositionNeeds(team, 4).map(n => n.position);
  const needSet = new Set(needs);
  const topNeed = needs[0];
  const candidateSlice = available.slice(0, Math.min(28, available.length));

  let best = candidateSlice[0];
  let bestScore = -Infinity;

  for (const p of candidateSlice) {
    // Avoid drafting K/P before Round 6
    if ((p.position === 'K' || p.position === 'P') && round < 6) continue;
    // Avoid drafting a QB in Round 1 if team already has an 84+ QB under age 31
    if (p.position === 'QB' && round <= 2) {
      const qb1 = team.roster.filter(x => x.position === 'QB').sort((a, b) => b.overall - a.overall)[0];
      if (qb1 && qb1.overall >= 84 && qb1.age <= 31) continue;
    }

    const bpaScore = p.overall * 1.45 + p.potential * 0.45 - p.bigBoardRank * 0.14;
    const needBonus = p.position === topNeed ? 7.5 : needSet.has(p.position) ? 4.2 : 0;
    const variance = (Math.random() - 0.5) * 4.5;
    const total = bpaScore + needBonus + variance;

    if (total > bestScore) {
      bestScore = total;
      best = p;
    }
  }

  return best || available[0];
}

/**
 * Generates Madden-style Trade-Down offers when the user is ON THE CLOCK in Rounds 1–4.
 */
export function generateTradeDownOffers(
  currentSlot: LiveDraftSlot,
  allSlots: LiveDraftSlot[],
  allTeams: Team[],
  userTeamId: string
): DraftTradeDownOffer[] {
  if (currentSlot.round > 4) return [];

  const teamsById = new Map(allTeams.map(t => [t.id, t]));
  // Find AI teams picking 3 to 14 slots later in the same round
  const futureSameRound = allSlots.filter(
    s =>
      !s.isCompleted &&
      s.round === currentSlot.round &&
      s.currentTeamId !== userTeamId &&
      s.overallPick >= currentSlot.overallPick + 3 &&
      s.overallPick <= currentSlot.overallPick + 14
  );

  const offers: DraftTradeDownOffer[] = [];
  const usedTeams = new Set<string>();

  for (const partnerSlot of futureSameRound) {
    if (offers.length >= 3) break;
    if (usedTeams.has(partnerSlot.currentTeamId)) continue;
    const partnerTeam = teamsById.get(partnerSlot.currentTeamId);
    if (!partnerTeam) continue;

    // Look for a sweetening pick in Round + 1 or Round + 2 owned by partnerTeam
    const sweet1 = allSlots.find(
      s =>
        !s.isCompleted &&
        s.currentTeamId === partnerTeam.id &&
        s.round === Math.min(7, currentSlot.round + 1)
    );
    const sweet2 =
      currentSlot.round <= 2
        ? allSlots.find(
            s =>
              !s.isCompleted &&
              s.currentTeamId === partnerTeam.id &&
              s.round === Math.min(7, currentSlot.round + 2) &&
              s.pickId !== sweet1?.pickId
          )
        : undefined;

    if (!sweet1) continue;
    usedTeams.add(partnerTeam.id);

    const offeredPicks = [
      { round: partnerSlot.round, overallPick: partnerSlot.overallPick, pickId: partnerSlot.pickId },
      { round: sweet1.round, overallPick: sweet1.overallPick, pickId: sweet1.pickId },
      ...(sweet2 && partnerSlot.overallPick - currentSlot.overallPick >= 7
        ? [{ round: sweet2.round, overallPick: sweet2.overallPick, pickId: sweet2.pickId }]
        : []),
    ];

    offers.push({
      id: `td_${currentSlot.overallPick}_${partnerTeam.id}`,
      offeringTeamId: partnerTeam.id,
      offeringTeamName: partnerTeam.name,
      offeringTeamAbbr: partnerTeam.abbreviation,
      offeredPicks,
      headline: `Move back ${partnerSlot.overallPick - currentSlot.overallPick} spots & add ${offeredPicks.length - 1} extra pick${offeredPicks.length - 1 > 1 ? 's' : ''}`,
    });
  }

  return offers;
}

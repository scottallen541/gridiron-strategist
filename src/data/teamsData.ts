import { Team } from '../types/team';
import { Player, Position, PlayerAttributes } from '../types/player';
import { deriveDevTrait, calculateXpToNextUpgrade } from '../engine/progressionEngine';
import { buildDefaultDepthChart } from '../engine/depthChartEngine';
import {
  MADDEN_27_ROSTERS,
  MADDEN_27_FREE_AGENTS,
  MADDEN_27_TEAM_RATINGS,
  MADDEN_ROSTER_VERSION,
  MaddenPlayerRecord,
} from './madden27Rosters';

export { MADDEN_ROSTER_VERSION };

/** Real NFL Fullbacks separated cleanly from halfbacks (RB) */
export const NFL_FULLBACK_NAMES = new Set<string>([
  'kyle juszczyk',
  'patrick ricard',
  'reggie gilliam',
  'connor heyward',
  'robbie ouzts',
  'hunter luepke',
  'alec ingold',
  'jack westover',
  'max bredeson',
  'adam prentice',
  'andrew beck',
  'british brooks',
  'ben vansumeren',
  'michael burton',
  'dj herman',
  'brady russell',
  'riley nowakowski',
  'c.j. ham',
  'keith smith',
  'khari blasingame',
  'jakob johnson',
  'carson steele',
  'zander horvath',
  'giovanni ricci',
]);

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clampAttr(val: number): number {
  return Math.max(40, Math.min(99, Math.round(val)));
}

export function createPlayer(
  id: string,
  name: string,
  position: Position,
  age: number,
  overall: number,
  potential: number,
  salary: number,
  years: number,
  depthOrder: number,
  college: string = 'State University'
): Player {
  const seed = hashSeed(`${id}_${name}`);
  const archetype = seed % 3;
  const hVar = (seed % 5) - 2;
  const wVar = ((seed >> 3) % 19) - 9;
  const heightInches =
    position === 'OT' ? 78 + Math.min(2, hVar) :
    position === 'TE' || position === 'OG' || position === 'EDGE' ? 76 + hVar :
    position === 'QB' || position === 'C' || position === 'DT' ? 75 + hVar :
    position === 'LB' ? 74 + hVar :
    position === 'RB' ? 71 + hVar :
    72 + hVar;
  const weightLbs =
    position === 'OT' ? 318 + wVar :
    position === 'OG' ? 315 + wVar :
    position === 'C' || position === 'DT' ? 306 + wVar :
    position === 'EDGE' ? 258 + wVar :
    position === 'TE' ? 248 + wVar :
    position === 'LB' ? 236 + wVar :
    position === 'QB' ? 220 + wVar :
    position === 'RB' ? 212 + wVar :
    position === 'CB' ? 194 + wVar :
    202 + wVar;

  const isOL = position === 'OT' || position === 'OG' || position === 'C';
  const isDL = position === 'EDGE' || position === 'DT';
  const isDB = position === 'CB' || position === 'FS' || position === 'SS';
  const isOffense = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'].includes(position);
  const delta = overall - 78;
  const spdBias = archetype === 0 ? 4 : archetype === 2 ? -3 : 0;
  const strBias = archetype === 2 ? 5 : archetype === 0 ? -4 : 0;
  const agiBias = archetype === 0 ? 4 : archetype === 2 ? -3 : 1;

  const attributes: PlayerAttributes = {
    speed: clampAttr(position === 'WR' || position === 'CB' ? 90 + delta * 0.35 + spdBias : position === 'RB' || position === 'FS' || position === 'SS' ? 88 + delta * 0.35 + spdBias : position === 'EDGE' || position === 'LB' || position === 'TE' ? 82 + delta * 0.3 + spdBias : position === 'QB' ? 80 + delta * 0.3 + spdBias : 70 + delta * 0.25),
    strength: clampAttr(isOL || position === 'DT' ? 87 + delta * 0.45 + strBias : position === 'EDGE' || position === 'LB' || position === 'TE' ? 81 + delta * 0.4 + strBias : 70 + delta * 0.3 + strBias),
    agility: clampAttr(position === 'WR' || position === 'CB' || position === 'RB' ? 87 + delta * 0.4 + agiBias : 79 + delta * 0.35 + agiBias),
    awareness: clampAttr(overall + ((seed >> 5) % 7) - 3),
    throwPower: position === 'QB' ? clampAttr(overall + 2 + strBias * 0.8) : 45,
    throwAccuracy: position === 'QB' ? clampAttr(overall) : 45,
    carrying: position === 'RB' ? clampAttr(overall + 1) : 65,
    breakTackle: position === 'RB' ? clampAttr(overall + strBias * 0.8) : position === 'TE' ? clampAttr(overall - 3) : position === 'WR' ? clampAttr(overall - 8) : 55,
    catching: position === 'WR' || position === 'TE' ? clampAttr(overall) : position === 'RB' ? clampAttr(overall - 7) : 50,
    routeRunning: position === 'WR' ? clampAttr(overall) : position === 'TE' ? clampAttr(overall - 2) : position === 'RB' ? clampAttr(overall - 10) : 48,
    passBlock: isOL ? clampAttr(overall + 1) : position === 'TE' ? clampAttr(overall - 9) : 40,
    runBlock: isOL ? clampAttr(overall + 1) : position === 'TE' ? clampAttr(overall - 6) : 40,
    tackle: !isOffense ? clampAttr(overall + (position === 'LB' ? 3 : position === 'CB' ? -9 : 0)) : 40,
    hitPower: !isOffense ? clampAttr(overall - 2 + strBias * 0.8) : 42,
    blockShedding: isDL || position === 'LB' ? clampAttr(overall + strBias * 0.6) : isDB ? clampAttr(overall - 16) : 45,
    passRush: isDL ? clampAttr(overall + 2) : position === 'LB' ? clampAttr(overall - 8) : 45,
    manCoverage: position === 'CB' ? clampAttr(overall + 1) : position === 'FS' || position === 'SS' ? clampAttr(overall - 5) : position === 'LB' ? clampAttr(overall - 12) : 45,
    zoneCoverage: isDB ? clampAttr(overall + 1) : position === 'LB' ? clampAttr(overall - 6) : 45,
    kickPower: position === 'K' || position === 'P' ? clampAttr(overall + 3) : 40,
    kickAccuracy: position === 'K' || position === 'P' ? clampAttr(overall) : 40,
  };

  return {
    id,
    name,
    position,
    age,
    heightInches,
    weightLbs,
    overall,
    potential,
    depthChartOrder: depthOrder,
    morale: 85 + (seed % 12),
    stamina: 88 + ((seed >> 2) % 10),
    injuryStatus: 'Healthy',
    schemeFit: overall >= 82 ? 'Scheme Fit' : 'Neutral',
    college,
    contract: {
      salaryPerYear: salary,
      yearsRemaining: years,
      guaranteed: Math.round(salary * years * 0.55 * 10) / 10,
      totalValue: Math.round(salary * years * 10) / 10,
    },
    attributes,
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
    devTrait: deriveDevTrait(overall, potential, age),
    xp: 0,
    xpToNextUpgrade: calculateXpToNextUpgrade(age, overall, potential),
    upgradePoints: 0,
    recentGains: [],
  };
}

function hydrateMaddenRecord(rec: MaddenPlayerRecord): Player {
  const seed = hashSeed(`${rec.id}_${rec.name}`);
  const resolvedPosition: Position = NFL_FULLBACK_NAMES.has(rec.name.toLowerCase())
    ? 'FB'
    : rec.position;
  return {
    id: rec.id,
    name: rec.name,
    position: resolvedPosition,
    age: rec.age,
    heightInches: rec.heightInches,
    weightLbs: rec.weightLbs,
    overall: rec.overall,
    potential: rec.potential,
    depthChartOrder: rec.depthChartOrder,
    morale: 85 + (seed % 12),
    stamina: rec.stamina,
    injuryStatus: 'Healthy',
    schemeFit: rec.overall >= 82 ? 'Scheme Fit' : (seed % 10) > 2 ? 'Scheme Fit' : 'Neutral',
    college: rec.college,
    contract: {
      salaryPerYear: rec.salary,
      yearsRemaining: rec.years,
      guaranteed: Math.round(rec.salary * rec.years * 0.55 * 10) / 10,
      totalValue: Math.round(rec.salary * rec.years * 10) / 10,
    },
    attributes: { ...rec.attributes },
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
    devTrait: deriveDevTrait(rec.overall, rec.potential, rec.age),
    xp: 0,
    xpToNextUpgrade: calculateXpToNextUpgrade(rec.age, rec.overall, rec.potential),
    upgradePoints: 0,
    recentGains: [],
  };
}

/**
 * Hydrates a franchise's full 53-man active roster directly from EA Sports' official
 * Madden NFL 27 — Week 15 (Dec 2026) player ratings, biometrics, and granular attributes.
 */
export function buildMadden27Roster(teamId: string): Player[] {
  const records = MADDEN_27_ROSTERS[teamId] || [];
  const hydrated = records.map(hydrateMaddenRecord);
  // Normalize depthChartOrder per position so separating FB from RB leaves RB1/RB2/FB1 cleanly numbered
  const byPos = new Map<Position, Player[]>();
  for (const p of hydrated) {
    const arr = byPos.get(p.position) || [];
    arr.push(p);
    byPos.set(p.position, arr);
  }
  const orderById = new Map<string, number>();
  for (const arr of byPos.values()) {
    arr
      .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall)
      .forEach((p, idx) => orderById.set(p.id, idx + 1));
  }
  return hydrated.map(p => ({
    ...p,
    depthChartOrder: orderById.get(p.id) ?? p.depthChartOrder,
  }));
}

/**
 * Hydrates the live in-season Free Agency pool from real Madden NFL 27 players outside the 53-man cutdown
 * plus unsigned veteran standouts (deduplicated against all 32 active 53-man rosters).
 */
export function buildMadden27FreeAgents(): Player[] {
  const rosteredNames = new Set<string>();
  for (const teamRoster of Object.values(MADDEN_27_ROSTERS)) {
    for (const p of teamRoster) {
      rosteredNames.add(p.name.toLowerCase());
    }
  }

  const realFAs = MADDEN_27_FREE_AGENTS
    .map(hydrateMaddenRecord)
    .filter(p => !rosteredNames.has(p.name.toLowerCase()));

  // Add notable veteran free agents ONLY if they are not already on any active 53-man roster
  const veteranPool: Player[] = [
    createPlayer('fa_vet_wr_cooper', 'Amari Cooper', 'WR', 31, 82, 82, 7.5, 1, 1, 'Alabama'),
    createPlayer('fa_vet_wr_keenan', 'Keenan Allen', 'WR', 33, 81, 81, 6.5, 1, 1, 'California'),
    createPlayer('fa_vet_wr_hopkins', 'DeAndre Hopkins', 'WR', 33, 80, 80, 5.5, 1, 1, 'Clemson'),
    createPlayer('fa_vet_rb_chubb', 'Nick Chubb', 'RB', 30, 80, 80, 4.5, 1, 1, 'Georgia'),
    createPlayer('fa_vet_rb_dobbins', 'J.K. Dobbins', 'RB', 27, 81, 83, 5.0, 1, 1, 'Ohio State'),
    createPlayer('fa_vet_qb_winston', 'Jameis Winston', 'QB', 32, 75, 75, 3.5, 1, 1, 'Florida State'),
    createPlayer('fa_vet_qb_flacco', 'Joe Flacco', 'QB', 40, 74, 74, 2.8, 1, 1, 'Delaware'),
    createPlayer('fa_vet_te_conklin', 'Tyler Conklin', 'TE', 30, 78, 78, 3.5, 1, 1, 'Central Michigan'),
    createPlayer('fa_vet_ot_bakhtiari', 'David Bakhtiari', 'OT', 34, 79, 79, 4.5, 1, 1, 'Colorado'),
    createPlayer('fa_vet_ot_humphries', 'D.J. Humphries', 'OT', 32, 77, 77, 3.8, 1, 1, 'Florida'),
    createPlayer('fa_vet_og_zeitler', 'Kevin Zeitler', 'OG', 35, 80, 80, 4.5, 1, 1, 'Wisconsin'),
    createPlayer('fa_vet_edge_clowney', 'Jadeveon Clowney', 'EDGE', 32, 80, 80, 5.5, 1, 1, 'South Carolina'),
    createPlayer('fa_vet_edge_smith', 'Za\'Darius Smith', 'EDGE', 33, 81, 81, 6.0, 1, 1, 'Kentucky'),
    createPlayer('fa_vet_dt_campbell', 'Calais Campbell', 'DT', 39, 80, 80, 4.5, 1, 1, 'Miami'),
    createPlayer('fa_vet_lb_kendricks', 'Eric Kendricks', 'LB', 33, 79, 79, 3.8, 1, 1, 'UCLA'),
    createPlayer('fa_vet_lb_mosley', 'C.J. Mosley', 'LB', 33, 79, 79, 4.0, 1, 1, 'Alabama'),
    createPlayer('fa_vet_cb_gilmore', 'Stephon Gilmore', 'CB', 35, 80, 80, 4.5, 1, 1, 'South Carolina'),
    createPlayer('fa_vet_cb_douglas', 'Rasul Douglas', 'CB', 30, 80, 80, 5.0, 1, 1, 'West Virginia'),
    createPlayer('fa_vet_fs_simmons', 'Justin Simmons', 'FS', 32, 82, 82, 6.5, 1, 1, 'Boston College'),
    createPlayer('fa_vet_ss_adams', 'Jamal Adams', 'SS', 30, 77, 77, 3.2, 1, 1, 'LSU'),
  ].filter(p => !rosteredNames.has(p.name.toLowerCase()));

  const seen = new Set<string>();
  const combined: Player[] = [];
  for (const p of [...veteranPool, ...realFAs]) {
    const k = p.name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    combined.push(p);
  }
  return combined.sort((a, b) => b.overall - a.overall);
}

const RAW_TEAMS: Team[] = [
  // AFC WEST
  {
    id: 'kc',
    city: 'Kansas City',
    name: 'Kansas City Chiefs',
    abbreviation: 'KC',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#E31837', secondary: '#FFB81C', accent: '#FFFFFF' },
    overallRating: 92,
    offensiveRating: 95,
    defensiveRating: 89,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 236.4, availableCap: 18.6, deadMoney: 8.2 },
    stadiumName: 'GEHA Field at Arrowhead',
    playbookStyle: { offense: 'Spread Air Raid & High Low Crossers', defense: 'Spagnuolo Overload Blitz & Match Quarters' },
  },
  {
    id: 'lac',
    city: 'Los Angeles',
    name: 'Los Angeles Chargers',
    abbreviation: 'LAC',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#0080C6', secondary: '#FFC20E', accent: '#FFFFFF' },
    overallRating: 84,
    offensiveRating: 85,
    defensiveRating: 83,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 228.0, availableCap: 27.0, deadMoney: 12.0 },
    stadiumName: 'SoFi Stadium',
    playbookStyle: { offense: 'Harbaugh Smashmouth Power', defense: 'Minter Disguised Cover 2' },
  },
  {
    id: 'den',
    city: 'Denver',
    name: 'Denver Broncos',
    abbreviation: 'DEN',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#FB4F14', secondary: '#002244', accent: '#FFFFFF' },
    overallRating: 81,
    offensiveRating: 80,
    defensiveRating: 83,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 242.0, availableCap: 13.0, deadMoney: 32.0 },
    stadiumName: 'Empower Field at Mile High',
    playbookStyle: { offense: 'Payton Quick Timing & Screens', defense: 'Vance Joseph Hyper Aggressive Blitz' },
  },
  {
    id: 'lv',
    city: 'Las Vegas',
    name: 'Las Vegas Raiders',
    abbreviation: 'LV',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#000000', secondary: '#A5ACAF', accent: '#FFFFFF' },
    overallRating: 78,
    offensiveRating: 76,
    defensiveRating: 82,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 220.0, availableCap: 35.0, deadMoney: 15.0 },
    stadiumName: 'Allegiant Stadium',
    playbookStyle: { offense: 'Downhill Duo Gap Run', defense: 'Maxx Crosby Edge Pursuit & Cover 3' },
  },

  // AFC NORTH
  {
    id: 'bal',
    city: 'Baltimore',
    name: 'Baltimore Ravens',
    abbreviation: 'BAL',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#241773', secondary: '#000000', accent: '#9E7C0C' },
    overallRating: 91,
    offensiveRating: 94,
    defensiveRating: 88,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 239.0, availableCap: 16.0, deadMoney: 6.0 },
    stadiumName: 'M&T Bank Stadium',
    playbookStyle: { offense: 'Pistol Heavy Option & Play Action Bombs', defense: 'Disguised Safety Rotations & 3-4 Pinch' },
  },
  {
    id: 'cin',
    city: 'Cincinnati',
    name: 'Cincinnati Bengals',
    abbreviation: 'CIN',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#FB4F14', secondary: '#000000', accent: '#FFFFFF' },
    overallRating: 86,
    offensiveRating: 91,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 231.0, availableCap: 24.0, deadMoney: 9.0 },
    stadiumName: 'Paycor Stadium',
    playbookStyle: { offense: 'Shotgun 11 Spread & Boundary Fades', defense: 'Lou Anarumo Bracket Coverage' },
  },
  {
    id: 'pit',
    city: 'Pittsburgh',
    name: 'Pittsburgh Steelers',
    abbreviation: 'PIT',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#FFB612', secondary: '#101820', accent: '#C60C30' },
    overallRating: 84,
    offensiveRating: 79,
    defensiveRating: 90,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 234.0, availableCap: 21.0, deadMoney: 14.0 },
    stadiumName: 'Acrisure Stadium',
    playbookStyle: { offense: 'Arthur Smith Heavy Tight End Outside Zone', defense: 'T.J. Watt Strip Sack Pressure & Cover 1 Robber' },
  },
  {
    id: 'cle',
    city: 'Cleveland',
    name: 'Cleveland Browns',
    abbreviation: 'CLE',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#311D00', secondary: '#FF3C00', accent: '#FFFFFF' },
    overallRating: 80,
    offensiveRating: 75,
    defensiveRating: 87,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 250.0, availableCap: 5.0, deadMoney: 40.0 },
    stadiumName: 'Huntington Bank Field',
    playbookStyle: { offense: 'Wide Zone Under Center', defense: 'Jim Schwartz Aggressive Wide-9 Press Man' },
  },

  // AFC EAST
  {
    id: 'buf',
    city: 'Buffalo',
    name: 'Buffalo Bills',
    abbreviation: 'BUF',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#00338D', secondary: '#C60C30', accent: '#FFFFFF' },
    overallRating: 89,
    offensiveRating: 92,
    defensiveRating: 86,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 238.0, availableCap: 17.0, deadMoney: 18.0 },
    stadiumName: 'Highmark Stadium',
    playbookStyle: { offense: 'Josh Allen Power RPO & Deep Digs', defense: 'McDermott Cover 2 Zone Match' },
  },
  {
    id: 'mia',
    city: 'Miami',
    name: 'Miami Dolphins',
    abbreviation: 'MIA',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#008E97', secondary: '#FC4C02', accent: '#005778' },
    overallRating: 85,
    offensiveRating: 90,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 244.0, availableCap: 11.0, deadMoney: 19.0 },
    stadiumName: 'Hard Rock Stadium',
    playbookStyle: { offense: 'McDaniel Cheat-Motion Track Speed Outside Zone', defense: 'Anthony Weaver 3-4 Under' },
  },
  {
    id: 'nyj',
    city: 'New York',
    name: 'New York Jets',
    abbreviation: 'NYJ',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#125740', secondary: '#000000', accent: '#FFFFFF' },
    overallRating: 81,
    offensiveRating: 81,
    defensiveRating: 84,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 247.0, availableCap: 8.0, deadMoney: 22.0 },
    stadiumName: 'MetLife Stadium',
    playbookStyle: { offense: 'West Coast Quick Release', defense: 'Ulbrich 4-3 Fast Flow Cover 3' },
  },
  {
    id: 'ne',
    city: 'New England',
    name: 'New England Patriots',
    abbreviation: 'NE',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#002244', secondary: '#C60C30', accent: '#B0B7BC' },
    overallRating: 75,
    offensiveRating: 73,
    defensiveRating: 79,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 195.0, availableCap: 60.0, deadMoney: 5.0 },
    stadiumName: 'Gillette Stadium',
    playbookStyle: { offense: 'Short Passing & Power Back', defense: 'Mayo Cover 1 Press' },
  },

  // AFC SOUTH
  {
    id: 'hou',
    city: 'Houston',
    name: 'Houston Texans',
    abbreviation: 'HOU',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#03202F', secondary: '#A71930', accent: '#FFFFFF' },
    overallRating: 87,
    offensiveRating: 88,
    defensiveRating: 86,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 232.0, availableCap: 23.0, deadMoney: 11.0 },
    stadiumName: 'NRG Stadium',
    playbookStyle: { offense: 'Slowik Shanahan Tree Deep Cross', defense: 'DeMeco Ryans Swarm 4-3 Cover 3' },
  },
  {
    id: 'ind',
    city: 'Indianapolis',
    name: 'Indianapolis Colts',
    abbreviation: 'IND',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#002C5F', secondary: '#A2AAAD', accent: '#FFFFFF' },
    overallRating: 80,
    offensiveRating: 82,
    defensiveRating: 79,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 226.0, availableCap: 29.0, deadMoney: 10.0 },
    stadiumName: 'Lucas Oil Stadium',
    playbookStyle: { offense: 'Steichen QB Power Read & Mesh', defense: 'Gus Bradley Seattle Cover 3' },
  },
  {
    id: 'jax',
    city: 'Jacksonville',
    name: 'Jacksonville Jaguars',
    abbreviation: 'JAX',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#006778', secondary: '#D7A22A', accent: '#000000' },
    overallRating: 78,
    offensiveRating: 80,
    defensiveRating: 76,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 240.0, availableCap: 15.0, deadMoney: 14.0 },
    stadiumName: 'EverBank Stadium',
    playbookStyle: { offense: 'Doug Pederson RPO & Levels Concept', defense: 'Ryan Nielsen Press Man' },
  },
  {
    id: 'ten',
    city: 'Tennessee',
    name: 'Tennessee Titans',
    abbreviation: 'TEN',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#0C2340', secondary: '#4B92DB', accent: '#C8102E' },
    overallRating: 76,
    offensiveRating: 75,
    defensiveRating: 78,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 215.0, availableCap: 40.0, deadMoney: 17.0 },
    stadiumName: 'Nissan Stadium',
    playbookStyle: { offense: 'Callahan Vertical Spread', defense: 'Dennard Wilson Fire Zone Blitz' },
  },

  // NFC WEST
  {
    id: 'sf',
    city: 'San Francisco',
    name: 'San Francisco 49ers',
    abbreviation: 'SF',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#AA0000', secondary: '#B3995D', accent: '#000000' },
    overallRating: 92,
    offensiveRating: 94,
    defensiveRating: 91,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 245.0, availableCap: 10.0, deadMoney: 7.0 },
    stadiumName: 'Levi\'s Stadium',
    playbookStyle: { offense: 'Kyle Shanahan 21-Personnel Outside Zone & Naked Boot', defense: 'Nick Sorensen 4-3 Over & Quarters Match' },
  },
  {
    id: 'lar',
    city: 'Los Angeles',
    name: 'Los Angeles Rams',
    abbreviation: 'LAR',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#003594', secondary: '#FFA300', accent: '#FF8200' },
    overallRating: 84,
    offensiveRating: 87,
    defensiveRating: 81,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 241.0, availableCap: 14.0, deadMoney: 18.0 },
    stadiumName: 'SoFi Stadium',
    playbookStyle: { offense: 'Sean McVay 11 Personnel Duo & Choice Routes', defense: 'Chris Shula 2-High Fangio Tree' },
  },
  {
    id: 'sea',
    city: 'Seattle',
    name: 'Seattle Seahawks',
    abbreviation: 'SEA',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#002244', secondary: '#69BE28', accent: '#A5ACAF' },
    overallRating: 82,
    offensiveRating: 83,
    defensiveRating: 82,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 236.0, availableCap: 19.0, deadMoney: 12.0 },
    stadiumName: 'Lumen Field',
    playbookStyle: { offense: 'Ryan Grubb Deep Air Raid & Boundary Fades', defense: 'Mike Macdonald Master Disguise Sim Pressures' },
  },
  {
    id: 'ari',
    city: 'Arizona',
    name: 'Arizona Cardinals',
    abbreviation: 'ARI',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#97233F', secondary: '#000000', accent: '#FFB612' },
    overallRating: 80,
    offensiveRating: 84,
    defensiveRating: 76,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 224.0, availableCap: 31.0, deadMoney: 16.0 },
    stadiumName: 'State Farm Stadium',
    playbookStyle: { offense: 'Drew Petzing Heavy Multiple Gap Run & TE Seams', defense: 'Nick Rallis 3-4 Under' },
  },

  // NFC NORTH
  {
    id: 'det',
    city: 'Detroit',
    name: 'Detroit Lions',
    abbreviation: 'DET',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#0076B6', secondary: '#B0B7BC', accent: '#000000' },
    overallRating: 93,
    offensiveRating: 96,
    defensiveRating: 90,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 233.0, availableCap: 22.0, deadMoney: 8.0 },
    stadiumName: 'Ford Field',
    playbookStyle: { offense: 'Ben Johnson Trickery, Under Center Play Action, & Sonic/Knuckles 2-Headed Backfield', defense: 'Aaron Glenn Hyper Man Press & Hutchinson Contain' },
  },
  {
    id: 'gb',
    city: 'Green Bay',
    name: 'Green Bay Packers',
    abbreviation: 'GB',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#203731', secondary: '#FFB612', accent: '#FFFFFF' },
    overallRating: 87,
    offensiveRating: 89,
    defensiveRating: 85,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 235.0, availableCap: 20.0, deadMoney: 14.0 },
    stadiumName: 'Lambeau Field',
    playbookStyle: { offense: 'Matt LaFleur Illusion of Complexity & Motion Wheel', defense: 'Jeff Hafley 4-3 Single-High Aggressive Tackling' },
  },
  {
    id: 'min',
    city: 'Minnesota',
    name: 'Minnesota Vikings',
    abbreviation: 'MIN',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#4F2683', secondary: '#FFC62F', accent: '#FFFFFF' },
    overallRating: 86,
    offensiveRating: 87,
    defensiveRating: 86,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 230.0, availableCap: 25.0, deadMoney: 28.0 },
    stadiumName: 'U.S. Bank Stadium',
    playbookStyle: { offense: 'O\'Connell Jefferson Target Feeder & Deep Over', defense: 'Brian Flores Chaos Blitzing 7-Man Mug Front' },
  },
  {
    id: 'chi',
    city: 'Chicago',
    name: 'Chicago Bears',
    abbreviation: 'CHI',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#0B162A', secondary: '#C83803', accent: '#FFFFFF' },
    overallRating: 81,
    offensiveRating: 82,
    defensiveRating: 82,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 227.0, availableCap: 28.0, deadMoney: 9.0 },
    stadiumName: 'Soldier Field',
    playbookStyle: { offense: 'Caleb Williams Off-Script Playmaker & Screen Game', defense: 'Eberflus Tampa 2 Zone Punch-Out' },
  },

  // NFC EAST
  {
    id: 'phi',
    city: 'Philadelphia',
    name: 'Philadelphia Eagles',
    abbreviation: 'PHI',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#004C54', secondary: '#A5ACAF', accent: '#000000' },
    overallRating: 91,
    offensiveRating: 94,
    defensiveRating: 88,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 242.0, availableCap: 13.0, deadMoney: 11.0 },
    stadiumName: 'Lincoln Financial Field',
    playbookStyle: { offense: 'Kellen Moore Saquon Power & Hurts Deep Slants', defense: 'Vic Fangio Match Quarters 2-High Shell' },
  },
  {
    id: 'was',
    city: 'Washington',
    name: 'Washington Commanders',
    abbreviation: 'WAS',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#5A1414', secondary: '#FFB612', accent: '#FFFFFF' },
    overallRating: 85,
    offensiveRating: 88,
    defensiveRating: 81,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 218.0, availableCap: 37.0, deadMoney: 13.0 },
    stadiumName: 'Northwest Stadium',
    playbookStyle: { offense: 'Kingsbury Spread Air Raid & Jayden Daniels RPO Scrambles', defense: 'Dan Quinn 4-3 Fast Attacking Front' },
  },
  {
    id: 'dal',
    city: 'Dallas',
    name: 'Dallas Cowboys',
    abbreviation: 'DAL',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#003594', secondary: '#041E42', accent: '#869397' },
    overallRating: 83,
    offensiveRating: 84,
    defensiveRating: 83,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 248.0, availableCap: 7.0, deadMoney: 21.0 },
    stadiumName: 'AT&T Stadium',
    playbookStyle: { offense: 'Mike McCarthy Texas Coast CeeDee Lamb Overload', defense: 'Mike Zimmer Double A-Gap Disguise' },
  },
  {
    id: 'nyg',
    city: 'New York',
    name: 'New York Giants',
    abbreviation: 'NYG',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#0B2265', secondary: '#A71930', accent: '#FFFFFF' },
    overallRating: 76,
    offensiveRating: 74,
    defensiveRating: 79,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 236.0, availableCap: 19.0, deadMoney: 33.0 },
    stadiumName: 'MetLife Stadium',
    playbookStyle: { offense: 'Daboll Malik Nabers Quick Target Offense', defense: 'Bowen 4-3 Zone Blitz' },
  },

  // NFC SOUTH
  {
    id: 'tb',
    city: 'Tampa Bay',
    name: 'Tampa Bay Buccaneers',
    abbreviation: 'TB',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#D50A0A', secondary: '#0A0A08', accent: '#B1BABF' },
    overallRating: 83,
    offensiveRating: 86,
    defensiveRating: 81,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 239.0, availableCap: 16.0, deadMoney: 15.0 },
    stadiumName: 'Raymond James Stadium',
    playbookStyle: { offense: 'Liam Coen Rams-Style Inside Zone & Deep Sail', defense: 'Todd Bowles Zero Blitz All-Out' },
  },
  {
    id: 'atl',
    city: 'Atlanta',
    name: 'Atlanta Falcons',
    abbreviation: 'ATL',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#A71930', secondary: '#000000', accent: '#A5ACAF' },
    overallRating: 82,
    offensiveRating: 84,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 243.0, availableCap: 12.0, deadMoney: 18.0 },
    stadiumName: 'Mercedes-Benz Stadium',
    playbookStyle: { offense: 'Zac Robinson Pistol Play Action & Bijan Stretch', defense: 'Jimmy Lake 3-4 Multiple Cover 3' },
  },
  {
    id: 'no',
    city: 'New Orleans',
    name: 'New Orleans Saints',
    abbreviation: 'NO',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#D3BC8D', secondary: '#101820', accent: '#FFFFFF' },
    overallRating: 78,
    offensiveRating: 78,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 253.0, availableCap: 2.0, deadMoney: 45.0 },
    stadiumName: 'Caesars Superdome',
    playbookStyle: { offense: 'Klint Kubiak Wide Zone Boot', defense: 'Dennis Allen Press Man & Aggressive Front' },
  },
  {
    id: 'car',
    city: 'Carolina',
    name: 'Carolina Panthers',
    abbreviation: 'CAR',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#0085CA', secondary: '#101820', accent: '#BFC0BF' },
    overallRating: 73,
    offensiveRating: 73,
    defensiveRating: 74,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: [],
    capInfo: { salaryCap: 255.0, totalPayroll: 210.0, availableCap: 45.0, deadMoney: 25.0 },
    stadiumName: 'Bank of America Stadium',
    playbookStyle: { offense: 'Dave Canales Quick Rhythm & Chuba Hubbard Duo', defense: 'Ejiro Evero 3-4 Quarters' },
  },
];

export const INITIAL_TEAMS: Team[] = RAW_TEAMS.map((team) => {
  const summary = MADDEN_27_TEAM_RATINGS[team.id];
  const roster = buildMadden27Roster(team.id);
  return {
    ...team,
    overallRating: summary ? summary.overall : team.overallRating,
    offensiveRating: summary ? summary.offense : team.offensiveRating,
    defensiveRating: summary ? summary.defense : team.defensiveRating,
    roster,
    depthChart: buildDefaultDepthChart(roster),
    capInfo: summary
      ? {
          salaryCap: summary.salaryCap,
          totalPayroll: summary.payroll,
          availableCap: summary.availableCap,
          deadMoney: team.capInfo.deadMoney,
        }
      : team.capInfo,
  };
});

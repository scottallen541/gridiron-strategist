import { DraftClassInfo, DraftProspect, DraftPick } from '../types/draft';
import { PlayerAttributes, Position } from '../types/player';
import { buildFiveRealDraftClasses } from '../data/realDraftClasses';

export const MAX_PROSPECT_RATING_DELTA = 5;

export const ALL_SKILL_RATING_KEYS: { key: keyof PlayerAttributes; label: string; short: string }[] = [
  { key: 'speed', label: 'Speed', short: 'SPD' },
  { key: 'agility', label: 'Agility', short: 'AGI' },
  { key: 'strength', label: 'Strength', short: 'STR' },
  { key: 'awareness', label: 'Awareness', short: 'AWR' },
  { key: 'throwPower', label: 'Throw Power', short: 'THP' },
  { key: 'throwAccuracy', label: 'Throw Accuracy', short: 'THA' },
  { key: 'carrying', label: 'Carrying', short: 'CAR' },
  { key: 'breakTackle', label: 'Break Tackle', short: 'BTK' },
  { key: 'catching', label: 'Catching', short: 'CTH' },
  { key: 'routeRunning', label: 'Route Running', short: 'RTE' },
  { key: 'passBlock', label: 'Pass Block', short: 'PBK' },
  { key: 'runBlock', label: 'Run Block', short: 'RBK' },
  { key: 'tackle', label: 'Tackle', short: 'TAK' },
  { key: 'hitPower', label: 'Hit Power', short: 'POW' },
  { key: 'blockShedding', label: 'Block Shedding', short: 'BSH' },
  { key: 'passRush', label: 'Pass Rush', short: 'PMV' },
  { key: 'manCoverage', label: 'Man Coverage', short: 'MCV' },
  { key: 'zoneCoverage', label: 'Zone Coverage', short: 'ZCV' },
  { key: 'kickPower', label: 'Kick Power', short: 'KPW' },
  { key: 'kickAccuracy', label: 'Kick Accuracy', short: 'KAC' },
];

export function getPositionKeyAttributes(pos: Position): (keyof PlayerAttributes)[] {
  switch (pos) {
    case 'QB':
      return ['throwPower', 'throwAccuracy', 'awareness', 'speed', 'agility', 'breakTackle', 'carrying'];
    case 'RB':
      return ['speed', 'agility', 'breakTackle', 'carrying', 'catching', 'routeRunning', 'strength', 'passBlock'];
    case 'FB':
      return ['runBlock', 'passBlock', 'strength', 'breakTackle', 'carrying', 'catching', 'awareness', 'speed'];
    case 'WR':
      return ['speed', 'agility', 'catching', 'routeRunning', 'breakTackle', 'awareness', 'strength'];
    case 'TE':
      return ['catching', 'routeRunning', 'speed', 'runBlock', 'passBlock', 'strength', 'breakTackle', 'agility'];
    case 'OT':
    case 'OG':
    case 'C':
      return ['passBlock', 'runBlock', 'strength', 'awareness', 'agility', 'speed'];
    case 'EDGE':
      return ['passRush', 'speed', 'agility', 'blockShedding', 'strength', 'tackle', 'hitPower', 'awareness'];
    case 'DT':
      return ['strength', 'blockShedding', 'passRush', 'tackle', 'hitPower', 'awareness', 'speed'];
    case 'LB':
      return ['tackle', 'speed', 'blockShedding', 'zoneCoverage', 'hitPower', 'awareness', 'manCoverage', 'passRush'];
    case 'CB':
      return ['speed', 'manCoverage', 'zoneCoverage', 'agility', 'awareness', 'catching', 'tackle'];
    case 'FS':
    case 'SS':
      return ['speed', 'zoneCoverage', 'manCoverage', 'tackle', 'hitPower', 'awareness', 'agility', 'catching'];
    case 'K':
    case 'P':
      return ['kickPower', 'kickAccuracy', 'awareness'];
    default:
      return ['speed', 'agility', 'strength', 'awareness'];
  }
}

export function getScoutedGradeFromOverall(overall: number): DraftProspect['scoutedOverallGrade'] {
  if (overall >= 83) return 'A+';
  if (overall >= 80) return 'A';
  if (overall >= 78) return 'B+';
  if (overall >= 76) return 'B';
  if (overall >= 73) return 'C';
  return 'D';
}

/**
 * Strictly applies user edits to a draft prospect while guaranteeing that NO single
 * skill rating (or overall/potential) can ever move more than +/- 5 from its immutable base.
 */
export function applyProspectRatingEdits(
  prospect: DraftProspect,
  editedAttributes: Partial<PlayerAttributes>,
  editedPotential?: number
): DraftProspect {
  const baseAttrs: PlayerAttributes = prospect.baseAttributes || { ...prospect.attributes };
  const baseOvr = prospect.baseOverall ?? prospect.overall;
  const basePot = prospect.basePotential ?? prospect.potential;

  const nextAttrs: PlayerAttributes = { ...prospect.attributes };
  let anyChanged = false;

  for (const { key } of ALL_SKILL_RATING_KEYS) {
    const baseVal = baseAttrs[key] ?? 50;
    const requested = editedAttributes[key] ?? nextAttrs[key] ?? baseVal;
    const minAllowed = Math.max(40, baseVal - MAX_PROSPECT_RATING_DELTA);
    const maxAllowed = Math.min(99, baseVal + MAX_PROSPECT_RATING_DELTA);
    const clamped = Math.max(minAllowed, Math.min(maxAllowed, Math.round(requested)));
    nextAttrs[key] = clamped;
    if (clamped !== baseVal) anyChanged = true;
  }

  // Recompute overall delta smoothly from position-relevant key ratings (strictly clamped within +/- 5 of baseOverall)
  const keyAttrs = getPositionKeyAttributes(prospect.position);
  const avgKeyDelta =
    keyAttrs.reduce((sum, k) => sum + ((nextAttrs[k] ?? 50) - (baseAttrs[k] ?? 50)), 0) / Math.max(1, keyAttrs.length);
  const nextOverall = Math.max(
    Math.max(55, baseOvr - MAX_PROSPECT_RATING_DELTA),
    Math.min(Math.min(99, baseOvr + MAX_PROSPECT_RATING_DELTA), Math.round(baseOvr + avgKeyDelta))
  );

  const requestedPot = editedPotential !== undefined ? editedPotential : prospect.potential;
  const minPot = Math.max(nextOverall, Math.max(55, basePot - MAX_PROSPECT_RATING_DELTA));
  const maxPot = Math.min(99, basePot + MAX_PROSPECT_RATING_DELTA);
  const nextPotential = Math.max(minPot, Math.min(maxPot, Math.round(requestedPot)));
  if (nextPotential !== basePot) anyChanged = true;

  return {
    ...prospect,
    baseAttributes: { ...baseAttrs },
    baseOverall: baseOvr,
    basePotential: basePot,
    attributes: nextAttrs,
    overall: nextOverall,
    potential: nextPotential,
    scoutedOverallGrade: getScoutedGradeFromOverall(nextOverall),
    isUserEdited: anyChanged,
  };
}

export function resetProspectToBase(prospect: DraftProspect): DraftProspect {
  const baseAttrs = prospect.baseAttributes || { ...prospect.attributes };
  const baseOvr = prospect.baseOverall ?? prospect.overall;
  const basePot = prospect.basePotential ?? prospect.potential;
  return {
    ...prospect,
    attributes: { ...baseAttrs },
    overall: baseOvr,
    potential: basePot,
    scoutedOverallGrade: getScoutedGradeFromOverall(baseOvr),
    isUserEdited: false,
  };
}

/**
 * Returns the 5 real publicly-sourced draft classes (2027-2031).
 */
export function buildInitialDraftClasses(): Record<number, DraftClassInfo> {
  return buildFiveRealDraftClasses();
}

const PROCEDURAL_FIRST_NAMES = [
  'Marcus', 'Devon', 'Treyvon', 'Kaleb', 'Darius', 'Caleb', 'Jalen', 'Malik', 'Isaiah', 'Noah',
  'Cameron', 'Bryson', 'Micah', 'Jordan', 'Tyson', 'Gavin', 'Landon', 'Xavier', 'Quentin', 'Elijah',
  'Deandre', 'Brayden', 'Nolan', 'Carter', 'Kendall', 'Dominic', 'Roman', 'Ashton', 'Dante', 'Grant',
];

const PROCEDURAL_LAST_NAMES = [
  'Vance', 'Holloway', 'Mercer', 'Callahan', 'Booker', 'Thornton', 'Prescott', 'Galloway', 'Whitaker', 'Redmond',
  'Sutton', 'Bramwell', 'Hargrove', 'Kincaid', 'Caldwell', 'Pritchett', 'Benson', 'Langston', 'Maddox', 'Sterling',
  'Kerrigan', 'Dawkins', 'Cunningham', 'Fletcher', 'Alston', 'Boyd', 'Vaughn', 'Hollis', 'Tatum', 'Raines',
];

const COLLEGES = [
  'Ohio State', 'Georgia', 'Alabama', 'Texas', 'Michigan', 'LSU', 'Oregon', 'Penn State',
  'Notre Dame', 'USC', 'Tennessee', 'Florida State', 'Clemson', 'Oklahoma', 'Miami (FL)', 'Texas A&M',
];

/**
 * Procedural fallback generator for seasons beyond the 5 real classes (2032+),
 * guaranteed not to collide with any existing names passed in `excludeNames`.
 */
export function generateDraftClass(
  draftYear: number = 2027,
  excludeNames: Set<string> = new Set()
): DraftProspect[] {
  const realClasses = buildFiveRealDraftClasses();
  if (realClasses[draftYear]) {
    return realClasses[draftYear].prospects;
  }

  const positions: Position[] = [
    'QB', 'QB', 'QB', 'QB',
    'RB', 'RB', 'RB', 'RB', 'RB',
    'WR', 'WR', 'WR', 'WR', 'WR', 'WR',
    'TE', 'TE', 'TE',
    'OT', 'OT', 'OT', 'OT',
    'OG', 'OG', 'C', 'C',
    'EDGE', 'EDGE', 'EDGE', 'EDGE', 'EDGE',
    'DT', 'DT', 'DT',
    'LB', 'LB', 'LB', 'LB',
    'CB', 'CB', 'CB', 'CB', 'CB',
    'FS', 'SS', 'K', 'P',
  ];

  const prospects: DraftProspect[] = [];
  const used = new Set<string>(excludeNames);

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    let fullName = '';
    for (let attempt = 0; attempt < 40; attempt++) {
      const fName = PROCEDURAL_FIRST_NAMES[(i * 7 + attempt * 3 + draftYear) % PROCEDURAL_FIRST_NAMES.length];
      const lName = PROCEDURAL_LAST_NAMES[(i * 11 + attempt * 5 + draftYear) % PROCEDURAL_LAST_NAMES.length];
      const candidate = `${fName} ${lName}`;
      if (!used.has(candidate.toLowerCase())) {
        fullName = candidate;
        used.add(candidate.toLowerCase());
        break;
      }
    }
    if (!fullName) fullName = `Prospect ${draftYear}-${i + 1}`;

    const college = COLLEGES[(i * 5 + draftYear) % COLLEGES.length];
    const age = 21 + (i % 3);
    const projRound = Math.min(7, Math.floor(i / 6) + 1);
    const baseOvr = 82 - projRound * 3.2 + ((i % 5) - 2);
    const overall = Math.max(64, Math.min(84, Math.round(baseOvr)));
    const potential = Math.max(overall, Math.min(95, overall + 6 + (i % 9)));

    const isSpeed = pos === 'WR' || pos === 'CB' || pos === 'RB';
    const isBig = pos === 'OT' || pos === 'OG' || pos === 'C' || pos === 'DT';
    const forty = isSpeed ? 4.35 + (i % 7) * 0.025 : isBig ? 5.05 + (i % 6) * 0.04 : 4.55 + (i % 6) * 0.04;
    const bench = isBig ? 26 + (i % 10) : 14 + (i % 9);
    const vert = isSpeed ? 36 + (i % 6) : 29 + (i % 6);

    const baseH = isBig ? 76 + (i % 4) : pos === 'TE' ? 75 + (i % 4) : isSpeed ? 70 + (i % 5) : 72 + (i % 4);
    const heightStr = `${Math.floor(baseH / 12)}'${baseH % 12}"`;
    const weightVal = isBig ? 302 + (i % 30) : pos === 'TE' ? 240 + (i % 18) : pos === 'EDGE' ? 246 + (i % 24) : pos === 'LB' ? 226 + (i % 18) : isSpeed ? 186 + (i % 26) : 210 + (i % 20);

    const clamp = (v: number) => Math.max(45, Math.min(99, Math.round(v)));
    const spdAttr = clamp(99 - (forty - 4.22) * 46);
    const strAttr = clamp(50 + bench * 1.45);
    const agiAttr = clamp(88 - (isBig ? 16 : 0) + (i % 6));
    const isOff = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'].includes(pos);

    const attributes: PlayerAttributes = {
      speed: spdAttr,
      strength: strAttr,
      agility: agiAttr,
      awareness: clamp(overall - 2),
      throwPower: pos === 'QB' ? clamp(overall + 8) : 48,
      throwAccuracy: pos === 'QB' ? clamp(overall + 2) : 45,
      carrying: pos === 'RB' ? clamp(overall + 3) : 64,
      breakTackle: pos === 'RB' || pos === 'TE' ? clamp(overall + 2) : 56,
      catching: pos === 'WR' || pos === 'TE' ? clamp(overall + 3) : pos === 'RB' ? clamp(overall - 6) : 48,
      routeRunning: pos === 'WR' ? clamp(overall + 2) : pos === 'TE' ? clamp(overall - 2) : pos === 'RB' ? clamp(overall - 8) : 46,
      passBlock: isBig ? clamp(overall + 3) : pos === 'TE' ? clamp(overall - 6) : 45,
      runBlock: isBig ? clamp(overall + 3) : pos === 'TE' ? clamp(overall - 4) : 45,
      tackle: !isOff ? clamp(overall + (pos === 'LB' ? 4 : -2)) : 42,
      hitPower: !isOff ? clamp(overall) : 42,
      blockShedding: pos === 'DT' || pos === 'EDGE' || pos === 'LB' ? clamp(overall + 3) : 50,
      passRush: pos === 'EDGE' || pos === 'DT' ? clamp(overall + 4) : 46,
      manCoverage: pos === 'CB' ? clamp(overall + 3) : pos === 'FS' || pos === 'SS' ? clamp(overall - 4) : pos === 'LB' ? clamp(overall - 10) : 44,
      zoneCoverage: !isOff ? clamp(overall + (pos === 'LB' ? -4 : 2)) : 44,
      kickPower: pos === 'K' || pos === 'P' ? clamp(overall + 5) : 40,
      kickAccuracy: pos === 'K' || pos === 'P' ? clamp(overall + 1) : 40,
    };

    prospects.push({
      id: `prospect_${draftYear}_${i + 1}`,
      draftYear,
      bigBoardRank: i + 1,
      sourceTag: `${draftYear} Projected Class #${i + 1}`,
      name: fullName,
      college,
      position: pos,
      age,
      height: heightStr,
      weight: weightVal,
      projectedRound: projRound,
      projectedPickRange: projRound === 1 ? 'Round 1 (Pick 1-32)' : `Round ${projRound}`,
      overall,
      potential,
      baseOverall: overall,
      basePotential: potential,
      scoutedOverallGrade: getScoutedGradeFromOverall(overall),
      scoutedTier: 0,
      combine: {
        fortyYardDash: Math.round(forty * 100) / 100,
        benchPressReps: bench,
        verticalJumpInches: Math.round(vert * 10) / 10,
        broadJumpInches: Math.round(112 + (i % 16)),
        threeConeDrillSeconds: Math.round((6.82 + (i % 5) * 0.08) * 100) / 100,
        twentyYardShuttleSeconds: Math.round((4.14 + (i % 5) * 0.06) * 100) / 100,
      },
      collegeStatsSummary: `Standout college contributor for ${college} entering the ${draftYear} NFL Draft.`,
      strengths: ['Explosive athletic traits', 'High football IQ', 'Pro-ready competitiveness'],
      weaknesses: ['Refining consistency under pressure', 'Technique polish at NFL speed'],
      attributes: { ...attributes },
      baseAttributes: { ...attributes },
      isUserEdited: false,
    });
  }

  return prospects.sort((a, b) => b.overall - a.overall).map((p, idx) => ({ ...p, bigBoardRank: idx + 1 }));
}

export function generateInitialDraftPicks(teamIds: string[], year: number = 2027): DraftPick[] {
  const picks: DraftPick[] = [];
  let pickCounter = 1;

  for (let round = 1; round <= 7; round++) {
    for (const tId of teamIds) {
      picks.push({
        id: `pick_${year}_r${round}_${tId}`,
        year,
        round,
        originalTeamId: tId,
        currentTeamId: tId,
        pickNumber: pickCounter++,
      });
    }
  }

  return picks;
}

import { DraftProspect, DraftPick } from '../types/draft';
import { Position } from '../types/player';
import { CoachProfile } from '../types/coach';

const FIRST_NAMES = [
  'Caleb', 'Jayden', 'Drake', 'Marvin', 'Joe', 'Malik', 'Rome', 'Brock', 'JC', 'Taliese',
  'Quinyon', 'Terrion', 'Nate', 'Laiatu', 'Dallas', 'Chop', 'Graham', 'Cooper', 'Kool-Aid',
  'Adonai', 'Keon', 'Braden', 'Jackson', 'Xavier', 'Jeremiah', 'Travis', 'Shedeur', 'Cam',
  'Mason', 'Will', 'Carson', 'Luther', 'Tetairoa', 'Ashton', 'James', 'Quinshon', 'Mykel'
];

const LAST_NAMES = [
  'Williams', 'Daniels', 'Maye', 'Harrison', 'Alt', 'Nabers', 'Odunze', 'Bowers', 'Latham', 'Fuaga',
  'Mitchell', 'Arnold', 'Wiggins', 'Latu', 'Turner', 'Robinson', 'Barton', 'DeJean', 'McKinstry',
  'Mitchell', 'Coleman', 'Fiske', 'Powers-Johnson', 'Worthy', 'Smith', 'Hunter', 'Sanders', 'Ward',
  'Graham', 'Campbell', 'Beck', 'Burden', 'McMillan', 'Jeanty', 'Pearce', 'Judkins', 'Williams'
];

const COLLEGES = [
  'Ohio State', 'Georgia', 'Alabama', 'Texas', 'Michigan', 'LSU', 'Oregon', 'Penn State',
  'Notre Dame', 'USC', 'Tennessee', 'Florida State', 'Clemson', 'Oklahoma', 'Colorado', 'Miami'
];

export function generateDraftClass(): DraftProspect[] {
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
    'FS', 'SS', 'K', 'P'
  ];

  const prospects: DraftProspect[] = [];

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    const fName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    const lName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
    const college = COLLEGES[Math.floor(Math.random() * COLLEGES.length)];
    const age = 21 + Math.floor(Math.random() * 3);

    // Projected round (1 to 7)
    const projRound = Math.min(7, Math.floor(i / 6) + 1);
    
    // Overall rating based roughly on round with variance
    const baseOvr = 82 - (projRound * 3.5) + (Math.random() * 8 - 4);
    const overall = Math.max(62, Math.min(84, Math.round(baseOvr)));
    const potential = Math.max(overall, Math.min(96, overall + Math.floor(Math.random() * 16)));

    // Combine stats
    const isSpeed = pos === 'WR' || pos === 'CB' || pos === 'RB';
    const isBig = pos === 'OT' || pos === 'OG' || pos === 'C' || pos === 'DT';

    const forty = isSpeed ? 4.32 + Math.random() * 0.18 :
                  isBig ? 5.05 + Math.random() * 0.35 : 4.55 + Math.random() * 0.28;
    const bench = isBig ? 26 + Math.floor(Math.random() * 12) : 14 + Math.floor(Math.random() * 10);
    const vert = isSpeed ? 36 + Math.random() * 6 : 28 + Math.random() * 6;

    let grade: DraftProspect['scoutedOverallGrade'] = '?';
    if (overall >= 80) grade = 'A+';
    else if (overall >= 76) grade = 'A';
    else if (overall >= 73) grade = 'B+';
    else if (overall >= 70) grade = 'B';
    else if (overall >= 67) grade = 'C';
    else grade = 'D';

    const baseH = isBig ? 76 + Math.floor(Math.random() * 4) : pos === 'TE' ? 75 + Math.floor(Math.random() * 4) : isSpeed ? 70 + Math.floor(Math.random() * 6) : 72 + Math.floor(Math.random() * 5);
    const heightStr = `${Math.floor(baseH / 12)}'${baseH % 12}"`;
    const weightVal = isBig ? 300 + Math.floor(Math.random() * 35) : pos === 'TE' ? 238 + Math.floor(Math.random() * 22) : pos === 'EDGE' ? 245 + Math.floor(Math.random() * 28) : pos === 'LB' ? 225 + Math.floor(Math.random() * 22) : isSpeed ? 182 + Math.floor(Math.random() * 32) : 210 + Math.floor(Math.random() * 25);

    const clamp = (v: number) => Math.max(45, Math.min(99, Math.round(v)));
    const spdAttr = clamp(99 - (forty - 4.22) * 48);
    const strAttr = clamp(50 + bench * 1.45);
    const agiAttr = clamp(95 - (6.8 + Math.random() * 0.6 - 6.6) * 28);
    const isOff = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'].includes(pos);

    prospects.push({
      id: `prospect_${i + 1}`,
      name: `${fName} ${lName}`,
      college,
      position: pos,
      age,
      height: heightStr,
      weight: weightVal,
      projectedRound: projRound,
      projectedPickRange: projRound === 1 ? 'Round 1 (Pick 1-32)' : `Round ${projRound}`,
      overall,
      potential,
      scoutedOverallGrade: grade,
      scoutedTier: 0, // Starts hidden
      combine: {
        fortyYardDash: Math.round(forty * 100) / 100,
        benchPressReps: bench,
        verticalJumpInches: Math.round(vert * 10) / 10,
        broadJumpInches: Math.round(110 + Math.random() * 20),
        threeConeDrillSeconds: Math.round((6.8 + Math.random() * 0.6) * 100) / 100,
        twentyYardShuttleSeconds: Math.round((4.1 + Math.random() * 0.4) * 100) / 100,
      },
      collegeStatsSummary: `Recorded standout production in senior season with ${college}.`,
      strengths: ['First-step explosiveness', 'Elite football IQ', 'High-motor competitor'],
      weaknesses: ['Needs to improve pad level', 'Technique refinement in pass pro'],
      attributes: {
        speed: spdAttr,
        strength: strAttr,
        agility: agiAttr,
        awareness: clamp(overall - 4 + Math.floor(Math.random() * 8)),
        throwPower: pos === 'QB' ? clamp(overall + 4 + Math.floor(Math.random() * 8)) : 48,
        throwAccuracy: pos === 'QB' ? clamp(overall - 2 + Math.floor(Math.random() * 8)) : 45,
        carrying: pos === 'RB' ? clamp(overall + Math.floor(Math.random() * 6)) : 65,
        breakTackle: pos === 'RB' || pos === 'TE' ? clamp(overall - 2 + Math.floor(Math.random() * 8)) : 58,
        catching: pos === 'WR' || pos === 'TE' ? clamp(overall + Math.floor(Math.random() * 7)) : pos === 'RB' ? clamp(overall - 8 + Math.floor(Math.random() * 8)) : 50,
        routeRunning: pos === 'WR' ? clamp(overall + Math.floor(Math.random() * 7)) : pos === 'TE' ? clamp(overall - 3 + Math.floor(Math.random() * 9)) : pos === 'RB' ? clamp(overall - 10 + Math.floor(Math.random() * 8)) : 48,
        passBlock: isBig ? clamp(overall + Math.floor(Math.random() * 7)) : pos === 'TE' ? clamp(overall - 8 + Math.floor(Math.random() * 8)) : 45,
        runBlock: isBig ? clamp(overall + Math.floor(Math.random() * 7)) : pos === 'TE' ? clamp(overall - 6 + Math.floor(Math.random() * 9)) : 45,
        tackle: !isOff ? clamp(overall + (pos === 'LB' ? 4 : -4) + Math.floor(Math.random() * 7)) : 42,
        hitPower: !isOff ? clamp(overall - 2 + Math.floor(Math.random() * 9)) : 42,
        blockShedding: pos === 'DT' || pos === 'EDGE' || pos === 'LB' ? clamp(overall + Math.floor(Math.random() * 7)) : 52,
        passRush: pos === 'EDGE' || pos === 'DT' ? clamp(overall + 2 + Math.floor(Math.random() * 8)) : 48,
        manCoverage: pos === 'CB' ? clamp(overall + Math.floor(Math.random() * 7)) : pos === 'FS' || pos === 'SS' ? clamp(overall - 5 + Math.floor(Math.random() * 7)) : pos === 'LB' ? clamp(overall - 12 + Math.floor(Math.random() * 10)) : 45,
        zoneCoverage: !isOff ? clamp(overall + (pos === 'LB' ? -5 : 1) + Math.floor(Math.random() * 7)) : 45,
        kickPower: pos === 'K' || pos === 'P' ? clamp(overall + 4) : 40,
        kickAccuracy: pos === 'K' || pos === 'P' ? clamp(overall) : 40,
      },
    });
  }

  return prospects.sort((a, b) => b.overall - a.overall);
}

export function generateInitialDraftPicks(teamIds: string[]): DraftPick[] {
  const picks: DraftPick[] = [];
  let pickCounter = 1;

  for (let round = 1; round <= 7; round++) {
    for (const tId of teamIds) {
      picks.push({
        id: `pick_2026_r${round}_${tId}`,
        year: 2026,
        round,
        originalTeamId: tId,
        currentTeamId: tId,
        pickNumber: pickCounter++,
      });
    }
  }

  return picks;
}

import { Player, formatHeight } from '../types/player';
import { Team } from '../types/team';
import { Gameplan } from '../types/gameplan';
import { GameDifficulty } from '../types/coach';
import { FormationAlignment, PersonnelPackage } from '../types/strategy';
import {
  evaluateCoverageVsOffense,
  evaluateSchemeCoherence,
  generateOpponentGameplan,
} from './schemeMatrix';

export type DefensiveShell = 'Base (4-3/3-4)' | 'Nickel (5 DB)' | 'Dime (6 DB)';
export type ReceiverRole = 'WR1' | 'WR2' | 'WR3' | 'WR4' | 'TE1' | 'TE2' | 'TE3' | 'RB';

export interface MatchupBreakdown {
  id: string;
  category: 'Offense' | 'Defense';
  title: string;
  offLabel: string;
  defLabel: string;
  offScore: number;
  defScore: number;
  edge: number;
  verdict: 'Strong Edge' | 'Favorable' | 'Even' | 'Unfavorable' | 'Mismatch Risk';
  detail: string;
}

export interface OpponentThreat {
  id: string;
  severity: 'Critical' | 'High' | 'Moderate';
  side: 'Opp Offense vs Our Defense' | 'Opp Defense vs Our Offense';
  title: string;
  oppWeaponLabel: string;
  ourVulnerabilityLabel: string;
  rawThreatEdge: number;       // How much advantage opponent has before mitigation (positive = bad for us!)
  currentThreatEdge: number;   // Remaining advantage AFTER your current gameplan mitigations
  isMitigated: boolean;
  mitigationAdvice: string;
  applyLabel: string;
  applyPatch: Partial<Gameplan> & { enableRuleId?: string };
}

export interface RosterAuditSummary {
  strengths: { unit: string; summary: string; keyPlayers: string }[];
  weaknesses: { unit: string; summary: string; keyPlayers: string }[];
  recommendedPhilosophy: string;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Subtle height + weight catch-radius edge on contested throws / red zone.
 * Capped at +/-4.5 so route running, speed, and coverage remain dominant.
 */
export function getContestedCatchSizeEdge(off: Player, def: Player): number {
  const offH = off.heightInches || 73;
  const defH = def.heightInches || 72;
  const offW = off.weightLbs || 205;
  const defW = def.weightLbs || 198;

  const heightEdge = clamp((offH - defH) * 0.55, -3.0, 3.0);
  const weightEdge = clamp((offW - defW) * 0.025, -1.5, 1.5);
  return Math.round((heightEdge + weightEdge) * 10) / 10;
}

/**
 * Subtle mass leverage edge in trench blocks and ballcarrier contact.
 * Capped at +/-3.0 so technique and strength remain primary.
 */
export function getContactMassEdge(offWeightLbs: number, defWeightLbs: number): number {
  return Math.round(clamp((offWeightLbs - defWeightLbs) * 0.03, -3.0, 3.0) * 10) / 10;
}

/**
 * Subtle short-area quickness edge for compact, lighter receivers in open space against heavier defenders.
 */
export function getSpaceQuicknessEdge(off: Player, def: Player): number {
  const diff = (def.weightLbs || 215) - (off.weightLbs || 200);
  if (diff <= 15) return 0;
  return Math.round(clamp(diff * 0.03, 0, 2.0) * 10) / 10;
}

export function isHeavyPersonnel(pkg?: PersonnelPackage): boolean {
  if (!pkg) return false;
  return (
    pkg.startsWith('12 Personnel') ||
    pkg.startsWith('13 Personnel') ||
    pkg.startsWith('21 Personnel') ||
    pkg.startsWith('22 Personnel')
  );
}

export function isLightPersonnel(pkg?: PersonnelPackage): boolean {
  if (!pkg) return false;
  return pkg.startsWith('10 Personnel') || pkg.startsWith('11 Personnel');
}

export function getNaturalDefensiveShell(
  personnel: PersonnelPackage | undefined,
  down: number,
  distance: number
): DefensiveShell {
  if (down === 3 && distance >= 8) return 'Dime (6 DB)';
  if (distance <= 2 && down >= 3) return 'Base (4-3/3-4)';
  if (personnel?.startsWith('10 Personnel')) return 'Dime (6 DB)';
  if (isHeavyPersonnel(personnel)) return 'Base (4-3/3-4)';
  return 'Nickel (5 DB)';
}

export function getOffensiveLinemen(team: Team): Player[] {
  const ots = team.roster.filter(p => p.position === 'OT').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const ogs = team.roster.filter(p => p.position === 'OG').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const cs = team.roster.filter(p => p.position === 'C').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const starters = [...ots.slice(0, 2), ...ogs.slice(0, 2), ...cs.slice(0, 1)];
  if (starters.length >= 5) return starters.slice(0, 5);
  const ol = team.roster
    .filter(p => p.position === 'OT' || p.position === 'OG' || p.position === 'C')
    .sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  return ol.length > 0 ? ol.slice(0, 5) : team.roster.slice(0, 5);
}

export function getFrontSeven(team: Team): { dLine: Player[]; lbs: Player[] } {
  const edges = team.roster.filter(p => p.position === 'EDGE').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const dts = team.roster.filter(p => p.position === 'DT').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  // Active 4-man rotation front first (EDGE1, EDGE2, DT1, DT2), then depth
  const dLine = [...edges.slice(0, 2), ...dts.slice(0, 2), ...edges.slice(2), ...dts.slice(2)];
  const lbs = team.roster.filter(p => p.position === 'LB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  return {
    dLine: dLine.length > 0 ? dLine : team.roster.slice(0, 3),
    lbs: lbs.length > 0 ? lbs : team.roster.slice(0, 2),
  };
}

export function getSecondary(team: Team): { cb1: Player; cb2: Player; slotDb: Player; fs: Player; ss: Player } {
  const cbs = team.roster.filter(p => p.position === 'CB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const fss = team.roster.filter(p => p.position === 'FS').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const sss = team.roster.filter(p => p.position === 'SS').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const fs = fss[0] || cbs[1] || cbs[0] || team.roster[0];
  const ss = sss[0] || fss[1] || fs;
  const cb1 = cbs[0] || fs;
  const cb2 = cbs[1] || cb1;
  const slotDb = cbs[2] || ss || cb2;
  return { cb1, cb2, slotDb, fs, ss };
}

export function getRotatedFrontSeven(
  team: Team,
  useDlSubs: boolean = false,
  useLbSubs: boolean = false
): { dLine: Player[]; lbs: Player[] } {
  const edges = team.roster.filter(p => p.position === 'EDGE').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const dts = team.roster.filter(p => p.position === 'DT').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const lbsAll = team.roster.filter(p => p.position === 'LB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);

  let dLine: Player[];
  if (useDlSubs && (edges.length >= 3 || dts.length >= 3)) {
    // Realistic NFL D-Line Sub Wave: bring in fresh EDGE3/EDGE4 & DT3/DT4 alongside 1 starter anchor
    const subFront: Player[] = [
      edges[2] || edges[0],
      edges[3] || edges[1] || edges[0],
      dts[2] || dts[0],
      dts[3] || dts[1] || dts[0],
    ].filter(Boolean);
    const seen = new Set(subFront.map(p => p.id));
    const rest = [...edges, ...dts].filter(p => !seen.has(p.id));
    dLine = [...subFront, ...rest];
  } else {
    dLine = [...edges.slice(0, 2), ...dts.slice(0, 2), ...edges.slice(2), ...dts.slice(2)];
  }

  let lbs: Player[];
  if (useLbSubs && lbsAll.length >= 3) {
    // Rotate LB3 / LB4 into active snap rotation
    const subLbs = [lbsAll[2], lbsAll[3] || lbsAll[0], lbsAll[1], lbsAll[0]].filter(Boolean);
    const seen = new Set<string>();
    lbs = subLbs.filter(p => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
    for (const p of lbsAll) {
      if (!seen.has(p.id)) lbs.push(p);
    }
  } else {
    lbs = lbsAll;
  }

  return {
    dLine: dLine.length > 0 ? dLine : team.roster.slice(0, 3),
    lbs: lbs.length > 0 ? lbs : team.roster.slice(0, 2),
  };
}

export function getRotatedSecondary(
  team: Team,
  useDbSubs: boolean = false
): { cb1: Player; cb2: Player; slotDb: Player; fs: Player; ss: Player } {
  const cbs = team.roster.filter(p => p.position === 'CB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const fss = team.roster.filter(p => p.position === 'FS').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const sss = team.roster.filter(p => p.position === 'SS').sort((a, b) => a.depthChartOrder - b.depthChartOrder);

  if (useDbSubs) {
    const cb1 = cbs[2] || cbs[0] || fss[0] || team.roster[0];
    const cb2 = cbs[3] || cbs[1] || cb1;
    const slotDb = cbs[4] || cbs[2] || sss[1] || cb2;
    const fs = fss[1] || fss[0] || cb2;
    const ss = sss[1] || sss[0] || fs;
    return { cb1, cb2, slotDb, fs, ss };
  }

  const fs = fss[0] || cbs[1] || cbs[0] || team.roster[0];
  const ss = sss[0] || fss[1] || fs;
  const cb1 = cbs[0] || fs;
  const cb2 = cbs[1] || cb1;
  const slotDb = cbs[2] || ss || cb2;
  return { cb1, cb2, slotDb, fs, ss };
}

export interface UnitDepthSummary {
  unit: 'rb' | 'wr' | 'te' | 'dl' | 'lb' | 'db';
  label: string;
  startersSummary: string;
  backupsSummary: string;
  starterAvgOvr: number;
  backupAvgOvr: number;
  dropOff: number;
  verdict: 'Deep Bench — Ideal for Heavy Rotation' | 'Solid Depth — Balanced Rotation' | 'Thin Depth — Risky to Over-Rotate';
}

export function evaluateUnitDepthQuality(team: Team): Record<'rb' | 'wr' | 'te' | 'dl' | 'lb' | 'db', UnitDepthSummary> {
  const byPos = (positions: Player['position'][]) =>
    team.roster
      .filter(p => positions.includes(p.position))
      .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall);

  const build = (
    unit: 'rb' | 'wr' | 'te' | 'dl' | 'lb' | 'db',
    label: string,
    starters: Player[],
    backups: Player[]
  ): UnitDepthSummary => {
    const sAvg = starters.length ? Math.round(starters.reduce((s, p) => s + p.overall, 0) / starters.length) : 70;
    const bAvg = backups.length ? Math.round(backups.reduce((s, p) => s + p.overall, 0) / backups.length) : 64;
    const dropOff = Math.max(0, sAvg - bAvg);
    const verdict =
      bAvg >= 75 || (bAvg >= 73 && dropOff <= 8)
        ? 'Deep Bench — Ideal for Heavy Rotation'
        : bAvg >= 70 && dropOff <= 12
        ? 'Solid Depth — Balanced Rotation'
        : 'Thin Depth — Risky to Over-Rotate';
    return {
      unit,
      label,
      startersSummary: starters.slice(0, 2).map(p => `${p.name.split(' ').slice(-1)[0]} (${p.overall})`).join(', ') || '—',
      backupsSummary: backups.slice(0, 2).map(p => `${p.name.split(' ').slice(-1)[0]} (${p.overall})`).join(', ') || 'None',
      starterAvgOvr: sAvg,
      backupAvgOvr: bAvg,
      dropOff,
      verdict,
    };
  };

  const rbs = byPos(['RB']);
  const wrs = byPos(['WR']);
  const tes = byPos(['TE']);
  const edges = byPos(['EDGE']);
  const dts = byPos(['DT']);
  const lbs = byPos(['LB']);
  const cbs = byPos(['CB']);
  const safs = [...byPos(['FS']), ...byPos(['SS'])].sort((a, b) => a.depthChartOrder - b.depthChartOrder);

  return {
    rb: build('rb', 'Running Backs', rbs.slice(0, 1), rbs.slice(1, 3)),
    wr: build('wr', 'Wide Receivers', wrs.slice(0, 3), wrs.slice(3, 5)),
    te: build('te', 'Tight Ends', tes.slice(0, 1), tes.slice(1, 3)),
    dl: build('dl', 'Defensive Line (EDGE / DT)', [...edges.slice(0, 2), ...dts.slice(0, 2)], [...edges.slice(2, 4), ...dts.slice(2, 4)]),
    lb: build('lb', 'Linebackers', lbs.slice(0, 2), lbs.slice(2, 4)),
    db: build('db', 'Defensive Backs (CB / S)', [...cbs.slice(0, 2), ...safs.slice(0, 2)], [...cbs.slice(2, 4), ...safs.slice(2, 4)]),
  };
}

function pickWeightedPlayer(candidates: { player: Player; weight: number }[]): Player {
  const valid = candidates.filter(c => c.player && c.weight > 0);
  const total = valid.reduce((sum, c) => sum + c.weight, 0);
  if (total <= 0) return candidates[0].player;
  let roll = Math.random() * total;
  for (const c of valid) {
    roll -= c.weight;
    if (roll <= 0) return c.player;
  }
  return valid[valid.length - 1].player;
}

/**
 * Distributes rush tackles realistically across the defensive front, LBs, and secondary
 * based on depth of the run AND active sub-rotation waves (so DL/LB/DB backups log real tackles!).
 */
export function selectRunTackler(
  defTeam: Team,
  defShell: DefensiveShell,
  yardsGained: number,
  subs?: { dl?: boolean; lb?: boolean; db?: boolean }
): Player {
  const { dLine, lbs } = getRotatedFrontSeven(defTeam, Boolean(subs?.dl), Boolean(subs?.lb));
  const { cb1, cb2, slotDb, fs, ss } = getRotatedSecondary(defTeam, Boolean(subs?.db));

  const activeDl = dLine.slice(0, 4);
  const activeLbs = defShell === 'Base (4-3/3-4)' ? lbs.slice(0, 3) : defShell === 'Nickel (5 DB)' ? lbs.slice(0, 2) : lbs.slice(0, 1);

  const candidates: { player: Player; weight: number }[] = [];

  if (yardsGained <= 1) {
    activeDl.forEach((p, idx) => {
      const skill = (p.attributes.blockShedding ?? 74) * 0.6 + (p.attributes.tackle ?? 74) * 0.4;
      candidates.push({ player: p, weight: (idx < 2 ? 22 : 26) * (skill / 78) });
    });
    activeLbs.forEach((p, idx) => {
      const skill = (p.attributes.tackle ?? 76) * 0.6 + (p.attributes.blockShedding ?? 72) * 0.4;
      candidates.push({ player: p, weight: (idx === 0 ? 18 : 13) * (skill / 78) });
    });
    candidates.push({ player: ss, weight: 9 });
  } else if (yardsGained <= 7) {
    activeDl.forEach(p => {
      const skill = (p.attributes.tackle ?? 74) * 0.5 + p.attributes.speed * 0.5;
      candidates.push({ player: p, weight: 10 * (skill / 78) });
    });
    activeLbs.forEach((p, idx) => {
      const skill = (p.attributes.tackle ?? 78) * 0.6 + p.attributes.speed * 0.4;
      const roleMult = idx === 0 ? 22 : idx === 1 ? 18 : 13;
      candidates.push({ player: p, weight: roleMult * (skill / 78) });
    });
    candidates.push({ player: ss, weight: 17 * ((ss.attributes.tackle ?? 75) / 76) });
    candidates.push({ player: fs, weight: 10 });
    candidates.push({ player: cb1, weight: 6 });
    candidates.push({ player: cb2, weight: 6 });
    if (defShell !== 'Base (4-3/3-4)') candidates.push({ player: slotDb, weight: 8 });
  } else {
    candidates.push({ player: fs, weight: 28 });
    candidates.push({ player: ss, weight: 26 });
    candidates.push({ player: cb1, weight: 16 });
    candidates.push({ player: cb2, weight: 16 });
    if (defShell !== 'Base (4-3/3-4)') candidates.push({ player: slotDb, weight: 12 });
    activeLbs.slice(0, 2).forEach(p => candidates.push({ player: p, weight: 9 }));
  }

  return pickWeightedPlayer(candidates);
}

/**
 * Distributes pass-completion tackles realistically between the primary coverage defender
 * and rallying safeties/LBs/CBs, honoring active LB/DB sub-rotation waves.
 */
export function selectPassTackler(
  primaryDefender: Player,
  defTeam: Team,
  yardsGained: number,
  subs?: { lb?: boolean; db?: boolean }
): Player {
  const { lbs } = getRotatedFrontSeven(defTeam, false, Boolean(subs?.lb));
  const { cb1, cb2, slotDb, fs, ss } = getRotatedSecondary(defTeam, Boolean(subs?.db));
  const candidates: { player: Player; weight: number }[] = [
    { player: primaryDefender, weight: yardsGained <= 12 ? 52 : 38 },
    { player: fs, weight: yardsGained >= 12 ? 26 : 12 },
    { player: ss, weight: yardsGained >= 8 ? 22 : 16 },
    { player: cb1, weight: primaryDefender.id === cb1.id ? 0 : 8 },
    { player: cb2, weight: primaryDefender.id === cb2.id ? 0 : 8 },
    { player: slotDb, weight: primaryDefender.id === slotDb.id ? 0 : 8 },
  ];
  lbs.slice(0, 2).forEach((lb, idx) => {
    if (lb.id !== primaryDefender.id) {
      candidates.push({ player: lb, weight: yardsGained <= 10 ? (idx === 0 ? 12 : 10) : 5 });
    }
  });
  return pickWeightedPlayer(candidates);
}

/**
 * Distributes sacks realistically across the active pass-rush wave (starters OR rotated EDGE3/EDGE4/DT3/DT4)
 * plus blitzing LBs/DBs weighted by passRush & speed.
 */
export function selectPassRusherSacker(
  defTeam: Team,
  blitzRate: string,
  speedRushActive: boolean,
  subs?: { dl?: boolean; lb?: boolean; db?: boolean }
): Player {
  const { dLine, lbs } = getRotatedFrontSeven(defTeam, Boolean(subs?.dl), Boolean(subs?.lb));
  const { ss, slotDb } = getRotatedSecondary(defTeam, Boolean(subs?.db));

  const activeFront = dLine.slice(0, 4);
  const isHeavyBlitz = blitzRate.includes('Aggressive') || blitzRate.includes('House');
  const isBalancedBlitz = blitzRate.includes('Balanced');

  const candidates: { player: Player; weight: number }[] = activeFront.map((p, idx) => {
    const pmv = p.attributes.passRush ?? 70;
    const spd = p.attributes.speed;
    const rushScore = Math.max(10, pmv * 0.72 + spd * 0.28 - 55);
    const snapShare = idx < 2 ? 1.18 : 0.88;
    const speedBonus = speedRushActive && p.position === 'EDGE' ? 1.25 : 1.0;
    return { player: p, weight: Math.pow(rushScore, 1.45) * snapShare * speedBonus };
  });

  const blitzMult = isHeavyBlitz ? 0.85 : isBalancedBlitz ? 0.42 : 0.16;
  lbs.slice(0, 2).forEach(lb => {
    const lbRush = Math.max(8, (lb.attributes.passRush ?? 65) * 0.65 + lb.attributes.speed * 0.35 - 52);
    candidates.push({ player: lb, weight: Math.pow(lbRush, 1.2) * blitzMult });
  });
  if (isHeavyBlitz) {
    candidates.push({ player: ss, weight: 14 });
    candidates.push({ player: slotDb, weight: 12 });
  }

  return pickWeightedPlayer(candidates);
}

/**
 * Creates a realistic emergency blocking TE3 when a team deploys 13 Personnel without 3 TEs rostered.
 */
function makeEmergencyBlockingTe(teamId: string): Player {
  return {
    id: `${teamId}_te3_emergency`,
    name: 'Backup Blocking TE3',
    position: 'TE',
    age: 26,
    heightInches: 77,
    weightLbs: 262,
    overall: 66,
    potential: 68,
    depthChartOrder: 3,
    morale: 80,
    stamina: 85,
    injuryStatus: 'Healthy',
    schemeFit: 'Neutral',
    contract: { salaryPerYear: 1.1, yearsRemaining: 1, guaranteed: 0.5, totalValue: 1.1 },
    attributes: {
      speed: 70,
      strength: 80,
      agility: 68,
      awareness: 68,
      catching: 67,
      routeRunning: 62,
      breakTackle: 68,
      runBlock: 75,
      passBlock: 73,
    },
    stats: {
      gamesPlayed: 0, passYards: 0, passTDs: 0, interceptionsThrown: 0,
      rushAttempts: 0, rushYards: 0, rushTDs: 0, receptions: 0, targets: 0,
      recYards: 0, recTDs: 0, tackles: 0, sacks: 0, interceptions: 0,
      forcedFumbles: 0, fgMade: 0, fgAtt: 0,
    },
  };
}

export function getSkillPlayers(team: Team) {
  const qbs = team.roster.filter(p => p.position === 'QB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const rbs = team.roster.filter(p => p.position === 'RB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const wrs = team.roster.filter(p => p.position === 'WR').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const tes = team.roster.filter(p => p.position === 'TE').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const ks = team.roster.filter(p => p.position === 'K');

  return {
    qb: qbs[0] || team.roster[0],
    rb1: rbs[0] || team.roster[1] || team.roster[0],
    rb2: rbs[1] || rbs[0] || team.roster[1] || team.roster[0],
    wr1: wrs[0] || team.roster[2] || team.roster[0],
    wr2: wrs[1] || wrs[0] || team.roster[2] || team.roster[0],
    wr3: wrs[2] || wrs[1] || wrs[0] || team.roster[2] || team.roster[0],
    wr4: wrs[3] || wrs[2] || wrs[1] || wrs[0] || team.roster[2] || team.roster[0],
    te1: tes[0] || makeEmergencyBlockingTe(team.id),
    te2: tes[1] || makeEmergencyBlockingTe(team.id),
    te3: tes[2] || makeEmergencyBlockingTe(team.id),
    k: ks[0] || team.roster[team.roster.length - 1],
  };
}

/**
 * Returns which skill receiver roles are ACTUALLY on the field for a given personnel package!
 * Prevents ghost WR2/WR3/WR4 targets when running 13/22 personnel, or ghost TE targets in 10 personnel.
 */
export function getEligibleReceiverRoles(pkg: PersonnelPackage): ReceiverRole[] {
  if (pkg.startsWith('13 ')) return ['WR1', 'TE1', 'TE2', 'TE3', 'RB'];
  if (pkg.startsWith('22 ')) return ['WR1', 'TE1', 'TE2', 'RB'];
  if (pkg.startsWith('12 ')) return ['WR1', 'WR2', 'TE1', 'TE2', 'RB'];
  if (pkg.startsWith('21 ')) return ['WR1', 'WR2', 'TE1', 'RB'];
  if (pkg.startsWith('10 ')) return ['WR1', 'WR2', 'WR3', 'WR4', 'RB'];
  return ['WR1', 'WR2', 'WR3', 'TE1', 'RB']; // 11 Personnel
}

export function assignCoverageDefender(
  receiverRole: ReceiverRole,
  defTeam: Team,
  shell: DefensiveShell,
  alignment: FormationAlignment,
  subs?: { lb?: boolean; db?: boolean }
): { defender: Player; coverageRole: string } {
  const { cb1, cb2, slotDb, ss } = getRotatedSecondary(defTeam, Boolean(subs?.db));
  const { lbs } = getRotatedFrontSeven(defTeam, false, Boolean(subs?.lb));
  const lb1 = lbs[0] || ss;
  const lb2 = lbs[1] || lb1;
  const dbTag = subs?.db ? ' (Sub)' : '';
  const lbTag = subs?.lb ? ' (Sub)' : '';

  if (receiverRole === 'WR1') return { defender: cb1, coverageRole: `CB1${dbTag}` };
  if (receiverRole === 'WR2') return { defender: cb2, coverageRole: `CB2${dbTag}` };
  if (receiverRole === 'WR3') {
    if (shell === 'Base (4-3/3-4)') return { defender: lb2, coverageRole: `Base LB${lbTag} in Slot` };
    return { defender: slotDb, coverageRole: `Nickel DB${dbTag}` };
  }
  if (receiverRole === 'WR4') {
    if (shell === 'Dime (6 DB)') return { defender: ss, coverageRole: `Dime DB${dbTag}` };
    if (shell === 'Nickel (5 DB)') return { defender: lb2, coverageRole: `Nickel LB${lbTag} Flexed` };
    return { defender: lb1, coverageRole: `Base LB${lbTag} Flexed vs 4WR` };
  }
  if (receiverRole === 'TE1') {
    if (shell === 'Base (4-3/3-4)') {
      return { defender: lb1, coverageRole: alignment === 'Spread / Empty' ? `Base LB${lbTag} Flexed` : `Base LB${lbTag}` };
    }
    if (shell === 'Dime (6 DB)') return { defender: ss, coverageRole: `Dime Safety${dbTag}` };
    return { defender: alignment === 'Spread / Empty' ? slotDb : ss, coverageRole: alignment === 'Spread / Empty' ? `Nickel DB${dbTag}` : `Strong Safety${dbTag}` };
  }
  if (receiverRole === 'TE2') {
    if (shell === 'Base (4-3/3-4)') return { defender: lb2, coverageRole: `Base LB2${lbTag}` };
    return { defender: ss, coverageRole: `Nickel Safety${dbTag}` };
  }
  if (receiverRole === 'TE3') {
    return { defender: lb2, coverageRole: `Box LB${lbTag}` };
  }
  if (shell === 'Dime (6 DB)') return { defender: lb1, coverageRole: `Dime LB${lbTag}` };
  return { defender: lb2, coverageRole: `LB${lbTag} vs Backfield` };
}

/**
 * Evaluates Pass Protection vs Pass Rush using granular OL/DL attributes + subtle mass leverage.
 * NEVER uses player.overall.
 */
export function evaluatePassProtection(
  offTeam: Team,
  defTeam: Team,
  options: {
    alignment: FormationAlignment;
    personnel: PersonnelPackage;
    blitzRate: string;
    speedRushActive: boolean;
    playActionBonus?: number;
    schemeOffMod?: number;
    schemeDefMod?: number;
    fatiguePenaltyDef?: number;
    useDlSubs?: boolean;
  }
): { offScore: number; defScore: number; edge: number; topRusher: Player; weakestOl: Player; topBlocker: Player } {
  const ol = getOffensiveLinemen(offTeam);
  const { dLine, lbs } = getRotatedFrontSeven(defTeam, Boolean(options.useDlSubs), false);
  const skill = getSkillPlayers(offTeam);

  const olAvgPassBlock = ol.reduce((s, p) => s + (p.attributes.passBlock ?? 72), 0) / ol.length;
  const olAvgStrength = ol.reduce((s, p) => s + p.attributes.strength, 0) / ol.length;
  const olAvgAwareness = ol.reduce((s, p) => s + p.attributes.awareness, 0) / ol.length;
  const olAvgAgility = ol.reduce((s, p) => s + p.attributes.agility, 0) / ol.length;
  const olAvgWeight = ol.reduce((s, p) => s + (p.weightLbs || 312), 0) / ol.length;

  let offScore = olAvgPassBlock * 0.58 + olAvgStrength * 0.18 + olAvgAwareness * 0.14 + olAvgAgility * 0.10;

  // Extra max-protect chip help ONLY applies when NOT in Spread / Empty!
  if (options.alignment === 'Condensed / Heavy Box') {
    const tePbk = skill.te1.attributes.passBlock ?? 68;
    offScore += clamp((tePbk - 68) * 0.16 + 3.0, 1.5, 5.5);
  } else if (options.alignment === 'Balanced' && isHeavyPersonnel(options.personnel)) {
    const tePbk = skill.te1.attributes.passBlock ?? 68;
    offScore += clamp((tePbk - 68) * 0.12 + 1.2, 0.2, 3.0);
  } else if (options.alignment === 'Spread / Empty') {
    offScore -= 2.5; // Pure 5-man protection — no RB/TE chip help!
  }

  offScore += options.playActionBonus || 0;
  offScore += options.schemeOffMod || 0;

  const rushers = [...dLine];
  if (options.speedRushActive && !options.useDlSubs && rushers.length > 0) {
    rushers.sort((a, b) => (b.attributes.passRush ?? 70) + b.attributes.speed * 0.5 - ((a.attributes.passRush ?? 70) + a.attributes.speed * 0.5));
  }
  const activeRushers = rushers.slice(0, 4);
  const dlAvgPassRush = activeRushers.reduce((s, p) => s + (p.attributes.passRush ?? 72), 0) / activeRushers.length;
  const dlAvgSpeed = activeRushers.reduce((s, p) => s + p.attributes.speed, 0) / activeRushers.length;
  const dlAvgStrength = activeRushers.reduce((s, p) => s + p.attributes.strength, 0) / activeRushers.length;
  const dlAvgWeight = activeRushers.reduce((s, p) => s + (p.weightLbs || 275), 0) / activeRushers.length;

  let defScore = dlAvgPassRush * 0.58 + dlAvgSpeed * 0.22 + dlAvgStrength * 0.20;

  const massEdge = getContactMassEdge(olAvgWeight, dlAvgWeight);
  offScore += massEdge * 0.6;

  if (options.blitzRate.includes('Aggressive')) defScore += 3.0;
  else if (options.blitzRate.includes('House')) defScore += 4.5;
  else if (options.blitzRate.includes('Conservative')) defScore -= 2.0;

  if (options.speedRushActive) {
    const speedVsAgi = clamp((dlAvgSpeed - olAvgAgility) * 0.22, -1.5, 4.0);
    defScore += 2.2 + speedVsAgi;
  }

  defScore += options.schemeDefMod || 0;
  defScore -= options.fatiguePenaltyDef || 0;

  const topRusher = [...activeRushers, ...lbs.slice(0, 2)].sort(
    (a, b) => ((b.attributes.passRush ?? 65) + b.attributes.speed * 0.2) - ((a.attributes.passRush ?? 65) + a.attributes.speed * 0.2)
  )[0] || defTeam.roster[0];
  const sortedOl = [...ol].sort((a, b) => (b.attributes.passBlock ?? 70) - (a.attributes.passBlock ?? 70));
  const topBlocker = sortedOl[0] || ol[0];
  const weakestOl = sortedOl[sortedOl.length - 1] || ol[0];

  return {
    offScore: Math.round(offScore * 10) / 10,
    defScore: Math.round(defScore * 10) / 10,
    edge: Math.round((offScore - defScore) * 10) / 10,
    topRusher,
    weakestOl,
    topBlocker,
  };
}

/**
 * Evaluates Run Blocking & Ballcarrier vs Defensive Front Seven using granular attributes + subtle mass leverage.
 * NEVER uses player.overall.
 */
export function evaluateRunMatchup(
  offTeam: Team,
  defTeam: Team,
  rb: Player,
  options: {
    personnel: PersonnelPackage;
    alignment: FormationAlignment;
    defShell: DefensiveShell;
    stopTheRunPriority: boolean;
    heavyBoxPowerActive: boolean;
    schemeOffMod?: number;
    schemeDefMod?: number;
    fatiguePenaltyDef?: number;
    useDlSubs?: boolean;
    useLbSubs?: boolean;
    useDbSubs?: boolean;
  }
): { trenchEdge: number; ballcarrierEdge: number; totalEdge: number; offScore: number; defScore: number; keyDefender: Player } {
  const ol = getOffensiveLinemen(offTeam);
  const { dLine, lbs } = getRotatedFrontSeven(defTeam, Boolean(options.useDlSubs), Boolean(options.useLbSubs));
  const { ss, cb2 } = getRotatedSecondary(defTeam, Boolean(options.useDbSubs));
  const skill = getSkillPlayers(offTeam);

  const olRunBlock = ol.reduce((s, p) => s + (p.attributes.runBlock ?? 72), 0) / ol.length;
  const olStrength = ol.reduce((s, p) => s + p.attributes.strength, 0) / ol.length;
  const olAwareness = ol.reduce((s, p) => s + p.attributes.awareness, 0) / ol.length;
  const olWeight = ol.reduce((s, p) => s + (p.weightLbs || 312), 0) / ol.length;

  let blockersScore = olRunBlock * 0.60 + olStrength * 0.25 + olAwareness * 0.15;

  if (options.alignment !== 'Spread / Empty' && (isHeavyPersonnel(options.personnel) || options.alignment === 'Condensed / Heavy Box')) {
    const teRbk = skill.te1.attributes.runBlock ?? 68;
    const teStr = skill.te1.attributes.strength;
    blockersScore += clamp(((teRbk * 0.7 + teStr * 0.3) - 72) * 0.22 + 2.0, -1.0, 5.0);
  }
  if (options.heavyBoxPowerActive && options.alignment !== 'Spread / Empty' && (isHeavyPersonnel(options.personnel) || options.alignment === 'Condensed / Heavy Box')) {
    blockersScore += 2.6;
  }
  blockersScore += options.schemeOffMod || 0;

  const boxDefenders: Player[] =
    options.defShell === 'Base (4-3/3-4)'
      ? [...dLine.slice(0, 4), ...lbs.slice(0, 2)]
      : options.defShell === 'Nickel (5 DB)'
        ? [...dLine.slice(0, 3), lbs[0] || dLine[0], ss]
        : [...dLine.slice(0, 3), ss, cb2];

  const defBlockShed = boxDefenders.reduce((s, p) => s + (p.attributes.blockShedding ?? 65), 0) / boxDefenders.length;
  const defStrength = boxDefenders.reduce((s, p) => s + p.attributes.strength, 0) / boxDefenders.length;
  const defTackle = boxDefenders.reduce((s, p) => s + (p.attributes.tackle ?? 70), 0) / boxDefenders.length;
  const defWeight = boxDefenders.reduce((s, p) => s + (p.weightLbs || 255), 0) / boxDefenders.length;

  let frontScore = defBlockShed * 0.45 + defStrength * 0.25 + defTackle * 0.30;

  if (options.defShell === 'Base (4-3/3-4)') frontScore += 2.2;
  if (options.defShell === 'Nickel (5 DB)' && isHeavyPersonnel(options.personnel)) frontScore -= 3.0;
  if (options.defShell === 'Dime (6 DB)') frontScore -= 5.0;
  if (options.stopTheRunPriority) frontScore += 3.2;
  frontScore += options.schemeDefMod || 0;

  const trenchMassEdge = getContactMassEdge(olWeight, defWeight);
  const trenchEdge = (blockersScore + trenchMassEdge) - (frontScore - (options.fatiguePenaltyDef || 0));

  const keyDefender = lbs[0] || dLine[0] || ss;
  const rbScore =
    (rb.attributes.breakTackle ?? 74) * 0.38 +
    rb.attributes.speed * 0.28 +
    rb.attributes.agility * 0.22 +
    rb.attributes.awareness * 0.12 +
    getContactMassEdge(rb.weightLbs || 212, keyDefender.weightLbs || 230) * 0.65;

  const tacklerScore =
    (keyDefender.attributes.tackle ?? 74) * 0.45 +
    (keyDefender.attributes.hitPower ?? 72) * 0.20 +
    keyDefender.attributes.speed * 0.20 +
    keyDefender.attributes.agility * 0.15;

  const ballcarrierEdge = rbScore - tacklerScore;
  const totalEdge = trenchEdge * 0.62 + ballcarrierEdge * 0.38;

  return {
    trenchEdge: Math.round(trenchEdge * 10) / 10,
    ballcarrierEdge: Math.round(ballcarrierEdge * 10) / 10,
    totalEdge: Math.round(totalEdge * 10) / 10,
    offScore: Math.round((blockersScore * 0.62 + rbScore * 0.38) * 10) / 10,
    defScore: Math.round((frontScore * 0.62 + tacklerScore * 0.38) * 10) / 10,
    keyDefender,
  };
}

/**
 * Evaluates a 1-on-1 Receiving Matchup using granular attributes + subtle height/weight physics + scheme mods.
 * NEVER uses player.overall.
 */
export function evaluateReceivingMatchup(
  receiver: Player,
  defender: Player,
  coverageShell: 'Man' | 'Zone',
  options: {
    isRedZone?: boolean;
    boundarySizeIsoActive?: boolean;
    slotMotionActive?: boolean;
    tempoShiftAdvantage?: boolean;
    bracketHelpDefender?: Player;
    schemeOffMod?: number;
    schemeDefMod?: number;
    fatiguePenaltyDef?: number;
  }
): {
  separationEdge: number;
  sizeEdge: number;
  totalEdge: number;
  offScore: number;
  defScore: number;
  reasonTag: string;
} {
  const recRoute = receiver.attributes.routeRunning ?? 70;
  const recSpeed = receiver.attributes.speed;
  const recAgi = receiver.attributes.agility;
  const recCatch = receiver.attributes.catching ?? 72;
  const recAwr = receiver.attributes.awareness;

  const defCov = coverageShell === 'Man'
    ? (defender.attributes.manCoverage ?? 68)
    : (defender.attributes.zoneCoverage ?? 70);
  const defSpeed = defender.attributes.speed;
  const defAgi = defender.attributes.agility;
  const defAwr = defender.attributes.awareness;

  let offSep = recRoute * 0.42 + recSpeed * 0.28 + recAgi * 0.20 + recAwr * 0.10;
  let defSep = defCov * 0.48 + defSpeed * 0.24 + defAgi * 0.16 + defAwr * 0.12;

  const quickEdge = getSpaceQuicknessEdge(receiver, defender);
  offSep += quickEdge;

  const rawSizeEdge = getContestedCatchSizeEdge(receiver, defender);
  const sizeWeight = options.isRedZone || options.boundarySizeIsoActive ? 1.15 : 0.75;
  const sizeEdge = Math.round(rawSizeEdge * sizeWeight * 10) / 10;

  const catchComponent = (recCatch - defCov) * 0.22;

  let tacticalMod = (options.schemeOffMod || 0) - (options.schemeDefMod || 0);
  let reasonTag = `${receiver.position} vs ${defender.position}`;

  if (options.tempoShiftAdvantage) {
    tacticalMod += 2.6;
    reasonTag = `No-Huddle Lock (${receiver.position} vs ${defender.position})`;
  }
  if (options.slotMotionActive && recAgi >= defAgi) {
    tacticalMod += 2.5;
    reasonTag = `Orbit Motion Leverage`;
  }
  if (options.boundarySizeIsoActive && rawSizeEdge > 0.8) {
    tacticalMod += 2.0;
    reasonTag = `Boundary Size ISO (${formatHeight(receiver.heightInches)} vs ${formatHeight(defender.heightInches)})`;
  }
  if (options.bracketHelpDefender) {
    const fsZone = options.bracketHelpDefender.attributes.zoneCoverage ?? 78;
    const fsAwr = options.bracketHelpDefender.attributes.awareness;
    defSep += clamp(((fsZone + fsAwr) / 2 - 68) * 0.25 + 4.0, 3.0, 8.5);
    reasonTag = `Bracket Double (${defender.name} + ${options.bracketHelpDefender.name})`;
  }

  defSep -= options.fatiguePenaltyDef || 0;

  const separationEdge = Math.round((offSep - defSep) * 10) / 10;
  const totalEdge = Math.round((separationEdge + sizeEdge + catchComponent + tacticalMod) * 10) / 10;

  return {
    separationEdge,
    sizeEdge,
    totalEdge,
    offScore: Math.round((offSep + Math.max(0, sizeEdge) + Math.max(0, tacticalMod)) * 10) / 10,
    defScore: Math.round(defSep * 10) / 10,
    reasonTag,
  };
}

function getVerdict(edge: number): MatchupBreakdown['verdict'] {
  if (edge >= 6.5) return 'Strong Edge';
  if (edge >= 2.0) return 'Favorable';
  if (edge > -2.0) return 'Even';
  if (edge > -6.5) return 'Unfavorable';
  return 'Mismatch Risk';
}

/**
 * Generates live pre-game Matchup Preview cards reflecting BOTH roster attributes
 * AND scheme coherence / coverage-vs-offense counters!
 */
export function previewGameplanMatchups(
  userTeam: Team,
  oppTeam: Team,
  gameplan: Gameplan,
  difficulty: GameDifficulty = 'Medium'
): MatchupBreakdown[] {
  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(oppTeam);
  const oppGp = generateOpponentGameplan(oppTeam, userTeam, gameplan, difficulty);

  const userCoherence = evaluateSchemeCoherence(gameplan, userTeam);
  const oppCoherence = evaluateSchemeCoherence(oppGp, oppTeam);

  const userOffVsOppDef = evaluateCoverageVsOffense(
    gameplan.offensiveStyle,
    gameplan.personnelPackage,
    gameplan.formationAlignment || 'Balanced',
    oppGp.defensivePrimaryCoverage,
    oppGp.defensiveBlitzRate
  );
  const oppOffVsUserDef = evaluateCoverageVsOffense(
    oppGp.offensiveStyle,
    oppGp.personnelPackage,
    oppGp.formationAlignment || 'Balanced',
    gameplan.defensivePrimaryCoverage,
    gameplan.defensiveBlitzRate
  );

  const alignment: FormationAlignment = gameplan.formationAlignment || 'Balanced';
  const personnel = gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)';
  const rules = gameplan.activeSubStrategyRuleIds || [];
  const isNoHuddle =
    gameplan.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
    gameplan.tempo === 'Up-Tempo (Hurry-Up)';
  const tempoShiftActive = isNoHuddle && rules.includes('sub_tempo_formation_shift');

  let oppShell = getNaturalDefensiveShell(personnel, 1, 10);
  if (tempoShiftActive && isHeavyPersonnel(personnel) && alignment === 'Spread / Empty') {
    oppShell = 'Base (4-3/3-4)';
  } else if (tempoShiftActive && isLightPersonnel(personnel) && alignment === 'Condensed / Heavy Box') {
    oppShell = 'Nickel (5 DB)';
  }

  // 1. Pass Protection vs Opponent Pass Rush
  const passPro = evaluatePassProtection(userTeam, oppTeam, {
    alignment,
    personnel,
    blitzRate: oppGp.defensiveBlitzRate,
    speedRushActive: oppGp.activeSubStrategyRuleIds.includes('sub_nascar_pass_rush'),
    playActionBonus: gameplan.offensiveStyle === 'Play Action Heavy' && alignment !== 'Spread / Empty' ? 2.0 : 0,
    schemeOffMod: userCoherence.offPassProMod,
    schemeDefMod: oppCoherence.defPassRushMod + userOffVsOppDef.passRushMod,
  });

  // 2. Run Blocking & RB vs Front
  const runMatch = evaluateRunMatchup(userTeam, oppTeam, userSkill.rb1, {
    personnel,
    alignment,
    defShell: oppShell,
    stopTheRunPriority: oppGp.stopTheRunPriority,
    heavyBoxPowerActive: rules.includes('sub_heavy_box_power'),
    schemeOffMod: userCoherence.offRunMod,
    schemeDefMod: oppCoherence.defRunMod + userOffVsOppDef.runDefenseMod,
  });

  // 3. WR1 vs Opp CB1
  const oppCovManZone: 'Man' | 'Zone' =
    oppGp.defensivePrimaryCoverage === 'Cover 1 Man' || oppGp.defensivePrimaryCoverage === 'Cover 0 All-Out' ? 'Man' : 'Zone';
  const wr1Pair = assignCoverageDefender('WR1', oppTeam, oppShell, alignment);
  const oppSec = getSecondary(oppTeam);
  const wr1Match = evaluateReceivingMatchup(userSkill.wr1, wr1Pair.defender, oppCovManZone, {
    boundarySizeIsoActive: rules.includes('sub_boundary_size_iso'),
    slotMotionActive: rules.includes('sub_slot_motion_mismatch'),
    bracketHelpDefender: oppGp.activeSubStrategyRuleIds.includes('sub_star_wr_bracket') ? oppSec.fs : undefined,
    schemeOffMod: userCoherence.offSeparationMod,
    schemeDefMod: oppCoherence.defCoverageMod + userOffVsOppDef.passCoverageMod,
  });

  // 4. Secondary Receiver Matchup (reflects actual personnel eligibility!)
  const secondaryRole: ReceiverRole = personnel.startsWith('13 ') ? 'TE2' : isHeavyPersonnel(personnel) ? 'TE1' : 'WR3';
  const secondaryRec = secondaryRole === 'TE2' ? userSkill.te2 : secondaryRole === 'TE1' ? userSkill.te1 : userSkill.wr3;
  const secPair = assignCoverageDefender(secondaryRole, oppTeam, oppShell, alignment);
  const secMatch = evaluateReceivingMatchup(secondaryRec, secPair.defender, oppCovManZone, {
    tempoShiftAdvantage: tempoShiftActive,
    slotMotionActive: secondaryRole === 'WR3' && rules.includes('sub_slot_motion_mismatch'),
    schemeOffMod: userCoherence.offSeparationMod,
    schemeDefMod: oppCoherence.defCoverageMod + userOffVsOppDef.passCoverageMod,
  });

  // 5. Our Pass Rush vs Opp OL
  const defPassRush = evaluatePassProtection(oppTeam, userTeam, {
    alignment: oppGp.formationAlignment || 'Balanced',
    personnel: oppGp.personnelPackage,
    blitzRate: gameplan.defensiveBlitzRate,
    speedRushActive: rules.includes('sub_nascar_pass_rush'),
    schemeOffMod: oppCoherence.offPassProMod,
    schemeDefMod: userCoherence.defPassRushMod + oppOffVsUserDef.passRushMod,
  });
  const ourRushEdge = Math.round(-defPassRush.edge * 10) / 10;

  // 6. Our Coverage vs Opp WR1 (now accurately penalized if House Blitz + Zone conflict!)
  const userSec = getSecondary(userTeam);
  const userCovManZone: 'Man' | 'Zone' =
    gameplan.defensivePrimaryCoverage === 'Cover 1 Man' || gameplan.defensivePrimaryCoverage === 'Cover 0 All-Out' ? 'Man' : 'Zone';
  const oppWr1Match = evaluateReceivingMatchup(oppSkill.wr1, userSec.cb1, userCovManZone, {
    bracketHelpDefender: rules.includes('sub_star_wr_bracket') ? userSec.fs : undefined,
    schemeOffMod: oppCoherence.offSeparationMod,
    schemeDefMod: userCoherence.defCoverageMod + oppOffVsUserDef.passCoverageMod,
  });
  const ourCovEdge = Math.round(-oppWr1Match.totalEdge * 10) / 10;

  return [
    {
      id: 'm_pass_pro',
      category: 'Offense',
      title: 'Pass Protection vs. Pass Rush',
      offLabel: `OL (Weakest: ${passPro.weakestOl.name} ${passPro.weakestOl.attributes.passBlock} PBK)`,
      defLabel: `${passPro.topRusher.name} (${passPro.topRusher.attributes.passRush} PMV / ${passPro.topRusher.attributes.speed} SPD)`,
      offScore: passPro.offScore,
      defScore: passPro.defScore,
      edge: passPro.edge,
      verdict: getVerdict(passPro.edge),
      detail: `${alignment} vs Opp ${oppGp.defensiveBlitzRate}`,
    },
    {
      id: 'm_run_front',
      category: 'Offense',
      title: 'Run Blocking & RB vs. Front',
      offLabel: `${userSkill.rb1.name} (${formatHeight(userSkill.rb1.heightInches)}, ${userSkill.rb1.weightLbs} lbs • ${userSkill.rb1.attributes.breakTackle} BTK)`,
      defLabel: `${oppShell} (${runMatch.keyDefender.name} ${runMatch.keyDefender.attributes.blockShedding} BSH)`,
      offScore: runMatch.offScore,
      defScore: runMatch.defScore,
      edge: runMatch.totalEdge,
      verdict: getVerdict(runMatch.totalEdge),
      detail: `Trench ${runMatch.trenchEdge >= 0 ? '+' : ''}${runMatch.trenchEdge} | Contact ${runMatch.ballcarrierEdge >= 0 ? '+' : ''}${runMatch.ballcarrierEdge}`,
    },
    {
      id: 'm_wr1_cb1',
      category: 'Offense',
      title: 'Boundary Matchup (WR1 vs. CB1)',
      offLabel: `${userSkill.wr1.name} (${formatHeight(userSkill.wr1.heightInches)}, ${userSkill.wr1.attributes.speed} SPD / ${userSkill.wr1.attributes.routeRunning} RTE)`,
      defLabel: `${wr1Pair.defender.name} (${oppGp.defensivePrimaryCoverage} • ${wr1Pair.defender.attributes.manCoverage} MCV)`,
      offScore: wr1Match.offScore,
      defScore: wr1Match.defScore,
      edge: wr1Match.totalEdge,
      verdict: getVerdict(wr1Match.totalEdge),
      detail: `${userOffVsOppDef.summary}`,
    },
    {
      id: 'm_flex_slot',
      category: 'Offense',
      title: secondaryRole === 'TE2' ? 'TE2 vs. Coverage (13 Pers.)' : secondaryRole === 'TE1' ? 'TE1 vs. Coverage' : 'Slot WR vs. Inside Defender',
      offLabel: `${secondaryRec.name} (${formatHeight(secondaryRec.heightInches)}, ${secondaryRec.attributes.speed} SPD / ${secondaryRec.attributes.routeRunning} RTE)`,
      defLabel: `${secPair.defender.name} (${secPair.coverageRole} • ${secPair.defender.attributes.zoneCoverage} ZCV)`,
      offScore: secMatch.offScore,
      defScore: secMatch.defScore,
      edge: secMatch.totalEdge,
      verdict: getVerdict(secMatch.totalEdge),
      detail: `${secMatch.reasonTag} | Size/Reach ${secMatch.sizeEdge >= 0 ? '+' : ''}${secMatch.sizeEdge}`,
    },
    {
      id: 'm_def_rush',
      category: 'Defense',
      title: 'Our Pass Rush vs. Opp OL',
      offLabel: `${defPassRush.topRusher.name} (${defPassRush.topRusher.attributes.passRush} PMV / ${defPassRush.topRusher.attributes.speed} SPD)`,
      defLabel: `Opp OL (${defPassRush.topBlocker.name} ${defPassRush.topBlocker.attributes.passBlock} PBK)`,
      offScore: defPassRush.defScore,
      defScore: defPassRush.offScore,
      edge: ourRushEdge,
      verdict: getVerdict(ourRushEdge),
      detail: `${gameplan.defensiveBlitzRate} vs Opp ${oppGp.offensiveStyle}`,
    },
    {
      id: 'm_def_cov',
      category: 'Defense',
      title: 'Our Coverage vs. Opp WR1',
      offLabel: `${userSec.cb1.name} (${formatHeight(userSec.cb1.heightInches)}, ${userSec.cb1.attributes.manCoverage} MCV / ${userSec.cb1.attributes.zoneCoverage} ZCV)`,
      defLabel: `${oppSkill.wr1.name} (${formatHeight(oppSkill.wr1.heightInches)}, ${oppSkill.wr1.attributes.speed} SPD / ${oppSkill.wr1.attributes.routeRunning} RTE)`,
      offScore: oppWr1Match.defScore,
      defScore: oppWr1Match.offScore,
      edge: ourCovEdge,
      verdict: getVerdict(ourCovEdge),
      detail: `${oppOffVsUserDef.summary}${difficulty === 'Easy' && userCoherence.defCoverageMod < -4 ? ' (⚠️ Blitz-Zone Conflict!)' : ''}`,
    },
  ];
}

/**
 * Analyzes where the OPPONENT holds dangerous matchup advantages against YOUR roster,
 * compares raw threat vs. mitigated threat under your current gameplan,
 * and suggests actionable counter-schemes to minimize those threats!
 */
export function analyzeOpponentThreats(
  userTeam: Team,
  oppTeam: Team,
  gameplan: Gameplan
): OpponentThreat[] {
  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(oppTeam);
  const userSec = getSecondary(userTeam);
  const userFront = getFrontSeven(userTeam);
  const oppFront = getFrontSeven(oppTeam);
  const oppSec = getSecondary(oppTeam);
  const userCoherence = evaluateSchemeCoherence(gameplan, userTeam);
  const rules = gameplan.activeSubStrategyRuleIds || [];
  const threats: OpponentThreat[] = [];

  // 1. Opponent Alpha WR vs Our CB1
  const rawWr1 = evaluateReceivingMatchup(oppSkill.wr1, userSec.cb1, 'Man', {});
  const curCovShell: 'Man' | 'Zone' =
    gameplan.defensivePrimaryCoverage === 'Cover 1 Man' || gameplan.defensivePrimaryCoverage === 'Cover 0 All-Out' ? 'Man' : 'Zone';
  const curWr1 = evaluateReceivingMatchup(oppSkill.wr1, userSec.cb1, curCovShell, {
    bracketHelpDefender: rules.includes('sub_star_wr_bracket') ? userSec.fs : undefined,
    schemeDefMod: userCoherence.defCoverageMod,
  });
  if (rawWr1.totalEdge >= 1.5 || curWr1.totalEdge >= 2.5) {
    const mitigated = rules.includes('sub_star_wr_bracket') && !gameplan.defensiveBlitzRate.includes('House');
    threats.push({
      id: 'threat_opp_wr1',
      severity: curWr1.totalEdge >= 7 ? 'Critical' : curWr1.totalEdge >= 3.5 ? 'High' : 'Moderate',
      side: 'Opp Offense vs Our Defense',
      title: `Explosive Receiver Threat: ${oppSkill.wr1.name}`,
      oppWeaponLabel: `${oppSkill.wr1.name} (${formatHeight(oppSkill.wr1.heightInches)}, ${oppSkill.wr1.attributes.speed} SPD / ${oppSkill.wr1.attributes.routeRunning} RTE / ${oppSkill.wr1.attributes.catching} CTH)`,
      ourVulnerabilityLabel: `${userSec.cb1.name} (${formatHeight(userSec.cb1.heightInches)}, ${userSec.cb1.attributes.speed} SPD / ${userSec.cb1.attributes.manCoverage} MCV)`,
      rawThreatEdge: Math.round(Math.max(0, rawWr1.totalEdge) * 10) / 10,
      currentThreatEdge: Math.round(Math.max(0, curWr1.totalEdge) * 10) / 10,
      isMitigated: mitigated,
      mitigationAdvice: `Activate Star Receiver Bracket (${userSec.fs.name} over the top) and run Cover 4 Quarters or Cover 2 Zone with a disciplined rush to squeeze throwing lanes.`,
      applyLabel: 'Bracket WR1 + Cover 4',
      applyPatch: {
        defensivePrimaryCoverage: 'Cover 4 Quarters',
        defensiveBlitzRate: 'Conservative (15%)',
        enableRuleId: 'sub_star_wr_bracket',
      },
    });
  }

  // 2. Opponent Premier Pass Rusher vs Our Offensive Line
  const rawRush = evaluatePassProtection(userTeam, oppTeam, {
    alignment: 'Balanced',
    personnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    blitzRate: 'Balanced (30%)',
    speedRushActive: false,
  });
  const curRush = evaluatePassProtection(userTeam, oppTeam, {
    alignment: gameplan.formationAlignment || 'Balanced',
    personnel: gameplan.personnelPackage,
    blitzRate: 'Balanced (30%)',
    speedRushActive: false,
    playActionBonus: gameplan.offensiveStyle === 'Play Action Heavy' && gameplan.formationAlignment !== 'Spread / Empty' ? 2.0 : 0,
    schemeOffMod: userCoherence.offPassProMod,
  });
  const rawRushThreat = Math.round(Math.max(0, -rawRush.edge) * 10) / 10;
  const curRushThreat = Math.round(Math.max(0, -curRush.edge) * 10) / 10;
  if (rawRushThreat >= 1.5 || (oppFront.dLine[0]?.attributes.passRush ?? 75) >= 90) {
    const mitigated = gameplan.formationAlignment === 'Condensed / Heavy Box' || gameplan.offensiveStyle === 'Quick West Coast';
    threats.push({
      id: 'threat_opp_rush',
      severity: curRushThreat >= 6 ? 'Critical' : curRushThreat >= 3 ? 'High' : 'Moderate',
      side: 'Opp Defense vs Our Offense',
      title: `Pass-Rush Disruption: ${rawRush.topRusher.name}`,
      oppWeaponLabel: `${rawRush.topRusher.name} (${rawRush.topRusher.attributes.passRush} PMV / ${rawRush.topRusher.attributes.speed} SPD / ${rawRush.topRusher.attributes.strength} STR)`,
      ourVulnerabilityLabel: `OL Weak Link: ${rawRush.weakestOl.name} (${rawRush.weakestOl.attributes.passBlock} PBK / ${rawRush.weakestOl.weightLbs} lbs)`,
      rawThreatEdge: Math.max(2.5, rawRushThreat),
      currentThreatEdge: curRushThreat,
      isMitigated: mitigated,
      mitigationAdvice: `Switch to Condensed / Heavy Box (adds TE chip help) or run Quick West Coast so the ball comes out before ${rawRush.topRusher.name} reaches the pocket.`,
      applyLabel: 'Condensed Chip + Quick West Coast',
      applyPatch: {
        formationAlignment: 'Condensed / Heavy Box',
        offensiveStyle: 'Quick West Coast',
      },
    });
  }

  // 3. Opponent Mobile QB vs Our Linebackers
  const fastestUserLb = [...userFront.lbs].sort((a, b) => b.attributes.speed - a.attributes.speed)[0] || userTeam.roster[0];
  if (oppSkill.qb.attributes.speed >= 85) {
    const rawMob = Math.round((oppSkill.qb.attributes.speed - fastestUserLb.attributes.speed + 4.5) * 10) / 10;
    const isZone = curCovShell === 'Zone';
    const hasSpy = rules.includes('sub_qb_contain_spy');
    const curMob = Math.max(0, Math.round((rawMob - (hasSpy ? 5.5 : 0) - (isZone ? 2.5 : -2.5)) * 10) / 10);
    threats.push({
      id: 'threat_opp_qb_mob',
      severity: curMob >= 6 ? 'Critical' : curMob >= 3 ? 'High' : 'Moderate',
      side: 'Opp Offense vs Our Defense',
      title: `Dual-Threat QB Scramble Risk: ${oppSkill.qb.name}`,
      oppWeaponLabel: `${oppSkill.qb.name} (${oppSkill.qb.attributes.speed} SPD / ${oppSkill.qb.attributes.agility} AGI)`,
      ourVulnerabilityLabel: `Spy LB: ${fastestUserLb.name} (${fastestUserLb.attributes.speed} SPD / ${fastestUserLb.attributes.tackle} TKL)`,
      rawThreatEdge: Math.max(2.0, rawMob),
      currentThreatEdge: curMob,
      isMitigated: hasSpy && isZone,
      mitigationAdvice: `Activate Edge Contain & Athletic QB Spy and stay in Zone Coverage (Cover 3/4) so defenders keep eyes on ${oppSkill.qb.name} instead of turning their backs in Man.`,
      applyLabel: 'Enable QB Spy + Cover 3 Zone',
      applyPatch: {
        defensivePrimaryCoverage: 'Cover 3 Sky',
        enableRuleId: 'sub_qb_contain_spy',
      },
    });
  }

  // 4. Opponent Ground Game vs Our Run Front
  const rawRun = evaluateRunMatchup(oppTeam, userTeam, oppSkill.rb1, {
    personnel: '21 Personnel (1 TE, 2 RB, 2 WR)',
    alignment: 'Condensed / Heavy Box',
    defShell: 'Nickel (5 DB)',
    stopTheRunPriority: false,
    heavyBoxPowerActive: false,
  });
  const curRun = evaluateRunMatchup(oppTeam, userTeam, oppSkill.rb1, {
    personnel: '21 Personnel (1 TE, 2 RB, 2 WR)',
    alignment: 'Condensed / Heavy Box',
    defShell: gameplan.stopTheRunPriority ? 'Base (4-3/3-4)' : 'Nickel (5 DB)',
    stopTheRunPriority: gameplan.stopTheRunPriority,
    heavyBoxPowerActive: false,
    schemeDefMod:
      gameplan.defensivePrimaryCoverage === 'Cover 4 Quarters' ? -3.5 :
      gameplan.defensivePrimaryCoverage === 'Cover 2 Zone' ? -2.0 : 2.0,
  });
  if (rawRun.totalEdge >= 2.0 || (oppSkill.rb1.attributes.breakTackle ?? 75) >= 88) {
    const mitigated = gameplan.stopTheRunPriority && (gameplan.defensivePrimaryCoverage === 'Cover 3 Sky' || gameplan.defensivePrimaryCoverage === 'Cover 1 Man');
    threats.push({
      id: 'threat_opp_run',
      severity: curRun.totalEdge >= 6.5 ? 'Critical' : curRun.totalEdge >= 3 ? 'High' : 'Moderate',
      side: 'Opp Offense vs Our Defense',
      title: `Power Ground Threat: ${oppSkill.rb1.name}`,
      oppWeaponLabel: `${oppSkill.rb1.name} (${formatHeight(oppSkill.rb1.heightInches)}, ${oppSkill.rb1.weightLbs} lbs • ${oppSkill.rb1.attributes.breakTackle} BTK / ${oppSkill.rb1.attributes.speed} SPD)`,
      ourVulnerabilityLabel: `Front Fit: ${curRun.keyDefender.name} (${curRun.keyDefender.attributes.blockShedding} BSH / ${curRun.keyDefender.attributes.tackle} TKL)`,
      rawThreatEdge: Math.round(Math.max(2.0, rawRun.totalEdge) * 10) / 10,
      currentThreatEdge: Math.round(Math.max(0, curRun.totalEdge) * 10) / 10,
      isMitigated: mitigated,
      mitigationAdvice: `Load the box with Cover 3 Sky or Cover 1 Man (8-man box) and avoid soft Cover 4 / Cover 2 boxes against ${oppSkill.rb1.name}.`,
      applyLabel: '8-Man Box (Cover 3 Sky)',
      applyPatch: {
        defensivePrimaryCoverage: 'Cover 3 Sky',
        stopTheRunPriority: true,
        defensiveBlitzRate: 'Balanced (30%)',
      },
    });
  }

  // 5. Opponent Shutdown CB1 vs Our WR1
  const shutCb = evaluateReceivingMatchup(userSkill.wr1, oppSec.cb1, 'Man', {});
  if (shutCb.totalEdge <= -2.0 || (oppSec.cb1.attributes.manCoverage ?? 75) >= 92) {
    const wr1Share = gameplan.skillTouches?.find(t => t.playerId === userSkill.wr1.id)?.targetSharePercent ?? 30;
    const mitigated = wr1Share <= 22 || rules.includes('sub_slot_motion_mismatch');
    const rawThreat = Math.round(Math.max(2.5, -shutCb.totalEdge) * 10) / 10;
    threats.push({
      id: 'threat_opp_cb1',
      severity: rawThreat >= 6 ? 'Critical' : 'High',
      side: 'Opp Defense vs Our Offense',
      title: `Shutdown Corner Alert: ${oppSec.cb1.name}`,
      oppWeaponLabel: `${oppSec.cb1.name} (${formatHeight(oppSec.cb1.heightInches)}, ${oppSec.cb1.attributes.manCoverage} MCV / ${oppSec.cb1.attributes.speed} SPD)`,
      ourVulnerabilityLabel: `${userSkill.wr1.name} (${userSkill.wr1.attributes.routeRunning} RTE / ${userSkill.wr1.attributes.speed} SPD)`,
      rawThreatEdge: rawThreat,
      currentThreatEdge: mitigated ? Math.max(0.5, Math.round((rawThreat - 3.5) * 10) / 10) : rawThreat,
      isMitigated: mitigated,
      mitigationAdvice: `Use Orbit Motion to avoid ${oppSec.cb1.name}’s press jam, or dial down WR1’s target share and attack CB2/Slot/TE matchups instead.`,
      applyLabel: 'Enable Orbit Motion',
      applyPatch: {
        enableRuleId: 'sub_slot_motion_mismatch',
      },
    });
  }

  return threats.sort((a, b) => b.currentThreatEdge - a.currentThreatEdge).slice(0, 4);
}

/**
 * Generates an automatic Team Strengths & Weaknesses audit for Career Onboarding Step 3
 * using purely granular attributes and height/weight profiles.
 */
export function auditRosterStrengthsAndWeaknesses(team: Team): RosterAuditSummary {
  const skill = getSkillPlayers(team);
  const ol = getOffensiveLinemen(team);
  const { dLine, lbs } = getFrontSeven(team);
  const sec = getSecondary(team);

  const olPbk = ol.reduce((s, p) => s + (p.attributes.passBlock ?? 72), 0) / ol.length;
  const olRbk = ol.reduce((s, p) => s + (p.attributes.runBlock ?? 72), 0) / ol.length;
  const dlRush = dLine.reduce((s, p) => s + (p.attributes.passRush ?? 72), 0) / dLine.length;
  const wrRte = ((skill.wr1.attributes.routeRunning ?? 75) + (skill.wr2.attributes.routeRunning ?? 75)) / 2;
  const teRec = ((skill.te1.attributes.routeRunning ?? 70) + (skill.te1.attributes.catching ?? 72)) / 2;
  const cbMan = ((sec.cb1.attributes.manCoverage ?? 75) + (sec.cb2.attributes.manCoverage ?? 75)) / 2;
  const lbCov = lbs.reduce((s, p) => s + (p.attributes.zoneCoverage ?? 72), 0) / lbs.length;

  const scores = [
    { unit: 'Quarterback', val: ((skill.qb.attributes.throwAccuracy ?? 76) + (skill.qb.attributes.throwPower ?? 78)) / 2, detail: `${skill.qb.name}: ${skill.qb.attributes.throwPower} THP / ${skill.qb.attributes.throwAccuracy} THA / ${skill.qb.attributes.speed} SPD` },
    { unit: 'Offensive Line (Pass Pro)', val: olPbk, detail: `Avg ${Math.round(olPbk)} PBK / ${Math.round(olRbk)} RBK` },
    { unit: 'Wide Receivers', val: wrRte, detail: `${skill.wr1.name} (${skill.wr1.attributes.speed} SPD, ${skill.wr1.attributes.routeRunning} RTE) & ${skill.wr2.name}` },
    { unit: 'Tight Ends', val: teRec, detail: `${skill.te1.name} (${formatHeight(skill.te1.heightInches)}, ${skill.te1.attributes.routeRunning} RTE, ${skill.te1.attributes.runBlock} RBK)` },
    { unit: 'Backfield', val: ((skill.rb1.attributes.breakTackle ?? 75) + skill.rb1.attributes.speed) / 2, detail: `${skill.rb1.name} (${skill.rb1.weightLbs} lbs, ${skill.rb1.attributes.speed} SPD, ${skill.rb1.attributes.breakTackle} BTK)` },
    { unit: 'Pass Rush Front', val: dlRush, detail: `${dLine[0]?.name || 'EDGE'} (${dLine[0]?.attributes.passRush} PMV / ${dLine[0]?.attributes.speed} SPD)` },
    { unit: 'Cornerbacks', val: cbMan, detail: `${sec.cb1.name} (${sec.cb1.attributes.manCoverage} MCV) & ${sec.cb2.name} (${sec.cb2.attributes.manCoverage} MCV)` },
    { unit: 'LB Coverage', val: lbCov, detail: `${lbs[0]?.name || 'LB'} (${lbs[0]?.attributes.zoneCoverage} ZCV / ${lbs[0]?.attributes.tackle} TKL)` },
  ].sort((a, b) => b.val - a.val);

  const strengths = scores.slice(0, 3).map(s => ({
    unit: s.unit,
    summary: `Strong unit (${Math.round(s.val)} avg key rating)`,
    keyPlayers: s.detail,
  }));

  const weaknesses = scores.slice(-2).reverse().map(s => ({
    unit: s.unit,
    summary: `Area to protect / upgrade (${Math.round(s.val)} avg key rating)`,
    keyPlayers: s.detail,
  }));

  let recommendedPhilosophy = 'Balanced 11 Personnel — lean into your QB and WR spacing with Cover 3 Sky.';
  if (olRbk >= 85 && (skill.rb1.attributes.breakTackle ?? 75) >= 87) {
    recommendedPhilosophy = 'Power Ground or Play Action Heavy out of 21/12 Personnel — leverage elite run blocking and tackle-breaking.';
  } else if (wrRte >= 87 && (skill.qb.attributes.throwAccuracy ?? 76) >= 87) {
    recommendedPhilosophy = 'Spread 11 Personnel (Air Raid / Quick West Coast) — attack with route-running precision and QB accuracy.';
  } else if (olPbk < 79) {
    recommendedPhilosophy = 'Quick West Coast or Condensed Protection — get the ball out fast to shield a vulnerable offensive line.';
  }

  return { strengths, weaknesses, recommendedPhilosophy };
}

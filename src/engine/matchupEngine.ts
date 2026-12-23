import { Player, formatHeight } from '../types/player';
import { Team } from '../types/team';
import { Gameplan } from '../types/gameplan';
import { FormationAlignment, PersonnelPackage } from '../types/strategy';

export type DefensiveShell = 'Base (4-3/3-4)' | 'Nickel (5 DB)' | 'Dime (6 DB)';

export interface MatchupBreakdown {
  id: string;
  category: 'Offense' | 'Defense';
  title: string;
  offLabel: string;
  defLabel: string;
  offScore: number;
  defScore: number;
  edge: number; // positive favors user, negative favors opponent (in raw matchup terms: positive favors offense)
  verdict: 'Strong Edge' | 'Favorable' | 'Even' | 'Unfavorable' | 'Mismatch Risk';
  detail: string;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Subtle height + weight catch-radius edge on contested throws / red zone.
 * Intentionally capped at +/-4.5 so route running, speed, and coverage remain dominant.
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
 * Capped at +/-3.0 so technique (runBlock/passBlock/blockShedding/breakTackle) and strength remain primary.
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
  const ol = team.roster.filter(p => p.position === 'OT' || p.position === 'OG' || p.position === 'C');
  return ol.length > 0 ? ol.slice(0, 5) : team.roster.slice(0, 5);
}

export function getFrontSeven(team: Team): { dLine: Player[]; lbs: Player[] } {
  const dLine = team.roster.filter(p => p.position === 'EDGE' || p.position === 'DT');
  const lbs = team.roster.filter(p => p.position === 'LB');
  return {
    dLine: dLine.length > 0 ? dLine : team.roster.slice(0, 3),
    lbs: lbs.length > 0 ? lbs : team.roster.slice(0, 2),
  };
}

export function getSecondary(team: Team): { cb1: Player; cb2: Player; slotDb: Player; fs: Player; ss: Player } {
  const cbs = team.roster.filter(p => p.position === 'CB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const fs = team.roster.find(p => p.position === 'FS') || cbs[1] || cbs[0] || team.roster[0];
  const ss = team.roster.find(p => p.position === 'SS') || fs;
  const cb1 = cbs[0] || fs;
  const cb2 = cbs[1] || cb1;
  const slotDb = cbs[2] || ss || cb2;
  return { cb1, cb2, slotDb, fs, ss };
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
    te1: tes[0] || wrs[2] || wrs[0] || team.roster[0],
    te2: tes[1] || tes[0] || wrs[2] || team.roster[0],
    k: ks[0] || team.roster[team.roster.length - 1],
  };
}

/**
 * Determines which opposing defender is assigned to cover a receiver based on
 * defensive shell (Base vs Nickel vs Dime) and offensive alignment.
 */
export function assignCoverageDefender(
  receiverRole: 'WR1' | 'WR2' | 'WR3' | 'TE1' | 'TE2' | 'RB',
  defTeam: Team,
  shell: DefensiveShell,
  alignment: FormationAlignment
): { defender: Player; coverageRole: string } {
  const { cb1, cb2, slotDb, fs, ss } = getSecondary(defTeam);
  const { lbs } = getFrontSeven(defTeam);
  const lb1 = lbs[0] || ss;
  const lb2 = lbs[1] || lb1;

  if (receiverRole === 'WR1') {
    return { defender: cb1, coverageRole: 'CB1' };
  }
  if (receiverRole === 'WR2') {
    return { defender: cb2, coverageRole: 'CB2' };
  }
  if (receiverRole === 'WR3') {
    if (shell === 'Base (4-3/3-4)') {
      // Caught in Base against 3-wide! LB2 or SS forced into slot coverage
      return { defender: lb2, coverageRole: 'Base LB in Slot' };
    }
    return { defender: slotDb, coverageRole: 'Nickel DB' };
  }
  if (receiverRole === 'TE1') {
    if (shell === 'Base (4-3/3-4)') {
      return { defender: lb1, coverageRole: alignment === 'Spread / Empty' ? 'Base LB Flexed Wide' : 'Base LB' };
    }
    if (shell === 'Dime (6 DB)') {
      return { defender: ss, coverageRole: 'Dime Safety' };
    }
    return { defender: alignment === 'Spread / Empty' ? slotDb : ss, coverageRole: alignment === 'Spread / Empty' ? 'Nickel DB' : 'Strong Safety' };
  }
  if (receiverRole === 'TE2') {
    if (shell === 'Base (4-3/3-4)') {
      return { defender: lb2, coverageRole: alignment === 'Spread / Empty' ? 'Base LB2 Flexed Wide' : 'Base LB2' };
    }
    return { defender: lb1, coverageRole: 'Nickel LB' };
  }
  // RB out of the backfield
  if (shell === 'Dime (6 DB)') {
    return { defender: lb1, coverageRole: 'Dime LB' };
  }
  return { defender: lb2, coverageRole: 'LB vs Backfield' };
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
    schemeBonus?: number;
    fatiguePenaltyDef?: number;
  }
): { offScore: number; defScore: number; edge: number; topRusher: Player; topBlocker: Player } {
  const ol = getOffensiveLinemen(offTeam);
  const { dLine, lbs } = getFrontSeven(defTeam);
  const skill = getSkillPlayers(offTeam);

  const olAvgPassBlock = ol.reduce((s, p) => s + (p.attributes.passBlock ?? 72), 0) / ol.length;
  const olAvgStrength = ol.reduce((s, p) => s + p.attributes.strength, 0) / ol.length;
  const olAvgAwareness = ol.reduce((s, p) => s + p.attributes.awareness, 0) / ol.length;
  const olAvgAgility = ol.reduce((s, p) => s + p.attributes.agility, 0) / ol.length;
  const olAvgWeight = ol.reduce((s, p) => s + (p.weightLbs || 312), 0) / ol.length;

  let offScore = olAvgPassBlock * 0.58 + olAvgStrength * 0.18 + olAvgAwareness * 0.14 + olAvgAgility * 0.10;

  // Extra max-protect help from TE/RB in condensed sets
  if (options.alignment === 'Condensed / Heavy Box' || isHeavyPersonnel(options.personnel)) {
    const tePbk = skill.te1.attributes.passBlock ?? 68;
    offScore += clamp((tePbk - 68) * 0.14 + 1.8, 0.5, 4.5);
  }
  if (options.alignment === 'Spread / Empty') {
    offScore -= 1.8; // 5-man protection only, no chip help
  }
  offScore += options.playActionBonus || 0;

  // Defensive pass rush score
  const rushers = [...dLine];
  if (options.speedRushActive && rushers.length > 0) {
    // Speed rush leans harder on speed & agility stunts vs OL agility
    rushers.sort((a, b) => (b.attributes.passRush ?? 70) + b.attributes.speed * 0.5 - ((a.attributes.passRush ?? 70) + a.attributes.speed * 0.5));
  }
  const activeRushers = rushers.slice(0, 4);
  const dlAvgPassRush = activeRushers.reduce((s, p) => s + (p.attributes.passRush ?? 72), 0) / activeRushers.length;
  const dlAvgSpeed = activeRushers.reduce((s, p) => s + p.attributes.speed, 0) / activeRushers.length;
  const dlAvgStrength = activeRushers.reduce((s, p) => s + p.attributes.strength, 0) / activeRushers.length;
  const dlAvgWeight = activeRushers.reduce((s, p) => s + (p.weightLbs || 275), 0) / activeRushers.length;

  let defScore = dlAvgPassRush * 0.58 + dlAvgSpeed * 0.22 + dlAvgStrength * 0.20;

  // Subtle trench weight leverage
  const massEdge = getContactMassEdge(olAvgWeight, dlAvgWeight);
  offScore += massEdge * 0.6;

  // Blitz pressure modifier
  if (options.blitzRate.includes('Aggressive')) defScore += 3.5;
  else if (options.blitzRate.includes('House')) defScore += 6.0;
  else if (options.blitzRate.includes('Conservative')) defScore -= 2.0;

  // Speed Pass Rush package modifier (depends on rusher speed vs OL agility!)
  if (options.speedRushActive) {
    const speedVsAgi = clamp((dlAvgSpeed - olAvgAgility) * 0.22, -1.5, 4.5);
    defScore += 2.5 + speedVsAgi;
  }

  // Scheme & fatigue modifiers
  defScore += options.schemeBonus || 0;
  defScore -= options.fatiguePenaltyDef || 0;

  const topRusher = [...dLine, ...lbs].sort(
    (a, b) => ((b.attributes.passRush ?? 65) + b.attributes.speed * 0.2) - ((a.attributes.passRush ?? 65) + a.attributes.speed * 0.2)
  )[0] || defTeam.roster[0];
  const topBlocker = [...ol].sort((a, b) => (b.attributes.passBlock ?? 70) - (a.attributes.passBlock ?? 70))[0] || ol[0];

  return {
    offScore: Math.round(offScore * 10) / 10,
    defScore: Math.round(defScore * 10) / 10,
    edge: Math.round((offScore - defScore) * 10) / 10,
    topRusher,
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
    schemeBonus?: number;
    fatiguePenaltyDef?: number;
  }
): { trenchEdge: number; ballcarrierEdge: number; totalEdge: number; offScore: number; defScore: number; keyDefender: Player } {
  const ol = getOffensiveLinemen(offTeam);
  const { dLine, lbs } = getFrontSeven(defTeam);
  const { ss, cb2 } = getSecondary(defTeam);
  const skill = getSkillPlayers(offTeam);

  const olRunBlock = ol.reduce((s, p) => s + (p.attributes.runBlock ?? 72), 0) / ol.length;
  const olStrength = ol.reduce((s, p) => s + p.attributes.strength, 0) / ol.length;
  const olAwareness = ol.reduce((s, p) => s + p.attributes.awareness, 0) / ol.length;
  const olWeight = ol.reduce((s, p) => s + (p.weightLbs || 312), 0) / ol.length;

  let blockersScore = olRunBlock * 0.60 + olStrength * 0.25 + olAwareness * 0.15;

  // Tight end / extra blocker contribution depends on their ACTUAL runBlock & strength
  if (isHeavyPersonnel(options.personnel) || options.alignment === 'Condensed / Heavy Box') {
    const teRbk = skill.te1.attributes.runBlock ?? 68;
    const teStr = skill.te1.attributes.strength;
    blockersScore += clamp(((teRbk * 0.7 + teStr * 0.3) - 72) * 0.22 + 2.0, -1.0, 5.0);
  }
  if (options.heavyBoxPowerActive && (isHeavyPersonnel(options.personnel) || options.alignment === 'Condensed / Heavy Box')) {
    blockersScore += 2.8;
  }

  // Defensive run front depends on shell (Base = heavy DL+LBs; Nickel/Dime = lighter DBs forced into run fits!)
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

  // Box count & personnel shell physics
  if (options.defShell === 'Base (4-3/3-4)') frontScore += 2.2;
  if (options.defShell === 'Nickel (5 DB)' && isHeavyPersonnel(options.personnel)) frontScore -= 3.2;
  if (options.defShell === 'Dime (6 DB)') frontScore -= 5.5;
  if (options.stopTheRunPriority) frontScore += 3.5;

  // Subtle mass leverage in the trenches
  const trenchMassEdge = getContactMassEdge(olWeight, defWeight);
  const trenchEdge = (blockersScore + trenchMassEdge + (options.schemeBonus || 0)) - (frontScore - (options.fatiguePenaltyDef || 0));

  // Ballcarrier vs primary tackler (open-field / second level)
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
 * Evaluates a 1-on-1 Receiving Matchup using granular attributes + subtle height/weight physics.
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
    schemeBonus?: number;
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
  const recRoute = receiver.attributes.routeRunning ?? 72;
  const recSpeed = receiver.attributes.speed;
  const recAgi = receiver.attributes.agility;
  const recCatch = receiver.attributes.catching ?? 74;
  const recAwr = receiver.attributes.awareness;

  const defCov = coverageShell === 'Man'
    ? (defender.attributes.manCoverage ?? 68)
    : (defender.attributes.zoneCoverage ?? 70);
  const defSpeed = defender.attributes.speed;
  const defAgi = defender.attributes.agility;
  const defAwr = defender.attributes.awareness;

  // Core route separation vs coverage
  let offSep = recRoute * 0.42 + recSpeed * 0.28 + recAgi * 0.20 + recAwr * 0.10;
  let defSep = defCov * 0.48 + defSpeed * 0.24 + defAgi * 0.16 + defAwr * 0.12;

  // Subtle quickness edge for compact agile players against heavier defenders in space
  const quickEdge = getSpaceQuicknessEdge(receiver, defender);
  offSep += quickEdge;

  // Subtle height/weight contested-catch leverage (slightly amplified in red zone or boundary size ISO)
  const rawSizeEdge = getContestedCatchSizeEdge(receiver, defender);
  const sizeWeight = options.isRedZone || options.boundarySizeIsoActive ? 1.15 : 0.75;
  const sizeEdge = Math.round(rawSizeEdge * sizeWeight * 10) / 10;

  // Catching reliability vs defender ball skills
  const catchComponent = (recCatch - defCov) * 0.22;

  // Tactical modifiers (meaningful leverage, NEVER automatic wins!)
  let tacticalMod = options.schemeBonus || 0;
  let reasonTag = `${receiver.position} vs ${defender.position}`;

  if (options.tempoShiftAdvantage) {
    // Tempo prevents defensive sub & taxes defender footing slightly,
    // but the actual matchup edge STILL comes from receiver vs defender attributes!
    tacticalMod += 3.0;
    reasonTag = `No-Huddle Personnel Lock (${receiver.position} vs ${defender.position})`;
  }
  if (options.slotMotionActive && recAgi >= defAgi) {
    tacticalMod += 2.8;
    reasonTag = `Orbit Motion Leverage`;
  }
  if (options.boundarySizeIsoActive && rawSizeEdge > 0.8) {
    tacticalMod += 2.2;
    reasonTag = `Boundary Size ISO (${formatHeight(receiver.heightInches)} vs ${formatHeight(defender.heightInches)})`;
  }
  if (options.bracketHelpDefender) {
    const fsZone = options.bracketHelpDefender.attributes.zoneCoverage ?? 78;
    const fsAwr = options.bracketHelpDefender.attributes.awareness;
    // Double bracket adds realistic safety-help penalty scaled by FS's actual zone/awareness
    defSep += clamp(((fsZone + fsAwr) / 2 - 68) * 0.25 + 4.0, 3.0, 9.0);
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
 * Generates live pre-game Matchup Preview cards for the Gameplan screen so coaches
 * can experiment with personnel, alignment, tempo, and sub-rules to see where
 * their roster actually holds attribute advantages against this week's opponent.
 */
export function previewGameplanMatchups(
  userTeam: Team,
  oppTeam: Team,
  gameplan: Gameplan
): MatchupBreakdown[] {
  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(oppTeam);
  const alignment: FormationAlignment = gameplan.formationAlignment || 'Balanced';
  const personnel = gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)';
  const rules = gameplan.activeSubStrategyRuleIds || [];
  const isNoHuddle =
    gameplan.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
    gameplan.tempo === 'Up-Tempo (Hurry-Up)';
  const tempoShiftActive = isNoHuddle && rules.includes('sub_tempo_formation_shift');

  // Predict what defensive shell opponent uses against your personnel/tempo
  let oppShell = getNaturalDefensiveShell(personnel, 1, 10);
  if (tempoShiftActive && isHeavyPersonnel(personnel) && alignment === 'Spread / Empty') {
    oppShell = 'Base (4-3/3-4)'; // Caught in Base when you flex wide!
  } else if (tempoShiftActive && isLightPersonnel(personnel) && alignment === 'Condensed / Heavy Box') {
    oppShell = 'Nickel (5 DB)'; // Caught in Nickel when you condense to run!
  }

  // 1. Offensive Pass Protection vs Opponent Pass Rush
  const passPro = evaluatePassProtection(userTeam, oppTeam, {
    alignment,
    personnel,
    blitzRate: 'Balanced (30%)',
    speedRushActive: false,
    playActionBonus: gameplan.offensiveStyle === 'Play Action Heavy' ? 2.5 : 0,
  });

  // 2. Offensive Run Trenches vs Opponent Run Front
  const runMatch = evaluateRunMatchup(userTeam, oppTeam, userSkill.rb1, {
    personnel,
    alignment,
    defShell: oppShell,
    stopTheRunPriority: false,
    heavyBoxPowerActive: rules.includes('sub_heavy_box_power'),
  });

  // 3. WR1 vs Opponent CB1
  const wr1Pair = assignCoverageDefender('WR1', oppTeam, oppShell, alignment);
  const wr1Match = evaluateReceivingMatchup(userSkill.wr1, wr1Pair.defender, 'Man', {
    boundarySizeIsoActive: rules.includes('sub_boundary_size_iso'),
    slotMotionActive: rules.includes('sub_slot_motion_mismatch'),
  });

  // 4. Secondary Receiver Matchup (TE1 vs LB/SS if heavy, or WR3/Slot vs Nickel/LB if spread)
  const secondaryRole: 'TE1' | 'WR3' = isHeavyPersonnel(personnel) ? 'TE1' : 'WR3';
  const secondaryRec = secondaryRole === 'TE1' ? userSkill.te1 : userSkill.wr3;
  const secPair = assignCoverageDefender(secondaryRole, oppTeam, oppShell, alignment);
  const secMatch = evaluateReceivingMatchup(secondaryRec, secPair.defender, 'Zone', {
    tempoShiftAdvantage: tempoShiftActive,
    slotMotionActive: secondaryRole === 'WR3' && rules.includes('sub_slot_motion_mismatch'),
  });

  // 5. Our Defensive Pass Rush vs Opponent OL
  const defPassRush = evaluatePassProtection(oppTeam, userTeam, {
    alignment: 'Balanced',
    personnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    blitzRate: gameplan.defensiveBlitzRate,
    speedRushActive: rules.includes('sub_nascar_pass_rush'),
  });
  const ourRushEdge = Math.round(-defPassRush.edge * 10) / 10;

  // 6. Our Coverage vs Opponent WR1
  const userSec = getSecondary(userTeam);
  const oppWr1CovType: 'Man' | 'Zone' =
    gameplan.defensivePrimaryCoverage === 'Cover 1 Man' || gameplan.defensivePrimaryCoverage === 'Cover 0 All-Out'
      ? 'Man'
      : 'Zone';
  const oppWr1Match = evaluateReceivingMatchup(oppSkill.wr1, userSec.cb1, oppWr1CovType, {
    bracketHelpDefender: rules.includes('sub_star_wr_bracket') ? userSec.fs : undefined,
  });
  const ourCovEdge = Math.round(-oppWr1Match.totalEdge * 10) / 10;

  return [
    {
      id: 'm_pass_pro',
      category: 'Offense',
      title: 'Pass Protection vs. Pass Rush',
      offLabel: `OL (${passPro.topBlocker.name} ${passPro.topBlocker.attributes.passBlock} PBK)`,
      defLabel: `DL (${passPro.topRusher.name} ${passPro.topRusher.attributes.passRush} PMV)`,
      offScore: passPro.offScore,
      defScore: passPro.defScore,
      edge: passPro.edge,
      verdict: getVerdict(passPro.edge),
      detail: `${alignment} alignment • OL passBlock/strength/weight vs. opposing passRush/speed`,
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
      detail: `Trench edge ${runMatch.trenchEdge >= 0 ? '+' : ''}${runMatch.trenchEdge} | Contact edge ${runMatch.ballcarrierEdge >= 0 ? '+' : ''}${runMatch.ballcarrierEdge}`,
    },
    {
      id: 'm_wr1_cb1',
      category: 'Offense',
      title: 'Boundary Matchup (WR1 vs. CB1)',
      offLabel: `${userSkill.wr1.name} (${formatHeight(userSkill.wr1.heightInches)}, ${userSkill.wr1.attributes.speed} SPD / ${userSkill.wr1.attributes.routeRunning} RTE)`,
      defLabel: `${wr1Pair.defender.name} (${formatHeight(wr1Pair.defender.heightInches)}, ${wr1Pair.defender.attributes.speed} SPD / ${wr1Pair.defender.attributes.manCoverage} MCV)`,
      offScore: wr1Match.offScore,
      defScore: wr1Match.defScore,
      edge: wr1Match.totalEdge,
      verdict: getVerdict(wr1Match.totalEdge),
      detail: `Separation ${wr1Match.separationEdge >= 0 ? '+' : ''}${wr1Match.separationEdge} | Size/Reach ${wr1Match.sizeEdge >= 0 ? '+' : ''}${wr1Match.sizeEdge}`,
    },
    {
      id: 'm_flex_slot',
      category: 'Offense',
      title: secondaryRole === 'TE1' ? 'Tight End Flex vs. Coverage' : 'Slot WR vs. Inside Defender',
      offLabel: `${secondaryRec.name} (${formatHeight(secondaryRec.heightInches)}, ${secondaryRec.attributes.speed} SPD / ${secondaryRec.attributes.routeRunning} RTE)`,
      defLabel: `${secPair.defender.name} (${secPair.coverageRole} • ${secPair.defender.attributes.speed} SPD / ${secPair.defender.attributes.zoneCoverage} ZCV)`,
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
      detail: `${gameplan.defensiveBlitzRate}${rules.includes('sub_nascar_pass_rush') ? ' + 3rd-Down Speed Rush' : ''}`,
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
      detail: `${gameplan.defensivePrimaryCoverage}${rules.includes('sub_star_wr_bracket') ? ` + ${userSec.fs.name} Safety Bracket` : ''}`,
    },
  ];
}

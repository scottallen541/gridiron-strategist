import { Gameplan } from '../types/gameplan';
import { Team } from '../types/team';
import { FormationAlignment, PersonnelPackage, TempoStrategy } from '../types/strategy';

export interface SchemeDiagnostic {
  id: string;
  severity: 'conflict' | 'warning' | 'synergy';
  side: 'Offense' | 'Defense';
  title: string;
  detail: string;
  impactSummary: string;
}

export interface SchemeModifiers {
  offPassProMod: number;
  offSeparationMod: number;
  offRunMod: number;
  defPassRushMod: number;
  defCoverageMod: number;
  defRunMod: number;
  defExplosiveRiskMod: number; // positive = gives up MORE explosive plays
  offExplosiveMod: number;
  diagnostics: SchemeDiagnostic[];
}

export interface CoverageVsOffenseResult {
  passCoverageMod: number; // positive favors defense, negative favors offense
  runDefenseMod: number;   // positive favors defense, negative favors offense
  passRushMod: number;     // positive favors defense
  bigPlayVulnerability: number; // additive explosive chance for offense (e.g. +0.10)
  scrambleBonusForQb: number;   // e.g., Man coverage lets mobile QBs escape
  summary: string;
}

export function isHeavyPersonnelPkg(pkg?: PersonnelPackage): boolean {
  return !!pkg && (pkg.startsWith('12 ') || pkg.startsWith('13 ') || pkg.startsWith('21 ') || pkg.startsWith('22 '));
}

export function isJumboPersonnelPkg(pkg?: PersonnelPackage): boolean {
  return !!pkg && (pkg.startsWith('13 ') || pkg.startsWith('22 '));
}

export function isLightPersonnelPkg(pkg?: PersonnelPackage): boolean {
  return !!pkg && (pkg.startsWith('10 ') || pkg.startsWith('11 '));
}

/**
 * Evaluates internal coherence, synergies, and self-sabotaging conflicts within a team's gameplan.
 * Applies symmetrically to BOTH user and AI teams!
 */
export function evaluateSchemeCoherence(gameplan: Gameplan, team: Team): SchemeModifiers {
  const diagnostics: SchemeDiagnostic[] = [];
  let offPassProMod = 0;
  let offSeparationMod = 0;
  let offRunMod = 0;
  let defPassRushMod = 0;
  let defCoverageMod = 0;
  let defRunMod = 0;
  let defExplosiveRiskMod = 0;
  let offExplosiveMod = 0;

  const pkg = gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)';
  const align: FormationAlignment = gameplan.formationAlignment || 'Balanced';
  const style = gameplan.offensiveStyle || 'Balanced';
  const tempo = gameplan.tempo || 'Balanced';
  const cov = gameplan.defensivePrimaryCoverage || 'Cover 3 Sky';
  const blitz = gameplan.defensiveBlitzRate || 'Balanced (30%)';

  const tes = team.roster.filter(p => p.position === 'TE').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const wrs = team.roster.filter(p => p.position === 'WR').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const cbs = team.roster.filter(p => p.position === 'CB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const isNoHuddle = tempo === 'Turbo (No-Huddle / Tempo Trap)' || tempo === 'Up-Tempo (Hurry-Up)';

  // ========================
  // 1. OFFENSIVE COHERENCE
  // ========================

  // Conflict: Jumbo (13 or 22) + Spread/Empty + Air Raid
  if (isJumboPersonnelPkg(pkg) && (align === 'Spread / Empty' || style === 'Air Raid')) {
    const both = align === 'Spread / Empty' && style === 'Air Raid';
    const sepPen = both ? -7.5 : -4.0;
    const proPen = align === 'Spread / Empty' ? -2.5 : 0;
    offSeparationMod += sepPen;
    offPassProMod += proPen;
    diagnostics.push({
      id: 'conf_jumbo_airraid',
      severity: 'conflict',
      side: 'Offense',
      title: `Scheme Conflict: ${pkg.split(' ')[0]} Personnel in ${align} / ${style}`,
      detail: `Putting 3 tight ends or 2 TEs + 2 RBs into wide Air Raid/Empty spacing removes your WR speed & route depth while forcing backup/blocking tight ends to win vertical routes in space${!isNoHuddle ? ' (and at Balanced tempo, the defense substitutes freely)' : ''}.`,
      impactSummary: `${sepPen.toFixed(1)} route separation${proPen < 0 ? `, ${proPen.toFixed(1)} pass protection` : ''}`,
    });
  }

  // Conflict: 13 Personnel without 3 real receiving TEs
  if (pkg.startsWith('13 ') && tes.length < 3 && style !== 'Power Ground') {
    offSeparationMod -= 3.5;
    diagnostics.push({
      id: 'warn_13_thin_te',
      severity: 'warning',
      side: 'Offense',
      title: 'Personnel Depth Warning: Thin TE Room for 13 Personnel',
      detail: `Your roster only carries ${tes.length} tight end(s). Running 13 Personnel forces a low-separation blocking emergency TE3 onto the field for passing snaps.`,
      impactSummary: '-3.5 passing separation when TE3 is on the field',
    });
  }

  // Conflict: 10 Personnel (0 TE, 4 WR) + Power Ground / Condensed
  if (pkg.startsWith('10 ') && (style === 'Power Ground' || align === 'Condensed / Heavy Box')) {
    const runPen = style === 'Power Ground' && align === 'Condensed / Heavy Box' ? -7.5 : -4.5;
    offRunMod += runPen;
    diagnostics.push({
      id: 'conf_10_power',
      severity: 'conflict',
      side: 'Offense',
      title: 'Scheme Conflict: Power Run Out of 10 Personnel (0 TE)',
      detail: 'Running Power Ground or Condensed box schemes with zero tight ends leaves you without an inline edge setter or lead blocker.',
      impactSummary: `${runPen.toFixed(1)} run blocking`,
    });
  }

  // Conflict: Play Action Heavy without Run Threat (10 Personnel or Spread/Empty)
  if (style === 'Play Action Heavy' && (pkg.startsWith('10 ') || align === 'Spread / Empty')) {
    offSeparationMod -= 4.0;
    offPassProMod -= 2.0;
    diagnostics.push({
      id: 'conf_pa_no_run',
      severity: 'conflict',
      side: 'Offense',
      title: 'Scheme Conflict: Play Action Without Run Credibility',
      detail: 'Linebackers and safeties will not bite on play-action fakes out of Empty Spread or 0-TE looks, leaving your QB exposed to free rushers on long-developing fakes.',
      impactSummary: '-4.0 separation, -2.0 pass protection',
    });
  }

  // Conflict: Air Raid + Chew Clock (mismatch of rhythm & route depth)
  if (style === 'Air Raid' && tempo === 'Chew Clock (Ground Control)') {
    offSeparationMod -= 2.5;
    diagnostics.push({
      id: 'warn_airraid_chew',
      severity: 'warning',
      side: 'Offense',
      title: 'Tempo Mismatch: Air Raid with Chew Clock',
      detail: 'Slowing the huddle to 4 seconds lets pass rushers catch their breath between every deep dropback.',
      impactSummary: '-2.5 passing rhythm',
    });
  }

  // Synergy: Heavy Personnel + Condensed + Power Ground / Play Action
  if (isHeavyPersonnelPkg(pkg) && align === 'Condensed / Heavy Box' && (style === 'Power Ground' || style === 'Play Action Heavy')) {
    offRunMod += 3.0;
    if (style === 'Play Action Heavy') offSeparationMod += 2.5;
    diagnostics.push({
      id: 'syn_heavy_power',
      severity: 'synergy',
      side: 'Offense',
      title: 'Coherent Identity: Heavy Trench & Play-Action Synergy',
      detail: 'Condensed splits with extra blockers maximize inline run blocking and force linebackers downhill on play-action fakes.',
      impactSummary: `+3.0 run blocking${style === 'Play Action Heavy' ? ', +2.5 PA separation' : ''}`,
    });
  }

  // Synergy: Light Personnel (11/10) + Spread/Empty + Quick West Coast or Air Raid (with real WR speed)
  const avgWrSpeed = wrs.slice(0, 3).reduce((s, w) => s + w.attributes.speed, 0) / Math.max(1, Math.min(3, wrs.length));
  if (isLightPersonnelPkg(pkg) && (align === 'Spread / Empty' || align === 'Balanced') && (style === 'Air Raid' || style === 'Quick West Coast')) {
    const synBonus = avgWrSpeed >= 91 ? 2.5 : 1.0;
    offSeparationMod += synBonus;
    diagnostics.push({
      id: 'syn_spread_air',
      severity: 'synergy',
      side: 'Offense',
      title: 'Coherent Identity: Spread Spacing & Timing',
      detail: `Deploying 3–4 receivers in ${align} lets your WR group (avg ${Math.round(avgWrSpeed)} SPD) stretch horizontal and vertical zones cleanly.`,
      impactSummary: `+${synBonus.toFixed(1)} spacing leverage`,
    });
  }

  // ========================
  // 2. DEFENSIVE COHERENCE (11-Defender Math!)
  // ========================
  const isZoneShell = cov === 'Cover 3 Sky' || cov === 'Cover 2 Zone' || cov === 'Cover 4 Quarters';

  // CRITICAL CONFLICT: House Blitz (60%) + Multi-Deep Zone (Cover 3 / Cover 2 / Cover 4)
  if (blitz.includes('House') && isZoneShell) {
    defPassRushMod += 4.5;
    defCoverageMod -= 10.5;
    defExplosiveRiskMod += 0.14;
    diagnostics.push({
      id: 'conf_house_zone',
      severity: 'conflict',
      side: 'Defense',
      title: `Critical Defensive Conflict: ${cov} + House Blitz (60%)`,
      detail: `You only have 11 defenders. Rushing 6–7 players while dropping 2–4 deep into ${cov} leaves only 1–2 underneath defenders to cover the entire short/intermediate field—giving the opponent wide-open slants, flats, and seams on almost every snap.`,
      impactSummary: '+4.5 pass rush, BUT -10.5 coverage & +14% explosive play risk',
    });
  } else if (blitz.includes('Aggressive') && cov === 'Cover 4 Quarters') {
    defPassRushMod += 2.5;
    defCoverageMod -= 5.0;
    defExplosiveRiskMod += 0.06;
    diagnostics.push({
      id: 'conf_agg_cover4',
      severity: 'warning',
      side: 'Defense',
      title: 'Defensive Strain: Cover 4 Quarters + Aggressive Blitz (45%)',
      detail: 'Dropping 4 deep defenders while blitzing 5–6 leaves only 1–2 underneath zone players, inviting effortless underneath completions and YAC.',
      impactSummary: '+2.5 pass rush, -5.0 underneath coverage',
    });
  } else if (blitz.includes('House') && (cov === 'Cover 0 All-Out' || cov === 'Cover 1 Man')) {
    defPassRushMod += 5.5;
    defCoverageMod -= 4.5;
    defExplosiveRiskMod += 0.10;
    diagnostics.push({
      id: 'warn_zero_house',
      severity: 'warning',
      side: 'Defense',
      title: `High-Risk Boom/Bust: ${cov} + House Blitz`,
      detail: 'Coherent blitz-man structure: intense pressure on the QB, but zero margin for error if your corners lose 1-on-1 or the offense hits hot routes.',
      impactSummary: '+5.5 pass rush, -4.5 man island risk (+10% big play risk)',
    });
  } else if (blitz.includes('Conservative') && (cov === 'Cover 4 Quarters' || cov === 'Cover 2 Zone')) {
    defCoverageMod += 3.0;
    defPassRushMod -= 2.0;
    defExplosiveRiskMod -= 0.05;
    diagnostics.push({
      id: 'syn_twohigh_shell',
      severity: 'synergy',
      side: 'Defense',
      title: `Coherent Shell: ${cov} + Disciplined 4-Man Rush`,
      detail: 'Keeping 7 defenders in coverage preserves zone integrity and caps explosive plays downfield.',
      impactSummary: '+3.0 coverage integrity, -5% explosive risk (-2.0 rush)',
    });
  }

  // Personnel vs Coverage Check: Playing Cover 1/0 Man with slow/weak man CBs
  const avgCbMan = cbs.slice(0, 2).reduce((s, c) => s + (c.attributes.manCoverage ?? 74), 0) / Math.max(1, Math.min(2, cbs.length));
  if ((cov === 'Cover 1 Man' || cov === 'Cover 0 All-Out') && avgCbMan < 82) {
    defCoverageMod -= 3.5;
    diagnostics.push({
      id: 'warn_man_cbs',
      severity: 'warning',
      side: 'Defense',
      title: 'Roster-Scheme Warning: Man Coverage With Zone-Leaning CBs',
      detail: `Your starting corners average ${Math.round(avgCbMan)} Man Coverage. Isolating them in ${cov} risks getting burned on sharp route breaks.`,
      impactSummary: '-3.5 man coverage efficiency',
    });
  }

  return {
    offPassProMod,
    offSeparationMod,
    offRunMod,
    defPassRushMod,
    defCoverageMod,
    defRunMod,
    defExplosiveRiskMod,
    offExplosiveMod,
    diagnostics,
  };
}

/**
 * Authentic NFL Coverage-vs-Offense rock-paper-scissors matrix.
 * Evaluates how a defense's coverage & blitz interacts with an offense's style, personnel, and alignment.
 */
export function evaluateCoverageVsOffense(
  offStyle: Gameplan['offensiveStyle'],
  offPersonnel: PersonnelPackage,
  offAlignment: FormationAlignment,
  defCoverage: Gameplan['defensivePrimaryCoverage'],
  defBlitzRate: Gameplan['defensiveBlitzRate']
): CoverageVsOffenseResult {
  let passCoverageMod = 0;
  let runDefenseMod = 0;
  let passRushMod = 0;
  let bigPlayVulnerability = 0;
  let scrambleBonusForQb = 0;
  let summary = `${defCoverage} vs ${offStyle}`;

  // 1. Coverage Family vs Offensive Style
  if (defCoverage === 'Cover 1 Man') {
    runDefenseMod += 2.5; // 8-man box
    scrambleBonusForQb += 3.5; // Defenders turn their backs in man!
    if (offStyle === 'Quick West Coast') {
      passCoverageMod += 3.5;
      summary = 'Cover 1 Man disrupts Quick West Coast timing routes';
    } else if (offStyle === 'Air Raid') {
      passCoverageMod -= 3.0;
      bigPlayVulnerability += 0.05;
      summary = 'Air Raid vertical speed stresses Cover 1 Man islands';
    } else if (offStyle === 'Power Ground') {
      runDefenseMod += 2.0;
      summary = 'Cover 1 single-high puts an extra defender in the box vs Power Ground';
    }
  } else if (defCoverage === 'Cover 2 Zone') {
    runDefenseMod -= 2.5; // 2-high light box
    if (offStyle === 'Quick West Coast') {
      passCoverageMod += 4.0;
      summary = 'Cover 2 Zone (5 underneath defenders) smothers Quick West Coast flats/slants';
    } else if (offStyle === 'Play Action Heavy') {
      passCoverageMod -= 4.5;
      bigPlayVulnerability += 0.06;
      summary = 'Play Action Heavy attacks the deep middle hole between Cover 2 safeties';
    } else if (offStyle === 'Power Ground') {
      runDefenseMod -= 2.0;
      summary = 'Power Ground pounds Cover 2’s light 2-high box';
    }
  } else if (defCoverage === 'Cover 3 Sky') {
    runDefenseMod += 2.0; // 8th man drops down
    if (offStyle === 'Air Raid') {
      passCoverageMod -= 3.5;
      bigPlayVulnerability += 0.05;
      summary = 'Air Raid four-vertical seams stretch Cover 3’s single deep safety';
    } else if (offStyle === 'Quick West Coast') {
      passCoverageMod -= 2.5;
      summary = 'Quick West Coast flats/curls exploit Cover 3’s 4-underneath spacing';
    } else if (offStyle === 'Power Ground') {
      runDefenseMod += 1.5;
      summary = 'Cover 3 Sky brings strong safety down into the run fit';
    }
  } else if (defCoverage === 'Cover 4 Quarters') {
    runDefenseMod -= 3.5; // 2-high soft box
    bigPlayVulnerability -= 0.06;
    if (offStyle === 'Air Raid' || offStyle === 'Play Action Heavy') {
      passCoverageMod += 5.0;
      summary = `Cover 4 Quarters caps ${offStyle} deep shots and intermediate overs`;
    } else if (offStyle === 'Quick West Coast') {
      passCoverageMod -= 3.0;
      summary = 'Quick West Coast checkdowns eat up soft Cover 4 underneath cushions';
    } else if (offStyle === 'Power Ground') {
      runDefenseMod -= 3.0;
      summary = 'Power Ground overwhelms Cover 4’s light 6-man box';
    }
  } else if (defCoverage === 'Cover 0 All-Out') {
    passRushMod += 6.0;
    runDefenseMod += 3.5;
    passCoverageMod -= 6.0;
    bigPlayVulnerability += 0.14;
    scrambleBonusForQb += 4.5;
    summary = 'Cover 0 brings all-out heat with zero deep safety help';
  }

  // 2. Blitz Rate vs Offensive Counters (Real NFL Blitz-Beating Physics)
  const isHeavyBlitz = defBlitzRate.includes('Aggressive') || defBlitzRate.includes('House');
  const isHouse = defBlitzRate.includes('House');

  if (isHeavyBlitz) {
    // Quick West Coast & Spread hot routes beat blitzes!
    if (offStyle === 'Quick West Coast') {
      passCoverageMod -= isHouse ? 6.0 : 3.5;
      passRushMod -= 2.5; // Ball is out in 2.0 seconds!
      summary = `Quick West Coast hot routes punish ${defBlitzRate}`;
    } else if (offAlignment === 'Spread / Empty' && offStyle === 'Air Raid') {
      // 5-man protection on long-developing routes gets sacked by heavy blitzes,
      // UNLESS QB gets it out, in which case deep bombs hit!
      passRushMod += isHouse ? 4.5 : 2.5;
      bigPlayVulnerability += isHouse ? 0.07 : 0.03;
    } else if (isHeavyPersonnelPkg(offPersonnel) && offAlignment === 'Condensed / Heavy Box') {
      // Max protect absorbs the blitz!
      passRushMod -= 2.5;
    }
  }

  return {
    passCoverageMod,
    runDefenseMod,
    passRushMod,
    bigPlayVulnerability,
    scrambleBonusForQb,
    summary,
  };
}

/**
 * Generates an intelligent, symmetric Gameplan for the AI opponent based on its
 * authentic NFL playbookStyle, actual roster attributes, AND scouting adjustments
 * against the user's visible tendencies/weaknesses!
 */
export function generateOpponentGameplan(oppTeam: Team, userTeam: Team, userGameplan: Gameplan): Gameplan {
  const offHint = oppTeam.playbookStyle.offense.toLowerCase();
  const defHint = oppTeam.playbookStyle.defense.toLowerCase();

  // Determine opponent offensive identity from team style & roster
  const oppQb = oppTeam.roster.find(p => p.position === 'QB') || oppTeam.roster[0];
  const oppRb = oppTeam.roster.find(p => p.position === 'RB') || oppTeam.roster[1];
  const oppTes = oppTeam.roster.filter(p => p.position === 'TE');

  let oppPersonnel: PersonnelPackage = '11 Personnel (1 TE, 1 RB, 3 WR)';
  let oppAlignment: FormationAlignment = 'Balanced';
  let oppStyle: Gameplan['offensiveStyle'] = 'Balanced';
  let oppTempo: TempoStrategy = 'Balanced';

  if (offHint.includes('power') || offHint.includes('duo') || offHint.includes('smashmouth') || offHint.includes('heavy')) {
    oppPersonnel = oppTes.length >= 2 ? '12 Personnel (2 TE, 1 RB, 2 WR)' : '21 Personnel (1 TE, 2 RB, 2 WR)';
    oppAlignment = 'Condensed / Heavy Box';
    oppStyle = 'Power Ground';
  } else if (offHint.includes('zone') || offHint.includes('boot') || offHint.includes('play action')) {
    oppPersonnel = '21 Personnel (1 TE, 2 RB, 2 WR)';
    oppStyle = 'Play Action Heavy';
  } else if (offHint.includes('air raid') || offHint.includes('spread') || offHint.includes('fade')) {
    oppPersonnel = '11 Personnel (1 TE, 1 RB, 3 WR)';
    oppAlignment = 'Spread / Empty';
    oppStyle = 'Air Raid';
  } else if (offHint.includes('quick') || offHint.includes('timing') || offHint.includes('screen')) {
    oppStyle = 'Quick West Coast';
  }

  // AI ADAPTIVE EXPLOITATION OF USER DEFENSIVE MISTAKES!
  // If user plays reckless House Blitz (60%), AI smartly shifts to Quick West Coast hot routes to shred underneath!
  if (userGameplan.defensiveBlitzRate.includes('House')) {
    oppStyle = 'Quick West Coast';
    oppAlignment = 'Spread / Empty';
  } else if (userGameplan.defensivePrimaryCoverage === 'Cover 4 Quarters' && (oppRb.attributes.breakTackle ?? 75) >= 84) {
    // Punish light 2-high box with the run
    oppStyle = 'Power Ground';
    oppAlignment = 'Condensed / Heavy Box';
  } else if (userGameplan.defensivePrimaryCoverage === 'Cover 0 All-Out') {
    oppStyle = 'Quick West Coast';
  }

  // Determine opponent defensive identity
  let oppCov: Gameplan['defensivePrimaryCoverage'] = 'Cover 3 Sky';
  let oppBlitz: Gameplan['defensiveBlitzRate'] = 'Balanced (30%)';
  let oppStopRun = true;

  if (defHint.includes('quarters') || defHint.includes('fangio') || defHint.includes('bracket')) {
    oppCov = 'Cover 4 Quarters';
    oppBlitz = 'Conservative (15%)';
    oppStopRun = false;
  } else if (defHint.includes('cover 2') || defHint.includes('minter')) {
    oppCov = 'Cover 2 Zone';
    oppBlitz = 'Conservative (15%)';
    oppStopRun = false;
  } else if (defHint.includes('man') || defHint.includes('robber') || defHint.includes('press')) {
    oppCov = 'Cover 1 Man';
    oppBlitz = 'Aggressive (45%)';
  } else if (defHint.includes('blitz') || defHint.includes('pressure') || defHint.includes('pinch')) {
    oppCov = 'Cover 1 Man';
    oppBlitz = 'Aggressive (45%)';
  }

  // AI DEFENSIVE ADJUSTMENTS AGAINST USER'S OFFENSE!
  const userQb = userTeam.roster.find(p => p.position === 'QB') || userTeam.roster[0];
  const userWr1 = userTeam.roster.find(p => p.position === 'WR' && p.depthChartOrder === 1) || userTeam.roster[2];
  const oppRules: string[] = [];

  if ((userWr1.attributes.routeRunning ?? 75) >= 87 || userWr1.attributes.speed >= 94) {
    oppRules.push('sub_star_wr_bracket');
  }
  if (userQb.attributes.speed >= 86) {
    oppRules.push('sub_qb_contain_spy');
  }
  oppRules.push('sub_nascar_pass_rush');

  // If user runs Air Raid, AI leans more toward Quarters/Cover 2 rather than getting torched
  if (userGameplan.offensiveStyle === 'Air Raid' && oppCov === 'Cover 3 Sky') {
    oppCov = 'Cover 4 Quarters';
    oppBlitz = 'Conservative (15%)';
  }
  // If user runs Power Ground or 13/22 personnel, AI commits to stopping the run
  if (userGameplan.offensiveStyle === 'Power Ground' || isJumboPersonnelPkg(userGameplan.personnelPackage)) {
    oppStopRun = true;
    if (oppCov === 'Cover 4 Quarters') oppCov = 'Cover 3 Sky';
  }

  // Offensive sub-rules for AI
  if (oppStyle === 'Power Ground') oppRules.push('sub_heavy_box_power');
  if (oppStyle === 'Air Raid' || oppStyle === 'Quick West Coast') oppRules.push('sub_slot_motion_mismatch');
  if ((oppQb.attributes.throwAccuracy ?? 80) >= 86 && oppStyle === 'Balanced') oppRules.push('sub_rb_choice_mismatch');

  return {
    teamId: oppTeam.id,
    week: userGameplan.week,
    opponentTeamId: userTeam.id,
    offensivePlaybookId: 'pb_custom',
    defensivePlaybookId: 'def_pb_43',
    personnelPackage: oppPersonnel,
    formationAlignment: oppAlignment,
    tempo: oppTempo,
    activeSubStrategyRuleIds: oppRules,
    skillTouches: [],
    maxInstallSlots: 2,
    installedPlays: [],
    offensiveStyle: oppStyle,
    fourthDownAggressiveness: 'Analytics',
    redzoneFocus: 'Star Target ISO',
    defensivePrimaryCoverage: oppCov,
    defensiveBlitzRate: oppBlitz,
    stopTheRunPriority: oppStopRun,
    gameplanReadinessScore: 80,
  };
}

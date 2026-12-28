import { Gameplan } from '../types/gameplan';
import { Team } from '../types/team';
import { GameDifficulty } from '../types/coach';
import { FormationAlignment, PersonnelPackage, TempoStrategy } from '../types/strategy';
import { MADDEN_OFFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';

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

  // Playbook Anchor: Weekly Base Personnel vs Season-Locked Playbook Identity
  const installedOffPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === gameplan.offensivePlaybookId);
  if (installedOffPb && installedOffPb.id !== 'pb_custom') {
    const pbIsHeavy = isHeavyPersonnelPkg(installedOffPb.primaryPersonnel);
    const pbIsLight = isLightPersonnelPkg(installedOffPb.primaryPersonnel);
    const extremeStretch =
      (pbIsHeavy && pkg.startsWith('10 ')) ||
      (pbIsLight && isJumboPersonnelPkg(pkg));

    if (extremeStretch) {
      offSeparationMod -= 1.8;
      offRunMod -= 1.2;
      diagnostics.push({
        id: 'warn_playbook_personnel_stretch',
        severity: 'warning',
        side: 'Offense',
        title: `Playbook Stretch: ${pkg.split(' ')[0]} Base inside ${installedOffPb.playbookName}`,
        detail: `Your season playbook is anchored in ${installedOffPb.primaryPersonnel.split(' ')[0]} Personnel. Emphasizing ${pkg.split(' ')[0]} Personnel as your weekly base still rotates ~35% of snaps back to your core playbook sets and adds slight unfamiliarity friction.`,
        impactSummary: '-1.8 pass rhythm, -1.2 run familiarity (35% core playbook blend)',
      });
    } else if (pkg === installedOffPb.primaryPersonnel) {
      offSeparationMod += 0.8;
      offRunMod += 0.8;
      diagnostics.push({
        id: 'syn_playbook_personnel_fit',
        severity: 'synergy',
        side: 'Offense',
        title: `Playbook Continuity: ${pkg.split(' ')[0]} Core Mastery`,
        detail: `Running ${pkg.split(' ')[0]} Personnel as your weekly base aligns directly with ${installedOffPb.playbookName}'s core installation.`,
        impactSummary: '+0.8 pass & run execution familiarity',
      });
    }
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

export function getDifficultyAiExecutionBonus(difficulty: GameDifficulty = 'Medium'): number {
  if (difficulty === 'Easy') return -1.8;
  if (difficulty === 'Hard') return 1.2;
  return 0;
}

export interface PlaybookFocusBonus {
  offRunBonus: number;
  offPassBonus: number;
  offPassProBonus: number;
  defRushBonus: number;
  defCovBonus: number;
  offTriggeredName?: string;
  defTriggeredName?: string;
}

/**
 * Evaluates weekly practice focus on signature plays ALREADY in the team's locked base playbooks.
 * Drilling a play increases execution sharpness in the exact situations that play targets.
 */
export function evaluateWeeklyPlaybookFocus(
  offFocus: string | undefined,
  defFocus: string | undefined,
  context: { isRun: boolean; isRedZone: boolean; down: number; distance: number }
): PlaybookFocusBonus {
  let offRunBonus = 0;
  let offPassBonus = 0;
  let offPassProBonus = 0;
  let defRushBonus = 0;
  let defCovBonus = 0;
  let offTriggeredName: string | undefined;
  let defTriggeredName: string | undefined;

  if (offFocus) {
    const f = offFocus.toLowerCase();
    const isRunConcept =
      f.includes('zone') || f.includes('power') || f.includes('sweep') || f.includes('stretch') ||
      f.includes('option') || f.includes('bash') || f.includes('sneak') || f.includes('toss') ||
      f.includes('cutback') || f.includes('pitch');
    const isRedZoneConcept = f.includes('red zone') || f.includes('fade') || f.includes('corner') || f.includes('goal');
    const isQuickOrScreen = f.includes('mesh') || f.includes('screen') || f.includes('rpo') || f.includes('drive') || f.includes('quick') || f.includes('spacing') || f.includes('choice');

    if (isRunConcept && context.isRun) {
      offRunBonus = 2.6;
      offTriggeredName = offFocus;
    } else if (isRedZoneConcept && context.isRedZone && !context.isRun) {
      offPassBonus = 3.8;
      offTriggeredName = offFocus;
    } else if (isQuickOrScreen && !context.isRun) {
      offPassBonus = 2.2;
      offPassProBonus = 1.6;
      offTriggeredName = offFocus;
    } else if (!isRunConcept && !context.isRun) {
      // Play-action, seam, post, deep over/cross concepts
      offPassBonus = 2.4;
      offTriggeredName = offFocus;
    }
  }

  if (defFocus) {
    const d = defFocus.toLowerCase();
    const isBlitzConcept =
      d.includes('blitz') || d.includes('pressure') || d.includes('rush') || d.includes('pinch') ||
      d.includes('dog') || d.includes('creeper') || d.includes('crash');

    if (isBlitzConcept) {
      defRushBonus = context.down === 3 ? 3.2 : 2.2;
      defTriggeredName = defFocus;
    } else {
      // Coverage family sharpening (Cover 3, Quarters, Tampa 2, Bracket, Robber, Palms)
      defCovBonus = 2.4;
      defTriggeredName = defFocus;
    }
  }

  return {
    offRunBonus,
    offPassBonus,
    offPassProBonus,
    defRushBonus,
    defCovBonus,
    offTriggeredName,
    defTriggeredName,
  };
}

/**
 * Generates a difficulty-scaled symmetric Gameplan for the AI opponent:
 * - Easy: Basic, non-adaptive playbook defaults without roster or weakness optimization.
 * - Medium: Optimizes personnel, philosophy, and coverage around its OWN roster attributes + solid adjustments.
 * - Hard: Optimizes around BOTH its own roster AND the user's weakest links (matchup hunting + exact scheme counters).
 */
export function generateOpponentGameplan(
  oppTeam: Team,
  userTeam: Team,
  userGameplan: Gameplan,
  difficulty: GameDifficulty = 'Medium'
): Gameplan {
  const offHint = oppTeam.playbookStyle.offense.toLowerCase();
  const defHint = oppTeam.playbookStyle.defense.toLowerCase();

  const oppQb = oppTeam.roster.find(p => p.position === 'QB') || oppTeam.roster[0];
  const oppRb = oppTeam.roster.find(p => p.position === 'RB') || oppTeam.roster[1];
  const oppWrs = oppTeam.roster.filter(p => p.position === 'WR').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const oppTes = oppTeam.roster.filter(p => p.position === 'TE').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const oppOl = oppTeam.roster.filter(p => ['OT', 'OG', 'C'].includes(p.position));
  const oppCbs = oppTeam.roster.filter(p => p.position === 'CB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);

  const avgOppOlRbk = oppOl.reduce((s, p) => s + (p.attributes.runBlock ?? 74), 0) / Math.max(1, oppOl.length);
  const avgOppWrRte = oppWrs.slice(0, 2).reduce((s, p) => s + (p.attributes.routeRunning ?? 76), 0) / Math.max(1, Math.min(2, oppWrs.length));
  const avgOppTeRte = oppTes.slice(0, 2).reduce((s, p) => s + (p.attributes.routeRunning ?? 70), 0) / Math.max(1, Math.min(2, oppTes.length));
  const avgOppCbMan = oppCbs.slice(0, 2).reduce((s, p) => s + (p.attributes.manCoverage ?? 76), 0) / Math.max(1, Math.min(2, oppCbs.length));

  // === EASY DIFFICULTY: Basic, static AI coach (does not optimize for roster or counter user) ===
  if (difficulty === 'Easy') {
    let easyStyle: Gameplan['offensiveStyle'] = 'Balanced';
    if (offHint.includes('power') || offHint.includes('smashmouth')) easyStyle = 'Power Ground';
    else if (offHint.includes('air raid') || offHint.includes('spread')) easyStyle = 'Air Raid';

    return {
      teamId: oppTeam.id,
      week: userGameplan.week,
      opponentTeamId: userTeam.id,
      offensivePlaybookId: 'pb_custom',
      defensivePlaybookId: 'def_pb_43',
      personnelPackage: '11 Personnel (1 TE, 1 RB, 3 WR)',
      formationAlignment: 'Balanced',
      tempo: 'Balanced',
      activeSubStrategyRuleIds: [], // Easy AI doesn't deploy matchup sub-rules
      skillTouches: [],
      maxInstallSlots: 1,
      installedPlays: [],
      offensiveStyle: easyStyle,
      fourthDownAggressiveness: 'Conservative',
      redzoneFocus: 'Star Target ISO',
      defensivePrimaryCoverage: 'Cover 3 Sky',
      defensiveBlitzRate: 'Balanced (30%)',
      stopTheRunPriority: false,
      gameplanReadinessScore: 65,
    };
  }

  // === MEDIUM & HARD: Roster-Optimized Offensive Identity ===
  let oppPersonnel: PersonnelPackage = '11 Personnel (1 TE, 1 RB, 3 WR)';
  let oppAlignment: FormationAlignment = 'Balanced';
  let oppStyle: Gameplan['offensiveStyle'] = 'Balanced';
  let oppTempo: TempoStrategy = 'Balanced';
  let oppPlaybookId = 'pb_custom';

  const rbStrength = (oppRb.attributes.breakTackle ?? 75) * 0.55 + oppRb.attributes.speed * 0.45;

  // Optimize around actual roster attributes & real team identity without forcing 90% pass!
  if (avgOppOlRbk >= 83 && rbStrength >= 84) {
    oppPersonnel = oppTes.length >= 2 && avgOppTeRte >= 76 ? '12 Personnel (2 TE, 1 RB, 2 WR)' : '21 Personnel (1 TE, 2 RB, 2 WR)';
    oppAlignment = 'Condensed / Heavy Box';
    oppStyle = (oppQb.attributes.throwAccuracy ?? 78) >= 85 ? 'Play Action Heavy' : 'Power Ground';
    oppPlaybookId = offHint.includes('zone') ? 'pb_sf' : 'pb_det';
  } else if (oppQb.attributes.speed >= 88 && rbStrength >= 80) {
    oppPersonnel = '12 Personnel (2 TE, 1 RB, 2 WR)';
    oppAlignment = 'Balanced';
    oppStyle = 'Play Action Heavy';
    oppPlaybookId = 'pb_bal';
  } else if (oppTes.length >= 2 && avgOppTeRte >= 81) {
    oppPersonnel = '12 Personnel (2 TE, 1 RB, 2 WR)';
    oppAlignment = 'Balanced';
    oppStyle = 'Play Action Heavy';
    oppPlaybookId = 'pb_det';
  } else if (
    avgOppWrRte >= 88 &&
    (oppQb.attributes.throwAccuracy ?? 78) >= 88 &&
    rbStrength < 83
  ) {
    // True pass-first aerial roster (e.g. CIN) — Air Raid with Balanced splits (not extreme Empty every snap)
    oppPersonnel = '11 Personnel (1 TE, 1 RB, 3 WR)';
    oppAlignment = 'Balanced';
    oppStyle = 'Air Raid';
    oppPlaybookId = 'pb_buf';
  } else if (offHint.includes('power') || offHint.includes('duo') || offHint.includes('smashmouth')) {
    oppPersonnel = '21 Personnel (1 TE, 2 RB, 2 WR)';
    oppAlignment = 'Condensed / Heavy Box';
    oppStyle = 'Power Ground';
    oppPlaybookId = 'pb_det';
  } else if (offHint.includes('zone') || offHint.includes('boot')) {
    oppStyle = 'Play Action Heavy';
    oppPlaybookId = 'pb_sf';
  } else if (offHint.includes('quick') || offHint.includes('timing') || offHint.includes('west coast')) {
    oppStyle = 'Quick West Coast';
    oppPlaybookId = 'pb_kc';
  } else if (offHint.includes('spread') || offHint.includes('air')) {
    oppStyle = 'Balanced';
    oppPlaybookId = 'pb_kc';
  }

  // Defensive roster optimization (build coverage & rush around own secondary/front strengths!)
  let oppCov: Gameplan['defensivePrimaryCoverage'] = 'Cover 3 Sky';
  let oppBlitz: Gameplan['defensiveBlitzRate'] = 'Balanced (30%)';
  let oppStopRun = true;

  const oppEdge = oppTeam.roster.filter(p => p.position === 'EDGE' || p.position === 'DT');
  const avgOppPassRush = oppEdge.slice(0, 3).reduce((s, p) => s + (p.attributes.passRush ?? 76), 0) / Math.max(1, Math.min(3, oppEdge.length));
  const avgOppCbZone = oppCbs.slice(0, 2).reduce((s, p) => s + (p.attributes.zoneCoverage ?? 76), 0) / Math.max(1, Math.min(2, oppCbs.length));

  if (defHint.includes('quarters') || defHint.includes('fangio') || defHint.includes('bracket')) {
    oppCov = 'Cover 4 Quarters';
    oppBlitz = 'Conservative (15%)';
    oppStopRun = false;
  } else if (defHint.includes('cover 2') || defHint.includes('minter')) {
    oppCov = 'Cover 2 Zone';
    oppBlitz = 'Conservative (15%)';
    oppStopRun = false;
  } else if ((defHint.includes('man') || defHint.includes('robber') || defHint.includes('press')) && avgOppCbMan >= 84) {
    oppCov = 'Cover 1 Man';
    oppBlitz = avgOppPassRush >= 85 ? 'Balanced (30%)' : 'Aggressive (45%)';
  } else if (avgOppCbMan >= 87 && avgOppCbMan > avgOppCbZone + 3) {
    oppCov = 'Cover 1 Man';
    oppBlitz = 'Balanced (30%)';
  } else if (avgOppCbZone >= 85) {
    oppCov = 'Cover 3 Sky';
    oppBlitz = avgOppPassRush >= 86 ? 'Conservative (15%)' : 'Balanced (30%)';
  }

  const userQb = userTeam.roster.find(p => p.position === 'QB') || userTeam.roster[0];
  const userRb = userTeam.roster.find(p => p.position === 'RB') || userTeam.roster[1];
  const userWrs = userTeam.roster.filter(p => p.position === 'WR').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const userWr1 = userWrs[0] || userTeam.roster[2];
  const userOl = userTeam.roster.filter(p => ['OT', 'OG', 'C'].includes(p.position));
  const userLbs = userTeam.roster.filter(p => p.position === 'LB');
  const userCbs = userTeam.roster.filter(p => p.position === 'CB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);

  const avgUserLbCov = userLbs.reduce((s, p) => s + (p.attributes.zoneCoverage ?? 74), 0) / Math.max(1, userLbs.length);
  const avgUserOlPbk = userOl.reduce((s, p) => s + (p.attributes.passBlock ?? 76), 0) / Math.max(1, userOl.length);
  const avgUserOlRbk = userOl.reduce((s, p) => s + (p.attributes.runBlock ?? 76), 0) / Math.max(1, userOl.length);
  const avgUserWrRte = userWrs.slice(0, 2).reduce((s, p) => s + (p.attributes.routeRunning ?? 76), 0) / Math.max(1, Math.min(2, userWrs.length));
  const avgUserCbMan = userCbs.slice(0, 2).reduce((s, p) => s + (p.attributes.manCoverage ?? 76), 0) / Math.max(1, Math.min(2, userCbs.length));

  const oppRules: string[] = [];

  // Medium & Hard: Scout obvious star threats on user's roster (not peeking secret weekly playsheet!)
  if ((userWr1.attributes.routeRunning ?? 75) >= 88 || userWr1.attributes.speed >= 95) {
    oppRules.push('sub_star_wr_bracket');
  }
  if (userQb.attributes.speed >= 88) {
    oppRules.push('sub_qb_contain_spy');
  }
  if (avgOppPassRush >= 83) {
    oppRules.push('sub_nascar_pass_rush');
  }

  // Own offensive sub-rules matching AI's roster identity
  if (oppStyle === 'Power Ground') oppRules.push('sub_heavy_box_power');
  if (oppStyle === 'Air Raid' || oppStyle === 'Quick West Coast') oppRules.push('sub_slot_motion_mismatch');

  // Realistic in-game hot-route adjustment ONLY against extreme all-out blitz cheese
  if (userGameplan.defensiveBlitzRate.includes('House') || userGameplan.defensivePrimaryCoverage === 'Cover 0 All-Out') {
    oppStyle = 'Quick West Coast';
    oppAlignment = 'Balanced';
    oppPersonnel = '11 Personnel (1 TE, 1 RB, 3 WR)';
  }

  // === HARD DIFFICULTY: Roster-Matched Defensive Shell + Ruthless User-Roster Weakness Hunting ===
  if (difficulty === 'Hard') {
    // Choose coverage shell tailored to the USER'S ROSTER build (elite passing vs elite power run), never peeking playsheet
    const userIsElitePassRoster = (userQb.attributes.throwAccuracy ?? 78) >= 87 && avgUserWrRte >= 85;
    const userIsEliteRunRoster = avgUserOlRbk >= 84 && (userRb.attributes.breakTackle ?? 75) >= 86;

    if (userIsElitePassRoster && !userIsEliteRunRoster) {
      oppCov = avgOppCbMan >= 88 ? 'Cover 1 Man' : 'Cover 4 Quarters';
      oppBlitz = oppCov === 'Cover 1 Man' ? 'Balanced (30%)' : 'Conservative (15%)';
      oppStopRun = false;
    } else if (userIsEliteRunRoster) {
      oppCov = 'Cover 3 Sky';
      oppBlitz = 'Balanced (30%)';
      oppStopRun = true;
    }

    // Exploit weak user OL pass protection with NASCAR pass rush & aggressive pressure (only in Man/Cover 3)
    if (avgUserOlPbk < 80) {
      oppRules.push('sub_nascar_pass_rush');
      if (oppCov === 'Cover 1 Man') oppBlitz = 'Aggressive (45%)';
    }

    // Hunt weak user LBs in coverage with RB choice routes / tempo shifts
    if (avgUserLbCov < 80) {
      oppRules.push('sub_rb_choice_mismatch');
      if (oppTes.length >= 2 && avgOppTeRte >= 80) {
        oppTempo = 'Up-Tempo (Hurry-Up)';
        oppRules.push('sub_tempo_formation_shift');
      }
    }

    // Hunt weak user CBs with spread spacing if AI has the WRs/QB for it (without abandoning the run!)
    if (avgUserCbMan < 80 && avgOppWrRte >= 85 && (oppQb.attributes.throwAccuracy ?? 78) >= 84 && oppStyle === 'Balanced') {
      oppStyle = 'Quick West Coast';
      oppAlignment = 'Balanced';
    }

    // Hunt height advantage with tall WR1 vs shorter CB1
    const oppWr1 = oppWrs[0];
    const userCb1 = userCbs[0];
    if (oppWr1 && userCb1 && (oppWr1.heightInches - userCb1.heightInches >= 2)) {
      oppRules.push('sub_boundary_size_iso');
    }

    // Spy mobile QBs >= 84 SPD on Hard
    if (userQb.attributes.speed >= 84 && !oppRules.includes('sub_qb_contain_spy')) {
      oppRules.push('sub_qb_contain_spy');
    }
  }

  const oppDls = oppTeam.roster.filter(p => p.position === 'EDGE' || p.position === 'DT').sort((a, b) => b.overall - a.overall);
  const oppDlDepthAvg = oppDls.slice(4, 8).reduce((s, p) => s + p.overall, 0) / Math.max(1, oppDls.slice(4, 8).length);
  const oppRbs = oppTeam.roster.filter(p => p.position === 'RB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
  const oppRb2Ovr = oppRbs[1]?.overall ?? 70;

  return {
    teamId: oppTeam.id,
    week: userGameplan.week,
    opponentTeamId: userTeam.id,
    offensivePlaybookId: oppPlaybookId,
    defensivePlaybookId: 'def_pb_43',
    personnelPackage: oppPersonnel,
    formationAlignment: oppAlignment,
    tempo: oppTempo,
    subRotation: {
      rb: oppRb2Ovr >= 77 ? 'Heavy Rotation' : oppRb2Ovr >= 72 ? 'Balanced' : 'Workhorse',
      wr: 'Balanced',
      te: oppTes.length >= 2 && (oppTes[1]?.overall ?? 68) >= 75 ? 'Heavy Rotation' : 'Balanced',
      dl: oppDlDepthAvg >= 74 ? 'Heavy Rotation' : 'Balanced',
      lb: 'Balanced',
      db: 'Workhorse',
    },
    activeSubStrategyRuleIds: Array.from(new Set(oppRules)).slice(0, difficulty === 'Hard' ? 3 : 2),
    skillTouches: [],
    maxInstallSlots: difficulty === 'Hard' ? 3 : 2,
    installedPlays: [],
    offensiveStyle: oppStyle,
    fourthDownAggressiveness: 'Analytics',
    redzoneFocus: 'Star Target ISO',
    defensivePrimaryCoverage: oppCov,
    defensiveBlitzRate: oppBlitz,
    stopTheRunPriority: oppStopRun,
    gameplanReadinessScore: difficulty === 'Hard' ? 88 : 78,
  };
}

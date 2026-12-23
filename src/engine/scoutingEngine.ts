import { Team } from '../types/team';
import { CoachProfile } from '../types/coach';
import { ScoutingReport, OpponentFormationTendency, SituationalTendency, TargetDistributionItem, FavoredPlayTelemetry, OpponentWeakness } from '../types/gameplan';

export function calculateScoutingTier(coach: CoachProfile): number {
  if (coach.skills['scout_t5']) return 5;
  if (coach.skills['scout_t4']) return 4;
  if (coach.skills['scout_t3']) return 3;
  if (coach.skills['scout_t2']) return 2;
  return 1;
}

export function generateScoutingReport(opponent: Team, userTeam: Team, coach: CoachProfile): ScoutingReport {
  const tier = calculateScoutingTier(coach);
  
  // Find key players on opponent
  const qb = opponent.roster.find(p => p.position === 'QB') || opponent.roster[0];
  const rb1 = opponent.roster.find(p => p.position === 'RB' && p.depthChartOrder === 1) || opponent.roster[1];
  const wr1 = opponent.roster.find(p => p.position === 'WR' && p.depthChartOrder === 1) || opponent.roster[2];
  const wr2 = opponent.roster.find(p => p.position === 'WR' && p.depthChartOrder === 2) || opponent.roster[3];
  const te1 = opponent.roster.find(p => p.position === 'TE' && p.depthChartOrder === 1) || opponent.roster[4];
  const edge1 = opponent.roster.find(p => p.position === 'EDGE' || p.position === 'DT');
  const cb1 = opponent.roster.find(p => p.position === 'CB' && p.depthChartOrder === 1);
  const cb2 = opponent.roster.find(p => p.position === 'CB' && p.depthChartOrder === 2);

  const isPassHeavy = opponent.offensiveRating >= 88 && (qb.overall >= 88 || opponent.playbookStyle.offense.toLowerCase().includes('spread') || opponent.playbookStyle.offense.toLowerCase().includes('air raid'));
  const isRunHeavy = !isPassHeavy && (rb1.overall >= 88 || opponent.playbookStyle.offense.toLowerCase().includes('power') || opponent.playbookStyle.offense.toLowerCase().includes('zone'));

  const baseRunSplit = isRunHeavy ? 56 : isPassHeavy ? 36 : 46;
  const basePassSplit = 100 - baseRunSplit;

  // Formations
  const topFormations: OpponentFormationTendency[] = [
    {
      formation: isPassHeavy ? 'Shotgun 11 Personnel (3 WR, 1 TE)' : 'Singleback Ace (12 Personnel)',
      usagePercent: isPassHeavy ? 52 : 38,
      runPassSplit: isPassHeavy ? { run: 22, pass: 78 } : { run: 60, pass: 40 },
      effectiveness: 'High',
    },
    {
      formation: isPassHeavy ? 'Empty Gun 5-Wide' : 'Shotgun 11 Personnel (3 WR, 1 TE)',
      usagePercent: 28,
      runPassSplit: isPassHeavy ? { run: 5, pass: 95 } : { run: 35, pass: 65 },
      effectiveness: 'Average',
    },
    {
      formation: 'Pistol Strong / Read Option',
      usagePercent: 20,
      runPassSplit: { run: 55, pass: 45 },
      effectiveness: opponent.overallRating > 85 ? 'High' : 'Vulnerable',
    },
  ];

  // Situations
  const situations: SituationalTendency[] = [
    {
      situation: '1st & 10',
      runPercent: isRunHeavy ? 68 : isPassHeavy ? 38 : 52,
      passPercent: isRunHeavy ? 32 : isPassHeavy ? 62 : 48,
      blitzPercent: 22,
      favoriteConcept: isRunHeavy ? 'Duo Power / Outside Zone' : 'PA Bootleg & Dig Concepts',
    },
    {
      situation: '2nd & Medium (3-6)',
      runPercent: 45,
      passPercent: 55,
      blitzPercent: 30,
      favoriteConcept: 'Quick Out / HB Screen Delay',
    },
    {
      situation: '3rd & Short (1-2)',
      runPercent: 72,
      passPercent: 28,
      blitzPercent: 42,
      favoriteConcept: 'Power G-Lead / QB Sneak',
    },
    {
      situation: '3rd & Long (7+)',
      runPercent: 12,
      passPercent: 88,
      blitzPercent: 55,
      favoriteConcept: 'Four Verticals / Deep Over Route',
    },
    {
      situation: 'Red Zone (<20 yd)',
      runPercent: isRunHeavy ? 64 : 45,
      passPercent: isRunHeavy ? 36 : 55,
      blitzPercent: 48,
      favoriteConcept: 'TE Seam / HB Fade Wheel',
    },
    {
      situation: '2-Minute Drill',
      runPercent: 8,
      passPercent: 92,
      blitzPercent: 60,
      favoriteConcept: 'Boundary Sideline Out & Deep Crossers',
    },
  ];

  // Target distributions
  const targetDistribution: TargetDistributionItem[] = [
    {
      playerId: wr1.id,
      playerName: wr1.name,
      position: 'WR1',
      overall: wr1.overall,
      targetSharePercent: wr1.overall >= 92 ? 34 : 28,
      favoredRoutes: ['Deep Post', 'Crossing Over', 'Back-Shoulder Fade'],
      explosivePlayThreat: wr1.overall >= 90 ? 'Extreme' : 'High',
      redzoneTargetRank: 1,
    },
    {
      playerId: te1 ? te1.id : 'te1_default',
      playerName: te1 ? te1.name : 'Starting TE',
      position: 'TE1',
      overall: te1 ? te1.overall : 80,
      targetSharePercent: te1 && te1.overall >= 90 ? 25 : 18,
      favoredRoutes: ['Seam Route', 'Out & Up', 'Flat Cross'],
      explosivePlayThreat: te1 && te1.overall >= 88 ? 'High' : 'Moderate',
      redzoneTargetRank: 2,
    },
    {
      playerId: wr2 ? wr2.id : 'wr2_default',
      playerName: wr2 ? wr2.name : 'WR2',
      position: 'WR2',
      overall: wr2 ? wr2.overall : 80,
      targetSharePercent: 20,
      favoredRoutes: ['Quick Slant', 'Dig', 'Corner'],
      explosivePlayThreat: 'Moderate',
      redzoneTargetRank: 3,
    },
    {
      playerId: rb1 ? rb1.id : 'rb1_default',
      playerName: rb1 ? rb1.name : 'RB1',
      position: 'RB1',
      overall: rb1 ? rb1.overall : 84,
      targetSharePercent: 16,
      favoredRoutes: ['Checkdown Angle', 'Screen Delay', 'Wheel'],
      explosivePlayThreat: rb1 && rb1.overall >= 92 ? 'High' : 'Moderate',
      redzoneTargetRank: 4,
    },
  ];

  // Favored play telemetry & tells
  const favoredPlays: FavoredPlayTelemetry[] = [
    {
      playName: isPassHeavy ? 'Gun Trips: PA Deep Crossers' : 'Singleback: Stretch Outside Zone',
      formation: isPassHeavy ? 'Shotgun Trips Right' : 'Singleback Ace',
      type: isPassHeavy ? 'PlayAction' : 'Run',
      situation: '1st & 10',
      frequency: 44,
      primaryRead: isPassHeavy ? wr1.name : rb1.name,
      counterStrategy: isPassHeavy ? 'Cover 2 Sink or Bracket Safety' : '8-Man Loaded Spill Box',
      yardsPerPlayAvg: 7.8,
    },
    {
      playName: 'Gun 11: HB Delay Screen',
      formation: 'Shotgun 11 Personnel',
      type: 'Screen',
      situation: '2nd & Medium (3-6)',
      frequency: 38,
      primaryRead: rb1.name,
      counterStrategy: 'Disciplined DL Rush & Jam Press Cloud',
      yardsPerPlayAvg: 8.4,
    },
    {
      playName: 'Gun Empty: Slot Four Verticals',
      formation: 'Empty Gun 5-Wide',
      type: 'Pass',
      situation: '3rd & Long (7+)',
      frequency: 52,
      primaryRead: wr1.name,
      counterStrategy: 'Bracket Double Team WR1 + Cover 4 Quarters',
      yardsPerPlayAvg: 11.2,
    },
    {
      playName: 'Pistol: TE Quick Flat & Wheel',
      formation: 'Pistol Strong',
      type: 'Pass',
      situation: 'Red Zone (<20 yd)',
      frequency: 41,
      primaryRead: te1 ? te1.name : 'Tight End',
      counterStrategy: 'Cover 1 Man Robber with Safety Spy',
      yardsPerPlayAvg: 5.9,
    },
  ];

  // Weaknesses
  const weaknesses: OpponentWeakness[] = [];
  
  if (opponent.defensiveRating <= 85 || (cb2 && cb2.overall <= 82)) {
    weaknesses.push({
      id: 'weak_slot_cb',
      area: 'Secondary Coverage',
      title: 'Vulnerable CB2 / Slot Matchup',
      description: `Opponent boundary/slot cornerback allows a 71% completion rate on inside slants and quick in-routes.`,
      severity: 'Critical',
      recommendedCounter: 'Install: Glance Slant RPO or Empty 5-Wide Slot ISO',
      targetPositionOrPlayer: cb2 ? cb2.name : 'CB2',
      suggestedInstallPlayId: 'inst_slant_rpo',
    });
  }

  if (opponent.playbookStyle.defense.toLowerCase().includes('blitz') || opponent.defensiveRating < 88) {
    weaknesses.push({
      id: 'weak_blitz_heavy',
      area: 'Linebacker Discipline',
      title: 'Aggressive Blitzing Over-Commitment',
      description: `Defensive coordinator dials up blitzes on 48%+ of 2nd/3rd downs, leaving the middle wide open for screen counters.`,
      severity: 'Critical',
      recommendedCounter: 'Install: HB Delay Screen Trap',
      suggestedInstallPlayId: 'inst_hb_screen_delay',
    });
  }

  if (opponent.playbookStyle.defense.toLowerCase().includes('cover 3') || opponent.playbookStyle.defense.toLowerCase().includes('single-high')) {
    weaknesses.push({
      id: 'weak_aggro_lbs',
      area: 'Linebacker Discipline',
      title: 'Linebackers Bite Hard on Play-Action',
      description: `Opponent linebackers trigger downhill aggressively on run action, surrendering massive passing lanes on deep crossing routes.`,
      severity: 'Critical',
      recommendedCounter: 'Install: PA Deep Crossers & Over',
      suggestedInstallPlayId: 'inst_pa_crossers',
    });
  }

  if (wr1.overall >= 88) {
    weaknesses.push({
      id: 'weak_wr1_heavy_reliance',
      area: 'Pass Protection',
      title: `Heavy Target Funnel to WR1 (${wr1.name})`,
      description: `Opponent QB forces throws to ${wr1.name} even in contested coverage (34% target share). Double-teaming him disrupts their entire passing timing.`,
      severity: 'Critical',
      recommendedCounter: 'Install: Bracket Double Team WR1',
      targetPositionOrPlayer: wr1.name,
      suggestedInstallPlayId: 'inst_bracket_wr1',
    });
  }

  if (weaknesses.length < 2) {
    weaknesses.push({
      id: 'weak_slow_edge',
      area: 'Run Defense',
      title: 'Sluggish Edge Setting on Perimeter Runs',
      description: `Defensive end crashes inside against zone looks, leaving the edge vulnerable to outside zone stretches and sweep concepts.`,
      severity: 'Moderate',
      recommendedCounter: 'Install: Outside Zone Weakside Stretch',
      suggestedInstallPlayId: 'inst_outside_stretch',
    });
  }

  // Matchup advantages
  const ourStarWr = userTeam.roster.find(p => p.position === 'WR' && p.depthChartOrder === 1);
  const theirCb = opponent.roster.find(p => p.position === 'CB' && p.depthChartOrder === 2);
  const ourEdge = userTeam.roster.find(p => p.position === 'EDGE' && p.depthChartOrder === 1);
  const theirOt = opponent.roster.find(p => p.position === 'OT' && p.depthChartOrder === 2);

  const matchupAdvantages = [
    {
      advantage: 'Perimeter Speed Mismatch',
      ourPlayer: ourStarWr ? `${ourStarWr.name} (${ourStarWr.overall} OVR)` : 'WR1',
      theirPlayer: theirCb ? `${theirCb.name} (${theirCb.overall} OVR)` : 'CB2',
      grade: 'A+' as const,
    },
    {
      advantage: 'Edge Rush vs Right Tackle',
      ourPlayer: ourEdge ? `${ourEdge.name} (${ourEdge.overall} OVR)` : 'EDGE1',
      theirPlayer: theirOt ? `${theirOt.name} (${theirOt.overall} OVR)` : 'RT',
      grade: 'A' as const,
    },
  ];

  return {
    opponentTeamId: opponent.id,
    opponentTeamName: opponent.name,
    opponentRecord: `${opponent.record.wins}-${opponent.record.losses}`,
    offensiveRating: opponent.offensiveRating,
    defensiveRating: opponent.defensiveRating,
    scoutingTierUnlocked: tier,
    baseOffensivePhilosophy: opponent.playbookStyle.offense,
    baseDefensiveFront: opponent.playbookStyle.defense,
    overallRunPassSplit: { run: baseRunSplit, pass: basePassSplit },
    topFormations,
    situations,
    defensiveBlitzTendency: {
      standardBlitzRate: 26,
      thirdDownBlitzRate: isPassHeavy ? 42 : 52,
      favoredBlitzType: opponent.playbookStyle.defense.includes('3-4') ? 'Fire Zone 3-Deep' : 'Overload Nickel Blitz',
    },
    targetDistribution,
    rbTouchSplit: {
      primaryRbName: rb1 ? rb1.name : 'Starting RB',
      primaryCarryShare: 72,
      secondaryCarryShare: 28,
    },
    favoredPlays,
    signaturePlays: [favoredPlays[0].playName, favoredPlays[2].playName],
    weaknesses,
    matchupAdvantages,
  };
}

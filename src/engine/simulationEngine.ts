import { Team } from '../types/team';
import { Player, formatHeight } from '../types/player';
import { Gameplan } from '../types/gameplan';
import { BoxScore, DriveEvent, PlayEvent, PlayerGameLog, CoachXpDebrief } from '../types/game';
import { CoachProfile } from '../types/coach';
import { FormationAlignment, PersonnelPackage } from '../types/strategy';
import {
  DefensiveShell,
  ReceiverRole,
  assignCoverageDefender,
  clamp,
  evaluatePassProtection,
  evaluateReceivingMatchup,
  evaluateRunMatchup,
  getContactMassEdge,
  getEligibleReceiverRoles,
  getFrontSeven,
  getNaturalDefensiveShell,
  getSecondary,
  getSkillPlayers,
  isHeavyPersonnel,
} from './matchupEngine';
import {
  evaluateCoverageVsOffense,
  evaluateSchemeCoherence,
  evaluateWeeklyPlaybookFocus,
  generateOpponentGameplan,
  getDifficultyAiExecutionBonus,
} from './schemeMatrix';

export interface SimResult {
  boxScore: BoxScore;
  xpDebrief: CoachXpDebrief;
  updatedCoach: CoachProfile;
  updatedUserTeam: Team;
  updatedOpponentTeam: Team;
}

export function simulateGame(
  userTeam: Team,
  opponentTeam: Team,
  gameplan: Gameplan,
  coach: CoachProfile,
  isUserHome: boolean = true
): SimResult {
  const homeTeam = isUserHome ? userTeam : opponentTeam;
  const awayTeam = isUserHome ? opponentTeam : userTeam;
  const isUserOffense = (teamId: string) => teamId === userTeam.id;
  const difficulty = coach.difficulty || 'Medium';
  const aiExecBonus = getDifficultyAiExecutionBonus(difficulty);

  // Generate a difficulty-scaled symmetric gameplan for the AI opponent!
  const oppGameplan = generateOpponentGameplan(opponentTeam, userTeam, gameplan, difficulty);

  // Pre-evaluate internal scheme coherence (synergies & conflicts) for BOTH teams symmetrically!
  const userCoherence = evaluateSchemeCoherence(gameplan, userTeam);
  const oppCoherence = evaluateSchemeCoherence(oppGameplan, opponentTeam);

  const drives: DriveEvent[] = [];
  const playerLogs: Map<string, PlayerGameLog> = new Map();

  const getLog = (player: Player, teamId: string): PlayerGameLog => {
    if (!playerLogs.has(player.id)) {
      playerLogs.set(player.id, {
        playerId: player.id,
        playerName: player.name,
        position: player.position,
        teamId,
        stats: {
          gamesPlayed: 1,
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
      });
    }
    return playerLogs.get(player.id)!;
  };

  let homeScore = 0;
  let awayScore = 0;
  const homeQuarterScores = [0, 0, 0, 0];
  const awayQuarterScores = [0, 0, 0, 0];

  let currentQuarter = 1;
  let secondsRemainingInQuarter = 900;
  let currentPossessionTeamId = isUserHome ? awayTeam.id : homeTeam.id;
  let driveCount = 0;
  let homePossessionSecs = 0;
  let awayPossessionSecs = 0;

  // Matchup & gameplan telemetry
  let counterExecutionsCount = 0;
  let favorableMatchupSnaps = 0;
  let totalUserSnaps = 0;
  let userRb1Carries = 0;
  let userGadgetCarries = 0;
  let userWr1Targets = 0;
  let opponentWr1Catches = 0;

  const installedOffenseCounters = gameplan.installedPlays.filter(p => p.type === 'Offense');
  const installedDefenseCounters = gameplan.installedPlays.filter(p => p.type === 'Defense');

  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(opponentTeam);

  const findTouchTarget = (gp: Gameplan, playerId: string) =>
    gp.skillTouches?.find(t => t.playerId === playerId);

  const rb1TargetCarries = findTouchTarget(gameplan, userSkill.rb1.id)?.targetCarries ?? 18;
  const rb2TargetCarries = findTouchTarget(gameplan, userSkill.rb2.id)?.targetCarries ?? 7;
  const gadgetPlan = gameplan.gadgetRusher;
  const gadgetTargetCarries = gadgetPlan && gadgetPlan.targetCarries > 0 ? gadgetPlan.targetCarries : 0;
  const gadgetPlayer = gadgetPlan
    ? userTeam.roster.find(p => p.id === gadgetPlan.playerId) || null
    : null;

  // Strictly enforces personnel eligibility! Players not on the field get ZERO targets!
  const selectReceiver = (
    offGp: Gameplan,
    skill: ReturnType<typeof getSkillPlayers>,
    isUserDrive: boolean,
    isRedZone: boolean,
    down: number,
    distance: number
  ): { player: Player; role: ReceiverRole; overTargetedPenalty: number } => {
    const eligible = getEligibleReceiverRoles(offGp.personnelPackage);
    const rules = offGp.activeSubStrategyRuleIds || [];
    const rzPriority = offGp.skillTouches?.find(t => t.redzonePriority);

    const roleToPlayer = (role: ReceiverRole): Player => {
      switch (role) {
        case 'WR1': return skill.wr1;
        case 'WR2': return skill.wr2;
        case 'WR3': return skill.wr3;
        case 'WR4': return skill.wr4;
        case 'TE1': return skill.te1;
        case 'TE2': return skill.te2;
        case 'TE3': return skill.te3;
        case 'RB': return skill.rb1;
      }
    };

    // Check Red Zone Priority (only if that player is actually eligible in current personnel!)
    if (isUserDrive && isRedZone && rzPriority && Math.random() < 0.36) {
      for (const r of eligible) {
        if (roleToPlayer(r).id === rzPriority.playerId) {
          return { player: roleToPlayer(r), role: r, overTargetedPenalty: 0 };
        }
      }
    }

    const weights: { role: ReceiverRole; player: Player; w: number; rawShare: number }[] = eligible.map(role => {
      const p = roleToPlayer(role);
      if (isUserDrive) {
        const configured = findTouchTarget(offGp, p.id)?.targetSharePercent;
        let baseW =
          configured !== undefined ? configured :
          role === 'WR1' ? 28 :
          role === 'WR2' ? 20 :
          role === 'WR3' ? 14 :
          role === 'WR4' ? 10 :
          role === 'TE1' ? 18 :
          role === 'TE2' ? (offGp.tightEnd2TargetSharePercent ?? 10) :
          role === 'TE3' ? 12 :
          12;

        if (role === 'RB' && rules.includes('sub_rb_choice_mismatch') && down === 3 && distance >= 3 && distance <= 8) {
          baseW += 12;
        }
        if (role === 'WR1' && rules.includes('sub_boundary_size_iso')) baseW += 4;
        if ((role === 'WR2' || role === 'WR3' || role === 'WR4') && rules.includes('sub_slot_motion_mismatch')) baseW += 4;

        return { role, player: p, w: Math.max(1, baseW), rawShare: baseW };
      } else {
        // AI target weighting driven by receiver skill attributes (routeRunning + speed)
        const attrScore = ((p.attributes.routeRunning ?? 68) + p.attributes.speed) / 2;
        const baseW =
          role === 'WR1' ? 32 :
          role === 'WR2' ? 22 :
          role === 'WR3' ? 16 :
          role === 'WR4' ? 11 :
          role === 'TE1' ? 20 :
          role === 'TE2' ? 10 :
          role === 'TE3' ? 6 :
          14;
        return { role, player: p, w: Math.max(4, baseW + (attrScore - 80) * 0.6), rawShare: baseW };
      }
    });

    const totalW = weights.reduce((s, item) => s + item.w, 0);
    let roll = Math.random() * totalW;
    for (const item of weights) {
      roll -= item.w;
      if (roll <= 0) {
        const actualPct = (item.w / totalW) * 100;
        // Force-feeding any single player >36% of eligible targets makes offense predictable!
        const overTargetedPenalty = actualPct > 36 ? clamp((actualPct - 36) * 0.25, 0, 4.5) : 0;
        return { player: item.player, role: item.role, overTargetedPenalty };
      }
    }
    const first = weights[0];
    return { player: first.player, role: first.role, overTargetedPenalty: 0 };
  };

  // Simulation loop across 4 quarters
  while (currentQuarter <= 4 && driveCount < 32) {
    driveCount++;
    const isUserDrive = isUserOffense(currentPossessionTeamId);
    const offenseTeam = isUserDrive ? userTeam : opponentTeam;
    const defenseTeam = isUserDrive ? opponentTeam : userTeam;
    const offGp = isUserDrive ? gameplan : oppGameplan;
    const defGp = isUserDrive ? oppGameplan : gameplan;
    const offCoherence = isUserDrive ? userCoherence : oppCoherence;
    const defCoherence = isUserDrive ? oppCoherence : userCoherence;
    const offSkill = isUserDrive ? userSkill : oppSkill;
    const offRules = offGp.activeSubStrategyRuleIds || [];
    const defRules = defGp.activeSubStrategyRuleIds || [];

    const offPersonnel: PersonnelPackage = offGp.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)';
    const offAlignment: FormationAlignment = offGp.formationAlignment || 'Balanced';
    const isOffNoHuddle =
      offGp.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
      offGp.tempo === 'Up-Tempo (Hurry-Up)';
    const isOffChewClock = offGp.tempo === 'Chew Clock (Ground Control)';

    // Symmetric Coverage vs Offense scheme matrix!
    const schemeInteraction = evaluateCoverageVsOffense(
      offGp.offensiveStyle,
      offPersonnel,
      offAlignment,
      defGp.defensivePrimaryCoverage,
      defGp.defensiveBlitzRate
    );

    let yardLine = 25;
    let down = 1;
    let distance = 10;
    let driveYards = 0;
    let driveSeconds = 0;
    const drivePlays: PlayEvent[] = [];
    const driveStartTime = `${Math.floor(secondsRemainingInQuarter / 60)}:${(secondsRemainingInQuarter % 60).toString().padStart(2, '0')}`;
    const startQ = currentQuarter;
    let driveResult: DriveEvent['result'] = 'Punt';

    let lockedDefShell: DefensiveShell | null = null;
    let driveSnapCount = 0;
    let driveActive = true;

    while (driveActive && secondsRemainingInQuarter > 0) {
      driveSnapCount++;

      // Tempo clock runoff
      let playDuration = Math.floor(29 + Math.random() * 14);
      if (offGp.tempo === 'Turbo (No-Huddle / Tempo Trap)') playDuration = Math.floor(19 + Math.random() * 9);
      else if (offGp.tempo === 'Up-Tempo (Hurry-Up)') playDuration = Math.floor(23 + Math.random() * 10);
      else if (isOffChewClock) playDuration = Math.floor(37 + Math.random() * 9);

      secondsRemainingInQuarter -= playDuration;
      driveSeconds += playDuration;
      if (offenseTeam.id === homeTeam.id) homePossessionSecs += playDuration;
      else awayPossessionSecs += playDuration;

      if (secondsRemainingInQuarter <= 0) {
        if (currentQuarter < 4) {
          currentQuarter++;
          secondsRemainingInQuarter = 900;
        } else {
          currentQuarter = 5;
          driveActive = false;
          driveResult = 'End of Game';
          break;
        }
      }

      const timeStr = `${Math.floor(secondsRemainingInQuarter / 60)}:${(secondsRemainingInQuarter % 60).toString().padStart(2, '0')}`;
      const isRedZone = yardLine >= 80;

      // Symmetric Tempo Lock
      const tempoLockedDefense: boolean =
        driveSnapCount >= 2 &&
        lockedDefShell !== null &&
        (offGp.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
          (isOffNoHuddle && offRules.includes('sub_tempo_formation_shift')));

      const naturalShell: DefensiveShell = getNaturalDefensiveShell(offPersonnel, down, distance);
      const activeDefShell: DefensiveShell = tempoLockedDefense && lockedDefShell ? lockedDefShell : naturalShell;
      if (!tempoLockedDefense) lockedDefShell = activeDefShell;

      // Fatigue on long no-huddle drives
      const defFatiguePenalty =
        isOffNoHuddle && driveSnapCount >= 5 ? clamp((driveSnapCount - 4) * 0.65, 0, 3.0) : 0;

      // Run vs Pass split (symmetric for both user & AI!)
      let runChance = 44;
      if (offGp.offensiveStyle === 'Power Ground') runChance += 18;
      if (offGp.offensiveStyle === 'Air Raid') runChance -= 22;
      if (offGp.offensiveStyle === 'Quick West Coast') runChance -= 10;
      if (offGp.offensiveStyle === 'Play Action Heavy') runChance += 8;
      if (offAlignment === 'Condensed / Heavy Box') runChance += 9;
      if (offAlignment === 'Spread / Empty') runChance -= 16;
      if (isHeavyPersonnel(offPersonnel) && offAlignment !== 'Spread / Empty') runChance += 7;
      if (isUserDrive && rb1TargetCarries + rb2TargetCarries >= 30) runChance += 7;
      if (isUserDrive && gadgetTargetCarries >= 4) runChance += 3;
      if (isRedZone && offGp.redzoneFocus === 'Run Heavy') runChance += 15;
      if (isRedZone && offGp.redzoneFocus === 'Spread Pass') runChance -= 15;
      if (down === 1) runChance += 5;
      if (down === 3 && distance > 5) runChance = 9;
      if (down === 3 && distance <= 2) runChance = 66;

      const isRun = Math.random() * 100 < clamp(runChance, 6, 84);
      let playType: PlayEvent['playType'] = isRun ? 'Run' : 'Pass';
      let yardsGained = 0;
      let isFirstDown = false;
      let isTouchdown = false;
      let isTurnover = false;
      let isSack = false;
      let isExplosive = false;
      let counterTriggered: string | undefined = undefined;
      let description = '';
      let scorerReceiver: Player | null = null;
      let scorerRusher: Player | null = null;
      let playMatchupEdgeForUser = 0;

      // Weekly Playbook Focus (sharpening signature plays ALREADY in your base playbook)
      const userFocus = evaluateWeeklyPlaybookFocus(
        gameplan.weeklyOffensiveFocus,
        gameplan.weeklyDefensiveFocus,
        { isRun, isRedZone, down, distance }
      );
      const offFocusRun = isUserDrive ? userFocus.offRunBonus : 0;
      const offFocusPass = isUserDrive ? userFocus.offPassBonus : 0;
      const offFocusPro = isUserDrive ? userFocus.offPassProBonus : 0;
      const defFocusRush = !isUserDrive ? userFocus.defRushBonus : 0;
      const defFocusCov = !isUserDrive ? userFocus.defCovBonus : 0;

      const aiOffMod = !isUserDrive ? aiExecBonus : 0;
      const aiDefMod = isUserDrive ? aiExecBonus : 0;

      // Modest, realistic weekly specialty install wrinkle boost
      let offInstallBonus = 0;
      let defInstallBonus = 0;
      if (isUserDrive && installedOffenseCounters.length > 0 && Math.random() < 0.16) {
        const matchingOff = installedOffenseCounters.filter(c =>
          isRun ? c.category === 'Counter Run' : c.category !== 'Counter Run'
        );
        if (matchingOff.length > 0) {
          const counter = matchingOff[Math.floor(Math.random() * matchingOff.length)];
          offInstallBonus = 3.0 + (coach.skills['prep_t3'] ? 1.0 : 0);
          counterTriggered = counter.name;
          counterExecutionsCount++;
        }
      } else if (!isUserDrive && installedDefenseCounters.length > 0 && Math.random() < 0.16) {
        const counter = installedDefenseCounters[Math.floor(Math.random() * installedDefenseCounters.length)];
        defInstallBonus = 3.0 + (coach.skills['tact_t3'] ? 1.0 : 0);
        counterTriggered = counter.name;
        counterExecutionsCount++;
      }

      totalUserSnaps++;

      if (playType === 'Run') {
        const totalUserTargetCarries = rb1TargetCarries + rb2TargetCarries + (gadgetPlayer ? gadgetTargetCarries : 0);
        const gadgetChance = isUserDrive && gadgetPlayer && gadgetTargetCarries > 0
          ? gadgetTargetCarries / Math.max(1, totalUserTargetCarries)
          : 0;
        const isGadgetCarry = isUserDrive && gadgetPlayer && gadgetPlan && Math.random() < gadgetChance;

        if (isGadgetCarry && gadgetPlayer && gadgetPlan) {
          scorerRusher = gadgetPlayer;
          const usage = gadgetPlan.usageStyle;
          const defFront = getFrontSeven(defenseTeam);
          const defSec = getSecondary(defenseTeam);

          if (usage === 'Backfield / Wildcat') {
            // Line up WR/TE/QB in the backfield and run downhill power/zone with real trench + contact physics
            const runEval = evaluateRunMatchup(offenseTeam, defenseTeam, gadgetPlayer, {
              personnel: offPersonnel,
              alignment: offAlignment,
              defShell: activeDefShell,
              stopTheRunPriority: defGp.stopTheRunPriority,
              heavyBoxPowerActive: offRules.includes('sub_heavy_box_power'),
              schemeOffMod: offCoherence.offRunMod + offInstallBonus + offFocusRun + 1.4,
              schemeDefMod: defCoherence.defRunMod + schemeInteraction.runDefenseMod + defInstallBonus + aiDefMod,
              fatiguePenaltyDef: defFatiguePenalty,
            });

            playMatchupEdgeForUser = runEval.totalEdge;
            if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

            const dampEdge = Math.tanh(runEval.totalEdge / 13) * 13;
            yardsGained = Math.round(4.0 + dampEdge * 0.25 + (Math.random() + Math.random() - 1) * 4.5);
            const breakaway = clamp(0.04 + (gadgetPlayer.attributes.speed - 84) * 0.0045 + runEval.totalEdge * 0.004, 0.01, 0.18);
            if (yardsGained >= 4 && Math.random() < breakaway) {
              yardsGained += Math.floor(9 + Math.max(0, gadgetPlayer.attributes.speed - 78) * 0.55 + Math.random() * 14);
              isExplosive = yardsGained >= 20;
            }
            yardsGained = Math.max(-3, yardsGained);

            const gLog = getLog(gadgetPlayer, offenseTeam.id);
            gLog.stats.rushAttempts = (gLog.stats.rushAttempts || 0) + 1;
            gLog.stats.rushYards = (gLog.stats.rushYards || 0) + yardsGained;
            userGadgetCarries++;

            const tacklerLog = getLog(runEval.keyDefender, defenseTeam.id);
            tacklerLog.stats.tackles = (tacklerLog.stats.tackles || 0) + 1;
            description = `[GADGET • BACKFIELD] ${gadgetPlayer.name} (${gadgetPlayer.position}, ${gadgetPlayer.attributes.breakTackle} BTK / ${gadgetPlayer.attributes.speed} SPD) lines up at RB and rushes for ${yardsGained} yd${yardsGained === 1 ? '' : 's'} (tackled by ${runEval.keyDefender.name}).`;
          } else {
            // Jet Sweep / Motion OR End Around / Reverse — perimeter speed & agility vs edge pursuit!
            const isReverse = usage === 'End Around / Reverse';
            const edgePursuer =
              [...defFront.dLine.filter(p => p.position === 'EDGE'), ...defFront.lbs, defSec.ss]
                .sort((a, b) => b.attributes.speed - a.attributes.speed)[0] || defFront.lbs[0];

            const gadgetScore = isReverse
              ? gadgetPlayer.attributes.speed * 0.45 + gadgetPlayer.attributes.agility * 0.30 + gadgetPlayer.attributes.awareness * 0.25
              : gadgetPlayer.attributes.speed * 0.45 + gadgetPlayer.attributes.agility * 0.35 + (gadgetPlayer.attributes.breakTackle ?? 70) * 0.20;

            const shellEdgeMod =
              activeDefShell === 'Base (4-3/3-4)' ? 2.8 :
              activeDefShell === 'Dime (6 DB)' ? -2.2 : 0.4;
            const disciplineMod = defGp.stopTheRunPriority ? -2.0 : 0;

            const defPursuitScore = isReverse
              ? edgePursuer.attributes.awareness * 0.40 + edgePursuer.attributes.speed * 0.35 + (edgePursuer.attributes.tackle ?? 75) * 0.25
              : edgePursuer.attributes.speed * 0.45 + (edgePursuer.attributes.tackle ?? 75) * 0.35 + edgePursuer.attributes.awareness * 0.20;

            const gadgetPredictabilityPenalty = Math.max(0, userGadgetCarries - 4) * 1.5;
            const perimeterEdge =
              (gadgetScore + shellEdgeMod + offInstallBonus + offFocusRun * 0.5 - gadgetPredictabilityPenalty) -
              (defPursuitScore - disciplineMod + defInstallBonus + aiDefMod - defFatiguePenalty);

            playMatchupEdgeForUser = perimeterEdge;
            if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

            const dampEdge = Math.tanh(perimeterEdge / 12) * 12;
            const spreadVariance = isReverse ? 6.8 : 5.0;
            yardsGained = Math.round((isReverse ? 3.8 : 4.1) + dampEdge * 0.30 + (Math.random() + Math.random() - 1) * spreadVariance);

            const explosiveProb = clamp(
              (isReverse ? 0.065 : 0.045) + (gadgetPlayer.attributes.speed - 88) * 0.0045 + perimeterEdge * 0.0045,
              0.01,
              0.15
            );
            if (yardsGained >= 5 && Math.random() < explosiveProb) {
              yardsGained += Math.floor(10 + Math.max(0, gadgetPlayer.attributes.speed - 84) * 0.5 + Math.random() * 14);
              isExplosive = yardsGained >= 20;
            }
            yardsGained = Math.max(isReverse ? -6 : -4, yardsGained);

            const gLog = getLog(gadgetPlayer, offenseTeam.id);
            gLog.stats.rushAttempts = (gLog.stats.rushAttempts || 0) + 1;
            gLog.stats.rushYards = (gLog.stats.rushYards || 0) + yardsGained;
            userGadgetCarries++;

            const tacklerLog = getLog(edgePursuer, defenseTeam.id);
            tacklerLog.stats.tackles = (tacklerLog.stats.tackles || 0) + 1;

            const label = isReverse ? 'END AROUND' : 'JET SWEEP';
            description = yardsGained < 0
              ? `[GADGET • ${label}] ${edgePursuer.name} stays home on the edge and drops ${gadgetPlayer.name} for ${yardsGained} yds!`
              : `[GADGET • ${label}] ${gadgetPlayer.name} (${gadgetPlayer.position}, ${gadgetPlayer.attributes.speed} SPD / ${gadgetPlayer.attributes.agility} AGI) turns the corner off motion for +${yardsGained} yd${yardsGained === 1 ? '' : 's'} vs ${activeDefShell} (tackled by ${edgePursuer.name}).`;
          }
        } else {
          const rb1Share = isUserDrive ? rb1TargetCarries / Math.max(1, rb1TargetCarries + rb2TargetCarries) : 0.78;
          const currentRb = Math.random() < rb1Share ? offSkill.rb1 : offSkill.rb2;
          scorerRusher = currentRb;

          const runEval = evaluateRunMatchup(offenseTeam, defenseTeam, currentRb, {
            personnel: offPersonnel,
            alignment: offAlignment,
            defShell: activeDefShell,
            stopTheRunPriority: defGp.stopTheRunPriority,
            heavyBoxPowerActive: offRules.includes('sub_heavy_box_power'),
            schemeOffMod: offCoherence.offRunMod + offInstallBonus + offFocusRun + aiOffMod,
            schemeDefMod: defCoherence.defRunMod + schemeInteraction.runDefenseMod + defInstallBonus + aiDefMod,
            fatiguePenaltyDef: defFatiguePenalty,
          });

          playMatchupEdgeForUser = isUserDrive ? runEval.totalEdge : -runEval.totalEdge;
          if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

          const dampRunEdge = Math.tanh(runEval.totalEdge / 13) * 13;
          const expectedYards = 3.8 + dampRunEdge * 0.24;
          const variance = (Math.random() + Math.random() - 1) * 4.4;
          yardsGained = Math.round(expectedYards + variance);

          const breakawayChance = clamp(
            0.032 + ((currentRb.attributes.speed - 85) * 0.004) + (runEval.totalEdge * 0.0045),
            0.008,
            0.16
          );
          if (yardsGained >= 4 && Math.random() < breakawayChance) {
            yardsGained += Math.floor(10 + Math.max(0, currentRb.attributes.speed - 78) * 0.55 + Math.random() * 14);
            isExplosive = yardsGained >= 20;
          }

          const fumbleProb = clamp(
            0.012 + ((runEval.keyDefender.attributes.hitPower ?? 75) - (currentRb.attributes.carrying ?? 82)) * 0.0008,
            0.004,
            0.035
          );
          const isFumble = Math.random() < fumbleProb;

          yardsGained = Math.max(-4, yardsGained);

          const rbLog = getLog(currentRb, offenseTeam.id);
          rbLog.stats.rushAttempts = (rbLog.stats.rushAttempts || 0) + 1;
          rbLog.stats.rushYards = (rbLog.stats.rushYards || 0) + yardsGained;
          if (isUserDrive && currentRb.id === userSkill.rb1.id) userRb1Carries++;

          const tacklerLog = getLog(runEval.keyDefender, defenseTeam.id);
          tacklerLog.stats.tackles = (tacklerLog.stats.tackles || 0) + 1;

          if (isFumble) {
            isTurnover = true;
            driveActive = false;
            driveResult = 'Fumble';
            tacklerLog.stats.forcedFumbles = (tacklerLog.stats.forcedFumbles || 0) + 1;
            description = `FUMBLE! ${runEval.keyDefender.name} (${runEval.keyDefender.attributes.hitPower} POW) jars the ball loose from ${currentRb.name}! ${defenseTeam.name} recovers!`;
          } else {
            const tag = counterTriggered
              ? `[SCHEME: ${counterTriggered}] `
              : runEval.totalEdge >= 5.0
                ? `[TRENCH WIN +${runEval.totalEdge.toFixed(1)}] `
                : runEval.totalEdge <= -5.0
                  ? `[FRONT STUFFED ${runEval.totalEdge.toFixed(1)}] `
                  : '';
            description = `${tag}${currentRb.name} (${formatHeight(currentRb.heightInches)}, ${currentRb.weightLbs} lbs) rushes for ${yardsGained} yd${yardsGained === 1 ? '' : 's'} vs ${activeDefShell} (tackled by ${runEval.keyDefender.name}).`;
          }
        }
      } else {
        // PASS PLAY: Step 1 -> Pass Protection vs Pass Rush
        const qb = offSkill.qb;
        const speedRushActive =
          defRules.includes('sub_nascar_pass_rush') &&
          down === 3 &&
          distance >= 6;

        const passPro = evaluatePassProtection(offenseTeam, defenseTeam, {
          alignment: offAlignment,
          personnel: offPersonnel,
          blitzRate: defGp.defensiveBlitzRate,
          speedRushActive,
          playActionBonus: offGp.offensiveStyle === 'Play Action Heavy' && offAlignment !== 'Spread / Empty' ? 2.0 : 0,
          schemeOffMod: offCoherence.offPassProMod + offInstallBonus * 0.3 + offFocusPro + aiOffMod * 0.6,
          schemeDefMod: defCoherence.defPassRushMod + schemeInteraction.passRushMod + defInstallBonus * 0.6 + defFocusRush + aiDefMod * 0.6,
          fatiguePenaltyDef: defFatiguePenalty,
        });

        const qbEscapeTrait = (qb.attributes.awareness * 0.55 + qb.attributes.agility * 0.45 - 80) * 0.0022;
        const sackChance = clamp(0.080 - passPro.edge * 0.0072 - qbEscapeTrait, 0.018, 0.28);
        const pressureChance = clamp(0.26 - passPro.edge * 0.019, 0.07, 0.62);
        const isPressured = Math.random() < pressureChance;

        const defFront = getFrontSeven(defenseTeam);
        const spyLb = defFront.lbs.sort((a, b) => b.attributes.speed - a.attributes.speed)[0] || passPro.topRusher;
        const spyActive = defRules.includes('sub_qb_contain_spy');
        const canScramble =
          isPressured &&
          qb.attributes.speed >= 82 &&
          Math.random() < clamp((qb.attributes.speed - 78) * 0.025 + schemeInteraction.scrambleBonusForQb * 0.01, 0.04, 0.35);

        const qbLog = getLog(qb, offenseTeam.id);

        if (!canScramble && Math.random() < sackChance) {
          isSack = true;
          yardsGained = -Math.floor(4 + Math.random() * 5 + Math.max(0, -passPro.edge * 0.25));
          const rusherLog = getLog(passPro.topRusher, defenseTeam.id);
          rusherLog.stats.sacks = (rusherLog.stats.sacks || 0) + 1;
          rusherLog.stats.tackles = (rusherLog.stats.tackles || 0) + 1;

          playMatchupEdgeForUser = isUserDrive ? passPro.edge : -passPro.edge;
          if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

          const rushTag = speedRushActive
            ? '[SPEED RUSH STUNT] '
            : counterTriggered
              ? `[SCHEME: ${counterTriggered}] `
              : `[TRENCH WIN ${Math.abs(passPro.edge).toFixed(1)}] `;
          description = `${rushTag}${passPro.topRusher.name} (${passPro.topRusher.attributes.passRush} PMV) collapses pass pro and sacks ${qb.name} for ${yardsGained} yds!`;
        } else if (canScramble) {
          playType = 'Run';
          scorerRusher = qb;
          const qbRunScore =
            qb.attributes.speed * 0.45 +
            qb.attributes.agility * 0.35 +
            (qb.attributes.breakTackle ?? 70) * 0.20 +
            schemeInteraction.scrambleBonusForQb +
            getContactMassEdge(qb.weightLbs || 220, spyLb.weightLbs || 235) * 0.4;
          const spyScore =
            spyLb.attributes.speed * 0.40 +
            spyLb.attributes.agility * 0.25 +
            (spyLb.attributes.tackle ?? 78) * 0.25 +
            spyLb.attributes.awareness * 0.10 +
            (spyActive ? 6.5 : 0);

          const scrambleEdge = qbRunScore - spyScore;
          playMatchupEdgeForUser = isUserDrive ? scrambleEdge : -scrambleEdge;
          if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

          yardsGained = Math.max(-2, Math.round(4.5 + scrambleEdge * 0.42 + (Math.random() * 6 - 2)));
          isExplosive = yardsGained >= 20;

          qbLog.stats.rushAttempts = (qbLog.stats.rushAttempts || 0) + 1;
          qbLog.stats.rushYards = (qbLog.stats.rushYards || 0) + yardsGained;
          const spyLog = getLog(spyLb, defenseTeam.id);
          spyLog.stats.tackles = (spyLog.stats.tackles || 0) + 1;

          const spyTag = spyActive && scrambleEdge < 0 ? '[QB SPY CONTAIN] ' : '[SCRAMBLE ESCAPE] ';
          description = `${spyTag}${qb.name} (${qb.attributes.speed} SPD) scrambles against ${spyLb.name} (${spyLb.attributes.speed} SPD) for ${yardsGained} yds!`;
        } else {
          // Step 2 -> Eligible Receiver Selection & Symmetric Matchup Resolution
          const { player: target, role: receiverRole, overTargetedPenalty } = selectReceiver(
            offGp,
            offSkill,
            isUserDrive,
            isRedZone,
            down,
            distance
          );
          scorerReceiver = target;

          const { defender, coverageRole } = assignCoverageDefender(
            receiverRole,
            defenseTeam,
            activeDefShell,
            offAlignment
          );

          const coverageShell: 'Man' | 'Zone' =
            defGp.defensivePrimaryCoverage === 'Cover 1 Man' || defGp.defensivePrimaryCoverage === 'Cover 0 All-Out'
              ? 'Man'
              : 'Zone';

          const defSec = getSecondary(defenseTeam);
          const bracketActive =
            receiverRole === 'WR1' &&
            defRules.includes('sub_star_wr_bracket');

          const tempoMismatchCreated =
            tempoLockedDefense &&
            activeDefShell === 'Base (4-3/3-4)' &&
            (offAlignment === 'Spread / Empty' || receiverRole === 'WR3' || receiverRole === 'TE1' || receiverRole === 'TE2');

          const recMatch = evaluateReceivingMatchup(target, defender, coverageShell, {
            isRedZone,
            boundarySizeIsoActive: offRules.includes('sub_boundary_size_iso') && (receiverRole === 'WR1' || receiverRole === 'TE1'),
            slotMotionActive: offRules.includes('sub_slot_motion_mismatch') && (receiverRole === 'WR2' || receiverRole === 'WR3'),
            tempoShiftAdvantage: tempoMismatchCreated,
            bracketHelpDefender: bracketActive ? defSec.fs : undefined,
            schemeOffMod: clamp(offCoherence.offSeparationMod + offInstallBonus + offFocusPass + aiOffMod - overTargetedPenalty, -10, 9),
            schemeDefMod: clamp(defCoherence.defCoverageMod + schemeInteraction.passCoverageMod + defInstallBonus + defFocusCov + aiDefMod, -11, 10),
            fatiguePenaltyDef: defFatiguePenalty,
          });

          const dampPassEdge = Math.tanh(recMatch.totalEdge / 14) * 14;
          const pressurePenalty = isPressured ? clamp(5.0 - (qb.attributes.awareness - 78) * 0.22, 1.5, 6.5) : 0;
          const qbAccuracyMod = ((qb.attributes.throwAccuracy ?? 78) - 80 - pressurePenalty) * 0.006;
          const compChance = clamp(0.60 + dampPassEdge * 0.0135 + qbAccuracyMod, 0.34, 0.80);

          playMatchupEdgeForUser = isUserDrive ? recMatch.totalEdge : -recMatch.totalEdge;
          if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

          const targetLog = getLog(target, offenseTeam.id);
          targetLog.stats.targets = (targetLog.stats.targets || 0) + 1;
          if (isUserDrive && target.id === userSkill.wr1.id) userWr1Targets++;

          const roll = Math.random();
          const isComp = roll < compChance;
          // INT risk rises when forcing throws into negative matchups, scheme conflicts, or double brackets
          const intRisk = clamp(
            0.018 + Math.max(0, -recMatch.totalEdge) * 0.0038 + (isPressured ? 0.011 : 0) + (bracketActive ? 0.014 : 0) + (overTargetedPenalty * 0.004) - ((qb.attributes.awareness - 80) * 0.0007),
            0.006,
            0.11
          );
          const isInt = !isComp && Math.random() < intRisk * 1.65;

          if (isInt) {
            isTurnover = true;
            yardsGained = 0;
            qbLog.stats.interceptionsThrown = (qbLog.stats.interceptionsThrown || 0) + 1;
            const picker = bracketActive && Math.random() < 0.5 ? defSec.fs : defender;
            const defLog = getLog(picker, defenseTeam.id);
            defLog.stats.interceptions = (defLog.stats.interceptions || 0) + 1;
            description = `INTERCEPTION! ${picker.name} jumps ${qb.name}'s forced pass to ${target.name} (${recMatch.totalEdge >= 0 ? '+' : ''}${recMatch.totalEdge.toFixed(1)} matchup vs ${defGp.defensivePrimaryCoverage})!`;
          } else if (isComp) {
            const airDepth = clamp(
              2.8 + Math.random() * 5.6 + ((qb.attributes.throwPower ?? 82) - 80) * 0.10 + Math.max(0, recMatch.totalEdge) * 0.18,
              1,
              24
            );
            const yacEdge =
              (target.attributes.speed * 0.40 + target.attributes.agility * 0.35 + (target.attributes.breakTackle ?? 68) * 0.25) -
              (defender.attributes.speed * 0.45 + (defender.attributes.tackle ?? 72) * 0.55);
            let yac = Math.max(0, Math.round(1.2 + yacEdge * 0.16 + Math.random() * 3.0));

            // Explosive vulnerability spikes if defense has a Blitz-Zone conflict or Cover 0 bust!
            const totalExplosiveChance = clamp(
              0.032 + yacEdge * 0.004 + recMatch.totalEdge * 0.004 + defCoherence.defExplosiveRiskMod * 0.6 + schemeInteraction.bigPlayVulnerability * 0.6,
              0.01,
              0.22
            );
            if (Math.random() < totalExplosiveChance) {
              yac += Math.floor(8 + Math.max(0, target.attributes.speed - defender.attributes.speed) * 0.6 + Math.random() * 12);
            }

            yardsGained = Math.round(airDepth + yac);
            isExplosive = yardsGained >= 20;

            targetLog.stats.receptions = (targetLog.stats.receptions || 0) + 1;
            targetLog.stats.recYards = (targetLog.stats.recYards || 0) + yardsGained;
            qbLog.stats.passYards = (qbLog.stats.passYards || 0) + yardsGained;
            if (!isUserDrive && target.id === oppSkill.wr1.id) opponentWr1Catches++;

            const defLog = getLog(defender, defenseTeam.id);
            defLog.stats.tackles = (defLog.stats.tackles || 0) + 1;

            const badge =
              defCoherence.defCoverageMod <= -6
                ? `[BLOWN ZONE COVERAGE] `
                : counterTriggered
                  ? `[SCHEME: ${counterTriggered}] `
                  : recMatch.totalEdge >= 5.0
                    ? `[MATCHUP EDGE +${recMatch.totalEdge.toFixed(1)}] `
                    : '';
            description = `${badge}${qb.name} completes to ${target.name} (${formatHeight(target.heightInches)}, ${target.attributes.routeRunning} RTE) over ${defender.name} (${coverageRole}) for ${yardsGained} yds.`;
          } else {
            yardsGained = 0;
            const shutdownTag =
              offCoherence.offSeparationMod <= -5
                ? `[SCHEME CLASH ${recMatch.totalEdge.toFixed(1)}] `
                : bracketActive
                  ? '[BRACKET LOCKDOWN] '
                  : recMatch.totalEdge <= -4.0
                    ? `[COVERAGE WIN ${recMatch.totalEdge.toFixed(1)}] `
                    : isPressured
                      ? '[PRESSURED THROW] '
                      : '';
            description = `${shutdownTag}${qb.name}'s pass to ${target.name} is broken up by ${defender.name} (${coverageRole} • ${defGp.defensivePrimaryCoverage}).`;
          }
        }
      }

      // Check Touchdown
      if (!isTurnover && yardLine + yardsGained >= 100) {
        isTouchdown = true;
        yardsGained = 100 - yardLine;
        yardLine = 100;
        driveActive = false;
        driveResult = 'Touchdown';

        if (playType === 'Run' && scorerRusher) {
          const rLog = getLog(scorerRusher, offenseTeam.id);
          rLog.stats.rushTDs = (rLog.stats.rushTDs || 0) + 1;
          description += ` TOUCHDOWN ${offenseTeam.name.toUpperCase()}!`;
        } else {
          const qbLog = getLog(offSkill.qb, offenseTeam.id);
          const recLog = getLog(scorerReceiver || offSkill.wr1, offenseTeam.id);
          qbLog.stats.passTDs = (qbLog.stats.passTDs || 0) + 1;
          recLog.stats.recTDs = (recLog.stats.recTDs || 0) + 1;
          description += ` TOUCHDOWN ${offenseTeam.name.toUpperCase()}!`;
        }

        const pts = 7;
        if (offenseTeam.id === homeTeam.id) {
          homeScore += pts;
          homeQuarterScores[currentQuarter - 1] += pts;
        } else {
          awayScore += pts;
          awayQuarterScores[currentQuarter - 1] += pts;
        }
      } else if (!isTurnover) {
        yardLine = Math.max(1, yardLine + yardsGained);
        driveYards += yardsGained;
      }

      // Check First Down
      if (yardsGained >= distance && !isTouchdown && !isTurnover) {
        isFirstDown = true;
        down = 1;
        distance = Math.min(10, 100 - yardLine);
      } else if (!isTouchdown && !isTurnover) {
        down++;
        distance -= yardsGained;
        if (distance <= 0) distance = 1;
      }

      // 4th Down Decision
      if (down > 3 && !isTouchdown && !isTurnover && driveActive) {
        const k = offSkill.k;
        const kickPower = k.attributes.kickPower ?? 85;
        const kickAcc = k.attributes.kickAccuracy ?? 84;
        const fgDist = 100 - yardLine + 17;
        const maxFgRange = 46 + (kickPower - 75) * 0.7;
        const canFg = fgDist <= maxFgRange;

        let goForIt = false;
        if (offGp.fourthDownAggressiveness === 'Ultra-Aggressive' && yardLine > 38 && distance <= 4) goForIt = true;
        if (offGp.fourthDownAggressiveness === 'Analytics' && yardLine > 48 && distance <= 2) goForIt = true;

        if (goForIt) {
          const fourthRunEval = evaluateRunMatchup(offenseTeam, defenseTeam, offSkill.rb1, {
            personnel: offPersonnel,
            alignment: offAlignment,
            defShell: 'Base (4-3/3-4)',
            stopTheRunPriority: true,
            heavyBoxPowerActive: offRules.includes('sub_heavy_box_power'),
            schemeOffMod: offCoherence.offRunMod,
            schemeDefMod: defCoherence.defRunMod,
          });
          const convProb = clamp(0.54 + fourthRunEval.totalEdge * 0.02 - (distance - 1) * 0.07, 0.22, 0.82);
          if (Math.random() < convProb) {
            yardsGained = distance + Math.floor(Math.random() * 2) + 1;
            yardLine = Math.min(99, yardLine + yardsGained);
            down = 1;
            distance = Math.min(10, 100 - yardLine);
            isFirstDown = true;
            description = `[4th DOWN CONVERSION] ${offenseTeam.name} converts on 4th down!`;
          } else {
            driveActive = false;
            driveResult = 'Turnover on Downs';
            description = `[4th DOWN STOP] ${defenseTeam.name}'s front holds on 4th down! Turnover on downs!`;
          }
        } else if (canFg) {
          driveActive = false;
          const kLog = getLog(k, offenseTeam.id);
          kLog.stats.fgAtt = (kLog.stats.fgAtt || 0) + 1;
          const distPenalty = Math.max(0, fgDist - 32) * 0.012;
          const accBonus = (kickAcc - 80) * 0.008;
          const fgProb = clamp(0.94 - distPenalty + accBonus, 0.35, 0.99);

          if (Math.random() < fgProb) {
            kLog.stats.fgMade = (kLog.stats.fgMade || 0) + 1;
            driveResult = 'Field Goal';
            const pts = 3;
            if (offenseTeam.id === homeTeam.id) {
              homeScore += pts;
              homeQuarterScores[currentQuarter - 1] += pts;
            } else {
              awayScore += pts;
              awayQuarterScores[currentQuarter - 1] += pts;
            }
            description = `FIELD GOAL GOOD! ${k.name} drills the ${fgDist}-yard field goal!`;
          } else {
            driveResult = 'Turnover on Downs';
            description = `FIELD GOAL MISSED! ${k.name}'s ${fgDist}-yard attempt sails wide.`;
          }
        } else {
          driveActive = false;
          driveResult = 'Punt';
          description = `${offenseTeam.name} punts the ball away on 4th & ${distance}.`;
        }
      }

      if (isTurnover && driveResult === 'Punt') {
        driveActive = false;
        driveResult = 'Interception';
      }

      drivePlays.push({
        playId: `play_${driveCount}_${drivePlays.length + 1}`,
        quarter: currentQuarter,
        timeRemaining: timeStr,
        down,
        distance,
        yardLine,
        possessionTeamId: offenseTeam.id,
        playType,
        description,
        yardsGained,
        isFirstDown,
        isTouchdown,
        isTurnover,
        isSack,
        isExplosivePlay: isExplosive,
        counterTriggered,
        involvedPlayers: {},
        scoreChange: { homeScore, awayScore },
      });
    }

    const driveEndTime = `${Math.floor(secondsRemainingInQuarter / 60)}:${(secondsRemainingInQuarter % 60).toString().padStart(2, '0')}`;
    const driveMins = Math.floor(driveSeconds / 60);
    const driveRemSecs = driveSeconds % 60;
    drives.push({
      driveNumber: driveCount,
      possessionTeamId: offenseTeam.id,
      startQuarter: startQ,
      startTime: driveStartTime,
      startYardLine: 25,
      endQuarter: Math.min(4, currentQuarter),
      endTime: driveEndTime,
      endYardLine: yardLine,
      playCount: drivePlays.length,
      yardsGained: driveYards,
      timeOfPossession: `${driveMins}:${driveRemSecs.toString().padStart(2, '0')}`,
      result: driveResult,
      plays: drivePlays,
    });

    if (currentQuarter > 4 || driveCount >= 32) break;
    currentPossessionTeamId = offenseTeam.id === homeTeam.id ? awayTeam.id : homeTeam.id;
  }

  let homePassYds = 0, homeRushYds = 0, homeSacks = 0, homeTurnovers = 0;
  let awayPassYds = 0, awayRushYds = 0, awaySacks = 0, awayTurnovers = 0;

  playerLogs.forEach(log => {
    if (log.teamId === homeTeam.id) {
      homePassYds += log.stats.passYards || 0;
      homeRushYds += log.stats.rushYards || 0;
      homeSacks += log.stats.sacks || 0;
      homeTurnovers += log.stats.interceptionsThrown || 0;
    } else {
      awayPassYds += log.stats.passYards || 0;
      awayRushYds += log.stats.rushYards || 0;
      awaySacks += log.stats.sacks || 0;
      awayTurnovers += log.stats.interceptionsThrown || 0;
    }
  });

  const formatTop = (secs: number) => `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, '0')}`;

  const boxScore: BoxScore = {
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    homeScore,
    awayScore,
    homeQuarterScores,
    awayQuarterScores,
    totalYards: { home: homePassYds + homeRushYds, away: awayPassYds + awayRushYds },
    passingYards: { home: homePassYds, away: awayPassYds },
    rushingYards: { home: homeRushYds, away: awayRushYds },
    firstDowns: {
      home: drives.filter(d => d.possessionTeamId === homeTeam.id).reduce((s, d) => s + d.plays.filter(p => p.isFirstDown).length, 0),
      away: drives.filter(d => d.possessionTeamId === awayTeam.id).reduce((s, d) => s + d.plays.filter(p => p.isFirstDown).length, 0),
    },
    turnovers: { home: homeTurnovers, away: awayTurnovers },
    sacks: { home: homeSacks, away: awaySacks },
    timeOfPossession: { home: formatTop(homePossessionSecs), away: formatTop(awayPossessionSecs) },
    playerGameLogs: Array.from(playerLogs.values()),
    drives,
  };

  const matchupWinRate = totalUserSnaps > 0 ? Math.round((favorableMatchupSnaps / totalUserSnaps) * 100) : 50;
  const userWon = (isUserHome && homeScore > awayScore) || (!isUserHome && awayScore > homeScore);
  const conflictCount = userCoherence.diagnostics.filter(d => d.severity === 'conflict').length;
  const baseXp = 250;
  const resultBonus = userWon ? 350 : 100;
  const gameplanCounterBonus = counterExecutionsCount * 55 + (matchupWinRate >= 55 ? 120 : 30);
  const touchesFulfillmentBonus = Math.abs(userRb1Carries - rb1TargetCarries) <= 5 ? 150 : 50;
  const defensiveLockdownBonus = opponentWr1Catches <= 5 ? 150 : 40;

  const totalXpEarned = baseXp + resultBonus + gameplanCounterBonus + touchesFulfillmentBonus + defensiveLockdownBonus;

  const oldXp = coach.xp;
  let newXp = oldXp + totalXpEarned;
  const oldLevel = coach.level;
  let newLevel = oldLevel;
  let skillPointsAwarded = 0;
  let xpReq = coach.xpToNextLevel;

  while (newXp >= xpReq) {
    newXp -= xpReq;
    newLevel++;
    skillPointsAwarded += 2;
    xpReq = Math.floor(xpReq * 1.25);
  }

  const gameplanNotes: string[] = [
    `Game Result: ${userWon ? 'VICTORY' : 'DEFEAT'} — Created favorable attribute matchups on ${matchupWinRate}% of snaps (${favorableMatchupSnaps}/${totalUserSnaps}).`,
    `Opponent Gameplan: ${opponentTeam.name} ran ${oppGameplan.offensiveStyle} (${oppGameplan.personnelPackage.split(' ')[0]} Pers.) on offense and ${oppGameplan.defensivePrimaryCoverage} (${oppGameplan.defensiveBlitzRate}) on defense.`,
    conflictCount > 0
      ? `⚠️ Scheme Conflicts Hurt Execution: ${userCoherence.diagnostics.filter(d => d.severity === 'conflict').map(d => d.title).join(' | ')}`
      : `Clean Scheme Coherence: Zero conflicting alignments or blitz/coverage breakdowns.`,
    `Touch Distribution: ${userSkill.rb1.name} logged ${userRb1Carries} carries (target: ${rb1TargetCarries}); ${userSkill.wr1.name} drew ${userWr1Targets} targets.${
      gadgetPlayer && gadgetTargetCarries > 0
        ? ` Gadget Rusher ${gadgetPlayer.name} (${gadgetPlan?.usageStyle}) logged ${userGadgetCarries} carries (target: ${gadgetTargetCarries}).`
        : ''
    }`,
    opponentWr1Catches <= 5
      ? `Defensive Coverage Win: Held ${oppSkill.wr1.name} to ${opponentWr1Catches} receptions.`
      : `Coverage Alert: ${oppSkill.wr1.name} caught ${opponentWr1Catches} passes — review Opponent Threat Mitigation before next week.`,
  ];

  const xpDebrief: CoachXpDebrief = {
    baseXp,
    resultBonus,
    gameplanCounterBonus,
    touchesFulfillmentBonus,
    defensiveLockdownBonus,
    totalXpEarned,
    oldXp,
    newXp,
    oldLevel,
    newLevel,
    skillPointsAwarded,
    gameplanNotes,
  };

  const updatedCoach: CoachProfile = {
    ...coach,
    level: newLevel,
    xp: newXp,
    xpToNextLevel: xpReq,
    skillPoints: coach.skillPoints + skillPointsAwarded,
    skillRating: Math.min(99, 65 + Math.floor(newLevel * 0.8) + Object.values(coach.skills).filter(Boolean).length),
    stats: {
      ...coach.stats,
      gamesCoached: coach.stats.gamesCoached + 1,
      wins: coach.stats.wins + (userWon ? 1 : 0),
      losses: coach.stats.losses + (userWon ? 0 : 1),
      gameplanMasteryBadges: coach.stats.gameplanMasteryBadges + (matchupWinRate >= 55 && conflictCount === 0 ? 1 : 0),
    },
  };

  const updatedUserTeam: Team = {
    ...userTeam,
    record: {
      ...userTeam.record,
      wins: userTeam.record.wins + (userWon ? 1 : 0),
      losses: userTeam.record.losses + (userWon ? 0 : 1),
      pointsFor: userTeam.record.pointsFor + (isUserHome ? homeScore : awayScore),
      pointsAgainst: userTeam.record.pointsAgainst + (isUserHome ? awayScore : homeScore),
      streak: userWon ? 'W1' : 'L1',
    },
  };

  const updatedOpponentTeam: Team = {
    ...opponentTeam,
    record: {
      ...opponentTeam.record,
      wins: opponentTeam.record.wins + (userWon ? 0 : 1),
      losses: opponentTeam.record.losses + (userWon ? 1 : 0),
      pointsFor: opponentTeam.record.pointsFor + (isUserHome ? awayScore : homeScore),
      pointsAgainst: opponentTeam.record.pointsAgainst + (isUserHome ? homeScore : awayScore),
      streak: userWon ? 'L1' : 'W1',
    },
  };

  return {
    boxScore,
    xpDebrief,
    updatedCoach,
    updatedUserTeam,
    updatedOpponentTeam,
  };
}

import { Team } from '../types/team';
import { Player, formatHeight } from '../types/player';
import { Gameplan } from '../types/gameplan';
import { BoxScore, DriveEvent, PlayEvent, PlayerGameLog, CoachXpDebrief } from '../types/game';
import { CoachProfile } from '../types/coach';
import { FormationAlignment, PersonnelPackage } from '../types/strategy';
import {
  DefensiveShell,
  assignCoverageDefender,
  clamp,
  evaluatePassProtection,
  evaluateReceivingMatchup,
  evaluateRunMatchup,
  getContactMassEdge,
  getFrontSeven,
  getNaturalDefensiveShell,
  getSecondary,
  getSkillPlayers,
  isHeavyPersonnel,
  isLightPersonnel,
} from './matchupEngine';

export interface SimResult {
  boxScore: BoxScore;
  xpDebrief: CoachXpDebrief;
  updatedCoach: CoachProfile;
  updatedUserTeam: Team;
  updatedOpponentTeam: Team;
}

type ReceiverRole = 'WR1' | 'WR2' | 'WR3' | 'TE1' | 'TE2' | 'RB';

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
  let userWr1Targets = 0;
  let opponentWr1Catches = 0;

  const installedOffenseCounters = gameplan.installedPlays.filter(p => p.type === 'Offense');
  const installedDefenseCounters = gameplan.installedPlays.filter(p => p.type === 'Defense');
  const activeRules = gameplan.activeSubStrategyRuleIds || [];

  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(opponentTeam);

  const userPersonnel: PersonnelPackage = gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)';
  const userAlignment: FormationAlignment = gameplan.formationAlignment || 'Balanced';
  const isUserNoHuddle =
    gameplan.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
    gameplan.tempo === 'Up-Tempo (Hurry-Up)';
  const isUserChewClock = gameplan.tempo === 'Chew Clock (Ground Control)';

  // Read calibrated touch targets if present
  const findTouchTarget = (playerId: string) =>
    gameplan.skillTouches?.find(t => t.playerId === playerId);

  const rb1TargetCarries = findTouchTarget(userSkill.rb1.id)?.targetCarries ?? 18;
  const rb2TargetCarries = findTouchTarget(userSkill.rb2.id)?.targetCarries ?? 7;
  const redzonePriorityPlayer = gameplan.skillTouches?.find(t => t.redzonePriority);

  // Helper to pick receiver based on calibrated target shares + personnel + situation
  const selectReceiver = (
    isUserDrive: boolean,
    personnel: PersonnelPackage,
    isRedZone: boolean,
    down: number,
    distance: number
  ): { player: Player; role: ReceiverRole } => {
    const skill = isUserDrive ? userSkill : oppSkill;

    if (isUserDrive) {
      // Red zone priority boost
      if (isRedZone && redzonePriorityPlayer && Math.random() < 0.38) {
        if (redzonePriorityPlayer.playerId === skill.wr1.id) return { player: skill.wr1, role: 'WR1' };
        if (redzonePriorityPlayer.playerId === skill.wr2.id) return { player: skill.wr2, role: 'WR2' };
        if (redzonePriorityPlayer.playerId === skill.te1.id) return { player: skill.te1, role: 'TE1' };
        if (redzonePriorityPlayer.playerId === skill.te2.id) return { player: skill.te2, role: 'TE2' };
        if (redzonePriorityPlayer.playerId === skill.rb1.id) return { player: skill.rb1, role: 'RB' };
      }

      const wr1W = findTouchTarget(skill.wr1.id)?.targetSharePercent ?? 30;
      const wr2W = findTouchTarget(skill.wr2.id)?.targetSharePercent ?? 20;
      const te1W = findTouchTarget(skill.te1.id)?.targetSharePercent ?? 18;
      const te2W = isHeavyPersonnel(personnel)
        ? (findTouchTarget(skill.te2.id)?.targetSharePercent ?? (gameplan.tightEnd2TargetSharePercent ?? 12))
        : 2;
      const wr3W = isLightPersonnel(personnel) ? 18 : 4;
      const rbW =
        (activeRules.includes('sub_rb_choice_mismatch') && down === 3 && distance >= 3 && distance <= 8)
          ? 24
          : 12;

      const weights: { player: Player; role: ReceiverRole; w: number }[] = [
        { player: skill.wr1, role: 'WR1', w: wr1W + (activeRules.includes('sub_boundary_size_iso') ? 6 : 0) },
        { player: skill.wr2, role: 'WR2', w: wr2W },
        { player: skill.wr3, role: 'WR3', w: wr3W + (activeRules.includes('sub_slot_motion_mismatch') ? 6 : 0) },
        { player: skill.te1, role: 'TE1', w: te1W },
        { player: skill.te2, role: 'TE2', w: te2W },
        { player: skill.rb1, role: 'RB', w: rbW },
      ];

      const totalW = weights.reduce((s, item) => s + Math.max(1, item.w), 0);
      let roll = Math.random() * totalW;
      for (const item of weights) {
        roll -= Math.max(1, item.w);
        if (roll <= 0) return { player: item.player, role: item.role };
      }
      return { player: skill.wr1, role: 'WR1' };
    }

    // Opponent target distribution
    const r = Math.random();
    if (r < 0.34) return { player: skill.wr1, role: 'WR1' };
    if (r < 0.56) return { player: skill.wr2, role: 'WR2' };
    if (r < 0.72) return { player: skill.wr3, role: 'WR3' };
    if (r < 0.88) return { player: skill.te1, role: 'TE1' };
    return { player: skill.rb1, role: 'RB' };
  };

  // Simulation loop across 4 quarters
  while (currentQuarter <= 4 && driveCount < 32) {
    driveCount++;
    const isUserDrive = isUserOffense(currentPossessionTeamId);
    const offenseTeam = isUserDrive ? userTeam : opponentTeam;
    const defenseTeam = isUserDrive ? opponentTeam : userTeam;
    const offSkill = isUserDrive ? userSkill : oppSkill;

    let yardLine = 25;
    let down = 1;
    let distance = 10;
    let driveYards = 0;
    let driveSeconds = 0;
    const drivePlays: PlayEvent[] = [];
    const driveStartTime = `${Math.floor(secondsRemainingInQuarter / 60)}:${(secondsRemainingInQuarter % 60).toString().padStart(2, '0')}`;
    const startQ = currentQuarter;
    let driveResult: DriveEvent['result'] = 'Punt';

    // Track defensive personnel shell across consecutive snaps on this drive (for no-huddle tempo lock!)
    let lockedDefShell: DefensiveShell | null = null;
    let driveSnapCount = 0;

    let driveActive = true;
    while (driveActive && secondsRemainingInQuarter > 0) {
      driveSnapCount++;

      // Play clock runoff depends on tempo strategy (realistic ~60-68 snaps per team)
      let playDuration = Math.floor(29 + Math.random() * 14);
      if (isUserDrive) {
        if (gameplan.tempo === 'Turbo (No-Huddle / Tempo Trap)') playDuration = Math.floor(19 + Math.random() * 9);
        else if (gameplan.tempo === 'Up-Tempo (Hurry-Up)') playDuration = Math.floor(23 + Math.random() * 10);
        else if (isUserChewClock) playDuration = Math.floor(37 + Math.random() * 9);
      }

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

      // Determine active personnel, alignment & defensive shell
      const offPersonnel: PersonnelPackage = isUserDrive ? userPersonnel : '11 Personnel (1 TE, 1 RB, 3 WR)';
      const offAlignment: FormationAlignment = isUserDrive ? userAlignment : 'Balanced';

      // Tempo-driven personnel lock: if no-huddle + alignment shift is active after snap 1, defense cannot sub!
      const tempoLockedDefense: boolean =
        isUserDrive &&
        driveSnapCount >= 2 &&
        lockedDefShell !== null &&
        (gameplan.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
          (isUserNoHuddle && activeRules.includes('sub_tempo_formation_shift')));

      const naturalShell: DefensiveShell = getNaturalDefensiveShell(offPersonnel, down, distance);
      const activeDefShell: DefensiveShell = tempoLockedDefense && lockedDefShell ? lockedDefShell : naturalShell;

      // Record shell for next snap
      if (!tempoLockedDefense) {
        lockedDefShell = activeDefShell;
      }

      // Defensive fatigue on long no-huddle drives (subtle: 0 to 3.5 pts after 6+ snaps)
      const defFatiguePenalty =
        isUserDrive && isUserNoHuddle && driveSnapCount >= 5
          ? clamp((driveSnapCount - 4) * 0.65, 0, 3.5)
          : 0;

      // Determine run vs pass ratio from gameplan & situation
      let runChance = 44;
      if (isUserDrive) {
        if (gameplan.offensiveStyle === 'Power Ground') runChance += 18;
        if (gameplan.offensiveStyle === 'Air Raid') runChance -= 20;
        if (gameplan.offensiveStyle === 'Quick West Coast') runChance -= 8;
        if (gameplan.offensiveStyle === 'Play Action Heavy') runChance += 8;
        if (offAlignment === 'Condensed / Heavy Box') runChance += 10;
        if (offAlignment === 'Spread / Empty') runChance -= 16;
        if (isHeavyPersonnel(offPersonnel) && offAlignment !== 'Spread / Empty') runChance += 8;
        if (rb1TargetCarries + rb2TargetCarries >= 30) runChance += 8;
        if (isRedZone && gameplan.redzoneFocus === 'Run Heavy') runChance += 18;
        if (isRedZone && gameplan.redzoneFocus === 'Spread Pass') runChance -= 18;
        if (down === 1) runChance += 5;
        if (down === 3 && distance > 5) runChance = 10;
        if (down === 3 && distance <= 2) runChance = 68;
      } else {
        if (down === 1) runChance = 48;
        if (down === 3 && distance > 5) runChance = 14;
        if (down === 3 && distance <= 2) runChance = 64;
      }

      const isRun = Math.random() * 100 < clamp(runChance, 5, 85);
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

      // Check if an installed weekly counter play grants a situational schematic bonus (NOT an auto-win!)
      let offCounterSchemeBonus = 0;
      let defCounterSchemeBonus = 0;

      if (isUserDrive && installedOffenseCounters.length > 0 && Math.random() < 0.24) {
        const matchingOff = installedOffenseCounters.filter(c =>
          isRun ? c.category === 'Counter Run' : c.category !== 'Counter Run'
        );
        if (matchingOff.length > 0) {
          const counter = matchingOff[Math.floor(Math.random() * matchingOff.length)];
          offCounterSchemeBonus = 4.5 + (coach.skills['prep_t3'] ? 1.5 : 0);
          counterTriggered = counter.name;
          counterExecutionsCount++;
        }
      } else if (!isUserDrive && installedDefenseCounters.length > 0 && Math.random() < 0.24) {
        const counter = installedDefenseCounters[Math.floor(Math.random() * installedDefenseCounters.length)];
        defCounterSchemeBonus = 4.5 + (coach.skills['tact_t3'] ? 1.5 : 0);
        counterTriggered = counter.name;
        counterExecutionsCount++;
      }

      // Coordinator small schematic bonuses (granular, never auto-wins)
      const ocBonus = isUserDrive
        ? ((userTeam.coachingStaff?.offensiveCoordinator?.bonuses?.tempoEfficiencyBoost || 0) * (isUserNoHuddle ? 0.12 : 0)) +
          ((userTeam.coachingStaff?.offensiveCoordinator?.bonuses?.playActionBoost || 0) * (gameplan.offensiveStyle === 'Play Action Heavy' ? 0.12 : 0))
        : 0;
      const dcPassRushBonus = !isUserDrive
        ? (userTeam.coachingStaff?.defensiveCoordinator?.bonuses?.passRushBoost || 0) * 0.12
        : 0;
      const dcCovBonus = !isUserDrive
        ? (userTeam.coachingStaff?.defensiveCoordinator?.bonuses?.coverageDisguiseBoost || 0) * 0.12
        : 0;

      totalUserSnaps++;

      if (playType === 'Run') {
        // Choose RB weighted by target carries
        const rb1Share = rb1TargetCarries / Math.max(1, rb1TargetCarries + rb2TargetCarries);
        const currentRb = isUserDrive
          ? (Math.random() < rb1Share ? offSkill.rb1 : offSkill.rb2)
          : (Math.random() < 0.78 ? offSkill.rb1 : offSkill.rb2);
        scorerRusher = currentRb;

        const runEval = evaluateRunMatchup(offenseTeam, defenseTeam, currentRb, {
          personnel: offPersonnel,
          alignment: offAlignment,
          defShell: activeDefShell,
          stopTheRunPriority: !isUserDrive ? gameplan.stopTheRunPriority : (down === 1 && distance === 10),
          heavyBoxPowerActive: isUserDrive && activeRules.includes('sub_heavy_box_power'),
          schemeBonus: (isUserDrive ? offCounterSchemeBonus + ocBonus : -defCounterSchemeBonus),
          fatiguePenaltyDef: defFatiguePenalty,
        });

        playMatchupEdgeForUser = isUserDrive ? runEval.totalEdge : -runEval.totalEdge;
        if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

        // Compute yards from matchup edge + variance (purely attribute-driven!)
        const expectedYards = 3.8 + runEval.totalEdge * 0.24;
        const variance = (Math.random() + Math.random() - 1) * 4.5; // bell-shaped around 0
        yardsGained = Math.round(expectedYards + variance);

        // Explosive run breakaway scales with RB speed/breakTackle + positive matchup edge
        const breakawayChance = clamp(
          0.035 + ((currentRb.attributes.speed - 85) * 0.004) + (runEval.totalEdge * 0.004),
          0.01,
          0.16
        );
        if (yardsGained >= 4 && Math.random() < breakawayChance) {
          yardsGained += Math.floor(11 + (currentRb.attributes.speed - 75) * 0.55 + Math.random() * 14);
          isExplosive = yardsGained >= 20;
        }

        // Fumble check: RB carrying vs defender hitPower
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
          description = `FUMBLE! ${runEval.keyDefender.name} (${runEval.keyDefender.attributes.hitPower} POW) jars the ball loose from ${currentRb.name} (${currentRb.attributes.carrying} CAR)! ${defenseTeam.name} recovers!`;
        } else {
          const tag = counterTriggered
            ? `[SCHEME: ${counterTriggered}] `
            : runEval.totalEdge >= 5.0
              ? `[TRENCH EDGE +${runEval.totalEdge.toFixed(1)}] `
              : runEval.totalEdge <= -5.0
                ? `[FRONT STUFFED ${runEval.totalEdge.toFixed(1)}] `
                : '';
          description = `${tag}${currentRb.name} (${formatHeight(currentRb.heightInches)}, ${currentRb.weightLbs} lbs) rushes for ${yardsGained} yd${yardsGained === 1 ? '' : 's'} vs ${activeDefShell} (tackled by ${runEval.keyDefender.name}).`;
        }
      } else {
        // PASS PLAY: Step 1 -> Pass Protection vs Pass Rush
        const qb = offSkill.qb;
        const speedRushActive =
          !isUserDrive &&
          activeRules.includes('sub_nascar_pass_rush') &&
          down === 3 &&
          distance >= 6;

        const passPro = evaluatePassProtection(offenseTeam, defenseTeam, {
          alignment: offAlignment,
          personnel: offPersonnel,
          blitzRate: !isUserDrive ? gameplan.defensiveBlitzRate : 'Balanced (30%)',
          speedRushActive,
          playActionBonus: isUserDrive && gameplan.offensiveStyle === 'Play Action Heavy' ? 2.5 : 0,
          schemeBonus: !isUserDrive ? defCounterSchemeBonus + dcPassRushBonus : -offCounterSchemeBonus * 0.3,
          fatiguePenaltyDef: defFatiguePenalty,
        });

        // Sack probability driven by passPro.edge (OL passBlock/weight vs DL passRush/speed) + QB awareness/agility
        const qbEscapeTrait = (qb.attributes.awareness * 0.55 + qb.attributes.agility * 0.45 - 80) * 0.0022;
        const sackChance = clamp(0.082 - passPro.edge * 0.0068 - qbEscapeTrait, 0.02, 0.25);
        const pressureChance = clamp(0.26 - passPro.edge * 0.018, 0.07, 0.58);
        const isPressured = Math.random() < pressureChance;

        // Check mobile QB scramble escape when pressured (uses QB speed & agility vs spy LB!)
        const defFront = getFrontSeven(defenseTeam);
        const spyLb = defFront.lbs.sort((a, b) => b.attributes.speed - a.attributes.speed)[0] || passPro.topRusher;
        const spyActive = !isUserDrive && activeRules.includes('sub_qb_contain_spy');
        const canScramble =
          isPressured &&
          qb.attributes.speed >= 82 &&
          Math.random() < clamp((qb.attributes.speed - 78) * 0.025, 0.05, 0.34);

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
          description = `${rushTag}${passPro.topRusher.name} (${passPro.topRusher.attributes.passRush} PMV / ${passPro.topRusher.attributes.speed} SPD) beats pass pro and sacks ${qb.name} for ${yardsGained} yds!`;
        } else if (canScramble) {
          // Resolve QB scramble vs Spy / Edge contain!
          playType = 'Run';
          scorerRusher = qb;
          const qbRunScore =
            qb.attributes.speed * 0.45 +
            qb.attributes.agility * 0.35 +
            (qb.attributes.breakTackle ?? 70) * 0.20 +
            getContactMassEdge(qb.weightLbs || 220, spyLb.weightLbs || 235) * 0.4;
          const spyScore =
            spyLb.attributes.speed * 0.40 +
            spyLb.attributes.agility * 0.25 +
            (spyLb.attributes.tackle ?? 78) * 0.25 +
            spyLb.attributes.awareness * 0.10 +
            (spyActive ? 6.0 : 0);

          const scrambleEdge = qbRunScore - spyScore;
          playMatchupEdgeForUser = isUserDrive ? scrambleEdge : -scrambleEdge;
          if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

          yardsGained = Math.max(-2, Math.round(4.5 + scrambleEdge * 0.45 + (Math.random() * 7 - 2)));
          isExplosive = yardsGained >= 20;

          qbLog.stats.rushAttempts = (qbLog.stats.rushAttempts || 0) + 1;
          qbLog.stats.rushYards = (qbLog.stats.rushYards || 0) + yardsGained;
          const spyLog = getLog(spyLb, defenseTeam.id);
          spyLog.stats.tackles = (spyLog.stats.tackles || 0) + 1;

          const spyTag = spyActive && scrambleEdge < 0 ? '[QB SPY CONTAIN] ' : '[SCRAMBLE ESCAPE] ';
          description = `${spyTag}${qb.name} (${qb.attributes.speed} SPD) breaks the pocket against ${spyLb.name} (${spyLb.attributes.speed} SPD) for ${yardsGained} yds!`;
        } else {
          // Step 2 -> Target Selection & 1-on-1 Coverage Matchup Resolution
          const { player: target, role: receiverRole } = selectReceiver(
            isUserDrive,
            offPersonnel,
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

          // Determine Man vs Zone coverage shell
          const coverageShell: 'Man' | 'Zone' = !isUserDrive
            ? (gameplan.defensivePrimaryCoverage === 'Cover 1 Man' || gameplan.defensivePrimaryCoverage === 'Cover 0 All-Out' ? 'Man' : 'Zone')
            : (Math.random() < 0.42 ? 'Man' : 'Zone');

          const defSec = getSecondary(defenseTeam);
          const bracketActive =
            !isUserDrive &&
            receiverRole === 'WR1' &&
            activeRules.includes('sub_star_wr_bracket');

          // Did no-huddle tempo lock create a real personnel mismatch (e.g., Base LB flexed out or Nickel caught)?
          const tempoMismatchCreated =
            tempoLockedDefense &&
            ((activeDefShell === 'Base (4-3/3-4)' && (offAlignment === 'Spread / Empty' || receiverRole === 'WR3')) ||
              (activeDefShell === 'Base (4-3/3-4)' && (receiverRole === 'TE1' || receiverRole === 'TE2')));

          const recMatch = evaluateReceivingMatchup(target, defender, coverageShell, {
            isRedZone,
            boundarySizeIsoActive: isUserDrive && activeRules.includes('sub_boundary_size_iso') && (receiverRole === 'WR1' || receiverRole === 'TE1'),
            slotMotionActive: isUserDrive && activeRules.includes('sub_slot_motion_mismatch') && (receiverRole === 'WR2' || receiverRole === 'WR3'),
            tempoShiftAdvantage: tempoMismatchCreated,
            bracketHelpDefender: bracketActive ? defSec.fs : undefined,
            schemeBonus: isUserDrive ? (offCounterSchemeBonus + ocBonus) : -(defCounterSchemeBonus + dcCovBonus),
            fatiguePenaltyDef: defFatiguePenalty,
          });

          // Combine pocket pressure with QB accuracy + receiver matchup edge
          const pressurePenalty = isPressured ? clamp(6.0 - (qb.attributes.awareness - 78) * 0.25, 2.0, 8.0) : 0;
          const qbAccuracyMod = ((qb.attributes.throwAccuracy ?? 78) - 80 - pressurePenalty) * 0.0085;
          const compChance = clamp(0.61 + recMatch.totalEdge * 0.0155 + qbAccuracyMod, 0.22, 0.88);

          playMatchupEdgeForUser = isUserDrive ? recMatch.totalEdge : -recMatch.totalEdge;
          if (playMatchupEdgeForUser >= 1.5) favorableMatchupSnaps++;

          const targetLog = getLog(target, offenseTeam.id);
          targetLog.stats.targets = (targetLog.stats.targets || 0) + 1;
          if (isUserDrive && target.id === userSkill.wr1.id) userWr1Targets++;

          const roll = Math.random();
          const isComp = roll < compChance;
          // INT risk rises when throwing into negative matchup edges, bracket doubles, or under heavy pressure
          const intRisk = clamp(
            0.022 + Math.max(0, -recMatch.totalEdge) * 0.0045 + (isPressured ? 0.014 : 0) + (bracketActive ? 0.018 : 0) - ((qb.attributes.awareness - 80) * 0.0008),
            0.008,
            0.14
          );
          const isInt = !isComp && Math.random() < intRisk * 2.2;

          if (isInt) {
            isTurnover = true;
            yardsGained = 0;
            qbLog.stats.interceptionsThrown = (qbLog.stats.interceptionsThrown || 0) + 1;
            const picker = bracketActive && Math.random() < 0.5 ? defSec.fs : defender;
            const defLog = getLog(picker, defenseTeam.id);
            defLog.stats.interceptions = (defLog.stats.interceptions || 0) + 1;
            description = `INTERCEPTION! ${picker.name} (${coverageShell === 'Man' ? `${picker.attributes.manCoverage} MCV` : `${picker.attributes.zoneCoverage} ZCV`}) jumps ${qb.name}'s pass intended for ${target.name} (${recMatch.totalEdge >= 0 ? '+' : ''}${recMatch.totalEdge.toFixed(1)} matchup)!`;
          } else if (isComp) {
            // Depth + YAC driven by QB throwPower, receiver speed/agility/breakTackle vs defender tackle/speed!
            const airDepth = clamp(
              3.2 + Math.random() * 6.5 + ((qb.attributes.throwPower ?? 82) - 80) * 0.12 + Math.max(0, recMatch.separationEdge) * 0.24,
              1,
              26
            );
            const yacEdge =
              (target.attributes.speed * 0.40 + target.attributes.agility * 0.35 + (target.attributes.breakTackle ?? 68) * 0.25) -
              (defender.attributes.speed * 0.45 + (defender.attributes.tackle ?? 72) * 0.55);
            let yac = Math.max(0, Math.round(1.4 + yacEdge * 0.18 + Math.random() * 3.5));

            // Big play breakaway if receiver truly outruns/sheds defender
            const yacBreakChance = clamp(0.04 + yacEdge * 0.005 + recMatch.totalEdge * 0.004, 0.01, 0.20);
            if (Math.random() < yacBreakChance) {
              yac += Math.floor(8 + Math.max(0, target.attributes.speed - defender.attributes.speed) * 0.7 + Math.random() * 12);
            }

            yardsGained = Math.round(airDepth + yac);
            isExplosive = yardsGained >= 20;

            targetLog.stats.receptions = (targetLog.stats.receptions || 0) + 1;
            targetLog.stats.recYards = (targetLog.stats.recYards || 0) + yardsGained;
            qbLog.stats.passYards = (qbLog.stats.passYards || 0) + yardsGained;
            if (!isUserDrive && target.id === oppSkill.wr1.id) opponentWr1Catches++;

            const defLog = getLog(defender, defenseTeam.id);
            defLog.stats.tackles = (defLog.stats.tackles || 0) + 1;

            const badge = counterTriggered
              ? `[SCHEME: ${counterTriggered}] `
              : recMatch.totalEdge >= 5.0
                ? `[MATCHUP EDGE +${recMatch.totalEdge.toFixed(1)}] `
                : tempoMismatchCreated
                  ? `[PERSONNEL LOCK ${recMatch.totalEdge >= 0 ? '+' : ''}${recMatch.totalEdge.toFixed(1)}] `
                  : '';
            description = `${badge}${qb.name} completes to ${target.name} (${formatHeight(target.heightInches)}, ${target.attributes.routeRunning} RTE) over ${defender.name} (${coverageRole}) for ${yardsGained} yds.`;
          } else {
            yardsGained = 0;
            const shutdownTag = bracketActive
              ? '[BRACKET LOCKDOWN] '
              : recMatch.totalEdge <= -4.0
                ? `[COVERAGE WIN ${recMatch.totalEdge.toFixed(1)}] `
                : isPressured
                  ? '[PRESSURED THROW] '
                  : '';
            description = `${shutdownTag}${qb.name}'s pass to ${target.name} is broken up by ${defender.name} (${coverageRole}).`;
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
        const maxFgRange = 46 + (kickPower - 75) * 0.7; // e.g., 95 KPW -> ~60 yds
        const canFg = fgDist <= maxFgRange;

        let goForIt = false;
        if (isUserDrive) {
          if (gameplan.fourthDownAggressiveness === 'Ultra-Aggressive' && yardLine > 38 && distance <= 4) goForIt = true;
          if (gameplan.fourthDownAggressiveness === 'Analytics' && yardLine > 48 && distance <= 2) goForIt = true;
        } else if (yardLine > 52 && distance <= 1 && Math.random() < 0.45) {
          goForIt = true;
        }

        if (goForIt) {
          const fourthRunEval = evaluateRunMatchup(offenseTeam, defenseTeam, offSkill.rb1, {
            personnel: offPersonnel,
            alignment: offAlignment,
            defShell: 'Base (4-3/3-4)',
            stopTheRunPriority: true,
            heavyBoxPowerActive: isUserDrive && activeRules.includes('sub_heavy_box_power'),
          });
          const convProb = clamp(0.56 + fourthRunEval.totalEdge * 0.02 - (distance - 1) * 0.07, 0.25, 0.84);
          if (Math.random() < convProb) {
            yardsGained = distance + Math.floor(Math.random() * 2) + 1;
            yardLine = Math.min(99, yardLine + yardsGained);
            down = 1;
            distance = Math.min(10, 100 - yardLine);
            isFirstDown = true;
            description = `[4th DOWN CONVERSION] ${offenseTeam.name} wins the line of scrimmage (${fourthRunEval.trenchEdge >= 0 ? '+' : ''}${fourthRunEval.trenchEdge} trench edge) and converts on 4th down!`;
          } else {
            driveActive = false;
            driveResult = 'Turnover on Downs';
            description = `[4th DOWN STOP] ${defenseTeam.name}'s front holds firm on 4th down! Turnover on downs!`;
          }
        } else if (canFg) {
          driveActive = false;
          const kLog = getLog(k, offenseTeam.id);
          kLog.stats.fgAtt = (kLog.stats.fgAtt || 0) + 1;
          const distPenalty = Math.max(0, fgDist - 32) * 0.012;
          const accBonus = (kickAcc - 80) * 0.008;
          const stBonus = isUserDrive ? (userTeam.coachingStaff?.specialTeamsCoordinator?.bonuses?.kickAccuracyBoost || 0) * 0.005 : 0;
          const fgProb = clamp(0.95 - distPenalty + accBonus + stBonus, 0.35, 0.99);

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
            description = `FIELD GOAL GOOD! ${k.name} (${kickAcc} KAC / ${kickPower} KPW) drills the ${fgDist}-yard field goal!`;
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

    if (currentQuarter > 4 || driveCount >= 32) {
      break;
    }

    currentPossessionTeamId = offenseTeam.id === homeTeam.id ? awayTeam.id : homeTeam.id;
  }

  // Aggregate Box Score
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
    totalYards: {
      home: homePassYds + homeRushYds,
      away: awayPassYds + awayRushYds,
    },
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

  // Matchup Win Rate & Coach XP Debrief
  const matchupWinRate = totalUserSnaps > 0 ? Math.round((favorableMatchupSnaps / totalUserSnaps) * 100) : 50;
  const userWon = (isUserHome && homeScore > awayScore) || (!isUserHome && awayScore > homeScore);
  const baseXp = 250;
  const resultBonus = userWon ? 350 : 100;
  const gameplanCounterBonus = counterExecutionsCount * 60 + (matchupWinRate >= 55 ? 120 : 40);
  const touchesFulfillmentBonus = Math.abs(userRb1Carries - rb1TargetCarries) <= 5 ? 150 : 60;
  const defensiveLockdownBonus = opponentWr1Catches <= 5 ? 150 : 50;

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
    `Tactical Package: Operated out of ${userPersonnel} (${userAlignment} alignment, ${gameplan.tempo}) with ${activeRules.length} active matchup rules.`,
    `Weekly Installs Applied: ${counterExecutionsCount} schematic leverage boosts activated in key situations.`,
    `Touch Distribution: ${userSkill.rb1.name} logged ${userRb1Carries} carries (target: ${rb1TargetCarries}); ${userSkill.wr1.name} drew ${userWr1Targets} targets.`,
    opponentWr1Catches <= 5
      ? `Defensive Coverage Win: Held ${oppSkill.wr1.name} to ${opponentWr1Catches} receptions.`
      : `Coverage Note: ${oppSkill.wr1.name} finished with ${opponentWr1Catches} catches — evaluate CB coverage speed/size or roll safety bracket next week.`,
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
      gameplanMasteryBadges: coach.stats.gameplanMasteryBadges + (matchupWinRate >= 55 ? 1 : 0),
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

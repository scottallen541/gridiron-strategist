import { Team } from '../types/team';
import { Player, formatHeight } from '../types/player';
import { Gameplan, SkillPlayerTouchTarget } from '../types/gameplan';
import {
  BoxScore,
  CoachXpDebrief,
  DriveEvent,
  HalftimeAdjustment,
  PlayEvent,
  PlayerGameLog,
  PlayerWeeklyXpUpdate,
  PlayStatDelta,
} from '../types/game';
import { CoachProfile } from '../types/coach';
import {
  DEFAULT_SUB_ROTATION,
  FormationAlignment,
  PersonnelPackage,
  PositionSubRotation,
  SUB_ROTATION_PROFILES,
  TempoStrategy,
} from '../types/strategy';
import { MADDEN_OFFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';
import { applyWeeklyPlayerProgression } from './progressionEngine';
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
  selectPassRusherSacker,
  selectPassTackler,
  selectRunTackler,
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
  playerXpUpdates: PlayerWeeklyXpUpdate[];
  updatedCoach: CoachProfile;
  updatedUserTeam: Team;
  updatedOpponentTeam: Team;
  halftimeAdjustment?: HalftimeAdjustment | null;
}

export interface HalftimeState {
  userTeam: Team;
  opponentTeam: Team;
  firstHalfGameplan: Gameplan;
  oppGameplan: Gameplan;
  coach: CoachProfile;
  isUserHome: boolean;
  openingPossessionTeamId: string;
  homeScore: number;
  awayScore: number;
  homeQuarterScores: number[];
  awayQuarterScores: number[];
  homePossessionSecs: number;
  awayPossessionSecs: number;
  driveCount: number;
  drives: DriveEvent[];
  playerLogs: PlayerGameLog[];
  counterExecutionsCount: number;
  favorableMatchupSnaps: number;
  totalUserSnaps: number;
  userRb1Carries: number;
  userGadgetCarries: number;
  userWr1Targets: number;
  opponentWr1Catches: number;
  firstHalfPlays: PlayEvent[];
  firstHalfBoxScore: BoxScore;
}

type StatDeltaPatch = Omit<PlayStatDelta, 'playerId' | 'playerName' | 'position' | 'teamId'>;

const formatTop = (secs: number) =>
  `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, '0')}`;

const clonePlayerLogs = (logs: PlayerGameLog[]): Map<string, PlayerGameLog> => {
  const map = new Map<string, PlayerGameLog>();
  for (const log of logs) {
    map.set(log.playerId, {
      ...log,
      stats: { ...log.stats },
    });
  }
  return map;
};

/**
 * Applies the user's 1 Offensive + 1 Defensive halftime adjustment onto a cloned gameplan
 * for authentic Q3 & Q4 simulation.
 */
export function applyHalftimeAdjustment(
  baseGameplan: Gameplan,
  userTeam: Team,
  adjustment: HalftimeAdjustment | null | undefined
): Gameplan {
  const next: Gameplan = {
    ...baseGameplan,
    activeSubStrategyRuleIds: [...(baseGameplan.activeSubStrategyRuleIds || [])],
    skillTouches: (baseGameplan.skillTouches || []).map(t => ({ ...t })),
    gadgetRusher: baseGameplan.gadgetRusher ? { ...baseGameplan.gadgetRusher } : undefined,
    installedPlays: [...(baseGameplan.installedPlays || [])],
  };

  if (!adjustment) return next;

  const skill = getSkillPlayers(userTeam);

  const upsertTouch = (
    player: Player,
    pos: 'RB' | 'WR' | 'TE',
    depthOrder: number,
    updater: (existing: SkillPlayerTouchTarget) => void
  ) => {
    let found = next.skillTouches.find(t => t.playerId === player.id);
    if (!found) {
      found = {
        playerId: player.id,
        playerName: player.name,
        position: pos,
        depthOrder,
        overall: player.overall,
        targetCarries: pos === 'RB' ? (depthOrder === 1 ? 18 : 7) : undefined,
        targetSharePercent: pos !== 'RB' ? (depthOrder === 1 ? 26 : 16) : undefined,
        redzonePriority: false,
      };
      next.skillTouches.push(found);
    }
    updater(found);
  };

  // 1) OFFENSIVE HALFTIME ADJUSTMENT (Single Lever)
  const off = adjustment.offense;
  if (off && off.category !== 'none' && off.value) {
    switch (off.category) {
      case 'offensiveStyle':
        next.offensiveStyle = off.value as Gameplan['offensiveStyle'];
        break;
      case 'personnelPackage':
        next.personnelPackage = off.value as PersonnelPackage;
        break;
      case 'formationAlignment':
        next.formationAlignment = off.value as FormationAlignment;
        break;
      case 'tempo':
        next.tempo = off.value as TempoStrategy;
        break;
      case 'featureWeapon': {
        if (off.value === 'feed_rb1') {
          upsertTouch(skill.rb1, 'RB', 1, t => {
            t.targetCarries = Math.min(32, (t.targetCarries ?? 18) + 7);
          });
        } else if (off.value === 'feed_wr1') {
          upsertTouch(skill.wr1, 'WR', 1, t => {
            t.targetSharePercent = Math.min(44, (t.targetSharePercent ?? 28) + 10);
          });
        } else if (off.value === 'feed_slot_depth') {
          upsertTouch(skill.wr2, 'WR', 2, t => {
            t.targetSharePercent = Math.min(35, (t.targetSharePercent ?? 20) + 6);
          });
          upsertTouch(skill.wr3, 'WR', 3, t => {
            t.targetSharePercent = Math.min(35, (t.targetSharePercent ?? 14) + 8);
          });
          upsertTouch(skill.wr4, 'WR', 4, t => {
            t.targetSharePercent = Math.min(30, (t.targetSharePercent ?? 8) + 6);
          });
        } else if (off.value === 'attack_seam_te') {
          upsertTouch(skill.te1, 'TE', 1, t => {
            t.targetSharePercent = Math.min(36, (t.targetSharePercent ?? 18) + 9);
          });
          upsertTouch(skill.te2, 'TE', 2, t => {
            t.targetSharePercent = Math.min(36, (t.targetSharePercent ?? 10) + 8);
          });
          next.tightEnd2TargetSharePercent = Math.min(36, (next.tightEnd2TargetSharePercent ?? 10) + 8);
        } else if (off.value === 'unleash_gadget') {
          const defaultGadget = skill.wr2 || skill.wr1;
          if (!next.gadgetRusher) {
            next.gadgetRusher = {
              playerId: defaultGadget.id,
              playerName: defaultGadget.name,
              position: 'WR',
              targetCarries: 6,
              usageStyle: 'Jet Sweep / Motion',
            };
          } else {
            next.gadgetRusher.targetCarries = Math.min(12, Math.max(5, next.gadgetRusher.targetCarries + 4));
          }
        }
        break;
      }
    }
  }

  // 2) DEFENSIVE HALFTIME ADJUSTMENT (Single Lever)
  const def = adjustment.defense;
  if (def && def.category !== 'none' && def.value) {
    switch (def.category) {
      case 'defensivePrimaryCoverage':
        next.defensivePrimaryCoverage = def.value as Gameplan['defensivePrimaryCoverage'];
        break;
      case 'defensiveBlitzRate':
        next.defensiveBlitzRate = def.value as Gameplan['defensiveBlitzRate'];
        break;
      case 'stopTheRunPriority':
        next.stopTheRunPriority = def.value === 'true';
        break;
      case 'bracketWr1': {
        const hasBracket = next.activeSubStrategyRuleIds.includes('sub_star_wr_bracket');
        if (def.value === 'on' && !hasBracket) {
          next.activeSubStrategyRuleIds.push('sub_star_wr_bracket');
        } else if (def.value === 'off' && hasBracket) {
          next.activeSubStrategyRuleIds = next.activeSubStrategyRuleIds.filter(id => id !== 'sub_star_wr_bracket');
        }
        break;
      }
      case 'frontPackage': {
        next.activeSubStrategyRuleIds = next.activeSubStrategyRuleIds.filter(
          id => id !== 'sub_qb_contain_spy' && id !== 'sub_nascar_pass_rush'
        );
        if (def.value === 'qb_spy') {
          next.activeSubStrategyRuleIds.push('sub_qb_contain_spy');
        } else if (def.value === 'nascar_rush') {
          next.activeSubStrategyRuleIds.push('sub_nascar_pass_rush');
        }
        break;
      }
    }
  }

  return next;
}

interface InternalSimState {
  userTeam: Team;
  opponentTeam: Team;
  oppGameplan: Gameplan;
  coach: CoachProfile;
  isUserHome: boolean;
  homeTeam: Team;
  awayTeam: Team;
  openingPossessionTeamId: string;
  currentPossessionTeamId: string;
  homeScore: number;
  awayScore: number;
  homeQuarterScores: number[];
  awayQuarterScores: number[];
  homePossessionSecs: number;
  awayPossessionSecs: number;
  driveCount: number;
  drives: DriveEvent[];
  playerLogs: Map<string, PlayerGameLog>;
  counterExecutionsCount: number;
  favorableMatchupSnaps: number;
  totalUserSnaps: number;
  userRb1Carries: number;
  userGadgetCarries: number;
  userWr1Targets: number;
  opponentWr1Catches: number;
}

function buildBoxScoreFromState(state: InternalSimState): BoxScore {
  let homePassYds = 0, homeRushYds = 0, homeSacks = 0, homeTurnovers = 0;
  let awayPassYds = 0, awayRushYds = 0, awaySacks = 0, awayTurnovers = 0;

  state.playerLogs.forEach(log => {
    if (log.teamId === state.homeTeam.id) {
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

  // Also include lost fumbles in team turnovers
  state.drives.forEach(d => {
    const fumbles = d.plays.filter(p => p.isTurnover && p.playType === 'Run').length;
    if (d.possessionTeamId === state.homeTeam.id) homeTurnovers += fumbles;
    else awayTurnovers += fumbles;
  });

  return {
    homeTeamId: state.homeTeam.id,
    awayTeamId: state.awayTeam.id,
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    homeQuarterScores: [...state.homeQuarterScores],
    awayQuarterScores: [...state.awayQuarterScores],
    totalYards: { home: homePassYds + homeRushYds, away: awayPassYds + awayRushYds },
    passingYards: { home: homePassYds, away: awayPassYds },
    rushingYards: { home: homeRushYds, away: awayRushYds },
    firstDowns: {
      home: state.drives
        .filter(d => d.possessionTeamId === state.homeTeam.id)
        .reduce((s, d) => s + d.plays.filter(p => p.isFirstDown).length, 0),
      away: state.drives
        .filter(d => d.possessionTeamId === state.awayTeam.id)
        .reduce((s, d) => s + d.plays.filter(p => p.isFirstDown).length, 0),
    },
    turnovers: { home: homeTurnovers, away: awayTurnovers },
    sacks: { home: homeSacks, away: awaySacks },
    timeOfPossession: {
      home: formatTop(state.homePossessionSecs),
      away: formatTop(state.awayPossessionSecs),
    },
    playerGameLogs: Array.from(state.playerLogs.values()).map(l => ({
      ...l,
      stats: { ...l.stats },
    })),
    drives: state.drives.map(d => ({ ...d, plays: [...d.plays] })),
  };
}

function runHalfSimulation(
  state: InternalSimState,
  activeUserGameplan: Gameplan,
  startQuarter: 1 | 3,
  endQuarter: 2 | 4
): void {
  const { userTeam, opponentTeam, oppGameplan, coach, homeTeam, awayTeam } = state;
  const isUserOffense = (teamId: string) => teamId === userTeam.id;
  const difficulty = coach.difficulty || 'Medium';
  const aiExecBonus = getDifficultyAiExecutionBonus(difficulty);

  const userCoherence = evaluateSchemeCoherence(activeUserGameplan, userTeam);
  const oppCoherence = evaluateSchemeCoherence(oppGameplan, opponentTeam);

  const getLog = (player: Player, teamId: string): PlayerGameLog => {
    if (!state.playerLogs.has(player.id)) {
      state.playerLogs.set(player.id, {
        playerId: player.id,
        playerName: player.name,
        position: player.position,
        teamId,
        stats: {
          gamesPlayed: 1,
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
      });
    }
    return state.playerLogs.get(player.id)!;
  };

  const applyStatDelta = (
    playDeltas: PlayStatDelta[],
    player: Player,
    teamId: string,
    patch: StatDeltaPatch
  ) => {
    const log = getLog(player, teamId);
    const keys = Object.keys(patch) as (keyof StatDeltaPatch)[];
    for (const k of keys) {
      const val = patch[k];
      if (typeof val === 'number' && val !== 0) {
        (log.stats as Record<string, number>)[k] = ((log.stats as Record<string, number>)[k] || 0) + val;
      }
    }

    let delta = playDeltas.find(d => d.playerId === player.id);
    if (!delta) {
      delta = {
        playerId: player.id,
        playerName: player.name,
        position: player.position,
        teamId,
      };
      playDeltas.push(delta);
    }
    for (const k of keys) {
      const val = patch[k];
      if (typeof val === 'number' && val !== 0) {
        (delta as unknown as Record<string, number>)[k] =
          ((delta as unknown as Record<string, number>)[k] || 0) + val;
      }
    }
  };

  const installedOffenseCounters = (activeUserGameplan.installedPlays || []).filter(p => p.type === 'Offense');
  const installedDefenseCounters = (activeUserGameplan.installedPlays || []).filter(p => p.type === 'Defense');

  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(opponentTeam);

  const findTouchTarget = (gp: Gameplan, playerId: string) =>
    gp.skillTouches?.find(t => t.playerId === playerId);

  const rb1TargetCarries = findTouchTarget(activeUserGameplan, userSkill.rb1.id)?.targetCarries ?? 18;
  const rb2TargetCarries = findTouchTarget(activeUserGameplan, userSkill.rb2.id)?.targetCarries ?? 7;
  const gadgetPlan = activeUserGameplan.gadgetRusher;
  const gadgetTargetCarries = gadgetPlan && gadgetPlan.targetCarries > 0 ? gadgetPlan.targetCarries : 0;
  const gadgetPlayer = gadgetPlan
    ? userTeam.roster.find(p => p.id === gadgetPlan.playerId) || null
    : null;

  const selectReceiver = (
    offGp: Gameplan,
    activePersonnel: PersonnelPackage,
    skill: ReturnType<typeof getSkillPlayers>,
    isUserDrive: boolean,
    isRedZone: boolean,
    down: number,
    distance: number
  ): { player: Player; role: ReceiverRole; overTargetedPenalty: number } => {
    const eligible = getEligibleReceiverRoles(activePersonnel);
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
        const overTargetedPenalty = actualPct > 36 ? clamp((actualPct - 36) * 0.25, 0, 4.5) : 0;
        return { player: item.player, role: item.role, overTargetedPenalty };
      }
    }
    const first = weights[0];
    return { player: first.player, role: first.role, overTargetedPenalty: 0 };
  };

  let currentQuarter: number = startQuarter;
  let secondsRemainingInQuarter = 900;
  const maxDriveLimit = endQuarter === 2 ? 16 : 32;

  while (currentQuarter <= endQuarter && state.driveCount < maxDriveLimit) {
    state.driveCount++;
    const isUserDrive = isUserOffense(state.currentPossessionTeamId);
    const offenseTeam = isUserDrive ? userTeam : opponentTeam;
    const defenseTeam = isUserDrive ? opponentTeam : userTeam;
    const offGp = isUserDrive ? activeUserGameplan : oppGameplan;
    const defGp = isUserDrive ? oppGameplan : activeUserGameplan;
    const offCoherence = isUserDrive ? userCoherence : oppCoherence;
    const defCoherence = isUserDrive ? oppCoherence : userCoherence;
    const offSkill = isUserDrive ? userSkill : oppSkill;
    const offRules = offGp.activeSubStrategyRuleIds || [];
    const defRules = defGp.activeSubStrategyRuleIds || [];

    const weeklyBasePersonnel: PersonnelPackage = offGp.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)';
    const installedOffPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === offGp.offensivePlaybookId);
    const playbookCorePersonnel: PersonnelPackage = installedOffPb?.primaryPersonnel || weeklyBasePersonnel;
    const offAlignment: FormationAlignment = offGp.formationAlignment || 'Balanced';
    const isOffNoHuddle =
      offGp.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
      offGp.tempo === 'Up-Tempo (Hurry-Up)';
    const isOffChewClock = offGp.tempo === 'Chew Clock (Ground Control)';

    const schemeInteraction = evaluateCoverageVsOffense(
      offGp.offensiveStyle,
      weeklyBasePersonnel,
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
    let lockedOffPersonnel: PersonnelPackage | null = null;
    let driveSnapCount = 0;
    let driveActive = true;

    while (driveActive && secondsRemainingInQuarter > 0) {
      driveSnapCount++;

      // Tempo clock runoff
      let playDuration = Math.floor(29 + Math.random() * 14);
      if (offGp.tempo === 'Turbo (No-Huddle / Tempo Trap)') playDuration = Math.floor(19 + Math.random() * 9);
      else if (offGp.tempo === 'Up-Tempo (Hurry-Up)') playDuration = Math.floor(23 + Math.random() * 10);
      else if (isOffChewClock) playDuration = Math.floor(37 + Math.random() * 9);

      const actualElapsed = Math.min(playDuration, secondsRemainingInQuarter);
      secondsRemainingInQuarter -= playDuration;
      driveSeconds += actualElapsed;
      if (offenseTeam.id === homeTeam.id) state.homePossessionSecs += actualElapsed;
      else state.awayPossessionSecs += actualElapsed;

      if (secondsRemainingInQuarter <= 0) {
        if (currentQuarter < endQuarter) {
          currentQuarter++;
          secondsRemainingInQuarter = 900;
        } else {
          currentQuarter = endQuarter + 1;
          secondsRemainingInQuarter = 0;
          driveActive = false;
          driveResult = endQuarter === 2 ? 'End of Half' : 'End of Game';
          break;
        }
      }

      const timeStr = `${Math.floor(secondsRemainingInQuarter / 60)}:${(secondsRemainingInQuarter % 60).toString().padStart(2, '0')}`;
      const isRedZone = yardLine >= 80;
      const snapDown = down;
      const snapDistance = distance;

      const tempoLockedDefense: boolean =
        driveSnapCount >= 2 &&
        lockedDefShell !== null &&
        (offGp.tempo === 'Turbo (No-Huddle / Tempo Trap)' ||
          (isOffNoHuddle && offRules.includes('sub_tempo_formation_shift')));

      // Realistic NFL Playbook Anchor: ~65% Weekly Base Personnel Emphasis, ~35% Season Playbook Core / Situational packages
      let snapPersonnel: PersonnelPackage = weeklyBasePersonnel;
      if (tempoLockedDefense && lockedOffPersonnel) {
        snapPersonnel = lockedOffPersonnel;
      } else if (down === 3 && distance >= 7 && Math.random() < 0.55) {
        snapPersonnel = weeklyBasePersonnel.startsWith('10 ') ? weeklyBasePersonnel : '11 Personnel (1 TE, 1 RB, 3 WR)';
      } else if (down === 3 && distance <= 2 && Math.random() < 0.45 && !isHeavyPersonnel(weeklyBasePersonnel)) {
        snapPersonnel = isHeavyPersonnel(playbookCorePersonnel) ? playbookCorePersonnel : '12 Personnel (2 TE, 1 RB, 2 WR)';
      } else if (playbookCorePersonnel !== weeklyBasePersonnel && Math.random() < 0.35) {
        snapPersonnel = playbookCorePersonnel;
      }
      if (!tempoLockedDefense) lockedOffPersonnel = snapPersonnel;

      const naturalShell: DefensiveShell = getNaturalDefensiveShell(snapPersonnel, down, distance);
      const activeDefShell: DefensiveShell = tempoLockedDefense && lockedDefShell ? lockedDefShell : naturalShell;
      if (!tempoLockedDefense) lockedDefShell = activeDefShell;

      const defFatiguePenalty =
        isOffNoHuddle && driveSnapCount >= 5 ? clamp((driveSnapCount - 4) * 0.65, 0, 3.0) : 0;

      // Madden-style Position Auto-Sub Rotation & Stamina/Freshness Physics!
      const offRot: PositionSubRotation = offGp.subRotation || DEFAULT_SUB_ROTATION;
      const defRot: PositionSubRotation = defGp.subRotation || DEFAULT_SUB_ROTATION;
      const quarterFatigueScale =
        (currentQuarter === 1 ? 0.15 : currentQuarter === 2 ? 0.45 : currentQuarter === 3 ? 0.8 : 1.0) +
        (driveSnapCount >= 5 ? 0.25 : 0);

      const rbProf = SUB_ROTATION_PROFILES[offRot.rb];
      const wrProf = SUB_ROTATION_PROFILES[offRot.wr];
      const teProf = SUB_ROTATION_PROFILES[offRot.te];
      const dlProf = SUB_ROTATION_PROFILES[defRot.dl];
      const lbProf = SUB_ROTATION_PROFILES[defRot.lb];
      const dbProf = SUB_ROTATION_PROFILES[defRot.db];

      // Defenses locked by no-huddle Tempo Trap cannot rotate fresh sub waves on that snap!
      const useDlSubs = !tempoLockedDefense && Math.random() < dlProf.backupSnapChance;
      const useLbSubs = !tempoLockedDefense && Math.random() < lbProf.backupSnapChance;
      const useDbSubs = !tempoLockedDefense && Math.random() < dbProf.backupSnapChance;
      const activeDefSubs = { dl: useDlSubs, lb: useLbSubs, db: useDbSubs };

      // Freshness edge: starters who get regular breathers stay sharp in Q3/Q4; workhorses wear down!
      const dlFreshnessMod = useDlSubs
        ? 0.8 // Fresh backup legs
        : (dlProf.freshnessBonus - dlProf.lateFatiguePenalty) * quarterFatigueScale;
      const lbFreshnessMod = useLbSubs
        ? 0.6
        : (lbProf.freshnessBonus - lbProf.lateFatiguePenalty) * quarterFatigueScale;
      const dbFreshnessMod = useDbSubs
        ? 0.5
        : (dbProf.freshnessBonus - dbProf.lateFatiguePenalty) * quarterFatigueScale;
      const rbFreshnessMod = (rbProf.freshnessBonus - rbProf.lateFatiguePenalty) * quarterFatigueScale;
      const wrFreshnessMod = (wrProf.freshnessBonus - wrProf.lateFatiguePenalty) * quarterFatigueScale;
      const teFreshnessMod = (teProf.freshnessBonus - teProf.lateFatiguePenalty) * quarterFatigueScale;

      // Double-edged Risk/Reward trade-off modifiers for active Tactical Sub-Package Rules!
      const tempoShiftFatigueRisk =
        offRules.includes('sub_tempo_formation_shift') && isOffNoHuddle && driveSnapCount >= 4;
      const offRuleRunRiskMod =
        (tempoShiftFatigueRisk ? -1.5 : 0) +
        (offRules.includes('sub_slot_motion_mismatch') ? -1.4 : 0);
      const defRuleRunRiskMod =
        (defRules.includes('sub_star_wr_bracket') ? -2.5 : 0) +
        (defRules.includes('sub_nascar_pass_rush') && down === 3 && distance >= 6 ? -5.5 : 0);

      // Run vs Pass split: anchored to installed Playbook's baseRunRate + bounded weekly adjustments
      const installedOffPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === offGp.offensivePlaybookId);
      let runChance = installedOffPb?.baseRunRate ?? 45;
      if (offGp.offensiveStyle === 'Power Ground') runChance += 10;
      if (offGp.offensiveStyle === 'Air Raid') runChance -= 8;
      if (offGp.offensiveStyle === 'Quick West Coast') runChance -= 4;
      if (offGp.offensiveStyle === 'Play Action Heavy') runChance += 4;
      if (offAlignment === 'Condensed / Heavy Box') runChance += 5;
      if (offAlignment === 'Spread / Empty') runChance -= 6;
      if (isHeavyPersonnel(snapPersonnel) && offAlignment !== 'Spread / Empty') runChance += 4;
      if (isUserDrive && rb1TargetCarries + rb2TargetCarries >= 30) runChance += 6;
      if (isUserDrive && rb1TargetCarries + rb2TargetCarries <= 14) runChance -= 4;
      if (isUserDrive && gadgetTargetCarries >= 4) runChance += 3;
      if (isRedZone && offGp.redzoneFocus === 'Run Heavy') runChance += 10;
      if (isRedZone && offGp.redzoneFocus === 'Spread Pass') runChance -= 8;

      // Realistic Q3/Q4 score & clock game script
      const offScoreNow = offenseTeam.id === homeTeam.id ? state.homeScore : state.awayScore;
      const defScoreNow = offenseTeam.id === homeTeam.id ? state.awayScore : state.homeScore;
      const scoreDiff = offScoreNow - defScoreNow;
      if (currentQuarter === 4 && scoreDiff >= 10) runChance += 10;
      else if (currentQuarter === 4 && scoreDiff <= -7) runChance -= 16;
      else if (currentQuarter === 3 && scoreDiff <= -14) runChance -= 14;

      if (down === 1) runChance += 3;
      let isRun: boolean;
      if (down === 3 && distance >= 6) {
        isRun = Math.random() * 100 < clamp(runChance * 0.24, 7, 15);
      } else if (down === 3 && distance <= 2) {
        isRun = Math.random() * 100 < clamp(runChance + 16, 52, 70);
      } else {
        // Realistic NFL floor/ceiling (~24% floor for Air Raid, ~60% ceiling for Power Ground)
        isRun = Math.random() * 100 < clamp(runChance, 24, 60);
      }
      let playType: PlayEvent['playType'] = isRun ? 'Run' : 'Pass';
      let yardsGained = 0;
      let isFirstDown = false;
      let isTouchdown = false;
      let isTurnover = false;
      let isSack = false;
      let isExplosive = false;
      let pointsScored = 0;
      let counterTriggered: string | undefined = undefined;
      let description = '';
      let scorerReceiver: Player | null = null;
      let scorerRusher: Player | null = null;
      let playMatchupEdgeForUser = 0;
      const playDeltas: PlayStatDelta[] = [];
      const involvedPlayers: PlayEvent['involvedPlayers'] = {};

      const userFocus = evaluateWeeklyPlaybookFocus(
        activeUserGameplan.weeklyOffensiveFocus,
        activeUserGameplan.weeklyDefensiveFocus,
        { isRun, isRedZone, down, distance }
      );
      const offFocusRun = isUserDrive ? userFocus.offRunBonus : 0;
      const offFocusPass = isUserDrive ? userFocus.offPassBonus : 0;
      const offFocusPro = isUserDrive ? userFocus.offPassProBonus : 0;
      const defFocusRush = !isUserDrive ? userFocus.defRushBonus : 0;
      const defFocusCov = !isUserDrive ? userFocus.defCovBonus : 0;

      const aiOffMod = !isUserDrive ? aiExecBonus : 0;
      const aiDefMod = isUserDrive ? aiExecBonus : 0;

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
          state.counterExecutionsCount++;
        }
      } else if (!isUserDrive && installedDefenseCounters.length > 0 && Math.random() < 0.16) {
        const counter = installedDefenseCounters[Math.floor(Math.random() * installedDefenseCounters.length)];
        defInstallBonus = 3.0 + (coach.skills['tact_t3'] ? 1.0 : 0);
        counterTriggered = counter.name;
        state.counterExecutionsCount++;
      }

      state.totalUserSnaps++;

      if (playType === 'Run') {
        const totalUserTargetCarries = rb1TargetCarries + rb2TargetCarries + (gadgetPlayer ? gadgetTargetCarries : 0);
        const gadgetChance = isUserDrive && gadgetPlayer && gadgetTargetCarries > 0
          ? gadgetTargetCarries / Math.max(1, totalUserTargetCarries)
          : 0;
        const isGadgetCarry = isUserDrive && gadgetPlayer && gadgetPlan && Math.random() < gadgetChance;

        if (isGadgetCarry && gadgetPlayer && gadgetPlan) {
          scorerRusher = gadgetPlayer;
          involvedPlayers.rusher = gadgetPlayer.name;
          const usage = gadgetPlan.usageStyle;
          const defFront = getFrontSeven(defenseTeam);
          const defSec = getSecondary(defenseTeam);

          if (usage === 'Backfield / Wildcat') {
            const runEval = evaluateRunMatchup(offenseTeam, defenseTeam, gadgetPlayer, {
              personnel: snapPersonnel,
              alignment: offAlignment,
              defShell: activeDefShell,
              stopTheRunPriority: defGp.stopTheRunPriority,
              heavyBoxPowerActive: offRules.includes('sub_heavy_box_power'),
              schemeOffMod: offCoherence.offRunMod + offInstallBonus + offFocusRun + offRuleRunRiskMod + 1.4,
              schemeDefMod: defCoherence.defRunMod + schemeInteraction.runDefenseMod + defInstallBonus + defRuleRunRiskMod + aiDefMod + (dlFreshnessMod * 0.65 + lbFreshnessMod * 0.35),
              fatiguePenaltyDef: defFatiguePenalty,
              useDlSubs,
              useLbSubs,
              useDbSubs,
            });

            playMatchupEdgeForUser = runEval.totalEdge;
            if (playMatchupEdgeForUser >= 1.5) state.favorableMatchupSnaps++;

            const dampEdge = Math.tanh(runEval.totalEdge / 13) * 13;
            yardsGained = Math.round(4.0 + dampEdge * 0.25 + (Math.random() + Math.random() - 1) * 4.5);
            const breakaway = clamp(0.04 + (gadgetPlayer.attributes.speed - 84) * 0.0045 + runEval.totalEdge * 0.004, 0.01, 0.18);
            if (yardsGained >= 4 && Math.random() < breakaway) {
              yardsGained += Math.floor(9 + Math.max(0, gadgetPlayer.attributes.speed - 78) * 0.55 + Math.random() * 14);
              isExplosive = yardsGained >= 20;
            }
            yardsGained = Math.min(100 - yardLine, Math.max(-3, yardsGained));

            applyStatDelta(playDeltas, gadgetPlayer, offenseTeam.id, { rushAttempts: 1, rushYards: yardsGained });
            state.userGadgetCarries++;

            const gadgetTackler = selectRunTackler(defenseTeam, activeDefShell, yardsGained, activeDefSubs);
            applyStatDelta(playDeltas, gadgetTackler, defenseTeam.id, { tackles: 1 });
            involvedPlayers.tackler = gadgetTackler.name;
            description = `[GADGET • BACKFIELD] ${gadgetPlayer.name} (${gadgetPlayer.position}, ${gadgetPlayer.attributes.breakTackle} BTK / ${gadgetPlayer.attributes.speed} SPD) lines up at RB and rushes for ${yardsGained} yd${yardsGained === 1 ? '' : 's'} (tackled by ${gadgetTackler.name}).`;
          } else {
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

            const gadgetPredictabilityPenalty = Math.max(0, state.userGadgetCarries - 4) * 1.5;
            const perimeterEdge =
              (gadgetScore + shellEdgeMod + offInstallBonus + offFocusRun * 0.5 - gadgetPredictabilityPenalty) -
              (defPursuitScore - disciplineMod + defInstallBonus + aiDefMod - defFatiguePenalty);

            playMatchupEdgeForUser = perimeterEdge;
            if (playMatchupEdgeForUser >= 1.5) state.favorableMatchupSnaps++;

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
            yardsGained = Math.min(100 - yardLine, Math.max(isReverse ? -6 : -4, yardsGained));

            applyStatDelta(playDeltas, gadgetPlayer, offenseTeam.id, { rushAttempts: 1, rushYards: yardsGained });
            state.userGadgetCarries++;

            const perimeterTackler = yardsGained >= 7 ? selectRunTackler(defenseTeam, activeDefShell, yardsGained, activeDefSubs) : edgePursuer;
            applyStatDelta(playDeltas, perimeterTackler, defenseTeam.id, { tackles: 1 });
            involvedPlayers.tackler = perimeterTackler.name;

            const label = isReverse ? 'END AROUND' : 'JET SWEEP';
            description = yardsGained < 0
              ? `[GADGET • ${label}] ${perimeterTackler.name} stays home on the edge and drops ${gadgetPlayer.name} for ${yardsGained} yds!`
              : `[GADGET • ${label}] ${gadgetPlayer.name} (${gadgetPlayer.position}, ${gadgetPlayer.attributes.speed} SPD / ${gadgetPlayer.attributes.agility} AGI) turns the corner off motion for +${yardsGained} yd${yardsGained === 1 ? '' : 's'} vs ${activeDefShell} (tackled by ${perimeterTackler.name}).`;
          }
        } else {
          // RB Rotation Frequency blended with weekly target carries (supports RB1, RB2 & RB3 committee!)
          const teamRbs = offenseTeam.roster
            .filter(p => p.position === 'RB')
            .sort((a, b) => a.depthChartOrder - b.depthChartOrder);
          const rb3 = teamRbs[2] || offSkill.rb2;
          const targetRb1Share = isUserDrive ? rb1TargetCarries / Math.max(1, rb1TargetCarries + rb2TargetCarries) : 0.78;
          const rotationStarterShare = 1 - rbProf.backupSnapChance;
          const effectiveRb1Share = isUserDrive
            ? clamp(targetRb1Share * 0.55 + rotationStarterShare * 0.45, 0.42, 0.94)
            : clamp(rotationStarterShare, 0.50, 0.92);

          let currentRb: Player;
          let isBackupRbCarry = false;
          if (Math.random() < effectiveRb1Share) {
            currentRb = offSkill.rb1;
          } else {
            isBackupRbCarry = true;
            // Heavy Rotation / Wave mixes in RB3 too so 3-deep backfields see real carries!
            const rb3Chance = offRot.rb === 'Wave / Committee' ? 0.30 : offRot.rb === 'Heavy Rotation' ? 0.18 : 0.06;
            currentRb = teamRbs.length >= 3 && Math.random() < rb3Chance ? rb3 : offSkill.rb2;
          }
          scorerRusher = currentRb;
          involvedPlayers.rusher = currentRb.name;

          const activeRbFreshness = isBackupRbCarry ? 0.7 : rbFreshnessMod;
          const runEval = evaluateRunMatchup(offenseTeam, defenseTeam, currentRb, {
            personnel: snapPersonnel,
            alignment: offAlignment,
            defShell: activeDefShell,
            stopTheRunPriority: defGp.stopTheRunPriority,
            heavyBoxPowerActive: offRules.includes('sub_heavy_box_power'),
            schemeOffMod: offCoherence.offRunMod + offInstallBonus + offFocusRun + offRuleRunRiskMod + aiOffMod + activeRbFreshness,
            schemeDefMod: defCoherence.defRunMod + schemeInteraction.runDefenseMod + defInstallBonus + defRuleRunRiskMod + aiDefMod + (dlFreshnessMod * 0.65 + lbFreshnessMod * 0.35),
            fatiguePenaltyDef: defFatiguePenalty,
            useDlSubs,
            useLbSubs,
            useDbSubs,
          });

          playMatchupEdgeForUser = isUserDrive ? runEval.totalEdge : -runEval.totalEdge;
          if (playMatchupEdgeForUser >= 1.5) state.favorableMatchupSnaps++;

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

          yardsGained = Math.min(100 - yardLine, Math.max(-4, yardsGained));
          const tackler = selectRunTackler(defenseTeam, activeDefShell, yardsGained, activeDefSubs);

          const fumbleProb = clamp(
            0.012 + ((tackler.attributes.hitPower ?? 75) - (currentRb.attributes.carrying ?? 82)) * 0.0008,
            0.004,
            0.035
          );
          const isFumble = Math.random() < fumbleProb;

          applyStatDelta(playDeltas, currentRb, offenseTeam.id, { rushAttempts: 1, rushYards: yardsGained });
          if (isUserDrive && currentRb.id === userSkill.rb1.id) state.userRb1Carries++;

          applyStatDelta(playDeltas, tackler, defenseTeam.id, {
            tackles: 1,
            forcedFumbles: isFumble ? 1 : 0,
          });
          involvedPlayers.tackler = tackler.name;

          if (isFumble) {
            isTurnover = true;
            driveActive = false;
            driveResult = 'Fumble';
            description = `FUMBLE! ${tackler.name} (${tackler.attributes.hitPower} POW) jars the ball loose from ${currentRb.name}! ${defenseTeam.name} recovers!`;
          } else {
            const tag = counterTriggered
              ? `[SCHEME: ${counterTriggered}] `
              : useDlSubs && yardsGained <= 1
                ? `[FRESH DL SUB] `
                : runEval.totalEdge >= 5.0
                  ? `[TRENCH WIN +${runEval.totalEdge.toFixed(1)}] `
                  : runEval.totalEdge <= -5.0
                    ? `[FRONT STUFFED ${runEval.totalEdge.toFixed(1)}] `
                    : '';
            description = `${tag}${currentRb.name} (${formatHeight(currentRb.heightInches)}, ${currentRb.weightLbs} lbs) rushes for ${yardsGained} yd${yardsGained === 1 ? '' : 's'} vs ${activeDefShell} (tackled by ${tackler.name}).`;
          }
        }
      } else {
        // PASS PLAY: Step 1 -> Pass Protection vs Pass Rush
        const qb = offSkill.qb;
        involvedPlayers.passer = qb.name;

        const speedRushActive =
          defRules.includes('sub_nascar_pass_rush') &&
          down === 3 &&
          distance >= 6;

        // Real pass-protection & pass-rush risk trade-offs from active sub-package rules
        const offRulePassProRiskMod =
          (tempoShiftFatigueRisk ? -2.2 : 0) +
          (offRules.includes('sub_boundary_size_iso') ? -2.0 : 0) +
          (offRules.includes('sub_heavy_box_power') ? -1.2 : 0) +
          (offRules.includes('sub_rb_choice_mismatch') && down === 3 ? -3.2 : 0);
        const defRulePassRushRiskMod =
          defRules.includes('sub_qb_contain_spy') ? -1.6 : 0;

        const passPro = evaluatePassProtection(offenseTeam, defenseTeam, {
          alignment: offAlignment,
          personnel: snapPersonnel,
          blitzRate: defGp.defensiveBlitzRate,
          speedRushActive,
          playActionBonus: offGp.offensiveStyle === 'Play Action Heavy' && offAlignment !== 'Spread / Empty' ? 2.0 : 0,
          schemeOffMod: offCoherence.offPassProMod + offInstallBonus * 0.3 + offFocusPro + offRulePassProRiskMod + aiOffMod * 0.6,
          schemeDefMod: defCoherence.defPassRushMod + schemeInteraction.passRushMod + defInstallBonus * 0.6 + defFocusRush + defRulePassRushRiskMod + aiDefMod * 0.6 + dlFreshnessMod,
          fatiguePenaltyDef: defFatiguePenalty,
          useDlSubs,
        });

        const qbEscapeTrait = (qb.attributes.awareness * 0.55 + qb.attributes.agility * 0.45 - 80) * 0.0018;
        const sackChance = clamp(0.056 - Math.tanh(passPro.edge / 14) * 0.040 - qbEscapeTrait, 0.015, 0.135);
        const pressureChance = clamp(0.25 - Math.tanh(passPro.edge / 15) * 0.16, 0.07, 0.52);
        const isPressured = Math.random() < pressureChance;

        const defFront = getFrontSeven(defenseTeam);
        const spyLb = [...defFront.lbs].sort((a, b) => b.attributes.speed - a.attributes.speed)[0] || passPro.topRusher;
        const spyActive = defRules.includes('sub_qb_contain_spy');
        const nascarScrambleRiskBonus = speedRushActive ? 4.5 : 0;
        const canScramble =
          isPressured &&
          qb.attributes.speed >= 82 &&
          Math.random() < clamp((qb.attributes.speed - 78) * 0.025 + (schemeInteraction.scrambleBonusForQb + nascarScrambleRiskBonus) * 0.01, 0.04, 0.36);

        if (!canScramble && Math.random() < sackChance) {
          isSack = true;
          yardsGained = -Math.floor(4 + Math.random() * 5 + Math.max(0, -passPro.edge * 0.2));
          const sacker = selectPassRusherSacker(defenseTeam, defGp.defensiveBlitzRate, speedRushActive, activeDefSubs);
          applyStatDelta(playDeltas, sacker, defenseTeam.id, { sacks: 1, tackles: 1 });
          involvedPlayers.sacker = sacker.name;

          playMatchupEdgeForUser = isUserDrive ? passPro.edge : -passPro.edge;
          if (playMatchupEdgeForUser >= 1.5) state.favorableMatchupSnaps++;

          const rushTag = useDlSubs
            ? '[FRESH DL SUB] '
            : speedRushActive
              ? '[SPEED RUSH STUNT] '
              : counterTriggered
                ? `[SCHEME: ${counterTriggered}] `
                : `[TRENCH WIN ${Math.abs(passPro.edge).toFixed(1)}] `;
          description = `${rushTag}${sacker.name} (${sacker.attributes.passRush} PMV) collapses pass pro and sacks ${qb.name} for ${yardsGained} yds!`;
        } else if (canScramble) {
          playType = 'Run';
          scorerRusher = qb;
          involvedPlayers.rusher = qb.name;
          const qbRunScore =
            qb.attributes.speed * 0.45 +
            qb.attributes.agility * 0.35 +
            (qb.attributes.breakTackle ?? 70) * 0.20 +
            schemeInteraction.scrambleBonusForQb +
            nascarScrambleRiskBonus +
            getContactMassEdge(qb.weightLbs || 220, spyLb.weightLbs || 235) * 0.4;
          const spyScore =
            spyLb.attributes.speed * 0.40 +
            spyLb.attributes.agility * 0.25 +
            (spyLb.attributes.tackle ?? 78) * 0.25 +
            spyLb.attributes.awareness * 0.10 +
            (spyActive ? 6.5 : 0);

          const scrambleEdge = qbRunScore - spyScore;
          playMatchupEdgeForUser = isUserDrive ? scrambleEdge : -scrambleEdge;
          if (playMatchupEdgeForUser >= 1.5) state.favorableMatchupSnaps++;

          yardsGained = Math.min(100 - yardLine, Math.max(-2, Math.round(4.5 + scrambleEdge * 0.42 + (Math.random() * 6 - 2))));
          isExplosive = yardsGained >= 20;

          const scrambleTackler = yardsGained >= 6 ? selectRunTackler(defenseTeam, activeDefShell, yardsGained, activeDefSubs) : spyLb;
          applyStatDelta(playDeltas, qb, offenseTeam.id, { rushAttempts: 1, rushYards: yardsGained });
          applyStatDelta(playDeltas, scrambleTackler, defenseTeam.id, { tackles: 1 });
          involvedPlayers.tackler = scrambleTackler.name;

          const spyTag = spyActive && scrambleEdge < 0 ? '[QB SPY CONTAIN] ' : '[SCRAMBLE ESCAPE] ';
          description = `${spyTag}${qb.name} (${qb.attributes.speed} SPD) scrambles against ${spyLb.name} (${spyLb.attributes.speed} SPD) for ${yardsGained} yds (tackled by ${scrambleTackler.name})!`;
        } else {
          const pickedRec = selectReceiver(
            offGp,
            snapPersonnel,
            offSkill,
            isUserDrive,
            isRedZone,
            down,
            distance
          );
          let target = pickedRec.player;
          const receiverRole = pickedRec.role;
          const overTargetedPenalty = pickedRec.overTargetedPenalty;

          // Offensive WR/TE/RB Sub Rotation: rotate bench depth in for breather snaps so backups earn real targets & stats!
          let isBackupReceiverSnap = false;
          if (target.position === 'WR' && Math.random() < wrProf.backupSnapChance * 0.72) {
            const teamWrs = offenseTeam.roster.filter(p => p.position === 'WR').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
            const benchWrs = teamWrs.slice(3, 6);
            if (benchWrs.length > 0) {
              target = benchWrs[Math.floor(Math.random() * benchWrs.length)];
              isBackupReceiverSnap = true;
            }
          } else if (target.position === 'TE' && Math.random() < teProf.backupSnapChance * 0.8) {
            const teamTes = offenseTeam.roster.filter(p => p.position === 'TE').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
            const benchTes = teamTes.slice(1, 3);
            if (benchTes.length > 0) {
              target = benchTes[Math.floor(Math.random() * benchTes.length)];
              isBackupReceiverSnap = true;
            }
          } else if (target.position === 'RB' && Math.random() < rbProf.backupSnapChance) {
            const teamRbs = offenseTeam.roster.filter(p => p.position === 'RB').sort((a, b) => a.depthChartOrder - b.depthChartOrder);
            if (teamRbs[1]) {
              target = teamRbs[1];
              isBackupReceiverSnap = true;
            }
          }

          scorerReceiver = target;
          involvedPlayers.receiver = target.name;

          const { defender, coverageRole } = assignCoverageDefender(
            receiverRole,
            defenseTeam,
            activeDefShell,
            offAlignment,
            { lb: useLbSubs, db: useDbSubs }
          );

          const coverageShell: 'Man' | 'Zone' =
            defGp.defensivePrimaryCoverage === 'Cover 1 Man' || defGp.defensivePrimaryCoverage === 'Cover 0 All-Out'
              ? 'Man'
              : 'Zone';
          const isTwoHighZone =
            defGp.defensivePrimaryCoverage === 'Cover 2 Zone' ||
            defGp.defensivePrimaryCoverage === 'Cover 4 Quarters';

          const defSec = getSecondary(defenseTeam);
          const bracketActive =
            receiverRole === 'WR1' &&
            defRules.includes('sub_star_wr_bracket');

          const tempoMismatchCreated =
            tempoLockedDefense &&
            activeDefShell === 'Base (4-3/3-4)' &&
            (offAlignment === 'Spread / Empty' || receiverRole === 'WR3' || receiverRole === 'TE1' || receiverRole === 'TE2');

          // Real coverage & route-spacing trade-offs from active sub-package rules
          const offRulePassSepRiskMod =
            (offRules.includes('sub_heavy_box_power') ? -3.2 : 0) +
            (offRules.includes('sub_slot_motion_mismatch') && coverageShell === 'Zone' ? -2.2 : 0);
          const defRulePassCovRiskMod =
            (defRules.includes('sub_star_wr_bracket') && receiverRole !== 'WR1' ? -3.0 : 0) +
            (defRules.includes('sub_qb_contain_spy') ? -2.6 : 0);
          const ruleIntRiskMod =
            (offRules.includes('sub_boundary_size_iso') && isTwoHighZone ? 0.018 : 0) +
            (offRules.includes('sub_slot_motion_mismatch') && coverageShell === 'Zone' ? 0.012 : 0);

          const recFreshnessMod = isBackupReceiverSnap
            ? 0.6
            : target.position === 'WR'
              ? wrFreshnessMod
              : target.position === 'TE'
                ? teFreshnessMod
                : rbFreshnessMod;
          const covFreshnessMod = defender.position === 'LB' ? lbFreshnessMod : dbFreshnessMod;

          const recMatch = evaluateReceivingMatchup(target, defender, coverageShell, {
            isRedZone,
            boundarySizeIsoActive: offRules.includes('sub_boundary_size_iso') && (receiverRole === 'WR1' || receiverRole === 'TE1'),
            slotMotionActive: offRules.includes('sub_slot_motion_mismatch') && coverageShell === 'Man' && (receiverRole === 'WR2' || receiverRole === 'WR3' || receiverRole === 'WR4'),
            tempoShiftAdvantage: tempoMismatchCreated,
            bracketHelpDefender: bracketActive ? defSec.fs : undefined,
            schemeOffMod: clamp(offCoherence.offSeparationMod + offInstallBonus + offFocusPass + offRulePassSepRiskMod + aiOffMod + recFreshnessMod - overTargetedPenalty, -12, 9),
            schemeDefMod: clamp(defCoherence.defCoverageMod + schemeInteraction.passCoverageMod + defInstallBonus + defFocusCov + defRulePassCovRiskMod + aiDefMod + covFreshnessMod, -12, 10),
            fatiguePenaltyDef: defFatiguePenalty,
          });

          const dampPassEdge = Math.tanh(recMatch.totalEdge / 14) * 14;
          const pressurePenalty = isPressured ? clamp(5.0 - (qb.attributes.awareness - 78) * 0.22, 1.5, 6.5) : 0;
          const qbAccuracyMod = ((qb.attributes.throwAccuracy ?? 78) - 80 - pressurePenalty) * 0.006;
          const compChance = clamp(0.60 + dampPassEdge * 0.0135 + qbAccuracyMod, 0.34, 0.80);

          playMatchupEdgeForUser = isUserDrive ? recMatch.totalEdge : -recMatch.totalEdge;
          if (playMatchupEdgeForUser >= 1.5) state.favorableMatchupSnaps++;

          applyStatDelta(playDeltas, qb, offenseTeam.id, { passAttempts: 1 });
          applyStatDelta(playDeltas, target, offenseTeam.id, { targets: 1 });
          if (isUserDrive && target.id === userSkill.wr1.id) state.userWr1Targets++;

          const roll = Math.random();
          const isComp = roll < compChance;
          const intRisk = clamp(
            0.018 + Math.max(0, -recMatch.totalEdge) * 0.0038 + (isPressured ? 0.011 : 0) + (bracketActive ? 0.014 : 0) + ruleIntRiskMod + (overTargetedPenalty * 0.004) - ((qb.attributes.awareness - 80) * 0.0007),
            0.006,
            0.12
          );
          const isInt = !isComp && Math.random() < intRisk * 1.65;

          if (isInt) {
            isTurnover = true;
            yardsGained = 0;
            applyStatDelta(playDeltas, qb, offenseTeam.id, { interceptionsThrown: 1 });
            const picker = bracketActive && Math.random() < 0.5 ? defSec.fs : defender;
            applyStatDelta(playDeltas, picker, defenseTeam.id, { interceptions: 1 });
            involvedPlayers.interceptor = picker.name;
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

            const totalExplosiveChance = clamp(
              0.032 + yacEdge * 0.004 + recMatch.totalEdge * 0.004 + defCoherence.defExplosiveRiskMod * 0.6 + schemeInteraction.bigPlayVulnerability * 0.6,
              0.01,
              0.22
            );
            if (Math.random() < totalExplosiveChance) {
              yac += Math.floor(8 + Math.max(0, target.attributes.speed - defender.attributes.speed) * 0.6 + Math.random() * 12);
            }

            yardsGained = Math.min(100 - yardLine, Math.round(airDepth + yac));
            isExplosive = yardsGained >= 20;

            applyStatDelta(playDeltas, target, offenseTeam.id, { receptions: 1, recYards: yardsGained });
            applyStatDelta(playDeltas, qb, offenseTeam.id, { passCompletions: 1, passYards: yardsGained });
            if (!isUserDrive && target.id === oppSkill.wr1.id) state.opponentWr1Catches++;

            const passTackler = selectPassTackler(defender, defenseTeam, yardsGained, { lb: useLbSubs, db: useDbSubs });
            applyStatDelta(playDeltas, passTackler, defenseTeam.id, { tackles: 1 });
            involvedPlayers.tackler = passTackler.name;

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
        pointsScored = 7;

        if (playType === 'Run' && scorerRusher) {
          applyStatDelta(playDeltas, scorerRusher, offenseTeam.id, { rushTDs: 1 });
          description += ` TOUCHDOWN ${offenseTeam.name.toUpperCase()}!`;
        } else {
          applyStatDelta(playDeltas, offSkill.qb, offenseTeam.id, { passTDs: 1 });
          applyStatDelta(playDeltas, scorerReceiver || offSkill.wr1, offenseTeam.id, { recTDs: 1 });
          description += ` TOUCHDOWN ${offenseTeam.name.toUpperCase()}!`;
        }

        if (offenseTeam.id === homeTeam.id) {
          state.homeScore += 7;
          state.homeQuarterScores[currentQuarter - 1] += 7;
        } else {
          state.awayScore += 7;
          state.awayQuarterScores[currentQuarter - 1] += 7;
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

      if (isTurnover && driveResult === 'Punt') {
        driveActive = false;
        driveResult = 'Interception';
      }

      // Push the regular scrimmage play FIRST so 4th down doesn't clobber 3rd down description/stats!
      drivePlays.push({
        playId: `play_${state.driveCount}_${drivePlays.length + 1}`,
        quarter: currentQuarter,
        timeRemaining: timeStr,
        down: snapDown,
        distance: snapDistance,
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
        involvedPlayers,
        scoreChange: { homeScore: state.homeScore, awayScore: state.awayScore },
        statDeltas: playDeltas,
        possessionSecs: actualElapsed,
        pointsScored,
      });

      // 4th Down Decision (separate clean PlayEvent!)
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

        const fourthDeltas: PlayStatDelta[] = [];
        let fourthType: PlayEvent['playType'] = 'Punt';
        let fourthYards = 0;
        let fourthFirst = false;
        let fourthPts = 0;
        let fourthDesc = '';

        if (goForIt) {
          fourthType = 'Run';
          const fourthRunEval = evaluateRunMatchup(offenseTeam, defenseTeam, offSkill.rb1, {
            personnel: snapPersonnel,
            alignment: offAlignment,
            defShell: 'Base (4-3/3-4)',
            stopTheRunPriority: true,
            heavyBoxPowerActive: offRules.includes('sub_heavy_box_power'),
            schemeOffMod: offCoherence.offRunMod,
            schemeDefMod: defCoherence.defRunMod,
          });
          const convProb = clamp(0.54 + fourthRunEval.totalEdge * 0.02 - (distance - 1) * 0.07, 0.22, 0.82);
          if (Math.random() < convProb) {
            fourthYards = Math.min(99 - yardLine, distance + Math.floor(Math.random() * 2) + 1);
            yardLine = Math.min(99, yardLine + fourthYards);
            driveYards += fourthYards;
            down = 1;
            distance = Math.min(10, 100 - yardLine);
            fourthFirst = true;
            applyStatDelta(fourthDeltas, offSkill.rb1, offenseTeam.id, { rushAttempts: 1, rushYards: fourthYards });
            fourthDesc = `[4th DOWN CONVERSION] ${offSkill.rb1.name} powers ahead for +${fourthYards} yds to move the chains!`;
          } else {
            driveActive = false;
            driveResult = 'Turnover on Downs';
            applyStatDelta(fourthDeltas, offSkill.rb1, offenseTeam.id, { rushAttempts: 1, rushYards: 0 });
            applyStatDelta(fourthDeltas, fourthRunEval.keyDefender, defenseTeam.id, { tackles: 1 });
            fourthDesc = `[4th DOWN STOP] ${fourthRunEval.keyDefender.name} & ${defenseTeam.name}'s front stuff ${offSkill.rb1.name} on 4th down! Turnover on downs!`;
          }
        } else if (canFg) {
          fourthType = 'FieldGoal';
          driveActive = false;
          const distPenalty = Math.max(0, fgDist - 32) * 0.012;
          const accBonus = (kickAcc - 80) * 0.008;
          const fgProb = clamp(0.94 - distPenalty + accBonus, 0.35, 0.99);

          if (Math.random() < fgProb) {
            applyStatDelta(fourthDeltas, k, offenseTeam.id, { fgAtt: 1, fgMade: 1 });
            driveResult = 'Field Goal';
            fourthPts = 3;
            if (offenseTeam.id === homeTeam.id) {
              state.homeScore += 3;
              state.homeQuarterScores[currentQuarter - 1] += 3;
            } else {
              state.awayScore += 3;
              state.awayQuarterScores[currentQuarter - 1] += 3;
            }
            fourthDesc = `FIELD GOAL GOOD! ${k.name} drills the ${fgDist}-yard field goal!`;
          } else {
            applyStatDelta(fourthDeltas, k, offenseTeam.id, { fgAtt: 1 });
            driveResult = 'Turnover on Downs';
            fourthDesc = `FIELD GOAL MISSED! ${k.name}'s ${fgDist}-yard attempt sails wide.`;
          }
        } else {
          fourthType = 'Punt';
          driveActive = false;
          driveResult = 'Punt';
          fourthDesc = `${offenseTeam.name} punts the ball away on 4th & ${distance}.`;
        }

        drivePlays.push({
          playId: `play_${state.driveCount}_${drivePlays.length + 1}`,
          quarter: currentQuarter,
          timeRemaining: timeStr,
          down: 4,
          distance,
          yardLine,
          possessionTeamId: offenseTeam.id,
          playType: fourthType,
          description: fourthDesc,
          yardsGained: fourthYards,
          isFirstDown: fourthFirst,
          isTouchdown: false,
          isTurnover: false,
          isSack: false,
          isExplosivePlay: false,
          involvedPlayers: {},
          scoreChange: { homeScore: state.homeScore, awayScore: state.awayScore },
          statDeltas: fourthDeltas,
          possessionSecs: 0,
          pointsScored: fourthPts,
        });
      }
    }

    const driveEndTime = `${Math.floor(secondsRemainingInQuarter / 60)}:${(secondsRemainingInQuarter % 60).toString().padStart(2, '0')}`;
    const driveMins = Math.floor(driveSeconds / 60);
    const driveRemSecs = driveSeconds % 60;
    state.drives.push({
      driveNumber: state.driveCount,
      possessionTeamId: offenseTeam.id,
      startQuarter: startQ,
      startTime: driveStartTime,
      startYardLine: 25,
      endQuarter: Math.min(endQuarter, currentQuarter),
      endTime: driveEndTime,
      endYardLine: yardLine,
      playCount: drivePlays.length,
      yardsGained: driveYards,
      timeOfPossession: `${driveMins}:${driveRemSecs.toString().padStart(2, '0')}`,
      result: driveResult,
      plays: drivePlays,
    });

    if (currentQuarter > endQuarter || state.driveCount >= maxDriveLimit) break;
    state.currentPossessionTeamId = offenseTeam.id === homeTeam.id ? awayTeam.id : homeTeam.id;
  }
}

/**
 * Simulates Q1 and Q2 and pauses cleanly at Halftime so the Head Coach
 * can inspect the live halftime box score and apply 1 Offensive + 1 Defensive adjustment.
 */
export function simulateFirstHalf(
  userTeam: Team,
  opponentTeam: Team,
  gameplan: Gameplan,
  coach: CoachProfile,
  isUserHome: boolean = true
): HalftimeState {
  const homeTeam = isUserHome ? userTeam : opponentTeam;
  const awayTeam = isUserHome ? opponentTeam : userTeam;
  const difficulty = coach.difficulty || 'Medium';
  const oppGameplan = generateOpponentGameplan(opponentTeam, userTeam, gameplan, difficulty);
  const openingPossessionTeamId = isUserHome ? awayTeam.id : homeTeam.id;

  const state: InternalSimState = {
    userTeam,
    opponentTeam,
    oppGameplan,
    coach,
    isUserHome,
    homeTeam,
    awayTeam,
    openingPossessionTeamId,
    currentPossessionTeamId: openingPossessionTeamId,
    homeScore: 0,
    awayScore: 0,
    homeQuarterScores: [0, 0, 0, 0],
    awayQuarterScores: [0, 0, 0, 0],
    homePossessionSecs: 0,
    awayPossessionSecs: 0,
    driveCount: 0,
    drives: [],
    playerLogs: new Map(),
    counterExecutionsCount: 0,
    favorableMatchupSnaps: 0,
    totalUserSnaps: 0,
    userRb1Carries: 0,
    userGadgetCarries: 0,
    userWr1Targets: 0,
    opponentWr1Catches: 0,
  };

  runHalfSimulation(state, gameplan, 1, 2);

  const firstHalfBoxScore = buildBoxScoreFromState(state);
  const firstHalfPlays: PlayEvent[] = [];
  firstHalfBoxScore.drives.forEach(d => d.plays.forEach(p => firstHalfPlays.push(p)));

  return {
    userTeam,
    opponentTeam,
    firstHalfGameplan: gameplan,
    oppGameplan,
    coach,
    isUserHome,
    openingPossessionTeamId,
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    homeQuarterScores: [...state.homeQuarterScores],
    awayQuarterScores: [...state.awayQuarterScores],
    homePossessionSecs: state.homePossessionSecs,
    awayPossessionSecs: state.awayPossessionSecs,
    driveCount: state.driveCount,
    drives: state.drives.map(d => ({ ...d, plays: [...d.plays] })),
    playerLogs: Array.from(state.playerLogs.values()).map(l => ({ ...l, stats: { ...l.stats } })),
    counterExecutionsCount: state.counterExecutionsCount,
    favorableMatchupSnaps: state.favorableMatchupSnaps,
    totalUserSnaps: state.totalUserSnaps,
    userRb1Carries: state.userRb1Carries,
    userGadgetCarries: state.userGadgetCarries,
    userWr1Targets: state.userWr1Targets,
    opponentWr1Catches: state.opponentWr1Catches,
    firstHalfPlays,
    firstHalfBoxScore,
  };
}

/**
 * Applies the coach's 1 Offensive + 1 Defensive halftime adjustment and simulates Q3 & Q4
 * from the exact halftime state to produce the final SimResult.
 */
export function simulateSecondHalf(
  halftime: HalftimeState,
  adjustment?: HalftimeAdjustment | null
): SimResult {
  const { userTeam, opponentTeam, coach, isUserHome, oppGameplan } = halftime;
  const homeTeam = isUserHome ? userTeam : opponentTeam;
  const awayTeam = isUserHome ? opponentTeam : userTeam;

  const secondHalfGameplan = applyHalftimeAdjustment(
    halftime.firstHalfGameplan,
    userTeam,
    adjustment
  );

  // Team that kicked off Q1 receives the Q3 opening kickoff
  const q3ReceivingTeamId =
    halftime.openingPossessionTeamId === homeTeam.id ? awayTeam.id : homeTeam.id;

  const state: InternalSimState = {
    userTeam,
    opponentTeam,
    oppGameplan,
    coach,
    isUserHome,
    homeTeam,
    awayTeam,
    openingPossessionTeamId: halftime.openingPossessionTeamId,
    currentPossessionTeamId: q3ReceivingTeamId,
    homeScore: halftime.homeScore,
    awayScore: halftime.awayScore,
    homeQuarterScores: [...halftime.homeQuarterScores],
    awayQuarterScores: [...halftime.awayQuarterScores],
    homePossessionSecs: halftime.homePossessionSecs,
    awayPossessionSecs: halftime.awayPossessionSecs,
    driveCount: halftime.driveCount,
    drives: halftime.drives.map(d => ({ ...d, plays: [...d.plays] })),
    playerLogs: clonePlayerLogs(halftime.playerLogs),
    counterExecutionsCount: halftime.counterExecutionsCount,
    favorableMatchupSnaps: halftime.favorableMatchupSnaps,
    totalUserSnaps: halftime.totalUserSnaps,
    userRb1Carries: halftime.userRb1Carries,
    userGadgetCarries: halftime.userGadgetCarries,
    userWr1Targets: halftime.userWr1Targets,
    opponentWr1Catches: halftime.opponentWr1Catches,
  };

  runHalfSimulation(state, secondHalfGameplan, 3, 4);

  const boxScore = buildBoxScoreFromState(state);
  const userCoherence = evaluateSchemeCoherence(secondHalfGameplan, userTeam);
  const userSkill = getSkillPlayers(userTeam);
  const oppSkill = getSkillPlayers(opponentTeam);

  const rb1TargetCarries =
    secondHalfGameplan.skillTouches?.find(t => t.playerId === userSkill.rb1.id)?.targetCarries ?? 18;
  const gadgetPlan = secondHalfGameplan.gadgetRusher;
  const gadgetTargetCarries = gadgetPlan && gadgetPlan.targetCarries > 0 ? gadgetPlan.targetCarries : 0;
  const gadgetPlayer = gadgetPlan
    ? userTeam.roster.find(p => p.id === gadgetPlan.playerId) || null
    : null;

  const matchupWinRate =
    state.totalUserSnaps > 0
      ? Math.round((state.favorableMatchupSnaps / state.totalUserSnaps) * 100)
      : 50;
  const userWon =
    (isUserHome && state.homeScore > state.awayScore) ||
    (!isUserHome && state.awayScore > state.homeScore);
  const conflictCount = userCoherence.diagnostics.filter(d => d.severity === 'conflict').length;
  const baseXp = 120;
  const resultBonus = userWon ? 150 : 40;
  const gameplanCounterBonus = Math.min(85, state.counterExecutionsCount * 15) + (matchupWinRate >= 55 ? 45 : 15);
  const touchesFulfillmentBonus = Math.abs(state.userRb1Carries - rb1TargetCarries) <= 5 ? 35 : 10;
  const defensiveLockdownBonus = state.opponentWr1Catches <= 5 ? 35 : 10;

  const rawXpEarned =
    baseXp + resultBonus + gameplanCounterBonus + touchesFulfillmentBonus + defensiveLockdownBonus;
  const totalXpEarned = coach.skills['lead_t5'] ? Math.round(rawXpEarned * 1.5) : rawXpEarned;

  const oldXp = coach.xp;
  let newXp = oldXp + totalXpEarned;
  const oldLevel = coach.level;
  let newLevel = oldLevel;
  let skillPointsAwarded = 0;
  let xpReq = coach.xpToNextLevel;

  while (newXp >= xpReq) {
    newXp -= xpReq;
    newLevel++;
    skillPointsAwarded += 1;
    xpReq = Math.floor(xpReq * 1.28);
  }

  const hasOffAdj = adjustment && adjustment.offense.category !== 'none';
  const hasDefAdj = adjustment && adjustment.defense.category !== 'none';
  const halftimeNote =
    hasOffAdj || hasDefAdj
      ? `Halftime Adjustments Applied: Offense → ${hasOffAdj ? adjustment!.offense.label : 'No Change'} | Defense → ${hasDefAdj ? adjustment!.defense.label : 'No Change'}.`
      : null;

  const gameplanNotes: string[] = [
    `Game Result: ${userWon ? 'VICTORY' : 'DEFEAT'} — Created favorable attribute matchups on ${matchupWinRate}% of snaps (${state.favorableMatchupSnaps}/${state.totalUserSnaps}).`,
    `Opponent Gameplan: ${opponentTeam.name} ran ${oppGameplan.offensiveStyle} (${oppGameplan.personnelPackage.split(' ')[0]} Pers.) on offense and ${oppGameplan.defensivePrimaryCoverage} (${oppGameplan.defensiveBlitzRate}) on defense.`,
    ...(halftimeNote ? [halftimeNote] : []),
    conflictCount > 0
      ? `⚠️ Scheme Conflicts Hurt Execution: ${userCoherence.diagnostics.filter(d => d.severity === 'conflict').map(d => d.title).join(' | ')}`
      : `Clean Scheme Coherence: Zero conflicting alignments or blitz/coverage breakdowns.`,
    `Touch Distribution: ${userSkill.rb1.name} logged ${state.userRb1Carries} carries (target: ${rb1TargetCarries}); ${userSkill.wr1.name} drew ${state.userWr1Targets} targets.${
      gadgetPlayer && gadgetTargetCarries > 0
        ? ` Gadget Rusher ${gadgetPlayer.name} (${gadgetPlan?.usageStyle}) logged ${state.userGadgetCarries} carries (target: ${gadgetTargetCarries}).`
        : ''
    }`,
    state.opponentWr1Catches <= 5
      ? `Defensive Coverage Win: Held ${oppSkill.wr1.name} to ${state.opponentWr1Catches} receptions.`
      : `Coverage Alert: ${oppSkill.wr1.name} caught ${state.opponentWr1Catches} passes — review Opponent Threat Mitigation before next week.`,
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
      gameplanMasteryBadges:
        coach.stats.gameplanMasteryBadges + (matchupWinRate >= 55 && conflictCount === 0 ? 1 : 0),
    },
  };

  const userProg = applyWeeklyPlayerProgression(
    userTeam,
    boxScore,
    isUserHome,
    userWon,
    secondHalfGameplan,
    coach,
    false,
    secondHalfGameplan.week
  );

  const oppProg = applyWeeklyPlayerProgression(
    opponentTeam,
    boxScore,
    !isUserHome,
    !userWon,
    oppGameplan,
    undefined,
    true,
    secondHalfGameplan.week
  );

  const updatedUserTeam: Team = {
    ...userProg.updatedTeam,
    record: {
      ...userTeam.record,
      wins: userTeam.record.wins + (userWon ? 1 : 0),
      losses: userTeam.record.losses + (userWon ? 0 : 1),
      pointsFor: userTeam.record.pointsFor + (isUserHome ? state.homeScore : state.awayScore),
      pointsAgainst: userTeam.record.pointsAgainst + (isUserHome ? state.awayScore : state.homeScore),
      streak: userWon ? 'W1' : 'L1',
    },
  };

  const updatedOpponentTeam: Team = {
    ...oppProg.updatedTeam,
    record: {
      ...opponentTeam.record,
      wins: opponentTeam.record.wins + (userWon ? 0 : 1),
      losses: opponentTeam.record.losses + (userWon ? 1 : 0),
      pointsFor: opponentTeam.record.pointsFor + (isUserHome ? state.awayScore : state.homeScore),
      pointsAgainst: opponentTeam.record.pointsAgainst + (isUserHome ? state.homeScore : state.awayScore),
      streak: userWon ? 'L1' : 'W1',
    },
  };

  return {
    boxScore,
    xpDebrief,
    playerXpUpdates: userProg.playerXpUpdates,
    updatedCoach,
    updatedUserTeam,
    updatedOpponentTeam,
    halftimeAdjustment: adjustment || null,
  };
}

/**
 * Full 4-quarter convenience wrapper (runs Q1–Q2 then Q3–Q4 with no halftime changes).
 */
export function simulateGame(
  userTeam: Team,
  opponentTeam: Team,
  gameplan: Gameplan,
  coach: CoachProfile,
  isUserHome: boolean = true
): SimResult {
  const half = simulateFirstHalf(userTeam, opponentTeam, gameplan, coach, isUserHome);
  return simulateSecondHalf(half, null);
}

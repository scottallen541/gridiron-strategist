import { Team, Conference, Division, formatRecord, getWinPct } from '../types/team';
import { DevTrait, Player, PlayerAttributes, Position } from '../types/player';
import { ScheduledGame } from '../types/game';
import { Gameplan } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import { LeagueNewsItem } from '../types/league';
import { simulateGame, SimResult } from './simulationEngine';
import { simulateLeagueWeek, createNewsItem } from './seasonEngine';
import {
  calculateXpToNextUpgrade,
  computeRawOverallFromAttributes,
  ensurePlayerProgression,
  promoteDevTrait,
} from './progressionEngine';

export type SeasonPhase = 'regular' | 'playoffs' | 'season_recap' | 'offseason';

export type MultiWeekSimMode = 'advance_4' | 'midseason' | 'playoffs' | 'season_end';

export interface BatchSimWeekSummary {
  week: number;
  opponentId: string;
  opponentName: string;
  opponentAbbr: string;
  userScore: number;
  oppScore: number;
  outcome: 'W' | 'L' | 'T';
  wentToOt: boolean;
  coachXpEarned: number;
}

export interface BatchSimSummary {
  mode: MultiWeekSimMode;
  fromWeek: number;
  toWeek: number;
  weeksSimulated: number;
  wins: number;
  losses: number;
  ties: number;
  totalCoachXp: number;
  coachLevelsGained: number;
  games: BatchSimWeekSummary[];
}

export type PlayoffRoundName = 'Wild Card' | 'Divisional' | 'Conference Championship' | 'Super Bowl';

export interface PlayoffMatchup {
  id: string;
  round: PlayoffRoundName;
  conference: Conference | 'NFL';
  homeTeamId: string;
  awayTeamId: string;
  homeSeed: number;
  awaySeed: number;
  isCompleted: boolean;
  homeScore?: number;
  awayScore?: number;
  winnerId?: string;
  wentToOt?: boolean;
}

export interface PlayoffBracket {
  seasonYear: number;
  afcSeeds: string[]; // 7 team IDs (#1 to #7)
  nfcSeeds: string[]; // 7 team IDs (#1 to #7)
  currentRound: PlayoffRoundName | 'Complete';
  matchups: PlayoffMatchup[];
  championTeamId?: string;
  runnerUpTeamId?: string;
  userQualified: boolean;
  userSeed?: number;
  userEliminatedRound?: PlayoffRoundName | null;
}

export interface SeasonAwardWinner {
  awardId: 'mvp' | 'opoy' | 'dpoy' | 'oroy' | 'droy' | 'coty';
  awardTitle: string;
  winnerName: string;
  position: string;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  statLine: string;
  isUserTeam: boolean;
}

export interface ProBowlSelection {
  playerId: string;
  playerName: string;
  position: Position;
  posGroup: 'QB' | 'RB' | 'WR' | 'TE' | 'OL' | 'EDGE' | 'DT' | 'LB' | 'CB' | 'S' | 'K';
  overall: number;
  age: number;
  conference: Conference;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  statLine: string;
  score: number;
  isUserTeam: boolean;
}

export interface StatLeaderEntry {
  playerId: string;
  playerName: string;
  position: Position;
  teamId: string;
  teamAbbr: string;
  primaryValue: number;
  primaryLabel: string;
  secondaryLine: string;
  isUserTeam: boolean;
}

export interface SeasonDevelopmentAward {
  playerId: string;
  playerName: string;
  position: Position;
  age: number;
  overallBefore: number;
  projectedOverallAfter: number;
  devTraitBefore: DevTrait;
  devTraitAfter: DevTrait;
  tier: 'award' | 'pro_bowl' | 'breakout' | 'emerging';
  headline: string;
  statSummary: string;
  bonusUpgradePoints: number;
  bonusXp: number;
  attrBoosts: { attr: keyof PlayerAttributes; label: string; delta: number }[];
}

export interface SeasonRecapData {
  seasonYear: number;
  userTeamId: string;
  userRecordFormatted: string;
  divisionName: string;
  divisionRank: number;
  conferenceSeed: number | null;
  playoffFinish: string;
  championTeamId: string;
  championTeamName: string;
  runnerUpTeamId: string;
  runnerUpTeamName: string;
  superBowlScore: string;
  offenseRank: number;
  defenseRank: number;
  pointsFor: number;
  pointsAgainst: number;
  awards: SeasonAwardWinner[];
  proBowlers: ProBowlSelection[];
  statLeaders: {
    passing: StatLeaderEntry[];
    rushing: StatLeaderEntry[];
    receiving: StatLeaderEntry[];
    sacks: StatLeaderEntry[];
    interceptions: StatLeaderEntry[];
    tackles: StatLeaderEntry[];
  };
  developmentMoments: SeasonDevelopmentAward[];
  developmentClaimed: boolean;
  bonusCoachXp: number;
  playoffBracket: PlayoffBracket;
}

const DIVISIONS: Division[] = ['East', 'North', 'South', 'West'];

export function compareStandings(a: Team, b: Team): number {
  const pctDiff = getWinPct(b.record) - getWinPct(a.record);
  if (Math.abs(pctDiff) > 0.0001) return pctDiff;
  if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
  return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
}

export function getConferencePlayoffSeeds(teams: Team[], conf: Conference): Team[] {
  const divWinners = DIVISIONS
    .map(div =>
      teams
        .filter(t => t.conference === conf && t.division === div)
        .sort(compareStandings)[0]
    )
    .filter(Boolean)
    .sort(compareStandings);

  const winnerIds = new Set(divWinners.map(t => t.id));
  const wildCards = teams
    .filter(t => t.conference === conf && !winnerIds.has(t.id))
    .sort(compareStandings)
    .slice(0, 3);

  return [...divWinners, ...wildCards];
}

/**
 * Builds the 14-team NFL Playoff Bracket with Wild Card matchups ready.
 */
export function buildPlayoffBracket(
  teams: Team[],
  seasonYear: number,
  userTeamId: string
): PlayoffBracket {
  const afc = getConferencePlayoffSeeds(teams, 'AFC');
  const nfc = getConferencePlayoffSeeds(teams, 'NFC');
  const afcIds = afc.map(t => t.id);
  const nfcIds = nfc.map(t => t.id);

  const userAfcIdx = afcIds.indexOf(userTeamId);
  const userNfcIdx = nfcIds.indexOf(userTeamId);
  const userQualified = userAfcIdx >= 0 || userNfcIdx >= 0;
  const userSeed = userAfcIdx >= 0 ? userAfcIdx + 1 : userNfcIdx >= 0 ? userNfcIdx + 1 : undefined;

  const makeWc = (conf: Conference, seeds: string[]): PlayoffMatchup[] => [
    {
      id: `po_${seasonYear}_${conf}_wc_1`,
      round: 'Wild Card',
      conference: conf,
      homeTeamId: seeds[1],
      awayTeamId: seeds[6],
      homeSeed: 2,
      awaySeed: 7,
      isCompleted: false,
    },
    {
      id: `po_${seasonYear}_${conf}_wc_2`,
      round: 'Wild Card',
      conference: conf,
      homeTeamId: seeds[2],
      awayTeamId: seeds[5],
      homeSeed: 3,
      awaySeed: 6,
      isCompleted: false,
    },
    {
      id: `po_${seasonYear}_${conf}_wc_3`,
      round: 'Wild Card',
      conference: conf,
      homeTeamId: seeds[3],
      awayTeamId: seeds[4],
      homeSeed: 4,
      awaySeed: 5,
      isCompleted: false,
    },
  ];

  return {
    seasonYear,
    afcSeeds: afcIds,
    nfcSeeds: nfcIds,
    currentRound: 'Wild Card',
    matchups: [...makeWc('AFC', afcIds), ...makeWc('NFC', nfcIds)],
    userQualified,
    userSeed,
    userEliminatedRound: null,
  };
}

function resolveAiPlayoffGame(home: Team, away: Team, isNeutral: boolean = false): {
  homeScore: number;
  awayScore: number;
  winnerId: string;
  wentToOt: boolean;
} {
  const homeBonus = isNeutral ? 0 : 2.2;
  const ratingEdge = (home.overallRating - away.overallRating) * 0.52 + homeBonus;
  const rawHome = 23 + ratingEdge * 0.55 + (Math.random() + Math.random() - 1) * 14;
  const rawAway = 22 - ratingEdge * 0.45 + (Math.random() + Math.random() - 1) * 14;
  const snapScore = (v: number) => {
    const s = Math.max(6, Math.min(45, Math.round(v)));
    return s === 4 || s === 5 ? 6 : s;
  };
  let homeScore = snapScore(rawHome);
  let awayScore = snapScore(rawAway);
  let wentToOt = false;

  if (homeScore === awayScore) {
    wentToOt = true;
    const homeEdgeProb = Math.min(0.65, Math.max(0.35, 0.5 + (home.overallRating - away.overallRating) * 0.015));
    const otPts = Math.random() < 0.55 ? 6 : 3;
    if (Math.random() < homeEdgeProb) homeScore += otPts;
    else awayScore += otPts;
  }

  return {
    homeScore,
    awayScore,
    winnerId: homeScore > awayScore ? home.id : away.id,
    wentToOt,
  };
}

/**
 * Simulates one full playoff round (using full simulationEngine for the user's playoff game so
 * user gameplan/coaching skill matters in January, with sudden-death playoff tiebreaker so no playoff ties!).
 */
export function simulatePlayoffRound(
  bracket: PlayoffBracket,
  teams: Team[],
  userTeamId: string,
  coach: CoachProfile,
  gameplan: Gameplan
): {
  updatedBracket: PlayoffBracket;
  updatedCoach: CoachProfile;
  roundNews: LeagueNewsItem[];
} {
  if (bracket.currentRound === 'Complete') {
    return { updatedBracket: bracket, updatedCoach: coach, roundNews: [] };
  }

  const teamsMap = new Map(teams.map(t => [t.id, t]));
  const round = bracket.currentRound;
  let nextCoach = { ...coach, stats: { ...coach.stats } };
  let userEliminatedRound = bracket.userEliminatedRound || null;
  const roundNews: LeagueNewsItem[] = [];

  const updatedMatchups = bracket.matchups.map(m => {
    if (m.round !== round || m.isCompleted) return m;
    const home = teamsMap.get(m.homeTeamId);
    const away = teamsMap.get(m.awayTeamId);
    if (!home || !away) return m;

    const isUserInMatch = home.id === userTeamId || away.id === userTeamId;
    if (isUserInMatch) {
      const isUserHome = home.id === userTeamId;
      const userT = isUserHome ? home : away;
      const oppT = isUserHome ? away : home;
      const sim = simulateGame(userT, oppT, { ...gameplan, opponentTeamId: oppT.id }, nextCoach, isUserHome);

      let hs = sim.boxScore.homeScore;
      let as = sim.boxScore.awayScore;
      let wentToOt = sim.boxScore.homeQuarterScores.length > 4;

      // Playoff games cannot end in a tie — resolve sudden-death double OT if still tied
      if (hs === as) {
        wentToOt = true;
        const userEdge = 0.5 + (userT.overallRating - oppT.overallRating) * 0.012;
        const homeWinsOt = isUserHome ? Math.random() < userEdge : Math.random() >= userEdge;
        if (homeWinsOt) hs += 3;
        else as += 3;
      }

      const winnerId = hs > as ? home.id : away.id;
      const userWon = winnerId === userTeamId;

      nextCoach = {
        ...sim.updatedCoach,
        // Keep regular-season W/L clean while adding playoff XP, playoff wins & Super Bowl championship credit
        stats: {
          ...nextCoach.stats,
          gamesCoached: nextCoach.stats.gamesCoached + 1,
          playoffWins: (nextCoach.stats.playoffWins || 0) + (userWon ? 1 : 0),
          championships: (nextCoach.stats.championships || 0) + (round === 'Super Bowl' && userWon ? 1 : 0),
        },
      };

      if (!userWon) {
        userEliminatedRound = round;
      }

      const winner = winnerId === home.id ? home : away;
      const loser = winnerId === home.id ? away : home;
      roundNews.push(
        createNewsItem({
          week: 18,
          seasonYear: bracket.seasonYear,
          category: 'headline',
          badge: round.toUpperCase(),
          headline: `${winner.name} Defeat ${loser.name}, ${Math.max(hs, as)}–${Math.min(hs, as)}${wentToOt ? ' (OT)' : ''}`,
          summary: `In the ${bracket.seasonYear} ${round}, ${winner.name} advanced past ${loser.name} in a postseason clash.`,
          teamIds: [winner.id, loser.id],
        })
      );

      return {
        ...m,
        isCompleted: true,
        homeScore: hs,
        awayScore: as,
        winnerId,
        wentToOt,
      };
    }

    const res = resolveAiPlayoffGame(home, away, round === 'Super Bowl');
    if (round === 'Conference Championship' || round === 'Super Bowl') {
      const winner = res.winnerId === home.id ? home : away;
      const loser = res.winnerId === home.id ? away : home;
      roundNews.push(
        createNewsItem({
          week: 18,
          seasonYear: bracket.seasonYear,
          category: 'headline',
          badge: round.toUpperCase(),
          headline: `${winner.name} Top ${loser.name}, ${Math.max(res.homeScore, res.awayScore)}–${Math.min(res.homeScore, res.awayScore)}${res.wentToOt ? ' (OT)' : ''}`,
          summary: `${winner.name} captured the ${round} victory over ${loser.name}.`,
          teamIds: [winner.id, loser.id],
        })
      );
    }

    return {
      ...m,
      isCompleted: true,
      homeScore: res.homeScore,
      awayScore: res.awayScore,
      winnerId: res.winnerId,
      wentToOt: res.wentToOt,
    };
  });

  // Advance to the next round & seed next matchups
  let nextRound: PlayoffBracket['currentRound'] = 'Complete';
  let extraMatchups: PlayoffMatchup[] = [];
  let championTeamId = bracket.championTeamId;
  let runnerUpTeamId = bracket.runnerUpTeamId;

  const getSeed = (conf: Conference, tid: string) => {
    const arr = conf === 'AFC' ? bracket.afcSeeds : bracket.nfcSeeds;
    return arr.indexOf(tid) + 1;
  };

  if (round === 'Wild Card') {
    nextRound = 'Divisional';
    for (const conf of ['AFC', 'NFC'] as Conference[]) {
      const seeds = conf === 'AFC' ? bracket.afcSeeds : bracket.nfcSeeds;
      const wcWinners = updatedMatchups
        .filter(m => m.round === 'Wild Card' && m.conference === conf && m.winnerId)
        .map(m => ({ id: m.winnerId!, seed: getSeed(conf, m.winnerId!) }))
        .sort((a, b) => a.seed - b.seed); // lowest seed number = highest seed

      if (wcWinners.length === 3) {
        // #1 hosts lowest remaining seed (highest seed number)
        const lowest = wcWinners[2];
        const midHigh = wcWinners[0];
        const midLow = wcWinners[1];
        extraMatchups.push(
          {
            id: `po_${bracket.seasonYear}_${conf}_div_1`,
            round: 'Divisional',
            conference: conf,
            homeTeamId: seeds[0],
            awayTeamId: lowest.id,
            homeSeed: 1,
            awaySeed: lowest.seed,
            isCompleted: false,
          },
          {
            id: `po_${bracket.seasonYear}_${conf}_div_2`,
            round: 'Divisional',
            conference: conf,
            homeTeamId: midHigh.id,
            awayTeamId: midLow.id,
            homeSeed: midHigh.seed,
            awaySeed: midLow.seed,
            isCompleted: false,
          }
        );
      }
    }
  } else if (round === 'Divisional') {
    nextRound = 'Conference Championship';
    for (const conf of ['AFC', 'NFC'] as Conference[]) {
      const divWinners = updatedMatchups
        .filter(m => m.round === 'Divisional' && m.conference === conf && m.winnerId)
        .map(m => ({ id: m.winnerId!, seed: getSeed(conf, m.winnerId!) }))
        .sort((a, b) => a.seed - b.seed);

      if (divWinners.length === 2) {
        extraMatchups.push({
          id: `po_${bracket.seasonYear}_${conf}_cc`,
          round: 'Conference Championship',
          conference: conf,
          homeTeamId: divWinners[0].id,
          awayTeamId: divWinners[1].id,
          homeSeed: divWinners[0].seed,
          awaySeed: divWinners[1].seed,
          isCompleted: false,
        });
      }
    }
  } else if (round === 'Conference Championship') {
    nextRound = 'Super Bowl';
    const afcChamp = updatedMatchups.find(m => m.round === 'Conference Championship' && m.conference === 'AFC');
    const nfcChamp = updatedMatchups.find(m => m.round === 'Conference Championship' && m.conference === 'NFC');
    if (afcChamp?.winnerId && nfcChamp?.winnerId) {
      extraMatchups.push({
        id: `po_${bracket.seasonYear}_sb`,
        round: 'Super Bowl',
        conference: 'NFL',
        homeTeamId: afcChamp.winnerId,
        awayTeamId: nfcChamp.winnerId,
        homeSeed: getSeed('AFC', afcChamp.winnerId),
        awaySeed: getSeed('NFC', nfcChamp.winnerId),
        isCompleted: false,
      });
    }
  } else if (round === 'Super Bowl') {
    nextRound = 'Complete';
    const sb = updatedMatchups.find(m => m.round === 'Super Bowl');
    if (sb?.winnerId) {
      championTeamId = sb.winnerId;
      runnerUpTeamId = sb.winnerId === sb.homeTeamId ? sb.awayTeamId : sb.homeTeamId;
    }
  }

  return {
    updatedBracket: {
      ...bracket,
      currentRound: nextRound,
      matchups: [...updatedMatchups, ...extraMatchups],
      championTeamId,
      runnerUpTeamId,
      userEliminatedRound,
    },
    updatedCoach: nextCoach,
    roundNews,
  };
}

export function simulateFullPlayoffs(
  bracket: PlayoffBracket,
  teams: Team[],
  userTeamId: string,
  coach: CoachProfile,
  gameplan: Gameplan
): {
  updatedBracket: PlayoffBracket;
  updatedCoach: CoachProfile;
  allPlayoffNews: LeagueNewsItem[];
} {
  let curBracket = bracket;
  let curCoach = coach;
  const allPlayoffNews: LeagueNewsItem[] = [];

  for (let i = 0; i < 4; i++) {
    if (curBracket.currentRound === 'Complete') break;
    const step = simulatePlayoffRound(curBracket, teams, userTeamId, curCoach, gameplan);
    curBracket = step.updatedBracket;
    curCoach = step.updatedCoach;
    allPlayoffNews.push(...step.roundNews);
  }

  return { updatedBracket: curBracket, updatedCoach: curCoach, allPlayoffNews };
}

/**
 * Advances multiple weeks cleanly in a single deterministic batch:
 * - 'advance_4': up to 4 weeks (stopping cleanly if Week 18 completes)
 * - 'midseason': advances to Week 9 (only when currentWeek < 9)
 * - 'playoffs': finishes the regular season through Week 18 and generates the 14-team Playoff Bracket
 * - 'season_end': finishes regular season + full playoffs and builds the complete Season End Recap
 */
export function advanceMultipleWeeks(params: {
  mode: MultiWeekSimMode;
  currentWeek: number;
  seasonYear: number;
  allTeams: Team[];
  userTeamId: string;
  schedule: ScheduledGame[];
  coach: CoachProfile;
  gameplan: Gameplan;
  freeAgents: Player[];
  completedWeekResults: Record<string, SimResult>;
}): {
  updatedTeams: Team[];
  updatedSchedule: ScheduledGame[];
  updatedCoach: CoachProfile;
  updatedFreeAgents: Player[];
  updatedGameplan: Gameplan;
  newWeek: number;
  scoutingPointsEarned: number;
  newLeagueNews: LeagueNewsItem[];
  batchSummary: BatchSimSummary;
  nextPhase: SeasonPhase;
  playoffBracket: PlayoffBracket | null;
  seasonRecap: SeasonRecapData | null;
} {
  const { mode, seasonYear, userTeamId } = params;
  let curWeek = params.currentWeek;
  let teams = params.allTeams;
  let sched = params.schedule;
  let curCoach = params.coach;
  let curFAs = params.freeAgents;
  let curGp = params.gameplan;
  const startLevel = curCoach.level;
  const startWeek = curWeek;

  // Determine inclusive last regular-season week to simulate
  let lastWeekToSim: number;
  if (mode === 'advance_4') {
    lastWeekToSim = Math.min(18, curWeek + 3);
  } else if (mode === 'midseason') {
    lastWeekToSim = Math.min(8, Math.max(curWeek, 8));
  } else {
    // 'playoffs' or 'season_end'
    lastWeekToSim = 18;
  }

  const weekGames: BatchSimWeekSummary[] = [];
  const allNews: LeagueNewsItem[] = [];
  let totalCoachXp = 0;
  let scoutingPointsEarned = 0;

  while (curWeek <= lastWeekToSim && curWeek <= 18) {
    const weekKey = `${seasonYear}_W${curWeek}`;
    const userTeamNow = teams.find(t => t.id === userTeamId) || teams[0];
    const match = sched.find(
      g => g.week === curWeek && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId)
    );

    if (match && !match.isCompleted && !params.completedWeekResults[weekKey]) {
      const isUserHome = match.homeTeamId === userTeamId;
      const oppId = isUserHome ? match.awayTeamId : match.homeTeamId;
      const oppTeam = teams.find(t => t.id === oppId) || teams[1];

      const simResult = simulateGame(
        userTeamNow,
        oppTeam,
        { ...curGp, week: curWeek, opponentTeamId: oppId },
        curCoach,
        isUserHome
      );

      curCoach = simResult.updatedCoach;
      teams = teams.map(t => {
        if (t.id === simResult.updatedUserTeam.id) return simResult.updatedUserTeam;
        if (t.id === simResult.updatedOpponentTeam.id) return simResult.updatedOpponentTeam;
        return t;
      });
      sched = sched.map(g =>
        g.id === match.id ? { ...g, isCompleted: true, boxScore: simResult.boxScore } : g
      );

      const userScore = isUserHome ? simResult.boxScore.homeScore : simResult.boxScore.awayScore;
      const oppScore = isUserHome ? simResult.boxScore.awayScore : simResult.boxScore.homeScore;
      const outcome: 'W' | 'L' | 'T' = userScore > oppScore ? 'W' : userScore < oppScore ? 'L' : 'T';

      const weekCoachXp = simResult.xpDebrief?.totalXpEarned ?? 0;
      totalCoachXp += weekCoachXp;
      weekGames.push({
        week: curWeek,
        opponentId: oppTeam.id,
        opponentName: oppTeam.name,
        opponentAbbr: oppTeam.abbreviation,
        userScore,
        oppScore,
        outcome,
        wentToOt: simResult.boxScore.homeQuarterScores.length > 4,
        coachXpEarned: weekCoachXp,
      });
    } else if (match?.boxScore) {
      const isUserHome = match.homeTeamId === userTeamId;
      const oppId = isUserHome ? match.awayTeamId : match.homeTeamId;
      const oppTeam = teams.find(t => t.id === oppId) || teams[1];
      const userScore = isUserHome ? match.boxScore.homeScore : match.boxScore.awayScore;
      const oppScore = isUserHome ? match.boxScore.awayScore : match.boxScore.homeScore;
      const outcome: 'W' | 'L' | 'T' = userScore > oppScore ? 'W' : userScore < oppScore ? 'L' : 'T';
      weekGames.push({
        week: curWeek,
        opponentId: oppTeam.id,
        opponentName: oppTeam.name,
        opponentAbbr: oppTeam.abbreviation,
        userScore,
        oppScore,
        outcome,
        wentToOt: match.boxScore.homeQuarterScores.length > 4,
        coachXpEarned: 0,
      });
    }

    // Simulate the rest of the league for this week
    const aiRes = simulateLeagueWeek(
      curWeek,
      sched,
      teams,
      match?.id,
      curFAs,
      seasonYear,
      userTeamId
    );
    sched = aiRes.updatedGames;
    teams = aiRes.updatedTeams;
    curFAs = aiRes.updatedFreeAgents;
    allNews.push(...aiRes.weeklyNews);

    scoutingPointsEarned += curCoach.skills['lead_t1'] ? 55 : 40;
    curWeek++;
  }

  const regularSeasonComplete = curWeek > 18;
  const newWeek = regularSeasonComplete ? 18 : curWeek;

  // Point gameplan at the next opponent if still in regular season
  const nextMatch = !regularSeasonComplete
    ? sched.find(g => g.week === newWeek && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId))
    : undefined;
  const nextOppId = nextMatch
    ? nextMatch.homeTeamId === userTeamId
      ? nextMatch.awayTeamId
      : nextMatch.homeTeamId
    : curGp.opponentTeamId;

  const updatedGameplan: Gameplan = {
    ...curGp,
    teamId: userTeamId,
    week: newWeek,
    opponentTeamId: nextOppId,
    installedPlays: [],
    gameplanReadinessScore: 72,
  };

  let nextPhase: SeasonPhase = 'regular';
  let playoffBracket: PlayoffBracket | null = null;
  let seasonRecap: SeasonRecapData | null = null;

  if (regularSeasonComplete) {
    playoffBracket = buildPlayoffBracket(teams, seasonYear, userTeamId);

    if (mode === 'season_end') {
      const fullPo = simulateFullPlayoffs(playoffBracket, teams, userTeamId, curCoach, updatedGameplan);
      playoffBracket = fullPo.updatedBracket;
      curCoach = fullPo.updatedCoach;
      allNews.push(...fullPo.allPlayoffNews);
      seasonRecap = generateSeasonRecap(teams, userTeamId, seasonYear, playoffBracket, curCoach);
      nextPhase = 'season_recap';
    } else {
      nextPhase = 'playoffs';
    }
  }

  const batchSummary: BatchSimSummary = {
    mode,
    fromWeek: startWeek,
    toWeek: Math.min(18, lastWeekToSim),
    weeksSimulated: weekGames.length,
    wins: weekGames.filter(g => g.outcome === 'W').length,
    losses: weekGames.filter(g => g.outcome === 'L').length,
    ties: weekGames.filter(g => g.outcome === 'T').length,
    totalCoachXp,
    coachLevelsGained: Math.max(0, curCoach.level - startLevel),
    games: weekGames,
  };

  return {
    updatedTeams: teams,
    updatedSchedule: sched,
    updatedCoach: curCoach,
    updatedFreeAgents: curFAs,
    updatedGameplan,
    newWeek,
    scoutingPointsEarned,
    newLeagueNews: allNews,
    batchSummary,
    nextPhase,
    playoffBracket,
    seasonRecap,
  };
}

// =============================================================================
// PRO BOWL, AWARDS, STAT LEADERS & END-OF-SEASON EXTRA DEVELOPMENT MOMENT
// =============================================================================

function mapPosGroup(pos: Position): ProBowlSelection['posGroup'] {
  if (pos === 'OT' || pos === 'OG' || pos === 'C') return 'OL';
  if (pos === 'FS' || pos === 'SS') return 'S';
  if (pos === 'FB') return 'RB';
  if (pos === 'P') return 'K';
  return pos as ProBowlSelection['posGroup'];
}

function scorePlayerForProBowl(p: Player, teamWinPct: number): { score: number; statLine: string } {
  const s = p.stats;
  const winBonus = teamWinPct * 18;
  switch (p.position) {
    case 'QB': {
      const score = s.passYards * 0.045 + s.passTDs * 6.5 - s.interceptionsThrown * 4.5 + s.rushYards * 0.06 + s.rushTDs * 5 + winBonus;
      return {
        score,
        statLine: `${s.passYards.toLocaleString()} YDS · ${s.passTDs} TD · ${s.interceptionsThrown} INT${s.rushYards >= 250 ? ` · ${s.rushYards} RUSH` : ''}`,
      };
    }
    case 'RB': {
      const scrim = s.rushYards + s.recYards;
      const tds = s.rushTDs + s.recTDs;
      const score = scrim * 0.095 + tds * 7.5 + s.receptions * 0.45 + winBonus * 0.6;
      return {
        score,
        statLine: `${s.rushYards.toLocaleString()} RUSH · ${s.recYards} REC · ${tds} TD`,
      };
    }
    case 'FB': {
      const scrim = s.rushYards + s.recYards;
      const tds = s.rushTDs + s.recTDs;
      const blockGrade = ((p.attributes.runBlock ?? 65) + (p.attributes.passBlock ?? 62)) / 2;
      const score = blockGrade * 1.1 + scrim * 0.12 + tds * 9 + s.gamesPlayed * 1.1 + winBonus * 0.5;
      return {
        score,
        statLine: `RBK ${p.attributes.runBlock ?? 65} · ${s.rushYards} RUSH · ${s.recYards} REC${tds > 0 ? ` · ${tds} TD` : ''}`,
      };
    }
    case 'WR': {
      const score = s.recYards * 0.11 + s.recTDs * 8 + s.receptions * 0.75 + winBonus * 0.5;
      return {
        score,
        statLine: `${s.receptions} REC · ${s.recYards.toLocaleString()} YDS · ${s.recTDs} TD`,
      };
    }
    case 'TE': {
      const score = s.recYards * 0.13 + s.recTDs * 9 + s.receptions * 0.9 + (p.attributes.runBlock ?? 72) * 0.25 + winBonus * 0.5;
      return {
        score,
        statLine: `${s.receptions} REC · ${s.recYards.toLocaleString()} YDS · ${s.recTDs} TD`,
      };
    }
    case 'OT':
    case 'OG':
    case 'C': {
      const blockGrade = ((p.attributes.passBlock ?? p.overall) + (p.attributes.runBlock ?? p.overall)) / 2;
      const score = blockGrade * 1.4 + p.overall * 0.8 + s.gamesPlayed * 1.2 + winBonus;
      return {
        score,
        statLine: `${p.overall} OVR · PBK ${p.attributes.passBlock ?? p.overall} / RBK ${p.attributes.runBlock ?? p.overall} · ${s.gamesPlayed} GP`,
      };
    }
    case 'EDGE':
    case 'DT': {
      const score = s.sacks * 13.5 + s.tackles * 1.15 + s.forcedFumbles * 9 + p.overall * 0.35 + winBonus * 0.5;
      return {
        score,
        statLine: `${s.sacks.toFixed(1)} SCK · ${s.tackles} TKL · ${s.forcedFumbles} FF`,
      };
    }
    case 'LB': {
      const score = s.tackles * 1.35 + s.sacks * 10 + s.interceptions * 15 + s.forcedFumbles * 8 + winBonus * 0.5;
      return {
        score,
        statLine: `${s.tackles} TKL · ${s.sacks.toFixed(1)} SCK · ${s.interceptions} INT`,
      };
    }
    case 'CB':
    case 'FS':
    case 'SS': {
      const score = s.interceptions * 24 + s.tackles * 1.25 + s.sacks * 9 + s.forcedFumbles * 8 + p.overall * 0.4 + winBonus * 0.5;
      return {
        score,
        statLine: `${s.interceptions} INT · ${s.tackles} TKL${s.sacks > 0 ? ` · ${s.sacks.toFixed(1)} SCK` : ''}`,
      };
    }
    case 'K':
    case 'P': {
      const pct = s.fgAtt > 0 ? Math.round((s.fgMade / s.fgAtt) * 100) : 0;
      const score = s.fgMade * 4.2 + pct * 0.55 + p.overall * 0.3;
      return {
        score,
        statLine: `${s.fgMade}/${s.fgAtt} FG (${pct}%)`,
      };
    }
  }
}

const PRO_BOWL_QUOTAS: Record<ProBowlSelection['posGroup'], number> = {
  QB: 3,
  RB: 3,
  WR: 4,
  TE: 2,
  OL: 4,
  EDGE: 3,
  DT: 3,
  LB: 3,
  CB: 4,
  S: 3,
  K: 1,
};

const SIGNATURE_DEV_ATTRS: Record<Position, { attr: keyof PlayerAttributes; label: string }[]> = {
  QB: [
    { attr: 'throwAccuracy', label: 'Throw Accuracy' },
    { attr: 'awareness', label: 'Awareness' },
  ],
  RB: [
    { attr: 'breakTackle', label: 'Break Tackle' },
    { attr: 'carrying', label: 'Carrying' },
  ],
  FB: [
    { attr: 'runBlock', label: 'Run Block' },
    { attr: 'passBlock', label: 'Pass Block' },
  ],
  WR: [
    { attr: 'routeRunning', label: 'Route Running' },
    { attr: 'catching', label: 'Catching' },
  ],
  TE: [
    { attr: 'catching', label: 'Catching' },
    { attr: 'routeRunning', label: 'Route Running' },
  ],
  OT: [
    { attr: 'passBlock', label: 'Pass Block' },
    { attr: 'runBlock', label: 'Run Block' },
  ],
  OG: [
    { attr: 'runBlock', label: 'Run Block' },
    { attr: 'passBlock', label: 'Pass Block' },
  ],
  C: [
    { attr: 'passBlock', label: 'Pass Block' },
    { attr: 'awareness', label: 'Awareness' },
  ],
  EDGE: [
    { attr: 'passRush', label: 'Pass Rush' },
    { attr: 'blockShedding', label: 'Block Shed' },
  ],
  DT: [
    { attr: 'blockShedding', label: 'Block Shed' },
    { attr: 'passRush', label: 'Pass Rush' },
  ],
  LB: [
    { attr: 'tackle', label: 'Tackling' },
    { attr: 'zoneCoverage', label: 'Zone Coverage' },
  ],
  CB: [
    { attr: 'manCoverage', label: 'Man Coverage' },
    { attr: 'zoneCoverage', label: 'Zone Coverage' },
  ],
  FS: [
    { attr: 'zoneCoverage', label: 'Zone Coverage' },
    { attr: 'awareness', label: 'Awareness' },
  ],
  SS: [
    { attr: 'tackle', label: 'Tackling' },
    { attr: 'hitPower', label: 'Hit Power' },
  ],
  K: [
    { attr: 'kickAccuracy', label: 'Kick Accuracy' },
    { attr: 'awareness', label: 'Awareness' },
  ],
  P: [
    { attr: 'kickAccuracy', label: 'Kick Accuracy' },
    { attr: 'awareness', label: 'Awareness' },
  ],
};

function evaluateStatBreakout(p: Player): { triggered: boolean; headline: string; statSummary: string; elite: boolean } {
  const s = p.stats;
  switch (p.position) {
    case 'QB':
      if (s.passYards >= 4200 || s.passTDs >= 32) {
        return { triggered: true, elite: true, headline: 'Elite Franchise QB Campaign', statSummary: `${s.passYards.toLocaleString()} Pass Yds · ${s.passTDs} TD · ${s.interceptionsThrown} INT` };
      }
      if (s.passYards >= 3400 || s.passTDs >= 24 || s.rushYards >= 550) {
        return { triggered: true, elite: false, headline: 'Breakout Passing Production', statSummary: `${s.passYards.toLocaleString()} Pass Yds · ${s.passTDs} TD${s.rushYards >= 350 ? ` · ${s.rushYards} Rush` : ''}` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    case 'RB': {
      const scrim = s.rushYards + s.recYards;
      const tds = s.rushTDs + s.recTDs;
      if (scrim >= 1450 || s.rushYards >= 1150 || tds >= 12) {
        return { triggered: true, elite: true, headline: 'All-Pro Bellcow Season', statSummary: `${s.rushYards.toLocaleString()} Rush · ${s.recYards} Rec · ${tds} Total TD` };
      }
      if (scrim >= 950 || s.rushYards >= 750 || tds >= 7) {
        return { triggered: true, elite: false, headline: 'High-Impact Backfield Season', statSummary: `${s.rushYards.toLocaleString()} Rush · ${s.recYards} Rec · ${tds} TD` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    }
    case 'WR':
      if (s.recYards >= 1150 || s.recTDs >= 10 || s.receptions >= 90) {
        return { triggered: true, elite: true, headline: 'Dominant WR1 Production', statSummary: `${s.receptions} Rec · ${s.recYards.toLocaleString()} Yds · ${s.recTDs} TD` };
      }
      if (s.recYards >= 800 || s.recTDs >= 6 || s.receptions >= 62) {
        return { triggered: true, elite: false, headline: 'Receiving Breakout Season', statSummary: `${s.receptions} Rec · ${s.recYards.toLocaleString()} Yds · ${s.recTDs} TD` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    case 'TE':
      if (s.recYards >= 800 || s.recTDs >= 8 || s.receptions >= 70) {
        return { triggered: true, elite: true, headline: 'Elite Matchup TE Campaign', statSummary: `${s.receptions} Rec · ${s.recYards.toLocaleString()} Yds · ${s.recTDs} TD` };
      }
      if (s.recYards >= 520 || s.recTDs >= 5 || s.receptions >= 48) {
        return { triggered: true, elite: false, headline: 'Key Tight End Breakout', statSummary: `${s.receptions} Rec · ${s.recYards.toLocaleString()} Yds · ${s.recTDs} TD` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    case 'EDGE':
    case 'DT':
      if (s.sacks >= 11.5 || (p.position === 'DT' && s.sacks >= 7.5)) {
        return { triggered: true, elite: true, headline: 'Game-Wrecking Pass Rush Season', statSummary: `${s.sacks.toFixed(1)} Sacks · ${s.tackles} Tackles · ${s.forcedFumbles} FF` };
      }
      if (s.sacks >= 7 || (p.position === 'DT' && s.sacks >= 4.5)) {
        return { triggered: true, elite: false, headline: 'Disruptive Trenches Breakout', statSummary: `${s.sacks.toFixed(1)} Sacks · ${s.tackles} Tackles` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    case 'LB':
      if (s.tackles >= 115 || (s.tackles >= 85 && (s.sacks >= 5 || s.interceptions >= 3))) {
        return { triggered: true, elite: true, headline: 'All-Pro Defensive Captain Season', statSummary: `${s.tackles} Tackles · ${s.sacks.toFixed(1)} Sacks · ${s.interceptions} INT` };
      }
      if (s.tackles >= 85 || s.sacks >= 4.5 || s.interceptions >= 2) {
        return { triggered: true, elite: false, headline: 'High-Motor Linebacker Breakout', statSummary: `${s.tackles} Tackles · ${s.sacks.toFixed(1)} Sacks · ${s.interceptions} INT` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    case 'CB':
    case 'FS':
    case 'SS':
      if (s.interceptions >= 5 || (s.interceptions >= 3 && s.tackles >= 65)) {
        return { triggered: true, elite: true, headline: 'Ballhawk All-Pro Secondary Season', statSummary: `${s.interceptions} INT · ${s.tackles} Tackles` };
      }
      if (s.interceptions >= 3 || s.tackles >= 72) {
        return { triggered: true, elite: false, headline: 'Shutdown Coverage Breakout', statSummary: `${s.interceptions} INT · ${s.tackles} Tackles` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    case 'K':
    case 'P': {
      const pct = s.fgAtt > 0 ? (s.fgMade / s.fgAtt) * 100 : 0;
      if (s.fgMade >= 24 && pct >= 82) {
        return { triggered: true, elite: false, headline: 'Automatic Specialist Campaign', statSummary: `${s.fgMade}/${s.fgAtt} FG (${Math.round(pct)}%)` };
      }
      return { triggered: false, elite: false, headline: '', statSummary: '' };
    }
    default:
      return { triggered: false, elite: false, headline: '', statSummary: '' };
  }
}

export function generateSeasonRecap(
  teams: Team[],
  userTeamId: string,
  seasonYear: number,
  playoffBracket: PlayoffBracket,
  coach: CoachProfile
): SeasonRecapData {
  const teamsMap = new Map(teams.map(t => [t.id, t]));
  const userTeam = teamsMap.get(userTeamId) || teams[0];

  // Division finish & offense/defense points rank
  const divTeams = teams
    .filter(t => t.conference === userTeam.conference && t.division === userTeam.division)
    .sort(compareStandings);
  const divisionRank = Math.max(1, divTeams.findIndex(t => t.id === userTeamId) + 1);

  const offSorted = [...teams].sort((a, b) => b.record.pointsFor - a.record.pointsFor);
  const defSorted = [...teams].sort((a, b) => a.record.pointsAgainst - b.record.pointsAgainst);
  const offenseRank = Math.max(1, offSorted.findIndex(t => t.id === userTeamId) + 1);
  const defenseRank = Math.max(1, defSorted.findIndex(t => t.id === userTeamId) + 1);

  const sbMatch = playoffBracket.matchups.find(m => m.round === 'Super Bowl');
  const champTeam = teamsMap.get(playoffBracket.championTeamId || '') || teams[0];
  const runnerTeam = teamsMap.get(playoffBracket.runnerUpTeamId || '') || teams[1];
  const superBowlScore = sbMatch && sbMatch.homeScore !== undefined && sbMatch.awayScore !== undefined
    ? `${Math.max(sbMatch.homeScore, sbMatch.awayScore)}–${Math.min(sbMatch.homeScore, sbMatch.awayScore)}${sbMatch.wentToOt ? ' (OT)' : ''}`
    : '27–24';

  let playoffFinish = 'Missed Playoffs';
  if (playoffBracket.championTeamId === userTeamId) {
    playoffFinish = 'SUPER BOWL CHAMPIONS';
  } else if (playoffBracket.runnerUpTeamId === userTeamId) {
    playoffFinish = 'Super Bowl Finalist';
  } else if (playoffBracket.userQualified) {
    playoffFinish = playoffBracket.userEliminatedRound
      ? `Eliminated in ${playoffBracket.userEliminatedRound}`
      : 'Playoff Qualifier';
  }

  // Score every player across the league
  const allEntries: {
    player: Player;
    team: Team;
    winPct: number;
    score: number;
    statLine: string;
    posGroup: ProBowlSelection['posGroup'];
  }[] = [];

  for (const t of teams) {
    const wp = getWinPct(t.record);
    for (const p of t.roster) {
      const scored = scorePlayerForProBowl(p, wp);
      allEntries.push({
        player: p,
        team: t,
        winPct: wp,
        score: scored.score,
        statLine: scored.statLine,
        posGroup: mapPosGroup(p.position),
      });
    }
  }

  // 1) Pro Bowl Selections (33 AFC + 33 NFC)
  const proBowlers: ProBowlSelection[] = [];
  const proBowlPlayerIds = new Set<string>();
  const posGroups: ProBowlSelection['posGroup'][] = ['QB', 'RB', 'WR', 'TE', 'OL', 'EDGE', 'DT', 'LB', 'CB', 'S', 'K'];

  for (const conf of ['AFC', 'NFC'] as Conference[]) {
    for (const grp of posGroups) {
      const quota = PRO_BOWL_QUOTAS[grp];
      const picks = allEntries
        .filter(e => e.team.conference === conf && e.posGroup === grp)
        .sort((a, b) => b.score - a.score)
        .slice(0, quota);

      for (const pk of picks) {
        proBowlPlayerIds.add(pk.player.id);
        proBowlers.push({
          playerId: pk.player.id,
          playerName: pk.player.name,
          position: pk.player.position,
          posGroup: grp,
          overall: pk.player.overall,
          age: pk.player.age,
          conference: conf,
          teamId: pk.team.id,
          teamName: pk.team.name,
          teamAbbr: pk.team.abbreviation,
          statLine: pk.statLine,
          score: pk.score,
          isUserTeam: pk.team.id === userTeamId,
        });
      }
    }
  }

  // 2) Major Season Awards
  const mvpPick = [...allEntries]
    .filter(e => ['QB', 'RB', 'WR', 'EDGE'].includes(e.player.position))
    .sort((a, b) => (b.score + b.winPct * 38) - (a.score + a.winPct * 38))[0];

  const opoyPick = [...allEntries]
    .filter(e => ['QB', 'RB', 'WR', 'TE'].includes(e.player.position) && e.player.id !== mvpPick?.player.id)
    .sort((a, b) => b.score - a.score)[0] || mvpPick;

  const dpoyPick = [...allEntries]
    .filter(e => ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'].includes(e.player.position))
    .sort((a, b) => b.score - a.score)[0];

  const oroyPick = [...allEntries]
    .filter(e => ['QB', 'RB', 'WR', 'TE'].includes(e.player.position) && e.player.age <= 23)
    .sort((a, b) => b.score - a.score)[0];

  const droyPick = [...allEntries]
    .filter(e => ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'].includes(e.player.position) && e.player.age <= 23)
    .sort((a, b) => b.score - a.score)[0];

  const cotyTeam = [...teams].sort((a, b) => {
    const aScore = getWinPct(a.record) * 100 + (a.record.pointsFor - a.record.pointsAgainst) * 0.15 + (84 - a.overallRating) * 1.4;
    const bScore = getWinPct(b.record) * 100 + (b.record.pointsFor - b.record.pointsAgainst) * 0.15 + (84 - b.overallRating) * 1.4;
    return bScore - aScore;
  })[0];

  const awards: SeasonAwardWinner[] = [];
  const majorAwardPlayerIds = new Map<string, string>();

  const pushPlayerAward = (
    awardId: SeasonAwardWinner['awardId'],
    awardTitle: string,
    entry?: (typeof allEntries)[number]
  ) => {
    if (!entry) return;
    majorAwardPlayerIds.set(entry.player.id, awardTitle);
    awards.push({
      awardId,
      awardTitle,
      winnerName: entry.player.name,
      position: entry.player.position,
      teamId: entry.team.id,
      teamName: entry.team.name,
      teamAbbr: entry.team.abbreviation,
      statLine: entry.statLine,
      isUserTeam: entry.team.id === userTeamId,
    });
  };

  pushPlayerAward('mvp', 'Most Valuable Player (MVP)', mvpPick);
  pushPlayerAward('opoy', 'Offensive Player of the Year', opoyPick);
  pushPlayerAward('dpoy', 'Defensive Player of the Year', dpoyPick);
  pushPlayerAward('oroy', 'Breakout / Rookie of the Year (OFF)', oroyPick);
  pushPlayerAward('droy', 'Breakout / Rookie of the Year (DEF)', droyPick);

  if (cotyTeam) {
    const isUserCoty = cotyTeam.id === userTeamId;
    awards.push({
      awardId: 'coty',
      awardTitle: 'Coach of the Year',
      winnerName: isUserCoty ? coach.name : `${cotyTeam.name} Coaching Staff`,
      position: 'HC',
      teamId: cotyTeam.id,
      teamName: cotyTeam.name,
      teamAbbr: cotyTeam.abbreviation,
      statLine: `${formatRecord(cotyTeam.record)} · PF ${cotyTeam.record.pointsFor} / PA ${cotyTeam.record.pointsAgainst}`,
      isUserTeam: isUserCoty,
    });
  }

  // 3) League Stat Leaders (Top 5 per category)
  const makeLeaders = (
    filterFn: (e: (typeof allEntries)[number]) => boolean,
    sortFn: (a: (typeof allEntries)[number], b: (typeof allEntries)[number]) => number,
    mapFn: (e: (typeof allEntries)[number]) => { primaryValue: number; primaryLabel: string; secondaryLine: string }
  ): StatLeaderEntry[] =>
    allEntries
      .filter(filterFn)
      .sort(sortFn)
      .slice(0, 5)
      .map(e => ({
        playerId: e.player.id,
        playerName: e.player.name,
        position: e.player.position,
        teamId: e.team.id,
        teamAbbr: e.team.abbreviation,
        ...mapFn(e),
        isUserTeam: e.team.id === userTeamId,
      }));

  const statLeaders = {
    passing: makeLeaders(
      e => e.player.stats.passYards > 0,
      (a, b) => b.player.stats.passYards - a.player.stats.passYards,
      e => ({
        primaryValue: e.player.stats.passYards,
        primaryLabel: `${e.player.stats.passYards.toLocaleString()} YDS`,
        secondaryLine: `${e.player.stats.passTDs} TD · ${e.player.stats.interceptionsThrown} INT`,
      })
    ),
    rushing: makeLeaders(
      e => e.player.stats.rushYards > 0,
      (a, b) => b.player.stats.rushYards - a.player.stats.rushYards,
      e => ({
        primaryValue: e.player.stats.rushYards,
        primaryLabel: `${e.player.stats.rushYards.toLocaleString()} YDS`,
        secondaryLine: `${e.player.stats.rushAttempts} ATT · ${e.player.stats.rushTDs} TD`,
      })
    ),
    receiving: makeLeaders(
      e => e.player.stats.recYards > 0,
      (a, b) => b.player.stats.recYards - a.player.stats.recYards,
      e => ({
        primaryValue: e.player.stats.recYards,
        primaryLabel: `${e.player.stats.recYards.toLocaleString()} YDS`,
        secondaryLine: `${e.player.stats.receptions} REC · ${e.player.stats.recTDs} TD`,
      })
    ),
    sacks: makeLeaders(
      e => e.player.stats.sacks > 0,
      (a, b) => b.player.stats.sacks - a.player.stats.sacks,
      e => ({
        primaryValue: e.player.stats.sacks,
        primaryLabel: `${e.player.stats.sacks.toFixed(1)} SCK`,
        secondaryLine: `${e.player.stats.tackles} TKL · ${e.player.stats.forcedFumbles} FF`,
      })
    ),
    interceptions: makeLeaders(
      e => e.player.stats.interceptions > 0,
      (a, b) => b.player.stats.interceptions - a.player.stats.interceptions || b.player.stats.tackles - a.player.stats.tackles,
      e => ({
        primaryValue: e.player.stats.interceptions,
        primaryLabel: `${e.player.stats.interceptions} INT`,
        secondaryLine: `${e.player.stats.tackles} TKL`,
      })
    ),
    tackles: makeLeaders(
      e => e.player.stats.tackles > 0,
      (a, b) => b.player.stats.tackles - a.player.stats.tackles,
      e => ({
        primaryValue: e.player.stats.tackles,
        primaryLabel: `${e.player.stats.tackles} TKL`,
        secondaryLine: `${e.player.stats.sacks.toFixed(1)} SCK · ${e.player.stats.interceptions} INT`,
      })
    ),
  };

  // 4) Extra End-of-Season Development Moment for User's Roster (Based on Season Stats, Pro Bowl & Awards!)
  const developmentMoments: SeasonDevelopmentAward[] = [];
  const devCoachBonus = coach.skills['lead_t4'] ? 1.2 : 1.0;

  for (const rawP of userTeam.roster) {
    const p = ensurePlayerProgression(rawP);
    const devBefore: DevTrait = p.devTrait || 'Normal';
    const awardTitle = majorAwardPlayerIds.get(p.id);
    const isProBowler = proBowlPlayerIds.has(p.id);
    const breakout = evaluateStatBreakout(p);
    const sigAttrs = SIGNATURE_DEV_ATTRS[p.position] || [{ attr: 'awareness', label: 'Awareness' }];

    let tier: SeasonDevelopmentAward['tier'] | null = null;
    let headline = '';
    let statSummary = breakout.statSummary;
    let bonusUpgradePoints = 0;
    let bonusXp = 0;
    let shouldPromoteDev = false;
    let attrDelta = 0;

    if (awardTitle) {
      tier = 'award';
      headline = `${awardTitle} Winner`;
      statSummary = scorePlayerForProBowl(p, getWinPct(userTeam.record)).statLine;
      bonusUpgradePoints = 2;
      bonusXp = Math.round(1500 * devCoachBonus);
      shouldPromoteDev = true;
      attrDelta = 2;
    } else if (isProBowler) {
      tier = 'pro_bowl';
      headline = `${userTeam.conference} Pro Bowl Selection`;
      statSummary = scorePlayerForProBowl(p, getWinPct(userTeam.record)).statLine;
      bonusUpgradePoints = 2;
      bonusXp = Math.round(1000 * devCoachBonus);
      shouldPromoteDev = devBefore === 'Normal' || devBefore === 'Star' || p.age <= 27;
      attrDelta = 1;
    } else if (breakout.triggered) {
      tier = 'breakout';
      headline = breakout.headline;
      bonusUpgradePoints = breakout.elite ? 2 : 1;
      bonusXp = Math.round((breakout.elite ? 900 : 600) * devCoachBonus);
      shouldPromoteDev = breakout.elite || (p.age <= 25 && devBefore === 'Normal');
      attrDelta = 1;
    } else if (p.age <= 24 && p.stats.gamesPlayed >= 12 && p.depthChartOrder === 1) {
      // Young starter milestone
      const s = p.stats;
      const solidActivity =
        s.passYards >= 2200 ||
        s.rushYards + s.recYards >= 550 ||
        s.tackles >= 55 ||
        s.sacks >= 4 ||
        s.interceptions >= 2 ||
        ['OT', 'OG', 'C'].includes(p.position);
      if (solidActivity) {
        tier = 'emerging';
        headline = 'Young Core Season Growth';
        statSummary = scorePlayerForProBowl(p, getWinPct(userTeam.record)).statLine;
        bonusUpgradePoints = 1;
        bonusXp = Math.round(450 * devCoachBonus);
        shouldPromoteDev = false;
        attrDelta = 1;
      }
    }

    if (!tier) continue;

    const devAfter: DevTrait = shouldPromoteDev ? promoteDevTrait(devBefore) : devBefore;
    const attrBoosts: SeasonDevelopmentAward['attrBoosts'] = [];
    const projectedAttrs: PlayerAttributes = { ...p.attributes };

    const attrsToBoost = tier === 'emerging' ? sigAttrs.slice(0, 1) : sigAttrs.slice(0, 2);
    for (const item of attrsToBoost) {
      const curVal = projectedAttrs[item.attr] ?? 75;
      if (curVal < 99) {
        const applied = Math.min(attrDelta, 99 - curVal);
        projectedAttrs[item.attr] = curVal + applied;
        attrBoosts.push({ attr: item.attr, label: item.label, delta: applied });
      }
    }

    const rawBefore = computeRawOverallFromAttributes(p.position, p.attributes, p.overall);
    const rawAfter = computeRawOverallFromAttributes(p.position, projectedAttrs, p.overall);
    const projectedOverallAfter = Math.min(99, p.overall + Math.max(0, rawAfter - rawBefore));

    developmentMoments.push({
      playerId: p.id,
      playerName: p.name,
      position: p.position,
      age: p.age,
      overallBefore: p.overall,
      projectedOverallAfter,
      devTraitBefore: devBefore,
      devTraitAfter: devAfter,
      tier,
      headline,
      statSummary,
      bonusUpgradePoints,
      bonusXp,
      attrBoosts,
    });
  }

  // Sort development moments by prestige: award -> pro_bowl -> breakout -> emerging
  const tierRank = { award: 0, pro_bowl: 1, breakout: 2, emerging: 3 };
  developmentMoments.sort(
    (a, b) =>
      tierRank[a.tier] - tierRank[b.tier] ||
      b.bonusUpgradePoints - a.bonusUpgradePoints ||
      b.bonusXp - a.bonusXp
  );

  // Bonus Coach XP for season achievements
  const userProBowlerCount = proBowlers.filter(pb => pb.isUserTeam).length;
  const userAwardCount = awards.filter(a => a.isUserTeam).length;
  const bonusCoachXp =
    (playoffBracket.championTeamId === userTeamId ? 500 : playoffBracket.userQualified ? 225 : 75) +
    userProBowlerCount * 40 +
    userAwardCount * 120;

  return {
    seasonYear,
    userTeamId,
    userRecordFormatted: formatRecord(userTeam.record),
    divisionName: `${userTeam.conference} ${userTeam.division}`,
    divisionRank,
    conferenceSeed: playoffBracket.userSeed ?? null,
    playoffFinish,
    championTeamId: champTeam.id,
    championTeamName: champTeam.name,
    runnerUpTeamId: runnerTeam.id,
    runnerUpTeamName: runnerTeam.name,
    superBowlScore,
    offenseRank,
    defenseRank,
    pointsFor: userTeam.record.pointsFor,
    pointsAgainst: userTeam.record.pointsAgainst,
    awards,
    proBowlers,
    statLeaders,
    developmentMoments,
    developmentClaimed: false,
    bonusCoachXp,
    playoffBracket,
  };
}

/**
 * Applies the End-of-Season Extra Development Moment onto the user's roster & coach (idempotent via developmentClaimed).
 */
export function applySeasonDevelopmentMoment(
  userTeam: Team,
  coach: CoachProfile,
  recap: SeasonRecapData
): {
  updatedUserTeam: Team;
  updatedCoach: CoachProfile;
  updatedRecap: SeasonRecapData;
} {
  if (recap.developmentClaimed) {
    return { updatedUserTeam: userTeam, updatedCoach: coach, updatedRecap: recap };
  }

  const momentByPlayerId = new Map(recap.developmentMoments.map(m => [m.playerId, m]));

  const updatedRoster = userTeam.roster.map(rawP => {
    const m = momentByPlayerId.get(rawP.id);
    if (!m) return rawP;

    const p = ensurePlayerProgression(rawP);
    const attrs: PlayerAttributes = { ...p.attributes };
    for (const boost of m.attrBoosts) {
      const cur = attrs[boost.attr] ?? 75;
      attrs[boost.attr] = Math.min(99, cur + boost.delta);
    }

    const rawBefore = computeRawOverallFromAttributes(p.position, p.attributes, p.overall);
    const rawAfter = computeRawOverallFromAttributes(p.position, attrs, p.overall);
    const nextOvr = Math.min(99, p.overall + Math.max(0, rawAfter - rawBefore));

    let xp = (p.xp ?? 0) + m.bonusXp;
    let upgradePoints = (p.upgradePoints ?? 0) + m.bonusUpgradePoints;
    let xpThreshold = calculateXpToNextUpgrade(p.age, nextOvr, undefined, p.position);
    while (xp >= xpThreshold) {
      xp -= xpThreshold;
      upgradePoints += 1;
    }

    return {
      ...p,
      overall: nextOvr,
      potential: Math.max(p.potential, nextOvr),
      devTrait: m.devTraitAfter,
      attributes: attrs,
      xp,
      xpToNextUpgrade: xpThreshold,
      upgradePoints,
    };
  });

  // Recalculate team OVR softly if players improved
  const avgTop = (arr: Player[], n: number) => {
    const top = [...arr].sort((a, b) => b.overall - a.overall).slice(0, n);
    return top.length ? Math.round(top.reduce((s, x) => s + x.overall, 0) / top.length) : 78;
  };
  const offPos = new Set<Position>(['QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C']);
  const defPos = new Set<Position>(['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS']);
  const offRating = avgTop(updatedRoster.filter(p => offPos.has(p.position)), 11);
  const defRating = avgTop(updatedRoster.filter(p => defPos.has(p.position)), 11);

  const updatedUserTeam: Team = {
    ...userTeam,
    roster: updatedRoster,
    offensiveRating: offRating,
    defensiveRating: defRating,
    overallRating: Math.round((offRating + defRating) / 2),
  };

  // Grant Coach season-end XP & level-ups
  let cXp = coach.xp + recap.bonusCoachXp;
  let cLevel = coach.level;
  let cPts = coach.skillPoints;
  let cNext = coach.xpToNextLevel;
  while (cXp >= cNext) {
    cXp -= cNext;
    cLevel += 1;
    cPts += 1;
    cNext = Math.round(cNext * 1.25);
  }

  const wonCoty = recap.awards.some(a => a.awardId === 'coty' && a.isUserTeam);

  const updatedCoach: CoachProfile = {
    ...coach,
    xp: cXp,
    level: cLevel,
    skillPoints: cPts,
    xpToNextLevel: cNext,
    skillRating: Math.min(99, coach.skillRating + (cLevel > coach.level ? (cLevel - coach.level) : 0)),
    stats: {
      ...coach.stats,
      coachOfYearAwards: (coach.stats.coachOfYearAwards || 0) + (wonCoty ? 1 : 0),
    },
  };

  return {
    updatedUserTeam,
    updatedCoach,
    updatedRecap: {
      ...recap,
      developmentClaimed: true,
    },
  };
}

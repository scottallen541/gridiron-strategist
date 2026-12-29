import { Team } from '../types/team';
import { Player, Position } from '../types/player';
import { ScheduledGame, BoxScore, PlayerGameLog } from '../types/game';
import { LeagueNewsItem, LeagueNewsCategory } from '../types/league';
import { applyWeeklyPlayerProgression } from './progressionEngine';

export function generateLeagueSchedule(teams: Team[]): ScheduledGame[] {
  const schedule: ScheduledGame[] = [];
  const teamIds = teams.map(t => t.id);
  let gameId = 1;

  // Generate 18 weeks of matchups
  for (let week = 1; week <= 18; week++) {
    const shuffled = [...teamIds].sort(() => Math.random() - 0.5);
    for (let i = 0; i < shuffled.length; i += 2) {
      if (i + 1 < shuffled.length) {
        schedule.push({
          id: `game_w${week}_${gameId++}`,
          week,
          homeTeamId: shuffled[i],
          awayTeamId: shuffled[i + 1],
          isCompleted: false,
          weather: week >= 14 ? 'Windy 42°F' : 'Clear 72°F',
        });
      }
    }
  }

  return schedule;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function distributeQuarterScores(totalScore: number): number[] {
  const q = [0, 0, 0, 0];
  let rem = Math.max(0, totalScore);
  // Build realistic football scoring chunks (7s and 3s)
  while (rem >= 7) {
    const idx = Math.floor(Math.random() * 4);
    if (rem >= 7 && (rem === 7 || rem === 14 || Math.random() < 0.68)) {
      q[idx] += 7;
      rem -= 7;
    } else if (rem >= 3) {
      q[idx] += 3;
      rem -= 3;
    } else {
      break;
    }
  }
  while (rem >= 3) {
    q[Math.floor(Math.random() * 4)] += 3;
    rem -= 3;
  }
  if (rem > 0) {
    q[3] += rem;
  }
  return q;
}

function pickByDepth(roster: Player[], pos: Position): Player[] {
  return roster
    .filter(p => p.position === pos)
    .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall);
}

/**
 * Generates realistic NFL individual player box-score logs for an AI-vs-AI game
 * so leaguewide Passing, Rushing, Receiving, Defense, and Kicking leaders are 100% authentic.
 */
function synthesizeTeamBoxLogs(
  offTeam: Team,
  defTeam: Team,
  pointsScored: number,
  passYards: number,
  rushYards: number,
  turnoversCommitted: number,
  sacksByDef: number
): PlayerGameLog[] {
  const logs: PlayerGameLog[] = [];
  const qbs = pickByDepth(offTeam.roster, 'QB');
  const rbs = pickByDepth(offTeam.roster, 'RB');
  const wrs = pickByDepth(offTeam.roster, 'WR');
  const tes = pickByDepth(offTeam.roster, 'TE');
  const ks = pickByDepth(offTeam.roster, 'K');

  const qb = qbs[0];
  const rb1 = rbs[0];
  const rb2 = rbs[1];
  const wr1 = wrs[0];
  const wr2 = wrs[1];
  const wr3 = wrs[2];
  const te1 = tes[0];
  const k = ks[0];

  const totalTds = Math.floor(pointsScored / 7);
  const fgMade = Math.max(0, Math.floor((pointsScored - totalTds * 7) / 3));
  const fgAtt = fgMade + (Math.random() < 0.25 ? 1 : 0);

  const passTDs = totalTds === 0 ? 0 : Math.min(totalTds, Math.round(totalTds * (0.55 + Math.random() * 0.35)));
  const rushTDs = Math.max(0, totalTds - passTDs);
  const intsThrown = Math.min(turnoversCommitted, Math.random() < 0.72 ? turnoversCommitted : Math.max(0, turnoversCommitted - 1));
  const fumblesLost = Math.max(0, turnoversCommitted - intsThrown);

  const passAtt = clamp(Math.round(25 + (passYards / 26) + (Math.random() * 8 - 4)), 22, 46);
  const qbAcc = qb?.attributes.throwAccuracy ?? 78;
  const compPct = clamp(0.61 + (qbAcc - 78) * 0.004 + (Math.random() * 0.08 - 0.04), 0.50, 0.77);
  const passComp = Math.min(passAtt, Math.round(passAtt * compPct));

  // QB rushing share for mobile QBs
  const qbSpeed = qb?.attributes.speed ?? 75;
  const qbRushAtt = qbSpeed >= 86 ? Math.floor(4 + Math.random() * 6) : qbSpeed >= 80 ? Math.floor(2 + Math.random() * 3) : Math.floor(Math.random() * 2);
  const qbRushYds = qbRushAtt > 0 ? Math.min(Math.round(rushYards * 0.45), Math.round(qbRushAtt * (4.2 + Math.max(0, qbSpeed - 80) * 0.22))) : 0;
  const qbRushTd = qbRushAtt >= 4 && rushTDs > 0 && Math.random() < 0.35 ? 1 : 0;

  if (qb) {
    logs.push({
      playerId: qb.id,
      playerName: qb.name,
      position: qb.position,
      teamId: offTeam.id,
      stats: {
        gamesPlayed: 1,
        passAttempts: passAtt,
        passCompletions: passComp,
        passYards,
        passTDs,
        interceptionsThrown: intsThrown,
        rushAttempts: qbRushAtt,
        rushYards: qbRushYds,
        rushTDs: qbRushTd,
      },
    });
  }

  // Rushing distribution across RB1 & RB2
  const remRushYds = Math.max(15, rushYards - qbRushYds);
  const remRushTds = Math.max(0, rushTDs - qbRushTd);
  const totalRbCarries = clamp(Math.round(18 + remRushYds / 14 + (Math.random() * 6 - 3)), 14, 34);
  const rb1Share = rb2 ? 0.68 + Math.random() * 0.14 : 1.0;
  const rb1Car = Math.max(1, Math.round(totalRbCarries * rb1Share));
  const rb2Car = Math.max(0, totalRbCarries - rb1Car);
  const rb1RushYds = Math.round(remRushYds * rb1Share);
  const rb2RushYds = Math.max(0, remRushYds - rb1RushYds);
  const rb1RushTd = remRushTds > 0 ? Math.max(1, Math.round(remRushTds * 0.78)) : 0;
  const rb2RushTd = Math.max(0, remRushTds - rb1RushTd);

  // Receiving distribution across WR1, WR2, WR3, TE1, RB1
  const recTargets: { player: Player | undefined; weight: number }[] = [
    { player: wr1, weight: 0.30 + ((wr1?.overall ?? 78) - 78) * 0.004 },
    { player: wr2, weight: 0.22 },
    { player: te1, weight: 0.19 + ((te1?.overall ?? 76) - 76) * 0.003 },
    { player: wr3, weight: 0.15 },
    { player: rb1, weight: 0.14 },
  ].filter(item => item.player !== undefined);

  const totalW = recTargets.reduce((s, x) => s + Math.max(0.05, x.weight), 0);
  let remPassYds = passYards;
  let remComp = passComp;
  let remPassTds = passTDs;

  const rb1RecStats = { receptions: 0, targets: 0, recYards: 0, recTDs: 0 };

  recTargets.forEach((item, idx) => {
    const p = item.player!;
    const share = Math.max(0.05, item.weight) / totalW;
    const isLast = idx === recTargets.length - 1;
    const rec = isLast ? Math.max(0, remComp) : Math.min(remComp, Math.max(1, Math.round(passComp * share)));
    const tgt = Math.max(rec, Math.round(passAtt * share));
    const yds = isLast ? Math.max(0, remPassYds) : Math.min(remPassYds, Math.max(0, Math.round(passYards * share * (0.85 + Math.random() * 0.3))));
    let td = 0;
    if (remPassTds > 0 && (isLast || Math.random() < share * 1.45)) {
      td = 1;
      if (remPassTds >= 2 && idx === 0 && Math.random() < 0.35) td = 2;
      td = Math.min(remPassTds, td);
    }

    remComp -= rec;
    remPassYds -= yds;
    remPassTds -= td;

    if (rb1 && p.id === rb1.id) {
      rb1RecStats.receptions = rec;
      rb1RecStats.targets = tgt;
      rb1RecStats.recYards = yds;
      rb1RecStats.recTDs = td;
    } else {
      logs.push({
        playerId: p.id,
        playerName: p.name,
        position: p.position,
        teamId: offTeam.id,
        stats: {
          gamesPlayed: 1,
          receptions: rec,
          targets: tgt,
          recYards: yds,
          recTDs: td,
        },
      });
    }
  });

  if (rb1) {
    logs.push({
      playerId: rb1.id,
      playerName: rb1.name,
      position: rb1.position,
      teamId: offTeam.id,
      stats: {
        gamesPlayed: 1,
        rushAttempts: rb1Car,
        rushYards: rb1RushYds,
        rushTDs: rb1RushTd,
        receptions: rb1RecStats.receptions,
        targets: rb1RecStats.targets,
        recYards: rb1RecStats.recYards,
        recTDs: rb1RecStats.recTDs,
      },
    });
  }
  if (rb2 && rb2Car > 0) {
    logs.push({
      playerId: rb2.id,
      playerName: rb2.name,
      position: rb2.position,
      teamId: offTeam.id,
      stats: {
        gamesPlayed: 1,
        rushAttempts: rb2Car,
        rushYards: rb2RushYds,
        rushTDs: rb2RushTd,
      },
    });
  }
  if (k) {
    logs.push({
      playerId: k.id,
      playerName: k.name,
      position: k.position,
      teamId: offTeam.id,
      stats: {
        gamesPlayed: 1,
        fgMade,
        fgAtt,
      },
    });
  }

  // Defensive stats for defTeam (sacks, INTs, forced fumbles, realistic tackles)
  const edges = pickByDepth(defTeam.roster, 'EDGE').slice(0, 2);
  const dts = pickByDepth(defTeam.roster, 'DT').slice(0, 2);
  const lbs = pickByDepth(defTeam.roster, 'LB').slice(0, 3);
  const cbs = pickByDepth(defTeam.roster, 'CB').slice(0, 2);
  const safeties = [...pickByDepth(defTeam.roster, 'FS').slice(0, 1), ...pickByDepth(defTeam.roster, 'SS').slice(0, 1)];

  const defLogMap = new Map<string, PlayerGameLog>();
  const bumpDef = (p: Player | undefined, delta: Partial<PlayerGameLog['stats']>) => {
    if (!p) return;
    let entry = defLogMap.get(p.id);
    if (!entry) {
      entry = {
        playerId: p.id,
        playerName: p.name,
        position: p.position,
        teamId: defTeam.id,
        stats: { gamesPlayed: 1, tackles: 0, sacks: 0, interceptions: 0, forcedFumbles: 0 },
      };
      defLogMap.set(p.id, entry);
    }
    entry.stats.tackles = (entry.stats.tackles || 0) + (delta.tackles || 0);
    entry.stats.sacks = (entry.stats.sacks || 0) + (delta.sacks || 0);
    entry.stats.interceptions = (entry.stats.interceptions || 0) + (delta.interceptions || 0);
    entry.stats.forcedFumbles = (entry.stats.forcedFumbles || 0) + (delta.forcedFumbles || 0);
  };

  // Base tackles (realistic NFL range: LB 5-10, S 4-7, CB 3-6, DL 2-5)
  lbs.forEach((p, idx) => bumpDef(p, { tackles: Math.floor((idx === 0 ? 6 : 4) + Math.random() * 5) }));
  safeties.forEach(p => bumpDef(p, { tackles: Math.floor(4 + Math.random() * 4) }));
  cbs.forEach(p => bumpDef(p, { tackles: Math.floor(3 + Math.random() * 4) }));
  edges.forEach(p => bumpDef(p, { tackles: Math.floor(2 + Math.random() * 4) }));
  dts.forEach(p => bumpDef(p, { tackles: Math.floor(2 + Math.random() * 3) }));

  // Distribute sacks to pass rushers
  const rushPool = [...edges, ...dts, ...lbs.slice(0, 1)];
  for (let s = 0; s < sacksByDef && rushPool.length > 0; s++) {
    const weightedRush = rushPool[Math.floor(Math.random() * Math.min(3, rushPool.length))];
    bumpDef(weightedRush, { sacks: 1, tackles: 1 });
  }

  // Distribute INTs to DBs/LBs
  const covPool = [...cbs, ...safeties, ...lbs.slice(0, 1)];
  for (let i = 0; i < intsThrown && covPool.length > 0; i++) {
    const picker = covPool[Math.floor(Math.random() * covPool.length)];
    bumpDef(picker, { interceptions: 1 });
  }

  // Distribute forced fumbles
  const hitPool = [...edges, ...lbs, ...safeties];
  for (let f = 0; f < fumblesLost && hitPool.length > 0; f++) {
    const hitter = hitPool[Math.floor(Math.random() * hitPool.length)];
    bumpDef(hitter, { forcedFumbles: 1 });
  }

  defLogMap.forEach(l => logs.push(l));
  return logs;
}

export function createNewsItem(params: {
  week: number;
  seasonYear: number;
  category: LeagueNewsCategory;
  badge: string;
  headline: string;
  summary: string;
  teamIds: string[];
  playerName?: string;
}): LeagueNewsItem {
  return {
    id: `news_${params.seasonYear}_w${params.week}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...params,
  };
}

export function generateInitialLeagueNews(teams: Team[], seasonYear: number): LeagueNewsItem[] {
  const sorted = [...teams].sort((a, b) => b.overallRating - a.overallRating);
  const topAfc = sorted.find(t => t.conference === 'AFC') || sorted[0];
  const topNfc = sorted.find(t => t.conference === 'NFC') || sorted[1];

  return [
    createNewsItem({
      week: 1,
      seasonYear,
      category: 'headline',
      badge: 'SEASON KICKOFF',
      headline: `${seasonYear} NFL Season Opens: ${topAfc.name} & ${topNfc.name} Enter as Conference Favorites`,
      summary: `Front offices across all 32 franchises have finalized 53-man rosters and gameplans. ${topAfc.name} (${topAfc.overallRating} OVR) pace the AFC while ${topNfc.name} (${topNfc.overallRating} OVR) headline the NFC title race.`,
      teamIds: [topAfc.id, topNfc.id],
    }),
    createNewsItem({
      week: 1,
      seasonYear,
      category: 'transaction',
      badge: 'FRONT OFFICE WIRE',
      headline: 'Free Agent Market Open & Trade Deadline Set for Week 9',
      summary: 'Teams can monitor leaguewide signings, roster cuts, mid-season trades, and statistical leaders right here in League HQ throughout the 18-week slate.',
      teamIds: [],
    }),
  ];
}

export function simulateLeagueWeek(
  week: number,
  allGames: ScheduledGame[],
  teams: Team[],
  userGameId?: string,
  freeAgents: Player[] = [],
  seasonYear: number = 2026,
  userTeamId?: string
): {
  updatedGames: ScheduledGame[];
  updatedTeams: Team[];
  updatedFreeAgents: Player[];
  weeklyNews: LeagueNewsItem[];
} {
  const teamsMap = new Map<string, Team>(teams.map(t => [t.id, { ...t, roster: [...t.roster] }]));
  const weeklyNews: LeagueNewsItem[] = [];
  const weekLogs: { log: PlayerGameLog; teamName: string; teamId: string; oppName: string }[] = [];
  const highlights: {
    biggestUpset: { margin: number; ovrGap: number; winner: Team; loser: Team; wScore: number; lScore: number } | null;
    closestThriller: { margin: number; totalPts: number; winner: Team; loser: Team; wScore: number; lScore: number } | null;
  } = { biggestUpset: null, closestThriller: null };

  // Include user's completed game logs in weekly award / headline calculations!
  if (userGameId) {
    const userGame = allGames.find(g => g.id === userGameId);
    if (userGame?.boxScore) {
      const h = teamsMap.get(userGame.homeTeamId);
      const a = teamsMap.get(userGame.awayTeamId);
      if (h && a) {
        userGame.boxScore.playerGameLogs.forEach(l => {
          const isH = l.teamId === h.id;
          weekLogs.push({
            log: l,
            teamId: l.teamId,
            teamName: isH ? h.name : a.name,
            oppName: isH ? a.name : h.name,
          });
        });
      }
    }
  }

  const updatedGames = allGames.map(game => {
    if (game.week !== week || game.isCompleted || (userGameId && game.id === userGameId)) {
      return game;
    }

    const home = teamsMap.get(game.homeTeamId);
    const away = teamsMap.get(game.awayTeamId);
    if (!home || !away) return game;

    // Realistic NFL scoring engine calibrated to ~22-23 PPG average
    const homeEdge = (home.overallRating - away.overallRating) * 0.45 + 2.2;
    const baseHome = 22.5 + homeEdge * 0.55 + (Math.random() + Math.random() - 1) * 14;
    const baseAway = 21.5 - homeEdge * 0.45 + (Math.random() + Math.random() - 1) * 14;

    const toFootballScore = (raw: number) => {
      const clamped = clamp(Math.round(raw), 3, 45);
      // Avoid rare impossible NFL score of 4 or 5
      if (clamped === 4 || clamped === 5) return 6;
      return clamped;
    };

    let homeScore = toFootballScore(baseHome);
    let awayScore = toFootballScore(baseAway);
    if (homeScore === awayScore) {
      if (Math.random() > 0.48) homeScore += 3;
      else awayScore += 3;
    }

    const homeWon = homeScore > awayScore;
    const homePassYds = clamp(Math.round(175 + homeScore * 3.1 + (Math.random() * 110 - 50)), 110, 395);
    const awayPassYds = clamp(Math.round(170 + awayScore * 3.1 + (Math.random() * 110 - 50)), 110, 395);
    const homeRushYds = clamp(Math.round(78 + homeScore * 1.4 + (Math.random() * 75 - 30)), 42, 225);
    const awayRushYds = clamp(Math.round(75 + awayScore * 1.4 + (Math.random() * 75 - 30)), 42, 225);
    const homeTurnovers = homeScore <= 14 ? Math.floor(1 + Math.random() * 2.5) : Math.random() < 0.45 ? 1 : Math.random() < 0.15 ? 2 : 0;
    const awayTurnovers = awayScore <= 14 ? Math.floor(1 + Math.random() * 2.5) : Math.random() < 0.45 ? 1 : Math.random() < 0.15 ? 2 : 0;
    const homeSacks = Math.floor(1 + Math.random() * 3.8);
    const awaySacks = Math.floor(1 + Math.random() * 3.8);

    const homeLogs = synthesizeTeamBoxLogs(home, away, homeScore, homePassYds, homeRushYds, homeTurnovers, awaySacks);
    const awayLogs = synthesizeTeamBoxLogs(away, home, awayScore, awayPassYds, awayRushYds, awayTurnovers, homeSacks);
    const playerGameLogs = [...homeLogs, ...awayLogs];

    const simulatedBoxScore: BoxScore = {
      homeTeamId: home.id,
      awayTeamId: away.id,
      homeScore,
      awayScore,
      homeQuarterScores: distributeQuarterScores(homeScore),
      awayQuarterScores: distributeQuarterScores(awayScore),
      totalYards: { home: homePassYds + homeRushYds, away: awayPassYds + awayRushYds },
      passingYards: { home: homePassYds, away: awayPassYds },
      rushingYards: { home: homeRushYds, away: awayRushYds },
      firstDowns: {
        home: clamp(Math.round((homePassYds + homeRushYds) / 18), 11, 31),
        away: clamp(Math.round((awayPassYds + awayRushYds) / 18), 11, 31),
      },
      turnovers: { home: homeTurnovers, away: awayTurnovers },
      sacks: { home: homeSacks, away: awaySacks },
      timeOfPossession: { home: '30:24', away: '29:36' },
      playerGameLogs,
      drives: [],
    };

    // Update records AND apply real player stat accumulation + AI progression
    const homeWithRecord: Team = {
      ...home,
      record: {
        ...home.record,
        wins: home.record.wins + (homeWon ? 1 : 0),
        losses: home.record.losses + (homeWon ? 0 : 1),
        pointsFor: home.record.pointsFor + homeScore,
        pointsAgainst: home.record.pointsAgainst + awayScore,
      },
    };
    const awayWithRecord: Team = {
      ...away,
      record: {
        ...away.record,
        wins: away.record.wins + (homeWon ? 0 : 1),
        losses: away.record.losses + (homeWon ? 1 : 0),
        pointsFor: away.record.pointsFor + awayScore,
        pointsAgainst: away.record.pointsAgainst + homeScore,
      },
    };

    const progressedHome = applyWeeklyPlayerProgression(homeWithRecord, simulatedBoxScore, true, homeWon, undefined, undefined, true, week).updatedTeam;
    const progressedAway = applyWeeklyPlayerProgression(awayWithRecord, simulatedBoxScore, false, !homeWon, undefined, undefined, true, week).updatedTeam;

    teamsMap.set(home.id, progressedHome);
    teamsMap.set(away.id, progressedAway);

    // Collect logs for weekly league awards
    playerGameLogs.forEach(l => {
      const isH = l.teamId === home.id;
      weekLogs.push({
        log: l,
        teamId: l.teamId,
        teamName: isH ? home.name : away.name,
        oppName: isH ? away.name : home.name,
      });
    });

    // Track upsets & thrillers
    const winner = homeWon ? progressedHome : progressedAway;
    const loser = homeWon ? progressedAway : progressedHome;
    const wScore = homeWon ? homeScore : awayScore;
    const lScore = homeWon ? awayScore : homeScore;
    const ovrGap = loser.overallRating - winner.overallRating;
    if (ovrGap >= 3 && (!highlights.biggestUpset || ovrGap > highlights.biggestUpset.ovrGap)) {
      highlights.biggestUpset = { margin: wScore - lScore, ovrGap, winner, loser, wScore, lScore };
    }
    if (wScore - lScore <= 4 && wScore + lScore >= 44 && (!highlights.closestThriller || wScore + lScore > highlights.closestThriller.totalPts)) {
      highlights.closestThriller = { margin: wScore - lScore, totalPts: wScore + lScore, winner, loser, wScore, lScore };
    }

    return {
      ...game,
      isCompleted: true,
      boxScore: simulatedBoxScore,
    };
  });

  // 1) Offensive & Defensive Players of the Week
  let bestOff: { score: number; entry: typeof weekLogs[number] } | null = null;
  let bestDef: { score: number; entry: typeof weekLogs[number] } | null = null;

  for (const entry of weekLogs) {
    const s = entry.log.stats;
    if (entry.log.position === 'QB' || entry.log.position === 'RB' || entry.log.position === 'WR' || entry.log.position === 'TE') {
      const offPts =
        (s.passYards || 0) * 0.08 +
        (s.passTDs || 0) * 6.5 -
        (s.interceptionsThrown || 0) * 5 +
        (s.rushYards || 0) * 0.16 +
        (s.rushTDs || 0) * 8 +
        (s.recYards || 0) * 0.17 +
        (s.recTDs || 0) * 8.5 +
        (s.receptions || 0) * 0.6;
      if (!bestOff || offPts > bestOff.score) bestOff = { score: offPts, entry };
    } else if (['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'].includes(entry.log.position)) {
      const defPts =
        (s.sacks || 0) * 8.5 +
        (s.interceptions || 0) * 11 +
        (s.forcedFumbles || 0) * 7 +
        (s.tackles || 0) * 1.15;
      if (!bestDef || defPts > bestDef.score) bestDef = { score: defPts, entry };
    }
  }

  if (bestOff) {
    const { log, teamName, teamId, oppName } = bestOff.entry;
    const s = log.stats;
    const line =
      log.position === 'QB'
        ? `${s.passCompletions || 0}/${s.passAttempts || 0}, ${s.passYards || 0} pass yds, ${s.passTDs || 0} TD${(s.rushYards || 0) >= 25 ? ` + ${s.rushYards} rush yds` : ''}`
        : log.position === 'RB'
          ? `${s.rushAttempts || 0} car, ${s.rushYards || 0} rush yds, ${(s.rushTDs || 0) + (s.recTDs || 0)} TD (${s.recYards || 0} rec yds)`
          : `${s.receptions || 0} rec, ${s.recYards || 0} yds, ${s.recTDs || 0} TD`;
    weeklyNews.push(
      createNewsItem({
        week,
        seasonYear,
        category: 'award',
        badge: `WK ${week} OFFENSIVE POW`,
        headline: `${log.playerName} (${teamName}) Named NFL Offensive Player of the Week`,
        summary: `Electric Week ${week} performance against ${oppName}: ${line}.`,
        teamIds: [teamId],
        playerName: log.playerName,
      })
    );
  }

  if (bestDef) {
    const { log, teamName, teamId, oppName } = bestDef.entry;
    const s = log.stats;
    const parts: string[] = [];
    if (s.tackles) parts.push(`${s.tackles} tackles`);
    if (s.sacks) parts.push(`${s.sacks} sacks`);
    if (s.interceptions) parts.push(`${s.interceptions} INT`);
    if (s.forcedFumbles) parts.push(`${s.forcedFumbles} FF`);
    weeklyNews.push(
      createNewsItem({
        week,
        seasonYear,
        category: 'award',
        badge: `WK ${week} DEFENSIVE POW`,
        headline: `${log.playerName} (${teamName}) Takes Home Defensive Player of the Week`,
        summary: `Game-wrecking display vs ${oppName}: ${parts.join(', ')}.`,
        teamIds: [teamId],
        playerName: log.playerName,
      })
    );
  }

  const { biggestUpset, closestThriller } = highlights;
  if (biggestUpset) {
    weeklyNews.push(
      createNewsItem({
        week,
        seasonYear,
        category: 'upset',
        badge: 'UPSET ALERT',
        headline: `${biggestUpset.winner.name} Stun ${biggestUpset.loser.name}, ${biggestUpset.wScore}–${biggestUpset.lScore}`,
        summary: `Despite entering as a ratings underdog, ${biggestUpset.winner.name} (${biggestUpset.winner.record.wins}-${biggestUpset.winner.record.losses}) pulled off the Week ${week} shocker over ${biggestUpset.loser.name} (${biggestUpset.loser.record.wins}-${biggestUpset.loser.record.losses}).`,
        teamIds: [biggestUpset.winner.id, biggestUpset.loser.id],
      })
    );
  } else if (closestThriller) {
    weeklyNews.push(
      createNewsItem({
        week,
        seasonYear,
        category: 'headline',
        badge: 'GAME OF THE WEEK',
        headline: `${closestThriller.winner.name} Edge ${closestThriller.loser.name} in ${closestThriller.wScore}–${closestThriller.lScore} Shootout`,
        summary: `A back-and-forth Week ${week} thriller saw ${closestThriller.winner.name} pull away late to move to ${closestThriller.winner.record.wins}-${closestThriller.winner.record.losses}.`,
        teamIds: [closestThriller.winner.id, closestThriller.loser.id],
      })
    );
  }

  // 2) Realistic Weekly AI Front Office Transactions (Signings & Pre-Deadline Trades!)
  let updatedFreeAgents = [...freeAgents];
  const aiTeams = Array.from(teamsMap.values()).filter(t => t.id !== userTeamId);

  // 1-2 AI Free Agent signings per week for teams with cap room
  if (updatedFreeAgents.length > 0 && aiTeams.length > 0) {
    const signingCount = Math.random() < 0.65 ? 2 : 1;
    const shuffledAi = [...aiTeams].sort(() => Math.random() - 0.5);
    let signed = 0;
    for (const aiTeam of shuffledAi) {
      if (signed >= signingCount || updatedFreeAgents.length === 0) break;
      const capRoom = aiTeam.capInfo.availableCap;
      const affordableFa = updatedFreeAgents.find(fa => fa.contract.salaryPerYear <= capRoom && fa.overall >= 72);
      if (!affordableFa) continue;

      const samePos = aiTeam.roster.filter(p => p.position === affordableFa.position);
      const addedPlayer: Player = {
        ...affordableFa,
        depthChartOrder: samePos.length + 1,
        contract: { ...affordableFa.contract, yearsRemaining: 1 },
      };
      const nextRoster = [...aiTeam.roster, addedPlayer];
      const nextPayroll = Math.round(nextRoster.reduce((s, p) => s + p.contract.salaryPerYear, 0) * 10) / 10;
      teamsMap.set(aiTeam.id, {
        ...aiTeam,
        roster: nextRoster,
        capInfo: {
          ...aiTeam.capInfo,
          totalPayroll: nextPayroll,
          availableCap: Math.max(0, Math.round((aiTeam.capInfo.salaryCap - nextPayroll) * 10) / 10),
        },
      });
      updatedFreeAgents = updatedFreeAgents.filter(f => f.id !== affordableFa.id);
      signed++;

      weeklyNews.push(
        createNewsItem({
          week,
          seasonYear,
          category: 'transaction',
          badge: 'FA SIGNING',
          headline: `${aiTeam.name} Sign Free Agent ${affordableFa.position} ${affordableFa.name}`,
          summary: `${aiTeam.name} bolstered their ${affordableFa.position} room by signing ${affordableFa.name} (Age ${affordableFa.age}, ${affordableFa.overall} OVR) to a 1-year, $${affordableFa.contract.salaryPerYear.toFixed(1)}M deal.`,
          teamIds: [aiTeam.id],
          playerName: affordableFa.name,
        })
      );
    }
  }

  // Occasional AI-to-AI Trade before Week 9 Trade Deadline
  if (week >= 2 && week <= 8 && Math.random() < 0.55 && aiTeams.length >= 2) {
    const contenders = aiTeams.filter(t => t.record.wins >= t.record.losses).sort(() => Math.random() - 0.5);
    const sellers = aiTeams.filter(t => t.record.losses > t.record.wins).sort(() => Math.random() - 0.5);
    const buyer = contenders[0] || aiTeams[0];
    const seller = sellers.find(s => s.id !== buyer.id) || aiTeams.find(t => t.id !== buyer.id);

    if (buyer && seller) {
      const targetPlayer = seller.roster
        .filter(p => p.position !== 'QB' && p.overall >= 76 && p.overall <= 85 && p.age >= 26)
        .sort(() => Math.random() - 0.5)[0];
      const returnPlayer = buyer.roster
        .filter(p => p.position !== 'QB' && p.position !== targetPlayer?.position && p.overall >= 72 && p.overall <= 80 && p.age <= 25)
        .sort(() => Math.random() - 0.5)[0];

      if (targetPlayer && returnPlayer) {
        const nextBuyerRoster = [...buyer.roster.filter(p => p.id !== returnPlayer.id), targetPlayer];
        const nextSellerRoster = [...seller.roster.filter(p => p.id !== targetPlayer.id), returnPlayer];
        teamsMap.set(buyer.id, { ...buyer, roster: nextBuyerRoster });
        teamsMap.set(seller.id, { ...seller, roster: nextSellerRoster });

        weeklyNews.push(
          createNewsItem({
            week,
            seasonYear,
            category: 'transaction',
            badge: 'LEAGUE TRADE',
            headline: `TRADE: ${buyer.name} Acquire ${targetPlayer.position} ${targetPlayer.name} from ${seller.name}`,
            summary: `Ahead of the Week 9 deadline, ${buyer.name} (${buyer.record.wins}-${buyer.record.losses}) acquired veteran ${targetPlayer.position} ${targetPlayer.name} (${targetPlayer.overall} OVR) in exchange for young ${returnPlayer.position} ${returnPlayer.name} (${returnPlayer.overall} OVR, Age ${returnPlayer.age}).`,
            teamIds: [buyer.id, seller.id],
            playerName: targetPlayer.name,
          })
        );
      }
    }
  }

  return {
    updatedGames,
    updatedTeams: Array.from(teamsMap.values()),
    updatedFreeAgents,
    weeklyNews,
  };
}

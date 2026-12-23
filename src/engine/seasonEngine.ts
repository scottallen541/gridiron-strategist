import { Team } from '../types/team';
import { ScheduledGame, BoxScore } from '../types/game';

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

export function simulateLeagueWeek(
  week: number,
  allGames: ScheduledGame[],
  teams: Team[],
  userGameId?: string
): { updatedGames: ScheduledGame[]; updatedTeams: Team[] } {
  const teamsMap = new Map<string, Team>(teams.map(t => [t.id, { ...t }]));

  const updatedGames = allGames.map(game => {
    if (game.week !== week || game.isCompleted || (userGameId && game.id === userGameId)) {
      return game;
    }

    const home = teamsMap.get(game.homeTeamId);
    const away = teamsMap.get(game.awayTeamId);
    if (!home || !away) return game;

    // Simulate AI vs AI matchup
    const homeAdvantage = 3;
    const homePower = home.overallRating + homeAdvantage + (Math.random() * 14 - 7);
    const awayPower = away.overallRating + (Math.random() * 14 - 7);

    let homeScore = Math.max(10, Math.floor(homePower * 0.3 + (Math.random() * 14)));
    let awayScore = Math.max(10, Math.floor(awayPower * 0.3 + (Math.random() * 14)));
    if (homeScore === awayScore) {
      // Overtime
      if (Math.random() > 0.5) homeScore += 3;
      else awayScore += 3;
    }

    const homeWon = homeScore > awayScore;

    // Update records
    home.record = {
      ...home.record,
      wins: home.record.wins + (homeWon ? 1 : 0),
      losses: home.record.losses + (homeWon ? 0 : 1),
      pointsFor: home.record.pointsFor + homeScore,
      pointsAgainst: home.record.pointsAgainst + awayScore,
    };

    away.record = {
      ...away.record,
      wins: away.record.wins + (homeWon ? 0 : 1),
      losses: away.record.losses + (homeWon ? 1 : 0),
      pointsFor: away.record.pointsFor + awayScore,
      pointsAgainst: away.record.pointsAgainst + homeScore,
    };

    const simulatedBoxScore: BoxScore = {
      homeTeamId: home.id,
      awayTeamId: away.id,
      homeScore,
      awayScore,
      homeQuarterScores: [7, 7, 7, homeScore - 21],
      awayQuarterScores: [7, 7, 7, awayScore - 21],
      totalYards: { home: homeScore * 13, away: awayScore * 13 },
      passingYards: { home: Math.floor(homeScore * 9), away: Math.floor(awayScore * 9) },
      rushingYards: { home: Math.floor(homeScore * 4), away: Math.floor(awayScore * 4) },
      firstDowns: { home: Math.floor(homeScore * 0.8), away: Math.floor(awayScore * 0.8) },
      turnovers: { home: Math.floor(Math.random() * 3), away: Math.floor(Math.random() * 3) },
      sacks: { home: Math.floor(Math.random() * 4), away: Math.floor(Math.random() * 4) },
      timeOfPossession: { home: '30:00', away: '30:00' },
      playerGameLogs: [],
      drives: [],
    };

    return {
      ...game,
      isCompleted: true,
      boxScore: simulatedBoxScore,
    };
  });

  return {
    updatedGames,
    updatedTeams: Array.from(teamsMap.values()),
  };
}

import React, { useMemo, useState } from 'react';
import { Team, Conference, Division } from '../types/team';
import { Player } from '../types/player';
import { ScheduledGame } from '../types/game';
import { LeagueNewsCategory, LeagueNewsItem } from '../types/league';
import { TeamLogo } from './TeamLogo';
import {
  Newspaper,
  Trophy,
  BarChart3,
  Users,
  Calendar,
  Award,
  Repeat,
  Flame,
  Search,
  ArrowUpDown,
} from 'lucide-react';

interface LeagueHubViewProps {
  teams: Team[];
  userTeamId: string;
  schedule: ScheduledGame[];
  currentWeek: number;
  seasonYear: number;
  leagueNews: LeagueNewsItem[];
}

type LeagueSubTab = 'news' | 'standings' | 'playerStats' | 'teamStats' | 'schedule';
type PlayerStatCategory = 'passing' | 'rushing' | 'receiving' | 'defense' | 'kicking';

interface TeamAggStats {
  team: Team;
  games: number;
  wins: number;
  losses: number;
  ties: number;
  pf: number;
  pa: number;
  pfPg: number;
  paPg: number;
  diff: number;
  offTotalYds: number;
  offPassYds: number;
  offRushYds: number;
  defTotalYds: number;
  offYpg: number;
  passYpg: number;
  rushYpg: number;
  defYpg: number;
  sacks: number;
  takeaways: number;
  giveaways: number;
  toDiff: number;
}

export const LeagueHubView: React.FC<LeagueHubViewProps> = ({
  teams,
  userTeamId,
  schedule,
  currentWeek,
  seasonYear,
  leagueNews,
}) => {
  const [activeTab, setActiveTab] = useState<LeagueSubTab>('news');
  const [newsFilter, setNewsFilter] = useState<'all' | LeagueNewsCategory>('all');
  const [selectedConf, setSelectedConf] = useState<Conference>('AFC');
  const [statCategory, setStatCategory] = useState<PlayerStatCategory>('passing');
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerTeamFilter, setPlayerTeamFilter] = useState<string>('ALL');
  const [playerSortKey, setPlayerSortKey] = useState<string>('default');
  const [teamSortKey, setTeamSortKey] = useState<keyof TeamAggStats>('offYpg');
  const [teamSortAsc, setTeamSortAsc] = useState<boolean>(false);
  const [scheduleWeek, setScheduleWeek] = useState<number>(currentWeek);

  const teamsById = useMemo(() => new Map(teams.map(t => [t.id, t])), [teams]);
  const divisions: Division[] = ['East', 'North', 'South', 'West'];

  // Aggregate real 32-team stats from completed box scores
  const teamAggStats = useMemo<TeamAggStats[]>(() => {
    const map = new Map<string, TeamAggStats>();
    for (const t of teams) {
      map.set(t.id, {
        team: t,
        games: 0,
        wins: t.record.wins,
        losses: t.record.losses,
        ties: t.record.ties,
        pf: t.record.pointsFor,
        pa: t.record.pointsAgainst,
        pfPg: 0,
        paPg: 0,
        diff: t.record.pointsFor - t.record.pointsAgainst,
        offTotalYds: 0,
        offPassYds: 0,
        offRushYds: 0,
        defTotalYds: 0,
        offYpg: 0,
        passYpg: 0,
        rushYpg: 0,
        defYpg: 0,
        sacks: 0,
        takeaways: 0,
        giveaways: 0,
        toDiff: 0,
      });
    }

    for (const g of schedule) {
      if (!g.isCompleted || !g.boxScore) continue;
      const b = g.boxScore;
      const h = map.get(g.homeTeamId);
      const a = map.get(g.awayTeamId);
      if (h) {
        h.games += 1;
        h.offTotalYds += b.totalYards.home;
        h.offPassYds += b.passingYards.home;
        h.offRushYds += b.rushingYards.home;
        h.defTotalYds += b.totalYards.away;
        h.sacks += b.sacks.home;
        h.giveaways += b.turnovers.home;
        h.takeaways += b.turnovers.away;
      }
      if (a) {
        a.games += 1;
        a.offTotalYds += b.totalYards.away;
        a.offPassYds += b.passingYards.away;
        a.offRushYds += b.rushingYards.away;
        a.defTotalYds += b.totalYards.home;
        a.sacks += b.sacks.away;
        a.giveaways += b.turnovers.away;
        a.takeaways += b.turnovers.home;
      }
    }

    return Array.from(map.values()).map(row => {
      const gp = Math.max(1, row.games || row.wins + row.losses + row.ties);
      return {
        ...row,
        pfPg: row.games > 0 ? +(row.pf / gp).toFixed(1) : 0,
        paPg: row.games > 0 ? +(row.pa / gp).toFixed(1) : 0,
        offYpg: row.games > 0 ? +(row.offTotalYds / gp).toFixed(1) : 0,
        passYpg: row.games > 0 ? +(row.offPassYds / gp).toFixed(1) : 0,
        rushYpg: row.games > 0 ? +(row.offRushYds / gp).toFixed(1) : 0,
        defYpg: row.games > 0 ? +(row.defTotalYds / gp).toFixed(1) : 0,
        toDiff: row.takeaways - row.giveaways,
      };
    });
  }, [teams, schedule]);

  // Flatten all league players with team reference
  const allLeaguePlayers = useMemo(() => {
    const list: { player: Player; team: Team }[] = [];
    for (const t of teams) {
      for (const p of t.roster) {
        list.push({ player: p, team: t });
      }
    }
    return list;
  }, [teams]);

  // Quick league leaders for the News sidebar
  const quickLeaders = useMemo(() => {
    const passLeader = [...allLeaguePlayers]
      .filter(x => (x.player.stats.passYards || 0) > 0)
      .sort((a, b) => b.player.stats.passYards - a.player.stats.passYards)[0];
    const rushLeader = [...allLeaguePlayers]
      .filter(x => (x.player.stats.rushYards || 0) > 0)
      .sort((a, b) => b.player.stats.rushYards - a.player.stats.rushYards)[0];
    const recLeader = [...allLeaguePlayers]
      .filter(x => (x.player.stats.recYards || 0) > 0)
      .sort((a, b) => b.player.stats.recYards - a.player.stats.recYards)[0];
    const sackLeader = [...allLeaguePlayers]
      .filter(x => (x.player.stats.sacks || 0) > 0)
      .sort((a, b) => b.player.stats.sacks - a.player.stats.sacks)[0];
    const intLeader = [...allLeaguePlayers]
      .filter(x => (x.player.stats.interceptions || 0) > 0)
      .sort((a, b) => b.player.stats.interceptions - a.player.stats.interceptions)[0];
    return { passLeader, rushLeader, recLeader, sackLeader, intLeader };
  }, [allLeaguePlayers]);

  // Filtered news list
  const filteredNews = useMemo(() => {
    return leagueNews.filter(item => newsFilter === 'all' || item.category === newsFilter);
  }, [leagueNews, newsFilter]);

  // Standings helpers
  const getDivisionTeams = (conf: Conference, div: Division) => {
    return teams
      .filter(t => t.conference === conf && t.division === div)
      .sort((a, b) => {
        if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
        return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
      });
  };

  // Playoff seeding (#1-4 division leaders, #5-7 wild cards)
  const conferenceSeeds = useMemo(() => {
    const divWinners = divisions
      .map(d => getDivisionTeams(selectedConf, d)[0])
      .filter(Boolean)
      .sort((a, b) => {
        if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
        return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
      });
    const winnerIds = new Set(divWinners.map(t => t.id));
    const wildCards = teams
      .filter(t => t.conference === selectedConf && !winnerIds.has(t.id))
      .sort((a, b) => {
        if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
        return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
      });
    return { divWinners, wildCards: wildCards.slice(0, 3), inTheHunt: wildCards.slice(3, 6) };
  }, [teams, selectedConf]);

  // Player stats leaderboard filtered & sorted
  const playerLeaders = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    let pool = allLeaguePlayers.filter(({ player, team }) => {
      if (playerTeamFilter !== 'ALL' && team.id !== playerTeamFilter) return false;
      if (q && !player.name.toLowerCase().includes(q) && !team.name.toLowerCase().includes(q)) return false;

      const s = player.stats;
      if (statCategory === 'passing') return player.position === 'QB' || (s.passAttempts || 0) > 0 || s.passYards > 0;
      if (statCategory === 'rushing') return s.rushAttempts > 0 || s.rushYards > 0 || player.position === 'RB';
      if (statCategory === 'receiving') return s.receptions > 0 || s.targets > 0 || player.position === 'WR' || player.position === 'TE';
      if (statCategory === 'defense') return s.tackles > 0 || s.sacks > 0 || s.interceptions > 0 || ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'].includes(player.position);
      return player.position === 'K' || s.fgAtt > 0;
    });

    const getSortVal = (p: Player): number => {
      const s = p.stats;
      if (playerSortKey === 'passYards') return s.passYards;
      if (playerSortKey === 'passTDs') return s.passTDs;
      if (playerSortKey === 'interceptionsThrown') return s.interceptionsThrown;
      if (playerSortKey === 'rushYards') return s.rushYards;
      if (playerSortKey === 'rushTDs') return s.rushTDs;
      if (playerSortKey === 'recYards') return s.recYards;
      if (playerSortKey === 'receptions') return s.receptions;
      if (playerSortKey === 'recTDs') return s.recTDs;
      if (playerSortKey === 'tackles') return s.tackles;
      if (playerSortKey === 'sacks') return s.sacks;
      if (playerSortKey === 'interceptions') return s.interceptions;
      if (playerSortKey === 'forcedFumbles') return s.forcedFumbles;
      if (playerSortKey === 'fgMade') return s.fgMade;
      // Category default
      if (statCategory === 'passing') return s.passYards * 10 + p.overall * 0.01;
      if (statCategory === 'rushing') return s.rushYards * 10 + p.overall * 0.01;
      if (statCategory === 'receiving') return s.recYards * 10 + p.overall * 0.01;
      if (statCategory === 'defense') return s.sacks * 15 + s.interceptions * 18 + s.tackles + p.overall * 0.01;
      return s.fgMade * 10 + p.overall * 0.01;
    };

    pool = [...pool].sort((a, b) => getSortVal(b.player) - getSortVal(a.player));
    return pool.slice(0, 45);
  }, [allLeaguePlayers, statCategory, playerSearch, playerTeamFilter, playerSortKey]);

  const sortedTeamStats = useMemo(() => {
    return [...teamAggStats].sort((a, b) => {
      const av = Number(a[teamSortKey] ?? 0);
      const bv = Number(b[teamSortKey] ?? 0);
      return teamSortAsc ? av - bv : bv - av;
    });
  }, [teamAggStats, teamSortKey, teamSortAsc]);

  const toggleTeamSort = (key: keyof TeamAggStats, defaultAsc: boolean = false) => {
    if (teamSortKey === key) setTeamSortAsc(!teamSortAsc);
    else {
      setTeamSortKey(key);
      setTeamSortAsc(defaultAsc);
    }
  };

  const weekGames = schedule.filter(g => g.week === scheduleWeek);

  const badgeStyle = (cat: LeagueNewsCategory) => {
    if (cat === 'transaction') return 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]/45';
    if (cat === 'award') return 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/45';
    if (cat === 'upset') return 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]/45';
    return 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]';
  };

  return (
    <div className="space-y-5 pb-12">
      {/* League HQ Header */}
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            NFL LEAGUE HQ // {seasonYear} SEASON · WEEK {String(currentWeek).padStart(2, '0')}
          </span>
          <h2 className="font-display text-3xl font-bold text-[#14171A] flex items-center gap-2.5 leading-none mt-0.5">
            <Newspaper className="w-6 h-6 text-[#C81E35]" />
            <span>LEAGUE NEWS, STANDINGS &amp; STATS</span>
          </h2>
          <p className="text-xs text-[#4E565E] mt-1">
            Monitor breaking wire transactions, weekly awards, division &amp; playoff races, and leaguewide player &amp; team statistical leaders.
          </p>
        </div>

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'news', label: 'News & Wire', icon: <Newspaper className="w-3.5 h-3.5" /> },
              { id: 'standings', label: 'Standings', icon: <Trophy className="w-3.5 h-3.5" /> },
              { id: 'playerStats', label: 'Player Leaders', icon: <Users className="w-3.5 h-3.5" /> },
              { id: 'teamStats', label: 'Team Stats', icon: <BarChart3 className="w-3.5 h-3.5" /> },
              { id: 'schedule', label: 'Scoreboard', icon: <Calendar className="w-3.5 h-3.5" /> },
            ] as { id: LeagueSubTab; label: string; icon: React.ReactNode }[]
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-[2px] font-heading text-xs font-bold uppercase border transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9]'
                  : 'bg-[#FAFBF9] border-[#1C2127]/40 text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: LEAGUE NEWS & TRANSACTIONS WIRE */}
      {activeTab === 'news' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left 2 Cols: Headlines & Transactions Feed */}
          <div className="lg:col-span-2 space-y-4">
            <div className="draft-panel p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All Wire (${leagueNews.length})` },
                    { id: 'transaction', label: `Transactions (${leagueNews.filter(n => n.category === 'transaction').length})` },
                    { id: 'award', label: `Awards (${leagueNews.filter(n => n.category === 'award').length})` },
                    { id: 'upset', label: `Upsets (${leagueNews.filter(n => n.category === 'upset').length})` },
                    { id: 'headline', label: `Headlines (${leagueNews.filter(n => n.category === 'headline').length})` },
                  ] as { id: 'all' | LeagueNewsCategory; label: string }[]
                ).map(pill => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setNewsFilter(pill.id)}
                    className={`px-2.5 py-1 rounded-[2px] font-tech text-[10px] font-bold uppercase border transition-colors cursor-pointer ${
                      newsFilter === pill.id
                        ? 'bg-[#1D4ED8] text-[#FAFBF9] border-[#1D4ED8]'
                        : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              <span className="font-tech text-[10px] text-[#737D87] uppercase">
                LIVE FRONT OFFICE FEED
              </span>
            </div>

            {filteredNews.length === 0 ? (
              <div className="draft-panel p-8 text-center text-xs text-[#4E565E]">
                No items in this category yet. Simulate weeks, sign free agents, or execute trades to populate the wire.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNews.map(item => {
                  const involvedTeams = item.teamIds
                    .map(id => teamsById.get(id))
                    .filter((t): t is Team => Boolean(t));
                  const involvesUser = item.teamIds.includes(userTeamId);

                  return (
                    <div
                      key={item.id}
                      className={`draft-panel p-4 transition-colors ${
                        involvesUser ? 'border-l-4 border-l-[#1D4ED8]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`font-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px] border ${badgeStyle(item.category)}`}>
                              {item.badge}
                            </span>
                            <span className="font-tech text-[10px] text-[#737D87] uppercase">
                              {item.seasonYear} · WEEK {item.week}
                            </span>
                            {involvesUser && (
                              <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8] text-[#FAFBF9]">
                                YOUR TEAM
                              </span>
                            )}
                          </div>
                          <h3 className="font-heading text-sm font-extrabold uppercase text-[#14171A] leading-snug">
                            {item.headline}
                          </h3>
                          <p className="text-xs text-[#4E565E] leading-relaxed">
                            {item.summary}
                          </p>
                        </div>

                        {involvedTeams.length > 0 && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {involvedTeams.slice(0, 2).map(t => (
                              <TeamLogo key={t.id} team={t} size="sm" />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Col: Quick League Leaders & Top Contenders */}
          <div className="space-y-4">
            <div className="draft-panel overflow-hidden">
              <div className="draft-band px-4 py-2.5 flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#C81E35]" />
                  <span>NFL Stat Leaders Snapshot</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('playerStats')}
                  className="font-tech text-[10px] font-bold text-[#1D4ED8] hover:underline uppercase cursor-pointer"
                >
                  Full Board →
                </button>
              </div>
              <div className="divide-y divide-[#C8D0C5] text-xs">
                {[
                  {
                    label: 'PASSING YDS',
                    item: quickLeaders.passLeader,
                    stat: quickLeaders.passLeader ? `${quickLeaders.passLeader.player.stats.passYards} YDS · ${quickLeaders.passLeader.player.stats.passTDs} TD` : '—',
                  },
                  {
                    label: 'RUSHING YDS',
                    item: quickLeaders.rushLeader,
                    stat: quickLeaders.rushLeader ? `${quickLeaders.rushLeader.player.stats.rushYards} YDS · ${quickLeaders.rushLeader.player.stats.rushTDs} TD` : '—',
                  },
                  {
                    label: 'RECEIVING YDS',
                    item: quickLeaders.recLeader,
                    stat: quickLeaders.recLeader ? `${quickLeaders.recLeader.player.stats.recYards} YDS · ${quickLeaders.recLeader.player.stats.recTDs} TD` : '—',
                  },
                  {
                    label: 'SACKS',
                    item: quickLeaders.sackLeader,
                    stat: quickLeaders.sackLeader ? `${quickLeaders.sackLeader.player.stats.sacks} SCK · ${quickLeaders.sackLeader.player.stats.tackles} TKL` : '—',
                  },
                  {
                    label: 'INTERCEPTIONS',
                    item: quickLeaders.intLeader,
                    stat: quickLeaders.intLeader ? `${quickLeaders.intLeader.player.stats.interceptions} INT · ${quickLeaders.intLeader.player.stats.tackles} TKL` : '—',
                  },
                ].map(row => (
                  <div key={row.label} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-tech text-[9px] font-bold uppercase text-[#737D87]">{row.label}</div>
                      {row.item ? (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <TeamLogo team={row.item.team} size="xs" />
                          <span className="font-heading font-bold uppercase text-[#14171A] truncate">
                            {row.item.player.name}
                          </span>
                        </div>
                      ) : (
                        <div className="font-tech text-[11px] text-[#737D87] mt-0.5">Sim Week 1 to populate</div>
                      )}
                    </div>
                    <div className="font-tech text-[11px] font-bold text-[#1D4ED8] shrink-0">{row.stat}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Power / Record Top 6 */}
            <div className="draft-panel overflow-hidden">
              <div className="draft-band px-4 py-2.5 flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#C81E35]" />
                  <span>Top League Records</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('standings')}
                  className="font-tech text-[10px] font-bold text-[#1D4ED8] hover:underline uppercase cursor-pointer"
                >
                  Standings →
                </button>
              </div>
              <div className="divide-y divide-[#C8D0C5] text-xs">
                {[...teams]
                  .sort((a, b) => {
                    if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
                    return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
                  })
                  .slice(0, 6)
                  .map((t, idx) => {
                    const diff = t.record.pointsFor - t.record.pointsAgainst;
                    return (
                      <div
                        key={t.id}
                        className={`px-4 py-2 flex items-center justify-between ${t.id === userTeamId ? 'bg-[#1D4ED8]/8' : ''}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-tech text-[10px] font-bold text-[#737D87] w-4">#{idx + 1}</span>
                          <TeamLogo team={t} size="xs" />
                          <span className="font-heading font-bold uppercase text-[#14171A] truncate">{t.name}</span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 font-tech text-[11px]">
                          <span className={diff >= 0 ? 'text-[#15803D]' : 'text-[#C81E35]'}>
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                          <span className="font-bold text-[#14171A]">
                            {t.record.wins}-{t.record.losses}
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STANDINGS & PLAYOFF PICTURE */}
      {activeTab === 'standings' && (
        <div className="space-y-5">
          <div className="flex items-center gap-2 w-fit">
            {(['AFC', 'NFC'] as Conference[]).map(conf => (
              <button
                type="button"
                key={conf}
                onClick={() => setSelectedConf(conf)}
                className={`px-4 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase border-[1.5px] transition-all cursor-pointer ${
                  selectedConf === conf
                    ? conf === 'AFC'
                      ? 'bg-[#C81E35] border-[#C81E35] text-[#FAFBF9]'
                      : 'bg-[#1D4ED8] border-[#1D4ED8] text-[#FAFBF9]'
                    : 'bg-[#FAFBF9] border-[#C8D0C5] text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
                }`}
              >
                {conf} Conference
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* 4 Divisions */}
            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              {divisions.map(div => {
                const divTeams = getDivisionTeams(selectedConf, div);
                return (
                  <div key={div} className="draft-panel overflow-hidden">
                    <div className="draft-band px-4 py-2.5 font-heading font-bold text-xs text-[#14171A] uppercase tracking-wider flex items-center justify-between">
                      <span>{selectedConf} {div}</span>
                      <span className="font-tech text-[10px] text-[#4E565E]">PF / PA &nbsp;|&nbsp; DIFF &nbsp;|&nbsp; W-L</span>
                    </div>

                    <div className="divide-y divide-[#C8D0C5]">
                      {divTeams.map((team, idx) => {
                        const diff = team.record.pointsFor - team.record.pointsAgainst;
                        const isUser = team.id === userTeamId;
                        return (
                          <div
                            key={team.id}
                            className={`px-4 py-2.5 flex items-center justify-between transition-colors text-xs ${
                              isUser ? 'bg-[#1D4ED8]/8' : 'hover:bg-[#F2F4F0]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-tech font-bold text-[#737D87] w-4">{idx + 1}</span>
                              <TeamLogo team={team} size="sm" />
                              <span className="font-heading font-bold uppercase text-[#14171A] truncate">
                                {team.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-right shrink-0">
                              <div className="font-tech text-[10px] text-[#737D87] hidden sm:block">
                                {team.record.pointsFor}-{team.record.pointsAgainst}
                              </div>
                              <div className={`font-tech text-[11px] font-semibold w-9 ${diff > 0 ? 'text-[#15803D]' : diff < 0 ? 'text-[#C81E35]' : 'text-[#4E565E]'}`}>
                                {diff > 0 ? `+${diff}` : diff}
                              </div>
                              <div className="font-tech font-bold text-[#14171A] text-sm w-11">
                                {team.record.wins}-{team.record.losses}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Playoff Picture (Seeds 1-7 + In The Hunt) */}
            <div className="draft-panel overflow-hidden h-fit">
              <div className="draft-band px-4 py-2.5 flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-[#C81E35]" />
                  <span>{selectedConf} Playoff Picture</span>
                </span>
                <span className="font-tech text-[10px] text-[#4E565E]">7 SEEDS</span>
              </div>
              <div className="divide-y divide-[#C8D0C5] text-xs">
                {[...conferenceSeeds.divWinners, ...conferenceSeeds.wildCards].map((t, idx) => (
                  <div
                    key={t.id}
                    className={`px-4 py-2 flex items-center justify-between ${
                      t.id === userTeamId ? 'bg-[#1D4ED8]/10' : ''
                    } ${idx === 3 ? 'border-b-2 border-b-[#1C2127]' : ''}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-tech text-[10px] font-bold w-5 h-5 rounded-[2px] flex items-center justify-center ${
                          idx === 0
                            ? 'bg-[#B45309] text-[#FAFBF9]'
                            : idx < 4
                              ? 'bg-[#14171A] text-[#FAFBF9]'
                              : 'bg-[#E7EBE4] text-[#14171A]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <TeamLogo team={t} size="xs" />
                      <div className="min-w-0">
                        <div className="font-heading font-bold uppercase text-[#14171A] truncate">{t.name}</div>
                        <div className="font-tech text-[9px] text-[#737D87] uppercase">
                          {idx === 0 ? '1ST ROUND BYE' : idx < 4 ? `${t.division} LEADER` : 'WILD CARD'}
                        </div>
                      </div>
                    </div>
                    <span className="font-tech font-bold text-[#14171A] shrink-0">
                      {t.record.wins}-{t.record.losses}
                    </span>
                  </div>
                ))}
                <div className="bg-[#E7EBE4] px-4 py-1.5 font-tech text-[9px] font-bold uppercase text-[#4E565E]">
                  ON THE BUBBLE / IN THE HUNT
                </div>
                {conferenceSeeds.inTheHunt.map((t, idx) => (
                  <div key={t.id} className="px-4 py-2 flex items-center justify-between opacity-80">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-tech text-[10px] text-[#737D87] w-5 text-center">{idx + 8}</span>
                      <TeamLogo team={t} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#4E565E] truncate">{t.name}</span>
                    </div>
                    <span className="font-tech text-[#4E565E] shrink-0">
                      {t.record.wins}-{t.record.losses}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LEAGUEWIDE PLAYER STATS LEADERS */}
      {activeTab === 'playerStats' && (
        <div className="space-y-4">
          <div className="draft-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'passing', label: 'Passing' },
                  { id: 'rushing', label: 'Rushing' },
                  { id: 'receiving', label: 'Receiving' },
                  { id: 'defense', label: 'Defense' },
                  { id: 'kicking', label: 'Kicking' },
                ] as { id: PlayerStatCategory; label: string }[]
              ).map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setStatCategory(cat.id);
                    setPlayerSortKey('default');
                  }}
                  className={`px-3 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase border transition-colors cursor-pointer ${
                    statCategory === cat.id
                      ? 'bg-[#1D4ED8] text-[#FAFBF9] border-[#1D4ED8]'
                      : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={playerTeamFilter}
                onChange={e => setPlayerTeamFilter(e.target.value)}
                className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-2.5 py-1.5 font-tech text-xs text-[#14171A]"
              >
                <option value="ALL">All 32 Teams</option>
                {[...teams]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#737D87] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={playerSearch}
                  onChange={e => setPlayerSearch(e.target.value)}
                  placeholder="Search player..."
                  className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] pl-8 pr-3 py-1.5 font-tech text-xs text-[#14171A] w-44"
                />
              </div>
            </div>
          </div>

          <div className="draft-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#E7EBE4] border-b-[1.5px] border-[#1C2127] font-tech text-[10px] font-bold uppercase text-[#4E565E]">
                  <tr>
                    <th className="py-2.5 px-3 w-10">RK</th>
                    <th className="py-2.5 px-3">PLAYER</th>
                    <th className="py-2.5 px-3">TEAM</th>
                    <th className="py-2.5 px-2 text-center">GP</th>
                    {statCategory === 'passing' && (
                      <>
                        <th className="py-2.5 px-3 text-right">CMP/ATT</th>
                        <th className="py-2.5 px-3 text-right">CMP%</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('passYards')}>PASS YDS ▾</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('passTDs')}>TD ▾</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('interceptionsThrown')}>INT ▾</th>
                        <th className="py-2.5 px-3 text-right">RUSH YDS</th>
                      </>
                    )}
                    {statCategory === 'rushing' && (
                      <>
                        <th className="py-2.5 px-3 text-right">CAR</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('rushYards')}>RUSH YDS ▾</th>
                        <th className="py-2.5 px-3 text-right">YPC</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('rushTDs')}>TD ▾</th>
                        <th className="py-2.5 px-3 text-right">REC YDS</th>
                      </>
                    )}
                    {statCategory === 'receiving' && (
                      <>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('receptions')}>REC ▾</th>
                        <th className="py-2.5 px-3 text-right">TGT</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('recYards')}>REC YDS ▾</th>
                        <th className="py-2.5 px-3 text-right">YPR</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('recTDs')}>TD ▾</th>
                      </>
                    )}
                    {statCategory === 'defense' && (
                      <>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('tackles')}>TKL ▾</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('sacks')}>SACKS ▾</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('interceptions')}>INT ▾</th>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('forcedFumbles')}>FF ▾</th>
                      </>
                    )}
                    {statCategory === 'kicking' && (
                      <>
                        <th className="py-2.5 px-3 text-right cursor-pointer hover:text-[#14171A]" onClick={() => setPlayerSortKey('fgMade')}>FG MADE ▾</th>
                        <th className="py-2.5 px-3 text-right">FG ATT</th>
                        <th className="py-2.5 px-3 text-right">FG%</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8D0C5]">
                  {playerLeaders.map(({ player, team }, idx) => {
                    const s = player.stats;
                    const isUser = team.id === userTeamId;
                    const cmpPct = (s.passAttempts || 0) > 0 ? (((s.passCompletions || 0) / (s.passAttempts || 1)) * 100).toFixed(1) : '0.0';
                    const ypc = s.rushAttempts > 0 ? (s.rushYards / s.rushAttempts).toFixed(1) : '0.0';
                    const ypr = s.receptions > 0 ? (s.recYards / s.receptions).toFixed(1) : '0.0';
                    const fgPct = s.fgAtt > 0 ? ((s.fgMade / s.fgAtt) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={player.id} className={isUser ? 'bg-[#1D4ED8]/8' : 'hover:bg-[#F2F4F0]'}>
                        <td className="py-2.5 px-3 font-tech font-bold text-[#737D87]">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-heading font-bold uppercase text-[#14171A]">{player.name}</span>
                          <span className="font-tech text-[10px] text-[#737D87] ml-1.5">
                            {player.position} · AGE {player.age} · {player.overall} OVR
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <TeamLogo team={team} size="xs" />
                            <span className="font-tech text-[11px] font-bold text-[#4E565E]">{team.abbreviation}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-tech text-[#4E565E]">{s.gamesPlayed}</td>
                        {statCategory === 'passing' && (
                          <>
                            <td className="py-2.5 px-3 text-right font-tech">{s.passCompletions || 0}/{s.passAttempts || 0}</td>
                            <td className="py-2.5 px-3 text-right font-tech">{cmpPct}%</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#14171A]">{s.passYards}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#15803D]">{s.passTDs}</td>
                            <td className="py-2.5 px-3 text-right font-tech text-[#C81E35]">{s.interceptionsThrown}</td>
                            <td className="py-2.5 px-3 text-right font-tech text-[#4E565E]">{s.rushYards}</td>
                          </>
                        )}
                        {statCategory === 'rushing' && (
                          <>
                            <td className="py-2.5 px-3 text-right font-tech">{s.rushAttempts}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#14171A]">{s.rushYards}</td>
                            <td className="py-2.5 px-3 text-right font-tech">{ypc}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#15803D]">{s.rushTDs}</td>
                            <td className="py-2.5 px-3 text-right font-tech text-[#4E565E]">{s.recYards}</td>
                          </>
                        )}
                        {statCategory === 'receiving' && (
                          <>
                            <td className="py-2.5 px-3 text-right font-tech font-bold">{s.receptions}</td>
                            <td className="py-2.5 px-3 text-right font-tech text-[#4E565E]">{s.targets}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#14171A]">{s.recYards}</td>
                            <td className="py-2.5 px-3 text-right font-tech">{ypr}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#15803D]">{s.recTDs}</td>
                          </>
                        )}
                        {statCategory === 'defense' && (
                          <>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#14171A]">{s.tackles}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#C81E35]">{s.sacks}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#1D4ED8]">{s.interceptions}</td>
                            <td className="py-2.5 px-3 text-right font-tech text-[#B45309]">{s.forcedFumbles}</td>
                          </>
                        )}
                        {statCategory === 'kicking' && (
                          <>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#14171A]">{s.fgMade}</td>
                            <td className="py-2.5 px-3 text-right font-tech">{s.fgAtt}</td>
                            <td className="py-2.5 px-3 text-right font-tech font-bold text-[#15803D]">{fgPct}%</td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LEAGUEWIDE TEAM STATS & RANKINGS */}
      {activeTab === 'teamStats' && (
        <div className="draft-panel overflow-hidden">
          <div className="draft-band px-4 py-2.5 flex items-center justify-between flex-wrap gap-2">
            <span className="font-heading text-xs font-bold uppercase text-[#14171A]">
              32-Team Statistical Rankings (Click Any Column to Sort)
            </span>
            <span className="font-tech text-[10px] text-[#4E565E] uppercase flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" />
              SORTED BY {String(teamSortKey).toUpperCase()} ({teamSortAsc ? 'ASC' : 'DESC'})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E7EBE4] border-b-[1.5px] border-[#1C2127] font-tech text-[10px] font-bold uppercase text-[#4E565E]">
                <tr>
                  <th className="py-2.5 px-3 w-10">RK</th>
                  <th className="py-2.5 px-3">FRANCHISE</th>
                  <th className="py-2.5 px-2.5 text-center cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('wins')}>REC</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('pfPg')}>PF/G</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('paPg', true)}>PA/G</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('diff')}>DIFF</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('offYpg')}>OFF YPG</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('passYpg')}>PASS YPG</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('rushYpg')}>RUSH YPG</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('defYpg', true)}>DEF YPG</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('sacks')}>SACKS</th>
                  <th className="py-2.5 px-2.5 text-right cursor-pointer hover:text-[#14171A]" onClick={() => toggleTeamSort('toDiff')}>TO DIFF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8D0C5]">
                {sortedTeamStats.map((row, idx) => {
                  const isUser = row.team.id === userTeamId;
                  return (
                    <tr key={row.team.id} className={isUser ? 'bg-[#1D4ED8]/8' : 'hover:bg-[#F2F4F0]'}>
                      <td className="py-2.5 px-3 font-tech font-bold text-[#737D87]">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <TeamLogo team={row.team} size="xs" />
                          <span className="font-heading font-bold uppercase text-[#14171A]">{row.team.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-tech font-bold text-[#14171A]">{row.wins}-{row.losses}</td>
                      <td className="py-2.5 px-2.5 text-right font-tech font-bold text-[#15803D]">{row.pfPg.toFixed(1)}</td>
                      <td className="py-2.5 px-2.5 text-right font-tech text-[#C81E35]">{row.paPg.toFixed(1)}</td>
                      <td className={`py-2.5 px-2.5 text-right font-tech font-bold ${row.diff >= 0 ? 'text-[#15803D]' : 'text-[#C81E35]'}`}>
                        {row.diff > 0 ? `+${row.diff}` : row.diff}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-tech font-bold text-[#14171A]">{row.offYpg.toFixed(1)}</td>
                      <td className="py-2.5 px-2.5 text-right font-tech text-[#4E565E]">{row.passYpg.toFixed(1)}</td>
                      <td className="py-2.5 px-2.5 text-right font-tech text-[#4E565E]">{row.rushYpg.toFixed(1)}</td>
                      <td className="py-2.5 px-2.5 text-right font-tech font-bold text-[#1D4ED8]">{row.defYpg.toFixed(1)}</td>
                      <td className="py-2.5 px-2.5 text-right font-tech">{row.sacks}</td>
                      <td className={`py-2.5 px-2.5 text-right font-tech font-bold ${row.toDiff > 0 ? 'text-[#15803D]' : row.toDiff < 0 ? 'text-[#C81E35]' : 'text-[#4E565E]'}`}>
                        {row.toDiff > 0 ? `+${row.toDiff}` : row.toDiff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: WEEKLY SCOREBOARD & SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="draft-panel overflow-hidden">
          <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider">
              Week {String(scheduleWeek).padStart(2, '0')} League Scoreboard
            </h3>
            <div className="flex items-center gap-2">
              <label className="font-tech text-[10px] font-bold uppercase text-[#4E565E]">Browse Week:</label>
              <select
                value={scheduleWeek}
                onChange={e => setScheduleWeek(Number(e.target.value))}
                className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-2.5 py-1 font-tech text-xs font-bold text-[#14171A]"
              >
                {Array.from({ length: 18 }, (_, i) => i + 1).map(w => (
                  <option key={w} value={w}>
                    Week {w} {w === currentWeek ? '(Current)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {weekGames.map(game => {
              const home = teamsById.get(game.homeTeamId);
              const away = teamsById.get(game.awayTeamId);
              if (!home || !away) return null;
              const isUserGame = home.id === userTeamId || away.id === userTeamId;

              return (
                <div
                  key={game.id}
                  className={`draft-subpanel p-3.5 flex items-center justify-between gap-3 ${
                    isUserGame ? 'border-l-4 border-l-[#1D4ED8]' : ''
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <TeamLogo team={away} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#14171A] text-xs truncate">
                        {away.name} <span className="font-tech text-[#4E565E]">({away.record.wins}-{away.record.losses})</span>
                      </span>
                      {game.boxScore && (
                        <span className={`font-tech font-bold ml-auto ${game.boxScore.awayScore > game.boxScore.homeScore ? 'text-[#15803D]' : 'text-[#14171A]'}`}>
                          {game.boxScore.awayScore}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <TeamLogo team={home} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#14171A] text-xs truncate">
                        {home.name} <span className="font-tech text-[#4E565E]">({home.record.wins}-{home.record.losses})</span>
                      </span>
                      {game.boxScore && (
                        <span className={`font-tech font-bold ml-auto ${game.boxScore.homeScore > game.boxScore.awayScore ? 'text-[#15803D]' : 'text-[#14171A]'}`}>
                          {game.boxScore.homeScore}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border ${
                        game.isCompleted
                          ? 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                          : 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]'
                      }`}
                    >
                      {game.isCompleted ? 'FINAL' : 'UPCOMING'}
                    </span>
                    <div className="font-tech text-[10px] text-[#737D87] mt-1">{game.weather}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

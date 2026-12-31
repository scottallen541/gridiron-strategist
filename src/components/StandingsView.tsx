import React, { useState } from 'react';
import { Team, Conference, Division, formatRecord, getWinPct } from '../types/team';
import { ScheduledGame } from '../types/game';
import { TeamLogo } from './TeamLogo';
import { Trophy } from 'lucide-react';

interface StandingsViewProps {
  teams: Team[];
  schedule: ScheduledGame[];
  currentWeek: number;
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  teams,
  schedule,
  currentWeek,
}) => {
  const [activeTab, setActiveTab] = useState<'standings' | 'schedule'>('standings');
  const [selectedConf, setSelectedConf] = useState<Conference>('AFC');

  const divisions: Division[] = ['East', 'North', 'South', 'West'];

  const getDivisionTeams = (conf: Conference, div: Division) => {
    return teams
      .filter(t => t.conference === conf && t.division === div)
      .sort((a, b) => {
        const pctDiff = getWinPct(b.record) - getWinPct(a.record);
        if (Math.abs(pctDiff) > 0.0001) return pctDiff;
        if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
        return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
      });
  };

  const weekGames = schedule.filter(g => g.week === currentWeek);

  return (
    <div className="space-y-6 pb-12">

      {/* Standings Header */}
      <div className="draft-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            LEAGUE LEDGER // WEEK {String(currentWeek).padStart(2, '0')}
          </span>
          <h2 className="font-display text-3xl font-bold text-[#14171A] flex items-center gap-2.5 leading-none mt-0.5">
            <Trophy className="w-6 h-6 text-[#C81E35]" />
            <span>NFL STANDINGS &amp; SCHEDULE</span>
          </h2>
          <p className="text-xs text-[#4E565E] mt-1">
            Track division races, point differentials, and week-by-week league results across all 32 franchises.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('standings')}
            className={`px-3.5 py-2 rounded-[2px] font-heading text-xs font-bold uppercase border transition-all cursor-pointer ${
              activeTab === 'standings'
                ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9]'
                : 'bg-[#FAFBF9] border-[#1C2127]/40 text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
            }`}
          >
            Division Standings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-3.5 py-2 rounded-[2px] font-heading text-xs font-bold uppercase border transition-all cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9]'
                : 'bg-[#FAFBF9] border-[#1C2127]/40 text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
            }`}
          >
            Weekly Schedule
          </button>
        </div>
      </div>

      {activeTab === 'standings' ? (
        <div className="space-y-5">
          {/* Conference Toggle */}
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

          {/* 4 Divisions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {divisions.map(div => {
              const divTeams = getDivisionTeams(selectedConf, div);
              return (
                <div key={div} className="draft-panel overflow-hidden">
                  <div className="draft-band px-4 py-2.5 font-heading font-bold text-xs text-[#14171A] uppercase tracking-wider flex items-center justify-between">
                    <span>{selectedConf} {div}</span>
                    <span className="font-tech text-[10px] text-[#4E565E]">DIFF &nbsp;|&nbsp; REC</span>
                  </div>

                  <div className="divide-y divide-[#C8D0C5]">
                    {divTeams.map((team, idx) => {
                      const diff = team.record.pointsFor - team.record.pointsAgainst;
                      return (
                        <div key={team.id} className="px-4 py-2.5 flex items-center justify-between hover:bg-[#F2F4F0] transition-colors text-xs">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-tech font-bold text-[#737D87] w-4">{idx + 1}</span>
                            <TeamLogo team={team} size="sm" />
                            <span className="font-heading font-bold uppercase text-[#14171A] truncate">{team.name}</span>
                          </div>

                          <div className="flex items-center gap-4 text-right shrink-0">
                            <div className={`font-tech text-[11px] font-semibold w-10 ${diff > 0 ? 'text-[#15803D]' : diff < 0 ? 'text-[#C81E35]' : 'text-[#4E565E]'}`}>
                              {diff > 0 ? `+${diff}` : diff}
                            </div>
                            <div className="font-tech font-bold text-[#14171A] text-sm min-w-[3.25rem]">
                              {formatRecord(team.record)}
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
        </div>
      ) : (
        /* SCHEDULE VIEW */
        <div className="draft-panel overflow-hidden">
          <div className="draft-band px-5 py-2.5 flex items-center justify-between">
            <h3 className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider">
              Week {String(currentWeek).padStart(2, '0')} League Matchups
            </h3>
            <span className="font-tech text-[10px] font-bold text-[#4E565E]">{weekGames.length} GAMES SCHEDULED</span>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {weekGames.map(game => {
              const home = teams.find(t => t.id === game.homeTeamId);
              const away = teams.find(t => t.id === game.awayTeamId);
              if (!home || !away) return null;

              return (
                <div key={game.id} className="draft-subpanel p-3.5 flex items-center justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <TeamLogo team={away} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#14171A] text-xs truncate">
                        {away.name} <span className="font-tech text-[#4E565E]">({formatRecord(away.record)})</span>
                      </span>
                      {game.boxScore && <span className="font-tech font-bold text-[#14171A] ml-auto">{game.boxScore.awayScore}</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      <TeamLogo team={home} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#14171A] text-xs truncate">
                        {home.name} <span className="font-tech text-[#4E565E]">({formatRecord(home.record)})</span>
                      </span>
                      {game.boxScore && <span className="font-tech font-bold text-[#14171A] ml-auto">{game.boxScore.homeScore}</span>}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border ${
                      game.isCompleted
                        ? 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                        : 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]'
                    }`}>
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

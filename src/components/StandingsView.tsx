import React, { useState } from 'react';
import { Team, Conference, Division } from '../types/team';
import { ScheduledGame } from '../types/game';
import { Trophy, Calendar, Shield, ChevronRight } from 'lucide-react';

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
        if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
        return (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);
      });
  };

  const weekGames = schedule.filter(g => g.week === currentWeek);

  return (
    <div className="space-y-6 pb-12">
      
      {/* Standings Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            <span>NFL Standings & Season Schedule</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Track division races, playoff wildcard spots, and week-by-week league results.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('standings')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'standings' ? 'bg-blue-600 text-white shadow' : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Division Standings
          </button>
          <button
            onClick={() => setActiveTab('schedule')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'schedule' ? 'bg-blue-600 text-white shadow' : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Weekly Schedule
          </button>
        </div>
      </div>

      {activeTab === 'standings' ? (
        <div className="space-y-6">
          {/* Conference Toggle */}
          <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-800 rounded-xl p-2 w-fit">
            {(['AFC', 'NFC'] as Conference[]).map(conf => (
              <button
                key={conf}
                onClick={() => setSelectedConf(conf)}
                className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${
                  selectedConf === conf
                    ? conf === 'AFC' ? 'bg-rose-600 text-white shadow' : 'bg-blue-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {conf} Conference
              </button>
            ))}
          </div>

          {/* 4 Divisions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {divisions.map(div => {
              const divTeams = getDivisionTeams(selectedConf, div);
              return (
                <div key={div} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
                  <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-800 font-black text-xs text-white uppercase tracking-wider flex items-center justify-between">
                    <span>{selectedConf} {div}</span>
                    <span className="text-[10px] text-slate-500 font-semibold">W - L</span>
                  </div>

                  <div className="divide-y divide-slate-800/60">
                    {divTeams.map((team, idx) => {
                      const diff = team.record.pointsFor - team.record.pointsAgainst;
                      return (
                        <div key={team.id} className="p-3 flex items-center justify-between hover:bg-slate-800/40 transition-colors text-xs">
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-slate-500 w-4">{idx + 1}</span>
                            <div 
                              className="w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs text-white shadow-sm"
                              style={{ backgroundColor: team.colors.primary }}
                            >
                              {team.abbreviation}
                            </div>
                            <span className="font-extrabold text-white">{team.name}</span>
                          </div>

                          <div className="flex items-center gap-4 text-right">
                            <div className="text-slate-400 text-[11px]">
                              {diff > 0 ? `+${diff}` : diff}
                            </div>
                            <div className="font-black text-white text-sm w-12">
                              {team.record.wins} - {team.record.losses}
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
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">
              Week {currentWeek} League Matchups
            </h3>
            <span className="text-xs font-semibold text-slate-400">{weekGames.length} Games Scheduled</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {weekGames.map(game => {
              const home = teams.find(t => t.id === game.homeTeamId);
              const away = teams.find(t => t.id === game.awayTeamId);
              if (!home || !away) return null;

              return (
                <div key={game.id} className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] text-white" style={{ backgroundColor: away.colors.primary }}>
                        {away.abbreviation}
                      </div>
                      <span className="font-bold text-white text-xs">{away.name} ({away.record.wins}-{away.record.losses})</span>
                      {game.boxScore && <span className="font-black text-white ml-auto">{game.boxScore.awayScore}</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] text-white" style={{ backgroundColor: home.colors.primary }}>
                        {home.abbreviation}
                      </div>
                      <span className="font-bold text-white text-xs">{home.name} ({home.record.wins}-{home.record.losses})</span>
                      {game.boxScore && <span className="font-black text-white ml-auto">{game.boxScore.homeScore}</span>}
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                      game.isCompleted ? 'bg-slate-700 text-slate-300' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    }`}>
                      {game.isCompleted ? 'FINAL' : 'UPCOMING'}
                    </span>
                    <div className="text-[10px] text-slate-500 mt-1">{game.weather}</div>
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

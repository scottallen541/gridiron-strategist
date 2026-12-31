import React, { useMemo, useState } from 'react';
import { Team } from '../types/team';
import { PlayEvent } from '../types/game';
import { TeamLogo } from './TeamLogo';
import { BarChart3, Clock, ListOrdered } from 'lucide-react';

interface LiveBoxScoreProps {
  homeTeam: Team;
  awayTeam: Team;
  playsUpToNow: PlayEvent[];
  currentQuarter: number;
  phase: 'first_half' | 'halftime' | 'second_half' | 'final';
}

interface AggregatedPlayerRow {
  playerId: string;
  playerName: string;
  position: string;
  teamId: string;
  passAttempts: number;
  passCompletions: number;
  passYards: number;
  passTDs: number;
  interceptionsThrown: number;
  rushAttempts: number;
  rushYards: number;
  rushTDs: number;
  targets: number;
  receptions: number;
  recYards: number;
  recTDs: number;
  tackles: number;
  sacks: number;
  interceptions: number;
  forcedFumbles: number;
  fgMade: number;
  fgAtt: number;
}

const formatTop = (secs: number) =>
  `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, '0')}`;

export const LiveBoxScore: React.FC<LiveBoxScoreProps> = ({
  homeTeam,
  awayTeam,
  playsUpToNow,
  currentQuarter,
  phase,
}) => {
  const [selectedTeamTab, setSelectedTeamTab] = useState<'home' | 'away'>('home');
  const [activeSubView, setActiveSubView] = useState<'boxscore' | 'playbyplay'>('boxscore');

  const liveData = useMemo(() => {
    const homeQ = [0, 0, 0, 0, 0];
    const awayQ = [0, 0, 0, 0, 0];
    let hasOt = false;
    let homePassYds = 0;
    let awayPassYds = 0;
    let homeRushYds = 0;
    let awayRushYds = 0;
    let homeFirstDowns = 0;
    let awayFirstDowns = 0;
    let homeSacks = 0; // Sacks recorded BY home defense
    let awaySacks = 0; // Sacks recorded BY away defense
    let homeTurnovers = 0; // Turnovers committed BY home offense
    let awayTurnovers = 0; // Turnovers committed BY away offense
    let homeTopSecs = 0;
    let awayTopSecs = 0;
    let homePlays = 0;
    let awayPlays = 0;

    const playerMap = new Map<string, AggregatedPlayerRow>();

    const getRow = (d: { playerId: string; playerName: string; position: string; teamId: string }) => {
      let row = playerMap.get(d.playerId);
      if (!row) {
        row = {
          playerId: d.playerId,
          playerName: d.playerName,
          position: d.position,
          teamId: d.teamId,
          passAttempts: 0,
          passCompletions: 0,
          passYards: 0,
          passTDs: 0,
          interceptionsThrown: 0,
          rushAttempts: 0,
          rushYards: 0,
          rushTDs: 0,
          targets: 0,
          receptions: 0,
          recYards: 0,
          recTDs: 0,
          tackles: 0,
          sacks: 0,
          interceptions: 0,
          forcedFumbles: 0,
          fgMade: 0,
          fgAtt: 0,
        };
        playerMap.set(d.playerId, row);
      }
      return row;
    };

    for (const p of playsUpToNow) {
      const isHomeOff = p.possessionTeamId === homeTeam.id;
      if ((p.quarter || 1) >= 5) hasOt = true;
      const qIdx = Math.min(4, Math.max(0, (p.quarter || 1) - 1));

      if (p.pointsScored && p.pointsScored > 0) {
        if (isHomeOff) homeQ[qIdx] += p.pointsScored;
        else awayQ[qIdx] += p.pointsScored;
      }

      if (p.playType !== 'Punt' && p.playType !== 'FieldGoal' && p.playType !== 'Kickoff') {
        if (isHomeOff) homePlays++;
        else awayPlays++;
      }

      if (p.isFirstDown) {
        if (isHomeOff) homeFirstDowns++;
        else awayFirstDowns++;
      }

      if (p.isTurnover) {
        if (isHomeOff) homeTurnovers++;
        else awayTurnovers++;
      }

      if (p.possessionSecs) {
        if (isHomeOff) homeTopSecs += p.possessionSecs;
        else awayTopSecs += p.possessionSecs;
      }

      if (p.statDeltas) {
        for (const d of p.statDeltas) {
          const row = getRow(d);
          row.passAttempts += d.passAttempts || 0;
          row.passCompletions += d.passCompletions || 0;
          row.passYards += d.passYards || 0;
          row.passTDs += d.passTDs || 0;
          row.interceptionsThrown += d.interceptionsThrown || 0;
          row.rushAttempts += d.rushAttempts || 0;
          row.rushYards += d.rushYards || 0;
          row.rushTDs += d.rushTDs || 0;
          row.targets += d.targets || 0;
          row.receptions += d.receptions || 0;
          row.recYards += d.recYards || 0;
          row.recTDs += d.recTDs || 0;
          row.tackles += d.tackles || 0;
          row.sacks += d.sacks || 0;
          row.interceptions += d.interceptions || 0;
          row.forcedFumbles += d.forcedFumbles || 0;
          row.fgMade += d.fgMade || 0;
          row.fgAtt += d.fgAtt || 0;

          if (d.teamId === homeTeam.id) {
            homePassYds += d.passYards || 0;
            homeRushYds += d.rushYards || 0;
            homeSacks += d.sacks || 0;
          } else {
            awayPassYds += d.passYards || 0;
            awayRushYds += d.rushYards || 0;
            awaySacks += d.sacks || 0;
          }
        }
      }
    }

    const homeScore = homeQ.reduce((a, b) => a + b, 0);
    const awayScore = awayQ.reduce((a, b) => a + b, 0);

    const allRows = Array.from(playerMap.values());
    const buildTeamStats = (teamId: string) => {
      const teamRows = allRows.filter(r => r.teamId === teamId);
      const passers = teamRows
        .filter(r => r.passAttempts > 0 || r.passYards > 0)
        .sort((a, b) => b.passYards - a.passYards);
      const rushers = teamRows
        .filter(r => r.rushAttempts > 0)
        .sort((a, b) => b.rushYards - a.rushYards || b.rushAttempts - a.rushAttempts);
      const receivers = teamRows
        .filter(r => r.targets > 0 || r.receptions > 0)
        .sort((a, b) => b.recYards - a.recYards || b.receptions - a.receptions || b.targets - a.targets);
      const defenders = teamRows
        .filter(r => r.tackles > 0 || r.sacks > 0 || r.interceptions > 0 || r.forcedFumbles > 0)
        .sort(
          (a, b) =>
            b.sacks * 3 + b.interceptions * 4 + b.forcedFumbles * 3 + b.tackles -
            (a.sacks * 3 + a.interceptions * 4 + a.forcedFumbles * 3 + a.tackles)
        )
        .slice(0, 8);
      const kickers = teamRows.filter(r => r.fgAtt > 0);
      return { passers, rushers, receivers, defenders, kickers };
    };

    return {
      homeQ,
      awayQ,
      hasOt,
      homeScore,
      awayScore,
      homeTotalYds: homePassYds + homeRushYds,
      awayTotalYds: awayPassYds + awayRushYds,
      homePassYds,
      awayPassYds,
      homeRushYds,
      awayRushYds,
      homeFirstDowns,
      awayFirstDowns,
      homeSacks,
      awaySacks,
      homeTurnovers,
      awayTurnovers,
      homeTop: formatTop(homeTopSecs),
      awayTop: formatTop(awayTopSecs),
      homePlays,
      awayPlays,
      homePlayers: buildTeamStats(homeTeam.id),
      awayPlayers: buildTeamStats(awayTeam.id),
    };
  }, [playsUpToNow, homeTeam.id]);

  const activeTeam = selectedTeamTab === 'home' ? homeTeam : awayTeam;
  const activeStats = selectedTeamTab === 'home' ? liveData.homePlayers : liveData.awayPlayers;

  const quarterCols = liveData.hasOt || currentQuarter >= 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4];

  const statusTag =
    phase === 'final'
      ? liveData.hasOt
        ? 'FINAL BOX SCORE (OT)'
        : 'FINAL BOX SCORE'
      : phase === 'halftime'
        ? 'HALFTIME BOX SCORE'
        : currentQuarter >= 5
          ? 'LIVE BOX SCORE • OT'
          : `LIVE BOX SCORE • Q${currentQuarter}`;

  const showQuarterScore = (qNum: number) => {
    if (phase === 'final') return true;
    if (phase === 'halftime') return qNum <= 2;
    return qNum <= currentQuarter;
  };

  const teamComparisonRows = [
    { label: 'Total Yards', home: liveData.homeTotalYds, away: liveData.awayTotalYds },
    { label: 'Passing Yards', home: liveData.homePassYds, away: liveData.awayPassYds },
    { label: 'Rushing Yards', home: liveData.homeRushYds, away: liveData.awayRushYds },
    { label: 'First Downs', home: liveData.homeFirstDowns, away: liveData.awayFirstDowns },
    { label: 'Sacks (Def)', home: liveData.homeSacks, away: liveData.awaySacks },
    { label: 'Turnovers', home: liveData.homeTurnovers, away: liveData.awayTurnovers, invertBetter: true },
    { label: 'Scrimmage Plays', home: liveData.homePlays, away: liveData.awayPlays },
  ];

  const recentPlays = useMemo(() => {
    return [...playsUpToNow].reverse().slice(0, 18);
  }, [playsUpToNow]);

  return (
    <div className="draft-panel overflow-hidden">
      {/* Header Band */}
      <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#1D4ED8]" />
          <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] tracking-wide">
            {statusTag}
          </h3>
          {phase !== 'final' && (
            <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#C81E35] text-[#FAFBF9]">
              LIVE
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSubView('boxscore')}
            className={`font-tech text-[10px] font-bold uppercase px-2.5 py-1 rounded-[2px] border transition-colors cursor-pointer ${
              activeSubView === 'boxscore'
                ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
            }`}
          >
            Box Score &amp; Stats
          </button>
          <button
            type="button"
            onClick={() => setActiveSubView('playbyplay')}
            className={`font-tech text-[10px] font-bold uppercase px-2.5 py-1 rounded-[2px] border transition-colors flex items-center gap-1 cursor-pointer ${
              activeSubView === 'playbyplay'
                ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
            }`}
          >
            <ListOrdered className="w-3 h-3" />
            <span>Play Log ({playsUpToNow.length})</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* TOP ROW: QUARTER LINE SCORE + TEAM COMPARISON */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Quarter-by-Quarter Line Score */}
          <div className="lg:col-span-5 draft-subpanel p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#4E565E]">
                Line Score by Quarter
              </span>
              <span className="font-tech text-[10px] text-[#4E565E] flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#1D4ED8]" />
                TOP: <strong className="text-[#14171A]">{liveData.homeTop}</strong> / {liveData.awayTop}
              </span>
            </div>

            <table className="w-full font-tech text-xs border-collapse">
              <thead>
                <tr className="border-b-[1.5px] border-[#1C2127] text-[#4E565E] text-[10px]">
                  <th className="text-left py-1.5 font-bold">TEAM</th>
                  {quarterCols.map(q => (
                    <th
                      key={q}
                      className={`text-center py-1.5 w-9 font-bold ${
                        phase !== 'final' && phase !== 'halftime' && currentQuarter === q
                          ? 'text-[#1D4ED8] bg-[#1D4ED8]/10'
                          : ''
                      }`}
                    >
                      {q === 5 ? 'OT' : `Q${q}`}
                    </th>
                  ))}
                  <th className="text-right py-1.5 w-11 font-bold text-[#14171A]">TOT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6DDD3]">
                <tr>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-2">
                      <TeamLogo team={homeTeam} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#14171A] text-xs">
                        {homeTeam.abbreviation}
                      </span>
                      <span className="font-tech text-[9px] text-[#1D4ED8] font-bold">YOU</span>
                    </div>
                  </td>
                  {quarterCols.map(q => (
                    <td key={q} className="text-center py-2 text-[#14171A]">
                      {showQuarterScore(q) ? liveData.homeQ[q - 1] : '—'}
                    </td>
                  ))}
                  <td className="text-right py-2 font-bold text-sm text-[#14171A]">{liveData.homeScore}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-2">
                      <TeamLogo team={awayTeam} size="xs" />
                      <span className="font-heading font-bold uppercase text-[#4E565E] text-xs">
                        {awayTeam.abbreviation}
                      </span>
                    </div>
                  </td>
                  {quarterCols.map(q => (
                    <td key={q} className="text-center py-2 text-[#4E565E]">
                      {showQuarterScore(q) ? liveData.awayQ[q - 1] : '—'}
                    </td>
                  ))}
                  <td className="text-right py-2 font-bold text-sm text-[#14171A]">{liveData.awayScore}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Team Stat Comparison Bars */}
          <div className="lg:col-span-7 draft-subpanel p-3.5 space-y-2">
            <div className="flex items-center justify-between pb-1 border-b border-[#C8D0C5]">
              <span className="font-heading text-[11px] font-bold uppercase text-[#1D4ED8]">
                {homeTeam.abbreviation} (YOU)
              </span>
              <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#4E565E]">
                Team Comparison
              </span>
              <span className="font-heading text-[11px] font-bold uppercase text-[#4E565E]">
                {awayTeam.abbreviation} (OPP)
              </span>
            </div>

            <div className="space-y-2">
              {teamComparisonRows.map(row => {
                const sum = Math.max(1, Math.abs(row.home) + Math.abs(row.away));
                const homePct = Math.round((Math.max(0, row.home) / sum) * 100);
                const awayPct = 100 - homePct;
                const homeBetter = row.invertBetter ? row.home < row.away : row.home > row.away;
                const awayBetter = row.invertBetter ? row.away < row.home : row.away > row.home;
                return (
                  <div key={row.label} className="space-y-0.5">
                    <div className="flex items-center justify-between font-tech text-[11px]">
                      <span className={`font-bold w-12 ${homeBetter ? 'text-[#1D4ED8]' : 'text-[#14171A]'}`}>
                        {row.home}
                      </span>
                      <span className="text-[10px] uppercase text-[#4E565E]">{row.label}</span>
                      <span className={`font-bold w-12 text-right ${awayBetter ? 'text-[#C81E35]' : 'text-[#4E565E]'}`}>
                        {row.away}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#E3E7E0] rounded-[1px] overflow-hidden flex">
                      <div
                        className="h-full bg-[#1D4ED8] transition-all duration-300"
                        style={{ width: `${row.home === 0 && row.away === 0 ? 50 : homePct}%` }}
                      />
                      <div
                        className="h-full bg-[#64748B] transition-all duration-300"
                        style={{ width: `${row.home === 0 && row.away === 0 ? 50 : awayPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* BOTTOM SECTION: PLAYER BOX SCORE OR PLAY LOG */}
        {activeSubView === 'boxscore' ? (
          <div className="space-y-4">
            {/* Team Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#1C2127] pb-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTeamTab('home')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-[2px] border font-heading text-xs font-bold uppercase transition-colors cursor-pointer ${
                    selectedTeamTab === 'home'
                      ? 'bg-[#1D4ED8] text-[#FAFBF9] border-[#1D4ED8]'
                      : 'bg-[#FAFBF9] text-[#14171A] border-[#C8D0C5] hover:border-[#1C2127]'
                  }`}
                >
                  <TeamLogo team={homeTeam} size="xs" />
                  <span>{homeTeam.name} (Your Squad)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTeamTab('away')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-[2px] border font-heading text-xs font-bold uppercase transition-colors cursor-pointer ${
                    selectedTeamTab === 'away'
                      ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                      : 'bg-[#FAFBF9] text-[#14171A] border-[#C8D0C5] hover:border-[#1C2127]'
                  }`}
                >
                  <TeamLogo team={awayTeam} size="xs" />
                  <span>{awayTeam.name} (Opponent)</span>
                </button>
              </div>
              <span className="font-tech text-[10px] uppercase text-[#4E565E]">
                Showing Live Individual Stats • {activeTeam.abbreviation}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* PASSING & RUSHING */}
              <div className="space-y-4">
                {/* Passing Table */}
                <div className="draft-subpanel p-3.5">
                  <div className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] mb-2">
                    Passing
                  </div>
                  {activeStats.passers.length === 0 ? (
                    <div className="font-tech text-[11px] text-[#737D87] py-1">No pass attempts logged yet.</div>
                  ) : (
                    <table className="w-full font-tech text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-[#C8D0C5] text-[#4E565E] text-[10px]">
                          <th className="text-left py-1">PLAYER</th>
                          <th className="text-right py-1">C/ATT</th>
                          <th className="text-right py-1">YDS</th>
                          <th className="text-right py-1">TD</th>
                          <th className="text-right py-1">INT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E7E0]">
                        {activeStats.passers.map(p => (
                          <tr key={p.playerId}>
                            <td className="py-1.5 font-semibold text-[#14171A]">{p.playerName}</td>
                            <td className="py-1.5 text-right text-[#4E565E]">
                              {p.passCompletions}/{p.passAttempts}
                            </td>
                            <td className="py-1.5 text-right font-bold text-[#14171A]">{p.passYards}</td>
                            <td className="py-1.5 text-right font-bold text-[#15803D]">{p.passTDs}</td>
                            <td className={`py-1.5 text-right font-bold ${p.interceptionsThrown > 0 ? 'text-[#C81E35]' : 'text-[#4E565E]'}`}>
                              {p.interceptionsThrown}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Rushing Table */}
                <div className="draft-subpanel p-3.5">
                  <div className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#C81E35] mb-2">
                    Rushing (Backfield &amp; Gadget)
                  </div>
                  {activeStats.rushers.length === 0 ? (
                    <div className="font-tech text-[11px] text-[#737D87] py-1">No rushing attempts logged yet.</div>
                  ) : (
                    <table className="w-full font-tech text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-[#C8D0C5] text-[#4E565E] text-[10px]">
                          <th className="text-left py-1">PLAYER</th>
                          <th className="text-right py-1">CAR</th>
                          <th className="text-right py-1">YDS</th>
                          <th className="text-right py-1">AVG</th>
                          <th className="text-right py-1">TD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E7E0]">
                        {activeStats.rushers.map(p => {
                          const isGadget = p.position !== 'RB';
                          return (
                            <tr key={p.playerId}>
                              <td className="py-1.5 font-semibold text-[#14171A]">
                                <span>{p.playerName}</span>
                                <span className="text-[9px] text-[#4E565E] ml-1.5">{p.position}</span>
                                {isGadget && (
                                  <span className="ml-1.5 text-[8px] font-bold px-1 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                                    {p.position === 'QB' ? 'QB RUN' : 'GADGET'}
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 text-right text-[#4E565E]">{p.rushAttempts}</td>
                              <td className="py-1.5 text-right font-bold text-[#14171A]">{p.rushYards}</td>
                              <td className="py-1.5 text-right text-[#4E565E]">
                                {(p.rushYards / Math.max(1, p.rushAttempts)).toFixed(1)}
                              </td>
                              <td className="py-1.5 text-right font-bold text-[#15803D]">{p.rushTDs}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* RECEIVING & DEFENSE */}
              <div className="space-y-4">
                {/* Receiving Table */}
                <div className="draft-subpanel p-3.5">
                  <div className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] mb-2">
                    Receiving (WR1–WR4, TE &amp; RB)
                  </div>
                  {activeStats.receivers.length === 0 ? (
                    <div className="font-tech text-[11px] text-[#737D87] py-1">No targets logged yet.</div>
                  ) : (
                    <table className="w-full font-tech text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-[#C8D0C5] text-[#4E565E] text-[10px]">
                          <th className="text-left py-1">PLAYER</th>
                          <th className="text-right py-1">REC/TGT</th>
                          <th className="text-right py-1">YDS</th>
                          <th className="text-right py-1">AVG</th>
                          <th className="text-right py-1">TD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E7E0]">
                        {activeStats.receivers.map(p => (
                          <tr key={p.playerId}>
                            <td className="py-1.5 font-semibold text-[#14171A]">
                              <span>{p.playerName}</span>
                              <span className="text-[9px] text-[#4E565E] ml-1.5">{p.position}</span>
                            </td>
                            <td className="py-1.5 text-right text-[#4E565E]">
                              {p.receptions}/{p.targets}
                            </td>
                            <td className="py-1.5 text-right font-bold text-[#14171A]">{p.recYards}</td>
                            <td className="py-1.5 text-right text-[#4E565E]">
                              {p.receptions > 0 ? (p.recYards / p.receptions).toFixed(1) : '0.0'}
                            </td>
                            <td className="py-1.5 text-right font-bold text-[#15803D]">{p.recTDs}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Defense Table */}
                <div className="draft-subpanel p-3.5">
                  <div className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#14171A] mb-2">
                    Defense &amp; Impact Plays
                  </div>
                  {activeStats.defenders.length === 0 ? (
                    <div className="font-tech text-[11px] text-[#737D87] py-1">No defensive stops logged yet.</div>
                  ) : (
                    <table className="w-full font-tech text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-[#C8D0C5] text-[#4E565E] text-[10px]">
                          <th className="text-left py-1">PLAYER</th>
                          <th className="text-right py-1">TCK</th>
                          <th className="text-right py-1">SCK</th>
                          <th className="text-right py-1">INT</th>
                          <th className="text-right py-1">FF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E7E0]">
                        {activeStats.defenders.map(p => (
                          <tr key={p.playerId}>
                            <td className="py-1.5 font-semibold text-[#14171A]">
                              <span>{p.playerName}</span>
                              <span className="text-[9px] text-[#4E565E] ml-1.5">{p.position}</span>
                            </td>
                            <td className="py-1.5 text-right text-[#14171A] font-bold">{p.tackles}</td>
                            <td className={`py-1.5 text-right font-bold ${p.sacks > 0 ? 'text-[#1D4ED8]' : 'text-[#4E565E]'}`}>
                              {p.sacks}
                            </td>
                            <td className={`py-1.5 text-right font-bold ${p.interceptions > 0 ? 'text-[#C81E35]' : 'text-[#4E565E]'}`}>
                              {p.interceptions}
                            </td>
                            <td className={`py-1.5 text-right font-bold ${p.forcedFumbles > 0 ? 'text-[#B45309]' : 'text-[#4E565E]'}`}>
                              {p.forcedFumbles}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* PLAY-BY-PLAY LOG VIEW */
          <div className="draft-subpanel p-3.5 max-h-80 overflow-y-auto space-y-2">
            {recentPlays.map((p) => {
              const isHomePoss = p.possessionTeamId === homeTeam.id;
              return (
                <div
                  key={p.playId}
                  className={`p-2.5 rounded-[2px] border text-xs flex flex-wrap items-start justify-between gap-2 ${
                    p.isTouchdown
                      ? 'bg-[#C81E35]/8 border-[#C81E35]'
                      : p.isTurnover
                        ? 'bg-[#B45309]/10 border-[#B45309]'
                        : 'bg-[#FAFBF9] border-[#D6DDD3]'
                  }`}
                >
                  <div className="space-y-0.5 flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2 font-tech text-[10px] font-bold">
                      <span className={isHomePoss ? 'text-[#1D4ED8]' : 'text-[#4E565E]'}>
                        {isHomePoss ? homeTeam.abbreviation : awayTeam.abbreviation}
                      </span>
                      <span className="text-[#4E565E]">
                        {p.quarter >= 5 ? 'OT' : `Q${p.quarter}`} {p.timeRemaining}
                      </span>
                      <span className="text-[#14171A]">
                        {p.down === 1 ? '1ST' : p.down === 2 ? '2ND' : p.down === 3 ? '3RD' : '4TH'} &amp; {p.distance}
                      </span>
                      <span className="px-1.5 py-0.2 bg-[#E7EBE4] text-[#14171A] rounded-[2px]">
                        {p.playType.toUpperCase()} {p.yardsGained >= 0 ? `+${p.yardsGained}` : p.yardsGained}
                      </span>
                    </div>
                    <p className="text-[#14171A] leading-snug">{p.description}</p>
                  </div>
                  {p.scoreChange && (
                    <span className="font-tech text-[10px] font-bold text-[#4E565E] shrink-0">
                      {homeTeam.abbreviation} {p.scoreChange.homeScore} – {awayTeam.abbreviation} {p.scoreChange.awayScore}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

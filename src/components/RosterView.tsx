import React, { useState } from 'react';
import { Team } from '../types/team';
import { Player, Position } from '../types/player';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { 
  Users, 
  ArrowUpDown, 
  DollarSign, 
  ShieldCheck, 
  AlertCircle, 
  ChevronUp, 
  ChevronDown, 
  UserMinus, 
  FileSignature 
} from 'lucide-react';

interface RosterViewProps {
  team: Team;
  onUpdateRoster: (updatedRoster: Player[]) => void;
  onUpdateCap: (salaryChange: number) => void;
}

export const RosterView: React.FC<RosterViewProps> = ({
  team,
  onUpdateRoster,
  onUpdateCap,
}) => {
  const [filterPos, setFilterPos] = useState<'All' | 'Offense' | 'Defense' | 'ST'>('All');
  const [sortBy, setSortBy] = useState<'overall' | 'age' | 'salary'>('overall');
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);

  const offensePositions: Position[] = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'];
  const defensePositions: Position[] = ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'];
  const stPositions: Position[] = ['K', 'P'];

  const filtered = team.roster.filter(p => {
    if (filterPos === 'Offense') return offensePositions.includes(p.position);
    if (filterPos === 'Defense') return defensePositions.includes(p.position);
    if (filterPos === 'ST') return stPositions.includes(p.position);
    return true;
  }).sort((a, b) => {
    if (sortBy === 'overall') return b.overall - a.overall;
    if (sortBy === 'age') return a.age - b.age;
    if (sortBy === 'salary') return b.contract.salaryPerYear - a.contract.salaryPerYear;
    return 0;
  });

  const handlePromoteStarter = (player: Player) => {
    const updated = team.roster.map(p => {
      if (p.id === player.id) {
        return { ...p, depthChartOrder: 1 };
      }
      if (p.position === player.position && p.depthChartOrder === 1) {
        return { ...p, depthChartOrder: 2 };
      }
      return p;
    });
    onUpdateRoster(updated);
  };

  const handleCutPlayer = (player: Player) => {
    if (confirm(`Are you sure you want to release ${player.name} (${player.position}, ${player.overall} OVR)?`)) {
      const updated = team.roster.filter(p => p.id !== player.id);
      onUpdateRoster(updated);
      onUpdateCap(-player.contract.salaryPerYear);
      setSelectedPlayer(null);
    }
  };

  const handleExtendContract = (player: Player) => {
    const addedYears = 3;
    const newSalary = Math.round((player.overall >= 90 ? player.overall * 0.35 : player.overall * 0.18) * 10) / 10;
    
    if (team.capInfo.availableCap < (newSalary - player.contract.salaryPerYear)) {
      alert('Insufficient salary cap space to sign this contract extension!');
      return;
    }

    const updated = team.roster.map(p => {
      if (p.id === player.id) {
        return {
          ...p,
          contract: {
            salaryPerYear: newSalary,
            yearsRemaining: player.contract.yearsRemaining + addedYears,
            guaranteed: Math.round(newSalary * addedYears * 0.6 * 10) / 10,
            totalValue: Math.round(newSalary * (player.contract.yearsRemaining + addedYears) * 10) / 10,
          },
          morale: Math.min(100, p.morale + 15),
        };
      }
      return p;
    });

    onUpdateRoster(updated);
    alert(`Successfully signed ${player.name} to a ${addedYears}-year extension at $${newSalary}M/year!`);
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Roster & Cap Summary */}
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <TeamWatermark
          team={team}
          opacity={0.055}
          className="absolute -right-6 -top-8 w-64 h-64"
        />
        <div className="flex items-center gap-3.5 relative z-10">
          <TeamLogo team={team} size="xl" />
          <div>
            <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              {team.abbreviation} DEPTH CHART // MADDEN NFL 27 — WEEK 15 RATINGS
            </span>
            <h2 className="font-display text-3xl font-bold text-[#14171A] leading-none mt-0.5">
              {team.name} — ACTIVE ROSTER
            </h2>
            <p className="text-xs text-[#4E565E] mt-1">
              Manage starters, negotiate contract extensions, and balance the salary cap.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 relative z-10">
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2">
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Payroll</div>
            <div className="font-tech text-base font-bold text-[#14171A]">${team.capInfo.totalPayroll.toFixed(1)}M</div>
          </div>
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2">
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Cap Space</div>
            <div className="text-base font-black text-[#15803D]">${team.capInfo.availableCap.toFixed(1)}M</div>
          </div>
        </div>
      </div>

      {/* Filter and Sorting Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-3">
        <div className="flex items-center gap-1.5">
          {(['All', 'Offense', 'Defense', 'ST'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilterPos(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterPos === tab
                  ? 'bg-blue-600 text-[#FAFBF9] shadow'
                  : 'bg-[#F2F4F0] text-[#4E565E] hover:text-[#FAFBF9]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#4E565E]">
          <span>Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-lg px-2.5 py-1 text-xs text-[#14171A] font-semibold"
          >
            <option value="overall">Overall Rating (OVR)</option>
            <option value="age">Age (Youngest first)</option>
            <option value="salary">Salary ($/year)</option>
          </select>
        </div>
      </div>

      {/* Roster Table */}
      <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[11px] border-b border-[#1C2127]">
              <tr>
                <th className="py-3 px-4">Depth</th>
                <th className="py-3 px-4">Player</th>
                <th className="py-3 px-4">Pos</th>
                <th className="py-3 px-4">Age</th>
                <th className="py-3 px-4 text-center">OVR</th>
                <th className="py-3 px-4 text-center">POT</th>
                <th className="py-3 px-4">Contract</th>
                <th className="py-3 px-4">Scheme Fit</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C8D0C5]">
              {filtered.map(player => (
                <tr 
                  key={player.id}
                  className="hover:bg-[#F2F4F0] transition-colors"
                >
                  <td className="py-3 px-4 font-black">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      player.depthChartOrder === 1 
                        ? 'bg-emerald-500/20 text-[#15803D] border border-emerald-500/30'
                        : 'bg-[#F2F4F0] text-[#4E565E]'
                    }`}>
                      #{player.depthChartOrder}
                    </span>
                  </td>

                  <td className="py-3 px-4 font-bold text-[#14171A]">
                    <div className="flex items-center gap-2">
                      <span>{player.name}</span>
                      {player.overall >= 90 && (
                        <span className="text-[10px] font-black bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded">
                          STAR
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#4E565E]">{player.college}</div>
                  </td>

                  <td className="py-3 px-4 font-black text-[#1D4ED8]">{player.position}</td>
                  <td className="py-3 px-4 text-[#14171A]">{player.age}</td>

                  <td className="py-3 px-4 text-center">
                    <span className={`font-black text-sm px-2 py-0.5 rounded ${
                      player.overall >= 90 ? 'text-[#B45309] bg-[#B45309]/8' :
                      player.overall >= 80 ? 'text-[#15803D] bg-[#15803D]/8' :
                      'text-[#14171A] bg-[#F2F4F0]'
                    }`}>
                      {player.overall}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-center font-bold text-[#4E565E]">
                    {player.potential}
                  </td>

                  <td className="py-3 px-4 text-[#14171A]">
                    <div>${player.contract.salaryPerYear.toFixed(1)}M / yr</div>
                    <div className="text-[10px] text-[#737D87]">{player.contract.yearsRemaining} yr{player.contract.yearsRemaining > 1 ? 's' : ''} left</div>
                  </td>

                  <td className="py-3 px-4">
                    <span className="text-[10px] font-semibold text-[#15803D]">
                      {player.schemeFit}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-right space-x-2">
                    {player.depthChartOrder > 1 && (
                      <button
                        onClick={() => handlePromoteStarter(player)}
                        className="text-xs bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] px-2 py-1 rounded transition-colors"
                        title="Set as Starter"
                      >
                        Make Starter
                      </button>
                    )}

                    <button
                      onClick={() => handleExtendContract(player)}
                      className="text-xs bg-blue-900/60 hover:bg-blue-700 text-blue-200 px-2 py-1 rounded transition-colors"
                      title="Extend Contract"
                    >
                      Extend
                    </button>

                    <button
                      onClick={() => handleCutPlayer(player)}
                      className="text-xs bg-[#C81E35]/8 hover:bg-rose-900 text-[#C81E35] px-2 py-1 rounded transition-colors"
                      title="Release Player"
                    >
                      Cut
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

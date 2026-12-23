import React, { useState } from 'react';
import { Team } from '../types/team';
import { Player, Position } from '../types/player';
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
    const samePos = team.roster.filter(p => p.position === player.position);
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
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-400" />
            <span>53-Man Active Roster & Depth Chart</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage starters, negotiate contract extensions, and balance the salary cap.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-2">
            <div className="text-[10px] uppercase font-bold text-slate-400">Payroll</div>
            <div className="text-base font-black text-white">${team.capInfo.totalPayroll.toFixed(1)}M</div>
          </div>
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-2">
            <div className="text-[10px] uppercase font-bold text-slate-400">Cap Space</div>
            <div className="text-base font-black text-emerald-400">${team.capInfo.availableCap.toFixed(1)}M</div>
          </div>
        </div>
      </div>

      {/* Filter and Sorting Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
        <div className="flex items-center gap-1.5">
          {(['All', 'Offense', 'Defense', 'ST'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilterPos(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterPos === tab
                  ? 'bg-blue-600 text-white shadow'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white font-semibold"
          >
            <option value="overall">Overall Rating (OVR)</option>
            <option value="age">Age (Youngest first)</option>
            <option value="salary">Salary ($/year)</option>
          </select>
        </div>
      </div>

      {/* Roster Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-800">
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
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map(player => (
                <tr 
                  key={player.id}
                  className="hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-3 px-4 font-black">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      player.depthChartOrder === 1 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      #{player.depthChartOrder}
                    </span>
                  </td>

                  <td className="py-3 px-4 font-bold text-white">
                    <div className="flex items-center gap-2">
                      <span>{player.name}</span>
                      {player.overall >= 90 && (
                        <span className="text-[10px] font-black bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded">
                          STAR
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">{player.college}</div>
                  </td>

                  <td className="py-3 px-4 font-black text-blue-400">{player.position}</td>
                  <td className="py-3 px-4 text-slate-300">{player.age}</td>

                  <td className="py-3 px-4 text-center">
                    <span className={`font-black text-sm px-2 py-0.5 rounded ${
                      player.overall >= 90 ? 'text-amber-400 bg-amber-950/40' :
                      player.overall >= 80 ? 'text-emerald-400 bg-emerald-950/40' :
                      'text-slate-300 bg-slate-800'
                    }`}>
                      {player.overall}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-center font-bold text-slate-400">
                    {player.potential}
                  </td>

                  <td className="py-3 px-4 text-slate-300">
                    <div>${player.contract.salaryPerYear.toFixed(1)}M / yr</div>
                    <div className="text-[10px] text-slate-500">{player.contract.yearsRemaining} yr{player.contract.yearsRemaining > 1 ? 's' : ''} left</div>
                  </td>

                  <td className="py-3 px-4">
                    <span className="text-[10px] font-semibold text-emerald-400">
                      {player.schemeFit}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-right space-x-2">
                    {player.depthChartOrder > 1 && (
                      <button
                        onClick={() => handlePromoteStarter(player)}
                        className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-2 py-1 rounded transition-colors"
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
                      className="text-xs bg-rose-950/60 hover:bg-rose-900 text-rose-300 px-2 py-1 rounded transition-colors"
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

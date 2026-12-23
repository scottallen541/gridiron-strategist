import React, { useState } from 'react';
import { DraftProspect } from '../types/draft';
import { CoachProfile } from '../types/coach';
import { Player } from '../types/player';
import { 
  GraduationCap, 
  Search, 
  Lock, 
  Unlock, 
  Zap, 
  Sparkles, 
  Activity, 
  Award,
  CheckCircle 
} from 'lucide-react';

interface DraftViewProps {
  prospects: DraftProspect[];
  scoutingPoints: number;
  coach: CoachProfile;
  onScoutProspect: (prospectId: string, cost: number) => void;
  onDraftPlayer: (prospect: DraftProspect) => void;
}

export const DraftView: React.FC<DraftViewProps> = ({
  prospects,
  scoutingPoints,
  coach,
  onScoutProspect,
  onDraftPlayer,
}) => {
  const [filterPos, setFilterPos] = useState<string>('All');
  const [selectedProspect, setSelectedProspect] = useState<DraftProspect | null>(prospects[0] || null);

  const filtered = prospects.filter(p => {
    if (filterPos !== 'All' && p.position !== filterPos) return false;
    return true;
  });

  const handleScoutClick = (prospect: DraftProspect) => {
    const cost = prospect.scoutedTier === 0 ? 15 : prospect.scoutedTier === 1 ? 25 : 40;
    if (scoutingPoints < cost) {
      alert(`Insufficient scouting points. You need ${cost} points (You have ${scoutingPoints}). Earn more points each week!`);
      return;
    }
    onScoutProspect(prospect.id, cost);
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Draft Scouting Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-amber-400" />
            <span>NFL Rookie Draft & College Scouting Board</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Evaluate collegiate tape and allocate weekly scouting points to uncover true potential before draft day.
          </p>
        </div>

        {/* Scouting Points Pool */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl px-4 py-2 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
            <Search className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Scouting Budget</div>
            <div className="text-lg font-black text-amber-400">{scoutingPoints} PTS</div>
          </div>
        </div>
      </div>

      {/* Position Filter */}
      <div className="flex flex-wrap gap-1.5 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
        {['All', 'QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'FS'].map(pos => (
          <button
            key={pos}
            onClick={() => setFilterPos(pos)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              filterPos === pos
                ? 'bg-amber-500 text-slate-950 font-black shadow'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {pos}
          </button>
        ))}
      </div>

      {/* Prospect List & Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Prospects Table (2 cols) */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
          <div className="overflow-x-auto max-h-[540px] scrollbar-thin">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-800 sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-4">Prospect</th>
                  <th className="py-3 px-4">Pos</th>
                  <th className="py-3 px-4">College</th>
                  <th className="py-3 px-4">Proj. Round</th>
                  <th className="py-3 px-4 text-center">40-Time</th>
                  <th className="py-3 px-4 text-center">Scout Tier</th>
                  <th className="py-3 px-4 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map(prospect => {
                  const isSelected = selectedProspect?.id === prospect.id;
                  return (
                    <tr
                      key={prospect.id}
                      onClick={() => setSelectedProspect(prospect)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-slate-800 border-l-4 border-amber-400' : 'hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 px-4 font-bold text-white">
                        {prospect.name}
                        <div className="text-[10px] text-slate-400">{prospect.height}, {prospect.weight} lbs</div>
                      </td>
                      <td className="py-3 px-4 font-black text-blue-400">{prospect.position}</td>
                      <td className="py-3 px-4 text-slate-300">{prospect.college}</td>
                      <td className="py-3 px-4 font-bold text-slate-300">{prospect.projectedPickRange}</td>
                      <td className="py-3 px-4 text-center font-bold text-amber-400">
                        {prospect.combine.fortyYardDash}s
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          prospect.scoutedTier === 3 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                          prospect.scoutedTier === 2 ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                          prospect.scoutedTier === 1 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                          'bg-slate-800 text-slate-500'
                        }`}>
                          Tier {prospect.scoutedTier}/3
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-black text-sm text-white">
                          {prospect.scoutedTier >= 3 ? prospect.scoutedOverallGrade : '?'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Prospect Inspector (1 col) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 h-fit sticky top-20">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Prospect Dossier
          </div>

          {selectedProspect ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-black text-blue-400">{selectedProspect.position}</span>
                  <span className="text-xs text-slate-400">• {selectedProspect.college}</span>
                </div>
                <h3 className="text-xl font-black text-white">{selectedProspect.name}</h3>
                <div className="text-xs text-slate-400 mt-0.5">
                  Age {selectedProspect.age} • {selectedProspect.height} • {selectedProspect.weight} lbs
                </div>
              </div>

              {/* Combine Drills */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-slate-300 uppercase flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-400" />
                  <span>NFL Combine Drills</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-slate-900/80 rounded p-1.5">
                    <div className="text-slate-400 text-[10px]">40-Yard</div>
                    <div className="font-black text-amber-400">{selectedProspect.combine.fortyYardDash}s</div>
                  </div>
                  <div className="bg-slate-900/80 rounded p-1.5">
                    <div className="text-slate-400 text-[10px]">Bench Reps</div>
                    <div className="font-black text-white">{selectedProspect.combine.benchPressReps}</div>
                  </div>
                  <div className="bg-slate-900/80 rounded p-1.5">
                    <div className="text-slate-400 text-[10px]">Vertical</div>
                    <div className="font-black text-white">{selectedProspect.combine.verticalJumpInches}"</div>
                  </div>
                </div>
              </div>

              {/* Scouting Revealed Info */}
              {selectedProspect.scoutedTier >= 2 ? (
                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 text-xs space-y-2">
                  <div className="font-bold text-emerald-400">Film Strengths:</div>
                  <div className="text-slate-300">{selectedProspect.strengths.join(', ')}</div>
                  <div className="font-bold text-rose-400">Improvement Areas:</div>
                  <div className="text-slate-400">{selectedProspect.weaknesses.join(', ')}</div>
                </div>
              ) : (
                <div className="bg-slate-800/30 border border-slate-800 rounded-xl p-3 text-center text-xs text-slate-500">
                  🔒 Film study notes locked. Spend scouting points to unlock.
                </div>
              )}

              {/* True Grade & Potential (Tier 3) */}
              {selectedProspect.scoutedTier >= 3 ? (
                <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3.5 text-center space-y-1">
                  <div className="text-[10px] uppercase font-bold text-emerald-400">Full Scouting Report Unlocked</div>
                  <div className="text-2xl font-black text-white flex items-center justify-center gap-3">
                    <span>Grade: {selectedProspect.scoutedOverallGrade}</span>
                    <span>•</span>
                    <span className="text-amber-400">{selectedProspect.potential} POT</span>
                  </div>
                  <div className="text-[11px] text-slate-300">True Rating: {selectedProspect.overall} OVR</div>
                </div>
              ) : null}

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                {selectedProspect.scoutedTier < 3 && (
                  <button
                    onClick={() => handleScoutClick(selectedProspect)}
                    className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs py-2.5 rounded-xl transition-all shadow flex items-center justify-center gap-2"
                  >
                    <Search className="w-4 h-4 text-slate-950" />
                    <span>
                      Unlock Tier {selectedProspect.scoutedTier + 1} ({selectedProspect.scoutedTier === 0 ? '15' : selectedProspect.scoutedTier === 1 ? '25' : '40'} pts)
                    </span>
                  </button>
                )}

                <button
                  onClick={() => onDraftPlayer(selectedProspect)}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs py-2.5 rounded-xl transition-all shadow flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4" />
                  <span>Draft & Sign Prospect to Roster</span>
                </button>
              </div>

            </div>
          ) : (
            <div className="text-xs text-slate-500 text-center py-6">
              Select a prospect to inspect scouting notes.
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

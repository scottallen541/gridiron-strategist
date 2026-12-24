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
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            COLLEGE SCOUTING // BIG BOARD
          </span>
          <h2 className="font-display text-3xl font-bold text-[#14171A] flex items-center gap-2.5 leading-none mt-0.5">
            <GraduationCap className="w-6 h-6 text-[#C81E35]" />
            <span>NFL ROOKIE DRAFT &amp; SCOUTING BOARD</span>
          </h2>
          <p className="text-xs text-[#4E565E] mt-1">
            Evaluate collegiate tape and allocate weekly scouting points to uncover true potential before draft day.
          </p>
        </div>

        {/* Scouting Points Pool */}
        <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2 flex items-center gap-3">
          <div className="w-8 h-8 rounded-[2px] bg-[#14171A] text-[#FAFBF9] flex items-center justify-center">
            <Search className="w-4 h-4" />
          </div>
          <div>
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Scouting Budget</div>
            <div className="font-display text-xl font-bold text-[#C81E35] leading-none">{scoutingPoints} PTS</div>
          </div>
        </div>
      </div>

      {/* Position Filter */}
      <div className="flex flex-wrap gap-1.5 draft-panel p-3">
        {['All', 'QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'FS'].map(pos => (
          <button
            type="button"
            key={pos}
            onClick={() => setFilterPos(pos)}
            className={`px-3 py-1 rounded-[2px] font-tech text-xs font-bold border transition-all cursor-pointer ${
              filterPos === pos
                ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9]'
                : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
            }`}
          >
            {pos}
          </button>
        ))}
      </div>

      {/* Prospect List & Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Prospects Table (2 cols) */}
        <div className="lg:col-span-2 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
          <div className="overflow-x-auto max-h-[540px] scrollbar-thin">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[11px] border-b border-[#1C2127] sticky top-0 z-10">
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
              <tbody className="divide-y divide-[#C8D0C5]">
                {filtered.map(prospect => {
                  const isSelected = selectedProspect?.id === prospect.id;
                  return (
                    <tr
                      key={prospect.id}
                      onClick={() => setSelectedProspect(prospect)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#F2F4F0] border-l-4 border-amber-400' : 'hover:bg-[#F2F4F0]'
                      }`}
                    >
                      <td className="py-3 px-4 font-bold text-[#14171A]">
                        {prospect.name}
                        <div className="text-[10px] text-[#4E565E]">{prospect.height}, {prospect.weight} lbs</div>
                      </td>
                      <td className="py-3 px-4 font-black text-[#1D4ED8]">{prospect.position}</td>
                      <td className="py-3 px-4 text-[#14171A]">{prospect.college}</td>
                      <td className="py-3 px-4 font-bold text-[#14171A]">{prospect.projectedPickRange}</td>
                      <td className="py-3 px-4 text-center font-bold text-[#B45309]">
                        {prospect.combine.fortyYardDash}s
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          prospect.scoutedTier === 3 ? 'bg-emerald-500/20 text-[#15803D] border border-emerald-500/30' :
                          prospect.scoutedTier === 2 ? 'bg-blue-500/20 text-[#1D4ED8] border border-blue-500/30' :
                          prospect.scoutedTier === 1 ? 'bg-amber-500/20 text-[#B45309] border border-amber-500/30' :
                          'bg-[#F2F4F0] text-[#737D87]'
                        }`}>
                          Tier {prospect.scoutedTier}/3
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-black text-sm text-[#14171A]">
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
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] space-y-4 h-fit sticky top-20">
          <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">
            Prospect Dossier
          </div>

          {selectedProspect ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-black text-[#1D4ED8]">{selectedProspect.position}</span>
                  <span className="text-xs text-[#4E565E]">• {selectedProspect.college}</span>
                </div>
                <h3 className="text-xl font-black text-[#14171A]">{selectedProspect.name}</h3>
                <div className="text-xs text-[#4E565E] mt-0.5">
                  Age {selectedProspect.age} • {selectedProspect.height} • {selectedProspect.weight} lbs
                </div>
              </div>

              {/* Combine Drills */}
              <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#14171A] uppercase flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>NFL Combine Drills</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-[#FAFBF9] rounded p-1.5">
                    <div className="text-[#4E565E] text-[10px]">40-Yard</div>
                    <div className="font-black text-[#B45309]">{selectedProspect.combine.fortyYardDash}s</div>
                  </div>
                  <div className="bg-[#FAFBF9] rounded p-1.5">
                    <div className="text-[#4E565E] text-[10px]">Bench Reps</div>
                    <div className="font-black text-[#14171A]">{selectedProspect.combine.benchPressReps}</div>
                  </div>
                  <div className="bg-[#FAFBF9] rounded p-1.5">
                    <div className="text-[#4E565E] text-[10px]">Vertical</div>
                    <div className="font-black text-[#14171A]">{selectedProspect.combine.verticalJumpInches}"</div>
                  </div>
                </div>
              </div>

              {/* Scouting Revealed Info */}
              {selectedProspect.scoutedTier >= 2 ? (
                <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3 text-xs space-y-2">
                  <div className="font-bold text-[#15803D]">Film Strengths:</div>
                  <div className="text-[#14171A]">{selectedProspect.strengths.join(', ')}</div>
                  <div className="font-bold text-[#C81E35]">Improvement Areas:</div>
                  <div className="text-[#4E565E]">{selectedProspect.weaknesses.join(', ')}</div>
                </div>
              ) : (
                <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] p-3 text-center text-xs text-[#737D87]">
                  🔒 Film study notes locked. Spend scouting points to unlock.
                </div>
              )}

              {/* True Grade & Potential (Tier 3) */}
              {selectedProspect.scoutedTier >= 3 ? (
                <div className="bg-[#15803D]/8 border border-emerald-500/40 rounded-[2px] p-3.5 text-center space-y-1">
                  <div className="text-[10px] uppercase font-bold text-[#15803D]">Full Scouting Report Unlocked</div>
                  <div className="text-2xl font-black text-[#14171A] flex items-center justify-center gap-3">
                    <span>Grade: {selectedProspect.scoutedOverallGrade}</span>
                    <span>•</span>
                    <span className="text-[#B45309]">{selectedProspect.potential} POT</span>
                  </div>
                  <div className="text-[11px] text-[#14171A]">True Rating: {selectedProspect.overall} OVR</div>
                </div>
              ) : null}

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                {selectedProspect.scoutedTier < 3 && (
                  <button
                    onClick={() => handleScoutClick(selectedProspect)}
                    className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs py-2.5 rounded-[2px] transition-all shadow flex items-center justify-center gap-2"
                  >
                    <Search className="w-4 h-4 text-slate-950" />
                    <span>
                      Unlock Tier {selectedProspect.scoutedTier + 1} ({selectedProspect.scoutedTier === 0 ? '15' : selectedProspect.scoutedTier === 1 ? '25' : '40'} pts)
                    </span>
                  </button>
                )}

                <button
                  onClick={() => onDraftPlayer(selectedProspect)}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-extrabold text-xs py-2.5 rounded-[2px] transition-all shadow flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4" />
                  <span>Draft & Sign Prospect to Roster</span>
                </button>
              </div>

            </div>
          ) : (
            <div className="text-xs text-[#737D87] text-center py-6">
              Select a prospect to inspect scouting notes.
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

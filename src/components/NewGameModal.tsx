import React, { useState } from 'react';
import { Team } from '../types/team';
import { CoachArchetype } from '../types/coach';
import { Shield, Tv, Zap, Users, Check, ArrowRight } from 'lucide-react';

interface NewGameModalProps {
  teams: Team[];
  onStartCareer: (coachName: string, selectedTeamId: string, archetype: CoachArchetype) => void;
  onCancel?: () => void;
  showCancel?: boolean;
}

export const NewGameModal: React.FC<NewGameModalProps> = ({
  teams,
  onStartCareer,
  onCancel,
  showCancel = false,
}) => {
  const [coachName, setCoachName] = useState<string>('Coach Miller');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || 'kc');
  const [archetype, setArchetype] = useState<CoachArchetype>('Film Study Savant');

  const selectedTeam = teams.find(t => t.id === selectedTeamId) || teams[0];

  const archetypes: { type: CoachArchetype; icon: React.ReactNode; desc: string; perk: string }[] = [
    {
      type: 'Film Study Savant',
      icon: <Tv className="w-5 h-5 text-blue-400" />,
      desc: 'Master of tape study and defensive telemetry.',
      perk: 'Starts with Situational Down & Distance (Tier 2 Scouting) unlocked immediately!',
    },
    {
      type: 'Offensive Architect',
      icon: <Zap className="w-5 h-5 text-amber-400" />,
      desc: 'Innovative playcaller and formation designer.',
      perk: 'Starts with Dual Scheme Packages (2 Weekly Install Slots) unlocked!',
    },
    {
      type: 'Defensive Mastermind',
      icon: <Shield className="w-5 h-5 text-emerald-400" />,
      desc: 'Defensive guru skilled in lockdown brackets and disguises.',
      perk: 'Starts with Bracket Double WR1 coverage & +20% turnover rate against signature plays!',
    },
    {
      type: 'Player Developer',
      icon: <Users className="w-5 h-5 text-purple-400" />,
      desc: 'Front office leader focused on drafting and team building.',
      perk: 'Starts with Eye for Talent (+20% draft combine accuracy) and Trade Guru!',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachName.trim()) return;
    onStartCareer(coachName.trim(), selectedTeamId, archetype);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl space-y-6 my-8">
        
        {/* Modal Header */}
        <div className="text-center space-y-1">
          <span className="text-xs font-black uppercase tracking-widest text-blue-400 bg-blue-950/60 px-3 py-1 rounded-full border border-blue-800">
            Head Coach & GM Simulator
          </span>
          <h2 className="text-2xl md:text-3xl font-black text-white mt-2">
            Create Your Coaching Legacy
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Build your gameplan each week, exploit opponent tape, manage your roster, and lead your franchise to the Championship.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Coach Name Input */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-slate-300 uppercase tracking-wider block">
              Head Coach Name:
            </label>
            <input
              type="text"
              required
              value={coachName}
              onChange={(e) => setCoachName(e.target.value)}
              placeholder="e.g. Coach Miller"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-blue-500 shadow-inner"
            />
          </div>

          {/* Franchise Selector */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-slate-300 uppercase tracking-wider block">
              Select Your Franchise:
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto pr-1 scrollbar-thin">
              {teams.map(team => {
                const isSelected = selectedTeamId === team.id;
                return (
                  <button
                    type="button"
                    key={team.id}
                    onClick={() => setSelectedTeamId(team.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                      isSelected
                        ? 'bg-blue-600 border-blue-400 text-white shadow-lg scale-[1.02]'
                        : 'bg-slate-800/80 border-slate-700/80 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div 
                      className="w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0"
                      style={{ backgroundColor: team.colors.primary }}
                    >
                      {team.abbreviation}
                    </div>
                    <div className="truncate">
                      <div className="font-bold text-xs truncate leading-tight">{team.name}</div>
                      <div className="text-[10px] text-slate-400">{team.overallRating} OVR</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Coaching Archetype */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-slate-300 uppercase tracking-wider block">
              Coaching Archetype & Specialty:
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {archetypes.map(arch => {
                const isSelected = archetype === arch.type;
                return (
                  <div
                    key={arch.type}
                    onClick={() => setArchetype(arch.type)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-blue-950/60 border-blue-500 text-white shadow-lg ring-1 ring-blue-500/50'
                        : 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 font-black text-sm text-white">
                        {arch.icon}
                        <span>{arch.type}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-blue-400" />}
                    </div>
                    <div className="text-xs text-slate-400">{arch.desc}</div>
                    <div className="text-[11px] font-semibold text-emerald-400 mt-2 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                      ★ {arch.perk}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            {showCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            )}

            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-500 text-white font-black text-sm px-6 py-3 rounded-xl transition-all shadow-xl flex items-center gap-2 hover:scale-[1.02]"
            >
              <span>Begin Coaching Career with {selectedTeam.name}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

import React from 'react';
import { CoachProfile } from '../types/coach';
import { Team } from '../types/team';
import { Award, Zap, DollarSign, Calendar, Shield, ChevronRight } from 'lucide-react';

interface HeaderProps {
  coach: CoachProfile;
  userTeam: Team;
  currentWeek: number;
  seasonYear?: number;
  opponentTeam: Team;
  onOpenSkillTree: () => void;
  onNewCareer: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  coach,
  userTeam,
  currentWeek,
  seasonYear = 2026,
  opponentTeam,
  onOpenSkillTree,
  onNewCareer,
}) => {
  const xpPercent = Math.min(100, Math.round((coach.xp / coach.xpToNextLevel) * 100));
  const difficulty = coach.difficulty || 'Medium';
  const diffBadgeClass =
    difficulty === 'Easy'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      : difficulty === 'Hard'
        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
        : 'bg-amber-500/20 text-amber-300 border-amber-500/40';

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-slate-100 sticky top-0 z-40 shadow-xl">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-4">
        
        {/* Left: Team & Matchup Banner */}
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-xl shadow-md border border-white/20"
            style={{ backgroundColor: userTeam.colors.primary, color: userTeam.colors.accent || '#ffffff' }}
          >
            {userTeam.abbreviation}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-base tracking-wide text-white">
                {userTeam.name}
              </h1>
              <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-slate-800 border border-slate-700 text-emerald-400">
                {userTeam.record.wins}-{userTeam.record.losses}
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider border ${diffBadgeClass}`}
                title={`Coaching Difficulty: ${difficulty}`}
              >
                {difficulty}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1 font-semibold text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                {seasonYear} • Week {currentWeek}
              </span>
              <span>•</span>
              <span>vs</span>
              <span 
                className="font-bold text-slate-200 hover:underline cursor-pointer"
                title={`Off: ${opponentTeam.offensiveRating} | Def: ${opponentTeam.defensiveRating}`}
              >
                {opponentTeam.name} ({opponentTeam.record.wins}-{opponentTeam.record.losses})
              </span>
            </div>
          </div>
        </div>

        {/* Center: Coach Profile & Level Progression */}
        <div 
          onClick={onOpenSkillTree}
          className="flex items-center gap-3 bg-slate-800/80 hover:bg-slate-800 transition-all border border-slate-700/80 hover:border-blue-500/50 rounded-xl px-3.5 py-1.5 cursor-pointer group shadow-sm"
          title="Click to open Coach Skill Tree & Upgrade Abilities"
        >
          <div className="relative">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center font-bold text-white shadow-inner">
              <Shield className="w-5 h-5 text-blue-200" />
            </div>
            <span className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 text-[10px] font-black px-1 rounded-sm shadow">
              {coach.skillRating}
            </span>
          </div>

          <div className="flex flex-col min-w-[170px]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-100 group-hover:text-blue-300 transition-colors">
                {coach.name}
              </span>
              <span className="text-[11px] font-semibold text-blue-400">
                Lvl {coach.level}
              </span>
            </div>
            
            {/* XP Bar */}
            <div className="w-full bg-slate-700/80 rounded-full h-1.5 mt-1 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-blue-500 to-indigo-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
            
            <div className="flex items-center justify-between text-[10px] text-slate-400 mt-0.5">
              <span>{coach.archetype}</span>
              <span>{coach.xp}/{coach.xpToNextLevel} XP</span>
            </div>
          </div>

          {/* Skill points alert badge */}
          {coach.skillPoints > 0 ? (
            <div className="flex items-center gap-1 bg-amber-500/20 text-amber-400 border border-amber-500/50 px-2 py-0.5 rounded-lg text-xs font-black animate-pulse">
              <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>+{coach.skillPoints} PTS</span>
            </div>
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
          )}
        </div>

        {/* Right: GM Cap Space & Career Actions */}
        <div className="flex items-center gap-3">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl px-3 py-1 flex items-center gap-2 text-xs">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-[10px] text-slate-400 font-medium">Cap Space</div>
              <div className="font-extrabold text-emerald-400">${userTeam.capInfo.availableCap.toFixed(1)}M</div>
            </div>
          </div>

          <button
            onClick={onNewCareer}
            className="text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg border border-slate-700 hover:border-slate-600 transition-colors"
            title="Start new coach career or change teams"
          >
            New Career
          </button>
        </div>

      </div>
    </header>
  );
};

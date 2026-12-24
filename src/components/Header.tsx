import React from 'react';
import { CoachProfile } from '../types/coach';
import { Team } from '../types/team';
import { TeamLogo } from './TeamLogo';
import { Zap, ChevronRight, RotateCcw } from 'lucide-react';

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
      ? 'border-[#15803D] text-[#15803D] bg-[#15803D]/10'
      : difficulty === 'Hard'
        ? 'border-[#C81E35] text-[#C81E35] bg-[#C81E35]/10'
        : 'border-[#B45309] text-[#B45309] bg-[#B45309]/10';

  return (
    <header className="bg-[#FAFBF9] border-b-[1.5px] border-[#1C2127] text-[#14171A] sticky top-0 z-40">
      {/* Team Primary Top Accent Strip */}
      <div className="h-[3px] w-full" style={{ backgroundColor: userTeam.colors.primary }} />

      <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-3">

        {/* Left: Brand & Franchise Identity */}
        <div className="flex items-center gap-3.5">
          <div className="hidden sm:flex flex-col pr-3.5 border-r border-[#C8D0C5]">
            <span className="font-display text-lg font-bold leading-none tracking-tight text-[#14171A]">
              GRIDIRON STRATEGIST
            </span>
            <span className="font-tech text-[9px] font-semibold uppercase tracking-widest text-[#4E565E] mt-0.5">
              NFL HEAD COACH PLAYBOOK
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <TeamLogo team={userTeam} size="md" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-bold text-sm uppercase tracking-wide text-[#14171A] leading-none">
                  {userTeam.name}
                </h1>
                <span className="font-tech text-[11px] font-bold px-1.5 py-0.5 bg-[#E7EBE4] border border-[#1C2127] rounded-[2px] text-[#14171A]">
                  {userTeam.record.wins}-{userTeam.record.losses}
                </span>
                <span
                  className={`font-tech text-[10px] px-1.5 py-0.5 rounded-[2px] font-bold uppercase tracking-wider border ${diffBadgeClass}`}
                  title={`Coaching Difficulty: ${difficulty}`}
                >
                  {difficulty}
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-tech text-[10px] text-[#4E565E] mt-1">
                <span className="font-bold text-[#14171A]">{seasonYear} // WK {String(currentWeek).padStart(2, '0')}</span>
                <span>•</span>
                <span>VS</span>
                <TeamLogo team={opponentTeam} size="xs" />
                <span className="font-bold text-[#14171A]">
                  {opponentTeam.abbreviation} ({opponentTeam.record.wins}-{opponentTeam.record.losses})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Center/Right: Coach Dossier, Cap Space, Career Reset */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Coach Dossier Strip */}
          <button
            type="button"
            onClick={onOpenSkillTree}
            className="flex items-center gap-2.5 bg-[#F2F4F0] hover:bg-[#E7EBE4] transition-colors border border-[#1C2127] rounded-[2px] px-2.5 py-1.5 cursor-pointer group text-left"
            title="Click to open Coach Skill Tree & Upgrade Abilities"
          >
            <div className="w-8 h-8 bg-[#14171A] text-[#FAFBF9] rounded-[2px] flex flex-col items-center justify-center shrink-0">
              <span className="font-tech text-[8px] uppercase leading-none text-[#C8D0C5]">RTG</span>
              <span className="font-display text-sm font-bold leading-none mt-0.5">{coach.skillRating}</span>
            </div>

            <div className="flex flex-col min-w-[140px]">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-heading font-bold uppercase text-[#14171A] group-hover:text-[#1D4ED8] transition-colors truncate">
                  {coach.name}
                </span>
                <span className="font-tech text-[10px] font-bold text-[#1D4ED8] shrink-0">
                  LVL {coach.level}
                </span>
              </div>
              <div className="w-full bg-[#D9E0D6] h-1.5 mt-1 border border-[#1C2127]/30 overflow-hidden">
                <div
                  className="bg-[#1D4ED8] h-full transition-all duration-500"
                  style={{ width: `${xpPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-tech text-[9px] text-[#4E565E] mt-0.5">
                <span className="truncate">{coach.archetype}</span>
                <span className="shrink-0">{coach.xp}/{coach.xpToNextLevel}</span>
              </div>
            </div>

            {coach.skillPoints > 0 ? (
              <span className="flex items-center gap-0.5 bg-[#C81E35] text-[#FAFBF9] px-1.5 py-0.5 rounded-[2px] font-tech text-[10px] font-bold">
                <Zap className="w-3 h-3 fill-current" />
                +{coach.skillPoints}
              </span>
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#4E565E] group-hover:text-[#14171A]" />
            )}
          </button>

          {/* Cap Space Stamp */}
          <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] px-2.5 py-1 text-right hidden md:block">
            <div className="font-tech text-[9px] uppercase tracking-wider text-[#4E565E]">CAP SPACE</div>
            <div className="font-tech text-xs font-bold text-[#15803D]">
              ${userTeam.capInfo.availableCap.toFixed(1)}M
            </div>
          </div>

          <button
            type="button"
            onClick={onNewCareer}
            className="font-tech text-[11px] font-semibold uppercase tracking-wider text-[#14171A] bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] px-2.5 py-1.5 rounded-[2px] border border-[#1C2127] transition-colors cursor-pointer flex items-center gap-1"
            title="Start new coach career or switch franchises"
          >
            <RotateCcw className="w-3 h-3" />
            <span>New Career</span>
          </button>
        </div>

      </div>
    </header>
  );
};

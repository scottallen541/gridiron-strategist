import React from 'react';
import { Team } from '../types/team';
import { CoachProfile } from '../types/coach';
import { Gameplan, ScoutingReport } from '../types/gameplan';
import { 
  Tv, 
  ClipboardList, 
  Play, 
  ShieldCheck, 
  Zap, 
  ArrowRight, 
  Users, 
  AlertCircle,
  Calendar
} from 'lucide-react';

interface DashboardViewProps {
  userTeam: Team;
  opponentTeam: Team;
  currentWeek: number;
  coach: CoachProfile;
  gameplan: Gameplan;
  scoutingReport: ScoutingReport;
  onNavigate: (tab: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  userTeam,
  opponentTeam,
  currentWeek,
  coach,
  gameplan,
  scoutingReport,
  onNavigate,
}) => {
  const isReady = gameplan.gameplanReadinessScore >= 75;

  return (
    <div className="space-y-6 pb-12">
      
      {/* Hero Matchup Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-wrap items-center justify-between gap-6 relative z-10">
          
          {/* User Team */}
          <div className="flex items-center gap-4">
            <div 
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl text-white shadow-xl border border-white/20"
              style={{ backgroundColor: userTeam.colors.primary }}
            >
              {userTeam.abbreviation}
            </div>
            <div>
              <span className="text-xs font-black uppercase text-blue-400 tracking-wider">YOUR SQUAD</span>
              <h2 className="text-2xl font-black text-white">{userTeam.name}</h2>
              <div className="text-xs text-slate-400 mt-0.5">
                Record: <strong className="text-white">{userTeam.record.wins}-{userTeam.record.losses}</strong> • Off: <strong className="text-emerald-400">{userTeam.offensiveRating}</strong> • Def: <strong className="text-blue-400">{userTeam.defensiveRating}</strong>
              </div>
            </div>
          </div>

          {/* VS & Week Badge */}
          <div className="text-center bg-slate-800/80 border border-slate-700/80 px-6 py-3 rounded-2xl shadow-inner">
            <span className="text-[11px] font-black uppercase tracking-widest text-amber-400">WEEK {currentWeek}</span>
            <div className="text-2xl font-black text-white">VS</div>
            <span className="text-[10px] text-slate-400">{opponentTeam.stadiumName}</span>
          </div>

          {/* Opponent Team */}
          <div className="flex items-center gap-4 text-right">
            <div>
              <span className="text-xs font-black uppercase text-slate-400 tracking-wider">OPPONENT</span>
              <h2 className="text-2xl font-black text-white">{opponentTeam.name}</h2>
              <div className="text-xs text-slate-400 mt-0.5">
                Record: <strong className="text-white">{opponentTeam.record.wins}-{opponentTeam.record.losses}</strong> • Off: <strong className="text-amber-400">{opponentTeam.offensiveRating}</strong> • Def: <strong className="text-rose-400">{opponentTeam.defensiveRating}</strong>
              </div>
            </div>
            <div 
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl text-white shadow-xl border border-white/20"
              style={{ backgroundColor: opponentTeam.colors.primary }}
            >
              {opponentTeam.abbreviation}
            </div>
          </div>

        </div>

        {/* Quick Launch Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('scouting')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 transition-colors flex items-center gap-2"
            >
              <Tv className="w-4 h-4 text-blue-400" />
              <span>Study Opponent Tape (Tier {scoutingReport.scoutingTierUnlocked})</span>
            </button>

            <button
              onClick={() => onNavigate('gameplan')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 transition-colors flex items-center gap-2"
            >
              <ClipboardList className="w-4 h-4 text-emerald-400" />
              <span>Adjust Weekly Gameplan</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('offseason')}
              className="bg-indigo-600/90 hover:bg-indigo-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl border border-indigo-500/50 transition-all flex items-center gap-2 shadow"
            >
              <Calendar className="w-4 h-4 text-indigo-300" />
              <span>Off-Season Hub</span>
            </button>

            <button
              onClick={() => onNavigate('gameday')}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm px-6 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-2 hover:scale-[1.02]"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Enter Game Day Simulation</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3-Column Tactical Brief */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Opponent Intel Summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Tv className="w-4 h-4 text-blue-400" />
              <span>Opponent Scouting Brief</span>
            </h3>
            <span className="text-[10px] font-black text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800">
              Tier {scoutingReport.scoutingTierUnlocked} Film
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Offensive Scheme:</span>
              <div className="font-extrabold text-white mt-0.5">{scoutingReport.baseOffensivePhilosophy}</div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Run / Pass Habit:</span>
              <div className="font-extrabold text-white mt-0.5">
                {scoutingReport.overallRunPassSplit.run}% Run / {scoutingReport.overallRunPassSplit.pass}% Pass
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Vulnerabilities Detected:</span>
              <div className="font-extrabold text-emerald-400 mt-0.5">
                {scoutingReport.weaknesses.length} Major Schematic Flaws
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('scouting')}
            className="w-full text-xs text-blue-400 hover:text-blue-300 font-bold flex items-center justify-center gap-1 pt-1"
          >
            <span>Open Full Film Room</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Gameplan Readiness Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-emerald-400" />
              <span>Gameplan Readiness</span>
            </h3>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
              isReady ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
            }`}>
              {gameplan.gameplanReadinessScore}%
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Installed Counter Plays:</span>
              <div className="font-extrabold text-white mt-0.5">
                {gameplan.installedPlays.length} Plays Installed
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Touch Calibration:</span>
              <div className="font-extrabold text-white mt-0.5">
                Touch Targets & Shares Active
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Tactical Directives:</span>
              <div className="font-extrabold text-white mt-0.5">
                {gameplan.offensiveStyle} • {gameplan.defensivePrimaryCoverage}
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('gameplan')}
            className="w-full text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center justify-center gap-1 pt-1"
          >
            <span>Review Gameplan Settings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Coach Status & XP Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Coach Progression</span>
            </h3>
            <span className="text-[10px] font-black text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800">
              {coach.skillRating} OVR
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Career Record:</span>
              <div className="font-extrabold text-white mt-0.5">
                {coach.stats.wins} Wins - {coach.stats.losses} Losses
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400">Coaching Level:</span>
              <div className="font-extrabold text-white mt-0.5">
                Level {coach.level} ({coach.xp} / {coach.xpToNextLevel} XP)
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60 flex items-center justify-between">
              <div>
                <span className="text-slate-400">Unspent Skill Points:</span>
                <div className="font-black text-amber-400 text-sm mt-0.5">
                  {coach.skillPoints} Points Available
                </div>
              </div>
              {coach.skillPoints > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigate('coachTree')}
            className="w-full text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center justify-center gap-1 pt-1"
          >
            <span>Open Coach Skill Tree</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>

    </div>
  );
};

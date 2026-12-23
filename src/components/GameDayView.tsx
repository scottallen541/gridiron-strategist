import React, { useState, useEffect } from 'react';
import { Team } from '../types/team';
import { Gameplan } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import { BoxScore, PlayEvent, CoachXpDebrief } from '../types/game';
import { simulateGame, SimResult } from '../engine/simulationEngine';
import confetti from 'canvas-confetti';
import { 
  Play, 
  FastForward, 
  CheckCircle, 
  Award, 
  ShieldCheck, 
  Zap, 
  ChevronRight, 
  RefreshCw, 
  RotateCcw,
  Sparkles,
  Sliders
} from 'lucide-react';

interface GameDayViewProps {
  userTeam: Team;
  opponentTeam: Team;
  gameplan: Gameplan;
  coach: CoachProfile;
  currentWeek: number;
  onGameCompleted: (simResult: SimResult) => void;
  onAdvanceWeek: () => void;
  onOpenSkillTree: () => void;
}

export const GameDayView: React.FC<GameDayViewProps> = ({
  userTeam,
  opponentTeam,
  gameplan,
  coach,
  currentWeek,
  onGameCompleted,
  onAdvanceWeek,
  onOpenSkillTree,
}) => {
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [currentPlayIndex, setCurrentPlayIndex] = useState<number>(0);
  const [isPlayingAuto, setIsPlayingAuto] = useState<boolean>(false);
  const [playSpeedMs, setPlaySpeedMs] = useState<number>(800);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);

  // Flatten all plays from all drives
  const [allPlays, setAllPlays] = useState<PlayEvent[]>([]);

  // Run simulation once when component mounts or resets
  const startSimulation = () => {
    const result = simulateGame(userTeam, opponentTeam, gameplan, coach, true);
    setSimResult(result);
    
    const plays: PlayEvent[] = [];
    result.boxScore.drives.forEach(drive => {
      drive.plays.forEach(p => plays.push(p));
    });
    setAllPlays(plays);
    setCurrentPlayIndex(0);
    setIsGameOver(false);
    setIsPlayingAuto(false);
  };

  useEffect(() => {
    startSimulation();
  }, [userTeam.id, opponentTeam.id, currentWeek]);

  // Auto-play timer
  useEffect(() => {
    if (!isPlayingAuto || isGameOver || allPlays.length === 0) return;

    const timer = setInterval(() => {
      setCurrentPlayIndex(prev => {
        if (prev >= allPlays.length - 1) {
          setIsGameOver(true);
          setIsPlayingAuto(false);
          // Trigger confetti if user won
          if (simResult && simResult.boxScore.homeScore > simResult.boxScore.awayScore) {
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          }
          if (simResult) onGameCompleted(simResult);
          return allPlays.length - 1;
        }
        return prev + 1;
      });
    }, playSpeedMs);

    return () => clearInterval(timer);
  }, [isPlayingAuto, isGameOver, allPlays.length, playSpeedMs, simResult]);

  const handleNextPlay = () => {
    if (currentPlayIndex < allPlays.length - 1) {
      const nextIdx = currentPlayIndex + 1;
      setCurrentPlayIndex(nextIdx);
      if (nextIdx >= allPlays.length - 1) {
        setIsGameOver(true);
        if (simResult && simResult.boxScore.homeScore > simResult.boxScore.awayScore) {
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        }
        if (simResult) onGameCompleted(simResult);
      }
    }
  };

  const handleSimToEnd = () => {
    setIsPlayingAuto(false);
    setCurrentPlayIndex(allPlays.length - 1);
    setIsGameOver(true);
    if (simResult && simResult.boxScore.homeScore > simResult.boxScore.awayScore) {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
    if (simResult) onGameCompleted(simResult);
  };

  if (!simResult || allPlays.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-blue-500 mb-3" />
        <p className="text-sm font-bold text-white">Generating game day simulation...</p>
      </div>
    );
  }

  const currentPlay = allPlays[currentPlayIndex] || allPlays[0];
  const boxScore = simResult.boxScore;

  // Running scores up to current play
  const currentHomeScore = currentPlay.scoreChange ? currentPlay.scoreChange.homeScore : 0;
  const currentAwayScore = currentPlay.scoreChange ? currentPlay.scoreChange.awayScore : 0;

  // Field position percentage for visual field (0 = home endzone, 100 = away endzone)
  const ballOnFieldPercent = Math.max(5, Math.min(95, currentPlay.yardLine));

  return (
    <div className="space-y-6 pb-12">
      
      {/* SCOREBOARD BUG */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl overflow-hidden relative">
        <div className="flex flex-wrap items-center justify-between gap-4">
          
          {/* Home Team (User) */}
          <div className="flex items-center gap-3">
            <div 
              className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl text-white shadow-md border border-white/20"
              style={{ backgroundColor: userTeam.colors.primary }}
            >
              {userTeam.abbreviation}
            </div>
            <div>
              <div className="text-xs uppercase font-extrabold text-blue-400">HOME • YOUR TEAM</div>
              <div className="text-lg font-black text-white">{userTeam.name}</div>
              <div className="text-2xl font-black text-white">{currentHomeScore}</div>
            </div>
          </div>

          {/* Center Game Clock & Situation */}
          <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl px-5 py-2.5 text-center min-w-[200px] shadow-inner">
            <div className="text-xs font-black text-amber-400 tracking-wider">
              {isGameOver ? 'FINAL' : `Q${currentPlay.quarter} • ${currentPlay.timeRemaining}`}
            </div>
            <div className="text-base font-extrabold text-white mt-0.5">
              {isGameOver ? (
                currentHomeScore > currentAwayScore ? 'VICTORY' : 'DEFEAT'
              ) : (
                `${currentPlay.down === 1 ? '1st' : currentPlay.down === 2 ? '2nd' : currentPlay.down === 3 ? '3rd' : '4th'} & ${currentPlay.distance}`
              )}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Ball on {currentPlay.yardLine <= 50 ? `OWN ${currentPlay.yardLine}` : `OPP ${100 - currentPlay.yardLine}`}
            </div>
          </div>

          {/* Away Team (Opponent) */}
          <div className="flex items-center gap-3 text-right">
            <div>
              <div className="text-xs uppercase font-extrabold text-slate-400">AWAY • OPPONENT</div>
              <div className="text-lg font-black text-white">{opponentTeam.name}</div>
              <div className="text-2xl font-black text-white">{currentAwayScore}</div>
            </div>
            <div 
              className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl text-white shadow-md border border-white/20"
              style={{ backgroundColor: opponentTeam.colors.primary }}
            >
              {opponentTeam.abbreviation}
            </div>
          </div>

        </div>
      </div>

      {/* 2D INTERACTIVE FOOTBALL FIELD */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span className="font-bold flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Field Tracking
          </span>
          <span>Drive yard line: <strong>{currentPlay.yardLine}</strong></span>
        </div>

        {/* The Field */}
        <div className="relative w-full h-32 md:h-36 rounded-xl overflow-hidden border border-emerald-900/60 shadow-inner select-none flex">
          
          {/* Home Endzone */}
          <div 
            className="w-[10%] h-full flex items-center justify-center font-black text-[10px] md:text-xs text-white uppercase tracking-widest border-r border-white/40"
            style={{ backgroundColor: userTeam.colors.primary }}
          >
            <span className="-rotate-90">{userTeam.abbreviation}</span>
          </div>

          {/* Turf (80% width with 10-yard markings) */}
          <div className="relative w-[80%] h-full bg-gradient-to-r from-emerald-800 via-emerald-700 to-emerald-800 flex justify-between items-center px-4">
            {/* Yard lines */}
            {[10, 20, 30, 40, 50, 40, 30, 20, 10].map((yd, idx) => (
              <div key={idx} className="relative h-full flex flex-col justify-between items-center opacity-70">
                <span className="text-[10px] font-black text-white/70">{yd}</span>
                <div className="w-[1px] h-full bg-white/30" />
                <span className="text-[10px] font-black text-white/70">{yd}</span>
              </div>
            ))}

            {/* Ball Marker */}
            <div 
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-300 z-20 flex flex-col items-center"
              style={{ left: `${ballOnFieldPercent}%` }}
            >
              <div className="w-5 h-5 rounded-full bg-amber-400 border-2 border-slate-950 shadow-lg flex items-center justify-center font-black text-[10px] text-slate-950 animate-bounce">
                🏈
              </div>
              <div className="w-1 h-32 bg-amber-400/60 -z-10 absolute top-[-60px]" />
            </div>

            {/* First Down Line */}
            <div 
              className="absolute top-0 bottom-0 w-[2px] bg-yellow-300 shadow-[0_0_8px_rgba(253,224,71,0.8)] z-10 transition-all duration-300"
              style={{ left: `${Math.min(95, ballOnFieldPercent + (currentPlay.distance * 0.8))}%` }}
              title="First Down Marker"
            />
          </div>

          {/* Away Endzone */}
          <div 
            className="w-[10%] h-full flex items-center justify-center font-black text-[10px] md:text-xs text-white uppercase tracking-widest border-l border-white/40"
            style={{ backgroundColor: opponentTeam.colors.primary }}
          >
            <span className="rotate-90">{opponentTeam.abbreviation}</span>
          </div>

        </div>

        {/* Current Play Callout Box */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-black px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                {currentPlay.playType} • {currentPlay.yardsGained >= 0 ? `+${currentPlay.yardsGained}` : currentPlay.yardsGained} yds
              </span>
              {currentPlay.isFirstDown && (
                <span className="text-xs font-black px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40">
                  FIRST DOWN!
                </span>
              )}
              {currentPlay.isTouchdown && (
                <span className="text-xs font-black px-2.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse">
                  🔥 TOUCHDOWN!
                </span>
              )}
              {currentPlay.counterTriggered && (
                <span className="text-xs font-black px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 fill-emerald-400 text-emerald-400" />
                  GAMEPLAN COUNTER: {currentPlay.counterTriggered}
                </span>
              )}
            </div>
            <p className="text-sm font-bold text-white leading-relaxed">
              {currentPlay.description}
            </p>
          </div>

          {/* Simulation Controls */}
          {!isGameOver && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleNextPlay}
                disabled={isPlayingAuto}
                className="bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white font-bold text-xs px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <span>Next Play</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsPlayingAuto(!isPlayingAuto)}
                className={`font-black text-xs px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 shadow ${
                  isPlayingAuto ? 'bg-amber-500 text-slate-950' : 'bg-blue-600 hover:bg-blue-500 text-white'
                }`}
              >
                {isPlayingAuto ? (
                  <>
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Auto Play</span>
                  </>
                )}
              </button>

              <button
                onClick={handleSimToEnd}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5 shadow"
              >
                <FastForward className="w-4 h-4 fill-current" />
                <span>Sim to End</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* POST-GAME DEBRIEF & COACH XP BREAKDOWN (When Game is Over) */}
      {isGameOver && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6 animate-in fade-in zoom-in duration-300">
          
          {/* Victory Banner */}
          <div className="text-center space-y-2 pb-4 border-b border-slate-800">
            <span className="text-xs font-black uppercase tracking-widest text-emerald-400 bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-800">
              Week {currentWeek} Official Debrief
            </span>
            <h2 className="text-3xl font-black text-white">
              {boxScore.homeScore > boxScore.awayScore ? 'VICTORY!' : 'TOUGH DEFEAT'}
            </h2>
            <p className="text-sm font-semibold text-slate-300">
              Final Score: {userTeam.name} {boxScore.homeScore} - {opponentTeam.name} {boxScore.awayScore}
            </p>
          </div>

          {/* COACH XP EARNED & LEVEL UP REPORT */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-blue-500/40 rounded-xl p-5 shadow-lg space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
                  <Award className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <div className="text-xs uppercase font-extrabold text-blue-400">Coach Progression Rewards</div>
                  <div className="text-xl font-black text-white flex items-center gap-2">
                    <span>+{simResult.xpDebrief.totalXpEarned} Coach XP Earned</span>
                    {simResult.xpDebrief.skillPointsAwarded > 0 && (
                      <span className="text-xs font-black px-2 py-0.5 rounded bg-amber-500 text-slate-950 animate-bounce">
                        LEVEL UP! +{simResult.xpDebrief.skillPointsAwarded} SKILL PTS
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {simResult.xpDebrief.skillPointsAwarded > 0 && (
                <button
                  onClick={onOpenSkillTree}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black px-4 py-2 rounded-xl transition-all shadow flex items-center gap-1.5"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Spend Skill Points in Tree</span>
                </button>
              )}
            </div>

            {/* XP Breakdown Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs pt-2">
              <div className="bg-slate-800/80 rounded-lg p-2.5 border border-slate-700/60">
                <div className="text-slate-400">Base Game XP</div>
                <div className="text-base font-extrabold text-white">+{simResult.xpDebrief.baseXp} XP</div>
              </div>
              <div className="bg-slate-800/80 rounded-lg p-2.5 border border-slate-700/60">
                <div className="text-slate-400">Outcome Bonus</div>
                <div className="text-base font-extrabold text-emerald-400">+{simResult.xpDebrief.resultBonus} XP</div>
              </div>
              <div className="bg-slate-800/80 rounded-lg p-2.5 border border-slate-700/60">
                <div className="text-slate-400">Gameplan Counters</div>
                <div className="text-base font-extrabold text-blue-400">+{simResult.xpDebrief.gameplanCounterBonus} XP</div>
              </div>
              <div className="bg-slate-800/80 rounded-lg p-2.5 border border-slate-700/60">
                <div className="text-slate-400">Touch & Coverage Bonus</div>
                <div className="text-base font-extrabold text-purple-400">
                  +{simResult.xpDebrief.touchesFulfillmentBonus + simResult.xpDebrief.defensiveLockdownBonus} XP
                </div>
              </div>
            </div>

            {/* Gameplan Execution Notes */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
              <div className="font-bold text-slate-300 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Gameplan Execution Assessment:</span>
              </div>
              {simResult.xpDebrief.gameplanNotes.map((note, idx) => (
                <div key={idx} className="text-slate-400 flex items-start gap-1.5">
                  <span className="text-emerald-400">•</span>
                  <span>{note}</span>
                </div>
              ))}
            </div>
          </div>

          {/* BOX SCORE SUMMARY */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">Team Stat Comparison</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 text-center">
                <div className="text-slate-400">Total Yards</div>
                <div className="text-base font-black text-white mt-0.5">
                  {boxScore.totalYards.home} vs {boxScore.totalYards.away}
                </div>
              </div>
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 text-center">
                <div className="text-slate-400">Passing Yards</div>
                <div className="text-base font-black text-white mt-0.5">
                  {boxScore.passingYards.home} vs {boxScore.passingYards.away}
                </div>
              </div>
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 text-center">
                <div className="text-slate-400">Rushing Yards</div>
                <div className="text-base font-black text-white mt-0.5">
                  {boxScore.rushingYards.home} vs {boxScore.rushingYards.away}
                </div>
              </div>
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 text-center">
                <div className="text-slate-400">Sacks / Turnovers</div>
                <div className="text-base font-black text-white mt-0.5">
                  {boxScore.sacks.home} Sacks / {boxScore.turnovers.home} TO
                </div>
              </div>
            </div>
          </div>

          {/* ADVANCE TO NEXT WEEK BUTTON */}
          <div className="pt-4 flex justify-end">
            <button
              onClick={onAdvanceWeek}
              className="bg-blue-600 hover:bg-blue-500 text-white font-black text-sm px-6 py-3.5 rounded-xl transition-all shadow-lg flex items-center gap-2 hover:scale-[1.02]"
            >
              <span>Advance to Week {currentWeek + 1} & Simulate League</span>
              <ArrowForward className="w-4 h-4" />
            </button>
          </div>

        </div>
      )}

    </div>
  );
};

const ArrowForward = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
  </svg>
);

import React, { useState, useEffect } from 'react';
import { Team } from '../types/team';
import { Gameplan } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import { PlayEvent } from '../types/game';
import { simulateGame, SimResult } from '../engine/simulationEngine';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import confetti from 'canvas-confetti';
import {
  Play,
  FastForward,
  Award,
  ShieldCheck,
  Zap,
  ChevronRight,
  RefreshCw,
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
  const [playSpeedMs] = useState<number>(800);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [allPlays, setAllPlays] = useState<PlayEvent[]>([]);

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

  useEffect(() => {
    if (!isPlayingAuto || isGameOver || allPlays.length === 0) return;

    const timer = setInterval(() => {
      setCurrentPlayIndex(prev => {
        if (prev >= allPlays.length - 1) {
          setIsGameOver(true);
          setIsPlayingAuto(false);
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
      <div className="draft-panel p-12 text-center text-[#4E565E]">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#1D4ED8] mb-3" />
        <p className="font-heading text-sm font-bold uppercase text-[#14171A]">Generating game day simulation...</p>
      </div>
    );
  }

  const currentPlay = allPlays[currentPlayIndex] || allPlays[0];
  const boxScore = simResult.boxScore;

  const currentHomeScore = currentPlay.scoreChange ? currentPlay.scoreChange.homeScore : 0;
  const currentAwayScore = currentPlay.scoreChange ? currentPlay.scoreChange.awayScore : 0;
  const ballOnFieldPercent = Math.max(5, Math.min(95, currentPlay.yardLine));

  return (
    <div className="space-y-6 pb-12">

      {/* ARCHITECTURAL SCOREBOARD BUG */}
      <div className="draft-panel reg-corners overflow-hidden relative">
        <div className="draft-band px-5 py-1.5 flex items-center justify-between font-tech text-[10px] font-bold uppercase text-[#4E565E]">
          <span>WEEK {String(currentWeek).padStart(2, '0')} // GAME DAY TELEMETRY</span>
          <span>{userTeam.stadiumName}</span>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-5">
          {/* Home Team (User) */}
          <div className="flex items-center gap-3.5">
            <TeamLogo team={userTeam} size="xl" />
            <div>
              <div className="font-tech text-[10px] uppercase font-bold text-[#1D4ED8]">HOME • YOUR SQUAD</div>
              <div className="font-heading text-lg font-bold uppercase text-[#14171A] leading-tight">{userTeam.name}</div>
              <div className="font-display text-4xl font-bold text-[#14171A] leading-none mt-1">{currentHomeScore}</div>
            </div>
          </div>

          {/* Center Game Clock & Situation */}
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-6 py-3 text-center min-w-[220px]">
            <div className="font-tech text-xs font-bold text-[#C81E35] tracking-widest uppercase">
              {isGameOver ? 'FINAL SCORE' : `Q${currentPlay.quarter} • ${currentPlay.timeRemaining}`}
            </div>
            <div className="font-display text-2xl font-bold text-[#14171A] leading-tight mt-0.5">
              {isGameOver ? (
                currentHomeScore > currentAwayScore ? 'VICTORY' : 'DEFEAT'
              ) : (
                `${currentPlay.down === 1 ? '1ST' : currentPlay.down === 2 ? '2ND' : currentPlay.down === 3 ? '3RD' : '4TH'} & ${currentPlay.distance}`
              )}
            </div>
            <div className="font-tech text-[10px] text-[#4E565E] mt-0.5 uppercase">
              BALL ON {currentPlay.yardLine <= 50 ? `OWN ${currentPlay.yardLine}` : `OPP ${100 - currentPlay.yardLine}`}
            </div>
          </div>

          {/* Away Team (Opponent) */}
          <div className="flex items-center gap-3.5 text-right">
            <div>
              <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">AWAY • OPPONENT</div>
              <div className="font-heading text-lg font-bold uppercase text-[#14171A] leading-tight">{opponentTeam.name}</div>
              <div className="font-display text-4xl font-bold text-[#14171A] leading-none mt-1">{currentAwayScore}</div>
            </div>
            <TeamLogo team={opponentTeam} size="xl" />
          </div>
        </div>
      </div>

      {/* 2D DRAFTING BLUEPRINT FOOTBALL FIELD */}
      <div className="draft-panel p-4 space-y-3.5">
        <div className="flex items-center justify-between font-tech text-[11px] text-[#4E565E] px-1">
          <span className="font-bold text-[#14171A] flex items-center gap-1.5 uppercase">
            <span className="w-2.5 h-2.5 bg-[#C81E35] inline-block" />
            Live Tactical Field Tracker
          </span>
          <span>YARD LINE: <strong className="text-[#14171A]">{currentPlay.yardLine}</strong></span>
        </div>

        {/* Blueprint Drafting Field */}
        <div className="relative w-full h-36 md:h-40 rounded-[2px] overflow-hidden border-[1.5px] border-[#1C2127] select-none flex bg-[#ECEFE9]">
          {/* Home Endzone */}
          <div
            className="w-[10%] h-full flex items-center justify-center font-display text-sm md:text-base font-bold text-white uppercase tracking-widest border-r-[1.5px] border-[#1C2127]"
            style={{ backgroundColor: userTeam.colors.primary }}
          >
            <span className="-rotate-90">{userTeam.abbreviation}</span>
          </div>

          {/* Blueprint Grid Field (80% width) */}
          <div className="relative w-[80%] h-full bg-[#ECEFE9] flex justify-between items-center px-4 overflow-hidden">
            {/* Supersized Midfield Home Team Watermark */}
            <TeamWatermark
              team={userTeam}
              opacity={0.11}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28"
            />

            {[10, 20, 30, 40, 50, 40, 30, 20, 10].map((yd, idx) => (
              <div key={idx} className="relative h-full flex flex-col justify-between items-center z-10 py-1">
                <span className="font-tech text-[10px] font-bold text-[#737D87]">{yd}</span>
                <div className={`w-[1px] flex-1 my-0.5 ${yd === 50 ? 'bg-[#1C2127]/45 w-[1.5px]' : 'bg-[#B8C2B5]'}`} />
                <span className="font-tech text-[10px] font-bold text-[#737D87]">{yd}</span>
              </div>
            ))}

            {/* Ball Marker + LOS */}
            <div
              className="absolute top-0 bottom-0 -translate-x-1/2 transition-all duration-300 z-20 flex flex-col items-center justify-center"
              style={{ left: `${ballOnFieldPercent}%` }}
            >
              <div className="w-[2px] h-full bg-[#1D4ED8] absolute inset-y-0" />
              <div className="relative w-6 h-6 rounded-[2px] bg-[#14171A] border-[1.5px] border-[#FAFBF9] shadow flex items-center justify-center text-[11px]">
                🏈
              </div>
            </div>

            {/* First Down Line */}
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#C81E35] z-10 transition-all duration-300"
              style={{ left: `${Math.min(95, ballOnFieldPercent + (currentPlay.distance * 0.8))}%` }}
              title="First Down Marker"
            />
          </div>

          {/* Away Endzone */}
          <div
            className="w-[10%] h-full flex items-center justify-center font-display text-sm md:text-base font-bold text-white uppercase tracking-widest border-l-[1.5px] border-[#1C2127]"
            style={{ backgroundColor: opponentTeam.colors.primary }}
          >
            <span className="rotate-90">{opponentTeam.abbreviation}</span>
          </div>
        </div>

        {/* Current Play Callout Strip */}
        <div className="draft-subpanel p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[240px]">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="font-tech text-[11px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                {currentPlay.playType.toUpperCase()} • {currentPlay.yardsGained >= 0 ? `+${currentPlay.yardsGained}` : currentPlay.yardsGained} YDS
              </span>
              {currentPlay.isFirstDown && (
                <span className="font-tech text-[11px] font-bold px-2 py-0.5 rounded-[2px] bg-[#B45309]/12 text-[#B45309] border border-[#B45309]">
                  1ST DOWN
                </span>
              )}
              {currentPlay.isTouchdown && (
                <span className="font-tech text-[11px] font-bold px-2.5 py-0.5 rounded-[2px] bg-[#C81E35] text-[#FAFBF9]">
                  TOUCHDOWN
                </span>
              )}
              {currentPlay.counterTriggered && (
                <span className="font-tech text-[11px] font-bold px-2.5 py-0.5 rounded-[2px] bg-[#15803D] text-[#FAFBF9] flex items-center gap-1">
                  <Zap className="w-3 h-3 fill-current" />
                  COUNTER: {currentPlay.counterTriggered}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-[#14171A] leading-relaxed">
              {currentPlay.description}
            </p>
          </div>

          {/* Simulation Controls */}
          {!isGameOver && (
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleNextPlay}
                disabled={isPlayingAuto}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] disabled:opacity-50 text-[#14171A] font-heading font-bold text-xs uppercase px-3.5 py-2 rounded-[2px] border border-[#1C2127] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>Next Play</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsPlayingAuto(!isPlayingAuto)}
                className={`font-heading font-bold text-xs uppercase px-3.5 py-2 rounded-[2px] border transition-colors flex items-center gap-1.5 cursor-pointer ${
                  isPlayingAuto
                    ? 'bg-[#B45309] border-[#B45309] text-[#FAFBF9]'
                    : 'bg-[#1D4ED8] border-[#1D4ED8] hover:bg-[#14171A] hover:border-[#14171A] text-[#FAFBF9]'
                }`}
              >
                {isPlayingAuto ? (
                  <span>Pause</span>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Auto Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSimToEnd}
                className="bg-[#14171A] hover:bg-[#C81E35] text-[#FAFBF9] font-heading font-bold text-xs uppercase px-3.5 py-2 rounded-[2px] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-4 h-4 fill-current" />
                <span>Sim to End</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* POST-GAME DEBRIEF & COACH XP BREAKDOWN */}
      {isGameOver && (
        <div className="draft-panel p-6 space-y-6 relative overflow-hidden">
          <TeamWatermark
            team={userTeam}
            opacity={0.05}
            className="absolute -right-8 -top-8 w-72 h-72"
          />

          <div className="text-center space-y-2 pb-5 border-b-[1.5px] border-[#1C2127] relative z-10">
            <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8] bg-[#1D4ED8]/10 px-3 py-1 border border-[#1D4ED8] rounded-[2px]">
              WEEK {String(currentWeek).padStart(2, '0')} OFFICIAL DEBRIEF
            </span>
            <h2 className={`font-display text-4xl sm:text-5xl font-bold leading-none pt-1 ${
              boxScore.homeScore > boxScore.awayScore ? 'text-[#15803D]' : 'text-[#C81E35]'
            }`}>
              {boxScore.homeScore > boxScore.awayScore ? 'VICTORY' : 'DEFEAT'}
            </h2>
            <p className="font-tech text-sm font-bold text-[#14171A]">
              FINAL: {userTeam.name.toUpperCase()} {boxScore.homeScore} — {opponentTeam.name.toUpperCase()} {boxScore.awayScore}
            </p>
          </div>

          {/* COACH XP EARNED */}
          <div className="draft-subpanel border-[#1D4ED8] p-5 space-y-4 relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[2px] bg-[#1D4ED8] text-[#FAFBF9] flex items-center justify-center">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-tech text-[10px] uppercase font-bold text-[#1D4ED8]">Coach Progression Rewards</div>
                  <div className="font-display text-2xl font-bold text-[#14171A] flex items-center gap-2 flex-wrap">
                    <span>+{simResult.xpDebrief.totalXpEarned} COACH XP EARNED</span>
                    {simResult.xpDebrief.skillPointsAwarded > 0 && (
                      <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#C81E35] text-[#FAFBF9]">
                        LEVEL UP! +{simResult.xpDebrief.skillPointsAwarded} SKILL PTS
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {simResult.xpDebrief.skillPointsAwarded > 0 && (
                <button
                  type="button"
                  onClick={onOpenSkillTree}
                  className="bg-[#C81E35] hover:bg-[#14171A] text-[#FAFBF9] font-heading text-xs font-bold uppercase px-4 py-2 rounded-[2px] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>Spend Skill Points</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs pt-1">
              <div className="bg-[#FAFBF9] rounded-[2px] p-2.5 border border-[#C8D0C5]">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Base Game XP</div>
                <div className="font-tech text-base font-bold text-[#14171A]">+{simResult.xpDebrief.baseXp} XP</div>
              </div>
              <div className="bg-[#FAFBF9] rounded-[2px] p-2.5 border border-[#C8D0C5]">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Outcome Bonus</div>
                <div className="font-tech text-base font-bold text-[#15803D]">+{simResult.xpDebrief.resultBonus} XP</div>
              </div>
              <div className="bg-[#FAFBF9] rounded-[2px] p-2.5 border border-[#C8D0C5]">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Gameplan Counters</div>
                <div className="font-tech text-base font-bold text-[#1D4ED8]">+{simResult.xpDebrief.gameplanCounterBonus} XP</div>
              </div>
              <div className="bg-[#FAFBF9] rounded-[2px] p-2.5 border border-[#C8D0C5]">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Touch &amp; Coverage</div>
                <div className="font-tech text-base font-bold text-[#B45309]">
                  +{simResult.xpDebrief.touchesFulfillmentBonus + simResult.xpDebrief.defensiveLockdownBonus} XP
                </div>
              </div>
            </div>

            <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] p-3 text-xs space-y-1">
              <div className="font-heading font-bold text-[#14171A] uppercase tracking-wide mb-1 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                <span>Gameplan Execution Assessment:</span>
              </div>
              {simResult.xpDebrief.gameplanNotes.map((note, idx) => (
                <div key={idx} className="text-[#4E565E] flex items-start gap-1.5">
                  <span className="text-[#15803D] font-bold">•</span>
                  <span>{note}</span>
                </div>
              ))}
            </div>
          </div>

          {/* BOX SCORE SUMMARY */}
          <div className="space-y-3 relative z-10">
            <h3 className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider">Team Stat Ledger</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="draft-subpanel p-3 text-center">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Total Yards</div>
                <div className="font-tech text-base font-bold text-[#14171A] mt-0.5">
                  {boxScore.totalYards.home} vs {boxScore.totalYards.away}
                </div>
              </div>
              <div className="draft-subpanel p-3 text-center">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Passing Yards</div>
                <div className="font-tech text-base font-bold text-[#14171A] mt-0.5">
                  {boxScore.passingYards.home} vs {boxScore.passingYards.away}
                </div>
              </div>
              <div className="draft-subpanel p-3 text-center">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Rushing Yards</div>
                <div className="font-tech text-base font-bold text-[#14171A] mt-0.5">
                  {boxScore.rushingYards.home} vs {boxScore.rushingYards.away}
                </div>
              </div>
              <div className="draft-subpanel p-3 text-center">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Sacks / Turnovers</div>
                <div className="font-tech text-base font-bold text-[#14171A] mt-0.5">
                  {boxScore.sacks.home} SCK / {boxScore.turnovers.home} TO
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 flex justify-end relative z-10">
            <button
              type="button"
              onClick={onAdvanceWeek}
              className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-display text-lg font-bold tracking-wider px-6 py-3 rounded-[2px] shadow-[3px_3px_0_rgba(29,78,216,0.35)] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>ADVANCE TO WEEK {currentWeek + 1} &amp; SIMULATE LEAGUE</span>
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

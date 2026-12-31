import React, { useState, useEffect, useMemo } from 'react';
import { Team } from '../types/team';
import { Gameplan } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import {
  HalftimeAdjustment,
  HalftimeDefenseCategory,
  HalftimeOffenseCategory,
  PlayEvent,
} from '../types/game';
import {
  HalftimeState,
  SimResult,
  simulateFirstHalf,
  simulateSecondHalf,
} from '../engine/simulationEngine';
import { getSkillPlayers } from '../engine/matchupEngine';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { LiveBoxScore } from './LiveBoxScore';
import confetti from 'canvas-confetti';
import {
  Play,
  FastForward,
  Award,
  ShieldCheck,
  Zap,
  ChevronRight,
  RefreshCw,
  SlidersHorizontal,
  Swords,
  Shield,
  Timer,
  TrendingUp,
} from 'lucide-react';

interface GameDayViewProps {
  userTeam: Team;
  opponentTeam: Team;
  gameplan: Gameplan;
  coach: CoachProfile;
  currentWeek: number;
  completedResult: SimResult | null;
  savedHalftimeState: HalftimeState | null;
  onSaveHalftimeState: (halftimeState: HalftimeState) => void;
  onGameCompleted: (simResult: SimResult) => void;
  onAdvanceWeek: () => void;
  onOpenSkillTree: () => void;
  onOpenRoster?: () => void;
}

type SimPhase = 'first_half' | 'halftime' | 'second_half' | 'final';

interface OptionItem {
  value: string;
  label: string;
}

const selectClass =
  'w-full bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-3 py-2 text-xs font-tech text-[#14171A] focus:outline-none focus:border-[#1D4ED8]';

export const GameDayView: React.FC<GameDayViewProps> = ({
  userTeam,
  opponentTeam,
  gameplan,
  coach,
  currentWeek,
  completedResult,
  savedHalftimeState,
  onSaveHalftimeState,
  onGameCompleted,
  onAdvanceWeek,
  onOpenSkillTree,
  onOpenRoster,
}) => {
  const [halftimeState, setHalftimeState] = useState<HalftimeState | null>(savedHalftimeState);
  const [simResult, setSimResult] = useState<SimResult | null>(completedResult);
  const [phase, setPhase] = useState<SimPhase>(completedResult ? 'final' : 'first_half');
  const [allPlays, setAllPlays] = useState<PlayEvent[]>([]);
  const [currentPlayIndex, setCurrentPlayIndex] = useState<number>(0);
  const [isPlayingAuto, setIsPlayingAuto] = useState<boolean>(false);
  const [playSpeedMs] = useState<number>(650);

  // Halftime Adjustment selections (1 Offense + 1 Defense)
  const [offCategory, setOffCategory] = useState<HalftimeOffenseCategory>('none');
  const [offValue, setOffValue] = useState<string>('');
  const [defCategory, setDefCategory] = useState<HalftimeDefenseCategory>('none');
  const [defValue, setDefValue] = useState<string>('');
  const [appliedAdjustment, setAppliedAdjustment] = useState<HalftimeAdjustment | null>(
    completedResult?.halftimeAdjustment || null
  );

  const userSkill = useMemo(() => getSkillPlayers(userTeam), [userTeam]);
  const oppSkill = useMemo(() => getSkillPlayers(opponentTeam), [opponentTeam]);

  const startSimulation = () => {
    setIsPlayingAuto(false);
    setOffCategory('none');
    setOffValue('');
    setDefCategory('none');
    setDefValue('');

    // 1. If this week is ALREADY completed, restore the locked Final Recap (never re-sim!)
    if (completedResult) {
      const fullPlays: PlayEvent[] = [];
      completedResult.boxScore.drives.forEach(d => d.plays.forEach(p => fullPlays.push(p)));
      setSimResult(completedResult);
      setHalftimeState(savedHalftimeState);
      setAllPlays(fullPlays);
      setCurrentPlayIndex(Math.max(0, fullPlays.length - 1));
      setAppliedAdjustment(completedResult.halftimeAdjustment || null);
      setPhase('final');
      return;
    }

    // 2. If 1st half was already generated for this week, restore it without re-rolling!
    if (savedHalftimeState) {
      setHalftimeState(savedHalftimeState);
      setSimResult(null);
      setAllPlays(savedHalftimeState.firstHalfPlays);
      setCurrentPlayIndex(Math.max(0, savedHalftimeState.firstHalfPlays.length - 1));
      setAppliedAdjustment(null);
      setPhase('halftime');
      return;
    }

    // 3. Fresh week kickoff: simulate 1st half once and lock it in parent state
    const firstHalf = simulateFirstHalf(userTeam, opponentTeam, gameplan, coach, true);
    onSaveHalftimeState(firstHalf);
    setHalftimeState(firstHalf);
    setSimResult(null);
    setAllPlays(firstHalf.firstHalfPlays);
    setCurrentPlayIndex(0);
    setAppliedAdjustment(null);
    setPhase('first_half');
  };

  useEffect(() => {
    startSimulation();
  }, [userTeam.id, opponentTeam.id, currentWeek]);

  // Dynamic option lists for Halftime Offensive Adjustment (1 allowed)
  const offenseOptions = useMemo<OptionItem[]>(() => {
    switch (offCategory) {
      case 'offensiveStyle':
        return [
          { value: 'Balanced', label: 'Balanced Attack' },
          { value: 'Power Ground', label: 'Power Ground (Heavy Run)' },
          { value: 'Air Raid', label: 'Air Raid (Vertical Pass)' },
          { value: 'Quick West Coast', label: 'Quick West Coast (Rhythm Pass)' },
          { value: 'Play Action Heavy', label: 'Play Action Heavy' },
        ];
      case 'personnelPackage':
        return [
          { value: '11 Personnel (1 TE, 1 RB, 3 WR)', label: '11 Personnel (1 TE, 1 RB, 3 WR)' },
          { value: '12 Personnel (2 TE, 1 RB, 2 WR)', label: '12 Personnel (2 TE, 1 RB, 2 WR)' },
          { value: '10 Personnel (0 TE, 1 RB, 4 WR)', label: '10 Personnel (0 TE, 1 RB, 4 WR)' },
          { value: '21 Personnel (1 TE, 2 RB, 2 WR)', label: '21 Personnel (1 TE, 2 RB, 2 WR)' },
          { value: '13 Personnel (3 TE, 1 RB, 1 WR)', label: '13 Personnel (3 TE, 1 RB, 1 WR)' },
        ];
      case 'formationAlignment':
        return [
          { value: 'Balanced', label: 'Balanced Alignment' },
          { value: 'Spread / Empty', label: 'Spread / Empty (Stretch Field)' },
          { value: 'Condensed / Heavy Box', label: 'Condensed / Heavy Box (Run Leverage)' },
          { value: 'Bunch / Motion', label: 'Bunch / Motion (Man Beater)' },
        ];
      case 'tempo':
        return [
          { value: 'Normal Huddle', label: 'Normal Huddle' },
          { value: 'Up-Tempo (Hurry-Up)', label: 'Up-Tempo (Hurry-Up)' },
          { value: 'Turbo (No-Huddle / Tempo Trap)', label: 'Turbo (No-Huddle / Tempo Trap)' },
          { value: 'Chew Clock (Ground Control)', label: 'Chew Clock (Drain Clock)' },
        ];
      case 'featureWeapon':
        return [
          { value: 'feed_rb1', label: `Lean on RB1: ${userSkill.rb1.name} (+7 Target Carries)` },
          { value: 'feed_wr1', label: `Feature WR1: ${userSkill.wr1.name} (+10% Target Share)` },
          { value: 'feed_slot_depth', label: `Work WR2/WR3/WR4: ${userSkill.wr2.name} & ${userSkill.wr3.name} (+8% Share)` },
          { value: 'attack_seam_te', label: `Attack Seams: ${userSkill.te1.name} & ${userSkill.te2.name} (+9% Share)` },
          { value: 'unleash_gadget', label: `Unleash Gadget Rusher (+4 Designed Carries)` },
        ];
      default:
        return [];
    }
  }, [offCategory, userSkill]);

  // Dynamic option lists for Halftime Defensive Adjustment (1 allowed)
  const defenseOptions = useMemo<OptionItem[]>(() => {
    switch (defCategory) {
      case 'defensivePrimaryCoverage':
        return [
          { value: 'Cover 1 Man', label: 'Cover 1 Man (Press / Single-High)' },
          { value: 'Cover 2 Zone', label: 'Cover 2 Zone (2-High / Flats)' },
          { value: 'Cover 3 Sky', label: 'Cover 3 Sky (Balanced 3-Deep)' },
          { value: 'Cover 4 Quarters', label: 'Cover 4 Quarters (Prevent Explosives)' },
          { value: 'Cover 0 All-Out', label: 'Cover 0 All-Out (Zero Blitz)' },
        ];
      case 'defensiveBlitzRate':
        return [
          { value: 'Conservative (15%)', label: 'Conservative (15% — Drop 7-8)' },
          { value: 'Balanced (30%)', label: 'Balanced (30% — Standard Rush)' },
          { value: 'Aggressive (45%)', label: 'Aggressive (45% — Heavy Heat)' },
          { value: 'House Blitz (60%)', label: 'House Blitz (60% — Max Pressure)' },
        ];
      case 'stopTheRunPriority':
        return [
          { value: 'true', label: 'Stack the Box — Sell Out vs Run' },
          { value: 'false', label: 'Lighten Box — Balanced Run/Pass Fit' },
        ];
      case 'bracketWr1':
        return [
          { value: 'on', label: `Double-Team Bracket ${oppSkill.wr1.name} (Safety Help)` },
          { value: 'off', label: `Drop Bracket on ${oppSkill.wr1.name} (Standard Coverage)` },
        ];
      case 'frontPackage':
        return [
          { value: 'qb_spy', label: `Activate QB Contain Spy vs ${oppSkill.qb.name}` },
          { value: 'nascar_rush', label: 'Activate 3rd-Down NASCAR Speed Rush' },
          { value: 'balanced_front', label: 'Reset to Standard Front-7 Rotation' },
        ];
      default:
        return [];
    }
  }, [defCategory, oppSkill]);

  const hasDualHalftime = !!coach.skills['prep_t3'];

  const handleOffCategoryChange = (cat: HalftimeOffenseCategory) => {
    setOffCategory(cat);
    if (!hasDualHalftime && cat !== 'none') {
      setDefCategory('none');
      setDefValue('');
    }
    if (cat === 'offensiveStyle') setOffValue(gameplan.offensiveStyle === 'Air Raid' ? 'Power Ground' : 'Air Raid');
    else if (cat === 'personnelPackage') setOffValue(gameplan.personnelPackage.startsWith('10') ? '12 Personnel (2 TE, 1 RB, 2 WR)' : '10 Personnel (0 TE, 1 RB, 4 WR)');
    else if (cat === 'formationAlignment') setOffValue(gameplan.formationAlignment === 'Spread / Empty' ? 'Condensed / Heavy Box' : 'Spread / Empty');
    else if (cat === 'tempo') setOffValue(gameplan.tempo === 'Up-Tempo (Hurry-Up)' ? 'Chew Clock (Ground Control)' : 'Up-Tempo (Hurry-Up)');
    else if (cat === 'featureWeapon') setOffValue('feed_wr1');
    else setOffValue('');
  };

  const handleDefCategoryChange = (cat: HalftimeDefenseCategory) => {
    setDefCategory(cat);
    if (!hasDualHalftime && cat !== 'none') {
      setOffCategory('none');
      setOffValue('');
    }
    if (cat === 'defensivePrimaryCoverage') setDefValue(gameplan.defensivePrimaryCoverage === 'Cover 4 Quarters' ? 'Cover 1 Man' : 'Cover 4 Quarters');
    else if (cat === 'defensiveBlitzRate') setDefValue(gameplan.defensiveBlitzRate === 'Aggressive (45%)' ? 'Conservative (15%)' : 'Aggressive (45%)');
    else if (cat === 'stopTheRunPriority') setDefValue(gameplan.stopTheRunPriority ? 'false' : 'true');
    else if (cat === 'bracketWr1') setDefValue(gameplan.activeSubStrategyRuleIds?.includes('sub_star_wr_bracket') ? 'off' : 'on');
    else if (cat === 'frontPackage') setDefValue('qb_spy');
    else setDefValue('');
  };

  const finalizeGame = (result: SimResult, fullPlays: PlayEvent[]) => {
    setSimResult(result);
    setAllPlays(fullPlays);
    setCurrentPlayIndex(Math.max(0, fullPlays.length - 1));
    setPhase('final');
    setIsPlayingAuto(false);
    if (result.boxScore.homeScore > result.boxScore.awayScore) {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
    onGameCompleted(result);
  };

  // Auto-play ticker across first half (pauses at Halftime!) and second half (finishes at Final!)
  useEffect(() => {
    if (!isPlayingAuto || phase === 'halftime' || phase === 'final' || allPlays.length === 0) return;

    const timer = setInterval(() => {
      setCurrentPlayIndex(prev => {
        if (prev >= allPlays.length - 1) {
          setIsPlayingAuto(false);
          if (phase === 'first_half') {
            setPhase('halftime');
          } else if (phase === 'second_half' && simResult) {
            setPhase('final');
            if (simResult.boxScore.homeScore > simResult.boxScore.awayScore) {
              confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
            }
            onGameCompleted(simResult);
          }
          return allPlays.length - 1;
        }
        return prev + 1;
      });
    }, playSpeedMs);

    return () => clearInterval(timer);
  }, [isPlayingAuto, phase, allPlays.length, playSpeedMs, simResult]);

  const handleNextPlay = () => {
    if (phase === 'halftime' || phase === 'final') return;
    if (currentPlayIndex < allPlays.length - 1) {
      setCurrentPlayIndex(currentPlayIndex + 1);
    } else {
      if (phase === 'first_half') {
        setIsPlayingAuto(false);
        setPhase('halftime');
      } else if (phase === 'second_half' && simResult) {
        finalizeGame(simResult, allPlays);
      }
    }
  };

  const handleSimToHalftime = () => {
    if (phase !== 'first_half' || !halftimeState) return;
    setIsPlayingAuto(false);
    setCurrentPlayIndex(Math.max(0, halftimeState.firstHalfPlays.length - 1));
    setPhase('halftime');
  };

  const buildCurrentAdjustment = (): HalftimeAdjustment => {
    const offOpt = offenseOptions.find(o => o.value === offValue);
    const defOpt = defenseOptions.find(o => o.value === defValue);
    return {
      offense: {
        category: offCategory,
        value: offValue,
        label: offCategory === 'none' ? 'Stay the Course' : offOpt?.label || offValue,
      },
      defense: {
        category: defCategory,
        value: defValue,
        label: defCategory === 'none' ? 'Stay the Course' : defOpt?.label || defValue,
      },
    };
  };

  const handleLockHalftimeAdjustments = (simStraightToEnd: boolean) => {
    if (!halftimeState) return;
    const adj = buildCurrentAdjustment();
    setAppliedAdjustment(adj);

    const fullResult = simulateSecondHalf(halftimeState, adj);
    const fullPlays: PlayEvent[] = [];
    fullResult.boxScore.drives.forEach(d => d.plays.forEach(p => fullPlays.push(p)));

    if (simStraightToEnd) {
      finalizeGame(fullResult, fullPlays);
    } else {
      setSimResult(fullResult);
      setAllPlays(fullPlays);
      const firstQ3Index = Math.min(halftimeState.firstHalfPlays.length, Math.max(0, fullPlays.length - 1));
      setCurrentPlayIndex(firstQ3Index);
      setPhase('second_half');
      setIsPlayingAuto(false);
    }
  };

  const handleSimToEnd = () => {
    setIsPlayingAuto(false);
    if (phase === 'first_half' && halftimeState) {
      // Sim straight through 2nd half with no adjustments
      const fullResult = simulateSecondHalf(halftimeState, null);
      const fullPlays: PlayEvent[] = [];
      fullResult.boxScore.drives.forEach(d => d.plays.forEach(p => fullPlays.push(p)));
      finalizeGame(fullResult, fullPlays);
    } else if (phase === 'second_half' && simResult) {
      finalizeGame(simResult, allPlays);
    }
  };

  const playsUpToNow = useMemo(
    () => allPlays.slice(0, currentPlayIndex + 1),
    [allPlays, currentPlayIndex]
  );

  if ((!halftimeState && !simResult) || allPlays.length === 0) {
    return (
      <div className="draft-panel p-12 text-center text-[#4E565E]">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#1D4ED8] mb-3" />
        <p className="font-heading text-sm font-bold uppercase text-[#14171A]">Generating game day simulation...</p>
      </div>
    );
  }

  const currentPlay = allPlays[currentPlayIndex] || allPlays[0];
  const currentHomeScore = currentPlay.scoreChange ? currentPlay.scoreChange.homeScore : 0;
  const currentAwayScore = currentPlay.scoreChange ? currentPlay.scoreChange.awayScore : 0;
  const ballOnFieldPercent = Math.max(5, Math.min(95, currentPlay.yardLine));
  const isGameOver = phase === 'final' && simResult !== null;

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
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-6 py-3 text-center min-w-[235px]">
            <div className="font-tech text-xs font-bold text-[#C81E35] tracking-widest uppercase">
              {phase === 'final'
                ? currentPlay.quarter >= 5 ? 'FINAL (OT)' : 'FINAL SCORE'
                : phase === 'halftime'
                  ? 'HALFTIME • 0:00'
                  : `${currentPlay.quarter >= 5 ? 'OT' : `Q${currentPlay.quarter}`} • ${currentPlay.timeRemaining}`}
            </div>
            <div className="font-display text-2xl font-bold text-[#14171A] leading-tight mt-0.5">
              {phase === 'final' ? (
                currentHomeScore > currentAwayScore ? 'VICTORY' : currentHomeScore < currentAwayScore ? 'DEFEAT' : 'TIE GAME'
              ) : phase === 'halftime' ? (
                'LOCKER ROOM'
              ) : (
                `${currentPlay.down === 1 ? '1ST' : currentPlay.down === 2 ? '2ND' : currentPlay.down === 3 ? '3RD' : '4TH'} & ${currentPlay.distance}`
              )}
            </div>
            <div className="font-tech text-[10px] text-[#4E565E] mt-0.5 uppercase">
              {phase === 'halftime'
                ? hasDualHalftime ? '1 OFFENSE + 1 DEFENSE ADJUSTMENT' : '1 ADJUSTMENT (OFF OR DEF)'
                : `BALL ON ${currentPlay.yardLine <= 50 ? `OWN ${currentPlay.yardLine}` : `OPP ${100 - currentPlay.yardLine}`}`}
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

        {/* Active 2nd-Half Adjustments Banner */}
        {appliedAdjustment && (appliedAdjustment.offense.category !== 'none' || appliedAdjustment.defense.category !== 'none') && (
          <div className="px-5 py-2 border-t border-[#C8D0C5] bg-[#1D4ED8]/8 flex flex-wrap items-center justify-between gap-2 font-tech text-[11px]">
            <span className="font-bold uppercase text-[#1D4ED8] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>2ND-HALF ADJUSTMENTS ACTIVE:</span>
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[#14171A]">
              <span>
                <strong className="text-[#1D4ED8]">OFF:</strong> {appliedAdjustment.offense.label}
              </span>
              <span className="text-[#C8D0C5]">|</span>
              <span>
                <strong className="text-[#C81E35]">DEF:</strong> {appliedAdjustment.defense.label}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 2D DRAFTING BLUEPRINT FOOTBALL FIELD + PLAY CONTROLS */}
      {(() => {
        const ord = (d: number) => (d === 1 ? '1ST' : d === 2 ? '2ND' : d === 3 ? '3RD' : `${d}TH`);
        const isGoalToGo = currentPlay.yardLine + currentPlay.distance >= 100;
        const downDistLabel =
          currentPlay.playType === 'Kickoff'
            ? 'KICKOFF'
            : `${ord(currentPlay.down)} & ${isGoalToGo ? 'GOAL' : currentPlay.distance}`;
        const ballSpotLabel =
          currentPlay.yardLine === 50
            ? '50 YD LINE'
            : currentPlay.yardLine < 50
            ? `OWN ${currentPlay.yardLine}`
            : `OPP ${100 - currentPlay.yardLine}`;
        const possAbbr = currentPlay.possessionTeamId === userTeam.id ? userTeam.abbreviation : opponentTeam.abbreviation;

        return (
          <div className="draft-panel p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-tech text-[11px] text-[#4E565E] px-1">
              <span className="font-bold text-[#14171A] flex items-center gap-1.5 uppercase">
                <span className="w-2.5 h-2.5 bg-[#C81E35] inline-block" />
                Live Tactical Field Tracker
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9] font-bold tracking-wider">
                  {possAbbr} BALL
                </span>
                <span className="px-2.5 py-0.5 rounded-[2px] bg-[#1D4ED8] text-[#FAFBF9] font-bold tracking-wider">
                  {downDistLabel}
                </span>
                <span className="px-2 py-0.5 rounded-[2px] bg-[#F2F4F0] text-[#14171A] border border-[#1C2127] font-bold">
                  AT {ballSpotLabel}
                </span>
                <span className="px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] font-bold">
                  {currentPlay.quarter >= 5 ? 'OT' : `Q${currentPlay.quarter}`} • {currentPlay.timeRemaining}
                </span>
              </div>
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

            {/* Current Play Callout Strip + Sim Action Buttons */}
            <div className="draft-subpanel p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[240px]">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="font-tech text-[11px] font-bold px-2 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                    {downDistLabel} • {ballSpotLabel}
                  </span>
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
          {(phase === 'first_half' || phase === 'second_half') && (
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

              {phase === 'first_half' && (
                <button
                  type="button"
                  onClick={handleSimToHalftime}
                  className="bg-[#C81E35] hover:bg-[#14171A] text-[#FAFBF9] font-heading font-bold text-xs uppercase px-3.5 py-2 rounded-[2px] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>Sim to Halftime</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSimToEnd}
                className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-heading font-bold text-xs uppercase px-3.5 py-2 rounded-[2px] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-4 h-4 fill-current" />
                <span>Sim to End</span>
              </button>
            </div>
          )}
        </div>
      </div>
        );
      })()}

      {/* HALFTIME LOCKER ROOM ADJUSTMENTS PANEL (1 OFFENSE + 1 DEFENSE) */}
      {phase === 'halftime' && (
        <div className="draft-panel border-[#C81E35] overflow-hidden">
          <div className="bg-[#14171A] text-[#FAFBF9] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-[#C81E35]" />
              <div>
                <h3 className="font-display text-xl font-bold tracking-wider uppercase leading-none">
                  HALFTIME LOCKER ROOM ADJUSTMENTS
                </h3>
                <p className="font-tech text-[10px] text-[#C8D0C5] mt-0.5 uppercase">
                  {hasDualHalftime
                    ? 'Triple Threat Active — Make 1 Offensive AND 1 Defensive adjustment simultaneously (+1.0 2nd-Half Execution Surge).'
                    : 'Base Coach Limit — Choose 1 adjustment (Offense OR Defense). Unlock Game Prep Tier 3 for simultaneous Dual Adjustments + Surge.'}
                </p>
              </div>
            </div>
            <span className={`font-tech text-[10px] font-bold px-2.5 py-1 rounded-[2px] uppercase ${hasDualHalftime ? 'bg-[#15803D] text-[#FAFBF9]' : 'bg-[#C81E35] text-[#FAFBF9]'}`}>
              {hasDualHalftime ? 'DUAL: 1 OFF + 1 DEF + SURGE' : 'BASE: 1 ADJ (OFF OR DEF)'}
            </span>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* OFFENSIVE ADJUSTMENT (1 SLOT) */}
            <div className="draft-subpanel p-4 space-y-3 border-l-4 border-l-[#1D4ED8]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-heading text-xs font-bold uppercase text-[#1D4ED8] flex items-center gap-1.5">
                  <Swords className="w-4 h-4" />
                  <span>Offensive Adjustment (1 Slot)</span>
                </h4>
                <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#14171A] border border-[#C8D0C5]">
                  {offCategory === 'none' ? 'NO CHANGE' : '1 / 1 USED'}
                </span>
              </div>

              <div className="font-tech text-[10px] text-[#4E565E] bg-[#FAFBF9] border border-[#D6DDD3] rounded-[2px] p-2 space-y-0.5">
                <div>
                  <strong className="text-[#14171A]">1ST HALF:</strong> {gameplan.offensiveStyle} •{' '}
                  {gameplan.personnelPackage.split(' ')[0]} Pers. • {gameplan.formationAlignment || 'Balanced'}
                </div>
                <div>
                  <strong className="text-[#14171A]">TEMPO:</strong> {gameplan.tempo}
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="font-tech text-[10px] font-bold uppercase text-[#4E565E] block mb-1">
                    Adjustment Lever
                  </label>
                  <select
                    aria-label="Offensive Halftime Adjustment Lever"
                    value={offCategory}
                    onChange={e => handleOffCategoryChange(e.target.value as HalftimeOffenseCategory)}
                    className={selectClass}
                  >
                    <option value="none">Stay the Course (No Offensive Change)</option>
                    <option value="offensiveStyle">Switch Offensive Style</option>
                    <option value="personnelPackage">Switch Base Personnel Package</option>
                    <option value="formationAlignment">Switch Formation Alignment</option>
                    <option value="tempo">Switch Tempo &amp; Clock Control</option>
                    <option value="featureWeapon">Shift Feature Weapon / Target Emphasis</option>
                  </select>
                </div>

                {offCategory !== 'none' && (
                  <div>
                    <label className="font-tech text-[10px] font-bold uppercase text-[#1D4ED8] block mb-1">
                      2nd-Half Offensive Directive
                    </label>
                    <select
                      aria-label="Offensive Halftime Directive"
                      value={offValue}
                      onChange={e => setOffValue(e.target.value)}
                      className={selectClass}
                    >
                      {offenseOptions.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* DEFENSIVE ADJUSTMENT (1 SLOT) */}
            <div className="draft-subpanel p-4 space-y-3 border-l-4 border-l-[#C81E35]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-heading text-xs font-bold uppercase text-[#C81E35] flex items-center gap-1.5">
                  <Shield className="w-4 h-4" />
                  <span>Defensive Adjustment (1 Slot)</span>
                </h4>
                <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#14171A] border border-[#C8D0C5]">
                  {defCategory === 'none' ? 'NO CHANGE' : '1 / 1 USED'}
                </span>
              </div>

              <div className="font-tech text-[10px] text-[#4E565E] bg-[#FAFBF9] border border-[#D6DDD3] rounded-[2px] p-2 space-y-0.5">
                <div>
                  <strong className="text-[#14171A]">1ST HALF:</strong> {gameplan.defensivePrimaryCoverage} •{' '}
                  Blitz {gameplan.defensiveBlitzRate}
                </div>
                <div>
                  <strong className="text-[#14171A]">FRONT:</strong>{' '}
                  {gameplan.stopTheRunPriority ? 'Stop the Run Box' : 'Balanced Front'} •{' '}
                  {gameplan.activeSubStrategyRuleIds?.includes('sub_star_wr_bracket') ? `Bracketing ${oppSkill.wr1.name}` : 'No WR1 Bracket'}
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="font-tech text-[10px] font-bold uppercase text-[#4E565E] block mb-1">
                    Adjustment Lever
                  </label>
                  <select
                    aria-label="Defensive Halftime Adjustment Lever"
                    value={defCategory}
                    onChange={e => handleDefCategoryChange(e.target.value as HalftimeDefenseCategory)}
                    className={selectClass}
                  >
                    <option value="none">Stay the Course (No Defensive Change)</option>
                    <option value="defensivePrimaryCoverage">Switch Primary Coverage Shell</option>
                    <option value="defensiveBlitzRate">Switch Blitz Frequency</option>
                    <option value="stopTheRunPriority">Toggle Run Defense Box Priority</option>
                    <option value="bracketWr1">Toggle Star WR1 Double-Team Bracket</option>
                    <option value="frontPackage">Switch Front-7 QB Spy / Speed Rush</option>
                  </select>
                </div>

                {defCategory !== 'none' && (
                  <div>
                    <label className="font-tech text-[10px] font-bold uppercase text-[#C81E35] block mb-1">
                      2nd-Half Defensive Directive
                    </label>
                    <select
                      aria-label="Defensive Halftime Directive"
                      value={defValue}
                      onChange={e => setDefValue(e.target.value)}
                      className={selectClass}
                    >
                      {defenseOptions.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-[#ECEFE9] border-t border-[#C8D0C5] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => handleLockHalftimeAdjustments(false)}
              className="bg-[#1D4ED8] hover:bg-[#14171A] text-[#FAFBF9] font-display text-base font-bold tracking-wider uppercase px-5 py-2.5 rounded-[2px] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Lock Adjustments &amp; Kick Off 2nd Half</span>
            </button>

            <button
              type="button"
              onClick={() => handleLockHalftimeAdjustments(true)}
              className="bg-[#14171A] hover:bg-[#C81E35] text-[#FAFBF9] font-display text-base font-bold tracking-wider uppercase px-5 py-2.5 rounded-[2px] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <FastForward className="w-4 h-4 fill-current" />
              <span>Lock &amp; Sim to Final</span>
            </button>
          </div>
        </div>
      )}

      {/* POST-GAME DEBRIEF & COACH XP BREAKDOWN */}
      {isGameOver && simResult && (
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
              simResult.boxScore.homeScore > simResult.boxScore.awayScore
                ? 'text-[#15803D]'
                : simResult.boxScore.homeScore === simResult.boxScore.awayScore
                  ? 'text-[#B45309]'
                  : 'text-[#C81E35]'
            }`}>
              {simResult.boxScore.homeScore > simResult.boxScore.awayScore
                ? simResult.boxScore.homeQuarterScores.length > 4 ? 'OVERTIME VICTORY' : 'VICTORY'
                : simResult.boxScore.homeScore === simResult.boxScore.awayScore
                  ? 'TIE GAME (OT)'
                  : simResult.boxScore.homeQuarterScores.length > 4 ? 'OVERTIME DEFEAT' : 'DEFEAT'}
            </h2>
            <p className="font-tech text-sm font-bold text-[#14171A]">
              FINAL{simResult.boxScore.homeQuarterScores.length > 4 ? ' (OT)' : ''}: {userTeam.name.toUpperCase()} {simResult.boxScore.homeScore} — {opponentTeam.name.toUpperCase()} {simResult.boxScore.awayScore}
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

              {coach.skillPoints > 0 && (
                <button
                  type="button"
                  onClick={onOpenSkillTree}
                  className="bg-[#C81E35] hover:bg-[#14171A] text-[#FAFBF9] font-heading text-xs font-bold uppercase px-4 py-2 rounded-[2px] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>Spend Skill Points ({coach.skillPoints})</span>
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

          {/* WEEKLY PLAYER PROGRESSION & XP REPORT */}
          {simResult.playerXpUpdates && simResult.playerXpUpdates.length > 0 && (() => {
            const totalPendingUpgrades = userTeam.roster.reduce(
              (sum, p) => sum + (p.upgradePoints ?? 0),
              0
            );
            const playersUnlockedThisWeek = simResult.playerXpUpdates.filter(
              u => u.upgradePointsEarned > 0
            ).length;
            const topUpdates = simResult.playerXpUpdates.slice(0, 8);

            return (
              <div className="draft-subpanel border-[#15803D] p-5 space-y-4 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[2px] bg-[#15803D] text-[#FAFBF9] flex items-center justify-center shrink-0">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-tech text-[10px] uppercase font-bold text-[#15803D]">
                        Weekly Player Development // Stat-Based XP
                      </div>
                      <div className="font-display text-2xl font-bold text-[#14171A] leading-tight flex items-center gap-2 flex-wrap">
                        <span>TOP WEEKLY PLAYER XP EARNERS</span>
                        {playersUnlockedThisWeek > 0 && (
                          <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#15803D] text-[#FAFBF9]">
                            {playersUnlockedThisWeek} NEW UPGRADE{playersUnlockedThisWeek === 1 ? '' : 'S'} UNLOCKED!
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {onOpenRoster && (
                    <button
                      type="button"
                      onClick={onOpenRoster}
                      className={`font-heading text-xs font-bold uppercase px-4 py-2 rounded-[2px] transition-colors flex items-center gap-1.5 cursor-pointer ${
                        totalPendingUpgrades > 0
                          ? 'bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9]'
                          : 'bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border border-[#1C2127]'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>
                        {totalPendingUpgrades > 0
                          ? `Develop Players in Roster (${totalPendingUpgrades} Ready)`
                          : 'View Player Development in Roster'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {topUpdates.map(u => {
                    const pct = Math.min(100, Math.round((u.newXp / Math.max(1, u.xpToNextUpgrade)) * 100));
                    return (
                      <div
                        key={u.playerId}
                        className={`rounded-[2px] border p-3 space-y-1.5 ${
                          u.upgradePointsEarned > 0
                            ? 'bg-[#15803D]/[0.06] border-[#15803D]'
                            : 'bg-[#FAFBF9] border-[#C8D0C5]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-tech text-[10px] font-bold text-[#1D4ED8]">{u.position}</span>
                              <span className="font-bold text-xs text-[#14171A]">{u.playerName}</span>
                              <span className="font-tech text-[9px] font-bold px-1 py-0.2 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                                {u.devTrait.toUpperCase()}
                              </span>
                            </div>
                            <div className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                              {u.statSummary}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-tech text-xs font-bold text-[#15803D]">+{u.xpEarned} XP</div>
                            {u.upgradePointsEarned > 0 && (
                              <span className="inline-block font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#15803D] text-[#FAFBF9] mt-0.5">
                                +{u.upgradePointsEarned} UPGRADE PT
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[#E7EBE4] rounded-[1px] overflow-hidden border border-[#C8D0C5]">
                            <div
                              className={`h-full ${u.totalUpgradePoints > 0 ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'}`}
                              style={{ width: `${u.totalUpgradePoints > 0 ? 100 : pct}%` }}
                            />
                          </div>
                          <span className="font-tech text-[9px] text-[#4E565E] shrink-0">
                            {u.newXp}/{u.xpToNextUpgrade}
                          </span>
                        </div>

                        {u.bonusTags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {u.bonusTags.map((tag, i) => (
                              <span
                                key={i}
                                className="font-tech text-[9px] font-bold px-1.5 py-0.2 rounded-[2px] bg-[#F2F4F0] text-[#4E565E] border border-[#C8D0C5]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="pt-1 flex justify-end relative z-10">
            <button
              type="button"
              onClick={onAdvanceWeek}
              className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-display text-lg font-bold tracking-wider px-6 py-3 rounded-[2px] shadow-[3px_3px_0_rgba(29,78,216,0.35)] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>
                {currentWeek >= 18
                  ? 'FINISH REGULAR SEASON → ENTER NFL PLAYOFFS'
                  : `ADVANCE TO WEEK ${currentWeek + 1} & SIMULATE LEAGUE`}
              </span>
              <ArrowForward className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* LIVE BOX SCORE (REAL-TIME THROUGHOUT Q1, Q2, HALFTIME, Q3, Q4 & FINAL) */}
      <LiveBoxScore
        homeTeam={userTeam}
        awayTeam={opponentTeam}
        playsUpToNow={playsUpToNow}
        currentQuarter={currentPlay.quarter}
        phase={phase}
      />

    </div>
  );
};

const ArrowForward = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
  </svg>
);

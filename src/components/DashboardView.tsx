import React from 'react';
import { Team, formatRecord } from '../types/team';
import { CoachProfile } from '../types/coach';
import { Gameplan, ScoutingReport } from '../types/gameplan';
import { MADDEN_OFFENSIVE_PLAYBOOKS, MADDEN_DEFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';
import { BatchSimSummary, MultiWeekSimMode, SeasonPhase } from '../engine/seasonRecapEngine';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { PlayDiagramSvg } from './PlayDiagramSvg';
import {
  Tv,
  ClipboardList,
  Play,
  ShieldCheck,
  ArrowRight,
  Calendar,
  Lock,
  FastForward,
  Trophy,
  Flag,
  X,
} from 'lucide-react';

interface DashboardViewProps {
  userTeam: Team;
  opponentTeam: Team;
  currentWeek: number;
  seasonYear?: number;
  seasonPhase?: SeasonPhase;
  coach: CoachProfile;
  gameplan: Gameplan;
  scoutingReport: ScoutingReport;
  lastBatchSimSummary?: BatchSimSummary | null;
  onDismissBatchSummary?: () => void;
  onSimulateMultiWeek?: (mode: MultiWeekSimMode) => void;
  onNavigate: (tab: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  userTeam,
  opponentTeam,
  currentWeek,
  seasonYear = 2026,
  seasonPhase = 'regular',
  coach,
  gameplan,
  scoutingReport,
  lastBatchSimSummary,
  onDismissBatchSummary,
  onSimulateMultiWeek,
  onNavigate,
}) => {
  const isReady = gameplan.gameplanReadinessScore >= 75;
  const offPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === gameplan.offensivePlaybookId) || MADDEN_OFFENSIVE_PLAYBOOKS[0];
  const defPb = MADDEN_DEFENSIVE_PLAYBOOKS.find(p => p.id === gameplan.defensivePlaybookId) || MADDEN_DEFENSIVE_PLAYBOOKS[0];
  const offFocus = gameplan.weeklyOffensiveFocus || offPb.signaturePlays[0];
  const defFocus = gameplan.weeklyDefensiveFocus || defPb.signaturePlays[0];
  const advance4Target = Math.min(18, currentWeek + 4);
  const advance4Label = currentWeek + 4 > 18 ? 'Finish Reg. Season' : `WK ${currentWeek} → WK ${advance4Target}`;

  return (
    <div className="space-y-6 pb-12">

      {/* Multi-Week Simulation Summary Banner */}
      {lastBatchSimSummary && lastBatchSimSummary.games.length > 0 && (
        <div className="draft-panel border-l-4 border-l-[#1D4ED8] overflow-hidden">
          <div className="draft-band px-4 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-tech text-[11px] font-bold uppercase text-[#14171A]">
              <FastForward className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>
                SIMULATION LOG // WEEKS {lastBatchSimSummary.fromWeek}–{lastBatchSimSummary.toWeek} ({lastBatchSimSummary.wins}-{lastBatchSimSummary.losses}
                {lastBatchSimSummary.ties > 0 ? `-${lastBatchSimSummary.ties}` : ''} · +{lastBatchSimSummary.totalCoachXp} COACH XP
                {lastBatchSimSummary.coachLevelsGained > 0 ? ` · +${lastBatchSimSummary.coachLevelsGained} LVL!` : ''})
              </span>
            </div>
            {onDismissBatchSummary && (
              <button
                type="button"
                onClick={onDismissBatchSummary}
                className="text-[#4E565E] hover:text-[#14171A] p-0.5 cursor-pointer"
                title="Dismiss sim summary"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="p-3.5 flex flex-wrap gap-2">
            {lastBatchSimSummary.games.map(g => (
              <div
                key={g.week}
                className={`px-2.5 py-1.5 rounded-[2px] border font-tech text-[11px] flex items-center gap-2 ${
                  g.outcome === 'W'
                    ? 'bg-[#15803D]/10 border-[#15803D]/45 text-[#14171A]'
                    : g.outcome === 'T'
                      ? 'bg-[#B45309]/10 border-[#B45309]/45 text-[#14171A]'
                      : 'bg-[#C81E35]/8 border-[#C81E35]/40 text-[#14171A]'
                }`}
              >
                <span className="font-bold text-[#4E565E]">W{g.week}</span>
                <span
                  className={`font-bold ${
                    g.outcome === 'W'
                      ? 'text-[#15803D]'
                      : g.outcome === 'T'
                        ? 'text-[#B45309]'
                        : 'text-[#C81E35]'
                  }`}
                >
                  {g.outcome}
                </span>
                <span>vs {g.opponentAbbr}</span>
                <span className="font-bold">
                  {g.userScore}–{g.oppScore}
                  {g.wentToOt ? ' (OT)' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Postseason / Season Recap Status Banner */}
      {(seasonPhase === 'playoffs' || seasonPhase === 'season_recap') && (
        <div className="draft-panel border-[1.5px] border-[#B45309] bg-[#B45309]/8 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#B45309] shrink-0" />
            <div>
              <div className="font-heading text-sm font-bold uppercase text-[#14171A]">
                {seasonPhase === 'playoffs'
                  ? `${seasonYear} NFL PLAYOFFS ARE UNDERWAY!`
                  : `${seasonYear} SEASON END RECAP & DEVELOPMENT MOMENT READY!`}
              </div>
              <p className="text-xs text-[#4E565E]">
                {seasonPhase === 'playoffs'
                  ? 'Regular season is complete. Open the Playoff Bracket to simulate postseason rounds and crown the Super Bowl Champion.'
                  : 'Review Awards, Pro Bowl selections, League Stat Leaders, and claim your Season-Stat Extra Development boosts before Off-Season starts.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('recap')}
            className="bg-[#14171A] hover:bg-[#B45309] text-[#FAFBF9] font-display text-base font-bold tracking-wider px-5 py-2.5 rounded-[2px] flex items-center gap-2 cursor-pointer"
          >
            <span>{seasonPhase === 'playoffs' ? 'OPEN PLAYOFF BRACKET' : 'OPEN SEASON END RECAP'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hero Matchup Dossier */}
      <div className="draft-panel reg-corners relative overflow-hidden">
        {/* Supersized Faded Franchise Watermark */}
        <TeamWatermark
          team={userTeam}
          opacity={0.10}
          className="absolute -right-8 -top-10 w-80 h-80"
        />

        {/* Top Technical Meta Strip */}
        <div className="draft-band px-5 py-2 flex flex-wrap items-center justify-between gap-2 relative z-10">
          <div className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#14171A] flex items-center gap-2">
            <span>WEEK {String(currentWeek).padStart(2, '0')} DOSSIER</span>
            <span className="text-[#737D87]">//</span>
            <span className="text-[#4E565E]">{opponentTeam.stadiumName}</span>
          </div>
          <div className="flex items-center gap-2 font-tech text-[10px]">
            <span className="px-2 py-0.5 bg-[#FAFBF9] border border-[#1C2127] font-bold uppercase">
              DIFFICULTY: {coach.difficulty || 'MEDIUM'}
            </span>
            <span className="px-2 py-0.5 bg-[#1D4ED8]/10 border border-[#1D4ED8] text-[#1D4ED8] font-bold uppercase">
              TIER {scoutingReport.scoutingTierUnlocked} FILM UNLOCKED
            </span>
          </div>
        </div>

        <div className="p-6 relative z-10 space-y-5">
          {/* Monumental Nike-Futura Style Display Headline */}
          <div>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#14171A] leading-[1.02]">
              {userTeam.abbreviation} WEEK {String(currentWeek).padStart(2, '0')} <span className="text-[#C81E35]">//</span> VS {opponentTeam.name}
            </h2>
            <p className="font-tech text-xs text-[#4E565E] mt-1.5 uppercase tracking-wide">
              BASE OFFENSE: {offPb.playbookName} &nbsp;//&nbsp; FOCUS: {offFocus} &nbsp;//&nbsp; SHELL: {gameplan.defensivePrimaryCoverage}
            </p>
          </div>

          {/* Side-by-Side Franchise Comparison Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-y border-[#C8D0C5] py-4">
            {/* User Franchise */}
            <div className="flex items-center gap-3.5">
              <TeamLogo team={userTeam} size="xl" />
              <div>
                <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                  YOUR FRANCHISE
                </div>
                <div className="font-heading text-lg font-bold uppercase text-[#14171A] leading-tight">
                  {userTeam.name}
                </div>
                <div className="font-tech text-xs text-[#4E565E] mt-1">
                  REC <strong className="text-[#14171A]">{formatRecord(userTeam.record)}</strong> • OFF <strong className="text-[#15803D]">{userTeam.offensiveRating}</strong> • DEF <strong className="text-[#1D4ED8]">{userTeam.defensiveRating}</strong>
                </div>
              </div>
            </div>

            {/* Center VS Stamp */}
            <div className="flex flex-col items-center justify-center py-2 px-4 bg-[#F2F4F0] border border-[#1C2127] rounded-[2px]">
              <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#C81E35]">
                MATCHUP READY
              </span>
              <span className="font-display text-3xl font-bold text-[#14171A] leading-none my-0.5">
                {userTeam.abbreviation} VS {opponentTeam.abbreviation}
              </span>
              <span className="font-tech text-[10px] text-[#4E565E] uppercase">
                READINESS {gameplan.gameplanReadinessScore}%
              </span>
            </div>

            {/* Opponent Franchise */}
            <div className="flex items-center md:justify-end gap-3.5 md:text-right">
              <div>
                <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#C81E35]">
                  WEEK {currentWeek} OPPONENT
                </div>
                <div className="font-heading text-lg font-bold uppercase text-[#14171A] leading-tight">
                  {opponentTeam.name}
                </div>
                <div className="font-tech text-xs text-[#4E565E] mt-1">
                  REC <strong className="text-[#14171A]">{formatRecord(opponentTeam.record)}</strong> • OFF <strong className="text-[#B45309]">{opponentTeam.offensiveRating}</strong> • DEF <strong className="text-[#C81E35]">{opponentTeam.defensiveRating}</strong>
                </div>
              </div>
              <TeamLogo team={opponentTeam} size="xl" />
            </div>
          </div>

          {/* Primary Command Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('scouting')}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-[2px] border-[1.5px] border-[#1C2127] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Tv className="w-4 h-4 text-[#1D4ED8]" />
                <span>Study Film (Tier {scoutingReport.scoutingTierUnlocked})</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('gameplan')}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-[2px] border-[1.5px] border-[#1C2127] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <ClipboardList className="w-4 h-4 text-[#15803D]" />
                <span>Open Gameplan Sheet</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(seasonPhase === 'playoffs' || seasonPhase === 'season_recap' ? 'recap' : 'offseason')}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-[2px] border border-[#1C2127]/60 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#4E565E]" />
                <span>
                  {seasonPhase === 'playoffs'
                    ? 'Playoff Bracket'
                    : seasonPhase === 'season_recap'
                      ? 'Season End Recap'
                      : 'Off-Season Hub'}
                </span>
              </button>
            </div>

            {seasonPhase === 'regular' ? (
              <button
                type="button"
                onClick={() => onNavigate('gameday')}
                className="bg-[#14171A] hover:bg-[#C81E35] text-[#FAFBF9] font-display text-base font-bold tracking-wider px-6 py-2.5 rounded-[2px] transition-colors shadow-[3px_3px_0_rgba(200,30,53,0.45)] flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>ENTER GAME DAY SIM</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate(seasonPhase === 'offseason' ? 'offseason' : 'recap')}
                className="bg-[#14171A] hover:bg-[#B45309] text-[#FAFBF9] font-display text-base font-bold tracking-wider px-6 py-2.5 rounded-[2px] transition-colors shadow-[3px_3px_0_rgba(180,83,9,0.45)] flex items-center gap-2 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>
                  {seasonPhase === 'playoffs'
                    ? 'OPEN PLAYOFF BRACKET'
                    : seasonPhase === 'season_recap'
                      ? 'VIEW SEASON END RECAP'
                      : 'CONTINUE OFF-SEASON'}
                </span>
              </button>
            )}
          </div>

          {/* Multi-Week Season Simulation Strip */}
          {seasonPhase === 'regular' && onSimulateMultiWeek && (
            <div className="pt-3 border-t border-dashed border-[#C8D0C5] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 font-tech text-[10px] font-bold uppercase tracking-wider text-[#4E565E]">
                <FastForward className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>MULTI-WEEK SIM ADVANCE (USES ACTIVE GAMEPLAN):</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSimulateMultiWeek('advance_4')}
                  className="bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] font-tech text-[11px] font-bold uppercase px-3 py-1.5 rounded-[2px] border border-[#1C2127] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <FastForward className="w-3 h-3 text-[#1D4ED8]" />
                  <span>Advance 4 Weeks</span>
                  <span className="opacity-70 text-[10px]">({advance4Label})</span>
                </button>

                {currentWeek < 9 && (
                  <button
                    type="button"
                    onClick={() => onSimulateMultiWeek('midseason')}
                    className="bg-[#F2F4F0] hover:bg-[#1D4ED8] hover:text-[#FAFBF9] text-[#14171A] font-tech text-[11px] font-bold uppercase px-3 py-1.5 rounded-[2px] border border-[#1D4ED8] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Flag className="w-3 h-3" />
                    <span>Jump to Midseason</span>
                    <span className="opacity-75 text-[10px]">(WK 9)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSimulateMultiWeek('playoffs')}
                  className="bg-[#F2F4F0] hover:bg-[#B45309] hover:text-[#FAFBF9] text-[#14171A] font-tech text-[11px] font-bold uppercase px-3 py-1.5 rounded-[2px] border border-[#B45309] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trophy className="w-3 h-3" />
                  <span>Jump to Playoffs</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSimulateMultiWeek('season_end')}
                  className="bg-[#F2F4F0] hover:bg-[#C81E35] hover:text-[#FAFBF9] text-[#14171A] font-tech text-[11px] font-bold uppercase px-3 py-1.5 rounded-[2px] border border-[#C81E35] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-3 h-3" />
                  <span>Jump to Season End</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Playbook Focus Diagrams Strip */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#C81E35]" />
            <span>Active Weekly Playbook Focus (Season-Locked Base Systems)</span>
          </h3>
          <span className="rubber-stamp text-[10px]">
            BASE PLAYBOOK LOCKED — OFF-SEASON CHANGE ONLY
          </span>
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-tech text-[10px] uppercase text-[#4E565E]">
              <span className="font-bold text-[#14171A]">OFFENSIVE FOCUS // {offPb.playbookName}</span>
              <span className="text-[#1D4ED8] font-bold">{gameplan.personnelPackage.split(' ')[0]} PERS</span>
            </div>
            <PlayDiagramSvg
              playName={offFocus}
              side="offense"
              personnelLabel={gameplan.offensiveStyle}
              team={userTeam}
              compact
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-tech text-[10px] uppercase text-[#4E565E]">
              <span className="font-bold text-[#14171A]">DEFENSIVE FOCUS // {defPb.playbookName}</span>
              <span className="text-[#C81E35] font-bold">{gameplan.defensivePrimaryCoverage}</span>
            </div>
            <PlayDiagramSvg
              playName={defFocus}
              side="defense"
              personnelLabel={gameplan.defensiveBlitzRate}
              team={userTeam}
              compact
            />
          </div>
        </div>
      </div>

      {/* 3-Column Tactical Brief */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        {/* 01 Opponent Scouting Brief */}
        <div className="draft-panel flex flex-col">
          <div className="draft-band px-4 py-2.5 flex items-center justify-between">
            <h3 className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
              <Tv className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>01 // Opponent Film Brief</span>
            </h3>
            <span className="font-tech text-[10px] font-bold text-[#1D4ED8] bg-[#1D4ED8]/10 px-1.5 py-0.5 border border-[#1D4ED8]/40 rounded-[2px]">
              TIER {scoutingReport.scoutingTierUnlocked}
            </span>
          </div>

          <div className="p-4 space-y-2.5 flex-1">
            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Offensive Philosophy</div>
              <div className="font-heading text-sm font-bold text-[#14171A] mt-0.5">{scoutingReport.baseOffensivePhilosophy}</div>
            </div>

            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Run / Pass Tendency</div>
              <div className="font-tech text-xs font-bold text-[#14171A] mt-0.5">
                {scoutingReport.overallRunPassSplit.run}% RUN / {scoutingReport.overallRunPassSplit.pass}% PASS
              </div>
            </div>

            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Schematic Flaws Identified</div>
              <div className="font-tech text-xs font-bold text-[#15803D] mt-0.5">
                {scoutingReport.weaknesses.length} EXPLOITABLE VULNERABILITIES
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('scouting')}
            className="border-t border-[#C8D0C5] py-2.5 px-4 font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8] hover:bg-[#E7EBE4] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Open Full Film Room</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 02 Gameplan Readiness */}
        <div className="draft-panel flex flex-col">
          <div className="draft-band px-4 py-2.5 flex items-center justify-between">
            <h3 className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-[#15803D]" />
              <span>02 // Gameplan Readiness</span>
            </h3>
            <span className={`font-tech text-[10px] font-bold px-1.5 py-0.5 border rounded-[2px] ${
              isReady
                ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/40'
                : 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/40'
            }`}>
              {gameplan.gameplanReadinessScore}%
            </span>
          </div>

          <div className="p-4 space-y-2.5 flex-1">
            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Specialty Wrinkles Installed</div>
              <div className="font-tech text-xs font-bold text-[#14171A] mt-0.5">
                {gameplan.installedPlays.length} / {gameplan.maxInstallSlots} WEEKLY SLOTS USED
              </div>
            </div>

            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Personnel & Tempo</div>
              <div className="font-tech text-xs font-bold text-[#14171A] mt-0.5">
                {gameplan.personnelPackage.split(' ')[0]} PERS • {gameplan.tempo.split(' ')[0].toUpperCase()}
              </div>
            </div>

            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Primary Directives</div>
              <div className="font-tech text-xs font-bold text-[#14171A] mt-0.5">
                {gameplan.offensiveStyle.toUpperCase()} • {gameplan.defensivePrimaryCoverage.toUpperCase()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('gameplan')}
            className="border-t border-[#C8D0C5] py-2.5 px-4 font-heading text-xs font-bold uppercase tracking-wider text-[#15803D] hover:bg-[#E7EBE4] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Edit Weekly Gameplan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 03 Coach Progression */}
        <div className="draft-panel flex flex-col">
          <div className="draft-band px-4 py-2.5 flex items-center justify-between">
            <h3 className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C81E35]" />
              <span>03 // Coach Dossier</span>
            </h3>
            <span className="font-tech text-[10px] font-bold text-[#14171A] bg-[#FAFBF9] px-1.5 py-0.5 border border-[#1C2127] rounded-[2px]">
              RTG {coach.skillRating}
            </span>
          </div>

          <div className="p-4 space-y-2.5 flex-1">
            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Career Record</div>
              <div className="font-tech text-xs font-bold text-[#14171A] mt-0.5">
                {coach.stats.wins}W – {coach.stats.losses}L{coach.stats.ties ? ` – ${coach.stats.ties}T` : ''} ({coach.archetype.toUpperCase()})
              </div>
            </div>

            <div className="draft-subpanel p-2.5">
              <div className="font-tech text-[10px] uppercase text-[#4E565E]">Coaching Level & XP</div>
              <div className="font-tech text-xs font-bold text-[#14171A] mt-0.5">
                LEVEL {coach.level} ({coach.xp} / {coach.xpToNextLevel} XP)
              </div>
            </div>

            <div className="draft-subpanel p-2.5 flex items-center justify-between">
              <div>
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Unspent Coach Points</div>
                <div className="font-tech text-sm font-bold text-[#C81E35] mt-0.5">
                  {coach.skillPoints} PTS AVAILABLE
                </div>
              </div>
              {coach.skillPoints > 0 && (
                <span className="font-tech text-[10px] font-bold px-2 py-0.5 bg-[#C81E35] text-[#FAFBF9] rounded-[2px]">
                  UPGRADE
                </span>
              )}
            </div>

            {(() => {
              const playerUps = userTeam.roster.reduce((sum, p) => sum + (p.upgradePoints ?? 0), 0);
              return (
                <div className={`draft-subpanel p-2.5 flex items-center justify-between ${playerUps > 0 ? 'border-[#15803D]' : ''}`}>
                  <div>
                    <div className="font-tech text-[10px] uppercase text-[#4E565E]">Player Upgrade Points</div>
                    <div className={`font-tech text-sm font-bold mt-0.5 ${playerUps > 0 ? 'text-[#15803D]' : 'text-[#4E565E]'}`}>
                      {playerUps} PLAYER PT{playerUps === 1 ? '' : 'S'} READY
                    </div>
                  </div>
                  {playerUps > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigate('roster')}
                      className="font-tech text-[10px] font-bold px-2 py-0.5 bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] rounded-[2px] cursor-pointer transition-colors"
                    >
                      DEVELOP →
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('coachTree')}
            className="border-t border-[#C8D0C5] py-2.5 px-4 font-heading text-xs font-bold uppercase tracking-wider text-[#C81E35] hover:bg-[#E7EBE4] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Open Coach Skill Tree</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>

    </div>
  );
};

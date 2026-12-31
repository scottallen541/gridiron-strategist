import React, { useState } from 'react';
import { Team } from '../types/team';
import { Player, formatHeight } from '../types/player';
import { DraftProspect, DraftPick } from '../types/draft';
import { CoachProfile } from '../types/coach';
import { StaffMember, TeamCoachingStaff } from '../types/staff';
import { INITIAL_STAFF_CANDIDATES } from '../data/staffData';
import { INITIAL_FREE_AGENTS } from '../data/freeAgencyData';
import { 
  MADDEN_OFFENSIVE_PLAYBOOKS, 
  MADDEN_DEFENSIVE_PLAYBOOKS, 
  DEFAULT_SUB_STRATEGY_RULES,
  getMaxActiveSubRules
} from '../data/maddenPlaybooks';
import { PersonnelPackage, TempoStrategy } from '../types/strategy';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { LiveDraftEventView, CompletedDraftRookieEntry } from './LiveDraftEventView';
import { LiveDraftSlot } from '../engine/liveDraftEngine';
import { SeasonPhase } from '../engine/seasonRecapEngine';
import confetti from 'canvas-confetti';
import { 
  Calendar, 
  DollarSign, 
  Users, 
  GraduationCap, 
  Scissors, 
  Briefcase, 
  BookOpen, 
  ArrowRight, 
  Check, 
  Sparkles, 
  Zap, 
  Layers, 
  FastForward, 
  Award,
  AlertCircle,
  FileSignature,
  Plus,
  Lock
} from 'lucide-react';

export type OffseasonStage = 
  | 'resign'
  | 'freeAgency'
  | 'draft'
  | 'cutdown'
  | 'staff'
  | 'strategy';

interface OffseasonHubViewProps {
  userTeam: Team;
  allTeams: Team[];
  coach: CoachProfile;
  allPicks: DraftPick[];
  draftProspects: DraftProspect[];
  currentSeasonYear: number;
  activeDraftYear: number;
  seasonPhase: SeasonPhase;
  currentWeek: number;
  initialStage?: OffseasonStage;
  favoriteProspectIds: string[];
  onToggleFavoriteProspect: (prospectId: string) => void;
  championTeamId?: string;
  runnerUpTeamId?: string;
  onUpdateUserTeam: (updatedTeam: Team) => void;
  onCommitDraftResults?: (payload: {
    userRookies: CompletedDraftRookieEntry[];
    aiTeamRookies: Record<string, Player[]>;
    draftedProspectIds: string[];
    completedSlots: LiveDraftSlot[];
  }) => void;
  onReturnToHub?: () => void;
  onOpenDraftBoard?: () => void;
  onCompleteOffseason: (
    nextYearTeam: Team,
    updatedStaff: TeamCoachingStaff,
    updatedRoster: Player[],
    updatedPlaybook: string,
    updatedPersonnel: PersonnelPackage,
    updatedTempo: TempoStrategy,
    activeSubRules: string[]
  ) => void;
}

export const OffseasonHubView: React.FC<OffseasonHubViewProps> = ({
  userTeam,
  allTeams,
  coach,
  allPicks,
  draftProspects,
  currentSeasonYear,
  activeDraftYear,
  seasonPhase,
  currentWeek,
  initialStage,
  favoriteProspectIds,
  onToggleFavoriteProspect,
  championTeamId,
  runnerUpTeamId,
  onUpdateUserTeam: _onUpdateUserTeam,
  onCommitDraftResults,
  onReturnToHub,
  onOpenDraftBoard,
  onCompleteOffseason,
}) => {
  const [currentStage, setCurrentStage] = useState<OffseasonStage>(initialStage || 'resign');

  React.useEffect(() => {
    if (initialStage) {
      setCurrentStage(initialStage);
    }
  }, [initialStage]);

  // Roster & Cap state
  const [roster, setRoster] = useState<Player[]>(userTeam.roster);
  const [freeAgents, setFreeAgents] = useState<Player[]>(INITIAL_FREE_AGENTS);
  const [availableCap, setAvailableCap] = useState<number>(userTeam.capInfo.availableCap);

  // Staff State
  const defaultStaff: TeamCoachingStaff = userTeam.coachingStaff || {
    offensiveCoordinator: INITIAL_STAFF_CANDIDATES[0],
    defensiveCoordinator: INITIAL_STAFF_CANDIDATES[4],
    specialTeamsCoordinator: INITIAL_STAFF_CANDIDATES[7],
  };
  const [staff, setStaff] = useState<TeamCoachingStaff>(defaultStaff);

  // Strategy & Playbook State
  const [selectedOffensivePbId, setSelectedOffensivePbId] = useState<string>(
    userTeam.strategyPlan?.offensivePlaybook.id || 'pb_kc'
  );
  const [selectedDefensivePbId, setSelectedDefensivePbId] = useState<string>(
    userTeam.strategyPlan?.defensivePlaybook.id || 'def_pb_43'
  );
  const [selectedPersonnel, setSelectedPersonnel] = useState<PersonnelPackage>(
    userTeam.strategyPlan?.basePersonnel || '11 Personnel (1 TE, 1 RB, 3 WR)'
  );
  const [selectedTempo, setSelectedTempo] = useState<TempoStrategy>(
    userTeam.strategyPlan?.tempo || 'Balanced'
  );
  const [activeSubRules, setActiveSubRules] = useState<string[]>([
    'sub_nascar_pass_rush',
    'sub_star_wr_bracket',
  ]);
  const [faPositionFilter, setFaPositionFilter] = useState<string>('ALL');

  const filteredFreeAgents = freeAgents.filter(fa => {
    if (faPositionFilter === 'ALL') return true;
    if (faPositionFilter === 'DEF') return ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'].includes(fa.position);
    if (faPositionFilter === 'OL') return ['OT', 'OG', 'C'].includes(fa.position);
    return fa.position === faPositionFilter;
  });

  // Live NFL Draft Event completion state (preserved when navigating between stages)
  const [draftCompleted, setDraftCompleted] = useState<boolean>(false);
  const [completedUserDraftClass, setCompletedUserDraftClass] = useState<CompletedDraftRookieEntry[]>([]);

  // STAGE 1: Re-signing players with expiring contracts (<= 1 year)
  const expiringPlayers = roster.filter(p => p.contract.yearsRemaining <= 1);

  const handleResignPlayer = (player: Player, years: number, salary: number) => {
    const salaryDiff = salary - player.contract.salaryPerYear;
    if (availableCap < salaryDiff) {
      alert(`Insufficient cap space! You need $${salaryDiff.toFixed(1)}M additional cap.`);
      return;
    }

    const updated = roster.map(p => {
      if (p.id === player.id) {
        return {
          ...p,
          contract: {
            salaryPerYear: salary,
            yearsRemaining: years,
            guaranteed: Math.round(salary * years * 0.6 * 10) / 10,
            totalValue: Math.round(salary * years * 10) / 10,
          },
          morale: Math.min(100, p.morale + 15),
        };
      }
      return p;
    });

    setRoster(updated);
    setAvailableCap(prev => Math.max(0, Math.round((prev - salaryDiff) * 10) / 10));
    confetti({ particleCount: 50, spread: 60 });
    alert(`Successfully re-signed ${player.name} to a ${years}-year, $${(salary * years).toFixed(1)}M deal!`);
  };

  const handleFranchiseTag = (player: Player) => {
    const tagSalary = Math.round((player.overall >= 90 ? 24.5 : 18.0) * 10) / 10;
    const salaryDiff = tagSalary - player.contract.salaryPerYear;

    if (availableCap < salaryDiff) {
      alert('Insufficient cap space to apply the Franchise Tag.');
      return;
    }

    const updated = roster.map(p => {
      if (p.id === player.id) {
        return {
          ...p,
          contract: {
            salaryPerYear: tagSalary,
            yearsRemaining: 1,
            guaranteed: tagSalary,
            totalValue: tagSalary,
          },
        };
      }
      return p;
    });

    setRoster(updated);
    setAvailableCap(prev => Math.max(0, Math.round((prev - salaryDiff) * 10) / 10));
    alert(`Franchise Tag applied to ${player.name} ($${tagSalary}M fully guaranteed for 1 year).`);
  };

  // STAGE 2: Free agency signing
  const handleSignFreeAgent = (fa: Player) => {
    if (availableCap < fa.contract.salaryPerYear) {
      alert(`Insufficient cap space! ${fa.name} demands $${fa.contract.salaryPerYear.toFixed(1)}M/year.`);
      return;
    }

    const signedPlayer: Player = {
      ...fa,
      depthChartOrder: 1,
      morale: 95,
      stamina: 95,
    };

    setRoster(prev => [signedPlayer, ...prev]);
    setFreeAgents(prev => prev.filter(p => p.id !== fa.id));
    setAvailableCap(prev => Math.max(0, Math.round((prev - fa.contract.salaryPerYear) * 10) / 10));
    confetti({ particleCount: 75, spread: 70 });
    alert(`OFFICIAL SIGNING: ${fa.name} (${fa.position}, ${fa.overall} OVR) has signed with the ${userTeam.name}!`);
  };

  // STAGE 3: Live NFL Draft Event handlers
  const handleUserDraftedRookie = (rookie: Player, _slot: LiveDraftSlot) => {
    setRoster(prev => (prev.some(p => p.id === rookie.id) ? prev : [rookie, ...prev]));
    setAvailableCap(prev => Math.max(0, Math.round((prev - rookie.contract.salaryPerYear) * 10) / 10));
  };

  const handleLiveDraftCompleted = (payload: {
    userRookies: CompletedDraftRookieEntry[];
    aiTeamRookies: Record<string, Player[]>;
    draftedProspectIds: string[];
    completedSlots: LiveDraftSlot[];
  }) => {
    setDraftCompleted(true);
    setCompletedUserDraftClass(payload.userRookies);
    onCommitDraftResults?.(payload);
  };

  // STAGE 4: Cut player
  const handleCutPlayer = (playerId: string) => {
    const playerToCut = roster.find(p => p.id === playerId);
    if (!playerToCut) return;

    if (confirm(`Are you sure you want to release ${playerToCut.name} (${playerToCut.position}, ${playerToCut.overall} OVR)?`)) {
      setRoster(prev => prev.filter(p => p.id !== playerId));
      setAvailableCap(prev => Math.round((prev + playerToCut.contract.salaryPerYear * 0.7) * 10) / 10);
    }
  };

  // STAGE 5: Coordinator hiring
  const handleHireCoordinator = (candidate: StaffMember) => {
    if (candidate.role === 'Offensive Coordinator') {
      setStaff(prev => ({ ...prev, offensiveCoordinator: candidate }));
    } else if (candidate.role === 'Defensive Coordinator') {
      setStaff(prev => ({ ...prev, defensiveCoordinator: candidate }));
    } else {
      setStaff(prev => ({ ...prev, specialTeamsCoordinator: candidate }));
    }
    alert(`Hired ${candidate.name} as your new ${candidate.role} (${candidate.overall} OVR - ${candidate.scheme})!`);
  };

  // STAGE 6: Complete offseason
  const handleFinalizeOffseason = () => {
    if (roster.length > 55) {
      alert(`Your roster has ${roster.length} players! Please cut down closer to the 53-man roster limit before proceeding.`);
      setCurrentStage('cutdown');
      return;
    }

    const updatedTeam: Team = {
      ...userTeam,
      roster,
      capInfo: {
        ...userTeam.capInfo,
        availableCap,
        totalPayroll: userTeam.capInfo.salaryCap - availableCap,
      },
      coachingStaff: staff,
    };

    onCompleteOffseason(
      updatedTeam,
      staff,
      roster,
      selectedOffensivePbId,
      selectedPersonnel,
      selectedTempo,
      activeSubRules
    );
  };

  const stages: { id: OffseasonStage; label: string; icon: React.ReactNode; num: string }[] = [
    { id: 'resign', label: '1. Re-Signings', icon: <FileSignature className="w-4 h-4" />, num: '01' },
    { id: 'freeAgency', label: '2. Free Agency', icon: <DollarSign className="w-4 h-4" />, num: '02' },
    { id: 'draft', label: `3. ${activeDraftYear} NFL Draft`, icon: <GraduationCap className="w-4 h-4" />, num: '03' },
    { id: 'cutdown', label: '4. Cutdowns (53)', icon: <Scissors className="w-4 h-4" />, num: '04' },
    { id: 'staff', label: '5. Staff Round-out', icon: <Briefcase className="w-4 h-4" />, num: '05' },
    { id: 'strategy', label: '6. Install Playbook', icon: <BookOpen className="w-4 h-4" />, num: '06' },
  ];

  // Lock Off-Season Hub & Live Draft until the regular season, playoffs, and season recap are complete
  if (seasonPhase !== 'offseason') {
    return (
      <div className="max-w-3xl mx-auto py-8 space-y-5">
        <div className="draft-panel reg-corners p-8 relative overflow-hidden space-y-5">
          <TeamWatermark team={userTeam} opacity={0.055} className="absolute -right-8 -top-8 w-64 h-64" />
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#C81E35] text-[#FAFBF9] font-tech text-[10px] font-bold uppercase tracking-widest rounded-[2px]">
              <Lock className="w-3.5 h-3.5" />
              <span>OFF-SEASON &amp; {activeDraftYear} NFL DRAFT LOCKED</span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#14171A] leading-none">
              COMPLETE THE {currentSeasonYear} SEASON FIRST
            </h2>

            <p className="text-xs sm:text-sm text-[#4E565E] leading-relaxed">
              {seasonPhase === 'regular'
                ? `You are currently in Week ${currentWeek} of 18 of the ${currentSeasonYear} NFL Regular Season. Free Agency, Re-Signings, and the Live 7-Round ${activeDraftYear} NFL Draft Event unlock once the season, playoffs, and Season End Recap are completed.`
                : `The ${currentSeasonYear} Postseason / Season End Recap is currently underway. Finish the playoffs and claim your Season End Recap development awards to unlock the Off-Season & Live ${activeDraftYear} NFL Draft.`}
            </p>

            <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] p-4 text-xs text-[#14171A] space-y-1.5">
              <div className="font-heading font-bold uppercase tracking-wider text-[#1D4ED8]">
                What you can do right now before Draft Day:
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[#4E565E]">
                <li>Visit the <strong>Draft Board</strong> to spend scouting points, edit prospect ratings (±5 max), and <strong>★ Favorite</strong> your top targets for Draft Day.</li>
                <li>Use <strong>Advance 4 Weeks</strong> or <strong>Jump to Season End</strong> from your Hub to reach the Playoffs, Season Recap, and Off-Season faster.</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {onOpenDraftBoard && (
                <button
                  type="button"
                  onClick={onOpenDraftBoard}
                  className="bg-[#B45309] hover:bg-[#92400E] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-5 py-2.5 rounded-[2px] shadow-[2px_2px_0_#14171A] cursor-pointer flex items-center gap-2"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Open Draft Scouting &amp; Favorites Board</span>
                </button>
              )}
              {onReturnToHub && (
                <button
                  type="button"
                  onClick={onReturnToHub}
                  className="bg-[#14171A] hover:bg-[#2B3138] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-5 py-2.5 rounded-[2px] cursor-pointer flex items-center gap-2"
                >
                  <span>Return to Coach Hub</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Offseason Hub Banner */}
      <div className="draft-panel reg-corners p-6 relative overflow-hidden">
        <TeamWatermark
          team={userTeam}
          opacity={0.055}
          className="absolute -right-8 -top-8 w-72 h-72"
        />
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <TeamLogo team={userTeam} size="xl" />
            <div>
              <div className="flex items-center gap-2 font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8] mb-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>NFL OFF-SEASON LEAGUE HUB</span>
                <span>//</span>
                <span>SEASON {currentSeasonYear} OFFSEASON</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#14171A] leading-none">
                {userTeam.name} FRONT OFFICE COMMAND
              </h2>
              <p className="text-xs text-[#4E565E] mt-1.5 max-w-2xl leading-relaxed">
                Re-sign franchise pillars, bid on free agents who fit your roster traits, draft rookie upside, trim to 53, hire coordinators, and install your new base playbook for next season.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2.5 text-center">
              <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Available Cap</div>
              <div className="font-display text-2xl font-bold text-[#15803D] leading-none mt-0.5">${availableCap.toFixed(1)}M</div>
            </div>

            <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2.5 text-center">
              <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Roster Count</div>
              <div className={`text-xl font-black ${roster.length <= 53 ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                {roster.length} / 53
              </div>
            </div>
          </div>
        </div>

        {/* Stage Progress Navigation Stepper */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mt-6">
          {stages.map((st) => {
            const isCurrent = currentStage === st.id;
            return (
              <button
                key={st.id}
                onClick={() => setCurrentStage(st.id)}
                className={`p-3 rounded-[2px] border text-left transition-all ${
                  isCurrent
                    ? 'bg-blue-600 border-blue-400 text-[#FAFBF9] shadow-[3px_3px_0_rgba(20,23,26,0.07)] scale-[1.02]'
                    : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#4E565E] hover:bg-[#F2F4F0] hover:text-[#FAFBF9]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black text-[#14171A]/50">{st.num}</span>
                  {st.icon}
                </div>
                <div className="text-xs font-black truncate">{st.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STAGE 1: IN-HOUSE RE-SIGNINGS */}
      {currentStage === 'resign' && (
        <div className="space-y-4">
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#14171A] flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-[#1D4ED8]" />
                <span>Expiring Contract Negotiations ({expiringPlayers.length} Players)</span>
              </h3>
              <p className="text-xs text-[#4E565E] mt-0.5">
                Lock down your core starters before they hit the open market. Use the Franchise Tag if negotiations stall.
              </p>
            </div>
          </div>

          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
            {expiringPlayers.length === 0 ? (
              <div className="p-8 text-center text-[#4E565E] text-xs">
                No players with expiring contracts! All key players are signed through next year.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[11px] border-b border-[#1C2127]">
                    <tr>
                      <th className="py-3 px-4">Player</th>
                      <th className="py-3 px-4">Pos</th>
                      <th className="py-3 px-4">Age</th>
                      <th className="py-3 px-4 text-center">OVR</th>
                      <th className="py-3 px-4">Current Salary</th>
                      <th className="py-3 px-4">Market Demand</th>
                      <th className="py-3 px-4 text-right">Negotiation Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C8D0C5]">
                    {expiringPlayers.map(p => {
                      const baseAskSalary = Math.round((p.overall >= 90 ? p.overall * 0.32 : p.overall * 0.16) * 10) / 10;
                      const hasCapStrategist = !!coach.skills['lead_t3'];
                      const askSalary = hasCapStrategist
                        ? Math.round(baseAskSalary * 0.90 * 10) / 10
                        : baseAskSalary;
                      return (
                        <tr key={p.id} className="hover:bg-[#F2F4F0] transition-colors">
                          <td className="py-3.5 px-4 font-bold text-[#14171A]">
                            {p.name}
                            <div className="text-[10px] text-[#4E565E]">{p.college}</div>
                          </td>
                          <td className="py-3.5 px-4 font-black text-[#1D4ED8]">{p.position}</td>
                          <td className="py-3.5 px-4 text-[#14171A]">{p.age}</td>
                          <td className="py-3.5 px-4 text-center font-black text-[#B45309] text-sm">{p.overall}</td>
                          <td className="py-3.5 px-4 text-[#14171A]">${p.contract.salaryPerYear.toFixed(1)}M</td>
                          <td className="py-3.5 px-4 font-bold text-[#15803D]">
                            ${askSalary.toFixed(1)}M / yr
                            {hasCapStrategist && (
                              <span className="ml-1.5 font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#15803D]/12 text-[#15803D] border border-[#15803D]/40">
                                -10% CAP GURU (was ${baseAskSalary.toFixed(1)}M)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            <button
                              onClick={() => handleResignPlayer(p, 3, askSalary)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-[#FAFBF9] font-bold px-3 py-1.5 rounded-lg text-xs transition-colors shadow"
                            >
                              Sign 3 Yrs (${(askSalary * 3).toFixed(1)}M)
                            </button>
                            <button
                              onClick={() => handleFranchiseTag(p)}
                              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-2.5 py-1.5 rounded-lg text-xs transition-colors shadow"
                              title="1 Year Exclusive Franchise Tag"
                            >
                              Franchise Tag
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Stage 1 Navigation */}
            <div className="flex justify-end pt-3">
              <button
                onClick={() => setCurrentStage('freeAgency')}
                className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-extrabold text-xs px-5 py-2.5 rounded-[2px] transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
              >
                <span>Next: Open Free Agency</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: FREE AGENCY OPEN MARKET */}
      {currentStage === 'freeAgency' && (
        <div className="space-y-4">
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#14171A] flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-[#15803D]" />
                <span>NFL Free Agency Open Market</span>
              </h3>
              <p className="text-xs text-[#4E565E] mt-0.5">
                Target premier veteran free agents to fill team needs and upgrade athletic versatility (including high-end pass-catching tight ends).
              </p>
            </div>
            <div className="text-xs font-bold text-[#15803D] bg-[#15803D]/8 border border-[#15803D]/50 px-3 py-1.5 rounded-[2px]">
              Available Cap: ${availableCap.toFixed(1)}M
            </div>
          </div>

          {/* Position Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['ALL', 'TE', 'WR', 'RB', 'FB', 'QB', 'OL', 'DEF'].map(pos => (
              <button
                key={pos}
                onClick={() => setFaPositionFilter(pos)}
                className={`px-3 py-1.5 rounded-[2px] text-xs font-black transition-all cursor-pointer ${
                  faPositionFilter === pos
                    ? 'bg-blue-600 text-[#FAFBF9] shadow-md shadow-blue-600/30'
                    : 'bg-[#FAFBF9] border border-[#1C2127] text-[#4E565E] hover:bg-[#F2F4F0] hover:text-[#FAFBF9]'
                }`}
              >
                {pos === 'TE' ? 'Tight Ends (TE)' : pos === 'DEF' ? 'Defense (DEF)' : pos === 'OL' ? 'Offensive Line (OL)' : pos}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredFreeAgents.map(fa => (
              <div key={fa.id} className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 space-y-3 shadow-[3px_3px_0_rgba(20,23,26,0.07)] hover:border-[#C8D0C5] transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#1D4ED8]/10 border border-[#1D4ED8]/50 flex items-center justify-center font-black text-xs text-[#1D4ED8]">
                      {fa.position}
                    </span>
                    <div>
                      <h4 className="font-extrabold text-sm text-[#14171A]">{fa.name}</h4>
                      <div className="text-[10px] text-[#4E565E]">
                        {formatHeight(fa.heightInches)}, {fa.weightLbs} lbs • Age {fa.age} • {fa.college}
                      </div>
                      <div className="text-[10px] text-[#1D4ED8] font-semibold mt-0.5">
                        {fa.attributes.speed} SPD • {fa.attributes.strength} STR • {fa.attributes.agility} AGI
                        {['WR', 'TE'].includes(fa.position) ? ` • ${fa.attributes.routeRunning} RTE / ${fa.attributes.catching} CTH` : ''}
                        {fa.position === 'RB' ? ` • ${fa.attributes.breakTackle} BTK` : ''}
                        {fa.position === 'QB' ? ` • ${fa.attributes.throwPower} THP / ${fa.attributes.throwAccuracy} THA` : ''}
                        {['OT', 'OG', 'C'].includes(fa.position) ? ` • ${fa.attributes.passBlock} PBK / ${fa.attributes.runBlock} RBK` : ''}
                        {['EDGE', 'DT'].includes(fa.position) ? ` • ${fa.attributes.passRush} PMV / ${fa.attributes.blockShedding} BSH` : ''}
                        {['CB', 'FS', 'SS', 'LB'].includes(fa.position) ? ` • ${fa.attributes.manCoverage} MCV / ${fa.attributes.zoneCoverage} ZCV` : ''}
                      </div>
                    </div>
                  </div>
                  <span className={`text-sm font-black px-2.5 py-0.5 rounded ${
                    fa.overall >= 88 ? 'bg-amber-500/20 text-[#B45309] border border-amber-500/40' :
                    fa.overall >= 82 ? 'bg-emerald-500/20 text-[#15803D] border border-emerald-500/40' :
                    'bg-[#F2F4F0] text-[#14171A]'
                  }`}>
                    {fa.overall} OVR
                  </span>
                </div>

                <div className="bg-[#F2F4F0] p-2.5 rounded-[2px] border border-[#C8D0C5] flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-[#4E565E] block">Demanded Salary:</span>
                    <strong className="text-[#15803D] font-extrabold">${fa.contract.salaryPerYear.toFixed(1)}M / yr</strong>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[#4E565E] block">Contract Length:</span>
                    <strong className="text-[#14171A] font-bold">{fa.contract.yearsRemaining} Years</strong>
                  </div>
                </div>

                <button
                  onClick={() => handleSignFreeAgent(fa)}
                  disabled={availableCap < fa.contract.salaryPerYear}
                  className={`w-full font-black text-xs py-2.5 rounded-[2px] transition-all shadow flex items-center justify-center gap-1.5 ${
                    availableCap >= fa.contract.salaryPerYear
                      ? 'bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] cursor-pointer hover:scale-[1.02]'
                      : 'bg-[#F2F4F0] text-[#737D87] border border-[#C8D0C5] cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Submit Contract Offer & Sign</span>
                </button>
              </div>
            ))}
          </div>

          {/* Stage 2 Navigation */}
          <div className="flex justify-between items-center pt-3 border-t border-[#1C2127]/35">
            <button
              onClick={() => setCurrentStage('resign')}
              className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] font-bold text-xs px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer"
            >
              ← Back: Re-Signings
            </button>
            <button
              onClick={() => setCurrentStage('draft')}
              className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-extrabold text-xs px-5 py-2.5 rounded-[2px] transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
            >
              <span>Next: Rookie Draft</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 3: LIVE 7-ROUND NFL ROOKIE DRAFT EVENT */}
      {currentStage === 'draft' && (
        <LiveDraftEventView
          draftYear={activeDraftYear}
          userTeam={{ ...userTeam, roster }}
          allTeams={allTeams}
          allPicks={allPicks}
          baseProspects={draftProspects}
          favoriteProspectIds={favoriteProspectIds}
          onToggleFavoriteProspect={onToggleFavoriteProspect}
          championTeamId={championTeamId}
          runnerUpTeamId={runnerUpTeamId}
          isAlreadyCompleted={draftCompleted}
          existingUserDraftClass={completedUserDraftClass}
          onUserDraftedRookie={handleUserDraftedRookie}
          onDraftCompleted={handleLiveDraftCompleted}
          onProceedToCutdowns={() => setCurrentStage('cutdown')}
          onBackToFreeAgency={() => setCurrentStage('freeAgency')}
        />
      )}

      {/* STAGE 4: ROSTER CUTDOWNS TO 53 */}
      {currentStage === 'cutdown' && (
        <div className="space-y-4">
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#14171A] flex items-center gap-2">
                <Scissors className="w-5 h-5 text-[#C81E35]" />
                <span>Preseason Cutdowns (Mandatory 53-Man Active Roster)</span>
              </h3>
              <p className="text-xs text-[#4E565E] mt-0.5">
                Trim your training camp roster down to the official regular season limit of 53 players.
              </p>
            </div>
            <div className={`text-xs font-black px-3.5 py-1.5 rounded-[2px] border ${
              roster.length <= 53 
                ? 'bg-emerald-500/20 text-[#15803D] border-emerald-500/40' 
                : 'bg-rose-500/20 text-[#C81E35] border-rose-500/40 animate-pulse'
            }`}>
              Roster Size: {roster.length} / 53 ({roster.length > 53 ? `Cut ${roster.length - 53} more` : 'Compliant'})
            </div>
          </div>

          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
            <div className="overflow-x-auto max-h-[500px] scrollbar-thin">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[11px] border-b border-[#1C2127] sticky top-0 z-10">
                  <tr>
                    <th className="py-3 px-4">Player</th>
                    <th className="py-3 px-4">Pos</th>
                    <th className="py-3 px-4">Age</th>
                    <th className="py-3 px-4 text-center">OVR</th>
                    <th className="py-3 px-4">Salary</th>
                    <th className="py-3 px-4 text-right">Cutdown Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8D0C5]">
                  {roster.sort((a, b) => a.overall - b.overall).map(p => (
                    <tr key={p.id} className="hover:bg-[#F2F4F0] transition-colors">
                      <td className="py-3 px-4 font-bold text-[#14171A]">
                        {p.name}
                        <div className="text-[10px] text-[#4E565E]">{p.college}</div>
                      </td>
                      <td className="py-3 px-4 font-black text-[#1D4ED8]">{p.position}</td>
                      <td className="py-3 px-4 text-[#14171A]">{p.age}</td>
                      <td className="py-3 px-4 text-center font-black text-[#B45309]">{p.overall}</td>
                      <td className="py-3 px-4 text-[#14171A]">${p.contract.salaryPerYear.toFixed(1)}M</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleCutPlayer(p.id)}
                          className="bg-[#C81E35]/8 hover:bg-rose-900 text-[#C81E35] border border-[#C81E35]/50 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                        >
                          Cut Player
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Stage 4 Navigation */}
            <div className="flex justify-between items-center p-4 bg-[#E7EBE4] border-t border-[#1C2127]">
              <button
                onClick={() => setCurrentStage('draft')}
                className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] font-bold text-xs px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer"
              >
                ← Back: Rookie Draft
              </button>
              <button
                onClick={() => setCurrentStage('staff')}
                className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-extrabold text-xs px-5 py-2.5 rounded-[2px] transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
              >
                <span>Next: Round Out Staff</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 5: COACHING STAFF ROUND-OUT */}
      {currentStage === 'staff' && (
        <div className="space-y-4">
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#14171A] flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#1D4ED8]" />
                <span>Round Out Coaching Staff (Coordinators)</span>
              </h3>
              <p className="text-xs text-[#4E565E] mt-0.5">
                Hire coordinators whose schemes and specialty traits complement your roster's strengths and sharpen execution across every phase.
              </p>
            </div>
          </div>

          {/* Current Staff Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3 shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
              <span className="text-[10px] font-black uppercase text-[#1D4ED8]">Current Offensive Coordinator</span>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base text-[#14171A]">{staff.offensiveCoordinator.name}</h4>
                  <div className="text-xs text-[#4E565E]">{staff.offensiveCoordinator.scheme}</div>
                </div>
                <span className="text-base font-black text-[#15803D]">{staff.offensiveCoordinator.overall} OVR</span>
              </div>
              <div className="text-xs text-[#B45309] font-semibold bg-[#FAFBF9] p-2.5 rounded-[2px] border border-[#1C2127]">
                Traits: {staff.offensiveCoordinator.traits.join(' • ')}
              </div>
            </div>

            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3 shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
              <span className="text-[10px] font-black uppercase text-[#1D4ED8]">Current Defensive Coordinator</span>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base text-[#14171A]">{staff.defensiveCoordinator.name}</h4>
                  <div className="text-xs text-[#4E565E]">{staff.defensiveCoordinator.scheme}</div>
                </div>
                <span className="text-base font-black text-[#15803D]">{staff.defensiveCoordinator.overall} OVR</span>
              </div>
              <div className="text-xs text-[#1D4ED8] font-semibold bg-[#FAFBF9] p-2.5 rounded-[2px] border border-[#1C2127]">
                Traits: {staff.defensiveCoordinator.traits.join(' • ')}
              </div>
            </div>

            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3 shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
              <span className="text-[10px] font-black uppercase text-[#B45309]">Special Teams Coordinator</span>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base text-[#14171A]">{staff.specialTeamsCoordinator.name}</h4>
                  <div className="text-xs text-[#4E565E]">{staff.specialTeamsCoordinator.scheme}</div>
                </div>
                <span className="text-base font-black text-[#15803D]">{staff.specialTeamsCoordinator.overall} OVR</span>
              </div>
              <div className="text-xs text-[#14171A] font-semibold bg-[#FAFBF9] p-2.5 rounded-[2px] border border-[#1C2127]">
                Traits: {staff.specialTeamsCoordinator.traits.join(' • ')}
              </div>
            </div>
          </div>

          {/* Available Coordinator Candidates */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Available Coordinator Candidates:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {INITIAL_STAFF_CANDIDATES.map(candidate => (
                <div key={candidate.id} className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4 shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
                  <div>
                    <span className="text-[10px] font-black uppercase text-[#1D4ED8]">{candidate.role}</span>
                    <h5 className="font-extrabold text-sm text-[#14171A]">{candidate.name} ({candidate.overall} OVR)</h5>
                    <div className="text-xs text-[#4E565E]">{candidate.scheme}</div>
                    <div className="text-xs text-[#B45309] font-semibold mt-1">
                      ★ {candidate.traits.join(' • ')}
                    </div>
                  </div>

                  <button
                    onClick={() => handleHireCoordinator(candidate)}
                    className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-black text-xs px-4 py-2 rounded-[2px] transition-all shadow hover:scale-[1.02]"
                  >
                    Hire Coordinator
                  </button>
                </div>
              ))}
            </div>

            {/* Stage 5 Navigation */}
            <div className="flex justify-between items-center pt-3 border-t border-[#1C2127]/35">
              <button
                onClick={() => setCurrentStage('cutdown')}
                className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] font-bold text-xs px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer"
              >
                ← Back: Cutdowns (53)
              </button>
              <button
                onClick={() => setCurrentStage('strategy')}
                className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-extrabold text-xs px-5 py-2.5 rounded-[2px] transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
              >
                <span>Next: Playbook & Strategy</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 6: INSTALL PLAYBOOK & SEASON STRATEGY */}
      {currentStage === 'strategy' && (
        <div className="space-y-4">
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#14171A] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#15803D]" />
                <span>Install New Season Madden Playbooks & Tactical Identity</span>
              </h3>
              <p className="text-xs text-[#4E565E] mt-0.5">
                Lock in your playbooks, base personnel package, cadence, and matchup sub-rules tailored to your roster's attributes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Offensive Madden Playbook */}
            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3">
              <label className="text-xs font-bold text-[#14171A] block">Offensive Madden Playbook:</label>
              <select
                value={selectedOffensivePbId}
                onChange={(e) => setSelectedOffensivePbId(e.target.value)}
                className="w-full bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-3 py-2 text-xs text-[#14171A] font-bold"
              >
                {MADDEN_OFFENSIVE_PLAYBOOKS.map(pb => (
                  <option key={pb.id} value={pb.id}>{pb.playbookName} — {pb.coordinatorTree}</option>
                ))}
              </select>
            </div>

            {/* Defensive Madden Playbook */}
            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3">
              <label className="text-xs font-bold text-[#14171A] block">Defensive Madden Playbook:</label>
              <select
                value={selectedDefensivePbId}
                onChange={(e) => setSelectedDefensivePbId(e.target.value)}
                className="w-full bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-3 py-2 text-xs text-[#14171A] font-bold"
              >
                {MADDEN_DEFENSIVE_PLAYBOOKS.map(pb => (
                  <option key={pb.id} value={pb.id}>{pb.playbookName}</option>
                ))}
              </select>
            </div>

            {/* Base Personnel */}
            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3">
              <label className="text-xs font-bold text-[#14171A] block">Primary Base Personnel Package:</label>
              <select
                value={selectedPersonnel}
                onChange={(e) => setSelectedPersonnel(e.target.value as PersonnelPackage)}
                className="w-full bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-3 py-2 text-xs text-[#14171A] font-bold"
              >
                <option value="11 Personnel (1 TE, 1 RB, 3 WR)">11 Personnel (1 TE, 1 RB, 3 WR) — Balanced 3-Wide</option>
                <option value="12 Personnel (2 TE, 1 RB, 2 WR)">12 Personnel (2 TE, 1 RB, 2 WR) — Dual Tight End</option>
                <option value="21 Personnel (1 TE, 2 RB, 2 WR)">21 Personnel (1 TE, 2 RB, 2 WR) — Pro / Outside Zone</option>
                <option value="22 Personnel (2 TE, 2 RB, 1 WR)">22 Personnel (2 TE, 2 RB, 1 WR) — Heavy Power</option>
                <option value="13 Personnel (3 TE, 1 RB, 1 WR)">13 Personnel (3 TE, 1 RB, 1 WR) — Jumbo Heavy</option>
                <option value="10 Personnel (0 TE, 1 RB, 4 WR)">10 Personnel (0 TE, 1 RB, 4 WR) — 4-Wide Spread</option>
              </select>
            </div>

            {/* Tempo Strategy */}
            <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3">
              <label className="text-xs font-bold text-[#14171A] block">Game Tempo Strategy:</label>
              <select
                value={selectedTempo}
                onChange={(e) => setSelectedTempo(e.target.value as TempoStrategy)}
                className="w-full bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-3 py-2 text-xs text-[#14171A] font-bold"
              >
                <option value="Balanced">Balanced — Standard Cadence</option>
                <option value="Up-Tempo (Hurry-Up)">Up-Tempo (Hurry-Up) — Fast Pace</option>
                <option value="Turbo (No-Huddle / Tempo Trap)">Turbo (No-Huddle) — Limits Defensive Subs</option>
                <option value="Chew Clock (Ground Control)">Chew Clock — Ball Control</option>
              </select>
            </div>

          </div>

          {/* Sub-strategy rules */}
          {(() => {
            const maxSubRules = getMaxActiveSubRules(coach.skills);
            const difficulty = coach.difficulty || 'Medium';
            const atLimit = activeSubRules.length >= maxSubRules;
            return (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">
                    Active Tactical Sub-Rules (Risk / Reward):
                  </h4>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-[2px] border ${
                    atLimit
                      ? 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/40'
                      : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5]'
                  }`}>
                    ACTIVE: {activeSubRules.length} / {maxSubRules} MAX
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {DEFAULT_SUB_STRATEGY_RULES.map(rule => {
                    const isActive = activeSubRules.includes(rule.id);
                    const disabled = !isActive && atLimit;
                    return (
                      <div
                        key={rule.id}
                        onClick={() => {
                          if (isActive) {
                            setActiveSubRules(activeSubRules.filter(id => id !== rule.id));
                          } else if (activeSubRules.length < maxSubRules) {
                            setActiveSubRules([...activeSubRules, rule.id]);
                          }
                        }}
                        className={`p-3.5 rounded-[2px] border transition-all ${
                          isActive
                            ? 'bg-[#B45309]/8 border-amber-500 text-[#14171A] cursor-pointer'
                            : disabled
                            ? 'bg-[#F2F4F0]/60 border-[#C8D0C5] text-[#4E565E]/70 opacity-65 cursor-not-allowed'
                            : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#4E565E] cursor-pointer hover:border-[#1C2127]'
                        }`}
                      >
                        <div className="flex items-center justify-between font-extrabold text-sm mb-1">
                          <span>{rule.name}</span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            isActive
                              ? 'bg-amber-500 text-slate-950'
                              : disabled
                              ? 'bg-[#E7EBE4] text-[#4E565E]'
                              : 'bg-[#E7EBE4] text-[#4E565E]'
                          }`}>
                            {isActive ? 'ACTIVE' : disabled ? 'LIMIT' : 'INACTIVE'}
                          </span>
                        </div>
                        <div className="text-xs text-[#14171A]">{rule.tacticalAction}</div>
                        {difficulty === 'Easy' && (
                          <div className="mt-2 space-y-1 text-[10px] font-mono">
                            <div className="text-[#15803D]">PRO: {rule.proDetail}</div>
                            <div className="text-[#C81E35]">RISK: {rule.conDetail}</div>
                          </div>
                        )}
                        {difficulty === 'Medium' && (
                          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-mono">
                            <span className="text-[#4E565E]">{rule.mediumHint}</span>
                            <span className="shrink-0 text-[#B45309] font-bold">RISK: {rule.riskArea}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Finalize Button */}
          <div className="pt-6 border-t border-[#1C2127] flex justify-between items-center">
            <button
              onClick={() => setCurrentStage('staff')}
              className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] font-bold text-xs px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer"
            >
              ← Back: Staff Round-Out
            </button>
            <button
              onClick={handleFinalizeOffseason}
              className="bg-emerald-600 hover:bg-emerald-500 text-[#FAFBF9] font-black text-sm px-8 py-4 rounded-[2px] transition-all shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex items-center gap-2 hover:scale-[1.02] cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-[#B45309]" />
              <span>Finalize Offseason & Advance to Regular Season Week 1</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

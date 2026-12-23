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
  DEFAULT_SUB_STRATEGY_RULES 
} from '../data/maddenPlaybooks';
import { PersonnelPackage, TempoStrategy } from '../types/strategy';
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
  Plus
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
  onUpdateUserTeam: (updatedTeam: Team) => void;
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
  onUpdateUserTeam,
  onCompleteOffseason,
}) => {
  const [currentStage, setCurrentStage] = useState<OffseasonStage>('resign');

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

  // Draft room state
  const [draftedPlayers, setDraftedPlayers] = useState<Player[]>([]);
  const [prospectsPool, setProspectsPool] = useState<DraftProspect[]>(draftProspects);
  const userPicks = allPicks.filter(p => p.currentTeamId === userTeam.id && p.year === currentSeasonYear);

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

  // STAGE 3: Draft prospect
  const handleDraftProspect = (prospect: DraftProspect) => {
    const heightMatch = prospect.height?.match(/(\d+)'(\d+)/);
    const heightInches = heightMatch ? parseInt(heightMatch[1], 10) * 12 + parseInt(heightMatch[2], 10) : 73;
    const rookiePlayer: Player = {
      id: prospect.id,
      name: prospect.name,
      position: prospect.position,
      age: prospect.age,
      heightInches,
      weightLbs: prospect.weight || 215,
      overall: prospect.overall,
      potential: prospect.potential,
      depthChartOrder: 2,
      morale: 95,
      stamina: 95,
      injuryStatus: 'Healthy',
      schemeFit: 'Scheme Fit',
      college: prospect.college,
      contract: {
        salaryPerYear: 3.5,
        yearsRemaining: 4,
        guaranteed: 7.0,
        totalValue: 14.0,
      },
      attributes: prospect.attributes,
      stats: {
        gamesPlayed: 0,
        passYards: 0,
        passTDs: 0,
        interceptionsThrown: 0,
        rushAttempts: 0,
        rushYards: 0,
        rushTDs: 0,
        receptions: 0,
        targets: 0,
        recYards: 0,
        recTDs: 0,
        tackles: 0,
        sacks: 0,
        interceptions: 0,
        forcedFumbles: 0,
        fgMade: 0,
        fgAtt: 0,
      },
    };

    setRoster(prev => [rookiePlayer, ...prev]);
    setDraftedPlayers(prev => [rookiePlayer, ...prev]);
    setProspectsPool(prev => prev.filter(p => p.id !== prospect.id));
    confetti({ particleCount: 90, spread: 80 });
    alert(`DRAFT PICK SUBMITTED: The ${userTeam.name} select ${prospect.name} (${prospect.position}, ${prospect.college})!`);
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
    { id: 'draft', label: '3. Rookie Draft', icon: <GraduationCap className="w-4 h-4" />, num: '03' },
    { id: 'cutdown', label: '4. Cutdowns (53)', icon: <Scissors className="w-4 h-4" />, num: '04' },
    { id: 'staff', label: '5. Staff Round-out', icon: <Briefcase className="w-4 h-4" />, num: '05' },
    { id: 'strategy', label: '6. Install Playbook', icon: <BookOpen className="w-4 h-4" />, num: '06' },
  ];

  return (
    <div className="space-y-6 pb-16">
      
      {/* Offseason Hub Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-900/60 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-400 mb-1">
              <Calendar className="w-4 h-4" />
              <span>NFL Official Off-Season League Hub</span>
              <span>•</span>
              <span>Season {currentSeasonYear} Offseason</span>
            </div>
            <h2 className="text-3xl font-black text-white flex items-center gap-3">
              <span>{userTeam.name} Front Office Command</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Re-sign franchise pillars, bid on free agents who fit your roster traits, draft rookie upside, trim to 53, hire coordinators, and install your new Madden playbook and matchup strategy for next season.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl px-5 py-3 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-400">Available Cap</div>
              <div className="text-xl font-black text-emerald-400">${availableCap.toFixed(1)}M</div>
            </div>

            <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl px-5 py-3 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-400">Roster Count</div>
              <div className={`text-xl font-black ${roster.length <= 53 ? 'text-emerald-400' : 'text-amber-400'}`}>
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
                className={`p-3 rounded-2xl border text-left transition-all ${
                  isCurrent
                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg scale-[1.02]'
                    : 'bg-slate-800/60 border-slate-700/70 text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black text-white/50">{st.num}</span>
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-blue-400" />
                <span>Expiring Contract Negotiations ({expiringPlayers.length} Players)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Lock down your core starters before they hit the open market. Use the Franchise Tag if negotiations stall.
              </p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
            {expiringPlayers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No players with expiring contracts! All key players are signed through next year.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-800">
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
                  <tbody className="divide-y divide-slate-800/60">
                    {expiringPlayers.map(p => {
                      const askSalary = Math.round((p.overall >= 90 ? p.overall * 0.32 : p.overall * 0.16) * 10) / 10;
                      return (
                        <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-white">
                            {p.name}
                            <div className="text-[10px] text-slate-400">{p.college}</div>
                          </td>
                          <td className="py-3.5 px-4 font-black text-blue-400">{p.position}</td>
                          <td className="py-3.5 px-4 text-slate-300">{p.age}</td>
                          <td className="py-3.5 px-4 text-center font-black text-amber-400 text-sm">{p.overall}</td>
                          <td className="py-3.5 px-4 text-slate-300">${p.contract.salaryPerYear.toFixed(1)}M</td>
                          <td className="py-3.5 px-4 font-bold text-emerald-400">${askSalary}M / yr</td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            <button
                              onClick={() => handleResignPlayer(p, 3, askSalary)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-colors shadow"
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
                className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <span>NFL Free Agency Open Market</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Target premier veteran free agents to fill team needs and upgrade athletic versatility (including high-end pass-catching tight ends).
              </p>
            </div>
            <div className="text-xs font-bold text-emerald-400 bg-emerald-950/50 border border-emerald-800 px-3 py-1.5 rounded-xl">
              Available Cap: ${availableCap.toFixed(1)}M
            </div>
          </div>

          {/* Position Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['ALL', 'TE', 'WR', 'RB', 'QB', 'OL', 'DEF'].map(pos => (
              <button
                key={pos}
                onClick={() => setFaPositionFilter(pos)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  faPositionFilter === pos
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {pos === 'TE' ? 'Tight Ends (TE)' : pos === 'DEF' ? 'Defense (DEF)' : pos === 'OL' ? 'Offensive Line (OL)' : pos}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredFreeAgents.map(fa => (
              <div key={fa.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg hover:border-slate-700 transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-blue-950 border border-blue-800 flex items-center justify-center font-black text-xs text-blue-400">
                      {fa.position}
                    </span>
                    <div>
                      <h4 className="font-extrabold text-sm text-white">{fa.name}</h4>
                      <div className="text-[10px] text-slate-400">
                        {formatHeight(fa.heightInches)}, {fa.weightLbs} lbs • Age {fa.age} • {fa.college}
                      </div>
                      <div className="text-[10px] text-sky-300 font-semibold mt-0.5">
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
                    fa.overall >= 88 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
                    fa.overall >= 82 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' :
                    'bg-slate-800 text-slate-300'
                  }`}>
                    {fa.overall} OVR
                  </span>
                </div>

                <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Demanded Salary:</span>
                    <strong className="text-emerald-400 font-extrabold">${fa.contract.salaryPerYear.toFixed(1)}M / yr</strong>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Contract Length:</span>
                    <strong className="text-slate-200 font-bold">{fa.contract.yearsRemaining} Years</strong>
                  </div>
                </div>

                <button
                  onClick={() => handleSignFreeAgent(fa)}
                  disabled={availableCap < fa.contract.salaryPerYear}
                  className={`w-full font-black text-xs py-2.5 rounded-xl transition-all shadow flex items-center justify-center gap-1.5 ${
                    availableCap >= fa.contract.salaryPerYear
                      ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer hover:scale-[1.02]'
                      : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Submit Contract Offer & Sign</span>
                </button>
              </div>
            ))}
          </div>

          {/* Stage 2 Navigation */}
          <div className="flex justify-between items-center pt-3 border-t border-slate-800/80">
            <button
              onClick={() => setCurrentStage('resign')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              ← Back: Re-Signings
            </button>
            <button
              onClick={() => setCurrentStage('draft')}
              className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
            >
              <span>Next: Rookie Draft</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 3: THE NFL ROOKIE DRAFT */}
      {currentStage === 'draft' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-amber-400" />
                <span>The NFL Rookie Draft (7 Rounds)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Draft young college talent to inject athletic upside and cost-controlled contracts into your roster.
              </p>
            </div>
            <div className="text-xs font-bold text-amber-400 bg-amber-950/50 border border-amber-800 px-3 py-1.5 rounded-xl">
              {draftedPlayers.length} Rookies Drafted
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {prospectsPool.slice(0, 15).map(prospect => (
              <div key={prospect.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black text-blue-400 uppercase">{prospect.position} • {prospect.projectedPickRange}</span>
                    <h4 className="font-extrabold text-sm text-white">{prospect.name}</h4>
                    <div className="text-[10px] text-slate-400">{prospect.college} • {prospect.height}, {prospect.weight} lbs</div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-black text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800">
                      {prospect.combine.fortyYardDash}s
                    </span>
                    <div className="text-[10px] text-slate-500 mt-0.5">{prospect.combine.benchPressReps} reps</div>
                  </div>
                </div>

                <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60 text-xs flex items-center justify-between">
                  <span className="text-slate-400">Scouted Grade: <strong className="text-white">{prospect.scoutedOverallGrade}</strong></span>
                  <span className="text-slate-400">Potential: <strong className="text-amber-400">{prospect.potential} POT</strong></span>
                </div>

                <button
                  onClick={() => handleDraftProspect(prospect)}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs py-2.5 rounded-xl transition-all shadow flex items-center justify-center gap-1.5 hover:scale-[1.02]"
                >
                  <Award className="w-4 h-4" />
                  <span>Draft Prospect</span>
                </button>
              </div>
            ))}
          </div>

          {/* Stage 3 Navigation */}
          <div className="flex justify-between items-center pt-3 border-t border-slate-800/80">
            <button
              onClick={() => setCurrentStage('freeAgency')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              ← Back: Free Agency
            </button>
            <button
              onClick={() => setCurrentStage('cutdown')}
              className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
            >
              <span>Next: Roster Cutdowns (53)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 4: ROSTER CUTDOWNS TO 53 */}
      {currentStage === 'cutdown' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Scissors className="w-5 h-5 text-rose-400" />
                <span>Preseason Cutdowns (Mandatory 53-Man Active Roster)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Trim your training camp roster down to the official regular season limit of 53 players.
              </p>
            </div>
            <div className={`text-xs font-black px-3.5 py-1.5 rounded-xl border ${
              roster.length <= 53 
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' 
                : 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
            }`}>
              Roster Size: {roster.length} / 53 ({roster.length > 53 ? `Cut ${roster.length - 53} more` : 'Compliant'})
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto max-h-[500px] scrollbar-thin">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-800 sticky top-0 z-10">
                  <tr>
                    <th className="py-3 px-4">Player</th>
                    <th className="py-3 px-4">Pos</th>
                    <th className="py-3 px-4">Age</th>
                    <th className="py-3 px-4 text-center">OVR</th>
                    <th className="py-3 px-4">Salary</th>
                    <th className="py-3 px-4 text-right">Cutdown Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {roster.sort((a, b) => a.overall - b.overall).map(p => (
                    <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-bold text-white">
                        {p.name}
                        <div className="text-[10px] text-slate-400">{p.college}</div>
                      </td>
                      <td className="py-3 px-4 font-black text-blue-400">{p.position}</td>
                      <td className="py-3 px-4 text-slate-300">{p.age}</td>
                      <td className="py-3 px-4 text-center font-black text-amber-400">{p.overall}</td>
                      <td className="py-3 px-4 text-slate-300">${p.contract.salaryPerYear.toFixed(1)}M</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleCutPlayer(p.id)}
                          className="bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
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
            <div className="flex justify-between items-center p-4 bg-slate-950 border-t border-slate-800">
              <button
                onClick={() => setCurrentStage('draft')}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                ← Back: Rookie Draft
              </button>
              <button
                onClick={() => setCurrentStage('staff')}
                className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-400" />
                <span>Round Out Coaching Staff (Coordinators)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Hire coordinators whose schemes and specialty traits complement your roster's strengths and sharpen execution across every phase.
              </p>
            </div>
          </div>

          {/* Current Staff Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800/70 border border-slate-700/70 rounded-2xl p-4 space-y-3 shadow-lg">
              <span className="text-[10px] font-black uppercase text-blue-400">Current Offensive Coordinator</span>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base text-white">{staff.offensiveCoordinator.name}</h4>
                  <div className="text-xs text-slate-400">{staff.offensiveCoordinator.scheme}</div>
                </div>
                <span className="text-base font-black text-emerald-400">{staff.offensiveCoordinator.overall} OVR</span>
              </div>
              <div className="text-xs text-amber-300 font-semibold bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                Traits: {staff.offensiveCoordinator.traits.join(' • ')}
              </div>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/70 rounded-2xl p-4 space-y-3 shadow-lg">
              <span className="text-[10px] font-black uppercase text-purple-400">Current Defensive Coordinator</span>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base text-white">{staff.defensiveCoordinator.name}</h4>
                  <div className="text-xs text-slate-400">{staff.defensiveCoordinator.scheme}</div>
                </div>
                <span className="text-base font-black text-emerald-400">{staff.defensiveCoordinator.overall} OVR</span>
              </div>
              <div className="text-xs text-purple-300 font-semibold bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                Traits: {staff.defensiveCoordinator.traits.join(' • ')}
              </div>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/70 rounded-2xl p-4 space-y-3 shadow-lg">
              <span className="text-[10px] font-black uppercase text-amber-400">Special Teams Coordinator</span>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-base text-white">{staff.specialTeamsCoordinator.name}</h4>
                  <div className="text-xs text-slate-400">{staff.specialTeamsCoordinator.scheme}</div>
                </div>
                <span className="text-base font-black text-emerald-400">{staff.specialTeamsCoordinator.overall} OVR</span>
              </div>
              <div className="text-xs text-slate-300 font-semibold bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                Traits: {staff.specialTeamsCoordinator.traits.join(' • ')}
              </div>
            </div>
          </div>

          {/* Available Coordinator Candidates */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Available Coordinator Candidates:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {INITIAL_STAFF_CANDIDATES.map(candidate => (
                <div key={candidate.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-lg">
                  <div>
                    <span className="text-[10px] font-black uppercase text-blue-400">{candidate.role}</span>
                    <h5 className="font-extrabold text-sm text-white">{candidate.name} ({candidate.overall} OVR)</h5>
                    <div className="text-xs text-slate-400">{candidate.scheme}</div>
                    <div className="text-xs text-amber-400 font-semibold mt-1">
                      ★ {candidate.traits.join(' • ')}
                    </div>
                  </div>

                  <button
                    onClick={() => handleHireCoordinator(candidate)}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs px-4 py-2 rounded-xl transition-all shadow hover:scale-[1.02]"
                  >
                    Hire Coordinator
                  </button>
                </div>
              ))}
            </div>

            {/* Stage 5 Navigation */}
            <div className="flex justify-between items-center pt-3 border-t border-slate-800/80">
              <button
                onClick={() => setCurrentStage('cutdown')}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                ← Back: Cutdowns (53)
              </button>
              <button
                onClick={() => setCurrentStage('strategy')}
                className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all shadow flex items-center gap-1.5 cursor-pointer hover:scale-[1.02]"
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-400" />
                <span>Install New Season Madden Playbooks & Tactical Identity</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Lock in your playbooks, base personnel package, cadence, and matchup sub-rules tailored to your roster's attributes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Offensive Madden Playbook */}
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 space-y-3">
              <label className="text-xs font-bold text-slate-300 block">Offensive Madden Playbook:</label>
              <select
                value={selectedOffensivePbId}
                onChange={(e) => setSelectedOffensivePbId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
              >
                {MADDEN_OFFENSIVE_PLAYBOOKS.map(pb => (
                  <option key={pb.id} value={pb.id}>{pb.playbookName} — {pb.coordinatorTree}</option>
                ))}
              </select>
            </div>

            {/* Defensive Madden Playbook */}
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 space-y-3">
              <label className="text-xs font-bold text-slate-300 block">Defensive Madden Playbook:</label>
              <select
                value={selectedDefensivePbId}
                onChange={(e) => setSelectedDefensivePbId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
              >
                {MADDEN_DEFENSIVE_PLAYBOOKS.map(pb => (
                  <option key={pb.id} value={pb.id}>{pb.playbookName}</option>
                ))}
              </select>
            </div>

            {/* Base Personnel */}
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 space-y-3">
              <label className="text-xs font-bold text-slate-300 block">Primary Base Personnel Package:</label>
              <select
                value={selectedPersonnel}
                onChange={(e) => setSelectedPersonnel(e.target.value as PersonnelPackage)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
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
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 space-y-3">
              <label className="text-xs font-bold text-slate-300 block">Game Tempo Strategy:</label>
              <select
                value={selectedTempo}
                onChange={(e) => setSelectedTempo(e.target.value as TempoStrategy)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
              >
                <option value="Balanced">Balanced — Standard Cadence</option>
                <option value="Up-Tempo (Hurry-Up)">Up-Tempo (Hurry-Up) — Fast Pace</option>
                <option value="Turbo (No-Huddle / Tempo Trap)">Turbo (No-Huddle) — Limits Defensive Subs</option>
                <option value="Chew Clock (Ground Control)">Chew Clock — Ball Control</option>
              </select>
            </div>

          </div>

          {/* Sub-strategy rules */}
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Tactical Sub-Rules:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DEFAULT_SUB_STRATEGY_RULES.map(rule => {
                const isActive = activeSubRules.includes(rule.id);
                return (
                  <div
                    key={rule.id}
                    onClick={() => {
                      if (isActive) setActiveSubRules(activeSubRules.filter(id => id !== rule.id));
                      else setActiveSubRules([...activeSubRules, rule.id]);
                    }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                      isActive ? 'bg-amber-950/40 border-amber-500 text-white' : 'bg-slate-800/40 border-slate-700 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between font-extrabold text-sm mb-1">
                      <span>{rule.name}</span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded ${isActive ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-400'}`}>
                        {isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">{rule.tacticalAction}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Finalize Button */}
          <div className="pt-6 border-t border-slate-800 flex justify-between items-center">
            <button
              onClick={() => setCurrentStage('staff')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              ← Back: Staff Round-Out
            </button>
            <button
              onClick={handleFinalizeOffseason}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm px-8 py-4 rounded-2xl transition-all shadow-2xl flex items-center gap-2 hover:scale-[1.02] cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-amber-300" />
              <span>Finalize Offseason & Advance to Regular Season Week 1</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

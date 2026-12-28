import React, { useMemo, useState } from 'react';
import { Team } from '../types/team';
import { CoachArchetype, GameDifficulty } from '../types/coach';
import { formatHeight } from '../types/player';
import { Gameplan } from '../types/gameplan';
import {
  DEFAULT_SUB_ROTATION,
  FormationAlignment,
  PersonnelPackage,
  PositionSubRotation,
  SubRotationLevel,
  TempoStrategy,
} from '../types/strategy';
import { MADDEN_OFFENSIVE_PLAYBOOKS, MADDEN_DEFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';
import { auditRosterStrengthsAndWeaknesses, evaluateUnitDepthQuality, getSkillPlayers, getOffensiveLinemen, getFrontSeven, getSecondary } from '../engine/matchupEngine';
import { evaluateSchemeCoherence } from '../engine/schemeMatrix';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { PlayDiagramSvg, YardLineRail } from './PlayDiagramSvg';
import {
  Shield,
  Tv,
  Zap,
  Users,
  Check,
  ArrowRight,
  ArrowLeft,
  Trophy,
  ClipboardList,
  AlertTriangle,
  Sparkles,
  BookOpen,
  Lock,
} from 'lucide-react';

export interface InitialSchemeChoice {
  offensivePlaybookId: string;
  defensivePlaybookId: string;
  personnelPackage: PersonnelPackage;
  formationAlignment: FormationAlignment;
  tempo: TempoStrategy;
  subRotation: PositionSubRotation;
  offensiveStyle: Gameplan['offensiveStyle'];
  defensivePrimaryCoverage: Gameplan['defensivePrimaryCoverage'];
  defensiveBlitzRate: Gameplan['defensiveBlitzRate'];
  stopTheRunPriority: boolean;
}

interface CareerOnboardingViewProps {
  teams: Team[];
  onCompleteOnboarding: (
    coachName: string,
    selectedTeamId: string,
    archetype: CoachArchetype,
    difficulty: GameDifficulty,
    initialScheme: InitialSchemeChoice
  ) => void;
  onCancel?: () => void;
  showCancel?: boolean;
}

export const CareerOnboardingView: React.FC<CareerOnboardingViewProps> = ({
  teams,
  onCompleteOnboarding,
  onCancel,
  showCancel = false,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [confFilter, setConfFilter] = useState<'ALL' | 'AFC' | 'NFC'>('ALL');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || 'kc');
  const [coachName, setCoachName] = useState<string>('Coach Miller');
  const [archetype, setArchetype] = useState<CoachArchetype>('Film Study Savant');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('Medium');

  // Step 4: Initial Scheme Choices
  const [offensivePlaybookId, setOffensivePlaybookId] = useState<string>('pb_custom');
  const [defensivePlaybookId, setDefensivePlaybookId] = useState<string>('def_pb_43');
  const [personnelPackage, setPersonnelPackage] = useState<PersonnelPackage>('11 Personnel (1 TE, 1 RB, 3 WR)');
  const [formationAlignment, setFormationAlignment] = useState<FormationAlignment>('Balanced');
  const [tempo, setTempo] = useState<TempoStrategy>('Balanced');
  const [subRotation, setSubRotation] = useState<PositionSubRotation>({ ...DEFAULT_SUB_ROTATION });
  const [offensiveStyle, setOffensiveStyle] = useState<Gameplan['offensiveStyle']>('Balanced');
  const [defensivePrimaryCoverage, setDefensivePrimaryCoverage] = useState<Gameplan['defensivePrimaryCoverage']>('Cover 3 Sky');
  const [defensiveBlitzRate, setDefensiveBlitzRate] = useState<Gameplan['defensiveBlitzRate']>('Balanced (30%)');
  const [stopTheRunPriority, setStopTheRunPriority] = useState<boolean>(true);

  const selectedTeam = teams.find(t => t.id === selectedTeamId) || teams[0];
  const filteredTeams = teams.filter(t => confFilter === 'ALL' || t.conference === confFilter);
  const selectedOffPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === offensivePlaybookId) || MADDEN_OFFENSIVE_PLAYBOOKS[0];
  const selectedDefPb = MADDEN_DEFENSIVE_PLAYBOOKS.find(p => p.id === defensivePlaybookId) || MADDEN_DEFENSIVE_PLAYBOOKS[0];

  const rosterAudit = useMemo(() => auditRosterStrengthsAndWeaknesses(selectedTeam), [selectedTeam]);

  // Live scheme coherence preview in Step 4 (Easy Difficulty Only)
  const previewSchemeDiagnostics = useMemo(() => {
    const tempGp: Gameplan = {
      teamId: selectedTeam.id,
      week: 1,
      opponentTeamId: 'opp',
      offensivePlaybookId,
      defensivePlaybookId,
      personnelPackage,
      formationAlignment,
      tempo,
      activeSubStrategyRuleIds: [],
      skillTouches: [],
      maxInstallSlots: 1,
      installedPlays: [],
      offensiveStyle,
      fourthDownAggressiveness: 'Analytics',
      redzoneFocus: 'Star Target ISO',
      defensivePrimaryCoverage,
      defensiveBlitzRate,
      stopTheRunPriority,
      gameplanReadinessScore: 75,
    };
    return evaluateSchemeCoherence(tempGp, selectedTeam).diagnostics;
  }, [
    selectedTeam,
    offensivePlaybookId,
    defensivePlaybookId,
    personnelPackage,
    formationAlignment,
    tempo,
    offensiveStyle,
    defensivePrimaryCoverage,
    defensiveBlitzRate,
    stopTheRunPriority,
  ]);

  const archetypes: { type: CoachArchetype; icon: React.ReactNode; desc: string; perk: string }[] = [
    {
      type: 'Film Study Savant',
      icon: <Tv className="w-4 h-4 text-[#1D4ED8]" />,
      desc: 'Master of tape study and opponent tendency breakdowns.',
      perk: 'Starts with Tier 2 Situational Scouting unlocked immediately.',
    },
    {
      type: 'Offensive Architect',
      icon: <Zap className="w-4 h-4 text-[#C81E35]" />,
      desc: 'Creative playcaller and weekly gameplan designer.',
      perk: 'Starts with 2 Weekly Counter Install slots unlocked.',
    },
    {
      type: 'Defensive Mastermind',
      icon: <Shield className="w-4 h-4 text-[#15803D]" />,
      desc: 'Defensive tactician focused on neutralizing opponent stars.',
      perk: 'Starts with Tier 2 Tactics & sharper coverage adjustments.',
    },
    {
      type: 'Player Developer',
      icon: <Users className="w-4 h-4 text-[#B45309]" />,
      desc: 'Front-office builder focused on drafting and roster construction.',
      perk: 'Starts with enhanced draft scouting & GM negotiation perks.',
    },
  ];

  const getFranchiseTier = (ovr: number) => {
    if (ovr >= 90) return { label: 'Title Contender', color: 'text-[#B45309] bg-[#B45309]/10 border-[#B45309]/50' };
    if (ovr >= 85) return { label: 'Playoff Hunter', color: 'text-[#15803D] bg-[#15803D]/10 border-[#15803D]/50' };
    if (ovr >= 80) return { label: 'Rising Roster', color: 'text-[#1D4ED8] bg-[#1D4ED8]/10 border-[#1D4ED8]/50' };
    return { label: 'Rebuild', color: 'text-[#C81E35] bg-[#C81E35]/10 border-[#C81E35]/50' };
  };

  const skill = getSkillPlayers(selectedTeam);
  const ol = getOffensiveLinemen(selectedTeam);
  const { dLine, lbs } = getFrontSeven(selectedTeam);
  const sec = getSecondary(selectedTeam);

  const stepMeta = [
    { num: 1, title: 'Select Franchise' },
    { num: 2, title: 'Create Coach' },
    { num: 3, title: 'Review Roster' },
    { num: 4, title: 'Install Scheme' },
  ];

  const selectClass =
    'w-full bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] px-3 py-2 font-tech text-xs font-semibold text-[#14171A] focus:outline-none focus:border-[#1D4ED8]';

  const handleFinish = () => {
    if (!coachName.trim()) return;
    onCompleteOnboarding(coachName.trim(), selectedTeamId, archetype, difficulty, {
      offensivePlaybookId,
      defensivePlaybookId,
      personnelPackage,
      formationAlignment,
      tempo,
      subRotation,
      offensiveStyle,
      defensivePrimaryCoverage,
      defensiveBlitzRate,
      stopTheRunPriority,
    });
  };

  return (
    <div className="min-h-screen text-[#14171A] flex flex-col xl:pl-9 relative">
      <YardLineRail />

      {/* Top Onboarding Masthead */}
      <header className="bg-[#FAFBF9] border-b-[1.5px] border-[#1C2127] sticky top-0 z-40">
        <div className="h-[3px] w-full" style={{ backgroundColor: selectedTeam.colors.primary }} />
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TeamLogo team={selectedTeam} size="md" />
            <div>
              <h1 className="font-display text-2xl font-bold leading-none text-[#14171A]">GRIDIRON STRATEGIST</h1>
              <p className="font-tech text-[10px] uppercase tracking-widest text-[#4E565E] mt-0.5">
                NFL HEAD COACH &amp; GM FRANCHISE SETUP // {selectedTeam.abbreviation}
              </p>
            </div>
          </div>

          {/* 4-Step Progress Indicator */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {stepMeta.map(s => {
              const active = step === s.num;
              const done = step > s.num;
              return (
                <button
                  type="button"
                  key={s.num}
                  onClick={() => s.num <= step && setStep(s.num as 1 | 2 | 3 | 4)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase border transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9] shadow-[2px_2px_0_rgba(200,30,53,0.45)]'
                      : done
                        ? 'bg-[#15803D]/10 border-[#15803D] text-[#15803D] cursor-pointer'
                        : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#737D87]'
                  }`}
                >
                  <span className="font-tech text-[10px]">
                    {done ? <Check className="w-3 h-3" /> : `0${s.num}`}
                  </span>
                  <span>{s.title}</span>
                </button>
              );
            })}
          </div>

          {showCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="font-tech text-[11px] font-bold uppercase text-[#14171A] hover:bg-[#14171A] hover:text-[#FAFBF9] px-3 py-1.5 rounded-[2px] border border-[#1C2127] cursor-pointer transition-colors"
            >
              Return to Career
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6 relative z-10">

        {/* STEP 1: SELECT FRANCHISE */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b-[1.5px] border-[#1C2127] pb-4">
              <div>
                <span className="font-tech text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
                  STEP 01 OF 04 // FRANCHISE DIRECTORY
                </span>
                <h2 className="font-display text-3xl md:text-5xl font-bold text-[#14171A] mt-0.5 leading-none">
                  CHOOSE YOUR NFL FRANCHISE
                </h2>
                <p className="text-xs text-[#4E565E] mt-1.5">
                  Take over a championship contender or rebuild an underdog around your own roster &amp; playbook philosophy.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(['ALL', 'AFC', 'NFC'] as const).map(c => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setConfFilter(c)}
                    className={`px-3.5 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase border transition-all cursor-pointer ${
                      confFilter === c
                        ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9]'
                        : 'bg-[#FAFBF9] border-[#1C2127]/40 text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredTeams.map(team => {
                const isSelected = team.id === selectedTeamId;
                const tier = getFranchiseTier(team.overallRating);
                const topStars = [...team.roster]
                  .sort((a, b) => b.overall - a.overall)
                  .slice(0, 2)
                  .map(p => `${p.name} (${p.position})`)
                  .join(', ');

                return (
                  <button
                    type="button"
                    key={team.id}
                    onClick={() => setSelectedTeamId(team.id)}
                    className={`rounded-[2px] border-[1.5px] text-left transition-all cursor-pointer overflow-hidden flex flex-col ${
                      isSelected
                        ? 'bg-[#FAFBF9] border-[#14171A] shadow-[4px_4px_0_rgba(20,23,26,0.9)] -translate-y-0.5'
                        : 'bg-[#FAFBF9] border-[#C8D0C5] hover:border-[#1C2127]'
                    }`}
                  >
                    <div className="h-[3px] w-full" style={{ backgroundColor: team.colors.primary }} />
                    <div className="p-3.5 space-y-2.5 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamLogo team={team} size="md" />
                          <div className="truncate">
                            <div className="font-heading font-bold text-sm uppercase text-[#14171A] truncate leading-tight">
                              {team.name}
                            </div>
                            <div className="font-tech text-[10px] text-[#4E565E]">
                              {team.conference} {team.division}
                            </div>
                          </div>
                        </div>
                        <span className="font-tech text-xs font-bold text-[#14171A] bg-[#E7EBE4] px-1.5 py-0.5 border border-[#C8D0C5] shrink-0">
                          {team.overallRating}
                        </span>
                      </div>

                      <div className="flex items-center justify-between font-tech text-[10px]">
                        <span className={`px-1.5 py-0.5 rounded-[2px] font-bold uppercase border ${tier.color}`}>{tier.label}</span>
                        <span className="text-[#15803D] font-bold">
                          ${team.capInfo.availableCap.toFixed(1)}M CAP
                        </span>
                      </div>

                      <div className="font-tech text-[10px] text-[#4E565E] truncate border-t border-[#C8D0C5] pt-2">
                        CORE: <span className="text-[#14171A] font-semibold">{topStars}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t-[1.5px] border-[#1C2127]">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-display text-lg font-bold tracking-wider px-6 py-3 rounded-[2px] transition-colors shadow-[3px_3px_0_rgba(29,78,216,0.35)] flex items-center gap-2 cursor-pointer"
              >
                <span>NEXT: CREATE COACH FOR {selectedTeam.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CREATE YOUR HEAD COACH */}
        {step === 2 && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="border-b-[1.5px] border-[#1C2127] pb-4 flex items-center justify-between gap-4">
              <div>
                <span className="font-tech text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
                  STEP 02 OF 04 // COACHING CREDENTIALS
                </span>
                <h2 className="font-display text-3xl md:text-5xl font-bold text-[#14171A] mt-0.5 leading-none">
                  CREATE YOUR HEAD COACH
                </h2>
                <p className="text-xs text-[#4E565E] mt-1.5">
                  Your coaching background sets starting scouting depth &amp; install slots. Difficulty controls conflict hints and AI roster optimization.
                </p>
              </div>
              <TeamLogo team={selectedTeam} size="xl" className="hidden sm:block" />
            </div>

            <div className="draft-panel p-6 space-y-6 relative overflow-hidden">
              <TeamWatermark
                team={selectedTeam}
                opacity={0.05}
                className="absolute -right-8 -bottom-10 w-72 h-72"
              />

              <div className="space-y-1.5 relative z-10">
                <label className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider block">
                  Head Coach Name
                </label>
                <input
                  type="text"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  placeholder="Enter your name (e.g. Coach Scott)"
                  className="w-full bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2.5 font-heading text-base font-bold text-[#14171A] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="space-y-2.5 relative z-10">
                <label className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider block">
                  Coaching Background &amp; Archetype
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {archetypes.map(arch => {
                    const isSelected = archetype === arch.type;
                    return (
                      <div
                        key={arch.type}
                        onClick={() => setArchetype(arch.type)}
                        className={`p-4 rounded-[2px] border-[1.5px] cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-[#FAFBF9] border-[#1D4ED8] shadow-[3px_3px_0_rgba(29,78,216,0.28)]'
                            : 'bg-[#F2F4F0] border-[#C8D0C5] hover:border-[#1C2127]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2 font-heading font-bold text-sm uppercase text-[#14171A]">
                            {arch.icon}
                            <span>{arch.type}</span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#1D4ED8]" />}
                        </div>
                        <div className="text-xs text-[#4E565E]">{arch.desc}</div>
                        <div className="font-tech text-[10px] font-semibold text-[#15803D] mt-2 bg-[#FAFBF9] p-2 rounded-[2px] border border-[#C8D0C5]">
                          {arch.perk}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Game Difficulty Setting */}
              <div className="space-y-2.5 pt-4 border-t border-[#C8D0C5] relative z-10">
                <label className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider block">
                  Coaching Difficulty &amp; AI Intelligence
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {([
                    {
                      level: 'Easy' as GameDifficulty,
                      badge: 'Coach Assist ON',
                      desc: 'Shows live Scheme Coherence & Conflict alerts plus 1-click threat mitigations. AI runs basic, static gameplans.',
                    },
                    {
                      level: 'Medium' as GameDifficulty,
                      badge: 'No Conflict Hints',
                      desc: 'Hides Scheme Coherence & Conflict warnings. AI optimizes personnel, philosophy, and coverage for its own roster.',
                    },
                    {
                      level: 'Hard' as GameDifficulty,
                      badge: 'Mastermind AI',
                      desc: 'No conflict hints or auto-counters. AI optimizes for its roster AND actively hunts your weakest links with elite execution.',
                    },
                  ]).map(d => {
                    const isSelected = difficulty === d.level;
                    const activeBorder =
                      d.level === 'Easy'
                        ? 'border-[#15803D] bg-[#15803D]/8 shadow-[3px_3px_0_rgba(21,128,61,0.25)]'
                        : d.level === 'Medium'
                          ? 'border-[#B45309] bg-[#B45309]/8 shadow-[3px_3px_0_rgba(180,83,9,0.25)]'
                          : 'border-[#C81E35] bg-[#C81E35]/8 shadow-[3px_3px_0_rgba(200,30,53,0.25)]';
                    return (
                      <button
                        type="button"
                        key={d.level}
                        onClick={() => setDifficulty(d.level)}
                        className={`p-3.5 rounded-[2px] border-[1.5px] text-left transition-all cursor-pointer space-y-1.5 ${
                          isSelected ? activeBorder : 'bg-[#F2F4F0] border-[#C8D0C5] hover:border-[#1C2127]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-heading font-bold text-sm uppercase text-[#14171A]">{d.level}</span>
                          <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#FAFBF9] border border-[#1C2127]/30 text-[#14171A]">
                            {d.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#4E565E] leading-snug">{d.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t-[1.5px] border-[#1C2127]">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading font-bold text-xs uppercase px-4 py-2.5 rounded-[2px] border border-[#1C2127] flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back: Franchise</span>
              </button>
              <button
                type="button"
                onClick={() => coachName.trim() && setStep(3)}
                className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-display text-lg font-bold tracking-wider px-6 py-3 rounded-[2px] shadow-[3px_3px_0_rgba(29,78,216,0.35)] flex items-center gap-2 cursor-pointer"
              >
                <span>NEXT: REVIEW {selectedTeam.abbreviation} ROSTER</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: REVIEW YOUR ROSTER & STRENGTHS/WEAKNESSES */}
        {step === 3 && (
          <div className="space-y-5 relative">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-[1.5px] border-[#1C2127] pb-4">
              <div className="flex items-center gap-3.5">
                <TeamLogo team={selectedTeam} size="xl" />
                <div>
                  <span className="font-tech text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
                    STEP 03 OF 04 // ROSTER BIOMETRICS &amp; AUDIT
                  </span>
                  <h2 className="font-display text-3xl md:text-5xl font-bold text-[#14171A] mt-0.5 leading-none">
                    EVALUATE YOUR {selectedTeam.name} ROSTER
                  </h2>
                  <p className="text-xs text-[#4E565E] mt-1">
                    Study your players&apos; actual size and granular ratings before locking in your season playbooks.
                  </p>
                </div>
              </div>
              <div className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2 font-tech text-xs">
                <span className="text-[#4E565E]">CAP SPACE: </span>
                <strong className="text-[#15803D]">${selectedTeam.capInfo.availableCap.toFixed(1)}M</strong>
              </div>
            </div>

            {/* Strengths & Weaknesses Audit */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="draft-panel overflow-hidden">
                <div className="bg-[#15803D]/10 border-b-[1.5px] border-[#15803D] px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-[#15803D] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" />
                  <span>Top Roster Strengths (Build Around These)</span>
                </div>
                <div className="p-4 space-y-2.5">
                  {rosterAudit.strengths.map((s, i) => (
                    <div key={i} className="draft-subpanel p-2.5">
                      <div className="font-heading text-xs font-bold uppercase text-[#14171A]">
                        {s.unit} — <span className="text-[#15803D]">{s.summary}</span>
                      </div>
                      <div className="font-tech text-[11px] text-[#4E565E] mt-0.5">{s.keyPlayers}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="draft-panel overflow-hidden">
                <div className="bg-[#C81E35]/10 border-b-[1.5px] border-[#C81E35] px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-[#C81E35] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Roster Vulnerabilities (Protect With Scheme)</span>
                </div>
                <div className="p-4 space-y-2.5">
                  {rosterAudit.weaknesses.map((w, i) => (
                    <div key={i} className="draft-subpanel p-2.5">
                      <div className="font-heading text-xs font-bold uppercase text-[#14171A]">
                        {w.unit} — <span className="text-[#C81E35]">{w.summary}</span>
                      </div>
                      <div className="font-tech text-[11px] text-[#4E565E] mt-0.5">{w.keyPlayers}</div>
                    </div>
                  ))}
                  <div className="font-tech text-[11px] text-[#1D4ED8] bg-[#1D4ED8]/8 border border-[#1D4ED8]/40 rounded-[2px] p-2.5">
                    <strong>SCOUT NOTE:</strong> {rosterAudit.recommendedPhilosophy}
                  </div>
                </div>
              </div>
            </div>

            {/* Starting Offense & Defense Granular Attribute Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="draft-panel overflow-hidden">
                <div className="draft-band px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                  Key Offensive Starters
                </div>
                <div className="divide-y divide-[#C8D0C5] px-4">
                  {Array.from(new Map([skill.qb, skill.rb1, skill.wr1, skill.wr2, skill.wr3, skill.te1, skill.te2, ...ol.slice(0, 3)].map(p => [p.id, p])).values()).map(p => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="truncate">
                        <span className="inline-block w-10 font-tech font-bold text-[#1D4ED8]">{p.position}</span>
                        <span className="font-heading font-bold uppercase text-[#14171A]">{p.name}</span>
                        <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">{formatHeight(p.heightInches)}, {p.weightLbs} lbs</span>
                      </div>
                      <div className="font-tech text-[11px] font-semibold text-[#14171A] text-right shrink-0">
                        {p.position === 'QB' && `${p.attributes.throwPower} THP • ${p.attributes.throwAccuracy} THA • ${p.attributes.speed} SPD`}
                        {p.position === 'RB' && `${p.attributes.speed} SPD • ${p.attributes.breakTackle} BTK • ${p.attributes.agility} AGI`}
                        {p.position === 'WR' && `${p.attributes.speed} SPD • ${p.attributes.routeRunning} RTE • ${p.attributes.catching} CTH`}
                        {p.position === 'TE' && `${p.attributes.speed} SPD • ${p.attributes.routeRunning} RTE • ${p.attributes.runBlock} RBK`}
                        {['OT', 'OG', 'C'].includes(p.position) && `${p.attributes.passBlock} PBK • ${p.attributes.runBlock} RBK • ${p.attributes.strength} STR`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="draft-panel overflow-hidden">
                <div className="draft-band px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-[#C81E35]">
                  Key Defensive Starters
                </div>
                <div className="divide-y divide-[#C8D0C5] px-4">
                  {Array.from(new Map([...dLine.slice(0, 3), ...lbs.slice(0, 2), sec.cb1, sec.cb2, sec.fs, sec.ss].map(p => [p.id, p])).values()).map(p => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="truncate">
                        <span className="inline-block w-11 font-tech font-bold text-[#C81E35]">{p.position}</span>
                        <span className="font-heading font-bold uppercase text-[#14171A]">{p.name}</span>
                        <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">{formatHeight(p.heightInches)}, {p.weightLbs} lbs</span>
                      </div>
                      <div className="font-tech text-[11px] font-semibold text-[#14171A] text-right shrink-0">
                        {['EDGE', 'DT'].includes(p.position) && `${p.attributes.passRush} PMV • ${p.attributes.blockShedding} BSH • ${p.attributes.speed} SPD`}
                        {p.position === 'LB' && `${p.attributes.tackle} TKL • ${p.attributes.zoneCoverage} ZCV • ${p.attributes.speed} SPD`}
                        {['CB', 'FS', 'SS'].includes(p.position) && `${p.attributes.manCoverage} MCV • ${p.attributes.zoneCoverage} ZCV • ${p.attributes.speed} SPD`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t-[1.5px] border-[#1C2127]">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading font-bold text-xs uppercase px-4 py-2.5 rounded-[2px] border border-[#1C2127] flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back: Coach Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-display text-lg font-bold tracking-wider px-6 py-3 rounded-[2px] shadow-[3px_3px_0_rgba(29,78,216,0.35)] flex items-center gap-2 cursor-pointer"
              >
                <span>NEXT: INSTALL SEASON PLAYBOOKS</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: SET INITIAL PLAYBOOKS & COACHING STRATEGY */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="border-b-[1.5px] border-[#1C2127] pb-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-tech text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
                  STEP 04 OF 04 // PLAYBOOK INSTALLATION
                </span>
                <h2 className="font-display text-3xl md:text-5xl font-bold text-[#14171A] mt-0.5 leading-none">
                  INSTALL YOUR SEASON PLAYBOOKS ({selectedTeam.abbreviation})
                </h2>
                <p className="text-xs text-[#4E565E] mt-1">
                  Commit to your base offensive &amp; defensive playbooks for the season. Weekly Focus drills existing plays; full playbook swaps happen in the Off-Season.
                </p>
              </div>
              <span className="rubber-stamp text-xs shrink-0">
                <Lock className="w-3.5 h-3.5" />
                <span>Base Playbook Locked — Off-Season Change Only</span>
              </span>
            </div>

            <div className="bg-[#1D4ED8]/8 border-[1.5px] border-[#1D4ED8] rounded-[2px] p-3 text-xs text-[#14171A] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <span>
                <strong className="font-heading uppercase">Season Commitment:</strong> Your Base Offensive and Defensive Playbooks lock for the entire regular season once launched. Pick playbooks that match the roster you reviewed in Step 3.
              </span>
            </div>

            {/* Live Scheme Coherence Check — Visible on EASY Difficulty Only */}
            {difficulty === 'Easy' && previewSchemeDiagnostics.length > 0 && (
              <div className="space-y-2">
                {previewSchemeDiagnostics.map(diag => (
                  <div
                    key={diag.id}
                    className={`p-3.5 rounded-[2px] border-[1.5px] text-xs flex items-start gap-2.5 ${
                      diag.severity === 'conflict'
                        ? 'bg-[#C81E35]/8 border-[#C81E35] text-[#14171A]'
                        : diag.severity === 'warning'
                          ? 'bg-[#B45309]/8 border-[#B45309] text-[#14171A]'
                          : 'bg-[#15803D]/8 border-[#15803D] text-[#14171A]'
                    }`}
                  >
                    {diag.severity === 'synergy' ? (
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
                    ) : (
                      <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${diag.severity === 'conflict' ? 'text-[#C81E35]' : 'text-[#B45309]'}`} />
                    )}
                    <div>
                      <div className="font-heading font-bold uppercase">{diag.title} <span className="font-tech text-[10px] opacity-80">({diag.impactSummary})</span></div>
                      <div className="text-[#4E565E] mt-0.5">{diag.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Offensive Setup */}
              <div className="draft-panel overflow-hidden">
                <div className="draft-band px-4 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  <span>Offensive System</span>
                </div>
                <div className="p-5 space-y-4">
                  <PlayDiagramSvg
                    playName={selectedOffPb.signaturePlays[0]}
                    side="offense"
                    personnelLabel={selectedOffPb.primaryPersonnel}
                    team={selectedTeam}
                    compact
                  />

                  <div className="space-y-1.5">
                    <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Offensive Playbook (8 Schemes)</label>
                    <select
                      value={offensivePlaybookId}
                      onChange={e => setOffensivePlaybookId(e.target.value)}
                      className={selectClass}
                    >
                      {MADDEN_OFFENSIVE_PLAYBOOKS.map(pb => (
                        <option key={pb.id} value={pb.id}>
                          {pb.playbookName} ({pb.baseRunRate ?? 45}% Run / {100 - (pb.baseRunRate ?? 45)}% Pass)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Detailed Offensive Playbook Breakdown Card */}
                  {(() => {
                    const runPct = selectedOffPb.baseRunRate ?? 45;
                    const passPct = 100 - runPct;
                    return (
                      <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] p-3.5 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-heading text-xs font-bold uppercase text-[#14171A]">
                            {selectedOffPb.playbookName}
                          </span>
                          <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/40">
                            CORE: {selectedOffPb.primaryPersonnel.split(' ')[0]} PERS.
                          </span>
                        </div>
                        <p className="text-[11px] text-[#4E565E] leading-relaxed">{selectedOffPb.description}</p>

                        {/* Base Run / Pass Split Bar */}
                        <div className="space-y-1 pt-1">
                          <div className="flex items-center justify-between font-tech text-[10px] font-bold">
                            <span className="text-[#15803D]">BASE RUN: {runPct}%</span>
                            <span className="text-[#1D4ED8]">BASE PASS: {passPct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-[1px] overflow-hidden flex border border-[#1C2127]">
                            <div className="bg-[#15803D] h-full" style={{ width: `${runPct}%` }} />
                            <div className="bg-[#1D4ED8] h-full" style={{ width: `${passPct}%` }} />
                          </div>
                          <div className="font-tech text-[9px] text-[#4E565E]">
                            Your Playbook sets your baseline Run/Pass ratio &amp; ~35% core formations; your Weekly Offensive Style &amp; Target Touches shift it ±10% each week.
                          </div>
                        </div>

                        {selectedOffPb.idealRosterFit && (
                          <div className="font-tech text-[10px] text-[#14171A]">
                            <strong className="text-[#15803D] uppercase">Best Roster Fit:</strong> {selectedOffPb.idealRosterFit}
                          </div>
                        )}
                        {selectedOffPb.builtInVulnerability && (
                          <div className="font-tech text-[10px] text-[#4E565E]">
                            <strong className="text-[#C81E35] uppercase">Built-In Risk:</strong> {selectedOffPb.builtInVulnerability}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {selectedOffPb.signaturePlays.slice(0, 4).map((sp, i) => (
                            <span key={i} className="font-tech text-[9px] font-bold bg-[#FAFBF9] border border-[#C8D0C5] text-[#14171A] px-1.5 py-0.5 rounded-[2px]">
                              {sp}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="space-y-1.5">
                    <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Weekly Base Personnel Package</label>
                    <select
                      value={personnelPackage}
                      onChange={e => setPersonnelPackage(e.target.value as PersonnelPackage)}
                      className={selectClass}
                    >
                      <option value="11 Personnel (1 TE, 1 RB, 3 WR)">11 Personnel (1 TE, 1 RB, 3 WR)</option>
                      <option value="12 Personnel (2 TE, 1 RB, 2 WR)">12 Personnel (2 TE, 1 RB, 2 WR)</option>
                      <option value="21 Personnel (1 TE, 2 RB, 2 WR)">21 Personnel (1 TE, 2 RB, 2 WR)</option>
                      <option value="22 Personnel (2 TE, 2 RB, 1 WR)">22 Personnel (2 TE, 2 RB, 1 WR)</option>
                      <option value="13 Personnel (3 TE, 1 RB, 1 WR)">13 Personnel (3 TE, 1 RB, 1 WR)</option>
                      <option value="10 Personnel (0 TE, 1 RB, 4 WR)">10 Personnel (0 TE, 1 RB, 4 WR)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Formation Alignment</label>
                      <select
                        value={formationAlignment}
                        onChange={e => setFormationAlignment(e.target.value as FormationAlignment)}
                        className={selectClass}
                      >
                        <option value="Balanced">Balanced Splits</option>
                        <option value="Condensed / Heavy Box">Condensed / Heavy Box</option>
                        <option value="Spread / Empty">Spread / Empty</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Weekly Offensive Style</label>
                      <select
                        value={offensiveStyle}
                        onChange={e => setOffensiveStyle(e.target.value as Gameplan['offensiveStyle'])}
                        className={selectClass}
                      >
                        <option value="Balanced">Balanced (Playbook Base Split)</option>
                        <option value="Power Ground">Power Ground (+10% Run Tilt)</option>
                        <option value="Play Action Heavy">Play Action Heavy (+4% Run Tilt)</option>
                        <option value="Quick West Coast">Quick West Coast (+4% Pass Tilt)</option>
                        <option value="Air Raid">Air Raid (+8% Pass Tilt)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Cadence / Tempo</label>
                    <select
                      value={tempo}
                      onChange={e => setTempo(e.target.value as TempoStrategy)}
                      className={selectClass}
                    >
                      <option value="Balanced">Balanced — Standard Cadence</option>
                      <option value="Up-Tempo (Hurry-Up)">Up-Tempo (Hurry-Up)</option>
                      <option value="Turbo (No-Huddle / Tempo Trap)">Turbo (No-Huddle)</option>
                      <option value="Chew Clock (Ground Control)">Chew Clock — Ball Control</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Defensive Setup */}
              <div className="draft-panel overflow-hidden">
                <div className="draft-band px-4 py-2.5 font-heading text-xs font-bold uppercase tracking-wider text-[#C81E35] flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  <span>Defensive System</span>
                </div>
                <div className="p-5 space-y-4">
                  <PlayDiagramSvg
                    playName={selectedDefPb.signaturePlays[0]}
                    side="defense"
                    personnelLabel={defensivePrimaryCoverage}
                    team={selectedTeam}
                    compact
                  />

                  <div className="space-y-1.5">
                    <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Defensive Playbook (4 Schemes)</label>
                    <select
                      value={defensivePlaybookId}
                      onChange={e => setDefensivePlaybookId(e.target.value)}
                      className={selectClass}
                    >
                      {MADDEN_DEFENSIVE_PLAYBOOKS.map(pb => (
                        <option key={pb.id} value={pb.id}>{pb.playbookName} — {pb.coordinatorTree}</option>
                      ))}
                    </select>
                  </div>

                  {/* Detailed Defensive Playbook Breakdown Card */}
                  <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] p-3.5 space-y-2 text-xs">
                    <div className="font-heading text-xs font-bold uppercase text-[#14171A]">
                      {selectedDefPb.playbookName}
                    </div>
                    <p className="text-[11px] text-[#4E565E] leading-relaxed">{selectedDefPb.description}</p>
                    {selectedDefPb.idealRosterFit && (
                      <div className="font-tech text-[10px] text-[#14171A]">
                        <strong className="text-[#15803D] uppercase">Best Roster Fit:</strong> {selectedDefPb.idealRosterFit}
                      </div>
                    )}
                    {selectedDefPb.builtInVulnerability && (
                      <div className="font-tech text-[10px] text-[#4E565E]">
                        <strong className="text-[#C81E35] uppercase">Built-In Risk:</strong> {selectedDefPb.builtInVulnerability}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {selectedDefPb.signaturePlays.slice(0, 4).map((sp, i) => (
                        <span key={i} className="font-tech text-[9px] font-bold bg-[#FAFBF9] border border-[#C8D0C5] text-[#14171A] px-1.5 py-0.5 rounded-[2px]">
                          {sp}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Primary Coverage Shell</label>
                    <select
                      value={defensivePrimaryCoverage}
                      onChange={e => setDefensivePrimaryCoverage(e.target.value as Gameplan['defensivePrimaryCoverage'])}
                      className={selectClass}
                    >
                      <option value="Cover 3 Sky">Cover 3 Sky (8-Man Box / 3-Deep Zone)</option>
                      <option value="Cover 2 Zone">Cover 2 Zone (5 Underneath / 2-Deep)</option>
                      <option value="Cover 4 Quarters">Cover 4 Quarters (Anti-Deep 2-High)</option>
                      <option value="Cover 1 Man">Cover 1 Man (Press Man + 1 Deep)</option>
                      <option value="Cover 0 All-Out">Cover 0 All-Out (Zero Deep Help)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Blitz Frequency</label>
                    <select
                      value={defensiveBlitzRate}
                      onChange={e => setDefensiveBlitzRate(e.target.value as Gameplan['defensiveBlitzRate'])}
                      className={selectClass}
                    >
                      <option value="Conservative (15%)">Conservative (15% — 4-Man Rush, 7 in Coverage)</option>
                      <option value="Balanced (30%)">Balanced (30% — Standard Mix)</option>
                      <option value="Aggressive (45%)">Aggressive (45% — Heavy Pressure)</option>
                      <option value="House Blitz (60%)">House Blitz (60% — High-Risk All-Out)</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 draft-subpanel p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stopTheRunPriority}
                      onChange={e => setStopTheRunPriority(e.target.checked)}
                      className="accent-[#14171A] w-4 h-4"
                    />
                    <div className="text-xs">
                      <div className="font-heading font-bold uppercase text-[#14171A]">Early-Down Run Box Priority</div>
                      <div className="font-tech text-[10px] text-[#4E565E]">Commit extra box discipline on 1st &amp; 2nd down against physical run games.</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Baseline Position Auto-Sub Rotation Philosophy */}
            {(() => {
              const depthMap = evaluateUnitDepthQuality(selectedTeam);
              const units: { key: keyof PositionSubRotation; label: string }[] = [
                { key: 'dl', label: 'D-Line (EDGE/DT)' },
                { key: 'rb', label: 'Running Backs' },
                { key: 'wr', label: 'Wide Receivers' },
                { key: 'te', label: 'Tight Ends' },
                { key: 'lb', label: 'Linebackers' },
                { key: 'db', label: 'Defensive Backs' },
              ];
              return (
                <div className="draft-panel overflow-hidden">
                  <div className="draft-band px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#15803D]">
                      Position Auto-Sub Rotation Philosophy (Can Also Adjust Weekly)
                    </span>
                    <span className="font-tech text-[10px] text-[#4E565E]">
                      Rotate deep benches (like DL/RB) heavily to keep stars fresh in Q4 &amp; get backups real stats
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {units.map(u => {
                      const d = depthMap[u.key];
                      return (
                        <div key={u.key} className="draft-subpanel p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading text-xs font-bold uppercase text-[#14171A]">{u.label}</span>
                            {difficulty === 'Easy' && (
                              <span className="font-tech text-[9px] font-bold text-[#1D4ED8]">SUBS {d.backupAvgOvr}</span>
                            )}
                          </div>
                          <select
                            value={subRotation[u.key]}
                            onChange={e =>
                              setSubRotation(prev => ({ ...prev, [u.key]: e.target.value as SubRotationLevel }))
                            }
                            className={selectClass}
                          >
                            <option value="Workhorse">Workhorse (Keep Stars In)</option>
                            <option value="Balanced">Balanced (NFL Standard)</option>
                            <option value="Heavy Rotation">Heavy Rotation (Keep Fresh)</option>
                            <option value="Wave / Committee">Wave / Committee (50/50)</option>
                          </select>
                          <div className="font-tech text-[9px] text-[#4E565E] truncate">
                            Subs: {d.backupsSummary}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-between pt-4 border-t-[1.5px] border-[#1C2127]">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading font-bold text-xs uppercase px-4 py-2.5 rounded-[2px] border border-[#1C2127] flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back: Review Roster</span>
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="bg-[#14171A] hover:bg-[#15803D] text-[#FAFBF9] font-display text-lg font-bold tracking-wider px-7 py-3 rounded-[2px] shadow-[3px_3px_0_rgba(21,128,61,0.4)] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
                <span>LAUNCH SEASON WITH {selectedTeam.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

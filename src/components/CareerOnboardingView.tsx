import React, { useMemo, useState } from 'react';
import { Team } from '../types/team';
import { CoachArchetype, GameDifficulty } from '../types/coach';
import { formatHeight } from '../types/player';
import { Gameplan } from '../types/gameplan';
import { FormationAlignment, PersonnelPackage, TempoStrategy } from '../types/strategy';
import { MADDEN_OFFENSIVE_PLAYBOOKS, MADDEN_DEFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';
import { auditRosterStrengthsAndWeaknesses, getSkillPlayers, getOffensiveLinemen, getFrontSeven, getSecondary } from '../engine/matchupEngine';
import { evaluateSchemeCoherence } from '../engine/schemeMatrix';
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
  DollarSign,
  Lock,
} from 'lucide-react';

export interface InitialSchemeChoice {
  offensivePlaybookId: string;
  defensivePlaybookId: string;
  personnelPackage: PersonnelPackage;
  formationAlignment: FormationAlignment;
  tempo: TempoStrategy;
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
  const [offensiveStyle, setOffensiveStyle] = useState<Gameplan['offensiveStyle']>('Balanced');
  const [defensivePrimaryCoverage, setDefensivePrimaryCoverage] = useState<Gameplan['defensivePrimaryCoverage']>('Cover 3 Sky');
  const [defensiveBlitzRate, setDefensiveBlitzRate] = useState<Gameplan['defensiveBlitzRate']>('Balanced (30%)');
  const [stopTheRunPriority, setStopTheRunPriority] = useState<boolean>(true);

  const selectedTeam = teams.find(t => t.id === selectedTeamId) || teams[0];
  const filteredTeams = teams.filter(t => confFilter === 'ALL' || t.conference === confFilter);

  const rosterAudit = useMemo(() => auditRosterStrengthsAndWeaknesses(selectedTeam), [selectedTeam]);

  // Live scheme coherence preview in Step 4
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
      icon: <Tv className="w-5 h-5 text-blue-400" />,
      desc: 'Master of tape study and opponent tendency breakdowns.',
      perk: 'Starts with Tier 2 Situational Scouting unlocked immediately.',
    },
    {
      type: 'Offensive Architect',
      icon: <Zap className="w-5 h-5 text-amber-400" />,
      desc: 'Creative playcaller and weekly gameplan designer.',
      perk: 'Starts with 2 Weekly Counter Install slots unlocked.',
    },
    {
      type: 'Defensive Mastermind',
      icon: <Shield className="w-5 h-5 text-emerald-400" />,
      desc: 'Defensive tactician focused on neutralizing opponent stars.',
      perk: 'Starts with Tier 2 Tactics & sharper coverage adjustments.',
    },
    {
      type: 'Player Developer',
      icon: <Users className="w-5 h-5 text-sky-400" />,
      desc: 'Front-office builder focused on drafting and roster construction.',
      perk: 'Starts with enhanced draft scouting & GM negotiation perks.',
    },
  ];

  const getFranchiseTier = (ovr: number) => {
    if (ovr >= 90) return { label: 'Title Contender', color: 'text-amber-300 bg-amber-500/15 border-amber-500/30' };
    if (ovr >= 85) return { label: 'Playoff Hunter', color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' };
    if (ovr >= 80) return { label: 'Rising Roster', color: 'text-blue-300 bg-blue-500/15 border-blue-500/30' };
    return { label: 'Rebuild Challenge', color: 'text-rose-300 bg-rose-500/15 border-rose-500/30' };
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

  const handleFinish = () => {
    if (!coachName.trim()) return;
    onCompleteOnboarding(coachName.trim(), selectedTeamId, archetype, difficulty, {
      offensivePlaybookId,
      defensivePlaybookId,
      personnelPackage,
      formationAlignment,
      tempo,
      offensiveStyle,
      defensivePrimaryCoverage,
      defensiveBlitzRate,
      stopTheRunPriority,
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Onboarding Banner */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-4 shadow-xl">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center font-black text-lg text-white shadow">
              GS
            </div>
            <div>
              <h1 className="text-lg font-black tracking-wide text-white">GRIDIRON STRATEGIST</h1>
              <p className="text-xs text-slate-400">NFL Head Coach & GM Franchise Setup</p>
            </div>
          </div>

          {/* 4-Step Progress Indicator */}
          <div className="flex items-center gap-2 overflow-x-auto">
            {stepMeta.map(s => {
              const active = step === s.num;
              const done = step > s.num;
              return (
                <button
                  key={s.num}
                  onClick={() => s.num <= step && setStep(s.num as 1 | 2 | 3 | 4)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 border-blue-400 text-white shadow'
                      : done
                        ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300 cursor-pointer'
                        : 'bg-slate-800/60 border-slate-700 text-slate-500'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-black/30 flex items-center justify-center text-[10px]">
                    {done ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <span>{s.title}</span>
                </button>
              );
            })}
          </div>

          {showCancel && onCancel && (
            <button
              onClick={onCancel}
              className="text-xs font-bold text-slate-400 hover:text-white px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 cursor-pointer"
            >
              Return to Current Career
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6">

        {/* STEP 1: SELECT FRANCHISE */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-blue-400">Step 1 of 4</span>
                <h2 className="text-2xl md:text-3xl font-black text-white mt-0.5">Choose Your NFL Franchise</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Take over a Super Bowl contender or rebuild an underdog around your own roster philosophy.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(['ALL', 'AFC', 'NFC'] as const).map(c => (
                  <button
                    key={c}
                    onClick={() => setConfFilter(c)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      confFilter === c
                        ? 'bg-blue-600 text-white shadow'
                        : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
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
                    key={team.id}
                    onClick={() => setSelectedTeamId(team.id)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'bg-blue-950/50 border-blue-400 ring-2 ring-blue-500/40 shadow-xl scale-[1.01]'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0 border border-white/15"
                          style={{ backgroundColor: team.colors.primary }}
                        >
                          {team.abbreviation}
                        </div>
                        <div className="truncate">
                          <div className="font-extrabold text-sm text-white truncate">{team.name}</div>
                          <div className="text-[10px] text-slate-400">{team.conference} {team.division}</div>
                        </div>
                      </div>
                      <span className="text-xs font-black text-amber-400 shrink-0">{team.overallRating} OVR</span>
                    </div>

                    <div className="flex items-center justify-between text-[10px]">
                      <span className={`px-2 py-0.5 rounded font-bold border ${tier.color}`}>{tier.label}</span>
                      <span className="text-emerald-400 font-bold flex items-center gap-0.5">
                        <DollarSign className="w-3 h-3" />{team.capInfo.availableCap.toFixed(1)}M Cap
                      </span>
                    </div>

                    <div className="text-[10px] text-slate-400 truncate border-t border-slate-800 pt-2">
                      Stars: <span className="text-slate-200 font-semibold">{topStars}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                onClick={() => setStep(2)}
                className="bg-blue-600 hover:bg-blue-500 text-white font-black text-sm px-6 py-3 rounded-xl transition-all shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <span>Next: Create Coach for {selectedTeam.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CREATE YOUR HEAD COACH */}
        {step === 2 && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-blue-400">Step 2 of 4</span>
              <h2 className="text-2xl md:text-3xl font-black text-white mt-0.5">Create Your Head Coach</h2>
              <p className="text-xs text-slate-400 mt-1">
                Your coaching background shapes your starting scouting depth, weekly counter slots, and player development strengths.
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-slate-300 uppercase tracking-wider block">
                  Head Coach Name
                </label>
                <input
                  type="text"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  placeholder="Enter your name (e.g. Coach Scott)"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-extrabold text-slate-300 uppercase tracking-wider block">
                  Coaching Background & Archetype
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {archetypes.map(arch => {
                    const isSelected = archetype === arch.type;
                    return (
                      <div
                        key={arch.type}
                        onClick={() => setArchetype(arch.type)}
                        className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-blue-950/60 border-blue-500 text-white shadow-lg ring-1 ring-blue-500/50'
                            : 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2 font-black text-sm text-white">
                            {arch.icon}
                            <span>{arch.type}</span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-blue-400" />}
                        </div>
                        <div className="text-xs text-slate-400">{arch.desc}</div>
                        <div className="text-[11px] font-semibold text-emerald-400 mt-2 bg-slate-900/70 p-2 rounded-lg border border-slate-800">
                          {arch.perk}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Game Difficulty Setting */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="text-xs font-extrabold text-slate-300 uppercase tracking-wider block">
                  Coaching Difficulty & AI Intelligence
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {([
                    {
                      level: 'Easy' as GameDifficulty,
                      badge: 'Coach Assist ON',
                      color: 'emerald',
                      desc: 'Shows live Scheme Coherence & Conflict alerts plus 1-click threat mitigations. AI runs basic, static gameplans.',
                    },
                    {
                      level: 'Medium' as GameDifficulty,
                      badge: 'No Conflict Hints',
                      color: 'amber',
                      desc: 'Hides Scheme Coherence & Conflict warnings. AI optimizes personnel, philosophy, and coverage for its own roster.',
                    },
                    {
                      level: 'Hard' as GameDifficulty,
                      badge: 'Mastermind AI',
                      color: 'rose',
                      desc: 'No conflict hints or auto-counters. AI optimizes for its roster AND actively hunts your weakest links with elite execution.',
                    },
                  ]).map(d => {
                    const isSelected = difficulty === d.level;
                    return (
                      <button
                        type="button"
                        key={d.level}
                        onClick={() => setDifficulty(d.level)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                          isSelected
                            ? d.level === 'Easy'
                              ? 'bg-emerald-950/50 border-emerald-400 ring-1 ring-emerald-500/40'
                              : d.level === 'Medium'
                                ? 'bg-amber-950/50 border-amber-400 ring-1 ring-amber-500/40'
                                : 'bg-rose-950/50 border-rose-400 ring-1 ring-rose-500/40'
                            : 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-sm text-white">{d.level}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-black/30 text-slate-200">
                            {d.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">{d.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                onClick={() => setStep(1)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back: Franchise</span>
              </button>
              <button
                onClick={() => coachName.trim() && setStep(3)}
                className="bg-blue-600 hover:bg-blue-500 text-white font-black text-sm px-6 py-3 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <span>Next: Review {selectedTeam.abbreviation} Roster</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: REVIEW YOUR ROSTER & STRENGTHS/WEAKNESSES */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-blue-400">Step 3 of 4</span>
                <h2 className="text-2xl md:text-3xl font-black text-white mt-0.5">
                  Evaluate Your {selectedTeam.name} Roster
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Study your players’ actual size and granular ratings before installing your offensive and defensive schemes.
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs">
                <span className="text-slate-400">Available Cap: </span>
                <strong className="text-emerald-400">${selectedTeam.capInfo.availableCap.toFixed(1)}M</strong>
              </div>
            </div>

            {/* Strengths & Weaknesses Audit */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-emerald-950/20 border border-emerald-800/50 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" />
                  <span>Top Roster Strengths (Build Around These)</span>
                </div>
                {rosterAudit.strengths.map((s, i) => (
                  <div key={i} className="bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                    <div className="text-xs font-extrabold text-white">{s.unit} — <span className="text-emerald-400">{s.summary}</span></div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{s.keyPlayers}</div>
                  </div>
                ))}
              </div>

              <div className="bg-rose-950/20 border border-rose-800/50 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Roster Vulnerabilities (Protect With Scheme)</span>
                </div>
                {rosterAudit.weaknesses.map((w, i) => (
                  <div key={i} className="bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                    <div className="text-xs font-extrabold text-white">{w.unit} — <span className="text-rose-400">{w.summary}</span></div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{w.keyPlayers}</div>
                  </div>
                ))}
                <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-800/40 rounded-xl p-2.5">
                  <strong>Scout Recommendation:</strong> {rosterAudit.recommendedPhilosophy}
                </div>
              </div>
            </div>

            {/* Starting Offense & Defense Granular Attribute Table */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-blue-400">Key Offensive Starters</h3>
                <div className="divide-y divide-slate-800 text-xs">
                  {Array.from(new Map([skill.qb, skill.rb1, skill.wr1, skill.wr2, skill.wr3, skill.te1, skill.te2, ...ol.slice(0, 3)].map(p => [p.id, p])).values()).map(p => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-block w-10 font-black text-blue-400">{p.position}</span>
                        <span className="font-bold text-white">{p.name}</span>
                        <span className="text-[10px] text-slate-400 ml-1.5">{formatHeight(p.heightInches)}, {p.weightLbs} lbs</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-300 text-right">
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

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-rose-400">Key Defensive Starters</h3>
                <div className="divide-y divide-slate-800 text-xs">
                  {Array.from(new Map([...dLine.slice(0, 3), ...lbs.slice(0, 2), sec.cb1, sec.cb2, sec.fs, sec.ss].map(p => [p.id, p])).values()).map(p => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-block w-11 font-black text-rose-400">{p.position}</span>
                        <span className="font-bold text-white">{p.name}</span>
                        <span className="text-[10px] text-slate-400 ml-1.5">{formatHeight(p.heightInches)}, {p.weightLbs} lbs</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-300 text-right">
                        {['EDGE', 'DT'].includes(p.position) && `${p.attributes.passRush} PMV • ${p.attributes.blockShedding} BSH • ${p.attributes.speed} SPD`}
                        {p.position === 'LB' && `${p.attributes.tackle} TKL • ${p.attributes.zoneCoverage} ZCV • ${p.attributes.speed} SPD`}
                        {['CB', 'FS', 'SS'].includes(p.position) && `${p.attributes.manCoverage} MCV • ${p.attributes.zoneCoverage} ZCV • ${p.attributes.speed} SPD`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                onClick={() => setStep(2)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back: Coach Profile</span>
              </button>
              <button
                onClick={() => setStep(4)}
                className="bg-blue-600 hover:bg-blue-500 text-white font-black text-sm px-6 py-3 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <span>Next: Install Playbooks & Initial Scheme</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: SET INITIAL PLAYBOOKS & COACHING STRATEGY */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-blue-400">Step 4 of 4</span>
              <h2 className="text-2xl md:text-3xl font-black text-white mt-0.5">
                Install Your Season Playbooks & Coaching System ({selectedTeam.name})
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Choose your base offensive and defensive Madden playbooks for the full season. Each week you can sharpen existing plays via Weekly Focus and install targeted wrinkles—full playbook changes happen in the Off-Season.
              </p>
            </div>

            <div className="bg-blue-950/30 border border-blue-800/50 rounded-xl p-3 text-xs text-blue-200 flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-400 shrink-0" />
              <span>
                <strong>Season Commitment:</strong> Your Base Offensive and Defensive Playbooks lock for the entire regular season once launched. Pick playbooks that match the roster you reviewed in Step 3.
              </span>
            </div>

            {/* Live Scheme Coherence Check — Visible on EASY Difficulty Only */}
            {difficulty === 'Easy' && previewSchemeDiagnostics.length > 0 && (
              <div className="space-y-2">
                {previewSchemeDiagnostics.map(diag => (
                  <div
                    key={diag.id}
                    className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                      diag.severity === 'conflict'
                        ? 'bg-rose-950/50 border-rose-500/70 text-rose-200'
                        : diag.severity === 'warning'
                          ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
                          : 'bg-emerald-950/40 border-emerald-500/60 text-emerald-200'
                    }`}
                  >
                    {diag.severity === 'synergy' ? (
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    )}
                    <div>
                      <div className="font-extrabold">{diag.title} <span className="font-mono text-[10px] opacity-80">({diag.impactSummary})</span></div>
                      <div className="opacity-90 mt-0.5">{diag.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Offensive Setup */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-blue-400 flex items-center gap-2 uppercase tracking-wider">
                  <BookOpen className="w-4 h-4" />
                  <span>Offensive System</span>
                </h3>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Offensive Madden Playbook</label>
                  <select
                    value={offensivePlaybookId}
                    onChange={e => setOffensivePlaybookId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    {MADDEN_OFFENSIVE_PLAYBOOKS.map(pb => (
                      <option key={pb.id} value={pb.id}>{pb.playbookName} — {pb.coordinatorTree}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Base Personnel Package</label>
                  <select
                    value={personnelPackage}
                    onChange={e => setPersonnelPackage(e.target.value as PersonnelPackage)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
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
                    <label className="text-xs font-bold text-slate-300 block">Formation Alignment</label>
                    <select
                      value={formationAlignment}
                      onChange={e => setFormationAlignment(e.target.value as FormationAlignment)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                    >
                      <option value="Balanced">Balanced Splits</option>
                      <option value="Condensed / Heavy Box">Condensed / Heavy Box</option>
                      <option value="Spread / Empty">Spread / Empty</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">Offensive Philosophy</label>
                    <select
                      value={offensiveStyle}
                      onChange={e => setOffensiveStyle(e.target.value as Gameplan['offensiveStyle'])}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                    >
                      <option value="Balanced">Balanced</option>
                      <option value="Power Ground">Power Ground</option>
                      <option value="Play Action Heavy">Play Action Heavy</option>
                      <option value="Quick West Coast">Quick West Coast</option>
                      <option value="Air Raid">Air Raid</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Cadence / Tempo</label>
                  <select
                    value={tempo}
                    onChange={e => setTempo(e.target.value as TempoStrategy)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="Balanced">Balanced — Standard Cadence</option>
                    <option value="Up-Tempo (Hurry-Up)">Up-Tempo (Hurry-Up)</option>
                    <option value="Turbo (No-Huddle / Tempo Trap)">Turbo (No-Huddle)</option>
                    <option value="Chew Clock (Ground Control)">Chew Clock — Ball Control</option>
                  </select>
                </div>
              </div>

              {/* Defensive Setup */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black text-rose-400 flex items-center gap-2 uppercase tracking-wider">
                  <Shield className="w-4 h-4" />
                  <span>Defensive System</span>
                </h3>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Defensive Madden Playbook</label>
                  <select
                    value={defensivePlaybookId}
                    onChange={e => setDefensivePlaybookId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    {MADDEN_DEFENSIVE_PLAYBOOKS.map(pb => (
                      <option key={pb.id} value={pb.id}>{pb.playbookName}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Primary Coverage Shell</label>
                  <select
                    value={defensivePrimaryCoverage}
                    onChange={e => setDefensivePrimaryCoverage(e.target.value as Gameplan['defensivePrimaryCoverage'])}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="Cover 3 Sky">Cover 3 Sky (8-Man Box / 3-Deep Zone)</option>
                    <option value="Cover 2 Zone">Cover 2 Zone (5 Underneath / 2-Deep)</option>
                    <option value="Cover 4 Quarters">Cover 4 Quarters (Anti-Deep 2-High)</option>
                    <option value="Cover 1 Man">Cover 1 Man (Press Man + 1 Deep)</option>
                    <option value="Cover 0 All-Out">Cover 0 All-Out (Zero Deep Help)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Blitz Frequency</label>
                  <select
                    value={defensiveBlitzRate}
                    onChange={e => setDefensiveBlitzRate(e.target.value as Gameplan['defensiveBlitzRate'])}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="Conservative (15%)">Conservative (15% — 4-Man Rush, 7 in Coverage)</option>
                    <option value="Balanced (30%)">Balanced (30% — Standard Mix)</option>
                    <option value="Aggressive (45%)">Aggressive (45% — Heavy Pressure)</option>
                    <option value="House Blitz (60%)">House Blitz (60% — High-Risk All-Out)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2.5 bg-slate-800/70 border border-slate-700 rounded-xl p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stopTheRunPriority}
                    onChange={e => setStopTheRunPriority(e.target.checked)}
                    className="accent-blue-500 w-4 h-4"
                  />
                  <div className="text-xs">
                    <div className="font-bold text-white">Early-Down Run Box Priority</div>
                    <div className="text-[11px] text-slate-400">Commit extra box discipline on 1st & 2nd down against physical run games.</div>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <button
                onClick={() => setStep(3)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back: Review Roster</span>
              </button>
              <button
                onClick={handleFinish}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm px-7 py-3.5 rounded-xl shadow-xl flex items-center gap-2 hover:scale-[1.02] transition-all cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
                <span>Launch Season with {selectedTeam.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

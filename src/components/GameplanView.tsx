import React, { useMemo } from 'react';
import { Gameplan, SkillPlayerTouchTarget, WeeklyInstallPlay } from '../types/gameplan';
import { Team } from '../types/team';
import { CoachProfile } from '../types/coach';
import { formatHeight } from '../types/player';
import { INSTALL_CATALOG } from '../data/playbookData';
import {
  MADDEN_OFFENSIVE_PLAYBOOKS,
  MADDEN_DEFENSIVE_PLAYBOOKS,
  DEFAULT_SUB_STRATEGY_RULES
} from '../data/maddenPlaybooks';
import { FormationAlignment, PersonnelPackage, TempoStrategy } from '../types/strategy';
import {
  OpponentThreat,
  analyzeOpponentThreats,
  getEligibleReceiverRoles,
  getSkillPlayers,
  previewGameplanMatchups,
} from '../engine/matchupEngine';
import { evaluateSchemeCoherence } from '../engine/schemeMatrix';
import {
  Sliders,
  Plus,
  Trash2,
  Zap,
  Target,
  Play,
  PieChart,
  TrendingUp,
  BookOpen,
  FastForward,
  Layers,
  Sparkles,
  Scale,
  Shield,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Lock,
  Crosshair,
} from 'lucide-react';

interface GameplanViewProps {
  gameplan: Gameplan;
  userTeam: Team;
  opponentTeam: Team;
  coach: CoachProfile;
  onUpdateGameplan: (updated: Gameplan) => void;
  onProceedToGameDay: () => void;
  onOpenSkillTree: () => void;
}

export const GameplanView: React.FC<GameplanViewProps> = ({
  gameplan,
  userTeam,
  opponentTeam,
  coach,
  onUpdateGameplan,
  onProceedToGameDay,
  onOpenSkillTree,
}) => {
  const getMaxSlots = () => {
    if (coach.skills['prep_t5']) return 5;
    if (coach.skills['prep_t4']) return 4;
    if (coach.skills['prep_t3']) return 3;
    if (coach.skills['prep_t2']) return 2;
    return 1;
  };

  const maxSlots = getMaxSlots();
  const skill = getSkillPlayers(userTeam);
  const { rb1, rb2, wr1, wr2, te1, te2 } = skill;

  const eligibleRoles = useMemo(
    () => getEligibleReceiverRoles(gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)'),
    [gameplan.personnelPackage]
  );

  const getTouch = (playerId: string) =>
    gameplan.skillTouches?.find(t => t.playerId === playerId);

  const rb1Carries = getTouch(rb1.id)?.targetCarries ?? 18;
  const rb2Carries = getTouch(rb2.id)?.targetCarries ?? 7;
  const wr1Share = getTouch(wr1.id)?.targetSharePercent ?? 30;
  const wr2Share = getTouch(wr2.id)?.targetSharePercent ?? 20;
  const te1Share = getTouch(te1.id)?.targetSharePercent ?? 18;
  const te2Share = getTouch(te2.id)?.targetSharePercent ?? 10;
  const redzoneTargetId = gameplan.skillTouches?.find(t => t.redzonePriority)?.playerId || wr1.id;

  const updateTouchTargets = (patch: {
    rb1Carries?: number;
    rb2Carries?: number;
    wr1Share?: number;
    wr2Share?: number;
    te1Share?: number;
    te2Share?: number;
    redzoneTargetId?: string;
  }) => {
    const nextRb1 = patch.rb1Carries ?? rb1Carries;
    const nextRb2 = patch.rb2Carries ?? rb2Carries;
    const nextWr1 = patch.wr1Share ?? wr1Share;
    const nextWr2 = patch.wr2Share ?? wr2Share;
    const nextTe1 = patch.te1Share ?? te1Share;
    const nextTe2 = patch.te2Share ?? te2Share;
    const nextRz = patch.redzoneTargetId ?? redzoneTargetId;

    const updatedTouches: SkillPlayerTouchTarget[] = [
      { playerId: rb1.id, playerName: rb1.name, position: 'RB', depthOrder: 1, overall: rb1.overall, targetCarries: nextRb1, redzonePriority: nextRz === rb1.id },
      { playerId: rb2.id, playerName: rb2.name, position: 'RB', depthOrder: 2, overall: rb2.overall, targetCarries: nextRb2, redzonePriority: nextRz === rb2.id },
      { playerId: wr1.id, playerName: wr1.name, position: 'WR', depthOrder: 1, overall: wr1.overall, targetSharePercent: nextWr1, redzonePriority: nextRz === wr1.id },
      { playerId: wr2.id, playerName: wr2.name, position: 'WR', depthOrder: 2, overall: wr2.overall, targetSharePercent: nextWr2, redzonePriority: nextRz === wr2.id },
      { playerId: te1.id, playerName: te1.name, position: 'TE', depthOrder: 1, overall: te1.overall, targetSharePercent: nextTe1, redzonePriority: nextRz === te1.id },
      { playerId: te2.id, playerName: te2.name, position: 'TE', depthOrder: 2, overall: te2.overall, targetSharePercent: nextTe2, redzonePriority: nextRz === te2.id },
    ];

    onUpdateGameplan({
      ...gameplan,
      skillTouches: updatedTouches,
      tightEnd2TargetSharePercent: nextTe2,
    });
  };

  const activeRuleIds = gameplan.activeSubStrategyRuleIds || [];

  const toggleSubRule = (ruleId: string) => {
    const isCurrentlyActive = activeRuleIds.includes(ruleId);
    const updatedIds = isCurrentlyActive
      ? activeRuleIds.filter(id => id !== ruleId)
      : [...activeRuleIds, ruleId];

    onUpdateGameplan({
      ...gameplan,
      activeSubStrategyRuleIds: updatedIds,
    });
  };

  const applyThreatMitigation = (threat: OpponentThreat) => {
    const { enableRuleId, ...gpPatch } = threat.applyPatch;
    const updatedRules =
      enableRuleId && !activeRuleIds.includes(enableRuleId)
        ? [...activeRuleIds, enableRuleId]
        : activeRuleIds;
    onUpdateGameplan({
      ...gameplan,
      ...gpPatch,
      activeSubStrategyRuleIds: updatedRules,
    });
  };

  const handleToggleInstall = (play: WeeklyInstallPlay) => {
    const isInstalled = gameplan.installedPlays.some(p => p.id === play.id);
    let updatedInstalled: WeeklyInstallPlay[];

    if (isInstalled) {
      updatedInstalled = gameplan.installedPlays.filter(p => p.id !== play.id);
    } else {
      if (gameplan.installedPlays.length >= maxSlots) {
        alert(`You have reached your maximum of ${maxSlots} install slots for this week. Unlock higher tiers in the Coach Skill Tree to install more plays!`);
        return;
      }
      updatedInstalled = [...gameplan.installedPlays, { ...play, installed: true }];
    }

    onUpdateGameplan({
      ...gameplan,
      installedPlays: updatedInstalled,
      gameplanReadinessScore: Math.min(100, 60 + updatedInstalled.length * 15),
    });
  };

  const handleStrategyChange = (key: keyof Gameplan, value: any) => {
    onUpdateGameplan({
      ...gameplan,
      [key]: value,
    });
  };

  const currentOffPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === gameplan.offensivePlaybookId) || MADDEN_OFFENSIVE_PLAYBOOKS[0];
  const currentDefPb = MADDEN_DEFENSIVE_PLAYBOOKS.find(p => p.id === gameplan.defensivePlaybookId) || MADDEN_DEFENSIVE_PLAYBOOKS[0];
  const installedCount = gameplan.installedPlays.length;

  const difficulty = coach.difficulty || 'Medium';
  const isEasy = difficulty === 'Easy';

  const selectedOffFocus = gameplan.weeklyOffensiveFocus && currentOffPb.signaturePlays.includes(gameplan.weeklyOffensiveFocus)
    ? gameplan.weeklyOffensiveFocus
    : currentOffPb.signaturePlays[0];
  const selectedDefFocus = gameplan.weeklyDefensiveFocus && currentDefPb.signaturePlays.includes(gameplan.weeklyDefensiveFocus)
    ? gameplan.weeklyDefensiveFocus
    : currentDefPb.signaturePlays[0];

  // Live Matchup Advantage Preview, Scheme Diagnostics, and Opponent Threats
  const liveMatchups = useMemo(
    () => previewGameplanMatchups(userTeam, opponentTeam, gameplan, difficulty),
    [userTeam, opponentTeam, gameplan, difficulty]
  );
  const schemeCoherence = useMemo(
    () => evaluateSchemeCoherence(gameplan, userTeam),
    [gameplan, userTeam]
  );
  const opponentThreats = useMemo(
    () => analyzeOpponentThreats(userTeam, opponentTeam, gameplan),
    [userTeam, opponentTeam, gameplan]
  );

  const favorableCount = liveMatchups.filter(m => m.edge >= 2.0).length;
  const conflictCount = schemeCoherence.diagnostics.filter(d => d.severity === 'conflict').length;

  const aiModeBadgeLabel =
    difficulty === 'Easy'
      ? 'Easy AI • Basic Static Plan'
      : difficulty === 'Hard'
        ? 'Hard AI • Roster + Weakness Hunter'
        : 'Medium AI • Roster-Optimized Plan';

  return (
    <div className="space-y-6 pb-12">

      {/* Header & Readiness Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1">
            <Sliders className="w-4 h-4" />
            <span>Weekly Tactical Command Center</span>
            <span>•</span>
            <span>Opponent: {opponentTeam.name}</span>
          </div>
          <h2 className="text-2xl font-black text-white">
            Custom Gameplan & Matchup Lab
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Build a coherent scheme that tilts attribute and size matchups in your favor—and neutralize the opponent’s biggest advantages before kickoff.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isEasy && conflictCount > 0 && (
            <div className="bg-rose-950/60 border border-rose-500/60 rounded-xl px-3.5 py-2 text-center">
              <div className="text-[10px] uppercase font-bold text-rose-300">Scheme Conflicts</div>
              <div className="text-xl font-black text-rose-400">{conflictCount}</div>
            </div>
          )}

          <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-2 text-center">
            <div className="text-[10px] uppercase font-bold text-slate-400">Favorable Matchups</div>
            <div className={`text-xl font-black ${favorableCount >= 4 ? 'text-emerald-400' : favorableCount >= 2 ? 'text-amber-400' : 'text-rose-400'}`}>
              {favorableCount} / {liveMatchups.length}
            </div>
          </div>

          <button
            onClick={onProceedToGameDay}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm px-5 py-3 rounded-xl transition-all shadow-lg flex items-center gap-2 hover:scale-[1.02] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>Simulate / Play Week</span>
          </button>
        </div>
      </div>

      {/* SCHEME COHERENCE & CONFLICT DIAGNOSTICS (Easy Difficulty Only) */}
      {isEasy && schemeCoherence.diagnostics.length > 0 && (
        <div className="space-y-2">
          {schemeCoherence.diagnostics.map(diag => (
            <div
              key={diag.id}
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-3 shadow ${
                diag.severity === 'conflict'
                  ? 'bg-rose-950/50 border-rose-500/70 text-rose-100'
                  : diag.severity === 'warning'
                    ? 'bg-amber-950/40 border-amber-500/60 text-amber-100'
                    : 'bg-emerald-950/40 border-emerald-500/60 text-emerald-100'
              }`}
            >
              {diag.severity === 'synergy' ? (
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${diag.severity === 'conflict' ? 'text-rose-400' : 'text-amber-400'}`} />
              )}
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black">{diag.title}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-black/30">
                    {diag.impactSummary}
                  </span>
                </div>
                <p className="text-[11px] opacity-90 mt-0.5 leading-relaxed">{diag.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* OPPONENT MATCHUP ADVANTAGES & HOW TO MINIMIZE THEM */}
      <div className="bg-slate-900 border border-rose-900/50 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Opponent Matchup Advantages & How to Minimize Them</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Where {opponentTeam.name} holds an edge over {userTeam.name}—and how to adjust your scheme to limit the damage.
            </p>
          </div>
          <span className="text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-800/60 px-3 py-1 rounded-lg">
            {opponentThreats.filter(t => !t.isMitigated).length} Active Threat(s)
          </span>
        </div>

        {opponentThreats.length === 0 ? (
          <div className="bg-emerald-950/30 border border-emerald-800/50 rounded-xl p-4 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>No major opponent matchup advantages detected under your current gameplan!</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {opponentThreats.map(threat => (
              <div
                key={threat.id}
                className={`rounded-xl p-4 border space-y-2.5 transition-all ${
                  threat.isMitigated
                    ? 'bg-emerald-950/20 border-emerald-700/50'
                    : threat.severity === 'Critical'
                      ? 'bg-rose-950/30 border-rose-500/60'
                      : 'bg-amber-950/20 border-amber-700/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{threat.side}</span>
                    <h4 className="text-sm font-black text-white">{threat.title}</h4>
                  </div>
                  <div className="text-right shrink-0">
                    {threat.isMitigated ? (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        MITIGATED ({threat.currentThreatEdge.toFixed(1)} vs {threat.rawThreatEdge.toFixed(1)} raw)
                      </span>
                    ) : (
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                        threat.severity === 'Critical'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}>
                        OPP EDGE +{threat.currentThreatEdge.toFixed(1)} ({threat.severity})
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-[11px] bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="text-rose-300"><strong className="text-slate-500 mr-1">THEIR EDGE:</strong>{threat.oppWeaponLabel}</div>
                  <div className="text-slate-300"><strong className="text-slate-500 mr-1">OUR SPOT:</strong>{threat.ourVulnerabilityLabel}</div>
                </div>

                <div className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-amber-300">How to Minimize:</strong> {threat.mitigationAdvice}
                </div>

                {!threat.isMitigated && (
                  isEasy ? (
                    <div className="pt-1">
                      <button
                        onClick={() => applyThreatMitigation(threat)}
                        className="text-xs font-black bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-1.5 rounded-lg transition-all shadow cursor-pointer flex items-center gap-1.5"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Apply Counter: {threat.applyLabel}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 italic pt-0.5">
                      Adjust your scheme, alignment, or coverage below to counter this threat manually.
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* LIVE MATCHUP ADVANTAGE PREVIEW */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              <span>Live Projected Matchup Board ({userTeam.abbreviation} vs. {opponentTeam.abbreviation})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Reflects both teams' actual ratings, size physics, personnel eligibility, and coverage-vs-offense counters.
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-300 bg-slate-800 border border-slate-700 px-3 py-1 rounded-lg">
            {aiModeBadgeLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {liveMatchups.map(m => {
            const badgeColor =
              m.edge >= 6.5 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' :
              m.edge >= 2.0 ? 'bg-teal-500/20 text-teal-300 border-teal-500/40' :
              m.edge > -2.0 ? 'bg-slate-700/70 text-slate-300 border-slate-600' :
              m.edge > -6.5 ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' :
              'bg-rose-500/20 text-rose-300 border-rose-500/40';

            return (
              <div key={m.id} className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">{m.title}</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded border whitespace-nowrap ${badgeColor}`}>
                    {m.edge >= 0 ? '+' : ''}{m.edge.toFixed(1)} • {m.verdict}
                  </span>
                </div>
                <div className="text-[11px] space-y-1 bg-slate-900/70 p-2 rounded-lg border border-slate-800">
                  <div className="text-emerald-300 truncate">
                    <span className="text-slate-500 font-bold mr-1">US:</span>{m.offLabel}
                  </div>
                  <div className="text-rose-300 truncate">
                    <span className="text-slate-500 font-bold mr-1">OPP:</span>{m.defLabel}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400">{m.detail}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: SEASON-LOCKED BASE PLAYBOOKS & WEEKLY PLAYBOOK FOCUS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-400" />
              <span>Season Base Playbooks & Weekly Playbook Focus</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Your base playbooks are locked for the season (install a new base system during the Off-Season Hub). Each week, drill one existing play on each side of the ball to sharpen its execution, and layer new wrinkles in Weekly Specialty Installs below.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-950/50 border border-amber-600/50 px-2.5 py-1 rounded-lg shrink-0">
            <Lock className="w-3 h-3" />
            <span>Locked For Season • Change In Off-Season</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Locked Offensive Base Playbook + Weekly Focus */}
          <div className="bg-slate-800/70 border border-slate-700/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Base Offensive Playbook</span>
              </span>
              <span className="text-xs font-black text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800">
                {currentOffPb.coordinatorTree}
              </span>
            </div>

            <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-white">{currentOffPb.playbookName}</span>
                <span className="text-[10px] font-bold text-slate-400">{currentOffPb.primaryPersonnel}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mt-1.5">
                {currentOffPb.description}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {currentOffPb.keyFormations.map(f => (
                  <span key={f} className="text-[10px] font-semibold text-slate-300 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-blue-950/30 border border-blue-500/40 rounded-xl p-3 space-y-1.5">
              <label className="text-xs font-extrabold text-blue-300 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-blue-400" />
                <span>Weekly Offensive Playbook Focus (Drill Existing Play):</span>
              </label>
              <select
                value={selectedOffFocus}
                onChange={(e) => handleStrategyChange('weeklyOffensiveFocus', e.target.value)}
                className="w-full bg-slate-900 border border-blue-700/60 rounded-lg px-3 py-2 text-xs text-white font-extrabold focus:outline-none focus:border-blue-400"
              >
                {currentOffPb.signaturePlays.map(playName => (
                  <option key={playName} value={playName}>{playName}</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 leading-tight">
                Devoting practice reps to this signature concept boosts its situational execution (+2.2 to +3.8) against {opponentTeam.abbreviation}.
              </p>
            </div>
          </div>

          {/* Locked Defensive Base Playbook + Weekly Focus */}
          <div className="bg-slate-800/70 border border-slate-700/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Base Defensive Playbook</span>
              </span>
              <span className="text-xs font-black text-sky-400 bg-sky-950/60 px-2 py-0.5 rounded border border-sky-800">
                {currentDefPb.coordinatorTree}
              </span>
            </div>

            <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-white">{currentDefPb.playbookName}</span>
                <span className="text-[10px] font-bold text-slate-400">{currentDefPb.primaryPersonnel}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mt-1.5">
                {currentDefPb.description}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {currentDefPb.keyFormations.map(f => (
                  <span key={f} className="text-[10px] font-semibold text-slate-300 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-sky-950/30 border border-sky-500/40 rounded-xl p-3 space-y-1.5">
              <label className="text-xs font-extrabold text-sky-300 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                <span>Weekly Defensive Playbook Focus (Drill Existing Call):</span>
              </label>
              <select
                value={selectedDefFocus}
                onChange={(e) => handleStrategyChange('weeklyDefensiveFocus', e.target.value)}
                className="w-full bg-slate-900 border border-sky-700/60 rounded-lg px-3 py-2 text-xs text-white font-extrabold focus:outline-none focus:border-sky-400"
              >
                {currentDefPb.signaturePlays.map(playName => (
                  <option key={playName} value={playName}>{playName}</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 leading-tight">
                Repping this base defensive call sharpens pass-rush timing or coverage anticipation (+2.2 to +3.4) in key situations.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: PERSONNEL, ALIGNMENT, TEMPO & DEFENSIVE SHELL */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <FastForward className="w-4 h-4 text-amber-400" />
            <span>Personnel, Alignment, Tempo & Defensive Shell</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {isEasy
              ? 'Your choices interact directly: conflicting combinations (such as heavy blitzes inside zone shells or Air Raid out of 13 Personnel) carry steep execution penalties.'
              : 'Configure your weekly personnel, spacing, tempo, offensive philosophy, and defensive coverage shell.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Offensive Personnel:</span>
            </label>
            <select
              value={gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)'}
              onChange={(e) => handleStrategyChange('personnelPackage', e.target.value as PersonnelPackage)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="11 Personnel (1 TE, 1 RB, 3 WR)">11 Personnel (1 TE, 1 RB, 3 WR)</option>
              <option value="12 Personnel (2 TE, 1 RB, 2 WR)">12 Personnel (2 TE, 1 RB, 2 WR)</option>
              <option value="21 Personnel (1 TE, 2 RB, 2 WR)">21 Personnel (1 TE, 2 RB, 2 WR)</option>
              <option value="13 Personnel (3 TE, 1 RB, 1 WR)">13 Personnel (3 TE, 1 RB, 1 WR)</option>
              <option value="22 Personnel (2 TE, 2 RB, 1 WR)">22 Personnel (2 TE, 2 RB, 1 WR)</option>
              <option value="10 Personnel (0 TE, 1 RB, 4 WR)">10 Personnel (0 TE, 1 RB, 4 WR)</option>
            </select>
            <p className="text-[11px] text-slate-400 leading-tight">
              Determines exactly which skill players are on the field—and what defensive package (Base/Nickel/Dime) responds.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              <span>Formation Alignment:</span>
            </label>
            <select
              value={gameplan.formationAlignment || 'Balanced'}
              onChange={(e) => handleStrategyChange('formationAlignment', e.target.value as FormationAlignment)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Balanced">Balanced Splits</option>
              <option value="Condensed / Heavy Box">Condensed / Heavy Box (Extra Blocking)</option>
              <option value="Spread / Empty">Spread / Empty (5-Man Pro, Wide Space)</option>
            </select>
            <p className="text-[11px] text-slate-400 leading-tight">
              Condensed adds TE chip help & run leverage; Spread removes pass-pro chips to widen throwing windows.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <FastForward className="w-3.5 h-3.5 text-amber-400" />
              <span>Offensive Tempo:</span>
            </label>
            <select
              value={gameplan.tempo || 'Balanced'}
              onChange={(e) => handleStrategyChange('tempo', e.target.value as TempoStrategy)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Balanced">Balanced — Standard Cadence</option>
              <option value="Up-Tempo (Hurry-Up)">Up-Tempo (Hurry-Up) — Fast Cadence</option>
              <option value="Turbo (No-Huddle / Tempo Trap)">Turbo (No-Huddle) — Locks Defensive Subs</option>
              <option value="Chew Clock (Ground Control)">Chew Clock — Ball Control</option>
            </select>
            <p className="text-[11px] text-slate-400 leading-tight">
              No-huddle locks the defense in its previous personnel shell; Chew Clock drains clock and protects a lead.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 block">Offensive Philosophy:</label>
            <select
              value={gameplan.offensiveStyle}
              onChange={(e) => handleStrategyChange('offensiveStyle', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Balanced">Balanced Attack</option>
              <option value="Power Ground">{isEasy ? 'Power Ground (Beats 2-High)' : 'Power Ground'}</option>
              <option value="Play Action Heavy">{isEasy ? 'Play Action Heavy (Beats Cover 2)' : 'Play Action Heavy'}</option>
              <option value="Quick West Coast">{isEasy ? 'Quick West Coast (Beats Blitzes)' : 'Quick West Coast'}</option>
              <option value="Air Raid">{isEasy ? 'Air Raid (Beats Cover 3/Man)' : 'Air Raid'}</option>
            </select>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span>Primary Coverage:</span>
            </label>
            <select
              value={gameplan.defensivePrimaryCoverage}
              onChange={(e) => handleStrategyChange('defensivePrimaryCoverage', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Cover 3 Sky">{isEasy ? 'Cover 3 Sky (8-Man Box / 3-Deep)' : 'Cover 3 Sky'}</option>
              <option value="Cover 2 Zone">{isEasy ? 'Cover 2 Zone (Kills Quick Game)' : 'Cover 2 Zone'}</option>
              <option value="Cover 4 Quarters">{isEasy ? 'Cover 4 Quarters (Stops Deep Shots)' : 'Cover 4 Quarters'}</option>
              <option value="Cover 1 Man">{isEasy ? 'Cover 1 Man (Tight Man + Box)' : 'Cover 1 Man'}</option>
              <option value="Cover 0 All-Out">{isEasy ? 'Cover 0 All-Out (Zero Deep Help)' : 'Cover 0 All-Out'}</option>
            </select>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 block">Defensive Blitz Rate:</label>
            <select
              value={gameplan.defensiveBlitzRate}
              onChange={(e) => handleStrategyChange('defensiveBlitzRate', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Conservative (15%)">{isEasy ? 'Conservative (15% — 7 Drop)' : 'Conservative (15%)'}</option>
              <option value="Balanced (30%)">Balanced (30%)</option>
              <option value="Aggressive (45%)">Aggressive (45%)</option>
              <option value="House Blitz (60%)">{isEasy ? 'House Blitz (60% — Man Only!)' : 'House Blitz (60%)'}</option>
            </select>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 flex flex-col justify-center">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gameplan.stopTheRunPriority}
                onChange={(e) => handleStrategyChange('stopTheRunPriority', e.target.checked)}
                className="accent-blue-500 w-4 h-4"
              />
              <div className="text-xs">
                <div className="font-bold text-white">Stop-the-Run Box Focus</div>
                <div className="text-[10px] text-slate-400">Adds +3.2 run-fit leverage on early downs.</div>
              </div>
            </label>
          </div>
        </div>

        {/* Sub-Strategy Matchup Rules */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Tactical Matchup & Sub-Package Rules:</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DEFAULT_SUB_STRATEGY_RULES.map(rule => {
              const isActive = activeRuleIds.includes(rule.id);
              return (
                <div
                  key={rule.id}
                  onClick={() => toggleSubRule(rule.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    isActive
                      ? 'bg-amber-950/40 border-amber-500 text-white shadow-md'
                      : 'bg-slate-800/50 border-slate-700/60 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1 gap-2">
                    <span className="font-extrabold text-sm text-white">{rule.name}</span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded shrink-0 ${
                      isActive ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-400'
                    }`}>
                      {isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    <span className="text-slate-400">Trigger:</span> {rule.triggerCondition}
                  </div>
                  <div className="text-xs text-amber-300 font-semibold mt-1">
                    {rule.tacticalAction}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 3: SKILL POSITION TOUCH TARGETS MATRIX */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-5">
        <div>
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-400" />
            <span>Skill Position Target Touches Calibration</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Only players eligible in your selected personnel package can receive targets. Force-feeding any single player (&gt;36% share) makes your passing attack predictable.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              <span>Backfield Carry Distribution</span>
            </h4>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <div>
                  <span className="font-bold text-white">RB1: {rb1.name}</span>
                  <span className="text-[10px] text-slate-400 ml-1.5">
                    {formatHeight(rb1.heightInches)}, {rb1.weightLbs} lbs • {rb1.attributes.speed} SPD / {rb1.attributes.breakTackle} BTK
                  </span>
                </div>
                <span className="text-amber-400 font-extrabold shrink-0">{rb1Carries} Carries</span>
              </div>
              <input
                type="range"
                min="8"
                max="30"
                value={rb1Carries}
                onChange={(e) => updateTouchTargets({ rb1Carries: Number(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-700/50">
              <div className="flex items-center justify-between text-xs gap-2">
                <div>
                  <span className="font-bold text-white">RB2: {rb2.name}</span>
                  <span className="text-[10px] text-slate-400 ml-1.5">
                    {formatHeight(rb2.heightInches)}, {rb2.weightLbs} lbs • {rb2.attributes.speed} SPD / {rb2.attributes.agility} AGI
                  </span>
                </div>
                <span className="text-amber-400 font-extrabold shrink-0">{rb2Carries} Carries</span>
              </div>
              <input
                type="range"
                min="2"
                max="18"
                value={rb2Carries}
                onChange={(e) => updateTouchTargets({ rb2Carries: Number(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <PieChart className="w-3.5 h-3.5 text-blue-400" />
              <span>Passing Target Share Matrix</span>
            </h4>

            <div className="space-y-3">
              {/* WR1 */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-white">WR1: {wr1.name}</span>
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(wr1.heightInches)}, {wr1.attributes.speed} SPD / {wr1.attributes.routeRunning} RTE
                    </span>
                  </div>
                  <span className="text-blue-400 font-black shrink-0">{wr1Share}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="45"
                  value={wr1Share}
                  onChange={(e) => updateTouchTargets({ wr1Share: Number(e.target.value) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* WR2 */}
              <div className={eligibleRoles.includes('WR2') ? '' : 'opacity-45'}>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-white">WR2: {wr2.name}</span>
                    {!eligibleRoles.includes('WR2') && (
                      <span className="text-[9px] font-black uppercase ml-1.5 px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                        OFF FIELD ({gameplan.personnelPackage.split(' ')[0]} Pers.)
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(wr2.heightInches)}, {wr2.attributes.speed} SPD / {wr2.attributes.routeRunning} RTE
                    </span>
                  </div>
                  <span className="text-blue-400 font-black shrink-0">{wr2Share}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="35"
                  disabled={!eligibleRoles.includes('WR2')}
                  value={wr2Share}
                  onChange={(e) => updateTouchTargets({ wr2Share: Number(e.target.value) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* TE1 */}
              <div className={eligibleRoles.includes('TE1') ? '' : 'opacity-45'}>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-white">TE1: {te1.name}</span>
                    {!eligibleRoles.includes('TE1') && (
                      <span className="text-[9px] font-black uppercase ml-1.5 px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                        OFF FIELD (10 Pers.)
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(te1.heightInches)}, {te1.attributes.speed} SPD / {te1.attributes.routeRunning} RTE
                    </span>
                  </div>
                  <span className="text-blue-400 font-black shrink-0">{te1Share}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="35"
                  disabled={!eligibleRoles.includes('TE1')}
                  value={te1Share}
                  onChange={(e) => updateTouchTargets({ te1Share: Number(e.target.value) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* TE2 */}
              <div className={eligibleRoles.includes('TE2') ? '' : 'opacity-45'}>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-slate-200">TE2: {te2.name}</span>
                    {!eligibleRoles.includes('TE2') && (
                      <span className="text-[9px] font-black uppercase ml-1.5 px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        OFF FIELD ({gameplan.personnelPackage.split(' ')[0]} Pers.)
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(te2.heightInches)}, {te2.attributes.speed} SPD / {te2.attributes.routeRunning} RTE
                    </span>
                  </div>
                  <span className="text-slate-300 font-black shrink-0">{te2Share}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="40"
                  disabled={!eligibleRoles.includes('TE2')}
                  value={te2Share}
                  onChange={(e) => updateTouchTargets({ te2Share: Number(e.target.value) })}
                  className="w-full accent-slate-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-700/50">
              <label className="text-xs font-bold text-slate-300 block mb-1">
                Red Zone Goal-Line Priority Target:
              </label>
              <select
                value={redzoneTargetId}
                onChange={(e) => updateTouchTargets({ redzoneTargetId: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-semibold"
              >
                <option value={wr1.id}>{wr1.name} (WR1 • {formatHeight(wr1.heightInches)}, {wr1.attributes.catching} CTH)</option>
                <option value={wr2.id}>{wr2.name} (WR2 • {formatHeight(wr2.heightInches)}, {wr2.attributes.catching} CTH)</option>
                <option value={te1.id}>{te1.name} (TE1 • {formatHeight(te1.heightInches)}, {te1.attributes.catching} CTH)</option>
                <option value={te2.id}>{te2.name} (TE2 • {formatHeight(te2.heightInches)}, {te2.attributes.catching} CTH)</option>
                <option value={rb1.id}>{rb1.name} (RB1 • {rb1.weightLbs} lbs, {rb1.attributes.breakTackle} BTK)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 4: WEEKLY SPECIALTY INSTALLS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>Weekly Specialty Installs (New Wrinkles)</span>
              </h3>
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                {installedCount} of {maxSlots} Slots Used
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Add targeted opponent-specific concepts on top of your locked season playbook. Upgrade your Coach Skill Tree to unlock up to 5 weekly specialty slots.
            </p>
          </div>

          {maxSlots < 5 && (
            <button
              onClick={onOpenSkillTree}
              className="text-xs text-blue-400 hover:text-blue-300 font-bold flex items-center gap-1 border border-blue-500/30 bg-blue-950/40 px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <span>+ Unlock More Install Slots in Skill Tree</span>
            </button>
          )}
        </div>

        {installedCount > 0 && (
          <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-3.5 space-y-2">
            <div className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Active Weekly Install Callout Sheet:
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {gameplan.installedPlays.map((p) => (
                <div key={p.id} className="bg-slate-900/90 border border-emerald-500/50 rounded-lg p-2.5 flex items-center justify-between gap-2 shadow">
                  <div className="truncate">
                    <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      {p.name}
                    </div>
                    <div className="text-[10px] text-emerald-400 truncate">{p.category} • {p.bonusEffect}</div>
                  </div>
                  <button
                    onClick={() => handleToggleInstall(p)}
                    className="text-slate-500 hover:text-rose-400 p-1 transition-colors cursor-pointer"
                    title="Remove from weekly install"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {INSTALL_CATALOG.map((play) => {
            const isInstalled = gameplan.installedPlays.some(p => p.id === play.id);
            return (
              <div
                key={play.id}
                className={`rounded-xl p-3.5 border transition-all ${
                  isInstalled
                    ? 'bg-emerald-950/30 border-emerald-500/70 shadow-md'
                    : 'bg-slate-800/60 border-slate-700/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                        play.type === 'Offense' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}>
                        {play.type} • {play.category}
                      </span>
                      <span className="text-[11px] text-slate-400">{play.formation}</span>
                    </div>
                    <div className="text-sm font-extrabold text-white">{play.name}</div>
                    <div className="text-xs text-slate-300 mt-1">{play.description}</div>
                    <div className="text-xs text-amber-300 font-semibold mt-1.5">{play.bonusEffect}</div>
                  </div>

                  <button
                    onClick={() => handleToggleInstall(play)}
                    className={`shrink-0 text-xs font-black px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                      isInstalled
                        ? 'bg-rose-600/80 hover:bg-rose-600 text-white'
                        : installedCount >= maxSlots
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                    }`}
                  >
                    {isInstalled ? (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Install</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};

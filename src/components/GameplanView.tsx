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
import { getSkillPlayers, previewGameplanMatchups } from '../engine/matchupEngine';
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
  Shield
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

  // Read current touch targets from gameplan.skillTouches with defaults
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
      {
        playerId: rb1.id,
        playerName: rb1.name,
        position: 'RB',
        depthOrder: 1,
        overall: rb1.overall,
        targetCarries: nextRb1,
        redzonePriority: nextRz === rb1.id,
      },
      {
        playerId: rb2.id,
        playerName: rb2.name,
        position: 'RB',
        depthOrder: 2,
        overall: rb2.overall,
        targetCarries: nextRb2,
        redzonePriority: nextRz === rb2.id,
      },
      {
        playerId: wr1.id,
        playerName: wr1.name,
        position: 'WR',
        depthOrder: 1,
        overall: wr1.overall,
        targetSharePercent: nextWr1,
        redzonePriority: nextRz === wr1.id,
      },
      {
        playerId: wr2.id,
        playerName: wr2.name,
        position: 'WR',
        depthOrder: 2,
        overall: wr2.overall,
        targetSharePercent: nextWr2,
        redzonePriority: nextRz === wr2.id,
      },
      {
        playerId: te1.id,
        playerName: te1.name,
        position: 'TE',
        depthOrder: 1,
        overall: te1.overall,
        targetSharePercent: nextTe1,
        redzonePriority: nextRz === te1.id,
      },
      {
        playerId: te2.id,
        playerName: te2.name,
        position: 'TE',
        depthOrder: 2,
        overall: te2.overall,
        targetSharePercent: nextTe2,
        redzonePriority: nextRz === te2.id,
      },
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

  // Live Matchup Advantage Preview (updates dynamically as strategy changes!)
  const liveMatchups = useMemo(
    () => previewGameplanMatchups(userTeam, opponentTeam, gameplan),
    [userTeam, opponentTeam, gameplan]
  );
  const favorableCount = liveMatchups.filter(m => m.edge >= 2.0).length;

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
            Build a strategy that tilts 1-on-1 attribute and size matchups in your favor. Every snap resolves on detailed ratings (speed, route running, coverage, blocking, pass rush) plus subtle height/weight physics.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-2.5 text-center">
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

      {/* LIVE MATCHUP ADVANTAGE PREVIEW */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              <span>Live Projected Matchup Board ({userTeam.abbreviation} vs. {opponentTeam.abbreviation})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Adjust your personnel, alignment, tempo, coverage, and sub-rules below to test how your roster's actual ratings match up against {opponentTeam.name}.
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-400 bg-slate-800 border border-slate-700 px-3 py-1 rounded-lg">
            Attribute + Biometric Resolution (No OVR Shortcuts)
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

      {/* SECTION 1: MADDEN PLAYBOOK & SCHEME IDENTITY */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-400" />
            <span>Authentic Madden NFL Playbooks</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Choose your scheme foundation, formation tree, and signature concepts.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Offensive Playbook Selector */}
          <div className="bg-slate-800/70 border border-slate-700/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Offensive Playbook</span>
              <span className="text-xs font-black text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800">
                {currentOffPb.coordinatorTree}
              </span>
            </div>

            <select
              value={gameplan.offensivePlaybookId || 'pb_kc'}
              onChange={(e) => handleStrategyChange('offensivePlaybookId', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-extrabold focus:outline-none focus:border-blue-500"
            >
              {MADDEN_OFFENSIVE_PLAYBOOKS.map(pb => (
                <option key={pb.id} value={pb.id}>
                  {pb.playbookName} — {pb.primaryPersonnel}
                </option>
              ))}
            </select>

            <div className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
              {currentOffPb.description}
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400">Key Formations:</div>
              <div className="flex flex-wrap gap-1">
                {currentOffPb.keyFormations.map((f, i) => (
                  <span key={i} className="text-[10px] font-semibold bg-slate-900 px-2 py-0.5 rounded text-slate-300 border border-slate-700">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Defensive Playbook Selector */}
          <div className="bg-slate-800/70 border border-slate-700/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Defensive Playbook</span>
              <span className="text-xs font-black text-sky-400 bg-sky-950/60 px-2 py-0.5 rounded border border-sky-800">
                {currentDefPb.coordinatorTree}
              </span>
            </div>

            <select
              value={gameplan.defensivePlaybookId || 'def_pb_43'}
              onChange={(e) => handleStrategyChange('defensivePlaybookId', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-extrabold focus:outline-none focus:border-blue-500"
            >
              {MADDEN_DEFENSIVE_PLAYBOOKS.map(pb => (
                <option key={pb.id} value={pb.id}>
                  {pb.playbookName}
                </option>
              ))}
            </select>

            <div className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
              {currentDefPb.description}
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400">Base & Sub Formations:</div>
              <div className="flex flex-wrap gap-1">
                {currentDefPb.keyFormations.map((f, i) => (
                  <span key={i} className="text-[10px] font-semibold bg-slate-900 px-2 py-0.5 rounded text-slate-300 border border-slate-700">
                    {f}
                  </span>
                ))}
              </div>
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
            Combine personnel packages, formation alignment, and tempo to dictate which defenders end up across from your playmakers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Personnel Package Selector */}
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
              Heavy sets invite Base LBs; light sets invite Nickel/Dime DBs. Pair with alignment & tempo to create personnel conflicts.
            </p>
          </div>

          {/* Formation Alignment Selector */}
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
              <option value="Spread / Empty">Spread / Empty (Wide Space & Isolation)</option>
            </select>
            <p className="text-[11px] text-slate-400 leading-tight">
              Condensed strengthens pass/run blocking; Spread widens throwing lanes and stresses slower defenders in open space.
            </p>
          </div>

          {/* Tempo Selector */}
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
              Faster tempo limits defensive substitutions and taxes defensive fatigue late in drives; Chew Clock maximizes time of possession.
            </p>
          </div>
        </div>

        {/* Offensive Style & Defensive Directives */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 block">Offensive Philosophy:</label>
            <select
              value={gameplan.offensiveStyle}
              onChange={(e) => handleStrategyChange('offensiveStyle', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Balanced">Balanced Attack</option>
              <option value="Power Ground">Power Ground (+Run Volume)</option>
              <option value="Play Action Heavy">Play Action Heavy (+Pass Pro Bonus)</option>
              <option value="Quick West Coast">Quick West Coast</option>
              <option value="Air Raid">Air Raid (+Pass Volume)</option>
            </select>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span>Primary Defensive Coverage:</span>
            </label>
            <select
              value={gameplan.defensivePrimaryCoverage}
              onChange={(e) => handleStrategyChange('defensivePrimaryCoverage', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Cover 3 Sky">Cover 3 Sky (Zone)</option>
              <option value="Cover 2 Zone">Cover 2 Zone (Zone)</option>
              <option value="Cover 4 Quarters">Cover 4 Quarters (Zone Match)</option>
              <option value="Cover 1 Man">Cover 1 Man (Press Man)</option>
              <option value="Cover 0 All-Out">Cover 0 All-Out (Zero Man)</option>
            </select>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2">
            <label className="text-xs font-bold text-slate-300 block">Defensive Blitz Rate:</label>
            <select
              value={gameplan.defensiveBlitzRate}
              onChange={(e) => handleStrategyChange('defensiveBlitzRate', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              <option value="Conservative (15%)">Conservative (15%)</option>
              <option value="Balanced (30%)">Balanced (30%)</option>
              <option value="Aggressive (45%)">Aggressive (45%)</option>
              <option value="House Blitz (60%)">House Blitz (60%)</option>
            </select>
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
                    <span className="font-extrabold text-sm text-white flex items-center gap-2">
                      {rule.name}
                    </span>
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
            Funnel touches directly toward players with the strongest attribute and size edges against this week's defense.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Backfield Workload */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              <span>Backfield Carry Distribution</span>
            </h4>

            {/* RB1 */}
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

            {/* RB2 */}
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

          {/* Passing Target Distribution */}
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
                      {formatHeight(wr1.heightInches)}, {wr1.weightLbs} lbs • {wr1.attributes.speed} SPD / {wr1.attributes.routeRunning} RTE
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
              <div>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-white">WR2: {wr2.name}</span>
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(wr2.heightInches)}, {wr2.weightLbs} lbs • {wr2.attributes.speed} SPD / {wr2.attributes.routeRunning} RTE
                    </span>
                  </div>
                  <span className="text-blue-400 font-black shrink-0">{wr2Share}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="35"
                  value={wr2Share}
                  onChange={(e) => updateTouchTargets({ wr2Share: Number(e.target.value) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* TE1 */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-white">TE1: {te1.name}</span>
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(te1.heightInches)}, {te1.weightLbs} lbs • {te1.attributes.speed} SPD / {te1.attributes.routeRunning} RTE / {te1.attributes.runBlock} RBK
                    </span>
                  </div>
                  <span className="text-blue-400 font-black shrink-0">{te1Share}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="35"
                  value={te1Share}
                  onChange={(e) => updateTouchTargets({ te1Share: Number(e.target.value) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* TE2 */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <div>
                    <span className="font-bold text-slate-200">TE2: {te2.name}</span>
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      {formatHeight(te2.heightInches)}, {te2.weightLbs} lbs • {te2.attributes.speed} SPD / {te2.attributes.routeRunning} RTE
                    </span>
                  </div>
                  <span className="text-slate-300 font-black shrink-0">{te2Share}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="30"
                  value={te2Share}
                  onChange={(e) => updateTouchTargets({ te2Share: Number(e.target.value) })}
                  className="w-full accent-slate-400 cursor-pointer"
                />
              </div>
            </div>

            {/* Red Zone Priority Target */}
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

      {/* SECTION 4: WEEKLY INSTALL PLAYS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>Weekly Install Counter Plays</span>
              </h3>
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                {installedCount} of {maxSlots} Slots Used
              </span>
            </div>
          </div>

          {maxSlots < 5 && (
            <button
              onClick={onOpenSkillTree}
              className="text-xs text-blue-400 hover:text-blue-300 font-bold flex items-center gap-1 border border-blue-500/30 bg-blue-950/40 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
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
                    <div className="text-xs text-amber-300 font-semibold mt-1.5">
                      {play.bonusEffect}
                    </div>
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

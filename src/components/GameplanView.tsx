import React, { useMemo, useState } from 'react';
import {
  GadgetRusherUsage,
  Gameplan,
  QbRunStyle,
  ScoutingReport,
  ScreenTargetGroup,
  SkillPlayerTouchTarget,
  WeeklyInstallPlay,
} from '../types/gameplan';
import { Team } from '../types/team';
import { CoachProfile } from '../types/coach';
import { formatHeight } from '../types/player';
import { INSTALL_CATALOG } from '../data/playbookData';
import {
  MADDEN_OFFENSIVE_PLAYBOOKS,
  MADDEN_DEFENSIVE_PLAYBOOKS,
  DEFAULT_SUB_STRATEGY_RULES,
  getMaxActiveSubRules,
} from '../data/maddenPlaybooks';
import {
  DEFAULT_SUB_ROTATION,
  FormationAlignment,
  PersonnelPackage,
  PositionSubRotation,
  SUB_ROTATION_PROFILES,
  SubRotationLevel,
  TempoStrategy,
} from '../types/strategy';
import {
  OpponentThreat,
  analyzeOpponentThreats,
  evaluateUnitDepthQuality,
  getEligibleReceiverRoles,
  getSkillPlayers,
  previewGameplanMatchups,
} from '../engine/matchupEngine';
import { evaluateSchemeCoherence } from '../engine/schemeMatrix';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { PlayDiagramSvg } from './PlayDiagramSvg';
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
  Tv,
  ArrowRight,
} from 'lucide-react';

interface GameplanViewProps {
  gameplan: Gameplan;
  scoutingReport: ScoutingReport;
  userTeam: Team;
  opponentTeam: Team;
  coach: CoachProfile;
  onUpdateGameplan: (updated: Gameplan) => void;
  onProceedToGameDay: () => void;
  onOpenFilmRoom: () => void;
  onOpenSkillTree: () => void;
}

export const GameplanView: React.FC<GameplanViewProps> = ({
  gameplan,
  scoutingReport,
  userTeam,
  opponentTeam,
  coach,
  onUpdateGameplan,
  onProceedToGameDay,
  onOpenFilmRoom,
  onOpenSkillTree,
}) => {
  const [subRuleLimitNotice, setSubRuleLimitNotice] = useState<string | null>(null);
  const maxSubRules = getMaxActiveSubRules(coach.skills);

  const getMaxSlots = () => {
    if (coach.skills['prep_t5']) return 5;
    if (coach.skills['prep_t4']) return 4;
    if (coach.skills['prep_t3']) return 3;
    if (coach.skills['prep_t2']) return 2;
    return 1;
  };

  const maxSlots = getMaxSlots();
  const skill = getSkillPlayers(userTeam);
  const { qb, rb1, rb2, wr1, wr2, wr3, wr4, te1, te2 } = skill;

  // Non-RB offensive skill weapons eligible for designed Gadget Rushing touches
  const gadgetCandidates = useMemo(() => {
    const seen = new Set<string>();
    const list: { roleLabel: string; player: typeof wr1 }[] = [];
    const raw = [
      { roleLabel: 'WR1', player: wr1 },
      { roleLabel: 'WR2', player: wr2 },
      { roleLabel: 'WR3', player: wr3 },
      { roleLabel: 'WR4', player: wr4 },
      { roleLabel: 'TE1', player: te1 },
      { roleLabel: 'TE2', player: te2 },
      { roleLabel: 'QB', player: qb },
    ];
    for (const item of raw) {
      if (item.player && !seen.has(item.player.id)) {
        seen.add(item.player.id);
        list.push(item);
      }
    }
    return list;
  }, [qb, wr1, wr2, wr3, wr4, te1, te2]);

  const eligibleRoles = useMemo(
    () => getEligibleReceiverRoles(gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)'),
    [gameplan.personnelPackage]
  );

  const getTouch = (playerId: string) =>
    gameplan.skillTouches?.find(t => t.playerId === playerId);

  const rb1Carries = getTouch(rb1.id)?.targetCarries ?? 18;
  const rb2Carries = getTouch(rb2.id)?.targetCarries ?? 7;
  const rb1PassShare = getTouch(rb1.id)?.targetSharePercent ?? 10;
  const wr1Share = getTouch(wr1.id)?.targetSharePercent ?? 28;
  const wr2Share = getTouch(wr2.id)?.targetSharePercent ?? 20;
  const wr3Share = getTouch(wr3.id)?.targetSharePercent ?? 14;
  const wr4Share = getTouch(wr4.id)?.targetSharePercent ?? 8;
  const te1Share = getTouch(te1.id)?.targetSharePercent ?? 18;
  const te2Share = getTouch(te2.id)?.targetSharePercent ?? 10;
  const redzoneTargetId = gameplan.skillTouches?.find(t => t.redzonePriority)?.playerId || wr1.id;

  // Designed QB Runs (smart default for mobile QBs in Pistol/RPO, fully overridable 0-14)
  const isOptionPlaybook =
    gameplan.offensivePlaybookId === 'pb_bal' || gameplan.offensivePlaybookId === 'pb_phi';
  const defaultQbCarries =
    isOptionPlaybook && qb.attributes.speed >= 82
      ? 6
      : qb.attributes.speed >= 86
        ? 3
        : 0;
  const qbRunCarries =
    gameplan.qbRunPlan !== undefined ? gameplan.qbRunPlan.targetCarries : defaultQbCarries;
  const qbRunStyle: QbRunStyle =
    gameplan.qbRunPlan?.style ||
    (qb.weightLbs >= 230 && (qb.attributes.breakTackle ?? 70) >= 78
      ? 'QB Power / Counter'
      : 'Read Option / Zone Read');

  const updateQbRunPlan = (patch: { targetCarries?: number; style?: QbRunStyle }) => {
    onUpdateGameplan({
      ...gameplan,
      qbRunPlan: {
        targetCarries: patch.targetCarries ?? qbRunCarries,
        style: patch.style ?? qbRunStyle,
      },
    });
  };

  // Screen Game Plan (by position group: RB / WR / TE / Mixed)
  const screenTarget = gameplan.screenPlan?.targetScreens ?? 2;
  const screenGroup: ScreenTargetGroup = gameplan.screenPlan?.targetGroup || 'Mixed (WR/RB/TE)';

  const updateScreenPlan = (patch: { targetScreens?: number; targetGroup?: ScreenTargetGroup }) => {
    onUpdateGameplan({
      ...gameplan,
      screenPlan: {
        targetScreens: patch.targetScreens ?? screenTarget,
        targetGroup: patch.targetGroup ?? screenGroup,
      },
    });
  };

  // Deep Shot Target Per Game (20+ Air Yards)
  const deepShotTarget = gameplan.deepShotTarget ?? 3;
  const updateDeepShotTarget = (nextShots: number) => {
    onUpdateGameplan({
      ...gameplan,
      deepShotTarget: nextShots,
    });
  };

  // Default gadget candidate prefers fastest WR/TE (e.g. Xavier Worthy, Deebo, Tyreek, Jayden Reed)
  const defaultGadgetCandidate =
    gadgetCandidates.find(c => c.roleLabel === 'WR2') || gadgetCandidates[0];
  const activeGadgetPlayerId = gameplan.gadgetRusher?.playerId || defaultGadgetCandidate.player.id;
  const activeGadgetPlayer =
    gadgetCandidates.find(c => c.player.id === activeGadgetPlayerId)?.player || defaultGadgetCandidate.player;
  const gadgetCarries = gameplan.gadgetRusher?.targetCarries ?? 0;
  const gadgetUsageStyle: GadgetRusherUsage = gameplan.gadgetRusher?.usageStyle || 'Jet Sweep / Motion';

  const updateGadgetRusher = (patch: {
    playerId?: string;
    targetCarries?: number;
    usageStyle?: GadgetRusherUsage;
  }) => {
    const nextPlayerId = patch.playerId ?? activeGadgetPlayerId;
    const nextPlayer =
      gadgetCandidates.find(c => c.player.id === nextPlayerId)?.player || defaultGadgetCandidate.player;
    const nextCarries = patch.targetCarries ?? gadgetCarries;
    const nextUsage = patch.usageStyle ?? gadgetUsageStyle;

    onUpdateGameplan({
      ...gameplan,
      gadgetRusher: {
        playerId: nextPlayer.id,
        playerName: nextPlayer.name,
        position: (nextPlayer.position === 'TE' || nextPlayer.position === 'QB' ? nextPlayer.position : 'WR'),
        targetCarries: nextCarries,
        usageStyle: nextUsage,
      },
    });
  };

  const updateTouchTargets = (patch: {
    rb1Carries?: number;
    rb2Carries?: number;
    rb1PassShare?: number;
    wr1Share?: number;
    wr2Share?: number;
    wr3Share?: number;
    wr4Share?: number;
    te1Share?: number;
    te2Share?: number;
    redzoneTargetId?: string;
  }) => {
    const nextRb1 = patch.rb1Carries ?? rb1Carries;
    const nextRb2 = patch.rb2Carries ?? rb2Carries;
    const nextRb1Pass = patch.rb1PassShare ?? rb1PassShare;
    const nextWr1 = patch.wr1Share ?? wr1Share;
    const nextWr2 = patch.wr2Share ?? wr2Share;
    const nextWr3 = patch.wr3Share ?? wr3Share;
    const nextWr4 = patch.wr4Share ?? wr4Share;
    const nextTe1 = patch.te1Share ?? te1Share;
    const nextTe2 = patch.te2Share ?? te2Share;
    const nextRz = patch.redzoneTargetId ?? redzoneTargetId;

    const updatedTouches: SkillPlayerTouchTarget[] = [
      { playerId: rb1.id, playerName: rb1.name, position: 'RB', depthOrder: 1, overall: rb1.overall, targetCarries: nextRb1, targetSharePercent: nextRb1Pass, redzonePriority: nextRz === rb1.id },
      { playerId: rb2.id, playerName: rb2.name, position: 'RB', depthOrder: 2, overall: rb2.overall, targetCarries: nextRb2, redzonePriority: nextRz === rb2.id },
      { playerId: wr1.id, playerName: wr1.name, position: 'WR', depthOrder: 1, overall: wr1.overall, targetSharePercent: nextWr1, redzonePriority: nextRz === wr1.id },
      { playerId: wr2.id, playerName: wr2.name, position: 'WR', depthOrder: 2, overall: wr2.overall, targetSharePercent: nextWr2, redzonePriority: nextRz === wr2.id },
      { playerId: wr3.id, playerName: wr3.name, position: 'WR', depthOrder: 3, overall: wr3.overall, targetSharePercent: nextWr3, redzonePriority: nextRz === wr3.id },
      { playerId: wr4.id, playerName: wr4.name, position: 'WR', depthOrder: 4, overall: wr4.overall, targetSharePercent: nextWr4, redzonePriority: nextRz === wr4.id },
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
    if (!isCurrentlyActive && activeRuleIds.length >= maxSubRules) {
      setSubRuleLimitNotice(
        `Maximum ${maxSubRules} tactical sub-package rules can be active at once. Deactivate an active rule first${
          maxSubRules < 3 ? ' (or unlock Tactics Tier 4 in the Skill Tree for 3 slots).' : '.'
        }`
      );
      return;
    }

    setSubRuleLimitNotice(null);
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
    let updatedRules = activeRuleIds;
    if (enableRuleId && !activeRuleIds.includes(enableRuleId)) {
      if (activeRuleIds.length >= maxSubRules) {
        // Swap out the oldest rule to respect the hard cap
        updatedRules = [...activeRuleIds.slice(1), enableRuleId];
      } else {
        updatedRules = [...activeRuleIds, enableRuleId];
      }
    }
    setSubRuleLimitNotice(null);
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
  const playbookCoreEligibleRoles = useMemo(
    () => getEligibleReceiverRoles(currentOffPb.primaryPersonnel),
    [currentOffPb.primaryPersonnel]
  );
  const installedCount = gameplan.installedPlays.length;

  const difficulty = coach.difficulty || 'Medium';
  const isEasy = difficulty === 'Easy';
  const isMedium = difficulty === 'Medium';
  const isHard = difficulty === 'Hard';

  const selectedOffFocus =
    gameplan.weeklyOffensiveFocus && currentOffPb.signaturePlays.includes(gameplan.weeklyOffensiveFocus)
      ? gameplan.weeklyOffensiveFocus
      : currentOffPb.signaturePlays[0];
  const selectedDefFocus =
    gameplan.weeklyDefensiveFocus && currentDefPb.signaturePlays.includes(gameplan.weeklyDefensiveFocus)
      ? gameplan.weeklyDefensiveFocus
      : currentDefPb.signaturePlays[0];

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
      ? 'EASY AI // BASIC STATIC PLAN'
      : difficulty === 'Hard'
        ? 'HARD AI // ROSTER + WEAKNESS HUNTER'
        : 'MEDIUM AI // ROSTER-OPTIMIZED PLAN';

  const selectClass =
    'w-full bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] px-2.5 py-2 font-tech text-xs text-[#14171A] font-semibold focus:outline-none focus:border-[#1D4ED8]';

  return (
    <div className="space-y-6 pb-12">

      {/* HERO TACTICAL COMMAND HEADER */}
      <div className="draft-panel reg-corners relative overflow-hidden">
        <TeamWatermark
          team={userTeam}
          opacity={0.10}
          className="absolute -right-6 -top-8 w-72 h-72"
        />

        <div className="draft-band px-5 py-2 flex flex-wrap items-center justify-between gap-2 relative z-10">
          <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#14171A] flex items-center gap-2">
            <span>INSTALL SHEET // WK {String(gameplan.week).padStart(2, '0')}</span>
            <span className="text-[#737D87]">|</span>
            <span className="text-[#1D4ED8]">{gameplan.personnelPackage.split(' ')[0]} PERS</span>
            <span className="text-[#737D87]">|</span>
            <span>{gameplan.offensiveStyle.toUpperCase()}</span>
          </div>
          <span className="font-tech text-[10px] font-bold text-[#4E565E] uppercase">
            {aiModeBadgeLabel}
          </span>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-5 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 flex-wrap">
              <TeamLogo team={userTeam} size="lg" />
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#14171A] leading-none">
                {userTeam.abbreviation} GAMEPLAN <span className="text-[#C81E35]">//</span> VS {opponentTeam.name}
              </h2>
              <TeamLogo team={opponentTeam} size="md" />
            </div>
            <p className="font-tech text-xs text-[#4E565E] max-w-2xl">
              Tilt granular attribute & biometric matchups in your favor, drill base playbook concepts, and neutralize {opponentTeam.abbreviation}&apos;s top threats before kickoff.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {isEasy && conflictCount > 0 && (
              <div className="bg-[#C81E35]/10 border-[1.5px] border-[#C81E35] rounded-[2px] px-3 py-1.5 text-center">
                <div className="font-tech text-[9px] uppercase font-bold text-[#C81E35]">Scheme Conflicts</div>
                <div className="font-display text-2xl font-bold text-[#C81E35] leading-none mt-0.5">{conflictCount}</div>
              </div>
            )}

            <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-3.5 py-1.5 text-center">
              <div className="font-tech text-[9px] uppercase font-bold text-[#4E565E]">Favorable Edges</div>
              <div className={`font-display text-2xl font-bold leading-none mt-0.5 ${
                favorableCount >= 4 ? 'text-[#15803D]' : favorableCount >= 2 ? 'text-[#B45309]' : 'text-[#C81E35]'
              }`}>
                {favorableCount} / {liveMatchups.length}
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToGameDay}
              className="bg-[#14171A] hover:bg-[#C81E35] text-[#FAFBF9] font-display text-base font-bold tracking-wider px-5 py-3 rounded-[2px] transition-colors shadow-[3px_3px_0_rgba(200,30,53,0.45)] flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>SIMULATE / PLAY WEEK</span>
            </button>
          </div>
        </div>
      </div>

      {/* 00 // FILM ROOM INTELLIGENCE -> SCHEME AGAINST IT (TANDEM BRIEFING) */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Tv className="w-4 h-4 text-[#1D4ED8]" />
            <h3 className="font-heading text-sm font-bold uppercase text-[#14171A]">
              00 // Film Room Intel Briefing — Scheme Against {opponentTeam.abbreviation}
            </h3>
            <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
              SCOUTING TIER {scoutingReport.scoutingTierUnlocked} / 5
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenFilmRoom}
            className="font-heading text-xs font-bold uppercase text-[#1D4ED8] hover:text-[#14171A] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Open Full Film Room</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
          {/* Tier 1: Tendencies & Front */}
          <div className="draft-subpanel p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-tech text-[10px] font-bold uppercase text-[#1D4ED8]">T1 // Tape Tendencies</span>
              <span className="font-tech text-[10px] font-bold text-[#14171A]">
                {scoutingReport.overallRunPassSplit.run}% RUN / {scoutingReport.overallRunPassSplit.pass}% PASS
              </span>
            </div>
            <div className="text-[#14171A] font-semibold">
              Offense: <span className="font-bold">{scoutingReport.baseOffensivePhilosophy}</span>
            </div>
            <div className="text-[#4E565E]">
              Defense: <strong className="text-[#14171A]">{scoutingReport.baseDefensiveFront}</strong>
              {scoutingReport.topFormations[0] ? ` • Top Look: ${scoutingReport.topFormations[0].formation}` : ''}
            </div>
            {isEasy && (
              <div className="pt-1.5 border-t border-[#D6DDD3] font-tech text-[10px] text-[#15803D]">
                <strong>SCHEME TIP:</strong>{' '}
                {scoutingReport.overallRunPassSplit.pass >= 58
                  ? 'Pass-heavy opponent — favor Cover 4 / Cover 2 Zone or Bracket WR1.'
                  : 'Run-leaning opponent — consider Stop-the-Run Box Focus or Cover 3 Sky.'}
              </div>
            )}
            {isMedium && (
              <div className="pt-1.5 border-t border-[#D6DDD3] font-tech text-[10px] text-[#4E565E]">
                Match your coverage shell and box focus to their {scoutingReport.overallRunPassSplit.pass >= 58 ? 'pass-heavy' : 'run-balanced'} split.
              </div>
            )}
          </div>

          {/* Tier 2 & 3: Blitz & Top Weapon */}
          <div className="draft-subpanel p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-tech text-[10px] font-bold uppercase text-[#C81E35]">T2–T3 // Pressure &amp; Targets</span>
              <span className="font-tech text-[10px] font-bold text-[#4E565E]">
                {scoutingReport.scoutingTierUnlocked >= 2 ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>
            {scoutingReport.scoutingTierUnlocked >= 2 ? (
              <>
                <div className="text-[#14171A] font-semibold">
                  Blitz Rate: <span className="font-bold">{scoutingReport.defensiveBlitzTendency.standardBlitzRate}%</span> Base /{' '}
                  <span className="font-bold text-[#C81E35]">{scoutingReport.defensiveBlitzTendency.thirdDownBlitzRate}%</span> on 3rd Down
                </div>
                {scoutingReport.scoutingTierUnlocked >= 3 && scoutingReport.targetDistribution[0] ? (
                  <div className="text-[#4E565E]">
                    Primary Target: <strong className="text-[#14171A]">{scoutingReport.targetDistribution[0].playerName}</strong> ({scoutingReport.targetDistribution[0].targetSharePercent}% share)
                  </div>
                ) : (
                  <div className="font-tech text-[10px] text-[#737D87] flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Unlock Scouting Tier 3 for target distribution.</span>
                  </div>
                )}
                {isEasy && (
                  <div className="pt-1.5 border-t border-[#D6DDD3] font-tech text-[10px] text-[#15803D]">
                    <strong>SCHEME TIP:</strong>{' '}
                    {scoutingReport.defensiveBlitzTendency.thirdDownBlitzRate >= 42
                      ? 'High 3rd-down blitz — Quick West Coast or Condensed pass-pro beats pressure.'
                      : 'Moderate blitz — balanced dropbacks and play-action have time to develop.'}
                  </div>
                )}
                {isMedium && (
                  <div className="pt-1.5 border-t border-[#D6DDD3] font-tech text-[10px] text-[#4E565E]">
                    Watch their 3rd-down pressure frequency when setting protection &amp; sub-rules.
                  </div>
                )}
              </>
            ) : (
              <div className="text-[#737D87] font-tech text-[11px] py-2">
                Upgrade Film Study to Tier 2 in the Coach Skill Tree to unlock situational blitz &amp; down splits.
              </div>
            )}
          </div>

          {/* Tier 4 & 5: Play Tells & Exploits */}
          <div className="draft-subpanel p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-tech text-[10px] font-bold uppercase text-[#B45309]">T4–T5 // Tells &amp; Exploits</span>
              <span className="font-tech text-[10px] font-bold text-[#4E565E]">
                {scoutingReport.scoutingTierUnlocked >= 4 ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>
            {scoutingReport.scoutingTierUnlocked >= 4 ? (
              <>
                {scoutingReport.favoredPlays[0] && (
                  <div className="text-[#14171A] font-semibold">
                    Favored Call: <span className="font-bold">{scoutingReport.favoredPlays[0].playName}</span> ({scoutingReport.favoredPlays[0].situation})
                  </div>
                )}
                {scoutingReport.scoutingTierUnlocked >= 5 && scoutingReport.weaknesses[0] ? (
                  <div className="text-[#4E565E]">
                    Exploit: <strong className="text-[#C81E35]">{scoutingReport.weaknesses[0].title}</strong>
                  </div>
                ) : (
                  <div className="font-tech text-[10px] text-[#737D87] flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Unlock Scouting Tier 5 for Exploit Radar.</span>
                  </div>
                )}
                {isEasy && scoutingReport.weaknesses[0] && scoutingReport.scoutingTierUnlocked >= 5 && (
                  <div className="pt-1.5 border-t border-[#D6DDD3] font-tech text-[10px] text-[#15803D]">
                    <strong>COUNTER:</strong> {scoutingReport.weaknesses[0].recommendedCounter}
                  </div>
                )}
              </>
            ) : (
              <div className="text-[#737D87] font-tech text-[11px] py-2">
                {isHard
                  ? 'Raw Film Room telemetry only on Hard difficulty. Advance Film Study to Tier 4–5 for play tells and exploit radar.'
                  : 'Advance Film Study to Tier 4–5 over your coaching career to uncover exact play tells and weekly counter installs.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SCHEME COHERENCE & CONFLICT DIAGNOSTICS (Easy Difficulty Only) */}
      {isEasy && schemeCoherence.diagnostics.length > 0 && (
        <div className="space-y-2">
          {schemeCoherence.diagnostics.map(diag => (
            <div
              key={diag.id}
              className={`p-3.5 rounded-[2px] border-[1.5px] text-xs flex items-start gap-3 ${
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
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-heading font-bold uppercase text-[#14171A]">{diag.title}</span>
                  <span className="font-tech text-[10px] font-bold px-2 py-0.5 bg-[#FAFBF9] border border-[#1C2127]/30 rounded-[2px]">
                    {diag.impactSummary}
                  </span>
                </div>
                <p className="text-xs text-[#4E565E] mt-0.5 leading-relaxed">{diag.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* OPPONENT MATCHUP ADVANTAGES & THREAT MITIGATION */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#C81E35]" />
            <h3 className="font-heading text-sm font-bold uppercase text-[#14171A]">
              Threat Mitigation // Opponent Matchup Advantages ({opponentTeam.abbreviation})
            </h3>
          </div>
          <span className="font-tech text-[10px] font-bold text-[#C81E35] bg-[#C81E35]/10 border border-[#C81E35] px-2.5 py-0.5 rounded-[2px] uppercase">
            {opponentThreats.filter(t => !t.isMitigated).length} Active Threat(s)
          </span>
        </div>

        <div className="p-5">
          {opponentThreats.length === 0 ? (
            <div className="bg-[#15803D]/8 border border-[#15803D] rounded-[2px] p-4 font-tech text-xs text-[#15803D] flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>NO MAJOR OPPONENT MATCHUP ADVANTAGES DETECTED UNDER CURRENT GAMEPLAN.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {opponentThreats.map(threat => (
                <div
                  key={threat.id}
                  className={`rounded-[2px] p-4 border-[1.5px] space-y-2.5 transition-all ${
                    threat.isMitigated
                      ? 'bg-[#15803D]/6 border-[#15803D]'
                      : threat.severity === 'Critical'
                        ? 'bg-[#FAFBF9] border-[#C81E35]'
                        : 'bg-[#FAFBF9] border-[#B45309]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-tech text-[10px] font-bold uppercase tracking-wider text-[#4E565E]">
                        {threat.side}
                      </span>
                      <h4 className="font-heading text-sm font-bold uppercase text-[#14171A]">{threat.title}</h4>
                    </div>
                    <div className="text-right shrink-0">
                      {threat.isMitigated ? (
                        <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#15803D] text-[#FAFBF9]">
                          MITIGATED ({threat.currentThreatEdge.toFixed(1)} vs {threat.rawThreatEdge.toFixed(1)})
                        </span>
                      ) : (
                        <span className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border ${
                          threat.severity === 'Critical'
                            ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]'
                            : 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]'
                        }`}>
                          OPP EDGE +{threat.currentThreatEdge.toFixed(1)} ({threat.severity.toUpperCase()})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="font-tech text-[11px] bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-2.5 space-y-1">
                    <div className="text-[#C81E35] font-semibold">
                      <span className="text-[#4E565E] mr-1.5">THEIR EDGE:</span>{threat.oppWeaponLabel}
                    </div>
                    <div className="text-[#14171A]">
                      <span className="text-[#4E565E] mr-1.5">OUR SPOT:</span>{threat.ourVulnerabilityLabel}
                    </div>
                  </div>

                  <div className="text-xs text-[#14171A] leading-relaxed">
                    <strong className="font-heading uppercase text-[#1D4ED8] mr-1">Protocol:</strong>
                    {threat.mitigationAdvice}
                  </div>

                  {!threat.isMitigated && (
                    isEasy ? (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => applyThreatMitigation(threat)}
                          className="font-heading text-xs font-bold uppercase tracking-wider bg-[#1D4ED8] hover:bg-[#14171A] text-[#FAFBF9] px-3.5 py-1.5 rounded-[2px] transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>Apply Counter: {threat.applyLabel}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="font-tech text-[11px] text-[#4E565E] italic pt-0.5">
                        Adjust your scheme, alignment, or coverage below to counter this threat manually.
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LIVE PROJECTED MATCHUP BOARD */}
      <div className="draft-panel relative overflow-hidden">
        <TeamWatermark
          team={userTeam}
          opacity={0.085}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80"
        />

        <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 relative z-10">
          <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#1D4ED8]" />
            <span>Live Matchup Board ({userTeam.abbreviation} vs. {opponentTeam.abbreviation})</span>
          </h3>
          <span className="font-tech text-[10px] font-bold text-[#14171A] bg-[#FAFBF9] border border-[#1C2127] px-2.5 py-0.5 rounded-[2px]">
            {aiModeBadgeLabel}
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 relative z-10">
          {liveMatchups.map(m => {
            const badgeColor =
              m.edge >= 6.5 ? 'bg-[#15803D] text-[#FAFBF9] border-[#15803D]' :
              m.edge >= 2.0 ? 'bg-[#15803D]/12 text-[#15803D] border-[#15803D]' :
              m.edge > -2.0 ? 'bg-[#E7EBE4] text-[#14171A] border-[#1C2127]/40' :
              m.edge > -6.5 ? 'bg-[#B45309]/12 text-[#B45309] border-[#B45309]' :
              'bg-[#C81E35] text-[#FAFBF9] border-[#C81E35]';

            return (
              <div key={m.id} className="bg-[#FAFBF9]/95 border border-[#1C2127] rounded-[2px] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-xs font-bold uppercase text-[#14171A]">{m.title}</span>
                  <span className={`font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border whitespace-nowrap ${badgeColor}`}>
                    {m.edge >= 0 ? '+' : ''}{m.edge.toFixed(1)} • {m.verdict.toUpperCase()}
                  </span>
                </div>
                <div className="font-tech text-[11px] space-y-1 bg-[#F2F4F0] p-2 rounded-[2px] border border-[#C8D0C5]">
                  <div className="text-[#15803D] font-semibold truncate">
                    <span className="text-[#4E565E] mr-1">{userTeam.abbreviation}:</span>{m.offLabel}
                  </div>
                  <div className="text-[#C81E35] font-semibold truncate">
                    <span className="text-[#4E565E] mr-1">{opponentTeam.abbreviation}:</span>{m.defLabel}
                  </div>
                </div>
                <div className="font-tech text-[10px] text-[#4E565E]">{m.detail}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: SEASON-LOCKED BASE PLAYBOOKS & WEEKLY PLAYBOOK FOCUS */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
              <span>01 // Season Base Playbooks &amp; Weekly Playbook Focus</span>
            </h3>
            <p className="text-xs text-[#4E565E] mt-0.5">
              Base playbooks are locked for the season (change systems during the Off-Season Hub). Drill one signature play per side each week to sharpen execution.
            </p>
          </div>
          <span className="rubber-stamp text-[11px] shrink-0">
            <Lock className="w-3 h-3" />
            <span>Locked For Season • Change In Off-Season</span>
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Locked Offensive Base Playbook + Weekly Focus + Play Diagram */}
          <div className="draft-subpanel p-4 space-y-3 border-[#1C2127]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-tech text-[10px] font-bold text-[#4E565E] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#C81E35]" />
                <span>Base Offensive Playbook</span>
              </span>
              <span className="font-tech text-[10px] font-bold text-[#1D4ED8] bg-[#1D4ED8]/10 px-2 py-0.5 rounded-[2px] border border-[#1D4ED8]/40 uppercase">
                {currentOffPb.coordinatorTree}
              </span>
            </div>

            <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-base font-bold uppercase text-[#14171A]">{currentOffPb.playbookName}</span>
                <span className="font-tech text-[10px] font-bold text-[#4E565E]">{currentOffPb.primaryPersonnel}</span>
              </div>
              <p className="text-xs text-[#4E565E] leading-relaxed mt-1">
                {currentOffPb.description}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {currentOffPb.keyFormations.map(f => (
                  <span key={f} className="font-tech text-[10px] font-semibold text-[#14171A] bg-[#E7EBE4] border border-[#C8D0C5] px-2 py-0.5 rounded-[2px]">
                    {f}
                  </span>
                ))}
              </div>
            </div>

            {/* Dynamic Cobalt/Crimson X's & O's Diagram */}
            <PlayDiagramSvg
              playName={selectedOffFocus}
              side="offense"
              personnelLabel={gameplan.personnelPackage.split(' ')[0] + ' PERS'}
              team={userTeam}
            />

            <div className="bg-[#1D4ED8]/6 border-[1.5px] border-[#1D4ED8] rounded-[2px] p-3 space-y-1.5">
              <label className="font-heading text-xs font-bold uppercase text-[#1D4ED8] flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" />
                <span>Weekly Offensive Playbook Focus (Drill Existing Play):</span>
              </label>
              <select
                value={selectedOffFocus}
                onChange={(e) => handleStrategyChange('weeklyOffensiveFocus', e.target.value)}
                className={selectClass}
              >
                {currentOffPb.signaturePlays.map(playName => (
                  <option key={playName} value={playName}>{playName}</option>
                ))}
              </select>
              <p className="font-tech text-[10px] text-[#4E565E] leading-tight">
                Repping this base concept boosts situational execution (+2.2 to +3.8) against {opponentTeam.abbreviation}.
              </p>
            </div>
          </div>

          {/* Locked Defensive Base Playbook + Weekly Focus + Play Diagram */}
          <div className="draft-subpanel p-4 space-y-3 border-[#1C2127]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-tech text-[10px] font-bold text-[#4E565E] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#C81E35]" />
                <span>Base Defensive Playbook</span>
              </span>
              <span className="font-tech text-[10px] font-bold text-[#C81E35] bg-[#C81E35]/10 px-2 py-0.5 rounded-[2px] border border-[#C81E35]/40 uppercase">
                {currentDefPb.coordinatorTree}
              </span>
            </div>

            <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-base font-bold uppercase text-[#14171A]">{currentDefPb.playbookName}</span>
                <span className="font-tech text-[10px] font-bold text-[#4E565E]">{currentDefPb.primaryPersonnel}</span>
              </div>
              <p className="text-xs text-[#4E565E] leading-relaxed mt-1">
                {currentDefPb.description}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {currentDefPb.keyFormations.map(f => (
                  <span key={f} className="font-tech text-[10px] font-semibold text-[#14171A] bg-[#E7EBE4] border border-[#C8D0C5] px-2 py-0.5 rounded-[2px]">
                    {f}
                  </span>
                ))}
              </div>
            </div>

            {/* Dynamic Defensive Coverage/Blitz Diagram */}
            <PlayDiagramSvg
              playName={selectedDefFocus}
              side="defense"
              personnelLabel={gameplan.defensivePrimaryCoverage}
              team={userTeam}
            />

            <div className="bg-[#C81E35]/6 border-[1.5px] border-[#C81E35] rounded-[2px] p-3 space-y-1.5">
              <label className="font-heading text-xs font-bold uppercase text-[#C81E35] flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" />
                <span>Weekly Defensive Playbook Focus (Drill Existing Call):</span>
              </label>
              <select
                value={selectedDefFocus}
                onChange={(e) => handleStrategyChange('weeklyDefensiveFocus', e.target.value)}
                className={selectClass}
              >
                {currentDefPb.signaturePlays.map(playName => (
                  <option key={playName} value={playName}>{playName}</option>
                ))}
              </select>
              <p className="font-tech text-[10px] text-[#4E565E] leading-tight">
                Sharpening this base call boosts pass-rush timing or coverage anticipation (+2.2 to +3.4) in key situations.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: PERSONNEL, ALIGNMENT, TEMPO & DEFENSIVE SHELL */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-2.5">
          <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
            <FastForward className="w-4 h-4 text-[#C81E35]" />
            <span>02 // Personnel, Alignment, Tempo &amp; Defensive Shell</span>
          </h3>
          <p className="text-xs text-[#4E565E] mt-0.5">
            {isEasy
              ? 'Your choices interact directly: conflicting combinations (such as heavy blitzes inside zone shells or Air Raid out of 13 Personnel) carry steep execution penalties.'
              : 'Configure your weekly personnel, spacing, tempo, offensive philosophy, and defensive coverage shell.'}
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="draft-subpanel p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <label className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Weekly Base Personnel</span>
                </label>
                <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/40">
                  ~65% BASE
                </span>
              </div>
              <select
                value={gameplan.personnelPackage || '11 Personnel (1 TE, 1 RB, 3 WR)'}
                onChange={(e) => handleStrategyChange('personnelPackage', e.target.value as PersonnelPackage)}
                className={selectClass}
              >
                <option value="11 Personnel (1 TE, 1 RB, 3 WR)">11 Personnel (1 TE, 1 RB, 3 WR)</option>
                <option value="12 Personnel (2 TE, 1 RB, 2 WR)">12 Personnel (2 TE, 1 RB, 2 WR)</option>
                <option value="21 Personnel (1 TE, 2 RB, 2 WR)">21 Personnel (1 TE, 2 RB, 2 WR)</option>
                <option value="13 Personnel (3 TE, 1 RB, 1 WR)">13 Personnel (3 TE, 1 RB, 1 WR)</option>
                <option value="22 Personnel (2 TE, 2 RB, 1 WR)">22 Personnel (2 TE, 2 RB, 1 WR)</option>
                <option value="10 Personnel (0 TE, 1 RB, 4 WR)">10 Personnel (0 TE, 1 RB, 4 WR)</option>
              </select>
              <p className="font-tech text-[10px] text-[#4E565E] leading-tight">
                Primary base grouping for this week (~65% of snaps). Your season playbook still anchors ~35% of snaps in{' '}
                <strong className="text-[#14171A]">{currentOffPb.primaryPersonnel.split(' ')[0]} Pers.</strong> &amp; situational sets.
              </p>
            </div>

            <div className="draft-subpanel p-3.5 space-y-2">
              <label className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#15803D]" />
                <span>Formation Alignment</span>
              </label>
              <select
                value={gameplan.formationAlignment || 'Balanced'}
                onChange={(e) => handleStrategyChange('formationAlignment', e.target.value as FormationAlignment)}
                className={selectClass}
              >
                <option value="Balanced">Balanced Splits</option>
                <option value="Condensed / Heavy Box">Condensed / Heavy Box (Extra Blocking)</option>
                <option value="Spread / Empty">Spread / Empty (5-Man Pro, Wide Space)</option>
              </select>
              <p className="font-tech text-[10px] text-[#4E565E] leading-tight">
                Condensed adds TE chip help &amp; run leverage; Spread widens throwing windows with 5-man protection.
              </p>
            </div>

            <div className="draft-subpanel p-3.5 space-y-2">
              <label className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                <FastForward className="w-3.5 h-3.5 text-[#B45309]" />
                <span>Offensive Tempo</span>
              </label>
              <select
                value={gameplan.tempo || 'Balanced'}
                onChange={(e) => handleStrategyChange('tempo', e.target.value as TempoStrategy)}
                className={selectClass}
              >
                <option value="Balanced">Balanced — Standard Cadence</option>
                <option value="Up-Tempo (Hurry-Up)">Up-Tempo (Hurry-Up) — Fast Cadence</option>
                <option value="Turbo (No-Huddle / Tempo Trap)">Turbo (No-Huddle) — Locks Defensive Subs</option>
                <option value="Chew Clock (Ground Control)">Chew Clock — Ball Control</option>
              </select>
              <p className="font-tech text-[10px] text-[#4E565E] leading-tight">
                No-huddle locks the defense in its previous shell; Chew Clock drains clock and protects a lead.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="draft-subpanel p-3.5 space-y-2">
              <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Offensive Philosophy</label>
              <select
                value={gameplan.offensiveStyle}
                onChange={(e) => handleStrategyChange('offensiveStyle', e.target.value)}
                className={selectClass}
              >
                <option value="Balanced">Balanced Attack</option>
                <option value="Power Ground">{isEasy ? 'Power Ground (Beats 2-High)' : 'Power Ground'}</option>
                <option value="Play Action Heavy">{isEasy ? 'Play Action Heavy (Beats Cover 2)' : 'Play Action Heavy'}</option>
                <option value="Quick West Coast">{isEasy ? 'Quick West Coast (Beats Blitzes)' : 'Quick West Coast'}</option>
                <option value="Air Raid">{isEasy ? 'Air Raid (Beats Cover 3/Man)' : 'Air Raid'}</option>
              </select>
            </div>

            <div className="draft-subpanel p-3.5 space-y-2">
              <label className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Primary Coverage</span>
              </label>
              <select
                value={gameplan.defensivePrimaryCoverage}
                onChange={(e) => handleStrategyChange('defensivePrimaryCoverage', e.target.value)}
                className={selectClass}
              >
                <option value="Cover 3 Sky">{isEasy ? 'Cover 3 Sky (8-Man Box / 3-Deep)' : 'Cover 3 Sky'}</option>
                <option value="Cover 2 Zone">{isEasy ? 'Cover 2 Zone (Kills Quick Game)' : 'Cover 2 Zone'}</option>
                <option value="Cover 4 Quarters">{isEasy ? 'Cover 4 Quarters (Stops Deep Shots)' : 'Cover 4 Quarters'}</option>
                <option value="Cover 1 Man">{isEasy ? 'Cover 1 Man (Tight Man + Box)' : 'Cover 1 Man'}</option>
                <option value="Cover 0 All-Out">{isEasy ? 'Cover 0 All-Out (Zero Deep Help)' : 'Cover 0 All-Out'}</option>
              </select>
            </div>

            <div className="draft-subpanel p-3.5 space-y-2">
              <label className="font-heading text-xs font-bold uppercase text-[#14171A] block">Defensive Blitz Rate</label>
              <select
                value={gameplan.defensiveBlitzRate}
                onChange={(e) => handleStrategyChange('defensiveBlitzRate', e.target.value)}
                className={selectClass}
              >
                <option value="Conservative (15%)">{isEasy ? 'Conservative (15% — 7 Drop)' : 'Conservative (15%)'}</option>
                <option value="Balanced (30%)">Balanced (30%)</option>
                <option value="Aggressive (45%)">Aggressive (45%)</option>
                <option value="House Blitz (60%)">{isEasy ? 'House Blitz (60% — Man Only!)' : 'House Blitz (60%)'}</option>
              </select>
            </div>

            <div className="draft-subpanel p-3.5 flex flex-col justify-center">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gameplan.stopTheRunPriority}
                  onChange={(e) => handleStrategyChange('stopTheRunPriority', e.target.checked)}
                  className="accent-[#14171A] w-4 h-4"
                />
                <div>
                  <div className="font-heading text-xs font-bold uppercase text-[#14171A]">Stop-the-Run Box Focus</div>
                  <div className="font-tech text-[10px] text-[#4E565E]">
                    {isEasy
                      ? '+3.2 run-fit leverage on early downs (slightly lighter deep pass support).'
                      : 'Commits an extra defender toward early-down run fits.'}
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* POSITION AUTO-SUB ROTATION FREQUENCY (MADDEN-STYLE DEPTH & STAMINA MANAGEMENT) */}
          {(() => {
            const currentRot: PositionSubRotation = gameplan.subRotation || DEFAULT_SUB_ROTATION;
            const depthMap = evaluateUnitDepthQuality(userTeam);
            const units: { key: keyof PositionSubRotation; side: 'OFF' | 'DEF'; title: string }[] = [
              { key: 'dl', side: 'DEF', title: 'Defensive Line (EDGE / DT)' },
              { key: 'rb', side: 'OFF', title: 'Running Backs (RB)' },
              { key: 'wr', side: 'OFF', title: 'Wide Receivers (WR)' },
              { key: 'te', side: 'OFF', title: 'Tight Ends (TE)' },
              { key: 'lb', side: 'DEF', title: 'Linebackers (LB)' },
              { key: 'db', side: 'DEF', title: 'Defensive Backs (CB / S)' },
            ];

            const handleRotUpdate = (unitKey: keyof PositionSubRotation, level: SubRotationLevel) => {
              onUpdateGameplan({
                ...gameplan,
                subRotation: {
                  ...currentRot,
                  [unitKey]: level,
                },
              });
            };

            return (
              <div className="space-y-3 pt-3 border-t border-[#C8D0C5]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>Position Auto-Sub Rotation Frequency (Freshness vs. Bench Depth)</span>
                    </span>
                    <p className="text-[11px] text-[#4E565E] mt-0.5">
                      Control how aggressively backups rotate in from your Depth Chart. Heavier rotation keeps starters explosive in Q4 and gives bench players real game snaps, stats &amp; Weekly XP.
                    </p>
                  </div>
                  <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                    {isEasy ? 'EASY: DEPTH VERDICTS SHOWN' : difficulty === 'Medium' ? 'MEDIUM: SNAP SPLITS SHOWN' : 'HARD: BLIND DEPTH EVAL'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {units.map(u => {
                    const level = currentRot[u.key];
                    const prof = SUB_ROTATION_PROFILES[level];
                    const depth = depthMap[u.key];
                    const verdictTone =
                      depth.verdict.startsWith('Deep')
                        ? 'text-[#15803D] bg-[#15803D]/10 border-[#15803D]/35'
                        : depth.verdict.startsWith('Solid')
                        ? 'text-[#1D4ED8] bg-[#1D4ED8]/10 border-[#1D4ED8]/35'
                        : 'text-[#B45309] bg-[#B45309]/10 border-[#B45309]/35';

                    return (
                      <div key={u.key} className="draft-subpanel p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-heading text-xs font-bold uppercase text-[#14171A]">
                            {u.title}
                          </span>
                          <span className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] border ${
                            u.side === 'OFF'
                              ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]/35'
                              : 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]/35'
                          }`}>
                            {u.side}
                          </span>
                        </div>

                        <select
                          value={level}
                          onChange={(e) => handleRotUpdate(u.key, e.target.value as SubRotationLevel)}
                          className={selectClass}
                          aria-label={`${u.title} Rotation Frequency`}
                        >
                          <option value="Workhorse">Workhorse ({difficulty === 'Hard' ? 'Minimal Subs' : '~92% Starters'})</option>
                          <option value="Balanced">Balanced ({difficulty === 'Hard' ? 'Standard' : '~78% Starters'})</option>
                          <option value="Heavy Rotation">Heavy Rotation ({difficulty === 'Hard' ? 'Frequent Subs' : '~64% Starters'})</option>
                          <option value="Wave / Committee">Wave / Committee ({difficulty === 'Hard' ? 'Full Rotation' : '~52% Starters'})</option>
                        </select>

                        <div className="font-tech text-[10px] text-[#4E565E] space-y-0.5">
                          <div>
                            <strong className="text-[#14171A]">Top:</strong> {depth.startersSummary}
                          </div>
                          <div>
                            <strong className="text-[#14171A]">Subs:</strong> {depth.backupsSummary}
                          </div>
                        </div>

                        {difficulty !== 'Hard' && (
                          <div className="flex items-center justify-between gap-2 font-tech text-[9px] pt-1 border-t border-[#C8D0C5]/70">
                            <span className="text-[#14171A] font-bold">
                              {prof.starterPct}% STARTERS / {prof.backupPct}% SUBS
                            </span>
                            <span className={prof.lateFatiguePenalty >= 2 ? 'text-[#C81E35] font-bold' : 'text-[#15803D] font-bold'}>
                              {prof.lateFatiguePenalty >= 2 ? 'HIGH Q4 FATIGUE' : prof.freshnessBonus >= 1.5 ? 'FRESH IN Q4' : 'STEADY'}
                            </span>
                          </div>
                        )}

                        {isEasy && (
                          <div className={`font-tech text-[9px] font-bold px-2 py-0.5 rounded-[2px] border ${verdictTone}`}>
                            {depth.verdict} (SUB AVG: {depth.backupAvgOvr})
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Sub-Strategy Matchup Rules (Risk/Reward + Cap + Difficulty-Scaled Intel) */}
          <div className="space-y-3 pt-3 border-t border-[#C8D0C5]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Tactical Matchup &amp; Sub-Package Rules</span>
                </span>
                <span
                  className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border ${
                    activeRuleIds.length >= maxSubRules
                      ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]'
                      : 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]'
                  }`}
                >
                  ACTIVE: {activeRuleIds.length} / {maxSubRules} MAX
                </span>
              </div>

              <span className="font-tech text-[10px] font-bold uppercase text-[#4E565E]">
                {isEasy
                  ? 'EASY INTEL: FULL PRO / CON BREAKDOWN'
                  : isMedium
                    ? 'MEDIUM INTEL: PARTIAL RISK HINTS'
                    : 'HARD MODE: NO PRO / CON HINTS (ALL RISKS ACTIVE)'}
              </span>
            </div>

            {subRuleLimitNotice && (
              <div className="p-2.5 rounded-[2px] border border-[#C81E35] bg-[#C81E35]/8 font-tech text-[11px] font-bold text-[#C81E35] flex items-center justify-between gap-2">
                <span>{subRuleLimitNotice}</span>
                <button
                  type="button"
                  onClick={() => setSubRuleLimitNotice(null)}
                  className="text-[10px] underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DEFAULT_SUB_STRATEGY_RULES.map(rule => {
                const isActive = activeRuleIds.includes(rule.id);
                const isAtCap = !isActive && activeRuleIds.length >= maxSubRules;
                return (
                  <div
                    key={rule.id}
                    onClick={() => toggleSubRule(rule.id)}
                    className={`p-3.5 rounded-[2px] border-[1.5px] transition-all space-y-1.5 ${
                      isActive
                        ? 'bg-[#1D4ED8]/8 border-[#1D4ED8] shadow-[2px_2px_0_rgba(29,78,216,0.2)] cursor-pointer'
                        : isAtCap
                          ? 'bg-[#F2F4F0] border-[#D6DDD3] opacity-65 cursor-not-allowed'
                          : 'bg-[#FAFBF9] border-[#C8D0C5] hover:border-[#1C2127] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] ${
                            rule.side === 'Offense'
                              ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/40'
                              : 'bg-[#C81E35]/10 text-[#C81E35] border border-[#C81E35]/40'
                          }`}
                        >
                          {rule.side}
                        </span>
                        <span className="font-heading font-bold text-sm uppercase text-[#14171A]">{rule.name}</span>
                      </div>
                      <span
                        className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] shrink-0 ${
                          isActive
                            ? 'bg-[#1D4ED8] text-[#FAFBF9]'
                            : isAtCap
                              ? 'bg-[#E7EBE4] text-[#737D87]'
                              : 'bg-[#E7EBE4] text-[#4E565E]'
                        }`}
                      >
                        {isActive ? '[ACTIVE]' : isAtCap ? 'LIMIT' : 'OFF'}
                      </span>
                    </div>

                    <div className="font-tech text-[11px] text-[#4E565E]">
                      <span className="font-bold text-[#14171A]">TRIGGER:</span> {rule.triggerCondition}
                    </div>
                    <div className="text-xs text-[#14171A] leading-snug">
                      {rule.tacticalAction}
                    </div>

                    {/* EASY: Full Pro + Con Trade-Off Teaching Breakdown */}
                    {isEasy && (
                      <div className="pt-2 border-t border-[#D6DDD3] space-y-1 font-tech text-[10px]">
                        <div className="text-[#15803D]">
                          <strong>PRO:</strong> {rule.proDetail}
                        </div>
                        <div className="text-[#C81E35]">
                          <strong>RISK:</strong> {rule.conDetail}
                        </div>
                      </div>
                    )}

                    {/* MEDIUM: Partial Strategic Hint Only */}
                    {isMedium && (
                      <div className="pt-2 border-t border-[#D6DDD3] flex items-start justify-between gap-2 font-tech text-[10px]">
                        <span className="text-[#4E565E] leading-snug">{rule.mediumHint}</span>
                        <span className="px-1.5 py-0.5 rounded-[2px] bg-[#B45309]/10 text-[#B45309] border border-[#B45309]/40 font-bold shrink-0">
                          RISK: {rule.riskArea}
                        </span>
                      </div>
                    )}

                    {/* HARD: Zero hints shown — pure football knowledge test! */}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: SKILL POSITION TOUCH TARGETS MATRIX */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-2.5">
          <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
            <Target className="w-4 h-4 text-[#1D4ED8]" />
            <span>03 // Skill Position Target Touches Calibration</span>
          </h3>
          <p className="text-xs text-[#4E565E] mt-0.5">
            Only players eligible in your selected personnel package can receive targets. Force-feeding any single target (&gt;36% share) tips coverage.
          </p>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="draft-subpanel p-4 space-y-4">
            <h4 className="font-heading text-xs font-bold text-[#4E565E] uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#C81E35]" />
              <span>Backfield, QB Run &amp; Gadget Rushing Distribution</span>
            </h4>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <div>
                  <span className="font-heading font-bold uppercase text-[#14171A]">RB1: {rb1.name}</span>
                  <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                    {formatHeight(rb1.heightInches)}, {rb1.weightLbs} lbs • {rb1.attributes.speed} SPD / {rb1.attributes.breakTackle} BTK
                  </span>
                </div>
                <span className="font-tech text-xs font-bold text-[#C81E35] shrink-0">{rb1Carries} CAR</span>
              </div>
              <input
                type="range"
                min="8"
                max="30"
                value={rb1Carries}
                onChange={(e) => updateTouchTargets({ rb1Carries: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>

            <div className="space-y-1.5 pt-3 border-t border-[#C8D0C5]">
              <div className="flex items-center justify-between text-xs gap-2">
                <div>
                  <span className="font-heading font-bold uppercase text-[#14171A]">RB2: {rb2.name}</span>
                  <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                    {formatHeight(rb2.heightInches)}, {rb2.weightLbs} lbs • {rb2.attributes.speed} SPD / {rb2.attributes.agility} AGI
                  </span>
                </div>
                <span className="font-tech text-xs font-bold text-[#C81E35] shrink-0">{rb2Carries} CAR</span>
              </div>
              <input
                type="range"
                min="2"
                max="18"
                value={rb2Carries}
                onChange={(e) => updateTouchTargets({ rb2Carries: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>

            {/* DESIGNED QB RUN PACKAGE */}
            <div className="space-y-2.5 pt-3.5 border-t-2 border-dashed border-[#C8D0C5]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <FastForward className="w-3.5 h-3.5 text-[#C81E35]" />
                  <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
                    Designed QB Runs — {qb.name}
                  </span>
                </div>
                <span
                  className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                    qbRunCarries > 0
                      ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]'
                      : 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                  }`}
                >
                  {qbRunCarries > 0 ? `${qbRunCarries} CAR` : 'POCKET (0)'}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="font-tech text-[#4E565E]">
                  {formatHeight(qb.heightInches)}, {qb.weightLbs} lbs • {qb.attributes.speed} SPD / {qb.attributes.agility} AGI / {qb.attributes.breakTackle} BTK
                </span>
                <span className="font-tech text-[10px] font-bold text-[#C81E35] shrink-0">
                  {qbRunCarries === 0 ? 'SCRAMBLES ONLY' : `${qbRunCarries} DESIGNED CAR`}
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="14"
                value={qbRunCarries}
                onChange={(e) => updateQbRunPlan({ targetCarries: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />

              <div>
                <label className="font-tech text-[10px] font-bold uppercase text-[#4E565E] block mb-1">
                  Designed QB Run Concept
                </label>
                <select
                  value={qbRunStyle}
                  onChange={(e) => updateQbRunPlan({ style: e.target.value as QbRunStyle })}
                  className={selectClass}
                >
                  <option value="Read Option / Zone Read">Read Option / Zone Read (Pistol &amp; Gun)</option>
                  <option value="QB Power / Counter">QB Power / Counter (Downhill + Mass)</option>
                  <option value="Designed Bootleg / QB Sweep">Designed Bootleg / QB Sweep (Perimeter)</option>
                </select>
              </div>

              {isEasy && (
                <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                  {qbRunStyle === 'Read Option / Zone Read' &&
                    'Synergizes with Pistol Spread Option & RPO playbooks (+edge). Powered by QB SPD/AGI/AWR + OL run block. Countered by QB Contain/Spy.'}
                  {qbRunStyle === 'QB Power / Counter' &&
                    'Turns big athletic QBs (230+ lbs, high BTK/STR) into downhill hammer runners — crushes light Nickel/Dime boxes. High volume (>8 CAR) raises fumble risk.'}
                  {qbRunStyle === 'Designed Bootleg / QB Sweep' &&
                    'Attacks the edge with QB SPD + AGI vs Base heavy fronts. Strung out by fast Dime/QB Spy units.'}
                </p>
              )}
              {isMedium && (
                <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                  Controls designed QB keeper volume separately from organic pressured scrambles. Heavy volume increases contact &amp; fumble risk.
                </p>
              )}
            </div>

            {/* GADGET RUSHER (NON-RB DESIGNED CARRIES) */}
            <div className="space-y-3 pt-3.5 border-t-2 border-dashed border-[#C8D0C5]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
                    Gadget Rusher (Non-RB Touches)
                  </span>
                </div>
                <span
                  className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                    gadgetCarries > 0
                      ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]'
                      : 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                  }`}
                >
                  {gadgetCarries > 0 ? `${gadgetCarries} CAR` : 'OFF'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-tech text-[10px] font-bold uppercase text-[#4E565E] block mb-1">
                    Designated Non-RB Player
                  </label>
                  <select
                    value={activeGadgetPlayerId}
                    onChange={(e) => updateGadgetRusher({ playerId: e.target.value })}
                    className={selectClass}
                  >
                    {gadgetCandidates.map((c) => (
                      <option key={c.player.id} value={c.player.id}>
                        {c.roleLabel}: {c.player.name} ({c.player.attributes.speed} SPD)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-tech text-[10px] font-bold uppercase text-[#4E565E] block mb-1">
                    Gadget Run Package
                  </label>
                  <select
                    value={gadgetUsageStyle}
                    onChange={(e) => updateGadgetRusher({ usageStyle: e.target.value as GadgetRusherUsage })}
                    className={selectClass}
                  >
                    <option value="Jet Sweep / Motion">Jet Sweep / Motion</option>
                    <option value="End Around / Reverse">End Around / Reverse</option>
                    <option value="Backfield / Wildcat">Backfield / Wildcat (RB Spot)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="font-tech text-[#4E565E]">
                    {activeGadgetPlayer.name} • {formatHeight(activeGadgetPlayer.heightInches)}, {activeGadgetPlayer.weightLbs} lbs •{' '}
                    {activeGadgetPlayer.attributes.speed} SPD / {activeGadgetPlayer.attributes.agility} AGI / {activeGadgetPlayer.attributes.breakTackle} BTK
                  </span>
                  <span className="font-tech text-[10px] font-bold text-[#1D4ED8] shrink-0">
                    {gadgetCarries === 0 ? '0 CAR (DISABLED)' : `${gadgetCarries} DESIGNED CAR`}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  value={gadgetCarries}
                  onChange={(e) => updateGadgetRusher({ targetCarries: Number(e.target.value) })}
                  className="w-full cursor-pointer"
                />
                <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                  {gadgetUsageStyle === 'Jet Sweep / Motion' &&
                    'Attack the perimeter at full speed — powered by SPD + AGI vs edge pursuit & LB speed. Best vs heavy boxes.'}
                  {gadgetUsageStyle === 'End Around / Reverse' &&
                    'Misdirection counter back across the grain — powered by SPD + AWR + AGI vs defensive discipline. High variance.'}
                  {gadgetUsageStyle === 'Backfield / Wildcat' &&
                    'Aligns directly in the backfield for inside/outside handoffs — powered by BTK + AGI + size vs front-7 tackling.'}
                </p>
              </div>
            </div>
          </div>

          <div className="draft-subpanel p-4 space-y-4">
            {(() => {
              const hasTargetMatrix = !!coach.skills['tact_t2'];
              const hasRzSurgical = !!coach.skills['tact_t3'];
              return (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="font-heading text-xs font-bold text-[#4E565E] uppercase tracking-wider flex items-center gap-1.5">
                      <PieChart className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Passing Target Share Matrix</span>
                    </h4>
                    {hasTargetMatrix ? (
                      <span className="font-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#15803D]/10 text-[#15803D] border border-[#15803D]/45">
                        UNLOCKED · +1.0 TIMING CHEMISTRY
                      </span>
                    ) : (
                      <span className="font-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#B45309]/10 text-[#B45309] border border-[#B45309]/45 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        AUTO-BALANCED (LOCKED)
                      </span>
                    )}
                  </div>

                  {!hasTargetMatrix && (
                    <div className="bg-[#FAFBF9] border border-[#B45309]/60 rounded-[2px] p-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <Lock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                        <div className="text-[11px] text-[#14171A] leading-snug">
                          <strong>Target Share Matrix Locked:</strong> Your QB currently distributes targets using playbook auto-splits. Unlock <strong>Target Share Matrix (Tactics Tier 2 — 2 PTS)</strong> in the Skill Tree to dial manual WR1–WR4 / TE / RB shares &amp; gain <strong>+1.0 timing chemistry</strong>.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenSkillTree}
                        className="font-heading text-[10px] font-bold uppercase px-2.5 py-1.5 rounded-[2px] bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] shrink-0 cursor-pointer transition-colors"
                      >
                        Skill Tree
                      </button>
                    </div>
                  )}

                  <div className={`space-y-3 ${hasTargetMatrix ? '' : 'opacity-55 pointer-events-none select-none'}`}>
                    {/* WR1 */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1 gap-2">
                        <div>
                          <span className="font-heading font-bold uppercase text-[#14171A]">WR1: {wr1.name}</span>
                          <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                            {formatHeight(wr1.heightInches)}, {wr1.attributes.speed} SPD / {wr1.attributes.routeRunning} RTE
                          </span>
                        </div>
                        <span className="font-tech font-bold text-[#1D4ED8] shrink-0">{wr1Share}%</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="45"
                        disabled={!hasTargetMatrix}
                        value={wr1Share}
                        onChange={(e) => updateTouchTargets({ wr1Share: Number(e.target.value) })}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    {/* WR2 */}
                    {(() => {
                      const inBase = eligibleRoles.includes('WR2');
                      const inPbCore = !inBase && playbookCoreEligibleRoles.includes('WR2');
                      const canTarget = hasTargetMatrix && (inBase || inPbCore);
                      return (
                        <div className={inBase || inPbCore ? '' : 'opacity-45'}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <div>
                              <span className="font-heading font-bold uppercase text-[#14171A]">WR2: {wr2.name}</span>
                              {inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/50">
                                  PLAYBOOK SUB (~35%)
                                </span>
                              )}
                              {!inBase && !inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#C81E35]/10 text-[#C81E35] border border-[#C81E35]">
                                  OFF FIELD ({gameplan.personnelPackage.split(' ')[0]} PERS)
                                </span>
                              )}
                              <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                                {formatHeight(wr2.heightInches)}, {wr2.attributes.speed} SPD / {wr2.attributes.routeRunning} RTE
                              </span>
                            </div>
                            <span className="font-tech font-bold text-[#1D4ED8] shrink-0">{wr2Share}%</span>
                          </div>
                          <input
                            type="range"
                            min="5"
                            max="35"
                            disabled={!canTarget}
                            value={wr2Share}
                            onChange={(e) => updateTouchTargets({ wr2Share: Number(e.target.value) })}
                            className="w-full cursor-pointer"
                          />
                        </div>
                      );
                    })()}

                    {/* WR3 */}
                    {(() => {
                      const inBase = eligibleRoles.includes('WR3');
                      const inPbCore = !inBase && playbookCoreEligibleRoles.includes('WR3');
                      const canTarget = hasTargetMatrix && (inBase || inPbCore);
                      return (
                        <div className={inBase || inPbCore ? '' : 'opacity-45'}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <div>
                              <span className="font-heading font-bold uppercase text-[#14171A]">WR3: {wr3.name}</span>
                              {inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/50">
                                  PLAYBOOK SUB (~35%)
                                </span>
                              )}
                              {!inBase && !inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                                  OFF FIELD ({gameplan.personnelPackage.split(' ')[0]} PERS)
                                </span>
                              )}
                              <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                                {formatHeight(wr3.heightInches)}, {wr3.attributes.speed} SPD / {wr3.attributes.routeRunning} RTE
                              </span>
                            </div>
                            <span className="font-tech font-bold text-[#1D4ED8] shrink-0">{wr3Share}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="35"
                            disabled={!canTarget}
                            value={wr3Share}
                            onChange={(e) => updateTouchTargets({ wr3Share: Number(e.target.value) })}
                            className="w-full cursor-pointer"
                          />
                        </div>
                      );
                    })()}

                    {/* WR4 */}
                    {(() => {
                      const inBase = eligibleRoles.includes('WR4');
                      const inPbCore = !inBase && playbookCoreEligibleRoles.includes('WR4');
                      const canTarget = hasTargetMatrix && (inBase || inPbCore);
                      return (
                        <div className={inBase || inPbCore ? '' : 'opacity-45'}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <div>
                              <span className="font-heading font-bold uppercase text-[#14171A]">WR4: {wr4.name}</span>
                              {inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/50">
                                  PLAYBOOK SUB (~35%)
                                </span>
                              )}
                              {!inBase && !inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                                  OFF FIELD ({gameplan.personnelPackage.split(' ')[0]} PERS)
                                </span>
                              )}
                              <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                                {formatHeight(wr4.heightInches)}, {wr4.attributes.speed} SPD / {wr4.attributes.routeRunning} RTE
                              </span>
                            </div>
                            <span className="font-tech font-bold text-[#1D4ED8] shrink-0">{wr4Share}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="30"
                            disabled={!canTarget}
                            value={wr4Share}
                            onChange={(e) => updateTouchTargets({ wr4Share: Number(e.target.value) })}
                            className="w-full cursor-pointer"
                          />
                        </div>
                      );
                    })()}

                    {/* TE1 */}
                    {(() => {
                      const inBase = eligibleRoles.includes('TE1');
                      const inPbCore = !inBase && playbookCoreEligibleRoles.includes('TE1');
                      const canTarget = hasTargetMatrix && (inBase || inPbCore);
                      return (
                        <div className={inBase || inPbCore ? '' : 'opacity-45'}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <div>
                              <span className="font-heading font-bold uppercase text-[#14171A]">TE1: {te1.name}</span>
                              {inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/50">
                                  PLAYBOOK SUB (~35%)
                                </span>
                              )}
                              {!inBase && !inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#C81E35]/10 text-[#C81E35] border border-[#C81E35]">
                                  OFF FIELD (10 PERS)
                                </span>
                              )}
                              <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                                {formatHeight(te1.heightInches)}, {te1.attributes.speed} SPD / {te1.attributes.routeRunning} RTE
                              </span>
                            </div>
                            <span className="font-tech font-bold text-[#1D4ED8] shrink-0">{te1Share}%</span>
                          </div>
                          <input
                            type="range"
                            min="5"
                            max="35"
                            disabled={!canTarget}
                            value={te1Share}
                            onChange={(e) => updateTouchTargets({ te1Share: Number(e.target.value) })}
                            className="w-full cursor-pointer"
                          />
                        </div>
                      );
                    })()}

                    {/* TE2 */}
                    {(() => {
                      const inBase = eligibleRoles.includes('TE2');
                      const inPbCore = !inBase && playbookCoreEligibleRoles.includes('TE2');
                      const canTarget = hasTargetMatrix && (inBase || inPbCore);
                      return (
                        <div className={inBase || inPbCore ? '' : 'opacity-45'}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <div>
                              <span className="font-heading font-bold uppercase text-[#14171A]">TE2: {te2.name}</span>
                              {inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/50">
                                  PLAYBOOK SUB (~35%)
                                </span>
                              )}
                              {!inBase && !inPbCore && (
                                <span className="font-tech text-[9px] font-bold uppercase ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                                  OFF FIELD ({gameplan.personnelPackage.split(' ')[0]} PERS)
                                </span>
                              )}
                              <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                                {formatHeight(te2.heightInches)}, {te2.attributes.speed} SPD / {te2.attributes.routeRunning} RTE
                              </span>
                            </div>
                            <span className="font-tech font-bold text-[#14171A] shrink-0">{te2Share}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="40"
                            disabled={!canTarget}
                            value={te2Share}
                            onChange={(e) => updateTouchTargets({ te2Share: Number(e.target.value) })}
                            className="w-full cursor-pointer"
                          />
                        </div>
                      );
                    })()}

                    {/* RB1 PASS TARGETS */}
                    <div className="pt-2.5 border-t border-dashed border-[#C8D0C5]">
                      <div className="flex items-center justify-between text-xs mb-1 gap-2">
                        <div>
                          <span className="font-heading font-bold uppercase text-[#14171A]">RB1: {rb1.name} (Pass Targets)</span>
                          <span className="font-tech text-[10px] text-[#4E565E] ml-1.5">
                            {formatHeight(rb1.heightInches)}, {rb1.attributes.catching} CTH / {rb1.attributes.routeRunning} RTE / {rb1.attributes.speed} SPD
                          </span>
                        </div>
                        <span className="font-tech font-bold text-[#1D4ED8] shrink-0">{rb1PassShare}%</span>
                      </div>
                      <input
                        type="range"
                        min="2"
                        max="26"
                        disabled={!hasTargetMatrix}
                        value={rb1PassShare}
                        onChange={(e) => updateTouchTargets({ rb1PassShare: Number(e.target.value) })}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* RED ZONE GOAL-LINE PRIORITY TARGET (Gated on tact_t3: Red Zone Surgical Strike) */}
                  <div className="pt-3 border-t border-[#C8D0C5] space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                        {!hasRzSurgical && <Lock className="w-3 h-3 text-[#B45309]" />}
                        <span>Red Zone Goal-Line Priority Target</span>
                      </label>
                      {hasRzSurgical ? (
                        <span className="font-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#15803D]/10 text-[#15803D] border border-[#15803D]/45">
                          SURGICAL STRIKE · +20% RZ TD
                        </span>
                      ) : (
                        <span className="font-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                          REQUIRES TACTICS TIER 3
                        </span>
                      )}
                    </div>

                    {hasRzSurgical ? (
                      <select
                        value={redzoneTargetId}
                        onChange={(e) => updateTouchTargets({ redzoneTargetId: e.target.value })}
                        className={selectClass}
                      >
                        <option value={wr1.id}>{wr1.name} (WR1 • {formatHeight(wr1.heightInches)}, {wr1.attributes.catching} CTH)</option>
                        <option value={wr2.id}>{wr2.name} (WR2 • {formatHeight(wr2.heightInches)}, {wr2.attributes.catching} CTH)</option>
                        <option value={wr3.id}>{wr3.name} (WR3 • {formatHeight(wr3.heightInches)}, {wr3.attributes.catching} CTH)</option>
                        <option value={wr4.id}>{wr4.name} (WR4 • {formatHeight(wr4.heightInches)}, {wr4.attributes.catching} CTH)</option>
                        <option value={te1.id}>{te1.name} (TE1 • {formatHeight(te1.heightInches)}, {te1.attributes.catching} CTH)</option>
                        <option value={te2.id}>{te2.name} (TE2 • {formatHeight(te2.heightInches)}, {te2.attributes.catching} CTH)</option>
                        <option value={rb1.id}>{rb1.name} (RB1 • {rb1.weightLbs} lbs, {rb1.attributes.breakTackle} BTK)</option>
                      </select>
                    ) : (
                      <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#4E565E]">
                        <span>Playbook Auto Read (Unlock <strong>Red Zone Surgical Strike</strong> in Skill Tree to designate a priority mismatch &amp; +20% RZ TD finish)</span>
                        <button
                          type="button"
                          onClick={onOpenSkillTree}
                          className="font-tech text-[10px] font-bold uppercase text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                        >
                          Unlock →
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* PASS CONCEPT CALLSHEET: SCREEN GAME (BY POSITION GROUP) & DEEP SHOTS (20+ AIR YDS) */}
        <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* SCREEN PLAYS TARGET (WR / RB / TE / MIXED) */}
          <div className="draft-subpanel p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Screen Game Targets (Position Group)</span>
              </h4>
              <span
                className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                  screenTarget > 0
                    ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]'
                    : 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                }`}
              >
                {screenTarget > 0 ? `${screenTarget} SCR / GM` : 'OFF'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'RB Screens', short: 'RB', sub: 'RB1 / RB2' },
                  { id: 'WR Screens', short: 'WR', sub: 'WR Room' },
                  { id: 'TE Screens', short: 'TE', sub: 'TE Room' },
                  { id: 'Mixed (WR/RB/TE)', short: 'MIXED', sub: 'WR/RB/TE' },
                ] as { id: ScreenTargetGroup; short: string; sub: string }[]
              ).map((opt) => {
                const active = screenGroup === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateScreenPlan({ targetGroup: opt.id })}
                    className={`px-2 py-1.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                        : 'bg-[#FAFBF9] text-[#14171A] border-[#C8D0C5] hover:border-[#1C2127]'
                    }`}
                  >
                    <div className="font-heading text-[11px] font-bold uppercase leading-tight">{opt.short}</div>
                    <div className={`font-tech text-[9px] leading-tight ${active ? 'text-[#C8D0C5]' : 'text-[#4E565E]'}`}>
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-tech text-[10px] text-[#4E565E] uppercase font-bold">
                  Target Screens Per Game ({screenGroup})
                </span>
                <span className="font-tech text-xs font-bold text-[#1D4ED8] shrink-0">
                  {screenTarget} / GM
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                value={screenTarget}
                onChange={(e) => updateScreenPlan({ targetScreens: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>

            {isEasy && (
              <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                Distributes screens across the entire selected position group (not one player). Destroys Aggressive/House Blitz &amp; Man coverage; countered by Conservative 4-man rush &amp; Cover 2 hard flats.
              </p>
            )}
            {isMedium && (
              <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                Calls designed screens across the selected position group to neutralize heavy pass rushers and create YAC behind OL convoy blocks.
              </p>
            )}
          </div>

          {/* DEEP SHOTS TARGET PER GAME (20+ AIR YARDS) */}
          <div className="draft-subpanel p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-heading text-xs font-bold text-[#14171A] uppercase tracking-wider flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-[#C81E35]" />
                <span>Vertical Deep Shots (20+ Air Yards)</span>
              </h4>
              <span
                className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                  deepShotTarget > 0
                    ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]'
                    : 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                }`}
              >
                {deepShotTarget > 0 ? `${deepShotTarget} SHOTS / GM` : 'CONSERVATIVE (0)'}
              </span>
            </div>

            <div className="bg-[#E7EBE4]/60 border border-[#C8D0C5] rounded-[2px] px-2.5 py-1.5 font-tech text-[10px] text-[#14171A] flex flex-wrap items-center justify-between gap-2">
              <span>
                QB {qb.name}: <strong>{qb.attributes.throwPower} THP</strong> / <strong>{qb.attributes.throwAccuracy} THA</strong>
              </span>
              <span className="text-[#4E565E]">
                Burners: {wr1.name.split(' ').slice(-1)[0]} ({wr1.attributes.speed} SPD), {wr2.name.split(' ').slice(-1)[0]} ({wr2.attributes.speed} SPD)
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-tech text-[10px] text-[#4E565E] uppercase font-bold">
                  Target Deep Shots Per Game
                </span>
                <span className="font-tech text-xs font-bold text-[#C81E35] shrink-0">
                  {deepShotTarget} / GM
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                value={deepShotTarget}
                onChange={(e) => updateDeepShotTarget(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            {isEasy && (
              <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                Hunts 20–45+ yd bombs vs Cover 1 Man, Cover 3 Sky &amp; Cover 0. Requires extra pass-pro hold time (Play Action helps) and carries elevated INT risk into 2-high Cover 4 / Cover 2 shells.
              </p>
            )}
            {isMedium && (
              <p className="font-tech text-[10px] text-[#4E565E] leading-snug">
                Dial up vertical 20+ air-yard shots. Longer dropbacks test pass protection and downfield safety shells.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 4: WEEKLY SPECIALTY INSTALLS */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#C81E35]" />
                <span>04 // Weekly Specialty Installs (New Wrinkles)</span>
              </h3>
              <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                {installedCount} OF {maxSlots} SLOTS USED
              </span>
            </div>
            <p className="text-xs text-[#4E565E] mt-0.5">
              Add targeted opponent-specific concepts on top of your locked season playbook. Upgrade your Coach Skill Tree to unlock up to 5 weekly specialty slots.
            </p>
          </div>

          {maxSlots < 5 && (
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="font-heading text-xs text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-[#FAFBF9] font-bold uppercase tracking-wider border border-[#1D4ED8] bg-[#FAFBF9] px-3 py-1.5 rounded-[2px] transition-colors cursor-pointer shrink-0"
            >
              + Unlock More Install Slots
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {installedCount > 0 && (
            <div className="bg-[#15803D]/6 border-[1.5px] border-[#15803D] rounded-[2px] p-3.5 space-y-2">
              <div className="font-tech text-[10px] font-bold text-[#15803D] uppercase tracking-wider">
                Active Weekly Install Callout Sheet:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {gameplan.installedPlays.map((p) => (
                  <div key={p.id} className="bg-[#FAFBF9] border border-[#15803D] rounded-[2px] p-2.5 flex items-center justify-between gap-2">
                    <div className="truncate">
                      <div className="font-heading text-xs font-bold uppercase text-[#14171A] truncate flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-[#15803D]" />
                        {p.name}
                      </div>
                      <div className="font-tech text-[10px] text-[#15803D] truncate">{p.category} • {p.bonusEffect}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleInstall(p)}
                      className="text-[#4E565E] hover:text-[#C81E35] p-1 transition-colors cursor-pointer"
                      title="Remove from weekly install"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {INSTALL_CATALOG.map((play) => {
              const isInstalled = gameplan.installedPlays.some(p => p.id === play.id);
              return (
                <div
                  key={play.id}
                  className={`rounded-[2px] p-3.5 border-[1.5px] transition-all ${
                    isInstalled
                      ? 'bg-[#15803D]/6 border-[#15803D]'
                      : 'bg-[#FAFBF9] border-[#C8D0C5] hover:border-[#1C2127]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border uppercase ${
                          play.type === 'Offense'
                            ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]/40'
                            : 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]/40'
                        }`}>
                          {play.type} • {play.category}
                        </span>
                        <span className="font-tech text-[10px] text-[#4E565E]">{play.formation}</span>
                      </div>
                      <div className="font-heading text-sm font-bold uppercase text-[#14171A]">{play.name}</div>
                      <div className="text-xs text-[#4E565E] mt-1">{play.description}</div>
                      <div className="font-tech text-[11px] text-[#1D4ED8] font-semibold mt-1.5">{play.bonusEffect}</div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleInstall(play)}
                      className={`shrink-0 font-heading text-xs font-bold uppercase px-3 py-1.5 rounded-[2px] border transition-colors flex items-center gap-1 cursor-pointer ${
                        isInstalled
                          ? 'bg-[#C81E35] border-[#C81E35] text-[#FAFBF9] hover:bg-[#14171A]'
                          : installedCount >= maxSlots
                            ? 'bg-[#E7EBE4] border-[#C8D0C5] text-[#737D87] cursor-not-allowed'
                            : 'bg-[#14171A] border-[#14171A] text-[#FAFBF9] hover:bg-[#1D4ED8] hover:border-[#1D4ED8]'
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

      {/* BOTTOM GAMEPLAN ACTION BAR (SIMULATE / PLAY WEEK WITHOUT SCROLLING BACK UP) */}
      <div className="draft-panel border-[#15803D] p-5 flex flex-wrap items-center justify-between gap-4 bg-[#FAFBF9]">
        <div className="space-y-1">
          <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#15803D]">
            WEEK {String(gameplan.week).padStart(2, '0')} CALLSHEET READY // VS {opponentTeam.abbreviation}
          </div>
          <div className="font-heading text-base font-bold uppercase text-[#14171A]">
            {gameplan.personnelPackage.split(' ')[0]} Pers. ({gameplan.offensiveStyle}) • {gameplan.defensivePrimaryCoverage} ({gameplan.defensiveBlitzRate})
          </div>
          <div className="font-tech text-[11px] text-[#4E565E]">
            Playbook Base Split: <strong className="text-[#14171A]">{currentOffPb.baseRunRate ?? 45}% Run / {100 - (currentOffPb.baseRunRate ?? 45)}% Pass</strong> · Sub-Rules Armed: <strong className="text-[#14171A]">{gameplan.activeSubStrategyRuleIds.length}/{maxSubRules}</strong> · Weekly Installs: <strong className="text-[#14171A]">{installedCount}/{maxSlots}</strong>
          </div>
        </div>

        <button
          type="button"
          onClick={onProceedToGameDay}
          className="bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] font-display text-lg font-bold tracking-wider uppercase px-7 py-3.5 rounded-[2px] shadow-[3px_3px_0_rgba(20,23,26,0.28)] flex items-center gap-2 transition-colors cursor-pointer"
        >
          <span>Lock Gameplan &amp; Play Week {gameplan.week}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

    </div>
  );
};

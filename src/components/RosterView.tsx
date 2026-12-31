import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Team } from '../types/team';
import {
  DevTrait,
  Player,
  PlayerAttributes,
  PlayerUpgradeRecord,
  Position,
  formatHeight,
} from '../types/player';
import { Gameplan } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import {
  ATTRIBUTE_LABELS,
  POSITION_UPGRADE_ARCHETYPES,
  applyArchetypeUpgrade,
  ensurePlayerProgression,
  getPlayerCareerPhase,
  getRecommendedArchetypeId,
} from '../engine/progressionEngine';
import {
  DEPTH_CHART_SLOT_COUNTS,
  assignPlayerToDepthSlot,
  buildDefaultDepthChart,
  changePlayerPosition,
  computePositionFitRating,
  ensureTeamDepthChart,
  getRankedCandidatesForPosition,
  moveDepthChartSlot,
} from '../engine/depthChartEngine';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import {
  Sparkles,
  TrendingUp,
  X,
  CheckCircle2,
  Zap,
  ShieldCheck,
  Award,
  ArrowUpRight,
  ChevronUp,
  ChevronDown,
  Users,
  Layers,
  UserPlus,
  Search,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react';

interface RosterViewProps {
  team: Team;
  freeAgents?: Player[];
  gameplan?: Gameplan;
  coach?: CoachProfile;
  currentWeek?: number;
  onUpdateRoster: (updatedRoster: Player[]) => void;
  onUpdateTeam?: (updatedTeam: Team) => void;
  onUpdateCap: (salaryChange: number) => void;
  onSignFreeAgent?: (player: Player) => void;
  onReleaseToFreeAgents?: (player: Player) => void;
}

type RosterSubTab = 'roster' | 'depthChart' | 'freeAgents';

const DEV_TRAIT_STYLES: Record<DevTrait, { short: string; label: string; badge: string }> = {
  'X-Factor': {
    short: 'XF',
    label: 'X-FACTOR',
    badge: 'bg-[#C81E35] text-[#FAFBF9] border-[#C81E35]',
  },
  Superstar: {
    short: 'SS',
    label: 'SUPERSTAR',
    badge: 'bg-[#B45309] text-[#FAFBF9] border-[#B45309]',
  },
  Star: {
    short: 'STAR',
    label: 'STAR',
    badge: 'bg-[#1D4ED8] text-[#FAFBF9] border-[#1D4ED8]',
  },
  Normal: {
    short: 'NORM',
    label: 'NORMAL',
    badge: 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]',
  },
};

const ALL_POSITIONS: Position[] = [
  'QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C',
  'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS',
  'K', 'P',
];

const DEPTH_GROUPS: { title: string; accent: string; positions: Position[] }[] = [
  { title: 'OFFENSE DEPTH CHART', accent: 'text-[#1D4ED8]', positions: ['QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C'] },
  { title: 'DEFENSE DEPTH CHART', accent: 'text-[#C81E35]', positions: ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'] },
  { title: 'SPECIAL TEAMS', accent: 'text-[#B45309]', positions: ['K', 'P'] },
];

function getStarterSlotLabel(pos: Position, idx: number): string {
  if (pos === 'WR') {
    if (idx === 0) return 'WR1 (X)';
    if (idx === 1) return 'WR2 (Z)';
    if (idx === 2) return 'WR3 (SLOT)';
    if (idx === 3) return 'WR4 (4-WIDE)';
  }
  if (pos === 'OT') {
    if (idx === 0) return 'LT (STARTER)';
    if (idx === 1) return 'RT (STARTER)';
  }
  if (pos === 'OG') {
    if (idx === 0) return 'LG (STARTER)';
    if (idx === 1) return 'RG (STARTER)';
  }
  if (pos === 'CB') {
    if (idx === 0) return 'CB1 (SHADOW)';
    if (idx === 1) return 'CB2';
    if (idx === 2) return 'CB3 (NICKEL)';
  }
  if (pos === 'EDGE' && idx < 2) return `EDGE${idx + 1} (STARTER)`;
  if (pos === 'DT' && idx < 2) return `DT${idx + 1} (STARTER)`;
  if (pos === 'LB' && idx < 3) return idx === 0 ? 'MLB1 (MIKE)' : `LB${idx + 1}`;
  if (pos === 'RB' && idx === 0) return 'RB1 (LEAD)';
  if (pos === 'RB' && idx === 1) return 'RB2 (CHANGE)';
  if (pos === 'FB' && idx === 0) return 'FB1 (LEAD)';
  if (pos === 'TE' && idx < 2) return `TE${idx + 1}`;
  if (idx === 0) return `${pos}1 (STARTER)`;
  return `${pos}${idx + 1}`;
}

function getKeyGranularSnippet(p: Player): string {
  const a = p.attributes;
  switch (p.position) {
    case 'QB':
      return `THP ${a.throwPower ?? 75} · THA ${a.throwAccuracy ?? 75} · SPD ${a.speed}`;
    case 'RB':
      return `SPD ${a.speed} · BTK ${a.breakTackle ?? 74} · AGI ${a.agility}`;
    case 'FB':
      return `RBK ${a.runBlock ?? 65} · PBK ${a.passBlock ?? 62} · STR ${a.strength}`;
    case 'WR':
      return `SPD ${a.speed} · RTE ${a.routeRunning ?? 74} · CTH ${a.catching ?? 74}`;
    case 'TE':
      return `CTH ${a.catching ?? 72} · RTE ${a.routeRunning ?? 70} · RBK ${a.runBlock ?? 68}`;
    case 'OT':
    case 'OG':
    case 'C':
      return `PBK ${a.passBlock ?? 72} · RBK ${a.runBlock ?? 72} · STR ${a.strength}`;
    case 'EDGE':
    case 'DT':
      return `PMV ${a.passRush ?? 72} · BSH ${a.blockShedding ?? 72} · SPD ${a.speed}`;
    case 'LB':
      return `TKL ${a.tackle ?? 75} · ZCV ${a.zoneCoverage ?? 70} · SPD ${a.speed}`;
    case 'CB':
      return `MCV ${a.manCoverage ?? 74} · ZCV ${a.zoneCoverage ?? 74} · SPD ${a.speed}`;
    case 'FS':
    case 'SS':
      return `ZCV ${a.zoneCoverage ?? 74} · TKL ${a.tackle ?? 72} · SPD ${a.speed}`;
    case 'K':
    case 'P':
      return `KPW ${a.kickPower ?? 80} · KAC ${a.kickAccuracy ?? 78}`;
  }
}

function getRelevantAttributes(pos: Position): (keyof PlayerAttributes)[] {
  const base: (keyof PlayerAttributes)[] = ['speed', 'strength', 'agility', 'awareness'];
  switch (pos) {
    case 'QB':
      return [...base, 'throwPower', 'throwAccuracy', 'breakTackle', 'carrying'];
    case 'RB':
      return [...base, 'carrying', 'breakTackle', 'catching', 'routeRunning', 'passBlock'];
    case 'FB':
      return [...base, 'runBlock', 'passBlock', 'breakTackle', 'carrying', 'catching', 'routeRunning'];
    case 'WR':
      return [...base, 'routeRunning', 'catching', 'breakTackle', 'carrying'];
    case 'TE':
      return [...base, 'catching', 'routeRunning', 'runBlock', 'passBlock', 'breakTackle'];
    case 'OT':
    case 'OG':
    case 'C':
      return [...base, 'passBlock', 'runBlock'];
    case 'EDGE':
    case 'DT':
      return [...base, 'passRush', 'blockShedding', 'tackle', 'hitPower'];
    case 'LB':
      return [...base, 'tackle', 'hitPower', 'blockShedding', 'passRush', 'zoneCoverage', 'manCoverage'];
    case 'CB':
    case 'FS':
    case 'SS':
      return [...base, 'manCoverage', 'zoneCoverage', 'tackle', 'hitPower', 'catching'];
    case 'K':
    case 'P':
      return [...base, 'kickPower', 'kickAccuracy'];
  }
}

function formatSeasonStats(p: Player): string {
  const s = p.stats;
  if (!s || s.gamesPlayed === 0) return '—';
  if (p.position === 'QB') {
    return `${s.passYards} PYD · ${s.passTDs} TD · ${s.interceptionsThrown} INT`;
  }
  if (p.position === 'RB' || p.position === 'FB') {
    return `${s.rushYards} RYD (${s.rushTDs} TD) · ${s.receptions} REC`;
  }
  if (p.position === 'WR' || p.position === 'TE') {
    const gadget = s.rushYards > 0 ? ` · ${s.rushYards} RYD` : '';
    return `${s.receptions} REC · ${s.recYards} YD · ${s.recTDs} TD${gadget}`;
  }
  if (p.position === 'OT' || p.position === 'OG' || p.position === 'C') {
    return `${s.gamesPlayed} GP (OL Unit)`;
  }
  if (p.position === 'K' || p.position === 'P') {
    return s.fgAtt > 0 ? `${s.fgMade}/${s.fgAtt} FG` : `${s.gamesPlayed} GP`;
  }
  const bits: string[] = [];
  if (s.tackles > 0) bits.push(`${s.tackles} TKL`);
  if (s.sacks > 0) bits.push(`${s.sacks} SCK`);
  if (s.interceptions > 0) bits.push(`${s.interceptions} INT`);
  return bits.length > 0 ? bits.join(' · ') : `${s.gamesPlayed} GP`;
}

/**
 * Re-normalizes depthChartOrder (1, 2, 3...) cleanly within a single position group.
 */
function normalizePositionDepth(roster: Player[], pos: Position): Player[] {
  const inPos = roster
    .filter(p => p.position === pos)
    .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall);
  const orderMap = new Map<string, number>();
  inPos.forEach((p, idx) => orderMap.set(p.id, idx + 1));
  return roster.map(p => (p.position === pos ? { ...p, depthChartOrder: orderMap.get(p.id) ?? p.depthChartOrder } : p));
}

export const RosterView: React.FC<RosterViewProps> = ({
  team,
  freeAgents = [],
  gameplan,
  coach,
  currentWeek = 1,
  onUpdateRoster,
  onUpdateTeam,
  onUpdateCap,
  onSignFreeAgent,
  onReleaseToFreeAgents,
}) => {
  const [subTab, setSubTab] = useState<RosterSubTab>('roster');
  const [filterPos, setFilterPos] = useState<'All' | 'Upgrades' | 'Offense' | 'Defense' | 'ST' | Position>('All');
  const [sortBy, setSortBy] = useState<'upgrades' | 'overall' | 'age' | 'salary'>('upgrades');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [lastUpgradeBanner, setLastUpgradeBanner] = useState<{
    playerName: string;
    record: PlayerUpgradeRecord;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Free Agency filter state
  const [faPosFilter, setFaPosFilter] = useState<'ALL' | Position>('ALL');
  const [faSearch, setFaSearch] = useState<string>('');
  const [faSort, setFaSort] = useState<'overall' | 'age' | 'salary'>('overall');

  const hydratedRoster = useMemo(
    () => team.roster.map(ensurePlayerProgression),
    [team.roster]
  );

  const hydratedTeam = useMemo<Team>(
    () => ({ ...team, roster: hydratedRoster }),
    [team, hydratedRoster]
  );

  const resolvedDepthChart = useMemo(
    () => ensureTeamDepthChart(hydratedTeam),
    [hydratedTeam]
  );

  const rosterById = useMemo(
    () => new Map(hydratedRoster.map(p => [p.id, p])),
    [hydratedRoster]
  );

  const rankedCandidatesByPos = useMemo(() => {
    const map = {} as Record<Position, ReturnType<typeof getRankedCandidatesForPosition>>;
    for (const pos of ALL_POSITIONS) {
      map[pos] = getRankedCandidatesForPosition(hydratedRoster, pos);
    }
    return map;
  }, [hydratedRoster]);

  const commitTeamUpdate = (nextTeam: Team) => {
    if (onUpdateTeam) {
      onUpdateTeam(nextTeam);
    } else {
      onUpdateRoster(nextTeam.roster);
    }
  };

  const hydratedFreeAgents = useMemo(
    () => freeAgents.map(ensurePlayerProgression),
    [freeAgents]
  );

  const playersWithUpgrades = useMemo(
    () => hydratedRoster.filter(p => (p.upgradePoints ?? 0) > 0),
    [hydratedRoster]
  );

  const totalUpgradePoints = useMemo(
    () => hydratedRoster.reduce((sum, p) => sum + (p.upgradePoints ?? 0), 0),
    [hydratedRoster]
  );

  const selectedPlayer = useMemo(
    () => (selectedPlayerId ? hydratedRoster.find(p => p.id === selectedPlayerId) || null : null),
    [hydratedRoster, selectedPlayerId]
  );

  const offensePositions: Position[] = ['QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C'];
  const defensePositions: Position[] = ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'];
  const stPositions: Position[] = ['K', 'P'];

  const filtered = hydratedRoster
    .filter(p => {
      if (filterPos === 'All') return true;
      if (filterPos === 'Upgrades') return (p.upgradePoints ?? 0) > 0;
      if (filterPos === 'Offense') return offensePositions.includes(p.position);
      if (filterPos === 'Defense') return defensePositions.includes(p.position);
      if (filterPos === 'ST') return stPositions.includes(p.position);
      return p.position === filterPos;
    })
    .sort((a, b) => {
      if (sortBy === 'upgrades') {
        const upDiff = (b.upgradePoints ?? 0) - (a.upgradePoints ?? 0);
        if (upDiff !== 0) return upDiff;
        return b.overall - a.overall;
      }
      if (sortBy === 'overall') return b.overall - a.overall;
      if (sortBy === 'age') return a.age - b.age;
      if (sortBy === 'salary') return b.contract.salaryPerYear - a.contract.salaryPerYear;
      return 0;
    });

  const filteredFreeAgents = useMemo(() => {
    const q = faSearch.trim().toLowerCase();
    return hydratedFreeAgents
      .filter(p => {
        if (faPosFilter !== 'ALL' && p.position !== faPosFilter) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.college?.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (faSort === 'overall') return b.overall - a.overall;
        if (faSort === 'age') return a.age - b.age;
        return a.contract.salaryPerYear - b.contract.salaryPerYear;
      });
  }, [hydratedFreeAgents, faPosFilter, faSearch, faSort]);

  const handleAssignDepthSlot = (pos: Position, slotIndex: number, playerId: string) => {
    if (!playerId) return;
    const picked = rosterById.get(playerId);
    if (!picked) return;
    const nextTeam = assignPlayerToDepthSlot(hydratedTeam, pos, slotIndex, playerId);
    commitTeamUpdate(nextTeam);
    const outOfPosNote = picked.position !== pos ? ` (out-of-position from ${picked.position})` : '';
    setStatusNotice(
      `Depth Chart Updated: ${picked.name}${outOfPosNote} assigned to ${getStarterSlotLabel(pos, slotIndex)}.`
    );
  };

  const handleMoveDepthSlot = (pos: Position, slotIndex: number, direction: 'up' | 'down') => {
    const ids = resolvedDepthChart[pos] || [];
    const movedPlayer = rosterById.get(ids[slotIndex]);
    const swapIdx = direction === 'up' ? slotIndex - 1 : slotIndex + 1;
    if (!movedPlayer || swapIdx < 0 || swapIdx >= ids.length) return;
    const nextTeam = moveDepthChartSlot(hydratedTeam, pos, slotIndex, direction);
    commitTeamUpdate(nextTeam);
    setStatusNotice(
      `Depth Chart Updated: ${movedPlayer.name} moved to ${getStarterSlotLabel(pos, swapIdx)}.`
    );
  };

  const handleAutoSortDepthChart = () => {
    let updatedRoster = [...hydratedRoster];
    for (const pos of ALL_POSITIONS) {
      const sorted = updatedRoster
        .filter(p => p.position === pos)
        .sort((a, b) => b.overall - a.overall);
      const map = new Map<string, number>();
      sorted.forEach((p, idx) => map.set(p.id, idx + 1));
      updatedRoster = updatedRoster.map(p => (p.position === pos ? { ...p, depthChartOrder: map.get(p.id) ?? p.depthChartOrder } : p));
    }
    const nextChart = buildDefaultDepthChart(updatedRoster);
    commitTeamUpdate({
      ...hydratedTeam,
      roster: updatedRoster,
      depthChart: nextChart,
    });
    setStatusNotice('Depth Chart auto-sorted by best rating at every position (backup TE/RB fills FB if no natural FB is rostered).');
  };

  const handleChangePlayerPosition = (player: Player, newPosition: Position) => {
    if (player.position === newPosition) return;
    const oldPosition = player.position;
    const oldOverall = player.overall;
    const nextTeam = changePlayerPosition(hydratedTeam, player.id, newPosition);
    const updatedPlayer = nextTeam.roster.find(p => p.id === player.id);
    const newOverall = updatedPlayer?.overall ?? oldOverall;
    commitTeamUpdate(nextTeam);
    setStatusNotice(
      `Position Changed: ${player.name} moved from ${oldPosition} → ${newPosition} (OVR ${oldOverall} → ${newOverall} · all individual skill ratings unchanged).`
    );
  };

  const handleCutPlayer = (player: Player) => {
    if (confirm(`Are you sure you want to release ${player.name} (${player.position}, ${player.overall} OVR) to Free Agency?`)) {
      if (onReleaseToFreeAgents) {
        onReleaseToFreeAgents(player);
      } else {
        const remaining = hydratedRoster.filter(p => p.id !== player.id);
        onUpdateRoster(normalizePositionDepth(remaining, player.position));
        onUpdateCap(-player.contract.salaryPerYear);
      }
      if (selectedPlayerId === player.id) setSelectedPlayerId(null);
      setStatusNotice(`Released ${player.name} (${player.position}) to Free Agency (+$${player.contract.salaryPerYear.toFixed(1)}M cap space).`);
    }
  };

  const handleSignFA = (fa: Player) => {
    if (team.capInfo.availableCap < fa.contract.salaryPerYear) {
      setStatusNotice(`Insufficient cap space ($${team.capInfo.availableCap.toFixed(1)}M available) to sign ${fa.name} ($${fa.contract.salaryPerYear.toFixed(1)}M/yr).`);
      return;
    }
    if (onSignFreeAgent) {
      onSignFreeAgent(fa);
      setStatusNotice(`Signed Free Agent ${fa.name} (${fa.position}, ${fa.overall} OVR) to a 1-year / $${fa.contract.salaryPerYear.toFixed(1)}M contract!`);
    }
  };

  const handleExtendContract = (player: Player) => {
    const addedYears = 3;
    const newSalary = Math.round((player.overall >= 90 ? player.overall * 0.35 : player.overall * 0.18) * 10) / 10;

    if (team.capInfo.availableCap < newSalary - player.contract.salaryPerYear) {
      alert('Insufficient salary cap space to sign this contract extension!');
      return;
    }

    const updated = hydratedRoster.map(p => {
      if (p.id === player.id) {
        return {
          ...p,
          contract: {
            salaryPerYear: newSalary,
            yearsRemaining: player.contract.yearsRemaining + addedYears,
            guaranteed: Math.round(newSalary * addedYears * 0.6 * 10) / 10,
            totalValue: Math.round(newSalary * (player.contract.yearsRemaining + addedYears) * 10) / 10,
          },
          morale: Math.min(100, p.morale + 15),
        };
      }
      return p;
    });

    onUpdateRoster(updated);
    onUpdateCap(newSalary - player.contract.salaryPerYear);
    setStatusNotice(`Extended ${player.name} for +${addedYears} years at $${newSalary.toFixed(1)}M/yr.`);
  };

  const handleSpendUpgrade = (player: Player, archetypeId: string) => {
    const res = applyArchetypeUpgrade(player, archetypeId, currentWeek, gameplan);
    if (!res) return;

    const updatedRoster = hydratedRoster.map(p =>
      p.id === player.id ? res.updatedPlayer : p
    );
    onUpdateRoster(updatedRoster);
    setLastUpgradeBanner({ playerName: player.name, record: res.record });
    setStatusNotice(null);
  };

  const handleAutoDevelopAll = () => {
    if (totalUpgradePoints <= 0) return;
    let spentCount = 0;
    let schemeFitsUnlocked = 0;
    const updatedRoster = hydratedRoster.map(p => {
      let cur = p;
      while ((cur.upgradePoints ?? 0) > 0) {
        const recId = getRecommendedArchetypeId(cur, gameplan);
        const applied = applyArchetypeUpgrade(cur, recId, currentWeek, gameplan);
        if (!applied) break;
        cur = applied.updatedPlayer;
        spentCount++;
        if (applied.record.schemeFitUpgraded) schemeFitsUnlocked++;
      }
      return cur;
    });

    onUpdateRoster(updatedRoster);
    setStatusNotice(
      `Applied ${spentCount} Scheme-Fit Upgrade Point${spentCount === 1 ? '' : 's'} across your roster${
        schemeFitsUnlocked > 0 ? ` (${schemeFitsUnlocked} Scheme Fit upgrade${schemeFitsUnlocked === 1 ? '' : 's'} unlocked!)` : '.'
      }`
    );
  };

  const latestChangedAttrSet = useMemo(() => {
    if (!selectedPlayer || !lastUpgradeBanner || lastUpgradeBanner.playerName !== selectedPlayer.name) {
      return new Map<string, number>();
    }
    const m = new Map<string, number>();
    for (const c of lastUpgradeBanner.record.changes) {
      m.set(c.attribute, c.delta);
    }
    return m;
  }, [selectedPlayer, lastUpgradeBanner]);

  return (
    <div className="space-y-5 pb-12">
      {/* Roster, Depth Chart & Free Agency Header */}
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <TeamWatermark
          team={team}
          opacity={0.055}
          className="absolute -right-6 -top-8 w-64 h-64"
        />
        <div className="flex items-center gap-3.5 relative z-10">
          <TeamLogo team={team} size="xl" />
          <div>
            <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              {team.abbreviation} FRONT OFFICE // FULL {hydratedRoster.length}-MAN ROSTER · MADDEN NFL 27
            </span>
            <h2 className="font-display text-3xl font-bold text-[#14171A] leading-none mt-0.5">
              {team.name} — ROSTER, DEPTH CHART &amp; FREE AGENTS
            </h2>
            <p className="text-xs text-[#4E565E] mt-1">
              Manage your full 53-man roster, reorder any depth chart slot, develop players via weekly XP, and sign in-season Free Agents.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10">
          <div className={`border-[1.5px] rounded-[2px] px-3.5 py-2 ${
            totalUpgradePoints > 0
              ? 'bg-[#15803D]/10 border-[#15803D]'
              : 'bg-[#F2F4F0] border-[#1C2127]'
          }`}>
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Upgrades Ready</div>
            <div className={`font-tech text-base font-bold ${totalUpgradePoints > 0 ? 'text-[#15803D]' : 'text-[#14171A]'}`}>
              {totalUpgradePoints} PT{totalUpgradePoints === 1 ? '' : 'S'} ({playersWithUpgrades.length})
            </div>
          </div>
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-3.5 py-2">
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Roster</div>
            <div className="font-tech text-base font-bold text-[#14171A]">{hydratedRoster.length} / 53</div>
          </div>
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-3.5 py-2">
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Cap Space</div>
            <div className="font-tech text-base font-bold text-[#15803D]">${team.capInfo.availableCap.toFixed(1)}M</div>
          </div>
        </div>
      </div>

      {/* 3 Primary Sub-Tabs: Active Roster | Depth Chart | Free Agents */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#E7EBE4] border-[1.5px] border-[#1C2127] rounded-[2px] p-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('roster')}
            className={`px-4 py-2 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider border flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'roster'
                ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A] shadow-[2px_2px_0_rgba(29,78,216,0.4)]'
                : 'bg-[#FAFBF9] text-[#14171A] border-[#1C2127]/40 hover:border-[#1C2127]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Active Roster &amp; Dev ({hydratedRoster.length})</span>
            {totalUpgradePoints > 0 && (
              <span className={`font-tech text-[9px] font-bold px-1.5 py-0.2 rounded-[2px] ${
                subTab === 'roster' ? 'bg-[#15803D] text-[#FAFBF9]' : 'bg-[#15803D]/15 text-[#15803D]'
              }`}>
                +{totalUpgradePoints} UP
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('depthChart')}
            className={`px-4 py-2 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider border flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'depthChart'
                ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A] shadow-[2px_2px_0_rgba(200,30,53,0.4)]'
                : 'bg-[#FAFBF9] text-[#14171A] border-[#1C2127]/40 hover:border-[#1C2127]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Editable Depth Chart</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('freeAgents')}
            className={`px-4 py-2 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider border flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'freeAgents'
                ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A] shadow-[2px_2px_0_rgba(21,128,61,0.45)]'
                : 'bg-[#FAFBF9] text-[#14171A] border-[#1C2127]/40 hover:border-[#1C2127]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Free Agents ({hydratedFreeAgents.length})</span>
          </button>
        </div>

        {subTab === 'depthChart' && (
          <button
            type="button"
            onClick={handleAutoSortDepthChart}
            className="px-3 py-1.5 rounded-[2px] bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border border-[#1C2127] font-heading text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Auto-Sort Best Lineup</span>
          </button>
        )}
      </div>

      {/* Inline Status Notice */}
      {statusNotice && (
        <div className="bg-[#1D4ED8]/8 border border-[#1D4ED8] rounded-[2px] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#14171A] font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[#4E565E] hover:text-[#14171A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 1: ACTIVE ROSTER & PLAYER DEVELOPMENT                         */}
      {/* ===================================================================== */}
      {subTab === 'roster' && (
        <>
          {totalUpgradePoints > 0 && (
            <div className="bg-[#15803D]/8 border-[1.5px] border-[#15803D] rounded-[2px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[2px] bg-[#15803D] text-[#FAFBF9] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    {playersWithUpgrades.length} Player{playersWithUpgrades.length === 1 ? '' : 's'} Ready for Archetype Upgrades ({totalUpgradePoints} Point{totalUpgradePoints === 1 ? '' : 's'})
                  </div>
                  <div className="text-[11px] text-[#4E565E]">
                    Click any highlighted player to choose their Scheme Archetype bucket, or auto-develop along your current playbook.
                    {coach?.skills['lead_t4'] && (
                      <span className="ml-1.5 font-tech font-bold text-[#1D4ED8]">[PLAYER DEVELOPER ACTIVE: +25% XP &lt;25]</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFilterPos('Upgrades');
                    setSortBy('upgrades');
                  }}
                  className="px-3 py-1.5 rounded-[2px] bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border border-[#1C2127] font-heading text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Show Ready ({playersWithUpgrades.length})
                </button>
                <button
                  type="button"
                  onClick={handleAutoDevelopAll}
                  className="px-3 py-1.5 rounded-[2px] bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] font-heading text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-Develop All (Scheme Fit)</span>
                </button>
              </div>
            </div>
          )}

          {/* Filter and Sorting Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'All', label: `All (${hydratedRoster.length})` },
                { id: 'Upgrades', label: `Upgrades Ready (${playersWithUpgrades.length})` },
                { id: 'Offense', label: 'Offense' },
                { id: 'Defense', label: 'Defense' },
                { id: 'ST', label: 'ST' },
              ] as const).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterPos(tab.id)}
                  className={`px-3 py-1.5 rounded-[2px] text-xs font-heading font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                    filterPos === tab.id
                      ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                      : tab.id === 'Upgrades' && playersWithUpgrades.length > 0
                      ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/50 hover:bg-[#15803D] hover:text-[#FAFBF9]'
                      : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5] hover:text-[#14171A] hover:border-[#1C2127]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}

              <select
                value={ALL_POSITIONS.includes(filterPos as Position) ? filterPos : ''}
                onChange={(e) => setFilterPos((e.target.value || 'All') as any)}
                className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] px-2.5 py-1.5 text-xs text-[#14171A] font-semibold"
              >
                <option value="">By Position...</option>
                {ALL_POSITIONS.map(pos => (
                  <option key={pos} value={pos}>
                    {pos} ({hydratedRoster.filter(p => p.position === pos).length})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#4E565E]">
              <span className="font-tech uppercase text-[10px] font-bold">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] px-2.5 py-1 text-xs text-[#14171A] font-semibold"
              >
                <option value="upgrades">Upgrades Ready First</option>
                <option value="overall">Overall Rating (OVR)</option>
                <option value="age">Age (Youngest first)</option>
                <option value="salary">Salary ($/year)</option>
              </select>
            </div>
          </div>

          {/* Active Roster Table */}
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#E7EBE4] text-[#4E565E] font-tech font-bold uppercase tracking-wider text-[10px] border-b border-[#1C2127]">
                  <tr>
                    <th className="py-3 px-3">Depth</th>
                    <th className="py-3 px-3">Player</th>
                    <th className="py-3 px-2.5">Pos</th>
                    <th className="py-3 px-2.5">Age</th>
                    <th className="py-3 px-2.5 text-center">OVR / PHASE</th>
                    <th className="py-3 px-3">Dev &amp; Weekly XP</th>
                    <th className="py-3 px-3">Season Stats</th>
                    <th className="py-3 px-3">Scheme Fit</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8D0C5]">
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-xs text-[#4E565E]">
                        {filterPos === 'Upgrades'
                          ? 'No players currently have unspent Upgrade Points. Simulate games to earn stat-based Weekly Player XP!'
                          : 'No players match this filter.'}
                      </td>
                    </tr>
                  )}
                  {filtered.map(player => {
                    const devTrait = player.devTrait || 'Normal';
                    const devStyle = DEV_TRAIT_STYLES[devTrait];
                    const xp = player.xp ?? 0;
                    const xpReq = player.xpToNextUpgrade ?? 1500;
                    const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpReq)) * 100));
                    const upPts = player.upgradePoints ?? 0;

                    return (
                      <tr
                        key={player.id}
                        onClick={() => {
                          setSelectedPlayerId(player.id);
                          setLastUpgradeBanner(null);
                        }}
                        className={`transition-colors cursor-pointer ${
                          upPts > 0
                            ? 'bg-[#15803D]/[0.04] hover:bg-[#15803D]/[0.09]'
                            : 'hover:bg-[#F2F4F0]'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-black">
                          <span className={`font-tech px-2 py-0.5 rounded-[2px] text-[10px] font-bold ${
                            player.depthChartOrder === 1
                              ? 'bg-[#15803D]/15 text-[#15803D] border border-[#15803D]/35'
                              : 'bg-[#F2F4F0] text-[#4E565E] border border-[#C8D0C5]'
                          }`}>
                            #{player.depthChartOrder}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 font-bold text-[#14171A]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>{player.name}</span>
                            <span className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] border ${devStyle.badge}`}>
                              {devStyle.short}
                            </span>
                          </div>
                          <div className="font-tech text-[10px] text-[#4E565E]">
                            {formatHeight(player.heightInches)} · {player.weightLbs} lbs · ${player.contract.salaryPerYear.toFixed(1)}M ({player.contract.yearsRemaining}y)
                          </div>
                        </td>

                        <td className="py-2.5 px-2.5 font-tech font-bold text-[#1D4ED8]">{player.position}</td>
                        <td className="py-2.5 px-2.5 font-tech text-[#14171A]">{player.age}</td>

                        <td className="py-2.5 px-2.5 text-center">
                          {(() => {
                            const phaseInfo = getPlayerCareerPhase(player.position, player.age);
                            const phaseStyle =
                              phaseInfo.phase === 'RISING'
                                ? 'text-[#15803D] bg-[#15803D]/10 border-[#15803D]/35'
                                : phaseInfo.phase === 'PRIME'
                                  ? 'text-[#1D4ED8] bg-[#1D4ED8]/10 border-[#1D4ED8]/35'
                                  : phaseInfo.phase === 'VETERAN'
                                    ? 'text-[#B45309] bg-[#B45309]/10 border-[#B45309]/35'
                                    : 'text-[#C81E35] bg-[#C81E35]/10 border-[#C81E35]/35';
                            return (
                              <div className="inline-flex items-center gap-1.5" title={phaseInfo.summary}>
                                <span className={`font-tech font-bold text-xs px-2 py-0.5 rounded-[2px] ${
                                  player.overall >= 90 ? 'text-[#B45309] bg-[#B45309]/10' :
                                  player.overall >= 80 ? 'text-[#15803D] bg-[#15803D]/10' :
                                  'text-[#14171A] bg-[#F2F4F0]'
                                }`}>
                                  {player.overall}
                                </span>
                                <span className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] border ${phaseStyle}`}>
                                  {phaseInfo.phase === 'VETERAN' ? 'VET' : phaseInfo.phase === 'DECLINING' ? 'WEAR' : phaseInfo.phase}
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        <td className="py-2.5 px-3 min-w-[140px]">
                          <div className="flex items-center justify-between gap-2 font-tech text-[10px] mb-1">
                            <span className="text-[#4E565E]">{xp}/{xpReq} XP</span>
                            {upPts > 0 && (
                              <span className="font-bold text-[#15803D]">+{upPts} READY</span>
                            )}
                          </div>
                          <div className="w-full h-1.5 bg-[#E7EBE4] rounded-[1px] overflow-hidden border border-[#C8D0C5]">
                            <div
                              className={`h-full transition-all ${upPts > 0 ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'}`}
                              style={{ width: `${upPts > 0 ? 100 : xpPct}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-2.5 px-3 font-tech text-[10px] text-[#4E565E] whitespace-nowrap">
                          {formatSeasonStats(player)}
                        </td>

                        <td className="py-2.5 px-3">
                          <span className={`font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border ${
                            player.schemeFit === 'Scheme Fit'
                              ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/35'
                              : player.schemeFit === 'Poor Fit'
                              ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]/35'
                              : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5]'
                          }`}>
                            {player.schemeFit}
                          </span>
                        </td>

                        <td
                          className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPlayerId(player.id);
                              setLastUpgradeBanner(null);
                            }}
                            className={`font-heading text-[11px] font-bold uppercase px-2.5 py-1 rounded-[2px] border transition-colors cursor-pointer ${
                              upPts > 0
                                ? 'bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] border-[#15803D]'
                                : 'bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border-[#1C2127]'
                            }`}
                          >
                            {upPts > 0 ? `Upgrade (+${upPts})` : 'Develop'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExtendContract(player)}
                            className="font-tech text-[10px] font-bold bg-[#1D4ED8]/10 hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-[#FAFBF9] border border-[#1D4ED8]/35 px-2 py-1 rounded-[2px] transition-colors cursor-pointer"
                            title="Extend Contract"
                          >
                            Extend
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCutPlayer(player)}
                            className="font-tech text-[10px] font-bold bg-[#C81E35]/8 hover:bg-[#C81E35] text-[#C81E35] hover:text-[#FAFBF9] border border-[#C81E35]/35 px-2 py-1 rounded-[2px] transition-colors cursor-pointer"
                            title="Release Player to Free Agency"
                          >
                            Cut
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: EDITABLE DEPTH CHART (ANY PLAYER IN ANY SLOT)              */}
      {/* ===================================================================== */}
      {subTab === 'depthChart' && (
        <div className="space-y-6">
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-4 py-3 text-xs text-[#4E565E] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#14171A] font-heading uppercase">Open Depth Chart Control:</strong> Assign <strong className="text-[#14171A]">any player on your roster</strong> to any depth chart slot via the dropdown (sorted highest-rated fit first) or click <strong className="text-[#14171A]">▲ / ▼</strong> to reorder. Teams without a natural <strong className="text-[#14171A]">FB</strong> automatically slot their highest-rated backup <strong className="text-[#14171A]">TE</strong> or <strong className="text-[#14171A]">RB</strong> at FB1.
            </span>
          </div>

          {DEPTH_GROUPS.map(group => (
            <div key={group.title} className="space-y-3">
              <div className={`font-display text-xl font-bold tracking-wider ${group.accent} border-b-[1.5px] border-[#1C2127] pb-1`}>
                {group.title}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.positions.map(pos => {
                  const slotIds = resolvedDepthChart[pos] || [];
                  const slotPlayers = slotIds
                    .map(id => rosterById.get(id))
                    .filter((p): p is Player => Boolean(p));
                  const naturalCount = hydratedRoster.filter(p => p.position === pos).length;
                  const candidates = rankedCandidatesByPos[pos] || [];
                  const visibleSlotCount = Math.max(DEPTH_CHART_SLOT_COUNTS[pos], slotPlayers.length);

                  return (
                    <div
                      key={pos}
                      className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] overflow-hidden shadow-[2px_2px_0_rgba(20,23,26,0.06)]"
                    >
                      <div className="bg-[#E7EBE4] border-b border-[#1C2127] px-3.5 py-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
                            {pos} DEPTH
                          </span>
                          <span className="font-tech text-[9px] text-[#4E565E]">
                            ({naturalCount} NAT)
                          </span>
                        </div>
                        {pos === 'FB' && naturalCount === 0 ? (
                          <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#B45309]/12 text-[#B45309] border border-[#B45309]/40">
                            BACKUP TE/RB FILL
                          </span>
                        ) : (
                          <span className="font-tech text-[9px] uppercase text-[#4E565E]">
                            ANY PLAYER · HIGHEST FIRST
                          </span>
                        )}
                      </div>

                      <div className="divide-y divide-[#C8D0C5]">
                        {Array.from({ length: visibleSlotCount }, (_, idx) => {
                          const p = slotPlayers[idx] || null;
                          const isKeyStarter =
                            idx === 0 ||
                            ((pos === 'WR' || pos === 'OT' || pos === 'OG' || pos === 'EDGE' || pos === 'DT' || pos === 'LB' || pos === 'CB') && idx === 1) ||
                            ((pos === 'WR' || pos === 'CB') && idx === 2);
                          const isOutOfPos = p ? p.position !== pos : false;
                          const slotRating = p
                            ? computePositionFitRating(pos, p.attributes, p.position, p.overall)
                            : 0;

                          return (
                            <div
                              key={`${pos}_slot_${idx}`}
                              className={`px-3 py-2 space-y-1.5 ${
                                isKeyStarter ? 'bg-[#FAFBF9]' : 'bg-[#F2F4F0]/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] shrink-0 ${
                                      isKeyStarter
                                        ? 'bg-[#14171A] text-[#FAFBF9]'
                                        : 'bg-[#E7EBE4] text-[#4E565E]'
                                    }`}
                                  >
                                    {getStarterSlotLabel(pos, idx)}
                                  </span>
                                  {p && isOutOfPos && (
                                    <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/35 shrink-0">
                                      {pos === 'FB' && (p.position === 'TE' || p.position === 'RB')
                                        ? `BACKUP ${p.position}`
                                        : `FROM ${p.position}`}
                                    </span>
                                  )}
                                  {p && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedPlayerId(p.id);
                                        setLastUpgradeBanner(null);
                                      }}
                                      className="font-tech text-[10px] font-bold text-[#1D4ED8] hover:underline truncate cursor-pointer"
                                      title="Inspect player ratings or change position"
                                    >
                                      {slotRating} FIT
                                    </button>
                                  )}
                                </div>

                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || !p}
                                    onClick={() => handleMoveDepthSlot(pos, idx, 'up')}
                                    className="p-0.5 rounded-[2px] border border-[#C8D0C5] bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] disabled:opacity-30 disabled:cursor-not-allowed text-[#14171A] transition-colors cursor-pointer"
                                    title="Move Up Depth Chart"
                                    aria-label={`Move ${pos} slot ${idx + 1} up`}
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx >= slotPlayers.length - 1 || !p}
                                    onClick={() => handleMoveDepthSlot(pos, idx, 'down')}
                                    className="p-0.5 rounded-[2px] border border-[#C8D0C5] bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] disabled:opacity-30 disabled:cursor-not-allowed text-[#14171A] transition-colors cursor-pointer"
                                    title="Move Down Depth Chart"
                                    aria-label={`Move ${pos} slot ${idx + 1} down`}
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Open Roster Dropdown (Highest Ranked First for this Position) */}
                              <select
                                value={p?.id || ''}
                                onChange={e => handleAssignDepthSlot(pos, idx, e.target.value)}
                                className="w-full bg-[#FAFBF9] border border-[#1C2127]/45 hover:border-[#1C2127] focus:border-[#1D4ED8] focus:outline-none rounded-[2px] px-2 py-1 text-[11px] font-tech font-bold text-[#14171A] cursor-pointer"
                              >
                                {!p && <option value="">— Select Any Roster Player —</option>}
                                {candidates.map(c => (
                                  <option key={c.player.id} value={c.player.id}>
                                    {c.slotRating} · {c.player.name} ({c.player.position} · {c.player.overall} OVR)
                                  </option>
                                ))}
                              </select>

                              {p && (
                                <div className="font-tech text-[10px] text-[#4E565E] flex items-center justify-between gap-2">
                                  <span className="truncate">{getKeyGranularSnippet(p)}</span>
                                  <span className="shrink-0 font-bold text-[#14171A]">OVR {p.overall}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: IN-SEASON FREE AGENTS MARKET                               */}
      {/* ===================================================================== */}
      {subTab === 'freeAgents' && (
        <div className="space-y-4">
          {/* Position Filter Bar + Search + Sort */}
          <div className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', ...ALL_POSITIONS] as const).map(pos => {
                const count =
                  pos === 'ALL'
                    ? hydratedFreeAgents.length
                    : hydratedFreeAgents.filter(p => p.position === pos).length;
                return (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setFaPosFilter(pos)}
                    className={`px-2.5 py-1 rounded-[2px] font-tech text-[10px] font-bold uppercase border transition-colors cursor-pointer ${
                      faPosFilter === pos
                        ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                        : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5] hover:text-[#14171A] hover:border-[#1C2127]'
                    }`}
                  >
                    {pos} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#C8D0C5]">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-3.5 h-3.5 text-[#4E565E] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={faSearch}
                  onChange={e => setFaSearch(e.target.value)}
                  placeholder="Search free agent by name or college..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] text-xs text-[#14171A] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="font-tech text-[11px] text-[#4E565E]">
                  AVAILABLE CAP: <strong className="text-[#15803D]">${team.capInfo.availableCap.toFixed(1)}M</strong>
                </span>
                <select
                  value={faSort}
                  onChange={e => setFaSort(e.target.value as any)}
                  className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] px-2.5 py-1 text-xs text-[#14171A] font-semibold"
                >
                  <option value="overall">Highest OVR</option>
                  <option value="age">Youngest First</option>
                  <option value="salary">Lowest Asking Salary</option>
                </select>
              </div>
            </div>
          </div>

          {/* Free Agent Table */}
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#E7EBE4] text-[#4E565E] font-tech font-bold uppercase tracking-wider text-[10px] border-b border-[#1C2127]">
                  <tr>
                    <th className="py-3 px-3">Free Agent</th>
                    <th className="py-3 px-2.5">Pos</th>
                    <th className="py-3 px-2.5">Age</th>
                    <th className="py-3 px-2.5 text-center">OVR / PHASE</th>
                    <th className="py-3 px-3">Key Matchup Ratings</th>
                    <th className="py-3 px-3">1-Yr Asking</th>
                    <th className="py-3 px-3 text-right">Sign</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8D0C5]">
                  {filteredFreeAgents.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-[#4E565E]">
                        No free agents match your current filter.
                      </td>
                    </tr>
                  )}
                  {filteredFreeAgents.slice(0, 80).map(fa => {
                    const devTrait = fa.devTrait || 'Normal';
                    const devStyle = DEV_TRAIT_STYLES[devTrait];
                    const canAfford = team.capInfo.availableCap >= fa.contract.salaryPerYear;

                    return (
                      <tr key={fa.id} className="hover:bg-[#F2F4F0] transition-colors">
                        <td className="py-2.5 px-3 font-bold text-[#14171A]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>{fa.name}</span>
                            <span className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] border ${devStyle.badge}`}>
                              {devStyle.short}
                            </span>
                          </div>
                          <div className="font-tech text-[10px] text-[#4E565E]">
                            {formatHeight(fa.heightInches)} · {fa.weightLbs} lbs · {fa.college}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 font-tech font-bold text-[#1D4ED8]">{fa.position}</td>
                        <td className="py-2.5 px-2.5 font-tech text-[#14171A]">{fa.age}</td>
                        <td className="py-2.5 px-2.5 text-center">
                          {(() => {
                            const faPhase = getPlayerCareerPhase(fa.position, fa.age);
                            return (
                              <div className="inline-flex items-center gap-1.5" title={faPhase.summary}>
                                <span className={`font-tech font-bold text-xs px-2 py-0.5 rounded-[2px] ${
                                  fa.overall >= 80 ? 'text-[#15803D] bg-[#15803D]/10' : 'text-[#14171A] bg-[#F2F4F0]'
                                }`}>
                                  {fa.overall}
                                </span>
                                <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#4E565E] border border-[#C8D0C5]">
                                  {faPhase.phase === 'VETERAN' ? 'VET' : faPhase.phase === 'DECLINING' ? 'WEAR' : faPhase.phase}
                                </span>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-2.5 px-3 font-tech text-[11px] text-[#14171A]">
                          {getKeyGranularSnippet(fa)}
                        </td>
                        <td className="py-2.5 px-3 font-tech text-xs font-bold text-[#14171A]">
                          ${fa.contract.salaryPerYear.toFixed(1)}M / 1yr
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleSignFA(fa)}
                            className={`font-heading text-[11px] font-bold uppercase px-3 py-1.5 rounded-[2px] transition-colors ${
                              canAfford
                                ? 'bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] cursor-pointer'
                                : 'bg-[#E7EBE4] text-[#737D87] border border-[#C8D0C5] cursor-not-allowed'
                            }`}
                          >
                            {canAfford ? 'Sign Player' : 'Over Cap'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredFreeAgents.length > 80 && (
              <div className="bg-[#E7EBE4] px-4 py-2 font-tech text-[10px] text-[#4E565E] text-center border-t border-[#C8D0C5]">
                Showing top 80 of {filteredFreeAgents.length} matching free agents — use position pills or search to narrow further.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MADDEN-STYLE PLAYER DEVELOPMENT & ARCHETYPE UPGRADE MODAL (PORTALED ABOVE STICKY HEADER) */}
      {selectedPlayer && (() => {
        const devTrait = selectedPlayer.devTrait || 'Normal';
        const devStyle = DEV_TRAIT_STYLES[devTrait];
        const xp = selectedPlayer.xp ?? 0;
        const xpReq = selectedPlayer.xpToNextUpgrade ?? 1500;
        const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpReq)) * 100));
        const upPts = selectedPlayer.upgradePoints ?? 0;
        const buckets = POSITION_UPGRADE_ARCHETYPES[selectedPlayer.position] || [];
        const recommendedId = getRecommendedArchetypeId(selectedPlayer, gameplan);
        const relevantAttrs = getRelevantAttributes(selectedPlayer.position);
        const selectedPhase = getPlayerCareerPhase(selectedPlayer.position, selectedPlayer.age);

        return createPortal(
          <div
            className="fixed inset-0 z-[100] bg-[#14171A]/70 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setSelectedPlayerId(null)}
          >
            <div
              className="bg-[#FAFBF9] border-[2px] border-[#1C2127] rounded-[2px] shadow-[8px_8px_0_rgba(20,23,26,0.3)] w-full max-w-4xl max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="bg-[#E7EBE4] border-b-[1.5px] border-[#1C2127] px-5 py-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                      {selectedPlayer.position} #{selectedPlayer.depthChartOrder}
                    </span>
                    <span className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] border ${devStyle.badge}`}>
                      {devStyle.label} DEV
                    </span>
                    <span className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] border ${
                      selectedPlayer.schemeFit === 'Scheme Fit'
                        ? 'bg-[#15803D]/15 text-[#15803D] border-[#15803D]/40'
                        : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5]'
                    }`}>
                      {selectedPlayer.schemeFit}
                    </span>
                    <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] bg-[#FAFBF9] text-[#1D4ED8] border border-[#1D4ED8]/40">
                      {selectedPhase.phase} ({selectedPlayer.position} WEAR {selectedPhase.physicalDeclineAge}+)
                    </span>
                    <span className="font-tech text-[10px] text-[#4E565E]">
                      AGE {selectedPlayer.age} · {formatHeight(selectedPlayer.heightInches)} · {selectedPlayer.weightLbs} LBS · {selectedPlayer.college}
                    </span>
                  </div>
                  <h3 className="font-display text-3xl font-bold text-[#14171A] leading-tight mt-1">
                    {selectedPlayer.name}
                  </h3>
                  <p className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                    {selectedPhase.summary}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-tech text-[10px] uppercase text-[#4E565E]">CURRENT OVR</div>
                    <div className="font-display text-2xl font-bold text-[#14171A] leading-none">
                      {selectedPlayer.overall} <span className="text-xs font-tech text-[#15803D]">UNCAPPED</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlayerId(null)}
                    className="p-1.5 rounded-[2px] bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border border-[#1C2127] transition-colors cursor-pointer"
                    aria-label="Close Player Development"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* Position Change Bar (All Ratings Stay Identical) */}
                <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ArrowLeftRight className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                    <div>
                      <div className="font-heading text-xs font-bold uppercase text-[#14171A]">
                        Change Player Position
                      </div>
                      <div className="font-tech text-[10px] text-[#4E565E]">
                        Reclassify {selectedPlayer.name} to any NFL position — individual skill ratings stay unchanged while Overall (OVR) recalculates for the new position.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-tech text-[10px] font-bold uppercase text-[#4E565E]">POSITION:</span>
                    <select
                      value={selectedPlayer.position}
                      onChange={e => handleChangePlayerPosition(selectedPlayer, e.target.value as Position)}
                      className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-3 py-1.5 font-tech text-xs font-bold text-[#14171A] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
                    >
                      {ALL_POSITIONS.map(posOpt => {
                        const previewOvr =
                          posOpt === selectedPlayer.position
                            ? selectedPlayer.overall
                            : computePositionFitRating(posOpt, selectedPlayer.attributes);
                        return (
                          <option key={posOpt} value={posOpt}>
                            {posOpt} ({previewOvr} OVR){posOpt === selectedPlayer.position ? ' — Current' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* XP Bar & Upgrade Points Status */}
                <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex-1 min-w-[220px] space-y-1.5">
                    <div className="flex items-center justify-between font-tech text-xs">
                      <span className="font-bold text-[#14171A] uppercase">Weekly Progression XP</span>
                      <span className="font-bold text-[#1D4ED8]">{xp} / {xpReq} XP ({xpPct}%)</span>
                    </div>
                    <div className="w-full h-2.5 bg-[#FAFBF9] rounded-[1px] overflow-hidden border border-[#1C2127]">
                      <div
                        className={`h-full transition-all ${upPts > 0 ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'}`}
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                    <div className="font-tech text-[10px] text-[#4E565E]">
                      Season Stats: <strong className="text-[#14171A]">{formatSeasonStats(selectedPlayer)}</strong>
                      {selectedPlayer.schemeFit === 'Scheme Fit' && (
                        <span className="ml-2 text-[#15803D] font-bold">· +12% Scheme Fit XP</span>
                      )}
                      {coach?.skills['lead_t4'] && selectedPlayer.age < 25 && (
                        <span className="ml-2 text-[#1D4ED8] font-bold">· +25% Player Developer XP</span>
                      )}
                    </div>
                  </div>

                  <div className={`px-4 py-2.5 rounded-[2px] border-[1.5px] text-center ${
                    upPts > 0
                      ? 'bg-[#15803D] text-[#FAFBF9] border-[#15803D]'
                      : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5]'
                  }`}>
                    <div className="font-tech text-[9px] uppercase font-bold tracking-wider opacity-90">
                      Upgrade Points
                    </div>
                    <div className="font-display text-2xl font-bold leading-none mt-0.5">
                      {upPts}
                    </div>
                  </div>
                </div>

                {/* Live Upgrade Result Banner */}
                {lastUpgradeBanner && lastUpgradeBanner.playerName === selectedPlayer.name && (
                  <div className="bg-[#15803D]/10 border-[1.5px] border-[#15803D] rounded-[2px] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-heading text-sm font-bold uppercase text-[#15803D]">
                        <Award className="w-4 h-4" />
                        <span>Upgrade Applied: {lastUpgradeBanner.record.archetypeName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {lastUpgradeBanner.record.overallAfter > lastUpgradeBanner.record.overallBefore && (
                          <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#15803D] text-[#FAFBF9]">
                            OVR {lastUpgradeBanner.record.overallBefore} → {lastUpgradeBanner.record.overallAfter} (+{lastUpgradeBanner.record.overallAfter - lastUpgradeBanner.record.overallBefore})
                          </span>
                        )}
                        {lastUpgradeBanner.record.schemeFitUpgraded && (
                          <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8] text-[#FAFBF9]">
                            SCHEME FIT UPGRADED!
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {lastUpgradeBanner.record.changes.map(c => (
                        <span
                          key={c.attribute}
                          className="font-tech text-[11px] font-bold bg-[#FAFBF9] border border-[#15803D]/40 text-[#14171A] px-2.5 py-1 rounded-[2px]"
                        >
                          {c.label}: {c.oldValue} → <span className="text-[#15803D]">{c.newValue} (+{c.delta})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Madden Archetype Upgrade Buckets */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A] flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Choose Scheme Archetype Bucket (1 Upgrade Point)</span>
                    </h4>
                    <span className="font-tech text-[10px] text-[#4E565E]">
                      Engine resolves plays on these granular ratings
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {buckets.map(bucket => {
                      const isRec = bucket.id === recommendedId;
                      return (
                        <div
                          key={bucket.id}
                          className={`rounded-[2px] border-[1.5px] p-3.5 flex flex-col justify-between gap-3 ${
                            isRec
                              ? 'bg-[#1D4ED8]/[0.05] border-[#1D4ED8]'
                              : 'bg-[#FAFBF9] border-[#C8D0C5]'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-heading text-sm font-bold uppercase text-[#14171A] leading-tight">
                                {bucket.name}
                              </div>
                              {isRec && (
                                <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8] text-[#FAFBF9] shrink-0">
                                  SCHEME MATCH
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#4E565E] leading-snug">
                              {bucket.tagline}
                            </p>
                            <div className="font-tech text-[9px] uppercase text-[#737D87]">
                              Fits: <span className="text-[#14171A] font-bold">{bucket.schemeSynergy}</span>
                            </div>

                            <div className="pt-1 flex flex-wrap gap-1">
                              {bucket.primaryAttrs.map(attrKey => (
                                <span
                                  key={attrKey}
                                  className="font-tech text-[10px] font-bold bg-[#F2F4F0] border border-[#C8D0C5] text-[#14171A] px-1.5 py-0.5 rounded-[2px]"
                                >
                                  {ATTRIBUTE_LABELS[attrKey]} {selectedPlayer.attributes[attrKey] ?? 65}
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={upPts < 1}
                            onClick={() => handleSpendUpgrade(selectedPlayer, bucket.id)}
                            className={`w-full py-2 px-3 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors ${
                              upPts >= 1
                                ? 'bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] cursor-pointer'
                                : 'bg-[#E7EBE4] text-[#737D87] border border-[#C8D0C5] cursor-not-allowed'
                            }`}
                          >
                            {upPts >= 1 ? (
                              <>
                                <span>Spend 1 Upgrade Pt</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              <span>Need Weekly XP</span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Granular Attribute Breakdown */}
                <div className="space-y-2">
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Granular Matchup Attributes</span>
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {relevantAttrs.map(attrKey => {
                      const val = selectedPlayer.attributes[attrKey] ?? 65;
                      const delta = latestChangedAttrSet.get(attrKey) || 0;
                      return (
                        <div
                          key={attrKey}
                          className={`p-2.5 rounded-[2px] border ${
                            delta > 0
                              ? 'bg-[#15803D]/10 border-[#15803D]'
                              : 'bg-[#F2F4F0] border-[#C8D0C5]'
                          }`}
                        >
                          <div className="flex items-center justify-between font-tech text-[10px]">
                            <span className="uppercase text-[#4E565E]">{ATTRIBUTE_LABELS[attrKey]}</span>
                            <span className={`font-bold text-xs ${
                              val >= 90 ? 'text-[#B45309]' :
                              val >= 82 ? 'text-[#15803D]' :
                              'text-[#14171A]'
                            }`}>
                              {val}
                              {delta > 0 && <span className="text-[#15803D] ml-1">(+{delta})</span>}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-[#FAFBF9] rounded-[1px] overflow-hidden mt-1.5 border border-[#C8D0C5]">
                            <div
                              className={`h-full ${
                                val >= 90 ? 'bg-[#B45309]' :
                                val >= 82 ? 'bg-[#15803D]' :
                                'bg-[#1D4ED8]'
                              }`}
                              style={{ width: `${val}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Development Log */}
                {selectedPlayer.recentGains && selectedPlayer.recentGains.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#C8D0C5]">
                    <div className="font-tech text-[10px] font-bold uppercase tracking-wider text-[#4E565E]">
                      Season Development Log
                    </div>
                    <div className="space-y-1">
                      {selectedPlayer.recentGains.map((rec, i) => (
                        <div
                          key={i}
                          className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="font-bold text-[#14171A]">
                            WK {rec.week} · {rec.archetypeName}
                          </span>
                          <span className="font-tech text-[10px] text-[#15803D] font-bold">
                            {rec.changes.map(c => `${c.label} +${c.delta}`).join(' · ')}
                            {rec.schemeFitUpgraded ? ' · SCHEME FIT ↑' : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
};

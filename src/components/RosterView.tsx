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
  getRecommendedArchetypeId,
} from '../engine/progressionEngine';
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
} from 'lucide-react';

interface RosterViewProps {
  team: Team;
  gameplan?: Gameplan;
  coach?: CoachProfile;
  currentWeek?: number;
  onUpdateRoster: (updatedRoster: Player[]) => void;
  onUpdateCap: (salaryChange: number) => void;
}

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

function getRelevantAttributes(pos: Position): (keyof PlayerAttributes)[] {
  const base: (keyof PlayerAttributes)[] = ['speed', 'strength', 'agility', 'awareness'];
  switch (pos) {
    case 'QB':
      return [...base, 'throwPower', 'throwAccuracy', 'breakTackle', 'carrying'];
    case 'RB':
      return [...base, 'carrying', 'breakTackle', 'catching', 'routeRunning', 'passBlock'];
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
  if (p.position === 'RB') {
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

export const RosterView: React.FC<RosterViewProps> = ({
  team,
  gameplan,
  coach,
  currentWeek = 1,
  onUpdateRoster,
  onUpdateCap,
}) => {
  const [filterPos, setFilterPos] = useState<'All' | 'Upgrades' | 'Offense' | 'Defense' | 'ST'>('All');
  const [sortBy, setSortBy] = useState<'upgrades' | 'overall' | 'age' | 'salary'>('upgrades');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [lastUpgradeBanner, setLastUpgradeBanner] = useState<{
    playerName: string;
    record: PlayerUpgradeRecord;
  } | null>(null);
  const [autoDevNotice, setAutoDevNotice] = useState<string | null>(null);

  const hydratedRoster = useMemo(
    () => team.roster.map(ensurePlayerProgression),
    [team.roster]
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

  const offensePositions: Position[] = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'];
  const defensePositions: Position[] = ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'];
  const stPositions: Position[] = ['K', 'P'];

  const filtered = hydratedRoster
    .filter(p => {
      if (filterPos === 'Upgrades') return (p.upgradePoints ?? 0) > 0;
      if (filterPos === 'Offense') return offensePositions.includes(p.position);
      if (filterPos === 'Defense') return defensePositions.includes(p.position);
      if (filterPos === 'ST') return stPositions.includes(p.position);
      return true;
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

  const handlePromoteStarter = (player: Player) => {
    const updated = hydratedRoster.map(p => {
      if (p.id === player.id) {
        return { ...p, depthChartOrder: 1 };
      }
      if (p.position === player.position && p.depthChartOrder === 1) {
        return { ...p, depthChartOrder: 2 };
      }
      return p;
    });
    onUpdateRoster(updated);
  };

  const handleCutPlayer = (player: Player) => {
    if (confirm(`Are you sure you want to release ${player.name} (${player.position}, ${player.overall} OVR)?`)) {
      const updated = hydratedRoster.filter(p => p.id !== player.id);
      onUpdateRoster(updated);
      onUpdateCap(-player.contract.salaryPerYear);
      if (selectedPlayerId === player.id) setSelectedPlayerId(null);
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
    alert(`Successfully signed ${player.name} to a ${addedYears}-year extension at $${newSalary}M/year!`);
  };

  const handleSpendUpgrade = (player: Player, archetypeId: string) => {
    const res = applyArchetypeUpgrade(player, archetypeId, currentWeek, gameplan);
    if (!res) return;

    const updatedRoster = hydratedRoster.map(p =>
      p.id === player.id ? res.updatedPlayer : p
    );
    onUpdateRoster(updatedRoster);
    setLastUpgradeBanner({ playerName: player.name, record: res.record });
    setAutoDevNotice(null);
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
    setAutoDevNotice(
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
    <div className="space-y-6 pb-12">
      {/* Roster & Player Development Header */}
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
              {team.abbreviation} DEPTH CHART &amp; PLAYER DEVELOPMENT // MADDEN NFL 27
            </span>
            <h2 className="font-display text-3xl font-bold text-[#14171A] leading-none mt-0.5">
              {team.name} — ROSTER &amp; PROGRESSION
            </h2>
            <p className="text-xs text-[#4E565E] mt-1">
              Players earn weekly XP from game stats, Scheme Fit (+12%), and Dev Traits. Spend Upgrade Points on Archetype Buckets to mold players to your scheme.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10">
          <div className={`border-[1.5px] rounded-[2px] px-4 py-2 ${
            totalUpgradePoints > 0
              ? 'bg-[#15803D]/10 border-[#15803D]'
              : 'bg-[#F2F4F0] border-[#1C2127]'
          }`}>
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Upgrades Ready</div>
            <div className={`font-tech text-base font-bold ${totalUpgradePoints > 0 ? 'text-[#15803D]' : 'text-[#14171A]'}`}>
              {totalUpgradePoints} PT{totalUpgradePoints === 1 ? '' : 'S'} ({playersWithUpgrades.length})
            </div>
          </div>
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2">
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Payroll</div>
            <div className="font-tech text-base font-bold text-[#14171A]">${team.capInfo.totalPayroll.toFixed(1)}M</div>
          </div>
          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2">
            <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Cap Space</div>
            <div className="font-tech text-base font-bold text-[#15803D]">${team.capInfo.availableCap.toFixed(1)}M</div>
          </div>
        </div>
      </div>

      {/* Pending Player Upgrades Callout Banner */}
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

      {autoDevNotice && (
        <div className="bg-[#1D4ED8]/8 border border-[#1D4ED8] rounded-[2px] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#14171A] font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>{autoDevNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAutoDevNotice(null)}
            className="text-[#4E565E] hover:text-[#14171A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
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

      {/* Roster Table */}
      <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#E7EBE4] text-[#4E565E] font-tech font-bold uppercase tracking-wider text-[10px] border-b border-[#1C2127]">
              <tr>
                <th className="py-3 px-3">Depth</th>
                <th className="py-3 px-3">Player</th>
                <th className="py-3 px-2.5">Pos</th>
                <th className="py-3 px-2.5">Age</th>
                <th className="py-3 px-2.5 text-center">OVR / POT</th>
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
                    <td className="py-3 px-3 font-black">
                      <span className={`font-tech px-2 py-0.5 rounded-[2px] text-[10px] font-bold ${
                        player.depthChartOrder === 1
                          ? 'bg-[#15803D]/15 text-[#15803D] border border-[#15803D]/35'
                          : 'bg-[#F2F4F0] text-[#4E565E] border border-[#C8D0C5]'
                      }`}>
                        #{player.depthChartOrder}
                      </span>
                    </td>

                    <td className="py-3 px-3 font-bold text-[#14171A]">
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

                    <td className="py-3 px-2.5 font-tech font-bold text-[#1D4ED8]">{player.position}</td>
                    <td className="py-3 px-2.5 font-tech text-[#14171A]">{player.age}</td>

                    <td className="py-3 px-2.5 text-center">
                      <span className={`font-tech font-bold text-xs px-2 py-0.5 rounded-[2px] ${
                        player.overall >= 90 ? 'text-[#B45309] bg-[#B45309]/10' :
                        player.overall >= 80 ? 'text-[#15803D] bg-[#15803D]/10' :
                        'text-[#14171A] bg-[#F2F4F0]'
                      }`}>
                        {player.overall}
                      </span>
                      <span className="font-tech text-[10px] text-[#737D87] ml-1">/ {player.potential}</span>
                    </td>

                    <td className="py-3 px-3 min-w-[145px]">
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

                    <td className="py-3 px-3 font-tech text-[10px] text-[#4E565E] whitespace-nowrap">
                      {formatSeasonStats(player)}
                    </td>

                    <td className="py-3 px-3">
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
                      className="py-3 px-3 text-right whitespace-nowrap space-x-1.5"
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

                      {player.depthChartOrder > 1 && (
                        <button
                          type="button"
                          onClick={() => handlePromoteStarter(player)}
                          className="font-tech text-[10px] font-bold bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] border border-[#C8D0C5] px-2 py-1 rounded-[2px] transition-colors cursor-pointer"
                          title="Set as Starter"
                        >
                          Start
                        </button>
                      )}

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
                        title="Release Player"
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

      {/* MADDEN-STYLE PLAYER DEVELOPMENT & ARCHETYPE UPGRADE MODAL */}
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
                    <span className="font-tech text-[10px] text-[#4E565E]">
                      AGE {selectedPlayer.age} · {formatHeight(selectedPlayer.heightInches)} · {selectedPlayer.weightLbs} LBS · {selectedPlayer.college}
                    </span>
                  </div>
                  <h3 className="font-display text-3xl font-bold text-[#14171A] leading-tight mt-1">
                    {selectedPlayer.name}
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-tech text-[10px] uppercase text-[#4E565E]">OVR / POT</div>
                    <div className="font-display text-2xl font-bold text-[#14171A] leading-none">
                      {selectedPlayer.overall} <span className="text-sm text-[#737D87]">/ {selectedPlayer.potential}</span>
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

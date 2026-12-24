import React, { useMemo, useState } from 'react';
import { Team } from '../types/team';
import { Player, Position, formatHeight } from '../types/player';
import { DraftPick, TradeOfferItem } from '../types/draft';
import { CoachProfile } from '../types/coach';
import {
  MAX_TRADE_SLOTS,
  GeneratedTradeOffer,
  calculatePickTradeValue,
  calculatePlayerTradeValue,
  evaluateTrade,
  findTradeOffers,
  getTeamPositionNeeds,
} from '../engine/tradeEngine';
import { TeamLogo } from './TeamLogo';
import confetti from 'canvas-confetti';
import {
  Repeat,
  Plus,
  X,
  Sparkles,
  ArrowRightLeft,
  Search,
  Megaphone,
  CheckCircle2,
  SlidersHorizontal,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';

interface TradeViewProps {
  userTeam: Team;
  allTeams: Team[];
  allPicks: DraftPick[];
  coach: CoachProfile;
  onExecuteTrade: (
    userAcquiredPlayers: Player[],
    userLostPlayers: Player[],
    targetTeam: Team,
    updatedPicks: DraftPick[]
  ) => void;
}

type PositionFilter = 'ALL' | 'OFF' | 'DEF' | Position;
type SortOption = 'overall' | 'value' | 'age' | 'salary';
type AssetTab = 'players' | 'picks';

const OFFENSE_POS: Position[] = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'];
const DEFENSE_POS: Position[] = ['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'];

const POSITION_FILTER_PILLS: PositionFilter[] = [
  'ALL', 'OFF', 'DEF', 'QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS', 'K', 'P',
];

function filterAndSortRoster(
  roster: Player[],
  posFilter: PositionFilter,
  query: string,
  sortBy: SortOption
): Player[] {
  const q = query.trim().toLowerCase();
  return roster
    .filter(p => {
      if (posFilter === 'OFF' && !OFFENSE_POS.includes(p.position)) return false;
      if (posFilter === 'DEF' && !DEFENSE_POS.includes(p.position)) return false;
      if (posFilter !== 'ALL' && posFilter !== 'OFF' && posFilter !== 'DEF' && p.position !== posFilter) {
        return false;
      }
      if (q && !p.name.toLowerCase().includes(q) && !p.position.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'overall') return b.overall - a.overall;
      if (sortBy === 'value') return calculatePlayerTradeValue(b) - calculatePlayerTradeValue(a);
      if (sortBy === 'age') return a.age - b.age || b.overall - a.overall;
      if (sortBy === 'salary') return b.contract.salaryPerYear - a.contract.salaryPerYear;
      return 0;
    });
}

export const TradeView: React.FC<TradeViewProps> = ({
  userTeam,
  allTeams,
  allPicks,
  coach,
  onExecuteTrade,
}) => {
  const otherTeams = useMemo(
    () => allTeams.filter(t => t.id !== userTeam.id).sort((a, b) => a.name.localeCompare(b.name)),
    [allTeams, userTeam.id]
  );

  const [selectedTargetTeamId, setSelectedTargetTeamId] = useState<string>(otherTeams[0]?.id || 'buf');
  const targetTeam = otherTeams.find(t => t.id === selectedTargetTeamId) || otherTeams[0];

  // Mode: Manual Trade Builder vs Madden "Find Offers" Market
  const [viewMode, setViewMode] = useState<'builder' | 'offers'>('builder');
  const [offerTypeFilter, setOfferTypeFilter] = useState<'ALL' | GeneratedTradeOffer['offerType']>('ALL');

  // Active 6-slot trade packages
  const [userOffers, setUserOffers] = useState<TradeOfferItem[]>([]);
  const [targetOffers, setTargetOffers] = useState<TradeOfferItem[]>([]);
  const [tradeStatusMessage, setTradeStatusMessage] = useState<string | null>(null);
  const [generatedOffers, setGeneratedOffers] = useState<GeneratedTradeOffer[]>([]);

  // User Roster Browser Filters
  const [userAssetTab, setUserAssetTab] = useState<AssetTab>('players');
  const [userPosFilter, setUserPosFilter] = useState<PositionFilter>('ALL');
  const [userSearch, setUserSearch] = useState<string>('');
  const [userSort, setUserSort] = useState<SortOption>('overall');

  // Target Roster Browser Filters
  const [targetAssetTab, setTargetAssetTab] = useState<AssetTab>('players');
  const [targetPosFilter, setTargetPosFilter] = useState<PositionFilter>('ALL');
  const [targetSearch, setTargetSearch] = useState<string>('');
  const [targetSort, setTargetSort] = useState<SortOption>('overall');

  // Team Needs
  const userNeeds = useMemo(() => getTeamPositionNeeds(userTeam, 4), [userTeam]);
  const targetNeeds = useMemo(() => getTeamPositionNeeds(targetTeam, 4), [targetTeam]);
  const userNeedSet = useMemo(() => new Set(userNeeds.map(n => n.position)), [userNeeds]);
  const targetNeedSet = useMemo(() => new Set(targetNeeds.map(n => n.position)), [targetNeeds]);

  // Picks sorted by value
  const userPicks = useMemo(
    () =>
      allPicks
        .filter(p => p.currentTeamId === userTeam.id)
        .sort((a, b) => a.year - b.year || a.round - b.round),
    [allPicks, userTeam.id]
  );

  const targetPicks = useMemo(
    () =>
      allPicks
        .filter(p => p.currentTeamId === targetTeam.id)
        .sort((a, b) => a.year - b.year || a.round - b.round),
    [allPicks, targetTeam.id]
  );

  // Filtered Rosters
  const filteredUserRoster = useMemo(
    () => filterAndSortRoster(userTeam.roster, userPosFilter, userSearch, userSort),
    [userTeam.roster, userPosFilter, userSearch, userSort]
  );

  const filteredTargetRoster = useMemo(
    () => filterAndSortRoster(targetTeam.roster, targetPosFilter, targetSearch, targetSort),
    [targetTeam.roster, targetPosFilter, targetSearch, targetSort]
  );

  const evaluation = useMemo(
    () => evaluateTrade(userTeam, targetTeam, userOffers, targetOffers, allPicks, coach),
    [userTeam, targetTeam, userOffers, targetOffers, allPicks, coach]
  );

  // Sum of outgoing user package value (even before selecting target assets)
  const outgoingPackageValue = useMemo(() => {
    return userOffers.reduce((sum, item) => {
      if (item.type === 'player' && item.playerId) {
        const p = userTeam.roster.find(pl => pl.id === item.playerId);
        return sum + (p ? calculatePlayerTradeValue(p) : 0);
      }
      if (item.type === 'pick' && item.pickId) {
        const pk = allPicks.find(x => x.id === item.pickId);
        return sum + (pk ? calculatePickTradeValue(pk.round, pk.year) : 0);
      }
      return sum;
    }, 0);
  }, [userOffers, userTeam.roster, allPicks]);

  const handleToggleUserItem = (item: TradeOfferItem) => {
    const exists = userOffers.some(
      o => o.type === item.type && (item.type === 'player' ? o.playerId === item.playerId : o.pickId === item.pickId)
    );
    if (exists) {
      setUserOffers(prev =>
        prev.filter(
          o => !(o.type === item.type && (item.type === 'player' ? o.playerId === item.playerId : o.pickId === item.pickId))
        )
      );
    } else {
      if (userOffers.length >= MAX_TRADE_SLOTS) {
        setTradeStatusMessage(`Maximum ${MAX_TRADE_SLOTS} assets per side in a single trade package.`);
        return;
      }
      setUserOffers(prev => [...prev, item]);
    }
    setTradeStatusMessage(null);
  };

  const handleToggleTargetItem = (item: TradeOfferItem) => {
    const exists = targetOffers.some(
      o => o.type === item.type && (item.type === 'player' ? o.playerId === item.playerId : o.pickId === item.pickId)
    );
    if (exists) {
      setTargetOffers(prev =>
        prev.filter(
          o => !(o.type === item.type && (item.type === 'player' ? o.playerId === item.playerId : o.pickId === item.pickId))
        )
      );
    } else {
      if (targetOffers.length >= MAX_TRADE_SLOTS) {
        setTradeStatusMessage(`Maximum ${MAX_TRADE_SLOTS} assets per side in a single trade package.`);
        return;
      }
      setTargetOffers(prev => [...prev, item]);
    }
    setTradeStatusMessage(null);
  };

  const executeDeal = (partnerTeam: Team, outgoing: TradeOfferItem[], incoming: TradeOfferItem[]) => {
    const userLostPlayers = userTeam.roster.filter(p =>
      outgoing.some(o => o.type === 'player' && o.playerId === p.id)
    );
    const userAcquiredPlayers = partnerTeam.roster.filter(p =>
      incoming.some(o => o.type === 'player' && o.playerId === p.id)
    );

    const updatedPicks = allPicks.map(pick => {
      if (outgoing.some(o => o.type === 'pick' && o.pickId === pick.id)) {
        return { ...pick, currentTeamId: partnerTeam.id };
      }
      if (incoming.some(o => o.type === 'pick' && o.pickId === pick.id)) {
        return { ...pick, currentTeamId: userTeam.id };
      }
      return pick;
    });

    const acquiredPickCount = incoming.filter(i => i.type === 'pick').length;
    onExecuteTrade(userAcquiredPlayers, userLostPlayers, partnerTeam, updatedPicks);
    confetti({ particleCount: 85, spread: 65 });
    setUserOffers([]);
    setTargetOffers([]);
    setGeneratedOffers([]);
    setViewMode('builder');
    setTradeStatusMessage(
      `TRADE OFFICIAL WITH ${partnerTeam.name.toUpperCase()}! Acquired ${userAcquiredPlayers.length} player(s) & ${acquiredPickCount} draft pick(s).`
    );
  };

  const handleProposeManualTrade = () => {
    if (!evaluation.accepted) {
      setTradeStatusMessage(evaluation.feedback);
      return;
    }
    executeDeal(targetTeam, userOffers, targetOffers);
  };

  const handleFindOffers = (customOutgoing?: TradeOfferItem[]) => {
    const pkg = customOutgoing ?? userOffers;
    if (pkg.length === 0) {
      setTradeStatusMessage('Add at least one player or pick to your Trade Block to find league offers.');
      return;
    }
    if (customOutgoing) {
      setUserOffers(customOutgoing);
      setTargetOffers([]);
    }
    const found = findTradeOffers(userTeam, allTeams, allPicks, pkg, coach);
    setGeneratedOffers(found);
    setOfferTypeFilter('ALL');
    setViewMode('offers');
    setTradeStatusMessage(null);
  };

  const handleLoadOfferIntoBuilder = (offer: GeneratedTradeOffer) => {
    setSelectedTargetTeamId(offer.offeringTeam.id);
    setTargetOffers(offer.incomingItems);
    setViewMode('builder');
    setTradeStatusMessage(
      `Loaded ${offer.offeringTeam.name}'s offer into the Trade Builder — adjust assets or submit to finalize.`
    );
  };

  const resolveOfferLabel = (item: TradeOfferItem, team: Team) => {
    if (item.type === 'player' && item.playerId) {
      const p = team.roster.find(pl => pl.id === item.playerId);
      if (!p) return { title: 'Player', sub: '', val: 0, pos: '—' };
      return {
        title: p.name,
        sub: `${p.overall} OVR • Age ${p.age} • $${p.contract.salaryPerYear}M`,
        val: calculatePlayerTradeValue(p),
        pos: p.position,
      };
    }
    const pk = allPicks.find(x => x.id === item.pickId);
    if (!pk) return { title: 'Draft Pick', sub: '', val: 0, pos: 'PK' };
    return {
      title: `${pk.year} Round ${pk.round}`,
      sub: `Orig: ${pk.originalTeamId.toUpperCase()}`,
      val: calculatePickTradeValue(pk.round, pk.year),
      pos: `R${pk.round}`,
    };
  };

  const visibleOffers = useMemo(() => {
    if (offerTypeFilter === 'ALL') return generatedOffers;
    return generatedOffers.filter(o => o.offerType === offerTypeFilter);
  }, [generatedOffers, offerTypeFilter]);

  return (
    <div className="space-y-5 pb-12">

      {/* TRADE CENTER HEADER BAND */}
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TeamLogo team={userTeam} size="lg" />
          <ArrowRightLeft className="w-5 h-5 text-[#1D4ED8]" />
          <TeamLogo team={targetTeam} size="lg" />
          <div>
            <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              FRONT OFFICE // MADDEN-STYLE TRADE CENTER
            </span>
            <h2 className="font-display text-3xl font-bold text-[#14171A] leading-none mt-0.5">
              NFL TRADE MACHINE
            </h2>
            <p className="text-xs text-[#4E565E] mt-1">
              Filter any roster by position, build 6-slot packages, or shop players across all 31 teams with Find Offers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {coach.skills['lead_t2'] && (
            <div className="bg-[#15803D]/10 border border-[#15803D] text-[#15803D] px-3 py-1.5 rounded-[2px] font-tech text-[11px] font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>TRADE GURU: -10% AI COST</span>
            </div>
          )}

          {/* Mode Toggle Pills */}
          <div className="flex items-center border-[1.5px] border-[#1C2127] rounded-[2px] overflow-hidden bg-[#FAFBF9]">
            <button
              type="button"
              onClick={() => setViewMode('builder')}
              className={`px-3.5 py-2 font-heading text-xs font-bold uppercase transition-colors cursor-pointer ${
                viewMode === 'builder'
                  ? 'bg-[#14171A] text-[#FAFBF9]'
                  : 'text-[#4E565E] hover:bg-[#ECEFE9]'
              }`}
            >
              Manual Trade
            </button>
            <button
              type="button"
              onClick={() => {
                if (userOffers.length > 0) handleFindOffers();
                else setViewMode('offers');
              }}
              className={`px-3.5 py-2 font-heading text-xs font-bold uppercase transition-colors flex items-center gap-1.5 cursor-pointer border-l border-[#1C2127] ${
                viewMode === 'offers'
                  ? 'bg-[#1D4ED8] text-[#FAFBF9]'
                  : 'text-[#1D4ED8] hover:bg-[#1D4ED8]/10'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Find Offers</span>
              {generatedOffers.length > 0 && (
                <span className="font-tech text-[10px] px-1.5 py-0.2 rounded-[2px] bg-[#FAFBF9] text-[#1D4ED8] font-bold">
                  {generatedOffers.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* TRADE NOTIFICATION BANNER */}
      {tradeStatusMessage && (
        <div
          className={`draft-panel p-3.5 flex items-center justify-between gap-3 border-l-4 ${
            tradeStatusMessage.startsWith('TRADE OFFICIAL')
              ? 'border-l-[#15803D] bg-[#15803D]/8'
              : 'border-l-[#1D4ED8] bg-[#1D4ED8]/8'
          }`}
        >
          <div className="flex items-center gap-2 font-tech text-xs font-bold text-[#14171A]">
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>{tradeStatusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setTradeStatusMessage(null)}
            className="text-[#4E565E] hover:text-[#14171A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MADDEN 6-SLOT TRADE BLOCK TRAY & INTEREST METER */}
      <div className="draft-panel overflow-hidden">
        <div className="draft-band px-5 py-2 flex flex-wrap items-center justify-between gap-2 font-tech text-[10px] font-bold uppercase text-[#4E565E]">
          <span>ACTIVE TRADE PACKAGE // UP TO {MAX_TRADE_SLOTS} ASSETS PER SIDE</span>
          <div className="flex items-center gap-3">
            <span>
              YOUR CAP SPACE: <strong className="text-[#15803D]">${userTeam.capInfo.availableCap.toFixed(1)}M</strong>
            </span>
            {(userOffers.length > 0 || targetOffers.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setUserOffers([]);
                  setTargetOffers([]);
                  setGeneratedOffers([]);
                  setTradeStatusMessage(null);
                }}
                className="text-[#C81E35] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Block</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LEFT TRAY: YOU SEND */}
          <div className="lg:col-span-4 draft-subpanel p-3 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#C8D0C5] pb-2">
              <div className="flex items-center gap-2">
                <TeamLogo team={userTeam} size="xs" />
                <span className="font-heading text-xs font-bold uppercase text-[#1D4ED8]">
                  You Send ({userOffers.length}/{MAX_TRADE_SLOTS})
                </span>
              </div>
              <span className="font-tech text-xs font-bold text-[#1D4ED8]">
                {viewMode === 'builder' && targetOffers.length > 0 ? evaluation.userValue : outgoingPackageValue} PTS
              </span>
            </div>

            <div className="space-y-1.5 min-h-[104px]">
              {userOffers.length === 0 ? (
                <div className="h-24 border border-dashed border-[#B8C2B5] rounded-[2px] flex items-center justify-center text-center px-4 font-tech text-[11px] text-[#737D87]">
                  Select players or picks below to load your Trade Block, then click Find Offers or pick a partner.
                </div>
              ) : (
                userOffers.map((item, idx) => {
                  const info = resolveOfferLabel(item, userTeam);
                  const fitsNeed = item.type === 'player' && targetNeedSet.has(info.pos as Position);
                  return (
                    <div
                      key={`${item.type}_${item.playerId || item.pickId}_${idx}`}
                      className="flex items-center justify-between gap-2 bg-[#FAFBF9] border border-[#1D4ED8] rounded-[2px] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-tech text-[10px] font-bold px-1 py-0.2 bg-[#1D4ED8]/10 text-[#1D4ED8] rounded-[2px]">
                            {info.pos}
                          </span>
                          <span className="font-heading font-bold text-[#14171A] truncate">{info.title}</span>
                          {fitsNeed && viewMode === 'builder' && (
                            <span className="font-tech text-[9px] font-bold px-1 bg-[#15803D]/12 text-[#15803D] border border-[#15803D] rounded-[2px]">
                              NEED
                            </span>
                          )}
                        </div>
                        <div className="font-tech text-[10px] text-[#4E565E]">{info.sub}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-tech text-[10px] font-bold text-[#4E565E]">{info.val}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleUserItem(item)}
                          className="text-[#C81E35] hover:bg-[#C81E35]/10 p-0.5 rounded-[2px] cursor-pointer"
                          title="Remove from block"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Your Team Needs Strip */}
            <div className="pt-2 border-t border-[#D6DDD3] flex flex-wrap items-center gap-1.5">
              <span className="font-tech text-[9px] font-bold uppercase text-[#4E565E]">YOUR NEEDS:</span>
              {userNeeds.map(n => (
                <button
                  key={n.position}
                  type="button"
                  onClick={() => {
                    setTargetAssetTab('players');
                    setTargetPosFilter(n.position);
                    setViewMode('builder');
                  }}
                  title={`Click to filter ${targetTeam.abbreviation} by ${n.position} (Your starter OVR: ${n.starterOvr})`}
                  className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/50 hover:bg-[#1D4ED8] hover:text-[#FAFBF9] transition-colors cursor-pointer"
                >
                  {n.position}
                </button>
              ))}
            </div>
          </div>

          {/* CENTER HUB: MADDEN INTEREST METER & PRIMARY ACTIONS */}
          <div className="lg:col-span-4 draft-subpanel p-3.5 flex flex-col justify-between space-y-3 bg-[#F2F4F0]">
            <div className="space-y-2">
              <div className="flex items-center justify-between font-tech text-[10px] font-bold uppercase">
                <span className="text-[#4E565E]">{targetTeam.abbreviation} GM Interest Meter</span>
                <span
                  className={
                    evaluation.accepted
                      ? 'text-[#15803D]'
                      : evaluation.interestPercent >= 80
                        ? 'text-[#B45309]'
                        : 'text-[#C81E35]'
                  }
                >
                  {userOffers.length > 0 && targetOffers.length > 0 ? `${evaluation.interestPercent}%` : '—'}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="h-3 w-full bg-[#DCE2D9] border border-[#1C2127] rounded-[2px] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    evaluation.accepted
                      ? 'bg-[#15803D]'
                      : evaluation.interestPercent >= 80
                        ? 'bg-[#B45309]'
                        : 'bg-[#C81E35]'
                  }`}
                  style={{ width: `${userOffers.length > 0 && targetOffers.length > 0 ? evaluation.interestPercent : 0}%` }}
                />
              </div>

              <p className="font-tech text-[11px] text-[#14171A] leading-snug min-h-[32px]">
                {evaluation.feedback}
              </p>

              {userOffers.length > 0 && targetOffers.length > 0 && (
                <div className="flex items-center justify-between font-tech text-[10px] bg-[#FAFBF9] border border-[#C8D0C5] px-2.5 py-1.5 rounded-[2px]">
                  <span className="text-[#4E565E] uppercase">Cap Space Impact:</span>
                  <span className={`font-bold ${evaluation.capDeltaUser >= 0 ? 'text-[#15803D]' : 'text-[#C81E35]'}`}>
                    {evaluation.capDeltaUser >= 0 ? `+$${evaluation.capDeltaUser.toFixed(1)}M` : `-$${Math.abs(evaluation.capDeltaUser).toFixed(1)}M`}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleFindOffers()}
                disabled={userOffers.length === 0}
                className={`w-full font-display text-base font-bold tracking-wider uppercase py-2.5 px-4 rounded-[2px] flex items-center justify-center gap-2 transition-colors ${
                  userOffers.length > 0
                    ? 'bg-[#1D4ED8] hover:bg-[#14171A] text-[#FAFBF9] cursor-pointer shadow-[2px_2px_0_rgba(20,23,26,0.25)]'
                    : 'bg-[#E3E7E0] text-[#737D87] border border-[#C8D0C5] cursor-not-allowed'
                }`}
              >
                <Megaphone className="w-4 h-4" />
                <span>Find Offers ({userOffers.length > 0 ? 'All 31 Teams' : 'Add Player/Pick'})</span>
              </button>

              {viewMode === 'builder' && (
                <button
                  type="button"
                  onClick={handleProposeManualTrade}
                  disabled={!evaluation.accepted}
                  className={`w-full font-display text-base font-bold tracking-wider uppercase py-2.5 px-4 rounded-[2px] flex items-center justify-center gap-2 transition-colors ${
                    evaluation.accepted
                      ? 'bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] cursor-pointer shadow-[2px_2px_0_rgba(20,23,26,0.25)]'
                      : 'bg-[#FAFBF9] text-[#737D87] border border-[#C8D0C5] cursor-not-allowed'
                  }`}
                >
                  <Repeat className="w-4 h-4" />
                  <span>Submit Manual Trade</span>
                </button>
              )}
            </div>
          </div>

          {/* RIGHT TRAY: YOU RECEIVE */}
          <div className="lg:col-span-4 draft-subpanel p-3 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#C8D0C5] pb-2">
              <div className="flex items-center gap-2">
                <TeamLogo team={targetTeam} size="xs" />
                <span className="font-heading text-xs font-bold uppercase text-[#C81E35]">
                  You Receive ({targetOffers.length}/{MAX_TRADE_SLOTS})
                </span>
              </div>
              <span className="font-tech text-xs font-bold text-[#C81E35]">{evaluation.targetValue} PTS</span>
            </div>

            <div className="space-y-1.5 min-h-[104px]">
              {targetOffers.length === 0 ? (
                <div className="h-24 border border-dashed border-[#B8C2B5] rounded-[2px] flex items-center justify-center text-center px-4 font-tech text-[11px] text-[#737D87]">
                  Select players or draft picks from {targetTeam.name} below, or use Find Offers to see incoming deals.
                </div>
              ) : (
                targetOffers.map((item, idx) => {
                  const info = resolveOfferLabel(item, targetTeam);
                  const fillsYourNeed = item.type === 'player' && userNeedSet.has(info.pos as Position);
                  return (
                    <div
                      key={`${item.type}_${item.playerId || item.pickId}_${idx}`}
                      className="flex items-center justify-between gap-2 bg-[#FAFBF9] border border-[#C81E35] rounded-[2px] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-tech text-[10px] font-bold px-1 py-0.2 bg-[#C81E35]/10 text-[#C81E35] rounded-[2px]">
                            {info.pos}
                          </span>
                          <span className="font-heading font-bold text-[#14171A] truncate">{info.title}</span>
                          {fillsYourNeed && (
                            <span className="font-tech text-[9px] font-bold px-1 bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8] rounded-[2px]">
                              FILLS NEED
                            </span>
                          )}
                        </div>
                        <div className="font-tech text-[10px] text-[#4E565E]">{info.sub}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-tech text-[10px] font-bold text-[#4E565E]">{info.val}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleTargetItem(item)}
                          className="text-[#C81E35] hover:bg-[#C81E35]/10 p-0.5 rounded-[2px] cursor-pointer"
                          title="Remove from target"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Partner Team Needs Strip */}
            <div className="pt-2 border-t border-[#D6DDD3] flex flex-wrap items-center gap-1.5">
              <span className="font-tech text-[9px] font-bold uppercase text-[#4E565E]">{targetTeam.abbreviation} NEEDS:</span>
              {targetNeeds.map(n => (
                <button
                  key={n.position}
                  type="button"
                  onClick={() => {
                    setUserAssetTab('players');
                    setUserPosFilter(n.position);
                    setViewMode('builder');
                  }}
                  title={`Click to filter your roster by ${n.position} (gives +12% trade value bonus with ${targetTeam.abbreviation})`}
                  className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#15803D]/10 text-[#15803D] border border-[#15803D]/50 hover:bg-[#15803D] hover:text-[#FAFBF9] transition-colors cursor-pointer"
                >
                  {n.position}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: MADDEN "FIND OFFERS" LEAGUE MARKET */}
      {viewMode === 'offers' ? (
        <div className="draft-panel overflow-hidden">
          <div className="bg-[#14171A] text-[#FAFBF9] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Megaphone className="w-4 h-4 text-[#C81E35]" />
              <div>
                <h3 className="font-display text-xl font-bold uppercase tracking-wider leading-none">
                  LEAGUE TRADE OFFERS ({visibleOffers.length})
                </h3>
                <p className="font-tech text-[10px] text-[#C8D0C5] uppercase mt-0.5">
                  Pre-approved offers from interested NFL GMs for your {outgoingPackageValue} PTS trade block package
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'Draft Capital', 'Player + Pick', 'Player Swap'] as const).map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOfferTypeFilter(tab)}
                  className={`font-tech text-[10px] font-bold uppercase px-2.5 py-1 rounded-[2px] border transition-colors cursor-pointer ${
                    offerTypeFilter === tab
                      ? 'bg-[#C81E35] border-[#C81E35] text-[#FAFBF9]'
                      : 'bg-transparent border-[#4E565E] text-[#C8D0C5] hover:border-[#FAFBF9]'
                  }`}
                >
                  {tab}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setViewMode('builder')}
                className="font-tech text-[10px] font-bold uppercase px-2.5 py-1 rounded-[2px] bg-[#FAFBF9] text-[#14171A] hover:bg-[#1D4ED8] hover:text-[#FAFBF9] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back to Builder</span>
              </button>
            </div>
          </div>

          <div className="p-5">
            {userOffers.length === 0 ? (
              <div className="draft-subpanel p-8 text-center space-y-3">
                <p className="font-heading text-sm font-bold uppercase text-[#14171A]">
                  Your Trade Block is Empty
                </p>
                <p className="font-tech text-xs text-[#4E565E]">
                  Switch to Manual Trade and add 1 to 6 players or draft picks you want to shop across the league.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('builder')}
                  className="bg-[#1D4ED8] hover:bg-[#14171A] text-[#FAFBF9] font-heading text-xs font-bold uppercase px-4 py-2 rounded-[2px] cursor-pointer"
                >
                  Open Roster Browser
                </button>
              </div>
            ) : visibleOffers.length === 0 ? (
              <div className="draft-subpanel p-8 text-center space-y-2">
                <p className="font-heading text-sm font-bold uppercase text-[#14171A]">
                  No Matching Offers Found
                </p>
                <p className="font-tech text-xs text-[#4E565E]">
                  Try selecting &quot;ALL&quot; offer types or bundling an extra draft pick/player to attract stronger bids.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleOffers.map(offer => {
                  const valueRatio = Math.round((offer.totalOfferValue / Math.max(1, offer.userPackageValue)) * 100);
                  return (
                    <div
                      key={offer.id}
                      className="draft-subpanel p-4 flex flex-col justify-between space-y-3.5 border-[1.5px] border-[#1C2127]"
                    >
                      <div className="space-y-2.5">
                        {/* Offering Team Header */}
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#C8D0C5]">
                          <div className="flex items-center gap-2.5">
                            <TeamLogo team={offer.offeringTeam} size="md" />
                            <div>
                              <div className="font-heading text-sm font-bold uppercase text-[#14171A] leading-tight">
                                {offer.offeringTeam.name}
                              </div>
                              <div className="font-tech text-[10px] text-[#4E565E]">
                                {offer.offeringTeam.record.wins}-{offer.offeringTeam.record.losses} • {offer.offeringTeam.overallRating} OVR • Cap ${offer.offeringTeam.capInfo.availableCap.toFixed(1)}M
                              </div>
                            </div>
                          </div>
                          <div className="text-right space-y-1 shrink-0">
                            <span
                              className={`block font-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px] border ${
                                offer.interestLabel === 'High Interest'
                                  ? 'bg-[#15803D]/12 text-[#15803D] border-[#15803D]'
                                  : offer.interestLabel === 'Strong Fit'
                                    ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]'
                                    : 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                              }`}
                            >
                              {offer.interestLabel}
                            </span>
                            <span className="block font-tech text-[9px] font-bold uppercase text-[#4E565E]">
                              {offer.offerType}
                            </span>
                          </div>
                        </div>

                        {/* Scouting Reason */}
                        <p className="font-tech text-[11px] text-[#4E565E] leading-snug">{offer.reason}</p>

                        {/* Incoming Assets List */}
                        <div className="space-y-1.5">
                          <div className="font-tech text-[10px] font-bold uppercase text-[#14171A]">
                            {offer.offeringTeam.abbreviation} Offers You:
                          </div>
                          {offer.incomingPlayers.map(p => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-2.5 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                                  {p.position}
                                </span>
                                <span className="font-heading font-bold text-[#14171A]">{p.name}</span>
                                <span className="font-tech text-[10px] text-[#4E565E]">
                                  {p.overall} OVR • Age {p.age} • ${p.contract.salaryPerYear}M
                                </span>
                                {userNeedSet.has(p.position) && (
                                  <span className="font-tech text-[9px] font-bold px-1 bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8] rounded-[2px]">
                                    FILLS NEED
                                  </span>
                                )}
                              </div>
                              <span className="font-tech text-[10px] font-bold text-[#14171A] shrink-0">
                                {calculatePlayerTradeValue(p)} pts
                              </span>
                            </div>
                          ))}

                          {offer.incomingPicks.map(pk => (
                            <div
                              key={pk.id}
                              className="flex items-center justify-between bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-2.5 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                                  R{pk.round}
                                </span>
                                <span className="font-heading font-bold text-[#14171A]">
                                  {pk.year} Round {pk.round} Pick
                                </span>
                                <span className="font-tech text-[10px] text-[#4E565E]">
                                  ({pk.originalTeamId.toUpperCase()})
                                </span>
                              </div>
                              <span className="font-tech text-[10px] font-bold text-[#14171A]">
                                {calculatePickTradeValue(pk.round, pk.year)} pts
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Offer Value Footer + Accept / Counter */}
                      <div className="pt-2.5 border-t border-[#C8D0C5] space-y-2.5">
                        <div className="flex items-center justify-between font-tech text-[11px]">
                          <span className="text-[#4E565E]">
                            Return Value: <strong className="text-[#14171A]">{offer.totalOfferValue} PTS</strong> ({valueRatio}% of block)
                          </span>
                          <span className={`font-bold ${offer.capDeltaUser >= 0 ? 'text-[#15803D]' : 'text-[#C81E35]'}`}>
                            Cap {offer.capDeltaUser >= 0 ? `+$${offer.capDeltaUser.toFixed(1)}M` : `-$${Math.abs(offer.capDeltaUser).toFixed(1)}M`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadOfferIntoBuilder(offer)}
                            className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] border border-[#1C2127] font-heading text-xs font-bold uppercase py-2 px-3 rounded-[2px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Counter / Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => executeDeal(offer.offeringTeam, userOffers, offer.incomingItems)}
                            className="bg-[#15803D] hover:bg-[#14171A] text-[#FAFBF9] font-heading text-xs font-bold uppercase py-2 px-3 rounded-[2px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Accept Offer</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* VIEW MODE 2: MADDEN 2-COLUMN ASSET BROWSER WITH POSITION FILTERS */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* LEFT COLUMN: YOUR TEAM ASSETS */}
          <div className="draft-panel overflow-hidden flex flex-col">
            <div className="draft-band px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <TeamLogo team={userTeam} size="sm" />
                <div>
                  <div className="font-tech text-[9px] font-bold uppercase text-[#1D4ED8]">YOUR FRANCHISE ROSTER</div>
                  <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] leading-tight">
                    {userTeam.name} ({userTeam.roster.length})
                  </h3>
                </div>
              </div>

              <div className="flex items-center border border-[#1C2127] rounded-[2px] overflow-hidden bg-[#FAFBF9]">
                <button
                  type="button"
                  onClick={() => setUserAssetTab('players')}
                  className={`px-3 py-1 font-tech text-[10px] font-bold uppercase cursor-pointer ${
                    userAssetTab === 'players' ? 'bg-[#1D4ED8] text-[#FAFBF9]' : 'text-[#4E565E]'
                  }`}
                >
                  Players ({userTeam.roster.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserAssetTab('picks')}
                  className={`px-3 py-1 font-tech text-[10px] font-bold uppercase border-l border-[#1C2127] cursor-pointer ${
                    userAssetTab === 'picks' ? 'bg-[#1D4ED8] text-[#FAFBF9]' : 'text-[#4E565E]'
                  }`}
                >
                  Picks ({userPicks.length})
                </button>
              </div>
            </div>

            {userAssetTab === 'players' ? (
              <div className="p-4 space-y-3">
                {/* Madden Position Filter Bar */}
                <div className="flex flex-wrap gap-1" role="group" aria-label="Filter your roster by position">
                  {POSITION_FILTER_PILLS.map(pos => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setUserPosFilter(pos)}
                      className={`px-2 py-1 rounded-[2px] font-tech text-[10px] font-bold uppercase border transition-colors cursor-pointer ${
                        userPosFilter === pos
                          ? 'bg-[#1D4ED8] text-[#FAFBF9] border-[#1D4ED8]'
                          : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127] hover:text-[#14171A]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>

                {/* Search + Sort Row */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-7 relative">
                    <Search className="w-3.5 h-3.5 text-[#737D87] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={e => setUserSearch(e.target.value)}
                      placeholder={`Search ${userTeam.abbreviation} players...`}
                      className="w-full bg-[#FAFBF9] border border-[#C8D0C5] focus:border-[#1D4ED8] rounded-[2px] pl-8 pr-2.5 py-1.5 font-tech text-xs text-[#14171A] focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Sort your roster"
                    value={userSort}
                    onChange={e => setUserSort(e.target.value as SortOption)}
                    className="sm:col-span-5 bg-[#FAFBF9] border border-[#C8D0C5] focus:border-[#1D4ED8] rounded-[2px] px-2.5 py-1.5 font-tech text-xs text-[#14171A] focus:outline-none"
                  >
                    <option value="overall">Sort: Overall (OVR)</option>
                    <option value="value">Sort: Trade Value</option>
                    <option value="age">Sort: Youngest Age</option>
                    <option value="salary">Sort: Cap Hit ($)</option>
                  </select>
                </div>

                {/* Roster List */}
                <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                  {filteredUserRoster.length === 0 ? (
                    <div className="py-8 text-center font-tech text-xs text-[#737D87]">
                      No players match filter ({userPosFilter}).
                    </div>
                  ) : (
                    filteredUserRoster.map(p => {
                      const isSelected = userOffers.some(o => o.type === 'player' && o.playerId === p.id);
                      const val = calculatePlayerTradeValue(p);
                      const fitsPartnerNeed = targetNeedSet.has(p.position);
                      return (
                        <div
                          key={p.id}
                          className={`p-2.5 rounded-[2px] border text-xs flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? 'bg-[#1D4ED8]/10 border-[#1D4ED8]'
                              : 'bg-[#F2F4F0] border-[#C8D0C5] hover:border-[#1C2127]'
                          }`}
                        >
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => handleToggleUserItem({ type: 'player', playerId: p.id })}
                          >
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                                {p.position}
                              </span>
                              <strong className="font-heading text-xs uppercase text-[#14171A]">{p.name}</strong>
                              <span className="font-tech text-[10px] font-bold px-1.5 py-0.2 rounded-[2px] bg-[#FAFBF9] border border-[#C8D0C5] text-[#14171A]">
                                {p.overall} OVR
                              </span>
                              {fitsPartnerNeed && (
                                <span className="font-tech text-[9px] font-bold px-1 py-0.2 rounded-[2px] bg-[#15803D]/12 text-[#15803D] border border-[#15803D]">
                                  {targetTeam.abbreviation} NEED
                                </span>
                              )}
                            </div>
                            <div className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                              Age {p.age} • {formatHeight(p.heightInches)}, {p.weightLbs} lbs • ${p.contract.salaryPerYear}M/yr ({p.contract.yearsRemaining}y) •{' '}
                              <strong className="text-[#14171A]">{val} pts</strong>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleFindOffers([{ type: 'player', playerId: p.id }])}
                              title={`Shop ${p.name} for league-wide offers`}
                              className="px-2 py-1 rounded-[2px] border border-[#1D4ED8] bg-[#FAFBF9] hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-[#FAFBF9] font-tech text-[10px] font-bold uppercase transition-colors cursor-pointer"
                            >
                              Shop
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleUserItem({ type: 'player', playerId: p.id })}
                              className={`p-1.5 rounded-[2px] border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#C81E35] border-[#C81E35] text-[#FAFBF9]'
                                  : 'bg-[#FAFBF9] border-[#1C2127] text-[#14171A] hover:bg-[#1D4ED8] hover:border-[#1D4ED8] hover:text-[#FAFBF9]'
                              }`}
                              title={isSelected ? 'Remove from block' : 'Add to block'}
                            >
                              {isSelected ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-2.5">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">
                  Click draft picks to add them to your outgoing package:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pr-1">
                  {userPicks.map(pick => {
                    const isSelected = userOffers.some(o => o.type === 'pick' && o.pickId === pick.id);
                    const val = calculatePickTradeValue(pick.round, pick.year);
                    return (
                      <button
                        key={pick.id}
                        type="button"
                        onClick={() => handleToggleUserItem({ type: 'pick', pickId: pick.id })}
                        className={`p-2.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-[#FAFBF9]'
                            : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#14171A] hover:border-[#1C2127]'
                        }`}
                      >
                        <div className="font-heading text-xs font-bold uppercase">
                          {pick.year} Round {pick.round}
                        </div>
                        <div className={`font-tech text-[10px] mt-0.5 ${isSelected ? 'text-[#E0E7FF]' : 'text-[#4E565E]'}`}>
                          {val} pts • ({pick.originalTeamId.toUpperCase()})
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: TARGET PARTNER ASSETS */}
          <div className="draft-panel overflow-hidden flex flex-col">
            <div className="draft-band px-4 py-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TeamLogo team={targetTeam} size="sm" />
                  <select
                    aria-label="Select trading partner team"
                    value={selectedTargetTeamId}
                    onChange={e => {
                      setSelectedTargetTeamId(e.target.value);
                      setTargetOffers([]);
                      setTradeStatusMessage(null);
                    }}
                    className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] px-2.5 py-1.5 font-heading text-xs font-bold uppercase text-[#14171A] focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {otherTeams.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.record.wins}-{t.record.losses} • {t.overallRating} OVR)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center border border-[#1C2127] rounded-[2px] overflow-hidden bg-[#FAFBF9]">
                  <button
                    type="button"
                    onClick={() => setTargetAssetTab('players')}
                    className={`px-3 py-1 font-tech text-[10px] font-bold uppercase cursor-pointer ${
                      targetAssetTab === 'players' ? 'bg-[#14171A] text-[#FAFBF9]' : 'text-[#4E565E]'
                    }`}
                  >
                    Players ({targetTeam.roster.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetAssetTab('picks')}
                    className={`px-3 py-1 font-tech text-[10px] font-bold uppercase border-l border-[#1C2127] cursor-pointer ${
                      targetAssetTab === 'picks' ? 'bg-[#14171A] text-[#FAFBF9]' : 'text-[#4E565E]'
                    }`}
                  >
                    Picks ({targetPicks.length})
                  </button>
                </div>
              </div>
            </div>

            {targetAssetTab === 'players' ? (
              <div className="p-4 space-y-3">
                {/* Madden Position Filter Bar (Partner Roster) */}
                <div className="flex flex-wrap gap-1" role="group" aria-label="Filter trading partner roster by position">
                  {POSITION_FILTER_PILLS.map(pos => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setTargetPosFilter(pos)}
                      className={`px-2 py-1 rounded-[2px] font-tech text-[10px] font-bold uppercase border transition-colors cursor-pointer ${
                        targetPosFilter === pos
                          ? 'bg-[#C81E35] text-[#FAFBF9] border-[#C81E35]'
                          : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127] hover:text-[#14171A]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>

                {/* Search + Sort Row */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-7 relative">
                    <Search className="w-3.5 h-3.5 text-[#737D87] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={targetSearch}
                      onChange={e => setTargetSearch(e.target.value)}
                      placeholder={`Search ${targetTeam.abbreviation} players...`}
                      className="w-full bg-[#FAFBF9] border border-[#C8D0C5] focus:border-[#C81E35] rounded-[2px] pl-8 pr-2.5 py-1.5 font-tech text-xs text-[#14171A] focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Sort trading partner roster"
                    value={targetSort}
                    onChange={e => setTargetSort(e.target.value as SortOption)}
                    className="sm:col-span-5 bg-[#FAFBF9] border border-[#C8D0C5] focus:border-[#C81E35] rounded-[2px] px-2.5 py-1.5 font-tech text-xs text-[#14171A] focus:outline-none"
                  >
                    <option value="overall">Sort: Overall (OVR)</option>
                    <option value="value">Sort: Trade Value</option>
                    <option value="age">Sort: Youngest Age</option>
                    <option value="salary">Sort: Cap Hit ($)</option>
                  </select>
                </div>

                {/* Target Roster List */}
                <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                  {filteredTargetRoster.length === 0 ? (
                    <div className="py-8 text-center font-tech text-xs text-[#737D87]">
                      No {targetTeam.abbreviation} players match filter ({targetPosFilter}).
                    </div>
                  ) : (
                    filteredTargetRoster.map(p => {
                      const isSelected = targetOffers.some(o => o.type === 'player' && o.playerId === p.id);
                      const val = calculatePlayerTradeValue(p);
                      const fillsYourNeed = userNeedSet.has(p.position);
                      return (
                        <div
                          key={p.id}
                          onClick={() => handleToggleTargetItem({ type: 'player', playerId: p.id })}
                          className={`p-2.5 rounded-[2px] border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#C81E35]/10 border-[#C81E35]'
                              : 'bg-[#F2F4F0] border-[#C8D0C5] hover:border-[#1C2127]'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                                {p.position}
                              </span>
                              <strong className="font-heading text-xs uppercase text-[#14171A]">{p.name}</strong>
                              <span className="font-tech text-[10px] font-bold px-1.5 py-0.2 rounded-[2px] bg-[#FAFBF9] border border-[#C8D0C5] text-[#14171A]">
                                {p.overall} OVR
                              </span>
                              {fillsYourNeed && (
                                <span className="font-tech text-[9px] font-bold px-1 py-0.2 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                                  YOUR NEED
                                </span>
                              )}
                            </div>
                            <div className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                              Age {p.age} • {formatHeight(p.heightInches)}, {p.weightLbs} lbs • ${p.contract.salaryPerYear}M/yr ({p.contract.yearsRemaining}y) •{' '}
                              <strong className="text-[#14171A]">{val} pts</strong>
                            </div>
                          </div>

                          <div className="shrink-0">
                            <span
                              className={`inline-flex p-1.5 rounded-[2px] border ${
                                isSelected
                                  ? 'bg-[#C81E35] border-[#C81E35] text-[#FAFBF9]'
                                  : 'bg-[#FAFBF9] border-[#1C2127] text-[#14171A]'
                              }`}
                            >
                              {isSelected ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-2.5">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">
                  Click {targetTeam.abbreviation} draft picks to request in the trade:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pr-1">
                  {targetPicks.map(pick => {
                    const isSelected = targetOffers.some(o => o.type === 'pick' && o.pickId === pick.id);
                    const val = calculatePickTradeValue(pick.round, pick.year);
                    return (
                      <button
                        key={pick.id}
                        type="button"
                        onClick={() => handleToggleTargetItem({ type: 'pick', pickId: pick.id })}
                        className={`p-2.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#C81E35] border-[#C81E35] text-[#FAFBF9]'
                            : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#14171A] hover:border-[#1C2127]'
                        }`}
                      >
                        <div className="font-heading text-xs font-bold uppercase">
                          {pick.year} Round {pick.round}
                        </div>
                        <div className={`font-tech text-[10px] mt-0.5 ${isSelected ? 'text-[#FEE2E2]' : 'text-[#4E565E]'}`}>
                          {val} pts • ({pick.originalTeamId.toUpperCase()})
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
};

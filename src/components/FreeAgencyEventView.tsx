import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { CoachProfile } from '../types/coach';
import { Player, formatHeight } from '../types/player';
import { Team } from '../types/team';
import {
  FreeAgencyWaveEvent,
  FreeAgentMarketEntry,
  FreeAgentOffer,
  buildOffseasonFreeAgencyClass,
  calculateOfferEvaluationPoints,
  evaluateTeamMotivationFit,
  resolveFreeAgencyStage,
} from '../engine/freeAgencyEngine';
import { TeamWatermark } from './TeamLogo';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  DollarSign,
  FastForward,
  Flame,
  Gavel,
  Minus,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

export interface FreeAgencyCommitPayload {
  userSignedPlayers: Player[];
  aiSignedByTeamId: Record<string, Player[]>;
  departedByTeamId: Record<string, string[]>;
  remainingUnsignedFreeAgents: Player[];
}

interface FreeAgencyEventViewProps {
  userTeam: Team;
  allTeams: Team[];
  coach: CoachProfile;
  availableCap: number;
  existingFreeAgents: Player[];
  userWalkedPlayers?: Player[];
  isAlreadyCompleted?: boolean;
  existingUserSignings?: Player[];
  onUserSignedPlayers: (players: Player[], totalYear1CapHit: number) => void;
  onCommitFreeAgencyResults: (payload: FreeAgencyCommitPayload) => void;
  onBackToResign: () => void;
  onProceedToDraft: () => void;
}

const MAX_ACTIVE_OFFERS = 5;
const POS_FILTERS = ['ALL', 'QB', 'RB', 'FB', 'WR', 'TE', 'OL', 'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'];

function interestColor(score: number): string {
  if (score >= 74) return 'text-[#15803D]';
  if (score >= 50) return 'text-[#B45309]';
  return 'text-[#C81E35]';
}

function interestBarBg(score: number): string {
  if (score >= 74) return 'bg-[#15803D]';
  if (score >= 50) return 'bg-[#B45309]';
  return 'bg-[#C81E35]';
}

function motivationChipClasses(status: 'strong' | 'neutral' | 'weak'): string {
  if (status === 'strong') return 'bg-[#15803D]/12 text-[#15803D] border-[#15803D]/40';
  if (status === 'neutral') return 'bg-[#B45309]/12 text-[#B45309] border-[#B45309]/40';
  return 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]/35';
}

export const FreeAgencyEventView: React.FC<FreeAgencyEventViewProps> = ({
  userTeam,
  allTeams,
  coach,
  availableCap,
  existingFreeAgents,
  userWalkedPlayers = [],
  isAlreadyCompleted = false,
  existingUserSignings = [],
  onUserSignedPlayers,
  onCommitFreeAgencyResults,
  onBackToResign,
  onProceedToDraft,
}) => {
  const hasCapStrategist = !!coach.skills['lead_t3'];

  // Initialize the clean, deduplicated Off-Season Free Agency Class once per Off-Season
  const initialData = useMemo(
    () => buildOffseasonFreeAgencyClass(allTeams, userTeam.id, existingFreeAgents, userWalkedPlayers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [stage, setStage] = useState<1 | 2 | 3 | 4>(isAlreadyCompleted ? 4 : 1); // 1,2,3 = Eval Waves; 4 = Complete / Open Depth Market
  const [market, setMarket] = useState<FreeAgentMarketEntry[]>(initialData.market);
  const [aiCapRemaining, setAiCapRemaining] = useState<Record<string, number>>(initialData.aiTeamCapRemaining);
  const [aiSignedAccum, setAiSignedAccum] = useState<Record<string, Player[]>>({});
  const [userSignedList, setUserSignedList] = useState<Player[]>(existingUserSignings);
  const [waveEvents, setWaveEvents] = useState<FreeAgencyWaveEvent[]>([]);

  // Filtering & Selection
  const [viewMode, setViewMode] = useState<'market' | 'myOffers' | 'signed'>('market');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [highInterestOnly, setHighInterestOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'ovr' | 'interest' | 'salary'>('ovr');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(
    initialData.market[0]?.player.id || null
  );

  // Contract Offer Builder state for currently selected FA
  const [offerYears, setOfferYears] = useState<number>(3);
  const [offerSalary, setOfferSalary] = useState<number>(10.0);
  const [offerGtdPct, setOfferGtdPct] = useState<number>(55);

  // Precompute User Team motivation fit for every player in the market
  const userFitMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateTeamMotivationFit>>();
    for (const entry of market) {
      map.set(entry.player.id, evaluateTeamMotivationFit(entry.player, entry.motivations, userTeam, coach));
    }
    return map;
  }, [market, userTeam, coach]);

  // Track user's currently active pending offers & reserved cap
  const activeUserOffers = useMemo(() => {
    const list: { entry: FreeAgentMarketEntry; offer: FreeAgentOffer; rank: number; topOffer: FreeAgentOffer }[] = [];
    for (const entry of market) {
      if (entry.signedByTeamId) continue;
      const active = entry.offers
        .filter((o) => o.status === 'active')
        .sort((a, b) => b.evaluationPoints - a.evaluationPoints);
      const userIdx = active.findIndex((o) => o.isUser);
      if (userIdx !== -1) {
        list.push({
          entry,
          offer: active[userIdx],
          rank: userIdx + 1,
          topOffer: active[0],
        });
      }
    }
    return list;
  }, [market]);

  const committedCap = useMemo(
    () => Math.round(activeUserOffers.reduce((s, item) => s + item.offer.salaryPerYear, 0) * 10) / 10,
    [activeUserOffers]
  );

  const spendableCap = Math.max(0, Math.round((availableCap - committedCap) * 10) / 10);

  const selectedEntry = useMemo(() => {
    if (!market.length) return null;
    if (selectedPlayerId) {
      const exact = market.find((e) => e.player.id === selectedPlayerId);
      if (exact) return exact;
    }
    return market.find((e) => !e.signedByTeamId) || market[0] || null;
  }, [market, selectedPlayerId]);

  const selectPlayerForNegotiation = (entry: FreeAgentMarketEntry) => {
    setSelectedPlayerId(entry.player.id);
    const existingUserOffer = entry.offers.find((o) => o.isUser && o.status === 'active');
    if (existingUserOffer) {
      setOfferYears(existingUserOffer.years);
      setOfferSalary(existingUserOffer.salaryPerYear);
      setOfferGtdPct(existingUserOffer.guaranteedPct);
    } else {
      setOfferYears(entry.expectedYears);
      setOfferSalary(entry.expectedSalary);
      setOfferGtdPct(entry.expectedGuaranteedPct);
    }
  };

  // Sync builder when initial selectedEntry loads
  React.useEffect(() => {
    if (selectedEntry && selectedEntry.player.id === selectedPlayerId) {
      const existing = selectedEntry.offers.find((o) => o.isUser && o.status === 'active');
      if (existing) {
        setOfferYears(existing.years);
        setOfferSalary(existing.salaryPerYear);
        setOfferGtdPct(existing.guaranteedPct);
      } else {
        setOfferYears(selectedEntry.expectedYears);
        setOfferSalary(selectedEntry.expectedSalary);
        setOfferGtdPct(selectedEntry.expectedGuaranteedPct);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlayerId]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return market
      .filter((entry) => {
        if (viewMode === 'market' && entry.signedByTeamId) return false;
        if (viewMode === 'signed' && !entry.signedByTeamId) return false;
        if (viewMode === 'myOffers') {
          if (entry.signedByTeamId) return false;
          if (!entry.offers.some((o) => o.isUser && o.status === 'active')) return false;
        }
        if (posFilter !== 'ALL') {
          if (posFilter === 'OL') {
            if (!['OT', 'OG', 'C'].includes(entry.player.position)) return false;
          } else if (entry.player.position !== posFilter) {
            return false;
          }
        }
        if (highInterestOnly) {
          const fit = userFitMap.get(entry.player.id);
          if (!fit || fit.interestScore < 70) return false;
        }
        if (q && !entry.player.name.toLowerCase().includes(q) && !(entry.previousTeamAbbr || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'interest') {
          const ia = userFitMap.get(a.player.id)?.interestScore ?? 50;
          const ib = userFitMap.get(b.player.id)?.interestScore ?? 50;
          return ib - ia || b.player.overall - a.player.overall;
        }
        if (sortBy === 'salary') {
          return b.expectedSalary - a.expectedSalary || b.player.overall - a.player.overall;
        }
        return b.player.overall - a.player.overall || b.expectedSalary - a.expectedSalary;
      });
  }, [market, viewMode, posFilter, highInterestOnly, searchQuery, sortBy, userFitMap]);

  // Apply quick preset in Offer Builder
  const applyPreset = (tier: 'friendly' | 'fair' | 'aggressive' | 'max') => {
    if (!selectedEntry) return;
    if (tier === 'friendly') {
      setOfferSalary(Math.max(1.0, Math.round(selectedEntry.expectedSalary * 0.9 * 2) / 2));
      setOfferGtdPct(Math.max(35, selectedEntry.expectedGuaranteedPct - 10));
      setOfferYears(selectedEntry.expectedYears);
    } else if (tier === 'fair') {
      setOfferSalary(selectedEntry.expectedSalary);
      setOfferGtdPct(selectedEntry.expectedGuaranteedPct);
      setOfferYears(selectedEntry.expectedYears);
    } else if (tier === 'aggressive') {
      setOfferSalary(Math.round(selectedEntry.expectedSalary * 1.12 * 2) / 2);
      setOfferGtdPct(Math.min(80, selectedEntry.expectedGuaranteedPct + 12));
      setOfferYears(selectedEntry.expectedYears);
    } else {
      setOfferSalary(Math.round(selectedEntry.expectedSalary * 1.25 * 2) / 2);
      setOfferGtdPct(Math.min(90, selectedEntry.expectedGuaranteedPct + 22));
      setOfferYears(selectedEntry.expectedYears);
    }
  };

  // Submit or update user's contract offer on selectedEntry
  const handleSubmitOrUpdateOffer = () => {
    if (!selectedEntry || selectedEntry.signedByTeamId || stage === 4) return;
    const existingOffer = selectedEntry.offers.find((o) => o.isUser && o.status === 'active');

    if (!existingOffer && activeUserOffers.length >= MAX_ACTIVE_OFFERS) {
      alert(`You already have ${MAX_ACTIVE_OFFERS} active Free Agency offers (Madden 5-offer cap). Withdraw one or advance the evaluation stage first.`);
      return;
    }

    const effectiveAvailableForThisOffer = spendableCap + (existingOffer ? existingOffer.salaryPerYear : 0);
    if (offerSalary > effectiveAvailableForThisOffer) {
      alert(`Not enough remaining cap space! You have $${effectiveAvailableForThisOffer.toFixed(1)}M available for this offer.`);
      return;
    }

    const fit = userFitMap.get(selectedEntry.player.id) || evaluateTeamMotivationFit(selectedEntry.player, selectedEntry.motivations, userTeam, coach);
    const evalPts = calculateOfferEvaluationPoints({
      entry: selectedEntry,
      years: offerYears,
      salaryPerYear: offerSalary,
      guaranteedPct: offerGtdPct,
      interestScore: fit.interestScore,
      hasCapStrategistPerk: hasCapStrategist,
    });

    const newOffer: FreeAgentOffer = {
      id: existingOffer?.id || `user_offer_${selectedEntry.player.id}_${Date.now()}`,
      playerId: selectedEntry.player.id,
      teamId: userTeam.id,
      teamName: userTeam.name,
      teamAbbr: userTeam.abbreviation,
      isUser: true,
      years: offerYears,
      salaryPerYear: offerSalary,
      guaranteedPct: offerGtdPct,
      totalValue: Math.round(offerSalary * offerYears * 10) / 10,
      guaranteedMoney: Math.round(offerSalary * offerYears * (offerGtdPct / 100) * 10) / 10,
      evaluationPoints: evalPts,
      interestScore: fit.interestScore,
      status: 'active',
    };

    setMarket((prev) =>
      prev.map((e) => {
        if (e.player.id !== selectedEntry.player.id) return e;
        const others = e.offers.filter((o) => !o.isUser);
        const nextOffers = [...others, newOffer].sort((a, b) => b.evaluationPoints - a.evaluationPoints);
        return { ...e, offers: nextOffers };
      })
    );
  };

  const handleWithdrawOffer = (playerId: string) => {
    setMarket((prev) =>
      prev.map((e) => {
        if (e.player.id !== playerId) return e;
        return { ...e, offers: e.offers.filter((o) => !o.isUser) };
      })
    );
  };

  // Post-Stage-3 Depth Signing (1-year instant deal on leftover unsigned players)
  const handleInstantDepthSign = (entry: FreeAgentMarketEntry) => {
    if (entry.signedByTeamId) return;
    const minSalary = Math.max(1.0, Math.round(entry.expectedSalary * 0.85 * 2) / 2);
    if (availableCap < minSalary) {
      alert(`Not enough cap space ($${availableCap.toFixed(1)}M remaining vs $${minSalary.toFixed(1)}M needed).`);
      return;
    }

    const signedPlayer: Player = {
      ...entry.player,
      depthChartOrder: 2,
      morale: 92,
      stamina: 94,
      contract: {
        salaryPerYear: minSalary,
        yearsRemaining: 1,
        guaranteed: Math.round(minSalary * 0.4 * 10) / 10,
        totalValue: minSalary,
      },
    };

    const nextMarket = market.map((e) =>
      e.player.id === entry.player.id
        ? {
            ...e,
            signedByTeamId: userTeam.id,
            signedByTeamAbbr: userTeam.abbreviation,
            signedContract: { years: 1, salaryPerYear: minSalary, guaranteedPct: 40, totalValue: minSalary },
          }
        : e
    );

    const nextUserSigned = [...userSignedList, signedPlayer];
    setMarket(nextMarket);
    setUserSignedList(nextUserSigned);
    onUserSignedPlayers([signedPlayer], minSalary);
    onCommitFreeAgencyResults({
      userSignedPlayers: nextUserSigned,
      aiSignedByTeamId: aiSignedAccum,
      departedByTeamId: initialData.departedByTeamId,
      remainingUnsignedFreeAgents: nextMarket.filter((e) => !e.signedByTeamId).map((e) => e.player),
    });
  };

  // Advance Free Agency Evaluation Wave (1 -> 2, 2 -> 3, 3 -> Complete)
  const handleAdvanceWave = () => {
    if (stage === 4) return;
    const currentWave = stage as 1 | 2 | 3;

    const result = resolveFreeAgencyStage({
      stage: currentWave,
      market,
      allTeams,
      userTeamId: userTeam.id,
      aiCapRemaining,
    });

    setMarket(result.updatedMarket);
    setAiCapRemaining(result.updatedAiCap);
    setWaveEvents(result.events);

    // Accumulate AI signings
    const mergedAi: Record<string, Player[]> = {};
    for (const [tid, list] of Object.entries(aiSignedAccum)) {
      mergedAi[tid] = [...list];
    }
    for (const [tid, list] of Object.entries(result.newlySignedAiByTeam)) {
      if (!mergedAi[tid]) mergedAi[tid] = [];
      mergedAi[tid].push(...list);
    }
    setAiSignedAccum(mergedAi);

    // Process user's newly signed players immediately
    let nextUserSigned = userSignedList;
    if (result.newlySignedUserPlayers.length > 0) {
      nextUserSigned = [...userSignedList, ...result.newlySignedUserPlayers];
      setUserSignedList(nextUserSigned);
      const totalHit = Math.round(
        result.newlySignedUserPlayers.reduce((s, p) => s + p.contract.salaryPerYear, 0) * 10
      ) / 10;
      onUserSignedPlayers(result.newlySignedUserPlayers, totalHit);
      confetti({ particleCount: 95, spread: 75 });
    }

    const nextStage = (currentWave + 1) as 2 | 3 | 4;
    setStage(nextStage);

    // Commit league-wide departures & signings cleanly when Stage 3 resolves (and after each wave with signings)
    if (nextStage === 4 || result.newlySignedUserPlayers.length > 0 || Object.keys(result.newlySignedAiByTeam).length > 0) {
      onCommitFreeAgencyResults({
        userSignedPlayers: nextUserSigned,
        aiSignedByTeamId: mergedAi,
        departedByTeamId: initialData.departedByTeamId,
        remainingUnsignedFreeAgents: result.updatedMarket.filter((e) => !e.signedByTeamId).map((e) => e.player),
      });
    }
  };

  // Preview evaluation points for the currently selected player & builder settings
  const selectedFit = selectedEntry ? userFitMap.get(selectedEntry.player.id) : undefined;
  const previewEvalPoints = useMemo(() => {
    if (!selectedEntry || !selectedFit) return 0;
    return calculateOfferEvaluationPoints({
      entry: selectedEntry,
      years: offerYears,
      salaryPerYear: offerSalary,
      guaranteedPct: offerGtdPct,
      interestScore: selectedFit.interestScore,
      hasCapStrategistPerk: hasCapStrategist,
    });
  }, [selectedEntry, selectedFit, offerYears, offerSalary, offerGtdPct, hasCapStrategist]);

  const previewRank = useMemo(() => {
    if (!selectedEntry) return 1;
    const rivalPts = selectedEntry.offers
      .filter((o) => !o.isUser && o.status === 'active')
      .map((o) => o.evaluationPoints);
    return rivalPts.filter((pts) => pts > previewEvalPoints).length + 1;
  }, [selectedEntry, previewEvalPoints]);

  const unsignedCount = market.filter((e) => !e.signedByTeamId).length;
  const signedCount = market.filter((e) => !!e.signedByTeamId).length;

  return (
    <div className="space-y-4">
      {/* MADDEN-STYLE 3-STAGE FREE AGENCY BROADCAST HEADER */}
      <div className="draft-panel reg-corners p-5 relative overflow-hidden space-y-4">
        <TeamWatermark team={userTeam} opacity={0.05} className="absolute -right-8 -top-8 w-56 h-56" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#15803D] flex items-center gap-1.5">
              <Gavel className="w-3.5 h-3.5" />
              <span>NFL FREE AGENCY // COMPETITIVE 3-STAGE BIDDING PERIOD</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#14171A] leading-none mt-1">
              {stage === 1
                ? 'EVALUATION STAGE 1: LEGAL TAMPERING'
                : stage === 2
                  ? 'EVALUATION STAGE 2: BIDDING WAR HEATS UP'
                  : stage === 3
                    ? 'EVALUATION STAGE 3: FINAL SIGNING DAY'
                    : 'FREE AGENCY COMPLETE // OPEN DEPTH MARKET'}
            </h3>
            <p className="text-xs text-[#4E565E] mt-1 max-w-2xl">
              {stage < 4
                ? 'Compete against all 31 AI franchises. Match each player’s 3 Motivations, structure years & guaranteed money, and outbid rival clubs across 3 evaluation waves.'
                : 'All 3 competitive bidding waves are complete! Sign remaining unsigned depth players on 1-year deals or continue to the Live NFL Draft.'}
            </p>
          </div>

          {/* Cap & Offer Slots Summary + Advance CTA */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] px-3 py-1.5 text-center">
              <div className="font-tech text-[9px] uppercase text-[#4E565E] font-bold">Spendable Cap</div>
              <div className="font-display text-xl font-bold text-[#15803D] leading-none">${spendableCap.toFixed(1)}M</div>
              {committedCap > 0 && (
                <div className="font-tech text-[9px] text-[#B45309] font-bold">${committedCap.toFixed(1)}M in bids</div>
              )}
            </div>

            <div className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] px-3 py-1.5 text-center">
              <div className="font-tech text-[9px] uppercase text-[#4E565E] font-bold">Active Bids</div>
              <div className="font-display text-xl font-bold text-[#1D4ED8] leading-none">
                {activeUserOffers.length} / {MAX_ACTIVE_OFFERS}
              </div>
              <div className="font-tech text-[9px] text-[#15803D] font-bold">{userSignedList.length} Signed</div>
            </div>

            {stage < 4 ? (
              <button
                type="button"
                onClick={handleAdvanceWave}
                className="bg-[#C81E35] hover:bg-[#A6172B] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-4 py-3 rounded-[2px] shadow-[3px_3px_0_#14171A] cursor-pointer flex items-center gap-1.5"
              >
                <FastForward className="w-4 h-4" />
                <span>
                  {stage === 1
                    ? 'Advance to Stage 2'
                    : stage === 2
                      ? 'Advance to Signing Day'
                      : 'Finalize Decisions'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onProceedToDraft}
                className="bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-5 py-3 rounded-[2px] shadow-[3px_3px_0_#14171A] cursor-pointer flex items-center gap-1.5"
              >
                <span>Enter Stage 3: Live NFL Draft</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 3-Stage Evaluation Progress Bar */}
        <div className="relative z-10 grid grid-cols-4 gap-2 pt-2 border-t border-[#1C2127]/20">
          {[
            { num: 1, label: 'Stage 1: Tampering' },
            { num: 2, label: 'Stage 2: Counter-Bids' },
            { num: 3, label: 'Stage 3: Signing Day' },
            { num: 4, label: 'Open Depth Market' },
          ].map((st) => {
            const isActive = stage === st.num;
            const isDone = stage > st.num;
            return (
              <div
                key={st.num}
                className={`px-2.5 py-1.5 rounded-[2px] border font-tech text-[10px] font-bold uppercase flex items-center justify-between ${
                  isActive
                    ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                    : isDone
                      ? 'bg-[#15803D]/12 text-[#15803D] border-[#15803D]/40'
                      : 'bg-[#F2F4F0] text-[#737D87] border-[#C8D0C5]'
                }`}
              >
                <span className="truncate">{st.label}</span>
                {isDone && <Check className="w-3 h-3 shrink-0" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* WAVE EVALUATION RECAP ALERTS (OUTBID / SIGNED / BLOCKBUSTERS) */}
      {waveEvents.length > 0 && (
        <div className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] p-4 space-y-2 shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
          <div className="flex items-center justify-between">
            <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A] flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#C81E35]" />
              <span>Latest Wave Decisions &amp; Bidding Alerts ({waveEvents.length})</span>
            </span>
            <button
              type="button"
              onClick={() => setWaveEvents([])}
              className="font-tech text-[10px] text-[#4E565E] hover:text-[#14171A] cursor-pointer flex items-center gap-0.5"
            >
              <X className="w-3 h-3" /> Dismiss
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
            {waveEvents.slice(0, 12).map((ev, i) => (
              <div
                key={`${ev.playerId}_${i}`}
                onClick={() => {
                  const found = market.find((m) => m.player.id === ev.playerId);
                  if (found) selectPlayerForNegotiation(found);
                }}
                className={`px-3 py-2 rounded-[2px] border text-xs cursor-pointer flex items-start gap-2 ${
                  ev.type === 'user_signed'
                    ? 'bg-[#15803D]/10 border-[#15803D] text-[#14171A]'
                    : ev.type === 'user_outbid'
                      ? 'bg-[#B45309]/12 border-[#B45309] text-[#14171A]'
                      : ev.type === 'user_lost'
                        ? 'bg-[#C81E35]/10 border-[#C81E35] text-[#14171A]'
                        : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#4E565E]'
                }`}
              >
                {ev.type === 'user_signed' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                ) : ev.type === 'user_outbid' ? (
                  <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                ) : ev.type === 'user_lost' ? (
                  <X className="w-4 h-4 text-[#C81E35] shrink-0 mt-0.5" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                )}
                <span className="leading-snug">{ev.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW MODE TABS + POSITION FILTER + SEARCH */}
      <div className="draft-panel p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('market')}
              className={`px-3 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                viewMode === 'market'
                  ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                  : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
              }`}
            >
              Open Market ({unsignedCount})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('myOffers')}
              className={`px-3 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider border cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'myOffers'
                  ? 'bg-[#1D4ED8] text-[#FAFBF9] border-[#14171A]'
                  : 'bg-[#F2F4F0] text-[#1D4ED8] border-[#1D4ED8]/50 hover:bg-[#1D4ED8]/10'
              }`}
            >
              <span>My Active Offers ({activeUserOffers.length}/{MAX_ACTIVE_OFFERS})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('signed')}
              className={`px-3 py-1.5 rounded-[2px] font-heading text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                viewMode === 'signed'
                  ? 'bg-[#15803D] text-[#FAFBF9] border-[#14171A]'
                  : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
              }`}
            >
              League Signings ({signedCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHighInterestOnly((v) => !v)}
              className={`px-2.5 py-1 rounded-[2px] font-tech text-[11px] font-bold border cursor-pointer ${
                highInterestOnly
                  ? 'bg-[#15803D] text-[#FAFBF9] border-[#14171A]'
                  : 'bg-[#FAFBF9] text-[#15803D] border-[#15803D]/50'
              }`}
            >
              High Interest (70%+)
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'ovr' | 'interest' | 'salary')}
              className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-2 py-1 font-tech text-[11px] font-bold text-[#14171A]"
            >
              <option value="ovr">Sort: Overall</option>
              <option value="interest">Sort: Team Interest</option>
              <option value="salary">Sort: Market Value</option>
            </select>

            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-[#4E565E] absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player..."
                className="w-full pl-7 pr-2.5 py-1 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] font-tech text-[11px] text-[#14171A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {POS_FILTERS.map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPosFilter(pos)}
              className={`px-2.5 py-1 rounded-[2px] font-tech text-[11px] font-bold border cursor-pointer ${
                posFilter === pos
                  ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                  : 'bg-[#F2F4F0] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN 2-COLUMN WAR ROOM: MARKET BOARD (2 COLS) + NEGOTIATION PANEL (1 COL) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* LEFT 2 COLS: FREE AGENTS TABLE */}
        <div className="lg:col-span-2 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
          <div className="overflow-x-auto max-h-[640px] scrollbar-thin">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[10px] border-b border-[#1C2127] sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-2 text-center">OVR</th>
                  <th className="py-2.5 px-2.5">Interest &amp; Motivations</th>
                  <th className="py-2.5 px-2.5">Market Ask</th>
                  <th className="py-2.5 px-2.5">Bidding Competition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8D0C5]">
                {filteredEntries.map((entry) => {
                  const fit = userFitMap.get(entry.player.id);
                  const interest = fit?.interestScore ?? 55;
                  const isSelected = selectedEntry?.player.id === entry.player.id;
                  const activeBids = entry.offers
                    .filter((o) => o.status === 'active')
                    .sort((a, b) => b.evaluationPoints - a.evaluationPoints);
                  const userRankIdx = activeBids.findIndex((o) => o.isUser);
                  const top3Teams = activeBids.slice(0, 3);

                  return (
                    <tr
                      key={entry.player.id}
                      onClick={() => selectPlayerForNegotiation(entry)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#F2F4F0] border-l-4 border-[#C81E35]'
                          : userRankIdx === 0
                            ? 'bg-[#15803D]/[0.04] hover:bg-[#F2F4F0]'
                            : userRankIdx > 0
                              ? 'bg-[#B45309]/[0.06] hover:bg-[#F2F4F0]'
                              : 'hover:bg-[#F2F4F0]'
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-tech text-[10px] font-black px-1.5 py-0.5 bg-[#1D4ED8]/10 text-[#1D4ED8] rounded-[2px]">
                            {entry.player.position}
                          </span>
                          <span className="font-bold text-[#14171A]">{entry.player.name}</span>
                          {entry.previousTeamAbbr && entry.previousTeamAbbr !== 'FA' && (
                            <span className="font-tech text-[9px] font-bold px-1 py-0.2 bg-[#E7EBE4] text-[#4E565E] rounded-[2px]">
                              ex-{entry.previousTeamAbbr}
                            </span>
                          )}
                        </div>
                        <div className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                          Age {entry.player.age} • {formatHeight(entry.player.heightInches)}, {entry.player.weightLbs} lbs • {entry.player.attributes.speed} SPD
                        </div>
                      </td>

                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`font-display text-lg font-bold ${
                            entry.player.overall >= 85
                              ? 'text-[#B45309]'
                              : entry.player.overall >= 80
                                ? 'text-[#15803D]'
                                : 'text-[#14171A]'
                          }`}
                        >
                          {entry.player.overall}
                        </span>
                      </td>

                      <td className="py-2.5 px-2.5 min-w-[190px]">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="flex-1 h-1.5 bg-[#E7EBE4] rounded-full overflow-hidden">
                            <div
                              className={`h-full ${interestBarBg(interest)}`}
                              style={{ width: `${interest}%` }}
                            />
                          </div>
                          <span className={`font-tech text-[10px] font-bold ${interestColor(interest)}`}>
                            {interest}%
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {fit?.matches.map((m) => (
                            <span
                              key={m.motivation}
                              className={`font-tech text-[9px] font-bold px-1.5 py-0.2 rounded-[2px] border ${motivationChipClasses(
                                m.status
                              )}`}
                            >
                              {m.motivation}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <div className="font-tech font-bold text-[#14171A]">
                          ${entry.expectedSalary.toFixed(1)}M/yr
                        </div>
                        <div className="font-tech text-[10px] text-[#4E565E]">
                          {entry.expectedYears} yrs • {entry.expectedGuaranteedPct}% gtd
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5">
                        {entry.signedByTeamId ? (
                          <span
                            className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] inline-block ${
                              entry.signedByTeamId === userTeam.id
                                ? 'bg-[#15803D] text-[#FAFBF9]'
                                : 'bg-[#14171A] text-[#FAFBF9]'
                            }`}
                          >
                            Signed: {entry.signedByTeamAbbr}
                            {entry.signedContract ? ` ($${entry.signedContract.salaryPerYear.toFixed(1)}M)` : ''}
                          </span>
                        ) : (
                          <div className="space-y-1">
                            {userRankIdx !== -1 && (
                              <span
                                className={`font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] inline-block ${
                                  userRankIdx === 0
                                    ? 'bg-[#15803D] text-[#FAFBF9]'
                                    : 'bg-[#C81E35] text-[#FAFBF9]'
                                }`}
                              >
                                {userRankIdx === 0 ? '★ #1 LEADING' : `OUTBID (#${userRankIdx + 1})`}
                              </span>
                            )}
                            {top3Teams.length > 0 ? (
                              <div className="flex items-center gap-1 flex-wrap">
                                {top3Teams.map((o, idx) => (
                                  <span
                                    key={o.id}
                                    className={`font-tech text-[9px] font-bold px-1.5 py-0.2 rounded-[2px] border ${
                                      o.isUser
                                        ? 'bg-[#1D4ED8]/15 text-[#1D4ED8] border-[#1D4ED8]'
                                        : 'bg-[#F2F4F0] text-[#14171A] border-[#C8D0C5]'
                                    }`}
                                  >
                                    {idx + 1}. {o.teamAbbr}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="font-tech text-[10px] text-[#15803D] font-bold">
                                No Bids Yet
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredEntries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center font-tech text-xs text-[#4E565E]">
                      No free agents match your current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT 1 COL: MADDEN CONTRACT NEGOTIATION & MOTIVATION INSPECTOR */}
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 shadow-[3px_3px_0_rgba(20,23,26,0.07)] space-y-4 h-fit sticky top-20">
          {selectedEntry && selectedFit ? (
            <>
              {/* Player Header */}
              <div className="flex items-start justify-between gap-2 border-b border-[#C8D0C5] pb-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-tech text-xs font-black text-[#1D4ED8]">
                      {selectedEntry.player.position}
                    </span>
                    <span className="font-tech text-[10px] text-[#4E565E]">
                      • Age {selectedEntry.player.age} • {selectedEntry.player.college}
                    </span>
                  </div>
                  <h4 className="font-display text-2xl font-bold uppercase text-[#14171A] leading-tight">
                    {selectedEntry.player.name}
                  </h4>
                  <div className="font-tech text-[10px] text-[#4E565E]">
                    {formatHeight(selectedEntry.player.heightInches)}, {selectedEntry.player.weightLbs} lbs • {selectedEntry.player.devTrait || 'Normal'} Dev
                  </div>
                </div>
                <div className="bg-[#14171A] text-[#FAFBF9] rounded-[2px] px-2.5 py-1 text-center shrink-0">
                  <div className="font-tech text-[9px] uppercase text-[#C8D0C5]">OVR</div>
                  <div className="font-display text-xl font-bold leading-none text-[#F59E0B]">
                    {selectedEntry.player.overall}
                  </div>
                </div>
              </div>

              {/* Team Interest Meter & 3 Motivations Breakdown */}
              <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-[11px] font-bold uppercase text-[#14171A]">
                    Interest in {userTeam.abbreviation}
                  </span>
                  <span className={`font-display text-lg font-bold ${interestColor(selectedFit.interestScore)}`}>
                    {selectedFit.interestScore}%
                  </span>
                </div>
                <div className="h-2 bg-[#E7EBE4] rounded-full overflow-hidden">
                  <div
                    className={`h-full ${interestBarBg(selectedFit.interestScore)}`}
                    style={{ width: `${selectedFit.interestScore}%` }}
                  />
                </div>
                <div className="space-y-1.5 pt-1">
                  {selectedFit.matches.map((m) => (
                    <div key={m.motivation} className="text-[11px] leading-snug">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#14171A]">{m.motivation}</span>
                        <span
                          className={`font-tech text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-[2px] border ${motivationChipClasses(
                            m.status
                          )}`}
                        >
                          {m.status === 'strong' ? 'Strong Fit' : m.status === 'neutral' ? 'Neutral' : 'Mismatch'}
                        </span>
                      </div>
                      <div className="font-tech text-[10px] text-[#4E565E]">{m.reason}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Competing Offers Leaderboard */}
              <div className="space-y-1.5">
                <div className="font-heading text-[11px] font-bold uppercase text-[#14171A] flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#C81E35]" />
                    <span>Top Competing Offers</span>
                  </span>
                  <span className="font-tech text-[10px] text-[#4E565E]">
                    {selectedEntry.offers.filter((o) => o.status === 'active' || o.status === 'accepted').length} Club(s)
                  </span>
                </div>

                {selectedEntry.offers.length === 0 ? (
                  <div className="bg-[#15803D]/8 border border-[#15803D]/40 rounded-[2px] p-2.5 font-tech text-[10px] text-[#15803D] font-bold text-center">
                    No competing offers yet — great opportunity to sign near market value!
                  </div>
                ) : (
                  <div className="space-y-1">
                    {selectedEntry.offers
                      .filter((o) => o.status === 'active' || o.status === 'accepted')
                      .sort((a, b) => b.evaluationPoints - a.evaluationPoints)
                      .slice(0, 4)
                      .map((off, idx) => (
                        <div
                          key={off.id}
                          className={`px-2.5 py-1.5 rounded-[2px] border flex items-center justify-between text-[11px] ${
                            off.isUser
                              ? 'bg-[#1D4ED8]/10 border-[#1D4ED8] font-bold'
                              : idx === 0
                                ? 'bg-[#C81E35]/8 border-[#C81E35]/50'
                                : 'bg-[#F2F4F0] border-[#C8D0C5]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-tech font-bold text-[#4E565E]">#{idx + 1}</span>
                            <span className="font-bold text-[#14171A]">
                              {off.isUser ? `${off.teamAbbr} (YOU)` : off.teamName}
                            </span>
                          </div>
                          <div className="font-tech text-[10px] text-right">
                            <span className="font-bold text-[#14171A]">{off.evaluationPoints} PTS</span>
                            <span className="text-[#4E565E] ml-1.5">
                              ({off.years}y / ${off.salaryPerYear.toFixed(1)}M)
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Contract Offer Builder OR Signed Status */}
              {selectedEntry.signedByTeamId ? (
                <div className="bg-[#14171A] text-[#FAFBF9] rounded-[2px] p-3.5 text-center space-y-1">
                  <div className="font-tech text-[10px] uppercase text-[#F59E0B] font-bold">
                    OFFICIALLY SIGNED
                  </div>
                  <div className="font-display text-xl font-bold">
                    {selectedEntry.signedByTeamId === userTeam.id
                      ? `JOINED ${userTeam.name}!`
                      : `SIGNED WITH ${selectedEntry.signedByTeamAbbr}`}
                  </div>
                  {selectedEntry.signedContract && (
                    <div className="font-tech text-xs text-[#C8D0C5]">
                      {selectedEntry.signedContract.years} Yrs • ${selectedEntry.signedContract.salaryPerYear.toFixed(1)}M/yr (${selectedEntry.signedContract.totalValue.toFixed(1)}M Total • {selectedEntry.signedContract.guaranteedPct}% Gtd)
                    </div>
                  )}
                </div>
              ) : stage === 4 ? (
                <div className="space-y-2.5 pt-1 border-t border-[#C8D0C5]">
                  <div className="font-tech text-[11px] text-[#4E565E]">
                    Competitive waves are complete. You can sign this remaining free agent immediately to a 1-year depth contract.
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInstantDepthSign(selectedEntry)}
                    className="w-full bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs py-2.5 rounded-[2px] cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      Sign 1-Yr Deal (${Math.max(1.0, Math.round(selectedEntry.expectedSalary * 0.85 * 2) / 2).toFixed(1)}M)
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-[#C8D0C5]">
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>Contract Offer Builder</span>
                    </span>
                    {hasCapStrategist && (
                      <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 bg-[#15803D]/12 text-[#15803D] border border-[#15803D]/40 rounded-[2px]">
                        +7% CAP GURU PERK
                      </span>
                    )}
                  </div>

                  {/* Quick Presets */}
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { id: 'friendly', label: 'Friendly' },
                      { id: 'fair', label: 'Fair' },
                      { id: 'aggressive', label: 'Strong' },
                      { id: 'max', label: 'All-In' },
                    ].map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => applyPreset(pr.id as 'friendly' | 'fair' | 'aggressive' | 'max')}
                        className="bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border border-[#1C2127] rounded-[2px] py-1 font-tech text-[10px] font-bold cursor-pointer transition-colors"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>

                  {/* Years Selector */}
                  <div>
                    <div className="flex items-center justify-between font-tech text-[10px] mb-1">
                      <span className="text-[#4E565E] font-bold uppercase">Contract Length</span>
                      <span className="font-bold text-[#14171A]">{offerYears} Year{offerYears > 1 ? 's' : ''} (Ask: {selectedEntry.expectedYears}y)</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map((yr) => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => setOfferYears(yr)}
                          className={`py-1 rounded-[2px] font-tech text-xs font-bold border cursor-pointer ${
                            offerYears === yr
                              ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                              : 'bg-[#FAFBF9] text-[#14171A] border-[#C8D0C5]'
                          }`}
                        >
                          {yr}Y
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Annual Salary Stepper */}
                  <div>
                    <div className="flex items-center justify-between font-tech text-[10px] mb-1">
                      <span className="text-[#4E565E] font-bold uppercase">Annual Salary (AAV)</span>
                      <span className="font-bold text-[#15803D]">
                        ${offerSalary.toFixed(1)}M / yr (Ask: ${selectedEntry.expectedSalary.toFixed(1)}M)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOfferSalary((s) => Math.max(1.0, Math.round((s - 0.5) * 2) / 2))}
                        className="w-7 h-7 bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] border border-[#1C2127] rounded-[2px] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="range"
                        min={1}
                        max={Math.max(30, Math.ceil(selectedEntry.expectedSalary * 1.6))}
                        step={0.5}
                        value={offerSalary}
                        onChange={(e) => setOfferSalary(parseFloat(e.target.value))}
                        className="flex-1 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setOfferSalary((s) => Math.min(45, Math.round((s + 0.5) * 2) / 2))}
                        className="w-7 h-7 bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] border border-[#1C2127] rounded-[2px] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Guaranteed % / Signing Bonus */}
                  <div>
                    <div className="flex items-center justify-between font-tech text-[10px] mb-1">
                      <span className="text-[#4E565E] font-bold uppercase">Signing Bonus / Guaranteed</span>
                      <span className="font-bold text-[#B45309]">
                        {offerGtdPct}% (${(offerSalary * offerYears * (offerGtdPct / 100)).toFixed(1)}M Gtd)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOfferGtdPct((g) => Math.max(25, g - 5))}
                        className="w-7 h-7 bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] border border-[#1C2127] rounded-[2px] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="range"
                        min={25}
                        max={90}
                        step={5}
                        value={offerGtdPct}
                        onChange={(e) => setOfferGtdPct(parseInt(e.target.value, 10))}
                        className="flex-1 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setOfferGtdPct((g) => Math.min(90, g + 5))}
                        className="w-7 h-7 bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] border border-[#1C2127] rounded-[2px] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Live Offer Score & Rank Preview */}
                  <div className="bg-[#14171A] text-[#FAFBF9] rounded-[2px] p-3 flex items-center justify-between">
                    <div>
                      <div className="font-tech text-[9px] uppercase text-[#C8D0C5]">
                        Total Deal: ${(offerSalary * offerYears).toFixed(1)}M
                      </div>
                      <div className="font-display text-xl font-bold leading-tight">
                        {previewEvalPoints} OFFER PTS
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] ${
                          previewRank === 1 ? 'bg-[#15803D] text-[#FAFBF9]' : 'bg-[#C81E35] text-[#FAFBF9]'
                        }`}
                      >
                        {previewRank === 1 ? 'PROJECTED #1' : `RANK #${previewRank}`}
                      </span>
                      <div className="font-tech text-[9px] text-[#C8D0C5] mt-0.5">
                        {previewRank === 1 ? 'Leads all bids' : 'Behind top rival'}
                      </div>
                    </div>
                  </div>

                  {/* Submit / Update / Withdraw Buttons */}
                  {(() => {
                    const existingUserOffer = selectedEntry.offers.find((o) => o.isUser && o.status === 'active');
                    return (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={handleSubmitOrUpdateOffer}
                          className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs py-2.5 rounded-[2px] shadow-[2px_2px_0_#14171A] cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          <span>{existingUserOffer ? 'Update Active Offer' : 'Submit Contract Offer'}</span>
                        </button>
                        {existingUserOffer && (
                          <button
                            type="button"
                            onClick={() => handleWithdrawOffer(selectedEntry.player.id)}
                            className="w-full bg-[#FAFBF9] hover:bg-[#C81E35]/10 text-[#C81E35] border border-[#C81E35] font-tech uppercase font-bold text-[10px] py-1.5 rounded-[2px] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Withdraw Offer (Free Cap &amp; Slot)</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-[#737D87] text-center py-8">
              Select a free agent to view Motivations, Competing Offers, and build a Contract Offer.
            </div>
          )}
        </div>
      </div>

      {/* Stage 2 Footer Navigation */}
      <div className="flex justify-between items-center pt-3 border-t border-[#1C2127]/35">
        <button
          type="button"
          onClick={onBackToResign}
          className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] border border-[#1C2127] font-bold text-xs px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer"
        >
          ← Back: Re-Signings
        </button>
        <button
          type="button"
          onClick={onProceedToDraft}
          className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-5 py-2.5 rounded-[2px] shadow-[2px_2px_0_#14171A] cursor-pointer flex items-center gap-1.5"
        >
          <span>Next: Live NFL Draft Event</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

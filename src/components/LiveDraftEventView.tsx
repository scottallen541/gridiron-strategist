import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Team } from '../types/team';
import { Player } from '../types/player';
import { DraftPick, DraftProspect } from '../types/draft';
import {
  DraftTradeDownOffer,
  LiveDraftSlot,
  buildLiveDraftOrder,
  convertProspectToRookiePlayer,
  expandDraftPoolForSevenRounds,
  generateTradeDownOffers,
  gradeDraftPick,
  selectAiDraftProspect,
} from '../engine/liveDraftEngine';
import { getTeamPositionNeeds } from '../engine/tradeEngine';
import { ALL_SKILL_RATING_KEYS, getPositionKeyAttributes } from '../engine/draftEngine';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import {
  ArrowLeftRight,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FastForward,
  GraduationCap,
  Play,
  Search,
  SkipForward,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';

export interface CompletedDraftRookieEntry {
  player: Player;
  slot: LiveDraftSlot;
}

interface LiveDraftEventViewProps {
  draftYear: number;
  userTeam: Team;
  allTeams: Team[];
  allPicks: DraftPick[];
  baseProspects: DraftProspect[];
  favoriteProspectIds: string[];
  onToggleFavoriteProspect: (prospectId: string) => void;
  championTeamId?: string;
  runnerUpTeamId?: string;
  isAlreadyCompleted?: boolean;
  existingUserDraftClass?: CompletedDraftRookieEntry[];
  onUserDraftedRookie: (rookie: Player, slot: LiveDraftSlot) => void;
  onDraftCompleted: (payload: {
    userRookies: CompletedDraftRookieEntry[];
    aiTeamRookies: Record<string, Player[]>;
    draftedProspectIds: string[];
    completedSlots: LiveDraftSlot[];
  }) => void;
  onProceedToCutdowns: () => void;
  onBackToFreeAgency: () => void;
}

const POS_FILTERS = ['All', 'QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS', 'K', 'P'];

function valueBadgeClasses(grade?: LiveDraftSlot['valueGrade']): string {
  switch (grade) {
    case 'STEAL!':
      return 'bg-[#15803D] text-[#FAFBF9] border-[#14171A]';
    case 'GREAT VALUE':
      return 'bg-[#15803D]/15 text-[#15803D] border-[#15803D]/50';
    case 'SOLID PICK':
      return 'bg-[#1D4ED8]/12 text-[#1D4ED8] border-[#1D4ED8]/40';
    case 'SLIGHT REACH':
      return 'bg-[#B45309]/15 text-[#B45309] border-[#B45309]/50';
    case 'REACH':
      return 'bg-[#C81E35]/12 text-[#C81E35] border-[#C81E35]/50';
    default:
      return 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]';
  }
}

function devBadgeClasses(dev?: Player['devTrait']): string {
  switch (dev) {
    case 'X-Factor':
      return 'bg-[#C81E35] text-[#FAFBF9]';
    case 'Superstar':
      return 'bg-[#B45309] text-[#FAFBF9]';
    case 'Star':
      return 'bg-[#1D4ED8] text-[#FAFBF9]';
    default:
      return 'bg-[#E7EBE4] text-[#4E565E]';
  }
}

function computeDraftClassGrade(entries: CompletedDraftRookieEntry[]): string {
  if (entries.length === 0) return 'N/A';
  let score = 0;
  for (const { player, slot } of entries) {
    if (slot.valueGrade === 'STEAL!') score += 98;
    else if (slot.valueGrade === 'GREAT VALUE') score += 91;
    else if (slot.valueGrade === 'SOLID PICK') score += 83;
    else if (slot.valueGrade === 'SLIGHT REACH') score += 75;
    else score += 68;
    if (player.devTrait === 'X-Factor') score += 8;
    else if (player.devTrait === 'Superstar') score += 5;
    else if (player.devTrait === 'Star') score += 2;
  }
  const avg = score / entries.length;
  if (avg >= 95) return 'A+';
  if (avg >= 90) return 'A';
  if (avg >= 86) return 'A-';
  if (avg >= 82) return 'B+';
  if (avg >= 78) return 'B';
  if (avg >= 74) return 'B-';
  return 'C+';
}

export const LiveDraftEventView: React.FC<LiveDraftEventViewProps> = ({
  draftYear,
  userTeam,
  allTeams,
  allPicks,
  baseProspects,
  favoriteProspectIds,
  onToggleFavoriteProspect,
  championTeamId,
  runnerUpTeamId,
  isAlreadyCompleted = false,
  existingUserDraftClass = [],
  onUserDraftedRookie,
  onDraftCompleted,
  onProceedToCutdowns,
  onBackToFreeAgency,
}) => {
  const teamsById = useMemo(() => {
    const m = new Map<string, Team>();
    allTeams.forEach((t) => m.set(t.id, t));
    return m;
  }, [allTeams]);

  const favoriteSet = useMemo(() => new Set(favoriteProspectIds), [favoriteProspectIds]);

  // Initial draft order & 7-round expanded pool
  const initialSlots = useMemo(
    () => buildLiveDraftOrder(allTeams, allPicks, draftYear, championTeamId, runnerUpTeamId),
    [allTeams, allPicks, draftYear, championTeamId, runnerUpTeamId]
  );

  const initialPool = useMemo(
    () => expandDraftPoolForSevenRounds(baseProspects, draftYear, allTeams),
    [baseProspects, draftYear, allTeams]
  );

  // Live event state
  const [hasStarted, setHasStarted] = useState<boolean>(isAlreadyCompleted);
  const [isFinished, setIsFinished] = useState<boolean>(isAlreadyCompleted);
  const [slots, setSlots] = useState<LiveDraftSlot[]>(initialSlots);
  const [available, setAvailable] = useState<DraftProspect[]>(initialPool);
  const [currentIdx, setCurrentIdx] = useState<number>(isAlreadyCompleted ? initialSlots.length : 0);
  const [userDraftedClass, setUserDraftedClass] = useState<CompletedDraftRookieEntry[]>(existingUserDraftClass);
  const [aiTeamRookies, setAiTeamRookies] = useState<Record<string, Player[]>>({});
  const [draftedIds, setDraftedIds] = useState<string[]>([]);

  // Last pick reveal & trade alerts
  const [lastPickReveal, setLastPickReveal] = useState<{
    team: Team;
    player: Player;
    slot: LiveDraftSlot;
    isUser: boolean;
    wasFavorite: boolean;
  } | null>(null);
  const [tradeAlert, setTradeAlert] = useState<string | null>(null);
  const [showTradeOffers, setShowTradeOffers] = useState<boolean>(false);

  // Board filters & inspector
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [posFilter, setPosFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'feed' | 'myPicks'>('feed');

  const currentSlot: LiveDraftSlot | undefined = !isFinished ? slots[currentIdx] : undefined;
  const onClockTeam: Team | undefined = currentSlot ? teamsById.get(currentSlot.currentTeamId) : undefined;
  const isUserOnClock = !!currentSlot && currentSlot.currentTeamId === userTeam.id;

  const userNeeds = useMemo(
    () => getTeamPositionNeeds(userTeam, 5).map((n) => n.position),
    [userTeam]
  );
  const onClockNeeds = useMemo(
    () => (onClockTeam ? getTeamPositionNeeds(onClockTeam, 3).map((n) => n.position) : []),
    [onClockTeam]
  );

  const userOwnedSlots = useMemo(
    () => slots.filter((s) => s.currentTeamId === userTeam.id),
    [slots, userTeam.id]
  );

  const nextUserSlot = useMemo(
    () => slots.find((s, i) => i >= currentIdx && !s.isCompleted && s.currentTeamId === userTeam.id),
    [slots, currentIdx, userTeam.id]
  );

  const tradeDownOffers: DraftTradeDownOffer[] = useMemo(() => {
    if (!isUserOnClock || !currentSlot) return [];
    return generateTradeDownOffers(currentSlot, slots, allTeams, userTeam.id);
  }, [isUserOnClock, currentSlot, slots, allTeams, userTeam.id]);

  const availableFavoritesCount = useMemo(
    () => available.filter((p) => favoriteSet.has(p.id)).length,
    [available, favoriteSet]
  );

  const filteredAvailable = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return available.filter((p) => {
      if (onlyFavorites && !favoriteSet.has(p.id)) return false;
      if (posFilter !== 'All' && p.position !== posFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.college.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [available, onlyFavorites, favoriteSet, posFilter, searchQuery]);

  const selectedProspect = useMemo(() => {
    if (!available.length) return null;
    if (selectedProspectId) {
      const match = available.find((p) => p.id === selectedProspectId);
      if (match) return match;
    }
    return filteredAvailable[0] || available[0] || null;
  }, [available, filteredAvailable, selectedProspectId]);

  const completedSlots = useMemo(
    () => slots.filter((s) => s.isCompleted).reverse(),
    [slots]
  );

  const finalizeDraft = (
    finalSlots: LiveDraftSlot[],
    finalUserRookies: CompletedDraftRookieEntry[],
    finalAiRookies: Record<string, Player[]>,
    finalDraftedIds: string[]
  ) => {
    setIsFinished(true);
    setShowTradeOffers(false);
    confetti({ particleCount: 110, spread: 85 });
    onDraftCompleted({
      userRookies: finalUserRookies,
      aiTeamRookies: finalAiRookies,
      draftedProspectIds: finalDraftedIds,
      completedSlots: finalSlots,
    });
  };

  /**
   * Executes a single selection (either User or AI) at `currentIdx`.
   */
  const executeSinglePick = (prospect: DraftProspect) => {
    if (!currentSlot || !onClockTeam || isFinished) return;

    const rookie = convertProspectToRookiePlayer(prospect, currentSlot.round, currentSlot.overallPick);
    const valueGrade = gradeDraftPick(prospect, currentSlot.overallPick);
    const isUser = currentSlot.currentTeamId === userTeam.id;

    const updatedSlot: LiveDraftSlot = {
      ...currentSlot,
      isCompleted: true,
      draftedProspectId: prospect.id,
      draftedPlayerName: prospect.name,
      draftedPosition: prospect.position,
      draftedCollege: prospect.college,
      draftedOverall: rookie.overall,
      draftedDevTrait: rookie.devTrait,
      valueGrade,
    };

    const nextSlots = slots.map((s, idx) => (idx === currentIdx ? updatedSlot : s));
    const nextAvail = available.filter((p) => p.id !== prospect.id);
    const nextDraftedIds = [...draftedIds, prospect.id];
    const nextIdx = currentIdx + 1;

    let nextUserClass = userDraftedClass;
    let nextAiRookies = aiTeamRookies;

    if (isUser) {
      nextUserClass = [...userDraftedClass, { player: rookie, slot: updatedSlot }];
      setUserDraftedClass(nextUserClass);
      onUserDraftedRookie(rookie, updatedSlot);
      confetti({ particleCount: currentSlot.round === 1 ? 100 : 55, spread: 70 });
    } else {
      const existing = aiTeamRookies[onClockTeam.id] || [];
      nextAiRookies = { ...aiTeamRookies, [onClockTeam.id]: [...existing, rookie] };
      setAiTeamRookies(nextAiRookies);
    }

    setSlots(nextSlots);
    setAvailable(nextAvail);
    setDraftedIds(nextDraftedIds);
    setCurrentIdx(nextIdx);
    setShowTradeOffers(false);
    setTradeAlert(null);
    setLastPickReveal({
      team: onClockTeam,
      player: rookie,
      slot: updatedSlot,
      isUser,
      wasFavorite: favoriteSet.has(prospect.id),
    });

    if (nextIdx >= nextSlots.length) {
      finalizeDraft(nextSlots, nextUserClass, nextAiRookies, nextDraftedIds);
    }
  };

  /**
   * Simulates picks in a batch until `stopAtUserPick` hits a user slot, or until the end of the 7-round draft.
   */
  const simulateBatch = (stopAtUserPick: boolean) => {
    if (isFinished) return;

    const workingSlots = [...slots];
    let workingAvail = [...available];
    const workingUserClass = [...userDraftedClass];
    const workingAiRookies: Record<string, Player[]> = {};
    for (const [tid, list] of Object.entries(aiTeamRookies)) {
      workingAiRookies[tid] = [...list];
    }
    const workingDraftedIds = [...draftedIds];

    let idx = currentIdx;
    let lastReveal: typeof lastPickReveal = lastPickReveal;

    while (idx < workingSlots.length && workingAvail.length > 0) {
      const slot = workingSlots[idx];
      const isUser = slot.currentTeamId === userTeam.id;
      if (stopAtUserPick && isUser) break;

      const pickingTeam = teamsById.get(slot.currentTeamId);
      if (!pickingTeam) {
        idx++;
        continue;
      }

      // Include rookies already drafted by this team in this draft so AI doesn't double-draft QBs etc.
      const effectiveTeam: Team = {
        ...pickingTeam,
        roster: [
          ...pickingTeam.roster,
          ...(isUser ? workingUserClass.map((e) => e.player) : workingAiRookies[pickingTeam.id] || []),
        ],
      };

      const chosen = selectAiDraftProspect(effectiveTeam, workingAvail, slot.round);
      const rookie = convertProspectToRookiePlayer(chosen, slot.round, slot.overallPick);
      const valueGrade = gradeDraftPick(chosen, slot.overallPick);

      const completedSlot: LiveDraftSlot = {
        ...slot,
        isCompleted: true,
        draftedProspectId: chosen.id,
        draftedPlayerName: chosen.name,
        draftedPosition: chosen.position,
        draftedCollege: chosen.college,
        draftedOverall: rookie.overall,
        draftedDevTrait: rookie.devTrait,
        valueGrade,
      };

      workingSlots[idx] = completedSlot;
      workingAvail = workingAvail.filter((p) => p.id !== chosen.id);
      workingDraftedIds.push(chosen.id);

      if (isUser) {
        workingUserClass.push({ player: rookie, slot: completedSlot });
        onUserDraftedRookie(rookie, completedSlot);
      } else {
        if (!workingAiRookies[pickingTeam.id]) workingAiRookies[pickingTeam.id] = [];
        workingAiRookies[pickingTeam.id].push(rookie);
      }

      lastReveal = {
        team: pickingTeam,
        player: rookie,
        slot: completedSlot,
        isUser,
        wasFavorite: favoriteSet.has(chosen.id),
      };

      idx++;
    }

    setSlots(workingSlots);
    setAvailable(workingAvail);
    setUserDraftedClass(workingUserClass);
    setAiTeamRookies(workingAiRookies);
    setDraftedIds(workingDraftedIds);
    setCurrentIdx(idx);
    setShowTradeOffers(false);
    setTradeAlert(null);
    if (lastReveal) setLastPickReveal(lastReveal);

    if (idx >= workingSlots.length || workingAvail.length === 0) {
      finalizeDraft(workingSlots, workingUserClass, workingAiRookies, workingDraftedIds);
    }
  };

  const handleSimNextSingleAiPick = () => {
    if (!currentSlot || !onClockTeam || isUserOnClock || isFinished) return;
    const effectiveTeam: Team = {
      ...onClockTeam,
      roster: [...onClockTeam.roster, ...(aiTeamRookies[onClockTeam.id] || [])],
    };
    const chosen = selectAiDraftProspect(effectiveTeam, available, currentSlot.round);
    executeSinglePick(chosen);
  };

  const handleAutoPickForUser = () => {
    if (!currentSlot || !isUserOnClock || isFinished) return;
    const effectiveTeam: Team = {
      ...userTeam,
      roster: [...userTeam.roster, ...userDraftedClass.map((e) => e.player)],
    };
    const chosen = selectAiDraftProspect(effectiveTeam, available, currentSlot.round);
    executeSinglePick(chosen);
  };

  const handleAcceptTradeDown = (offer: DraftTradeDownOffer) => {
    if (!currentSlot || !isUserOnClock) return;
    const offeredPickIds = new Set(offer.offeredPicks.map((p) => p.pickId));

    const updatedSlots = slots.map((s) => {
      if (s.overallPick === currentSlot.overallPick) {
        return { ...s, currentTeamId: offer.offeringTeamId };
      }
      if (offeredPickIds.has(s.pickId)) {
        return { ...s, currentTeamId: userTeam.id };
      }
      return s;
    });

    setSlots(updatedSlots);
    setShowTradeOffers(false);
    const receivedLabels = offer.offeredPicks.map((p) => `RD ${p.round} #${p.overallPick}`).join(', ');
    setTradeAlert(
      `TRADE OFFICIAL: Sent RD ${currentSlot.round} #${currentSlot.overallPick} to ${offer.offeringTeamName} in exchange for ${receivedLabels}! ${offer.offeringTeamAbbr} is now on the clock.`
    );
  };

  // =========================================================================
  // VIEW 1: PRE-KICKOFF DRAFT WAR ROOM LOBBY
  // =========================================================================
  if (!hasStarted) {
    const favoritedInClass = initialPool.filter((p) => favoriteSet.has(p.id));

    return (
      <div className="space-y-5">
        <div className="draft-panel reg-corners p-6 relative overflow-hidden">
          <TeamWatermark team={userTeam} opacity={0.06} className="absolute -right-8 -top-8 w-64 h-64" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#C81E35] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                <span>OFF-SEASON STAGE 3 // LIVE NFL DRAFT EVENT</span>
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-bold text-[#14171A] leading-none mt-1">
                {draftYear} NFL DRAFT WAR ROOM
              </h3>
              <p className="text-xs text-[#4E565E] mt-2 max-w-2xl leading-relaxed">
                All 32 franchises are assembled for 7 full rounds (224 picks) ordered by reverse final standings with traded picks honored. Go on the clock, evaluate trade-down offers, and draft off your scouted board &amp; ★ Favorites list.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHasStarted(true)}
              className="bg-[#C81E35] hover:bg-[#A6172B] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-sm px-6 py-3.5 rounded-[2px] shadow-[4px_4px_0_#14171A] transition-all cursor-pointer flex items-center gap-2 hover:-translate-y-0.5"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Kick Off the {draftYear} NFL Draft</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Your Draft Capital */}
          <div className="lg:col-span-2 draft-panel p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-sm font-bold uppercase tracking-wider text-[#14171A] flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#1D4ED8]" />
                <span>{userTeam.name} {draftYear} Draft Capital ({userOwnedSlots.length} Picks)</span>
              </h4>
              <span className="font-tech text-[10px] font-bold uppercase text-[#4E565E]">
                Team Needs: {userNeeds.join(' • ')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {userOwnedSlots.map((slot) => {
                const origTeam = teamsById.get(slot.originalTeamId);
                const isAcquired = slot.originalTeamId !== userTeam.id;
                return (
                  <div
                    key={slot.overallPick}
                    className={`border-[1.5px] rounded-[2px] p-2.5 ${
                      slot.round === 1
                        ? 'bg-[#C81E35]/6 border-[#C81E35]'
                        : 'bg-[#F2F4F0] border-[#1C2127]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-tech text-[10px] font-bold uppercase text-[#4E565E]">
                        Round {slot.round}
                      </span>
                      {isAcquired && origTeam && (
                        <span className="font-tech text-[9px] font-bold px-1 py-0.5 bg-[#1D4ED8]/15 text-[#1D4ED8] rounded-[2px]">
                          via {origTeam.abbreviation}
                        </span>
                      )}
                    </div>
                    <div className="font-display text-2xl font-bold text-[#14171A] leading-tight mt-0.5">
                      PICK #{slot.overallPick}
                    </div>
                    <div className="font-tech text-[10px] text-[#4E565E]">
                      Slot {slot.pickInRound} of 32
                    </div>
                  </div>
                );
              })}
              {userOwnedSlots.length === 0 && (
                <div className="col-span-full text-xs text-[#4E565E] font-tech py-4 text-center">
                  You currently hold 0 picks in the {draftYear} Draft. You can still kick off and simulate the draft!
                </div>
              )}
            </div>
          </div>

          {/* Pre-Draft Favorites Watchlist Preview */}
          <div className="draft-panel p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-sm font-bold uppercase tracking-wider text-[#14171A] flex items-center gap-1.5">
                <Star className="w-4 h-4 text-[#B45309] fill-current" />
                <span>My Favorites ({favoritedInClass.length})</span>
              </h4>
            </div>

            {favoritedInClass.length > 0 ? (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {favoritedInClass.map((p) => (
                  <div
                    key={p.id}
                    className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#14171A] truncate">
                        #{p.bigBoardRank} {p.name}
                      </div>
                      <div className="font-tech text-[10px] text-[#4E565E] truncate">
                        {p.position} • {p.college} • {p.projectedPickRange}
                      </div>
                    </div>
                    <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] text-[#B45309] shrink-0">
                      {p.scoutedTier >= 3 ? `${p.overall} OVR` : p.scoutedOverallGrade}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#F2F4F0] border border-dashed border-[#C8D0C5] rounded-[2px] p-4 text-xs text-[#4E565E] text-center leading-relaxed">
                No prospects starred yet in the {draftYear} class. You can star prospects anytime in the <strong>Draft Board</strong> tab or live inside the War Room!
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-between items-center pt-2">
          <button
            type="button"
            onClick={onBackToFreeAgency}
            className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] border border-[#1C2127] font-bold text-xs px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer"
          >
            ← Back: Free Agency
          </button>
          <button
            type="button"
            onClick={() => setHasStarted(true)}
            className="bg-[#C81E35] hover:bg-[#A6172B] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-5 py-2.5 rounded-[2px] shadow-[2px_2px_0_#14171A] cursor-pointer flex items-center gap-1.5"
          >
            <span>Enter Live Draft Room</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: DRAFT COMPLETE RECAP
  // =========================================================================
  if (isFinished) {
    const classGrade = computeDraftClassGrade(userDraftedClass);
    const avgOvr =
      userDraftedClass.length > 0
        ? Math.round(userDraftedClass.reduce((s, e) => s + e.player.overall, 0) / userDraftedClass.length)
        : 0;
    const impactDevs = userDraftedClass.filter(
      (e) => e.player.devTrait && e.player.devTrait !== 'Normal'
    ).length;

    return (
      <div className="space-y-5">
        <div className="draft-panel reg-corners p-6 relative overflow-hidden">
          <TeamWatermark team={userTeam} opacity={0.06} className="absolute -right-8 -top-8 w-64 h-64" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#15803D] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{draftYear} NFL DRAFT COMPLETE // ALL 7 ROUNDS FINAL</span>
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-bold text-[#14171A] leading-none mt-1">
                {userTeam.name} {draftYear} ROOKIE CLASS
              </h3>
              <p className="text-xs text-[#4E565E] mt-1.5">
                All 224 draft picks have been processed across all 32 teams. Your rookies have been added to your offseason roster — advance to Stage 4 to trim to 53 players.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-[#14171A] text-[#FAFBF9] border-2 border-[#14171A] rounded-[2px] px-4 py-2 text-center shadow-[3px_3px_0_#C81E35]">
                <div className="font-tech text-[10px] uppercase text-[#C8D0C5]">Draft Grade</div>
                <div className="font-display text-3xl font-bold text-[#F59E0B] leading-none">{classGrade}</div>
              </div>
              <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2 text-center">
                <div className="font-tech text-[10px] uppercase text-[#4E565E]">Rookies / Avg OVR</div>
                <div className="font-display text-2xl font-bold text-[#14171A] leading-none">
                  {userDraftedClass.length} • {avgOvr} OVR
                </div>
                <div className="font-tech text-[10px] text-[#15803D] font-bold">{impactDevs} Hidden+ Dev</div>
              </div>
            </div>
          </div>
        </div>

        {/* User Drafted Rookies Table */}
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
          <div className="bg-[#E7EBE4] px-4 py-3 border-b border-[#1C2127] font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
            Your Official {draftYear} Draft Selections ({userDraftedClass.length})
          </div>
          {userDraftedClass.length === 0 ? (
            <div className="p-8 text-center font-tech text-xs text-[#4E565E]">
              You did not make any selections in the {draftYear} NFL Draft.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F2F4F0] text-[#4E565E] font-tech text-[10px] uppercase border-b border-[#C8D0C5]">
                  <tr>
                    <th className="py-2.5 px-3">Pick</th>
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-3">Pos</th>
                    <th className="py-2.5 px-3">College</th>
                    <th className="py-2.5 px-3 text-center">True OVR</th>
                    <th className="py-2.5 px-3 text-center">Dev Trait</th>
                    <th className="py-2.5 px-3 text-center">Value</th>
                    <th className="py-2.5 px-3 text-right">Rookie Deal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8D0C5]">
                  {userDraftedClass.map(({ player, slot }) => (
                    <tr key={slot.overallPick} className="hover:bg-[#F2F4F0]">
                      <td className="py-2.5 px-3 font-tech font-bold text-[#14171A]">
                        RD {slot.round} • #{slot.overallPick}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#14171A]">{player.name}</td>
                      <td className="py-2.5 px-3 font-black text-[#1D4ED8]">{player.position}</td>
                      <td className="py-2.5 px-3 text-[#4E565E]">{player.college}</td>
                      <td className="py-2.5 px-3 text-center font-display text-lg font-bold text-[#14171A]">
                        {player.overall}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] ${devBadgeClasses(
                            player.devTrait
                          )}`}
                        >
                          {player.devTrait || 'Normal'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] border ${valueBadgeClasses(
                            slot.valueGrade
                          )}`}
                        >
                          {slot.valueGrade}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-tech text-[#15803D] font-bold">
                        4 yrs / ${player.contract.totalValue.toFixed(1)}M
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onProceedToCutdowns}
            className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-6 py-3 rounded-[2px] shadow-[3px_3px_0_#14171A] cursor-pointer flex items-center gap-2"
          >
            <span>Continue to Stage 4: Roster Cutdowns (53)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: LIVE 7-ROUND WAR ROOM (ON THE CLOCK!)
  // =========================================================================
  const upcomingRibbon = slots.slice(currentIdx, currentIdx + 7);
  const origClockTeam = currentSlot ? teamsById.get(currentSlot.originalTeamId) : undefined;
  const isTradedClockPick = !!currentSlot && currentSlot.originalTeamId !== currentSlot.currentTeamId;

  return (
    <div className="space-y-4">
      {/* ON-THE-CLOCK BROADCAST HEADER */}
      <div
        className={`border-2 rounded-[2px] p-4 shadow-[4px_4px_0_#14171A] transition-colors ${
          isUserOnClock
            ? 'bg-[#14171A] text-[#FAFBF9] border-[#C81E35]'
            : 'bg-[#FAFBF9] text-[#14171A] border-[#1C2127]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Clock & Team */}
          <div className="flex items-center gap-3.5">
            {onClockTeam && <TeamLogo team={onClockTeam} size="lg" />}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] flex items-center gap-1 ${
                    isUserOnClock
                      ? 'bg-[#C81E35] text-[#FAFBF9] animate-pulse'
                      : 'bg-[#14171A] text-[#FAFBF9]'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>{isUserOnClock ? 'YOU ARE ON THE CLOCK!' : 'ON THE CLOCK'}</span>
                </span>
                <span className="font-tech text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  ROUND {currentSlot?.round} • PICK {currentSlot?.pickInRound} (OVERALL #{currentSlot?.overallPick} / 224)
                </span>
                {isTradedClockPick && origClockTeam && (
                  <span className="font-tech text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/20 text-[#60A5FA] font-bold">
                    via {origClockTeam.abbreviation}
                  </span>
                )}
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight mt-0.5">
                {onClockTeam?.name || 'NFL Franchise'}
              </h3>

              <div className={`font-tech text-[11px] ${isUserOnClock ? 'text-[#C8D0C5]' : 'text-[#4E565E]'}`}>
                Top Needs: <strong className={isUserOnClock ? 'text-[#FAFBF9]' : 'text-[#14171A]'}>{onClockNeeds.join(' • ')}</strong>
                {nextUserSlot && !isUserOnClock && (
                  <span className="ml-3">
                    • Your Next Pick:{' '}
                    <strong className="text-[#C81E35]">
                      RD {nextUserSlot.round} #{nextUserSlot.overallPick} ({nextUserSlot.overallPick - (currentSlot?.overallPick || 1)} away)
                    </strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Broadcast Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {isUserOnClock ? (
              <>
                {tradeDownOffers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowTradeOffers((v) => !v)}
                    className={`font-heading uppercase tracking-wider font-bold text-xs px-3.5 py-2.5 rounded-[2px] border cursor-pointer flex items-center gap-1.5 transition-all ${
                      showTradeOffers
                        ? 'bg-[#F59E0B] text-[#14171A] border-[#F59E0B]'
                        : 'bg-[#FAFBF9]/10 hover:bg-[#FAFBF9]/20 text-[#FAFBF9] border-[#FAFBF9]/40'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Trade Down Offers ({tradeDownOffers.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAutoPickForUser}
                  className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading uppercase tracking-wider font-bold text-xs px-3.5 py-2.5 rounded-[2px] cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>Auto-Pick BPA</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSimNextSingleAiPick}
                  className="bg-[#14171A] hover:bg-[#2B3138] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-3.5 py-2.5 rounded-[2px] cursor-pointer flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Sim Next Pick</span>
                </button>

                <button
                  type="button"
                  onClick={() => simulateBatch(true)}
                  className="bg-[#C81E35] hover:bg-[#A6172B] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-4 py-2.5 rounded-[2px] shadow-[2px_2px_0_#14171A] cursor-pointer flex items-center gap-1.5"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>{nextUserSlot ? `Sim to My Pick (#${nextUserSlot.overallPick})` : 'Sim to Draft End'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => simulateBatch(false)}
                  className="bg-[#F2F4F0] hover:bg-[#E7EBE4] text-[#14171A] border border-[#1C2127] font-heading uppercase tracking-wider font-bold text-xs px-3 py-2.5 rounded-[2px] cursor-pointer flex items-center gap-1.5"
                  title="Simulate all remaining picks through Round 7"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Sim Rest of Draft</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Upcoming Draft Order Ticker */}
        <div className="mt-3.5 pt-3 border-t border-current/15 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="font-tech text-[10px] font-bold uppercase opacity-65 shrink-0 mr-1">UP NEXT:</span>
          {upcomingRibbon.map((slot, idx) => {
            const tm = teamsById.get(slot.currentTeamId);
            const isMine = slot.currentTeamId === userTeam.id;
            return (
              <div
                key={slot.overallPick}
                className={`px-2.5 py-1 rounded-[2px] font-tech text-[10px] font-bold flex items-center gap-1.5 shrink-0 border ${
                  idx === 0
                    ? 'bg-[#C81E35] text-[#FAFBF9] border-[#C81E35]'
                    : isMine
                      ? 'bg-[#F59E0B] text-[#14171A] border-[#14171A]'
                      : isUserOnClock
                        ? 'bg-[#FAFBF9]/10 text-[#FAFBF9] border-[#FAFBF9]/20'
                        : 'bg-[#F2F4F0] text-[#14171A] border-[#C8D0C5]'
                }`}
              >
                <span>#{slot.overallPick}</span>
                <span>{tm?.abbreviation || 'NFL'}</span>
                {isMine && <span>★</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* TRADE DOWN OFFERS DRAWER (WHEN USER IS ON THE CLOCK) */}
      {isUserOnClock && showTradeOffers && tradeDownOffers.length > 0 && (
        <div className="bg-[#FAFBF9] border-2 border-[#B45309] rounded-[2px] p-4 shadow-[4px_4px_0_#14171A] space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4" />
              <span>INCOMING TRADE-DOWN OFFERS FOR PICK #{currentSlot?.overallPick}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowTradeOffers(false)}
              className="font-tech text-[10px] font-bold uppercase text-[#4E565E] hover:text-[#14171A] cursor-pointer"
            >
              Close Offers
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {tradeDownOffers.map((offer) => (
              <div
                key={offer.id}
                className="bg-[#F2F4F0] border border-[#1C2127] rounded-[2px] p-3 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="font-heading text-xs font-bold uppercase text-[#14171A]">
                    {offer.offeringTeamName}
                  </div>
                  <div className="font-tech text-[10px] text-[#4E565E] mt-0.5">{offer.headline}</div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {offer.offeredPicks.map((pk) => (
                      <span
                        key={pk.pickId}
                        className="font-tech text-[10px] font-bold px-2 py-0.5 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] text-[#1D4ED8]"
                      >
                        RD {pk.round} #{pk.overallPick}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAcceptTradeDown(offer)}
                  className="w-full bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-[11px] py-2 rounded-[2px] cursor-pointer"
                >
                  Accept Trade Down
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TRADE ACCEPTED BANNER */}
      {tradeAlert && (
        <div className="bg-[#15803D]/10 border border-[#15803D] rounded-[2px] px-4 py-2.5 font-tech text-xs font-bold text-[#15803D] flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 shrink-0" />
          <span>{tradeAlert}</span>
        </div>
      )}

      {/* "THE PICK IS IN!" REVEAL CARD */}
      {lastPickReveal && (
        <div
          className={`border-[1.5px] rounded-[2px] p-3.5 flex flex-wrap items-center justify-between gap-3 ${
            lastPickReveal.isUser
              ? 'bg-[#15803D]/8 border-[#15803D]'
              : lastPickReveal.wasFavorite
                ? 'bg-[#C81E35]/8 border-[#C81E35]'
                : 'bg-[#F2F4F0] border-[#1C2127]'
          }`}
        >
          <div className="flex items-center gap-3">
            <TeamLogo team={lastPickReveal.team} size="md" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-tech text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#14171A] text-[#FAFBF9] rounded-[2px]">
                  PICK #{lastPickReveal.slot.overallPick} IS IN
                </span>
                <span className="font-tech text-[10px] font-bold text-[#4E565E] uppercase">
                  {lastPickReveal.team.name}
                </span>
                {lastPickReveal.wasFavorite && !lastPickReveal.isUser && (
                  <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 bg-[#C81E35] text-[#FAFBF9] rounded-[2px]">
                    ★ FAVORITE TAKEN!
                  </span>
                )}
              </div>
              <div className="font-display text-xl font-bold text-[#14171A] leading-tight mt-0.5">
                {lastPickReveal.player.name}{' '}
                <span className="text-[#1D4ED8]">{lastPickReveal.player.position}</span>{' '}
                <span className="font-tech text-xs font-normal text-[#4E565E]">
                  • {lastPickReveal.player.college}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-2.5 py-1 text-center">
              <div className="font-tech text-[9px] uppercase text-[#4E565E]">True OVR</div>
              <div className="font-display text-lg font-bold text-[#14171A] leading-none">
                {lastPickReveal.player.overall}
              </div>
            </div>
            <span
              className={`font-tech text-[10px] font-bold uppercase px-2 py-1 rounded-[2px] ${devBadgeClasses(
                lastPickReveal.player.devTrait
              )}`}
            >
              {lastPickReveal.player.devTrait || 'Normal'} Dev
            </span>
            <span
              className={`font-tech text-[10px] font-bold uppercase px-2 py-1 rounded-[2px] border ${valueBadgeClasses(
                lastPickReveal.slot.valueGrade
              )}`}
            >
              {lastPickReveal.slot.valueGrade}
            </span>
            <span className="font-tech text-[10px] font-bold text-[#15803D]">
              ${lastPickReveal.player.contract.salaryPerYear.toFixed(1)}M/yr
            </span>
          </div>
        </div>
      )}

      {/* WAR ROOM BODY: AVAILABLE BOARD (2 COLS) + LIVE FEED / MY PICKS (1 COL) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* LEFT 2 COLS: AVAILABLE PROSPECTS BOARD */}
        <div className="lg:col-span-2 space-y-3">
          {/* Quick Inspector Strip for Currently Highlighted Prospect */}
          {selectedProspect && (
            <div className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[2px_2px_0_rgba(20,23,26,0.07)]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-tech text-[10px] font-bold text-[#4E565E]">#{selectedProspect.bigBoardRank}</span>
                  <span className="font-display text-xl font-bold text-[#14171A] leading-none">
                    {selectedProspect.name}
                  </span>
                  <span className="font-tech text-xs font-black text-[#1D4ED8]">{selectedProspect.position}</span>
                  <span className="font-tech text-[11px] text-[#4E565E]">
                    {selectedProspect.college} • {selectedProspect.height}, {selectedProspect.weight} lbs • {selectedProspect.combine.fortyYardDash.toFixed(2)}s 40
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap font-tech text-[10px]">
                  <span className="px-1.5 py-0.5 bg-[#E7EBE4] rounded-[2px] text-[#14171A] font-bold">
                    Proj: {selectedProspect.projectedPickRange}
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#B45309]/12 rounded-[2px] text-[#B45309] font-bold">
                    {selectedProspect.scoutedTier >= 3
                      ? `Scouted: ${selectedProspect.overall} OVR / ${selectedProspect.potential} POT`
                      : `Grade: ${selectedProspect.scoutedOverallGrade} (T${selectedProspect.scoutedTier}/3)`}
                  </span>
                  {(selectedProspect.scoutedTier >= 1 || selectedProspect.isUserEdited) &&
                    getPositionKeyAttributes(selectedProspect.position)
                      .slice(0, 4)
                      .map((k) => {
                        const meta = ALL_SKILL_RATING_KEYS.find((x) => x.key === k);
                        return (
                          <span
                            key={k}
                            className="px-1.5 py-0.5 bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] text-[#14171A]"
                          >
                            {meta?.short}: <strong>{selectedProspect.attributes[k]}</strong>
                          </span>
                        );
                      })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavoriteProspect(selectedProspect.id)}
                  className={`px-2.5 py-2 rounded-[2px] border font-tech text-[11px] font-bold cursor-pointer flex items-center gap-1 ${
                    favoriteSet.has(selectedProspect.id)
                      ? 'bg-[#B45309] text-[#FAFBF9] border-[#14171A]'
                      : 'bg-[#F2F4F0] text-[#B45309] border-[#B45309]'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${favoriteSet.has(selectedProspect.id) ? 'fill-current' : ''}`} />
                  <span>{favoriteSet.has(selectedProspect.id) ? 'Favorited' : 'Favorite'}</span>
                </button>

                {isUserOnClock && currentSlot && (
                  <button
                    type="button"
                    onClick={() => executeSinglePick(selectedProspect)}
                    className="bg-[#C81E35] hover:bg-[#A6172B] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-4 py-2 rounded-[2px] shadow-[2px_2px_0_#14171A] cursor-pointer flex items-center gap-1.5"
                  >
                    <Award className="w-4 h-4" />
                    <span>Draft w/ Pick #{currentSlot.overallPick}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`px-2.5 py-1 rounded-[2px] font-tech text-[11px] font-bold border cursor-pointer flex items-center gap-1 ${
                    onlyFavorites
                      ? 'bg-[#B45309] text-[#FAFBF9] border-[#14171A]'
                      : 'bg-[#FAFBF9] text-[#B45309] border-[#B45309]/60 hover:bg-[#B45309]/10'
                  }`}
                >
                  <Star className={`w-3 h-3 ${onlyFavorites ? 'fill-current' : ''}`} />
                  <span>My Favorites ({availableFavoritesCount})</span>
                </button>
                <span className="font-tech text-[10px] text-[#4E565E] ml-1">
                  {filteredAvailable.length} Available
                </span>
              </div>

              <div className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-[#4E565E] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search available..."
                  className="w-full pl-7 pr-2.5 py-1 bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] font-tech text-[11px] text-[#14171A] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {POS_FILTERS.map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosFilter(pos)}
                  className={`px-2 py-0.5 rounded-[2px] font-tech text-[10px] font-bold border cursor-pointer ${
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

          {/* Available Board Table */}
          <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
            <div className="overflow-x-auto max-h-[470px] scrollbar-thin">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[10px] border-b border-[#1C2127] sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-2 text-center w-8">★</th>
                    <th className="py-2.5 px-2 text-center">Rk</th>
                    <th className="py-2.5 px-2.5">Prospect</th>
                    <th className="py-2.5 px-2">Pos</th>
                    <th className="py-2.5 px-2.5">Proj.</th>
                    <th className="py-2.5 px-2 text-center">40</th>
                    <th className="py-2.5 px-2 text-center">Grade</th>
                    <th className="py-2.5 px-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8D0C5]">
                  {filteredAvailable.slice(0, 120).map((p) => {
                    const isFav = favoriteSet.has(p.id);
                    const isSel = selectedProspect?.id === p.id;
                    const isTeamNeed = userNeeds.includes(p.position);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedProspectId(p.id)}
                        className={`cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-[#F2F4F0] border-l-4 border-[#C81E35]'
                            : isFav
                              ? 'bg-[#B45309]/[0.05] hover:bg-[#F2F4F0]'
                              : 'hover:bg-[#F2F4F0]'
                        }`}
                      >
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavoriteProspect(p.id);
                            }}
                            className={`p-0.5 cursor-pointer ${
                              isFav ? 'text-[#B45309]' : 'text-[#C8D0C5] hover:text-[#B45309]'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </td>
                        <td className="py-2 px-2 text-center font-tech font-bold text-[#4E565E]">
                          #{p.bigBoardRank}
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="font-bold text-[#14171A] flex items-center gap-1.5 flex-wrap">
                            <span>{p.name}</span>
                            {isTeamNeed && (
                              <span className="font-tech text-[9px] font-bold px-1 py-0.2 bg-[#15803D]/12 text-[#15803D] rounded-[2px]">
                                NEED
                              </span>
                            )}
                          </div>
                          <div className="font-tech text-[10px] text-[#4E565E]">
                            {p.college} • {p.height}, {p.weight} lbs
                          </div>
                        </td>
                        <td className="py-2 px-2 font-black text-[#1D4ED8]">{p.position}</td>
                        <td className="py-2 px-2.5 font-tech text-[10px] font-bold text-[#14171A]">
                          {p.projectedPickRange}
                        </td>
                        <td className="py-2 px-2 text-center font-tech font-bold text-[#B45309]">
                          {p.combine.fortyYardDash.toFixed(2)}s
                        </td>
                        <td className="py-2 px-2 text-center font-tech font-bold text-[#14171A]">
                          {p.scoutedTier >= 3 ? `${p.overall} OVR` : p.scoutedOverallGrade}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {isUserOnClock ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                executeSinglePick(p);
                              }}
                              className="bg-[#C81E35] hover:bg-[#A6172B] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-[10px] px-2.5 py-1 rounded-[2px] cursor-pointer"
                            >
                              Draft
                            </button>
                          ) : (
                            <span className="font-tech text-[10px] text-[#737D87] uppercase">Wait</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAvailable.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center font-tech text-xs text-[#4E565E]">
                        {onlyFavorites
                          ? 'None of your favorited prospects remain available on the board.'
                          : 'No available prospects match your current filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT 1 COL: LIVE PICK FEED & MY DRAFT CLASS */}
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-col max-h-[615px]">
          <div className="grid grid-cols-2 border-b border-[#1C2127] bg-[#E7EBE4]">
            <button
              type="button"
              onClick={() => setRightTab('feed')}
              className={`py-2.5 px-3 font-heading text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                rightTab === 'feed'
                  ? 'bg-[#14171A] text-[#FAFBF9]'
                  : 'text-[#4E565E] hover:text-[#14171A]'
              }`}
            >
              Live Feed ({completedSlots.length})
            </button>
            <button
              type="button"
              onClick={() => setRightTab('myPicks')}
              className={`py-2.5 px-3 font-heading text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                rightTab === 'myPicks'
                  ? 'bg-[#14171A] text-[#FAFBF9]'
                  : 'text-[#4E565E] hover:text-[#14171A]'
              }`}
            >
              My Picks ({userDraftedClass.length}/{userOwnedSlots.length})
            </button>
          </div>

          <div className="overflow-y-auto flex-1 divide-y divide-[#C8D0C5] scrollbar-thin">
            {rightTab === 'feed' ? (
              completedSlots.length === 0 ? (
                <div className="p-6 text-center font-tech text-xs text-[#4E565E]">
                  No picks submitted yet. Simulate AI picks or submit your selection when on the clock!
                </div>
              ) : (
                completedSlots.map((slot) => {
                  const tm = teamsById.get(slot.currentTeamId);
                  const isMine = slot.currentTeamId === userTeam.id;
                  return (
                    <div
                      key={slot.overallPick}
                      className={`px-3 py-2.5 text-xs ${
                        isMine ? 'bg-[#15803D]/8 border-l-4 border-[#15803D]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-tech text-[10px] font-bold text-[#4E565E]">
                          R{slot.round} #{slot.overallPick} •{' '}
                          <strong className={isMine ? 'text-[#15803D]' : 'text-[#14171A]'}>
                            {tm?.abbreviation}
                          </strong>
                        </span>
                        <span
                          className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] border ${valueBadgeClasses(
                            slot.valueGrade
                          )}`}
                        >
                          {slot.valueGrade}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-0.5 gap-2">
                        <div className="font-bold text-[#14171A] truncate">
                          {slot.draftedPlayerName}{' '}
                          <span className="text-[#1D4ED8]">{slot.draftedPosition}</span>
                        </div>
                        <span className="font-tech text-[11px] font-bold text-[#14171A] shrink-0">
                          {slot.draftedOverall} OVR
                        </span>
                      </div>
                      <div className="font-tech text-[10px] text-[#4E565E] flex items-center justify-between">
                        <span>{slot.draftedCollege}</span>
                        {slot.draftedDevTrait && slot.draftedDevTrait !== 'Normal' && (
                          <span className="text-[#B45309] font-bold flex items-center gap-0.5">
                            <Sparkles className="w-2.5 h-2.5" />
                            {slot.draftedDevTrait}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              userOwnedSlots.map((slot) => (
                <div
                  key={slot.overallPick}
                  className={`px-3 py-2.5 text-xs ${
                    slot.overallPick === currentSlot?.overallPick
                      ? 'bg-[#C81E35]/10 border-l-4 border-[#C81E35]'
                      : slot.isCompleted
                        ? 'bg-[#15803D]/6'
                        : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-tech text-[10px] font-bold text-[#4E565E]">
                      ROUND {slot.round} • PICK #{slot.overallPick}
                    </span>
                    {slot.isCompleted ? (
                      <span className="font-tech text-[10px] font-bold text-[#15803D]">
                        {slot.draftedOverall} OVR
                      </span>
                    ) : slot.overallPick === currentSlot?.overallPick ? (
                      <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 bg-[#C81E35] text-[#FAFBF9] rounded-[2px]">
                        ON CLOCK
                      </span>
                    ) : (
                      <span className="font-tech text-[10px] text-[#737D87]">UPCOMING</span>
                    )}
                  </div>
                  {slot.isCompleted ? (
                    <div className="mt-0.5">
                      <div className="font-bold text-[#14171A]">
                        {slot.draftedPlayerName}{' '}
                        <span className="text-[#1D4ED8]">{slot.draftedPosition}</span>
                      </div>
                      <div className="font-tech text-[10px] text-[#4E565E]">
                        {slot.draftedCollege} • {slot.draftedDevTrait || 'Normal'} • {slot.valueGrade}
                      </div>
                    </div>
                  ) : (
                    <div className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                      {slot.originalTeamId !== userTeam.id
                        ? `Acquired via ${teamsById.get(slot.originalTeamId)?.abbreviation || 'Trade'}`
                        : 'Original Team Pick'}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

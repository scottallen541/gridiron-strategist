import React, { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DraftClassInfo, DraftProspect } from '../types/draft';
import { CoachProfile } from '../types/coach';
import { PlayerAttributes } from '../types/player';
import {
  ALL_SKILL_RATING_KEYS,
  MAX_PROSPECT_RATING_DELTA,
  applyProspectRatingEdits,
  getPositionKeyAttributes,
  resetProspectToBase,
} from '../engine/draftEngine';
import {
  GraduationCap,
  Search,
  Activity,
  SlidersHorizontal,
  RotateCcw,
  X,
  Check,
  Calendar,
  Minus,
  Plus,
  Lock,
  Star,
  ArrowRight,
} from 'lucide-react';
import { SeasonPhase } from '../engine/seasonRecapEngine';

interface DraftViewProps {
  draftClasses: Record<number, DraftClassInfo>;
  activeDraftYear: number;
  scoutingPoints: number;
  coach: CoachProfile;
  seasonPhase?: SeasonPhase;
  currentWeek?: number;
  favoriteProspectIds: string[];
  onToggleFavoriteProspect: (prospectId: string) => void;
  onScoutProspect: (draftYear: number, prospectId: string, cost: number) => void;
  onUpdateProspect: (draftYear: number, updatedProspect: DraftProspect) => void;
  onEnterLiveDraft?: () => void;
}

export const DraftView: React.FC<DraftViewProps> = ({
  draftClasses,
  activeDraftYear,
  scoutingPoints,
  seasonPhase = 'regular',
  currentWeek = 1,
  favoriteProspectIds,
  onToggleFavoriteProspect,
  onScoutProspect,
  onUpdateProspect,
  onEnterLiveDraft,
}) => {
  const sortedYears = useMemo(
    () => Object.keys(draftClasses).map(Number).sort((a, b) => a - b),
    [draftClasses]
  );

  const [selectedYear, setSelectedYear] = useState<number>(() =>
    draftClasses[activeDraftYear] ? activeDraftYear : sortedYears[0] || 2027
  );
  const [filterPos, setFilterPos] = useState<string>('All');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(null);

  // Prospect Editor Modal state
  const [editingProspect, setEditingProspect] = useState<DraftProspect | null>(null);
  const [draftAttrs, setDraftAttrs] = useState<PlayerAttributes | null>(null);
  const [draftPot, setDraftPot] = useState<number>(80);
  const [showSecondaryRatings, setShowSecondaryRatings] = useState<boolean>(false);

  const favoriteSet = useMemo(() => new Set(favoriteProspectIds), [favoriteProspectIds]);
  const currentClass: DraftClassInfo | undefined = draftClasses[selectedYear] || draftClasses[sortedYears[0]];
  const prospects = currentClass?.prospects || [];
  const isUpcomingClass = selectedYear === activeDraftYear;
  const isDraftEventOpen = seasonPhase === 'offseason';

  const favoritesInClassCount = useMemo(
    () => prospects.filter((p) => favoriteSet.has(p.id)).length,
    [prospects, favoriteSet]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prospects.filter((p) => {
      if (onlyFavorites && !favoriteSet.has(p.id)) return false;
      if (filterPos !== 'All' && p.position !== filterPos) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.college.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [prospects, onlyFavorites, favoriteSet, filterPos, searchQuery]);

  // Keep selectedProspect synced with latest updates from draftClasses
  const selectedProspect = useMemo(() => {
    if (!prospects.length) return null;
    if (selectedProspectId) {
      const exact = prospects.find((p) => p.id === selectedProspectId);
      if (exact) return exact;
    }
    return filtered[0] || prospects[0] || null;
  }, [prospects, filtered, selectedProspectId]);

  useEffect(() => {
    if (!draftClasses[selectedYear] && sortedYears.length > 0) {
      setSelectedYear(sortedYears[0]);
    }
  }, [draftClasses, selectedYear, sortedYears]);

  const editedCountInClass = useMemo(
    () => prospects.filter((p) => p.isUserEdited).length,
    [prospects]
  );

  const handleScoutClick = (prospect: DraftProspect) => {
    const cost = prospect.scoutedTier === 0 ? 15 : prospect.scoutedTier === 1 ? 25 : 40;
    if (scoutingPoints < cost) {
      alert(`Insufficient scouting points. You need ${cost} points (You have ${scoutingPoints}). Earn more points each week!`);
      return;
    }
    onScoutProspect(selectedYear, prospect.id, cost);
  };

  const openEditor = (prospect: DraftProspect) => {
    setEditingProspect(prospect);
    setDraftAttrs({ ...prospect.attributes });
    setDraftPot(prospect.potential);
    setShowSecondaryRatings(false);
  };

  const closeEditor = () => {
    setEditingProspect(null);
    setDraftAttrs(null);
  };

  const setSingleAttrClamped = (key: keyof PlayerAttributes, rawVal: number) => {
    if (!editingProspect || !draftAttrs) return;
    const baseVal = (editingProspect.baseAttributes || editingProspect.attributes)[key] ?? 50;
    const minAllowed = Math.max(40, baseVal - MAX_PROSPECT_RATING_DELTA);
    const maxAllowed = Math.min(99, baseVal + MAX_PROSPECT_RATING_DELTA);
    const clamped = Math.max(minAllowed, Math.min(maxAllowed, Math.round(rawVal)));
    setDraftAttrs({ ...draftAttrs, [key]: clamped });
  };

  const previewEditedProspect = useMemo(() => {
    if (!editingProspect || !draftAttrs) return null;
    return applyProspectRatingEdits(editingProspect, draftAttrs, draftPot);
  }, [editingProspect, draftAttrs, draftPot]);

  const handleSaveEditor = () => {
    if (!editingProspect || !draftAttrs) return;
    const finalProspect = applyProspectRatingEdits(editingProspect, draftAttrs, draftPot);
    onUpdateProspect(editingProspect.draftYear, finalProspect);
    closeEditor();
  };

  const handleResetEditor = () => {
    if (!editingProspect) return;
    const reset = resetProspectToBase(editingProspect);
    setDraftAttrs({ ...reset.attributes });
    setDraftPot(reset.potential);
  };

  const renderRatingRow = (
    item: { key: keyof PlayerAttributes; label: string; short: string },
    baseAttrs: PlayerAttributes,
    currentAttrs: PlayerAttributes
  ) => {
    const baseVal = baseAttrs[item.key] ?? 50;
    const currVal = currentAttrs[item.key] ?? baseVal;
    const minVal = Math.max(40, baseVal - MAX_PROSPECT_RATING_DELTA);
    const maxVal = Math.min(99, baseVal + MAX_PROSPECT_RATING_DELTA);
    const delta = currVal - baseVal;

    return (
      <div
        key={item.key}
        className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-3 py-2 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 bg-[#E7EBE4] border border-[#C8D0C5] rounded-[2px] text-[#14171A]">
              {item.short}
            </span>
            <span className="font-heading text-xs font-bold uppercase text-[#14171A] truncate">
              {item.label}
            </span>
            <span className="font-tech text-[10px] text-[#737D87] shrink-0">
              (Base {baseVal})
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                delta > 0
                  ? 'bg-[#15803D]/12 text-[#15803D]'
                  : delta < 0
                    ? 'bg-[#C81E35]/12 text-[#C81E35]'
                    : 'bg-[#E7EBE4] text-[#4E565E]'
              }`}
            >
              {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '±0'}
            </span>
            <span className="font-display text-base font-bold text-[#14171A] w-7 text-right">
              {currVal}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currVal <= minVal}
            onClick={() => setSingleAttrClamped(item.key, currVal - 1)}
            className="w-6 h-6 flex items-center justify-center bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] disabled:opacity-35 border border-[#1C2127] rounded-[2px] transition-colors cursor-pointer shrink-0"
            title={`Decrease ${item.label} (min ${minVal})`}
          >
            <Minus className="w-3 h-3" />
          </button>

          <input
            type="range"
            min={minVal}
            max={maxVal}
            value={currVal}
            onChange={(e) => setSingleAttrClamped(item.key, Number(e.target.value))}
            className="w-full cursor-pointer"
          />

          <button
            type="button"
            disabled={currVal >= maxVal}
            onClick={() => setSingleAttrClamped(item.key, currVal + 1)}
            className="w-6 h-6 flex items-center justify-center bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] disabled:opacity-35 border border-[#1C2127] rounded-[2px] transition-colors cursor-pointer shrink-0"
            title={`Increase ${item.label} (max ${maxVal})`}
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Draft Scouting Header */}
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
            COLLEGE SCOUTING // 5-YEAR REAL DRAFT CLASSES (2027–2031)
          </span>
          <h2 className="font-display text-3xl font-bold text-[#14171A] flex items-center gap-2.5 leading-none mt-0.5">
            <GraduationCap className="w-6 h-6 text-[#C81E35]" />
            <span>NFL DRAFT SCOUTING &amp; BIG BOARD</span>
          </h2>
          <p className="text-xs text-[#4E565E] mt-1">
            Scout prospects, edit skill ratings (±{MAX_PROSPECT_RATING_DELTA} max), and ★ star favorites to build your Draft Day watchlist. Picking unlocks during the live Off-Season NFL Draft Event.
          </p>
        </div>

        {/* Favorites + Scouting Points Pool */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`border-[1.5px] rounded-[2px] px-3.5 py-2 flex items-center gap-2.5 transition-all cursor-pointer ${
              onlyFavorites
                ? 'bg-[#B45309] border-[#14171A] text-[#FAFBF9] shadow-[2px_2px_0_#14171A]'
                : 'bg-[#F2F4F0] border-[#1C2127] text-[#14171A] hover:border-[#B45309]'
            }`}
            title="Toggle My Favorites Watchlist filter"
          >
            <div
              className={`w-8 h-8 rounded-[2px] flex items-center justify-center ${
                onlyFavorites ? 'bg-[#14171A] text-[#F59E0B]' : 'bg-[#B45309]/15 text-[#B45309]'
              }`}
            >
              <Star className="w-4 h-4 fill-current" />
            </div>
            <div className="text-left">
              <div className={`font-tech text-[10px] uppercase font-bold ${onlyFavorites ? 'text-[#FAFBF9]/85' : 'text-[#4E565E]'}`}>
                {selectedYear} Favorites
              </div>
              <div className={`font-display text-xl font-bold leading-none ${onlyFavorites ? 'text-[#FAFBF9]' : 'text-[#B45309]'}`}>
                {favoritesInClassCount} SAVED
              </div>
            </div>
          </button>

          <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-4 py-2 flex items-center gap-3">
            <div className="w-8 h-8 rounded-[2px] bg-[#14171A] text-[#FAFBF9] flex items-center justify-center">
              <Search className="w-4 h-4" />
            </div>
            <div>
              <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Scouting Budget</div>
              <div className="font-display text-xl font-bold text-[#C81E35] leading-none">{scoutingPoints} PTS</div>
            </div>
          </div>
        </div>
      </div>

      {/* Draft Phase Banner */}
      {isUpcomingClass && (
        <div
          className={`draft-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-l-4 ${
            isDraftEventOpen ? 'border-l-[#15803D] bg-[#15803D]/5' : 'border-l-[#C81E35]'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs">
            {isDraftEventOpen ? (
              <GraduationCap className="w-4 h-4 text-[#15803D] shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-[#C81E35] shrink-0" />
            )}
            <div>
              <span className="font-heading font-bold uppercase tracking-wider text-[#14171A]">
                {isDraftEventOpen
                  ? `THE ${activeDraftYear} NFL DRAFT EVENT IS LIVE IN THE OFF-SEASON HUB!`
                  : `${activeDraftYear} NFL DRAFT LOCKED — PRE-DRAFT SCOUTING PHASE`}
              </span>
              <span className="text-[#4E565E] ml-2">
                {isDraftEventOpen
                  ? 'Enter the Live War Room to make picks on the clock, field trade-down offers, and draft off your Favorites list.'
                  : seasonPhase === 'regular'
                    ? `Currently Week ${currentWeek} of 18. Scout prospects, edit ratings, and ★ favorite targets now — drafting unlocks in the Off-Season.`
                    : 'Season playoffs / recap in progress. Drafting unlocks in Off-Season Stage 3: Live NFL Draft Event.'}
              </span>
            </div>
          </div>

          {isDraftEventOpen && onEnterLiveDraft && (
            <button
              type="button"
              onClick={onEnterLiveDraft}
              className="bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs px-4 py-2 rounded-[2px] flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0_#14171A]"
            >
              <span>Enter Live Draft Room</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* 5-Year Draft Class Switcher */}
      <div className="draft-panel p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
            <Calendar className="w-4 h-4 text-[#1D4ED8]" />
            <span>Select Draft Class ({sortedYears.length} Classes • Unique Prospect Pools)</span>
          </div>
          {currentClass && (
            <span className="font-tech text-[10px] text-[#4E565E]">
              {currentClass.sourceBasis} • <strong>{prospects.length}</strong> Prospects
              {favoritesInClassCount > 0 ? ` • ★ ${favoritesInClassCount} Favorited` : ''}
              {editedCountInClass > 0 ? ` • ${editedCountInClass} Customized` : ''}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {sortedYears.map((yr) => {
            const cls = draftClasses[yr];
            const isSelected = yr === selectedYear;
            const isActive = yr === activeDraftYear;
            const editedInYr = cls.prospects.filter((p) => p.isUserEdited).length;
            const favsInYr = cls.prospects.filter((p) => favoriteSet.has(p.id)).length;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  setSelectedYear(yr);
                  setSelectedProspectId(null);
                }}
                className={`px-3 py-2 rounded-[2px] border-[1.5px] text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A] shadow-[2px_2px_0_#C81E35]'
                    : 'bg-[#FAFBF9] text-[#14171A] border-[#C8D0C5] hover:border-[#1C2127]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-lg font-bold leading-none">{yr}</span>
                  {isActive ? (
                    <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#C81E35] text-[#FAFBF9]">
                      UPCOMING
                    </span>
                  ) : (
                    <span
                      className={`font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] ${
                        isSelected ? 'bg-[#FAFBF9]/15 text-[#FAFBF9]' : 'bg-[#E7EBE4] text-[#4E565E]'
                      }`}
                    >
                      FUTURE
                    </span>
                  )}
                </div>
                <div className={`font-tech text-[10px] mt-1 truncate ${isSelected ? 'text-[#C8D0C5]' : 'text-[#4E565E]'}`}>
                  {cls.prospects.length} Prospects
                  {favsInYr > 0 ? ` • ★${favsInYr}` : ''}
                  {editedInYr > 0 ? ` • ${editedInYr} Ed.` : ''}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Position Filter, Favorites Toggle & Search */}
      <div className="draft-panel p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-2.5 py-1 rounded-[2px] font-tech text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${
              onlyFavorites
                ? 'bg-[#B45309] border-[#14171A] text-[#FAFBF9]'
                : 'bg-[#FAFBF9] border-[#B45309]/60 text-[#B45309] hover:bg-[#B45309]/10'
            }`}
          >
            <Star className={`w-3 h-3 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>Favorites ({favoritesInClassCount})</span>
          </button>

          <span className="w-[1px] h-5 bg-[#C8D0C5] mx-0.5" />

          {['All', 'QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C', 'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS'].map((pos) => (
            <button
              type="button"
              key={pos}
              onClick={() => setFilterPos(pos)}
              className={`px-2.5 py-1 rounded-[2px] font-tech text-xs font-bold border transition-all cursor-pointer ${
                filterPos === pos
                  ? 'bg-[#14171A] border-[#14171A] text-[#FAFBF9]'
                  : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#4E565E] hover:border-[#1C2127] hover:text-[#14171A]'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-[#4E565E] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search player or school..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] font-tech text-xs text-[#14171A] focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      {/* Prospect List & Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Prospects Table (2 cols) */}
        <div className="lg:col-span-2 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] overflow-hidden shadow-[3px_3px_0_rgba(20,23,26,0.07)]">
          <div className="overflow-x-auto max-h-[580px] scrollbar-thin">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E7EBE4] text-[#4E565E] font-bold uppercase tracking-wider text-[11px] border-b border-[#1C2127] sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-2 text-center w-9" title="Favorite Watchlist">★</th>
                  <th className="py-3 px-2.5 text-center">Rk</th>
                  <th className="py-3 px-3">Prospect</th>
                  <th className="py-3 px-2.5">Pos</th>
                  <th className="py-3 px-3">School</th>
                  <th className="py-3 px-2.5">Proj.</th>
                  <th className="py-3 px-2.5 text-center">40-Time</th>
                  <th className="py-3 px-2.5 text-center">Scout</th>
                  <th className="py-3 px-2.5 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8D0C5]">
                {filtered.map((prospect) => {
                  const isSelected = selectedProspect?.id === prospect.id;
                  const isFav = favoriteSet.has(prospect.id);
                  return (
                    <tr
                      key={prospect.id}
                      onClick={() => setSelectedProspectId(prospect.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#F2F4F0] border-l-4 border-[#C81E35]'
                          : isFav
                            ? 'bg-[#B45309]/[0.04] hover:bg-[#F2F4F0]'
                            : 'hover:bg-[#F2F4F0]'
                      }`}
                    >
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavoriteProspect(prospect.id);
                          }}
                          title={isFav ? 'Remove from Favorites' : 'Add to Pre-Draft Favorites'}
                          className={`p-1 rounded-[2px] transition-colors cursor-pointer ${
                            isFav
                              ? 'text-[#B45309] hover:text-[#92400E]'
                              : 'text-[#C8D0C5] hover:text-[#B45309]'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-tech font-bold text-[#4E565E]">
                        #{prospect.bigBoardRank}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#14171A]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{prospect.name}</span>
                          {prospect.isUserEdited && (
                            <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/40">
                              EDITED
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#4E565E] font-tech">
                          {prospect.height}, {prospect.weight} lbs
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 font-black text-[#1D4ED8]">{prospect.position}</td>
                      <td className="py-2.5 px-3 text-[#14171A]">{prospect.college}</td>
                      <td className="py-2.5 px-2.5 font-bold text-[#14171A] text-[11px]">{prospect.projectedPickRange}</td>
                      <td className="py-2.5 px-2.5 text-center font-tech font-bold text-[#B45309]">
                        {prospect.combine.fortyYardDash.toFixed(2)}s
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-[2px] text-[10px] font-black ${
                            prospect.scoutedTier === 3
                              ? 'bg-[#15803D]/15 text-[#15803D] border border-[#15803D]/40'
                              : prospect.scoutedTier === 2
                                ? 'bg-[#1D4ED8]/15 text-[#1D4ED8] border border-[#1D4ED8]/40'
                                : prospect.scoutedTier === 1
                                  ? 'bg-[#B45309]/15 text-[#B45309] border border-[#B45309]/40'
                                  : 'bg-[#E7EBE4] text-[#4E565E]'
                          }`}
                        >
                          T{prospect.scoutedTier}/3
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        <span className="font-black text-sm text-[#14171A]">
                          {prospect.scoutedTier >= 3 ? prospect.scoutedOverallGrade : '?'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center font-tech text-xs text-[#4E565E]">
                      {onlyFavorites
                        ? `No favorited prospects yet in the ${selectedYear} Draft Class. Click the ★ icon next to any prospect to add them to your Draft Day board.`
                        : `No prospects match your filter in the ${selectedYear} Draft Class.`}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Prospect Inspector (1 col) */}
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] space-y-4 h-fit sticky top-20">
          <div className="flex items-center justify-between gap-2">
            <span className="font-tech text-[10px] font-bold text-[#4E565E] uppercase tracking-wider">
              {selectedYear} Prospect Dossier
            </span>
            {selectedProspect && (
              <span className="font-tech text-[10px] font-bold px-2 py-0.5 bg-[#E7EBE4] border border-[#C8D0C5] rounded-[2px] text-[#14171A]">
                {selectedProspect.sourceTag}
              </span>
            )}
          </div>

          {selectedProspect ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="font-tech text-xs font-black text-[#1D4ED8]">{selectedProspect.position}</span>
                  <span className="text-xs text-[#4E565E]">• {selectedProspect.college}</span>
                  {selectedProspect.isUserEdited && (
                    <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                      USER EDITED (±5 CAP)
                    </span>
                  )}
                </div>
                <h3 className="font-display text-2xl font-bold uppercase text-[#14171A] leading-tight">
                  {selectedProspect.name}
                </h3>
                <div className="font-tech text-[11px] text-[#4E565E] mt-0.5">
                  Age {selectedProspect.age} • {selectedProspect.height} • {selectedProspect.weight} lbs • {selectedProspect.projectedPickRange}
                </div>
              </div>

              {/* Combine Drills */}
              <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3.5 space-y-2">
                <div className="font-heading text-xs font-bold text-[#14171A] uppercase flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>Projected Combine Metrics</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] p-1.5">
                    <div className="text-[#4E565E] text-[10px] font-tech">40-Yard</div>
                    <div className="font-tech font-bold text-[#B45309]">{selectedProspect.combine.fortyYardDash.toFixed(2)}s</div>
                  </div>
                  <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] p-1.5">
                    <div className="text-[#4E565E] text-[10px] font-tech">Bench</div>
                    <div className="font-tech font-bold text-[#14171A]">{selectedProspect.combine.benchPressReps} reps</div>
                  </div>
                  <div className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] p-1.5">
                    <div className="text-[#4E565E] text-[10px] font-tech">Vertical</div>
                    <div className="font-tech font-bold text-[#14171A]">{selectedProspect.combine.verticalJumpInches}&quot;</div>
                  </div>
                </div>
              </div>

              {/* Key Skill Snapshot (visible when Tier 1+ or User Edited) */}
              {(selectedProspect.scoutedTier >= 1 || selectedProspect.isUserEdited) && (
                <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3 space-y-2">
                  <div className="font-heading text-[11px] font-bold uppercase text-[#14171A]">
                    Key Position Ratings
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {getPositionKeyAttributes(selectedProspect.position)
                      .slice(0, 6)
                      .map((k) => {
                        const meta = ALL_SKILL_RATING_KEYS.find((x) => x.key === k)!;
                        const baseV = (selectedProspect.baseAttributes || selectedProspect.attributes)[k] ?? 50;
                        const curV = selectedProspect.attributes[k] ?? baseV;
                        const diff = curV - baseV;
                        return (
                          <div
                            key={k}
                            className="bg-[#FAFBF9] border border-[#C8D0C5] rounded-[2px] px-2 py-1 flex items-center justify-between font-tech text-[10px]"
                          >
                            <span className="text-[#4E565E] font-bold">{meta.short}</span>
                            <span className="font-bold text-[#14171A]">
                              {curV}
                              {diff !== 0 && (
                                <span className={diff > 0 ? 'text-[#15803D] ml-0.5' : 'text-[#C81E35] ml-0.5'}>
                                  ({diff > 0 ? `+${diff}` : diff})
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Scouting Revealed Info */}
              {selectedProspect.scoutedTier >= 2 ? (
                <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3 text-xs space-y-2">
                  <div className="font-bold text-[#15803D]">Film Strengths:</div>
                  <div className="text-[#14171A]">{selectedProspect.strengths.join(' • ')}</div>
                  <div className="font-bold text-[#C81E35]">Improvement Areas:</div>
                  <div className="text-[#4E565E]">{selectedProspect.weaknesses.join(' • ')}</div>
                </div>
              ) : (
                <div className="bg-[#F2F4F0] border border-dashed border-[#1C2127] rounded-[2px] p-3 text-center text-xs text-[#4E565E] font-tech">
                  Film study notes locked — unlock Tier 2 scouting to reveal strengths &amp; weaknesses.
                </div>
              )}

              {/* True Grade & Potential (Tier 3) */}
              {selectedProspect.scoutedTier >= 3 && (
                <div className="bg-[#15803D]/8 border border-[#15803D] rounded-[2px] p-3 text-center space-y-1">
                  <div className="font-tech text-[10px] uppercase font-bold text-[#15803D]">
                    Full Scouting Report Unlocked
                  </div>
                  <div className="font-display text-2xl font-bold text-[#14171A] flex items-center justify-center gap-3">
                    <span>Grade: {selectedProspect.scoutedOverallGrade}</span>
                    <span>•</span>
                    <span className="text-[#B45309]">{selectedProspect.potential} POT</span>
                  </div>
                  <div className="font-tech text-[11px] font-bold text-[#14171A]">
                    True Rating: {selectedProspect.overall} OVR
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => onToggleFavoriteProspect(selectedProspect.id)}
                  className={`w-full border-[1.5px] font-heading uppercase tracking-wider font-bold text-xs py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    favoriteSet.has(selectedProspect.id)
                      ? 'bg-[#B45309] hover:bg-[#92400E] text-[#FAFBF9] border-[#14171A] shadow-[2px_2px_0_#14171A]'
                      : 'bg-[#FAFBF9] hover:bg-[#B45309]/10 text-[#B45309] border-[#B45309]'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${favoriteSet.has(selectedProspect.id) ? 'fill-current' : ''}`} />
                  <span>
                    {favoriteSet.has(selectedProspect.id)
                      ? 'On My Draft Favorites Board (Click to Remove)'
                      : 'Add Prospect to Draft Favorites'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openEditor(selectedProspect)}
                  className="w-full bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border-[1.5px] border-[#1C2127] font-heading uppercase tracking-wider font-bold text-xs py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Edit Prospect Ratings (±{MAX_PROSPECT_RATING_DELTA} Max)</span>
                </button>

                {selectedProspect.scoutedTier < 3 && (
                  <button
                    type="button"
                    onClick={() => handleScoutClick(selectedProspect)}
                    className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>
                      Unlock Tier {selectedProspect.scoutedTier + 1} (
                      {selectedProspect.scoutedTier === 0 ? '15' : selectedProspect.scoutedTier === 1 ? '25' : '40'} pts)
                    </span>
                  </button>
                )}

                {isUpcomingClass && isDraftEventOpen && onEnterLiveDraft ? (
                  <button
                    type="button"
                    onClick={onEnterLiveDraft}
                    className="w-full bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] font-heading uppercase tracking-wider font-bold text-xs py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-[2px_2px_0_#14171A]"
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Enter Live {activeDraftYear} NFL Draft Event</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="w-full bg-[#E7EBE4] border border-[#C8D0C5] text-[#4E565E] font-tech text-[10px] font-bold uppercase py-2.5 px-3 rounded-[2px] flex items-center justify-center gap-1.5 text-center leading-snug">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-[#C81E35]" />
                    <span>
                      {isUpcomingClass
                        ? `Draft Locked Until Off-Season (${
                            seasonPhase === 'regular' ? `Week ${currentWeek} / 18` : 'Postseason'
                          })`
                        : `Eligible in ${selectedYear} Draft — Scout, Edit & ★ Favorite Now`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#737D87] text-center py-6">
              Select a prospect to inspect scouting notes.
            </div>
          )}
        </div>
      </div>

      {/* PORTALED PROSPECT RATING EDITOR MODAL (+/- 5 STRICT CAP) */}
      {editingProspect && draftAttrs && previewEditedProspect &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-[#14171A]/75 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="bg-[#F2F4F0] border-2 border-[#1C2127] rounded-[2px] max-w-3xl w-full max-h-[90vh] flex flex-col shadow-[6px_6px_0_#14171A] overflow-hidden">
              {/* Modal Header */}
              <div className="bg-[#FAFBF9] border-b-[1.5px] border-[#1C2127] px-5 py-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 bg-[#14171A] text-[#FAFBF9] rounded-[2px]">
                      {editingProspect.draftYear} DRAFT CLASS • #{editingProspect.bigBoardRank}
                    </span>
                    <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 bg-[#C81E35]/10 text-[#C81E35] border border-[#C81E35] rounded-[2px]">
                      STRICT ±{MAX_PROSPECT_RATING_DELTA} PER-SKILL LIMIT
                    </span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-[#14171A] leading-tight mt-1">
                    EDIT PROSPECT // {editingProspect.name}
                  </h3>
                  <div className="font-tech text-xs text-[#4E565E]">
                    {editingProspect.position} • {editingProspect.college} • {editingProspect.height}, {editingProspect.weight} lbs
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeEditor}
                  className="p-1.5 bg-[#F2F4F0] hover:bg-[#14171A] hover:text-[#FAFBF9] border border-[#1C2127] rounded-[2px] transition-colors cursor-pointer"
                  title="Close editor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Live OVR & Potential Summary Strip */}
              <div className="px-5 py-3 bg-[#E7EBE4] border-b border-[#C8D0C5] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-3 py-1.5">
                    <div className="font-tech text-[9px] uppercase text-[#4E565E] font-bold">Calculated OVR</div>
                    <div className="font-display text-xl font-bold text-[#14171A] leading-none flex items-baseline gap-1.5">
                      <span>{previewEditedProspect.overall}</span>
                      <span className="font-tech text-[10px] text-[#4E565E]">
                        (Base {editingProspect.baseOverall ?? editingProspect.overall})
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] px-3 py-1.5 min-w-[200px]">
                    <div className="flex items-center justify-between font-tech text-[9px] uppercase text-[#4E565E] font-bold mb-1">
                      <span>Potential (Base {editingProspect.basePotential ?? editingProspect.potential})</span>
                      <span className="text-[#B45309] font-bold text-xs">{previewEditedProspect.potential} POT</span>
                    </div>
                    <input
                      type="range"
                      min={Math.max(
                        previewEditedProspect.overall,
                        Math.max(55, (editingProspect.basePotential ?? editingProspect.potential) - MAX_PROSPECT_RATING_DELTA)
                      )}
                      max={Math.min(
                        99,
                        (editingProspect.basePotential ?? editingProspect.potential) + MAX_PROSPECT_RATING_DELTA
                      )}
                      value={draftPot}
                      onChange={(e) => setDraftPot(Number(e.target.value))}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetEditor}
                  className="font-tech text-[11px] font-bold uppercase px-3 py-1.5 bg-[#FAFBF9] hover:bg-[#14171A] hover:text-[#FAFBF9] text-[#14171A] border border-[#1C2127] rounded-[2px] transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Base</span>
                </button>
              </div>

              {/* Scrollable Skill Ratings Editor */}
              <div className="p-5 overflow-y-auto space-y-5 flex-1">
                {(() => {
                  const baseAttrs = editingProspect.baseAttributes || editingProspect.attributes;
                  const keySet = new Set(getPositionKeyAttributes(editingProspect.position));
                  const primaryItems = ALL_SKILL_RATING_KEYS.filter((item) => keySet.has(item.key));
                  const secondaryItems = ALL_SKILL_RATING_KEYS.filter((item) => !keySet.has(item.key));

                  return (
                    <>
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
                            Primary {editingProspect.position} Skill Ratings (±{MAX_PROSPECT_RATING_DELTA} Cap)
                          </h4>
                          <span className="font-tech text-[10px] text-[#4E565E]">
                            Drives Overall &amp; Matchup Resolution
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {primaryItems.map((item) => renderRatingRow(item, baseAttrs, draftAttrs))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#C8D0C5] space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setShowSecondaryRatings((prev) => !prev)}
                          className="font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {showSecondaryRatings
                            ? `Hide Secondary Ratings (${secondaryItems.length})`
                            : `Show All Secondary Skill Ratings (${secondaryItems.length})`}
                        </button>

                        {showSecondaryRatings && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {secondaryItems.map((item) => renderRatingRow(item, baseAttrs, draftAttrs))}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Modal Footer */}
              <div className="bg-[#FAFBF9] border-t-[1.5px] border-[#1C2127] px-5 py-3.5 flex items-center justify-between gap-3">
                <span className="font-tech text-[10px] text-[#4E565E]">
                  Every rating is strictly locked within ±{MAX_PROSPECT_RATING_DELTA} of its original scouting base.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeEditor}
                    className="font-heading text-xs font-bold uppercase px-4 py-2 bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] border border-[#1C2127] rounded-[2px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEditor}
                    className="font-heading text-xs font-bold uppercase px-5 py-2 bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] border border-[#1C2127] rounded-[2px] cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Prospect Edits</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

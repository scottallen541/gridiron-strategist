import React, { useState, useEffect, useRef, useCallback } from 'react';
import { CoachProfile, CoachArchetype, GameDifficulty, getMaxInstallSlots } from './types/coach';
import { Team, TeamRecord } from './types/team';
import { Gameplan, ScoutingReport } from './types/gameplan';
import { DraftClassInfo, DraftProspect, DraftPick } from './types/draft';
import { ScheduledGame } from './types/game';
import { Player } from './types/player';
import { LeagueNewsItem } from './types/league';
import { TeamCoachingStaff } from './types/staff';
import { MADDEN_OFFENSIVE_PLAYBOOKS, MADDEN_DEFENSIVE_PLAYBOOKS, DEFAULT_SUB_STRATEGY_RULES, getMaxActiveSubRules } from './data/maddenPlaybooks';
import { INITIAL_TEAMS, NFL_FULLBACK_NAMES, buildMadden27FreeAgents } from './data/teamsData';
import { buildDefaultDepthChart } from './engine/depthChartEngine';
import {
  applyProspectRatingEdits,
  buildInitialDraftClasses,
  generateDraftClass,
  generateInitialDraftPicks,
} from './engine/draftEngine';
import {
  createNewsItem,
  generateInitialLeagueNews,
  generateLeagueSchedule,
  simulateLeagueWeek,
} from './engine/seasonEngine';
import { generateScoutingReport } from './engine/scoutingEngine';
import { SimResult, HalftimeState } from './engine/simulationEngine';
import {
  applyOffseasonPlayerAgingAndDevelopment,
} from './engine/progressionEngine';
import { LiveDraftSlot } from './engine/liveDraftEngine';
import { deduplicateFreeAgents } from './engine/freeAgencyEngine';
import {
  CareerSaveMetadata,
  CareerSnapshot,
  buildCareerMetadata,
  createCareerId,
  deleteCareer,
  duplicateCareer,
  exportCareerToJson,
  getCachedCareerIndex,
  importCareerFromJson,
  listSavedCareers,
  loadCareer,
  renameCareer,
  saveCareer,
  setLastActiveCareerId,
} from './engine/careerStorage';

// Components
import { Header } from './components/Header';
import { Navigation, NavTab } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { ScoutingView } from './components/ScoutingView';
import { GameplanView } from './components/GameplanView';
import { GameDayView } from './components/GameDayView';
import { RosterView } from './components/RosterView';
import { TradeView } from './components/TradeView';
import { DraftView } from './components/DraftView';
import { LeagueHubView } from './components/LeagueHubView';
import { CoachTreeView } from './components/CoachTreeView';
import { CareerOnboardingView, InitialSchemeChoice } from './components/CareerOnboardingView';
import { HomeScreenView } from './components/HomeScreenView';
import { OffseasonHubView, OffseasonStage } from './components/OffseasonHubView';
import { CompletedDraftRookieEntry } from './components/LiveDraftEventView';
import { FreeAgencyCommitPayload } from './components/FreeAgencyEventView';
import { SeasonRecapView } from './components/SeasonRecapView';
import {
  BatchSimSummary,
  MultiWeekSimMode,
  PlayoffBracket,
  SeasonPhase,
  SeasonRecapData,
  advanceMultipleWeeks,
  applySeasonDevelopmentMoment,
  buildPlayoffBracket,
  generateSeasonRecap,
  simulateFullPlayoffs,
  simulatePlayoffRound,
} from './engine/seasonRecapEngine';
import { YardLineRail } from './components/PlayDiagramSvg';
import { DEFAULT_SUB_ROTATION, PersonnelPackage, TempoStrategy } from './types/strategy';
import confetti from 'canvas-confetti';

type AppScreen = 'home' | 'onboarding' | 'game';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [savedCareers, setSavedCareers] = useState<CareerSaveMetadata[]>(() => getCachedCareerIndex());
  const [activeCareerId, setActiveCareerId] = useState<string | null>(null);
  const [activeSaveName, setActiveSaveName] = useState<string>('');
  const [activeCreatedAt, setActiveCreatedAt] = useState<string>(() => new Date().toISOString());
  const [loadingCareerId, setLoadingCareerId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const isHydratingRef = useRef<boolean>(false);
  const saveFeedbackTimerRef = useRef<number | null>(null);

  const [allTeams, setAllTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [userTeamId, setUserTeamId] = useState<string>('kc');
  const [currentWeek, setCurrentWeek] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [scoutingPoints, setScoutingPoints] = useState<number>(60);

  // Coach Profile
  const [coach, setCoach] = useState<CoachProfile>(() => {
    const savedDifficulty: GameDifficulty = 'Medium';
    return {
      id: 'coach_1',
      name: 'Coach Miller',
      archetype: 'Film Study Savant',
      difficulty: savedDifficulty,
      level: 1,
      xp: 0,
      xpToNextLevel: 1200,
      skillPoints: 0,
      skillRating: 72,
      skills: {
        scout_t1: true,
        scout_t2: true, // Started with Film Study Savant
        prep_t1: true,
        tact_t1: true,
        lead_t1: true,
      },
      stats: {
        gamesCoached: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        playoffWins: 0,
        championships: 0,
        coachOfYearAwards: 0,
        gameplanMasteryBadges: 0,
      },
    };
  });

  const [seasonYear, setSeasonYear] = useState<number>(2026);
  // 5-year real draft classes (2027-2031), picks & in-season free agency pool
  const [draftClasses, setDraftClasses] = useState<Record<number, DraftClassInfo>>(() =>
    buildInitialDraftClasses()
  );
  const [favoriteProspectIds, setFavoriteProspectIds] = useState<string[]>([]);
  const [offseasonInitialStage, setOffseasonInitialStage] = useState<OffseasonStage>('resign');
  const activeDraftYear = seasonYear + 1;
  const prospects = draftClasses[activeDraftYear]?.prospects || [];
  const [allPicks, setAllPicks] = useState<DraftPick[]>(() =>
    generateInitialDraftPicks(INITIAL_TEAMS.map(t => t.id), 2027)
  );
  const [freeAgents, setFreeAgents] = useState<Player[]>(() => buildMadden27FreeAgents());
  const [schedule, setSchedule] = useState<ScheduledGame[]>(() => generateLeagueSchedule(INITIAL_TEAMS));

  const userTeam = allTeams.find(t => t.id === userTeamId) || allTeams[0];

  // Determine current week's opponent
  const currentMatchup = schedule.find(
    g => g.week === currentWeek && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
  );

  const opponentId = currentMatchup
    ? currentMatchup.homeTeamId === userTeam.id
      ? currentMatchup.awayTeamId
      : currentMatchup.homeTeamId
    : allTeams.find(t => t.id !== userTeam.id)?.id || 'bal';

  const opponentTeam = allTeams.find(t => t.id === opponentId) || allTeams[1];

  // Weekly Scouting Report
  const [scoutingReport, setScoutingReport] = useState<ScoutingReport>(() =>
    generateScoutingReport(opponentTeam, userTeam, coach)
  );

  // Lock completed weekly games & in-progress 1st-half sessions by "season_week" so a week can NEVER be replayed or re-rolled
  const [completedWeekResults, setCompletedWeekResults] = useState<Record<string, SimResult>>({});
  const [weekHalftimeStates, setWeekHalftimeStates] = useState<Record<string, HalftimeState>>({});
  const [leagueNews, setLeagueNews] = useState<LeagueNewsItem[]>(() =>
    generateInitialLeagueNews(INITIAL_TEAMS, 2026)
  );
  const [seasonPhase, setSeasonPhase] = useState<SeasonPhase>('regular');
  const [playoffBracket, setPlayoffBracket] = useState<PlayoffBracket | null>(null);
  const [seasonRecap, setSeasonRecap] = useState<SeasonRecapData | null>(null);
  const [lastBatchSimSummary, setLastBatchSimSummary] = useState<BatchSimSummary | null>(null);
  const currentWeekKey = `${seasonYear}_W${currentWeek}`;

  const pushLeagueNews = useCallback((items: LeagueNewsItem[]) => {
    if (!items || items.length === 0) return;
    setLeagueNews(prev => [...items, ...prev].slice(0, 150));
  }, []);

  // Weekly Gameplan
  const [gameplan, setGameplan] = useState<Gameplan>({
    teamId: userTeam.id,
    week: currentWeek,
    opponentTeamId: opponentTeam.id,
    offensivePlaybookId: 'pb_kc',
    defensivePlaybookId: 'def_pb_43',
    weeklyOffensiveFocus: MADDEN_OFFENSIVE_PLAYBOOKS[0].signaturePlays[0],
    weeklyDefensiveFocus: MADDEN_DEFENSIVE_PLAYBOOKS[0].signaturePlays[0],
    personnelPackage: '11 Personnel (1 TE, 1 RB, 3 WR)',
    formationAlignment: 'Balanced',
    tempo: 'Balanced',
    subRotation: { ...DEFAULT_SUB_ROTATION },
    activeSubStrategyRuleIds: ['sub_nascar_pass_rush'],
    skillTouches: [],
    maxInstallSlots: 1,
    installedPlays: [],
    offensiveStyle: 'Balanced',
    fourthDownAggressiveness: 'Analytics',
    redzoneFocus: 'Star Target ISO',
    defensivePrimaryCoverage: 'Cover 3 Sky',
    defensiveBlitzRate: 'Balanced (30%)',
    stopTheRunPriority: true,
    gameplanReadinessScore: 75,
  });

  // Re-generate scouting report whenever opponent or coach scouting tier changes
  useEffect(() => {
    setScoutingReport(generateScoutingReport(opponentTeam, userTeam, coach));
  }, [opponentTeam.id, userTeam.id, coach.skills]);

  // Skill Tree upgrade handler
  const handleUpgradeSkill = (skillId: string, cost: number) => {
    if (coach.skillPoints < cost) return;

    const updatedSkills = { ...coach.skills, [skillId]: true };
    const unlockedCount = Object.values(updatedSkills).filter(Boolean).length;
    const newRating = Math.min(99, 68 + unlockedCount * 2);

    const updatedCoach: CoachProfile = {
      ...coach,
      skillPoints: coach.skillPoints - cost,
      skills: updatedSkills,
      skillRating: newRating,
    };

    setCoach(updatedCoach);
    setScoutingReport(generateScoutingReport(opponentTeam, userTeam, updatedCoach));
  };

  // Game completed handler (strictly idempotent per season/week — prevents replay exploit)
  const handleGameCompleted = (simResult: SimResult) => {
    if (completedWeekResults[currentWeekKey]) return;

    setCompletedWeekResults(prev => ({
      ...prev,
      [currentWeekKey]: simResult,
    }));

    setCoach(simResult.updatedCoach);
    setAllTeams(prev =>
      prev.map(t => {
        if (t.id === simResult.updatedUserTeam.id) return simResult.updatedUserTeam;
        if (t.id === simResult.updatedOpponentTeam.id) return simResult.updatedOpponentTeam;
        return t;
      })
    );

    if (currentMatchup) {
      setSchedule(prev =>
        prev.map(g =>
          g.id === currentMatchup.id
            ? { ...g, isCompleted: true, boxScore: simResult.boxScore }
            : g
        )
      );
    }
  };

  // Advance week handler (transitions into NFL Playoffs cleanly after Week 18!)
  const handleAdvanceWeek = () => {
    const currentMatchupId = currentMatchup?.id;
    const { updatedGames, updatedTeams, updatedFreeAgents, weeklyNews } = simulateLeagueWeek(
      currentWeek,
      schedule,
      allTeams,
      currentMatchupId,
      freeAgents,
      seasonYear,
      userTeam.id
    );

    setSchedule(updatedGames);
    setAllTeams(updatedTeams);
    setFreeAgents(updatedFreeAgents);
    pushLeagueNews(weeklyNews);
    setScoutingPoints(prev => prev + (coach.skills['lead_t1'] ? 55 : 40));

    // Regular season complete after Week 18 -> launch 14-team NFL Playoff Bracket!
    if (currentWeek >= 18) {
      const bracket = buildPlayoffBracket(updatedTeams, seasonYear, userTeam.id);
      setPlayoffBracket(bracket);
      setSeasonRecap(null);
      setSeasonPhase('playoffs');
      setActiveTab('recap');
      return;
    }

    const nextWeek = currentWeek + 1;
    setCurrentWeek(nextWeek);

    const nextWeekMatch = updatedGames.find(
      g => g.week === nextWeek && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
    );
    const nextOppId = nextWeekMatch
      ? nextWeekMatch.homeTeamId === userTeam.id
        ? nextWeekMatch.awayTeamId
        : nextWeekMatch.homeTeamId
      : opponentTeam.id;

    // Advance gameplan to next week while preserving user's installed scheme & settings
    setGameplan(prev => ({
      ...prev,
      teamId: userTeam.id,
      week: nextWeek,
      opponentTeamId: nextOppId,
      maxInstallSlots: getMaxInstallSlots(coach.skills),
      installedPlays: [],
      gameplanReadinessScore: 70,
    }));

    setActiveTab('dashboard');
  };

  // Multi-Week Advance (4 Weeks, Midseason, Playoffs, Season End)
  const handleSimulateMultiWeek = (mode: MultiWeekSimMode) => {
    if (seasonPhase !== 'regular') return;
    if (mode === 'midseason' && currentWeek >= 9) return;

    const result = advanceMultipleWeeks({
      mode,
      currentWeek,
      seasonYear,
      allTeams,
      userTeamId: userTeam.id,
      schedule,
      coach,
      gameplan,
      freeAgents,
      completedWeekResults,
    });

    setAllTeams(result.updatedTeams);
    setSchedule(result.updatedSchedule);
    setCoach(result.updatedCoach);
    setFreeAgents(result.updatedFreeAgents);
    setGameplan({
      ...result.updatedGameplan,
      maxInstallSlots: getMaxInstallSlots(result.updatedCoach.skills),
    });
    setCurrentWeek(result.newWeek);
    setScoutingPoints(prev => prev + result.scoutingPointsEarned);
    pushLeagueNews(result.newLeagueNews);
    setLastBatchSimSummary(result.batchSummary);
    setSeasonPhase(result.nextPhase);
    setPlayoffBracket(result.playoffBracket);
    setSeasonRecap(result.seasonRecap);

    if (result.nextPhase === 'playoffs' || result.nextPhase === 'season_recap') {
      if (result.seasonRecap?.championTeamId === userTeam.id) {
        confetti({ particleCount: 160, spread: 90 });
      }
      setActiveTab('recap');
    } else {
      setActiveTab('dashboard');
    }
  };

  // Simulate one round of the NFL Playoff Bracket
  const handleSimPlayoffRound = () => {
    if (!playoffBracket) return;
    const { updatedBracket, updatedCoach, roundNews } = simulatePlayoffRound(
      playoffBracket,
      allTeams,
      userTeam.id,
      coach,
      gameplan
    );
    setPlayoffBracket(updatedBracket);
    setCoach(updatedCoach);
    pushLeagueNews(roundNews);

    if (updatedBracket.currentRound === 'Complete') {
      const recap = generateSeasonRecap(allTeams, userTeam.id, seasonYear, updatedBracket, updatedCoach);
      setSeasonRecap(recap);
      setSeasonPhase('season_recap');
      if (recap.championTeamId === userTeam.id) {
        confetti({ particleCount: 180, spread: 95 });
      }
    }
  };

  // Simulate all remaining playoff rounds straight to the Season End Recap screen
  const handleSimAllPlayoffs = () => {
    if (!playoffBracket) return;
    const { updatedBracket, updatedCoach, allPlayoffNews } = simulateFullPlayoffs(
      playoffBracket,
      allTeams,
      userTeam.id,
      coach,
      gameplan
    );
    setPlayoffBracket(updatedBracket);
    setCoach(updatedCoach);
    pushLeagueNews(allPlayoffNews);

    const recap = generateSeasonRecap(allTeams, userTeam.id, seasonYear, updatedBracket, updatedCoach);
    setSeasonRecap(recap);
    setSeasonPhase('season_recap');
    if (recap.championTeamId === userTeam.id) {
      confetti({ particleCount: 180, spread: 95 });
    }
  };

  // Claim End-of-Season Extra Development Moment boosts (idempotent)
  const handleClaimSeasonDevelopment = () => {
    if (!seasonRecap || seasonRecap.developmentClaimed) return;
    const { updatedUserTeam, updatedCoach, updatedRecap } = applySeasonDevelopmentMoment(
      userTeam,
      coach,
      seasonRecap
    );
    setAllTeams(prev => prev.map(t => (t.id === updatedUserTeam.id ? updatedUserTeam : t)));
    setCoach(updatedCoach);
    setSeasonRecap(updatedRecap);
    confetti({ particleCount: 110, spread: 75 });
  };

  // Proceed from Season End Recap -> Off-Season Hub (auto-claiming any unclaimed season dev boosts!)
  const handleProceedToOffseason = () => {
    if (seasonRecap && !seasonRecap.developmentClaimed) {
      const { updatedUserTeam, updatedCoach, updatedRecap } = applySeasonDevelopmentMoment(
        userTeam,
        coach,
        seasonRecap
      );
      setAllTeams(prev => prev.map(t => (t.id === updatedUserTeam.id ? updatedUserTeam : t)));
      setCoach(updatedCoach);
      setSeasonRecap(updatedRecap);
    }
    setOffseasonInitialStage('resign');
    setSeasonPhase('offseason');
    setActiveTab('offseason');
  };

  // Tab navigation guard: show Season End Recap before Off-Season activity starts
  const handleSelectTab = (tab: NavTab) => {
    if (tab === 'offseason' && (seasonPhase === 'playoffs' || seasonPhase === 'season_recap')) {
      setActiveTab('recap');
      return;
    }
    setActiveTab(tab);
  };

  // Trade execution
  const handleExecuteTrade = (
    userAcquiredPlayers: any[],
    userLostPlayers: any[],
    targetTeam: Team,
    updatedPicks: DraftPick[]
  ) => {
    setAllPicks(updatedPicks);
    setAllTeams(prev =>
      prev.map(t => {
        if (t.id === userTeam.id) {
          const newRoster = [
            ...t.roster.filter(p => !userLostPlayers.some(lp => lp.id === p.id)),
            ...userAcquiredPlayers,
          ];
          const payroll = newRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0);
          return {
            ...t,
            roster: newRoster,
            capInfo: {
              ...t.capInfo,
              totalPayroll: Math.round(payroll * 10) / 10,
              availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - payroll) * 10) / 10),
            },
          };
        }
        if (t.id === targetTeam.id) {
          const newRoster = [
            ...t.roster.filter(p => !userAcquiredPlayers.some(ap => ap.id === p.id)),
            ...userLostPlayers,
          ];
          const payroll = newRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0);
          return {
            ...t,
            roster: newRoster,
            capInfo: {
              ...t.capInfo,
              totalPayroll: Math.round(payroll * 10) / 10,
              availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - payroll) * 10) / 10),
            },
          };
        }
        return t;
      })
    );

    const acqStr = userAcquiredPlayers.map(p => `${p.position} ${p.name}`).join(', ') || 'draft capital';
    const lostStr = userLostPlayers.map(p => `${p.position} ${p.name}`).join(', ') || 'draft capital';
    pushLeagueNews([
      createNewsItem({
        week: currentWeek,
        seasonYear,
        category: 'transaction',
        badge: 'TRADE WIRE',
        headline: `TRADE: ${userTeam.name} & ${targetTeam.name} Complete Deal`,
        summary: `${userTeam.name} acquired ${acqStr} from ${targetTeam.name} in exchange for ${lostStr}.`,
        teamIds: [userTeam.id, targetTeam.id],
      }),
    ]);
  };

  // Prospect scouting point spending (across any draft class)
  const handleScoutProspect = (draftYear: number, prospectId: string, cost: number) => {
    setScoutingPoints(prev => Math.max(0, prev - cost));
    setDraftClasses(prev => {
      const cls = prev[draftYear];
      if (!cls) return prev;
      return {
        ...prev,
        [draftYear]: {
          ...cls,
          prospects: cls.prospects.map(p =>
            p.id === prospectId ? { ...p, scoutedTier: Math.min(3, p.scoutedTier + 1) } : p
          ),
        },
      };
    });
  };

  // Edit prospect ratings with strict +/- 5 cap enforcement
  const handleUpdateProspect = (draftYear: number, updatedProspect: DraftProspect) => {
    setDraftClasses(prev => {
      const cls = prev[draftYear];
      if (!cls) return prev;
      return {
        ...prev,
        [draftYear]: {
          ...cls,
          prospects: cls.prospects.map(p =>
            p.id === updatedProspect.id
              ? applyProspectRatingEdits(p, updatedProspect.attributes, updatedProspect.potential)
              : p
          ),
        },
      };
    });
  };

  // Toggle a prospect on the user's Pre-Draft Favorites / Watchlist
  const handleToggleFavoriteProspect = useCallback((prospectId: string) => {
    setFavoriteProspectIds(prev =>
      prev.includes(prospectId) ? prev.filter(id => id !== prospectId) : [...prev, prospectId]
    );
  }, []);

  // Commit completed 7-round Live NFL Draft results:
  // - AI teams receive their drafted rookies
  // - Drafted prospects are removed from the active draft class & favorites list
  // - League news publishes #1 overall & user Round 1 headlines
  const handleCommitLiveDraftResults = useCallback(
    (payload: {
      userRookies: CompletedDraftRookieEntry[];
      aiTeamRookies: Record<string, Player[]>;
      draftedProspectIds: string[];
      completedSlots: LiveDraftSlot[];
    }) => {
      const draftedIdSet = new Set(payload.draftedProspectIds);

      setDraftClasses(prev => {
        const cls = prev[activeDraftYear];
        if (!cls) return prev;
        return {
          ...prev,
          [activeDraftYear]: {
            ...cls,
            prospects: cls.prospects.filter(p => !draftedIdSet.has(p.id)),
          },
        };
      });

      setFavoriteProspectIds(prev => prev.filter(id => !draftedIdSet.has(id)));

      // Append AI-drafted rookies to AI team rosters
      setAllTeams(prev =>
        prev.map(t => {
          const added = payload.aiTeamRookies[t.id];
          if (!added || added.length === 0) return t;
          const existingIds = new Set(t.roster.map(p => p.id));
          const uniqueAdded = added.filter(p => !existingIds.has(p.id));
          if (uniqueAdded.length === 0) return t;
          const newRoster = [...t.roster, ...uniqueAdded];
          const payroll = newRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0);
          return {
            ...t,
            roster: newRoster,
            capInfo: {
              ...t.capInfo,
              totalPayroll: Math.round(payroll * 10) / 10,
              availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - payroll) * 10) / 10),
            },
          };
        })
      );

      // Post draft recap news items
      const newsItems: LeagueNewsItem[] = [];
      const firstOverall = payload.completedSlots.find(s => s.overallPick === 1 && s.isCompleted);
      if (firstOverall && firstOverall.draftedPlayerName) {
        const tm = allTeams.find(t => t.id === firstOverall.currentTeamId);
        newsItems.push(
          createNewsItem({
            seasonYear,
            week: 18,
            category: 'headline',
            badge: 'DRAFT #1',
            headline: `${activeDraftYear} NFL Draft #1 Pick: ${tm?.name || 'NFL'} Select ${firstOverall.draftedPlayerName}`,
            summary: `${firstOverall.draftedPlayerName} (${firstOverall.draftedPosition}, ${firstOverall.draftedCollege}) goes #1 overall in the ${activeDraftYear} NFL Draft at ${firstOverall.draftedOverall} OVR (${firstOverall.draftedDevTrait || 'Normal'} Dev).`,
            teamIds: tm ? [tm.id] : [],
            playerName: firstOverall.draftedPlayerName,
          })
        );
      }

      if (payload.userRookies.length > 0) {
        const topRookie = payload.userRookies[0];
        newsItems.push(
          createNewsItem({
            seasonYear,
            week: 18,
            category: 'transaction',
            badge: 'DRAFT CLASS',
            headline: `${userTeam.name} Complete ${activeDraftYear} Draft Class (${payload.userRookies.length} Rookies)`,
            summary: `Headlined by Round ${topRookie.slot.round} (#${topRookie.slot.overallPick}) pick ${topRookie.player.name} (${topRookie.player.position}, ${topRookie.player.overall} OVR, ${topRookie.player.devTrait || 'Normal'} Dev — ${topRookie.slot.valueGrade}).`,
            teamIds: [userTeam.id],
            playerName: topRookie.player.name,
          })
        );
      }

      if (newsItems.length > 0) {
        pushLeagueNews(newsItems);
      }
    },
    [activeDraftYear, allTeams, pushLeagueNews, seasonYear, userTeam.id, userTeam.name]
  );

  // Commit competitive Off-Season Free Agency results across all 32 teams with strict duplicate prevention
  const handleCommitFreeAgencyResults = useCallback(
    (payload: FreeAgencyCommitPayload) => {
      setAllTeams(prev => {
        const updated = prev.map(t => {
          if (t.id === userTeam.id) return t; // userTeam roster is committed via OffseasonHubView
          const depSet = new Set(payload.departedByTeamId[t.id] || []);
          const keptRoster = t.roster.filter(p => !depSet.has(p.id));
          const additions = payload.aiSignedByTeamId[t.id] || [];
          const existingIds = new Set(keptRoster.map(p => p.id));
          const existingNames = new Set(keptRoster.map(p => p.name.trim().toLowerCase()));
          const uniqueAdditions = additions.filter(
            p => !existingIds.has(p.id) && !existingNames.has(p.name.trim().toLowerCase())
          );
          const nextRoster = [...keptRoster, ...uniqueAdditions];
          const payroll = nextRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0);
          return {
            ...t,
            roster: nextRoster,
            capInfo: {
              ...t.capInfo,
              totalPayroll: Math.round(payroll * 10) / 10,
              availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - payroll) * 10) / 10),
            },
          };
        });

        // Update unsigned Free Agent pool strictly deduplicated against all 32 rosters (including user signings)
        const userSignedNames = new Set(payload.userSignedPlayers.map(p => p.name.trim().toLowerCase()));
        const userSignedIds = new Set(payload.userSignedPlayers.map(p => p.id));
        const cleanRemaining = deduplicateFreeAgents(payload.remainingUnsignedFreeAgents, updated).filter(
          p => !userSignedIds.has(p.id) && !userSignedNames.has(p.name.trim().toLowerCase())
        );
        setFreeAgents(cleanRemaining);
        return updated;
      });

      // Publish top Free Agency signing headline to League News
      const topUserSigning = [...payload.userSignedPlayers].sort((a, b) => b.overall - a.overall)[0];
      if (topUserSigning) {
        pushLeagueNews([
          createNewsItem({
            seasonYear,
            week: 18,
            category: 'transaction',
            badge: 'FREE AGENCY',
            headline: `${userTeam.name} Land ${topUserSigning.name} (${topUserSigning.position}, ${topUserSigning.overall} OVR)`,
            summary: `${topUserSigning.name} agreed to a ${topUserSigning.contract.yearsRemaining}-year, $${topUserSigning.contract.totalValue.toFixed(1)}M deal in competitive Free Agency.`,
            teamIds: [userTeam.id],
            playerName: topUserSigning.name,
          }),
        ]);
      }
    },
    [pushLeagueNews, seasonYear, userTeam.id, userTeam.name]
  );

  // Offseason completion & New Season Rollover
  const handleCompleteOffseason = (
    nextYearTeam: Team,
    updatedStaff: TeamCoachingStaff,
    updatedRoster: Player[],
    updatedPlaybook: string,
    updatedPersonnel: PersonnelPackage,
    updatedTempo: TempoStrategy,
    activeSubRules: string[]
  ) => {
    // 1. Advance age and apply uncapped performance-based growth + position-specific physical degradation
    const progressUserPlayer = (p: Player): Player => applyOffseasonPlayerAgingAndDevelopment(p, coach);
    const progressAiPlayer = (p: Player): Player => applyOffseasonPlayerAgingAndDevelopment(p);

    const resetRecord: TeamRecord = {
      wins: 0,
      losses: 0,
      ties: 0,
      divisionWins: 0,
      divisionLosses: 0,
      conferenceWins: 0,
      conferenceLosses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      streak: '0W',
    };

    const finalUserRoster = updatedRoster.map(progressUserPlayer);
    const userPayroll = finalUserRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0);

    const offPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === updatedPlaybook) || MADDEN_OFFENSIVE_PLAYBOOKS[0];
    const defPb = MADDEN_DEFENSIVE_PLAYBOOKS[0];

    const updatedUserTeam: Team = {
      ...nextYearTeam,
      roster: finalUserRoster,
      record: resetRecord,
      capInfo: {
        ...nextYearTeam.capInfo,
        totalPayroll: Math.round(userPayroll * 10) / 10,
        availableCap: Math.max(0, Math.round((nextYearTeam.capInfo.salaryCap - userPayroll) * 10) / 10),
      },
      coachingStaff: updatedStaff,
      strategyPlan: {
        offensivePlaybook: offPb,
        defensivePlaybook: defPb,
        basePersonnel: updatedPersonnel,
        tempo: updatedTempo,
        subStrategyRules: DEFAULT_SUB_STRATEGY_RULES.filter(r => activeSubRules.includes(r.id)),
        tightEndFlexMismatchActive: activeSubRules.includes('sub_tempo_formation_shift'),
        nascarPackageActive: activeSubRules.includes('sub_nascar_pass_rush'),
        redzoneMismatchPosition: 'WR1',
        offensivePlaybookId: updatedPlaybook,
        defensivePlaybookId: 'def_pb_43',
        personnelPackage: updatedPersonnel,
        activeSubStrategyRuleIds: activeSubRules,
      },
    };

    // Update all teams for the new season
    const updatedAllTeams: Team[] = allTeams.map(t => {
      if (t.id === userTeam.id) {
        return updatedUserTeam;
      }
      const progressedRoster = t.roster.map(progressAiPlayer);
      const payroll = progressedRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0);
      return {
        ...t,
        roster: progressedRoster,
        record: resetRecord,
        capInfo: {
          ...t.capInfo,
          totalPayroll: Math.round(payroll * 10) / 10,
          availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - payroll) * 10) / 10),
        },
      };
    });

    // Generate fresh schedule for the new season
    const newSchedule = generateLeagueSchedule(updatedAllTeams);
    const nextSeason = seasonYear + 1;

    setAllTeams(updatedAllTeams);
    setSchedule(newSchedule);
    setCurrentWeek(1);
    setSeasonYear(nextSeason);
    setSeasonPhase('regular');
    setPlayoffBracket(null);
    setSeasonRecap(null);
    setLastBatchSimSummary(null);
    setCompletedWeekResults({});
    setWeekHalftimeStates({});
    pushLeagueNews(generateInitialLeagueNews(updatedAllTeams, nextSeason));

    // Advance cleanly to next season's draft class (2028, 2029, 2030, 2031 — or generate 2032+ uniquely)
    const nextDraftYear = nextSeason + 1;
    setDraftClasses(prev => {
      if (prev[nextDraftYear]) return prev;
      const usedNames = new Set<string>([
        ...updatedAllTeams.flatMap(t => t.roster.map(p => p.name.toLowerCase())),
        ...Object.values(prev).flatMap(c => c.prospects.map(p => p.name.toLowerCase())),
      ]);
      return {
        ...prev,
        [nextDraftYear]: {
          year: nextDraftYear,
          title: `${nextDraftYear} NFL Draft Class`,
          sourceBasis: `${nextDraftYear} Projected College Prospect Class`,
          prospects: generateDraftClass(nextDraftYear, usedNames),
        },
      };
    });
    setAllPicks(generateInitialDraftPicks(updatedAllTeams.map(t => t.id), nextDraftYear));
    setScoutingPoints(60);

    // Determine initial opponent for Week 1
    const week1Match = newSchedule.find(
      g => g.week === 1 && (g.homeTeamId === updatedUserTeam.id || g.awayTeamId === updatedUserTeam.id)
    );
    const initialOpponentId = week1Match
      ? week1Match.homeTeamId === updatedUserTeam.id
        ? week1Match.awayTeamId
        : week1Match.homeTeamId
      : 'bal';

    // Update Gameplan for Week 1 with newly installed playbook, personnel & tempo
    setGameplan({
      teamId: updatedUserTeam.id,
      week: 1,
      opponentTeamId: initialOpponentId,
      offensivePlaybookId: updatedPlaybook,
      defensivePlaybookId: 'def_pb_43',
      weeklyOffensiveFocus: offPb.signaturePlays[0],
      weeklyDefensiveFocus: defPb.signaturePlays[0],
      personnelPackage: updatedPersonnel,
      tempo: updatedTempo,
      activeSubStrategyRuleIds: activeSubRules.slice(0, getMaxActiveSubRules(coach.skills)),
      skillTouches: [],
      maxInstallSlots: getMaxInstallSlots(coach.skills),
      installedPlays: [],
      offensiveStyle: 'Balanced',
      fourthDownAggressiveness: 'Analytics',
      redzoneFocus: 'Star Target ISO',
      defensivePrimaryCoverage: 'Cover 3 Sky',
      defensiveBlitzRate: 'Balanced (30%)',
      stopTheRunPriority: true,
      gameplanReadinessScore: 80,
    });

    // Coach bonus for successful offseason installation
    setCoach(prev => ({
      ...prev,
      xp: prev.xp + 350,
      skillPoints: prev.skillPoints + 1,
      stats: {
        ...prev.stats,
        gamesCoached: prev.stats.gamesCoached,
      },
    }));

    confetti({ particleCount: 150, spread: 90 });
    alert(`OFFSEASON COMPLETED! Welcome to the ${nextSeason} NFL Regular Season!\n\nInstalled Playbook: ${updatedPlaybook.toUpperCase()}\nPersonnel Package: ${updatedPersonnel}\nTempo System: ${updatedTempo}\nActive Sub-Rules: ${activeSubRules.length} rules armed.`);
    setActiveTab('dashboard');
  };

  // Sync authoritative saved career list from IndexedDB on mount
  useEffect(() => {
    listSavedCareers()
      .then((list) => setSavedCareers(list))
      .catch(() => {});
  }, []);

  // Build snapshot of the current active career
  const buildCurrentSnapshot = useCallback((): CareerSnapshot => ({
    allTeams,
    userTeamId,
    currentWeek,
    seasonYear,
    seasonPhase,
    playoffBracket,
    seasonRecap,
    lastBatchSimSummary,
    activeTab,
    scoutingPoints,
    coach,
    prospects,
    draftClasses,
    favoriteProspectIds,
    allPicks,
    freeAgents,
    schedule,
    gameplan,
    completedWeekResults,
    weekHalftimeStates,
    leagueNews,
  }), [
    allTeams,
    userTeamId,
    currentWeek,
    seasonYear,
    seasonPhase,
    playoffBracket,
    seasonRecap,
    lastBatchSimSummary,
    activeTab,
    scoutingPoints,
    coach,
    prospects,
    draftClasses,
    favoriteProspectIds,
    allPicks,
    freeAgents,
    schedule,
    gameplan,
    completedWeekResults,
    weekHalftimeStates,
    leagueNews,
  ]);

  // Persist active career to IndexedDB + refresh metadata list
  const persistActiveCareer = useCallback(
    async (showBanner: boolean = false) => {
      if (!activeCareerId || isHydratingRef.current) return;
      if (showBanner) setSaveStatus('saving');

      const snapshot = buildCurrentSnapshot();
      const meta = buildCareerMetadata(activeCareerId, activeSaveName, activeCreatedAt, snapshot);

      try {
        await saveCareer({
          id: activeCareerId,
          meta,
          state: snapshot,
        });
        setLastSavedAt(meta.savedAt);
        setSavedCareers((prev) =>
          [meta, ...prev.filter((m) => m.id !== meta.id)].sort(
            (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
          )
        );
        if (showBanner) {
          setSaveStatus('saved');
          if (saveFeedbackTimerRef.current) window.clearTimeout(saveFeedbackTimerRef.current);
          saveFeedbackTimerRef.current = window.setTimeout(() => {
            setSaveStatus('idle');
          }, 2200);
        }
      } catch (err) {
        console.error('Failed to save career:', err);
        if (showBanner) setSaveStatus('idle');
      }
    },
    [activeCareerId, activeSaveName, activeCreatedAt, buildCurrentSnapshot]
  );

  // Auto-save whenever active career state changes (debounced 450ms)
  useEffect(() => {
    if (screen !== 'game' || !activeCareerId || isHydratingRef.current) return;
    const timer = window.setTimeout(() => {
      void persistActiveCareer(false);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [screen, activeCareerId, persistActiveCareer]);

  // Flush save if user refreshes or switches away from tab
  useEffect(() => {
    if (screen !== 'game' || !activeCareerId) return;
    const handleFlush = () => {
      void persistActiveCareer(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') handleFlush();
    };
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [screen, activeCareerId, persistActiveCareer]);

  // Manual Save button handler
  const handleManualSave = () => {
    void persistActiveCareer(true);
  };

  // Save & Return to Home Screen
  const handleGoHome = async () => {
    if (activeCareerId) {
      await persistActiveCareer(false);
    }
    const freshList = await listSavedCareers();
    setSavedCareers(freshList);
    setScreen('home');
  };

  // Load any saved career from the Vault
  const handleLoadCareer = async (id: string) => {
    setLoadingCareerId(id);
    try {
      const record = await loadCareer(id);
      if (!record) {
        alert('Could not find saved career data. It may have been removed.');
        const refreshed = await listSavedCareers();
        setSavedCareers(refreshed);
        return;
      }

      isHydratingRef.current = true;
      const snap = record.state;

      const hasAnyFb = snap.allTeams.some(t => t.roster.some(p => p.position === 'FB'));
      const hydratedTeams = snap.allTeams.map(t => {
        const nextRoster = hasAnyFb
          ? t.roster
          : t.roster.map(p =>
              p.position === 'RB' && NFL_FULLBACK_NAMES.has(p.name.toLowerCase())
                ? { ...p, position: 'FB' as const }
                : p
            );
        return {
          ...t,
          roster: nextRoster,
          depthChart: t.depthChart || buildDefaultDepthChart(nextRoster),
        };
      });

      setAllTeams(hydratedTeams);
      setUserTeamId(snap.userTeamId);
      setCurrentWeek(snap.currentWeek);
      setSeasonYear(snap.seasonYear);
      setSeasonPhase(snap.seasonPhase || 'regular');
      setPlayoffBracket(snap.playoffBracket ?? null);
      setSeasonRecap(snap.seasonRecap ?? null);
      setLastBatchSimSummary(snap.lastBatchSimSummary ?? null);
      setActiveTab(snap.activeTab || 'dashboard');
      setScoutingPoints(snap.scoutingPoints ?? 60);
      setCoach(snap.coach);
      setDraftClasses(snap.draftClasses || buildInitialDraftClasses());
      setFavoriteProspectIds(Array.isArray(snap.favoriteProspectIds) ? snap.favoriteProspectIds : []);
      setAllPicks(snap.allPicks || generateInitialDraftPicks(snap.allTeams.map((t) => t.id), (snap.seasonYear || 2026) + 1));
      setFreeAgents(deduplicateFreeAgents(snap.freeAgents || buildMadden27FreeAgents(), hydratedTeams));
      setSchedule(snap.schedule);
      setGameplan(snap.gameplan);
      setCompletedWeekResults(snap.completedWeekResults || {});
      setWeekHalftimeStates(snap.weekHalftimeStates || {});
      setLeagueNews(
        snap.leagueNews && snap.leagueNews.length > 0
          ? snap.leagueNews
          : generateInitialLeagueNews(snap.allTeams, snap.seasonYear || 2026)
      );

      setActiveCareerId(record.id);
      setActiveSaveName(record.meta.saveName);
      setActiveCreatedAt(record.meta.createdAt);
      setLastSavedAt(record.meta.savedAt);
      setLastActiveCareerId(record.id);
      setScreen('game');

      window.setTimeout(() => {
        isHydratingRef.current = false;
      }, 0);
    } catch (err) {
      console.error('Failed to load career:', err);
      alert('Failed to load saved career.');
      isHydratingRef.current = false;
    } finally {
      setLoadingCareerId(null);
    }
  };

  const handleDeleteCareer = async (id: string) => {
    await deleteCareer(id);
    if (activeCareerId === id) {
      setActiveCareerId(null);
    }
    const freshList = await listSavedCareers();
    setSavedCareers(freshList);
  };

  const handleRenameCareer = async (id: string, newName: string) => {
    const updated = await renameCareer(id, newName);
    if (updated && activeCareerId === id) {
      setActiveSaveName(updated.saveName);
    }
    const freshList = await listSavedCareers();
    setSavedCareers(freshList);
  };

  const handleDuplicateCareer = async (id: string) => {
    await duplicateCareer(id);
    const freshList = await listSavedCareers();
    setSavedCareers(freshList);
  };

  const handleExportCareer = async (id: string) => {
    const json = await exportCareerToJson(id);
    if (!json) return;
    const meta = savedCareers.find((m) => m.id === id);
    const slug = (meta?.saveName || 'career')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gridiron-strategist-${slug}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportCareerFile = async (file: File) => {
    const text = await file.text();
    const imported = await importCareerFromJson(text);
    const freshList = await listSavedCareers();
    setSavedCareers(freshList);
    await handleLoadCareer(imported.id);
  };

  // New Career setup from 4-step onboarding flow
  const handleStartCareer = async (
    name: string,
    teamId: string,
    arch: CoachArchetype,
    difficulty: GameDifficulty,
    initialScheme: InitialSchemeChoice
  ) => {
    // Deep-clone rosters so every saved career is 100% isolated
    const freshTeams: Team[] = JSON.parse(JSON.stringify(INITIAL_TEAMS));
    const freshSchedule = generateLeagueSchedule(freshTeams);
    const freshDraftClasses = buildInitialDraftClasses();
    const freshProspects = freshDraftClasses[2027].prospects;
    const freshPicks = generateInitialDraftPicks(freshTeams.map((t) => t.id), 2027);
    const freshFreeAgents = buildMadden27FreeAgents();

    const initialSkills: Record<string, boolean> = {
      scout_t1: true,
      prep_t1: true,
      tact_t1: true,
      lead_t1: true,
    };

    if (arch === 'Film Study Savant') initialSkills['scout_t2'] = true;
    if (arch === 'Offensive Architect') initialSkills['prep_t2'] = true;
    if (arch === 'Defensive Mastermind') initialSkills['tact_t2'] = true;
    if (arch === 'Player Developer') initialSkills['lead_t2'] = true;

    const newCoach: CoachProfile = {
      id: `coach_${Date.now()}`,
      name,
      archetype: arch,
      difficulty,
      level: 1,
      xp: 0,
      xpToNextLevel: 1200,
      skillPoints: 0,
      skillRating: 72,
      skills: initialSkills,
      stats: {
        gamesCoached: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        playoffWins: 0,
        championships: 0,
        coachOfYearAwards: 0,
        gameplanMasteryBadges: 0,
      },
    };

    const week1Match = freshSchedule.find(
      (g) => g.week === 1 && (g.homeTeamId === teamId || g.awayTeamId === teamId)
    );
    const week1OppId = week1Match
      ? week1Match.homeTeamId === teamId
        ? week1Match.awayTeamId
        : week1Match.homeTeamId
      : freshTeams.find((t) => t.id !== teamId)?.id || 'bal';

    const installedOffPb =
      MADDEN_OFFENSIVE_PLAYBOOKS.find((p) => p.id === initialScheme.offensivePlaybookId) ||
      MADDEN_OFFENSIVE_PLAYBOOKS[0];
    const installedDefPb =
      MADDEN_DEFENSIVE_PLAYBOOKS.find((p) => p.id === initialScheme.defensivePlaybookId) ||
      MADDEN_DEFENSIVE_PLAYBOOKS[0];

    const newGameplan: Gameplan = {
      teamId,
      week: 1,
      opponentTeamId: week1OppId,
      offensivePlaybookId: initialScheme.offensivePlaybookId,
      defensivePlaybookId: initialScheme.defensivePlaybookId,
      weeklyOffensiveFocus: installedOffPb.signaturePlays[0],
      weeklyDefensiveFocus: installedDefPb.signaturePlays[0],
      personnelPackage: initialScheme.personnelPackage,
      formationAlignment: initialScheme.formationAlignment,
      tempo: initialScheme.tempo,
      subRotation: initialScheme.subRotation || { ...DEFAULT_SUB_ROTATION },
      activeSubStrategyRuleIds: ['sub_nascar_pass_rush'],
      skillTouches: [],
      maxInstallSlots: arch === 'Offensive Architect' ? 2 : 1,
      installedPlays: [],
      offensiveStyle: initialScheme.offensiveStyle,
      fourthDownAggressiveness: 'Analytics',
      redzoneFocus: 'Star Target ISO',
      defensivePrimaryCoverage: initialScheme.defensivePrimaryCoverage,
      defensiveBlitzRate: initialScheme.defensiveBlitzRate,
      stopTheRunPriority: initialScheme.stopTheRunPriority,
      gameplanReadinessScore: 75,
    };

    const newCareerId = createCareerId();
    const createdAt = new Date().toISOString();
    const selectedTeam = freshTeams.find((t) => t.id === teamId) || freshTeams[0];
    const defaultSaveName = `${name} — ${selectedTeam.name}`;

    const initialNews = generateInitialLeagueNews(freshTeams, 2026);

    const initialSnapshot: CareerSnapshot = {
      allTeams: freshTeams,
      userTeamId: teamId,
      currentWeek: 1,
      seasonYear: 2026,
      seasonPhase: 'regular',
      playoffBracket: null,
      seasonRecap: null,
      lastBatchSimSummary: null,
      activeTab: 'dashboard',
      scoutingPoints: 60,
      coach: newCoach,
      prospects: freshProspects,
      draftClasses: freshDraftClasses,
      favoriteProspectIds: [],
      allPicks: freshPicks,
      freeAgents: freshFreeAgents,
      schedule: freshSchedule,
      gameplan: newGameplan,
      completedWeekResults: {},
      weekHalftimeStates: {},
      leagueNews: initialNews,
    };

    const meta = buildCareerMetadata(newCareerId, defaultSaveName, createdAt, initialSnapshot);

    isHydratingRef.current = true;
    setAllTeams(freshTeams);
    setSchedule(freshSchedule);
    setUserTeamId(teamId);
    setCurrentWeek(1);
    setSeasonYear(2026);
    setSeasonPhase('regular');
    setPlayoffBracket(null);
    setSeasonRecap(null);
    setLastBatchSimSummary(null);
    setCompletedWeekResults({});
    setWeekHalftimeStates({});
    setLeagueNews(initialNews);
    setDraftClasses(freshDraftClasses);
    setFavoriteProspectIds([]);
    setOffseasonInitialStage('resign');
    setAllPicks(freshPicks);
    setFreeAgents(freshFreeAgents);
    setScoutingPoints(60);
    setCoach(newCoach);
    setGameplan(newGameplan);
    setActiveCareerId(newCareerId);
    setActiveSaveName(defaultSaveName);
    setActiveCreatedAt(createdAt);
    setLastSavedAt(meta.savedAt);
    setActiveTab('dashboard');
    setScreen('game');

    // Immediately write the new career slot to IndexedDB so even an instant refresh preserves it!
    try {
      await saveCareer({
        id: newCareerId,
        meta,
        state: initialSnapshot,
      });
      const freshList = await listSavedCareers();
      setSavedCareers(freshList);
    } catch (err) {
      console.error('Initial career save failed:', err);
    } finally {
      window.setTimeout(() => {
        isHydratingRef.current = false;
      }, 0);
    }
  };

  if (screen === 'home') {
    return (
      <HomeScreenView
        savedCareers={savedCareers}
        teams={INITIAL_TEAMS}
        loadingCareerId={loadingCareerId}
        activeCareerId={activeCareerId}
        onLoadCareer={handleLoadCareer}
        onStartNewCareer={() => setScreen('onboarding')}
        onDeleteCareer={handleDeleteCareer}
        onRenameCareer={handleRenameCareer}
        onDuplicateCareer={handleDuplicateCareer}
        onExportCareer={handleExportCareer}
        onImportCareerFile={handleImportCareerFile}
        onReturnToActiveCareer={activeCareerId ? () => setScreen('game') : undefined}
      />
    );
  }

  if (screen === 'onboarding') {
    return (
      <CareerOnboardingView
        teams={INITIAL_TEAMS}
        onCompleteOnboarding={handleStartCareer}
        onCancel={() => setScreen('home')}
        showCancel={true}
      />
    );
  }

  return (
    <div
      className="min-h-screen text-[#14171A] flex flex-col font-sans selection:bg-[#1D4ED8] selection:text-white xl:pl-9 relative"
      style={
        {
          '--team-primary': userTeam.colors.primary,
          '--team-accent': userTeam.colors.accent || '#1D4ED8',
        } as React.CSSProperties
      }
    >
      <YardLineRail />

      {/* Top Header */}
      <Header
        coach={coach}
        userTeam={userTeam}
        currentWeek={currentWeek}
        seasonYear={seasonYear}
        opponentTeam={opponentTeam}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        onOpenSkillTree={() => setActiveTab('coachTree')}
        onSaveCareer={handleManualSave}
        onGoHome={() => {
          void handleGoHome();
        }}
      />

      {/* Main Navigation Bar */}
      <Navigation
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        unlockedScoutingTier={scoutingReport.scoutingTierUnlocked}
        availableSkillPoints={coach.skillPoints}
        pendingPlayerUpgrades={userTeam.roster.reduce((sum, p) => sum + (p.upgradePoints ?? 0), 0)}
        isGameplanReady={gameplan.gameplanReadinessScore >= 70}
        seasonPhase={seasonPhase}
        unclaimedSeasonDev={!!seasonRecap && !seasonRecap.developmentClaimed}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 relative z-10">
        
        {activeTab === 'dashboard' && (
          <DashboardView
            userTeam={userTeam}
            opponentTeam={opponentTeam}
            currentWeek={currentWeek}
            seasonYear={seasonYear}
            seasonPhase={seasonPhase}
            coach={coach}
            gameplan={gameplan}
            scoutingReport={scoutingReport}
            lastBatchSimSummary={lastBatchSimSummary}
            onDismissBatchSummary={() => setLastBatchSimSummary(null)}
            onSimulateMultiWeek={handleSimulateMultiWeek}
            onNavigate={handleSelectTab}
          />
        )}

        {activeTab === 'scouting' && (
          <ScoutingView
            report={scoutingReport}
            opponent={opponentTeam}
            userTeam={userTeam}
            coach={coach}
            onNavigateToGameplan={(suggestedInstallId) => {
              if (suggestedInstallId) {
                // Pre-install suggested counter
                const play = gameplan.installedPlays.find(p => p.id === suggestedInstallId);
                if (!play) {
                  // will be handled in gameplan view
                }
              }
              setActiveTab('gameplan');
            }}
            onOpenSkillTree={() => setActiveTab('coachTree')}
          />
        )}

        {activeTab === 'gameplan' && (
          <GameplanView
            gameplan={gameplan}
            userTeam={userTeam}
            opponentTeam={opponentTeam}
            coach={coach}
            scoutingReport={scoutingReport}
            onUpdateGameplan={setGameplan}
            onProceedToGameDay={() => setActiveTab('gameday')}
            onOpenFilmRoom={() => setActiveTab('scouting')}
            onOpenSkillTree={() => setActiveTab('coachTree')}
          />
        )}

        {activeTab === 'gameday' && (
          <GameDayView
            userTeam={userTeam}
            opponentTeam={opponentTeam}
            gameplan={gameplan}
            coach={coach}
            currentWeek={currentWeek}
            completedResult={completedWeekResults[currentWeekKey] || null}
            savedHalftimeState={weekHalftimeStates[currentWeekKey] || null}
            onSaveHalftimeState={(hs) =>
              setWeekHalftimeStates(prev => ({ ...prev, [currentWeekKey]: hs }))
            }
            onGameCompleted={handleGameCompleted}
            onAdvanceWeek={handleAdvanceWeek}
            onOpenSkillTree={() => setActiveTab('coachTree')}
            onOpenRoster={() => setActiveTab('roster')}
          />
        )}

        {activeTab === 'roster' && (
          <RosterView
            team={userTeam}
            freeAgents={deduplicateFreeAgents(freeAgents, allTeams)}
            gameplan={gameplan}
            coach={coach}
            currentWeek={currentWeek}
            onUpdateRoster={(updatedRoster) => {
              setAllTeams(prev =>
                prev.map(t => (t.id === userTeam.id ? { ...t, roster: updatedRoster } : t))
              );
            }}
            onUpdateTeam={(updatedTeam) => {
              setAllTeams(prev =>
                prev.map(t => (t.id === updatedTeam.id ? updatedTeam : t))
              );
            }}
            onUpdateCap={(salaryChange) => {
              setAllTeams(prev =>
                prev.map(t => {
                  if (t.id === userTeam.id) {
                    const newPayroll = Math.max(0, Math.round((t.capInfo.totalPayroll + salaryChange) * 10) / 10);
                    const newAvail = Math.max(0, Math.round((t.capInfo.salaryCap - newPayroll) * 10) / 10);
                    return {
                      ...t,
                      capInfo: {
                        ...t.capInfo,
                        totalPayroll: newPayroll,
                        availableCap: newAvail,
                      },
                    };
                  }
                  return t;
                })
              );
            }}
            onSignFreeAgent={(fa) => {
              if (userTeam.capInfo.availableCap < fa.contract.salaryPerYear) return;
              setFreeAgents(prev => prev.filter(p => p.id !== fa.id));
              setAllTeams(prev =>
                prev.map(t => {
                  if (t.id !== userTeam.id) return t;
                  const samePosCount = t.roster.filter(p => p.position === fa.position).length;
                  const signedPlayer: Player = {
                    ...fa,
                    depthChartOrder: samePosCount + 1,
                    contract: {
                      ...fa.contract,
                      yearsRemaining: 1,
                      totalValue: fa.contract.salaryPerYear,
                      guaranteed: Math.round(fa.contract.salaryPerYear * 0.6 * 10) / 10,
                    },
                  };
                  const newRoster = [...t.roster, signedPlayer];
                  const newPayroll = Math.round(newRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0) * 10) / 10;
                  return {
                    ...t,
                    roster: newRoster,
                    capInfo: {
                      ...t.capInfo,
                      totalPayroll: newPayroll,
                      availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - newPayroll) * 10) / 10),
                    },
                  };
                })
              );
              pushLeagueNews([
                createNewsItem({
                  week: currentWeek,
                  seasonYear,
                  category: 'transaction',
                  badge: 'FA SIGNING',
                  headline: `${userTeam.name} Sign Free Agent ${fa.position} ${fa.name}`,
                  summary: `${userTeam.name} added ${fa.position} ${fa.name} (${fa.overall} OVR, Age ${fa.age}) on a 1-year, $${fa.contract.salaryPerYear.toFixed(1)}M contract.`,
                  teamIds: [userTeam.id],
                  playerName: fa.name,
                }),
              ]);
            }}
            onReleaseToFreeAgents={(released) => {
              setFreeAgents(prev => {
                if (prev.some(p => p.id === released.id)) return prev;
                return [{ ...released, depthChartOrder: 1 }, ...prev].sort((a, b) => b.overall - a.overall);
              });
              setAllTeams(prev =>
                prev.map(t => {
                  if (t.id !== userTeam.id) return t;
                  const remaining = t.roster.filter(p => p.id !== released.id);
                  const samePos = remaining
                    .filter(p => p.position === released.position)
                    .sort((a, b) => a.depthChartOrder - b.depthChartOrder);
                  const orderMap = new Map<string, number>();
                  samePos.forEach((p, idx) => orderMap.set(p.id, idx + 1));
                  const normalizedRoster = remaining.map(p =>
                    p.position === released.position ? { ...p, depthChartOrder: orderMap.get(p.id) ?? p.depthChartOrder } : p
                  );
                  const newPayroll = Math.round(normalizedRoster.reduce((sum, p) => sum + p.contract.salaryPerYear, 0) * 10) / 10;
                  return {
                    ...t,
                    roster: normalizedRoster,
                    capInfo: {
                      ...t.capInfo,
                      totalPayroll: newPayroll,
                      availableCap: Math.max(0, Math.round((t.capInfo.salaryCap - newPayroll) * 10) / 10),
                    },
                  };
                })
              );
              pushLeagueNews([
                createNewsItem({
                  week: currentWeek,
                  seasonYear,
                  category: 'transaction',
                  badge: 'ROSTER CUT',
                  headline: `${userTeam.name} Release ${released.position} ${released.name}`,
                  summary: `${userTeam.name} parted ways with ${released.position} ${released.name} (${released.overall} OVR), clearing $${released.contract.salaryPerYear.toFixed(1)}M in cap space.`,
                  teamIds: [userTeam.id],
                  playerName: released.name,
                }),
              ]);
            }}
          />
        )}

        {activeTab === 'trade' && (
          <TradeView
            userTeam={userTeam}
            allTeams={allTeams}
            allPicks={allPicks}
            coach={coach}
            onExecuteTrade={handleExecuteTrade}
          />
        )}

        {activeTab === 'draft' && (
          <DraftView
            draftClasses={draftClasses}
            activeDraftYear={activeDraftYear}
            scoutingPoints={scoutingPoints}
            coach={coach}
            seasonPhase={seasonPhase}
            currentWeek={currentWeek}
            favoriteProspectIds={favoriteProspectIds}
            onToggleFavoriteProspect={handleToggleFavoriteProspect}
            onScoutProspect={handleScoutProspect}
            onUpdateProspect={handleUpdateProspect}
            onEnterLiveDraft={() => {
              setOffseasonInitialStage('draft');
              setActiveTab('offseason');
            }}
          />
        )}

        {activeTab === 'standings' && (
          <LeagueHubView
            teams={allTeams}
            userTeamId={userTeam.id}
            schedule={schedule}
            currentWeek={currentWeek}
            seasonYear={seasonYear}
            leagueNews={leagueNews}
          />
        )}

        {activeTab === 'coachTree' && (
          <CoachTreeView
            coach={coach}
            onUpgradeSkill={handleUpgradeSkill}
          />
        )}

        {activeTab === 'recap' && (
          <SeasonRecapView
            seasonPhase={seasonPhase}
            seasonYear={seasonYear}
            allTeams={allTeams}
            userTeam={userTeam}
            playoffBracket={playoffBracket}
            seasonRecap={seasonRecap}
            onSimPlayoffRound={handleSimPlayoffRound}
            onSimAllPlayoffs={handleSimAllPlayoffs}
            onClaimDevelopment={handleClaimSeasonDevelopment}
            onProceedToOffseason={handleProceedToOffseason}
            onOpenRoster={() => setActiveTab('roster')}
            onOpenGameplan={() => setActiveTab('gameplan')}
          />
        )}

        {activeTab === 'offseason' && (
          <OffseasonHubView
            userTeam={userTeam}
            allTeams={allTeams}
            coach={coach}
            allPicks={allPicks}
            draftProspects={prospects}
            existingFreeAgents={deduplicateFreeAgents(freeAgents, allTeams)}
            currentSeasonYear={seasonYear}
            activeDraftYear={activeDraftYear}
            seasonPhase={seasonPhase}
            currentWeek={currentWeek}
            initialStage={offseasonInitialStage}
            favoriteProspectIds={favoriteProspectIds}
            onToggleFavoriteProspect={handleToggleFavoriteProspect}
            championTeamId={playoffBracket?.championTeamId}
            runnerUpTeamId={playoffBracket?.runnerUpTeamId}
            onUpdateUserTeam={(updatedTeam) => {
              setAllTeams(prev => prev.map(t => t.id === updatedTeam.id ? updatedTeam : t));
            }}
            onCommitFreeAgencyResults={handleCommitFreeAgencyResults}
            onCommitDraftResults={handleCommitLiveDraftResults}
            onReturnToHub={() => setActiveTab('dashboard')}
            onOpenDraftBoard={() => setActiveTab('draft')}
            onCompleteOffseason={handleCompleteOffseason}
          />
        )}

      </main>

    </div>
  );
};
export default App;

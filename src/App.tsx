import React, { useState, useEffect } from 'react';
import { CoachProfile, CoachArchetype, GameDifficulty } from './types/coach';
import { Team, TeamRecord } from './types/team';
import { Gameplan, ScoutingReport } from './types/gameplan';
import { DraftProspect, DraftPick } from './types/draft';
import { ScheduledGame } from './types/game';
import { Player } from './types/player';
import { TeamCoachingStaff } from './types/staff';
import { MADDEN_OFFENSIVE_PLAYBOOKS, MADDEN_DEFENSIVE_PLAYBOOKS, DEFAULT_SUB_STRATEGY_RULES, getMaxActiveSubRules } from './data/maddenPlaybooks';
import { INITIAL_TEAMS, buildMadden27FreeAgents } from './data/teamsData';
import { generateDraftClass, generateInitialDraftPicks } from './engine/draftEngine';
import { generateLeagueSchedule, simulateLeagueWeek } from './engine/seasonEngine';
import { generateScoutingReport } from './engine/scoutingEngine';
import { SimResult, HalftimeState } from './engine/simulationEngine';
import { deriveDevTrait, calculateXpToNextUpgrade } from './engine/progressionEngine';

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
import { StandingsView } from './components/StandingsView';
import { CoachTreeView } from './components/CoachTreeView';
import { CareerOnboardingView, InitialSchemeChoice } from './components/CareerOnboardingView';
import { OffseasonHubView } from './components/OffseasonHubView';
import { YardLineRail } from './components/PlayDiagramSvg';
import { DEFAULT_SUB_ROTATION, PersonnelPackage, TempoStrategy } from './types/strategy';
import confetti from 'canvas-confetti';

export const App: React.FC = () => {
  const [careerStarted, setCareerStarted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gs_career_started') === 'true';
    } catch {
      return false;
    }
  });
  const [allTeams, setAllTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [userTeamId, setUserTeamId] = useState<string>(() => {
    try {
      return localStorage.getItem('gs_team_id') || 'kc';
    } catch {
      return 'kc';
    }
  });
  const [currentWeek, setCurrentWeek] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [scoutingPoints, setScoutingPoints] = useState<number>(60);

  // Coach Profile
  const [coach, setCoach] = useState<CoachProfile>(() => {
    let savedDifficulty: GameDifficulty = 'Medium';
    try {
      const raw = localStorage.getItem('gs_difficulty');
      if (raw === 'Easy' || raw === 'Medium' || raw === 'Hard') {
        savedDifficulty = raw;
      }
    } catch {
      // ignore storage errors
    }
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

  // Draft class, picks & in-season free agency pool
  const [prospects, setProspects] = useState<DraftProspect[]>(() => generateDraftClass());
  const [allPicks, setAllPicks] = useState<DraftPick[]>(() => generateInitialDraftPicks(INITIAL_TEAMS.map(t => t.id)));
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

  const [seasonYear, setSeasonYear] = useState<number>(2026);

  // Lock completed weekly games & in-progress 1st-half sessions by "season_week" so a week can NEVER be replayed or re-rolled
  const [completedWeekResults, setCompletedWeekResults] = useState<Record<string, SimResult>>({});
  const [weekHalftimeStates, setWeekHalftimeStates] = useState<Record<string, HalftimeState>>({});
  const currentWeekKey = `${seasonYear}_W${currentWeek}`;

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

  // Advance week handler
  const handleAdvanceWeek = () => {
    // Simulate rest of the league for this week
    const currentMatchupId = currentMatchup?.id;
    const { updatedGames, updatedTeams } = simulateLeagueWeek(currentWeek, schedule, allTeams, currentMatchupId);

    setSchedule(updatedGames);
    setAllTeams(updatedTeams);

    const nextWeek = currentWeek + 1;
    setCurrentWeek(nextWeek);
    setScoutingPoints(prev => prev + 45); // Weekly scouting budget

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
      maxInstallSlots: coach.skills['prep_t2'] ? 2 : 1,
      installedPlays: [],
      gameplanReadinessScore: 70,
    }));

    setActiveTab('dashboard');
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
  };

  // Prospect scouting point spending
  const handleScoutProspect = (prospectId: string, cost: number) => {
    setScoutingPoints(prev => Math.max(0, prev - cost));
    setProspects(prev =>
      prev.map(p => {
        if (p.id === prospectId) {
          return { ...p, scoutedTier: p.scoutedTier + 1 };
        }
        return p;
      })
    );
  };

  // Draft player
  const handleDraftPlayer = (prospect: DraftProspect) => {
    alert(`Congratulations! You have drafted ${prospect.name} (${prospect.position}, ${prospect.overall} OVR)! Signed to a 4-year rookie contract.`);
    setProspects(prev => prev.filter(p => p.id !== prospect.id));
    
    // Add to user roster
    const heightMatch = prospect.height?.match(/(\d+)'(\d+)/);
    const heightInches = heightMatch ? parseInt(heightMatch[1], 10) * 12 + parseInt(heightMatch[2], 10) : 73;
    const newPlayer = {
      id: prospect.id,
      name: prospect.name,
      position: prospect.position,
      age: prospect.age,
      heightInches,
      weightLbs: prospect.weight || 215,
      overall: prospect.overall,
      potential: prospect.potential,
      depthChartOrder: 2,
      morale: 95,
      stamina: 92,
      injuryStatus: 'Healthy' as const,
      schemeFit: 'Scheme Fit' as const,
      college: prospect.college,
      contract: {
        salaryPerYear: 3.5,
        yearsRemaining: 4,
        guaranteed: 8.0,
        totalValue: 14.0,
      },
      attributes: prospect.attributes,
      stats: {
        gamesPlayed: 0,
        passYards: 0,
        passTDs: 0,
        interceptionsThrown: 0,
        rushAttempts: 0,
        rushYards: 0,
        rushTDs: 0,
        receptions: 0,
        targets: 0,
        recYards: 0,
        recTDs: 0,
        tackles: 0,
        sacks: 0,
        interceptions: 0,
        forcedFumbles: 0,
        fgMade: 0,
        fgAtt: 0,
      },
      devTrait: deriveDevTrait(prospect.overall, prospect.potential, prospect.age),
      xp: 0,
      xpToNextUpgrade: calculateXpToNextUpgrade(prospect.age, prospect.overall, prospect.potential),
      upgradePoints: 0,
      recentGains: [],
    };

    setAllTeams(prev =>
      prev.map(t => {
        if (t.id === userTeam.id) {
          return {
            ...t,
            roster: [...t.roster, newPlayer],
          };
        }
        return t;
      })
    );
  };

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
    // 1. Advance age and apply progression/regression across league
    const progressPlayer = (p: Player): Player => {
      const newAge = p.age + 1;
      let newOvr = p.overall;

      // Young talent growth
      if (newAge <= 25 && p.overall < p.potential) {
        const growth = Math.min(3, Math.max(1, Math.floor((p.potential - p.overall) / 3)));
        newOvr = Math.min(99, p.overall + growth);
      } else if (newAge >= 32) {
        // Veteran decline
        const decline = newAge >= 35 ? 2 : 1;
        newOvr = Math.max(60, p.overall - decline);
      }

      const yearsRemaining = Math.max(0, p.contract.yearsRemaining - 1);

      return {
        ...p,
        age: newAge,
        overall: newOvr,
        contract: {
          ...p.contract,
          yearsRemaining,
        },
        stats: {
          gamesPlayed: 0,
          passYards: 0,
          passTDs: 0,
          interceptionsThrown: 0,
          rushAttempts: 0,
          rushYards: 0,
          rushTDs: 0,
          receptions: 0,
          targets: 0,
          recYards: 0,
          recTDs: 0,
          tackles: 0,
          sacks: 0,
          interceptions: 0,
          forcedFumbles: 0,
          fgMade: 0,
          fgAtt: 0,
        },
      };
    };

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

    const finalUserRoster = updatedRoster.map(progressPlayer);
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
      const progressedRoster = t.roster.map(progressPlayer);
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

    // Reset draft pool and scouting points for next year
    setProspects(generateDraftClass());
    setAllPicks(generateInitialDraftPicks(updatedAllTeams.map(t => t.id)));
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
      maxInstallSlots: coach.skills['prep_t2'] ? 2 : 1,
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

  // New Career setup from 4-step onboarding flow
  const handleStartCareer = (
    name: string,
    teamId: string,
    arch: CoachArchetype,
    difficulty: GameDifficulty,
    initialScheme: InitialSchemeChoice
  ) => {
    const freshTeams = INITIAL_TEAMS;
    const freshSchedule = generateLeagueSchedule(freshTeams);
    setAllTeams(freshTeams);
    setSchedule(freshSchedule);
    setUserTeamId(teamId);
    setCurrentWeek(1);
    setSeasonYear(2026);
    setCompletedWeekResults({});
    setWeekHalftimeStates({});
    setProspects(generateDraftClass());
    setAllPicks(generateInitialDraftPicks(freshTeams.map(t => t.id)));
    setFreeAgents(buildMadden27FreeAgents());
    setScoutingPoints(60);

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

    setCoach({
      id: 'coach_new',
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
    });

    const week1Match = freshSchedule.find(
      g => g.week === 1 && (g.homeTeamId === teamId || g.awayTeamId === teamId)
    );
    const week1OppId = week1Match
      ? week1Match.homeTeamId === teamId
        ? week1Match.awayTeamId
        : week1Match.homeTeamId
      : freshTeams.find(t => t.id !== teamId)?.id || 'bal';

    const installedOffPb =
      MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === initialScheme.offensivePlaybookId) ||
      MADDEN_OFFENSIVE_PLAYBOOKS[0];
    const installedDefPb =
      MADDEN_DEFENSIVE_PLAYBOOKS.find(p => p.id === initialScheme.defensivePlaybookId) ||
      MADDEN_DEFENSIVE_PLAYBOOKS[0];

    setGameplan({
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
    });

    try {
      localStorage.setItem('gs_career_started', 'true');
      localStorage.setItem('gs_team_id', teamId);
      localStorage.setItem('gs_difficulty', difficulty);
    } catch {
      // ignore storage errors
    }

    setCareerStarted(true);
    setShowOnboarding(false);
    setActiveTab('dashboard');
  };

  if (!careerStarted || showOnboarding) {
    return (
      <CareerOnboardingView
        teams={INITIAL_TEAMS}
        onCompleteOnboarding={handleStartCareer}
        onCancel={careerStarted ? () => setShowOnboarding(false) : undefined}
        showCancel={careerStarted}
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
        onOpenSkillTree={() => setActiveTab('coachTree')}
        onNewCareer={() => setShowOnboarding(true)}
      />

      {/* Main Navigation Bar */}
      <Navigation
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        unlockedScoutingTier={scoutingReport.scoutingTierUnlocked}
        availableSkillPoints={coach.skillPoints}
        pendingPlayerUpgrades={userTeam.roster.reduce((sum, p) => sum + (p.upgradePoints ?? 0), 0)}
        isGameplanReady={gameplan.gameplanReadinessScore >= 70}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 relative z-10">
        
        {activeTab === 'dashboard' && (
          <DashboardView
            userTeam={userTeam}
            opponentTeam={opponentTeam}
            currentWeek={currentWeek}
            coach={coach}
            gameplan={gameplan}
            scoutingReport={scoutingReport}
            onNavigate={setActiveTab}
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
            freeAgents={freeAgents}
            gameplan={gameplan}
            coach={coach}
            currentWeek={currentWeek}
            onUpdateRoster={(updatedRoster) => {
              setAllTeams(prev =>
                prev.map(t => (t.id === userTeam.id ? { ...t, roster: updatedRoster } : t))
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
            prospects={prospects}
            scoutingPoints={scoutingPoints}
            coach={coach}
            onScoutProspect={handleScoutProspect}
            onDraftPlayer={handleDraftPlayer}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsView
            teams={allTeams}
            schedule={schedule}
            currentWeek={currentWeek}
          />
        )}

        {activeTab === 'coachTree' && (
          <CoachTreeView
            coach={coach}
            onUpgradeSkill={handleUpgradeSkill}
          />
        )}

        {activeTab === 'offseason' && (
          <OffseasonHubView
            userTeam={userTeam}
            allTeams={allTeams}
            coach={coach}
            allPicks={allPicks}
            draftProspects={prospects}
            currentSeasonYear={seasonYear}
            onUpdateUserTeam={(updatedTeam) => {
              setAllTeams(prev => prev.map(t => t.id === updatedTeam.id ? updatedTeam : t));
            }}
            onCompleteOffseason={handleCompleteOffseason}
          />
        )}

      </main>

    </div>
  );
};
export default App;

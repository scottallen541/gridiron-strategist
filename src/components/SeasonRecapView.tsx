import React, { useMemo, useState } from 'react';
import { Team, formatRecord } from '../types/team';
import {
  PlayoffBracket,
  PlayoffMatchup,
  PlayoffRoundName,
  SeasonPhase,
  SeasonRecapData,
} from '../engine/seasonRecapEngine';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import {
  Trophy,
  Award,
  Sparkles,
  BarChart3,
  Star,
  ArrowRight,
  FastForward,
  Play,
  CheckCircle2,
  ClipboardList,
  Users,
  Shield,
} from 'lucide-react';

interface SeasonRecapViewProps {
  seasonPhase: SeasonPhase;
  seasonYear: number;
  allTeams: Team[];
  userTeam: Team;
  playoffBracket: PlayoffBracket | null;
  seasonRecap: SeasonRecapData | null;
  onSimPlayoffRound: () => void;
  onSimAllPlayoffs: () => void;
  onClaimDevelopment: () => void;
  onProceedToOffseason: () => void;
  onOpenRoster: () => void;
  onOpenGameplan: () => void;
}

type RecapTab = 'overview' | 'development' | 'probowl' | 'leaders' | 'bracket';

const DEV_TRAIT_BADGE: Record<string, string> = {
  Normal: 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]',
  Star: 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]',
  Superstar: 'bg-[#B45309]/12 text-[#B45309] border-[#B45309]',
  'X-Factor': 'bg-[#C81E35]/12 text-[#C81E35] border-[#C81E35]',
};

const TIER_LABEL: Record<string, { text: string; cls: string }> = {
  award: { text: 'MAJOR AWARD', cls: 'bg-[#B45309] text-[#FAFBF9] border-[#B45309]' },
  pro_bowl: { text: 'PRO BOWL', cls: 'bg-[#1D4ED8] text-[#FAFBF9] border-[#1D4ED8]' },
  breakout: { text: 'STAT BREAKOUT', cls: 'bg-[#15803D] text-[#FAFBF9] border-[#15803D]' },
  emerging: { text: 'YOUNG CORE', cls: 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]' },
};

const ORDINAL = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

export const SeasonRecapView: React.FC<SeasonRecapViewProps> = ({
  seasonPhase,
  seasonYear,
  allTeams,
  userTeam,
  playoffBracket,
  seasonRecap,
  onSimPlayoffRound,
  onSimAllPlayoffs,
  onClaimDevelopment,
  onProceedToOffseason,
  onOpenRoster,
  onOpenGameplan,
}) => {
  const [activeTab, setActiveTab] = useState<RecapTab>('overview');
  const [proBowlFilter, setProBowlFilter] = useState<'user' | 'AFC' | 'NFC' | 'ALL'>('user');

  const teamsById = useMemo(() => new Map(allTeams.map(t => [t.id, t])), [allTeams]);

  const activeBracket = seasonRecap?.playoffBracket || playoffBracket;

  const renderMatchupCard = (m: PlayoffMatchup) => {
    const home = teamsById.get(m.homeTeamId);
    const away = teamsById.get(m.awayTeamId);
    if (!home || !away) return null;
    const involvesUser = home.id === userTeam.id || away.id === userTeam.id;

    return (
      <div
        key={m.id}
        className={`draft-subpanel p-3 space-y-2 ${
          involvesUser ? 'border-l-4 border-l-[#1D4ED8] bg-[#1D4ED8]/5' : ''
        }`}
      >
        <div className="flex items-center justify-between font-tech text-[9px] font-bold uppercase text-[#4E565E]">
          <span>{m.conference === 'NFL' ? 'SUPER BOWL' : `${m.conference} · ${m.round}`}</span>
          <span
            className={`px-1.5 py-0.5 rounded-[2px] border ${
              m.isCompleted
                ? 'bg-[#E7EBE4] text-[#4E565E] border-[#C8D0C5]'
                : 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]'
            }`}
          >
            {m.isCompleted ? (m.wentToOt ? 'FINAL (OT)' : 'FINAL') : 'SCHEDULED'}
          </span>
        </div>

        {/* Away */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-tech text-[10px] font-bold text-[#737D87] w-4">#{m.awaySeed}</span>
            <TeamLogo team={away} size="xs" />
            <span
              className={`font-heading uppercase truncate ${
                m.winnerId === away.id ? 'font-bold text-[#14171A]' : 'font-semibold text-[#4E565E]'
              }`}
            >
              {away.name}
            </span>
          </div>
          {m.isCompleted && (
            <span
              className={`font-tech font-bold text-sm ${
                m.winnerId === away.id ? 'text-[#15803D]' : 'text-[#737D87]'
              }`}
            >
              {m.awayScore}
            </span>
          )}
        </div>

        {/* Home */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-tech text-[10px] font-bold text-[#737D87] w-4">#{m.homeSeed}</span>
            <TeamLogo team={home} size="xs" />
            <span
              className={`font-heading uppercase truncate ${
                m.winnerId === home.id ? 'font-bold text-[#14171A]' : 'font-semibold text-[#4E565E]'
              }`}
            >
              {home.name}
            </span>
          </div>
          {m.isCompleted && (
            <span
              className={`font-tech font-bold text-sm ${
                m.winnerId === home.id ? 'text-[#15803D]' : 'text-[#737D87]'
              }`}
            >
              {m.homeScore}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderBracketBoard = (bracket: PlayoffBracket) => {
    const rounds: PlayoffRoundName[] = ['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl'];
    return (
      <div className="space-y-5">
        {/* Seeds Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['AFC', 'NFC'] as const).map(conf => {
            const seeds = conf === 'AFC' ? bracket.afcSeeds : bracket.nfcSeeds;
            return (
              <div key={conf} className="draft-panel overflow-hidden">
                <div className="draft-band px-4 py-2 flex items-center justify-between">
                  <span
                    className={`font-heading text-xs font-bold uppercase ${
                      conf === 'AFC' ? 'text-[#C81E35]' : 'text-[#1D4ED8]'
                    }`}
                  >
                    {conf} Playoff Field (Seeds #1–#7)
                  </span>
                  <span className="font-tech text-[10px] text-[#4E565E]">#1 SEED = WC BYE</span>
                </div>
                <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {seeds.map((tid, idx) => {
                    const t = teamsById.get(tid);
                    if (!t) return null;
                    const isUser = tid === userTeam.id;
                    return (
                      <div
                        key={tid}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-[2px] border text-xs ${
                          isUser
                            ? 'bg-[#1D4ED8]/10 border-[#1D4ED8]'
                            : 'bg-[#FAFBF9] border-[#C8D0C5]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-tech text-[10px] font-bold text-[#14171A] w-4">#{idx + 1}</span>
                          <TeamLogo team={t} size="xs" />
                          <span className="font-heading font-bold uppercase truncate text-[#14171A]">
                            {t.abbreviation}
                          </span>
                          {idx === 0 && (
                            <span className="font-tech text-[9px] font-bold text-[#B45309]">BYE</span>
                          )}
                        </div>
                        <span className="font-tech text-[11px] font-bold text-[#4E565E]">
                          {formatRecord(t.record)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Round-by-Round Matchups */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {rounds.map(round => {
            const roundMatchups = bracket.matchups.filter(m => m.round === round);
            const isCurrent = bracket.currentRound === round;
            return (
              <div key={round} className="draft-panel overflow-hidden flex flex-col">
                <div
                  className={`px-3.5 py-2 border-b-[1.5px] border-[#1C2127] flex items-center justify-between ${
                    isCurrent ? 'bg-[#14171A] text-[#FAFBF9]' : 'bg-[#E7EBE4] text-[#14171A]'
                  }`}
                >
                  <span className="font-heading text-xs font-bold uppercase tracking-wider">{round}</span>
                  {isCurrent && (
                    <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#C81E35] text-[#FAFBF9]">
                      UP NEXT
                    </span>
                  )}
                </div>
                <div className="p-3 space-y-2.5 flex-1">
                  {roundMatchups.length > 0 ? (
                    roundMatchups.map(renderMatchupCard)
                  ) : (
                    <div className="text-center py-8 font-tech text-[11px] text-[#737D87] uppercase">
                      Awaiting Previous Round
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // =========================================================================
  // PHASE A: PLAYOFF BRACKET VIEW (BEFORE SEASON END RECAP)
  // =========================================================================
  if (seasonPhase === 'playoffs' && activeBracket) {
    const userAlive = activeBracket.userQualified && !activeBracket.userEliminatedRound;
    const userCurrentMatch = activeBracket.matchups.find(
      m =>
        m.round === activeBracket.currentRound &&
        !m.isCompleted &&
        (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id)
    );
    const userHasBye =
      userAlive &&
      activeBracket.currentRound === 'Wild Card' &&
      activeBracket.userSeed === 1 &&
      !userCurrentMatch;
    const nextOpp = userCurrentMatch
      ? teamsById.get(
          userCurrentMatch.homeTeamId === userTeam.id
            ? userCurrentMatch.awayTeamId
            : userCurrentMatch.homeTeamId
        )
      : null;

    return (
      <div className="space-y-6 pb-12">
        {/* Postseason Command Banner */}
        <div className="draft-panel reg-corners relative overflow-hidden">
          <TeamWatermark team={userTeam} opacity={0.08} className="absolute -right-8 -top-10 w-72 h-72" />
          <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 font-tech text-[11px] font-bold uppercase tracking-wider text-[#14171A]">
              <Trophy className="w-4 h-4 text-[#B45309]" />
              <span>{seasonYear} NFL POSTSEASON // {activeBracket.currentRound.toUpperCase()} ROUND</span>
            </div>
            <span className="font-tech text-[10px] font-bold uppercase text-[#1D4ED8]">
              REGULAR SEASON COMPLETE ({formatRecord(userTeam.record)})
            </span>
          </div>

          <div className="p-5 sm:p-6 relative z-10 flex flex-wrap items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-display text-4xl font-bold text-[#14171A] leading-none">
                {userAlive
                  ? userHasBye
                    ? `${userTeam.name.toUpperCase()} EARNED THE #1 SEED BYE!`
                    : `${activeBracket.currentRound.toUpperCase()}: ${userTeam.abbreviation} VS ${nextOpp?.abbreviation || 'TBD'}`
                  : activeBracket.userQualified
                    ? `POSTSEASON RUN ENDED IN ${activeBracket.userEliminatedRound?.toUpperCase()}`
                    : `${userTeam.name.toUpperCase()} MISSED THE ${seasonYear} PLAYOFFS`}
              </h2>
              <p className="text-xs sm:text-sm text-[#4E565E]">
                {userAlive
                  ? userHasBye
                    ? 'Your #1 seed rests during Wild Card Weekend. Sim the Wild Card round to discover your Divisional Round opponent.'
                    : `Your active scheme & gameplan will be deployed in this ${activeBracket.currentRound} elimination game. Tweak your gameplan or simulate the round!`
                  : 'Finish simulating the NFL Playoff Bracket to crown the Super Bowl Champion and unlock your Season End Recap & Development Moment.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {userAlive && userCurrentMatch && (
                <button
                  type="button"
                  onClick={onOpenGameplan}
                  className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading text-xs font-bold uppercase px-4 py-2.5 rounded-[2px] border-[1.5px] border-[#1C2127] flex items-center gap-2 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 text-[#15803D]" />
                  <span>Adjust Playoff Gameplan</span>
                </button>
              )}

              <button
                type="button"
                onClick={onSimPlayoffRound}
                className="bg-[#14171A] hover:bg-[#1D4ED8] text-[#FAFBF9] font-display text-base font-bold tracking-wider px-5 py-2.5 rounded-[2px] flex items-center gap-2 cursor-pointer shadow-[3px_3px_0_rgba(29,78,216,0.35)]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>SIM {activeBracket.currentRound.toUpperCase()} ROUND</span>
              </button>

              <button
                type="button"
                onClick={onSimAllPlayoffs}
                className="bg-[#C81E35] hover:bg-[#9F1239] text-[#FAFBF9] font-heading text-xs font-bold uppercase px-4 py-2.5 rounded-[2px] flex items-center gap-2 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>Sim To Season End Recap</span>
              </button>
            </div>
          </div>
        </div>

        {renderBracketBoard(activeBracket)}
      </div>
    );
  }

  // =========================================================================
  // PHASE B: SEASON END RECAP SCREEN (BEFORE OFF-SEASON ACTIVITY STARTS)
  // =========================================================================
  if (!seasonRecap) {
    return (
      <div className="draft-panel p-8 text-center space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#14171A]">SEASON RECAP NOT READY</h2>
        <p className="text-xs text-[#4E565E]">Finish the regular season and playoffs to view the Season End Recap.</p>
      </div>
    );
  }

  const champTeam = teamsById.get(seasonRecap.championTeamId);
  const runnerTeam = teamsById.get(seasonRecap.runnerUpTeamId);
  const userProBowlers = seasonRecap.proBowlers.filter(p => p.isUserTeam);
  const filteredProBowlers = seasonRecap.proBowlers.filter(pb => {
    if (proBowlFilter === 'user') return pb.isUserTeam;
    if (proBowlFilter === 'AFC') return pb.conference === 'AFC';
    if (proBowlFilter === 'NFC') return pb.conference === 'NFC';
    return true;
  });
  const totalUpgradePtsAvailable = seasonRecap.developmentMoments.reduce(
    (sum, m) => sum + m.bonusUpgradePoints,
    0
  );
  const devPromotionsCount = seasonRecap.developmentMoments.filter(
    m => m.devTraitAfter !== m.devTraitBefore
  ).length;

  return (
    <div className="space-y-6 pb-12">
      {/* HERO SEASON RECAP HEADER */}
      <div className="draft-panel reg-corners relative overflow-hidden">
        <TeamWatermark team={userTeam} opacity={0.085} className="absolute -right-8 -top-10 w-80 h-80" />

        <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 relative z-10">
          <div className="flex items-center gap-2 font-tech text-[11px] font-bold uppercase tracking-wider text-[#14171A]">
            <Trophy className="w-4 h-4 text-[#B45309]" />
            <span>{seasonRecap.seasonYear} NFL SEASON END RECAP // LEAGUE HONORS &amp; DEVELOPMENT MOMENT</span>
          </div>
          <span className="font-tech text-[10px] font-bold uppercase text-[#C81E35]">
            PRE-OFFSEASON REVIEW
          </span>
        </div>

        <div className="p-5 sm:p-6 relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <TeamLogo team={userTeam} size="xl" />
              <div>
                <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
                  {seasonRecap.seasonYear} FRANCHISE SUMMARY
                </span>
                <h2 className="font-display text-4xl sm:text-5xl font-bold text-[#14171A] leading-none mt-0.5">
                  {userTeam.name.toUpperCase()} ({seasonRecap.userRecordFormatted})
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-2 font-tech text-xs">
                  <span className="px-2 py-0.5 bg-[#14171A] text-[#FAFBF9] font-bold rounded-[2px] uppercase">
                    {seasonRecap.playoffFinish}
                  </span>
                  <span className="px-2 py-0.5 bg-[#E7EBE4] border border-[#1C2127]/40 text-[#14171A] font-bold rounded-[2px]">
                    {ORDINAL(seasonRecap.divisionRank)} in {seasonRecap.divisionName}
                  </span>
                  <span className="px-2 py-0.5 bg-[#FAFBF9] border border-[#C8D0C5] text-[#4E565E] font-bold rounded-[2px]">
                    OFF #{seasonRecap.offenseRank} ({seasonRecap.pointsFor} PF) · DEF #{seasonRecap.defenseRank} ({seasonRecap.pointsAgainst} PA)
                  </span>
                  <span className="px-2 py-0.5 bg-[#1D4ED8]/10 border border-[#1D4ED8]/40 text-[#1D4ED8] font-bold rounded-[2px]">
                    {userProBowlers.length} PRO BOWLER{userProBowlers.length === 1 ? '' : 'S'}
                  </span>
                </div>
              </div>
            </div>

            {/* Super Bowl Champion Stamp */}
            <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] p-3.5 min-w-[240px]">
              <div className="font-tech text-[9px] font-bold uppercase tracking-widest text-[#B45309] flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                <span>{seasonRecap.seasonYear} SUPER BOWL CHAMPION</span>
              </div>
              <div className="flex items-center gap-2.5 mt-1.5">
                {champTeam && <TeamLogo team={champTeam} size="md" />}
                <div>
                  <div className="font-heading text-sm font-bold uppercase text-[#14171A] leading-tight">
                    {seasonRecap.championTeamName}
                  </div>
                  <div className="font-tech text-[10px] text-[#4E565E]">
                    def. {runnerTeam?.abbreviation || seasonRecap.runnerUpTeamName}, {seasonRecap.superBowlScore}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* EXTRA DEVELOPMENT MOMENT CALLOUT BAR */}
          <div
            className={`p-4 rounded-[2px] border-[1.5px] flex flex-wrap items-center justify-between gap-4 ${
              seasonRecap.developmentClaimed
                ? 'bg-[#15803D]/8 border-[#15803D]'
                : 'bg-[#B45309]/10 border-[#B45309]'
            }`}
          >
            <div className="flex items-start gap-3">
              <Sparkles
                className={`w-5 h-5 mt-0.5 shrink-0 ${
                  seasonRecap.developmentClaimed ? 'text-[#15803D]' : 'text-[#B45309]'
                }`}
              />
              <div>
                <div className="font-heading text-xs font-bold uppercase text-[#14171A]">
                  {seasonRecap.developmentClaimed
                    ? 'END-OF-SEASON DEVELOPMENT MOMENT CLAIMED!'
                    : `END-OF-SEASON EXTRA DEVELOPMENT MOMENT READY (${seasonRecap.developmentMoments.length} PLAYERS EARNED BOOSTS)`}
                </div>
                <p className="text-xs text-[#4E565E] mt-0.5">
                  {seasonRecap.developmentMoments.length > 0
                    ? `Based on full-season stats & honors: +${totalUpgradePtsAvailable} Bonus Upgrade Points, ${devPromotionsCount} Dev Trait promotion${devPromotionsCount === 1 ? '' : 's'}, signature attribute surges, and +${seasonRecap.bonusCoachXp} Coach XP.`
                    : `Your staff earned +${seasonRecap.bonusCoachXp} Season Wrap-Up Coach XP.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!seasonRecap.developmentClaimed ? (
                <button
                  type="button"
                  onClick={() => {
                    onClaimDevelopment();
                    setActiveTab('development');
                  }}
                  className="bg-[#B45309] hover:bg-[#92400E] text-[#FAFBF9] font-heading text-xs font-bold uppercase px-4 py-2.5 rounded-[2px] flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0_#14171A]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Claim Season Development Boosts</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenRoster}
                  className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] font-heading text-xs font-bold uppercase px-3.5 py-2 rounded-[2px] border-[1.5px] border-[#15803D] flex items-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>Spend Upgrade Points in Roster</span>
                </button>
              )}

              <button
                type="button"
                onClick={onProceedToOffseason}
                className="bg-[#14171A] hover:bg-[#C81E35] text-[#FAFBF9] font-display text-base font-bold tracking-wider px-5 py-2 rounded-[2px] flex items-center gap-2 cursor-pointer shadow-[3px_3px_0_rgba(200,30,53,0.45)]"
              >
                <span>BEGIN OFF-SEASON HUB</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sub-Tab Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {(
              [
                { id: 'overview', label: 'Awards & Honors', icon: <Award className="w-3.5 h-3.5" /> },
                {
                  id: 'development',
                  label: `Season Dev Moment (${seasonRecap.developmentMoments.length})`,
                  icon: <Sparkles className="w-3.5 h-3.5" />,
                },
                {
                  id: 'probowl',
                  label: `Pro Bowl (${userProBowlers.length} Yours / ${seasonRecap.proBowlers.length})`,
                  icon: <Star className="w-3.5 h-3.5" />,
                },
                { id: 'leaders', label: 'League Stat Leaders', icon: <BarChart3 className="w-3.5 h-3.5" /> },
                { id: 'bracket', label: 'Playoff Bracket', icon: <Trophy className="w-3.5 h-3.5" /> },
              ] as { id: RecapTab; label: string; icon: React.ReactNode }[]
            ).map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-[2px] font-heading text-xs font-bold uppercase border flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === t.id
                    ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                    : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127] hover:text-[#14171A]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: AWARDS & HONORS */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="draft-panel overflow-hidden">
            <div className="draft-band px-5 py-2.5 flex items-center justify-between">
              <h3 className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B45309]" />
                <span>{seasonRecap.seasonYear} Official NFL Season Awards</span>
              </h3>
              <span className="font-tech text-[10px] text-[#4E565E]">AP END-OF-SEASON HONORS</span>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {seasonRecap.awards.map(aw => {
                const t = teamsById.get(aw.teamId);
                return (
                  <div
                    key={aw.awardId}
                    className={`draft-subpanel p-4 space-y-2 ${
                      aw.isUserTeam ? 'border-l-4 border-l-[#B45309] bg-[#B45309]/6' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-tech text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                        {aw.awardTitle}
                      </span>
                      {aw.isUserTeam && (
                        <span className="font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#1D4ED8] text-[#FAFBF9]">
                          YOUR TEAM
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {t && <TeamLogo team={t} size="md" />}
                      <div className="min-w-0">
                        <div className="font-heading text-base font-bold uppercase text-[#14171A] truncate">
                          {aw.winnerName}
                        </div>
                        <div className="font-tech text-[10px] font-bold text-[#4E565E] uppercase">
                          {aw.position} · {aw.teamName}
                        </div>
                      </div>
                    </div>
                    <div className="font-tech text-[11px] font-bold text-[#14171A] pt-1.5 border-t border-[#C8D0C5]">
                      {aw.statLine}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Preview of Your Pro Bowlers & Development Standouts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="draft-panel overflow-hidden">
              <div className="draft-band px-4 py-2.5 flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>{userTeam.name} Pro Bowl Selections ({userProBowlers.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('probowl')}
                  className="font-tech text-[10px] font-bold text-[#1D4ED8] hover:underline uppercase cursor-pointer"
                >
                  Full Rosters →
                </button>
              </div>
              <div className="divide-y divide-[#C8D0C5]">
                {userProBowlers.length === 0 ? (
                  <div className="p-5 text-xs text-[#4E565E]">
                    No players from {userTeam.name} made the Pro Bowl this season.
                  </div>
                ) : (
                  userProBowlers.map(pb => (
                    <div key={pb.playerId} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                          {pb.position}
                        </span>
                        <span className="font-heading font-bold uppercase text-[#14171A] truncate">
                          {pb.playerName}
                        </span>
                        <span className="font-tech text-[10px] text-[#737D87]">{pb.overall} OVR</span>
                      </div>
                      <span className="font-tech text-[11px] text-[#1D4ED8] font-bold shrink-0">
                        {pb.statLine}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="draft-panel overflow-hidden">
              <div className="draft-band px-4 py-2.5 flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>Top Season Development Standouts</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('development')}
                  className="font-tech text-[10px] font-bold text-[#15803D] hover:underline uppercase cursor-pointer"
                >
                  Inspect All ({seasonRecap.developmentMoments.length}) →
                </button>
              </div>
              <div className="divide-y divide-[#C8D0C5]">
                {seasonRecap.developmentMoments.length === 0 ? (
                  <div className="p-5 text-xs text-[#4E565E]">
                    No players hit major end-of-season stat breakout thresholds this year.
                  </div>
                ) : (
                  seasonRecap.developmentMoments.slice(0, 6).map(m => (
                    <div key={m.playerId} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-tech text-[10px] font-bold text-[#4E565E]">{m.position}</span>
                          <span className="font-heading font-bold uppercase text-[#14171A] truncate">
                            {m.playerName}
                          </span>
                          {m.devTraitAfter !== m.devTraitBefore && (
                            <span className="font-tech text-[9px] font-bold px-1.5 py-0.2 rounded-[2px] bg-[#C81E35]/12 text-[#C81E35] border border-[#C81E35]/40">
                              {m.devTraitBefore} → {m.devTraitAfter}
                            </span>
                          )}
                        </div>
                        <div className="font-tech text-[10px] text-[#737D87]">{m.headline}</div>
                      </div>
                      <span className="font-tech text-[11px] font-bold text-[#15803D] shrink-0">
                        +{m.bonusUpgradePoints} UP · +{m.bonusXp} XP
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXTRA END-OF-SEASON DEVELOPMENT MOMENT */}
      {activeTab === 'development' && (
        <div className="draft-panel overflow-hidden">
          <div className="draft-band px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-heading text-sm font-bold uppercase text-[#14171A] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B45309]" />
                <span>End-of-Season Extra Development Moment ({userTeam.name})</span>
              </h3>
              <p className="font-tech text-[10px] text-[#4E565E] mt-0.5">
                Awarded from full-season statistical milestones, Pro Bowl selections, and major NFL awards before offseason aging runs.
              </p>
            </div>
            {!seasonRecap.developmentClaimed ? (
              <button
                type="button"
                onClick={onClaimDevelopment}
                className="bg-[#15803D] hover:bg-[#166534] text-[#FAFBF9] font-heading text-xs font-bold uppercase px-4 py-2 rounded-[2px] flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Claim All Rewards Now</span>
              </button>
            ) : (
              <span className="font-tech text-xs font-bold text-[#15803D] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>ALL REWARDS APPLIED TO ROSTER</span>
              </span>
            )}
          </div>

          {seasonRecap.developmentMoments.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#4E565E]">
              No roster players hit major statistical breakout thresholds this season. Standard offseason development will still apply when you advance to next season.
            </div>
          ) : (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {seasonRecap.developmentMoments.map(m => {
                const badge = TIER_LABEL[m.tier] || TIER_LABEL.breakout;
                const promoted = m.devTraitAfter !== m.devTraitBefore;
                return (
                  <div key={m.playerId} className="draft-subpanel p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-tech text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] border ${badge.cls}`}>
                            {badge.text}
                          </span>
                          <span className="font-tech text-[10px] font-bold text-[#4E565E]">
                            {m.position} · AGE {m.age}
                          </span>
                        </div>
                        <h4 className="font-heading text-base font-bold uppercase text-[#14171A] mt-1">
                          {m.playerName}
                        </h4>
                        <div className="font-tech text-[11px] font-bold text-[#1D4ED8]">{m.headline}</div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-tech text-[10px] text-[#737D87] uppercase">OVR IMPACT</div>
                        <div className="font-display text-2xl font-bold text-[#14171A] leading-none">
                          {m.overallBefore}
                          {m.projectedOverallAfter > m.overallBefore && (
                            <span className="text-[#15803D]"> → {m.projectedOverallAfter}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="font-tech text-[11px] text-[#14171A] bg-[#FAFBF9] border border-[#C8D0C5] px-2.5 py-1.5 rounded-[2px]">
                      {m.statSummary}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#15803D]/12 text-[#15803D] border border-[#15803D]/40">
                        +{m.bonusUpgradePoints} UPGRADE PT{m.bonusUpgradePoints > 1 ? 'S' : ''}
                      </span>
                      <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]/35">
                        +{m.bonusXp.toLocaleString()} BONUS XP
                      </span>
                      {m.attrBoosts.map(b => (
                        <span
                          key={b.attr}
                          className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] text-[#14171A] border border-[#C8D0C5]"
                        >
                          +{b.delta} {b.label}
                        </span>
                      ))}
                      {promoted && (
                        <span
                          className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] border ${
                            DEV_TRAIT_BADGE[m.devTraitAfter] || DEV_TRAIT_BADGE.Star
                          }`}
                        >
                          DEV: {m.devTraitBefore} → {m.devTraitAfter}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRO BOWL SELECTIONS */}
      {activeTab === 'probowl' && (
        <div className="draft-panel overflow-hidden">
          <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#1D4ED8]" />
              <span>{seasonRecap.seasonYear} Pro Bowl Games Rosters</span>
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'user', label: `Your Team (${userProBowlers.length})` },
                  { id: 'AFC', label: 'AFC Roster' },
                  { id: 'NFC', label: 'NFC Roster' },
                  { id: 'ALL', label: 'All Pro Bowlers' },
                ] as const
              ).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setProBowlFilter(f.id)}
                  className={`px-2.5 py-1 rounded-[2px] font-tech text-[10px] font-bold uppercase border cursor-pointer ${
                    proBowlFilter === f.id
                      ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A]'
                      : 'bg-[#FAFBF9] text-[#4E565E] border-[#C8D0C5] hover:border-[#1C2127]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E7EBE4] border-b-[1.5px] border-[#1C2127] font-tech text-[10px] font-bold uppercase text-[#4E565E]">
                <tr>
                  <th className="py-2.5 px-3">CONF</th>
                  <th className="py-2.5 px-3">POS</th>
                  <th className="py-2.5 px-3">PLAYER</th>
                  <th className="py-2.5 px-3">TEAM</th>
                  <th className="py-2.5 px-3 text-center">OVR</th>
                  <th className="py-2.5 px-3">SEASON PRODUCTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8D0C5]">
                {filteredProBowlers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#4E565E]">
                      No Pro Bowl selections match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredProBowlers.map(pb => {
                    const t = teamsById.get(pb.teamId);
                    return (
                      <tr
                        key={`${pb.conference}_${pb.playerId}`}
                        className={pb.isUserTeam ? 'bg-[#1D4ED8]/8' : 'hover:bg-[#F2F4F0]'}
                      >
                        <td className="py-2 px-3">
                          <span
                            className={`font-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                              pb.conference === 'AFC'
                                ? 'bg-[#C81E35]/12 text-[#C81E35]'
                                : 'bg-[#1D4ED8]/12 text-[#1D4ED8]'
                            }`}
                          >
                            {pb.conference}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-tech font-bold text-[#14171A]">{pb.position}</td>
                        <td className="py-2 px-3 font-heading font-bold uppercase text-[#14171A]">
                          {pb.playerName}
                          {pb.isUserTeam && (
                            <span className="ml-2 font-tech text-[9px] px-1 py-0.2 bg-[#1D4ED8] text-[#FAFBF9] rounded-[2px]">
                              YOU
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5">
                            {t && <TeamLogo team={t} size="xs" />}
                            <span className="font-tech font-bold text-[#4E565E]">{pb.teamAbbr}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-center font-tech font-bold text-[#14171A]">{pb.overall}</td>
                        <td className="py-2 px-3 font-tech text-[11px] text-[#4E565E]">{pb.statLine}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: LEAGUE STAT LEADERS */}
      {activeTab === 'leaders' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(
            [
              { title: 'Passing Leaders', rows: seasonRecap.statLeaders.passing, accent: 'text-[#1D4ED8]' },
              { title: 'Rushing Leaders', rows: seasonRecap.statLeaders.rushing, accent: 'text-[#15803D]' },
              { title: 'Receiving Leaders', rows: seasonRecap.statLeaders.receiving, accent: 'text-[#B45309]' },
              { title: 'Sack Leaders', rows: seasonRecap.statLeaders.sacks, accent: 'text-[#C81E35]' },
              { title: 'Interception Leaders', rows: seasonRecap.statLeaders.interceptions, accent: 'text-[#1D4ED8]' },
              { title: 'Tackle Leaders', rows: seasonRecap.statLeaders.tackles, accent: 'text-[#14171A]' },
            ] as const
          ).map(cat => (
            <div key={cat.title} className="draft-panel overflow-hidden">
              <div className="draft-band px-4 py-2.5 flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <Shield className={`w-3.5 h-3.5 ${cat.accent}`} />
                  <span>{cat.title}</span>
                </span>
                <span className="font-tech text-[10px] text-[#4E565E]">TOP 5</span>
              </div>
              <div className="divide-y divide-[#C8D0C5]">
                {cat.rows.map((r, idx) => {
                  const t = teamsById.get(r.teamId);
                  return (
                    <div
                      key={r.playerId}
                      className={`px-4 py-2.5 flex items-center justify-between gap-2 text-xs ${
                        r.isUserTeam ? 'bg-[#1D4ED8]/8' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-tech text-[10px] font-bold text-[#737D87] w-4">#{idx + 1}</span>
                        {t && <TeamLogo team={t} size="xs" />}
                        <div className="min-w-0">
                          <div className="font-heading font-bold uppercase text-[#14171A] truncate">
                            {r.playerName}
                          </div>
                          <div className="font-tech text-[10px] text-[#737D87]">
                            {r.position} · {r.teamAbbr} · {r.secondaryLine}
                          </div>
                        </div>
                      </div>
                      <span className={`font-tech text-xs font-bold shrink-0 ${cat.accent}`}>
                        {r.primaryLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: FINAL PLAYOFF BRACKET */}
      {activeTab === 'bracket' && activeBracket && renderBracketBoard(activeBracket)}
    </div>
  );
};

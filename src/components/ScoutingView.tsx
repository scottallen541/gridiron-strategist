import React, { useState } from 'react';
import { ScoutingReport } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import { Team } from '../types/team';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { 
  Tv, 
  Activity, 
  Crosshair, 
  FileText, 
  Target, 
  Lock, 
  Unlock, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  ShieldCheck, 
  ArrowRight,
  ExternalLink
} from 'lucide-react';

interface ScoutingViewProps {
  report: ScoutingReport;
  opponent: Team;
  userTeam: Team;
  coach: CoachProfile;
  onNavigateToGameplan: (suggestedInstallId?: string) => void;
  onOpenSkillTree: () => void;
}

export const ScoutingView: React.FC<ScoutingViewProps> = ({
  report,
  opponent,
  userTeam,
  coach,
  onNavigateToGameplan,
  onOpenSkillTree,
}) => {
  const [activeFilmTab, setActiveFilmTab] = useState<'formations' | 'situations' | 'targets' | 'plays' | 'weaknesses'>('formations');
  const unlockedTier = report.scoutingTierUnlocked; // 1 to 5

  const tabs = [
    { id: 'formations', label: '1. Formations & Scheme', tierReq: 1, icon: <Tv className="w-4 h-4" /> },
    { id: 'situations', label: '2. Situational Splits', tierReq: 2, icon: <Activity className="w-4 h-4" /> },
    { id: 'targets', label: '3. Target Distribution', tierReq: 3, icon: <Crosshair className="w-4 h-4" /> },
    { id: 'plays', label: '4. Favored Play Tells', tierReq: 4, icon: <FileText className="w-4 h-4" /> },
    { id: 'weaknesses', label: '5. Exploit Radar', tierReq: 5, icon: <Target className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-12">
      
      {/* Film Room Header */}
      <div className="draft-panel reg-corners p-5 relative overflow-hidden">
        <TeamWatermark
          team={opponent}
          opacity={0.095}
          className="absolute -right-6 -top-8 w-72 h-72"
        />
        
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <TeamLogo team={opponent} size="xl" />
            <div>
              <div className="flex items-center gap-2 font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8] mb-1">
                <Tv className="w-3.5 h-3.5" />
                <span>ADVANCE FILM STUDY ROOM</span>
                <span>//</span>
                <span>{userTeam.abbreviation} SCOUTING {opponent.abbreviation}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#14171A] flex items-center gap-3 leading-none">
                <span>SCOUTING DOSSIER: {opponent.name}</span>
                <span className="font-tech text-xs font-bold px-2 py-0.5 rounded-[2px] bg-[#E7EBE4] border border-[#1C2127] text-[#14171A]">
                  {opponent.record.wins}-{opponent.record.losses}
                </span>
              </h2>
              <p className="text-xs text-[#4E565E] mt-1.5 max-w-2xl">
                Opponent runs <span className="font-heading uppercase text-[#14171A] font-bold">{report.baseOffensivePhilosophy}</span> and aligns defensively in <span className="font-heading uppercase text-[#14171A] font-bold">{report.baseDefensiveFront}</span>.
              </p>
            </div>
          </div>

          {/* Coach Film Acumen & Tandem Gameplan CTA */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] p-3 flex items-center gap-3.5">
              <div>
                <div className="font-tech text-[10px] uppercase font-bold text-[#4E565E]">Scouting Depth</div>
                <div className="font-heading text-base font-bold uppercase text-[#14171A] flex items-center gap-1.5">
                  <span className="text-[#1D4ED8]">Tier {unlockedTier}</span> of 5
                </div>
                <div className="font-tech text-[10px] text-[#4E565E]">COACH RTG: {coach.skillRating}</div>
              </div>

              {unlockedTier < 5 && (
                <button
                  type="button"
                  onClick={onOpenSkillTree}
                  className="bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] border border-[#1C2127] font-heading text-xs font-bold uppercase px-3 py-2 rounded-[2px] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Skill Tree</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateToGameplan()}
              className="bg-[#1D4ED8] hover:bg-[#14171A] text-[#FAFBF9] font-display text-base font-bold tracking-wider uppercase px-4 py-3 rounded-[2px] shadow-[3px_3px_0_rgba(20,23,26,0.25)] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>Scheme Against This in Gameplan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Film Progress Stepper */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-5">
          {tabs.map((tab) => {
            const isUnlocked = unlockedTier >= tab.tierReq;
            const isCurrent = activeFilmTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilmTab(tab.id as any)}
                className={`flex items-center justify-between p-2.5 rounded-[2px] border text-left transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-[#1D4ED8]/8 border-blue-500 text-[#14171A] shadow-md'
                    : isUnlocked
                    ? 'bg-[#F2F4F0] hover:bg-[#E7EBE4] border-[#C8D0C5] text-[#14171A]'
                    : 'bg-[#FAFBF9] border-[#1C2127]/35 text-[#737D87] hover:border-[#C8D0C5]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-[2px] ${isCurrent ? 'bg-[#1D4ED8] text-[#FAFBF9]' : isUnlocked ? 'bg-[#E7EBE4] text-[#14171A]' : 'bg-[#F2F4F0] text-[#737D87]'}`}>
                    {tab.icon}
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">{tab.label}</div>
                    <div className="text-[10px] text-[#4E565E]">
                      {isUnlocked ? 'Unlocked' : `Requires Tier ${tab.tierReq}`}
                    </div>
                  </div>
                </div>
                {isUnlocked ? (
                  <Unlock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Film Content Display */}
      {/* TAB 1: FORMATIONS & RUN/PASS SPLIT */}
      {activeFilmTab === 'formations' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Overall Split Card */}
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 shadow">
              <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider mb-2">Overall Run / Pass Tendency</h3>
              <div className="flex items-center justify-between font-black text-lg text-[#14171A] mb-2">
                <span className="text-[#B45309]">Run: {report.overallRunPassSplit.run}%</span>
                <span className="text-[#1D4ED8]">Pass: {report.overallRunPassSplit.pass}%</span>
              </div>
              <div className="w-full h-3 bg-[#F2F4F0] rounded-full overflow-hidden flex">
                <div 
                  className="bg-amber-500 h-full transition-all" 
                  style={{ width: `${report.overallRunPassSplit.run}%` }} 
                  title={`Run: ${report.overallRunPassSplit.run}%`}
                />
                <div 
                  className="bg-blue-500 h-full transition-all" 
                  style={{ width: `${report.overallRunPassSplit.pass}%` }} 
                  title={`Pass: ${report.overallRunPassSplit.pass}%`}
                />
              </div>
              <p className="text-xs text-[#4E565E] mt-3">
                {report.overallRunPassSplit.pass >= 60 
                  ? 'High-volume passing offense. Heavily attacks intermediate boundary zones and seams.'
                  : 'Run-first offensive attack relying on outside zone stretch and gap power to set up play-action.'}
              </p>
            </div>

            {/* Top Formations Card */}
            <div className="md:col-span-2 bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 shadow">
              <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider mb-3">Primary Offensive Formations</h3>
              <div className="space-y-3">
                {report.topFormations.map((f, idx) => (
                  <div key={idx} className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-bold text-sm text-[#14171A]">{f.formation}</span>
                      <span className="text-xs font-black text-[#1D4ED8] bg-[#1D4ED8]/8 px-2 py-0.5 rounded border border-[#1D4ED8]/50">
                        {f.usagePercent}% Usage
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#4E565E]">
                      <span>Tendency: <strong className="text-[#B45309]">Run {f.runPassSplit.run}%</strong> / <strong className="text-[#1D4ED8]">Pass {f.runPassSplit.pass}%</strong></span>
                      <span className={`font-semibold ${f.effectiveness === 'High' ? 'text-[#C81E35]' : 'text-[#15803D]'}`}>
                        Effectiveness: {f.effectiveness}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          <div className="bg-[#1D4ED8]/8 border border-blue-900/50 rounded-[2px] p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] shrink-0" />
              <div className="text-xs text-[#14171A]">
                <strong>Scouting Note:</strong> Your coach's Tier 1 Telemetry gives a solid foundational baseline. Unlock Tier 2 in the Coach Tree to break down specific down-and-distance habits!
              </div>
            </div>
            <button
              onClick={() => onNavigateToGameplan()}
              className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>Build Gameplan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: SITUATIONAL SPLITS (Tier 2) */}
      {activeFilmTab === 'situations' && (
        unlockedTier < 2 ? (
          <LockedTierCard 
            tier={2} 
            title="Situational Down & Distance Telemetry" 
            desc="Reveals exact opponent run vs pass ratios on 1st & 10, 3rd & long, red zone snaps, and defensive blitz tendencies."
            onOpenSkillTree={onOpenSkillTree} 
          />
        ) : (
          <div className="space-y-4">
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4">
              <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider mb-4">Down & Distance Playcalling Tendencies</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {report.situations.map((sit, idx) => (
                  <div key={idx} className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#14171A] text-sm">{sit.situation}</span>
                      <span className="text-[10px] uppercase font-bold text-[#4E565E]">
                        {sit.passPercent > sit.runPercent ? 'Pass Favored' : 'Run Favored'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#B45309] font-bold">Run {sit.runPercent}%</span>
                      <span className="text-[#1D4ED8] font-bold">Pass {sit.passPercent}%</span>
                    </div>

                    <div className="w-full h-2 bg-[#E7EBE4] rounded-full overflow-hidden flex">
                      <div className="bg-amber-500 h-full" style={{ width: `${sit.runPercent}%` }} />
                      <div className="bg-blue-500 h-full" style={{ width: `${sit.passPercent}%` }} />
                    </div>

                    <div className="text-[11px] text-[#14171A] pt-1 border-t border-[#C8D0C5]">
                      <span className="text-[#4E565E]">Favored Concept:</span> <strong className="text-[#14171A]">{sit.favoriteConcept}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Defensive Blitz Tendency Card */}
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Opponent Defensive Blitz Profile</h4>
                <div className="text-sm font-semibold text-[#14171A] mt-1">
                  Standard Blitz Rate: <span className="text-[#B45309] font-bold">{report.defensiveBlitzTendency.standardBlitzRate}%</span> | 3rd Down Blitz Rate: <span className="text-[#C81E35] font-bold">{report.defensiveBlitzTendency.thirdDownBlitzRate}%</span>
                </div>
                <div className="text-xs text-[#4E565E] mt-0.5">
                  Favored Pressure Package: <span className="text-[#14171A] font-medium">{report.defensiveBlitzTendency.favoredBlitzType}</span>
                </div>
              </div>
              <button
                onClick={() => onNavigateToGameplan('inst_hb_screen_delay')}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <span>Install Counter Screen Trap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )
      )}

      {/* TAB 3: TARGET DISTRIBUTION (Tier 3) */}
      {activeFilmTab === 'targets' && (
        unlockedTier < 3 ? (
          <LockedTierCard 
            tier={3} 
            title="Personnel Usage & Target Share Tracking" 
            desc="Tracks opponent quarterback progression, target shares per skill player (WR1, WR2, TE, RB), and explosive play threats."
            onOpenSkillTree={onOpenSkillTree} 
          />
        ) : (
          <div className="space-y-4">
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4">
              <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider mb-3">Opponent Target Funnel Breakdown</h3>
              <div className="space-y-3">
                {report.targetDistribution.map((item) => (
                  <div key={item.playerId} className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-900/60 border border-blue-700/60 flex items-center justify-center font-black text-[#1D4ED8] text-xs">
                        {item.position}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-[#14171A] text-sm">{item.playerName}</span>
                          <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-[#E7EBE4] text-[#14171A]">{item.overall} OVR</span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            item.explosivePlayThreat === 'Extreme' ? 'bg-rose-500/20 text-[#C81E35] border border-rose-500/40' :
                            item.explosivePlayThreat === 'High' ? 'bg-amber-500/20 text-[#B45309] border border-amber-500/40' :
                            'bg-[#E7EBE4] text-[#14171A]'
                          }`}>
                            {item.explosivePlayThreat} Threat
                          </span>
                        </div>
                        <div className="text-xs text-[#4E565E] mt-1">
                          Favored Routes: {item.favoredRoutes.map((r, i) => (
                            <span key={i} className="inline-block bg-[#FAFBF9] px-2 py-0.5 rounded text-[11px] text-[#14171A] mr-1 border border-[#C8D0C5]">
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <div className="text-xs text-[#4E565E] font-medium">Target Share</div>
                        <div className="text-lg font-black text-[#1D4ED8]">{item.targetSharePercent}%</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-[#4E565E] font-medium">Red Zone Rank</div>
                        <div className="text-base font-bold text-[#14171A]">#{item.redzoneTargetRank} Target</div>
                      </div>
                      {item.targetSharePercent >= 28 && (
                        <button
                          onClick={() => onNavigateToGameplan('inst_bracket_wr1')}
                          className="bg-rose-600 hover:bg-rose-500 text-[#FAFBF9] text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 shadow"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>Bracket WR1</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 4: FAVORED PLAY TELLS (Tier 4) */}
      {activeFilmTab === 'plays' && (
        unlockedTier < 4 ? (
          <LockedTierCard 
            tier={4} 
            title="Playbook Telemetry & Signature Tells" 
            desc="Unlocks opponent's exact favored play names, formations, primary reads, and specific down-and-distance trigger points."
            onOpenSkillTree={onOpenSkillTree} 
          />
        ) : (
          <div className="space-y-4">
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4">
              <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider mb-3">Opponent Signature High-Leverage Plays</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.favoredPlays.map((play, idx) => (
                  <div key={idx} className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black px-2 py-0.5 rounded bg-blue-500/20 text-[#1D4ED8] border border-blue-500/40">
                        {play.situation}
                      </span>
                      <span className="text-xs font-bold text-[#14171A]">
                        {play.frequency}% of snaps
                      </span>
                    </div>

                    <div>
                      <div className="text-base font-black text-[#14171A]">{play.playName}</div>
                      <div className="text-xs text-[#4E565E]">{play.formation} • Primary Read: <strong className="text-[#14171A]">{play.primaryRead}</strong></div>
                    </div>

                    <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-lg p-2.5 text-xs">
                      <div className="text-[#15803D] font-bold mb-0.5 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Recommended Counter Strategy:
                      </div>
                      <div className="text-[#14171A]">{play.counterStrategy}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 5: EXPLOIT RADAR (Tier 5) */}
      {activeFilmTab === 'weaknesses' && (
        unlockedTier < 5 ? (
          <LockedTierCard 
            tier={5} 
            title="Exploit Radar & Vulnerabilities" 
            desc="Pinpoints critical personnel and schematic weaknesses in opponent pass protection, secondary, and linebacker discipline."
            onOpenSkillTree={onOpenSkillTree} 
          />
        ) : (
          <div className="space-y-4">
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Identified Opponent Vulnerabilities</h3>
                  <p className="text-xs text-[#14171A] mt-0.5">Exploit these weaknesses in your weekly gameplan to trigger explosive chunk plays and turnovers.</p>
                </div>
              </div>

              <div className="space-y-3">
                {report.weaknesses.map((w) => (
                  <div key={w.id} className="bg-[#F2F4F0] border border-rose-900/40 rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-xl">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-black px-2 py-0.5 rounded bg-rose-500/20 text-[#C81E35] border border-rose-500/40">
                          {w.severity} Flaw
                        </span>
                        <span className="text-xs text-[#4E565E] font-semibold">{w.area}</span>
                      </div>
                      <div className="text-base font-extrabold text-[#14171A]">{w.title}</div>
                      <div className="text-xs text-[#14171A] mt-1 leading-relaxed">{w.description}</div>
                      <div className="text-xs text-[#15803D] font-semibold mt-2">
                        💡 {w.recommendedCounter}
                      </div>
                    </div>

                    <button
                      onClick={() => onNavigateToGameplan(w.suggestedInstallPlayId)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-[#FAFBF9] text-xs font-extrabold px-4 py-2.5 rounded-[2px] transition-all shadow flex items-center gap-2 hover:scale-[1.02]"
                    >
                      <span>Install Counter Play</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Matchup Advantages */}
            <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4">
              <h3 className="text-xs font-bold text-[#4E565E] uppercase tracking-wider mb-3">Key Personnel Matchup Advantages</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.matchupAdvantages.map((m, idx) => (
                  <div key={idx} className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-[#1D4ED8] uppercase">{m.advantage}</div>
                      <div className="text-sm font-bold text-[#14171A] mt-0.5">
                        {m.ourPlayer} <span className="text-[#4E565E] font-normal">vs</span> {m.theirPlayer}
                      </div>
                    </div>
                    <span className="text-lg font-black text-[#15803D] bg-[#15803D]/8 px-2.5 py-1 rounded-lg border border-[#15803D]/50">
                      {m.grade}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

    </div>
  );
};

interface LockedTierCardProps {
  tier: number;
  title: string;
  desc: string;
  onOpenSkillTree: () => void;
}

const LockedTierCard: React.FC<LockedTierCardProps> = ({ tier, title, desc, onOpenSkillTree }) => (
  <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-8 text-center space-y-4 max-w-xl mx-auto shadow-[3px_3px_0_rgba(20,23,26,0.07)] relative overflow-hidden">
    <div className="w-14 h-14 rounded-[2px] bg-[#F2F4F0] border border-[#C8D0C5] flex items-center justify-center mx-auto text-[#4E565E] shadow-inner">
      <Lock className="w-7 h-7 text-[#B45309]" />
    </div>

    <div>
      <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-[#B45309] border border-amber-500/40">
        Requires Scouting Tier {tier}
      </span>
      <h3 className="text-xl font-black text-[#14171A] mt-2">{title}</h3>
      <p className="text-xs text-[#4E565E] mt-2 max-w-md mx-auto leading-relaxed">
        {desc}
      </p>
    </div>

    <div className="pt-2">
      <button
        onClick={onOpenSkillTree}
        className="bg-blue-600 hover:bg-blue-500 text-[#FAFBF9] font-black text-xs px-5 py-2.5 rounded-[2px] transition-all shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex items-center gap-2 mx-auto"
      >
        <span>Unlock in Coach Skill Tree</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  </div>
);

import React, { useState } from 'react';
import { ScoutingReport } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import { Team } from '../types/team';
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
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-400 mb-1">
              <Tv className="w-4 h-4" />
              <span>Advance Film Study Room</span>
              <span>•</span>
              <span>Week vs {opponent.name}</span>
            </div>
            <h2 className="text-2xl font-black text-white flex items-center gap-3">
              <span>Scouting Dossier: {opponent.name}</span>
              <span className="text-sm font-bold px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                {opponent.record.wins}-{opponent.record.losses}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Opponent runs <span className="text-slate-200 font-semibold">{report.baseOffensivePhilosophy}</span> and lines up defensively in <span className="text-slate-200 font-semibold">{report.baseDefensiveFront}</span>.
            </p>
          </div>

          {/* Coach Film Acumen Level Indicator */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3 flex items-center gap-4">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Scouting Depth</div>
              <div className="text-base font-black text-white flex items-center gap-1.5">
                <span className="text-blue-400">Tier {unlockedTier}</span> of 5 Unlocked
              </div>
              <div className="text-[10px] text-slate-400">Coach Rating: {coach.skillRating} OVR</div>
            </div>

            {unlockedTier < 5 && (
              <button
                onClick={onOpenSkillTree}
                className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shadow"
              >
                <span>Unlock Next Tier</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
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
                className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
                  isCurrent
                    ? 'bg-blue-950/70 border-blue-500 text-white shadow-md'
                    : isUnlocked
                    ? 'bg-slate-800/50 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-500 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-lg ${isCurrent ? 'bg-blue-600 text-white' : isUnlocked ? 'bg-slate-700 text-slate-300' : 'bg-slate-800 text-slate-600'}`}>
                    {tab.icon}
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">{tab.label}</div>
                    <div className="text-[10px] text-slate-400">
                      {isUnlocked ? 'Unlocked' : `Requires Tier ${tab.tierReq}`}
                    </div>
                  </div>
                </div>
                {isUnlocked ? (
                  <Unlock className="w-3.5 h-3.5 text-blue-400" />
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
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Overall Run / Pass Tendency</h3>
              <div className="flex items-center justify-between font-black text-lg text-white mb-2">
                <span className="text-amber-400">Run: {report.overallRunPassSplit.run}%</span>
                <span className="text-blue-400">Pass: {report.overallRunPassSplit.pass}%</span>
              </div>
              <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden flex">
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
              <p className="text-xs text-slate-400 mt-3">
                {report.overallRunPassSplit.pass >= 60 
                  ? 'High-volume passing offense. Heavily attacks intermediate boundary zones and seams.'
                  : 'Run-first offensive attack relying on outside zone stretch and gap power to set up play-action.'}
              </p>
            </div>

            {/* Top Formations Card */}
            <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 shadow">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Primary Offensive Formations</h3>
              <div className="space-y-3">
                {report.topFormations.map((f, idx) => (
                  <div key={idx} className="bg-slate-800/60 border border-slate-700/50 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-bold text-sm text-white">{f.formation}</span>
                      <span className="text-xs font-black text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800">
                        {f.usagePercent}% Usage
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Tendency: <strong className="text-amber-300">Run {f.runPassSplit.run}%</strong> / <strong className="text-blue-300">Pass {f.runPassSplit.pass}%</strong></span>
                      <span className={`font-semibold ${f.effectiveness === 'High' ? 'text-rose-400' : 'text-emerald-400'}`}>
                        Effectiveness: {f.effectiveness}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          <div className="bg-blue-950/30 border border-blue-900/50 rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0" />
              <div className="text-xs text-slate-300">
                <strong>Scouting Note:</strong> Your coach's Tier 1 Telemetry gives a solid foundational baseline. Unlock Tier 2 in the Coach Tree to break down specific down-and-distance habits!
              </div>
            </div>
            <button
              onClick={() => onNavigateToGameplan()}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors"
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
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Down & Distance Playcalling Tendencies</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {report.situations.map((sit, idx) => (
                  <div key={idx} className="bg-slate-800/70 border border-slate-700/60 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-white text-sm">{sit.situation}</span>
                      <span className="text-[10px] uppercase font-bold text-slate-400">
                        {sit.passPercent > sit.runPercent ? 'Pass Favored' : 'Run Favored'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-amber-400 font-bold">Run {sit.runPercent}%</span>
                      <span className="text-blue-400 font-bold">Pass {sit.passPercent}%</span>
                    </div>

                    <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden flex">
                      <div className="bg-amber-500 h-full" style={{ width: `${sit.runPercent}%` }} />
                      <div className="bg-blue-500 h-full" style={{ width: `${sit.passPercent}%` }} />
                    </div>

                    <div className="text-[11px] text-slate-300 pt-1 border-t border-slate-700/60">
                      <span className="text-slate-400">Favored Concept:</span> <strong className="text-white">{sit.favoriteConcept}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Defensive Blitz Tendency Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Opponent Defensive Blitz Profile</h4>
                <div className="text-sm font-semibold text-slate-200 mt-1">
                  Standard Blitz Rate: <span className="text-amber-400 font-bold">{report.defensiveBlitzTendency.standardBlitzRate}%</span> | 3rd Down Blitz Rate: <span className="text-rose-400 font-bold">{report.defensiveBlitzTendency.thirdDownBlitzRate}%</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Favored Pressure Package: <span className="text-white font-medium">{report.defensiveBlitzTendency.favoredBlitzType}</span>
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
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Opponent Target Funnel Breakdown</h3>
              <div className="space-y-3">
                {report.targetDistribution.map((item) => (
                  <div key={item.playerId} className="bg-slate-800/70 border border-slate-700/60 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-900/60 border border-blue-700/60 flex items-center justify-center font-black text-blue-300 text-xs">
                        {item.position}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-sm">{item.playerName}</span>
                          <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-slate-700 text-slate-200">{item.overall} OVR</span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            item.explosivePlayThreat === 'Extreme' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40' :
                            item.explosivePlayThreat === 'High' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
                            'bg-slate-700 text-slate-300'
                          }`}>
                            {item.explosivePlayThreat} Threat
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          Favored Routes: {item.favoredRoutes.map((r, i) => (
                            <span key={i} className="inline-block bg-slate-900 px-2 py-0.5 rounded text-[11px] text-slate-300 mr-1 border border-slate-700/50">
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <div className="text-xs text-slate-400 font-medium">Target Share</div>
                        <div className="text-lg font-black text-blue-400">{item.targetSharePercent}%</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-400 font-medium">Red Zone Rank</div>
                        <div className="text-base font-bold text-white">#{item.redzoneTargetRank} Target</div>
                      </div>
                      {item.targetSharePercent >= 28 && (
                        <button
                          onClick={() => onNavigateToGameplan('inst_bracket_wr1')}
                          className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 shadow"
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
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Opponent Signature High-Leverage Plays</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.favoredPlays.map((play, idx) => (
                  <div key={idx} className="bg-slate-800/80 border border-slate-700/70 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/40">
                        {play.situation}
                      </span>
                      <span className="text-xs font-bold text-slate-300">
                        {play.frequency}% of snaps
                      </span>
                    </div>

                    <div>
                      <div className="text-base font-black text-white">{play.playName}</div>
                      <div className="text-xs text-slate-400">{play.formation} • Primary Read: <strong className="text-slate-200">{play.primaryRead}</strong></div>
                    </div>

                    <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5 text-xs">
                      <div className="text-emerald-400 font-bold mb-0.5 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Recommended Counter Strategy:
                      </div>
                      <div className="text-slate-300">{play.counterStrategy}</div>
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
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Identified Opponent Vulnerabilities</h3>
                  <p className="text-xs text-slate-300 mt-0.5">Exploit these weaknesses in your weekly gameplan to trigger explosive chunk plays and turnovers.</p>
                </div>
              </div>

              <div className="space-y-3">
                {report.weaknesses.map((w) => (
                  <div key={w.id} className="bg-slate-800/80 border border-rose-900/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-xl">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-black px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/40">
                          {w.severity} Flaw
                        </span>
                        <span className="text-xs text-slate-400 font-semibold">{w.area}</span>
                      </div>
                      <div className="text-base font-extrabold text-white">{w.title}</div>
                      <div className="text-xs text-slate-300 mt-1 leading-relaxed">{w.description}</div>
                      <div className="text-xs text-emerald-400 font-semibold mt-2">
                        💡 {w.recommendedCounter}
                      </div>
                    </div>

                    <button
                      onClick={() => onNavigateToGameplan(w.suggestedInstallPlayId)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition-all shadow flex items-center gap-2 hover:scale-[1.02]"
                    >
                      <span>Install Counter Play</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Matchup Advantages */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Key Personnel Matchup Advantages</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.matchupAdvantages.map((m, idx) => (
                  <div key={idx} className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-blue-400 uppercase">{m.advantage}</div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {m.ourPlayer} <span className="text-slate-400 font-normal">vs</span> {m.theirPlayer}
                      </div>
                    </div>
                    <span className="text-lg font-black text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-800">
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
  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto shadow-2xl relative overflow-hidden">
    <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-slate-400 shadow-inner">
      <Lock className="w-7 h-7 text-amber-400" />
    </div>

    <div>
      <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40">
        Requires Scouting Tier {tier}
      </span>
      <h3 className="text-xl font-black text-white mt-2">{title}</h3>
      <p className="text-xs text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
        {desc}
      </p>
    </div>

    <div className="pt-2">
      <button
        onClick={onOpenSkillTree}
        className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs px-5 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-2 mx-auto"
      >
        <span>Unlock in Coach Skill Tree</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  </div>
);

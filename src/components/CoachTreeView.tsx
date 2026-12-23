import React, { useState } from 'react';
import { CoachProfile, CoachSkillNode, SkillCategory } from '../types/coach';
import { COACH_SKILL_NODES } from '../data/skillTreeData';
import { 
  ShieldAlert, 
  Zap, 
  Tv, 
  ClipboardList, 
  Sliders, 
  Users, 
  Check, 
  Lock, 
  Sparkles,
  ArrowRight,
  TrendingUp,
  Award
} from 'lucide-react';

interface CoachTreeViewProps {
  coach: CoachProfile;
  onUpgradeSkill: (skillId: string, cost: number) => void;
}

export const CoachTreeView: React.FC<CoachTreeViewProps> = ({
  coach,
  onUpgradeSkill,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<SkillCategory>('scouting');
  const [selectedNode, setSelectedNode] = useState<CoachSkillNode | null>(COACH_SKILL_NODES[0]);

  const categories: { id: SkillCategory; label: string; icon: React.ReactNode; desc: string }[] = [
    {
      id: 'scouting',
      label: 'Film Study & Scouting',
      icon: <Tv className="w-4 h-4" />,
      desc: 'Unlock deeper opponent telemetry: formations, situational splits, target distribution, favored play tells, and exploit radar.',
    },
    {
      id: 'gameprep',
      label: 'Game Prep & Installs',
      icon: <ClipboardList className="w-4 h-4" />,
      desc: 'Expand weekly installation slots (1-5 plays), enhance counter effectiveness, and enable live in-game Halftime Adjustments.',
    },
    {
      id: 'tactics',
      label: 'Tactics & Playcalling',
      icon: <Sliders className="w-4 h-4" />,
      desc: 'Master touch distribution calibration, 4th down analytics models, red zone strike packages, and clutch clock management.',
    },
    {
      id: 'leadership',
      label: 'GM & Front Office',
      icon: <Users className="w-4 h-4" />,
      desc: 'Pre-draft combine accuracy, trade negotiation discounts with opposing GMs, salary cap management, and player development.',
    },
  ];

  const currentCategoryNodes = COACH_SKILL_NODES.filter(n => n.category === selectedCategory).sort((a, b) => a.tier - b.tier);

  const isNodeUnlocked = (node: CoachSkillNode) => !!coach.skills[node.id];

  const canUnlockNode = (node: CoachSkillNode) => {
    if (isNodeUnlocked(node)) return false;
    if (coach.skillPoints < node.cost) return false;
    if (node.prerequisiteId && !coach.skills[node.prerequisiteId]) return false;
    return true;
  };

  const handleUnlockClick = (node: CoachSkillNode) => {
    if (canUnlockNode(node)) {
      onUpgradeSkill(node.id, node.cost);
      setSelectedNode({ ...node, unlocked: true });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Coach Header / Progression Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center font-black text-2xl text-white shadow-lg border border-blue-400/30">
            {coach.skillRating}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black text-white">{coach.name}</h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                Level {coach.level}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Archetype: <span className="text-slate-200 font-semibold">{coach.archetype}</span> • Coach Overall Rating: <strong className="text-amber-400">{coach.skillRating} OVR</strong>
            </p>
          </div>
        </div>

        {/* Skill Points Pool */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl px-5 py-3 flex items-center gap-3 shadow-inner">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
            <Zap className="w-5 h-5 text-amber-400 fill-amber-400" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Available Skill Points</div>
            <div className="text-xl font-black text-amber-400">
              {coach.skillPoints} PTS
            </div>
          </div>
        </div>
      </div>

      {/* Category Selection Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {categories.map(cat => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id);
                const firstNode = COACH_SKILL_NODES.find(n => n.category === cat.id);
                if (firstNode) setSelectedNode(firstNode);
              }}
              className={`p-3 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'bg-blue-600 border-blue-400 text-white shadow-lg'
                  : 'bg-slate-900 border-slate-800 hover:bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2 font-black text-sm">
                {cat.icon}
                <span>{cat.label}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Description Banner */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300">
        <strong>Branch Focus:</strong> {categories.find(c => c.id === selectedCategory)?.desc}
      </div>

      {/* Skill Tree Nodes Display & Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Tiered Nodes (Tiers 1 to 5) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Progression Track (Tier 1 through Tier 5)
          </div>

          <div className="space-y-3">
            {currentCategoryNodes.map((node, index) => {
              const unlocked = isNodeUnlocked(node);
              const canUnlock = canUnlockNode(node);
              const isSelected = selectedNode?.id === node.id;
              const hasPrereq = node.prerequisiteId ? coach.skills[node.prerequisiteId] : true;

              return (
                <div key={node.id} className="relative">
                  {/* Visual connector line between nodes */}
                  {index > 0 && (
                    <div className="absolute -top-3 left-6 w-[2px] h-3 bg-slate-700" />
                  )}

                  <div
                    onClick={() => setSelectedNode(node)}
                    className={`rounded-2xl p-4 border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                      isSelected
                        ? 'bg-slate-800 border-blue-500 shadow-xl ring-1 ring-blue-500/50'
                        : unlocked
                        ? 'bg-slate-900/90 border-emerald-500/40 hover:border-emerald-500/70'
                        : canUnlock
                        ? 'bg-slate-900 border-amber-500/50 hover:border-amber-400'
                        : 'bg-slate-950/60 border-slate-800/80 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm ${
                        unlocked
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50'
                          : canUnlock
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/50 animate-pulse'
                          : 'bg-slate-800 text-slate-500 border border-slate-700'
                      }`}>
                        {unlocked ? (
                          <Check className="w-5 h-5 text-emerald-400" />
                        ) : canUnlock ? (
                          <Zap className="w-5 h-5 text-amber-400" />
                        ) : (
                          <Lock className="w-4 h-4 text-slate-500" />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-black uppercase text-blue-400">
                            Tier {node.tier}
                          </span>
                          <span className="text-sm font-extrabold text-white">
                            {node.name}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 leading-tight">
                          {node.effectDescription}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {unlocked ? (
                        <span className="text-xs font-black text-emerald-400 bg-emerald-950/50 px-2.5 py-1 rounded-lg border border-emerald-800">
                          Active
                        </span>
                      ) : (
                        <div className="text-xs font-black text-amber-400">
                          {node.cost} PTS
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Node Inspector / Upgrade Panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 h-fit sticky top-20">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Ability Inspection
          </div>

          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <span className="text-xs font-black px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Tier {selectedNode.tier} • {selectedNode.category.toUpperCase()}
                </span>
                <h3 className="text-xl font-black text-white mt-1.5">{selectedNode.name}</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  {selectedNode.description}
                </p>
              </div>

              {/* In-Game Effect */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Unlocks In-Game:</span>
                </div>
                <div className="text-xs text-slate-200 font-semibold leading-relaxed">
                  {selectedNode.effectDescription}
                </div>
              </div>

              {/* Unlock Action Button */}
              {isNodeUnlocked(selectedNode) ? (
                <div className="bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 rounded-xl p-3 text-center text-xs font-bold flex items-center justify-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Ability Mastered & Active</span>
                </div>
              ) : canUnlockNode(selectedNode) ? (
                <button
                  onClick={() => handleUnlockClick(selectedNode)}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm py-3 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 hover:scale-[1.02]"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Unlock for {selectedNode.cost} Skill Points</span>
                </button>
              ) : (
                <div className="bg-slate-800 border border-slate-700 text-slate-400 rounded-xl p-3 text-center text-xs space-y-1">
                  <div className="font-bold text-slate-300">Locked</div>
                  <div>
                    {selectedNode.prerequisiteId && !coach.skills[selectedNode.prerequisiteId] 
                      ? 'Requires previous tier ability in this branch.' 
                      : `Requires ${selectedNode.cost} Skill Points (You have ${coach.skillPoints}). Win games to earn XP!`}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-500 text-center py-8">
              Select an ability node to inspect its details.
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

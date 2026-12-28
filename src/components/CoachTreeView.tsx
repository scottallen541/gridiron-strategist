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
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-[2px] bg-[#14171A] text-[#FAFBF9] flex flex-col items-center justify-center border border-[#1C2127]">
            <span className="font-tech text-[8px] uppercase text-[#C8D0C5] leading-none">RTG</span>
            <span className="font-display text-2xl font-bold leading-none mt-0.5">{coach.skillRating}</span>
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-3xl font-bold text-[#14171A] leading-none">{coach.name}</h2>
              <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8]">
                LEVEL {coach.level}
              </span>
            </div>
            <p className="font-tech text-xs text-[#4E565E] mt-1">
              ARCHETYPE: <span className="text-[#14171A] font-bold uppercase">{coach.archetype}</span> // DIFFICULTY: <strong className="text-[#C81E35] uppercase">{coach.difficulty || 'MEDIUM'}</strong> // XP TO NEXT PT: <strong className="text-[#1D4ED8]">{coach.xp} / {coach.xpToNextLevel}</strong>
            </p>
          </div>
        </div>

        {/* Skill Points Pool */}
        <div className="bg-[#F2F4F0] border-[1.5px] border-[#1C2127] rounded-[2px] px-5 py-2.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-[2px] bg-[#C81E35] text-[#FAFBF9] flex items-center justify-center">
            <Zap className="w-5 h-5 text-[#FAFBF9] fill-current" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[#4E565E]">Available Skill Points</div>
            <div className="text-xl font-black text-[#B45309]">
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
              className={`p-3 rounded-[2px] border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-[#FAFBF9] shadow-[3px_3px_0_rgba(20,23,26,0.07)]'
                  : 'bg-[#FAFBF9] border-[#1C2127] hover:bg-[#F2F4F0] text-[#4E565E] hover:text-[#14171A]'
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
      <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-3.5 text-xs text-[#14171A]">
        <strong>Branch Focus:</strong> {categories.find(c => c.id === selectedCategory)?.desc}
      </div>

      {/* Skill Tree Nodes Display & Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Tiered Nodes (Tiers 1 to 5) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">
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
                    <div className="absolute -top-3 left-6 w-[2px] h-3 bg-[#E7EBE4]" />
                  )}

                  <div
                    onClick={() => setSelectedNode(node)}
                    className={`rounded-[2px] p-4 border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                      isSelected
                        ? 'bg-[#F2F4F0] border-blue-500 shadow-[3px_3px_0_rgba(20,23,26,0.07)] ring-1 ring-blue-500/50'
                        : unlocked
                        ? 'bg-[#FAFBF9] border-emerald-500/40 hover:border-emerald-500/70'
                        : canUnlock
                        ? 'bg-[#FAFBF9] border-amber-500/50 hover:border-amber-400'
                        : 'bg-[#E7EBE4] border-[#1C2127]/35 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`w-11 h-11 rounded-[2px] flex items-center justify-center font-black text-sm ${
                        unlocked
                          ? 'bg-emerald-500/20 text-[#15803D] border border-emerald-500/50'
                          : canUnlock
                          ? 'bg-amber-500/20 text-[#B45309] border border-amber-500/50 animate-pulse'
                          : 'bg-[#F2F4F0] text-[#737D87] border border-[#C8D0C5]'
                      }`}>
                        {unlocked ? (
                          <Check className="w-5 h-5 text-[#15803D]" />
                        ) : canUnlock ? (
                          <Zap className="w-5 h-5 text-[#B45309]" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#737D87]" />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-black uppercase text-[#1D4ED8]">
                            Tier {node.tier}
                          </span>
                          <span className="text-sm font-extrabold text-[#14171A]">
                            {node.name}
                          </span>
                        </div>
                        <div className="text-xs text-[#14171A] leading-tight">
                          {node.effectDescription}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {unlocked ? (
                        <span className="text-xs font-black text-[#15803D] bg-[#15803D]/8 px-2.5 py-1 rounded-lg border border-[#15803D]/50">
                          Active
                        </span>
                      ) : (
                        <div className="text-xs font-black text-[#B45309]">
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
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] space-y-4 h-fit sticky top-20">
          <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">
            Ability Inspection
          </div>

          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <span className="text-xs font-black px-2 py-0.5 rounded bg-blue-500/20 text-[#1D4ED8] border border-blue-500/30">
                  Tier {selectedNode.tier} • {selectedNode.category.toUpperCase()}
                </span>
                <h3 className="text-xl font-black text-[#14171A] mt-1.5">{selectedNode.name}</h3>
                <p className="text-xs text-[#4E565E] mt-2 leading-relaxed">
                  {selectedNode.description}
                </p>
              </div>

              {/* In-Game Effect */}
              <div className="bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-[#15803D] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Unlocks In-Game:</span>
                </div>
                <div className="text-xs text-[#14171A] font-semibold leading-relaxed">
                  {selectedNode.effectDescription}
                </div>
              </div>

              {/* Unlock Action Button */}
              {isNodeUnlocked(selectedNode) ? (
                <div className="bg-[#15803D]/8 border border-emerald-500/40 text-[#15803D] rounded-[2px] p-3 text-center text-xs font-bold flex items-center justify-center gap-2">
                  <Check className="w-4 h-4 text-[#15803D]" />
                  <span>Ability Mastered & Active</span>
                </div>
              ) : canUnlockNode(selectedNode) ? (
                <button
                  onClick={() => handleUnlockClick(selectedNode)}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm py-3 rounded-[2px] transition-all shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex items-center justify-center gap-2 hover:scale-[1.02]"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Unlock for {selectedNode.cost} Skill Points</span>
                </button>
              ) : (
                <div className="bg-[#F2F4F0] border border-[#C8D0C5] text-[#4E565E] rounded-[2px] p-3 text-center text-xs space-y-1">
                  <div className="font-bold text-[#14171A]">Locked</div>
                  <div>
                    {selectedNode.prerequisiteId && !coach.skills[selectedNode.prerequisiteId] 
                      ? 'Requires previous tier ability in this branch.' 
                      : `Requires ${selectedNode.cost} Skill Points (You have ${coach.skillPoints}). Win games to earn XP!`}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-[#737D87] text-center py-8">
              Select an ability node to inspect its details.
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

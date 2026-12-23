import React from 'react';
import { 
  LayoutDashboard, 
  Tv, 
  ClipboardList, 
  PlayCircle, 
  Users, 
  Repeat, 
  GraduationCap, 
  Trophy, 
  ShieldAlert,
  Calendar
} from 'lucide-react';

export type NavTab = 
  | 'dashboard'
  | 'scouting'
  | 'gameplan'
  | 'gameday'
  | 'roster'
  | 'trade'
  | 'draft'
  | 'standings'
  | 'coachTree'
  | 'offseason';

interface NavigationProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  unlockedScoutingTier: number;
  availableSkillPoints: number;
  isGameplanReady: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  unlockedScoutingTier,
  availableSkillPoints,
  isGameplanReady,
}) => {
  const tabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: React.ReactNode }[] = [
    {
      id: 'dashboard',
      label: 'Hub',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'scouting',
      label: 'Opponent Film',
      icon: <Tv className="w-4 h-4" />,
      badge: (
        <span className="text-[10px] px-1.5 py-0.2 rounded-full font-extrabold bg-blue-500/20 text-blue-400 border border-blue-500/30">
          T{unlockedScoutingTier}
        </span>
      ),
    },
    {
      id: 'gameplan',
      label: 'Gameplan',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: !isGameplanReady ? (
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
      ) : undefined,
    },
    {
      id: 'gameday',
      label: 'Game Day',
      icon: <PlayCircle className="w-4 h-4 text-emerald-400" />,
      badge: (
        <span className="text-[10px] px-1.5 py-0.2 rounded font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
          LIVE
        </span>
      ),
    },
    {
      id: 'roster',
      label: 'Roster',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'trade',
      label: 'Trades',
      icon: <Repeat className="w-4 h-4" />,
    },
    {
      id: 'draft',
      label: 'Draft',
      icon: <GraduationCap className="w-4 h-4" />,
    },
    {
      id: 'standings',
      label: 'Standings',
      icon: <Trophy className="w-4 h-4" />,
    },
    {
      id: 'coachTree',
      label: 'Skill Tree',
      icon: <ShieldAlert className="w-4 h-4 text-amber-400" />,
      badge: availableSkillPoints > 0 ? (
        <span className="text-[10px] px-1.5 py-0.2 rounded-full font-black bg-amber-500 text-slate-950">
          +{availableSkillPoints}
        </span>
      ) : undefined,
    },
    {
      id: 'offseason',
      label: 'Off-Season',
      icon: <Calendar className="w-4 h-4 text-indigo-400" />,
      badge: (
        <span className="text-[10px] px-1.5 py-0.2 rounded font-black bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
          6 STAGES
        </span>
      ),
    },
  ];

  return (
    <nav className="bg-slate-900/90 backdrop-blur border-b border-slate-800 text-slate-300">
      <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 overflow-x-auto scrollbar-none py-1.5">
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-extrabold'
                  : 'hover:bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

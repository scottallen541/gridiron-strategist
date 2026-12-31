import React from 'react';
import {
  LayoutDashboard,
  Tv,
  ClipboardList,
  PlayCircle,
  Users,
  Repeat,
  GraduationCap,
  Newspaper,
  ShieldAlert,
  Calendar,
  Trophy,
} from 'lucide-react';
import { SeasonPhase } from '../engine/seasonRecapEngine';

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
  | 'recap'
  | 'offseason';

interface NavigationProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  unlockedScoutingTier: number;
  availableSkillPoints: number;
  pendingPlayerUpgrades?: number;
  isGameplanReady: boolean;
  seasonPhase?: SeasonPhase;
  unclaimedSeasonDev?: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  unlockedScoutingTier,
  availableSkillPoints,
  pendingPlayerUpgrades = 0,
  isGameplanReady,
  seasonPhase = 'regular',
  unclaimedSeasonDev = false,
}) => {
  const showRecapTab = seasonPhase === 'playoffs' || seasonPhase === 'season_recap' || seasonPhase === 'offseason';
  const tabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: string; badgeTone?: 'blue' | 'red' | 'green' }[] = [
    { id: 'dashboard', label: 'Hub', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: 'scouting', label: 'Film Room', icon: <Tv className="w-3.5 h-3.5" />, badge: `T${unlockedScoutingTier}`, badgeTone: 'blue' },
    { id: 'gameplan', label: 'Gameplan', icon: <ClipboardList className="w-3.5 h-3.5" />, badge: !isGameplanReady ? 'SET' : undefined, badgeTone: 'red' },
    { id: 'gameday', label: 'Game Day', icon: <PlayCircle className="w-3.5 h-3.5" />, badge: 'SIM', badgeTone: 'green' },
    { id: 'roster', label: 'Roster', icon: <Users className="w-3.5 h-3.5" />, badge: pendingPlayerUpgrades > 0 ? `+${pendingPlayerUpgrades} UP` : undefined, badgeTone: 'green' },
    { id: 'trade', label: 'Trades', icon: <Repeat className="w-3.5 h-3.5" /> },
    { id: 'draft', label: 'Draft', icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'standings', label: 'League News', icon: <Newspaper className="w-3.5 h-3.5" /> },
    { id: 'coachTree', label: 'Skill Tree', icon: <ShieldAlert className="w-3.5 h-3.5" />, badge: availableSkillPoints > 0 ? `+${availableSkillPoints}` : undefined, badgeTone: 'red' },
    ...(showRecapTab
      ? [
          {
            id: 'recap' as NavTab,
            label: seasonPhase === 'playoffs' ? 'Playoffs' : 'Season Recap',
            icon: <Trophy className="w-3.5 h-3.5" />,
            badge: seasonPhase === 'playoffs' ? 'LIVE' : unclaimedSeasonDev ? 'DEV!' : 'DONE',
            badgeTone: (seasonPhase === 'playoffs' || unclaimedSeasonDev ? 'red' : 'green') as 'blue' | 'red' | 'green',
          },
        ]
      : []),
    {
      id: 'offseason',
      label: 'Off-Season',
      icon: <Calendar className="w-3.5 h-3.5" />,
      badge: seasonPhase === 'offseason' ? 'LIVE' : 'LOCKED',
      badgeTone: seasonPhase === 'offseason' ? 'green' : 'blue',
    },
  ];

  return (
    <nav className="bg-[#E7EBE4] border-b-[1.5px] border-[#1C2127] text-[#14171A]">
      <div className="max-w-7xl mx-auto px-4 flex items-center gap-1.5 overflow-x-auto py-2">
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          const badgeColors = isActive
            ? 'bg-[#FAFBF9] text-[#14171A] border-[#FAFBF9]'
            : tab.badgeTone === 'red'
              ? 'bg-[#C81E35]/10 text-[#C81E35] border-[#C81E35]/40'
              : tab.badgeTone === 'green'
                ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/40'
                : 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]/40';

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border font-heading text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#14171A] text-[#FAFBF9] border-[#14171A] shadow-[2px_2px_0_rgba(200,30,53,0.45)]'
                  : 'bg-[#FAFBF9] text-[#14171A] border-[#1C2127]/35 hover:border-[#1C2127] hover:bg-[#F2F4F0]'
              }`}
            >
              <span className={isActive ? 'text-[#FAFBF9]' : 'text-[#4E565E]'}>{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.badge && (
                <span className={`font-tech text-[9px] font-bold px-1 py-0.2 rounded-[1px] border ${badgeColors}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

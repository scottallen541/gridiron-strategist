export type LeagueNewsCategory = 'headline' | 'transaction' | 'award' | 'upset';

export interface LeagueNewsItem {
  id: string;
  week: number;
  seasonYear: number;
  category: LeagueNewsCategory;
  badge: string;
  headline: string;
  summary: string;
  teamIds: string[];
  playerName?: string;
}

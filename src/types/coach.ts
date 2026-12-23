export type CoachArchetype = 
  | 'Film Study Savant'
  | 'Offensive Architect'
  | 'Defensive Mastermind'
  | 'Player Developer';

export type SkillCategory = 'scouting' | 'gameprep' | 'tactics' | 'leadership';

export interface CoachSkillNode {
  id: string;
  name: string;
  category: SkillCategory;
  tier: number; // 1 to 5
  cost: number; // skill points
  description: string;
  effectDescription: string;
  icon: string;
  prerequisiteId?: string;
  unlocked: boolean;
}

export type GameDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface CoachProfile {
  id: string;
  name: string;
  archetype: CoachArchetype;
  difficulty?: GameDifficulty;
  level: number;
  xp: number;
  xpToNextLevel: number;
  skillPoints: number;
  skillRating: number; // 60 - 99 overall coach rating
  skills: Record<string, boolean>; // skillId -> isUnlocked
  stats: {
    gamesCoached: number;
    wins: number;
    losses: number;
    ties: number;
    playoffWins: number;
    championships: number;
    coachOfYearAwards: number;
    gameplanMasteryBadges: number;
  };
}

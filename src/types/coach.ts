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
  /** What UI control, intel tier, or feature this node unlocks */
  controlUnlock?: string;
  /** Tangible on-field simulation or GM economic bonus granted */
  onFieldBenefit?: string;
  icon: string;
  prerequisiteId?: string;
  unlocked: boolean;
}

export function getMaxInstallSlots(skills?: Record<string, boolean>): number {
  if (!skills) return 1;
  if (skills['prep_t5']) return 5;
  if (skills['prep_t4']) return 4;
  if (skills['prep_t3']) return 3;
  if (skills['prep_t2']) return 2;
  return 1;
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

import React, { useState } from 'react';
import { Team } from '../types/team';
import { getTeamLogoUrl } from '../utils/teamLogos';

interface TeamLogoProps {
  team: Pick<Team, 'id' | 'name' | 'abbreviation' | 'colors'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamLogoProps['size']>, string> = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-16 h-16 text-base',
  '2xl': 'w-20 h-20 text-xl',
};

export const TeamLogo: React.FC<TeamLogoProps> = ({ team, size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const sizeClass = SIZE_CLASSES[size];

  if (failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 flex items-center justify-center font-display font-bold border border-[#1C2127] rounded-[2px] select-none ${className}`}
        style={{ backgroundColor: team.colors.primary, color: '#FAFBF9' }}
        title={team.name}
      >
        {team.abbreviation}
      </div>
    );
  }

  return (
    <img
      src={getTeamLogoUrl(team.id)}
      alt={`${team.name} logo`}
      title={team.name}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 object-contain select-none ${className}`}
    />
  );
};

interface TeamWatermarkProps {
  team: Pick<Team, 'id' | 'name' | 'abbreviation' | 'colors'>;
  className?: string;
  opacity?: number;
}

/**
 * Supersized faded NFL team logo watermark embedded into playbook sheets and field canvases.
 */
export const TeamWatermark: React.FC<TeamWatermarkProps> = ({
  team,
  className = '',
  opacity = 0.065,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none font-display font-bold tracking-tighter text-[#14171A] ${className}`}
        style={{ opacity }}
      >
        {team.abbreviation}
      </div>
    );
  }

  return (
    <img
      src={getTeamLogoUrl(team.id)}
      alt=""
      aria-hidden="true"
      onError={() => setFailed(true)}
      className={`pointer-events-none select-none object-contain grayscale contrast-125 ${className}`}
      style={{ opacity }}
    />
  );
};

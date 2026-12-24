/**
 * Official NFL team logo URL mapping (all 32 teams).
 * Uses ESPN's transparent high-resolution 500px PNG team crests.
 */
const ESPN_LOGO_SLUG_OVERRIDES: Record<string, string> = {
  was: 'wsh',
};

export function getTeamLogoUrl(teamId: string): string {
  const normalized = (teamId || 'kc').toLowerCase();
  const slug = ESPN_LOGO_SLUG_OVERRIDES[normalized] || normalized;
  return `https://a.espncdn.com/i/teamlogos/nfl/500/${slug}.png`;
}

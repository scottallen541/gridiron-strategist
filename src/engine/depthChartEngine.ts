import { Player, PlayerAttributes, Position } from '../types/player';
import { Team } from '../types/team';

export const ALL_DEPTH_POSITIONS: Position[] = [
  'QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C',
  'EDGE', 'DT', 'LB', 'CB', 'FS', 'SS',
  'K', 'P',
];

/** Default visible slots per position on the Editable Depth Chart */
export const DEPTH_CHART_SLOT_COUNTS: Record<Position, number> = {
  QB: 3,
  RB: 3,
  FB: 2,
  WR: 5,
  TE: 3,
  OT: 4,
  OG: 4,
  C: 2,
  EDGE: 4,
  DT: 4,
  LB: 4,
  CB: 5,
  FS: 2,
  SS: 2,
  K: 1,
  P: 1,
};

function clampRating(val: number): number {
  return Math.max(40, Math.min(99, Math.round(val)));
}

/**
 * Computes a player's projected rating at ANY target NFL position strictly from their
 * unchanged granular attributes (used to rank dropdown candidates highest-first).
 */
export function computePositionFitRating(
  position: Position,
  a: PlayerAttributes,
  naturalPosition?: Position,
  naturalOverall?: number
): number {
  const spd = a.speed ?? 65;
  const str = a.strength ?? 65;
  const agi = a.agility ?? 65;
  const awr = a.awareness ?? 65;

  let raw: number;
  switch (position) {
    case 'QB':
      raw =
        (a.throwAccuracy ?? 45) * 0.38 +
        (a.throwPower ?? 45) * 0.22 +
        awr * 0.28 +
        spd * 0.06 +
        agi * 0.06;
      break;
    case 'RB':
      raw =
        spd * 0.24 +
        (a.breakTackle ?? 45) * 0.23 +
        agi * 0.18 +
        (a.carrying ?? 50) * 0.15 +
        (a.catching ?? 45) * 0.10 +
        awr * 0.10;
      break;
    case 'FB':
      raw =
        (a.runBlock ?? 42) * 0.28 +
        awr * 0.22 +
        str * 0.16 +
        (a.passBlock ?? 42) * 0.12 +
        (a.catching ?? 45) * 0.10 +
        (a.breakTackle ?? 48) * 0.06 +
        spd * 0.06 +
        6;
      break;
    case 'WR':
      raw =
        (a.routeRunning ?? 42) * 0.32 +
        (a.catching ?? 42) * 0.28 +
        spd * 0.22 +
        agi * 0.10 +
        awr * 0.08;
      break;
    case 'TE':
      raw =
        (a.catching ?? 42) * 0.26 +
        (a.routeRunning ?? 42) * 0.20 +
        (a.runBlock ?? 42) * 0.22 +
        str * 0.14 +
        spd * 0.10 +
        awr * 0.08;
      break;
    case 'OT':
      raw =
        (a.passBlock ?? 38) * 0.40 +
        (a.runBlock ?? 38) * 0.34 +
        str * 0.16 +
        awr * 0.10;
      break;
    case 'OG':
      raw =
        (a.runBlock ?? 38) * 0.40 +
        (a.passBlock ?? 38) * 0.32 +
        str * 0.18 +
        awr * 0.10;
      break;
    case 'C':
      raw =
        (a.passBlock ?? 38) * 0.35 +
        (a.runBlock ?? 38) * 0.35 +
        str * 0.14 +
        awr * 0.16;
      break;
    case 'EDGE':
      raw =
        (a.passRush ?? 35) * 0.38 +
        (a.blockShedding ?? 38) * 0.22 +
        spd * 0.16 +
        str * 0.12 +
        (a.tackle ?? 40) * 0.12;
      break;
    case 'DT':
      raw =
        (a.blockShedding ?? 38) * 0.34 +
        (a.passRush ?? 35) * 0.26 +
        str * 0.24 +
        (a.tackle ?? 40) * 0.16;
      break;
    case 'LB':
      raw =
        (a.tackle ?? 40) * 0.28 +
        (a.blockShedding ?? 38) * 0.20 +
        (a.zoneCoverage ?? 35) * 0.18 +
        spd * 0.14 +
        (a.hitPower ?? 40) * 0.10 +
        awr * 0.10;
      break;
    case 'CB':
      raw =
        (a.manCoverage ?? 32) * 0.34 +
        (a.zoneCoverage ?? 32) * 0.30 +
        spd * 0.20 +
        agi * 0.08 +
        awr * 0.08;
      break;
    case 'FS':
      raw =
        (a.zoneCoverage ?? 32) * 0.36 +
        (a.manCoverage ?? 32) * 0.20 +
        spd * 0.18 +
        (a.tackle ?? 40) * 0.14 +
        awr * 0.12;
      break;
    case 'SS':
      raw =
        (a.zoneCoverage ?? 32) * 0.28 +
        (a.tackle ?? 40) * 0.24 +
        (a.hitPower ?? 40) * 0.16 +
        (a.manCoverage ?? 32) * 0.14 +
        spd * 0.10 +
        awr * 0.08;
      break;
    case 'K':
    case 'P':
      raw =
        (a.kickPower ?? 25) * 0.52 +
        (a.kickAccuracy ?? 25) * 0.42 +
        awr * 0.06;
      break;
  }

  // If evaluating at the player's natural position, keep their authentic overall rating cleanly aligned
  if (naturalPosition && naturalPosition === position && naturalOverall !== undefined) {
    return clampRating(naturalOverall);
  }

  // Slight FB mass/blocking affinity so genuine power backs & blocking TEs float naturally to the top of FB rankings
  if (position === 'FB' && naturalPosition && (naturalPosition === 'TE' || naturalPosition === 'RB')) {
    raw += 3.5;
  }

  return clampRating(raw);
}

export interface DepthChartCandidate {
  player: Player;
  slotRating: number;
  isNatural: boolean;
}

/**
 * Returns EVERY player on the roster ranked highest-first for `pos` so any depth chart slot
 * can be filled with any player via dropdown.
 */
export function getRankedCandidatesForPosition(
  roster: Player[],
  pos: Position
): DepthChartCandidate[] {
  return roster
    .map(player => ({
      player,
      slotRating: computePositionFitRating(pos, player.attributes, player.position, player.overall),
      isNatural: player.position === pos,
    }))
    .sort((a, b) => {
      if (b.slotRating !== a.slotRating) return b.slotRating - a.slotRating;
      if (a.isNatural !== b.isNatural) return a.isNatural ? -1 : 1;
      return b.player.overall - a.player.overall;
    });
}

/**
 * Builds the default depth chart for a roster.
 * Special NFL rule for FB:
 * - Natural FBs sit at the top of the FB depth chart.
 * - If a team does NOT have a natural FB (or needs a FB2), backup TEs or backup RBs
 *   (depthChartOrder >= 2) automatically sit on the FB depth chart, ranked highest first!
 */
export function buildDefaultDepthChart(roster: Player[]): Record<Position, string[]> {
  const chart = {} as Record<Position, string[]>;

  // First build non-FB positions cleanly so we know who the backup TEs and backup RBs are
  for (const pos of ALL_DEPTH_POSITIONS) {
    if (pos === 'FB') continue;
    const naturals = roster
      .filter(p => p.position === pos)
      .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall);

    const targetCount = Math.max(DEPTH_CHART_SLOT_COUNTS[pos], naturals.length);
    const ids = naturals.map(p => p.id);

    // If a position has 0 natural players on the roster, auto-fill slot #1 with best overall fit
    if (ids.length === 0 && roster.length > 0) {
      const bestFit = getRankedCandidatesForPosition(roster, pos)[0];
      if (bestFit) ids.push(bestFit.player.id);
    }

    chart[pos] = ids.slice(0, Math.max(targetCount, ids.length));
  }

  // Now populate FB: natural FBs first, then backup TE / backup RB (depth >= 2), then any TE/RB fallback
  const naturalFbs = roster
    .filter(p => p.position === 'FB')
    .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall);

  const fbIds: string[] = naturalFbs.map(p => p.id);
  const usedFb = new Set(fbIds);

  if (fbIds.length < DEPTH_CHART_SLOT_COUNTS.FB) {
    const teStarterId = chart.TE?.[0];
    const rbStarterId = chart.RB?.[0];

    // Primary fallback: backup TE or backup RB (not the #1 starting TE or #1 starting RB)
    const backupTeOrRb = roster
      .filter(
        p =>
          !usedFb.has(p.id) &&
          ((p.position === 'TE' && p.id !== teStarterId) ||
            (p.position === 'RB' && p.id !== rbStarterId))
      )
      .map(p => ({
        player: p,
        score: computePositionFitRating('FB', p.attributes, p.position, p.overall),
      }))
      .sort((a, b) => b.score - a.score || b.player.overall - a.player.overall);

    for (const cand of backupTeOrRb) {
      if (fbIds.length >= DEPTH_CHART_SLOT_COUNTS.FB) break;
      fbIds.push(cand.player.id);
      usedFb.add(cand.player.id);
    }

    // Secondary fallback if team only carries 1 TE & 1 RB: any remaining TE or RB
    if (fbIds.length < DEPTH_CHART_SLOT_COUNTS.FB) {
      const anyTeOrRb = roster
        .filter(p => !usedFb.has(p.id) && (p.position === 'TE' || p.position === 'RB'))
        .map(p => ({
          player: p,
          score: computePositionFitRating('FB', p.attributes, p.position, p.overall),
        }))
        .sort((a, b) => b.score - a.score || b.player.overall - a.player.overall);

      for (const cand of anyTeOrRb) {
        if (fbIds.length >= DEPTH_CHART_SLOT_COUNTS.FB) break;
        fbIds.push(cand.player.id);
        usedFb.add(cand.player.id);
      }
    }
  }

  chart.FB = fbIds;
  return chart;
}

/**
 * Resolves the live ordered Player[] for a given depth chart position on a team,
 * honoring custom out-of-position assignments while seamlessly falling back to defaults.
 */
export function getDepthChartPlayers(team: Team, pos: Position): Player[] {
  const byId = new Map(team.roster.map(p => [p.id, p]));
  const customIds = team.depthChart?.[pos];

  if (customIds && customIds.length > 0) {
    const resolved: Player[] = [];
    const seen = new Set<string>();
    for (const id of customIds) {
      const p = byId.get(id);
      if (p && !seen.has(p.id)) {
        resolved.push(p);
        seen.add(p.id);
      }
    }
    // Append any newly acquired natural players at this position that aren't in customIds yet
    const extraNaturals = team.roster
      .filter(p => p.position === pos && !seen.has(p.id))
      .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall);
    for (const p of extraNaturals) {
      resolved.push(p);
      seen.add(p.id);
    }
    if (resolved.length > 0) return resolved;
  }

  const defaults = buildDefaultDepthChart(team.roster);
  return (defaults[pos] || [])
    .map(id => byId.get(id))
    .filter((p): p is Player => Boolean(p));
}

/**
 * Returns the full resolved depth chart (player IDs) for a team, ensuring every position is valid.
 */
export function ensureTeamDepthChart(team: Team): Record<Position, string[]> {
  const defaults = buildDefaultDepthChart(team.roster);
  const byId = new Map(team.roster.map(p => [p.id, p]));
  const merged = {} as Record<Position, string[]>;

  for (const pos of ALL_DEPTH_POSITIONS) {
    const custom = team.depthChart?.[pos];
    if (custom && custom.length > 0) {
      const valid = custom.filter(id => byId.has(id));
      const seen = new Set(valid);
      // Keep any newly added natural players visible at bottom of their position
      const extras = team.roster
        .filter(p => p.position === pos && !seen.has(p.id))
        .sort((a, b) => a.depthChartOrder - b.depthChartOrder || b.overall - a.overall)
        .map(p => p.id);
      const combined = [...valid, ...extras];
      merged[pos] = combined.length > 0 ? combined : defaults[pos];
    } else {
      merged[pos] = defaults[pos];
    }
  }

  return merged;
}

function syncNaturalDepthOrders(roster: Player[], depthChart: Record<Position, string[]>): Player[] {
  const orderById = new Map<string, number>();
  for (const pos of ALL_DEPTH_POSITIONS) {
    const ids = depthChart[pos] || [];
    let naturalRank = 1;
    for (const id of ids) {
      const p = roster.find(x => x.id === id);
      if (p && p.position === pos) {
        orderById.set(p.id, naturalRank++);
      }
    }
  }
  return roster.map(p => {
    const ord = orderById.get(p.id);
    return ord !== undefined ? { ...p, depthChartOrder: ord } : p;
  });
}

/**
 * Assigns ANY player on the roster to `pos` at `slotIndex` (0-based).
 * If that player already appears at another slot in the same `pos` list, swaps them cleanly.
 */
export function assignPlayerToDepthSlot(
  team: Team,
  pos: Position,
  slotIndex: number,
  playerId: string
): Team {
  const chart = ensureTeamDepthChart(team);
  const list = [...(chart[pos] || [])];
  const existingIdx = list.indexOf(playerId);

  if (existingIdx === slotIndex) return team;

  // Pad list up to slotIndex if assigning beyond current length
  while (list.length <= slotIndex) {
    list.push('');
  }

  if (existingIdx >= 0) {
    const displaced = list[slotIndex];
    list[slotIndex] = playerId;
    if (displaced) {
      list[existingIdx] = displaced;
    } else {
      list.splice(existingIdx, 1);
    }
  } else {
    list[slotIndex] = playerId;
  }

  const cleaned = list.filter(Boolean);
  const nextChart: Record<Position, string[]> = {
    ...chart,
    [pos]: cleaned,
  };
  const nextRoster = syncNaturalDepthOrders(team.roster, nextChart);

  return {
    ...team,
    roster: nextRoster,
    depthChart: nextChart,
  };
}

/**
 * Moves a slot up or down inside a position's depth chart list.
 */
export function moveDepthChartSlot(
  team: Team,
  pos: Position,
  slotIndex: number,
  direction: 'up' | 'down'
): Team {
  const chart = ensureTeamDepthChart(team);
  const list = [...(chart[pos] || [])];
  const swapIdx = direction === 'up' ? slotIndex - 1 : slotIndex + 1;
  if (swapIdx < 0 || swapIdx >= list.length) return team;

  [list[slotIndex], list[swapIdx]] = [list[swapIdx], list[slotIndex]];
  const nextChart: Record<Position, string[]> = {
    ...chart,
    [pos]: list,
  };
  const nextRoster = syncNaturalDepthOrders(team.roster, nextChart);

  return {
    ...team,
    roster: nextRoster,
    depthChart: nextChart,
  };
}

/**
 * Changes a player's listed NFL position while keeping ALL individual skill ratings/attributes 100% identical
 * and recalculating their Overall (OVR) cleanly for the new position.
 * Automatically updates depthChartOrder & places the player cleanly onto their new position depth chart.
 */
export function changePlayerPosition(
  team: Team,
  playerId: string,
  newPosition: Position
): Team {
  const target = team.roster.find(p => p.id === playerId);
  if (!target || target.position === newPosition) return team;

  const oldPosition = target.position;
  // Individual skill ratings (attributes) stay 100% identical; Overall recalculates for the new position!
  const newOverall = computePositionFitRating(newPosition, target.attributes);
  const upsideGap = Math.max(0, target.potential - target.overall);
  const newPotential = Math.max(newOverall, Math.min(99, newOverall + upsideGap));

  const updatedRoster = team.roster.map(p =>
    p.id === playerId
      ? {
          ...p,
          position: newPosition,
          overall: newOverall,
          potential: newPotential,
        }
      : p
  );

  const chart = ensureTeamDepthChart({ ...team, roster: updatedRoster });

  // Remove from old position's depth list if present (leaving fallback if old position becomes empty)
  const oldList = (chart[oldPosition] || []).filter(id => id !== playerId);
  const defaults = buildDefaultDepthChart(updatedRoster);
  chart[oldPosition] = oldList.length > 0 ? oldList : defaults[oldPosition];

  // Re-insert into new position's depth list sorted by natural status + new position OVR
  const newList = (chart[newPosition] || []).filter(id => id !== playerId);
  let insertAt = newList.length;
  for (let i = 0; i < newList.length; i++) {
    const existing = updatedRoster.find(p => p.id === newList[i]);
    if (!existing) continue;
    const existingIsNatural = existing.position === newPosition;
    const existingRating = computePositionFitRating(newPosition, existing.attributes, existing.position, existing.overall);
    if (!existingIsNatural || newOverall > existingRating) {
      insertAt = i;
      break;
    }
  }
  newList.splice(insertAt, 0, playerId);
  chart[newPosition] = newList;

  // If oldPosition was FB and no natural FB remains, restore backup TE/RB fallback cleanly
  if (oldPosition === 'FB' && chart.FB.length === 0) {
    chart.FB = defaults.FB;
  }

  const syncedRoster = syncNaturalDepthOrders(updatedRoster, chart);

  // Recalculate team offense/defense/overall ratings smoothly
  const offSet = new Set<Position>(['QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'OG', 'C']);
  const defSet = new Set<Position>(['EDGE', 'DT', 'LB', 'CB', 'FS', 'SS']);
  const avgTop = (arr: Player[], n: number) => {
    const top = [...arr].sort((a, b) => b.overall - a.overall).slice(0, n);
    return top.length ? Math.round(top.reduce((s, x) => s + x.overall, 0) / top.length) : 78;
  };
  const offensiveRating = avgTop(syncedRoster.filter(p => offSet.has(p.position)), 11);
  const defensiveRating = avgTop(syncedRoster.filter(p => defSet.has(p.position)), 11);

  return {
    ...team,
    roster: syncedRoster,
    depthChart: chart,
    offensiveRating,
    defensiveRating,
    overallRating: Math.round((offensiveRating + defensiveRating) / 2),
  };
}

import {
  DevTrait,
  Player,
  PlayerAttributeChange,
  PlayerAttributes,
  PlayerStats,
  PlayerUpgradeRecord,
  Position,
} from '../types/player';
import { Team } from '../types/team';
import { BoxScore, PlayerGameLog, PlayerWeeklyXpUpdate } from '../types/game';
import { Gameplan } from '../types/gameplan';
import { CoachProfile } from '../types/coach';
import { MADDEN_OFFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';

export interface UpgradeArchetypeBucket {
  id: string;
  name: string;
  tagline: string;
  schemeSynergy: string;
  /** Primary attributes upgraded first (+1 to +2) */
  primaryAttrs: (keyof PlayerAttributes)[];
  /** Secondary attributes that can also gain +1 */
  secondaryAttrs: (keyof PlayerAttributes)[];
}

export const ATTRIBUTE_LABELS: Record<keyof PlayerAttributes, string> = {
  speed: 'Speed',
  strength: 'Strength',
  agility: 'Agility',
  awareness: 'Awareness',
  throwPower: 'Throw Power',
  throwAccuracy: 'Throw Accuracy',
  carrying: 'Carrying',
  breakTackle: 'Break Tackle',
  catching: 'Catching',
  routeRunning: 'Route Running',
  passBlock: 'Pass Block',
  runBlock: 'Run Block',
  tackle: 'Tackle',
  hitPower: 'Hit Power',
  blockShedding: 'Block Shedding',
  passRush: 'Pass Rush',
  manCoverage: 'Man Coverage',
  zoneCoverage: 'Zone Coverage',
  kickPower: 'Kick Power',
  kickAccuracy: 'Kick Accuracy',
};

export const POSITION_UPGRADE_ARCHETYPES: Record<Position, UpgradeArchetypeBucket[]> = {
  QB: [
    {
      id: 'qb_field_general',
      name: 'Field General',
      tagline: 'Precision timing, progression reads & quick-game accuracy',
      schemeSynergy: 'West Coast / Balanced / Timing Passing',
      primaryAttrs: ['throwAccuracy', 'awareness'],
      secondaryAttrs: ['throwPower', 'agility'],
    },
    {
      id: 'qb_strong_arm',
      name: 'Strong Arm',
      tagline: 'Deep-ball velocity & tight-window vertical throws',
      schemeSynergy: 'Vertical / Air Raid / Play-Action Shot',
      primaryAttrs: ['throwPower', 'throwAccuracy'],
      secondaryAttrs: ['awareness', 'strength'],
    },
    {
      id: 'qb_scrambler',
      name: 'Scrambler / Improviser',
      tagline: 'Designed runs, pocket escape & off-script playmaking',
      schemeSynergy: 'Spread Option / RPO / Mobile QB',
      primaryAttrs: ['speed', 'agility', 'breakTackle'],
      secondaryAttrs: ['carrying', 'throwAccuracy'],
    },
  ],
  RB: [
    {
      id: 'rb_elusive',
      name: 'Elusive Back',
      tagline: 'Jump-cuts, edge burst & open-field separation',
      schemeSynergy: 'Outside Zone / Spread / Up-Tempo',
      primaryAttrs: ['agility', 'speed', 'breakTackle'],
      secondaryAttrs: ['carrying', 'awareness'],
    },
    {
      id: 'rb_power',
      name: 'Power Back',
      tagline: 'Contact balance, short-yardage toughness & ball security',
      schemeSynergy: 'Smashmouth / Power Gap / 21 & 22 Pers.',
      primaryAttrs: ['breakTackle', 'strength', 'carrying'],
      secondaryAttrs: ['awareness', 'speed'],
    },
    {
      id: 'rb_receiving',
      name: 'Receiving Back',
      tagline: 'Choice routes vs LBs, screens & 3rd-down pass catching',
      schemeSynergy: 'Air Raid / West Coast / 11 Pers. Passing',
      primaryAttrs: ['catching', 'routeRunning', 'awareness'],
      secondaryAttrs: ['agility', 'passBlock'],
    },
  ],
  FB: [
    {
      id: 'fb_blocking',
      name: 'Lead Blocker',
      tagline: 'Iso hole-clearing, blitz pickup & heavy-box trench power',
      schemeSynergy: '21 & 22 Personnel / Power Gap / Smashmouth',
      primaryAttrs: ['runBlock', 'passBlock', 'strength'],
      secondaryAttrs: ['awareness', 'breakTackle'],
    },
    {
      id: 'fb_utility',
      name: 'Utility / H-Back',
      tagline: 'Motion chess piece, flat routes, leak concepts & YAC',
      schemeSynergy: 'West Coast / Shanahan Zone / Play-Action',
      primaryAttrs: ['catching', 'routeRunning', 'awareness'],
      secondaryAttrs: ['speed', 'runBlock'],
    },
    {
      id: 'fb_power',
      name: 'Short-Yardage Battering Ram',
      tagline: 'Goal-line dives, 3rd-&-1 conversions & downhill contact',
      schemeSynergy: 'Goal Line / Heavy Run / Clock Control',
      primaryAttrs: ['breakTackle', 'carrying', 'strength'],
      secondaryAttrs: ['runBlock', 'agility'],
    },
  ],
  WR: [
    {
      id: 'wr_route_runner',
      name: 'Route Technician',
      tagline: 'Crisp breaks, option-route IQ & reliable hands',
      schemeSynergy: 'West Coast / Timing / 11 Pers. Spread',
      primaryAttrs: ['routeRunning', 'catching', 'awareness'],
      secondaryAttrs: ['agility', 'speed'],
    },
    {
      id: 'wr_deep_threat',
      name: 'Deep Threat',
      tagline: 'Vertical takeoff, top-end speed & tracking deep shots',
      schemeSynergy: 'Vertical / Play-Action / Air Raid',
      primaryAttrs: ['speed', 'catching', 'agility'],
      secondaryAttrs: ['routeRunning', 'awareness'],
    },
    {
      id: 'wr_physical_gadget',
      name: 'Physical / YAC Gadget',
      tagline: 'Jet sweeps, broken tackles, contested catches & screens',
      schemeSynergy: 'Gadget Rusher / Motion Offense / West Coast',
      primaryAttrs: ['breakTackle', 'carrying', 'strength'],
      secondaryAttrs: ['catching', 'agility'],
    },
  ],
  TE: [
    {
      id: 'te_vertical_threat',
      name: 'Vertical / Flex Threat',
      tagline: 'Split wide as a mismatch WR, seam speed & route craft',
      schemeSynergy: '12-Pers Spread / Air Raid / Seam Attack',
      primaryAttrs: ['routeRunning', 'catching', 'speed'],
      secondaryAttrs: ['agility', 'awareness'],
    },
    {
      id: 'te_possession',
      name: 'Possession / Red Zone',
      tagline: 'Sure hands in traffic, zone-sitting IQ & contested catches',
      schemeSynergy: 'West Coast / Balanced / Red Zone ISO',
      primaryAttrs: ['catching', 'awareness', 'routeRunning'],
      secondaryAttrs: ['strength', 'breakTackle'],
    },
    {
      id: 'te_blocking',
      name: 'Blocking TE',
      tagline: 'Edge sealing, inline displacement & max-protect reliability',
      schemeSynergy: 'Smashmouth / 12 & 22 Pers. Run Heavy',
      primaryAttrs: ['runBlock', 'passBlock', 'strength'],
      secondaryAttrs: ['awareness', 'catching'],
    },
  ],
  OT: [
    {
      id: 'ol_pass_protector',
      name: 'Pass Protector',
      tagline: 'Mirror elite edge rushers & anchor clean throwing lanes',
      schemeSynergy: 'Air Raid / Spread / Pass-Heavy',
      primaryAttrs: ['passBlock', 'awareness', 'agility'],
      secondaryAttrs: ['strength', 'runBlock'],
    },
    {
      id: 'ol_power',
      name: 'Power Mauler',
      tagline: 'Downhill vertical push & gap-scheme road grading',
      schemeSynergy: 'Smashmouth / Power / Heavy 12 & 22 Pers.',
      primaryAttrs: ['runBlock', 'strength'],
      secondaryAttrs: ['passBlock', 'awareness'],
    },
    {
      id: 'ol_agile',
      name: 'Agile / Zone',
      tagline: 'Reach blocks, second-level climbs & outside-zone mobility',
      schemeSynergy: 'Wide Zone / Shanahan / West Coast',
      primaryAttrs: ['runBlock', 'agility', 'passBlock'],
      secondaryAttrs: ['awareness', 'speed'],
    },
  ],
  OG: [
    {
      id: 'ol_pass_protector',
      name: 'Pass Protector',
      tagline: 'Stunt pickup & clean interior pocket integrity',
      schemeSynergy: 'Air Raid / Spread / Pass-Heavy',
      primaryAttrs: ['passBlock', 'awareness'],
      secondaryAttrs: ['strength', 'agility'],
    },
    {
      id: 'ol_power',
      name: 'Power Mauler',
      tagline: 'Double-team displacement & short-yardage surge',
      schemeSynergy: 'Smashmouth / Power Gap / Heavy Personnel',
      primaryAttrs: ['runBlock', 'strength'],
      secondaryAttrs: ['passBlock', 'awareness'],
    },
    {
      id: 'ol_agile',
      name: 'Agile / Puller',
      tagline: 'Pulling in space, counters & wide-zone footwork',
      schemeSynergy: 'Wide Zone / West Coast / Motion Run',
      primaryAttrs: ['runBlock', 'agility', 'awareness'],
      secondaryAttrs: ['passBlock', 'speed'],
    },
  ],
  C: [
    {
      id: 'ol_pass_protector',
      name: 'Pass Protector',
      tagline: 'Protection calls, blitz pickup & interior pass anchor',
      schemeSynergy: 'Air Raid / Spread / West Coast',
      primaryAttrs: ['passBlock', 'awareness'],
      secondaryAttrs: ['runBlock', 'strength'],
    },
    {
      id: 'ol_power',
      name: 'Power Mauler',
      tagline: 'Nose tackle anchor & downhill A-gap push',
      schemeSynergy: 'Smashmouth / Power Gap / Ball Control',
      primaryAttrs: ['runBlock', 'strength'],
      secondaryAttrs: ['passBlock', 'awareness'],
    },
    {
      id: 'ol_agile',
      name: 'Agile / Zone',
      tagline: 'Quick reach blocks & combo climbs to MLB',
      schemeSynergy: 'Wide Zone / Shanahan / Up-Tempo',
      primaryAttrs: ['runBlock', 'agility', 'awareness'],
      secondaryAttrs: ['passBlock', 'speed'],
    },
  ],
  EDGE: [
    {
      id: 'edge_speed',
      name: 'Speed Rusher',
      tagline: 'Bend the arc, closing burst & 3rd-down NASCAR pressure',
      schemeSynergy: 'NASCAR Rush / Nickel / 4-3 Attack',
      primaryAttrs: ['passRush', 'speed', 'agility'],
      secondaryAttrs: ['awareness', 'hitPower'],
    },
    {
      id: 'edge_power',
      name: 'Power Rusher',
      tagline: 'Bull-rush pocket collapse & violent hand counters',
      schemeSynergy: '4-3 Base / 3-4 Front / Overload Blitz',
      primaryAttrs: ['passRush', 'strength', 'blockShedding'],
      secondaryAttrs: ['tackle', 'hitPower'],
    },
    {
      id: 'edge_run_stopper',
      name: 'Run Stopper',
      tagline: 'Set a firm edge, shed TE blocks & contain scrambles',
      schemeSynergy: 'Stop-The-Run / Heavy Base / Spy Front',
      primaryAttrs: ['blockShedding', 'tackle', 'strength'],
      secondaryAttrs: ['hitPower', 'awareness'],
    },
  ],
  DT: [
    {
      id: 'dt_pass_rusher',
      name: 'Interior Pass Rusher',
      tagline: '3-tech quickness & immediate A/B-gap QB disruption',
      schemeSynergy: '4-3 Attack / Nickel / Stunt Rush',
      primaryAttrs: ['passRush', 'agility', 'awareness'],
      secondaryAttrs: ['blockShedding', 'strength'],
    },
    {
      id: 'dt_run_stopper',
      name: 'Run Stopper / Nose',
      tagline: 'Eat double teams, clog interior lanes & stonewall runs',
      schemeSynergy: '3-4 Two-Gap / Run-Stop Priority / Base Front',
      primaryAttrs: ['blockShedding', 'strength', 'tackle'],
      secondaryAttrs: ['hitPower', 'awareness'],
    },
  ],
  LB: [
    {
      id: 'lb_pass_coverage',
      name: 'Pass Coverage LB',
      tagline: 'Carry athletic TEs, erase RB choice routes & close windows',
      schemeSynergy: 'Cover 2 / Cover 3 / Quarters / Anti-Spread',
      primaryAttrs: ['zoneCoverage', 'manCoverage', 'speed'],
      secondaryAttrs: ['awareness', 'agility'],
    },
    {
      id: 'lb_field_general',
      name: 'Field General',
      tagline: 'Sideline-to-sideline tackling, play rec & gap-fit discipline',
      schemeSynergy: 'Balanced Defense / Run-Stop / Zone Shell',
      primaryAttrs: ['tackle', 'awareness', 'blockShedding'],
      secondaryAttrs: ['zoneCoverage', 'hitPower'],
    },
    {
      id: 'lb_blitzer',
      name: 'Blitz / Pressure LB',
      tagline: 'Simulated pressures, A-gap heat & jarring tackles',
      schemeSynergy: 'Heavy Blitz / Cover 1 / 3-4 Overload',
      primaryAttrs: ['passRush', 'hitPower', 'speed'],
      secondaryAttrs: ['blockShedding', 'tackle'],
    },
  ],
  CB: [
    {
      id: 'cb_man',
      name: 'Man-to-Man',
      tagline: 'Press mirror, hip fluidity & WR1 shadow lock-down',
      schemeSynergy: 'Cover 1 Man / Cover 0 Blitz / Star Bracket',
      primaryAttrs: ['manCoverage', 'speed', 'agility'],
      secondaryAttrs: ['awareness', 'catching'],
    },
    {
      id: 'cb_zone',
      name: 'Zone Specialist',
      tagline: 'Pattern-match eyes, jump breaking routes & ball skills',
      schemeSynergy: 'Cover 2 / Cover 3 Sky / Cover 4 Quarters',
      primaryAttrs: ['zoneCoverage', 'awareness', 'catching'],
      secondaryAttrs: ['manCoverage', 'agility'],
    },
    {
      id: 'cb_slot_physical',
      name: 'Slot / Physical',
      tagline: 'Nickel force tackling, blitzing off the slot & tough coverage',
      schemeSynergy: 'Nickel Match / Run Force / Slot Blitz',
      primaryAttrs: ['tackle', 'manCoverage', 'zoneCoverage'],
      secondaryAttrs: ['hitPower', 'agility'],
    },
  ],
  FS: [
    {
      id: 's_zone',
      name: 'Zone / Centerfielder',
      tagline: 'Deep-half range, ballhawking instincts & explosive-play prevention',
      schemeSynergy: 'Cover 2 / Cover 3 / Cover 4 Shell',
      primaryAttrs: ['zoneCoverage', 'awareness', 'speed'],
      secondaryAttrs: ['catching', 'agility'],
    },
    {
      id: 's_hybrid',
      name: 'Hybrid / Match Safety',
      tagline: 'Bracket star WRs, match vertical TEs & disguise coverages',
      schemeSynergy: 'Match Quarters / Star WR Bracket / Cover 1',
      primaryAttrs: ['manCoverage', 'zoneCoverage', 'agility'],
      secondaryAttrs: ['awareness', 'tackle'],
    },
    {
      id: 's_run_support',
      name: 'Run Support / Box',
      tagline: 'Downhill alley fills, punishing hits & 8-man box force',
      schemeSynergy: 'Cover 3 Buzz / Stop-The-Run / Heavy Blitz',
      primaryAttrs: ['tackle', 'hitPower', 'blockShedding'],
      secondaryAttrs: ['zoneCoverage', 'strength'],
    },
  ],
  SS: [
    {
      id: 's_run_support',
      name: 'Run Support / Box',
      tagline: 'Enforcer in the box, alley tackling & short-yardage stops',
      schemeSynergy: 'Cover 3 Sky / Stop-The-Run / Blitz Packages',
      primaryAttrs: ['tackle', 'hitPower', 'blockShedding'],
      secondaryAttrs: ['strength', 'awareness'],
    },
    {
      id: 's_hybrid',
      name: 'Hybrid / TE Eraser',
      tagline: 'Lock up athletic TEs in man & disguise two-high rotations',
      schemeSynergy: 'Cover 1 / Match Quarters / TE Matchup Stopper',
      primaryAttrs: ['manCoverage', 'zoneCoverage', 'speed'],
      secondaryAttrs: ['tackle', 'agility'],
    },
    {
      id: 's_zone',
      name: 'Zone Coverage',
      tagline: 'Split-safety discipline, rob crossers & limit explosive plays',
      schemeSynergy: 'Cover 2 / Cover 4 / Bend-Don’t-Break',
      primaryAttrs: ['zoneCoverage', 'awareness', 'catching'],
      secondaryAttrs: ['agility', 'tackle'],
    },
  ],
  K: [
    {
      id: 'st_power',
      name: 'Big Leg',
      tagline: '55+ yard field goal range & touchback distance',
      schemeSynergy: 'Outdoor / Long-Range Field Position',
      primaryAttrs: ['kickPower', 'strength'],
      secondaryAttrs: ['kickAccuracy', 'awareness'],
    },
    {
      id: 'st_accurate',
      name: 'Clutch Accuracy',
      tagline: 'Automatic accuracy inside 50 & icy late-game execution',
      schemeSynergy: 'Ball Control / Close-Game Precision',
      primaryAttrs: ['kickAccuracy', 'awareness'],
      secondaryAttrs: ['kickPower'],
    },
  ],
  P: [
    {
      id: 'st_power',
      name: 'Booming Leg',
      tagline: 'Flip field position with high hang-time punts',
      schemeSynergy: 'Defensive Field-Position Battle',
      primaryAttrs: ['kickPower', 'strength'],
      secondaryAttrs: ['kickAccuracy', 'awareness'],
    },
    {
      id: 'st_accurate',
      name: 'Coffin Corner',
      tagline: 'Pin opponents inside the 10-yard line consistently',
      schemeSynergy: 'Ball Control / Defense-First',
      primaryAttrs: ['kickAccuracy', 'awareness'],
      secondaryAttrs: ['kickPower'],
    },
  ],
};

export interface PositionAgeCurve {
  /** End of prime physical growth window */
  peakEndAge: number;
  /** Age where speed & agility begin natural physical decline */
  physicalDeclineAge: number;
  /** Age where physical decline accelerates */
  steepDeclineAge: number;
  /** Age where strength begins declining (later than speed/agility) */
  strengthDeclineAge: number;
  /** Optional arm/leg power decline age (QB throwPower, K/P kickPower) */
  powerDeclineAge?: number;
}

export const POSITION_AGE_CURVES: Record<Position, PositionAgeCurve> = {
  RB:   { peakEndAge: 26, physicalDeclineAge: 28, steepDeclineAge: 30, strengthDeclineAge: 30 },
  FB:   { peakEndAge: 29, physicalDeclineAge: 31, steepDeclineAge: 33, strengthDeclineAge: 34 },
  WR:   { peakEndAge: 28, physicalDeclineAge: 30, steepDeclineAge: 32, strengthDeclineAge: 33 },
  CB:   { peakEndAge: 28, physicalDeclineAge: 30, steepDeclineAge: 32, strengthDeclineAge: 33 },
  FS:   { peakEndAge: 29, physicalDeclineAge: 30, steepDeclineAge: 33, strengthDeclineAge: 33 },
  SS:   { peakEndAge: 29, physicalDeclineAge: 30, steepDeclineAge: 33, strengthDeclineAge: 33 },
  TE:   { peakEndAge: 29, physicalDeclineAge: 31, steepDeclineAge: 33, strengthDeclineAge: 34 },
  EDGE: { peakEndAge: 29, physicalDeclineAge: 31, steepDeclineAge: 33, strengthDeclineAge: 34 },
  LB:   { peakEndAge: 29, physicalDeclineAge: 31, steepDeclineAge: 33, strengthDeclineAge: 34 },
  DT:   { peakEndAge: 30, physicalDeclineAge: 32, steepDeclineAge: 35, strengthDeclineAge: 34 },
  OT:   { peakEndAge: 30, physicalDeclineAge: 32, steepDeclineAge: 35, strengthDeclineAge: 34 },
  OG:   { peakEndAge: 30, physicalDeclineAge: 32, steepDeclineAge: 35, strengthDeclineAge: 34 },
  C:    { peakEndAge: 30, physicalDeclineAge: 32, steepDeclineAge: 35, strengthDeclineAge: 34 },
  QB:   { peakEndAge: 32, physicalDeclineAge: 33, steepDeclineAge: 36, strengthDeclineAge: 36, powerDeclineAge: 36 },
  K:    { peakEndAge: 35, physicalDeclineAge: 37, steepDeclineAge: 40, strengthDeclineAge: 38, powerDeclineAge: 37 },
  P:    { peakEndAge: 35, physicalDeclineAge: 37, steepDeclineAge: 40, strengthDeclineAge: 38, powerDeclineAge: 37 },
};

export const PHYSICAL_ATTRIBUTE_KEYS: (keyof PlayerAttributes)[] = ['speed', 'agility', 'strength'];

export type PlayerCareerPhase = 'RISING' | 'PRIME' | 'VETERAN' | 'DECLINING';

export function getPlayerCareerPhase(position: Position, age: number): {
  phase: PlayerCareerPhase;
  physicalDeclineAge: number;
  summary: string;
} {
  const curve = POSITION_AGE_CURVES[position] || POSITION_AGE_CURVES.WR;
  if (age <= 24) {
    return {
      phase: 'RISING',
      physicalDeclineAge: curve.physicalDeclineAge,
      summary: `Uncapped upside via on-field play · Physicals peak through age ${curve.peakEndAge}`,
    };
  }
  if (age < curve.physicalDeclineAge) {
    return {
      phase: 'PRIME',
      physicalDeclineAge: curve.physicalDeclineAge,
      summary: `Athletic prime · Physical decline begins at age ${curve.physicalDeclineAge} (${position})`,
    };
  }
  if (age < curve.steepDeclineAge) {
    return {
      phase: 'VETERAN',
      physicalDeclineAge: curve.physicalDeclineAge,
      summary: `Speed/agility tapering (${position} age ${curve.physicalDeclineAge}+) · Technical & IQ still uncapped`,
    };
  }
  return {
    phase: 'DECLINING',
    physicalDeclineAge: curve.physicalDeclineAge,
    summary: `Steep athletic wear (${position} age ${curve.steepDeclineAge}+) · Production preserves mental craft`,
  };
}

export function deriveDevTrait(overall: number, _potential: number, age: number): DevTrait {
  if (overall >= 91) return 'X-Factor';
  if (overall >= 85 || (overall >= 82 && age <= 23)) return 'Superstar';
  if (overall >= 79 || (overall >= 76 && age <= 23)) return 'Star';
  return 'Normal';
}

export function promoteDevTrait(current: DevTrait): DevTrait {
  if (current === 'Normal') return 'Star';
  if (current === 'Star') return 'Superstar';
  if (current === 'Superstar') return 'X-Factor';
  return 'X-Factor';
}

export function getDevTraitMultiplier(devTrait: DevTrait): number {
  switch (devTrait) {
    case 'X-Factor':
      return 1.40;
    case 'Superstar':
      return 1.25;
    case 'Star':
      return 1.12;
    default:
      return 1.0;
  }
}

/**
 * XP required for next upgrade is governed ONLY by position-relative age and current overall.
 * Static Madden potential ratings NEVER cap or gate a player's ceiling.
 */
export function calculateXpToNextUpgrade(
  age: number,
  overall: number,
  _unusedPotential?: number,
  position?: Position
): number {
  const curve = position ? POSITION_AGE_CURVES[position] : undefined;
  const relativeAgeOffset = curve ? age - curve.physicalDeclineAge : age - 30;
  const ageBase =
    age <= 22 ? 2200 :
    age <= 24 ? 2750 :
    relativeAgeOffset < -3 ? 3400 :
    relativeAgeOffset < 0 ? 4300 :
    relativeAgeOffset < 2 ? 5600 :
    7400;
  const ovrScale = 1 + Math.max(0, overall - 70) * 0.042;
  return Math.round((ageBase * ovrScale) / 50) * 50;
}

export function ensurePlayerProgression(player: Player): Player {
  const devTrait = player.devTrait ?? deriveDevTrait(player.overall, player.potential, player.age);
  const xpToNextUpgrade =
    player.xpToNextUpgrade ?? calculateXpToNextUpgrade(player.age, player.overall, undefined, player.position);
  return {
    ...player,
    devTrait,
    xp: player.xp ?? 0,
    xpToNextUpgrade,
    upgradePoints: player.upgradePoints ?? 0,
    recentGains: player.recentGains ?? [],
  };
}

function clamp99(val: number): number {
  return Math.max(40, Math.min(99, Math.round(val)));
}

/**
 * Computes raw scouting-summary OVR directly from a player's granular attributes (can rise OR fall).
 */
export function computeRawOverallFromAttributes(position: Position, a: PlayerAttributes, fallbackOverall: number = 70): number {
  const val = (k: keyof PlayerAttributes, fallback = 65) => a[k] ?? fallback;
  let weighted = fallbackOverall;

  switch (position) {
    case 'QB':
      weighted = val('throwAccuracy') * 0.36 + val('throwPower') * 0.24 + val('awareness') * 0.24 + val('speed') * 0.08 + val('agility') * 0.08;
      break;
    case 'RB':
      weighted = val('breakTackle') * 0.24 + val('carrying') * 0.18 + val('speed') * 0.2 + val('agility') * 0.18 + val('catching') * 0.1 + val('awareness') * 0.1;
      break;
    case 'FB':
      weighted = val('runBlock') * 0.30 + val('strength') * 0.20 + val('passBlock') * 0.15 + val('breakTackle') * 0.12 + val('catching') * 0.10 + val('carrying') * 0.07 + val('awareness') * 0.06;
      break;
    case 'WR':
      weighted = val('routeRunning') * 0.28 + val('catching') * 0.28 + val('speed') * 0.2 + val('agility') * 0.14 + val('awareness') * 0.1;
      break;
    case 'TE':
      weighted = val('catching') * 0.24 + val('routeRunning') * 0.2 + val('runBlock') * 0.2 + val('passBlock') * 0.12 + val('speed') * 0.12 + val('awareness') * 0.12;
      break;
    case 'OT':
    case 'OG':
    case 'C':
      weighted = val('passBlock') * 0.36 + val('runBlock') * 0.36 + val('strength') * 0.14 + val('awareness') * 0.14;
      break;
    case 'EDGE':
      weighted = val('passRush') * 0.34 + val('blockShedding') * 0.22 + val('speed') * 0.16 + val('tackle') * 0.14 + val('strength') * 0.14;
      break;
    case 'DT':
      weighted = val('blockShedding') * 0.32 + val('passRush') * 0.26 + val('strength') * 0.2 + val('tackle') * 0.12 + val('awareness') * 0.1;
      break;
    case 'LB':
      weighted = val('tackle') * 0.24 + val('awareness') * 0.18 + val('blockShedding') * 0.18 + val('zoneCoverage') * 0.16 + val('speed') * 0.14 + val('hitPower') * 0.1;
      break;
    case 'CB':
      weighted = val('manCoverage') * 0.3 + val('zoneCoverage') * 0.28 + val('speed') * 0.2 + val('agility') * 0.12 + val('awareness') * 0.1;
      break;
    case 'FS':
    case 'SS':
      weighted = val('zoneCoverage') * 0.28 + val('tackle') * 0.2 + val('awareness') * 0.18 + val('manCoverage') * 0.14 + val('speed') * 0.1 + val('hitPower') * 0.1;
      break;
    case 'K':
    case 'P':
      weighted = val('kickPower') * 0.45 + val('kickAccuracy') * 0.45 + val('awareness') * 0.1;
      break;
  }

  return clamp99(Math.round(weighted));
}

/**
 * Recomputes a scouting-summary OVR from a player's granular attributes.
 * Never lowers a player's existing OVR after an upgrade.
 */
export function computeOverallFromAttributes(position: Position, a: PlayerAttributes, currentOverall: number): number {
  return clamp99(Math.max(currentOverall, computeRawOverallFromAttributes(position, a, currentOverall)));
}

/**
 * Recommends the Archetype Upgrade Bucket that best develops a player for the coach's active scheme.
 */
export function getRecommendedArchetypeId(player: Player, gameplan?: Gameplan): string {
  const buckets = POSITION_UPGRADE_ARCHETYPES[player.position] || [];
  if (buckets.length === 0) return '';
  if (!gameplan) return buckets[0].id;

  const offPb = MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === gameplan.offensivePlaybookId);
  const style = gameplan.offensiveStyle;
  const cov = gameplan.defensivePrimaryCoverage;
  const blitz = gameplan.defensiveBlitzRate;
  const isSpreadOrPass =
    style === 'Air Raid' ||
    style === 'Quick West Coast' ||
    gameplan.personnelPackage.startsWith('10') ||
    gameplan.personnelPackage.startsWith('11') ||
    (offPb?.description.toLowerCase().includes('spread') ?? false);
  const isRunHeavy =
    style === 'Power Ground' ||
    gameplan.personnelPackage.startsWith('22') ||
    gameplan.personnelPackage.startsWith('21');
  const isManDef = cov === 'Cover 1 Man' || cov === 'Cover 0 All-Out';
  const isHeavyBlitz = blitz === 'Aggressive (45%)' || blitz === 'House Blitz (60%)';

  switch (player.position) {
    case 'QB':
      if (offPb?.id === 'pb_bal' || offPb?.id === 'pb_phi') return 'qb_scrambler';
      if (style === 'Air Raid') return 'qb_strong_arm';
      return 'qb_field_general';
    case 'RB':
      if (isRunHeavy) return 'rb_power';
      if (style === 'Air Raid' || gameplan.activeSubStrategyRuleIds.includes('sub_rb_choice_mismatch')) return 'rb_receiving';
      return 'rb_elusive';
    case 'WR':
      if (gameplan.gadgetRusher?.playerId === player.id) return 'wr_physical_gadget';
      if (style === 'Air Raid') return 'wr_deep_threat';
      return 'wr_route_runner';
    case 'TE':
      if (isRunHeavy) return 'te_blocking';
      if (gameplan.personnelPackage.startsWith('12') || isSpreadOrPass) return 'te_vertical_threat';
      return 'te_possession';
    case 'OT':
    case 'OG':
    case 'C':
      if (isRunHeavy) return 'ol_power';
      if (style === 'Quick West Coast' || offPb?.id === 'pb_sf' || offPb?.id === 'pb_mia') return 'ol_agile';
      return 'ol_pass_protector';
    case 'EDGE':
      if (gameplan.activeSubStrategyRuleIds.includes('sub_nascar_pass_rush')) return 'edge_speed';
      if (gameplan.stopTheRunPriority) return 'edge_run_stopper';
      return 'edge_power';
    case 'DT':
      return gameplan.stopTheRunPriority ? 'dt_run_stopper' : 'dt_pass_rusher';
    case 'LB':
      if (isHeavyBlitz) return 'lb_blitzer';
      if (!gameplan.stopTheRunPriority || cov === 'Cover 2 Zone' || cov === 'Cover 4 Quarters') return 'lb_pass_coverage';
      return 'lb_field_general';
    case 'CB':
      return isManDef ? 'cb_man' : 'cb_zone';
    case 'FS':
      if (gameplan.activeSubStrategyRuleIds.includes('sub_star_wr_bracket') || isManDef) return 's_hybrid';
      return 's_zone';
    case 'SS':
      if (gameplan.stopTheRunPriority) return 's_run_support';
      if (isManDef) return 's_hybrid';
      return 's_zone';
    default:
      return buckets[0].id;
  }
}

/**
 * Spends 1 Player Upgrade Point on a chosen Madden-style Archetype Bucket,
 * raising 2-4 granular attributes directly used by the matchup simulation engine
 * and potentially upgrading the player's Scheme Fit.
 */
export function applyArchetypeUpgrade(
  rawPlayer: Player,
  archetypeId: string,
  currentWeek: number,
  gameplan?: Gameplan
): { updatedPlayer: Player; record: PlayerUpgradeRecord } | null {
  const player = ensurePlayerProgression(rawPlayer);
  if ((player.upgradePoints ?? 0) < 1) return null;

  const buckets = POSITION_UPGRADE_ARCHETYPES[player.position] || [];
  const bucket = buckets.find(b => b.id === archetypeId) || buckets[0];
  if (!bucket) return null;

  const attrs: PlayerAttributes = { ...player.attributes };
  const changes: PlayerAttributeChange[] = [];

  const curve = POSITION_AGE_CURVES[player.position] || POSITION_AGE_CURVES.WR;
  const pastPhysicalPrime = player.age >= curve.physicalDeclineAge;
  const pastStrengthPrime = player.age >= curve.strengthDeclineAge;
  const pastPowerPrime = curve.powerDeclineAge !== undefined && player.age >= curve.powerDeclineAge;

  const isPhysicallyCappedByAge = (attrKey: keyof PlayerAttributes): boolean => {
    if (pastPhysicalPrime && (attrKey === 'speed' || attrKey === 'agility')) return true;
    if (pastStrengthPrime && attrKey === 'strength') return true;
    if (pastPowerPrime && (attrKey === 'throwPower' || attrKey === 'kickPower')) return true;
    return false;
  };

  // Uncapped performance-driven attribute budget (never limited by Madden potential!):
  // Young players in their physical prime get 4 pts; prime vets get 3 pts; 94+ icons get 2 pts.
  const totalBudget =
    player.age <= 24 && player.overall < 90 ? 4 :
    player.overall >= 94 ? 2 :
    3;

  const candidateOrder: (keyof PlayerAttributes)[] = [
    ...bucket.primaryAttrs,
    ...bucket.secondaryAttrs,
    'awareness',
  ];

  // Track deltas per attribute
  const deltaMap = new Map<keyof PlayerAttributes, number>();
  let remaining = totalBudget;

  // Pass 1: invest in primary attributes first (redirecting past-prime physicals to technical/mental skills)
  const sortedPrimary = [...bucket.primaryAttrs].sort((a, b) => (attrs[a] ?? 70) - (attrs[b] ?? 70));
  for (const attrKey of sortedPrimary) {
    if (remaining <= 0) break;
    if (isPhysicallyCappedByAge(attrKey)) continue;
    const cur = attrs[attrKey] ?? 65;
    if (cur >= 99) continue;
    const boost = remaining >= 2 && cur <= 89 ? 2 : 1;
    const actual = Math.min(99 - cur, boost);
    if (actual > 0) {
      attrs[attrKey] = cur + actual;
      deltaMap.set(attrKey, (deltaMap.get(attrKey) || 0) + actual);
      remaining -= actual;
    }
  }

  // Pass 2: distribute remaining point(s) into secondary or remaining technical/mental attributes
  for (const attrKey of candidateOrder) {
    if (remaining <= 0) break;
    if (isPhysicallyCappedByAge(attrKey)) continue;
    const cur = attrs[attrKey] ?? 65;
    if (cur >= 99) continue;
    if ((deltaMap.get(attrKey) || 0) >= 2) continue;
    attrs[attrKey] = cur + 1;
    deltaMap.set(attrKey, (deltaMap.get(attrKey) || 0) + 1);
    remaining -= 1;
  }

  // Fallback if all eligible bucket attrs are 99: bump awareness
  if (deltaMap.size === 0 && attrs.awareness < 99) {
    attrs.awareness += 1;
    deltaMap.set('awareness', 1);
  }

  for (const [attrKey, delta] of deltaMap.entries()) {
    const newVal = attrs[attrKey] ?? 65;
    changes.push({
      attribute: attrKey,
      label: ATTRIBUTE_LABELS[attrKey],
      oldValue: newVal - delta,
      newValue: newVal,
      delta,
    });
  }

  const overallBefore = player.overall;
  const computedOvr = computeOverallFromAttributes(player.position, attrs, overallBefore);
  const overallAfter =
    computedOvr > overallBefore
      ? computedOvr
      : overallBefore < 99 && totalBudget >= 3 && (player.recentGains?.length ?? 0) % 2 === 0
      ? Math.min(99, overallBefore + 1)
      : overallBefore;

  // Scheme Fit Evolution: training a player in your scheme's recommended archetype elevates their fit!
  const recommendedId = getRecommendedArchetypeId(player, gameplan);
  let nextSchemeFit = player.schemeFit;
  let schemeFitUpgraded = false;
  if (player.schemeFit === 'Poor Fit') {
    nextSchemeFit = 'Neutral';
    schemeFitUpgraded = true;
  } else if (player.schemeFit === 'Neutral' && (bucket.id === recommendedId || overallAfter >= 82)) {
    nextSchemeFit = 'Scheme Fit';
    schemeFitUpgraded = true;
  }

  const record: PlayerUpgradeRecord = {
    week: currentWeek,
    archetypeName: bucket.name,
    changes,
    overallBefore,
    overallAfter,
    schemeFitUpgraded,
  };

  // Potential no longer caps players; keep field synced >= overallAfter for legacy compatibility
  const nextPotential = Math.max(player.potential, overallAfter);
  const updatedPlayer: Player = {
    ...player,
    overall: overallAfter,
    potential: nextPotential,
    schemeFit: nextSchemeFit,
    attributes: attrs,
    upgradePoints: Math.max(0, (player.upgradePoints ?? 1) - 1),
    xpToNextUpgrade: calculateXpToNextUpgrade(player.age, overallAfter, undefined, player.position),
    morale: Math.min(100, player.morale + 3),
    recentGains: [record, ...(player.recentGains ?? [])].slice(0, 8),
  };

  return { updatedPlayer, record };
}

function normalizeGameStats(raw?: Partial<PlayerStats>): PlayerStats | undefined {
  if (!raw) return undefined;
  return {
    gamesPlayed: raw.gamesPlayed ?? 1,
    passAttempts: raw.passAttempts ?? 0,
    passCompletions: raw.passCompletions ?? 0,
    passYards: raw.passYards ?? 0,
    passTDs: raw.passTDs ?? 0,
    interceptionsThrown: raw.interceptionsThrown ?? 0,
    rushAttempts: raw.rushAttempts ?? 0,
    rushYards: raw.rushYards ?? 0,
    rushTDs: raw.rushTDs ?? 0,
    receptions: raw.receptions ?? 0,
    targets: raw.targets ?? 0,
    recYards: raw.recYards ?? 0,
    recTDs: raw.recTDs ?? 0,
    tackles: raw.tackles ?? 0,
    sacks: raw.sacks ?? 0,
    interceptions: raw.interceptions ?? 0,
    forcedFumbles: raw.forcedFumbles ?? 0,
    fgMade: raw.fgMade ?? 0,
    fgAtt: raw.fgAtt ?? 0,
  };
}

function addStats(base: PlayerStats, game: PlayerStats): PlayerStats {
  return {
    gamesPlayed: base.gamesPlayed + 1,
    passAttempts: (base.passAttempts || 0) + (game.passAttempts || 0),
    passCompletions: (base.passCompletions || 0) + (game.passCompletions || 0),
    passYards: base.passYards + (game.passYards || 0),
    passTDs: base.passTDs + (game.passTDs || 0),
    interceptionsThrown: base.interceptionsThrown + (game.interceptionsThrown || 0),
    rushAttempts: base.rushAttempts + (game.rushAttempts || 0),
    rushYards: base.rushYards + (game.rushYards || 0),
    rushTDs: base.rushTDs + (game.rushTDs || 0),
    receptions: base.receptions + (game.receptions || 0),
    targets: base.targets + (game.targets || 0),
    recYards: base.recYards + (game.recYards || 0),
    recTDs: base.recTDs + (game.recTDs || 0),
    tackles: base.tackles + (game.tackles || 0),
    sacks: base.sacks + (game.sacks || 0),
    interceptions: base.interceptions + (game.interceptions || 0),
    forcedFumbles: base.forcedFumbles + (game.forcedFumbles || 0),
    fgMade: base.fgMade + (game.fgMade || 0),
    fgAtt: base.fgAtt + (game.fgAtt || 0),
  };
}

function formatWeeklyStatSummary(pos: Position, s?: PlayerStats, teamCtx?: {
  teamRushYds: number;
  sacksAllowed: number;
  oppRushYds: number;
  oppPassYds: number;
}): string {
  if (!s) {
    if (pos === 'OT' || pos === 'OG' || pos === 'C') {
      return `OL Unit: ${teamCtx?.teamRushYds ?? 0} rush yds, ${teamCtx?.sacksAllowed ?? 0} sacks allowed`;
    }
    return 'Practice & rotational snaps';
  }
  if (pos === 'QB') {
    const parts = [`${s.passCompletions || 0}/${s.passAttempts || 0} ${s.passYards} yds, ${s.passTDs} TD`];
    if (s.interceptionsThrown > 0) parts[0] += `, ${s.interceptionsThrown} INT`;
    if (s.rushYards > 10 || s.rushTDs > 0) parts.push(`${s.rushYards} rush yds${s.rushTDs ? `, ${s.rushTDs} TD` : ''}`);
    return parts.join(' · ');
  }
  if (pos === 'RB' || pos === 'FB') {
    const parts: string[] = [];
    if (s.rushAttempts > 0) parts.push(`${s.rushAttempts} car, ${s.rushYards} yds${s.rushTDs ? `, ${s.rushTDs} TD` : ''}`);
    if (s.receptions > 0) parts.push(`${s.receptions} rec, ${s.recYards} yds${s.recTDs ? `, ${s.recTDs} TD` : ''}`);
    return parts.join(' · ') || (pos === 'FB' ? 'Lead-blocking & backfield snaps' : 'Rotational backfield snaps');
  }
  if (pos === 'WR' || pos === 'TE') {
    const parts: string[] = [];
    if (s.targets > 0 || s.receptions > 0) parts.push(`${s.receptions}/${s.targets} rec, ${s.recYards} yds${s.recTDs ? `, ${s.recTDs} TD` : ''}`);
    if (s.rushAttempts > 0) parts.push(`${s.rushAttempts} gadget car, ${s.rushYards} yds${s.rushTDs ? `, ${s.rushTDs} TD` : ''}`);
    return parts.join(' · ') || (pos === 'TE' ? 'Inline blocking snaps' : 'Rotational snaps');
  }
  if (pos === 'OT' || pos === 'OG' || pos === 'C') {
    return `OL Unit: ${teamCtx?.teamRushYds ?? 0} rush yds, ${teamCtx?.sacksAllowed ?? 0} sacks allowed`;
  }
  if (pos === 'K' || pos === 'P') {
    return s.fgAtt > 0 ? `${s.fgMade}/${s.fgAtt} FG` : 'Special teams snaps';
  }
  // Defense
  const defParts: string[] = [];
  if (s.tackles > 0) defParts.push(`${s.tackles} tkl`);
  if (s.sacks > 0) defParts.push(`${s.sacks} sck`);
  if (s.interceptions > 0) defParts.push(`${s.interceptions} INT`);
  if (s.forcedFumbles > 0) defParts.push(`${s.forcedFumbles} FF`);
  if (defParts.length > 0) return defParts.join(', ');
  return pos === 'CB' || pos === 'FS' || pos === 'SS'
    ? `Coverage snaps (${teamCtx?.oppPassYds ?? 0} opp pass yds)`
    : `Front snaps (${teamCtx?.oppRushYds ?? 0} opp rush yds)`;
}

export interface TeamProgressionResult {
  updatedTeam: Team;
  playerXpUpdates: PlayerWeeklyXpUpdate[];
}

/**
 * Computes weekly Madden-style Player XP from actual box-score stats, unit performance,
 * Dev Trait, Scheme Fit, Gameplan target execution, and Coach 'Player Developer' (lead_t4).
 * Also accumulates season stats onto each player.
 */
export function applyWeeklyPlayerProgression(
  team: Team,
  boxScore: BoxScore,
  isHome: boolean,
  teamWon: boolean,
  gameplan?: Gameplan,
  coach?: CoachProfile,
  autoSpendAiUpgrades: boolean = false,
  currentWeek: number = 1
): TeamProgressionResult {
  const teamPassYds = isHome ? boxScore.passingYards.home : boxScore.passingYards.away;
  const teamRushYds = isHome ? boxScore.rushingYards.home : boxScore.rushingYards.away;
  const sacksAllowed = isHome ? boxScore.sacks.away : boxScore.sacks.home;
  const oppPassYds = isHome ? boxScore.passingYards.away : boxScore.passingYards.home;
  const oppRushYds = isHome ? boxScore.rushingYards.away : boxScore.rushingYards.home;
  const oppPoints = isHome ? boxScore.awayScore : boxScore.homeScore;

  const logByPlayerId = new Map<string, PlayerGameLog>();
  for (const log of boxScore.playerGameLogs) {
    if (log.teamId === team.id) {
      logByPlayerId.set(log.playerId, log);
    }
  }

  const updates: PlayerWeeklyXpUpdate[] = [];
  const updatedRoster: Player[] = team.roster.map(rawPlayer => {
    let player = ensurePlayerProgression(rawPlayer);
    const log = logByPlayerId.get(player.id);
    const gs = normalizeGameStats(log?.stats);
    const isStarter = player.depthChartOrder === 1;
    const bonusTags: string[] = [];

    // 1. Base participation / weekly practice XP
    let rawXp = isStarter ? 240 : player.depthChartOrder === 2 ? 150 : 95;

    // 2. Stat-driven XP by position
    if (player.position === 'QB' && gs) {
      rawXp +=
        gs.passYards * 2.1 +
        gs.passTDs * 175 +
        (gs.passCompletions || 0) * 7 +
        gs.rushYards * 3.0 +
        gs.rushTDs * 160 -
        gs.interceptionsThrown * 85;
      if (gs.passYards >= 300) {
        rawXp += 160;
        bonusTags.push('300+ PASS YDS');
      }
      if ((gs.passAttempts || 0) >= 15 && (gs.passCompletions || 0) / (gs.passAttempts || 1) >= 0.68) {
        rawXp += 110;
        bonusTags.push('EFFICIENT PASSING');
      }
    } else if (player.position === 'RB' && gs) {
      rawXp +=
        gs.rushYards * 4.8 +
        gs.rushTDs * 195 +
        gs.recYards * 4.4 +
        gs.receptions * 18 +
        gs.recTDs * 175;
      if (gs.rushYards + gs.recYards >= 100) {
        rawXp += 155;
        bonusTags.push('100+ SCRIMMAGE');
      }
    } else if (player.position === 'WR' && gs) {
      rawXp +=
        gs.recYards * 5.0 +
        gs.receptions * 24 +
        gs.recTDs * 205 +
        gs.rushYards * 5.2 +
        gs.rushTDs * 190;
      if (gs.recYards >= 100) {
        rawXp += 165;
        bonusTags.push('100+ REC YDS');
      }
      if (gs.rushAttempts >= 2 && gs.rushYards >= 15) {
        rawXp += 95;
        bonusTags.push('GADGET IMPACT');
      }
    } else if (player.position === 'TE') {
      if (gs) {
        rawXp +=
          gs.recYards * 5.8 +
          gs.receptions * 28 +
          gs.recTDs * 215 +
          gs.rushYards * 5.0;
        if (gs.recYards >= 75) {
          rawXp += 140;
          bonusTags.push('BIG TE GAME');
        }
      }
      if (isStarter || (player.depthChartOrder === 2 && (gameplan?.personnelPackage.startsWith('12') || gameplan?.personnelPackage.startsWith('22')))) {
        rawXp += Math.round(teamRushYds * 1.3);
      }
    } else if (player.position === 'OT' || player.position === 'OG' || player.position === 'C') {
      const share = isStarter ? 1.0 : 0.35;
      rawXp += (teamRushYds * 2.2 + teamPassYds * 0.65 + Math.max(0, 4 - sacksAllowed) * 85) * share;
      if (isStarter && sacksAllowed === 0) {
        rawXp += 160;
        bonusTags.push('CLEAN POCKET');
      } else if (isStarter && teamRushYds >= 140) {
        rawXp += 120;
        bonusTags.push('ROAD GRADERS');
      }
    } else if (player.position === 'EDGE' || player.position === 'DT') {
      if (gs) {
        rawXp += Math.min(10, gs.tackles) * 48 + gs.sacks * 280 + gs.forcedFumbles * 220;
        if (gs.sacks >= 2) {
          rawXp += 170;
          bonusTags.push('MULTI-SACK');
        }
      }
      if (isStarter && oppRushYds <= 95) {
        rawXp += 130;
        bonusTags.push('RUN WALL');
      }
    } else if (player.position === 'LB') {
      if (gs) {
        rawXp += Math.min(14, gs.tackles) * 54 + gs.sacks * 240 + gs.interceptions * 280 + gs.forcedFumbles * 220;
        if (gs.tackles >= 8) {
          rawXp += 135;
          bonusTags.push('TACKLE MACHINE');
        }
      }
      if (isStarter && oppPoints <= 20) {
        rawXp += 110;
      }
    } else if (player.position === 'CB' || player.position === 'FS' || player.position === 'SS') {
      if (gs) {
        rawXp += Math.min(10, gs.tackles) * 42 + gs.interceptions * 320 + gs.forcedFumbles * 200;
        if (gs.interceptions >= 1) {
          rawXp += 150;
          bonusTags.push('BALLHAWK INT');
        }
      }
      if (isStarter && oppPassYds <= 210) {
        rawXp += 145;
        bonusTags.push('NO-FLY ZONE');
      }
    } else if (player.position === 'K' || player.position === 'P') {
      if (gs) {
        rawXp += gs.fgMade * 115;
      }
    }

    // 3. Multipliers (Performance-earned Dev Trait, Position-Relative Age curve, Scheme Fit, Coach 'Player Developer', Gameplan Target)
    let devTrait = player.devTrait || 'Normal';

    // Breakout On-Field Performance Dev Promotion (performance alone can unlock Star -> Superstar -> X-Factor!)
    const isBreakoutWeek =
      (player.position === 'QB' && gs && gs.passYards >= 330 && gs.passTDs >= 3 && gs.interceptionsThrown === 0) ||
      (player.position === 'RB' && gs && gs.rushYards + gs.recYards >= 145 && gs.rushTDs + gs.recTDs >= 2) ||
      ((player.position === 'WR' || player.position === 'TE') && gs && gs.recYards >= 135 && gs.recTDs >= 2) ||
      ((player.position === 'EDGE' || player.position === 'DT') && gs && gs.sacks >= 2.5) ||
      (player.position === 'LB' && gs && (gs.tackles >= 11 || gs.sacks >= 2 || gs.interceptions >= 2)) ||
      ((player.position === 'CB' || player.position === 'FS' || player.position === 'SS') && gs && gs.interceptions >= 2);
    if (isBreakoutWeek && devTrait !== 'X-Factor' && Math.random() < 0.45) {
      devTrait = promoteDevTrait(devTrait);
      bonusTags.push(`BREAKOUT -> ${devTrait.toUpperCase()}`);
    }

    let multiplier = getDevTraitMultiplier(devTrait);

    const posCurve = POSITION_AGE_CURVES[player.position] || POSITION_AGE_CURVES.WR;
    const yearsToPhysicalDecline = posCurve.physicalDeclineAge - player.age;
    const ageMult =
      player.age <= 23 ? 1.22 :
      yearsToPhysicalDecline >= 4 ? 1.12 :
      yearsToPhysicalDecline >= 1 ? 1.0 :
      yearsToPhysicalDecline >= -1 ? 0.82 :
      0.64;
    multiplier *= ageMult;

    if (player.schemeFit === 'Scheme Fit') {
      multiplier *= 1.12;
      bonusTags.push('SCHEME FIT +12%');
    }

    if (coach?.skills['lead_t4'] && player.age < 25) {
      multiplier *= 1.25;
      bonusTags.push('PLAYER DEV +25%');
    }

    if (teamWon) {
      multiplier *= 1.08;
    }

    // Gameplan target fulfillment bonus
    const gpTarget = gameplan?.skillTouches?.find(t => t.playerId === player.id);
    if (gpTarget && gs) {
      const actualWorkload =
        player.position === 'RB' ? gs.rushAttempts + gs.receptions : gs.targets + gs.rushAttempts;
      const targetWorkload =
        player.position === 'RB'
          ? (gpTarget.targetCarries ?? 0)
          : Math.round(((gpTarget.targetSharePercent ?? 0) / 100) * 32);
      if (targetWorkload >= 4 && actualWorkload >= targetWorkload * 0.75) {
        multiplier *= 1.15;
        bonusTags.push('GAMEPLAN FOCUS +15%');
      }
    } else if (gameplan?.gadgetRusher?.playerId === player.id && gs && gs.rushAttempts >= 2) {
      multiplier *= 1.15;
      bonusTags.push('GADGET PLAN +15%');
    }

    const xpEarned = Math.max(50, Math.round(Math.max(40, rawXp) * 0.65 * multiplier));
    const oldXp = player.xp ?? 0;
    let newXp = oldXp + xpEarned;
    let xpReq = player.xpToNextUpgrade ?? calculateXpToNextUpgrade(player.age, player.overall, undefined, player.position);
    let upgradePointsEarned = 0;

    while (newXp >= xpReq) {
      newXp -= xpReq;
      upgradePointsEarned += 1;
      xpReq = Math.round((xpReq * 1.1) / 50) * 50;
    }

    const updatedStats = gs ? addStats(player.stats, gs) : { ...player.stats, gamesPlayed: player.stats.gamesPlayed + 1 };

    player = {
      ...player,
      devTrait,
      stats: updatedStats,
      xp: newXp,
      xpToNextUpgrade: xpReq,
      upgradePoints: (player.upgradePoints ?? 0) + upgradePointsEarned,
    };

    // AI teams automatically spend their earned upgrade points along their scheme archetypes
    if (autoSpendAiUpgrades && (player.upgradePoints ?? 0) > 0) {
      while ((player.upgradePoints ?? 0) > 0) {
        const recId = getRecommendedArchetypeId(player, gameplan);
        const applied = applyArchetypeUpgrade(player, recId, currentWeek, gameplan);
        if (!applied) break;
        player = applied.updatedPlayer;
      }
    }

    updates.push({
      playerId: player.id,
      playerName: player.name,
      position: player.position,
      age: player.age,
      devTrait,
      statSummary: formatWeeklyStatSummary(player.position, gs, {
        teamRushYds,
        sacksAllowed,
        oppRushYds,
        oppPassYds,
      }),
      xpEarned,
      oldXp,
      newXp: player.xp ?? 0,
      xpToNextUpgrade: player.xpToNextUpgrade ?? xpReq,
      upgradePointsEarned,
      totalUpgradePoints: player.upgradePoints ?? 0,
      bonusTags: bonusTags.slice(0, 3),
    });

    return player;
  });

  updates.sort((a, b) => {
    if (b.upgradePointsEarned !== a.upgradePointsEarned) return b.upgradePointsEarned - a.upgradePointsEarned;
    return b.xpEarned - a.xpEarned;
  });

  return {
    updatedTeam: {
      ...team,
      roster: updatedRoster,
    },
    playerXpUpdates: updates,
  };
}

/**
 * Computes a 0..100 season production score from actual on-field stats.
 * Drives uncapped offseason technical/mental progression (replaces static Madden potential caps).
 */
function computeSeasonProductionScore(p: Player): number {
  const s = p.stats;
  if (!s || s.gamesPlayed === 0) return p.depthChartOrder === 1 ? 35 : 22;

  switch (p.position) {
    case 'QB':
      return Math.min(100, Math.round((s.passYards / 46) + s.passTDs * 2.1 + (s.rushYards / 28) - s.interceptionsThrown * 1.8));
    case 'RB':
      return Math.min(100, Math.round(((s.rushYards + s.recYards) / 14) + (s.rushTDs + s.recTDs) * 2.8));
    case 'FB':
      return Math.min(100, Math.round(s.gamesPlayed * 3.0 + ((s.rushYards + s.recYards) / 8) + (s.rushTDs + s.recTDs) * 5));
    case 'WR':
      return Math.min(100, Math.round((s.recYards / 12.5) + s.recTDs * 3.0 + (s.receptions * 0.25)));
    case 'TE':
      return Math.min(100, Math.round((s.recYards / 9.5) + s.recTDs * 3.5 + (s.receptions * 0.35)));
    case 'EDGE':
    case 'DT':
      return Math.min(100, Math.round(s.sacks * 6.5 + s.tackles * 0.7 + s.forcedFumbles * 6));
    case 'LB':
      return Math.min(100, Math.round(s.tackles * 0.65 + s.sacks * 5 + s.interceptions * 10 + s.forcedFumbles * 6));
    case 'CB':
    case 'FS':
    case 'SS':
      return Math.min(100, Math.round(s.interceptions * 14 + s.tackles * 0.55 + s.forcedFumbles * 6 + s.gamesPlayed * 1.5));
    case 'OT':
    case 'OG':
    case 'C':
      return Math.min(100, Math.round(s.gamesPlayed * 3.8 + (p.depthChartOrder === 1 ? 18 : 6)));
    case 'K':
    case 'P':
      return Math.min(100, Math.round(s.fgMade * 2.6 + s.gamesPlayed * 2));
    default:
      return 35;
  }
}

const POSITION_TECHNICAL_ATTRS: Record<Position, (keyof PlayerAttributes)[]> = {
  QB: ['throwAccuracy', 'awareness'],
  RB: ['breakTackle', 'carrying', 'catching', 'routeRunning', 'awareness'],
  FB: ['runBlock', 'passBlock', 'catching', 'breakTackle', 'awareness'],
  WR: ['routeRunning', 'catching', 'awareness'],
  TE: ['catching', 'routeRunning', 'runBlock', 'passBlock', 'awareness'],
  OT: ['passBlock', 'runBlock', 'awareness'],
  OG: ['passBlock', 'runBlock', 'awareness'],
  C: ['passBlock', 'runBlock', 'awareness'],
  EDGE: ['passRush', 'blockShedding', 'tackle', 'awareness'],
  DT: ['blockShedding', 'passRush', 'tackle', 'awareness'],
  LB: ['tackle', 'zoneCoverage', 'blockShedding', 'awareness'],
  CB: ['manCoverage', 'zoneCoverage', 'awareness'],
  FS: ['zoneCoverage', 'manCoverage', 'tackle', 'awareness'],
  SS: ['zoneCoverage', 'tackle', 'hitPower', 'awareness'],
  K: ['kickAccuracy', 'awareness'],
  P: ['kickAccuracy', 'awareness'],
};

/**
 * Offseason Aging & Performance-Driven Development Engine:
 * - NO Madden potential ceiling! Players improve purely from on-field production, age window, and coach dev.
 * - Position-specific physical degradation: speed, agility, strength, and arm/leg power decay naturally
 *   once a player passes their position's decline age (e.g. RB 28+, WR/CB 30+, LB/EDGE/TE 31+, OL/DT 32+, QB 33+).
 * - Technical & mental ratings can STILL improve or hold steady into a player's 30s if they produce!
 */
export function applyOffseasonPlayerAgingAndDevelopment(
  rawPlayer: Player,
  coach?: CoachProfile
): Player {
  const player = ensurePlayerProgression(rawPlayer);
  const newAge = player.age + 1;
  const curve = POSITION_AGE_CURVES[player.position] || POSITION_AGE_CURVES.WR;
  const attrs: PlayerAttributes = { ...player.attributes };

  const prodScore = computeSeasonProductionScore(player);
  const coachDevBoost = coach?.skills['lead_t4'] && newAge < 25 ? 1.25 : 1.0;

  // 1) Performance-Driven Technical & Mental Growth (completely uncapped by static potential!)
  let techGrowthPoints = 0;
  if (prodScore >= 78) techGrowthPoints = 4;
  else if (prodScore >= 60) techGrowthPoints = 3;
  else if (prodScore >= 42) techGrowthPoints = 2;
  else if (newAge <= 24) techGrowthPoints = 2;
  else if (newAge <= curve.peakEndAge) techGrowthPoints = 1;

  techGrowthPoints = Math.round(techGrowthPoints * coachDevBoost);

  // Young players in physical prime can also gain +1 athletic burst from NFL strength & conditioning
  if (newAge <= 23 && prodScore >= 50) {
    if (attrs.strength < 99) attrs.strength = Math.min(99, attrs.strength + 1);
    if (attrs.agility < 99 && prodScore >= 65) attrs.agility = Math.min(99, attrs.agility + 1);
  }

  const techKeys = POSITION_TECHNICAL_ATTRS[player.position] || ['awareness'];
  for (let i = 0; i < techGrowthPoints; i++) {
    const key = techKeys[i % techKeys.length];
    const cur = attrs[key] ?? 70;
    if (cur < 99) {
      attrs[key] = Math.min(99, cur + 1);
    }
  }

  // Promote Dev Trait after elite full-season production
  let nextDevTrait: DevTrait = player.devTrait || 'Normal';
  if (prodScore >= 82 && nextDevTrait !== 'X-Factor') {
    nextDevTrait = promoteDevTrait(nextDevTrait);
  }

  // 2) Position-Specific Physical Attribute Degradation
  if (newAge >= curve.physicalDeclineAge) {
    const yearsPast = newAge - curve.physicalDeclineAge;
    const isSteep = newAge >= curve.steepDeclineAge;
    const speedDrop = isSteep ? Math.min(5, 2 + Math.floor(yearsPast / 2)) : 1 + (yearsPast >= 1 ? 1 : 0);
    const agilityDrop = isSteep ? Math.min(5, 2 + Math.floor(yearsPast / 2)) : 1;

    attrs.speed = Math.max(45, attrs.speed - speedDrop);
    attrs.agility = Math.max(45, attrs.agility - agilityDrop);

    // Subtle hit to breakTackle on aging RBs once speed/burst fades
    if (player.position === 'RB' && isSteep && attrs.breakTackle !== undefined) {
      attrs.breakTackle = Math.max(50, attrs.breakTackle - 1);
    }
  }

  if (newAge >= curve.strengthDeclineAge) {
    const strDrop = newAge >= curve.steepDeclineAge + 1 ? 2 : 1;
    attrs.strength = Math.max(45, attrs.strength - strDrop);
  }

  if (curve.powerDeclineAge !== undefined && newAge >= curve.powerDeclineAge) {
    const pwrDrop = newAge >= curve.powerDeclineAge + 2 ? 2 : 1;
    if (player.position === 'QB' && attrs.throwPower !== undefined) {
      attrs.throwPower = Math.max(60, attrs.throwPower - pwrDrop);
    }
    if ((player.position === 'K' || player.position === 'P') && attrs.kickPower !== undefined) {
      attrs.kickPower = Math.max(65, attrs.kickPower - pwrDrop);
    }
  }

  // 3) Recompute overall naturally from actual attribute delta (so physical decline lowers OVR while elite craft can offset it!)
  const rawBefore = computeRawOverallFromAttributes(player.position, player.attributes, player.overall);
  const rawAfter = computeRawOverallFromAttributes(player.position, attrs, player.overall);
  const naturalDelta = rawAfter - rawBefore;
  const newOvr = clamp99(Math.max(55, player.overall + naturalDelta));

  const yearsRemaining = Math.max(0, player.contract.yearsRemaining - 1);

  return {
    ...player,
    age: newAge,
    overall: newOvr,
    potential: Math.max(player.potential, newOvr),
    devTrait: nextDevTrait,
    attributes: attrs,
    xpToNextUpgrade: calculateXpToNextUpgrade(newAge, newOvr, undefined, player.position),
    contract: {
      ...player.contract,
      yearsRemaining,
    },
    stats: {
      gamesPlayed: 0,
      passAttempts: 0,
      passCompletions: 0,
      passYards: 0,
      passTDs: 0,
      interceptionsThrown: 0,
      rushAttempts: 0,
      rushYards: 0,
      rushTDs: 0,
      receptions: 0,
      targets: 0,
      recYards: 0,
      recTDs: 0,
      tackles: 0,
      sacks: 0,
      interceptions: 0,
      forcedFumbles: 0,
      fgMade: 0,
      fgAtt: 0,
    },
  };
}

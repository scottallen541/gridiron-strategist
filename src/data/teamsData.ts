import { Team } from '../types/team';
import { Player, Position, PlayerAttributes } from '../types/player';
import { NFL_TEAM_ROSTERS } from './nflRosters';

interface StarBiometricProfile {
  heightInches: number;
  weightLbs: number;
  attrs?: Partial<PlayerAttributes>;
}

const STAR_PLAYER_PROFILES: Record<string, StarBiometricProfile> = {
  // QBs
  'Patrick Mahomes': { heightInches: 74, weightLbs: 225, attrs: { throwPower: 97, throwAccuracy: 96, speed: 83, agility: 88, awareness: 98 } },
  'Josh Allen': { heightInches: 77, weightLbs: 237, attrs: { throwPower: 99, throwAccuracy: 89, speed: 88, strength: 88, breakTackle: 88, agility: 84, awareness: 92 } },
  'Lamar Jackson': { heightInches: 74, weightLbs: 215, attrs: { throwPower: 92, throwAccuracy: 89, speed: 96, agility: 96, breakTackle: 84, awareness: 93 } },
  'Joe Burrow': { heightInches: 76, weightLbs: 215, attrs: { throwPower: 91, throwAccuracy: 96, speed: 79, agility: 81, awareness: 96 } },
  'Jalen Hurts': { heightInches: 73, weightLbs: 223, attrs: { throwPower: 90, throwAccuracy: 86, speed: 89, strength: 85, breakTackle: 86, agility: 88 } },
  'Brock Purdy': { heightInches: 73, weightLbs: 220, attrs: { throwPower: 86, throwAccuracy: 91, speed: 82, agility: 85, awareness: 91 } },
  'Jared Goff': { heightInches: 76, weightLbs: 217, attrs: { throwPower: 89, throwAccuracy: 92, speed: 74, agility: 74, awareness: 91 } },
  'Tua Tagovailoa': { heightInches: 73, weightLbs: 225, attrs: { throwPower: 85, throwAccuracy: 92, speed: 79, agility: 80, awareness: 88 } },
  'Justin Herbert': { heightInches: 78, weightLbs: 236, attrs: { throwPower: 98, throwAccuracy: 91, speed: 84, strength: 83, agility: 81, awareness: 90 } },
  'C.J. Stroud': { heightInches: 75, weightLbs: 218, attrs: { throwPower: 92, throwAccuracy: 92, speed: 82, agility: 83, awareness: 89 } },
  'Jayden Daniels': { heightInches: 76, weightLbs: 210, attrs: { throwPower: 90, throwAccuracy: 89, speed: 94, agility: 93, awareness: 88 } },
  'Caleb Williams': { heightInches: 73, weightLbs: 215, attrs: { throwPower: 94, throwAccuracy: 84, speed: 87, agility: 89, awareness: 81 } },
  'Jordan Love': { heightInches: 76, weightLbs: 219, attrs: { throwPower: 94, throwAccuracy: 88, speed: 83, agility: 84, awareness: 86 } },
  'Kyler Murray': { heightInches: 70, weightLbs: 207, attrs: { throwPower: 92, throwAccuracy: 86, speed: 93, agility: 95, awareness: 85 } },
  'Anthony Richardson': { heightInches: 76, weightLbs: 244, attrs: { throwPower: 98, throwAccuracy: 74, speed: 92, strength: 88, breakTackle: 87, agility: 87 } },

  // RBs
  'Christian McCaffrey': { heightInches: 71, weightLbs: 205, attrs: { speed: 92, agility: 96, breakTackle: 88, catching: 92, routeRunning: 90, carrying: 93, strength: 77 } },
  'Derrick Henry': { heightInches: 75, weightLbs: 247, attrs: { speed: 92, strength: 94, breakTackle: 97, carrying: 93, agility: 81, catching: 68, routeRunning: 62 } },
  'Saquon Barkley': { heightInches: 72, weightLbs: 233, attrs: { speed: 95, agility: 94, breakTackle: 94, strength: 86, catching: 82, routeRunning: 79, carrying: 91 } },
  'Jahmyr Gibbs': { heightInches: 69, weightLbs: 200, attrs: { speed: 96, agility: 96, breakTackle: 84, catching: 86, routeRunning: 84, strength: 72 } },
  'David Montgomery': { heightInches: 71, weightLbs: 224, attrs: { speed: 86, strength: 88, breakTackle: 93, carrying: 92, agility: 82 } },
  'Isiah Pacheco': { heightInches: 70, weightLbs: 216, attrs: { speed: 93, strength: 84, breakTackle: 89, agility: 86, carrying: 88 } },
  'Nick Chubb': { heightInches: 71, weightLbs: 227, attrs: { speed: 89, strength: 90, breakTackle: 95, carrying: 94, agility: 83 } },
  'De\'Von Achane': { heightInches: 69, weightLbs: 188, attrs: { speed: 97, agility: 95, catching: 83, routeRunning: 81, breakTackle: 79, strength: 68 } },
  'Breece Hall': { heightInches: 71, weightLbs: 217, attrs: { speed: 93, agility: 90, breakTackle: 88, catching: 85, routeRunning: 80 } },
  'Bijan Robinson': { heightInches: 71, weightLbs: 215, attrs: { speed: 92, agility: 96, breakTackle: 91, catching: 86, routeRunning: 84 } },
  'Jonathan Taylor': { heightInches: 70, weightLbs: 226, attrs: { speed: 94, strength: 86, breakTackle: 93, carrying: 92, agility: 88 } },
  'Josh Jacobs': { heightInches: 70, weightLbs: 223, attrs: { speed: 89, strength: 86, breakTackle: 93, carrying: 92, agility: 86 } },

  // WRs
  'Tyreek Hill': { heightInches: 70, weightLbs: 191, attrs: { speed: 99, agility: 97, routeRunning: 94, catching: 92, strength: 68 } },
  'Xavier Worthy': { heightInches: 71, weightLbs: 165, attrs: { speed: 98, agility: 93, routeRunning: 82, catching: 81, strength: 58 } },
  'Justin Jefferson': { heightInches: 73, weightLbs: 195, attrs: { speed: 93, agility: 96, routeRunning: 98, catching: 97, strength: 72 } },
  'Ja\'Marr Chase': { heightInches: 72, weightLbs: 201, attrs: { speed: 95, agility: 94, routeRunning: 94, catching: 95, breakTackle: 88, strength: 77 } },
  'CeeDee Lamb': { heightInches: 74, weightLbs: 200, attrs: { speed: 93, agility: 95, routeRunning: 96, catching: 95, breakTackle: 84 } },
  'A.J. Brown': { heightInches: 73, weightLbs: 226, attrs: { speed: 91, strength: 87, routeRunning: 92, catching: 94, breakTackle: 91, agility: 87 } },
  'DeVonta Smith': { heightInches: 72, weightLbs: 170, attrs: { speed: 93, agility: 95, routeRunning: 94, catching: 91, strength: 61 } },
  'Amon-Ra St. Brown': { heightInches: 72, weightLbs: 202, attrs: { speed: 90, agility: 95, routeRunning: 97, catching: 96, awareness: 95 } },
  'Mike Evans': { heightInches: 77, weightLbs: 231, attrs: { speed: 88, strength: 85, catching: 95, routeRunning: 90, breakTackle: 84 } },
  'Tee Higgins': { heightInches: 76, weightLbs: 219, attrs: { speed: 89, strength: 81, catching: 92, routeRunning: 88 } },
  'Rashee Rice': { heightInches: 73, weightLbs: 204, attrs: { speed: 92, agility: 89, routeRunning: 87, catching: 89, breakTackle: 86 } },
  'Deebo Samuel': { heightInches: 72, weightLbs: 215, attrs: { speed: 91, strength: 84, breakTackle: 92, catching: 85, routeRunning: 84 } },
  'Brandon Aiyuk': { heightInches: 72, weightLbs: 200, attrs: { speed: 92, agility: 91, routeRunning: 93, catching: 90 } },
  'Jaylen Waddle': { heightInches: 70, weightLbs: 185, attrs: { speed: 97, agility: 94, routeRunning: 90, catching: 88, strength: 64 } },
  'Zay Flowers': { heightInches: 69, weightLbs: 183, attrs: { speed: 94, agility: 96, routeRunning: 89, catching: 86, strength: 63 } },
  'DK Metcalf': { heightInches: 76, weightLbs: 235, attrs: { speed: 96, strength: 90, catching: 87, routeRunning: 82, breakTackle: 88 } },
  'Nico Collins': { heightInches: 76, weightLbs: 215, attrs: { speed: 93, strength: 84, catching: 93, routeRunning: 92, breakTackle: 87 } },
  'Puka Nacua': { heightInches: 74, weightLbs: 205, attrs: { speed: 91, agility: 92, routeRunning: 93, catching: 95, breakTackle: 89 } },
  'DJ Moore': { heightInches: 72, weightLbs: 210, attrs: { speed: 93, agility: 92, routeRunning: 89, catching: 89, breakTackle: 86 } },
  'Terry McLaurin': { heightInches: 72, weightLbs: 210, attrs: { speed: 94, agility: 92, routeRunning: 92, catching: 92 } },
  'Malik Nabers': { heightInches: 72, weightLbs: 200, attrs: { speed: 95, agility: 96, routeRunning: 90, catching: 90, breakTackle: 85 } },
  'Garrett Wilson': { heightInches: 72, weightLbs: 183, attrs: { speed: 94, agility: 96, routeRunning: 93, catching: 91 } },
  'Drake London': { heightInches: 76, weightLbs: 213, attrs: { speed: 89, strength: 83, catching: 93, routeRunning: 89, breakTackle: 84 } },

  // TEs
  'Travis Kelce': { heightInches: 77, weightLbs: 250, attrs: { speed: 83, agility: 86, routeRunning: 95, catching: 96, awareness: 97, runBlock: 74, passBlock: 73, strength: 81 } },
  'George Kittle': { heightInches: 76, weightLbs: 250, attrs: { speed: 87, agility: 87, routeRunning: 91, catching: 93, runBlock: 90, passBlock: 84, strength: 88, breakTackle: 90 } },
  'Mark Andrews': { heightInches: 77, weightLbs: 247, attrs: { speed: 84, agility: 84, routeRunning: 90, catching: 93, runBlock: 79, strength: 83 } },
  'Isaiah Likely': { heightInches: 76, weightLbs: 245, attrs: { speed: 87, agility: 87, routeRunning: 86, catching: 87, breakTackle: 85, runBlock: 73 } },
  'Sam LaPorta': { heightInches: 75, weightLbs: 245, attrs: { speed: 87, agility: 88, routeRunning: 89, catching: 90, runBlock: 78, strength: 81 } },
  'Dallas Goedert': { heightInches: 77, weightLbs: 256, attrs: { speed: 84, agility: 83, routeRunning: 86, catching: 89, runBlock: 83, strength: 85 } },
  'Dalton Kincaid': { heightInches: 76, weightLbs: 240, attrs: { speed: 87, agility: 88, routeRunning: 88, catching: 88, runBlock: 69 } },
  'Dawson Knox': { heightInches: 76, weightLbs: 254, attrs: { speed: 83, strength: 84, runBlock: 82, catching: 80, routeRunning: 76 } },
  'Evan Engram': { heightInches: 75, weightLbs: 240, attrs: { speed: 89, agility: 89, routeRunning: 88, catching: 87, runBlock: 67 } },
  'Noah Gray': { heightInches: 75, weightLbs: 240, attrs: { speed: 83, agility: 82, routeRunning: 79, catching: 81, runBlock: 75 } },
  'Brock Bowers': { heightInches: 76, weightLbs: 243, attrs: { speed: 89, agility: 90, routeRunning: 92, catching: 94, breakTackle: 88, runBlock: 78 } },
  'Trey McBride': { heightInches: 76, weightLbs: 246, attrs: { speed: 87, agility: 87, routeRunning: 91, catching: 93, breakTackle: 87, runBlock: 80 } },

  // OL
  'Trent Williams': { heightInches: 77, weightLbs: 320, attrs: { strength: 97, passBlock: 96, runBlock: 98, awareness: 96, agility: 78 } },
  'Penei Sewell': { heightInches: 77, weightLbs: 335, attrs: { strength: 95, passBlock: 92, runBlock: 97, agility: 82, speed: 75 } },
  'Lane Johnson': { heightInches: 78, weightLbs: 325, attrs: { strength: 94, passBlock: 96, runBlock: 93, agility: 80 } },
  'Tristan Wirfs': { heightInches: 77, weightLbs: 320, attrs: { strength: 95, passBlock: 97, runBlock: 94, agility: 83 } },
  'Creed Humphrey': { heightInches: 76, weightLbs: 302, attrs: { strength: 94, passBlock: 95, runBlock: 96, awareness: 95 } },
  'Joe Thuney': { heightInches: 77, weightLbs: 308, attrs: { strength: 90, passBlock: 94, runBlock: 89, awareness: 94 } },
  'Trey Smith': { heightInches: 78, weightLbs: 321, attrs: { strength: 94, passBlock: 85, runBlock: 92 } },
  'Quenton Nelson': { heightInches: 77, weightLbs: 330, attrs: { strength: 96, passBlock: 92, runBlock: 96, awareness: 94 } },
  'Chris Lindstrom': { heightInches: 76, weightLbs: 307, attrs: { strength: 93, passBlock: 92, runBlock: 96, agility: 80 } },

  // DL & EDGE
  'Chris Jones': { heightInches: 78, weightLbs: 310, attrs: { speed: 79, strength: 95, passRush: 97, blockShedding: 92, tackle: 88 } },
  'Dexter Lawrence II': { heightInches: 76, weightLbs: 340, attrs: { speed: 76, strength: 98, passRush: 95, blockShedding: 97, tackle: 91 } },
  'Myles Garrett': { heightInches: 76, weightLbs: 272, attrs: { speed: 89, strength: 96, agility: 87, passRush: 98, blockShedding: 94, tackle: 90 } },
  'Micah Parsons': { heightInches: 75, weightLbs: 245, attrs: { speed: 93, agility: 92, strength: 85, passRush: 96, blockShedding: 88, tackle: 88 } },
  'Nick Bosa': { heightInches: 76, weightLbs: 266, attrs: { speed: 86, strength: 92, agility: 86, passRush: 96, blockShedding: 93, tackle: 89 } },
  'T.J. Watt': { heightInches: 76, weightLbs: 252, attrs: { speed: 88, strength: 91, agility: 88, passRush: 97, blockShedding: 94, hitPower: 93 } },
  'Aidan Hutchinson': { heightInches: 79, weightLbs: 268, attrs: { speed: 87, agility: 88, strength: 89, passRush: 94, blockShedding: 90 } },
  'Maxx Crosby': { heightInches: 77, weightLbs: 255, attrs: { speed: 88, agility: 87, strength: 89, passRush: 95, blockShedding: 93 } },
  'Trey Hendrickson': { heightInches: 76, weightLbs: 270, attrs: { speed: 86, strength: 89, passRush: 95, blockShedding: 88, tackle: 84 } },
  'Montez Sweat': { heightInches: 78, weightLbs: 262, attrs: { speed: 89, strength: 88, passRush: 90, blockShedding: 87, tackle: 84 } },
  'Jalen Carter': { heightInches: 75, weightLbs: 314, attrs: { speed: 82, strength: 94, passRush: 91, blockShedding: 90, agility: 82 } },

  // LBs
  'Fred Warner': { heightInches: 75, weightLbs: 230, attrs: { speed: 88, agility: 88, zoneCoverage: 92, manCoverage: 85, tackle: 95, blockShedding: 88, awareness: 97 } },
  'Roquan Smith': { heightInches: 73, weightLbs: 236, attrs: { speed: 87, agility: 86, zoneCoverage: 86, manCoverage: 78, tackle: 96, blockShedding: 92, hitPower: 93 } },
  'Nick Bolton': { heightInches: 71, weightLbs: 237, attrs: { speed: 82, agility: 81, zoneCoverage: 77, manCoverage: 71, tackle: 94, blockShedding: 90, hitPower: 91 } },
  'Leo Chenal': { heightInches: 75, weightLbs: 250, attrs: { speed: 83, strength: 91, tackle: 86, blockShedding: 88, zoneCoverage: 71, manCoverage: 66, hitPower: 90 } },
  'Dre Greenlaw': { heightInches: 72, weightLbs: 230, attrs: { speed: 87, agility: 85, zoneCoverage: 82, manCoverage: 76, tackle: 89, hitPower: 92 } },

  // DBs
  'Trent McDuffie': { heightInches: 71, weightLbs: 193, attrs: { speed: 93, agility: 94, manCoverage: 93, zoneCoverage: 93, tackle: 84, awareness: 93 } },
  'Sauce Gardner': { heightInches: 75, weightLbs: 190, attrs: { speed: 93, agility: 92, manCoverage: 96, zoneCoverage: 92, awareness: 93 } },
  'Patrick Surtain II': { heightInches: 74, weightLbs: 202, attrs: { speed: 93, agility: 92, manCoverage: 97, zoneCoverage: 93, awareness: 95 } },
  'Derek Stingley Jr.': { heightInches: 72, weightLbs: 190, attrs: { speed: 95, agility: 94, manCoverage: 95, zoneCoverage: 92, awareness: 91 } },
  'Jaylon Johnson': { heightInches: 72, weightLbs: 196, attrs: { speed: 92, agility: 92, manCoverage: 92, zoneCoverage: 93, awareness: 92 } },
  'Jalen Ramsey': { heightInches: 73, weightLbs: 208, attrs: { speed: 91, strength: 78, manCoverage: 92, zoneCoverage: 91, tackle: 84, hitPower: 85 } },
  'Kyle Hamilton': { heightInches: 76, weightLbs: 220, attrs: { speed: 89, strength: 83, zoneCoverage: 92, manCoverage: 87, tackle: 91, hitPower: 91, blockShedding: 84 } },
  'Antoine Winfield Jr.': { heightInches: 69, weightLbs: 203, attrs: { speed: 91, agility: 92, zoneCoverage: 94, manCoverage: 87, tackle: 90, hitPower: 89 } },
  'Jessie Bates III': { heightInches: 73, weightLbs: 200, attrs: { speed: 91, agility: 91, zoneCoverage: 95, manCoverage: 85, awareness: 95, tackle: 86 } },
  'Budda Baker': { heightInches: 70, weightLbs: 195, attrs: { speed: 91, agility: 91, tackle: 92, hitPower: 91, zoneCoverage: 85, manCoverage: 80 } },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clampAttr(val: number): number {
  return Math.max(40, Math.min(99, Math.round(val)));
}

function getDefaultBiometrics(position: Position, seed: number): { heightInches: number; weightLbs: number } {
  const hVar = (seed % 5) - 2; // -2 to +2 inches
  const wVar = ((seed >> 3) % 19) - 9; // -9 to +9 lbs
  switch (position) {
    case 'QB': return { heightInches: 75 + hVar, weightLbs: 220 + wVar };
    case 'RB': return { heightInches: 71 + hVar, weightLbs: 212 + wVar };
    case 'WR': return { heightInches: 73 + hVar, weightLbs: 200 + wVar };
    case 'TE': return { heightInches: 76 + Math.min(2, hVar), weightLbs: 248 + wVar };
    case 'OT': return { heightInches: 78 + Math.min(2, hVar), weightLbs: 318 + wVar };
    case 'OG': return { heightInches: 76 + hVar, weightLbs: 315 + wVar };
    case 'C': return { heightInches: 75 + hVar, weightLbs: 305 + wVar };
    case 'EDGE': return { heightInches: 76 + hVar, weightLbs: 258 + wVar };
    case 'DT': return { heightInches: 75 + hVar, weightLbs: 308 + wVar };
    case 'LB': return { heightInches: 74 + hVar, weightLbs: 236 + wVar };
    case 'CB': return { heightInches: 72 + hVar, weightLbs: 194 + wVar };
    case 'FS': return { heightInches: 72 + hVar, weightLbs: 202 + wVar };
    case 'SS': return { heightInches: 73 + hVar, weightLbs: 210 + wVar };
    case 'K':
    case 'P': return { heightInches: 73 + hVar, weightLbs: 200 + wVar };
  }
}

// Helper to generate a realistic football player with granular attributes & biometrics
export function createPlayer(
  id: string,
  name: string,
  position: Position,
  age: number,
  overall: number,
  potential: number,
  salary: number,
  years: number,
  depthOrder: number,
  college: string = 'State University'
): Player {
  const seed = hashSeed(`${id}_${name}`);
  const archetype = seed % 3; // 0 = Speed/Finesse, 1 = Balanced, 2 = Power/Physical
  const star = STAR_PLAYER_PROFILES[name];
  const baseBio = getDefaultBiometrics(position, seed);
  const heightInches = star ? star.heightInches : baseBio.heightInches;
  const weightLbs = star ? star.weightLbs : baseBio.weightLbs;

  const isOL = position === 'OT' || position === 'OG' || position === 'C';
  const isDL = position === 'EDGE' || position === 'DT';
  const isDB = position === 'CB' || position === 'FS' || position === 'SS';
  const isOffense = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'].includes(position);

  const delta = overall - 78;
  const spdBias = archetype === 0 ? 4 : archetype === 2 ? -3 : 0;
  const strBias = archetype === 2 ? 5 : archetype === 0 ? -4 : 0;
  const agiBias = archetype === 0 ? 4 : archetype === 2 ? -3 : 1;

  const baseAttrs: PlayerAttributes = {
    speed: clampAttr(
      position === 'WR' || position === 'CB' ? 90 + delta * 0.35 + spdBias :
      position === 'RB' || position === 'FS' || position === 'SS' ? 88 + delta * 0.35 + spdBias :
      position === 'EDGE' ? 83 + delta * 0.3 + spdBias :
      position === 'LB' ? 82 + delta * 0.3 + spdBias :
      position === 'TE' ? 81 + delta * 0.35 + spdBias :
      position === 'QB' ? 79 + delta * 0.3 + spdBias * 1.5 :
      position === 'DT' ? 72 + delta * 0.25 + spdBias :
      68 + delta * 0.2
    ),
    strength: clampAttr(
      isOL || position === 'DT' ? 87 + delta * 0.45 + strBias :
      position === 'EDGE' || position === 'LB' || position === 'TE' ? 81 + delta * 0.4 + strBias :
      position === 'RB' ? 77 + delta * 0.35 + strBias :
      position === 'QB' || position === 'SS' ? 72 + delta * 0.25 + strBias :
      66 + delta * 0.25 + strBias
    ),
    agility: clampAttr(
      position === 'WR' || position === 'CB' || position === 'RB' ? 87 + delta * 0.4 + agiBias :
      position === 'FS' || position === 'SS' || position === 'TE' || position === 'LB' || position === 'EDGE' ? 81 + delta * 0.35 + agiBias :
      position === 'QB' ? 80 + delta * 0.35 + agiBias :
      72 + delta * 0.3
    ),
    awareness: clampAttr(overall + ((seed >> 5) % 7) - 3),
    // Offensive
    throwPower: position === 'QB' ? clampAttr(overall + 2 + strBias * 0.8) : 48,
    throwAccuracy: position === 'QB' ? clampAttr(overall + (archetype === 1 ? 3 : -1)) : 45,
    carrying: position === 'RB' ? clampAttr(overall + (archetype === 2 ? 3 : 0)) : 65,
    breakTackle: position === 'RB' ? clampAttr(overall + strBias * 0.9) : position === 'TE' ? clampAttr(overall - 3 + strBias * 0.6) : position === 'WR' ? clampAttr(overall - 8 + strBias * 0.7) : 55,
    catching: position === 'WR' || position === 'TE' ? clampAttr(overall + (archetype === 2 ? 2 : 0)) : position === 'RB' ? clampAttr(overall - 7 + agiBias) : 50,
    routeRunning: position === 'WR' ? clampAttr(overall + (archetype === 0 ? 3 : 0)) : position === 'TE' ? clampAttr(overall - 2 + (archetype === 0 ? 4 : -3)) : position === 'RB' ? clampAttr(overall - 10 + agiBias) : 48,
    passBlock: isOL ? clampAttr(overall + (position === 'OT' ? 2 : 0) + (archetype === 0 ? 3 : -1)) : position === 'TE' ? clampAttr(overall - 9 + strBias) : position === 'RB' ? clampAttr(overall - 14 + strBias) : 40,
    runBlock: isOL ? clampAttr(overall + (position === 'OG' || position === 'C' ? 2 : 0) + strBias * 0.7) : position === 'TE' ? clampAttr(overall - 6 + strBias * 1.1) : 40,
    // Defensive
    tackle: !isOffense ? clampAttr(overall + (position === 'LB' ? 3 : position === 'CB' ? -9 : 0) + strBias * 0.5) : 40,
    hitPower: !isOffense ? clampAttr(overall - 2 + strBias * 0.9) : 42,
    blockShedding: isDL || position === 'LB' ? clampAttr(overall + strBias * 0.7) : isDB ? clampAttr(overall - 16) : 45,
    passRush: isDL ? clampAttr(overall + 2 + (archetype === 0 ? 2 : 0)) : position === 'LB' ? clampAttr(overall - 8) : 45,
    manCoverage: position === 'CB' ? clampAttr(overall + (archetype === 0 ? 3 : -1)) : position === 'FS' || position === 'SS' ? clampAttr(overall - 5) : position === 'LB' ? clampAttr(overall - 12 + spdBias) : 45,
    zoneCoverage: isDB ? clampAttr(overall + (archetype === 1 ? 3 : 0)) : position === 'LB' ? clampAttr(overall - 6 + (archetype === 0 ? 4 : -4)) : 45,
    // Special
    kickPower: position === 'K' || position === 'P' ? clampAttr(overall + 3) : 40,
    kickAccuracy: position === 'K' || position === 'P' ? clampAttr(overall) : 40,
  };

  const finalAttrs: PlayerAttributes = {
    ...baseAttrs,
    ...(star?.attrs || {}),
  };

  return {
    id,
    name,
    position,
    age,
    heightInches,
    weightLbs,
    overall,
    potential,
    depthChartOrder: depthOrder,
    morale: 85 + (seed % 12),
    stamina: 88 + ((seed >> 2) % 10),
    injuryStatus: 'Healthy',
    schemeFit: overall > 82 ? 'Scheme Fit' : (seed % 10) > 2 ? 'Scheme Fit' : 'Neutral',
    college,
    contract: {
      salaryPerYear: salary,
      yearsRemaining: years,
      guaranteed: Math.round(salary * years * 0.55 * 10) / 10,
      totalValue: Math.round(salary * years * 10) / 10,
    },
    attributes: finalAttrs,
    stats: {
      gamesPlayed: 0,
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

// Generate complete starting rosters for flagship teams
function buildChiefsRoster(): Player[] {
  return [
    createPlayer('kc_qb1', 'Patrick Mahomes', 'QB', 29, 99, 99, 45.0, 4, 1, 'Texas Tech'),
    createPlayer('kc_qb2', 'Carson Wentz', 'QB', 31, 74, 74, 3.5, 1, 2, 'North Dakota St'),
    createPlayer('kc_rb1', 'Isiah Pacheco', 'RB', 25, 87, 89, 4.2, 2, 1, 'Rutgers'),
    createPlayer('kc_rb2', 'Kareem Hunt', 'RB', 29, 79, 79, 2.0, 1, 2, 'Toledo'),
    createPlayer('kc_wr1', 'Rashee Rice', 'WR', 24, 88, 92, 3.8, 3, 1, 'SMU'),
    createPlayer('kc_wr2', 'Xavier Worthy', 'WR', 21, 82, 91, 3.2, 4, 2, 'Texas'),
    createPlayer('kc_wr3', 'Hollywood Brown', 'WR', 27, 81, 82, 7.0, 1, 3, 'Oklahoma'),
    createPlayer('kc_wr4', 'JuJu Smith-Schuster', 'WR', 28, 78, 78, 2.5, 1, 4, 'USC'),
    createPlayer('kc_te1', 'Travis Kelce', 'TE', 35, 93, 93, 17.0, 2, 1, 'Cincinnati'),
    createPlayer('kc_te2', 'Noah Gray', 'TE', 25, 78, 82, 2.5, 2, 2, 'Duke'),
    createPlayer('kc_ot1', 'Jawaan Taylor', 'OT', 27, 82, 84, 20.0, 3, 1, 'Florida'),
    createPlayer('kc_og1', 'Joe Thuney', 'OG', 32, 91, 91, 16.0, 2, 1, 'NC State'),
    createPlayer('kc_c1', 'Creed Humphrey', 'C', 25, 95, 97, 18.0, 4, 1, 'Oklahoma'),
    createPlayer('kc_og2', 'Trey Smith', 'OG', 25, 88, 92, 5.0, 1, 1, 'Tennessee'),
    createPlayer('kc_ot2', 'Kingsley Suamataia', 'OT', 21, 75, 84, 2.2, 4, 1, 'BYU'),
    createPlayer('kc_dt1', 'Chris Jones', 'DT', 30, 97, 97, 31.5, 3, 1, 'Mississippi State'),
    createPlayer('kc_dt2', 'Tershawn Wharton', 'DT', 26, 80, 83, 4.0, 2, 2, 'Missouri S&T'),
    createPlayer('kc_edge1', 'George Karlaftis', 'EDGE', 23, 86, 91, 3.6, 2, 1, 'Purdue'),
    createPlayer('kc_edge2', 'Mike Danna', 'EDGE', 27, 80, 82, 8.0, 3, 2, 'Michigan'),
    createPlayer('kc_lb1', 'Nick Bolton', 'LB', 24, 89, 92, 6.0, 1, 1, 'Missouri'),
    createPlayer('kc_lb2', 'Leo Chenal', 'LB', 24, 82, 86, 2.4, 2, 2, 'Wisconsin'),
    createPlayer('kc_cb1', 'Trent McDuffie', 'CB', 24, 93, 96, 4.0, 2, 1, 'Washington'),
    createPlayer('kc_cb2', 'Jaylen Watson', 'CB', 26, 81, 84, 2.2, 2, 2, 'Washington State'),
    createPlayer('kc_cb3', 'Chamarri Conner', 'CB', 24, 79, 83, 1.5, 3, 3, 'Virginia Tech'),
    createPlayer('kc_fs1', 'Justin Reid', 'FS', 27, 84, 85, 10.5, 1, 1, 'Stanford'),
    createPlayer('kc_ss1', 'Bryan Cook', 'SS', 25, 81, 85, 2.6, 2, 1, 'Cincinnati'),
    createPlayer('kc_k1', 'Harrison Butker', 'K', 29, 92, 92, 6.4, 4, 1, 'Georgia Tech'),
    createPlayer('kc_p1', 'Matt Araiza', 'P', 26, 80, 82, 1.2, 2, 1, 'San Diego State'),
  ];
}

function build49ersRoster(): Player[] {
  return [
    createPlayer('sf_qb1', 'Brock Purdy', 'QB', 25, 88, 92, 1.1, 1, 1, 'Iowa State'),
    createPlayer('sf_rb1', 'Christian McCaffrey', 'RB', 28, 98, 98, 19.0, 2, 1, 'Stanford'),
    createPlayer('sf_rb2', 'Jordan Mason', 'RB', 25, 82, 85, 2.0, 1, 2, 'Georgia Tech'),
    createPlayer('sf_wr1', 'Deebo Samuel', 'WR', 28, 90, 90, 23.5, 2, 1, 'South Carolina'),
    createPlayer('sf_wr2', 'Brandon Aiyuk', 'WR', 26, 91, 93, 30.0, 4, 2, 'Arizona State'),
    createPlayer('sf_wr3', 'Jauan Jennings', 'WR', 27, 82, 84, 7.5, 2, 3, 'Tennessee'),
    createPlayer('sf_wr4', 'Ricky Pearsall', 'WR', 24, 80, 88, 3.1, 4, 4, 'Florida'),
    createPlayer('sf_te1', 'George Kittle', 'TE', 31, 95, 95, 15.0, 2, 1, 'Iowa'),
    createPlayer('sf_te2', 'Eric Saubert', 'TE', 30, 74, 74, 1.5, 1, 2, 'Drake'),
    createPlayer('sf_ot1', 'Trent Williams', 'OT', 36, 98, 98, 27.5, 3, 1, 'Oklahoma'),
    createPlayer('sf_og1', 'Aaron Banks', 'OG', 27, 79, 82, 3.5, 1, 1, 'Notre Dame'),
    createPlayer('sf_c1', 'Jake Brendel', 'C', 32, 77, 77, 4.0, 2, 1, 'UCLA'),
    createPlayer('sf_og2', 'Dominick Puni', 'OG', 24, 82, 88, 2.0, 4, 1, 'Kansas'),
    createPlayer('sf_ot2', 'Colton McKivitz', 'OT', 28, 76, 78, 6.0, 2, 1, 'West Virginia'),
    createPlayer('sf_edge1', 'Nick Bosa', 'EDGE', 27, 97, 97, 34.0, 4, 1, 'Ohio State'),
    createPlayer('sf_dt1', 'Maliek Collins', 'DT', 29, 82, 82, 8.5, 1, 1, 'Nebraska'),
    createPlayer('sf_dt2', 'Javon Hargrave', 'DT', 31, 87, 87, 21.0, 2, 1, 'SC State'),
    createPlayer('sf_edge2', 'Leonard Floyd', 'EDGE', 32, 83, 83, 10.0, 2, 2, 'Georgia'),
    createPlayer('sf_lb1', 'Fred Warner', 'LB', 28, 98, 98, 19.5, 3, 1, 'BYU'),
    createPlayer('sf_lb2', 'Dre Greenlaw', 'LB', 27, 87, 88, 8.0, 1, 2, 'Arkansas'),
    createPlayer('sf_cb1', 'Charvarius Ward', 'CB', 28, 89, 89, 13.5, 1, 1, 'Middle Tennessee'),
    createPlayer('sf_cb2', 'Deommodore Lenoir', 'CB', 25, 86, 89, 15.0, 5, 2, 'Oregon'),
    createPlayer('sf_cb3', 'Renardo Green', 'CB', 24, 80, 86, 2.0, 4, 3, 'Florida State'),
    createPlayer('sf_fs1', 'Ji\'Ayir Brown', 'FS', 24, 80, 85, 2.0, 3, 1, 'Penn State'),
    createPlayer('sf_ss1', 'Talanoa Hufanga', 'SS', 25, 86, 88, 3.5, 1, 1, 'USC'),
    createPlayer('sf_k1', 'Jake Moody', 'K', 25, 79, 83, 1.8, 3, 1, 'Michigan'),
    createPlayer('sf_p1', 'Mitch Wishnowsky', 'P', 32, 81, 81, 3.0, 2, 1, 'Utah'),
  ];
}

function buildRavensRoster(): Player[] {
  return [
    createPlayer('bal_qb1', 'Lamar Jackson', 'QB', 27, 98, 98, 52.0, 4, 1, 'Louisville'),
    createPlayer('bal_rb1', 'Derrick Henry', 'RB', 30, 94, 94, 9.0, 2, 1, 'Alabama'),
    createPlayer('bal_rb2', 'Justice Hill', 'RB', 27, 80, 81, 3.0, 2, 2, 'Oklahoma State'),
    createPlayer('bal_wr1', 'Zay Flowers', 'WR', 24, 88, 93, 3.5, 3, 1, 'Boston College'),
    createPlayer('bal_wr2', 'Rashod Bateman', 'WR', 25, 82, 85, 6.0, 3, 2, 'Minnesota'),
    createPlayer('bal_wr3', 'Nelson Agholor', 'WR', 31, 77, 77, 3.5, 1, 3, 'USC'),
    createPlayer('bal_wr4', 'Tylan Wallace', 'WR', 25, 76, 79, 1.5, 1, 4, 'Oklahoma State'),
    createPlayer('bal_te1', 'Mark Andrews', 'TE', 29, 92, 92, 14.0, 2, 1, 'Oklahoma'),
    createPlayer('bal_te2', 'Isaiah Likely', 'TE', 24, 84, 89, 2.0, 2, 2, 'Coastal Carolina'),
    createPlayer('bal_ot1', 'Ronnie Stanley', 'OT', 30, 87, 87, 15.0, 1, 1, 'Notre Dame'),
    createPlayer('bal_og1', 'Patrick Mekari', 'OG', 27, 80, 81, 5.5, 2, 1, 'California'),
    createPlayer('bal_c1', 'Tyler Linderbaum', 'C', 24, 92, 96, 3.5, 2, 1, 'Iowa'),
    createPlayer('bal_og2', 'Daniel Faalele', 'OG', 25, 78, 82, 2.0, 2, 1, 'Minnesota'),
    createPlayer('bal_ot2', 'Roger Rosengarten', 'OT', 22, 81, 87, 2.5, 4, 2, 'Washington'),
    createPlayer('bal_edge1', 'Odafe Oweh', 'EDGE', 26, 85, 89, 4.0, 2, 1, 'Penn State'),
    createPlayer('bal_edge2', 'Kyle Van Noy', 'EDGE', 33, 84, 84, 4.5, 2, 2, 'BYU'),
    createPlayer('bal_dt1', 'Nnamdi Madubuike', 'DT', 27, 92, 94, 24.5, 4, 1, 'Texas A&M'),
    createPlayer('bal_dt2', 'Travis Jones', 'DT', 25, 84, 88, 2.2, 2, 2, 'UConn'),
    createPlayer('bal_lb1', 'Roquan Smith', 'LB', 27, 97, 97, 20.0, 4, 1, 'Georgia'),
    createPlayer('bal_lb2', 'Trenton Simpson', 'LB', 23, 79, 85, 2.0, 3, 2, 'Clemson'),
    createPlayer('bal_cb1', 'Marlon Humphrey', 'CB', 28, 90, 90, 19.5, 3, 1, 'Alabama'),
    createPlayer('bal_cb2', 'Nate Wiggins', 'CB', 21, 82, 91, 3.2, 4, 2, 'Clemson'),
    createPlayer('bal_cb3', 'Brandon Stephens', 'CB', 27, 80, 82, 3.5, 1, 3, 'SMU'),
    createPlayer('bal_fs1', 'Marcus Williams', 'FS', 28, 85, 86, 14.0, 3, 1, 'Utah'),
    createPlayer('bal_ss1', 'Kyle Hamilton', 'SS', 23, 96, 98, 4.0, 2, 1, 'Notre Dame'),
    createPlayer('bal_k1', 'Justin Tucker', 'K', 35, 92, 92, 6.0, 3, 1, 'Texas'),
    createPlayer('bal_p1', 'Jordan Stout', 'P', 26, 80, 83, 1.5, 2, 1, 'Penn State'),
  ];
}

function buildLionsRoster(): Player[] {
  return [
    createPlayer('det_qb1', 'Jared Goff', 'QB', 30, 89, 89, 53.0, 4, 1, 'California'),
    createPlayer('det_rb1', 'Jahmyr Gibbs', 'RB', 22, 92, 97, 4.5, 3, 1, 'Alabama'),
    createPlayer('det_rb2', 'David Montgomery', 'RB', 27, 88, 88, 6.0, 2, 2, 'Iowa State'),
    createPlayer('det_wr1', 'Amon-Ra St. Brown', 'WR', 25, 95, 97, 30.0, 4, 1, 'USC'),
    createPlayer('det_wr2', 'Jameson Williams', 'WR', 23, 85, 90, 4.2, 2, 2, 'Alabama'),
    createPlayer('det_wr3', 'Tim Patrick', 'WR', 31, 79, 79, 2.0, 1, 3, 'Utah'),
    createPlayer('det_wr4', 'Kalif Raymond', 'WR', 30, 79, 79, 5.0, 2, 4, 'Holy Cross'),
    createPlayer('det_te1', 'Sam LaPorta', 'TE', 23, 91, 96, 2.5, 3, 1, 'Iowa'),
    createPlayer('det_te2', 'Brock Wright', 'TE', 26, 77, 79, 4.0, 3, 2, 'Notre Dame'),
    createPlayer('det_ot1', 'Taylor Decker', 'OT', 31, 88, 88, 20.0, 3, 1, 'Ohio State'),
    createPlayer('det_og1', 'Graham Glasgow', 'OG', 32, 82, 82, 6.5, 3, 1, 'Michigan'),
    createPlayer('det_c1', 'Frank Ragnow', 'C', 28, 94, 94, 14.0, 3, 1, 'Arkansas'),
    createPlayer('det_og2', 'Kevin Zeitler', 'OG', 34, 86, 86, 6.0, 1, 1, 'Wisconsin'),
    createPlayer('det_ot2', 'Penei Sewell', 'OT', 24, 98, 99, 28.0, 5, 1, 'Oregon'),
    createPlayer('det_edge1', 'Aidan Hutchinson', 'EDGE', 24, 95, 98, 8.5, 2, 1, 'Michigan'),
    createPlayer('det_edge2', 'Za\'Darius Smith', 'EDGE', 32, 84, 84, 8.0, 2, 2, 'Kentucky'),
    createPlayer('det_dt1', 'Alim McNeill', 'DT', 24, 90, 93, 24.0, 4, 1, 'NC State'),
    createPlayer('det_dt2', 'DJ Reader', 'DT', 30, 86, 86, 11.0, 2, 2, 'Clemson'),
    createPlayer('det_lb1', 'Alex Anzalone', 'LB', 30, 84, 84, 6.2, 2, 1, 'Florida'),
    createPlayer('det_lb2', 'Jack Campbell', 'LB', 24, 83, 88, 3.6, 3, 2, 'Iowa'),
    createPlayer('det_cb1', 'Carlton Davis III', 'CB', 28, 86, 86, 14.5, 1, 1, 'Auburn'),
    createPlayer('det_cb2', 'Terrion Arnold', 'CB', 21, 81, 90, 3.5, 4, 2, 'Alabama'),
    createPlayer('det_cb3', 'Amik Robertson', 'CB', 26, 80, 82, 4.6, 2, 3, 'Louisiana Tech'),
    createPlayer('det_ss1', 'Brian Branch', 'SS', 23, 93, 97, 2.4, 3, 1, 'Alabama'),
    createPlayer('det_fs1', 'Kerby Joseph', 'FS', 24, 90, 93, 2.0, 2, 1, 'Illinois'),
    createPlayer('det_k1', 'Jake Bates', 'K', 25, 84, 87, 1.2, 2, 1, 'Arkansas'),
    createPlayer('det_p1', 'Jack Fox', 'P', 28, 88, 88, 3.8, 3, 1, 'Rice'),
  ];
}

function buildEaglesRoster(): Player[] {
  return [
    createPlayer('phi_qb1', 'Jalen Hurts', 'QB', 26, 91, 94, 51.0, 5, 1, 'Oklahoma'),
    createPlayer('phi_rb1', 'Saquon Barkley', 'RB', 27, 96, 96, 12.6, 3, 1, 'Penn State'),
    createPlayer('phi_rb2', 'Kenneth Gainwell', 'RB', 25, 78, 80, 2.0, 1, 2, 'Memphis'),
    createPlayer('phi_wr1', 'A.J. Brown', 'WR', 27, 95, 95, 32.0, 4, 1, 'Ole Miss'),
    createPlayer('phi_wr2', 'DeVonta Smith', 'WR', 26, 90, 93, 25.0, 4, 2, 'Alabama'),
    createPlayer('phi_wr3', 'Jahan Dotson', 'WR', 24, 78, 82, 3.5, 2, 3, 'Penn State'),
    createPlayer('phi_wr4', 'Britain Covey', 'WR', 27, 76, 77, 1.5, 1, 4, 'Utah'),
    createPlayer('phi_te1', 'Dallas Goedert', 'TE', 29, 87, 87, 14.0, 2, 1, 'South Dakota St'),
    createPlayer('phi_te2', 'Grant Calcaterra', 'TE', 26, 76, 79, 1.5, 2, 2, 'SMU'),
    createPlayer('phi_ot1', 'Jordan Mailata', 'OT', 27, 94, 95, 22.0, 4, 1, 'Australia'),
    createPlayer('phi_og1', 'Landon Dickerson', 'OG', 26, 91, 93, 21.0, 4, 1, 'Alabama'),
    createPlayer('phi_c1', 'Cam Jurgens', 'C', 25, 86, 90, 3.0, 2, 1, 'Nebraska'),
    createPlayer('phi_og2', 'Mekhi Becton', 'OG', 25, 83, 86, 5.0, 1, 1, 'Louisville'),
    createPlayer('phi_ot2', 'Lane Johnson', 'OT', 34, 96, 96, 16.0, 2, 1, 'Oklahoma'),
    createPlayer('phi_edge1', 'Josh Sweat', 'EDGE', 27, 86, 87, 10.0, 1, 1, 'Florida State'),
    createPlayer('phi_edge2', 'Nolan Smith Jr.', 'EDGE', 23, 83, 89, 3.0, 3, 2, 'Georgia'),
    createPlayer('phi_dt1', 'Jalen Carter', 'DT', 23, 93, 97, 5.0, 3, 1, 'Georgia'),
    createPlayer('phi_dt2', 'Jordan Davis', 'DT', 24, 83, 87, 4.2, 2, 2, 'Georgia'),
    createPlayer('phi_lb1', 'Zack Baun', 'LB', 28, 90, 91, 3.5, 1, 1, 'Wisconsin'),
    createPlayer('phi_lb2', 'Nakobe Dean', 'LB', 24, 84, 88, 2.0, 2, 2, 'Georgia'),
    createPlayer('phi_cb1', 'Quinyon Mitchell', 'CB', 23, 87, 93, 3.5, 4, 1, 'Toledo'),
    createPlayer('phi_cb2', 'Darius Slay', 'CB', 33, 85, 85, 14.0, 1, 2, 'Mississippi State'),
    createPlayer('phi_cb3', 'Cooper DeJean', 'CB', 21, 86, 92, 2.4, 4, 3, 'Iowa'),
    createPlayer('phi_fs1', 'Reed Blankenship', 'FS', 25, 84, 86, 3.5, 2, 1, 'Middle Tennessee'),
    createPlayer('phi_ss1', 'C.J. Gardner-Johnson', 'SS', 27, 85, 86, 9.0, 3, 1, 'Florida'),
    createPlayer('phi_k1', 'Jake Elliott', 'K', 29, 89, 89, 6.0, 4, 1, 'Memphis'),
    createPlayer('phi_p1', 'Braden Mann', 'P', 27, 82, 83, 2.0, 2, 1, 'Texas A&M'),
  ];
}

// Complete 27-man positional roster builder powered by authentic NFL player names
function buildStandardRoster(teamId: string, _city: string, _name: string, ovr: number): Player[] {
  const colleges = ['Ohio State', 'Alabama', 'Georgia', 'LSU', 'Michigan', 'Texas', 'Oregon', 'Notre Dame', 'Penn State', 'Clemson'];
  const getCol = (i: number) => colleges[(hashSeed(teamId) + i) % colleges.length];
  const r = NFL_TEAM_ROSTERS[teamId];

  const slot = (key: keyof typeof r, fallbackOvr: number, defaultAge: number) => {
    const entry = r[key];
    const rating = entry.ovr ?? fallbackOvr;
    const age = entry.age ?? defaultAge;
    return { name: entry.name, rating, pot: Math.min(99, rating + (age <= 24 ? 5 : 2)), age };
  };

  const qb1 = slot('qb1', ovr + 2, 26);
  const rb1 = slot('rb1', ovr + 1, 25);
  const rb2 = slot('rb2', ovr - 5, 24);
  const wr1 = slot('wr1', ovr + 3, 25);
  const wr2 = slot('wr2', ovr - 1, 25);
  const wr3 = slot('wr3', ovr - 4, 26);
  const wr4 = slot('wr4', ovr - 6, 25);
  const te1 = slot('te1', ovr, 26);
  const te2 = slot('te2', ovr - 7, 27);
  const ot1 = slot('ot1', ovr + 2, 27);
  const og1 = slot('og1', ovr - 1, 27);
  const c1 = slot('c1', ovr, 26);
  const og2 = slot('og2', ovr - 2, 26);
  const ot2 = slot('ot2', ovr - 1, 25);
  const edge1 = slot('edge1', ovr + 3, 26);
  const edge2 = slot('edge2', ovr - 3, 25);
  const dt1 = slot('dt1', ovr + 1, 27);
  const dt2 = slot('dt2', ovr - 4, 28);
  const lb1 = slot('lb1', ovr + 1, 26);
  const lb2 = slot('lb2', ovr - 3, 25);
  const cb1 = slot('cb1', ovr + 2, 25);
  const cb2 = slot('cb2', ovr - 2, 26);
  const cb3 = slot('cb3', ovr - 4, 25);
  const fs1 = slot('fs1', ovr - 1, 26);
  const ss1 = slot('ss1', ovr - 1, 27);
  const k1 = slot('k1', 84, 28);
  const p1 = slot('p1', 82, 27);

  return [
    createPlayer(`${teamId}_qb1`, qb1.name, 'QB', qb1.age, qb1.rating, qb1.pot, 35.0, 4, 1, getCol(1)),
    createPlayer(`${teamId}_rb1`, rb1.name, 'RB', rb1.age, rb1.rating, rb1.pot, 8.5, 3, 1, getCol(2)),
    createPlayer(`${teamId}_rb2`, rb2.name, 'RB', rb2.age, rb2.rating, rb2.pot, 2.5, 2, 2, getCol(3)),
    createPlayer(`${teamId}_wr1`, wr1.name, 'WR', wr1.age, wr1.rating, wr1.pot, 22.0, 4, 1, getCol(4)),
    createPlayer(`${teamId}_wr2`, wr2.name, 'WR', wr2.age, wr2.rating, wr2.pot, 10.5, 3, 2, getCol(5)),
    createPlayer(`${teamId}_wr3`, wr3.name, 'WR', wr3.age, wr3.rating, wr3.pot, 4.5, 2, 3, getCol(6)),
    createPlayer(`${teamId}_wr4`, wr4.name, 'WR', wr4.age, wr4.rating, wr4.pot, 2.2, 2, 4, getCol(27)),
    createPlayer(`${teamId}_te1`, te1.name, 'TE', te1.age, te1.rating, te1.pot, 9.5, 3, 1, getCol(7)),
    createPlayer(`${teamId}_te2`, te2.name, 'TE', te2.age, te2.rating, te2.pot, 2.5, 2, 2, getCol(8)),
    createPlayer(`${teamId}_ot1`, ot1.name, 'OT', ot1.age, ot1.rating, ot1.pot, 17.5, 4, 1, getCol(9)),
    createPlayer(`${teamId}_og1`, og1.name, 'OG', og1.age, og1.rating, og1.pot, 9.0, 3, 1, getCol(10)),
    createPlayer(`${teamId}_c1`, c1.name, 'C', c1.age, c1.rating, c1.pot, 10.0, 3, 1, getCol(11)),
    createPlayer(`${teamId}_og2`, og2.name, 'OG', og2.age, og2.rating, og2.pot, 8.0, 3, 1, getCol(12)),
    createPlayer(`${teamId}_ot2`, ot2.name, 'OT', ot2.age, ot2.rating, ot2.pot, 12.0, 3, 2, getCol(13)),
    createPlayer(`${teamId}_edge1`, edge1.name, 'EDGE', edge1.age, edge1.rating, edge1.pot, 21.0, 4, 1, getCol(14)),
    createPlayer(`${teamId}_edge2`, edge2.name, 'EDGE', edge2.age, edge2.rating, edge2.pot, 8.0, 3, 2, getCol(15)),
    createPlayer(`${teamId}_dt1`, dt1.name, 'DT', dt1.age, dt1.rating, dt1.pot, 13.0, 3, 1, getCol(16)),
    createPlayer(`${teamId}_dt2`, dt2.name, 'DT', dt2.age, dt2.rating, dt2.pot, 6.0, 2, 2, getCol(17)),
    createPlayer(`${teamId}_lb1`, lb1.name, 'LB', lb1.age, lb1.rating, lb1.pot, 11.0, 3, 1, getCol(18)),
    createPlayer(`${teamId}_lb2`, lb2.name, 'LB', lb2.age, lb2.rating, lb2.pot, 5.5, 2, 2, getCol(19)),
    createPlayer(`${teamId}_cb1`, cb1.name, 'CB', cb1.age, cb1.rating, cb1.pot, 16.0, 4, 1, getCol(20)),
    createPlayer(`${teamId}_cb2`, cb2.name, 'CB', cb2.age, cb2.rating, cb2.pot, 7.5, 2, 2, getCol(21)),
    createPlayer(`${teamId}_cb3`, cb3.name, 'CB', cb3.age, cb3.rating, cb3.pot, 4.5, 2, 3, getCol(22)),
    createPlayer(`${teamId}_fs1`, fs1.name, 'FS', fs1.age, fs1.rating, fs1.pot, 9.0, 3, 1, getCol(23)),
    createPlayer(`${teamId}_ss1`, ss1.name, 'SS', ss1.age, ss1.rating, ss1.pot, 8.5, 3, 1, getCol(24)),
    createPlayer(`${teamId}_k1`, k1.name, 'K', k1.age, k1.rating, k1.pot, 4.0, 2, 1, getCol(25)),
    createPlayer(`${teamId}_p1`, p1.name, 'P', p1.age, p1.rating, p1.pot, 2.5, 2, 1, getCol(26)),
  ];
}

export const INITIAL_TEAMS: Team[] = [
  // AFC WEST
  {
    id: 'kc',
    city: 'Kansas City',
    name: 'Kansas City Chiefs',
    abbreviation: 'KC',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#E31837', secondary: '#FFB81C', accent: '#FFFFFF' },
    overallRating: 92,
    offensiveRating: 95,
    defensiveRating: 89,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildChiefsRoster(),
    capInfo: { salaryCap: 255.0, totalPayroll: 236.4, availableCap: 18.6, deadMoney: 8.2 },
    stadiumName: 'GEHA Field at Arrowhead',
    playbookStyle: { offense: 'Spread Air Raid & High Low Crossers', defense: 'Spagnuolo Overload Blitz & Match Quarters' },
  },
  {
    id: 'lac',
    city: 'Los Angeles',
    name: 'Los Angeles Chargers',
    abbreviation: 'LAC',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#0080C6', secondary: '#FFC20E', accent: '#FFFFFF' },
    overallRating: 84,
    offensiveRating: 85,
    defensiveRating: 83,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('lac', 'LA Chargers', 'Chargers', 84),
    capInfo: { salaryCap: 255.0, totalPayroll: 228.0, availableCap: 27.0, deadMoney: 12.0 },
    stadiumName: 'SoFi Stadium',
    playbookStyle: { offense: 'Harbaugh Smashmouth Power', defense: 'Minter Disguised Cover 2' },
  },
  {
    id: 'den',
    city: 'Denver',
    name: 'Denver Broncos',
    abbreviation: 'DEN',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#FB4F14', secondary: '#002244', accent: '#FFFFFF' },
    overallRating: 81,
    offensiveRating: 80,
    defensiveRating: 83,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('den', 'Denver', 'Broncos', 81),
    capInfo: { salaryCap: 255.0, totalPayroll: 242.0, availableCap: 13.0, deadMoney: 32.0 },
    stadiumName: 'Empower Field at Mile High',
    playbookStyle: { offense: 'Payton Quick Timing & Screens', defense: 'Vance Joseph Hyper Aggressive Blitz' },
  },
  {
    id: 'lv',
    city: 'Las Vegas',
    name: 'Las Vegas Raiders',
    abbreviation: 'LV',
    conference: 'AFC',
    division: 'West',
    colors: { primary: '#000000', secondary: '#A5ACAF', accent: '#FFFFFF' },
    overallRating: 78,
    offensiveRating: 76,
    defensiveRating: 82,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('lv', 'Las Vegas', 'Raiders', 78),
    capInfo: { salaryCap: 255.0, totalPayroll: 220.0, availableCap: 35.0, deadMoney: 15.0 },
    stadiumName: 'Allegiant Stadium',
    playbookStyle: { offense: 'Downhill Duo Gap Run', defense: 'Maxx Crosby Edge Pursuit & Cover 3' },
  },

  // AFC NORTH
  {
    id: 'bal',
    city: 'Baltimore',
    name: 'Baltimore Ravens',
    abbreviation: 'BAL',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#241773', secondary: '#000000', accent: '#9E7C0C' },
    overallRating: 91,
    offensiveRating: 94,
    defensiveRating: 88,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildRavensRoster(),
    capInfo: { salaryCap: 255.0, totalPayroll: 239.0, availableCap: 16.0, deadMoney: 6.0 },
    stadiumName: 'M&T Bank Stadium',
    playbookStyle: { offense: 'Pistol Heavy Option & Play Action Bombs', defense: 'Disguised Safety Rotations & 3-4 Pinch' },
  },
  {
    id: 'cin',
    city: 'Cincinnati',
    name: 'Cincinnati Bengals',
    abbreviation: 'CIN',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#FB4F14', secondary: '#000000', accent: '#FFFFFF' },
    overallRating: 86,
    offensiveRating: 91,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('cin', 'Cincinnati', 'Bengals', 86),
    capInfo: { salaryCap: 255.0, totalPayroll: 231.0, availableCap: 24.0, deadMoney: 9.0 },
    stadiumName: 'Paycor Stadium',
    playbookStyle: { offense: 'Shotgun 11 Spread & Boundary Fades', defense: 'Lou Anarumo Bracket Coverage' },
  },
  {
    id: 'pit',
    city: 'Pittsburgh',
    name: 'Pittsburgh Steelers',
    abbreviation: 'PIT',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#FFB612', secondary: '#101820', accent: '#C60C30' },
    overallRating: 84,
    offensiveRating: 79,
    defensiveRating: 90,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('pit', 'Pittsburgh', 'Steelers', 84),
    capInfo: { salaryCap: 255.0, totalPayroll: 234.0, availableCap: 21.0, deadMoney: 14.0 },
    stadiumName: 'Acrisure Stadium',
    playbookStyle: { offense: 'Arthur Smith Heavy Tight End Outside Zone', defense: 'T.J. Watt Strip Sack Pressure & Cover 1 Robber' },
  },
  {
    id: 'cle',
    city: 'Cleveland',
    name: 'Cleveland Browns',
    abbreviation: 'CLE',
    conference: 'AFC',
    division: 'North',
    colors: { primary: '#311D00', secondary: '#FF3C00', accent: '#FFFFFF' },
    overallRating: 80,
    offensiveRating: 75,
    defensiveRating: 87,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('cle', 'Cleveland', 'Browns', 80),
    capInfo: { salaryCap: 255.0, totalPayroll: 250.0, availableCap: 5.0, deadMoney: 40.0 },
    stadiumName: 'Huntington Bank Field',
    playbookStyle: { offense: 'Wide Zone Under Center', defense: 'Jim Schwartz Aggressive Wide-9 Press Man' },
  },

  // AFC EAST
  {
    id: 'buf',
    city: 'Buffalo',
    name: 'Buffalo Bills',
    abbreviation: 'BUF',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#00338D', secondary: '#C60C30', accent: '#FFFFFF' },
    overallRating: 89,
    offensiveRating: 92,
    defensiveRating: 86,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('buf', 'Buffalo', 'Bills', 89),
    capInfo: { salaryCap: 255.0, totalPayroll: 238.0, availableCap: 17.0, deadMoney: 18.0 },
    stadiumName: 'Highmark Stadium',
    playbookStyle: { offense: 'Josh Allen Power RPO & Deep Digs', defense: 'McDermott Cover 2 Zone Match' },
  },
  {
    id: 'mia',
    city: 'Miami',
    name: 'Miami Dolphins',
    abbreviation: 'MIA',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#008E97', secondary: '#FC4C02', accent: '#005778' },
    overallRating: 85,
    offensiveRating: 90,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('mia', 'Miami', 'Dolphins', 85),
    capInfo: { salaryCap: 255.0, totalPayroll: 244.0, availableCap: 11.0, deadMoney: 19.0 },
    stadiumName: 'Hard Rock Stadium',
    playbookStyle: { offense: 'McDaniel Cheat-Motion Track Speed Outside Zone', defense: 'Anthony Weaver 3-4 Under' },
  },
  {
    id: 'nyj',
    city: 'New York',
    name: 'New York Jets',
    abbreviation: 'NYJ',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#125740', secondary: '#000000', accent: '#FFFFFF' },
    overallRating: 81,
    offensiveRating: 81,
    defensiveRating: 84,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('nyj', 'NY Jets', 'Jets', 81),
    capInfo: { salaryCap: 255.0, totalPayroll: 247.0, availableCap: 8.0, deadMoney: 22.0 },
    stadiumName: 'MetLife Stadium',
    playbookStyle: { offense: 'West Coast Quick Release', defense: 'Ulbrich 4-3 Fast Flow Cover 3' },
  },
  {
    id: 'ne',
    city: 'New England',
    name: 'New England Patriots',
    abbreviation: 'NE',
    conference: 'AFC',
    division: 'East',
    colors: { primary: '#002244', secondary: '#C60C30', accent: '#B0B7BC' },
    overallRating: 75,
    offensiveRating: 73,
    defensiveRating: 79,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('ne', 'New England', 'Patriots', 75),
    capInfo: { salaryCap: 255.0, totalPayroll: 195.0, availableCap: 60.0, deadMoney: 5.0 },
    stadiumName: 'Gillette Stadium',
    playbookStyle: { offense: 'Short Passing & Power Back', defense: 'Mayo Cover 1 Press' },
  },

  // AFC SOUTH
  {
    id: 'hou',
    city: 'Houston',
    name: 'Houston Texans',
    abbreviation: 'HOU',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#03202F', secondary: '#A71930', accent: '#FFFFFF' },
    overallRating: 87,
    offensiveRating: 88,
    defensiveRating: 86,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('hou', 'Houston', 'Texans', 87),
    capInfo: { salaryCap: 255.0, totalPayroll: 232.0, availableCap: 23.0, deadMoney: 11.0 },
    stadiumName: 'NRG Stadium',
    playbookStyle: { offense: 'Slowik Shanahan Tree Deep Cross', defense: 'DeMeco Ryans Swarm 4-3 Cover 3' },
  },
  {
    id: 'ind',
    city: 'Indianapolis',
    name: 'Indianapolis Colts',
    abbreviation: 'IND',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#002C5F', secondary: '#A2AAAD', accent: '#FFFFFF' },
    overallRating: 80,
    offensiveRating: 82,
    defensiveRating: 79,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('ind', 'Indianapolis', 'Colts', 80),
    capInfo: { salaryCap: 255.0, totalPayroll: 226.0, availableCap: 29.0, deadMoney: 10.0 },
    stadiumName: 'Lucas Oil Stadium',
    playbookStyle: { offense: 'Steichen QB Power Read & Mesh', defense: 'Gus Bradley Seattle Cover 3' },
  },
  {
    id: 'jax',
    city: 'Jacksonville',
    name: 'Jacksonville Jaguars',
    abbreviation: 'JAX',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#006778', secondary: '#D7A22A', accent: '#000000' },
    overallRating: 78,
    offensiveRating: 80,
    defensiveRating: 76,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('jax', 'Jacksonville', 'Jaguars', 78),
    capInfo: { salaryCap: 255.0, totalPayroll: 240.0, availableCap: 15.0, deadMoney: 14.0 },
    stadiumName: 'EverBank Stadium',
    playbookStyle: { offense: 'Doug Pederson RPO & Levels Concept', defense: 'Ryan Nielsen Press Man' },
  },
  {
    id: 'ten',
    city: 'Tennessee',
    name: 'Tennessee Titans',
    abbreviation: 'TEN',
    conference: 'AFC',
    division: 'South',
    colors: { primary: '#0C2340', secondary: '#4B92DB', accent: '#C8102E' },
    overallRating: 76,
    offensiveRating: 75,
    defensiveRating: 78,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('ten', 'Tennessee', 'Titans', 76),
    capInfo: { salaryCap: 255.0, totalPayroll: 215.0, availableCap: 40.0, deadMoney: 17.0 },
    stadiumName: 'Nissan Stadium',
    playbookStyle: { offense: 'Callahan Vertical Spread', defense: 'Dennard Wilson Fire Zone Blitz' },
  },

  // NFC WEST
  {
    id: 'sf',
    city: 'San Francisco',
    name: 'San Francisco 49ers',
    abbreviation: 'SF',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#AA0000', secondary: '#B3995D', accent: '#000000' },
    overallRating: 92,
    offensiveRating: 94,
    defensiveRating: 91,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: build49ersRoster(),
    capInfo: { salaryCap: 255.0, totalPayroll: 245.0, availableCap: 10.0, deadMoney: 7.0 },
    stadiumName: 'Levi\'s Stadium',
    playbookStyle: { offense: 'Kyle Shanahan 21-Personnel Outside Zone & Naked Boot', defense: 'Nick Sorensen 4-3 Over & Quarters Match' },
  },
  {
    id: 'lar',
    city: 'Los Angeles',
    name: 'Los Angeles Rams',
    abbreviation: 'LAR',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#003594', secondary: '#FFA300', accent: '#FF8200' },
    overallRating: 84,
    offensiveRating: 87,
    defensiveRating: 81,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('lar', 'LA Rams', 'Rams', 84),
    capInfo: { salaryCap: 255.0, totalPayroll: 241.0, availableCap: 14.0, deadMoney: 18.0 },
    stadiumName: 'SoFi Stadium',
    playbookStyle: { offense: 'Sean McVay 11 Personnel Duo & Choice Routes', defense: 'Chris Shula 2-High Fangio Tree' },
  },
  {
    id: 'sea',
    city: 'Seattle',
    name: 'Seattle Seahawks',
    abbreviation: 'SEA',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#002244', secondary: '#69BE28', accent: '#A5ACAF' },
    overallRating: 82,
    offensiveRating: 83,
    defensiveRating: 82,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('sea', 'Seattle', 'Seahawks', 82),
    capInfo: { salaryCap: 255.0, totalPayroll: 236.0, availableCap: 19.0, deadMoney: 12.0 },
    stadiumName: 'Lumen Field',
    playbookStyle: { offense: 'Ryan Grubb Deep Air Raid & Boundary Fades', defense: 'Mike Macdonald Master Disguise Sim Pressures' },
  },
  {
    id: 'ari',
    city: 'Arizona',
    name: 'Arizona Cardinals',
    abbreviation: 'ARI',
    conference: 'NFC',
    division: 'West',
    colors: { primary: '#97233F', secondary: '#000000', accent: '#FFB612' },
    overallRating: 80,
    offensiveRating: 84,
    defensiveRating: 76,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('ari', 'Arizona', 'Cardinals', 80),
    capInfo: { salaryCap: 255.0, totalPayroll: 224.0, availableCap: 31.0, deadMoney: 16.0 },
    stadiumName: 'State Farm Stadium',
    playbookStyle: { offense: 'Drew Petzing Heavy Multiple Gap Run & TE Seams', defense: 'Nick Rallis 3-4 Under' },
  },

  // NFC NORTH
  {
    id: 'det',
    city: 'Detroit',
    name: 'Detroit Lions',
    abbreviation: 'DET',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#0076B6', secondary: '#B0B7BC', accent: '#000000' },
    overallRating: 93,
    offensiveRating: 96,
    defensiveRating: 90,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildLionsRoster(),
    capInfo: { salaryCap: 255.0, totalPayroll: 233.0, availableCap: 22.0, deadMoney: 8.0 },
    stadiumName: 'Ford Field',
    playbookStyle: { offense: 'Ben Johnson Trickery, Under Center Play Action, & Sonic/Knuckles 2-Headed Backfield', defense: 'Aaron Glenn Hyper Man Press & Hutchinson Contain' },
  },
  {
    id: 'gb',
    city: 'Green Bay',
    name: 'Green Bay Packers',
    abbreviation: 'GB',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#203731', secondary: '#FFB612', accent: '#FFFFFF' },
    overallRating: 87,
    offensiveRating: 89,
    defensiveRating: 85,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('gb', 'Green Bay', 'Packers', 87),
    capInfo: { salaryCap: 255.0, totalPayroll: 235.0, availableCap: 20.0, deadMoney: 14.0 },
    stadiumName: 'Lambeau Field',
    playbookStyle: { offense: 'Matt LaFleur Illusion of Complexity & Motion Wheel', defense: 'Jeff Hafley 4-3 Single-High Aggressive Tackling' },
  },
  {
    id: 'min',
    city: 'Minnesota',
    name: 'Minnesota Vikings',
    abbreviation: 'MIN',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#4F2683', secondary: '#FFC62F', accent: '#FFFFFF' },
    overallRating: 86,
    offensiveRating: 87,
    defensiveRating: 86,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('min', 'Minnesota', 'Vikings', 86),
    capInfo: { salaryCap: 255.0, totalPayroll: 230.0, availableCap: 25.0, deadMoney: 28.0 },
    stadiumName: 'U.S. Bank Stadium',
    playbookStyle: { offense: 'O\'Connell Jefferson Target Feeder & Deep Over', defense: 'Brian Flores Chaos Blitzing 7-Man Mug Front' },
  },
  {
    id: 'chi',
    city: 'Chicago',
    name: 'Chicago Bears',
    abbreviation: 'CHI',
    conference: 'NFC',
    division: 'North',
    colors: { primary: '#0B162A', secondary: '#C83803', accent: '#FFFFFF' },
    overallRating: 81,
    offensiveRating: 82,
    defensiveRating: 82,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('chi', 'Chicago', 'Bears', 81),
    capInfo: { salaryCap: 255.0, totalPayroll: 227.0, availableCap: 28.0, deadMoney: 9.0 },
    stadiumName: 'Soldier Field',
    playbookStyle: { offense: 'Caleb Williams Off-Script Playmaker & Screen Game', defense: 'Eberflus Tampa 2 Zone Punch-Out' },
  },

  // NFC EAST
  {
    id: 'phi',
    city: 'Philadelphia',
    name: 'Philadelphia Eagles',
    abbreviation: 'PHI',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#004C54', secondary: '#A5ACAF', accent: '#000000' },
    overallRating: 91,
    offensiveRating: 94,
    defensiveRating: 88,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildEaglesRoster(),
    capInfo: { salaryCap: 255.0, totalPayroll: 242.0, availableCap: 13.0, deadMoney: 11.0 },
    stadiumName: 'Lincoln Financial Field',
    playbookStyle: { offense: 'Kellen Moore Saquon Power & Hurts Deep Slants', defense: 'Vic Fangio Match Quarters 2-High Shell' },
  },
  {
    id: 'was',
    city: 'Washington',
    name: 'Washington Commanders',
    abbreviation: 'WAS',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#5A1414', secondary: '#FFB612', accent: '#FFFFFF' },
    overallRating: 85,
    offensiveRating: 88,
    defensiveRating: 81,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('was', 'Washington', 'Commanders', 85),
    capInfo: { salaryCap: 255.0, totalPayroll: 218.0, availableCap: 37.0, deadMoney: 13.0 },
    stadiumName: 'Northwest Stadium',
    playbookStyle: { offense: 'Kingsbury Spread Air Raid & Jayden Daniels RPO Scrambles', defense: 'Dan Quinn 4-3 Fast Attacking Front' },
  },
  {
    id: 'dal',
    city: 'Dallas',
    name: 'Dallas Cowboys',
    abbreviation: 'DAL',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#003594', secondary: '#041E42', accent: '#869397' },
    overallRating: 83,
    offensiveRating: 84,
    defensiveRating: 83,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('dal', 'Dallas', 'Cowboys', 83),
    capInfo: { salaryCap: 255.0, totalPayroll: 248.0, availableCap: 7.0, deadMoney: 21.0 },
    stadiumName: 'AT&T Stadium',
    playbookStyle: { offense: 'Mike McCarthy Texas Coast CeeDee Lamb Overload', defense: 'Mike Zimmer Double A-Gap Disguise' },
  },
  {
    id: 'nyg',
    city: 'New York',
    name: 'New York Giants',
    abbreviation: 'NYG',
    conference: 'NFC',
    division: 'East',
    colors: { primary: '#0B2265', secondary: '#A71930', accent: '#FFFFFF' },
    overallRating: 76,
    offensiveRating: 74,
    defensiveRating: 79,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('nyg', 'NY Giants', 'Giants', 76),
    capInfo: { salaryCap: 255.0, totalPayroll: 236.0, availableCap: 19.0, deadMoney: 33.0 },
    stadiumName: 'MetLife Stadium',
    playbookStyle: { offense: 'Daboll Malik Nabers Quick Target Offense', defense: 'Bowen 4-3 Zone Blitz' },
  },

  // NFC SOUTH
  {
    id: 'tb',
    city: 'Tampa Bay',
    name: 'Tampa Bay Buccaneers',
    abbreviation: 'TB',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#D50A0A', secondary: '#0A0A08', accent: '#B1BABF' },
    overallRating: 83,
    offensiveRating: 86,
    defensiveRating: 81,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('tb', 'Tampa Bay', 'Buccaneers', 83),
    capInfo: { salaryCap: 255.0, totalPayroll: 239.0, availableCap: 16.0, deadMoney: 15.0 },
    stadiumName: 'Raymond James Stadium',
    playbookStyle: { offense: 'Liam Coen Rams-Style Inside Zone & Deep Sail', defense: 'Todd Bowles Zero Blitz All-Out' },
  },
  {
    id: 'atl',
    city: 'Atlanta',
    name: 'Atlanta Falcons',
    abbreviation: 'ATL',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#A71930', secondary: '#000000', accent: '#A5ACAF' },
    overallRating: 82,
    offensiveRating: 84,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('atl', 'Atlanta', 'Falcons', 82),
    capInfo: { salaryCap: 255.0, totalPayroll: 243.0, availableCap: 12.0, deadMoney: 18.0 },
    stadiumName: 'Mercedes-Benz Stadium',
    playbookStyle: { offense: 'Zac Robinson Pistol Play Action & Bijan Stretch', defense: 'Jimmy Lake 3-4 Multiple Cover 3' },
  },
  {
    id: 'no',
    city: 'New Orleans',
    name: 'New Orleans Saints',
    abbreviation: 'NO',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#D3BC8D', secondary: '#101820', accent: '#FFFFFF' },
    overallRating: 78,
    offensiveRating: 78,
    defensiveRating: 80,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('no', 'New Orleans', 'Saints', 78),
    capInfo: { salaryCap: 255.0, totalPayroll: 253.0, availableCap: 2.0, deadMoney: 45.0 },
    stadiumName: 'Caesars Superdome',
    playbookStyle: { offense: 'Klint Kubiak Wide Zone Boot', defense: 'Dennis Allen Press Man & Aggressive Front' },
  },
  {
    id: 'car',
    city: 'Carolina',
    name: 'Carolina Panthers',
    abbreviation: 'CAR',
    conference: 'NFC',
    division: 'South',
    colors: { primary: '#0085CA', secondary: '#101820', accent: '#BFC0BF' },
    overallRating: 73,
    offensiveRating: 73,
    defensiveRating: 74,
    record: { wins: 0, losses: 0, ties: 0, divisionWins: 0, divisionLosses: 0, conferenceWins: 0, conferenceLosses: 0, pointsFor: 0, pointsAgainst: 0, streak: '-' },
    roster: buildStandardRoster('car', 'Carolina', 'Panthers', 73),
    capInfo: { salaryCap: 255.0, totalPayroll: 210.0, availableCap: 45.0, deadMoney: 25.0 },
    stadiumName: 'Bank of America Stadium',
    playbookStyle: { offense: 'Dave Canales Quick Rhythm & Chuba Hubbard Duo', defense: 'Ejiro Evero 3-4 Quarters' },
  },
];

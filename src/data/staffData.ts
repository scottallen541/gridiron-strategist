import { StaffMember } from '../types/staff';

export const INITIAL_STAFF_CANDIDATES: StaffMember[] = [
  // OFFENSIVE COORDINATORS
  {
    id: 'oc_andy_disciple',
    name: 'Marcus Vance',
    role: 'Offensive Coordinator',
    age: 42,
    overall: 93,
    scheme: 'Andy Reid Spread & Jet Motion',
    salary: 5.5,
    contractYears: 3,
    reputation: 'Elite',
    traits: ['TE Whisperer', 'Tempo Trap Architect', 'Red Zone Master'],
    bonuses: {
      twoTightEndBoost: 20,
      tempoEfficiencyBoost: 25,
      redZoneEfficiency: 20,
    }
  },
  {
    id: 'oc_shanahan_tree',
    name: 'Cole Mitchell',
    role: 'Offensive Coordinator',
    age: 38,
    overall: 90,
    scheme: 'Kyle Shanahan Outside Zone 21',
    salary: 4.8,
    contractYears: 2,
    reputation: 'Rising Star',
    traits: ['Zone Run Purist', 'Naked Boot Guru', 'Play Action Master'],
    bonuses: {
      playActionBoost: 30,
      twoTightEndBoost: 15,
      tempoEfficiencyBoost: 10,
    }
  },
  {
    id: 'oc_monken_college',
    name: 'Trevor Caldwell',
    role: 'Offensive Coordinator',
    age: 49,
    overall: 88,
    scheme: 'Todd Monken 12-Personnel Pistol Seams',
    salary: 4.2,
    contractYears: 3,
    reputation: 'Proven',
    traits: ['TE Whisperer', 'QB Power Architect', 'Dual Back Specialist'],
    bonuses: {
      twoTightEndBoost: 25,
      tempoEfficiencyBoost: 20,
      playActionBoost: 15,
    }
  },
  {
    id: 'oc_air_raid',
    name: 'Darius Thorne',
    role: 'Offensive Coordinator',
    age: 36,
    overall: 84,
    scheme: 'Air Raid 4-Wide Spread & Mesh',
    salary: 3.2,
    contractYears: 2,
    reputation: 'Rising Star',
    traits: ['Quick Rhythm Passer', 'Empty Gun Specialist', 'Tempo Master'],
    bonuses: {
      tempoEfficiencyBoost: 25,
      playActionBoost: 10,
    }
  },

  // DEFENSIVE COORDINATORS
  {
    id: 'dc_blitz_chaos',
    name: 'Rex Thornton',
    role: 'Defensive Coordinator',
    age: 52,
    overall: 92,
    scheme: 'Spagnuolo Overload & Cover 0 Mug',
    salary: 5.2,
    contractYears: 3,
    reputation: 'Elite',
    traits: ['Blitz Specialist', 'Nascar Pass Rush Coordinator', 'Clutch 3rd Down Designer'],
    bonuses: {
      passRushBoost: 30,
      turnoverRateBoost: 20,
      coverageDisguiseBoost: 20,
    }
  },
  {
    id: 'dc_fangio_match',
    name: 'Sean Holbrook',
    role: 'Defensive Coordinator',
    age: 56,
    overall: 91,
    scheme: 'Vic Fangio 2-High Match Quarters',
    salary: 4.9,
    contractYears: 2,
    reputation: 'Veteran',
    traits: ['Match Quarters Guru', 'Star Receiver Eraser', 'Disguised Safety Rotations'],
    bonuses: {
      coverageDisguiseBoost: 30,
      bracketSuccessRate: 25,
      turnoverRateBoost: 15,
    }
  },
  {
    id: 'dc_macdonald_disguise',
    name: 'Julian Hayes',
    role: 'Defensive Coordinator',
    age: 39,
    overall: 89,
    scheme: 'Mike Macdonald Sim Pressures & Creepers',
    salary: 4.5,
    contractYears: 3,
    reputation: 'Rising Star',
    traits: ['Turnover Generator', 'A-Gap Chaos Architect', 'Hybrid Safety Specialist'],
    bonuses: {
      turnoverRateBoost: 30,
      passRushBoost: 25,
      coverageDisguiseBoost: 25,
    }
  },

  // SPECIAL TEAMS COORDINATORS
  {
    id: 'st_tucker_coach',
    name: 'Brett Snyder',
    role: 'Special Teams Coordinator',
    age: 46,
    overall: 88,
    scheme: 'Aggressive Pin Punt & Kick Return Flow',
    salary: 2.2,
    contractYears: 2,
    reputation: 'Proven',
    traits: ['Clutch FG Specialist', 'Gunner Coverage Elite'],
    bonuses: {
      kickAccuracyBoost: 20,
    }
  },
  {
    id: 'st_fipp_disciple',
    name: 'Davey Gallagher',
    role: 'Special Teams Coordinator',
    age: 41,
    overall: 85,
    scheme: 'Trick Play Block Specialist',
    salary: 1.8,
    contractYears: 2,
    reputation: 'Proven',
    traits: ['Field Position Weapon', 'Return House Call'],
    bonuses: {
      kickAccuracyBoost: 15,
    }
  }
];

import { MaddenPlaybook, SubStrategyRule } from '../types/strategy';

export const MADDEN_OFFENSIVE_PLAYBOOKS: MaddenPlaybook[] = [
  {
    id: 'pb_kc',
    teamName: 'West Coast Spread',
    playbookName: 'West Coast Spread & Bunch',
    coordinatorTree: 'Space-and-Pace West Coast',
    type: 'Offense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Balanced',
    baseRunRate: 39,
    idealRosterFit: 'High-IQ accurate QB, crisp route-running WRs, agile YAC TE',
    builtInVulnerability: 'Lighter pass-protection sets can struggle against elite 4-man rushes without quick-game answers',
    keyFormations: [
      'Gun Bunch',
      'Gun Trips TE',
      'Gun Spread Y-Flex',
      'Singleback Deuce Close',
      'Pistol Wing Tight',
      'Empty Trey Stack'
    ],
    signaturePlays: [
      'Mesh Rail',
      'PA Deep In',
      'TE Shovel Screen Trap',
      'Bunch Flanker Drive',
      'Wasp Deep Cross'
    ],
    description: 'Pass-leaning West Coast spread blending Gun Bunch spacing, pre-snap jet motion, creative screens, and versatile multi-TE/WR alignment shifts.',
    maddenStrengths: [
      'Elite Gun Bunch spacing against both zone and man',
      'Motion-driven leverage creates free releases for quick receivers',
      'Creative shovel & delay screens punish aggressive blitzes'
    ]
  },
  {
    id: 'pb_bal',
    teamName: 'Pistol Spread Option',
    playbookName: 'Pistol Spread Option & Heavy PA',
    coordinatorTree: 'Dual-Threat Option & 12 Pers.',
    type: 'Offense',
    primaryPersonnel: '12 Personnel (2 TE, 1 RB, 2 WR)',
    favoredTempo: 'Balanced',
    baseRunRate: 54,
    idealRosterFit: 'Mobile QB (84+ SPD), physical RB, two athletic tight ends',
    builtInVulnerability: 'Less natural 4-WR spread spacing when forced into obvious 3rd-and-long passing downs',
    keyFormations: [
      'Pistol Strong',
      'Pistol Ace Twins',
      'Gun Heavy Read Option',
      'Singleback Wing Tight Z',
      'Gun Spread Y-Slot',
      'Gun Heavy QB Power'
    ],
    signaturePlays: [
      'Inverted Veer Option',
      'Dual TE Crossing Flood',
      'PA Bootleg Sail',
      'Counter Bash',
      'Pistol Seam Divide'
    ],
    description: 'Run-first Pistol & spread-option attack combining downhill power rushing, mobile QB conflict, and multi-tight-end vertical play-action seams.',
    maddenStrengths: [
      'Dual-threat QB run-pass conflict puts edge defenders in a bind',
      'Heavy 12 personnel invites base fronts that versatile pass-catchers can test in space',
      'Downhill power run sets up explosive vertical play-action'
    ]
  },
  {
    id: 'pb_sf',
    teamName: 'Outside Zone & Boot',
    playbookName: 'Wide Zone & Naked Bootleg',
    coordinatorTree: 'Outside Zone West Coast',
    type: 'Offense',
    primaryPersonnel: '21 Personnel (1 TE, 2 RB, 2 WR)',
    favoredTempo: 'Balanced',
    baseRunRate: 51,
    idealRosterFit: 'Agile zone-blocking OL, decisive one-cut RB, physical YAC WRs & blocking TE',
    builtInVulnerability: 'Relies on early-down run efficiency; falling behind early limits play-action leverage',
    keyFormations: [
      'I-Form Pro',
      'Singleback Wing Pair',
      'Gun Split Close',
      '21 Personnel Heavy Pro',
      'Pistol Fullback Lead',
      'Gun Ace Slot'
    ],
    signaturePlays: [
      'Outside Zone Stretch',
      'Naked Play-Action Boot',
      'Jet Sweep Orbit',
      'Split Close Wheel Corner',
      'PA Post Shot off Heavy Look'
    ],
    description: 'Balanced, run-anchored outside-zone system built on horizontal eye discipline. Punishes defenses that over-pursue the stretch run with naked bootlegs and crossing routes.',
    maddenStrengths: [
      'High-efficiency outside zone blocking angles',
      'Massive intermediate voids behind over-pursuing linebackers',
      'Physical perimeter blocking unlocks YAC monsters'
    ]
  },
  {
    id: 'pb_det',
    teamName: 'Power Gap Play-Action',
    playbookName: 'Power Gap & Deep Play-Action',
    coordinatorTree: 'Downhill Duo & Early-Down PA',
    type: 'Offense',
    primaryPersonnel: '12 Personnel (2 TE, 1 RB, 2 WR)',
    favoredTempo: 'Balanced',
    baseRunRate: 52,
    idealRosterFit: 'Mauling interior OL, physical power RB, big-bodied slot/TE middle-field targets',
    builtInVulnerability: 'Under-center play-action takes longer to develop against interior gap-shooting stunts',
    keyFormations: [
      'Under Center Duo',
      'Singleback Ace Tight',
      'Gun Bunch Open',
      'I-Form Tight Power',
      'Gun Trips Over',
      'Empty Y-Sticks'
    ],
    signaturePlays: [
      'Power G-Lead Smash',
      'PA Deep Crossing Over',
      'Double Back Screen',
      'Seam Choice',
      'Play-Action Leak'
    ],
    description: 'Physical smashmouth gap-scheme running paired with surgical intermediate dig/over concepts and explosive early-down play-action.',
    maddenStrengths: [
      'Dominant interior offensive line duo & power schemes',
      'Chunk plays on early-down play action against loaded boxes',
      'Dual-backfield thunder-and-lightning versatility'
    ]
  },
  {
    id: 'pb_phi',
    teamName: 'Modern RPO Spread',
    playbookName: 'Modern RPO & Boundary ISO',
    coordinatorTree: 'RPO Spread Attack',
    type: 'Offense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Up-Tempo (Hurry-Up)',
    baseRunRate: 46,
    idealRosterFit: 'Strong pass-blocking tackles, tall contested-catch WR1, athletic QB/RB duo',
    builtInVulnerability: 'Press-man corners who win 1-on-1 outside can force crowded boxes against the RPO',
    keyFormations: [
      'Gun Trips TE',
      'Gun Spread RPO',
      'Gun Doubles Y-Off',
      'Singleback Bunch',
      'Goal Line Heavy',
      'Empty Gun 5-Wide'
    ],
    signaturePlays: [
      'RPO Alert Glance',
      'Outside Zone Cutback',
      'QB Power Sneak',
      'Red Zone Boundary Fade',
      'Vertical Slot Choice'
    ],
    description: 'Balanced RPO system combining physical between-the-tackles running with boundary 1-on-1 size mismatches and up-tempo pressure.',
    maddenStrengths: [
      'Strong short-yardage conversion rates with physical trenches',
      'RPO reads neutralize aggressive edge and overhang defenders',
      'Boundary isolation routes maximize tall, physical wideouts'
    ]
  },
  {
    id: 'pb_mia',
    teamName: 'Motion Track Speed',
    playbookName: 'Orbit Motion & Track Speed',
    coordinatorTree: 'Horizontal Speed West Coast',
    type: 'Offense',
    primaryPersonnel: '21 Personnel (1 TE, 2 RB, 2 WR)',
    favoredTempo: 'Up-Tempo (Hurry-Up)',
    baseRunRate: 44,
    idealRosterFit: '93+ SPD receivers & elusive speed RB, quick-trigger accurate QB',
    builtInVulnerability: 'Can stall in red-zone tight spaces against disciplined physical press & 2-high shells',
    keyFormations: [
      'Gun Deuce Close',
      'Pistol Trips',
      '21 Personnel Orbit Motion',
      'Gun Bunch Speed',
      'Singleback Spread Y',
      'Gun Split Slot'
    ],
    signaturePlays: [
      'Cheat Motion Flanker Drive',
      'Track Speed Perimeter Toss',
      'Wheel Route Iso',
      'PA Deep Boundary Over',
      'Quick Pitch Option'
    ],
    description: 'Pre-snap cheat motion and blinding perimeter speed that stretches coverage horizontally and stresses slower defenders in space.',
    maddenStrengths: [
      'Pre-snap motion disrupts press-man coverage assignments',
      'High run-after-catch explosive upside for elite speedsters',
      'Horizontal perimeter speed taxes slow linebackers and edges'
    ]
  },
  {
    id: 'pb_buf',
    teamName: 'Vertical Spread Air',
    playbookName: 'Vertical Spread & Air Attack',
    coordinatorTree: 'Downfield Spread Passing',
    type: 'Offense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Balanced',
    baseRunRate: 38,
    idealRosterFit: 'Rocket-armed QB (90+ THP), deep-threat WRs, pass-protecting OL',
    builtInVulnerability: 'Pass-heavy dropbacks invite 3rd-down pass-rush stunts and risk INTs vs Cover 4 Quarters',
    keyFormations: [
      'Gun Trips TE Spread',
      'Gun Empty Base',
      'Singleback Jumbo',
      'Pistol Spread Y',
      'Gun Bunch Quads',
      'Goal Line Heavy 13'
    ],
    signaturePlays: [
      'High-Low Seam Divide',
      'QB Power Sweep',
      'Bunch Deep Levels',
      'Empty Spacing Quick In',
      'Play-Action Post Wheel'
    ],
    description: 'Aggressive vertical spread attack built around big-arm downfield shots, scramble drill pressure, quick spacing rhythm, and physical short-yardage packages.',
    maddenStrengths: [
      'Deep vertical shots leverage strong-armed quarterbacks',
      'Scramble threat punishes man coverage with backs turned',
      'Balanced mix of spread spacing and heavy short-yardage sets'
    ]
  },
  {
    id: 'pb_custom',
    teamName: 'Pro Multiple Hybrid',
    playbookName: 'Pro Multiple Hybrid (Balanced)',
    coordinatorTree: 'Adaptable Pro-Style Multiple',
    type: 'Offense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Balanced',
    baseRunRate: 46,
    idealRosterFit: 'Versatile all-around roster — adapts week-to-week to exploit opponent weaknesses',
    builtInVulnerability: 'Jack-of-all-trades menu lacks the extreme specialist edge of dedicated Air Raid or Smashmouth books',
    keyFormations: [
      'Gun Bunch',
      'Gun Empty Spread',
      'Singleback Wing Pair',
      'Gun Trips TE',
      'Pistol Strong',
      'Under Center Duo'
    ],
    signaturePlays: [
      'Mesh Rail Over',
      'Outside Zone Stretch',
      'RPO Alert Glance',
      'PA Deep Post Bomb',
      'Power G-Lead'
    ],
    description: 'A balanced multiple playbook built as an adaptable NFL foundation—shift cleanly between under-center run sets and spread passing looks each week.',
    maddenStrengths: [
      'Supports every personnel grouping from 10 to 22/13 seamlessly',
      'Clean audibles between condensed run looks and empty spread',
      'Adapts week-to-week to exploit opponent personnel weaknesses'
    ]
  }
];

export const MADDEN_DEFENSIVE_PLAYBOOKS: MaddenPlaybook[] = [
  {
    id: 'def_pb_43',
    teamName: 'Multiple 4-3',
    playbookName: '4-3 Multiple (Even Front)',
    coordinatorTree: '4-Down Penetration & Nickel Sub',
    type: 'Defense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Balanced',
    idealRosterFit: 'Two explosive EDGE rushers, disruptive 3-tech DT, rangy coverage MLB',
    builtInVulnerability: 'Can be out-leveraged by heavy 12/22 power run sets if caught in Nickel',
    keyFormations: ['Base 4-3 Over', 'Base 4-3 Under', 'Nickel 4-2-5', 'Dime 4-1-6', 'Dollar 3-2-6'],
    signaturePlays: ['Cover 3 Sky', 'Cover 2 Invert', 'Nickel Overload Blitz', 'Mid Blitz 0', 'Tampa 2 Zone'],
    description: 'Versatile 4-man front that generates natural pass rush without blitzing and transitions cleanly into Nickel and Dime sub-packages.',
    maddenStrengths: ['Stout 4-man defensive line rush', 'Clean transitions to Nickel coverage', 'Exotic 3rd-down blitz packages']
  },
  {
    id: 'def_pb_34',
    teamName: 'Multiple 3-4',
    playbookName: '3-4 Multiple (Odd Front)',
    coordinatorTree: 'Two-Gap Front & Edge Pressure',
    type: 'Defense',
    primaryPersonnel: '12 Personnel (2 TE, 1 RB, 2 WR)',
    favoredTempo: 'Balanced',
    idealRosterFit: 'Heavy nose tackle (310+ lbs), versatile rushing OLBs, physical press corners',
    builtInVulnerability: 'Heavy blitz angles expose underneath seams if quick-game offenses diagnose pressure',
    keyFormations: ['3-4 Odd', '3-4 Under', '3-4 Bear', 'Nickel 3-3-5 Sam', 'Big Dime 2-3-6'],
    signaturePlays: ['Pinch A-Gap Blitz', 'Cover 1 Robber Press', 'Cover 4 Palms', 'Fire Zone 3-Deep', 'Safety Crash 0'],
    description: 'Heavy 3-man line that clogs interior running lanes while sending unpredictable pressure from stand-up edge rushers and inside linebackers.',
    maddenStrengths: ['Shuts down inside runs with heavy two-gapping fronts', 'Unpredictable blitz angles from OLBs', 'Physical press man coverage']
  },
  {
    id: 'def_pb_quarters',
    teamName: 'Match Quarters',
    playbookName: '2-High Match Quarters',
    coordinatorTree: 'Split-Field Two-High Shell',
    type: 'Defense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Balanced',
    idealRosterFit: 'High-awareness zone DBs, rangy safeties, disciplined interior run defenders',
    builtInVulnerability: 'Lighter 6-man box invites physical downhill rushing attacks on early downs',
    keyFormations: ['Nickel 4-2-5 Over', 'Dime Normal', 'Base 3-4 Quarters', 'Big Nickel 3-Safety', 'Dollar Sugar'],
    signaturePlays: ['Quarters Match', 'Cover 6 Invert', 'Cover 8 Split Field', 'Simulated 4-Man Rush', 'Bracket WR1 Match'],
    description: 'Two-high safety shell that caps explosive deep passes while matching intermediate routes through defender awareness and zone discipline.',
    maddenStrengths: ['Limits deep post and crosser explosives', 'Safeties cap vertical speed mismatches', 'Disciplined zone assignment integrity']
  },
  {
    id: 'def_pb_macdonald',
    teamName: 'Disguised Sim Pressures',
    playbookName: 'Simulated Pressure & Disguise',
    coordinatorTree: 'Mug Front & Creeping Rush',
    type: 'Defense',
    primaryPersonnel: '11 Personnel (1 TE, 1 RB, 3 WR)',
    favoredTempo: 'Up-Tempo (Hurry-Up)',
    idealRosterFit: 'Athletic blitzing LBs, hybrid safeties, versatile defensive linemen',
    builtInVulnerability: 'Complex late rotations can be stressed by no-huddle tempo and experienced high-awareness QBs',
    keyFormations: ['Mug 3-3-5', 'Disguised Sugar Nickel', 'Overload Dime', '3-2-6 Spinner', 'Cover 0 House'],
    signaturePlays: ['Double A-Gap Sim Pressure', 'Creeper Rush with DT Drop', 'Corner Dog Fire Zone', 'Bracket Double Star', 'Edge Strip Rush'],
    description: 'Crowds the line of scrimmage pre-snap to stress offensive protection calls, dropping linemen into lanes while blitzing secondary speed.',
    maddenStrengths: ['Confuses low-awareness QBs into sacks and picks', 'Creates interior pressure lanes for athletic blitzers', 'Disrupts quick-game timing']
  }
];

export function getMaxActiveSubRules(skills?: Record<string, boolean>): number {
  return skills?.['tact_t4'] ? 3 : 2;
}

export const DEFAULT_SUB_STRATEGY_RULES: SubStrategyRule[] = [
  {
    id: 'sub_tempo_formation_shift',
    name: 'No-Huddle Alignment Shift (Personnel Lock)',
    side: 'Offense',
    category: 'Personnel & Tempo',
    triggerCondition: 'Running Up-Tempo or Turbo tempo on consecutive snaps without substituting',
    tacticalAction: 'Prevent defensive substitutions and shift alignment out of your huddle look (e.g., flexing heavy TEs wide vs Base D).',
    bonusDescription: 'Locks opposing defense in its current personnel package to expose speed/coverage mismatches.',
    proDetail: 'Locks heavy Base defenders on the field when flexing TEs/RBs wide (+3.5 to +5.0 mismatch edge in space).',
    conDetail: 'No-huddle alignment shifts wear down your own offense on long drives (-2.2 pass protection & -1.5 inline run blocking after snap 4).',
    mediumHint: 'Stresses defensive substitutions, but can tax your own pass protection and stamina on long drives.',
    riskArea: 'PASS PRO & FATIGUE',
    active: false,
    mismatchAdvantageRating: 7,
  },
  {
    id: 'sub_boundary_size_iso',
    name: 'Boundary Size & Contested-Catch ISO',
    side: 'Offense',
    category: 'Pass Matchup',
    triggerCondition: 'Single-high coverage or Red Zone isolated boundary matchup',
    tacticalAction: 'Isolate your tallest, strongest receiver on the weakside boundary for back-shoulder fades and contested vertical throws.',
    bonusDescription: 'Amplifies height/weight catch-radius leverage and catching vs. smaller boundary corners.',
    proDetail: 'Boosts WR1/TE1 contested-catch & size leverage (+2.8 separation/catch edge vs single-high corners & in the Red Zone).',
    conDetail: 'Longer-developing outside stems expose your QB to extra edge pressure (-2.0 pass protection) and increase INT risk (+1.8%) vs 2-High Zone (Cover 2 / Cover 4).',
    mediumHint: 'Rewards big boundary receivers against single-high looks, but longer routes carry protection and 2-high trap risk.',
    riskArea: 'SACKS & 2-HIGH INTS',
    active: false,
    mismatchAdvantageRating: 6,
  },
  {
    id: 'sub_slot_motion_mismatch',
    name: 'Orbit Motion & Free-Release Slot Leverage',
    side: 'Offense',
    category: 'Pass Matchup',
    triggerCondition: 'Man coverage or heavy press alignment against quick slot/motion receivers',
    tacticalAction: 'Use pre-snap orbit/jet motion to defeat press jams and put quick route runners in motion at the snap.',
    bonusDescription: 'Grants separation leverage when your receiver holds a speed & agility edge over Man defenders.',
    proDetail: 'Destroys press-man assignments (+3.2 separation for WR2/WR3/WR4 against Cover 1 Man & Cover 0).',
    conDetail: 'Disciplined Zone defenses (Cover 2/3/4) jump predictable horizontal motion (-2.2 pass separation, +1.2% INT risk) and disrupt inside run timing (-1.4 run blocking).',
    mediumHint: 'Creates free releases against Man coverage, though Zone defenders can read and undercut horizontal motion.',
    riskArea: 'ZONE JUMP & RUN TIMING',
    active: false,
    mismatchAdvantageRating: 6,
  },
  {
    id: 'sub_heavy_box_power',
    name: 'Condensed Heavy-Box Power Run',
    side: 'Offense',
    category: 'Run & Trenches',
    triggerCondition: 'Opponent aligns in light Nickel/Dime box or short-yardage downs',
    tacticalAction: 'Condense receiver splits and bring extra blockers into the tackle box to overwhelm lighter fronts with mass.',
    bonusDescription: 'Adds trench run-blocking leverage when your OL/TE runBlock & weight outweigh the defensive front.',
    proDetail: 'Adds +3.5 downhill trench run-blocking leverage, crushing Nickel/Dime light boxes and short-yardage fronts.',
    conDetail: 'Condensed splits shrink passing lanes and crowd defenders near the box (-3.2 passing separation & -1.2 pass protection when forced to throw).',
    mediumHint: 'Strengthens downhill run leverage, at the expense of spacing and throwing windows on passing downs.',
    riskArea: 'PASSING SPACING',
    active: false,
    mismatchAdvantageRating: 7,
  },
  {
    id: 'sub_rb_choice_mismatch',
    name: 'Backfield Choice & Angle Routes',
    side: 'Offense',
    category: 'Backfield Split',
    triggerCondition: '3rd-and-medium passing downs with LBs responsible for the backfield',
    tacticalAction: 'Release your agile running back immediately on Texas/angle option routes to stress linebackers laterally.',
    bonusDescription: 'Creates RB agility & route-running mismatches vs. opposing linebackers on 3rd down.',
    proDetail: 'Increases 3rd-down RB checkdown/choice targets (+12% weight) and isolates agile backs on slower linebackers.',
    conDetail: 'Releasing the RB immediately leaves a 5-man protection shell on 3rd down (-3.2 pass protection -> high sack risk vs 3rd-down blitzes).',
    mediumHint: 'Creates favorable 3rd-down checkdown matchups, but leaves fewer blockers in pass protection.',
    riskArea: '3RD-DOWN BLITZ SACKS',
    active: false,
    mismatchAdvantageRating: 6,
  },
  {
    id: 'sub_nascar_pass_rush',
    name: 'Speed Pass-Rush Package (3rd & Long)',
    side: 'Defense',
    category: 'Pass Rush Stunt',
    triggerCondition: 'Defensive 3rd & 6+ obvious passing situations',
    tacticalAction: 'Sub speed edge rushers onto the interior defensive line and run E-T stunts against interior guards.',
    bonusDescription: 'Adds interior pass-rush leverage on 3rd-and-long passing downs.',
    proDetail: 'Adds +4.0 pass-rush pressure on 3rd & 6+, collapsing pockets against slower interior offensive linemen.',
    conDetail: 'Undersized interior front loses gap integrity (-5.5 run defense on draws/delayed handoffs & +4.5 QB scramble lane bonus on 3rd & 6+).',
    mediumHint: 'Heats up 3rd-and-long pass rush, but sacrifices interior size against draws and scrambling QBs.',
    riskArea: 'DRAWS & QB SCRAMBLES',
    active: true,
    mismatchAdvantageRating: 6,
  },
  {
    id: 'sub_star_wr_bracket',
    name: 'Star Receiver Bracket & Safety Roll',
    side: 'Defense',
    category: 'Coverage Matchup',
    triggerCondition: 'Defending an opponent WR1 with elite route-running or speed',
    tacticalAction: 'Roll over-the-top Free Safety help toward opponent WR1 to squeeze throwing windows.',
    bonusDescription: 'Combines CB coverage with Free Safety help to lock down the opponent\'s top receiver.',
    proDetail: 'Squeezes opponent WR1 (-4.5 WR1 separation & +1.4% INT risk on forced targets to WR1).',
    conDetail: 'Pulling a safety away leaves WR2/WR3/TE1 in isolated single coverage (+3.0 opponent separation on secondary targets) and lightens the run box (-2.5 run defense).',
    mediumHint: 'Takes away their alpha WR1, while leaving secondary pass catchers and the run box lighter.',
    riskArea: 'WR2/TE & LIGHT BOX',
    active: true,
    mismatchAdvantageRating: 7,
  },
  {
    id: 'sub_qb_contain_spy',
    name: 'Edge Contain & Athletic QB Spy',
    side: 'Defense',
    category: 'Coverage Matchup',
    triggerCondition: 'Facing a mobile QB with 84+ speed',
    tacticalAction: 'Dedicate your fastest linebacker to mirror the quarterback and keep rush lanes disciplined.',
    bonusDescription: 'Uses LB speed, agility, and tackle to shut down quarterback scramble lanes.',
    proDetail: 'Neutralizes mobile QBs (+6.5 spy containment rating against scramble attempts).',
    conDetail: 'Pulling a linebacker into a spy removes an underneath zone defender (+2.6 opponent pass separation to TEs/slot WRs) and softens pass rush (-1.6 pass rush).',
    mediumHint: 'Contains scrambling QBs, at the cost of one fewer defender in underneath coverage and rush.',
    riskArea: 'UNDERNEATH ZONES',
    active: false,
    mismatchAdvantageRating: 6,
  },
];

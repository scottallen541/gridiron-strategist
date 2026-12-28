import { Position, PlayerAttributes } from '../types/player';
import { DraftClassInfo, DraftProspect } from '../types/draft';

type ProspectTrait =
  | 'dual'
  | 'cannon'
  | 'burner'
  | 'big_wr'
  | 'power_rb'
  | 'scat_rb'
  | 'rec_te'
  | 'block_te'
  | 'speed_edge'
  | 'power_dl'
  | 'ballhawk'
  | 'box_s'
  | 'pass_ol'
  | 'mauler_ol'
  | 'cov_lb';

/**
 * [name, position, college, height, weightLbs, overall, potential, fortyYardDash, trait?]
 */
type ProspectSeed = [
  string,
  Position,
  string,
  string,
  number,
  number,
  number,
  number,
  ProspectTrait?
];

// ============================================================================
// 2027 NFL DRAFT CLASS
// Basis: Public 2027 NFL Draft Big Boards (Draft Countdown Top 175 Dec 2026 / Consensus)
// ============================================================================
const CLASS_2027_SEEDS: ProspectSeed[] = [
  ['Jeremiah Smith', 'WR', 'Ohio State', `6'3"`, 223, 86, 97, 4.39, 'big_wr'],
  ['Colin Simmons', 'EDGE', 'Texas', `6'3"`, 245, 85, 96, 4.51, 'speed_edge'],
  ['Dylan Stewart', 'EDGE', 'South Carolina', `6'6"`, 250, 84, 96, 4.54, 'speed_edge'],
  ['Leonard Moore', 'CB', 'Notre Dame', `6'2"`, 195, 84, 95, 4.38, 'ballhawk'],
  ['Jordan Seaton', 'OT', 'LSU', `6'5"`, 310, 83, 94, 5.04, 'pass_ol'],
  ['Chris Cole', 'LB', 'Georgia', `6'3"`, 235, 82, 93, 4.49, 'cov_lb'],
  ['Drew Mestemaker', 'QB', 'Oklahoma State', `6'4"`, 218, 81, 93, 4.68, 'cannon'],
  ['Charlie Becker', 'WR', 'Indiana', `6'1"`, 204, 81, 91, 4.43],
  ['C.J. Carr', 'QB', 'Notre Dame', `6'3"`, 212, 81, 92, 4.71, 'cannon'],
  ['Xavier Gilliam', 'DT', 'Tennessee', `6'4"`, 305, 81, 91, 4.92, 'power_dl'],
  ['Ashton Hampton', 'CB', 'Clemson', `6'2"`, 200, 81, 92, 4.41, 'ballhawk'],
  ['Zereoue Williams', 'OT', 'Utah', `6'6"`, 315, 80, 91, 5.08, 'pass_ol'],
  ['Yhonzae Pierre', 'EDGE', 'Alabama', `6'4"`, 248, 80, 91, 4.58, 'speed_edge'],
  ['Will Echoles', 'DT', 'Ole Miss', `6'3"`, 312, 80, 90, 4.96, 'power_dl'],
  [`Trey'Dez Green`, 'TE', 'LSU', `6'7"`, 245, 80, 93, 4.56, 'rec_te'],
  ['Darian Mensah', 'QB', 'Miami (FL)', `6'3"`, 208, 79, 91, 4.65, 'dual'],
  ['Trevor Lauck', 'OT', 'Iowa', `6'6"`, 308, 79, 90, 5.05, 'pass_ol'],
  ['Ellis Robinson IV', 'CB', 'Georgia', `6'1"`, 190, 79, 92, 4.37, 'ballhawk'],
  ['Ryan Coleman-Williams', 'WR', 'Alabama', `6'0"`, 184, 79, 94, 4.33, 'burner'],
  ['K.J. Bolden', 'FS', 'Georgia', `6'1"`, 195, 79, 91, 4.42, 'ballhawk'],
  ['Jadan Baugh', 'RB', 'Florida', `6'1"`, 227, 79, 91, 4.45, 'power_rb'],
  ['Cam Coleman', 'WR', 'Texas', `6'3"`, 201, 79, 92, 4.42, 'big_wr'],
  ['Arch Manning', 'QB', 'Texas', `6'4"`, 222, 79, 95, 4.57, 'dual'],
  ['Dante Moore', 'QB', 'Oregon', `6'3"`, 210, 79, 91, 4.69, 'cannon'],
  ['Lance Heard', 'OT', 'Kentucky', `6'6"`, 330, 78, 89, 5.14, 'mauler_ol'],
  ['Kelly Jones', 'CB', 'Mississippi State', `6'2"`, 194, 78, 89, 4.43],
  ['A.J. Holmes Jr.', 'DT', 'Texas Tech', `6'3"`, 302, 78, 88, 4.98, 'power_dl'],
  ['Reed Harris', 'WR', 'Arizona State', `6'5"`, 220, 78, 89, 4.48, 'big_wr'],
  ['Devan Thompkins', 'DT', 'Alabama', `6'5"`, 292, 78, 89, 4.86, 'power_dl'],
  ['Nick Marsh', 'WR', 'Indiana', `6'3"`, 209, 78, 90, 4.44, 'big_wr'],
  ['Austin Simmons', 'QB', 'Missouri', `6'4"`, 215, 77, 90, 4.64, 'cannon'],
  ['Greg Johnson', 'OG', 'Minnesota', `6'5"`, 318, 77, 88, 5.15, 'mauler_ol'],
  ['Trevor Goosby', 'OT', 'Texas', `6'7"`, 312, 77, 90, 5.06, 'pass_ol'],
  ['Princewill Umanmielen', 'EDGE', 'LSU', `6'5"`, 246, 77, 89, 4.59, 'speed_edge'],
  ['Ty Benefield', 'SS', 'LSU', `6'2"`, 208, 77, 88, 4.50, 'box_s'],
  ['Jamari Johnson', 'TE', 'Oregon', `6'5"`, 262, 77, 89, 4.66, 'rec_te'],
  ['Matayo Uiagalelei', 'EDGE', 'Oregon', `6'5"`, 272, 77, 89, 4.68],
  ['Boubacar Traore', 'EDGE', 'Notre Dame', `6'4"`, 245, 77, 90, 4.55, 'speed_edge'],
  ['Jelani McDonald', 'SS', 'Texas', `6'2"`, 206, 76, 88, 4.48, 'box_s'],
  ['David Stone', 'DT', 'Oklahoma', `6'5"`, 298, 76, 90, 4.91, 'power_dl'],
  ['Gunner Stockton', 'QB', 'Georgia', `6'1"`, 215, 76, 87, 4.62, 'dual'],
  ['K.J. Duff', 'WR', 'Rutgers', `6'6"`, 225, 76, 88, 4.47, 'big_wr'],
  ['Kyngstonn Viliamu-Asa', 'LB', 'Notre Dame', `6'3"`, 240, 76, 89, 4.58, 'cov_lb'],
  ['Lawson Luckie', 'TE', 'Georgia', `6'4"`, 245, 76, 87, 4.63, 'block_te'],
  ['Kewan Lacy', 'RB', 'Ole Miss', `5'11"`, 208, 76, 88, 4.44],
  ['LJ Martin', 'RB', 'BYU', `6'2"`, 225, 76, 87, 4.50, 'power_rb'],
  ['Zabien Brown', 'CB', 'Alabama', `6'0"`, 192, 75, 89, 4.40, 'ballhawk'],
  ['Nate Frazier', 'RB', 'Georgia', `5'10"`, 210, 75, 89, 4.41, 'scat_rb'],
  ['Iapani Laloulu', 'C', 'Oregon', `6'2"`, 325, 75, 87, 5.18, 'mauler_ol'],
  ['Drew Bobo', 'C', 'Georgia', `6'5"`, 305, 74, 86, 5.12, 'pass_ol'],
];

// ============================================================================
// 2028 NFL DRAFT CLASS
// Basis: 247Sports 2025 Top Football Recruits (Eligible for 2028 NFL Draft)
// ============================================================================
const CLASS_2028_SEEDS: ProspectSeed[] = [
  ['Bryce Underwood', 'QB', 'Michigan', `6'4"`, 215, 85, 97, 4.52, 'dual'],
  ['Keelon Russell', 'QB', 'Alabama', `6'3"`, 195, 83, 95, 4.55, 'dual'],
  ['Elijah Griffin', 'DT', 'Georgia', `6'5"`, 305, 84, 96, 4.86, 'power_dl'],
  ['Tavien St. Clair', 'QB', 'Ohio State', `6'4"`, 225, 82, 94, 4.66, 'cannon'],
  ['Devin Sanchez', 'CB', 'Ohio State', `6'2"`, 190, 83, 95, 4.37, 'ballhawk'],
  ['Dakorien Moore', 'WR', 'Oregon', `5'11"`, 188, 83, 95, 4.33, 'burner'],
  ['Michael Fasusi', 'OT', 'Oklahoma', `6'5"`, 305, 82, 94, 5.04, 'pass_ol'],
  ['David Sanders Jr.', 'OT', 'Tennessee', `6'6"`, 300, 82, 94, 4.99, 'pass_ol'],
  ['Isaiah Gibson', 'EDGE', 'Georgia', `6'4"`, 268, 81, 93, 4.60, 'speed_edge'],
  ['DJ Pickett', 'CB', 'LSU', `6'4"`, 190, 81, 94, 4.40, 'ballhawk'],
  ['Amare Adams', 'DT', 'Clemson', `6'4"`, 315, 81, 92, 4.94, 'power_dl'],
  ['Andrew Babalola', 'OT', 'Michigan', `6'6"`, 302, 80, 93, 5.02, 'pass_ol'],
  ['Michael Carroll', 'OG', 'Alabama', `6'6"`, 318, 80, 91, 5.14, 'mauler_ol'],
  ['Justus Terry', 'DT', 'Texas', `6'5"`, 298, 80, 92, 4.89, 'power_dl'],
  ['Dijon Lee Jr.', 'CB', 'Alabama', `6'4"`, 195, 80, 92, 4.42, 'ballhawk'],
  [`Na'eem Offord`, 'CB', 'Oregon', `6'1"`, 192, 80, 92, 4.38, 'ballhawk'],
  ['Hayden Lowe', 'EDGE', 'Miami (FL)', `6'5"`, 252, 79, 91, 4.56, 'speed_edge'],
  ['Kaliq Lockett', 'WR', 'Texas', `6'2"`, 188, 79, 92, 4.41, 'big_wr'],
  ['Zayden Walker', 'LB', 'Georgia', `6'2"`, 230, 79, 92, 4.50, 'cov_lb'],
  ['Linkon Cure', 'TE', 'Kansas State', `6'5"`, 235, 79, 92, 4.54, 'rec_te'],
  ['Harlem Berry', 'RB', 'LSU', `5'11"`, 192, 79, 92, 4.35, 'scat_rb'],
  ['Juan Gaston', 'OT', 'Georgia', `6'7"`, 355, 78, 90, 5.24, 'mauler_ol'],
  ['Malachi Goodman', 'OT', 'Penn State', `6'6"`, 320, 78, 90, 5.12, 'mauler_ol'],
  ['Kade Phillips', 'CB', 'Texas', `6'1"`, 190, 78, 90, 4.39],
  ['Malik Autry', 'DT', 'Auburn', `6'6"`, 328, 78, 90, 5.04, 'power_dl'],
  ['Lamont Rogers', 'OT', 'Texas A&M', `6'6"`, 322, 78, 90, 5.10, 'pass_ol'],
  ['Iose Epenesa', 'EDGE', 'Iowa', `6'4"`, 268, 78, 90, 4.65],
  ['Jerome Myles', 'WR', 'Texas A&M', `6'3"`, 215, 78, 91, 4.39, 'big_wr'],
  ['Quincy Porter', 'WR', 'Ohio State', `6'3"`, 205, 78, 91, 4.44, 'big_wr'],
  ['Husan Longstreet', 'QB', 'USC', `6'2"`, 205, 78, 91, 4.58, 'dual'],
  ['Vernell Brown III', 'WR', 'Florida', `5'11"`, 180, 77, 90, 4.36, 'burner'],
  ['Will Black', 'OT', 'Notre Dame', `6'7"`, 305, 77, 90, 5.03, 'pass_ol'],
  ['Lance Jackson', 'EDGE', 'Texas', `6'5"`, 260, 77, 90, 4.61, 'speed_edge'],
  ['Talyn Taylor', 'WR', 'Georgia', `6'1"`, 184, 77, 90, 4.39, 'burner'],
  ['Ty Haywood', 'OT', 'Michigan', `6'5"`, 298, 77, 90, 5.06, 'pass_ol'],
  ['Ivan Taylor', 'SS', 'Alabama', `6'0"`, 188, 77, 89, 4.46, 'box_s'],
  ['Andrew Olesh', 'TE', 'Penn State', `6'5"`, 232, 77, 90, 4.59, 'rec_te'],
  ['Brandon Finney Jr.', 'CB', 'Oregon', `6'2"`, 192, 77, 90, 4.41],
  ['Caleb Cunningham', 'WR', 'Ole Miss', `6'2"`, 195, 77, 90, 4.43, 'big_wr'],
  ['Elyiss Williams', 'TE', 'Georgia', `6'7"`, 248, 77, 91, 4.64, 'rec_te'],
  ['Dallas Wilson', 'WR', 'Florida', `6'3"`, 202, 77, 90, 4.42, 'big_wr'],
  ['Jaime Ffrench Jr.', 'WR', 'Texas', `6'1"`, 190, 77, 90, 4.40],
  ['Deuce Knight', 'QB', 'Auburn', `6'5"`, 212, 76, 92, 4.48, 'dual'],
  ['Jaron-Keawe Sagapolutele', 'QB', 'Oregon', `6'3"`, 220, 76, 90, 4.72, 'cannon'],
  ['Carius Curne', 'C', 'LSU', `6'4"`, 306, 76, 89, 5.14, 'mauler_ol'],
  ['Trey McNutt', 'FS', 'Oregon', `6'0"`, 192, 76, 90, 4.42, 'ballhawk'],
  ['AK Dear', 'RB', 'Alabama', `6'1"`, 208, 76, 89, 4.44, 'power_rb'],
  ['Jahkeem Stewart', 'DT', 'USC', `6'6"`, 285, 76, 92, 4.82, 'power_dl'],
  ['Riley Pettijohn', 'LB', 'Ohio State', `6'2"`, 222, 76, 89, 4.52, 'cov_lb'],
  ['Gideon Davidson', 'RB', 'Clemson', `6'0"`, 202, 75, 89, 4.42],
];

// ============================================================================
// 2029 NFL DRAFT CLASS
// Basis: 247Sports 2026 Top Football Recruits (Eligible for 2029 NFL Draft)
// ============================================================================
const CLASS_2029_SEEDS: ProspectSeed[] = [
  ['Keisean Henderson', 'QB', 'Houston', `6'3"`, 198, 84, 96, 4.49, 'dual'],
  ['Jared Curtis', 'QB', 'Vanderbilt', `6'4"`, 225, 84, 96, 4.64, 'cannon'],
  ['Jackson Cantwell', 'OT', 'Miami (FL)', `6'8"`, 325, 84, 96, 5.04, 'mauler_ol'],
  ['Faizon Brandon', 'QB', 'Tennessee', `6'4"`, 208, 83, 95, 4.58, 'dual'],
  ['Lamar Brown', 'DT', 'LSU', `6'4"`, 298, 83, 95, 4.85, 'power_dl'],
  ['Zion Elee', 'EDGE', 'Maryland', `6'4"`, 235, 83, 95, 4.50, 'speed_edge'],
  ['Luke Wafle', 'EDGE', 'USC', `6'6"`, 258, 82, 94, 4.57, 'speed_edge'],
  ['Rodney Dunham', 'EDGE', 'Notre Dame', `6'4"`, 238, 82, 94, 4.53, 'speed_edge'],
  ['Keenyi Pepe', 'OT', 'USC', `6'7"`, 320, 82, 93, 5.10, 'pass_ol'],
  ['Brandon Arrington', 'CB', 'Texas A&M', `6'2"`, 192, 82, 94, 4.32, 'ballhawk'],
  ['Carter Meadows', 'EDGE', 'Michigan', `6'6"`, 238, 81, 93, 4.56, 'speed_edge'],
  ['TK Keys', 'WR', 'Tennessee', `6'2"`, 198, 81, 93, 4.38, 'burner'],
  ['Chris Henry Jr.', 'WR', 'Ohio State', `6'5"`, 205, 81, 94, 4.41, 'big_wr'],
  ['Savion Hiter', 'RB', 'Michigan', `6'0"`, 208, 81, 93, 4.41, 'power_rb'],
  ['Richard Anderson', 'DT', 'LSU', `6'4"`, 345, 80, 91, 5.08, 'power_dl'],
  ['Xavier Griffin', 'LB', 'Alabama', `6'3"`, 215, 80, 93, 4.48, 'cov_lb'],
  ['Darius Gray', 'OG', 'South Carolina', `6'3"`, 295, 80, 91, 5.08, 'mauler_ol'],
  ['Felix Ojo', 'OT', 'Texas Tech', `6'7"`, 290, 80, 92, 5.04, 'pass_ol'],
  ['EJ Crowell', 'RB', 'Alabama', `5'11"`, 210, 80, 92, 4.40, 'power_rb'],
  ['Immanuel Iheanacho', 'OG', 'Oregon', `6'7"`, 345, 80, 93, 5.20, 'mauler_ol'],
  ['Jett Washington', 'FS', 'Oregon', `6'5"`, 215, 79, 92, 4.44, 'ballhawk'],
  ['Cincere Johnson', 'LB', 'Ohio State', `6'3"`, 228, 79, 91, 4.54, 'cov_lb'],
  ['Ian Premer', 'TE', 'Notre Dame', `6'5"`, 232, 79, 91, 4.58, 'rec_te'],
  ['Jorden Edmonds', 'CB', 'Alabama', `6'3"`, 186, 79, 91, 4.39, 'ballhawk'],
  ['Danny Odem III', 'CB', 'Nebraska', `6'1"`, 192, 79, 90, 4.40],
  ['Anthony Jones Jr.', 'EDGE', 'Oregon', `6'4"`, 245, 79, 91, 4.59, 'speed_edge'],
  ['Kodi Greene', 'OT', 'Washington', `6'6"`, 320, 79, 91, 5.12, 'pass_ol'],
  ['Dia Bell', 'QB', 'Texas', `6'3"`, 215, 79, 93, 4.59, 'dual'],
  ['Mark Bowman', 'TE', 'USC', `6'5"`, 235, 79, 92, 4.55, 'rec_te'],
  ['Jireh Edwards', 'SS', 'Alabama', `6'2"`, 215, 78, 91, 4.45, 'box_s'],
  ['Joey O\'Brien', 'FS', 'Notre Dame', `6'4"`, 196, 78, 90, 4.45, 'ballhawk'],
  ['LaDamion Guyton', 'EDGE', 'Texas Tech', `6'3"`, 238, 78, 91, 4.55, 'speed_edge'],
  ['Cederian Morgan', 'WR', 'Alabama', `6'4"`, 212, 78, 91, 4.42, 'big_wr'],
  ['Kendre Harrison', 'TE', 'Oregon', `6'7"`, 248, 78, 92, 4.61, 'rec_te'],
  ['Tyler Atkinson', 'LB', 'Texas', `6'2"`, 220, 78, 91, 4.51, 'cov_lb'],
  ['Jaimeon Winfield', 'DT', 'USC', `6'3"`, 322, 78, 90, 4.98, 'power_dl'],
  ['Calvin Russell III', 'WR', 'Syracuse', `6'5"`, 200, 78, 90, 4.44, 'big_wr'],
  ['Jalen Lott', 'WR', 'Oregon', `6'0"`, 184, 78, 90, 4.37, 'burner'],
  ['Sam Greer', 'OT', 'Ohio State', `6'7"`, 330, 77, 90, 5.14, 'mauler_ol'],
  ['Jett Thomalla', 'QB', 'Alabama', `6'4"`, 220, 77, 90, 4.70, 'cannon'],
  ['Khary Adams', 'CB', 'Notre Dame', `6'2"`, 185, 77, 90, 4.40],
  ['Jay Timmons', 'CB', 'Ohio State', `5'11"`, 188, 77, 90, 4.38, 'ballhawk'],
  ['KJ Edwards', 'RB', 'Texas A&M', `5'10"`, 188, 77, 90, 4.36, 'scat_rb'],
  ['Tommy Tofi', 'C', 'Oregon', `6'6"`, 330, 77, 90, 5.18, 'mauler_ol'],
  ['Bralan Womack', 'SS', 'Mississippi State', `6'0"`, 198, 77, 89, 4.46, 'box_s'],
  ['Richard Wesley', 'EDGE', 'Texas', `6'5"`, 252, 77, 91, 4.57, 'speed_edge'],
  ['Ekene Ogboko', 'OT', 'Georgia', `6'6"`, 312, 77, 90, 5.08, 'pass_ol'],
  ['Ryder Lyons', 'QB', 'BYU', `6'3"`, 220, 76, 90, 4.60, 'dual'],
  ['Bott Mulitalo', 'C', 'BYU', `6'5"`, 302, 75, 88, 5.12, 'pass_ol'],
  ['Tradarian Ball', 'RB', 'Oregon', `5'10"`, 185, 75, 89, 4.37, 'scat_rb'],
];

// ============================================================================
// 2030 NFL DRAFT CLASS
// Basis: 247Sports 2027 Composite Top 50 Recruits (Eligible for 2030 NFL Draft)
// ============================================================================
const CLASS_2030_SEEDS: ProspectSeed[] = [
  ['Jalen Brewster', 'DT', 'Texas Tech', `6'3"`, 302, 85, 97, 4.86, 'power_dl'],
  ['DJ Jacobs', 'EDGE', 'Miami (FL)', `6'5"`, 245, 84, 96, 4.52, 'speed_edge'],
  ['Mark Matthews', 'OT', 'Georgia', `6'6"`, 305, 84, 96, 5.01, 'pass_ol'],
  ['Maxwell Hiller', 'OG', 'Florida', `6'5"`, 305, 83, 95, 5.06, 'mauler_ol'],
  [`A'mir Sears`, 'CB', 'Miami (FL)', `6'1"`, 185, 83, 95, 4.35, 'ballhawk'],
  ['Kemon Spell', 'RB', 'Georgia', `5'9"`, 208, 83, 95, 4.38, 'power_rb'],
  ['Easton Royal', 'WR', 'Florida', `6'0"`, 214, 82, 94, 4.36, 'burner'],
  ['David Gabriel Georges', 'RB', 'Tennessee', `5'11"`, 222, 82, 94, 4.43, 'power_rb'],
  ['Kamarui Dorsey', 'SS', 'Texas A&M', `6'3"`, 208, 81, 93, 4.44, 'box_s'],
  ['Gideon Gash', 'WR', 'Texas Tech', `6'4"`, 208, 81, 93, 4.41, 'big_wr'],
  ['Jaiden Bryant', 'EDGE', 'Miami (FL)', `6'4"`, 248, 81, 93, 4.56, 'speed_edge'],
  ['Brysen Wright', 'WR', 'Miami (FL)', `6'4"`, 215, 81, 93, 4.42, 'big_wr'],
  ['Oluwasemilore Olubobola', 'OT', 'Notre Dame', `6'6"`, 302, 80, 92, 5.06, 'pass_ol'],
  ['Trae Taylor', 'QB', 'Nebraska', `6'3"`, 208, 81, 94, 4.57, 'dual'],
  ['Donte Wright', 'CB', 'Miami (FL)', `6'1"`, 182, 80, 92, 4.37, 'ballhawk'],
  ['Joshua Dobson', 'CB', 'South Carolina', `6'1"`, 190, 80, 92, 4.39, 'ballhawk'],
  ['Ahmad Hudson', 'TE', 'LSU', `6'7"`, 242, 80, 93, 4.57, 'rec_te'],
  ['Abraham Sesay', 'EDGE', 'Notre Dame', `6'5"`, 232, 79, 91, 4.54, 'speed_edge'],
  ['Osani Gayles', 'WR', 'Washington', `6'0"`, 188, 79, 91, 4.37, 'burner'],
  ['Jamier Brown', 'WR', 'Ohio State', `5'11"`, 194, 79, 92, 4.35, 'burner'],
  ['Israel Abrams', 'QB', 'Miami (FL)', `6'4"`, 198, 79, 92, 4.62, 'cannon'],
  ['Mekai Brown', 'EDGE', 'USC', `6'6"`, 242, 79, 91, 4.58, 'speed_edge'],
  ['Albert Simien', 'C', 'Notre Dame', `6'3"`, 304, 79, 90, 5.12, 'pass_ol'],
  ['Kaden Henderson', 'LB', 'Notre Dame', `6'2"`, 224, 79, 91, 4.51, 'cov_lb'],
  ['Jaxon Dollar', 'TE', 'Georgia', `6'4"`, 230, 78, 91, 4.58, 'rec_te'],
  ['Nick Lennear', 'WR', 'Miami (FL)', `6'0"`, 178, 78, 91, 4.34, 'burner'],
  ['Gabriel Osborne Jr.', 'CB', 'Oklahoma', `6'2"`, 188, 78, 90, 4.40],
  ['Seneca Driver', 'TE', 'Oklahoma', `6'6"`, 240, 78, 90, 4.62, 'block_te'],
  ['Rashad Streets', 'EDGE', 'Oregon', `6'4"`, 238, 78, 90, 4.57, 'speed_edge'],
  [`Honor Fa'alave-Johnson`, 'FS', 'USC', `6'1"`, 195, 78, 91, 4.41, 'ballhawk'],
  ['Monshun Sales', 'WR', 'Indiana', `6'5"`, 202, 78, 91, 4.43, 'big_wr'],
  ['Marcus Fakatou', 'DT', 'Ohio State', `6'6"`, 288, 78, 91, 4.88, 'power_dl'],
  ['Landen Williams-Callis', 'RB', 'Texas', `5'8"`, 194, 78, 90, 4.35, 'scat_rb'],
  ['Anthony Sweeney', 'EDGE', 'Texas Tech', `6'4"`, 238, 77, 90, 4.58, 'speed_edge'],
  ['Wyatt Smith', 'EDGE', 'Ohio State', `6'6"`, 242, 77, 90, 4.61],
  ['Jake Nawrot', 'QB', 'Kentucky', `6'4"`, 208, 77, 90, 4.69, 'cannon'],
  ['Eric McFarland III', 'WR', 'Texas A&M', `5'9"`, 182, 77, 90, 4.33, 'burner'],
  ['David Folorunsho', 'DT', 'Notre Dame', `6'3"`, 292, 77, 89, 4.95, 'power_dl'],
  ['Myels Smith', 'DT', 'Texas A&M', `6'3"`, 298, 77, 90, 4.94, 'power_dl'],
  ['Jhadyn Nelson', 'LB', 'Texas Tech', `6'3"`, 226, 77, 89, 4.55, 'cov_lb'],
  ['Elijah Haven', 'QB', 'Alabama', `6'5"`, 235, 78, 93, 4.54, 'dual'],
  ['Dakota Guerrant', 'WR', 'Oregon', `6'1"`, 198, 77, 90, 4.41],
  [`Ja'Hyde Brown`, 'WR', 'Louisville', `5'10"`, 188, 76, 89, 4.36, 'burner'],
  ['SaRod Baker', 'RB', 'Texas Tech', `5'9"`, 198, 76, 89, 4.41, 'scat_rb'],
  ['Cooper Witten', 'LB', 'Oklahoma', `6'2"`, 224, 77, 91, 4.52, 'cov_lb'],
  ['Caden Moss', 'OT', 'Ohio State', `6'5"`, 320, 76, 89, 5.14, 'mauler_ol'],
  ['Raylaun Henry', 'CB', 'Texas A&M', `6'1"`, 188, 76, 89, 4.41],
  ['Charles Davis', 'WR', 'California', `6'6"`, 210, 76, 89, 4.47, 'big_wr'],
  ['Kennedy Brown', 'OT', 'Texas A&M', `6'4"`, 295, 76, 89, 5.09, 'pass_ol'],
  ['Mitchell Turner', 'DT', 'Ole Miss', `6'3"`, 285, 75, 88, 4.96, 'power_dl'],
];

// ============================================================================
// 2031 NFL DRAFT CLASS
// Basis: 247Sports 2028 Top Football Recruits (Eligible for 2031 NFL Draft)
// ============================================================================
const CLASS_2031_SEEDS: ProspectSeed[] = [
  ['Kameron McGee', 'EDGE', 'Brother Rice (Uncommitted)', `6'4"`, 248, 84, 96, 4.52, 'speed_edge'],
  ['Kellan Hall', 'DT', 'Oklahoma', `6'4"`, 280, 84, 96, 4.82, 'power_dl'],
  ['Casey Barner', 'FS', 'McEachern (Uncommitted)', `5'11"`, 194, 83, 95, 4.39, 'ballhawk'],
  ['Jayden Wade', 'QB', 'Georgia', `6'4"`, 204, 83, 96, 4.55, 'dual'],
  ['Asher Ghioto', 'EDGE', 'Miami (FL)', `6'4"`, 245, 82, 94, 4.54, 'speed_edge'],
  ['Jaylen Addai', 'WR', 'Shadow Creek (Uncommitted)', `6'0"`, 182, 82, 94, 4.34, 'burner'],
  [`Lincoln Fa'alafi`, 'OT', 'Notre Dame', `6'8"`, 345, 81, 93, 5.18, 'mauler_ol'],
  ['Jett Harrison', 'WR', 'Ohio State', `6'1"`, 190, 82, 95, 4.38, 'burner'],
  ['Aden Owolabi', 'OT', 'San Ramon Valley (Uncommitted)', `6'6"`, 295, 81, 93, 5.04, 'pass_ol'],
  ['Christopher Vargas', 'QB', 'Ohio State', `6'5"`, 206, 81, 94, 4.66, 'cannon'],
  ['Isaiah Taylor', 'CB', 'Keller Central (Uncommitted)', `6'2"`, 184, 80, 92, 4.38, 'ballhawk'],
  ['Tahj Gray', 'LB', 'St. Joseph Regional (Uncommitted)', `6'4"`, 235, 80, 92, 4.53, 'cov_lb'],
  ['Maui Tonata', 'OT', 'Miami (FL)', `6'6"`, 322, 80, 92, 5.12, 'mauler_ol'],
  ['Nasir Richardson', 'CB', 'Malcolm X Shabazz (Uncommitted)', `6'1"`, 178, 79, 91, 4.37, 'ballhawk'],
  ['Prince Che', 'DT', 'Georgia', `6'3"`, 308, 79, 92, 4.94, 'power_dl'],
  ['Nehemiah McCary', 'LB', 'Maplesville (Uncommitted)', `6'3"`, 240, 79, 91, 4.56],
  ['Keaton Fields', 'CB', 'Hamilton (Uncommitted)', `6'3"`, 190, 79, 91, 4.41, 'ballhawk'],
  ['Jamarcus Johnson', 'DT', 'Toombs County (Uncommitted)', `6'5"`, 330, 79, 91, 5.06, 'power_dl'],
  ['Landen Wade', 'EDGE', 'Oklahoma', `6'4"`, 252, 79, 91, 4.59, 'speed_edge'],
  ['Jayshawn Mitchell', 'RB', 'Brennan (Uncommitted)', `5'10"`, 198, 79, 91, 4.39, 'scat_rb'],
  ['Braylon Clark', 'WR', 'Providence Day (Uncommitted)', `6'3"`, 195, 78, 91, 4.41, 'big_wr'],
  ['James Foster III', 'SS', 'Texas', `6'2"`, 212, 78, 91, 4.46, 'box_s'],
  ['Donald Tabron II', 'QB', 'Texas A&M', `6'4"`, 202, 78, 92, 4.58, 'dual'],
  ['Grayden Reid', 'CB', 'Oklahoma', `6'3"`, 190, 78, 90, 4.42],
  ['Joshua Parker', 'WR', 'Brandon (Uncommitted)', `6'1"`, 188, 78, 90, 4.38, 'burner'],
  ['Cassell Cruickshank', 'EDGE', 'E.E. Smith (Uncommitted)', `6'6"`, 238, 78, 91, 4.56, 'speed_edge'],
  ['Madoxx Davis', 'WR', 'Cartersville (Uncommitted)', `5'11"`, 192, 78, 90, 4.37, 'burner'],
  ['Kendrick Harris', 'OG', 'Duncanville (Uncommitted)', `6'4"`, 308, 78, 90, 5.14, 'mauler_ol'],
  ['Major Stokes', 'EDGE', 'Michigan', `6'6"`, 246, 78, 91, 4.58, 'speed_edge'],
  ['Kevin Hartsfield', 'RB', 'Georgia', `6'0"`, 210, 78, 91, 4.43, 'power_rb'],
  ['Kavon Blackmon', 'OT', 'Springfield (Uncommitted)', `6'6"`, 292, 77, 90, 5.06, 'pass_ol'],
  ['Darieon Prescott', 'DT', 'Notre Dame', `6'4"`, 275, 77, 90, 4.88, 'power_dl'],
  ['Nick Carroll', 'FS', 'Georgia', `5'11"`, 185, 77, 89, 4.41, 'ballhawk'],
  ['Mataio Fano', 'OT', 'Utah', `6'5"`, 275, 77, 90, 5.02, 'pass_ol'],
  ['Samuel Bailey', 'OT', 'Florida', `6'6"`, 298, 77, 90, 5.08, 'pass_ol'],
  ['Tytan McNeal', 'TE', 'Eastside Catholic (Uncommitted)', `6'5"`, 236, 77, 91, 4.59, 'rec_te'],
  ['Noble Williams', 'RB', 'Alexandria (Uncommitted)', `5'11"`, 204, 77, 90, 4.42, 'power_rb'],
  ['Lukas Prock', 'QB', 'Indiana', `6'2"`, 204, 77, 90, 4.65, 'cannon'],
  ['Grayson Williams', 'C', 'Southeast Raleigh (Uncommitted)', `6'4"`, 295, 77, 89, 5.12, 'pass_ol'],
  ['Anthony Turner', 'QB', 'Virginia Tech', `6'5"`, 198, 76, 90, 4.56, 'dual'],
  ['Andre Alexander Jr.', 'LB', 'IMG Academy (Uncommitted)', `6'1"`, 224, 76, 90, 4.52, 'cov_lb'],
  ['Wyatt VanBoening', 'OT', 'Notre Dame', `6'7"`, 295, 76, 89, 5.10, 'pass_ol'],
  ['Braxton Rein', 'TE', 'Baylor School (Uncommitted)', `6'6"`, 238, 76, 90, 4.63, 'rec_te'],
  ['Bryce Smalls', 'OG', 'Archbishop Spalding (Uncommitted)', `6'5"`, 308, 76, 89, 5.16, 'mauler_ol'],
  ['Giovanni Tuggle', 'SS', 'Ole Miss', `6'0"`, 196, 76, 89, 4.47, 'box_s'],
  ['Asa Wall', 'TE', 'Georgia', `6'3"`, 242, 76, 89, 4.64, 'block_te'],
  ['Nation Farmer', 'C', 'Tennessee', `6'5"`, 305, 76, 89, 5.15, 'mauler_ol'],
  ['Neimann Lawrence', 'QB', 'Texas', `6'1"`, 205, 76, 91, 4.55, 'dual'],
  ['Xander Edwards', 'RB', 'Miami (FL)', `6'1"`, 212, 75, 89, 4.44, 'power_rb'],
  ['Zaiden Jernigan', 'RB', 'Notre Dame', `5'11"`, 200, 75, 89, 4.40, 'scat_rb'],
];

const CLASS_META: { year: number; title: string; sourceBasis: string; seeds: ProspectSeed[] }[] = [
  {
    year: 2027,
    title: '2027 NFL Draft Class',
    sourceBasis: 'Public 2027 NFL Draft Big Boards (Draft Countdown Top 175 / Consensus)',
    seeds: CLASS_2027_SEEDS,
  },
  {
    year: 2028,
    title: '2028 NFL Draft Class',
    sourceBasis: '247Sports 2025 National Football Recruiting Rankings (2028 Eligible)',
    seeds: CLASS_2028_SEEDS,
  },
  {
    year: 2029,
    title: '2029 NFL Draft Class',
    sourceBasis: '247Sports 2026 National Football Recruiting Rankings (2029 Eligible)',
    seeds: CLASS_2029_SEEDS,
  },
  {
    year: 2030,
    title: '2030 NFL Draft Class',
    sourceBasis: '247Sports 2027 Composite Top 50 Recruiting Rankings (2030 Eligible)',
    seeds: CLASS_2030_SEEDS,
  },
  {
    year: 2031,
    title: '2031 NFL Draft Class',
    sourceBasis: '247Sports 2028 National Football Recruiting Rankings (2031 Eligible)',
    seeds: CLASS_2031_SEEDS,
  },
];

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clampAttr(v: number): number {
  return Math.max(40, Math.min(99, Math.round(v)));
}

function gradeFromOverall(ovr: number): DraftProspect['scoutedOverallGrade'] {
  if (ovr >= 83) return 'A+';
  if (ovr >= 80) return 'A';
  if (ovr >= 78) return 'B+';
  if (ovr >= 76) return 'B';
  if (ovr >= 73) return 'C';
  return 'D';
}

function projectedRangeFromRank(rank: number): { round: number; label: string } {
  if (rank <= 5) return { round: 1, label: 'Top 5 Lock' };
  if (rank <= 12) return { round: 1, label: 'Early 1st (6-12)' };
  if (rank <= 24) return { round: 1, label: 'Mid 1st (13-24)' };
  if (rank <= 32) return { round: 1, label: 'Late 1st (25-32)' };
  if (rank <= 42) return { round: 2, label: 'Early 2nd' };
  return { round: 2, label: 'Mid-Late 2nd' };
}

function buildStrengthsAndWeaknesses(
  pos: Position,
  trait: ProspectTrait | undefined,
  ovr: number,
  college: string
): { strengths: string[]; weaknesses: string[]; summary: string } {
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (pos === 'QB') {
    if (trait === 'dual') {
      strengths.push('Dynamic designed-run & scramble athleticism', 'Creates off-schedule explosive plays');
      weaknesses.push('Consistency reading disguised two-high rotations', 'Footwork under interior blitz pressure');
    } else {
      strengths.push('Live arm velocity to drive tight-window throws', 'Pocket poise & vertical anticipation');
      weaknesses.push('Limited designed QB run burst', 'Can hold the ball hunting big plays');
    }
  } else if (pos === 'WR') {
    if (trait === 'burner') {
      strengths.push('Game-breaking vertical speed & YAC burst', 'Instant separation off press-man release');
      weaknesses.push('Contested catch strength vs physical press corners', 'Run-blocking sustain on perimeter');
    } else if (trait === 'big_wr') {
      strengths.push('Alpha catch radius & red-zone body control', 'Dominant contested-catch ball skills');
      weaknesses.push('Short-area deceleration on sharp option routes', 'Occasional pad-level drift on breaks');
    } else {
      strengths.push('Crisp multi-level route tree & reliable hands', 'Finds soft voids against zone shells');
      weaknesses.push('Average top-end breakaway speed', 'Can add play strength through contact');
    }
  } else if (pos === 'RB') {
    if (trait === 'power_rb') {
      strengths.push('Violent contact balance & yards after contact', 'Reliable pass-pro anchor in blitz pickup');
      weaknesses.push('Lateral wiggle in tight backfield creases', 'Route tree still developing out wide');
    } else {
      strengths.push('Home-run acceleration & space elusiveness', 'Natural receiver on screens and angle routes');
      weaknesses.push('Pass protection anchor vs heavy A-gap blitzers', 'Durability on 25+ carry workloads');
    }
  } else if (pos === 'TE') {
    if (trait === 'rec_te') {
      strengths.push('Seam-stretching mismatch vs linebackers & safeties', 'Fluid route runner when flexed to slot');
      weaknesses.push('In-line point-of-attack anchor vs 270-lb edges', 'Hand placement sustain on power runs');
    } else {
      strengths.push('Tone-setting in-line run blocker', 'Tough middle-of-the-field chain mover');
      weaknesses.push('Modest vertical separation vs athletic safeties', 'Limited YAC burst in open grass');
    }
  } else if (pos === 'OT' || pos === 'OG' || pos === 'C') {
    if (trait === 'pass_ol') {
      strengths.push('Smooth mirror footwork in pass protection', 'Independent punch timing vs speed rushers');
      weaknesses.push('Can get walked back by elite bull rushers', 'Needs more core mass for gap power schemes');
    } else {
      strengths.push('Road-grading vertical displacement in run game', 'Heavy anchor against power interior fronts');
      weaknesses.push('Lateral recovery vs wide-9 speed bends', 'Second-level climb timing in space');
    }
  } else if (pos === 'EDGE') {
    strengths.push('Explosive first-step get-off & cornering bend', 'Relentless closing burst to the quarterback');
    weaknesses.push('Edge-setting anchor against double-team runs', 'Developing counter pass-rush plan');
  } else if (pos === 'DT') {
    strengths.push('Interior pocket-collapsing power & leverage', 'Stout two-gap run stuffing at point of attack');
    weaknesses.push('Lateral pursuit range on outside zone runs', 'Snap-count stamina in turbo tempo games');
  } else if (pos === 'LB') {
    strengths.push('Sideline-to-sideline pursuit & coverage fluidity', 'Instinctive downhill trigger against the run');
    weaknesses.push('Shedding climbing interior linemen in traffic', 'Can bite early on play-action eye candy');
  } else if (pos === 'CB') {
    strengths.push('Fluid hip flip & vertical trail speed', 'Ball production and click-and-close instincts');
    weaknesses.push('Run-support physicality against heavy WRs', 'Occasional grabby hands downfield');
  } else {
    strengths.push(trait === 'box_s' ? 'Physical downhill tackler & TE eraser' : 'Range over top & deep-half ball instincts', 'Versatile sub-package chess piece');
    weaknesses.push(trait === 'box_s' ? 'Deep single-high range vs elite burners' : 'Missed-tackle angles in heavy box fits', 'Communication against tempo shifts');
  }

  const tierDesc = ovr >= 83 ? 'Blue-chip generational' : ovr >= 79 ? 'First-round cornerstone' : 'High-upside starter';
  const summary = `${tierDesc} ${pos} prospect out of ${college} ranked on public boards for pro-ready traits.`;
  return { strengths, weaknesses, summary };
}

function buildAttributesFromSeed(
  pos: Position,
  ovr: number,
  forty: number,
  weight: number,
  trait: ProspectTrait | undefined,
  seedKey: string
): { attributes: PlayerAttributes; bench: number; vert: number; broad: number; cone: number; shuttle: number } {
  const h = deterministicHash(seedKey);
  const jitter = (offset: number, range = 3) => ((h >> offset) % (range * 2 + 1)) - range;
  const isBig = pos === 'OT' || pos === 'OG' || pos === 'C' || pos === 'DT';
  const isOff = ['QB', 'RB', 'WR', 'TE', 'OT', 'OG', 'C'].includes(pos);

  // Speed grounded directly in 40-yard dash
  const baseSpd = clampAttr(99 - (forty - 4.24) * 44 + (trait === 'burner' ? 2 : 0));
  const bench = isBig
    ? clampAttr(24 + Math.round((weight - 290) * 0.16) + jitter(2, 3))
    : pos === 'EDGE' || pos === 'TE' || pos === 'LB'
      ? clampAttr(19 + Math.round((weight - 225) * 0.12) + jitter(2, 3))
      : clampAttr(13 + Math.round((weight - 185) * 0.1) + jitter(2, 2));
  const str = clampAttr(
    isBig
      ? ovr + 4 + (trait === 'mauler_ol' || trait === 'power_dl' ? 4 : 0) + jitter(4, 2)
      : pos === 'EDGE' || pos === 'TE' || pos === 'LB'
        ? ovr - 2 + jitter(4, 3)
        : pos === 'RB' && trait === 'power_rb'
          ? ovr - 1 + jitter(4, 2)
          : 58 + bench * 1.15
  );
  const agi = clampAttr(
    isBig
      ? 66 + (ovr - 75) * 0.8 + jitter(6, 3)
      : Math.min(97, baseSpd - 1 + (trait === 'scat_rb' || trait === 'burner' || trait === 'dual' ? 3 : 0) + jitter(6, 2))
  );

  const vert = Math.round((isBig ? 28.5 : 35.5 + (baseSpd - 84) * 0.35 + jitter(8, 2) * 0.5) * 10) / 10;
  const broad = Math.round(isBig ? 106 + jitter(10, 4) : 120 + (baseSpd - 84) * 0.7 + jitter(10, 3));
  const cone = Math.round((isBig ? 7.45 : 6.82 - (agi - 84) * 0.014 + jitter(12, 2) * 0.03) * 100) / 100;
  const shuttle = Math.round((isBig ? 4.55 : 4.14 - (agi - 84) * 0.01 + jitter(14, 2) * 0.02) * 100) / 100;

  const attributes: PlayerAttributes = {
    speed: baseSpd,
    strength: str,
    agility: agi,
    awareness: clampAttr(ovr - 2 + jitter(1, 3)),
    throwPower: pos === 'QB' ? clampAttr(ovr + (trait === 'cannon' ? 11 : 8) + jitter(3, 2)) : 46,
    throwAccuracy: pos === 'QB' ? clampAttr(ovr + (trait === 'cannon' ? 3 : 1) + jitter(5, 2)) : 44,
    carrying:
      pos === 'RB'
        ? clampAttr(ovr + 3 + jitter(7, 2))
        : pos === 'QB' && trait === 'dual'
          ? clampAttr(ovr - 4 + jitter(7, 2))
          : pos === 'WR' || pos === 'TE'
            ? clampAttr(ovr - 5 + jitter(7, 2))
            : 60,
    breakTackle:
      pos === 'RB'
        ? clampAttr(ovr + (trait === 'power_rb' ? 6 : 2) + jitter(9, 2))
        : pos === 'QB' && trait === 'dual'
          ? clampAttr(ovr - 2 + jitter(9, 2))
          : pos === 'WR' || pos === 'TE'
            ? clampAttr(ovr - (trait === 'big_wr' || trait === 'rec_te' ? 2 : 5) + jitter(9, 2))
            : 54,
    catching:
      pos === 'WR'
        ? clampAttr(ovr + (trait === 'big_wr' ? 5 : 3) + jitter(11, 2))
        : pos === 'TE'
          ? clampAttr(ovr + (trait === 'rec_te' ? 4 : -1) + jitter(11, 2))
          : pos === 'RB'
            ? clampAttr(ovr - (trait === 'scat_rb' ? 2 : 8) + jitter(11, 2))
            : pos === 'CB' || pos === 'FS'
              ? clampAttr(ovr - 8 + (trait === 'ballhawk' ? 5 : 0))
              : 48,
    routeRunning:
      pos === 'WR'
        ? clampAttr(ovr + 2 + jitter(13, 2))
        : pos === 'TE'
          ? clampAttr(ovr + (trait === 'rec_te' ? 1 : -5) + jitter(13, 2))
          : pos === 'RB'
            ? clampAttr(ovr - (trait === 'scat_rb' ? 4 : 11) + jitter(13, 2))
            : 45,
    passBlock:
      pos === 'OT' || pos === 'OG' || pos === 'C'
        ? clampAttr(ovr + (trait === 'pass_ol' ? 5 : 1) + jitter(15, 2))
        : pos === 'TE'
          ? clampAttr(ovr - (trait === 'block_te' ? 2 : 9) + jitter(15, 2))
          : pos === 'RB'
            ? clampAttr(ovr - (trait === 'power_rb' ? 8 : 15))
            : 44,
    runBlock:
      pos === 'OT' || pos === 'OG' || pos === 'C'
        ? clampAttr(ovr + (trait === 'mauler_ol' ? 5 : 1) + jitter(17, 2))
        : pos === 'TE'
          ? clampAttr(ovr - (trait === 'block_te' ? 0 : 8) + jitter(17, 2))
          : 44,
    tackle:
      !isOff
        ? clampAttr(ovr + (pos === 'LB' || trait === 'box_s' ? 4 : pos === 'DT' ? 2 : -2) + jitter(19, 2))
        : 40,
    hitPower:
      !isOff
        ? clampAttr(ovr + (trait === 'box_s' || pos === 'LB' || pos === 'DT' ? 3 : -2) + jitter(21, 3))
        : 40,
    blockShedding:
      pos === 'DT' || pos === 'EDGE'
        ? clampAttr(ovr + (trait === 'power_dl' ? 5 : 2) + jitter(23, 2))
        : pos === 'LB'
          ? clampAttr(ovr + 1 + jitter(23, 2))
          : !isOff
            ? clampAttr(ovr - 12)
            : 45,
    passRush:
      pos === 'EDGE'
        ? clampAttr(ovr + (trait === 'speed_edge' ? 6 : 4) + jitter(25, 2))
        : pos === 'DT'
          ? clampAttr(ovr + 2 + jitter(25, 2))
          : pos === 'LB'
            ? clampAttr(ovr - 5 + jitter(25, 2))
            : 44,
    manCoverage:
      pos === 'CB'
        ? clampAttr(ovr + (trait === 'ballhawk' ? 4 : 2) + jitter(27, 2))
        : pos === 'FS' || pos === 'SS'
          ? clampAttr(ovr - 4 + jitter(27, 2))
          : pos === 'LB'
            ? clampAttr(ovr - (trait === 'cov_lb' ? 6 : 12) + jitter(27, 2))
            : 42,
    zoneCoverage:
      pos === 'CB' || pos === 'FS'
        ? clampAttr(ovr + (trait === 'ballhawk' ? 4 : 2) + jitter(29, 2))
        : pos === 'SS'
          ? clampAttr(ovr + 1 + jitter(29, 2))
          : pos === 'LB'
            ? clampAttr(ovr - (trait === 'cov_lb' ? 1 : 6) + jitter(29, 2))
            : !isOff
              ? clampAttr(ovr - 14)
              : 42,
    kickPower: pos === 'K' || pos === 'P' ? clampAttr(ovr + 6) : 40,
    kickAccuracy: pos === 'K' || pos === 'P' ? clampAttr(ovr + 2) : 40,
  };

  return { attributes, bench, vert, broad, cone, shuttle };
}

export const REAL_DRAFT_CLASS_YEARS = [2027, 2028, 2029, 2030, 2031] as const;

/**
 * Builds all 5 publicly-sourced NFL Draft classes (2027-2031) with strict global uniqueness
 * so no player appears in more than one draft class.
 */
export function buildFiveRealDraftClasses(): Record<number, DraftClassInfo> {
  const seenNames = new Set<string>();
  const classes: Record<number, DraftClassInfo> = {};

  for (const def of CLASS_META) {
    const prospects: DraftProspect[] = [];
    let rank = 1;

    for (const seed of def.seeds) {
      const [name, pos, college, height, weight, ovr, pot, forty, trait] = seed;
      const normName = name.trim().toLowerCase();
      if (seenNames.has(normName)) continue; // Hard guard: no player can EVER appear in >1 class
      seenNames.add(normName);

      const { round, label } = projectedRangeFromRank(rank);
      const { attributes, bench, vert, broad, cone, shuttle } = buildAttributesFromSeed(
        pos,
        ovr,
        forty,
        weight,
        trait,
        `${def.year}_${name}`
      );
      const { strengths, weaknesses, summary } = buildStrengthsAndWeaknesses(pos, trait, ovr, college);

      prospects.push({
        id: `prospect_${def.year}_${rank}_${normName.replace(/[^a-z0-9]+/g, '_')}`,
        draftYear: def.year,
        bigBoardRank: rank,
        sourceTag: def.year === 2027 ? `2027 Big Board #${rank}` : `247Sports ${def.year - 3} Class #${rank}`,
        name,
        college,
        position: pos,
        age: 21 + (rank % 3 === 0 ? 1 : 0),
        height,
        weight,
        projectedRound: round,
        projectedPickRange: label,
        overall: ovr,
        potential: pot,
        baseOverall: ovr,
        basePotential: pot,
        scoutedOverallGrade: gradeFromOverall(ovr),
        scoutedTier: 0,
        combine: {
          fortyYardDash: forty,
          benchPressReps: bench,
          verticalJumpInches: vert,
          broadJumpInches: broad,
          threeConeDrillSeconds: cone,
          twentyYardShuttleSeconds: shuttle,
        },
        collegeStatsSummary: summary,
        strengths,
        weaknesses,
        attributes: { ...attributes },
        baseAttributes: { ...attributes },
        isUserEdited: false,
      });

      rank++;
    }

    classes[def.year] = {
      year: def.year,
      title: def.title,
      sourceBasis: def.sourceBasis,
      prospects,
    };
  }

  return classes;
}

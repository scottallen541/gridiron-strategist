import { Player } from '../types/player';
import { createPlayer } from './teamsData';

export const INITIAL_FREE_AGENTS: Player[] = [
  // ELITE TIER
  createPlayer('fa_wr_higgins', 'Tee Higgins', 'WR', 26, 89, 92, 23.5, 3, 1, 'Clemson'),
  createPlayer('fa_edge_mack', 'Khalil Mack', 'EDGE', 34, 89, 89, 17.0, 1, 1, 'Buffalo'),
  createPlayer('fa_wr_godwin', 'Chris Godwin', 'WR', 29, 87, 87, 19.0, 3, 1, 'Penn State'),
  createPlayer('fa_rb_chubb', 'Nick Chubb', 'RB', 29, 88, 88, 11.0, 2, 1, 'Georgia'),
  createPlayer('fa_edge_reddick', 'Haason Reddick', 'EDGE', 30, 88, 88, 18.5, 2, 1, 'Temple'),
  createPlayer('fa_s_baker', 'Budda Baker', 'SS', 29, 88, 88, 14.0, 3, 1, 'Washington'),
  createPlayer('fa_s_holland', 'Jevon Holland', 'FS', 25, 87, 91, 15.0, 4, 1, 'Oregon'),
  
  // VERSATILE TIGHT ENDS
  createPlayer('fa_te_engram', 'Evan Engram', 'TE', 30, 86, 86, 12.5, 2, 1, 'Ole Miss'),
  createPlayer('fa_te_okonkwo', 'Chigoziem Okonkwo', 'TE', 26, 83, 87, 8.5, 3, 1, 'Maryland'),
  createPlayer('fa_te_gesicki', 'Mike Gesicki', 'TE', 29, 82, 82, 6.5, 2, 1, 'Penn State'),
  createPlayer('fa_te_conklin', 'Tyler Conklin', 'TE', 30, 80, 80, 5.0, 2, 1, 'Central Michigan'),

  // RUNNING BACKS & WEAPONS
  createPlayer('fa_rb_aaron_jones', 'Aaron Jones', 'RB', 30, 86, 86, 8.0, 1, 1, 'UTEP'),
  createPlayer('fa_rb_najee', 'Najee Harris', 'RB', 27, 84, 85, 7.5, 2, 1, 'Alabama'),
  createPlayer('fa_rb_hubbard', 'Chuba Hubbard', 'RB', 26, 83, 85, 6.0, 3, 1, 'Oklahoma State'),
  createPlayer('fa_rb_dobbins', 'J.K. Dobbins', 'RB', 26, 84, 86, 5.5, 2, 1, 'Ohio State'),

  // QUARTERBACKS
  createPlayer('fa_qb_fields', 'Justin Fields', 'QB', 26, 81, 88, 16.0, 2, 1, 'Ohio State'),
  createPlayer('fa_qb_darnold', 'Sam Darnold', 'QB', 28, 83, 85, 22.0, 2, 1, 'USC'),
  createPlayer('fa_qb_winston', 'Jameis Winston', 'QB', 31, 76, 76, 5.0, 1, 2, 'Florida State'),

  // WIDE RECEIVERS
  createPlayer('fa_wr_cooper', 'Amari Cooper', 'WR', 31, 85, 85, 14.0, 2, 1, 'Alabama'),
  createPlayer('fa_wr_hopkins', 'DeAndre Hopkins', 'WR', 33, 84, 84, 10.0, 1, 1, 'Clemson'),
  createPlayer('fa_wr_allen', 'Keenan Allen', 'WR', 33, 84, 84, 11.5, 1, 1, 'California'),
  createPlayer('fa_wr_darius_slayton', 'Darius Slayton', 'WR', 28, 81, 81, 7.0, 2, 2, 'Auburn'),

  // OFFENSIVE LINE
  createPlayer('fa_ot_stanley', 'Ronnie Stanley', 'OT', 31, 87, 87, 16.5, 2, 1, 'Notre Dame'),
  createPlayer('fa_ot_robinson', 'Cam Robinson', 'OT', 29, 82, 82, 12.0, 2, 1, 'Alabama'),
  createPlayer('fa_og_davis', 'Nate Davis', 'OG', 28, 79, 80, 7.0, 2, 1, 'Charlotte'),
  createPlayer('fa_c_kelly', 'Ryan Kelly', 'C', 32, 83, 83, 9.0, 2, 1, 'Alabama'),

  // DEFENSIVE LINE & LINEBACKERS
  createPlayer('fa_dt_jones', 'DaQuan Jones', 'DT', 33, 82, 82, 6.0, 1, 1, 'Penn State'),
  createPlayer('fa_lb_greenlaw', 'Dre Greenlaw', 'LB', 28, 87, 88, 11.0, 3, 1, 'Arkansas'),
  createPlayer('fa_lb_kendricks', 'Eric Kendricks', 'LB', 33, 81, 81, 4.5, 1, 1, 'UCLA'),
  createPlayer('fa_edge_young', 'Chase Young', 'EDGE', 26, 82, 86, 10.0, 2, 1, 'Ohio State'),

  // SECONDARY
  createPlayer('fa_cb_gilmore', 'Stephon Gilmore', 'CB', 34, 82, 82, 6.0, 1, 1, 'South Carolina'),
  createPlayer('fa_cb_ward', 'Charvarius Ward', 'CB', 29, 88, 88, 15.0, 3, 1, 'Middle Tennessee'),
  createPlayer('fa_cb_douglas', 'Rasul Douglas', 'CB', 30, 84, 84, 9.0, 2, 1, 'West Virginia'),
  createPlayer('fa_s_blackmon', 'Julian Blackmon', 'SS', 27, 82, 84, 6.5, 2, 1, 'Utah'),
];

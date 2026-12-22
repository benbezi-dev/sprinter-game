// LES MOTS DES TUTOS SIMPLES : un titre par etape, un verdict, rien d'autre.
// Ceux du sprint existent deja (tuto_* dans sprinter-i18n.js).
import { SprinterI18N } from './engine';

const MOTS: Record<string, [string, string]> = {
  te_tiens_t:      ['TIENS, PUIS LÂCHE', 'HOLD, THEN LET GO'],
  te_plus_vite_t:  ['PAREIL, PLUS VITE', 'SAME, FASTER'],
  te_trois_pas_t:  ['TROIS PAS, SAUTE', 'THREE STEPS, JUMP'],
  te_deux_t:       ['SAUTE, PUIS LES DEUX', 'JUMP, THEN BOTH'],
  te_pieds_t:      ['GAUCHE, GAUCHE, DROITE', 'LEFT, LEFT, RIGHT'],
  te_triple_t:     ['TROIS SAUTS, PUIS LES DEUX', 'THREE JUMPS, THEN BOTH'],
  te_encore_t:     ['TIENS DEUX FOIS', 'HOLD TWICE'],
  te_temoin_t:     ['PASSE LE TÉMOIN', 'PASS THE BATON'],
  te_temoin:       ['TÉMOIN', 'BATON'],
  te_pousse_t:     ['POUSSE', 'PUSH'],
  te_angle_t:      ['ANGLE', 'ANGLE'],
  te_lance_t:      ['POUSSE, PUIS ANGLE', 'PUSH, THEN ANGLE'],
  te_vitesse_t:    ['RESTE DANS LE VERT', 'STAY IN THE GREEN'],
  te_casse_t:      ['ÉCARTE LES DEUX POUCES', 'SLIDE BOTH THUMBS OUT'],
  te_casse_kb_t:   ['FLÈCHE DU BAS', 'DOWN ARROW'],
  te_course_t:     ['TA COURSE', 'YOUR RACE'],
  te_arrivee:      ['ARRIVÉE', 'FINISH'],
  te_e_depart:     ['DÉPART', 'START'],
  te_e_rythme:     ['RYTHME', 'RHYTHM'],
  te_e_vitesse:    ['VITESSE', 'SPEED'],
  te_e_casse:      ['CASSÉ', 'DIP'],
  te_refaire:      ['BATS TON CHRONO', 'BEAT YOUR TIME'],
  te_v_bas:        ['TROP BAS', 'TOO LOW'],
  te_v_haut:       ['TROP HAUT', 'TOO HIGH'],
  te_v_cote:       ['L’AUTRE CÔTÉ', 'OTHER SIDE'],
  te_v_deux:       ['LES DEUX À LA FOIS', 'BOTH AT ONCE'],
  te_v_tard:       ['TROP TARD', 'TOO LATE'],
  te_v_lache_tot:  ['LÂCHÉ TROP TÔT', 'LET GO TOO EARLY'],
  te_v_lache_tard: ['LÂCHÉ TROP TARD', 'LET GO TOO LATE'],
  te_fini_t:       ['À TOI DE JOUER', 'YOUR TURN TO PLAY'],
  te_ok:           ['C’EST PARTI', 'LET’S GO'],
  te_piste:        ['M’ENTRAÎNER SUR LA PISTE', 'PRACTISE ON THE TRACK'],
};
for (const c in MOTS) if (!(c in SprinterI18N.UI)) SprinterI18N.UI[c] = MOTS[c];

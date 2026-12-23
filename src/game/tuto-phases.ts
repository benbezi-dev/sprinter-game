/* ---------------------------------------------------------------------------
   LES PHASES DE CHAQUE EPREUVE — a quel moment sert ce qu'un tuto apprend
   ---------------------------------------------------------------------------
   « On ne sait pas pour quelle phase est chaque didacticiel » (l'auteur, 23/12).
   Tous les tutos les nomment, a l'echelle comme sur la piste, avec les mots du
   jeu : le HUD dit deja POUSSEE, TRANSITION et VITESSE MAX.
--------------------------------------------------------------------------- */
import { SprinterI18N } from './engine';
import type { Discipline } from './tuto-ouvert';

export const PHASES: Record<Discipline, string[]> = {
  sprint: ['ph_depart', 'phase_drive', 'phase_trans', 'phase_max', 'ph_arrivee'],
  haies: ['ph_depart', 'ph_haie', 'ph_entre', 'ph_arrivee'],
  longueur: ['ph_elan', 'ph_appel', 'ph_vol', 'ph_ramene'],
  triple: ['ph_elan', 'ph_cloche', 'ph_foulee', 'ph_saut', 'ph_ramene'],
  hauteur: ['ph_elan', 'ph_appel', 'ph_vol', 'ph_cambrure'],
  relais: ['ph_course', 'ph_passage'],
  poids: ['poids_poussee', 'poids_angle'],
};

/** Un rang dans PHASES, ou `tout` : le geste sert du debut a la fin. */
export type Phase = number | 'tout';

const MOTS: Record<string, [string, string]> = {
  ph_depart:   ['DÉPART', 'START'],
  ph_arrivee:  ['ARRIVÉE', 'FINISH'],
  ph_haie:     ['LA HAIE', 'THE HURDLE'],
  ph_entre:    ['ENTRE DEUX HAIES', 'BETWEEN HURDLES'],
  ph_elan:     ['ÉLAN', 'RUN-UP'],
  ph_appel:    ['APPEL', 'TAKE-OFF'],
  ph_vol:      ['VOL', 'FLIGHT'],
  ph_ramene:   ['RAMENÉ', 'LANDING'],
  ph_cloche:   ['CLOCHE-PIED', 'HOP'],
  ph_foulee:   ['FOULÉE', 'STEP'],
  ph_saut:     ['SAUT', 'JUMP'],
  ph_cambrure: ['CAMBRURE', 'ARCH'],
  ph_course:   ['LA COURSE', 'THE RUN'],
  ph_passage:  ['LE PASSAGE', 'THE HANDOFF'],
};
for (const c in MOTS) if (!(c in SprinterI18N.UI)) SprinterI18N.UI[c] = MOTS[c];

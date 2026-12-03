// LA DANSE DE VICTOIRE (l'auteur, 3/12/2026 : les danses tendance « d'abord en célébration de victoire »).
// Le vainqueur d'une course plate s'arrête après la ligne et danse face à la caméra (camera.ts), sur son vrai
// corps : un clip UE5 de modeles/danses/meshy-danses.glb rejoué par course-3d/gestes.ts. Le moteur ralentit le
// coureur et compte `danseT` (Runner.apresLigne) ; la course attend la fin de la danse (engine.ts).
// LES DANSES S'ACHETENT (l'auteur, 3/12 : 0,99 € la danse, achats.ts) : le vainqueur danse celle qu'il a choisie parmi
// celles qu'il possede ; sans aucune, il garde le bras leve (`fete`, Runner.apresLigne). ?danse=Nom impose une danse,
// sur le serveur de dev et le canal de test seulement (essais, tournages).
import { Q } from './reglages';
import { sourceDe, dureeDuGeste } from './gestes';
import { corps } from './corps';
import { danseDeVictoireChoisie } from '../achats';
import { EST_TEST } from '../canal';

export const DANSES = 'modeles/danses/meshy-danses.glb';
const doux = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

function danseChoisie(): string {
  const forcee = (import.meta as any).env?.DEV || EST_TEST ? Q.get('danse') : null;
  return forcee || danseDeVictoireChoisie()?.clip || '';
}

/** À chaque image, pour le joueur d'une course plate : lance la danse s'il a gagné, et pose le geste. */
export function danseDeVictoire(G: any, r: any): void {
  if (r.danseFete == null) {
    // la danse voulue, lue une fois par course : sans danse achetee, rien a charger ni a jouer
    if (r.danseVoulue == null) r.danseVoulue = danseChoisie();
    if (!r.danseVoulue) { r.danseFete = false; return; }
    if (sourceDe(DANSES) == null) return;          // (le premier appel lance le chargement, dès le départ)
    // seulement le vainqueur, sur une course jouée, avec son corps en maillage (sans lui, rien ne danserait)
    // — pas contre le tapis du 60 m en salle, qui a sa propre fin (Runner.apresLigne)
    if (!r.finished || r.place !== 1 || G.rejeu || G.spectateur || !corps.get(r) || !r.squelette) return;
    if (r.tapis != null && r.total === 60) return;
    const nom = r.danseVoulue, duree = dureeDuGeste(DANSES, nom);
    if (!(duree > 0)) { r.danseFete = false; return; }
    r.danseFete = nom; r.danseDuree = duree; r.danseT = 0;
  }
  if (!r.danseFete || !(r.danseT > 0)) return;
  // fondu d'entrée d'une demi-seconde, puis le clip une fois ; la dernière pose tient jusqu'à la fin
  r.geste3D = { source: DANSES, nom: r.danseFete, t: Math.min(r.danseT, r.danseDuree), w: doux(r.danseT / 0.5), bassin: 1, doigts: true };
}

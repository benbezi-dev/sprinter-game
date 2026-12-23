// LE VISAGE SUR LE CORPS 3D : les reglages du shader de tenue (athlete/corps-gens.ts, tenueTripo). Un corps sans visage
// (un adversaire, un habitant de la ville) passe par ici a chaque dessin lui aussi : ses reglages sont remis a zero, un
// meme modele sert a plusieurs coureurs (vedette-3d.ts). La photo se prepare a part, une fois par corps (texture.ts).
import { VISAGE_PHOTO } from '../canal';

import { suivreInterrupteurs, visageOuvert } from '../interrupteurs';

type Reglages = Record<string, { value: any }>;
export type Pose = { tex: any; cadre: [number, number, number, number]; teinte: [number, number, number]; ref: [number, number, number] };
/** Partage par toutes les matieres : MON VISAGE coupe a distance quitte a l'instant les corps deja a l'ecran, qui ne sont pas
 *  refaits avant la course suivante. */
export const PERMIS = { value: visageOuvert() ? 1 : 0 };
suivreInterrupteurs(() => { PERMIS.value = visageOuvert() ? 1 : 0; viderLesPoses(); });
const pretes = new Map<string, Pose | null>();   // « version/corps » ; null : en preparation, ou impossible
let versionEnCours = 0;

function mettre(U: Reglages, p: Pose | null | undefined, vide: any) {
  U.uVisage.value = p ? p.tex : vide; U.uVisForce.value = p ? 1 : 0;
  if (!p) return;
  const [z0, z1, y0, y1] = p.cadre;
  U.uVisCadre.value.set(z1, y1, 1 / (z1 - z0), 1 / (y1 - y0)); U.uPeau.value.set(...p.teinte); U.uPeauRef.value.set(...p.ref);
}
/** Poser (ou oter) le visage du joueur sur ce corps, d'apres `look.visage`. `corps` : pro-nia, pro-lucas... */
export function poserLeVisage(U: Reglages, look: any, corps: string, vide: any) {
  if (!VISAGE_PHOTO) return;
  const v = visageOuvert() ? Number(look?.visage) || 0 : 0;
  if (!v) { U.uVisVoulu.value = ''; if (U.uVisForce.value) mettre(U, null, vide); return; }
  const cle = v + '/' + corps;
  U.uVisVoulu.value = cle;
  const p = pretes.get(cle);
  mettre(U, p, vide);
  if (p !== undefined) { if (!p) (attentes.get(cle) || attentes.set(cle, new Set()).get(cle)!).add(U); return; }
  if (v !== versionEnCours) {   // une nouvelle photo : les images de l'ancienne ne servent plus
    for (const [c, q] of pretes) { q?.tex.dispose(); pretes.delete(c); }
    attentes.clear(); versionEnCours = v;
  }
  pretes.set(cle, null); attentes.set(cle, new Set([U]));
  demander(v, corps, vide, 0);
}
const attentes = new Map<string, Set<Reglages>>();
function demander(v: number, corps: string, vide: any, essai: number) {
  const cle = v + '/' + corps;
  import('./texture').then((m) => m.preparer(corps)).then((q) => {
    if (versionEnCours !== v) { q?.tex.dispose(); return; }
    if (q) { pretes.set(cle, q); for (const u of attentes.get(cle) || []) if (u.uVisVoulu.value === cle) mettre(u, q, vide); }
    attentes.delete(cle);
  }).catch((e) => {   // (un fichier ou une base qui ne repond pas : on redemande, de moins en moins vite ; les corps attendent)
    console.warn('visage', e);
    setTimeout(() => {
      if (versionEnCours !== v || pretes.get(cle) !== null) return;
      if (essai < 4) demander(v, corps, vide, essai + 1); else { pretes.delete(cle); attentes.delete(cle); }
    }, 3000 * (essai + 1));
  });
}
/** Le visage est retire : ses images quittent la memoire. */
export function viderLesPoses() {
  for (const q of pretes.values()) q?.tex.dispose();
  pretes.clear(); attentes.clear(); versionEnCours = 0;
}

// LE VISAGE SUR LE CORPS 3D : les reglages du shader de tenue (athlete/corps-gens.ts, tenueTripo). Un corps sans visage
// (un adversaire, un habitant de la ville) passe par ici a chaque dessin lui aussi : ses reglages sont remis a zero, un
// meme modele sert a plusieurs coureurs (vedette-3d.ts). La photo se prepare a part, une fois par corps (texture.ts).
import { suivreInterrupteurs, visageOuvert } from '../interrupteurs';

type Reglages = Record<string, { value: any }>;
export type Pose = { tex: any; /** La forme de la tete (fondre.ts, formeDe). */ forme: any; ampleur: [number, number]; cadre: [number, number, number, number]; teinte: [number, number, number]; ref: [number, number, number];
  /** Ou finit la peau du corps devant l'oreille (metres) ; et s'il porte lui-meme une barbe, a couvrir. */ bord: number; barbe: boolean; /** La barbe de la photo, de 0 a 1. */ poil: number;
  /** Sa barbe en volume, si la photo en montre une (barbe.ts). */ touffe: { poser(porteurs: any[]): any[];  jeter(): void } | null; /** Le fond de cette barbe (lineaire), entre les poils. */ fond: [number, number, number] };
/** Ses images quittent la memoire. */
export const liberer = (p: Pose | null | undefined) => { p?.tex.dispose(); p?.forme.dispose(); p?.touffe?.jeter(); };
/** Les maillages que regle chaque jeu de reglages (rempli par corps-gens.ts, tenueTripo). */
export const PORTEURS = new WeakMap<Reglages, any[]>();
const barbes = new WeakMap<Reglages, { de: Pose['touffe']; pieces: any[] }>();
/** La barbe de cette pose sur ce corps, et pas celle d'avant. Appele a chaque dessin : ne refait rien si rien n'a change. */
function raserOuPoser(U: Reglages, de: Pose['touffe']) {
  const b = barbes.get(U);
  if (!de || (b && b.de === de)) { for (const o of b?.pieces || []) o.visible = !!de; return; }
  for (const o of b?.pieces || []) { o.removeFromParent(); o.geometry.dispose(); }
  barbes.set(U, { de, pieces: de.poser(PORTEURS.get(U) || []) });
}
/** Partage par toutes les matieres : MON VISAGE coupe a distance quitte a l'instant les corps deja a l'ecran, qui ne sont pas
 *  refaits avant la course suivante. */
export const PERMIS = { value: visageOuvert() ? 1 : 0 };
suivreInterrupteurs(() => { PERMIS.value = visageOuvert() ? 1 : 0; viderLesPoses(); });
const pretes = new Map<string, Pose | null>();   // « version/corps » ; null : en preparation, ou impossible
let versionEnCours = 0;

/** Regler la matiere d'un corps sur cette pose ; sans pose, il reprend sa tete. */
export function mettre(U: Reglages, p: Pose | null | undefined, vide: any) {
  U.uVisage.value = p ? p.tex : vide; U.uVisForme.value = p ? p.forme : vide; U.uVisForce.value = p ? 1 + p.poil : 0;
  raserOuPoser(U, p?.touffe || null);
  if (!p) return;
  const [z0, z1, y0, y1] = p.cadre;
  U.uVisCadre.value.set(z1, y1, 1 / (z1 - z0), 1 / (y1 - y0)); U.uPeau.value.set(...p.teinte); U.uPeauRef.value.set(...p.ref);
  U.uVisPoil.value.set(...p.fond, p.touffe ? 1 : 0);
  U.uVisCote.value.set(p.bord, p.barbe ? 1 : 0, ...p.ampleur);
}
/** Poser (ou oter) le visage du joueur sur ce corps, d'apres `look.visage`. `corps` : pro-nia, pro-lucas... */
export function poserLeVisage(U: Reglages, look: any, corps: string, vide: any) {
  const v = visageOuvert() ? Number(look?.visage) || 0 : 0;
  if (!v) { U.uVisVoulu.value = ''; if (U.uVisForce.value) mettre(U, null, vide); return; }
  const cle = v + '/' + corps;
  U.uVisVoulu.value = cle;
  const p = pretes.get(cle);
  mettre(U, p, vide);
  if (p !== undefined) { if (!p) (attentes.get(cle) || attentes.set(cle, new Set()).get(cle)!).add(U); return; }
  if (v !== versionEnCours) {   // une nouvelle photo : les images de l'ancienne ne servent plus
    for (const [c, q] of pretes) { liberer(q); pretes.delete(c); }
    attentes.clear(); versionEnCours = v;
  }
  pretes.set(cle, null); attentes.set(cle, new Set([U]));
  demander(v, corps, vide, 0);
}
const attentes = new Map<string, Set<Reglages>>();
function demander(v: number, corps: string, vide: any, essai: number) {
  const cle = v + '/' + corps;
  import('./texture').then((m) => m.preparer(corps)).then((q) => {
    if (versionEnCours !== v) { liberer(q); return; }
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
  for (const q of pretes.values()) liberer(q);
  pretes.clear(); attentes.clear(); versionEnCours = 0;
}

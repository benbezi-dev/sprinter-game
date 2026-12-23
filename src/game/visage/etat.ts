// LE VISAGE DU JOUEUR (22/12/2026, l'auteur : « ils prennent la photo, ils mettent sur la tete de l'asset, et leur visage
// remplace le visage de l'asset pour que l'asset leur ressemble un peu plus »).
//
// LA PHOTO NE QUITTE JAMAIS L'APPAREIL. Elle est dans une base locale (IndexedDB) que rien n'envoie ; ce que le jeu fait
// circuler (`look.visage`) n'est qu'un numero de version. La cle ci-dessous n'est pas dans CLES_PROFIL
// (game/profil-fusion.js) : la sauvegarde du profil ne la prend pas, et un autre telephone ne la recoit pas. Les autres
// joueurs voient donc le corps d'origine.
import { VISAGE_PHOTO } from '../canal';

const CLE = 'benbezi_visage_appareil', RESTE = 'benbezi_visage_reste', BASE = 'benbezi-visage', TABLE = 'photo';
/** La photo gardee : recadree sur le visage, avec ses 468 reperes (x, y, z en pixels de cette image). */
export type Fiche = { version: number; photo: Blob; pts: Float32Array };

let version: number | undefined, secours: Fiche | null = null;   // (secours : navigation privee, sans base — le temps de la visite)
/** Le numero du visage pose, 0 s'il n'y en a pas. */
export function visageActif(): number {
  if (!VISAGE_PHOTO) return 0;
  if (version === undefined) { try { version = Number(localStorage.getItem(CLE)) || 0; } catch { version = 0; } }
  return version;
}
const ouvrir = () => new Promise<IDBDatabase>((ok, ko) => {
  const r = indexedDB.open(BASE, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore(TABLE); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('base occupee'));
});
async function sur<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const b = await ouvrir();
  try {
    return await new Promise<T>((ok, ko) => {
      const t = b.transaction(TABLE, mode), r = f(t.objectStore(TABLE));
      t.oncomplete = () => ok(r.result); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error);
    });
  } finally { b.close(); }
}
/** La fiche du visage pose, ou null (rien, ou la base a ete videe par le navigateur : le numero est alors oublie). */
export async function lireVisage(): Promise<Fiche | null> {
  const v = visageActif(); if (!v) return null;
  if (secours?.version === v) return secours;
  let f: any;
  try { f = await sur('readonly', (s) => s.get('visage')); } catch { return null; }   // (base illisible cette fois : on ne jette rien)
  if (f && f.version === v && f.photo && f.pts?.length === 468 * 3) return { version: v, photo: new Blob([f.photo], { type: 'image/jpeg' }), pts: new Float32Array(f.pts) };
  if (visageActif() === v) oublier();
  return null;
}
function oublier() { version = 0; secours = null; try { localStorage.removeItem(CLE); } catch { /* stockage ferme */ } }
/** Garder la photo. false : l'appareil refuse de la ranger, elle tient jusqu'a la fermeture du jeu (et on le dit). */
export async function garderVisage(photo: Blob, pts: Float32Array): Promise<boolean> {
  const v = Math.max(Date.now(), visageActif() + 1);
  secours = { version: v, photo, pts }; version = v;
  try {
    // (des octets, pas un Blob : d'anciens Safari ne savent pas relire un Blob range dans la base)
    const o = await photo.arrayBuffer();
    await sur('readwrite', (s) => s.put({ version: v, photo: o, pts }, 'visage'));
    localStorage.setItem(CLE, String(v)); localStorage.removeItem(RESTE); secours = null; reste = false;
    return true;
  } catch { return false; }
}
// (la photo n'a pas pu etre effacee : le visage est retire du coureur, et l'ecran garde son bouton pour recommencer)
let reste: boolean | undefined;
export function resteAEffacer(): boolean {
  if (reste === undefined) { try { reste = localStorage.getItem(RESTE) === '1'; } catch { reste = false; } }
  return reste;
}
/** Effacer la photo de l'appareil, pour de bon. */
export async function retirerVisage(): Promise<boolean> {
  oublier();
  try { await sur('readwrite', (s) => s.clear()); reste = false; } catch { reste = true; }
  try { if (reste) localStorage.setItem(RESTE, '1'); else localStorage.removeItem(RESTE); } catch { /* stockage ferme */ }
  return !reste;
}

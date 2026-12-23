// LE VISAGE DU JOUEUR (22/12/2026, l'auteur : « ils prennent la photo, ils mettent sur la tete de l'asset, et leur visage
// remplace le visage de l'asset pour que l'asset leur ressemble un peu plus »).
//
// LA PHOTO NE QUITTE JAMAIS L'APPAREIL. Elle est dans une base locale (IndexedDB) que rien n'envoie ; ce que le jeu fait
// circuler (`look.visage`) n'est qu'un numero de version. La cle ci-dessous n'est pas dans CLES_PROFIL
// (game/profil-fusion.js) : la sauvegarde du profil ne la prend pas, et un autre telephone ne la recoit pas. Les autres
// joueurs voient donc le corps d'origine.
import { visageOuvert } from '../interrupteurs';

const CLE = 'benbezi_visage_appareil', RESTE = 'benbezi_visage_reste', BASE = 'benbezi-visage', TABLE = 'photo';
/** La photo gardee : recadree sur le visage, avec ses 468 reperes (x, y, z en pixels de cette image). */
export type Fiche = { version: number; photo: Blob; pts: Float32Array };

let version: number | undefined, secours: Fiche | null = null;   // (secours : navigation privee, sans base — le temps de la visite)
/** Le numero du visage pose, 0 s'il n'y en a pas ou si MON VISAGE est coupe (la photo, elle, reste sur l'appareil). */
export function visageActif(): number {
  if (!visageOuvert()) return 0;
  return (version ??= Number(lire(CLE)) || 0);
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
const lire = (c: string) => { try { return localStorage.getItem(c); } catch { return null; } };
const noter = (c: string, v: string | null) => { try { if (v === null) localStorage.removeItem(c); else localStorage.setItem(c, v); } catch { /* stockage ferme */ } };
/** La fiche du visage pose. null : il n'y en a pas (ou le navigateur a vide la base, et le numero est oublie). Une base
 *  illisible cette fois-ci rejette : on ne jette rien, l'appelant redemandera. */
export async function lireVisage(): Promise<Fiche | null> {
  const v = visageActif(); if (!v) return null;
  if (secours?.version === v) return secours;
  const f: any = await sur('readonly', (s) => s.get('visage'));
  if (f?.version && f.photo && f.pts?.length === 468 * 3) {
    if (f.version !== v && version === v) { version = f.version; noter(CLE, String(f.version)); }   // (une photo plus recente, prise dans un autre onglet)
    return { version: f.version, photo: new Blob([f.photo], { type: 'image/jpeg' }), pts: new Float32Array(f.pts) };
  }
  if (visageActif() === v) oublier();
  return null;
}
function oublier() { version = 0; secours = null; noter(CLE, null); }
/** Garder la photo. false : l'appareil refuse de la ranger, elle tient jusqu'a la fermeture du jeu (et on le dit). */
export async function garderVisage(photo: Blob, pts: Float32Array): Promise<boolean> {
  const v = Math.max(Date.now(), visageActif() + 1), avant = resteAEffacer();
  secours = { version: v, photo, pts }; version = v;
  let rangee = false;
  try {
    // (des octets, pas un Blob : d'anciens Safari ne savent pas relire un Blob range dans la base)
    const o = await photo.arrayBuffer();
    localStorage.setItem(RESTE, '1');   // (le jeu ferme entre les deux lignes suivantes : l'ecran saura qu'une photo est la)
    await sur('readwrite', (s) => s.put({ version: v, photo: o, pts }, 'visage')); rangee = true;
    localStorage.setItem(CLE, String(v)); localStorage.removeItem(RESTE); secours = null; reste = false;
    return true;
  } catch { reste = rangee || avant; noter(RESTE, reste ? '1' : null); return false; }
}
// (une photo est dans la base sans visage pose : pas pu etre effacee, ou rangee a moitie. L'ecran garde son bouton)
let reste: boolean | undefined;
export function resteAEffacer(): boolean { return (reste ??= lire(RESTE) === '1'); }
/** Une photo est sur l'appareil, que MON VISAGE soit ouvert ou coupe : le joueur doit toujours pouvoir l'effacer. */
export const photoSurLAppareil = (): boolean => !!version || !!lire(CLE) || resteAEffacer();
/** Effacer la photo de l'appareil, pour de bon. false : elle y est encore. */
export async function retirerVisage(): Promise<boolean> {
  const rangee = resteAEffacer() || !!lire(CLE);   // (jamais rangee, en navigation privee : rien a effacer)
  if (rangee) noter(RESTE, '1');
  oublier();
  try { await sur('readwrite', (s) => s.clear()); reste = false; } catch { reste = rangee; }
  noter(RESTE, reste ? '1' : null);
  return !reste;
}

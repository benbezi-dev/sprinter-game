/**
 * L'achat « Sans pubs » (non consommable, 2,99 € fixe dans les stores) :
 * la 2e chance de carriere se prend sans regarder de video, a vie.
 *
 * Pas de serveur de validation : ce sont Google Play et l'App Store qui
 * disent ce que le joueur possede. On garde leur reponse en memoire pour que
 * l'avantage marche aussi hors ligne, et on la relit a chaque lancement — un
 * achat rembourse disparait alors de la liste et l'avantage avec.
 * shortcut: sans validation serveur des recus, un appareil trafique peut se l'offrir ; a 2,99 € on l'accepte, ajouter une verification cote worker si les fraudes se voient.
 *
 * Le site n'a pas de boutique : tout ici ne fait rien hors de l'appli.
 */
import { EST_NATIF, EST_TEST } from './canal';
import { noterRevenu } from './revenus';

export const ID_SANS_PUBS = 'sans_pubs';
/** Evenement leve quand l'etat de l'achat change (acheté, restauré, retiré). */
export const SANS_PUBS_CHANGE = 'sprinter:sans-pubs';
const CLE = 'sprinter_sans_pubs';

export function sansPubs(): boolean {
  try { return localStorage.getItem(CLE) === '1'; } catch { return false; }
}
function poser(on: boolean) {
  if (on === sansPubs()) return;
  try { localStorage.setItem(CLE, on ? '1' : '0'); } catch { /* sans memoire : l'avantage revient au prochain lancement */ }
  window.dispatchEvent(new Event(SANS_PUBS_CHANGE));
}

// LA BOUTIQUE D'ESSAI : un faux store qui vend tout a 0,99 € sans paiement et range l'achat dans ce navigateur —
// pour voir et essayer les achats hors de l'appli. Sur le site du canal de test (porte a code, /test/ et /test3d/),
// et sur le serveur de dev avec ?boutique=essai. Jamais dans l'appli ni sur le site public.
export const ESSAI = !EST_NATIF && (EST_TEST || (!!(import.meta as any).env?.DEV && (() => { try { return new URLSearchParams(location.search).get('boutique') === 'essai'; } catch { return false; } })()));

export const boutiquePossible = () => EST_NATIF || ESSAI;

const greffon = () => import('@capgo/native-purchases');

/** Relit chez le store ce que le joueur possede. Garde la memoire si le store ne repond pas. */
export async function verifierAchats(): Promise<void> {
  if (!EST_NATIF) return;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await greffon();
    const { purchases } = await NativePurchases.getPurchases({
      productType: PURCHASE_TYPE.INAPP,
      // iOS : seulement les droits en cours du compte Apple connecte (pas les remboursés, pas un autre compte)
      onlyCurrentEntitlements: true,
    });
    // Android : "1" = payé ; "0" = paiement en attente, pas encore valable. iOS : pas d'état, la présence suffit.
    const payes = purchases.filter(p => p.purchaseState === undefined || p.purchaseState === '1').map(p => p.productIdentifier);
    poser(payes.includes(ID_SANS_PUBS));
    poserDanses(payes.filter(id => DANSES_A_VENDRE.some(d => d.id === id)));
  } catch { /* store injoignable : on garde ce qu'on savait */ }
}

/** Le prix affiché par le store, dans la monnaie du joueur (null si inconnu). */
export async function prixSansPubs(): Promise<string | null> {
  if (!EST_NATIF) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await greffon();
    const { product } = await NativePurchases.getProduct({ productIdentifier: ID_SANS_PUBS, productType: PURCHASE_TYPE.INAPP });
    return product.priceString || null;
  } catch { return null; }
}

/** Lance l'achat. Rend vrai si, au retour, le joueur possède bien l'offre. */
export async function acheterSansPubs(): Promise<boolean> {
  if (!EST_NATIF) return false;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await greffon();
    noterRevenu('achat_lance', 'parametres', ID_SANS_PUBS);
    await NativePurchases.purchaseProduct({
      productIdentifier: ID_SANS_PUBS, productType: PURCHASE_TYPE.INAPP,
      // acquitté tout de suite : sinon Google rembourse l'achat au bout de 3 jours
      autoAcknowledgePurchases: true,
    });
  } catch { /* annulé ou refusé : on relit quand même, un achat peut avoir abouti */ }
  const avant = sansPubs();
  await verifierAchats();
  const ok = sansPubs();
  // un joueur qui le possédait déjà ne compte pas comme un nouvel achat
  noterRevenu(ok && !avant ? 'achat_ok' : ok ? 'restauration' : 'achat_rate', 'parametres', ID_SANS_PUBS);
  return ok;
}

/** « Restaurer mes achats » (exigé par Apple) : nouveau téléphone, réinstallation. */
export async function restaurerAchats(): Promise<boolean> {
  if (!EST_NATIF) return false;
  try {
    const { NativePurchases } = await greffon();
    await NativePurchases.restorePurchases();
  } catch { /* on relit quand même */ }
  await verifierAchats();
  if (sansPubs()) noterRevenu('restauration', 'parametres', ID_SANS_PUBS);
  return sansPubs() || dansesAcquises().length > 0;
}

// ─── LES DANSES DE VICTOIRE (l'auteur, 3/12/2026 : « à débloquer, par achat du joueur », 0,99 € la danse) ───
// Une danse = un produit non consommable du store, au meme identifiant dans la Play Console et App Store Connect.
// `clip` : le nom du clip dans public/modeles/danses/meshy-danses.glb (course-3d/danse-victoire.ts).
export const DANSES_A_VENDRE = [
  { id: 'danse_toumouler', clip: 'Toumouler', nom: 'Toumouler' },
  { id: 'danse_aie', clip: 'Aie', nom: 'AI' },
  { id: 'danse_barbie', clip: 'Barbie', nom: 'Toumouler V2' },
  // deuxieme serie (11/12/2026, videos envoyees par l'auteur, Meshy « Video vers motion »)
  { id: 'danse_hit_ts', clip: 'Hit_ts', nom: 'Hit ts' },
  { id: 'danse_cant_sleep', clip: 'Cant_sleep', nom: 'Cant sleep' },
] as const;
export type DanseAVendre = typeof DANSES_A_VENDRE[number];
/** Evenement leve quand les danses possedees ou la danse choisie changent. */
export const DANSES_CHANGE = 'sprinter:danses';
const CLE_DANSES = 'sprinter_danses';
const CLE_CHOIX = 'sprinter.danseVictoire';

/** Les identifiants des danses possedees (la memoire de la derniere reponse du store). */
export function dansesAcquises(): string[] {
  try { return JSON.parse(localStorage.getItem(CLE_DANSES) || '[]').filter((x: unknown) => typeof x === 'string'); } catch { return []; }
}
function poserDanses(ids: string[]) {
  const avant = dansesAcquises().sort().join(','), apres = [...new Set(ids)].sort();
  if (avant === apres.join(',')) return;
  try { localStorage.setItem(CLE_DANSES, JSON.stringify(apres)); } catch { /* sans memoire : relue au prochain lancement */ }
  window.dispatchEvent(new Event(DANSES_CHANGE));
}

/** La danse que le vainqueur joue : celle choisie si elle est possedee, sinon la premiere possedee ; null = le bras leve. */
export function danseDeVictoireChoisie(): DanseAVendre | null {
  const a = dansesAcquises();
  let choix = '';
  try { choix = localStorage.getItem(CLE_CHOIX) || ''; } catch { /* rien */ }
  if (choix === 'aucune') return null;
  const possedees = DANSES_A_VENDRE.filter(d => a.includes(d.id));
  return possedees.find(d => d.id === choix || d.clip === choix) || possedees[0] || null;
}
/** Choisit la danse de victoire ('aucune' : le bras leve). */
export function choisirDanse(id: string) {
  try { localStorage.setItem(CLE_CHOIX, id); } catch { /* rien */ }
  window.dispatchEvent(new Event(DANSES_CHANGE));
}

/** Le prix d'une danse affiche par le store (null si le produit n'existe pas encore ou si le store ne repond pas). */
export async function prixDanse(id: string): Promise<string | null> {
  if (ESSAI) return '0,99 €';
  if (!EST_NATIF) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await greffon();
    const { product } = await NativePurchases.getProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP });
    return product.priceString || null;
  } catch { return null; }
}

/** Achete une danse ; rend vrai si, au retour, le joueur la possede. Achetee, elle devient la danse choisie. */
export async function acheterDanse(id: string): Promise<boolean> {
  const avant = dansesAcquises().includes(id);
  if (ESSAI) { poserDanses([...dansesAcquises(), id]); choisirDanse(id); return true; }
  if (!EST_NATIF) return false;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await greffon();
    noterRevenu('achat_lance', 'parametres', id);
    await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP, autoAcknowledgePurchases: true });
  } catch { /* annulé ou refusé : on relit quand même */ }
  await verifierAchats();
  const ok = dansesAcquises().includes(id);
  noterRevenu(ok && !avant ? 'achat_ok' : ok ? 'restauration' : 'achat_rate', 'parametres', id);
  if (ok) choisirDanse(id);
  return ok;
}

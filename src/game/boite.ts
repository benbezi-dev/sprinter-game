// La liaison permanente : ce que le jeu apprend sans avoir a demander.
//
// Tout arrivait par sondage — un defi recu au bout de vingt secondes, un
// resultat de duel au bout de dix, et seulement sur un ecran calme. Entre deux
// personnes qui jouent l'une en face de l'autre, ces secondes-la se voient :
// on se defie, il ne se passe rien pendant une demi-minute, et l'echange
// s'eteint avant d'avoir commence.
//
// Une WebSocket ouverte vers sa propre boite change cela sans rien changer
// d'autre : LE SIGNAL NE PORTE PAS LE COURRIER. Il dit qu'il y a quelque chose
// — un defi, un duel tranche, un mot — et le jeu va le chercher par les routes
// qu'il utilisait deja. Aucune regle n'est recopiee ici, et le sondage reste
// derriere : si la liaison tombe, on retombe simplement sur le rythme d'avant.

import { getDeviceId } from './leaderboard';
import { avecAcces, codeAcces, EST_TEST } from './canal';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';
const WS_BASE = API_BASE.replace(/^http/, 'ws');

/** Ce que la boite annonce. Le genre suffit : le jeu sait ou aller ensuite. */
// 'direct' : quelqu'un invite a courir en direct, maintenant. Perissable —
// voir InvitationDirecte.tsx, qui la lit autrement qu'un defi differe.
// 'direct_saut' : la meme, pour un concours en direct de Jumper.
// 'relais' : on veut de toi dans une equipe. Le contraire du direct — elle
// attend, et se releve sur l'ecran des equipes.
// 'annonce_dispo' : la boite dit qu'un message a tous les joueurs vient de
// partir. 'annonce' : on a touche sa notification. Voir AnnoncePopup.tsx.
// 'relais_defi' : une equipe defie la tienne, ou l'un de tes coequipiers a
// lance un defi. Voir DefiRelaisPopup.tsx.
// 'marques_tchat' / 'marques_invit' : un message prive ou une designation dans
// le tchat du duel des marques, une invitation au duel. Voir DuelMarques.tsx.
export type Courrier = 'defi' | 'duel' | 'mot' | 'reponse' | 'ouverte' | 'direct' | 'relais' | 'relais_defi'
                     | 'objectif' | 'annonce' | 'annonce_dispo' | 'marques_tchat' | 'marques_invit'
                     | 'noel_etoile' | 'noel_neige' | 'treve_clan' | 'treve_tous' | 'defi_saut'
                     | 'direct_saut';

const ecouteurs = new Set<(quoi: Courrier) => void>();
let ws: WebSocket | null = null;
let battement: any = null;
let reprise: any = null;
/** Combien d'echecs d'affilee : sert a espacer les tentatives. */
let echecs = 0;
let voulue = false;

/** Vingt-cinq secondes : sous la minute que la plupart des relais tolerent. */
const BATTEMENT_MS = 25000;

function prevenir(quoi: Courrier) {
  for (const f of [...ecouteurs]) {
    try { f(quoi); } catch { /* un ecouteur casse n'empeche pas les autres */ }
  }
}

function fermer() {
  clearInterval(battement); battement = null;
  const s = ws; ws = null;
  try { s?.close(); } catch { /* deja fermee */ }
}

/**
 * Retente, de plus en plus espace.
 *
 * Un serveur qui refuse ne doit pas etre harcele : une seconde, deux, quatre,
 * jusqu'a trente. C'est aussi ce qui protege la batterie d'un telephone dont
 * le reseau est simplement coupe.
 */
function replanifier() {
  if (!voulue || reprise) return;
  const delai = Math.min(30000, 1000 * Math.pow(2, Math.min(echecs, 5)));
  reprise = setTimeout(() => { reprise = null; brancher(); }, delai);
}

function brancher() {
  if (!voulue || ws) return;
  // Sur le canal de test, sans code d'acces, la boite n'existe pas : on
  // n'ouvre rien plutot que d'aller frapper a la porte de la production.
  if (EST_TEST && !codeAcces()) return;

  const appareil = getDeviceId();
  if (!appareil) return;

  let s: WebSocket;
  try {
    s = new WebSocket(avecAcces(`${WS_BASE}/boite/${encodeURIComponent(appareil)}`));
  } catch {
    echecs++; replanifier(); return;
  }
  ws = s;

  s.onopen = () => {
    echecs = 0;
    clearInterval(battement);
    // Le battement sert a garder la liaison en vie a travers les relais qui
    // coupent ce qui se tait. Le serveur y repond sans meme se reveiller.
    battement = setInterval(() => {
      try { s.send('{"t":"ping"}'); } catch { /* la fermeture suivra */ }
    }, BATTEMENT_MS);
  };

  s.onmessage = ev => {
    let m: any;
    try { m = JSON.parse(String(ev.data)); } catch { return; }
    if (!m || !m.t || m.t === 'pong') return;
    prevenir(m.t as Courrier);
  };

  s.onerror = () => { /* le close suit toujours : tout se fait la */ };

  s.onclose = () => {
    if (ws === s) ws = null;
    clearInterval(battement); battement = null;
    echecs++;
    replanifier();
  };
}

/**
 * Ouvre la liaison, et la garde ouverte.
 *
 * Le retour au premier plan rebranche tout de suite plutot que d'attendre le
 * prochain palier : c'est le moment exact ou une nouvelle attend, et c'est
 * aussi celui ou le systeme vient de couper la socket en veille.
 */
export function ouvrirBoite() {
  if (voulue) return;
  voulue = true;
  brancher();
  const reveiller = () => {
    if (document.visibilityState === 'hidden') return;
    echecs = 0;
    if (reprise) { clearTimeout(reprise); reprise = null; }
    brancher();
  };
  document.addEventListener('visibilitychange', reveiller);
  window.addEventListener('focus', reveiller);
  window.addEventListener('online', reveiller);
}

/** Referme tout. Sert aux essais ; le jeu, lui, garde sa boite ouverte. */
export function fermerBoite() {
  voulue = false;
  if (reprise) { clearTimeout(reprise); reprise = null; }
  fermer();
}

/**
 * Faire sonner la boite depuis ailleurs que la WebSocket.
 *
 * Une notification touchee sur l'ecran verrouille est la meme nouvelle que
 * celle qui serait passee par la socket si le jeu avait ete ouvert — et elle
 * doit rentrer par la meme porte, sinon chaque ecran aurait deux chemins a
 * gerer au lieu d'un. C'est `push.ts` qui appelle, et lui seul.
 */
export function signalerCourrier(quoi: Courrier, appui = true) {
  touchee = { quoi, quand: Date.now(), appui };
  prevenir(quoi);
}

/**
 * La derniere notification touchee, pour l'ecran qui se monte APRES elle.
 *
 * Au demarrage a froid, le genre arrive avant que l'ecran concerne soit
 * charge (la banniere du duel des marques est paresseuse) : il sonnerait
 * dans le vide. L'ecran la reprend ici, une seule fois, si elle a moins de
 * deux minutes et qu'elle est de son genre.
 */
let touchee: { quoi: Courrier; quand: number; appui: boolean } | null = null;
export function reprendreTouchee(genres: Courrier[]): Courrier | null {
  if (!touchee || Date.now() - touchee.quand > 120_000 || !genres.includes(touchee.quoi)) return null;
  const q = touchee.quoi;
  touchee = null;
  return q;
}

/**
 * Comme `reprendreTouchee`, mais seulement pour une notification que le joueur
 * a vraiment TOUCHEE — pas pour celle qui arrive pendant qu'il joue. Sert a
 * l'ecran qui change de monde (le fantome de Jumper recu, voir TitleScreen) :
 * on n'arrache personne a son ecran sans qu'il l'ait demande.
 */
export function reprendreAppui(genres: Courrier[]): Courrier | null {
  if (!touchee || !touchee.appui) return null;
  return reprendreTouchee(genres);
}

/** S'abonner au courrier. Rend de quoi se desabonner. */
export function surCourrier(f: (quoi: Courrier) => void): () => void {
  ecouteurs.add(f);
  return () => { ecouteurs.delete(f); };
}

/** La liaison tient-elle ? Sert a l'affichage, jamais a une decision. */
export function boiteOuverte(): boolean {
  return !!ws && ws.readyState === WebSocket.OPEN;
}

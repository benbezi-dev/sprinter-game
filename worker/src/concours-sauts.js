// Le serveur tient la feuille des essais. Un saut nul vaut zéro, un essai
// absent reste vide jusqu'à l'expiration de la fenêtre commune.
import { maxCm } from './sauts.js';

/* LE MINI-CHAMPIONNAT ET SES CORRECTIFS (19/12/2026) : qualifications puis
   finale, troisieme essai en retard sans forfait, marque ramenee au record.
   D'abord sur le canal de test (salle-sauts.js passe le canal) : le public
   garde l'ancienne regle tant que ceci vaut false. Une salle deja ouverte
   garde la regle sous laquelle elle a ete creee (`s.mini`). */
export const MINI_CHAMPIONNAT_PUBLIC = true;   // (ouvert au public le 21/12/2026, l'auteur : « fusionne »)

export function concours(code, epreuve, places, tournoi, maintenant, test = false) {
  if (!['longueur', 'triple'].includes(epreuve) || !Number.isInteger(places) || places < 2 || places > 16) return null;
  return { code, epreuve, places, tournoi: places >= 3 && tournoi, phase: 'salon', mini: MINI_CHAMPIONNAT_PUBLIC || !!test,
    joueurs: [], manche: 0, essai: 0, depart: 0, limite: maintenant + 20 * 60_000,
    barrage: [], qualifies: 0, precedente: [], prochainId: 1 };
}

export function entrer(s, nom) {
  const connu = s.joueurs.find(j => j.nom.toLowerCase() === nom.toLowerCase());
  if (connu) {
    connu.absent = null;
    return connu;
  }
  if (s.phase !== 'salon' || s.joueurs.length >= s.places) return null;
  const j = { id: String(s.prochainId++), nom, pret: false, absent: null, forfait: false,
    marques: [], tirs: [], place: null, sorti: null };
  s.joueurs.push(j);
  return j;
}

const enLice = s => s.joueurs.filter(j => j.place === null && !j.forfait);
const attendus = s => enLice(s).filter(j => !s.barrage.length || s.barrage.includes(j.id));
const notes = j => [...j.marques].sort((a, b) => b - a);
export function comparer(a, b) {
  const x = notes(a), y = notes(b);
  // Les trois meilleures marques dans l'ordre, puis les sauts de barrage.
  for (let i = 0; i < 3; i++) {
    const d = (y[i] || 0) - (x[i] || 0);
    if (d) return d;
  }
  for (let i = 0; i < a.tirs.length; i++) {
    const d = (b.tirs[i] || 0) - a.tirs[i];
    if (d) return d;
  }
  return 0;
}

function ouvrirEssai(s, maintenant, pause) {
  s.essai++;
  s.depart = maintenant + pause;
  // 60 s pour partir, plus la course, la réception et l'annonce du juge.
  s.limite = s.depart + 90_000;
}

function manche(s, maintenant) {
  s.phase = 'jeu';
  s.manche++;
  s.essai = 0;
  s.barrage = [];
  const n = enLice(s).length;
  // LE MINI-CHAMPIONNAT (l'auteur, 19/12/2026 : « 16 personnes qui descendent
  // à 8 »). Deux manches : les qualifications, où la moitié passe (huit au
  // plus : 16 → 8), puis la finale, qui classe tout le monde. Avant, un seul
  // sauteur sortait par manche : 16 joueurs, c'était neuf manches de trois
  // essais. En finale, `qualifies` vaut 1 : seuls des ex aequo à la première
  // place rejouent, pour le titre.
  s.qualifies = !s.mini ? (s.tournoi && n === 16 && s.manche === 1 ? 8 : n - 1)
    : !s.tournoi ? n - 1 : s.manche === 1 ? Math.min(8, Math.ceil(n / 2)) : 1;
  for (const j of enLice(s)) {
    j.marques = [];
    j.tirs = [];
  }
  ouvrirEssai(s, maintenant, s.manche === 1 ? 4000 : 9000);
}

function terminer(s, maintenant) {
  const ordre = enLice(s).sort(comparer);
  for (const j of ordre) j.place = 1 + ordre.filter(k => comparer(k, j) < 0).length;
  s.phase = 'fin';
  s.limite = maintenant + 10 * 60_000;
}

function avancer(s, maintenant) {
  const ordre = enLice(s).sort(comparer);
  if (ordre.length <= 1) return terminer(s, maintenant);
  if (attendus(s).some(j => j.valide !== s.essai)) return;
  if (s.essai < 3) return ouvrirEssai(s, maintenant, 3000);
  if (!s.tournoi) return terminer(s, maintenant);

  // Un forfait consomme une place éliminatoire. À la coupure, seuls les
  // ex aequo parfaits rejouent, sans déloger les sauteurs déjà qualifiés.
  const k = s.qualifies;
  if (ordre.length > k && comparer(ordre[k - 1], ordre[k]) === 0) {
    s.barrage = ordre.filter(j => comparer(j, ordre[k]) === 0).map(j => j.id);
    return ouvrirEssai(s, maintenant, 5000);
  }
  // La finale est jouée : tout le monde est classé sur ses marques.
  if (s.mini && s.manche >= 2) return terminer(s, maintenant);
  s.precedente = ordre.map(j => ({ id: j.id, cm: Math.max(0, ...j.marques) }));
  for (const j of ordre.slice(k)) {
    j.place = 1 + ordre.filter(x => comparer(x, j) < 0).length;
    j.sorti = s.manche;
  }
  if (enLice(s).length < 2) return terminer(s, maintenant);
  for (const j of enLice(s)) j.valide = 0;
  manche(s, maintenant);
}

export function quitter(s, j, maintenant) {
  if (s.phase === 'salon') {
    s.joueurs = s.joueurs.filter(x => x !== j);
    return;
  }
  if (s.phase !== 'jeu' || j.place !== null) return;
  j.place = enLice(s).length;
  j.forfait = true;
  j.sorti = s.manche;
  avancer(s, maintenant);
}

export function jouer(s, j, m, maintenant) {
  if (!j || j.absent || j.place !== null) return false;
  if (s.phase === 'salon') {
    if (m.t === 'pret') j.pret = !!m.pret;
    else if (m.t === 'partir' && j === s.joueurs[0] && s.joueurs.length >= 2 &&
      s.joueurs.every(x => !x.absent && x.pret)) {
      s.places = s.joueurs.length;
      s.tournoi = s.tournoi && s.places >= 3;
    } else return false;
    if (s.joueurs.length === s.places && s.joueurs.every(x => !x.absent && x.pret)) manche(s, maintenant);
    return true;
  }
  if (s.phase !== 'jeu' || m.t !== 'essai' || m.manche !== s.manche || m.essai !== s.essai ||
      maintenant < s.depart || maintenant >= s.limite || j.valide === s.essai ||
      !attendus(s).includes(j) || !Number.isInteger(m.cm) || m.cm < 0 ||
      (!s.mini && m.cm > maxCm(s.epreuve))) return false;
  // Au-delà du record du monde, la marque est ramenée au record au lieu d'être
  // refusée : refusée, le téléphone la renvoyait jusqu'à la fin du temps, et
  // l'essai finissait à zéro (une appli d'avant la règle saute plus loin).
  (s.essai <= 3 ? j.marques : j.tirs).push(Math.min(m.cm, maxCm(s.epreuve)));
  j.valide = s.essai;
  avancer(s, maintenant);
  return true;
}

export function echeance(s, maintenant) {
  for (const j of s.joueurs.slice()) {
    if (j.absent && j.absent <= maintenant) {
      j.absent = null;
      quitter(s, j, maintenant);
    }
  }
  if (maintenant < s.limite) return;
  if (s.phase !== 'jeu') { s.phase = 'ferme'; return; }
  const retard = attendus(s).filter(j => j.valide !== s.essai);
  for (const j of retard) {
    (s.essai <= 3 ? j.marques : j.tirs).push(0);
    j.valide = s.essai;
  }
  // Aucun téléphone ne peut immobiliser le tournoi en laissant le chrono filer.
  // Pas avant le barrage : un troisième essai arrivé en retard vaut zéro, et le
  // sauteur garde ses deux premières marques au lieu d'être classé dernier.
  if (s.mini ? s.essai > 3 : s.essai >= 3) {
    for (const j of retard) {
      j.place = enLice(s).length;
      j.forfait = true;
      j.sorti = s.manche;
    }
  }
  avancer(s, maintenant);
}

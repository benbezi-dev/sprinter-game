import {
  type Athlete,
  action,
  actionPossible,
  faireUneAction,
  soldeCarriere,
  debiterBenbedollars,
  chezLeKine,
  prixDuKine,
  footingAuParc,
  avancer,
  prendreUnBoulot,
  BOULOTS,
  BOULOTS_PAR_SEMAINE,
  boulotFait,
} from './regles';
import { soinPossible, soigner, type Soin } from './sante';
import { sortieEnsemble } from './quartier';
import { sortie } from './sorties';

export const DUREE_BOULOT: Record<string, number> = { babysitting: 180, livraison: 120, marche: 240 };
const SOINS: Record<Soin, number> = { medecin: 40, osteo: 50, irm: 180, radio: 180 };
const estSoin = (id: string): id is Soin => Object.hasOwn(SOINS, id);
const excursion = (id: string) => (id.startsWith('sortie:') ? sortie(id.slice(7)) : undefined);
const emploi = (id: string) => BOULOTS.find((b) => 'boulot:' + b.id === id);

// La sauvegarde ne stocke que l'identifiant et l'échéance. Tous les effets sont différés.
export function secondesActivite(id: string) {
  const d = action(id)?.duree;
  if (d === 'nuit') return 120;
  if (d === 'cours') return 90;
  const minutes = d ?? (estSoin(id) ? SOINS[id] : (excursion(id)?.minutes ?? DUREE_BOULOT[emploi(id)?.id ?? ''] ?? 45));
  return Math.max(5, Math.ceil(minutes / 2));
}
function disponible(a: Athlete, id: string) {
  if (estSoin(id)) return !soinPossible(a, id);
  if (id === 'kine') return !a.kine && a.argent >= prixDuKine(a);
  if (id === 'footing' || id === 'natation') return !a.footing && !a.blessure;
  const b = emploi(id);
  if (b)
    return (
      !boulotFait(a, b.id) && (a.boulots?.length ?? 0) < BOULOTS_PAR_SEMAINE && !(b.prend && a.faites.includes(b.prend))
    );
  const s = excursion(id);
  return s ? s.famille !== 'balade' : !actionPossible(a, id);
}
export function commencerActivite(a: Athlete, id: string, maintenant = Date.now()) {
  if (a.activite || !disponible(a, id)) return false;
  a.activite = { id, fin: maintenant + secondesActivite(id) * 1000 };
  return true;
}
function appliquer(a: Athlete, id: string) {
  if (estSoin(id)) {
    const r = soigner(a, id);
    if ('refus' in r) return false;
    a.avisSoin = r.texte;
  } else if (id === 'kine') {
    if (chezLeKine(a)) return false;
    avancer(a, 45, { plaisir: 4 });
    a.avisSoin = ['« On relâche tout ça. Étire-toi ce soir. »', '“Let’s loosen all that. Stretch tonight.”'];
  } else if (id === 'footing' || id === 'natation') {
    if (!footingAuParc(a)) return false;
    avancer(a, 45, { hygiene: -25, energie: -4, plaisir: 8 });
  } else {
    const s = excursion(id),
      b = emploi(id);
    if (s) {
      sortieEnsemble(a, s.nom);
      avancer(a, s.minutes, s.famille === 'culture' ? { plaisir: 18, social: 6 } : { plaisir: 10, social: 5 });
    } else if (b) {
      if (!prendreUnBoulot(a, b.id)) return false;
      avancer(a, DUREE_BOULOT[b.id], { energie: -8 });
    } else return !faireUneAction(a, id);
  }
  return true;
}
export function finirActivite(a: Athlete, accelerer = false, maintenant = Date.now()) {
  const t = a.activite;
  if (!t) return false;
  const payant = maintenant < t.fin;
  if (payant && (!accelerer || soldeCarriere(a) < 1)) return false;
  delete a.activite;
  if (!disponible(a, t.id) || !appliquer(a, t.id)) return false;
  if (payant) debiterBenbedollars(a, 1);
  return true;
}

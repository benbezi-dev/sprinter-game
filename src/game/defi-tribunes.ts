import { FORMAT } from '../../worker/src/championnats-config.js';
import type { Edition } from './championnats';
import type { CourseDuProgramme } from './regarder';
import type { Defi } from './defi-demie';

export type ReperePublic = { seuil: number | null; grillePubliee: boolean };
const chrono = (n: number | null): n is number => n !== null && Number.isInteger(n) && n > 0;

// Le dernier qualifié au temps est un repère, pas une place promise.
// Le classement direct reste celui de chaque série. Pour les autres, un
// seul temps par athlète, repêchage compris, et seulement ceux retenus.
function repere(e: Edition, phase: string): ReperePublic {
  const format = FORMAT.phases.find(p => p.cle === phase)!;
  const suivants = phase === 'series' ? ['demies', 'finale'] : ['finale'];
  const grillePubliee = phase !== 'finale' && suivants.includes(e.phase);
  if (!grillePubliee) return { seuil: null, grillePubliee };
  const qualifies = new Set(e.partants.filter(p => suivants.includes(p.phase)).map(p => p.name_key));
  const temps = e.resultats.filter(x => x.phase === phase && chrono(x.ms));
  for (let i = 1; i <= format.courses; i++) {
    const ordre = temps.filter(x => x.course === i).sort((a,b) => a.ms! - b.ms!);
    for (const r of ordre.slice(0, format.directsParCourse)) qualifies.delete(r.name_key);
  }
  const meilleurs = new Map<string, number>();
  for (const r of temps) {
    if (qualifies.has(r.name_key)) meilleurs.set(r.name_key, Math.min(r.ms!, meilleurs.get(r.name_key) ?? Infinity));
  }
  return { seuil: meilleurs.size ? Math.max(...meilleurs.values()) : null, grillePubliee };
}

export function entrainementDepart(e: Edition): Defi | null {
  if (e.id !== '8FSNUVQP' || e.epreuve !== '60' || e.lieu !== 'salle' || !['ouverte','terminee'].includes(e.etat)) return null;
  return {
    edition: e.id, genre: 'depart', course: { phase: 'depart', numero: 1 },
    epreuve: e.epreuve, lieu: e.lieu, titre: 'Starter', attendue: '', departAttendue: null,
    coureurs: [], directs: 0, tribunes: { seuil: null, grillePubliee: false },
  };
}

export function defisPublics(e: Edition, programme: CourseDuProgramme[]): Defi[] {
  if (e.id !== '8FSNUVQP' || e.epreuve !== '60' || !['ouverte','terminee'].includes(e.etat)) return [];
  const defis: Defi[] = [];
  for (const c of programme) {
    const format = FORMAT.phases.find(p => p.cle === c.phase);
    // Les repêchages ne qualifient pas les deux premiers. Leur chrono
    // entre dans le repère des séries sans donner un faux verdict direct.
    if (!format || c.numero > format.courses || !c.courue || !c.arrivee.some(r => chrono(r.ms))) continue;
    defis.push({
      edition: e.id, genre: c.phase === 'finale' ? 'finale' : c.phase === 'series' ? 'serie' : 'demie',
      course: { phase: c.phase, numero: c.numero }, epreuve: e.epreuve, lieu: e.lieu ?? null,
      titre: c.nom, attendue: '', departAttendue: null, directs: format.directsParCourse,
      tribunes: repere(e, c.phase),
      coureurs: c.arrivee.filter(r => chrono(r.ms)).map(r => ({
        cle: r.cle, nom: r.nom, pays: c.couloirs.find(p => p.cle === r.cle)?.pays ?? null,
        ms: r.ms, couloir: r.couloir ?? 0,
      })),
    });
  }
  return defis;
}

export function verdictPublic(d: Defi, ms: number, en: boolean): string {
  const fr = !en;
  const temps = d.coureurs.map(c => c.ms).filter(chrono);
  const devant = temps.filter(t => t < ms).length;
  const egaux = temps.filter(t => t === ms).length;
  const tour = d.genre === 'serie' ? (fr ? 'en demi-finale' : 'the semi-finals') : (fr ? 'en finale' : 'the final');
  const ecart = (t: number) => (Math.abs(ms - t) / 1000).toFixed(3).replace('.', fr ? ',' : '.') + ' s';
  if (d.genre === 'finale') {
    if (egaux) return fr ? 'Même chrono au millième. Impossible de vous départager.' : 'Tied to the millisecond. Too close to call.';
    if (!devant) return fr ? 'Tu aurais gagné la finale !' : 'You would have won the final!';
    if (devant < 3) return fr ? 'Tu aurais été sur le podium !' : 'You would have made the podium!';
    return fr ? 'À ' + ecart(temps[2]) + ' du podium.' : ecart(temps[2]) + ' off the podium.';
  }
  if (devant + egaux < d.directs) return fr ? 'Tu serais passé directement ' + tour + ' !' : 'Straight through to ' + tour + '!';
  if (devant < d.directs) return fr ? 'Égalité à la dernière place directe. Photo-finish nécessaire.' : 'Tied for the last direct spot. Photo finish needed.';
  const seuil = d.tribunes?.seuil;
  if (seuil != null) {
    if (ms === seuil) return fr ? 'Même temps que le dernier qualifié au chrono. Égalité au millième.' : 'Tied with the last time qualifier.';
    if (ms < seuil) return fr ? 'Ton chrono aurait suffi pour passer ' + tour + ' ! ' + ecart(seuil) + ' d’avance sur le dernier qualifié au temps.' : 'Fast enough for ' + tour + '! ' + ecart(seuil) + ' ahead of the last time qualifier.';
    return fr ? 'À ' + ecart(seuil) + ' du dernier qualifié au chrono.' : ecart(seuil) + ' behind the last time qualifier.';
  }
  const direct = temps[d.directs - 1];
  return (fr ? 'À ' + ecart(direct) + ' de la qualification directe.' : ecart(direct) + ' off direct qualification.')
    + (d.tribunes?.grillePubliee ? '' : fr ? ' Repêchage en attente.' : ' Time qualifiers pending.');
}

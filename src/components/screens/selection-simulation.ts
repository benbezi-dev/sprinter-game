/* ---------------------------------------------------------------------------
   LA SIMULATION DES PHASES DE SÉLECTION — en développement et sur le canal de
   test seulement.
   ---------------------------------------------------------------------------
   Une sélection se joue sur deux semaines et une confirmation sur un jour : on
   ne peut pas attendre la vraie date pour vérifier un écran. Ces paramètres
   d'adresse remplacent la réponse du serveur par une sélection fabriquée :

     ?champ_phase=qualif | confirmation | officielle
     ?champ_statut=a_confirmer | confirme | decline | forfait | attente
                   | disponible | repeche | dehors
     ?champ_simule=20h      (l'échéance de la phase, voir Selection.tsx)
     ?champ_echelon=national | continental | mondial

   Les réponses (confirmer, décliner, se dire disponible) s'appliquent à cette
   sélection fabriquée, sans appel au serveur. En production, tout ceci est
   ignoré : un joueur ne doit pas pouvoir se fabriquer une sélection.
--------------------------------------------------------------------------- */
import { EST_TEST } from '@/game/canal';
import { getSavedName } from '@/game/leaderboard';
import type { MaSelection, Qualifiables, StatutSelection, LigneQualifiable } from '@/game/championnats';

export type PhaseSimulee = 'qualif' | 'confirmation' | 'officielle';
type StatutSim = StatutSelection | 'dehors';

const PLACES = 32;
const ATTENTE = 16;
const HEURE = 3_600_000;

function param(nom: string): string | null {
  if (!(import.meta.env.DEV || EST_TEST)) return null;
  try { return new URLSearchParams(window.location.search).get(nom); } catch { return null; }
}

export function phaseSimulee(): PhaseSimulee | null {
  const v = param('champ_phase');
  return v === 'qualif' || v === 'confirmation' || v === 'officielle' ? v : null;
}

const STATUTS: StatutSim[] = ['a_confirmer', 'confirme', 'decline', 'forfait', 'attente', 'disponible', 'repeche', 'dehors'];

/** Le statut choisi dans l'adresse, puis celui qu'ont laissé les réponses simulées. */
let statutCourant: StatutSim | null = null;
function statut(phase: PhaseSimulee): StatutSim {
  if (statutCourant) return statutCourant;
  const v = param('champ_statut') as StatutSim | null;
  if (v && STATUTS.includes(v)) return v;
  return phase === 'officielle' ? 'confirme' : 'a_confirmer';
}

const echelon = () => {
  const v = param('champ_echelon');
  return v === 'continental' || v === 'mondial' ? v : 'national';
};
const TITRES = {
  national: { titre: 'Championnat de France', zoneNom: 'France', zoneNomEn: 'France', zone: 'FR' },
  continental: { titre: 'Championnat continental d’Europe', zoneNom: 'Europe', zoneNomEn: 'Europe', zone: 'EU' },
  mondial: { titre: 'Championnat du monde', zoneNom: 'Monde', zoneNomEn: 'World', zone: 'MONDE' },
};

/** Le rang du joueur selon son statut : dans la coupe, en attente ou dehors. */
function monRang(st: StatutSim): number | null {
  if (st === 'dehors') return null;
  if (st === 'attente' || st === 'disponible' || st === 'repeche') return PLACES + 4;
  return 12;
}

/** Les statuts des autres lignes : un mélange plausible, toujours le même. */
function statutAutre(rang: number, phase: PhaseSimulee): StatutSelection {
  if (rang <= PLACES) {
    if (rang % 11 === 3) return 'decline';
    if (phase === 'confirmation' && rang % 5 === 1) return 'a_confirmer';
    if (phase === 'officielle' && rang % 5 === 1) return 'forfait';
    return 'confirme';
  }
  return rang % 3 === 0 ? 'disponible' : 'attente';
}

function lignes(phase: PhaseSimulee, st: StatutSim, dureeMs: number): LigneQualifiable[] {
  const r = monRang(st);
  const pays = ['FR', 'ES', 'IT', 'DE', 'GB', 'US', 'JM', 'KE'];
  const ech = echelon();
  const base = Array.from({ length: PLACES + ATTENTE }, (_, i) => {
    const rang = i + 1;
    const moi = rang === r;
    return {
      rang, nom: moi ? (getSavedName() || 'Toi') : 'Coureur ' + rang,
      pays: ech === 'national' ? 'FR' : pays[i % pays.length],
      palier: 5, retenu: rang <= PLACES, doffice: ech !== 'national' && rang <= 3, moi,
      statut: phase === 'qualif' ? null : moi ? (st as StatutSelection) : statutAutre(rang, phase),
    } as LigneQualifiable;
  });
  if (phase !== 'officielle') return base;
  // La liste officielle : confirmés, puis les disponibles repêchés dans l'ordre.
  let vacantes = base.filter(l => l.rang <= PLACES && l.statut !== 'confirme').length;
  for (const l of base) {
    l.retenu = l.statut === 'confirme' || l.statut === 'repeche';
    if (l.rang > PLACES && l.statut === 'disponible' && vacantes > 0 && !l.moi) {
      l.statut = 'repeche'; l.retenu = true; vacantes -= 1;
    }
  }
  void dureeMs;
  return base;
}

export function selectionSimulee(dureeMs: number | null): MaSelection {
  const phase = phaseSimulee() || 'qualif';
  const st = statut(phase);
  const ech = echelon();
  const now = Date.now();
  const d = dureeMs ?? (phase === 'qualif' ? 5 * 24 * HEURE : 20 * HEURE);
  const L = lignes(phase, st, d);
  const r = monRang(st);
  const libres = L.filter(l => l.statut === 'decline').length;
  const attente = st === 'attente' || st === 'disponible';
  const retenu = phase === 'confirmation'
    ? st === 'confirme' || st === 'a_confirmer'
    : phase === 'officielle' ? st === 'confirme' || st === 'repeche' : (r != null && r <= PLACES);
  return {
    pays: 'FR', ...TITRES[ech], echelon: ech, epreuve: '60s',
    edition: 'SIM-1', etat: phase === 'qualif' ? 'annoncee' : 'ouverte',
    cloture: phase === 'qualif' ? now + d : now - HEURE,
    debut: now + (phase === 'officielle' ? 40 : 60) * HEURE,
    places: PLACES, classes: 412, barre: null,
    rang: phase === 'qualif' ? 30 : r,
    retenu,
    manque: null,
    gele: phase !== 'qualif',
    course: phase === 'officielle' && retenu ? { phase: 'series', numero: 2, at: now + 40 * HEURE } : null,
    engagement: phase === 'qualif', engage: false,
    phase,
    confirmationFin: phase === 'confirmation' ? now + d : null,
    statut: phase === 'qualif' || st === 'dehors' ? null : (st as StatutSelection),
    rangAttente: attente && r != null ? r - PLACES : null,
    besoin: attente ? 2 : null,
    libres, confirmes: L.filter(l => l.statut === 'confirme').length,
    aConfirmer: L.filter(l => l.statut === 'a_confirmer').length,
  } as MaSelection;
}

export function listeSimulee(dureeMs: number | null): Qualifiables {
  const s = selectionSimulee(dureeMs);
  const phase = s.phase || 'qualif';
  const st = statut(phase);
  const ech = echelon();
  const L = lignes(phase, st, dureeMs ?? 20 * HEURE);
  return {
    edition: 'SIM-1', echelon: ech, portee: ech, ...TITRES[ech], epreuve: '60s',
    places: PLACES, gele: phase !== 'qualif', cloture: s.cloture, phase,
    confirmationFin: s.confirmationFin, lignes: L,
    moi: {
      pays: 'FR', continent: 'EU',
      rangSelection: monRang(st), retenu: !!s.retenu,
      rangZone: monRang(st) ?? 61, total: ech === 'mondial' ? 21450 : ech === 'continental' ? 3870 : 412,
    },
  };
}

/** Une réponse simulée : elle change le statut, comme le ferait le serveur. */
export function repondreSimule(reponse: 'confirme' | 'decline' | 'disponible' | 'attente', dureeMs: number | null): MaSelection {
  statutCourant = reponse;
  return selectionSimulee(dureeMs);
}

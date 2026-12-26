// LE RESULTAT D'UN DUEL QUI N'EST PAS ENCORE PARTI.
//
// LE CONSTAT (26/12/2026). On releve un defi dans le metro : la course se
// court, l'envoi echoue trois fois, et l'ecran n'en disait rien — il affirmait
// meme « ce chrono-la est parti chez ton adversaire ». Le resultat n'existait
// plus nulle part.
//
// CE QUE FAIT CE MODULE. Il garde le resultat sur l'appareil AVANT le premier
// envoi, et ne l'oublie que sur une reponse du serveur. Il repart tout seul au
// lancement, au retour du reseau, et quand le serveur reconnait un nom a cet
// appareil (un nom reserve ailleurs est refuse en 403 ; sous le nouveau, il passe).
//
// SOUS QUEL NOM IL REPART : celui de la course, toujours. Le serveur l'a peut-etre
// deja compte sans que la reponse arrive, et il ne reconnait un doublon qu'au nom :
// sous un autre, le duel compterait deux fois. Seuls un refus du nom (403) et une
// course sans nom en font prendre un autre, et jamais celui qui vient d'etre tape :
// ce peut etre un code de recuperation colle la, que le duel rendrait public.
//
// LE PREMIER RESULTAT FAIT FOI, ici comme sur le serveur : recourir le meme
// defi avant l'envoi ne remplace pas celui qui attend.
//
// A DUEL RESULT IS SAVED ON THE DEVICE BEFORE IT IS SENT, and forgotten only
// once the server has answered.

import { submitAttempt, EnvoiDuelRate, type RaisonDuel } from './challenge';
import { nomConfirme, NOM_CONFIRME } from './leaderboard';
import { noterDefi } from './journal-defis';

const CLE = 'sprinter_duels_en_attente';

export type DuelAEnvoyer = {
  id: string;
  totalMs: number;
  splits: number[];
  traces: number[][];
  name?: string;
  /** Qui a lance le defi, et sur quoi : pour la ligne du journal, meme envoyee plus tard. */
  adversaire: string;
  epreuves: string[];
  /** Pourquoi le dernier envoi a rate. */
  raison?: RaisonDuel;
};
type Reponse = Awaited<ReturnType<typeof submitAttempt>>;

function lire(): DuelAEnvoyer[] {
  try {
    const l = JSON.parse(localStorage.getItem(CLE) || '[]');
    return Array.isArray(l) ? l.filter(d => d && typeof d.id === 'string'
      && Number.isFinite(d.totalMs) && Array.isArray(d.splits)) : [];
  } catch { return []; }
}

function ecrire(l: DuelAEnvoyer[]): void {
  try { localStorage.setItem(CLE, JSON.stringify(l)); } catch { /* stockage refuse : estGarde() le dira */ }
}

/** Le resultat est-il vraiment sur l'appareil ? Faux si le stockage est refuse. */
export function estGarde(id: string): boolean {
  return lire().some(d => d.id === id);
}

/** Garde le resultat, sauf si un premier attend deja pour ce defi. Rend celui qui fait foi. */
function garder(d: DuelAEnvoyer): DuelAEnvoyer {
  const l = lire();
  const premier = l.find(x => x.id === d.id);
  if (premier) return premier;
  ecrire([...l, d]);
  return d;
}

function oublier(id: string): void {
  const l = lire();
  if (l.some(d => d.id === id)) ecrire(l.filter(d => d.id !== id));
}

/** Pourquoi l'envoi a rate. */
export function raisonDuel(e: unknown): RaisonDuel {
  return e instanceof EnvoiDuelRate ? e.raison : 'reseau';
}

const quandParti = new Set<(id: string, r: Reponse) => void>();
/** Prevenu quand un resultat arrive au serveur, meme bien apres la course ; rend de quoi se desabonner. */
export function surDuelParti(f: (id: string, r: Reponse) => void): () => void {
  quandParti.add(f);
  return () => { quandParti.delete(f); };
}

const enVol = new Map<string, Promise<Reponse>>();

/** Garde le resultat, puis l'envoie. Leve si l'envoi echoue : il reste alors garde, sauf refus definitif. */
export function envoyerLeDuel(d: DuelAEnvoyer): Promise<Reponse> {
  const deja = enVol.get(d.id);
  if (deja) return deja;
  const a = garder(d);
  const noter = (p: Partial<DuelAEnvoyer>) => {
    Object.assign(a, p);        // stockage refuse : RÉESSAYER repart de cet objet
    ecrire(lire().map(x => (x.id === a.id ? { ...x, ...p } : x)));
  };
  if ((!a.name || a.raison === 'nom') && nomConfirme()) {
    // Note avant de partir : si la reponse se perd, c'est sous ce nom-la qu'il repartira.
    noter({ name: nomConfirme(), raison: undefined });
  }
  const envoi = submitAttempt({
    id: a.id, totalMs: a.totalMs, splits: a.splits, traces: a.traces || [],
    // Jamais vide : `submitAttempt` prendrait alors le nom qui vient d'etre tape.
    name: a.name || 'Anonyme',
  }).then(r => {
    oublier(a.id);
    // Le defi releve trouve son issue dans le journal, qui la garde une semaine.
    const iss = r.duel?.issue;
    noterDefi({
      cle: `defi:${a.id}`, genre: 'defi', sens: 'recu',
      etat: !iss ? 'releve' : iss === 'draw' ? 'nul'
          : iss === (r.duel?.role || 'opponent') ? 'gagne' : 'perdu',
      nom: r.owner_name || a.adversaire || '',
      epreuves: a.epreuves || [],
      lp: r.duel?.lp,
      mon_ms: r.your_total_ms,
      son_ms: r.owner_total_ms,
    });
    for (const f of quandParti) { try { f(a.id, r); } catch { /* un ecran de moins a jour */ } }
    return r;
  }, e => {
    const raison = raisonDuel(e);
    if (raison === 'refus') oublier(a.id); else noter({ raison });
    throw e;
  }).finally(() => { enVol.delete(a.id); });
  enVol.set(a.id, envoi);
  return envoi;
}

/**
 * Renvoie tout ce qui attend. Ne leve jamais. Tous ensemble : `submitAttempt` marque le defi
 * releve des son depart, et aucun ne doit se laisser rejouer pendant que les autres essaient.
 */
export async function envoyerLesDuelsEnAttente(): Promise<void> {
  await Promise.allSettled(lire().map(envoyerLeDuel));
}

let branche = false;
/** Une fois pour la vie du jeu : au lancement, au retour du reseau, a un nom reconnu par le serveur. */
export function brancherLesDuelsEnAttente(): void {
  if (branche) return;
  branche = true;
  void envoyerLesDuelsEnAttente();
  try {
    for (const quand of ['online', NOM_CONFIRME]) {
      window.addEventListener(quand, () => { void envoyerLesDuelsEnAttente(); });
    }
  } catch { /* hors navigateur : le lancement aura suffi */ }
}

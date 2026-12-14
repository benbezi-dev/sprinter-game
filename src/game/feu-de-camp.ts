// LE FEU DE CAMP — le tchat de la Treve des clans (10/12/2026). Les regles, le filtre et les cadences vivent
// dans worker/src/tchat-treve.js. Deux salons : 'tous' (les quatre clans) et 'clan' (le sien seulement).
// Ecrire demande un nom reserve sur cet appareil : un nom libre se reserve d'un geste (identity.ts,
// nomPourLeDirect), en silence, comme pour le tchat du jeu.

import { getDeviceId, getSavedName } from './leaderboard';
import { nomPourLeDirect } from './identity';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export type Salon = 'tous' | 'clan';
export type OuvertureFeu = { salon: Salon };
export type MessageFeu = { id: number; quand: number; name: string; equipe: number; salon: Salon; texte: string; a_moi: boolean };
export type LectureFeu = { tous: MessageFeu[]; clan: MessageFeu[]; equipe: number | null };
export type RefusFeu = 'nom' | 'clan' | 'filtre' | 'vite' | 'jour' | 'banni' | 'reseau';

/* Un message parti d'ailleurs (le verdict d'une course) : le feu de camp se relit aussitot. */
const ecouteurs = new Set<() => void>();
export function ecouterFeu(f: () => void) { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; }

function qui(): Record<string, string> {
  const q: Record<string, string> = { device_id: getDeviceId() };
  const n = (getSavedName() || '').trim();
  if (n) q.name = n;
  return q;
}

/** `depuis` / `depuisClan` : le dernier message deja recu de chaque salon (chacun son curseur). */
export async function lireFeu(depuis = 0, depuisClan = 0): Promise<LectureFeu> {
  const r = await fetch(`${API_BASE}/noel-equipes/tchat?${new URLSearchParams({ ...qui(), depuis: String(depuis), depuis_clan: String(depuisClan) })}`);
  if (!r.ok) throw new Error(`feu ${r.status}`);
  return r.json();
}

/* Le salon du clan ne se lit qu'avec un nom reserve sur cet appareil. Un membre qui n'a jamais ecrit ne l'a peut-etre
   pas encore : on le reserve une fois, en silence, comme a l'envoi. */
let reservation: Promise<boolean> | null = null;
export function reserverPourLire(): Promise<boolean> {
  if (!reservation) reservation = nomPourLeDirect().then(r => r === 'ok').catch(() => false);
  return reservation;
}

async function envoyer(chemin: string, corps: Record<string, unknown>, reessai = true): Promise<{ status: number; d: any }> {
  let r: Response;
  try {
    r = await fetch(`${API_BASE}${chemin}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...corps, ...qui() }),
    });
  } catch { return { status: 0, d: null }; }
  const d = await r.json().catch(() => ({}));
  if (reessai && r.status === 403 && d?.error === 'nom non reserve' && (await nomPourLeDirect()) === 'ok') {
    return envoyer(chemin, corps, false);
  }
  return { status: r.status, d };
}

function refusDe(status: number, d: any): RefusFeu {
  if (status === 403 && d?.error === 'nom non reserve') return 'nom';
  if (status === 403) return 'banni';
  if (status === 409) return 'clan';
  if (status === 422) return 'filtre';
  if (status === 429) return d?.error === 'trop vite' ? 'vite' : 'jour';
  return 'reseau';
}

export async function posterFeu(salon: Salon, texte: string): Promise<{ ok: true; message: MessageFeu } | { ok: false; refus: RefusFeu }> {
  const { status, d } = await envoyer('/noel-equipes/tchat', { salon, texte });
  if (status === 200 && d?.message) {
    for (const f of [...ecouteurs]) { try { f(); } catch { /* */ } }
    return { ok: true, message: d.message };
  }
  return { ok: false, refus: refusDe(status, d) };
}

export async function signalerFeu(id: number): Promise<boolean> {
  const { status } = await envoyer('/noel-equipes/tchat/signaler', { id, motif: 'tchat' });
  return status === 200;
}

export function phraseRefus(r: RefusFeu, fr: boolean): string {
  switch (r) {
    case 'nom': return fr ? 'Choisis d’abord ton nom.' : 'Pick your name first.';
    case 'clan': return fr ? 'Prête serment à un clan pour parler au feu de camp.' : 'Join a clan to speak at the campfire.';
    case 'filtre': return fr ? 'Message refusé : pas de lien, pas de contact, pas d’insulte.' : 'Message refused: no links, no contacts, no insults.';
    case 'vite': return fr ? 'Doucement, une seconde entre deux messages.' : 'Easy, one second between messages.';
    case 'jour': return fr ? 'Assez parlé pour aujourd’hui.' : 'That’s enough for today.';
    case 'banni': return fr ? 'Tu ne peux plus écrire ici.' : 'You can no longer write here.';
    default: return fr ? 'Le feu de camp ne répond pas. Réessaie.' : 'The campfire is not answering. Try again.';
  }
}

/* LES REACTIONS A CHAUD : un appui, et la phrase part. Elles passent le meme filtre que le reste. */
export const REACTIONS = {
  victoire: { fr: ['GG 🔥', 'Pour le clan ! 💪', 'Trop facile 😎', 'Qui veut sa revanche ?'], en: ['GG 🔥', 'For the clan! 💪', 'Too easy 😎', 'Who wants a rematch?'] },
  defaite: { fr: ['Revanche demain 😤', 'Respect 👏', 'On lâche rien !', 'J’étais pas réveillé 😅'], en: ['Rematch tomorrow 😤', 'Respect 👏', 'Never give up!', 'I wasn’t awake 😅'] },
  retard: { fr: ['On est en retard, tout le monde court ! 🏃', 'Qui fait le 60 m ce soir ?', 'On remonte, on lâche rien ! 🔥', 'Je cours pour vous 💪'], en: ['We’re behind, everybody run! 🏃', 'Who runs the 60 m tonight?', 'We’re coming back! 🔥', 'Running for you 💪'] },
  devant: { fr: ['On garde la tête ! 👑', 'Personne ne nous rattrape 😎', 'Continuez à courir 🏃', 'Fiers du clan 🔥'], en: ['We keep the lead! 👑', 'Nobody catches us 😎', 'Keep running 🏃', 'Proud of the clan 🔥'] },
  tous: { fr: ['GG à tous 👏', 'Ça chauffe ! 🔥', 'Qui veut un duel ? ⚔️', 'Allez les clans !'], en: ['GG all 👏', 'It’s heating up! 🔥', 'Who wants a duel? ⚔️', 'Go clans!'] },
} as const;

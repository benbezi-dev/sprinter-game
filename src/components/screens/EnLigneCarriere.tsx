// QUI EST EN LIGNE, DANS LA CARRIERE D'ATHLETE (l'auteur, 25/12/2026 : « indique les personnes en ligne et les personnes
// qui peuvent te defier avec leurs pseudos et leurs niveaux »). De vrais joueurs seulement, lus dans game/presence.ts :
// personne d'invente ici, meme quand il n'y a personne. « Peut te defier » : le jeu ouvert et au menu ; les autres sont occupes.
import React, { useState } from 'react';
import { Users, ChevronRight, Swords } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { usePresences, nomReconnu, type Present } from '@/game/presence';
import { getSavedName } from '@/game/leaderboard';
import { type Athlete } from '@/game/athlete/regles';
import { dans } from '@/game/athlete/mots';
import { epreuvesDuJeu, nomEnLigne } from '@/game/jeux';
import { DUELS_OUVERTS } from '@/game/duels';
import { demanderDuelDirect } from '@/game/noel-equipes';
import { salonCourant, quitterSalon } from '@/game/salon-direct';
import { couperVoix } from '@/game/voix-directe';
import { jeterLeFilm } from '@/game/film-course';
import { toast } from '@/hooks/use-toast';

/** Le nom court de chaque niveau, dans l'ordre de COMPETITIONS (regles.ts), et sa couleur (lisible en blanc). */
export const NIVEAUX: { nom: [string, string]; c: string }[] = [
  { nom: ['Scolaire', 'School'], c: '#4A6087' },
  { nom: ['Départemental', 'County'], c: '#0B7A6E' },
  { nom: ['Régional', 'Regional'], c: '#1565C0' },
  { nom: ['National', 'National'], c: '#6D3FD1' },
  { nom: ['Européen', 'European'], c: '#B4327A' },
  { nom: ['Mondial', 'World'], c: '#C2331F' },
  { nom: ['0.Games', '0.Games'], c: '#8A5A00' },
];

/** Sans pseudo reserve sur ce telephone, l'invitation d'un autre ne trouverait personne. */
const sansPseudo = () => !(getSavedName() || '').trim() || nomReconnu() === false;
const dispo = (p: Present) => p.quoi === 'menu';
/** Les plus proches de mon niveau d'abord ; ceux dont on ne connait pas le niveau a la fin. */
export function ranger(l: readonly Present[], moi: number): Present[] {
  const ecart = (p: Present) => (p.niveau == null ? 99 : Math.abs(p.niveau - moi));
  return [...l].sort((x, y) => ecart(x) - ecart(y) || x.nom.localeCompare(y.nom));
}

function Niveau({ n }: { n: number | null | undefined }) {
  const v = n == null ? null : NIVEAUX[n];
  if (!v) return <span className="shrink-0 text-[12.5px] font-bold text-[#4A6087]">{dans(['Niveau inconnu', 'Level unknown'])}</span>;
  return <span className="shrink-0 rounded-full px-2.5 py-1 text-[12.5px] font-black leading-none text-[#fff]" style={{ background: v.c }}>{dans(v.nom)}</span>;
}

/** En ville, sous l'heure : combien sont la, combien peuvent me defier. Rien tant que le serveur n'a pas repondu. */
export function PastilleEnLigne({ ouvrir }: { ouvrir: () => void }) {
  const p = usePresences();
  if (!p) return null;
  const libres = sansPseudo() ? 0 : p.joueurs.filter(dispo).length;
  return (
    <button onClick={ouvrir} className="cc-pilule cc-enligne absolute z-[4] font-[Outfit]">
      {p.n > 0 ? <span className="size-2.5 rounded-full bg-[#10B981]" /> : <Users size={16} strokeWidth={2.6} />}
      <span>{p.n > 0 ? dans([`${p.n} en ligne`, `${p.n} online`]) : dans(['Personne en ligne', 'Nobody online'])}</span>
      {libres > 0 && <span className="font-bold not-italic text-[#4A6087]">· {dans([libres > 1 ? `${libres} peuvent te défier` : '1 peut te défier', `${libres} can challenge you`])}</span>}
      <ChevronRight size={15} strokeWidth={3} className="-mr-1" />
    </button>
  );
}

/**
 * DEFIER (l'auteur, 26/12/2026) : une piste a deux s'ouvre dans l'onglet DEFI et le joueur est prevenu (LivePanel.tsx). Sans
 * enjeu de carriere : ni XP ni Benbedollars. Une piste deja ouverte n'est pas quittee en silence, sauf si elle est refermee.
 */
function defier(nom: string, epreuve: string) {
  const s = salonCourant();
  if (s) {
    if (!s.coupee || s.enVie()) { toast({ title: SprinterApp.N.t('live_invit_titre'), description: SprinterApp.N.t('live_invit_occupe') }); return; }
    quitterSalon(); couperVoix(); jeterLeFilm('direct');   // sinon la course suivante gardait la voix de l'ancien adversaire
  }
  demanderDuelDirect(epreuve, nom);
}

function Groupe({ titre, l }: { titre: string; l: Present[] }) {
  const { N } = SprinterApp;
  const [choisi, setChoisi] = useState<string | null>(null);   // celui dont on choisit la distance
  if (!l.length) return null;
  return (
    <section className="cc-carte px-3 py-2.5">
      <h4 className="cc-etiquette">{titre} · {l.length}</h4>
      <ul>
        {l.map(p => (
          <li key={p.nom} className="border-b border-[#0B2250]/10 last:border-0 py-1.5">
            <div className="flex items-center gap-2.5 min-h-12">
              <span className={`size-2.5 shrink-0 rounded-full ${dispo(p) ? 'bg-[#10B981]' : 'bg-[#F5A300]'}`} />
              <span className="flex-1 min-w-0">
                <b className="block truncate text-[15.5px] font-black leading-tight">{p.nom}</b>
                <span className="mt-1 flex items-center gap-2 text-[12.5px] font-medium leading-tight text-[#4A6087]">
                  <Niveau n={p.niveau} />{!dispo(p) && N.t('pres_' + p.quoi)}</span>
              </span>
              {DUELS_OUVERTS && dispo(p) && (
                <button onClick={() => setChoisi(choisi === p.nom ? null : p.nom)} aria-expanded={choisi === p.nom}
                        aria-label={`${dans(['Défier', 'Challenge'])} ${p.nom}`} className="cc-defier">
                  <Swords size={15} strokeWidth={2.8} />{dans(['Défier', 'Challenge'])}</button>
              )}
            </div>
            {choisi === p.nom && dispo(p) && (
              <div className="pt-1 pb-1.5 pl-5">
                <span className="cc-etiquette mb-1.5">{dans(['Choisis la distance pour envoyer le défi', 'Pick a distance to send the challenge'])}</span>
                <div className="flex flex-wrap gap-2">
                  {epreuvesDuJeu('sprinter').map(e => (
                    <button key={e} onClick={() => defier(p.nom, e)} className="cc-pilule cc-distance">{nomEnLigne(e)}</button>
                  ))}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** La liste : ceux qui peuvent me defier, puis ceux qui sont occupes, puis le compte de ceux sans pseudo. */
export function ListeEnLigne({ a }: { a: Athlete }) {
  const p = usePresences();
  const tous = ranger(p?.joueurs || [], a.niveau);
  const anonymes = p ? Math.max(0, p.n - p.joueurs.length) : 0;
  const injoignable = sansPseudo();
  return (
    <div className="flex flex-col gap-2 font-[Outfit]">
      <p className="flex items-center gap-2 px-1 text-[14px] font-bold">{dans(['Ton niveau', 'Your level'])} <Niveau n={a.niveau} /></p>
      {injoignable && <p className="cc-carte px-3 py-2.5 text-[14px] font-bold leading-snug">
        {dans(['Personne ne peut te défier : réserve d’abord ton pseudo à l’accueil du jeu.', 'Nobody can challenge you yet: reserve your username on the home screen first.'])}</p>}
      {!p ? <p className="px-1 py-3 text-[14px] font-medium">{dans(['Recherche des joueurs…', 'Looking for players…'])}</p>
        : p.n === 0 && <p className="px-1 py-3 text-[14px] font-medium">{dans(['Personne d’autre n’a le jeu ouvert en ce moment.', 'Nobody else has the game open right now.'])}</p>}
      <Groupe titre={injoignable ? dans(['Disponibles', 'Available']) : dans(['Peuvent te défier', 'Can challenge you'])} l={tous.filter(dispo)} />
      <Groupe titre={dans(['En ligne, mais occupés', 'Online, but busy'])} l={tous.filter(x => !dispo(x))} />
      {anonymes > 0 && <p className="px-1 text-[13px] font-medium text-[#4A6087]">
        {dans([anonymes > 1 ? `Et ${anonymes} joueurs sans pseudo.` : 'Et 1 joueur sans pseudo.', `And ${anonymes} without a username.`])}</p>}
    </div>
  );
}

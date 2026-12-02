import { useMemo, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import type { DuelBoard, DuelRow, Etage } from '@/game/duels';
import type { Presences, Activite } from '@/game/presence';
import { ArenaDuels } from './ArenaDuels';

/**
 * L'APERÇU DE L'ARÈNE — `?apercu-duels`.
 *
 * Une page à part, comme le tableau de bord (`?stats`) : elle ne monte pas le
 * jeu et ne remplace rien. `DuelRanking` reste l'écran du jeu tant que
 * l'arène n'est pas validée.
 *
 *  - `?apercu-duels`       : le vrai classement, lu sur le serveur.
 *  - `?apercu-duels=demo`  : un classement de démonstration, marqué comme tel,
 *    avec un bouton qui joue un duel au hasard — pour voir les lignes changer
 *    de rang, le flash, le fil « ça bouge », sans attendre qu'un vrai joueur
 *    le fasse. Défier n'y lance aucune course.
 */
export default function ApercuArene() {
  const demo = useMemo(() => {
    try { return new URLSearchParams(window.location.search).get('apercu-duels') === 'demo'; }
    catch { return false; }
  }, []);
  const [ouvert, setOuvert] = useState(true);
  const [relire, setRelire] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [lang, setLang] = useState<string>(() => SprinterApp.N.getLang?.() || 'fr');

  const basculerLangue = () => { setLang(SprinterApp.N.toggle()); };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground font-sans" key={lang}>
      {!ouvert && (
        <div className="min-h-[100dvh] flex items-center justify-center">
          <button onClick={() => setOuvert(true)}
                  className="px-4 py-3 rounded-lg font-black font-display tracking-widest text-background bg-primary
                             border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1">
            {SprinterApp.N.t('duel_title')}
          </button>
        </div>
      )}
      {ouvert && (
        <ArenaDuels
          onClose={() => setOuvert(false)}
          relire={relire}
          {...(demo ? {
            charger: chargerDemo,
            presencesForcees: PRESENCES_DEMO,
            surDefier: (nom: string, eps: string[]) => {
              setNote(`DÉMO — le duel contre ${nom} (${eps.join(' + ')} m) partirait ici.`);
              setTimeout(() => setNote(null), 2600);
            },
          } : {})}
        />
      )}

      {/* La barre d'aperçu : au-dessus de l'arène, hors de son cadre. */}
      <div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-[max(env(safe-area-inset-bottom),0.5rem)]
                      flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-card border border-white/15
                      font-mono text-[10px] font-bold tracking-widest">
        <span className={demo ? 'text-amber-400 px-1' : 'text-emerald-400 px-1'}>
          {demo ? 'APERÇU · DÉMO' : 'APERÇU · SERVEUR'}
        </span>
        {demo && (
          <button onClick={() => { jouerUnDuel(); setRelire(n => n + 1); }}
                  className="px-2 py-1 rounded-md bg-primary text-background hover:bg-primary/90 active:translate-y-px">
            SIMULER UN DUEL
          </button>
        )}
        <button onClick={basculerLangue} className="px-2 py-1 rounded-md border border-white/15 hover:bg-white/10">
          {lang === 'fr' ? 'EN' : 'FR'}
        </button>
      </div>
      {note && (
        <div role="status" className="fixed z-[60] left-1/2 -translate-x-1/2 top-3 px-3 py-2 rounded-lg bg-card
                                      border border-amber-400/40 text-amber-300 font-mono text-[10px] tracking-wide">
          {note}
        </div>
      )}
    </div>
  );
}

/* ================================================================ la démo */

const ETAGES: Etage[] = ['departemental', 'regional', 'national', 'elite'];
const LEGENDE = 16;
const LPP = 100;

function rangDe(palier: number): { palier: number; etage: Etage; division: number } {
  const p = Math.max(0, Math.min(LEGENDE, palier));
  if (p >= LEGENDE) return { palier: LEGENDE, etage: 'legende', division: 0 };
  return { palier: p, etage: ETAGES[Math.floor(p / 4)], division: 4 - (p % 4) };
}

/** Un hasard reproductible : la démo est la même à chaque chargement. */
function graine(s: number) {
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const PSEUDOS = [
  'VOLTA', 'KAÏROS', 'MAELYS', 'TIKO_RUN', 'BRASERO', 'NOVA', 'LE_GUÉPARD', 'SOLENNE', 'RAZ', 'OKAPI',
  'TOI', 'JUNO', 'FLÈCHE', 'MAKO', 'ORAGE', 'LINA.B', 'PATÉ', 'SIROCCO', 'YAEL', 'KOBRA',
  'ZÉPHYR', 'MOUSSA_9', 'PIXEL', 'AURORE', 'TONNERRE', 'NAÏA', 'SPRINTOU', 'COMÈTE', 'RIO', 'BALTHAZAR',
];
const PAYS = ['FR', 'FR', 'BE', 'FR', 'CH', 'CA', 'FR', 'SN', 'MA', 'FR'];

type Joueur = Omit<DuelRow, 'rank' | 'etage' | 'division' | 'epreuve'> & { pts: number };

function fabriquer(disc: string): Joueur[] {
  const h = [...disc].reduce((a, c) => a + c.charCodeAt(0), 0);
  const r = graine(7 + h);
  return PSEUDOS.map((name, i) => {
    const pts = Math.round(1720 - i * (48 + r() * 18) + r() * 30);
    const palier = Math.min(LEGENDE, Math.floor(pts / LPP));
    const lp = palier >= LEGENDE ? pts - LEGENDE * LPP : pts % LPP;
    const wins = Math.round(8 + (30 - i) * 1.4 + r() * 10);
    const losses = Math.round(4 + i * 0.8 + r() * 8);
    const serie = i === 2 ? 13 : i === 6 ? 7 : i === 9 ? 5 : i === 10 ? 3 : Math.floor(r() * 3);
    return {
      name, pts, palier, lp, wins, losses, draws: Math.floor(r() * 4),
      launched: Math.round(wins * 0.6 + r() * 6), received: Math.round(losses + wins * 0.5),
      last_delta: Math.round((r() - 0.4) * 40),
      serie, serie_max: Math.max(serie, Math.floor(r() * 12)),
      serie_fin: name === 'TOI' ? Date.now() + 2 * 86400000 : undefined,
      move: i === 4 ? 3 : i === 12 ? 2 : i === 14 ? -2 : 0,
      pays: PAYS[i % PAYS.length],
      medaille: i === 0 ? { echelon: 'national', zone: 'FR', zoneNom: 'France', place: 1 } : null,
    };
  });
}

const etats = new Map<string, Joueur[]>();
let derniere = '100';

function tableau(disc: string): DuelBoard {
  if (!etats.has(disc)) etats.set(disc, fabriquer(disc));
  derniere = disc;
  const js = [...etats.get(disc)!].sort((a, b) => b.pts - a.pts);
  const classement: DuelRow[] = js.map((j, i) => {
    const palier = Math.min(LEGENDE, Math.floor(j.pts / LPP));
    const rg = rangDe(palier);
    const lp = palier >= LEGENDE ? j.pts - LEGENDE * LPP : j.pts % LPP;
    const { pts: _pts, ...reste } = j;
    return { ...reste, ...rg, lp, epreuve: disc, rank: i + 1 };
  });
  const moi = classement.find(r => r.name === 'TOI') || null;
  return {
    echelle: { etages: [...ETAGES, 'legende'], divisions: 4, legende: LEGENDE, lp_par_palier: LPP },
    bareme: { lanceur: { victoire: 15, defaite: -10, nul: 2 }, releveur: { victoire: 25, defaite: -8, nul: 4 } },
    epreuve: disc, epreuves: ['100', '200', '400'], classement, moi,
    mes_epreuves: disc === '100' ? [] : [],
  };
}

async function chargerDemo(disc: string): Promise<DuelBoard | null> {
  await new Promise(r => setTimeout(r, 450));
  return JSON.parse(JSON.stringify(tableau(disc)));
}

/** Un duel au hasard dans la discipline affichée : le vainqueur prend des points, le perdant en lâche. */
function jouerUnDuel() {
  const js = etats.get(derniere);
  if (!js) return;
  const tries = [...js].sort((a, b) => b.pts - a.pts);
  const i = 3 + Math.floor(Math.random() * (tries.length - 4));
  const gagnant = tries[i];
  const perdant = tries[Math.max(0, i - 1 - Math.floor(Math.random() * 3))];
  const gain = 70 + Math.floor(Math.random() * 90);
  gagnant.pts += gain; gagnant.wins += 1; gagnant.last_delta = gain; gagnant.serie = (gagnant.serie || 0) + 1;
  gagnant.serie_max = Math.max(gagnant.serie_max || 0, gagnant.serie);
  perdant.pts -= 20; perdant.losses += 1; perdant.last_delta = -20; perdant.serie = 0;
}

const quoi = (q: Activite, nom: string) => ({ nom, quoi: q, depuis: Date.now() - 60000 });
const PRESENCES_DEMO: Presences = {
  n: 6, le: Date.now(),
  joueurs: [
    quoi('menu', 'NOVA'), quoi('menu', 'OKAPI'), quoi('duel', 'BRASERO'),
    quoi('menu', 'FLÈCHE'), quoi('course', 'JUNO'), quoi('menu', 'NOUVEAU_77'),
  ],
};

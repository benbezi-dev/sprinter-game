import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Swords, ChevronRight, ArrowUp, ChevronUp, ChevronDown, Loader2 } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { DUREE, COURBE, RESSORT, useAnimationsReduites } from '@/lib/mouvement';
import { fetchDuels, defierDepuisClassement, type DuelBoard } from '@/game/duels';
import { getSavedName } from '@/game/leaderboard';
import { jeuDe, epreuvesDuJeu, type Jeu } from '@/game/jeux';
import { parNom, type Presences } from '@/game/presence';
import { Ecusson, Flamme, SERIE_MIN } from '@/components/Insignes';
import { SERIE_OUVERTE } from '@/game/canal';
import { cle, ecart, rivaux, adversairePropose } from './arene-calculs';

/**
 * LE POULS DES DUELS — l'entrée du classement sur l'accueil.
 *
 * C'était un bouton qui disait « voir le classement ». C'est maintenant ce que
 * le classement a à dire, sans l'ouvrir : ta place, celui que tu peux passer
 * et de combien, et ce qui bouge en ce moment. Toucher le bloc ouvre l'arène ;
 * l'épée part directement en duel contre le rival du dessus.
 *
 * Rien n'est inventé : tout vient de /duels (le même appel que l'arène, sans
 * marquer la visite — ouvrir le jeu ne doit pas effacer les flèches qu'on
 * n'a pas encore vues) et de la présence déjà lue par l'accueil.
 *
 * LE MOUVEMENT : le fil tourne toutes les 3,6 s (glissement vertical court),
 * la jauge se remplit en scaleX, le rang qui change glisse, un reflet traverse
 * le bloc toutes les sept secondes. Tout s'arrête avec « réduire les animations ».
 */

const RELECTURE_MS = 30000;
const TOUR_FIL_MS = 3600;

type Ligne = { cle: string; contenu: React.ReactNode };

export function PoulsDuels({ jeu, presences, onOuvrir }: {
  jeu: Jeu;
  presences: Presences | null;
  onOuvrir: () => void;
}) {
  const { N } = SprinterApp;
  const reduit = useAnimationsReduites();
  const [board, setBoard] = useState<DuelBoard | null>(null);
  const [charge, setCharge] = useState(true);
  const [defiEnCours, setDefiEnCours] = useState(false);

  // La discipline montrée : ma meilleure dans ce jeu, sinon sa première distance.
  useEffect(() => {
    let vivant = true;
    const lire = async () => {
      const general = await fetchDuels(undefined, false);
      const mienne = (general?.mes_epreuves || []).find(r => jeuDe(String(r.epreuve).split('+')[0]) === jeu);
      const disc = mienne?.epreuve || epreuvesDuJeu(jeu)[0] || '100';
      const b = general && general.epreuve === disc ? general : await fetchDuels(disc, false);
      if (!vivant) return;
      if (b) setBoard(b);
      setCharge(false);
    };
    void lire();
    const id = setInterval(() => { void lire(); }, RELECTURE_MS);
    return () => { vivant = false; clearInterval(id); };
  }, [jeu]);

  const presents = useMemo(() => parNom(presences), [presences]);
  const moi = board?.moi || null;
  const moiKey = cle(moi?.name || getSavedName() || '');
  const lpp = board?.echelle?.lp_par_palier || 100;
  const rows = board?.classement || [];
  const { dessus } = rivaux(board);
  const cible = moi ? (dessus || rivaux(board).dessous) : adversairePropose(rows, moiKey, n => presents.get(cle(n))?.quoi === 'menu');
  const gHaut = moi && dessus ? ecart(dessus, moi, lpp) : null;
  const dispo = rows.filter(r => cle(r.name) !== moiKey && presents.get(cle(r.name))?.quoi === 'menu').length;

  /* Le fil : une nouvelle à la fois, les plus personnelles d'abord. */
  const fil: Ligne[] = useMemo(() => {
    const out: Ligne[] = [];
    const m = moi?.move || 0;
    if (m) out.push({
      cle: 'moi' + m,
      contenu: <span className={m > 0 ? 'text-emerald-300' : 'text-red-300'}>
        {m > 0 ? <ChevronUp className="inline w-3 h-3 -mt-0.5" aria-hidden /> : <ChevronDown className="inline w-3 h-3 -mt-0.5" aria-hidden />}
        {N.t(m > 0 ? 'pouls_gagne' : 'pouls_perdu', { n: String(Math.abs(m)) })}
      </span>,
    });
    rows.filter(r => (r.move || 0) > 0 && cle(r.name) !== moiKey)
      .sort((a, b) => (b.move || 0) - (a.move || 0)).slice(0, 2)
      .forEach(r => out.push({
        cle: 'monte' + cle(r.name),
        contenu: <span><ChevronUp className="inline w-3 h-3 -mt-0.5 text-emerald-400" aria-hidden />
          {N.t('arene_monte', { nom: r.name, n: String(r.move) })}</span>,
      }));
    if (SERIE_OUVERTE) rows.filter(r => (Number(r.serie) || 0) >= SERIE_MIN)
      .sort((a, b) => (Number(b.serie) || 0) - (Number(a.serie) || 0)).slice(0, 2)
      .forEach(r => out.push({
        cle: 'feu' + cle(r.name),
        contenu: <span className="inline-flex items-center gap-1.5"><Flamme serie={r.serie} /><span>{r.name}</span></span>,
      }));
    if (dispo > 0) out.push({
      cle: 'dispo' + dispo,
      contenu: <span className="text-emerald-300"><span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 align-middle" aria-hidden />
        {dispo === 1 ? N.t('arene_dispo_1') : N.t('arene_dispo', { n: String(dispo) })}</span>,
    });
    return out;
  }, [rows, moi, moiKey, dispo, N]);

  const [tour, setTour] = useState(0);
  useEffect(() => {
    if (reduit || fil.length < 2) return;
    const id = setInterval(() => setTour(t => t + 1), TOUR_FIL_MS);
    return () => clearInterval(id);
  }, [reduit, fil.length]);
  const courant = fil.length ? fil[tour % fil.length] : null;

  const defier = async () => {
    if (!cible || defiEnCours) return;
    setDefiEnCours(true);
    try {
      const eps = String(board?.epreuve || '100').split('+');
      const { cible: trouve } = await defierDepuisClassement(cible.name, eps);
      SprinterApp.G.defiSansCible = !trouve ? cible.name : null;
    } catch {
      setDefiEnCours(false);
    }
  };

  const enLigne = presences && presences.n > 0 ? presences.n : 0;

  return (
    <div className="relative w-full flex items-stretch rounded-2xl bg-black/75 backdrop-blur-md
                    border border-primary/55 overflow-hidden
                    shadow-[0_0_25px_rgb(var(--primaire-rgb)/0.2)]">
      {/* Le reflet : une bande claire qui traverse le bloc, rarement. */}
      {!reduit && (
        <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3
                                            bg-[linear-gradient(100deg,transparent,rgb(var(--primaire-rgb)/0.10),transparent)]"
                     initial={{ x: '-120%' }} animate={{ x: '360%' }}
                     transition={{ duration: 1.2, ease: COURBE.sortie, repeat: Infinity, repeatDelay: 7, delay: 1.2 }} />
      )}

      {/* Toute la partie gauche ouvre l'arène. */}
      <button onClick={onOuvrir}
              aria-label={N.t('duel_open')}
              className="relative flex-1 min-w-0 text-left px-3.5 py-2.5 serre:py-2 flex flex-col gap-1.5
                         hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors">
        {/* l'en-tête */}
        <span className="flex items-center gap-2 min-w-0">
          <motion.span className="shrink-0 text-primary"
                       animate={reduit ? undefined : { rotate: [0, -14, 0] }}
                       transition={{ duration: 0.5, ease: COURBE.elan, repeat: Infinity, repeatDelay: 7.7, delay: 1.2 }}>
            <Swords className="w-4 h-4" aria-hidden />
          </motion.span>
          <span className="font-bold tracking-[0.18em] text-primary text-[10px] md:text-xs truncate">
            {N.t('pouls_titre')}
          </span>
          {enLigne > 0 && (
            <span className="flex items-center gap-1 text-[9px] md:text-[10px] font-bold text-emerald-300 shrink-0">
              <span className="relative inline-flex w-1.5 h-1.5">
                <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-60 animate-ping motion-reduce:hidden" />
                <span className="relative w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </span>
              <span className="tabular-nums">{N.t('pres_n', { n: String(enLigne) })}</span>
            </span>
          )}
          <span className="ml-auto shrink-0">
            {moi ? <Ecusson etage={moi.etage} division={moi.division} epreuve={board?.epreuve} compact /> : null}
          </span>
        </span>

        {/* ma place, et celui qu'il faut passer */}
        {charge && !board ? (
          <span className="h-9 rounded-md bg-white/[0.06] animate-pulse motion-reduce:animate-none" />
        ) : (
          <span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
            <span className="relative overflow-hidden h-9 flex items-center">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={moi?.rank ?? 'non'}
                             initial={reduit ? false : { y: '100%', opacity: 0 }}
                             animate={{ y: 0, opacity: 1 }}
                             exit={reduit ? { opacity: 0 } : { y: '-100%', opacity: 0 }}
                             transition={{ duration: DUREE.base, ease: COURBE.elan }}
                             className="font-display font-black text-3xl leading-none text-primary tabular-nums">
                  {moi ? N.ord(moi.rank) : '—'}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="flex flex-col gap-1 min-w-0">
              <span className="font-mono text-[10px] md:text-[11px] tabular-nums text-foreground/85 truncate">
                {moi && dessus && <><ArrowUp className="inline w-3 h-3 -mt-0.5 mr-0.5 text-primary" aria-hidden />
                  {gHaut === 0 ? N.t('pouls_egalite', { nom: dessus.name }) : N.t('pouls_rival', { nom: dessus.name, n: String(gHaut) })}</>}
                {moi && !dessus && N.t('pouls_tete')}
                {!moi && N.t('pouls_entrer')}
              </span>
              {moi && moi.etage !== 'legende' && (
                <span className="h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden>
                  <motion.span className="block h-full w-full bg-primary rounded-full origin-left"
                               initial={reduit ? false : { scaleX: 0 }}
                               animate={{ scaleX: Math.max(0, Math.min(1, moi.lp / lpp)) }}
                               transition={reduit ? { duration: 0 } : { ...RESSORT.jauge, delay: 0.3 }} />
                </span>
              )}
            </span>
          </span>
        )}

        {/* le fil : ce qui bouge, une nouvelle à la fois */}
        {courant && (
          <span className="relative h-4 overflow-hidden" aria-live="polite">
            <AnimatePresence initial={false} mode="wait">
              <motion.span key={courant.cle}
                           initial={reduit ? { opacity: 0 } : { y: 10, opacity: 0 }}
                           animate={{ y: 0, opacity: 1, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                           exit={reduit ? { opacity: 0 } : { y: -10, opacity: 0, transition: { duration: DUREE.instant, ease: [0.4, 0, 1, 1] } }}
                           className="absolute inset-0 flex items-center font-mono text-[9px] md:text-[10px] font-bold
                                      tracking-wide tabular-nums text-foreground/75 whitespace-nowrap truncate">
                {courant.contenu}
              </motion.span>
            </AnimatePresence>
          </span>
        )}
      </button>

      {/* L'épée : le duel tout de suite, contre celui du dessus (ou l'adversaire proposé). */}
      {cible && (
        <button onClick={() => void defier()} disabled={defiEnCours}
                aria-label={`${N.t('challenge_them')} ${cible.name}`}
                className="relative shrink-0 w-[5.25rem] flex flex-col items-center justify-center gap-1
                           bg-primary text-background border-l border-[var(--primaire-fonce)]
                           hover:bg-primary/90 active:brightness-95 transition-[background-color,filter]
                           disabled:opacity-70">
          {defiEnCours ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden /> : <Swords className="w-5 h-5" aria-hidden />}
          <span className="font-black font-display text-[10px] tracking-widest">{N.t('challenge_them')}</span>
          <span className="max-w-full px-1 font-bold text-[8px] tracking-wide truncate opacity-80">{cible.name}</span>
        </button>
      )}
      {!cible && (
        <span className="relative shrink-0 w-8 flex items-center justify-center text-primary/60" aria-hidden>
          <ChevronRight className="w-4 h-4" />
        </span>
      )}
    </div>
  );
}

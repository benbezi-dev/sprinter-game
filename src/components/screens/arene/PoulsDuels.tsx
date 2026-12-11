import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Swords, ChevronRight, ArrowUp, ChevronUp, ChevronDown, Loader2 } from 'lucide-react';
import { SprinterApp, buzz } from '@/game/engine';
import { sonArene, sonDefi } from '@/game/ui-son';
import { DUREE, COURBE, RESSORT, useAnimationsReduites } from '@/lib/mouvement';
import { fetchDuels, defierDepuisClassement, type DuelBoard } from '@/game/duels';
import { getSavedName } from '@/game/leaderboard';
import { jeuDe, epreuvesDuJeu, type Jeu } from '@/game/jeux';
import { parNom, type Presences } from '@/game/presence';
import { Ecusson, Flamme, SERIE_MIN } from '@/components/Insignes';
import { SERIE_OUVERTE } from '@/game/canal';
import { cle, ecart, rivaux, adversairePropose } from './arene-calculs';
import { attendreClignotement } from './ArenaDuels';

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
 * la jauge (liseré du bas) se remplit en scaleX, le rang qui change glisse, un
 * reflet traverse l'épée toutes les sept secondes. Tout s'arrête avec « réduire les animations ».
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
    if (moi && dessus) out.push({
      cle: 'rival' + cle(dessus.name) + gHaut,
      contenu: <span className="text-foreground"><ArrowUp className="inline w-3 h-3 -mt-0.5 mr-0.5 text-primary" aria-hidden />
        {gHaut === 0 ? N.t('pouls_egalite', { nom: dessus.name }) : N.t('pouls_rival', { nom: dessus.name, n: String(gHaut) })}</span>,
    });
    if (moi && !dessus) out.push({ cle: 'tete', contenu: <span className="text-primary">{N.t('pouls_tete')}</span> });
    if (!moi) out.push({ cle: 'entrer', contenu: <span className="text-foreground">{N.t('pouls_entrer')}</span> });
    if (moi) out.push({
      cle: 'rang' + moi.etage + moi.division,
      contenu: <Ecusson etage={moi.etage} division={moi.division} epreuve={board?.epreuve} compact />,
    });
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
  }, [rows, moi, moiKey, dispo, dessus, gHaut, board?.epreuve, N]);

  const [tour, setTour] = useState(0);
  useEffect(() => {
    if (reduit || fil.length < 2) return;
    const id = setInterval(() => setTour(t => t + 1), TOUR_FIL_MS);
    return () => clearInterval(id);
  }, [reduit, fil.length]);
  const courant = fil.length ? fil[tour % fil.length] : null;

  /** Le flash du toucher : une clé qui change à chaque geste rejoue l'éclair. */
  const [flash, setFlash] = useState(0);
  const [clignote, setClignote] = useState(false);
  const ouvrir = () => {
    sonArene(); buzz(12); setFlash(f => f + 1);
    onOuvrir();
  };

  const defier = async () => {
    if (!cible || defiEnCours) return;
    sonDefi(); buzz(22); setFlash(f => f + 1);
    setDefiEnCours(true); setClignote(true);
    await attendreClignotement(reduit);
    setClignote(false);
    try {
      const eps = String(board?.epreuve || '100').split('+');
      const { cible: trouve } = await defierDepuisClassement(cible.name, eps);
      SprinterApp.G.defiSansCible = !trouve ? cible.name : null;
    } catch {
      setDefiEnCours(false);
    }
  };

  // (les joueurs nommes, comme le tchat et le filtre EN LIGNE de l'arene : les anonymes n'y apparaissent pas — 11/12/2026)
  const enLigne = presences ? presences.joueurs.length : 0;
  const part = moi && moi.etage !== 'legende' ? Math.max(0, Math.min(1, moi.lp / lpp)) : moi ? 1 : 0;

  /*
   * UNE RANGÉE, STYLE BORNE D'ARCADE (30/11, « trop épais, prend trop de place ») :
   * à gauche le rang dans une étiquette inclinée, au centre le titre et le fil,
   * à droite l'épée inclinée. La jauge de la division est le liseré du bas — une
   * barre d'énergie, sans ligne à elle.
   */
  /*
   * LE MODE ATTRACTION (30/11, « du motion design pour attirer l'attention sur ce mode ») —
   * comme une borne qui appelle les joueurs, sans jamais gêner la lecture :
   *   - l'entrée : le bloc glisse depuis la gauche, le rang frappe (1,25 -> 1), l'épée arrive
   *     de la droite ;
   *   - des lignes de vitesse défilent derrière, en continu, très pâles : la piste qui court ;
   *   - toutes les 5 s, un liseré or s'allume et s'éteint autour du bloc ;
   *   - sur l'épée, trois chevrons s'allument en cascade (› › ›), comme « PRESS START » ;
   *   - au toucher : un éclair blanc bref, le son d'arcade et une vibration courte.
   * Transform et opacity seulement ; « réduire les animations » coupe toutes les boucles.
   */
  return (
    <motion.div
      initial={reduit ? false : { opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: DUREE.base, ease: COURBE.elan }}
      whileTap={reduit ? undefined : { scale: 0.985 }}
      className="relative w-full h-14 serre:h-12 flex items-stretch rounded-xl bg-black/80 backdrop-blur-md
                 border border-primary/55 overflow-hidden
                 shadow-[0_0_22px_rgb(var(--primaire-rgb)/0.18)]">
      {/* les lignes de vitesse : le motif se décale d'une période exacte, la boucle ne saute pas */}
      {!reduit && (
        <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.span className="absolute inset-y-0 -left-0 w-[calc(100%+80px)]
                                  bg-[repeating-linear-gradient(115deg,transparent_0_14px,rgb(var(--primaire-rgb)/0.07)_14px_16px)]"
                       animate={{ x: [0, -70.6] }}
                       transition={{ duration: 1.6, ease: 'linear', repeat: Infinity }} />
        </span>
      )}
      {/* le liseré qui appelle */}
      {!reduit && (
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ring-primary"
                     initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }}
                     transition={{ duration: 1.1, ease: COURBE.respiration, repeat: Infinity, repeatDelay: 5, delay: 2 }} />
      )}
      {/* l'éclair du toucher */}
      {flash > 0 && (
        <motion.span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-white"
                     initial={{ opacity: 0.45 }} animate={{ opacity: 0 }}
                     transition={{ duration: 0.28, ease: COURBE.sortie }} />
      )}
      <button onClick={ouvrir} aria-label={N.t('duel_open')} data-son="propre"
              className="relative flex-1 min-w-0 flex items-stretch text-left
                         hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors">
        {/* le rang, dans son étiquette */}
        <motion.span className="relative shrink-0 -ml-2 pl-4 pr-3.5 flex items-center bg-primary text-background"
                     style={{ skewX: -12 }}
                     initial={reduit ? false : { scale: 1.25, opacity: 0 }}
                     animate={{ scale: 1, opacity: 1 }}
                     transition={reduit ? { duration: 0 } : { ...RESSORT.panneau, delay: 0.12 }}>
          <span className="skew-x-12 relative overflow-hidden h-8 flex items-center">
            {charge && !board ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : (
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={moi?.rank ?? 'non'}
                             initial={reduit ? false : { y: '100%', opacity: 0 }}
                             animate={{ y: 0, opacity: 1 }}
                             exit={reduit ? { opacity: 0 } : { y: '-100%', opacity: 0 }}
                             transition={{ duration: DUREE.base, ease: COURBE.elan }}
                             className="font-display font-black text-2xl serre:text-xl leading-none tabular-nums">
                  {moi ? N.ord(moi.rank) : '—'}
                </motion.span>
              </AnimatePresence>
            )}
          </span>
        </motion.span>

        {/* le titre, puis le fil */}
        <span className="flex-1 min-w-0 flex flex-col justify-center gap-0.5 pl-3 pr-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <motion.span className="shrink-0 text-primary"
                         animate={reduit ? undefined : { rotate: [0, -16, 0] }}
                         transition={{ duration: 0.45, ease: COURBE.elan, repeat: Infinity, repeatDelay: 7.6, delay: 1.2 }}>
              <Swords className="w-3.5 h-3.5" aria-hidden />
            </motion.span>
            <span className="font-display font-black italic tracking-wider text-primary text-[11px] serre:text-[10px] whitespace-nowrap">
              {N.t('pouls_titre')}
            </span>
            {enLigne > 0 && (
              <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-300 shrink-0">
                <span className="relative inline-flex w-1.5 h-1.5">
                  <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-60 animate-ping motion-reduce:hidden" />
                  <span className="relative w-1.5 h-1.5 rounded-full bg-emerald-400" />
                </span>
                <span className="tabular-nums">{enLigne}</span>
              </span>
            )}
          </span>
          <span className="relative h-4 overflow-hidden" aria-live="polite">
            <AnimatePresence initial={false} mode="wait">
              {courant && (
                <motion.span key={courant.cle}
                             initial={reduit ? { opacity: 0 } : { y: 10, opacity: 0 }}
                             animate={{ y: 0, opacity: 1, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                             exit={reduit ? { opacity: 0 } : { y: -10, opacity: 0, transition: { duration: DUREE.instant, ease: [0.4, 0, 1, 1] } }}
                             className="absolute inset-0 flex items-center font-mono text-[10px] font-bold
                                        tracking-wide tabular-nums text-foreground/80 whitespace-nowrap overflow-hidden">
                  {courant.contenu}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </span>
      </button>

      {/* L'épée : le duel tout de suite, contre celui du dessus (ou l'adversaire proposé). */}
      {cible ? (
        <motion.button onClick={() => void defier()} disabled={defiEnCours} data-son="propre"
                aria-label={`${N.t('challenge_them')} ${cible.name}`}
                style={{ skewX: -12 }}
                initial={reduit ? false : { x: 40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={reduit ? { duration: 0 } : { duration: DUREE.base, ease: COURBE.elan, delay: 0.18 }}
                className={`relative shrink-0 -mr-2 pl-3.5 pr-5 flex items-center overflow-hidden ${clignote ? 'clignote-arcade' : ''}
                           bg-primary text-background
                           hover:bg-primary/90 active:brightness-95 transition-[background-color,filter] disabled:opacity-70`}>
          {!reduit && (
            <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/2
                                                bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.45),transparent)]"
                         initial={{ x: '-120%' }} animate={{ x: '260%' }}
                         transition={{ duration: 0.7, ease: COURBE.sortie, repeat: Infinity, repeatDelay: 6.5, delay: 1.6 }} />
          )}
          <span className="skew-x-12 relative flex items-center gap-1.5">
            {defiEnCours && !clignote ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Swords className="w-4 h-4" aria-hidden />}
            <span className="font-display font-black italic text-sm serre:text-xs tracking-wider">{N.t('challenge_them')}</span>
            {/* › › › : s'allument l'un après l'autre, comme « PRESS START » */}
            <span className="flex -ml-0.5" aria-hidden>
              {[0, 1, 2].map(i => (
                <motion.span key={i} className="-mx-[3px]"
                             animate={reduit ? { opacity: 0.8 } : { opacity: [0.25, 1, 0.25] }}
                             transition={reduit ? { duration: 0 } : { duration: 0.9, ease: 'linear', repeat: Infinity, delay: i * 0.15 }}>
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={3} />
                </motion.span>
              ))}
            </span>
          </span>
        </motion.button>
      ) : (
        <span className="relative shrink-0 w-8 flex items-center justify-center text-primary/60" aria-hidden>
          <ChevronRight className="w-4 h-4" />
        </span>
      )}

      {/* La jauge de la division : le liseré du bas, une barre d'énergie. */}
      <span className="pointer-events-none absolute left-0 right-0 bottom-0 h-[3px] bg-white/10" aria-hidden>
        <motion.span className="block h-full w-full bg-primary origin-left"
                     initial={reduit ? false : { scaleX: 0 }}
                     animate={{ scaleX: part }}
                     transition={reduit ? { duration: 0 } : { ...RESSORT.jauge, delay: 0.3 }} />
      </span>
    </motion.div>
  );
}

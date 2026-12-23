import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRangee } from '@/hooks/use-rangee';
import { motion, AnimatePresence, LayoutGroup } from 'motion/react';
import {
  Swords, ChevronUp, ChevronDown, Loader2, Radio, Check, ArrowUp, ArrowDown, RotateCcw, Crosshair, X,
} from 'lucide-react';
import { SprinterApp, buzz } from '@/game/engine';
import { sonDefi } from '@/game/ui-son';
import { RESSORT, COURBE, DUREE, useAnimationsReduites } from '@/lib/mouvement';
import {
  fetchDuels, defierDepuisClassement, defierPlusieurs, cleDiscipline, nomDiscipline,
  type DuelBoard, type DuelRow, type MonRang,
} from '@/game/duels';
import { getSavedName } from '@/game/leaderboard';
import {
  Drapeau, Medaille, Ecusson, Flamme, Approche, Sursis, MeilleureSerie, nomDuRang, COULEURS_MEDAILLE,
} from '@/components/Insignes';
import { Palmares } from '@/components/Palmares';
import { SERIE_OUVERTE } from '@/game/canal';
import { useJeu, epreuvesDuJeu, nomCourt, jeuDe } from '@/game/jeux';
import { useRetour } from '@/hooks/use-retour';
import { usePresences, parNom, type Presences, type Present } from '@/game/presence';
import { PointPresence } from '../PointPresence';
import { useBarreSelection, LigneSelection } from '../Selection';
import { Recruteurs } from '../Recruteurs';
import { Nations } from '../Nations';
import { MAX_CIBLES_DEFI } from '../ChoixAdversaires';
import {
  cle, ecart, tauxVictoire, rivaux, filtrer, signaux, deltasEntre, adversairePropose, pointsAbsolus,
  type Filtre, type Signal,
} from './arene-calculs';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/**
 * L'ARÈNE DES DUELS — le classement des duels mis en scène.
 *
 * Même données, même gestes que DuelRanking (défier, convier en direct,
 * filtrer les présents, barre de sélection, autres distances), mais lus comme
 * un affrontement : le podium en haut, sa propre place serrée entre celui
 * qu'on peut dépasser et celui qui peut nous passer, et ce qui bouge pendant
 * qu'on regarde.
 *
 * LE MOUVEMENT. Une seule courbe d'entrée, `COURBE.elan` (départ sec, arrivée
 * posée, aucun rebond), une seule courbe de sortie, `COUPE` (accélère et
 * part). Tout est en transform/opacity : les jauges grandissent en `scaleX`,
 * les socles du podium en `scaleY`, les lignes glissent en `layout="position"`.
 * Le réglage système « réduire les animations » coupe les déplacements, les
 * cascades et les flashs — il ne reste que l'information.
 */

/** La sortie : accélère et disparaît, comme un coureur qui quitte le cadre. */
const COUPE = [0.4, 0, 1, 1] as const;
/** Au-delà, une ligne qui glisse coûte plus qu'elle n'apprend. */
const LAYOUT_MAX = 150;
/** La cascade d'entrée s'arrête là : la suite apparaît d'un bloc. */
const CASCADE_MAX = 10;

type Props = {
  onClose: () => void;
  /** Les épreuves qu'on vient de courir : elles préréglent la discipline. */
  epreuves?: string[];
  /** Fournie : l'écran choisit des adversaires pour un direct (voir DuelRanking). */
  surInviter?: (nom: string) => Promise<boolean>;
  /** Source du classement. Par défaut le serveur ; l'aperçu y branche une démo. */
  charger?: (discipline: string, marquerVu: boolean) => Promise<DuelBoard | null>;
  /** Présences imposées (démo). `undefined` : celles du serveur. */
  presencesForcees?: Presences | null;
  /** Ce que fait « défier ». Par défaut : la course part (defierDepuisClassement). */
  surDefier?: (nom: string, epreuves: string[]) => void;
  /** Chaque changement de valeur relit le classement sans attendre le minuteur. */
  relire?: number;
};

export function ArenaDuels({
  onClose, epreuves, surInviter, charger = fetchDuels, presencesForcees, surDefier, relire = 0,
}: Props) {
  useRetour(onClose);
  const { N } = SprinterApp;
  const reduit = useAnimationsReduites();

  /* --------------------------------------------------------- la discipline */
  const jeu = useJeu();
  const RACE_KEYS: readonly string[] = epreuvesDuJeu(jeu).length ? epreuvesDuJeu(jeu) : epreuvesDuJeu('sprinter');
  const [choix, setChoix] = useState<string[]>(() => {
    const e = (epreuves || []).filter(k => RACE_KEYS.includes(k));
    return e.length ? e : [RACE_KEYS[0]];
  });
  const discipline = cleDiscipline(choix);
  const distances = useRangee(discipline);
  /** Sens du glissement quand on change de distance : vers la droite si on avance dans le programme. */
  const [sens, setSens] = useState(1);
  const choisir = (k: string[]) => {
    const avant = RACE_KEYS.indexOf(choix[0]);
    const apres = RACE_KEYS.indexOf(k[0]);
    setSens(apres >= avant ? 1 : -1);
    setChoix(k);
    setOuvert(null);
  };

  /* ---------------------------------------------------------- les données */
  const [board, setBoard] = useState<DuelBoard | null>(null);
  const [etat, setEtat] = useState<'chargement' | 'pret' | 'erreur'>('chargement');
  /** Flash d'une ligne qui vient de changer de rang sous nos yeux. */
  const [flashs, setFlashs] = useState<Map<string, { d: number; id: number }>>(new Map());
  /** Les changements de rang vus pendant qu'on regarde, pour le fil. */
  const [enDirect, setEnDirect] = useState<Signal[]>([]);
  const precedent = useRef<{ disc: string; rows: DuelRow[] } | null>(null);

  const appliquer = useCallback((b: DuelBoard, disc: string) => {
    const prev = precedent.current;
    if (prev && prev.disc === disc) {
      const d = deltasEntre(prev.rows, b.classement);
      if (d.size) {
        const id = Date.now();
        setFlashs(new Map([...d].map(([k, v]) => [k, { d: v, id }])));
        const montes: Signal[] = b.classement
          .filter(r => (d.get(cle(r.name)) || 0) > 0)
          .sort((x, y) => x.rank - y.rank)
          .map(r => ({ type: 'passe', nom: r.name, rang: r.rank, avant: r.rank + (d.get(cle(r.name)) || 0), at: id }));
        const noms = new Set(montes.map(m => ('nom' in m ? cle(m.nom) : '')));
        setEnDirect(e => [...montes, ...e.filter(s => !('nom' in s && noms.has(cle(s.nom))))].slice(0, 3));
      }
    } else {
      setFlashs(new Map());
      setEnDirect([]);
    }
    precedent.current = { disc, rows: b.classement };
    setBoard(b);
  }, []);

  const charge = useCallback(async (disc: string, marquer: boolean, silencieux: boolean) => {
    if (!silencieux) setEtat('chargement');
    const b = await charger(disc, marquer);
    if (b) { appliquer(b, disc); setEtat('pret'); }
    else if (!silencieux) setEtat('erreur');
  }, [charger, appliquer]);

  useEffect(() => {
    let vivant = true;
    setBoard(null);
    precedent.current = null;
    void charge(discipline, true, false);
    // Le classement bouge pendant qu'on le regarde : relu sans remettre le
    // repère de visite, sinon les flèches « depuis ta dernière visite » s'effaceraient seules.
    const id = setInterval(() => { if (vivant) void charge(discipline, false, true); }, 20000);
    return () => { vivant = false; clearInterval(id); };
  }, [discipline, charge]);

  useEffect(() => { if (relire) void charge(discipline, false, true); }, [relire]); // eslint-disable-line react-hooks/exhaustive-deps

  /* --------------------------------------------------------- les présences */
  const presencesServeur = usePresences();
  const presences = presencesForcees !== undefined ? presencesForcees : presencesServeur;
  const presents = useMemo(() => parNom(presences), [presences]);
  const presentDe = useCallback((nom: string) => presents.get(cle(nom)), [presents]);

  const rows = board?.classement || [];
  const moi = board?.moi || null;
  const moiKey = cle(moi?.name || getSavedName() || '');
  const lpp = board?.echelle?.lp_par_palier || 100;
  const { dessus, dessous } = rivaux(board);
  const dispo = rows.filter(r => cle(r.name) !== moiKey && presentDe(r.name)?.quoi === 'menu').length;

  /* ----------------------------------------------------------- les filtres */
  // (avant les comptes : le filtre EN LIGNE les compte aussi)
  const classes = new Set(rows.map(r => cle(r.name)));
  const horsClassement = [...presents.values()].filter(p => {
    const k = cle(p.nom);
    return k !== '' && k !== moiKey && !classes.has(k);
  });
  const [filtre, setFiltre] = useState<Filtre>(surInviter ? 'enligne' : 'tous');
  const comptes: Record<Filtre, number> = {
    tous: rows.length,
    autour: moi ? filtrer(rows, 'autour', moiKey, moi.rank, n => !!presentDe(n)).length : 0,
    // LE MEME NOMBRE QUE LE TCHAT (11/12/2026, l'auteur : « le nombre de personnes en ligne est de 2. Lorsque je
    // clique, il n'y a plus personne en ligne ») : les joueurs en ligne pas classes sur cette epreuve comptent aussi
    // — le filtre les montre sous la liste. Avant, le bouton restait a 0, grise, et ne s'ouvrait pas.
    enligne: rows.filter(r => cle(r.name) !== moiKey && presentDe(r.name)).length + horsClassement.length,
    feu: filtrer(rows, 'feu', moiKey, null, () => false).length,
  };
  const filtres: Filtre[] = moi ? ['tous', 'autour', 'enligne', 'feu'] : ['tous', 'enligne', 'feu'];
  const filtrees = filtrer(rows, filtre, moiKey, moi?.rank ?? null, n => !!presentDe(n));
  /** Le podium se montre sur la vue complète ; la liste reprend alors au 4e. */
  const avecPodium = filtre === 'tous' && rows.length >= 3;
  const lignes = avecPodium ? filtrees.filter(r => r.rank > 3) : filtrees;

  const barre = useBarreSelection(rows, discipline);
  const ailleurs = (board?.mes_epreuves || []).filter(r => r.epreuve !== discipline
    && jeuDe(String(r.epreuve).split('+')[0]) === jeuDe(String(discipline).split('+')[0]));
  const fil = signaux(rows, enDirect, dispo);

  /* ------------------------------------------------------------ les gestes */
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [defiEnCours, setDefiEnCours] = useState<string | null>(null);
  /** Le bouton qui clignote : celui qu'on vient de toucher, le temps du son. */
  const [clignote, setClignote] = useState<string | null>(null);
  const [convies, setConvies] = useState<string[]>([]);
  const [invitEnCours, setInvitEnCours] = useState<string | null>(null);
  const [voirRecruteurs, setVoirRecruteurs] = useState(false);
  const [voirNations, setVoirNations] = useState(false);

  const defier = async (nom: string) => {
    if (!choix.length || defiEnCours) return;
    // Le « FIGHT » d'arcade, le même que l'épée de l'accueil (ui-son.ts) : le défi part.
    sonDefi(); buzz(22);
    // Le bouton clignote pendant le son ; le défi part ensuite, pour qu'on voie qu'il est pris.
    setDefiEnCours(nom); setClignote(nom);
    await attendreClignotement(reduit);
    setClignote(null);
    if (surDefier) { surDefier(nom, choix); setDefiEnCours(null); return; }
    try {
      const { cible } = await defierDepuisClassement(nom, choix);
      SprinterApp.G.defiSansCible = !cible ? nom : null;
      onClose();
    } catch {
      setDefiEnCours(null);
    }
  };
  /**
   * PLUSIEURS ADVERSAIRES D'UN COUP (11/12/2026, l'auteur : « que j'en
   * sélectionne 7, je puisse valider »). Une course fantome, pas un direct :
   * on court une fois, et a l'arrivee le meme chrono part chez chacun. L'epee
   * d'une ligne coche donc au lieu de lancer, et la barre du bas lance. Pas de
   * plafond de couloirs : seul celui du serveur (50 destinataires par defi).
   */
  const [selection, setSelection] = useState<string[]>([]);
  const choisi = (nom: string) => selection.some(n => cle(n) === cle(nom));
  const basculer = (nom: string) => {
    if (choisi(nom)) { setSelection(s => s.filter(n => cle(n) !== cle(nom))); buzz(8); return; }
    if (selection.length >= MAX_CIBLES_DEFI) return;
    sonDefi(); buzz(14);
    setSelection(s => [...s, nom]);
  };
  const toutBasculer = (noms: string[]) => {
    const tous = noms.every(choisi);
    if (tous) { setSelection(s => s.filter(n => !noms.some(m => cle(m) === cle(n)))); return; }
    buzz(14);
    setSelection(s => {
      const n = [...s];
      for (const nom of noms) if (!n.some(x => cle(x) === cle(nom)) && n.length < MAX_CIBLES_DEFI) n.push(nom);
      return n;
    });
  };
  const defierLaSelection = async () => {
    if (!selection.length || !choix.length || defiEnCours) return;
    // Un seul : le chemin habituel, qui retrouve aussi sa ligne au TOP 500.
    if (selection.length === 1) { await defier(selection[0]); return; }
    sonDefi(); buzz(22);
    setDefiEnCours('*'); setClignote('*');
    await attendreClignotement(reduit);
    setClignote(null);
    if (surDefier) { surDefier(selection.join(', '), choix); setDefiEnCours(null); return; }
    try {
      await defierPlusieurs(selection, choix);
      onClose();
    } catch {
      setDefiEnCours(null);
    }
  };

  const inviter = async (nom: string) => {
    if (!surInviter || invitEnCours || convies.includes(nom)) return;
    sonDefi(); buzz(22);
    setInvitEnCours(nom); setClignote(nom);
    await attendreClignotement(reduit);
    setClignote(null);
    const ok = await surInviter(nom);
    setInvitEnCours(null);
    if (ok) setConvies(c => [...c, nom]);
  };

  /* ------------------------------------------- « ma place », hors de la vue */
  const listeRef = useRef<HTMLDivElement>(null);
  const maLigneRef = useRef<HTMLLIElement | null>(null);
  const [maLigneVisible, setMaLigneVisible] = useState(true);
  const maLigneDansListe = !!moi && lignes.some(r => cle(r.name) === moiKey);
  useEffect(() => {
    const el = maLigneRef.current;
    const racine = listeRef.current;
    if (!el || !racine || typeof IntersectionObserver === 'undefined') { setMaLigneVisible(!maLigneDansListe); return; }
    const io = new IntersectionObserver(([e]) => setMaLigneVisible(e.isIntersecting), { root: racine, threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [maLigneDansListe, lignes.length, filtre, discipline, etat]);
  const allerAMaPlace = () => maLigneRef.current?.scrollIntoView({ block: 'center', behavior: reduit ? 'auto' : 'smooth' });

  const animerLayout = !reduit && lignes.length <= LAYOUT_MAX;

  /* -------------------------------------------------------------- le rendu */
  const actions = (nom: string, grand = false) => {
    const taille = grand ? 'w-9 h-9' : 'w-8 h-8';
    if (surInviter) {
      const fait = convies.includes(nom);
      return (
        <button data-son="propre" onClick={e => { e.stopPropagation(); void inviter(nom); }}
                disabled={!!invitEnCours || fait}
                title={`${N.t('live_inviter')} — ${nom}`} aria-label={`${N.t('live_inviter')} ${nom}`}
                className={`shrink-0 ${taille} rounded-md flex items-center justify-center border ${clignote === nom ? 'clignote-arcade' : ''}
                            transition-[background-color,color,transform] duration-150 active:scale-95
                            ${fait ? 'text-background bg-emerald-400 border-emerald-400'
                                   : 'text-primary/80 border-primary/30 hover:bg-primary/15 hover:text-primary'}
                            disabled:opacity-100`}>
          {invitEnCours === nom && clignote !== nom ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : fait ? <Check className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
        </button>
      );
    }
    // L'epee coche : on lance depuis la barre du bas, un ou plusieurs d'un coup.
    const pris = choisi(nom);
    const plein = !pris && selection.length >= MAX_CIBLES_DEFI;
    return (
      <button data-son="propre" onClick={e => { e.stopPropagation(); basculer(nom); }}
              disabled={!!defiEnCours || plein}
              aria-pressed={pris}
              title={`${N.t('challenge_them')} — ${nom}`} aria-label={`${N.t('challenge_them')} ${nom}`}
              className={`shrink-0 ${taille} rounded-md flex items-center justify-center border ${clignote === nom ? 'clignote-arcade' : ''}
                          transition-[background-color,color,border-color,transform] duration-150 active:scale-95 disabled:opacity-30
                          ${pris ? 'text-background bg-emerald-400 border-emerald-400'
                                 : 'text-primary/80 border-primary/30 hover:bg-primary/15 hover:text-primary'}`}>
        {defiEnCours === nom && clignote !== nom ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
          : pris ? <Check className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
      </button>
    );
  };

  /** Le bouton principal de l'écran : celui qui fait partir le duel. */
  const grosBouton = (nom: string) => (
    <button data-son="propre" onClick={() => surInviter ? void inviter(nom) : void defier(nom)}
            disabled={surInviter ? (!!invitEnCours || convies.includes(nom)) : !!defiEnCours}
            className={`w-full py-3 rounded-lg font-black font-display text-base md:text-lg tracking-widest ${clignote === nom ? 'clignote-arcade' : ''}
                       text-background bg-primary hover:bg-primary/90 transition-[background-color,opacity,transform]
                       border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1
                       disabled:opacity-60 flex items-center justify-center gap-2 min-w-0`}>
      {(defiEnCours === nom || invitEnCours === nom) && clignote !== nom
        ? <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        : surInviter ? <Radio className="w-4 h-4 shrink-0" /> : <Swords className="w-4 h-4 shrink-0" />}
      <span className="truncate">
        {surInviter ? `${N.t('live_inviter')} ${nom}` : N.t('arene_defier_nom', { nom })}
      </span>
    </button>
  );

  const entree = (i: number, base = 0) => reduit ? {} : {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: DUREE.base, ease: COURBE.elan, delay: base + Math.min(i, CASCADE_MAX) * 0.025 },
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUREE.rapide, ease: COURBE.sortie }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col items-center
                 pointer-events-auto overflow-y-auto overflow-x-hidden
                 pl-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                 pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div className="w-full max-w-lg md:max-w-4xl mx-auto flex flex-col gap-3 py-3 md:py-5">

        {/* ------------------------------------------------------- en-tête */}
        <motion.header {...(reduit ? {} : { initial: { opacity: 0, y: -6 }, animate: { opacity: 1, y: 0 },
                          transition: { duration: DUREE.base, ease: COURBE.elan } })}
                       className="w-full flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Swords className="w-5 h-5 text-primary shrink-0" aria-hidden />
            <div className="flex flex-col min-w-0">
              <h2 className="font-black font-display tracking-tight text-primary text-xl md:text-2xl leading-tight">
                {N.t('duel_title')}
              </h2>
              <span className="text-[9px] md:text-[10px] text-muted-foreground tracking-wide">
                {board ? `${N.t('arene_classes', { n: String(rows.length) })} · ` : ''}{N.t('duel_sub')}
              </span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Fermer"
                  className="order-2 sm:order-3 shrink-0 p-2 rounded-lg bg-card/80 border border-white/10 hover:bg-white/10 transition-colors">
            <img src={`${BASE}/icons/cross.png`} alt="" className="w-4 h-4 opacity-80" />
          </button>
          <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-end gap-2 shrink-0">
            <button onClick={() => setVoirNations(true)}
                    className="px-3 py-2 rounded-lg bg-card/80 border border-white/10 hover:bg-white/10 transition-colors
                               text-[10px] font-bold tracking-widest text-muted-foreground">
              {N.t('nat_ouvrir')}
            </button>
            <button onClick={() => setVoirRecruteurs(true)}
                    className="px-3 py-2 rounded-lg bg-card/80 border border-white/10 hover:bg-white/10 transition-colors
                               text-[10px] font-bold tracking-widest text-muted-foreground">
              {N.t('recr_ouvrir')}
            </button>
          </div>
        </motion.header>

        {/* ------------------------------------- la distance, curseur glissant */}
        <div className="w-full flex flex-col gap-1.5">
          <span className="text-[9px] md:text-[10px] font-bold tracking-widest text-muted-foreground">
            {N.t('duel_sur')}
          </span>
          <LayoutGroup id="arene-distance">
            <div ref={distances} className="flex gap-1 p-1 rounded-lg bg-card/70 border border-white/10 overflow-x-auto
                            [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist">
              {RACE_KEYS.map(k => {
                const actif = choix.length === 1 ? choix[0] === k : choix.includes(k);
                return (
                  <button key={k} role="tab" aria-selected={actif} onClick={() => choisir([k])}
                          className={`relative shrink-0 md:shrink md:flex-1 px-3 py-2 rounded-md font-bold tracking-wider text-sm md:text-base whitespace-nowrap
                                      transition-colors duration-150 ${actif ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
                    {actif && (
                      <motion.span layoutId="arene-distance-curseur" aria-hidden
                                   transition={reduit ? { duration: 0 } : RESSORT.rang}
                                   className="absolute inset-0 rounded-md bg-primary/15 border-b-2 border-primary" />
                    )}
                    <span className="relative tabular-nums">{nomCourt(k)}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>

        {/* ------------------------------------------------------- le contenu */}
        <AnimatePresence mode="wait" initial={false} custom={sens}>
          <motion.div key={discipline}
                      initial={reduit ? false : { opacity: 0, x: 14 * sens }}
                      animate={{ opacity: 1, x: 0, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                      exit={reduit ? { opacity: 0 } : { opacity: 0, x: -14 * sens, transition: { duration: DUREE.instant, ease: COUPE } }}
                      className="w-full">
            {etat === 'erreur' && !board && (
              <div className="w-full rounded-lg border border-white/10 bg-card/70 py-10 flex flex-col items-center gap-3">
                <p className="text-sm text-muted-foreground text-center">{N.t('arene_injoignable')}</p>
                <button onClick={() => void charge(discipline, true, false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card/80 border border-white/10 hover:bg-white/10
                                   text-[10px] font-bold tracking-widest text-muted-foreground transition-colors">
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden /> {N.t('arene_reessayer')}
                </button>
              </div>
            )}

            {etat === 'chargement' && !board && <Squelette />}

            {board && (
              <div className="w-full md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-4 md:items-start flex flex-col gap-3">

                {/* ======================= colonne gauche : moi, le fil, le podium */}
                <div className="flex flex-col gap-3 min-w-0">
                  {moi ? (
                    <TonDuel moi={moi} dessus={dessus} dessous={dessous} lpp={lpp}
                             echelle={board.echelle} reduit={reduit} presentDe={presentDe}
                             bouton={grosBouton} />
                  ) : (
                    <NonClasse rows={rows} moiKey={moiKey} ailleurs={ailleurs.length > 0}
                               presentDe={presentDe} bouton={grosBouton} reduit={reduit} />
                  )}

                  {ailleurs.length > 0 && (
                    <div className="w-full flex flex-col gap-1">
                      <span className="text-[9px] font-bold tracking-widest text-muted-foreground/80">
                        {N.t('duel_ailleurs')}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ailleurs.map((r: MonRang) => (
                          <button key={r.epreuve} onClick={() => choisir(r.epreuve.split('+'))}
                                  title={nomDiscipline(r.epreuve)}
                                  className="rounded-md hover:opacity-80 transition-opacity">
                            <Ecusson etage={r.etage} division={r.division} epreuve={r.epreuve} compact />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {fil.length > 0 && <Fil signaux={fil} reduit={reduit} />}

                  {avecPodium && (
                    <Podium rows={rows.slice(0, 3)} moiKey={moiKey} reduit={reduit}
                            presentDe={presentDe} actions={actions} flashs={flashs} />
                  )}

                  {bareme(board) && (
                    <p className="hidden md:block text-[9px] md:text-[10px] text-muted-foreground/70 leading-snug">
                      {N.t('duel_regle')}
                    </p>
                  )}
                </div>

                {/* ======================= colonne droite : les filtres, la liste */}
                <div className="flex flex-col gap-2 min-w-0">
                  <Filtres filtres={filtres} actif={filtre} comptes={comptes} reduit={reduit}
                           surChoix={f => { setFiltre(f); setOuvert(null); }} />

                  <div className="relative w-full rounded-lg bg-card/70 border border-white/10">
                    <div ref={listeRef}
                         className="max-h-[62dvh] md:max-h-[calc(100dvh-13rem)] court:max-h-[calc(100dvh-8rem)]
                                    overflow-y-auto overscroll-contain p-1.5">
                      {lignes.length === 0 && horsClassement.length === 0 && (
                        <div className="py-8 flex flex-col items-center gap-2">
                          <p className="text-xs text-muted-foreground text-center">
                            {rows.length === 0 ? N.t('duel_empty') : N.t('arene_personne')}
                          </p>
                          {rows.length === 0
                            ? <p className="text-[10px] text-muted-foreground/70 text-center">{N.t('duel_must')}</p>
                            : (
                              <button onClick={() => setFiltre('tous')}
                                      className="px-3 py-2 rounded-lg bg-card/80 border border-white/10 hover:bg-white/10
                                                 text-[10px] font-bold tracking-widest text-muted-foreground transition-colors">
                                {N.t('pres_tout')}
                              </button>
                            )}
                        </div>
                      )}

                      <ol className="flex flex-col gap-1">
                        <AnimatePresence initial={!reduit} mode="popLayout">
                          {lignes.map((r, i) => {
                            const k = cle(r.name);
                            const estMoi = k === moiKey;
                            const flash = flashs.get(k);
                            return (
                                <motion.li
                                  key={k}
                                  ref={estMoi ? (el: HTMLLIElement | null) => { maLigneRef.current = el; } : undefined}
                                  layout={animerLayout ? 'position' : false}
                                  transition={RESSORT.rang}
                                  {...(reduit ? {} : {
                                    initial: { opacity: 0, y: 6 },
                                    animate: { opacity: 1, y: 0, transition: { duration: DUREE.rapide, ease: COURBE.elan, delay: Math.min(i, CASCADE_MAX) * 0.022 } },
                                    exit: { opacity: 0, x: -10, transition: { duration: DUREE.instant, ease: COUPE } },
                                  })}
                                  className="list-none"
                                >
                                  <Ligne r={r} estMoi={estMoi} moi={moi} lpp={lpp}
                                         present={estMoi ? undefined : presentDe(r.name)}
                                         rival={!!moi && !estMoi && Math.abs(r.rank - moi.rank) === 1}
                                         dessusDeMoi={!!moi && r.rank === moi.rank - 1}
                                         flash={reduit ? undefined : flash}
                                         ouvert={ouvert === k}
                                         surOuvrir={() => setOuvert(o => (o === k ? null : k))}
                                         actions={actions} bouton={grosBouton} reduit={reduit} />
                                  {/* La ligne de sélection d'un championnat, sous le dernier qualifié. */}
                                  {barre?.apres === k && <LigneSelection barre={barre} />}
                                </motion.li>
                            );
                          })}
                        </AnimatePresence>
                      </ol>

                      {horsClassement.length > 0 && filtre !== 'feu' && filtre !== 'autour' && (
                        <div className={`flex flex-col gap-1 ${lignes.length ? 'mt-2 pt-2 border-t border-white/10' : ''}`}>
                          <span className="flex items-center justify-between gap-2 px-1">
                            <span className="text-[9px] md:text-[10px] font-bold tracking-widest text-emerald-300/90">
                              {N.t('pres_hors_classement')}
                            </span>
                            {/* Tous d'un geste : c'est le cas qui a fait naitre la selection
                                — six joueurs en ligne a faire entrer sur l'epreuve. */}
                            {!surInviter && horsClassement.length > 1 && (() => {
                              const noms = horsClassement.map(p => p.nom);
                              const tous = noms.every(choisi);
                              return (
                                <button onClick={() => toutBasculer(noms)} disabled={!!defiEnCours}
                                        aria-pressed={tous}
                                        className={`shrink-0 px-2 py-1 rounded-md border text-[9px] md:text-[10px] font-bold tracking-widest transition-colors
                                          ${tous ? 'bg-emerald-400/15 border-emerald-400/60 text-emerald-300'
                                                 : 'border-primary/30 text-primary/80 hover:bg-primary/15'}`}>
                                  {N.t(tous ? 'arene_aucun' : 'arene_tous_choisir')}
                                </button>
                              );
                            })()}
                          </span>
                          {horsClassement.map(p => (
                            <div key={'enligne-' + cle(p.nom)}
                                 className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 px-2 py-2 rounded-md bg-black/20">
                              <span className="font-mono text-xs text-muted-foreground/50 text-right">–</span>
                              <span className="flex flex-col min-w-0">
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-bold tracking-wide truncate text-xs md:text-sm">{p.nom}</span>
                                  <PointPresence p={p} />
                                </span>
                                <span className={`text-[9px] md:text-[10px] font-bold ${p.quoi === 'menu' ? 'text-emerald-400' : 'text-amber-400'}`}>
                                  {N.t('pres_' + p.quoi)}
                                </span>
                              </span>
                              {actions(p.nom)}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* MA PLACE, quand elle est hors de la vue : collée au bas de la
                        liste, elle dit où l'on est sans avoir à faire défiler. */}
                    <AnimatePresence>
                      {moi && maLigneDansListe && !maLigneVisible && (
                        <motion.button
                          key="ma-place"
                          onClick={allerAMaPlace}
                          initial={reduit ? { opacity: 0 } : { opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                          exit={reduit ? { opacity: 0 } : { opacity: 0, y: 12, transition: { duration: DUREE.instant, ease: COUPE } }}
                          className="absolute left-1.5 right-1.5 bottom-1.5 grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2
                                     px-2 py-2 rounded-md bg-card border border-primary/50 text-left
                                     hover:border-primary transition-colors">
                          <span className="font-mono font-bold tabular-nums text-sm text-primary text-right">{moi.rank}</span>
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-primary text-xs tracking-widest">{N.t('duel_you')}</span>
                            <Ecusson etage={moi.etage} division={moi.division} lp={moi.lp} compact />
                          </span>
                          <span className="flex items-center gap-1 text-[9px] font-bold tracking-widest text-primary/80">
                            <Crosshair className="w-3.5 h-3.5" aria-hidden /> {N.t('arene_ma_place')}
                          </span>
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>

                  {bareme(board) && (
                    <p className="md:hidden text-[9px] text-muted-foreground/70 text-center leading-snug px-2">
                      {N.t('duel_regle')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* LA BARRE DE LA SELECTION : collee au bas de l'ecran tant qu'il y a
          quelqu'un de coche. Sticky et pas fixed : le flou du fond enferme les
          `fixed` dans ce calque, qui defile. */}
      {!surInviter && selection.length > 0 && (
        <div className="sticky bottom-0 z-10 w-full max-w-lg md:max-w-4xl mx-auto mt-auto pt-2
                        pb-[max(env(safe-area-inset-bottom),0.25rem)] bg-gradient-to-t from-black via-black/95 to-transparent">
          <div className="flex flex-col gap-1.5 rounded-lg border border-primary/40 bg-card/95 p-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex-1 min-w-0 truncate text-[10px] md:text-xs font-bold text-foreground">
                {selection.join(', ')}
              </span>
              <button onClick={() => setSelection([])} disabled={!!defiEnCours}
                      aria-label={N.t('arene_vider')} title={N.t('arene_vider')}
                      className="shrink-0 p-1.5 rounded-md border border-white/10 text-muted-foreground hover:bg-white/10">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <button data-son="propre" onClick={() => void defierLaSelection()} disabled={!!defiEnCours}
                    className={`w-full py-3 rounded-lg font-black font-display text-base md:text-lg tracking-widest ${clignote === '*' ? 'clignote-arcade' : ''}
                               text-background bg-primary hover:bg-primary/90 transition-all
                               border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1
                               disabled:opacity-60 flex items-center justify-center gap-2 min-w-0`}>
              {defiEnCours && clignote === null ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Swords className="w-4 h-4 shrink-0" />}
              <span className="truncate">
                {selection.length === 1
                  ? N.t('arene_defier_nom', { nom: selection[0] })
                  : N.t('arene_defier_n', { n: String(selection.length) })}
              </span>
            </button>
            <span className="text-center text-[9px] text-muted-foreground/80 leading-snug">
              {selection.length >= MAX_CIBLES_DEFI
                ? N.t('defi_max', { n: MAX_CIBLES_DEFI })
                : N.t('arene_selection_aide')}
            </span>
          </div>
        </div>
      )}

      {voirRecruteurs && <Recruteurs onClose={() => setVoirRecruteurs(false)} />}
      {voirNations && <Nations onClose={() => setVoirNations(false)} />}
    </motion.div>
  );
}

const bareme = (b: DuelBoard | null) => !!b?.bareme;

/** La durée du clignotement d'arcade (index.css, .clignote-arcade : 3 × 0,12 s). */
export const DUREE_CLIGNOTEMENT_MS = 360;
export function attendreClignotement(reduit: boolean): Promise<void> {
  return new Promise(r => setTimeout(r, reduit ? 0 : DUREE_CLIGNOTEMENT_MS));
}

/* =================================================================== pièces */

/** Les places gagnées ou perdues depuis la dernière visite. */
function Mouvement({ move, reduit }: { move: number; reduit: boolean }) {
  const { N } = SprinterApp;
  if (!move) return <span className="w-6 shrink-0" aria-hidden />;
  const monte = move > 0;
  return (
    <motion.span
      initial={reduit ? false : { opacity: 0, y: monte ? 5 : -5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DUREE.base, ease: COURBE.elan }}
      className={`w-6 shrink-0 flex items-center justify-center font-mono text-[10px] font-bold tabular-nums
                  ${monte ? 'text-emerald-400' : 'text-destructive'}`}>
      {monte ? <ChevronUp className="w-3 h-3 -mr-0.5" aria-hidden /> : <ChevronDown className="w-3 h-3 -mr-0.5" aria-hidden />}
      <span aria-hidden>{Math.abs(move)}</span>
      <span className="sr-only">{N.t(monte ? 'duel_monte_a11y' : 'duel_descend_a11y', { n: String(Math.abs(move)) })}</span>
    </motion.span>
  );
}

/** Une jauge en scaleX — la largeur ne bouge jamais, seule la transformation. */
function Jauge({ part, reduit, label, max, valeur }: {
  part: number; reduit: boolean; label: string; max: number; valeur: number;
}) {
  return (
    <div className="h-1.5 rounded-full bg-black/40 overflow-hidden" role="progressbar"
         aria-valuemin={0} aria-valuemax={max} aria-valuenow={valeur} aria-label={label}>
      <motion.span className="block h-full w-full bg-primary rounded-full origin-left"
                   initial={reduit ? false : { scaleX: 0 }}
                   animate={{ scaleX: Math.max(0, Math.min(1, part)) }}
                   transition={reduit ? { duration: 0 } : { ...RESSORT.jauge, delay: 0.15 }} />
    </div>
  );
}

/**
 * TON PROCHAIN DUEL — la place du joueur, serrée entre ses deux voisins.
 *
 * C'est la question qu'on vient poser au classement : qui je peux passer, qui
 * peut me passer, et de combien. Le rail sous les trois noms place le joueur
 * entre les deux, à l'échelle des points : plus le point colle à droite, plus
 * le dépassement est proche.
 */
function TonDuel({ moi, dessus, dessous, lpp, echelle, reduit, presentDe, bouton }: {
  moi: DuelRow; dessus: DuelRow | null; dessous: DuelRow | null; lpp: number;
  echelle: DuelBoard['echelle']; reduit: boolean;
  presentDe: (nom: string) => Present | undefined;
  bouton: (nom: string) => React.ReactNode;
}) {
  const { N } = SprinterApp;
  const gHaut = dessus ? ecart(dessus, moi, lpp) : null;
  const gBas = dessous ? ecart(moi, dessous, lpp) : null;
  // La position sur le rail, entre celui du dessous (0) et celui du dessus (1).
  let pos: number | null = null;
  if (dessus && dessous) {
    const bas = pointsAbsolus(dessous, lpp), haut = pointsAbsolus(dessus, lpp), m = pointsAbsolus(moi, lpp);
    pos = haut > bas ? (m - bas) / (haut - bas) : 0.5;
  }
  const cible = dessus || dessous;
  const legende = moi.etage === 'legende';
  const ecartTexte = (g: number | null, cleTxt: string) =>
    g == null ? null : g === 0 ? N.t('arene_egalite') : N.t(cleTxt, { n: String(g) });

  return (
    <motion.section
      {...(reduit ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 },
           transition: { duration: DUREE.base, ease: COURBE.elan, delay: 0.06 } })}
      aria-label={N.t('arene_ton_duel')}
      className="w-full rounded-lg border border-primary/40 bg-primary/[0.07] p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] md:text-[10px] font-bold tracking-[0.2em] text-primary/90">{N.t('arene_ton_duel')}</span>
        {SERIE_OUVERTE && (
          <span className="flex items-center gap-2 min-w-0">
            <Flamme serie={moi.serie} />
            <Sursis fin={moi.serie_fin} />
            <Approche serie={moi.serie} />
            <MeilleureSerie max={moi.serie_max} serie={moi.serie} />
          </span>
        )}
      </div>

      {/* L'échelle locale : au-dessus, moi, en dessous. */}
      <div className="flex flex-col gap-1">
        {dessus && (
          <Voisin r={dessus} etiquette={N.t('arene_a_battre')} ecart={ecartTexte(gHaut, 'arene_ecart_dessus')}
                  sens="haut" present={presentDe(dessus.name)} />
        )}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-1.5">
          <span className="font-display font-black text-4xl leading-none text-primary tabular-nums min-w-[2.5ch] text-right">
            {moi.rank}
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-primary tracking-widest text-sm">{N.t('duel_you')}</span>
              <Ecusson etage={moi.etage} division={moi.division} />
              <Mouvement move={moi.move || 0} reduit={reduit} />
            </span>
            <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
              {N.t('duel_record', { v: moi.wins, d: moi.losses, n: moi.draws })}
              {tauxVictoire(moi) != null && <> · {tauxVictoire(moi)} %</>}
            </span>
          </div>
        </div>
        {dessous && (
          <Voisin r={dessous} etiquette={N.t('arene_menace')} ecart={ecartTexte(gBas, 'arene_ecart_dessous')}
                  sens="bas" present={presentDe(dessous.name)} />
        )}
      </div>

      {/* Le rail de tension : où je suis entre les deux. */}
      {pos != null && (
        <div className="relative h-4" aria-hidden>
          <span className="absolute left-0 right-0 top-1/2 h-px bg-white/15" />
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-muted-foreground/60" />
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-foreground/70" />
          <motion.span className="absolute inset-0"
                       initial={reduit ? false : { x: '0%' }}
                       animate={{ x: `${Math.round(Math.max(0, Math.min(1, pos)) * 100)}%` }}
                       transition={reduit ? { duration: 0 } : { ...RESSORT.jauge, delay: 0.2 }}>
            <span className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary
                             ring-2 ring-background" />
          </motion.span>
        </div>
      )}

      {/* La progression vers la division suivante, telle que le serveur la mesure. */}
      {echelle && !legende && (
        <div className="flex flex-col gap-1">
          <Jauge part={moi.lp / echelle.lp_par_palier} reduit={reduit}
                 label={nomDuRang(moi.etage, moi.division)} max={echelle.lp_par_palier} valeur={moi.lp} />
          <span className="font-mono text-[9px] text-primary/80 tabular-nums text-right">
            {N.t('duel_reste', { n: `${Math.max(0, echelle.lp_par_palier - moi.lp)} ${N.t('duel_lp')}` })}
          </span>
        </div>
      )}
      {legende && (
        <span className="font-mono text-[9px] text-primary/80 tabular-nums text-right">{moi.lp} {N.t('duel_lp')}</span>
      )}

      {!dessus && <p className="text-[10px] text-muted-foreground leading-snug">{N.t('arene_en_tete')}</p>}
      {cible && bouton(cible.name)}
    </motion.section>
  );
}

function Voisin({ r, etiquette, ecart: texte, sens, present }: {
  r: DuelRow; etiquette: string; ecart: string | null; sens: 'haut' | 'bas'; present?: Present;
}) {
  const haut = sens === 'haut';
  return (
    <div className={`grid grid-cols-[2.5ch_minmax(0,1fr)_auto] items-center gap-3 px-0.5 ${haut ? '' : 'opacity-80'}`}>
      <span className="font-mono font-bold text-sm tabular-nums text-muted-foreground text-right">{r.rank}</span>
      <span className="flex flex-col min-w-0">
        <span className={`text-[8px] font-bold tracking-[0.2em] ${haut ? 'text-foreground/70' : 'text-destructive/80'}`}>
          {haut ? <ArrowUp className="inline w-2.5 h-2.5 -mt-px mr-0.5" aria-hidden /> : <ArrowDown className="inline w-2.5 h-2.5 -mt-px mr-0.5" aria-hidden />}
          {etiquette}
        </span>
        <span className="flex items-center gap-1.5 min-w-0">
          <Drapeau pays={r.pays} className="text-[12px]" />
          <span className="font-bold text-xs truncate">{r.name}</span>
          <PointPresence p={present} />
          {SERIE_OUVERTE && <Flamme serie={r.serie} />}
        </span>
      </span>
      {texte && <span className="font-mono text-[10px] tabular-nums text-muted-foreground text-right whitespace-nowrap">{texte}</span>}
    </div>
  );
}

/** Pas classé sur cette distance : l'entrée la plus courte, un adversaire proposé. */
function NonClasse({ rows, moiKey, ailleurs, presentDe, bouton, reduit }: {
  rows: DuelRow[]; moiKey: string; ailleurs: boolean;
  presentDe: (nom: string) => Present | undefined;
  bouton: (nom: string) => React.ReactNode; reduit: boolean;
}) {
  const { N } = SprinterApp;
  const p = adversairePropose(rows, moiKey, n => presentDe(n)?.quoi === 'menu');
  return (
    <motion.section
      {...(reduit ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 },
           transition: { duration: DUREE.base, ease: COURBE.elan, delay: 0.06 } })}
      className="w-full rounded-lg border border-white/10 bg-black/25 p-3 flex flex-col gap-2.5">
      <p className="text-[10px] md:text-xs text-muted-foreground">
        {N.t(ailleurs ? 'duel_unranked_ici' : 'duel_unranked')}
      </p>
      {p && (
        <>
          <div className="flex flex-col gap-0.5">
            <span className="text-[8px] font-bold tracking-[0.2em] text-muted-foreground/80">{N.t('arene_propose')}</span>
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-sm tabular-nums text-muted-foreground">{p.rank}</span>
              <Drapeau pays={p.pays} className="text-[12px]" />
              <span className="font-bold text-sm truncate">{p.name}</span>
              <PointPresence p={presentDe(p.name)} />
              <Ecusson etage={p.etage} division={p.division} compact />
            </span>
          </div>
          {bouton(p.name)}
        </>
      )}
    </motion.section>
  );
}

/** ÇA BOUGE — ce qui change, vu sur les vraies données. */
function Fil({ signaux: liste, reduit }: { signaux: Signal[]; reduit: boolean }) {
  const { N } = SprinterApp;
  const frais = liste.some(s => s.type === 'passe');
  return (
    <div className="w-full flex items-center gap-2 min-w-0" aria-live="polite">
      <span className="shrink-0 flex items-center gap-1.5 text-[9px] font-bold tracking-[0.2em] text-muted-foreground">
        <span className="relative inline-flex w-1.5 h-1.5">
          {frais && <span className="absolute inset-0 rounded-full bg-primary opacity-60 animate-ping motion-reduce:hidden" />}
          <span className={`relative w-1.5 h-1.5 rounded-full ${frais ? 'bg-primary' : 'bg-white/30'}`} />
        </span>
        {N.t('arene_ca_bouge')}
      </span>
      <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <AnimatePresence initial={false}>
          {liste.map(s => {
            const k = s.type + ('nom' in s ? cle(s.nom) : '') + ('at' in s ? s.at : '');
            return (
              <motion.span key={k}
                           layout={reduit ? false : 'position'}
                           initial={reduit ? { opacity: 0 } : { opacity: 0, x: -8 }}
                           animate={{ opacity: 1, x: 0, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                           exit={{ opacity: 0, transition: { duration: DUREE.instant } }}
                           className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md border
                                       font-mono text-[9px] md:text-[10px] font-bold tracking-wide tabular-nums whitespace-nowrap
                                       ${s.type === 'passe' ? 'border-primary/40 text-primary bg-primary/10'
                                         : 'border-white/10 text-foreground/80 bg-black/25'}`}>
                {s.type === 'passe' && <><ArrowUp className="w-3 h-3" aria-hidden />{N.t('arene_passe', { nom: s.nom, r: N.ord(s.rang) })}</>}
                {s.type === 'monte' && <><ChevronUp className="w-3 h-3 text-emerald-400" aria-hidden />{N.t('arene_monte', { nom: s.nom, n: String(s.n) })}</>}
                {s.type === 'feu' && <><Flamme serie={s.serie} /><span className="text-foreground/80">{s.nom}</span></>}
                {s.type === 'dispo' && <><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden />
                  {s.n === 1 ? N.t('arene_dispo_1') : N.t('arene_dispo', { n: String(s.n) })}</>}
              </motion.span>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * LE PODIUM — trois socles de hauteurs différentes, pas trois cartes.
 * L'ordre visuel est celui d'une remise de médailles : 2, 1, 3.
 */
function Podium({ rows, moiKey, reduit, presentDe, actions, flashs }: {
  rows: DuelRow[]; moiKey: string; reduit: boolean;
  presentDe: (nom: string) => Present | undefined;
  actions: (nom: string) => React.ReactNode;
  flashs: Map<string, { d: number; id: number }>;
}) {
  const { N } = SprinterApp;
  const ordre = [rows[1], rows[0], rows[2]].filter(Boolean) as DuelRow[];
  const hauteur: Record<number, string> = { 1: 'h-[4.5rem]', 2: 'h-14', 3: 'h-11' };
  const delai: Record<number, number> = { 1: 0.16, 2: 0.1, 3: 0.22 };
  return (
    <section aria-label={N.t('arene_podium')} className="w-full flex flex-col gap-1.5">
      <span className="text-[9px] font-bold tracking-[0.2em] text-muted-foreground">{N.t('arene_podium')}</span>
      <LayoutGroup id="arene-podium">
        <ol className="grid grid-cols-3 items-end gap-1.5">
          {ordre.map(r => {
            const couleur = COULEURS_MEDAILLE[r.rank - 1] || COULEURS_MEDAILLE[2];
            const estMoi = cle(r.name) === moiKey;
            const flash = flashs.get(cle(r.name));
            return (
              <motion.li key={cle(r.name)} layout={reduit ? false : 'position'} transition={RESSORT.rang}
                         className="list-none flex flex-col min-w-0">
                <motion.div
                  {...(reduit ? {} : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 },
                       transition: { duration: DUREE.base, ease: COURBE.elan, delay: delai[r.rank] + 0.12 } })}
                  className="flex flex-col items-center gap-1 px-1 pb-1.5 min-w-0 w-full">
                  <span className="flex items-center gap-1 min-w-0 max-w-full">
                    <Drapeau pays={r.pays} className="text-[12px]" />
                    <span className={`font-display font-black text-xs md:text-sm truncate ${estMoi ? 'text-primary' : 'text-foreground'}`}>
                      {r.name}
                    </span>
                    <PointPresence p={estMoi ? undefined : presentDe(r.name)} />
                  </span>
                  <span className="flex items-center gap-1 flex-wrap justify-center">
                    <Ecusson etage={r.etage} division={r.division} lp={r.lp} compact />
                  </span>
                  <span className="font-mono text-[9px] text-muted-foreground tabular-nums">
                    {N.t('duel_record', { v: r.wins, d: r.losses, n: r.draws })}
                  </span>
                  {SERIE_OUVERTE && <Flamme serie={r.serie} />}
                </motion.div>
                <motion.div
                  {...(reduit ? {} : { initial: { scaleY: 0 }, animate: { scaleY: 1 },
                       transition: { duration: DUREE.base, ease: COURBE.elan, delay: delai[r.rank] } })}
                  className={`relative origin-bottom ${hauteur[r.rank]} rounded-t-md border-t-2 bg-white/[0.04]
                              ${estMoi ? 'ring-1 ring-primary/60' : ''} flex items-start justify-between px-2 pt-1 overflow-hidden`}
                  style={{ borderTopColor: couleur }}>
                  {flash && (
                    <motion.span key={flash.id} aria-hidden className="absolute inset-0"
                                 style={{ background: flash.d > 0 ? 'rgb(52 211 153 / 0.35)' : 'rgb(239 68 68 / 0.3)' }}
                                 initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.1, ease: COURBE.sortie }} />
                  )}
                  <span className="relative font-display font-black text-2xl md:text-3xl leading-none tabular-nums" style={{ color: couleur }}>
                    {r.rank}
                  </span>
                  {!estMoi && <span className="relative mt-0.5">{actions(r.name)}</span>}
                </motion.div>
              </motion.li>
            );
          })}
        </ol>
      </LayoutGroup>
    </section>
  );
}

/** Les filtres, un curseur qui glisse de l'un à l'autre. */
function Filtres({ filtres, actif, comptes, surChoix, reduit }: {
  filtres: Filtre[]; actif: Filtre; comptes: Record<Filtre, number>;
  surChoix: (f: Filtre) => void; reduit: boolean;
}) {
  const { N } = SprinterApp;
  const nom: Record<Filtre, string> = {
    tous: N.t('arene_tous'), autour: N.t('arene_autour'), enligne: N.t('pres_filtre'), feu: N.t('arene_feu'),
  };
  return (
    <LayoutGroup id="arene-filtres">
      <div role="group" aria-label={N.t('arene_filtres_a11y')}
           className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filtres.map(f => {
          const on = f === actif;
          const vide = comptes[f] === 0 && f !== 'tous';
          return (
            <button key={f} onClick={() => surChoix(f)} aria-pressed={on} disabled={vide && !on}
                    className={`relative shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border
                                text-[9px] md:text-[10px] font-bold tracking-widest transition-colors duration-150
                                disabled:opacity-35 disabled:cursor-default
                                ${on ? 'border-primary/50 text-primary' : 'border-white/10 text-muted-foreground hover:text-foreground hover:bg-white/5'}`}>
              {on && (
                <motion.span layoutId="arene-filtre-curseur" aria-hidden
                             transition={reduit ? { duration: 0 } : RESSORT.rang}
                             className="absolute inset-0 rounded-md bg-primary/12" />
              )}
              {f === 'enligne' && <span className={`relative w-1.5 h-1.5 rounded-full ${comptes.enligne ? 'bg-emerald-400' : 'bg-white/25'}`} />}
              <span className="relative">{nom[f]}</span>
              {f !== 'tous' && <span className="relative font-mono tabular-nums opacity-80">{comptes[f]}</span>}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/**
 * Une ligne du classement, et son détail quand on la touche.
 *
 * Le nom est un bouton (il ouvre le détail), l'épée en est un autre (elle
 * lance le duel) : deux gestes, deux cibles, pas de bouton dans un bouton.
 */
function Ligne({ r, estMoi, moi, lpp, present, rival, dessusDeMoi, flash, ouvert, surOuvrir, actions, bouton, reduit }: {
  r: DuelRow; estMoi: boolean; moi: DuelRow | null; lpp: number; present?: Present;
  rival: boolean; dessusDeMoi: boolean; flash?: { d: number; id: number };
  ouvert: boolean; surOuvrir: () => void;
  actions: (nom: string) => React.ReactNode; bouton: (nom: string) => React.ReactNode; reduit: boolean;
}) {
  const { N } = SprinterApp;
  const taux = tauxVictoire(r);
  const g = moi && !estMoi ? ecart(r, moi, lpp) : null;
  return (
    <div className={`group relative rounded-md border transition-colors duration-150
                     ${estMoi ? 'bg-primary/[0.12] border-primary/45'
                       : ouvert ? 'bg-white/[0.05] border-white/15'
                       : 'bg-black/20 border-transparent hover:bg-white/[0.04]'}`}>
      {/* La règle de gauche : visible pour les deux rivaux directs, et au survol. */}
      <span aria-hidden
            className={`absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full origin-center transition-transform duration-150
                        ${rival ? (dessusDeMoi ? 'bg-foreground/70' : 'bg-destructive/70') : 'bg-primary/70'}
                        ${rival || estMoi ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'}
                        ${estMoi ? '!bg-primary' : ''}`} />
      {flash && (
        <motion.span key={flash.id} aria-hidden className="absolute inset-0 rounded-md pointer-events-none"
                     style={{ background: flash.d > 0 ? 'rgb(52 211 153 / 0.22)' : 'rgb(239 68 68 / 0.2)' }}
                     initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.1, ease: COURBE.sortie }} />
      )}
      <div className="relative grid grid-cols-[2rem_1.5rem_minmax(0,1fr)_auto_auto] items-center gap-1.5 md:gap-2 pl-2 pr-1.5 py-1.5">
        <span className={`font-mono font-bold tabular-nums text-sm text-right ${estMoi ? 'text-primary' : 'text-muted-foreground'}`}>
          {r.rank}
        </span>
        <Mouvement move={r.move || 0} reduit={reduit} />
        <button onClick={surOuvrir} aria-expanded={ouvert}
                aria-label={N.t('arene_detail_a11y', { nom: r.name })}
                className="flex flex-col min-w-0 gap-0.5 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60 rounded-sm">
          <span className="flex items-center gap-1.5 min-w-0">
            <Drapeau pays={r.pays} className="text-[13px]" />
            <span className={`font-bold tracking-wide truncate text-xs md:text-sm ${estMoi ? 'text-primary' : 'text-foreground'}`}>
              {r.name}
            </span>
            <PointPresence p={present} />
            {SERIE_OUVERTE && <Flamme serie={r.serie} />}
          </span>
          <span className="flex items-center gap-1.5 min-w-0">
            <Medaille m={r.medaille} />
            <Ecusson etage={r.etage} division={r.division} lp={r.lp} compact />
            {present && (
              <span className={`text-[9px] md:text-[10px] font-bold shrink-0 ${present.quoi === 'menu' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {N.t('pres_' + present.quoi)}
              </span>
            )}
            {rival && (
              <span className={`text-[8px] font-bold tracking-[0.18em] shrink-0 ${dessusDeMoi ? 'text-foreground/70' : 'text-destructive/80'}`}>
                {N.t(dessusDeMoi ? 'arene_a_battre' : 'arene_menace')}
              </span>
            )}
          </span>
        </button>
        <span className="hidden sm:flex flex-col items-end font-mono tabular-nums leading-tight">
          <span className="text-[10px] text-foreground/80">{N.t('duel_record', { v: r.wins, d: r.losses, n: r.draws })}</span>
          {taux != null && <span className="text-[9px] text-muted-foreground">{taux} %</span>}
        </span>
        {estMoi ? <span className="w-8" aria-hidden /> : actions(r.name)}
      </div>

      <AnimatePresence initial={false}>
        {ouvert && (
          <motion.div key="detail"
                      initial={reduit ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                      exit={{ opacity: 0, transition: { duration: DUREE.instant, ease: COUPE } }}
                      className="relative px-2 pb-2 flex flex-col gap-2">
            <dl className="grid grid-cols-2 gap-px rounded-md overflow-hidden bg-white/10">
              <Stat t={N.t('arene_bilan')} v={N.t('duel_record', { v: r.wins, d: r.losses, n: r.draws })} />
              <Stat t={N.t('arene_taux')} v={taux != null ? `${taux} %` : '—'} />
              <Stat t={N.t('arene_lances')} v={`${r.launched ?? 0} · ${r.received ?? 0}`} />
              <Stat t={N.t('arene_dernier')}
                    v={r.last_delta ? `${r.last_delta > 0 ? '+' : '−'}${Math.abs(r.last_delta)} ${N.t('duel_lp')}` : '—'}
                    ton={r.last_delta > 0 ? 'text-emerald-400' : r.last_delta < 0 ? 'text-destructive' : undefined} />
            </dl>
            {SERIE_OUVERTE && ((r.serie || 0) > 0 || (r.serie_max || 0) > 0) && (
              <div className="flex items-center gap-2 font-mono text-[9px] tracking-widest text-muted-foreground tabular-nums">
                <span className="font-bold">{N.t('arene_serie')}</span>
                <span>×{r.serie || 0}</span>
                <MeilleureSerie max={r.serie_max} serie={r.serie} />
              </div>
            )}
            {g != null && (
              <p className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {g === 0 ? N.t('arene_egalite') : g > 0 ? N.t('arene_lui_devant', { n: String(g) }) : N.t('arene_toi_devant', { n: String(-g) })}
              </p>
            )}
            <Palmares nom={r.name} />
            {!estMoi && bouton(r.name)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ t, v, ton }: { t: string; v: string; ton?: string }) {
  return (
    <div className="bg-card px-2 py-1.5 flex flex-col gap-0.5 min-w-0">
      <dt className="text-[8px] font-bold tracking-[0.18em] text-muted-foreground truncate">{t}</dt>
      <dd className={`font-mono text-xs font-bold tabular-nums truncate ${ton || 'text-foreground'}`}>{v}</dd>
    </div>
  );
}

/** Le chargement a la forme de ce qui arrive : une carte, un podium, des lignes. */
function Squelette() {
  const bloc = 'bg-white/[0.06] rounded-md animate-pulse motion-reduce:animate-none';
  return (
    <div className="w-full md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-4 flex flex-col gap-3" aria-busy="true">
      <span className="sr-only">{SprinterApp.N.t('loading_ranks')}</span>
      <div className="flex flex-col gap-3">
        <div className={`${bloc} h-44`} />
        <div className="grid grid-cols-3 items-end gap-1.5">
          <div className={`${bloc} h-24`} /><div className={`${bloc} h-28`} /><div className={`${bloc} h-20`} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <div className={`${bloc} h-7 w-3/4`} />
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className={`${bloc} h-11`} style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
    </div>
  );
}

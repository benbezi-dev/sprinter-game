import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy } from 'lucide-react';
import { RESSORT, SURGISSEMENT } from '@/lib/mouvement';
import { SprinterApp } from '@/game/engine';
import '@/game/sauts-mots.js'; // les mots des sauts, hors de la table commune
import { EST_TEST } from '@/game/canal';
import { MascotteFin } from '@/components/MascotteFin';
import { RECORDS, ESSAIS, lireVent, homologable } from '@/game/longueur.js';
import { RECORDS as RECORDS_TRIPLE } from '@/game/triple.js';
import { STYLES_LONGUEUR, STYLES_TRIPLE } from '@/game/sauts-profils.js';
import { essaiTripleAdversaire } from '@/game/triple-jeu.js';
import { PLATEAU_TRIPLE } from '@/game/triple-jeu.js';
import { recitDe } from '@/game/sauts-recits.js';
import {
  lireMemoire, ecrireMemoire, apresConcours, CarteEtape, Drapeau, BoutonsFin, prenom,
  type MemoireSaut,
} from './sauts-commun';
import { Cartouche, Insigne, VITRE } from './sauts-habillage';
import { DanseAuSautoir } from './RaceHUD';
import { ImpactSaut, type CoupSaut } from './ImpactSaut';
import { VerdictPlanche } from './VerdictPlanche';
import {
  PLATEAU, nouveauConcours, avancerJusquAuJoueur, inscrire, classement, aQui, tirerVent,
  joueurEnLice, placeDuJoueur, meilleur, tours,
} from '@/game/longueur-jeu.js';
import {
  armerConcoursSaut, appelerSauteur, mettreAuRepos, rangerConcoursSaut, ecouterSaut, etatSaut, celebrer,
  faireSauterAdversaire,
} from '@/game/longueur-course.js';

/**
 * LE CONCOURS DE SAUT EN LONGUEUR — ET DE TRIPLE SAUT.
 *
 * Le saut se joue dans le stade, sur le moteur de Sprinter : cet ecran ne
 * dessine pas l'athlete, il tient le CONCOURS — l'ordre de passage, les
 * adversaires qui sautent avant toi, la minute, le tableau, la coupe apres le
 * troisieme essai, le podium. C'est ce qu'on voit sur le tableau d'affichage
 * d'un stade, et rien de plus : tout ce qui se lit sur la piste (l'angle, la
 * planche, l'empreinte, le drapeau du juge) y reste.
 *
 * Il se pose PAR-DESSUS la piste, transparent, et ne prend jamais les appuis :
 * les paves de course sont en dessous, et ce sont eux qui sautent.
 */

export type Epreuve = 'longueur' | 'triple';

/**
 * CE QUI DISTINGUE LES DEUX EPREUVES A L'ECRAN, et rien d'autre : le nom, le
 * plateau, le record, les quatre gestes, la memoire. Le concours lui-meme —
 * l'ordre de passage, la minute, la coupe, le podium — est le meme, parce
 * que le reglement est le meme.
 */
const EPREUVES = {
  longueur: {
    titre: 'disc_longueur', cle: 'sprinter.longueur.v1', plateau: PLATEAU, record: RECORDS.hommes,
    aide: ['saut_aide_1', 'saut_aide_2', 'saut_aide_3', 'saut_aide_4'],
  },
  triple: {
    titre: 'disc_triple', cle: 'sprinter.triple.v1', plateau: PLATEAU_TRIPLE, record: RECORDS_TRIPLE.hommes,
    aide: ['triple_aide_1', 'triple_aide_2', 'triple_aide_3', 'triple_aide_4'],
  },
} as const;

type Memoire = MemoireSaut;

/**
 * Les finalistes de chaque etape. Les sept noms du plateau de Sprinter, et
 * quatre de plus aux grands championnats, ou la finale se saute a douze.
 * Inventes, comme partout ailleurs dans le jeu.
 */
const RENFORTS: Record<number, string[]> = {
  3: ['Tomas Weit', 'Kofi Salto', 'Juan Brinco', 'Aki Hane'],
  4: ['Zane Orbit', 'Milo Vaux', 'Dario Luce', 'Kenji Sora'],
};
function nomsDe(etape: number): string[] {
  const L = SprinterApp.LEVELS[etape];
  return [...((L && L.names) || []), ...(RENFORTS[etape] || [])];
}

const virgule = (m: number) => m.toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.');

type Essai = { mordu: boolean; marque: number | null; metres: number; vent: number;
               raison?: string | null; ramene?: string; ciseau?: boolean; ecart?: number;
               angle?: number; vElan?: number; passe?: boolean; bonds?: number[];
               // le ramene (sauts-ramene.js) : deux pieds ou decale, la chute, le gain
               variante?: 'deux' | 'decale' | null; chute?: 'arriere' | 'cote' | null; bonus?: number };
type Fait = { index: number; nom: string; tour: number; essai: Essai };

/**
 * LE SAUT QU'ON MONTRE parmi ceux des autres, a chaque passage (27/11) : le
 * plus long, comme la television ; tous mordus, le dernier. Un seul : douze
 * sauts entiers entre deux essais du joueur, c'est un concours qu'on regarde
 * au lieu de le jouer.
 */
function sautAMontrer(faits: Fait[]): number {
  let k = -1;
  faits.forEach((f, i) => { if (!f.essai.mordu && (k < 0 || f.essai.metres > faits[k].essai.metres)) k = i; });
  return k >= 0 ? k : faits.length - 1;
}

type Proprietes = {
  epreuve?: Epreuve; etape: number; carriere: boolean;
  onQuitter: () => void; onSuivant: () => void; onRejouer: () => void; onCarriere: () => void;
};

/**
 * Un concours, lance depuis l'accueil de Jumper : a l'etape donnee, dans la
 * carriere ou en one shot. Le choix de l'etape vit dans l'accueil, comme dans
 * Sprinter.
 */
export function Longueur({ epreuve = 'longueur', etape, carriere, onQuitter, onSuivant, onRejouer, onCarriere }: Proprietes) {
  const cfg = EPREUVES[epreuve];
  const [memoire, setMemoire] = useState<Memoire>(() => lireMemoire(cfg.cle));
  return (
    <Concours epreuve={epreuve} etape={etape} carriere={carriere} accent="rgb(var(--primaire-rgb))" memoire={memoire}
              onMemoire={(m) => { setMemoire(m); ecrireMemoire(cfg.cle, m); }}
              onSuivant={onSuivant} onRejouer={onRejouer} onCarriere={onCarriere} onQuitter={onQuitter} />
  );
}

/* --------------------------------------------------------- le concours */

type Temps = 'carte' | 'autres' | 'toi' | 'coupe' | 'fin';

function Concours({ epreuve, etape, carriere, accent, memoire, onMemoire, onSuivant, onRejouer, onCarriere, onQuitter }: {
  epreuve: Epreuve; etape: number; carriere: boolean; accent: string; memoire: Memoire;
  onMemoire: (m: Memoire) => void; onSuivant: () => void; onRejouer: () => void; onCarriere: () => void;
  onQuitter: () => void;
}) {
  const { N } = SprinterApp;
  const cfg = EPREUVES[epreuve];
  // Le concours vient d'un module JavaScript : on le tient pour ce qu'il est.
  const c = useRef<any>(nouveauConcours({
    etape, noms: nomsDe(etape), joueur: N.t('you'), plateau: cfg.plateau as any,
    // les styles des adversaires (sauts-profils.js) : ceux de l'epreuve
    styles: epreuve === 'triple' ? STYLES_TRIPLE : STYLES_LONGUEUR,
  }));
  if (epreuve === 'triple') c.current.essai = essaiTripleAdversaire;
  // LA CARTE D'ABORD : l'etape se presente, le favori s'annonce, puis le
  // concours commence.
  const [temps, setTemps] = useState<Temps>('carte');
  const carte = useRef<null | { rival: string; annonce: string; lignes: string[] }>(null);
  if (!carte.current) {
    const fav = c.current.athletes.filter((a: any) => !a.joueur).sort((a: any, b: any) => b.niveau - a.niveau)[0];
    carte.current = fav
      ? { rival: fav.nom, annonce: `${virgule(Math.floor(fav.niveau * 100) / 100)} m`,
          lignes: recitDe(etape, N.getLang(), prenom(fav.nom)) }
      : { rival: '', annonce: '', lignes: [] };
  }
  const [file, setFile] = useState<Fait[]>([]);
  const [vus, setVus] = useState(0);
  // le saut d'un adversaire montre en entier (longueur-course.js, faireSauterAdversaire)
  const [vedette, setVedette] = useState(-1);
  const [enSaut, setEnSaut] = useState(false);
  const vedetteVue = useRef(false);
  const [, rafraichir] = useState(0);
  const [annonce, setAnnonce] = useState<null | { sorte: string; texte: string; sous?: string; couleur: string; m?: number }>(null);
  const [coup, setCoup] = useState<CoupSaut | null>(null);   // MONSTER KICK, BEAST MODE (ImpactSaut.tsx)
  const [live, setLive] = useState<{ phase: string; v: number; angle: number | null; horloge: number } | null>(null);
  // (la danse au sautoir, 8/12 : le gros plan ne se cache pas sous la marque ni sous le tableau ; `live` redessine l'ecran)
  const danse = temps === 'toi' && !!(SprinterApp.G.player && SprinterApp.G.player.danseFete);
  const [planche, setPlanche] = useState(false);   // le gros plan sur la planche (VerdictPlanche.tsx)
  const [record, setRecord] = useState<null | { m: number; vent: number; ok: boolean; avant: number | null }>(null);
  const coupeVue = useRef(false);
  const quitte = useRef(false);
  // Les rappels du concours vivent plus longtemps qu'un rendu : ils lisent la
  // memoire par une reference, sans quoi un record retenu pendant l'essai
  // serait ecrase par la memoire d'avant a la fin du concours.
  const memoireRef = useRef(memoire);
  memoireRef.current = memoire;

  const joueur = c.current.athletes.findIndex((a: any) => a.joueur);
  const cl = classement(c.current);

  /* --- l'armement du stade, et son rangement --- */
  useEffect(() => {
    armerConcoursSaut(etape, epreuve, c.current.athletes.filter((a: any) => !a.joueur).map((a: any) => a.nom));
    return () => { if (!quitte.current) rangerConcoursSaut(); };
  }, [etape, epreuve]);

  /* --- faire sauter les autres jusqu'a toi --- */
  const avancerRef = useRef<() => void>(() => {});
  const avancer = useCallback(() => avancerRef.current(), []);
  avancerRef.current = () => {
    const C = c.current;
    // LA COUPE, annoncee une fois : qualifie ou non pour les trois derniers.
    if (C.coupe && !coupeVue.current && C.athletes.length > ESSAIS.qualifies) {
      coupeVue.current = true;
      setTemps('coupe');
      return;
    }
    const faits = avancerJusquAuJoueur(C, Math.random) as Fait[];
    if (faits.length) {
      mettreAuRepos();
      setFile(faits);
      setVus(0);
      setVedette(sautAMontrer(faits));
      vedetteVue.current = false;
      setTemps('autres');
      return;
    }
    if (C.fini || aQui(C) === null) { finir(); return; }
    aToi();
  };

  const aToi = () => {
    const C = c.current;
    const autres = classement(C).filter((x: any) => !x.joueur);
    const lignes: { m: number; couleur: string; texte: string }[] = [];
    const tete = autres.length ? autres[0].meilleur : 0;
    if (tete > 0) lignes.push({ m: tete, couleur: accent, texte: virgule(tete) });
    const moi = meilleur(C.athletes[joueur]);
    if (moi > 0) lignes.push({ m: moi, couleur: 'rgba(255,255,255,0.85)', texte: virgule(moi) });
    if (etape >= 3) lignes.push({ m: cfg.record.m, couleur: 'rgb(248,113,113)', texte: N.t('saut_rm') + ' ' + virgule(cfg.record.m) });
    appelerSauteur({ vent: tirerVent(Math.random), lignes: lignes as any });
    setAnnonce(null);
    setTemps('toi');
  };

  const finir = () => {
    setTemps('fin');
    mettreAuRepos();
    const place = placeDuJoueur(c.current) || 99;
    const moi = meilleur(c.current.athletes[joueur]);
    onMemoire(apresConcours(memoireRef.current, { marque: moi, etape, podium: moi > 0 && place <= 3, carriere }));
  };

  /* --- le deroule des autres, un par un --- */
  useEffect(() => {
    if (temps !== 'autres') return;
    if (vus >= file.length) {
      const id = setTimeout(() => avancer(), file.length ? 700 : 0);
      return () => clearTimeout(id);
    }
    if (enSaut) return;
    // SON SAUT, EN ENTIER : on attend qu'il sorte du sable (la fin, dans l'ecoute plus bas)
    if (vus === vedette && !vedetteVue.current) {
      vedetteVue.current = true;
      if (faireSauterAdversaire(file[vus])) { setEnSaut(true); return; }
    }
    const id = setTimeout(() => setVus(v => v + 1), 850);
    return () => clearTimeout(id);
  }, [temps, vus, file, avancer, enSaut, vedette]);

  /** Fin du saut montre (ou passe d'un toucher) : il retourne attendre, la liste reprend. */
  const finVedette = useCallback((passer = false) => {
    setEnSaut(false);
    setAnnonce(null);
    mettreAuRepos();
    setVus(v => (passer ? file.length : v + 1));
  }, [file.length]);
  const finVedetteRef = useRef(finVedette);
  finVedetteRef.current = finVedette;

  /* --- ce qui se passe sur la piste --- */
  useEffect(() => ecouterSaut((evt: any) => {
    if (evt.type === 'range') {
      if (!quitte.current) { quitte.current = true; onQuitter(); }
      return;
    }
    // LE SAUT D'UN ADVERSAIRE : sa marque en grand, puis la liste reprend. Rien ne s'inscrit,
    // son essai l'est deja (avancerJusquAuJoueur).
    if (evt.adversaire) {
      const r = evt.resultat as Essai;
      if (evt.type === 'marque') {
        setAnnonce({ sorte: 'marque', texte: r.mordu ? N.t('saut_mordu') : `${virgule(r.marque!)} m`, m: r.mordu ? undefined : r.marque!,
          sous: etatSaut()?.pilote ? (SprinterApp.G.player?.name || '') : undefined,
          couleur: r.mordu ? '#f87171' : accent });
      }
      if (evt.type === 'fin') setTimeout(() => finVedetteRef.current(), 400);
      return;
    }
    if (evt.type === 'appel') {
      // UN APPEL MORDU NE SE DIT PAS TOUT DE SUITE. Le joueur le decouvre comme
      // au stade : au drapeau rouge, une fois dans le sable. L'annoncer sur la
      // planche lui volerait le seul saut qu'il ait fait.
      // LE VERDICT, EN GRAND, comme a la television ; la distance a la
      // planche en dessous, pour qui veut la lire.
      setAnnonce(evt.ecart < 0 ? null
        : { sorte: 'appel',
            texte: N.t(evt.ecart <= 0.2 ? 'saut_appel_parfait' : evt.ecart <= 0.6 ? 'saut_appel_bon' : 'saut_appel_loin'),
            sous: `${N.t('saut_planche')} · ${Math.round(evt.ecart * 100)} cm`,
            couleur: evt.ecart <= 0.2 ? 'rgb(74,222,128)' : evt.ecart <= 0.6 ? 'rgb(250,214,60)' : 'rgb(251,146,60)' });
    }
    // LES POSES DU TRIPLE SAUT : ce que valait l'appui, et le pied. Un mauvais
    // pied se dit tout de suite — contrairement au mordu, le joueur peut le
    // voir lui-meme sur ses pouces, et il doit apprendre ou il s'est trompe.
    if (evt.type === 'pose') {
      const c2 = evt.note === 'actif' ? 'rgb(74,222,128)' : evt.note === 'bon' ? 'rgb(250,214,60)'
        : evt.note === 'ecrase' ? 'rgb(251,146,60)' : '#f87171';
      setAnnonce({ sorte: 'pose',
        texte: N.t('triple_p_' + evt.note) + (evt.bonPied ? '' : ' · ' + N.t('triple_mauvais_pied')),
        couleur: evt.bonPied ? c2 : '#f87171' });
    }
    if (evt.type === 'envol') {
      if (evt.parfaite) setCoup({ type: 'depart', cle: performance.now() });   // MONSTER KICK
      const sous = `${N.t('saut_angle')} ${Math.round(evt.angle)}° · ${N.t('saut_elan')} ${evt.vElan.toFixed(1)} m/s`;
      setAnnonce(a => a ? { ...a, sous: a.sorte === 'appel' && a.sous ? `${a.sous} · ${sous}` : sous }
        : { sorte: 'envol', texte: '', sous, couleur: '#fff' });
    }
    if (evt.type === 'contact' && !evt.resultat.mordu) {
      const r = evt.resultat as Essai;
      // Le ramene decale se dit pour lui-meme : ce qu'il a gagne, ou la chute.
      const decale = r.variante === 'decale';
      const texte = decale
        ? (r.chute ? N.t('saut_r_chute_' + r.chute)
          : N.t('saut_r_decale', { n: String(Math.round((r.bonus || 0) * 100)) }))
        : N.t('saut_r_' + r.ramene);
      const rate = r.ramene === 'assis' || !!r.chute;
      setAnnonce(a => ({ sorte: 'ramene',
        texte: texte + (r.ciseau ? ' · ' + N.t('saut_ciseau') : ''),
        sous: (a && a.sous) || undefined, couleur: rate ? '#f87171'
          : r.ramene === 'parfait' || decale ? 'rgb(74,222,128)' : 'rgb(250,214,60)' }));
    }
    if (evt.type === 'marque') {
      const r = evt.resultat as Essai;
      if (r.mordu) {
        const propre = r.raison === 'pied' || r.raison === 'rompu' || r.raison === 'hors' || r.raison === 'sable';
        setAnnonce({ sorte: 'marque', texte: N.t('saut_mordu'),
          sous: N.t((propre ? 'triple_nul_' : 'saut_nul_') + (r.raison || 'planche')), couleur: '#f87171' });
      } else {
        const vent = lireVent(r.vent);
        // Au triple saut, les trois bonds, comme sur l'ecran de la television.
        const bonds = r.bonds && r.bonds.length === 3 ? r.bonds.map(virgule).join(' · ') + ' — ' : '';
        setAnnonce(a => ({ sorte: 'marque', texte: `${virgule(r.marque!)} m`, m: r.marque!,
          sous: bonds + (homologable(r.vent) ? N.t('saut_vent', { v: vent }) : N.t('saut_vent_trop', { v: vent }))
            + (a && a.sorte === 'ramene' ? ' · ' + a.texte : ''),
          couleur: accent }));
        // IL PREND LA TETE : sa marque passe devant celle de tous les autres,
        // alors qu'il n'etait pas devant. Le classement n'a pas encore cette
        // marque (inscrire() vient a la fin de l'essai). Un concours ou
        // personne n'a encore de marque ne se « prend » pas.
        const autres = classement(c.current).filter((x: any) => !x.joueur);
        const teteAutres = autres.length ? autres[0].meilleur : 0;
        const moiAvant = meilleur(c.current.athletes[joueur]);
        if (teteAutres > 0 && r.marque! > teteAutres && moiAvant <= teteAutres) celebrer('tete');
        // LE RECORD DU MONDE, vent homologable, comme le veut le reglement.
        if (homologable(r.vent) && r.marque! > cfg.record.m) celebrer('monde');
        // LE RECORD PERSONNEL : seul un vent de moins de deux metres le fait
        // entrer au palmares. Au-dela, on le dit, sans le retenir.
        const mem = memoireRef.current;
        if (!mem.pb || r.marque! > mem.pb.m) {
          const ok = homologable(r.vent);
          const avant = mem.pb ? mem.pb.m : null;
          setRecord({ m: r.marque!, vent: r.vent, ok, avant });
          if (ok) onMemoire({ ...mem, pb: { m: r.marque!, vent: r.vent } });
          // Un vrai record, battu et homologue : l'athlete leve les bras et la
          // camera vient le chercher (longueur-course.js). La premiere marque
          // n'en est pas un — il n'y avait rien a battre.
          if (ok && avant !== null) celebrer('record');
        }
      }
    }
    if (evt.type === 'verdict') setPlanche(true);
    if (evt.type === 'verdict_fin') setPlanche(false);
    if (evt.type === 'fin') {
      const r = evt.resultat as Essai;
      inscrire(c.current, {
        mordu: !!r.mordu, marque: r.mordu ? null : r.marque, metres: r.metres || 0, vent: r.vent,
        raison: r.raison, ramene: r.ramene, ciseau: r.ciseau, ecart: r.ecart, angle: r.angle,
        variante: r.variante, chute: r.chute, bonus: r.bonus,
      });
      setRecord(null);
      rafraichir(x => x + 1);
      setTimeout(() => { setAnnonce(null); avancer(); }, 250);
    }
  }), [avancer]);

  /* --- les chiffres de l'essai en cours, a quinze images par seconde --- */
  useEffect(() => {
    if (temps !== 'toi') { setLive(null); setCoup(null); return; }
    let id = 0, dernier = 0, transVue: unknown = null;
    const boucle = (t: number) => {
      if (t - dernier > 66) {
        dernier = t;
        const e = etatSaut();
        const j = SprinterApp.G.player;
        if (e && j) setLive({ phase: e.phase, v: j.v, angle: e.appel ? e.appel.angle : null, horloge: e.horloge });
        // LA TRANSITION DE L'ELAN, jugee par le moteur comme au 100 m : on
        // l'annonce comme Sprinter (RaceHUD, trans_0/1/2). La parfaite porte
        // l'image remanente derriere l'athlete (poussee-gestes.ts).
        if (e && j && e.phase === 'elan' && j.transGrade != null && transVue !== j) {
          transVue = j;
          const g = j.transGrade as number;
          if (g === 2) setCoup({ type: 'transition', cle: t });   // BEAST MODE, comme au 100 m
          setAnnonce({ sorte: 'transition', texte: SprinterApp.N.t(`trans_${g}`),
            couleur: g === 2 ? 'rgb(var(--primaire-rgb))' : g === 1 ? 'rgb(52,211,153)' : 'rgba(255,255,255,0.6)' });
        }
      }
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [temps]);

  const quitter = () => { quitte.current = true; rangerConcoursSaut(); onQuitter(); };

  const C = c.current;
  const tour = Math.min(C.tour, tours());
  const essais = C.athletes[joueur].essais as Essai[];

  if (temps === 'carte') {
    const K = carte.current!;
    return <CarteEtape etape={etape} rival={K.rival} annonce={K.annonce} lignes={K.lignes}
                       onFin={() => { setTemps('autres'); avancer(); }} />;
  }

  return (
    <div className={`fixed inset-0 z-[46] pointer-events-none select-none
                    px-[max(env(safe-area-inset-left),0.75rem)] pr-[max(env(safe-area-inset-right),0.75rem)]
                    ${EST_TEST ? 'pt-[calc(max(env(safe-area-inset-top),0.6rem)+2.2rem)]' : 'pt-[max(env(safe-area-inset-top),0.6rem)]'}`}>
      {/* L'EN-TETE : l'epreuve, l'etape, l'essai, et les six cases du joueur. Il danse : de pres, sa tete monte jusque-la,
          il ne reste que « Quitter » (23/12). */}
      <div className="max-w-lg mx-auto flex items-start gap-2">
        <div className={`flex-1 min-w-0 transition-opacity duration-300 ${danse ? 'opacity-0' : ''}`}>
          <div className={`inline-flex max-w-full items-baseline gap-2 rounded-lg px-2.5 pt-1 pb-1.5 ${VITRE}`}>
            <span className="font-display font-black tracking-tight text-[15px] leading-none" style={{ color: accent }}>
              {N.t(cfg.titre)}
            </span>
            <span className="text-[11px] font-bold tracking-widest uppercase text-white/75 truncate">{N.levelName(etape)}</span>
          </div>
          <div className="mt-1.5 flex gap-1">
            {Array.from({ length: tours() }, (_, i) => {
              const e = essais[i];
              const encours = i === essais.length && temps === 'toi';
              const coupe = C.coupe && !C.coupe.includes(joueur) && i >= ESSAIS.premiers;
              return (
                <div key={i}
                  className={`w-12 h-6 rounded-md border flex items-center justify-center font-mono font-bold text-[11px] tabular-nums
                    ${encours ? 'border-white/80 border-[1.5px]' : 'border-white/12'}`}
                  style={{
                    background: e && !e.mordu ? 'rgb(var(--primaire-rgb) / 0.16)' : 'rgba(6,9,19,0.78)',
                    color: !e ? 'rgba(255,255,255,0.3)' : e.mordu ? 'rgba(248,113,113,0.95)' : '#fff',
                    opacity: coupe ? 0.3 : 1,
                  }}>
                  {!e ? (coupe ? '–' : i + 1) : e.mordu ? 'X' : virgule(e.marque!)}
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <button onPointerDown={e => { e.stopPropagation(); quitter(); }}
                  className={`pointer-events-auto px-3 py-1 rounded-full ${VITRE}
                             text-white/80 text-[11px] font-bold tracking-widest hover:text-white`}>
            {N.t('saut_quitter')}
          </button>
          <span className={`px-3 py-1 rounded-full ${VITRE} text-[11px] font-bold tracking-widest text-white/80 transition-opacity duration-300 ${danse ? 'opacity-0' : ''}`}>
            {N.t('saut_tour', { n: String(tour), t: String(tours()) })}
          </span>
          {/* LA MINUTE. Jaune aux quinze dernieres secondes, comme le drapeau
              que leve l'officiel du chronometre. */}
          {temps === 'toi' && live && live.phase === 'attente' && (
            <span className={`px-2.5 py-0.5 rounded-lg ${VITRE} font-mono text-[15px] font-bold tabular-nums`}
                  style={{ color: live.horloge <= 15 ? 'rgb(250,214,60)' : 'rgba(255,255,255,0.9)' }}>
              {Math.max(0, Math.ceil(live.horloge))} s
            </span>
          )}
          {/* LE TABLEAU : les trois premiers, et toi si tu n'y es pas. En
              haut a droite, sous l'essai, sur un verre transparent a 80 % :
              a gauche, il couvrait le bac a sable — la ou le saut retombe. */}
          {temps !== 'fin' && (
            // il s'efface pendant le gros plan du record, qu'il cacherait, et le temps d'un MONSTER KICK
            <div className={`mt-1 transition-opacity duration-300
                             ${temps === 'toi' && ((annonce?.sorte === 'marque' && record?.ok) || danse || planche || coup) ? 'opacity-0' : ''}`}>
              <Tableau lignes={cl} accent={accent} court />
            </div>
          )}
        </div>
      </div>

      {/* CE QUE FONT LES AUTRES, un par un, pendant que tu attends. */}
      <AnimatePresence>
        {temps === 'autres' && enSaut && (
          <motion.div key="vedette" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-[22%] bottom-0 flex flex-col items-center justify-end gap-1.5 pb-[max(env(safe-area-inset-bottom),1.5rem)] pointer-events-auto"
            onPointerDown={() => finVedette(true)}>
            {/* (sous l'en-tete : QUITTER doit rester touchable ; en bas : en haut, l'en-tete et le classement le couvraient) */}
            <span className={`max-w-[88vw] truncate rounded-xl px-4 py-1.5 text-sm font-bold text-white ${VITRE}`}>
              {N.t('saut_saute', { n: file[vus]?.nom || '' })}
            </span>
            <span className="text-[10px] tracking-widest uppercase text-white/60">{N.t('saut_passer')}</span>
          </motion.div>
        )}
        {temps === 'autres' && !enSaut && file.length > 0 && (
          <motion.div key="autres" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-[38%] flex justify-center pointer-events-auto"
            onPointerDown={() => setVus(file.length)}>
            <div className="w-[min(92vw,22rem)] rounded-2xl border border-white/12 bg-black/65 backdrop-blur-sm p-3">
              <div className="flex flex-col gap-1">
                {file.slice(Math.max(0, vus - 3), vus).map((f, k) => {
                  const dernier = f === file[vus - 1];
                  return (
                    <div key={f.index + ':' + f.tour + ':' + k}
                         className={`flex items-center justify-between gap-2 ${dernier ? '' : 'opacity-45'}`}>
                      <span className="text-[11px] font-bold tracking-wide text-white truncate">{f.nom}</span>
                      <span className="font-mono text-[12px] tabular-nums"
                            style={{ color: f.essai.mordu ? '#f87171' : accent }}>
                        {f.essai.mordu ? N.t('saut_mordu') : `${virgule(f.essai.marque!)} m`}
                        <span className="text-white/35 text-[9px] ml-1.5">{lireVent(f.essai.vent)}</span>
                      </span>
                    </div>
                  );
                })}
                {vus < file.length && (
                  <div className="text-[10px] tracking-widest text-white/50">
                    {N.t('saut_saute', { n: file[vus].nom })}
                  </div>
                )}
              </div>
              <div className="mt-2 text-center text-[8px] tracking-widest uppercase text-white/30">{N.t('saut_passer')}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* A TOI : l'appel du juge, puis les chiffres qui comptent. */}
      {temps === 'toi' && live && live.phase === 'attente' && (
        <div className="absolute inset-x-0 top-[40%] flex justify-center">
          <span className="font-display font-black tracking-tight text-3xl" style={{ color: accent }}>
            {N.t('saut_a_toi')}
          </span>
        </div>
      )}
      {temps === 'toi' && live && live.phase === 'elan' && (
        <div className="absolute inset-x-0 bottom-[calc(22vh+2.2rem)] flex justify-center">
          <span className={`flex items-center gap-2 rounded-xl px-3 py-1 ${VITRE}`}>
            <span className="text-[10px] font-extrabold tracking-widest text-white/60">{N.t('saut_elan')}</span>
            <span className="w-[70px] h-1.5 rounded-full bg-white/12 overflow-hidden">
              <span className="block h-full rounded-full bg-primary shadow-[0_0_8px_rgb(var(--primaire-rgb))]"
                    style={{ width: `${Math.min(100, (live.v / 12) * 100)}%` }} />
            </span>
            <span className="font-mono text-xs font-bold tabular-nums text-white">{live.v.toFixed(1)} m/s</span>
          </span>
        </div>
      )}

      <AnimatePresence>
        {temps === 'toi' && annonce && !danse && !planche && (
          <motion.div key={annonce.sorte + annonce.texte} initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className={`absolute inset-x-0 ${annonce.sorte === 'marque' ? 'top-[13%]' : 'top-[30%]'} flex flex-col items-center gap-1`}>
            {annonce.sorte === 'marque' ? (
              // LA MARQUE : le drapeau du juge — blanc valable, rouge mordu,
              // leve la-bas au bord de la piste, rappele ici ou l'on regarde —
              // les metres, et les insignes de ce que le saut vient de battre.
              <div className={`flex items-center gap-3 rounded-2xl px-4 pt-1.5 pb-2 shadow-[0_10px_30px_rgba(0,0,0,0.45)] ${VITRE}`}>
                <Drapeau blanc={annonce.couleur !== '#f87171'} />
                <span className="font-display font-black tracking-tight text-5xl leading-none"
                      style={{ color: annonce.couleur === '#f87171' ? annonce.couleur : '#fff' }}>
                  {annonce.texte}
                </span>
                {annonce.m != null && (
                  (record && record.ok && record.avant !== null) || annonce.m > cfg.record.m
                ) && (
                  <span className="flex flex-col gap-1">
                    {record && record.ok && record.avant !== null && <Insigne sorte="rp" texte={N.t('saut_rp')} />}
                    {annonce.m > cfg.record.m && <Insigne sorte="rm" texte={N.t('saut_rm')} />}
                  </span>
                )}
              </div>
            ) : annonce.texte ? (
              <Cartouche texte={annonce.texte} couleur={annonce.couleur}
                         grand={annonce.sorte === 'appel' || annonce.sorte === 'transition' || annonce.sorte === 'ramene'} />
            ) : null}
            {annonce.sous && (
              <span className={`mt-1 text-[11px] font-bold tracking-wide text-white/90 rounded-full px-3 py-0.5 ${VITRE}`}>
                {annonce.sous}
              </span>
            )}
            {/* LE RECORD PERSONNEL, comme dans Sprinter (RecordPerso.tsx,
                EcartRecord) : le trophee, le halo qui bat une fois, et de
                combien il tombe. */}
            {annonce.sorte === 'marque' && record && record.ok && record.avant !== null && (
              <motion.div {...SURGISSEMENT}
                className="relative mt-2 flex items-center gap-2 rounded-2xl border-2 border-primary/60
                           bg-black/55 px-3 py-1.5 shadow-[0_0_28px_rgb(var(--primaire-rgb)/0.35)]">
                <motion.div aria-hidden
                  className="absolute inset-0 rounded-2xl border-2 border-primary/50 pointer-events-none"
                  initial={{ opacity: 0.8, scale: 1 }} animate={{ opacity: 0, scale: 1.12 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }} />
                <motion.div initial={{ rotate: -18, scale: 0.5 }} animate={{ rotate: 0, scale: 1 }}
                  transition={RESSORT.trophee}>
                  <Trophy className="w-5 h-5 text-primary drop-shadow-[0_0_10px_rgb(var(--primaire-rgb)/0.7)]" />
                </motion.div>
                <div className="flex flex-col leading-tight">
                  <span className="font-black font-display uppercase tracking-tight text-primary text-base">
                    {N.t('pb_new')}
                  </span>
                  <span className="text-[11px] text-white/85 tabular-nums">
                    {N.t('saut_pb_gain', { n: virgule(record.m - record.avant) })}
                  </span>
                </div>
              </motion.div>
            )}
            {annonce.sorte === 'marque' && record && !(record.ok && record.avant !== null) && (
              <span className="mt-1 text-[10px] font-bold tracking-widest"
                    style={{ color: record.ok ? 'rgb(250,214,60)' : 'rgba(255,255,255,0.55)' }}>
                {N.t('saut_record_perso')}{record.ok ? '' : ` · ${N.t('saut_vent_trop', { v: lireVent(record.vent) })}`}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {temps === 'toi' && !danse && <ImpactSaut coup={coup} onFin={() => setCoup(null)} />}

      {/* LE GROS PLAN SUR LA PLANCHE : de combien c'est mordu, ou ce que l'appel loin a coute. */}
      {temps === 'toi' && planche && <VerdictPlanche />}

      {/* LA COUPE, apres le troisieme essai. */}
      <AnimatePresence>
        {temps === 'coupe' && (
          <motion.div key="coupe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-auto"
            onPointerDown={() => avancer()}>
            <div className="w-[min(92vw,22rem)] rounded-2xl border border-white/12 bg-black/75 backdrop-blur-sm p-4 text-center">
              <p className="font-display font-black text-lg tracking-tight"
                 style={{ color: joueurEnLice(C) ? accent : '#f87171' }}>
                {joueurEnLice(C) ? N.t('saut_qualifie') : N.t('saut_elimine')}
              </p>
              <div className="mt-3"><Tableau lignes={cl} accent={accent} /></div>
              <p className="mt-2 text-[8px] tracking-widest uppercase text-white/30">{N.t('saut_passer')}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DANSER (8/12) : sorti du sable apres un essai valable, la roue des danses de la piste (RaceHUD.tsx). */}
      {temps === 'toi' && <DanseAuSautoir />}

      {/* LA FIN : la place, la medaille, et ce qu'on fait ensuite. */}
      <AnimatePresence>
        {temps === 'fin' && (
          <motion.div key="fin" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 pointer-events-auto bg-black/40">
            <TenirDansLEcran className="w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain py-3">
            <Fin C={C} epreuve={epreuve} etape={etape} carriere={carriere} accent={accent}
                 onRejouer={() => { quitte.current = true; onRejouer(); }}
                 onSuivant={() => { quitte.current = true; onSuivant(); }}
                 onCarriere={() => { quitte.current = true; onCarriere(); }}
                 onQuitter={quitter} />
            </TenirDansLEcran>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------ le tableau */

function Tableau({ lignes, accent, court = false }: { lignes: any[]; accent: string; court?: boolean }) {
  const { N } = SprinterApp;
  let vues = lignes;
  if (court) {
    vues = lignes.slice(0, 3);
    const moi = lignes.find(l => l.joueur);
    if (moi && !vues.includes(moi)) vues = [...vues, moi];
  }
  return (
    <div className={`rounded-xl ${court
      ? 'bg-[rgba(6,9,19,0.2)] border border-white/10 backdrop-blur-[2px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] w-[min(46vw,13.5rem)] px-2.5 pt-1.5 pb-2 text-left'
      : 'px-2 py-1.5'} flex flex-col gap-0.5`}>
      <div className={`${court ? 'text-[10px] font-extrabold tracking-[0.16em] text-white/55' : 'text-[9px] tracking-widest text-white/40'} uppercase mb-1`}>
        {N.t('saut_classement')}
      </div>
      {vues.map(l => (
        <div key={l.index} className={`flex items-center gap-2 ${court ? 'text-xs' : 'text-[10px]'} ${l.qualifie ? '' : 'opacity-40'}
                                        ${court && l.joueur && vues[0] !== l ? 'mt-0.5 pt-1 border-t border-white/10' : ''}`}>
          <span className="w-5 font-mono text-white/50 tabular-nums">{l.meilleur > 0 ? l.place : '–'}</span>
          <span className={`flex-1 truncate ${l.joueur ? 'font-black' : 'font-semibold'}`}
                style={{ color: l.joueur ? accent : 'rgba(255,255,255,0.85)' }}>{l.nom}</span>
          <span className="font-mono tabular-nums text-white/85">
            {l.meilleur > 0 ? virgule(l.meilleur) : (l.essais.length ? N.t('saut_nm') : '')}
          </span>
        </div>
      ))}
    </div>
  );
}

function Fin({ C, epreuve, etape, carriere, accent, onRejouer, onSuivant, onCarriere, onQuitter }: {
  C: any; epreuve: Epreuve; etape: number; carriere: boolean; accent: string;
  onRejouer: () => void; onSuivant: () => void; onCarriere: () => void; onQuitter: () => void;
}) {
  const { N } = SprinterApp;
  const cl = classement(C);
  const place = placeDuJoueur(C) || cl.length;
  const moi = cl.find((l: any) => l.joueur);
  const podium = !!moi && moi.meilleur > 0 && place <= 3;
  const medaille = podium ? ['saut_or', 'saut_argent', 'saut_bronze'][place - 1] : null;
  const couleur = medaille ? ['rgb(250,204,21)', 'rgb(203,213,225)', 'rgb(217,119,6)'][place - 1] : accent;
  const derniere = etape + 1 >= EPREUVES[epreuve].plateau.length;
  const r = EPREUVES[epreuve].record;
  // LA MASCOTTE REAGIT AU CONCOURS comme a une course (« les danses doivent etre dispo dans jumper », l'auteur,
  // 08/12/2026) : elle frime si tu gagnes, enrage au milieu, pleure dernier. Canal de test seul (MASCOTTE_OUVERTE).
  const issue = !moi || moi.meilleur <= 0 ? 'rate' : place === 1 ? 'gagne' : place <= 3 ? 'podium' : place >= cl.length ? 'dernier' : 'milieu';
  return (
    <div className="w-[min(94vw,24rem)] rounded-2xl border border-white/12 bg-black/80 backdrop-blur-md p-4 flex flex-col gap-3">
      <MascotteFin hauteur={140} heros={issue} />
      <div className="text-center">
        <p className="text-[9px] tracking-widest uppercase text-white/45">{N.t('saut_fini')} · {N.levelName(etape)}</p>
        <p className="mt-1 font-display font-black tracking-tight text-3xl" style={{ color: couleur }}>
          {medaille ? N.t(medaille) : N.t('saut_place', { p: N.ord(place) })}
        </p>
        <p className="font-mono text-xl text-white">
          {moi && moi.meilleur > 0 ? `${virgule(moi.meilleur)} m` : N.t('saut_nm')}
        </p>
        {carriere && (
          <p className="mt-1 text-[10px] tracking-widest" style={{ color: podium ? accent : '#f87171' }}>
            {podium ? (derniere ? N.t('saut_champion') : N.t('saut_qualifie_etape')) : N.t('saut_carriere_finie')}
          </p>
        )}
      </div>
      <Tableau lignes={cl} accent={accent} />
      <p className="text-center text-[8px] tracking-wide text-white/35">
        {N.t('saut_record', { m: virgule(r.m), n: r.qui, a: String(r.an) })}
      </p>
      <BoutonsFin carriere={carriere} podium={podium} etape={etape} derniere={derniere}
                  onSuivant={onSuivant} onRejouer={onRejouer} onCarriere={onCarriere} onQuitter={onQuitter} />
    </div>
  );
}

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useIsPresent } from 'motion/react';
import { Footprints, Minus, PersonStanding, Plus, X, Zap } from 'lucide-react';
import { SprinterApp, SprinterCore } from '@/game/engine';
import '@/game/sauts-mots.js';
import { type Athlete, type Jour, type Seance, BLESSURES, bonusMateriel, faireLaSeance, intervenant, reglages } from '@/game/athlete/regles';
import { mot, dans, lang } from '@/game/athlete/mots';
import { lookDe, apparenceDe } from '@/game/athlete/apparence';
import { tenue, GARDE_ROBE_DE_DEPART } from '@/game/athlete/garde-robe';
import { bonusDeSeance } from '@/game/athlete/gens';
import { sauver as sauverAthlete, demanderReouverture } from '@/game/athlete/carriere';
import { profilGraphique } from '@/game/athlete/graphismes';
import {
  VITESSE_ELAN_MAX, appelerSauteur, armerConcoursSaut, ecouterSaut, etatSaut, lireLElan, mettreAuRepos, rangerConcoursSaut, reposerLaMarque,
} from '@/game/longueur-course.js';
import {
  LANCEMENTS, PISTE, appuisPossibles, arrondir, auxAppuis, marqueEstimee, meilleursAppuis, noteSeance, profilElan,
} from '@/game/sauts-elan.js';
import { ImpactSaut, type CoupSaut } from './ImpactSaut';
import { VerdictPlanche } from './VerdictPlanche';
import { Cartouche } from './sauts-habillage';
import { useAnimationsReduites } from '@/lib/mouvement';

/**
 * TA COURSE D'ELAN (l'auteur, 23/12) : « Dans le mode carriere d'athlete pour le saut en longueur il sera possible de
 * travailler sa course d'elan, le nombre d'appuis et le style de lancement de la course d'elan. »
 *
 * Quatre essais sur le vrai sautoir, avec le corps de l'athlete. On regle son lancement, ses appuis et sa marque ; on
 * court, on saute ; l'ecran montre ou tombait le dernier appui et propose LA correction, celle qu'un entraineur ferait :
 * le pied n cm trop loin, la marque recule de n cm. Les regles sont dans sauts-elan.js, l'habillage dans
 * maquettes-carriere/STYLE-CARRIERE.md : clair, tout a vue, un seul bouton vert — la suite.
 */
type Lancement = 'arrete' | 'marche' | 'trottine';
type Reglage = { lancement: Lancement; appuis: number; marque: number };
type Bilan = { delta: number; cm: number; calage: 'cale' | 'loin' | 'court'; marque: number; mesure: { m: number; n: number }; rythme: number; conseil: string | null; appuis: number;
  notes: { calage: number; vitesse: number; planche: number }; note: number };
type Vu = { b: Bilan; R: Reglage; metres: number | null; raison: string | null; vElan: number; perte: number };

const ESSAIS = 4;
const ENCRE = '#0B2250', SECOND = '#4A6087', PETIT = '#6B80A6', CREME = '#FFFDF4';
const VERT = '#1FBF6B', ORANGE = '#FF9416', ROUGE = '#FF5147', BLEU = '#1E90FF';
const CARTE: React.CSSProperties = { background: CREME, borderRadius: 18, boxShadow: '0 6px 16px #0b225026, inset 0 -3px 0 #0b22500f' };
const OMBRE_TITRE = '0 2px 0 #0B2250, 0 6px 18px #0B2250aa';

const NOMS: Record<Lancement, { nom: [string, string]; dit: [string, string]; Icone: typeof Zap }> = {
  arrete: { nom: ['Arrêté', 'Standing'], dit: ['le plus précis', 'most accurate'], Icone: PersonStanding },
  marche: { nom: ['Marché', 'Walk-in'], dit: ['un peu lancé', 'a bit of roll'], Icone: Footprints },
  trottine: { nom: ['Trottiné', 'Jog-in'], dit: ['le plus rapide', 'fastest'], Icone: Zap },
};
const metres = (m: number) => m.toFixed(2).replace('.', lang() === 'fr' ? ',' : '.');
const dixieme = (m: number) => m.toFixed(1).replace('.', lang() === 'fr' ? ',' : '.');

/** Ce que l'athlete a dans les jambes, d'apres ses qualites et son materiel. */
function profilDe(a: Athlete) {
  const r = reglages(a, a.niveau), m = bonusMateriel(a), part = (k: 'vitesse' | 'endurance' | 'technique') => Math.max(0, Math.min(1, (a.stats[k] + m[k]) / 100));
  const vmax = VITESSE_ELAN_MAX * r.vitesse;
  const j = new (SprinterCore as any).Runner('TOI', 0, { isPlayer: true, maxSpeed: vmax, best: 9.1, total: 100 });
  j.v = vmax;
  return { r, profil: profilElan({ vitesse: part('vitesse'), endurance: part('endurance'), technique: part('technique'), vmax, foulee: j.strideLength() }) };
}
const cleDe = (R: { lancement: string; appuis: number }) => `${R.lancement}-${R.appuis}`;

export function ElanAthlete({ a, jour, onFin, apercu = false }: { a: Athlete; jour: Jour; onFin: () => void; apercu?: boolean }) {
  const { r, profil } = useMemo(() => profilDe(a), []);
  const look = useMemo(() => lookDe(apparenceDe(a), false, tenue((a.garde || GARDE_ROBE_DE_DEPART).porte.entrainement)), []);
  /** La marque connue pour ce reglage, ou celle que l'entraineur estime a l'oeil. */
  const marqueDe = useCallback((l: Lancement, n: number) => a.elan?.marques[cleDe({ lancement: l, appuis: n })] ?? marqueEstimee(profil, l, n, a.nee ?? 0), []);
  const [R, setR] = useState<Reglage>(() => {
    const l = a.elan?.lancement ?? 'arrete', P = appuisPossibles(profil, l);
    const n = a.elan && P.includes(a.elan.appuis) ? a.elan.appuis : P.includes(12) ? 12 : P[0];
    return { lancement: l, appuis: n, marque: marqueDe(l, n) };
  });
  const [temps, setTemps] = useState<'reglage' | 'course' | 'essai' | 'fin'>('reglage');
  const [vus, setVus] = useState<Vu[]>([]);
  const [reste, setReste] = useState<number | null>(null);
  const [annonce, setAnnonce] = useState<{ cle: string; texte: string; couleur: string; sous?: string } | null>(null);
  const [coup, setCoup] = useState<CoupSaut | null>(null);
  const [planche, setPlanche] = useState(false);
  const [res, setRes] = useState<{ score: number; r: Seance | null } | null>(null);
  const Rref = useRef(R), notes = useRef<number[]>([]), compte = useRef(false), quitte = useRef(false), fini = useRef(onFin);
  Rref.current = R; fini.current = onFin;
  /** Ce que les essais disent de la bonne marque, reglage par reglage. D'une seance a l'autre l'athlete progresse : le passe ne compte plus que pour un essai. */
  const connu = useRef<Record<string, { m: number; n: number }>>(Object.fromEntries(Object.entries(a.elan?.mesures ?? {}).map(([k, v]) => [k, { m: v.m, n: 1 }])));

  /** La seance se compte une fois : au dernier essai, ou en quittant avec les essais manquants a zero. */
  const compter = () => {
    if (compte.current || !notes.current.length) return null;
    compte.current = true;
    a.elan = { ...(a.elan ?? { marques: {} }), lancement: Rref.current.lancement, appuis: Rref.current.appuis, semaine: a.semaine } as Athlete['elan'];
    const score = noteSeance(notes.current, ESSAIS), rendu = faireLaSeance(a, jour, score, Math.random, bonusDeSeance(a));
    if (!apercu) sauverAthlete(a);
    return { score, r: rendu };
  };

  /* --- le sautoir, et son rangement --- */
  const poser = (x: Reglage) => { (SprinterApp.G as any).reglagesSaut = { ...x, profil, boost: r.boost, drag: r.drag, chute: r.chute, look }; };
  useEffect(() => {
    const G = SprinterApp.G as any;
    quitte.current = false;
    G.reglagesJoueur = { renduCarriere: profilGraphique(), look };
    poser(Rref.current);
    armerConcoursSaut(0, 'longueur', []);
    return () => {
      quitte.current = true;
      compter();
      rangerConcoursSaut();
      G.reglagesSaut = null; G.reglagesJoueur = null;
    };
  }, []);
  useEffect(() => { poser(R); if (etatSaut() && temps !== 'course') reposerLaMarque(); }, [R]);

  /* --- ce qui se passe sur la piste --- */
  useEffect(() => ecouterSaut((evt: any) => {
    const N = SprinterApp.N;
    if (evt.type === 'range') { if (!quitte.current) { quitte.current = true; demanderReouverture(); fini.current(); } return; }
    if (evt.type === 'marque_passee') setReste(Rref.current.appuis);
    if (evt.type === 'appui') setReste(Math.max(0, evt.sur - evt.n));
    if (evt.type === 'appel') {
      setReste(null);
      if (evt.ecart >= 0) setAnnonce({ cle: 'appel', texte: N.t(evt.ecart <= 0.2 ? 'saut_appel_parfait' : evt.ecart <= 0.6 ? 'saut_appel_bon' : 'saut_appel_loin'),
        couleur: evt.ecart <= 0.2 ? 'rgb(74,222,128)' : evt.ecart <= 0.6 ? 'rgb(250,214,60)' : 'rgb(251,146,60)' });
    }
    if (evt.type === 'envol' && evt.parfaite) { setAnnonce(null); setCoup({ type: 'depart', cle: performance.now() }); }
    if (evt.type === 'marque') {
      const s = evt.resultat;
      setReste(null);
      setAnnonce(s.mordu ? { cle: 'marque', texte: N.t('saut_mordu'), couleur: '#f87171', sous: N.t('saut_nul_' + (s.raison || 'planche')) }
        : { cle: 'marque', texte: `${metres(s.marque)} m`, couleur: '#fff' });
    }
    if (evt.type === 'verdict') setPlanche(true);
    if (evt.type === 'verdict_fin') setPlanche(false);
    if (evt.type === 'fin') {
      const x = Rref.current, b = lireLElan(connu.current[cleDe(x)] ?? null) as Bilan | null, L = etatSaut()?.elan as any, s = evt.resultat;
      setAnnonce(null); setCoup(null); setPlanche(false);
      // (la minute est passee sans qu'il s'elance, ou il s'est arrete en route : rien a en dire, l'essai se retente)
      if (!b || !L || L.delta == null) { setTemps('reglage'); mettreAuRepos(); return; }
      notes.current.push(b.note);
      connu.current[cleDe(x)] = b.mesure;
      // le carnet : la marque trouvee pour ce reglage, le plus long saut
      a.elan = { ...(a.elan ?? { marques: {} }), lancement: x.lancement, appuis: x.appuis } as NonNullable<Athlete['elan']>;
      a.elan.marques = { ...a.elan.marques, [cleDe(x)]: b.marque };
      a.elan.mesures = { ...a.elan.mesures, ...connu.current };
      if (!s.mordu && s.marque > (a.elan.saut ?? 0)) a.elan.saut = s.marque;
      setVus(v => [...v, { b, R: x, metres: s.mordu ? null : s.marque, raison: s.raison ?? null, vElan: s.vElan ?? 0, perte: L.perte * profil.vmax }]);
      // tout de suite, sans attendre un bouton : une application fermee ici ne doit rien faire perdre
      if (notes.current.length >= ESSAIS) setRes(compter()); else if (!apercu) sauverAthlete(a);
      setTemps('essai');
      mettreAuRepos();
    }
  }), []);

  const partir = (x: Reglage) => {
    if (x !== R) setR(x);
    poser(x);
    setTemps('course'); setReste(null); setAnnonce(null);
    reposerLaMarque();
    appelerSauteur({ vent: 0 });
  };
  const suite = (x: Reglage) => { if (vus.length >= ESSAIS) { setR(x); setTemps('fin'); } else partir(x); };
  const quitter = () => { compter(); quitte.current = true; demanderReouverture(); onFin(); };
  const terminer = () => { quitte.current = true; if (!apercu) demanderReouverture(); onFin(); };

  const essai = Math.min(ESSAIS, vus.length + (temps === 'essai' || temps === 'fin' ? 0 : 1));
  return (
    <div className="fixed inset-0 z-[60] pointer-events-none select-none font-sans" style={{ color: ENCRE }}>
      {/* EN HAUT : ce qu'on fait, ou l'on en est. */}
      <div className={`absolute inset-x-0 top-0 px-4 pt-[max(env(safe-area-inset-top),0.9rem)] ${temps === 'course' ? '' : 'landscape:right-[430px]'} flex items-start justify-between gap-3`}>
        <div className="min-w-0">
          <AnimatePresence>
            {temps !== 'course' && <motion.h1 key="t" initial={{ opacity: 0, y: -26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
              className="font-display font-black italic leading-none text-white text-[clamp(24px,7.4vw,34px)]" style={{ textShadow: OMBRE_TITRE }}>
              {dans(['Ta course d’élan', 'Your run-up'])}
            </motion.h1>}
          </AnimatePresence>
          <div className="mt-2 flex gap-1.5" aria-label={`${dans(['Essai', 'Attempt'])} ${essai} / ${ESSAIS}`}>
            {Array.from({ length: ESSAIS }, (_, i) => {
              const v = vus[i], ici = i === vus.length && (temps === 'reglage' || temps === 'course');
              return (
                <motion.span key={i} animate={ici ? { scale: [1, 1.09, 1] } : { scale: 1 }} transition={ici ? { duration: 1.4, repeat: Infinity } : {}}
                  className="h-6 min-w-[2.6rem] px-1.5 rounded-full flex items-center justify-center text-[12px] font-extrabold tabular-nums"
                  style={{ background: v ? CREME : ici ? '#fff' : '#0B225099', color: v ? (v.metres ? ENCRE : ROUGE) : ici ? BLEU : '#fff', boxShadow: '0 2px 8px #0b225040' }}>
                  {v ? (v.metres ? metres(v.metres) : dans(['nul', 'foul'])) : i + 1}
                </motion.span>
              );
            })}
          </div>
        </div>
        {temps !== 'fin' && <button onClick={quitter} aria-label={dans(['Quitter la séance', 'Leave the session'])}
          className="pointer-events-auto shrink-0 w-11 h-11 rounded-full flex items-center justify-center" style={{ background: CREME, boxShadow: '0 4px 12px #0b225040' }}>
          <X className="w-5 h-5" color={ENCRE} strokeWidth={3} />
        </button>}
      </div>

      {/* PENDANT L'ELAN : combien d'appuis avant la planche. */}
      {temps === 'course' && <Rebours reste={reste} />}
      <AnimatePresence>
        {temps === 'course' && annonce && !planche && (
          <motion.div key={annonce.cle + annonce.texte} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-[20%] flex flex-col items-center gap-1.5">
            {annonce.cle === 'marque'
              ? <span className="font-display font-black italic text-6xl leading-none" style={{ color: annonce.couleur, textShadow: OMBRE_TITRE }}>{annonce.texte}</span>
              : <Cartouche texte={annonce.texte} couleur={annonce.couleur} grand />}
            {annonce.sous && <span className="rounded-full px-3 py-0.5 text-[12px] font-bold" style={{ background: CREME }}>{annonce.sous}</span>}
          </motion.div>
        )}
      </AnimatePresence>
      {temps === 'course' && <ImpactSaut coup={coup} onFin={() => setCoup(null)} />}
      {temps === 'course' && planche && <VerdictPlanche />}

      {/* LE PANNEAU DU BAS. */}
      <AnimatePresence mode="wait">
        {temps === 'reglage' && <Panneau key="reglage"><Reglages R={R} setR={setR} profil={profil} marqueDe={marqueDe} a={a} onPartir={() => partir(R)} /></Panneau>}
        {temps === 'essai' && <Panneau key={'essai' + vus.length}>
          <Retour vu={vus[vus.length - 1]} dernier={vus.length >= ESSAIS} onSuite={suite} onRegler={x => { setR(x); setTemps('reglage'); }} marqueDe={marqueDe} profil={profil} />
        </Panneau>}
        {temps === 'fin' && <Panneau key="fin"><Fin a={a} vus={vus} R={R} res={res} onFin={terminer} /></Panneau>}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------ les pieces */

function Panneau({ children }: { children: React.ReactNode }) {
  // TOUT A VUE, JAMAIS DE DEFILEMENT : sur un ecran court (petit telephone, paysage), le panneau se reduit d'un bloc.
  // Un panneau qui s'en va n'ecoute plus : un double toucher relancerait l'essai qu'on vient de quitter.
  const boite = useRef<HTMLDivElement | null>(null), [taille, setTaille] = useState(1), la = useIsPresent();
  useLayoutEffect(() => {
    const ajuster = () => {
      const h = boite.current?.offsetHeight || 0, paysage = window.innerWidth > window.innerHeight;
      if (h) setTaille(Math.min(1, window.innerHeight * (paysage ? 0.96 : 0.66) / h));
    };
    ajuster();
    const o = new ResizeObserver(ajuster); o.observe(boite.current!);
    window.addEventListener('resize', ajuster);
    return () => { o.disconnect(); window.removeEventListener('resize', ajuster); };
  }, []);
  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center landscape:justify-end landscape:pr-3" style={{ transform: `scale(${taille})`, transformOrigin: 'bottom center' }}>
    <motion.div ref={boite} initial={{ y: '105%' }} animate={{ y: 0 }} exit={{ y: '105%' }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className={`${la ? 'pointer-events-auto' : ''} w-full max-w-lg landscape:max-w-[420px] px-3.5 pt-3.5 pb-[max(env(safe-area-inset-bottom),0.9rem)] flex flex-col gap-2.5`}
      style={{ background: 'linear-gradient(#EAF4FF, #CFE6FF)', borderRadius: '30px 30px 0 0', boxShadow: '0 -10px 34px #0b225059, inset 0 2px 0 #fff' }}>
      {children}
    </motion.div>
    </div>
  );
}

/** LE bouton de l'ecran : la suite. Un reflet y passe. */
function Suite({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  const calme = useAnimationsReduites();
  return (
    <motion.button whileTap={{ scale: 0.97, y: 2 }} onClick={onClick}
      className="relative overflow-hidden w-full min-h-[54px] rounded-[20px] px-4 font-display font-black text-[clamp(17px,5vw,21px)] leading-tight"
      style={{ background: 'linear-gradient(#5FF0A0, #25CE73)', color: '#06301A', boxShadow: '0 5px 0 #149352, 0 12px 22px #0b225040, inset 0 2px 0 #ffffffb0' }}>
      {!calme && <motion.span aria-hidden className="absolute inset-y-0 w-16 -skew-x-12" style={{ background: 'linear-gradient(90deg, transparent, #ffffff99, transparent)' }}
        initial={{ left: '-30%' }} animate={{ left: ['-30%', '130%'] }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.2 }} />}
      <span className="relative">{children}</span>
    </motion.button>
  );
}

const Etiquette = ({ children }: { children: React.ReactNode }) =>
  <span className="text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: PETIT }}>{children}</span>;

function Pas({ sens, onClick, inactif, nom }: { sens: 1 | -1; onClick: () => void; inactif?: boolean; nom: string }) {
  const I = sens > 0 ? Plus : Minus;
  return (
    <motion.button whileTap={{ scale: 0.88 }} disabled={inactif} onClick={onClick} aria-label={nom}
      className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-30" style={{ background: '#E3F0FF', boxShadow: 'inset 0 -2px 0 #0b22501f' }}>
      <I className="w-5 h-5" color={ENCRE} strokeWidth={3} />
    </motion.button>
  );
}

/** Le reglage : le lancement, les appuis, la marque ; et la piste, vue de dessus. */
function Reglages({ R, setR, profil, marqueDe, a, onPartir }: {
  R: Reglage; setR: (x: Reglage) => void; profil: any; marqueDe: (l: Lancement, n: number) => number; a: Athlete; onPartir: () => void;
}) {
  const P = appuisPossibles(profil, R.lancement) as number[], i = P.indexOf(R.appuis), mieux = meilleursAppuis(profil, R.lancement) as { n: number };
  const lancer = (l: Lancement) => {
    const Q = appuisPossibles(profil, l) as number[], n = Q.includes(R.appuis) ? R.appuis : Q[Q.length - 1];
    setR({ lancement: l, appuis: n, marque: marqueDe(l, n) });
  };
  const compter = (n: number) => setR({ ...R, appuis: n, marque: marqueDe(R.lancement, n) });
  const bouger = (d: number) => setR({ ...R, marque: arrondir(Math.max(8, Math.min(PISTE - LANCEMENTS[R.lancement].approche, R.marque + d))) });
  const connue = a.elan?.marques[cleDe(R)] != null;
  const dit = R.appuis < mieux.n ? dans([`Élan court : la planche est plus facile à viser. Ta vraie vitesse, tu l’as vers ${mieux.n} appuis.`, `Short run-up: the board is easier to hit. Your real speed comes around ${mieux.n} steps.`])
    : R.appuis > mieux.n ? dans([`Élan long : tu risques de ralentir avant la planche. Essaie ${mieux.n} appuis.`, `Long run-up: you may slow down before the board. Try ${mieux.n} steps.`])
    : dans([`${mieux.n} appuis : c’est là que tu arrives le plus vite. Reste à trouver ta marque.`, `${mieux.n} steps: that’s where you arrive fastest. Now find your mark.`]);
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(NOMS) as Lancement[]).map(l => {
          const { nom, dit: d, Icone } = NOMS[l], ici = l === R.lancement;
          return (
            <motion.button key={l} whileTap={{ scale: 0.95 }} onClick={() => lancer(l)} aria-pressed={ici}
              className="relative px-1.5 pt-2 pb-2 flex flex-col items-center text-center" style={{ ...CARTE, outline: ici ? `3px solid ${BLEU}` : 'none', outlineOffset: -1 }}>
              <motion.span animate={ici ? { y: [0, -3, 0] } : { y: 0 }} transition={ici ? { duration: 0.7, repeat: Infinity } : {}}>
                <Icone className="w-6 h-6" color={ici ? BLEU : PETIT} strokeWidth={2.4} />
              </motion.span>
              <b className="mt-0.5 font-display font-black text-[15px] leading-tight">{dans(nom)}</b>
              <span className="text-[11px] leading-tight" style={{ color: SECOND }}>{dans(d)}</span>
            </motion.button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="px-2 pt-1.5 pb-2 text-center" style={CARTE}>
          <Etiquette>{dans(['Appuis', 'Steps'])}</Etiquette>
          <div className="flex items-center justify-between">
            <Pas sens={-1} inactif={i <= 0} onClick={() => compter(P[i - 1])} nom={dans(['Deux appuis de moins', 'Two steps fewer'])} />
            <motion.b key={R.appuis} initial={{ scale: 1.35 }} animate={{ scale: 1 }} className="font-display font-black text-[30px] leading-none tabular-nums">{R.appuis}</motion.b>
            <Pas sens={1} inactif={i >= P.length - 1} onClick={() => compter(P[i + 1])} nom={dans(['Deux appuis de plus', 'Two steps more'])} />
          </div>
        </div>
        <div className="px-2 pt-1.5 pb-2 text-center" style={CARTE}>
          <Etiquette>{connue ? dans(['Ta marque', 'Your mark']) : dans(['Marque à l’œil', 'Mark by eye'])}</Etiquette>
          <div className="flex items-center justify-between">
            <Pas sens={-1} onClick={() => bouger(-0.05)} nom={dans(['Avancer la marque de 5 cm', 'Mark 5 cm closer'])} />
            <motion.b key={R.marque} initial={{ scale: 1.2 }} animate={{ scale: 1 }} className="font-display font-black text-[19px] leading-none tabular-nums">{metres(R.marque)} m</motion.b>
            <Pas sens={1} onClick={() => bouger(0.05)} nom={dans(['Reculer la marque de 5 cm', 'Mark 5 cm back'])} />
          </div>
        </div>
      </div>
      <PisteElan R={R} profil={profil} />
      <p className="min-h-[2.6em] text-[13px] leading-[1.3] font-medium text-center px-1" style={{ color: SECOND }}>{dit}</p>
      <Suite onClick={onPartir}>{dans(['S’élancer', 'Run up'])}</Suite>
    </>
  );
}

/** LA PISTE, VUE DE DESSUS : la marque a gauche, la planche a droite, un pied par appui — une vague les parcourt. */
function PisteElan({ R, profil }: { R: Reglage; profil: any }) {
  const L = 340, X = (m: number) => L - 26 - m * (L - 40) / PISTE, calme = useAnimationsReduites();   // m : metres avant la ligne
  const pieds = Array.from({ length: R.appuis }, (_, k) => auxAppuis(profil, R.lancement, k + 1).pied as number);
  const app = LANCEMENTS[R.lancement].approche;
  return (
    <svg viewBox={`0 0 ${L} 44`} className="w-full block" role="img" aria-label={dans([`${R.appuis} appuis, marque à ${metres(R.marque)} m`, `${R.appuis} steps, mark at ${metres(R.marque)} m`])}>
      <rect x="4" y="13" width={L - 30} height="22" rx="4" fill="#2F6BE6" />
      <path d={`M4 14.5H${L - 26}M4 33.5H${L - 26}`} stroke="#fff" strokeWidth="1.6" />
      <rect x={L - 26} y="9" width="22" height="30" rx="4" fill="#F4DDA4" />
      <rect x={X(0.35)} y="13" width="4" height="22" fill="#fff" />
      <rect x={X(0) + 0.6} y="13" width="1.8" height="22" fill={ROUGE} />
      {app > 0 && <line x1={X(R.marque + app)} x2={X(R.marque)} y1="24" y2="24" stroke="#fff" strokeWidth="2.4" strokeDasharray="1 5" strokeLinecap="round" />}
      {pieds.map((p, k) => (
        <motion.ellipse key={k} cx={X(R.marque - p + 0.12)} cy={k % 2 ? 28 : 20} rx="3.1" ry="1.9" fill="#fff"
          animate={calme ? { opacity: 1 } : { opacity: [0.45, 1, 0.45], scale: [1, 1.5, 1] }}
          transition={calme ? {} : { duration: 0.5, delay: k * 0.09, repeat: Infinity, repeatDelay: R.appuis * 0.09 + 0.5 }} />
      ))}
      <g transform={`translate(${X(R.marque)} 0)`}>
        <path d="M0 37V3" stroke={ENCRE} strokeWidth="1.8" /><path d="M0 3l11 4.2L0 11.4z" fill={ORANGE} />
      </g>
    </svg>
  );
}

/** Le compte a rebours des appuis : on sait ou l'on en est, et la planche arrive. */
function Rebours({ reste }: { reste: number | null }) {
  if (reste == null) return null;
  const fin = reste <= 3;
  return (
    <div className="absolute inset-x-0 top-[15%] flex flex-col items-center">
      <motion.b key={reste} initial={{ scale: fin ? 1.7 : 1.25, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.16 }}
        className="font-display font-black italic leading-none tabular-nums"
        style={{ fontSize: reste ? (fin ? 92 : 64) : 44, color: reste ? (fin ? '#FFD23F' : '#fff') : '#5FF0A0', textShadow: OMBRE_TITRE }}>
        {reste || dans(['Planche !', 'Board!'])}
      </motion.b>
      {reste > 0 && <span className="mt-1 text-[12px] font-extrabold tracking-[0.18em] uppercase text-white" style={{ textShadow: '0 1px 4px #0B2250' }}>{dans(['appuis', 'steps'])}</span>}
    </div>
  );
}

/* ------------------------------------------------------------ apres l'essai */

function Retour({ vu, dernier, onSuite, onRegler, marqueDe, profil }: {
  vu: Vu; dernier: boolean; onSuite: (x: Reglage) => void; onRegler: (x: Reglage) => void; marqueDe: (l: Lancement, n: number) => number; profil: any;
}) {
  const { b, R } = vu, cale = b.calage === 'cale', bouge = Math.round((b.marque - R.marque) * 100);   // (cm ; plus grand : on recule)
  const couleur = cale ? VERT : b.cm > 40 ? ROUGE : ORANGE, suivant = { ...R, marque: b.marque };
  const perdu = vu.perte >= 0.05 ? dixieme(Math.max(0.1, vu.perte)) : null;
  const pourquoi = cale ? dans(['Ton dernier appui tombe juste. C’est ça, un élan réglé.', 'Your last step lands right. That’s a tuned run-up.'])
    : vu.raison === 'traverse' ? dans(['Tu as traversé sans sauter : pose et garde un pouce à la planche.', 'You ran through without jumping: press and hold a thumb at the board.'])
    : !bouge ? dans(['Garde ta marque : elle est bonne. Ton pied varie un peu d’une course à l’autre.', 'Keep your mark: it’s a good one. Your foot varies a little from run to run.'])
    : vu.raison === 'planche' ? (b.calage === 'loin' ? dans(['Avec cette marque, ton pied passe la ligne : tu as mordu.', 'From this mark, your foot goes past the line: foul.'])
      : dans(['Tu as dû t’étirer pour toucher la planche, et tu as mordu.', 'You had to stretch to reach the board, and you fouled.']))
    : b.calage === 'loin'
      ? dans([`Tu as dû piétiner pour ne pas mordre${perdu ? ` : ${perdu} m/s de perdu` : ''}.`, `You had to chop your steps${perdu ? `: ${perdu} m/s lost` : ''}.`])
      : dans([`Tu as dû t’étirer pour toucher la planche${perdu ? ` : ${perdu} m/s de perdu` : ''}.`, `You had to stretch to reach the board${perdu ? `: ${perdu} m/s lost` : ''}.`]);
  // UNE CHOSE A LA FOIS : tant que la marque est a corriger, on ne parle que d'elle ; le nombre d'appuis vient ensuite.
  const autre = cale && (b.conseil === 'plus' || b.conseil === 'moins');
  const aussi = b.conseil === 'rythme' ? dans(['Tape plus vite, et sans trou : ton pied tombera toujours au même endroit.', 'Tap faster and evenly: your foot will land in the same place every time.'])
    : b.conseil === 'planche' ? (vu.metres == null ? dans(['Ta marque est bonne. Appuie un souffle plus tôt.', 'Your mark is good. Press a touch earlier.']) : dans(['Ta marque est bonne. Laisse venir la planche avant d’appuyer.', 'Your mark is good. Let the board come before you press.']))
    : !cale && bouge && Math.abs(bouge) < b.cm * 0.7 ? dans(['Ton pied varie un peu à chaque course : corrige en douceur.', 'Your foot varies a little each run: adjust gently.'])
    : !autre ? null
    : b.conseil === 'plus' ? dans([`Tu accélères encore à la planche : essaie ${b.appuis} appuis.`, `You’re still speeding up at the board: try ${b.appuis} steps.`])
    : dans([`Tu ralentis avant la planche : essaie ${b.appuis} appuis.`, `You slow down before the board: try ${b.appuis} steps.`]);
  return (
    <>
      <div className="text-center">
        <motion.h2 initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 17, delay: 0.95 }}
          className="font-display font-black italic text-[clamp(25px,7.6vw,32px)] leading-none" style={{ color: couleur }}>
          {cale ? dans(['Élan calé !', 'Run-up tuned!']) : b.calage === 'loin' ? dans([`${b.cm} cm trop loin`, `${b.cm} cm too far`]) : dans([`${b.cm} cm trop court`, `${b.cm} cm too short`])}
        </motion.h2>
        <p className="mt-1 text-[13px] font-medium" style={{ color: SECOND }}>{dans([`Là où tombait ton ${R.appuis}e appui`, `Where step ${R.appuis} was landing`])}</p>
      </div>
      <DernierAppui delta={b.delta} couleur={couleur} />
      <div className="grid grid-cols-3 gap-2">
        <Note nom={dans(['Calage', 'Accuracy'])} v={b.notes.calage} dit={`${b.cm} cm`} k={0} />
        <Note nom={dans(['Vitesse', 'Speed'])} v={b.notes.vitesse} dit={vu.vElan ? `${dixieme(vu.vElan)} m/s` : '–'} k={1} />
        <Note nom={dans(['Saut', 'Jump'])} v={b.notes.planche} dit={vu.metres ? `${metres(vu.metres)} m` : dans(['nul', 'foul'])} k={2} />
      </div>
      <p className="min-h-[2.6em] text-[13.5px] leading-[1.3] font-semibold text-center px-1">{pourquoi}{aussi && <span className="font-medium" style={{ color: SECOND }}> {aussi}</span>}</p>
      <Suite onClick={() => onSuite(suivant)}>
        {dernier ? dans(['Voir le bilan', 'See the results']) : cale || !bouge ? dans(['Essai suivant', 'Next attempt'])
          : bouge > 0 ? dans([`Reculer ma marque de ${bouge} cm`, `Move my mark back ${bouge} cm`]) : dans([`Avancer ma marque de ${-bouge} cm`, `Move my mark up ${-bouge} cm`])}
      </Suite>
      {!dernier && <button onClick={() => onRegler(autre && (appuisPossibles(profil, R.lancement) as number[]).includes(b.appuis)
        ? { lancement: R.lancement, appuis: b.appuis, marque: marqueDe(R.lancement, b.appuis) } : suivant)}
        className="min-h-[40px] text-[14px] font-bold underline underline-offset-4 decoration-2" style={{ color: ENCRE, textDecorationColor: '#0b225040' }}>
        {autre ? dans([`Essayer ${b.appuis} appuis`, `Try ${b.appuis} steps`]) : dans(['Changer mon élan', 'Change my run-up'])}
      </button>}
    </>
  );
}

function Note({ nom, v, dit, k }: { nom: string; v: number; dit: string; k: number }) {
  const c = v >= 0.8 ? VERT : v >= 0.45 ? ORANGE : ROUGE;
  return (
    <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 22, delay: 0.15 + 0.07 * k }} className="px-2.5 pt-1.5 pb-2" style={CARTE}>
      <Etiquette>{nom}</Etiquette>
      <b className="block font-display font-black text-[17px] leading-tight tabular-nums whitespace-nowrap">{dit}</b>
      <span className="mt-1 block h-1.5 rounded-full overflow-hidden" style={{ background: '#0b22501a' }}>
        <motion.span className="block h-full rounded-full" style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${Math.max(6, v * 100)}%` }} transition={{ delay: 0.5 + 0.1 * k, duration: 0.6 }} />
      </span>
    </motion.div>
  );
}

/** LE DERNIER APPUI, VU DE DESSUS : le pied arrive, se pose, et la regle dit de combien. */
function DernierAppui({ delta, couleur }: { delta: number; couleur: string }) {
  const calme = useAnimationsReduites(), vise = -0.08;   // (la pointe visee, avant la ligne : sauts-elan.js, CIBLE)
  const demi = Math.max(0.62, Math.abs(delta) + 0.42), L = 340, K = L / (2 * demi), X = (m: number) => L / 2 + (m - vise) * K;   // m : metres apres la ligne
  const pied = vise + delta, S = 0.27 * K, cale = Math.abs(delta) <= 0.1;
  return (
    <svg viewBox={`0 0 ${L} 78`} className="w-full block rounded-2xl" role="img" aria-label={`${Math.round(delta * 100)} cm`}>
      <rect width={L} height="78" fill="#2F6BE6" />
      <rect x={X(-0.2)} width={0.2 * K} height="78" fill="#fff" />
      <rect x={X(0)} width={0.1 * K} height="78" fill="#7DB36A" />
      <rect x={X(0)} width="2.5" height="78" fill={ROUGE} />
      <rect x={X(0.1)} width={Math.max(0, L - X(0.1))} height="78" fill="#2558C4" />
      {!cale && <Semelle x={X(vise)} s={S} fill="none" stroke="#0B225066" strokeWidth="1.6" strokeDasharray="4 3" />}
      <motion.g initial={calme ? false : { x: -L * 0.7, y: -16, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} transition={{ duration: 0.55, delay: 0.3, ease: [0.2, 0.7, 0.3, 1] }}>
        <Semelle x={X(pied)} s={S} fill={ENCRE} />
      </motion.g>
      {!cale && (
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }}>
          <motion.line x1={X(vise)} x2={X(pied)} y1="68" y2="68" stroke={couleur} strokeWidth="4" strokeLinecap="round" initial={calme ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.85, duration: 0.4 }} />
          <path d={`M${X(vise)} 62v12M${X(pied)} 62v12`} stroke={couleur} strokeWidth="3" strokeLinecap="round" />
        </motion.g>
      )}
    </svg>
  );
}
/** Une semelle vue de dessus, la pointe en `x`, longue de `s`. */
function Semelle({ x, s, ...p }: { x: number; s: number } & React.SVGProps<SVGPathElement>) {
  const h = s * 0.19, y = 34, X = (u: number) => (x - s + u * s).toFixed(1), Y = (u: number) => (y + u * h).toFixed(1);
  return <path d={`M${X(0)} ${Y(0)}C${X(0)} ${Y(-1.1)} ${X(0.2)} ${Y(-1)} ${X(0.4)} ${Y(-0.7)}C${X(0.55)} ${Y(-0.6)} ${X(0.62)} ${Y(-1.25)} ${X(0.8)} ${Y(-1.1)}C${X(0.95)} ${Y(-0.95)} ${X(1)} ${Y(-0.45)} ${X(1)} ${Y(0.05)}C${X(1)} ${Y(0.75)} ${X(0.88)} ${Y(1.05)} ${X(0.72)} ${Y(1)}C${X(0.55)} ${Y(0.95)} ${X(0.5)} ${Y(0.7)} ${X(0.35)} ${Y(0.75)}C${X(0.18)} ${Y(0.95)} ${X(0)} ${Y(0.95)} ${X(0)} ${Y(0)}Z`} {...p} />;
}

/* ------------------------------------------------------------ le bilan */

function Fin({ a, vus, R, res, onFin }: { a: Athlete; vus: Vu[]; R: Reglage; res: { score: number; r: Seance | null } | null; onFin: () => void }) {
  const sauts = vus.map(v => v.metres ?? 0), long = Math.max(0, ...sauts), rec = !!a.elan?.saut && long > 0 && long >= a.elan.saut;
  const premier = vus[0]?.b.cm ?? 0, meilleur = Math.min(...vus.map(v => v.b.cm)), S = res?.r;
  const COULEURS: Record<string, string> = { vitesse: ROUGE, force: ORANGE, technique: BLEU, endurance: VERT };
  return (
    <>
      <div className="flex items-center gap-3">
        <motion.b initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 340, damping: 15 }}
          className="shrink-0 w-[74px] h-[74px] rounded-full flex items-center justify-center font-display font-black text-[25px] tabular-nums" style={{ background: CREME, boxShadow: `0 6px 16px #0b225030, inset 0 0 0 6px ${(res?.score ?? 0) >= 0.7 ? VERT : (res?.score ?? 0) >= 0.4 ? ORANGE : ROUGE}` }}>
          {Math.round((res?.score ?? 0) * 100)}
        </motion.b>
        <div className="min-w-0">
          <h2 className="font-display font-black italic text-[24px] leading-tight">{(res?.score ?? 0) >= 0.7 ? dans(['Belle séance !', 'Great session!']) : dans(['Séance faite', 'Session done'])}</h2>
          <p className="text-[13.5px] leading-snug font-medium" style={{ color: SECOND }}>
            {meilleur < premier ? dans([`De ${premier} cm à ${meilleur} cm de la bonne place.`, `From ${premier} cm to ${meilleur} cm off the spot.`]) : dans([`À ${meilleur} cm de la bonne place au mieux.`, `${meilleur} cm off the spot at best.`])}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="px-3 pt-2 pb-2.5" style={CARTE}>
          <Etiquette>{dans(['Ton élan', 'Your run-up'])}</Etiquette>
          <b className="block font-display font-black text-[18px] leading-tight">{R.appuis} {dans(['appuis', 'steps'])}</b>
          <span className="text-[13px] font-medium" style={{ color: SECOND }}>{dans(NOMS[R.lancement].nom)} · {metres(R.marque)} m</span>
        </div>
        <div className="px-3 pt-2 pb-2.5" style={CARTE}>
          <Etiquette>{rec ? dans(['Ton record', 'Your best']) : dans(['Plus long saut', 'Longest jump'])}</Etiquette>
          <b className="block font-display font-black text-[18px] leading-tight tabular-nums">{long ? `${metres(long)} m` : '–'}</b>
          <span className="text-[13px] font-medium" style={{ color: SECOND }}>{!rec && a.elan?.saut ? `${dans(['Record', 'Best'])} ${metres(a.elan.saut)} m` : dans(['à l’entraînement', 'in training'])}</span>
        </div>
      </div>
      <div className="px-3 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center" style={CARTE}>
        {S?.blessure ? <b style={{ color: ROUGE }}>{S.type ? dans(BLESSURES[S.type].nom) : mot('blessure_s')} · {a.blessure} {dans(['sem. d’arrêt', 'wk out'])}</b>
          : S?.maitrise ? <span className="text-[13.5px] font-semibold"><b className="block font-display font-black text-[17px]" style={{ color: VERT }}>{dans(['Maîtrise · +1 en réputation', 'Mastery · +1 reputation'])}</b>
              {dans(['Tes qualités sont au plafond de ta catégorie.', 'Your stats are at your category’s cap.'])}</span>
          : S && Object.values(S.gains).some(v => (v || 0) > 0)
            ? Object.entries(S.gains).map(([k, v]) => <b key={k} className="font-display font-black text-[17px]" style={{ color: COULEURS[k] }}>{mot(k)} +{lang() === 'fr' ? String(v).replace('.', ',') : v}</b>)
            : <span className="text-[13.5px] font-semibold">{dans(['Tes qualités sont au maximum de ta catégorie : c’est la compétition qui ouvre la suite.', 'Your stats are at your category’s cap: competing opens the next step.'])}</span>}
        {S && !S.blessure && !S.maitrise && <span className="w-full text-[12px] font-medium" style={{ color: SECOND }}>{intervenant(a).nom} · +{intervenant(a).bonus} %{S.gene ? ` · ${dans(BLESSURES[S.gene].gene)}` : ''}</span>}
      </div>
      <Suite onClick={onFin}>{dans(['Continuer', 'Continue'])}</Suite>
    </>
  );
}

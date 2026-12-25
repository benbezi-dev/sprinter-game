// CE QUI BOUGE DERRIERE LES TROIS CARTES DU CHOIX DE CARRIERE (Legende.tsx, CarriereAthlete.tsx) — cartes-carriere.css.
import React from 'react';
import './cartes-carriere.css';
import { ChevronRight, Lock } from 'lucide-react';
// Peints pour la Carriere le 23/12 (Imagegen, maquettes-carriere/v3/img) ; la couronne est dessinee en vectoriel.
import cielClassique from '@/assets/cartes-carriere/classique.webp';
import nuitLegende from '@/assets/cartes-carriere/legende.webp';
import coupe from '@/assets/cartes-carriere/coupe.webp';
import couronne from '@/assets/cartes-carriere/couronne.svg';

const style = (v: Record<string, string>) => v as React.CSSProperties;

/** Le reflet qui traverse la carte. */
export const Reflet = ({ couleur }: { couleur?: string }) =>
  <span aria-hidden className="mc-reflet" style={couleur ? style({ '--reflet': couleur }) : undefined} />;

/** Des traits de vitesse, au ras des bords : jamais derriere les mots, ils les barreraient. */
const TRAITS = [[5, 130, 2.6, 0], [12, 80, 1.9, .8], [87, 95, 2.2, .3], [94, 170, 3.1, 1.5]];
export const Couloirs = ({ couleur, force = '.42' }: { couleur?: string; force?: string }) => (
  <span aria-hidden className="mc-couloirs" style={style({ '--o': force, ...(couleur ? { '--trait': couleur } : {}) })}>
    {TRAITS.map(([y, l, d, r]) => <i key={y} style={style({ '--y': `${y}%`, '--l': `${l}px`, '--d': `${d}s`, '--r': `${-r}s` })} />)}
  </span>
);

/** Des grains de lumiere qui montent, derriere l'icone et la fleche seulement (le texte reste net). */
const GRAINS = [[2, 4, 4.2, 0, 6], [6, 3, 5.4, 2.1, -5], [10, 5, 4.8, 3.4, 5], [14, 3, 6, 1.2, -8], [86, 4, 5, 4.1, 6], [91, 3, 4.4, 2.7, -4], [96, 4, 5.8, .6, 4]];
export const Grains = ({ couleur }: { couleur?: string }) => (
  <>
    {GRAINS.map(([x, t, d, r, dx]) => <span key={x} aria-hidden className="mc-grain"
      style={style({ '--x': `${x}%`, '--t': `${t}px`, '--d': `${d}s`, '--r': `${-r}s`, '--dx': `${dx}px`, ...(couleur ? { '--grain': couleur } : {}) })} />)}
  </>
);

/** Des eclats en croix qui s'allument sur l'or. */
const Eclats = ({ points }: { points: [number, number, number, number][] }) => (
  <>{points.map(([x, y, t, r]) => <span key={`${x}-${y}`} aria-hidden className="mc-eclat"
    style={style({ '--x': `${x}%`, '--y': `${y}%`, '--t': `${t}px`, '--r': `${r}s` })} />)}</>
);

/** Un feu d'artifice : seize branches qui s'ouvrent puis s'eteignent. */
const Feu = ({ x, y, t, r, couleur }: { x: string; y: string; t: number; r: number; couleur: string }) => (
  <svg aria-hidden viewBox="-50 -50 100 100" className="mc-feu" style={style({ '--x': x, '--y': y, '--t': `${t}px`, '--r': `${r}s` })}>
    {Array.from({ length: 16 }, (_, i) => {
      const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a), l = i % 2 ? 34 : 46;
      return <g key={i}><path d={`M${c * 13} ${s * 13}L${c * l} ${s * l}`} stroke={couleur} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx={c * l} cy={s * l} r="2.4" fill="#FFF6D0" /></g>;
    })}
  </svg>
);

const Mots = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <span className="flex-1 min-w-0 flex flex-col gap-1">
    <span className="mc-titre whitespace-nowrap text-[min(23px,5.6vw)] md:text-[27px]">{titre}</span>
    {children}
  </span>
);
const Rond = () => <span className="mc-rond"><span aria-hidden className="mc-onde" /><ChevronRight size={22} strokeWidth={3} className="mc-fleche" /></span>;
const CARTE = 'mc mc-peinte w-full rounded-[22px] px-3 py-3 md:py-4 min-h-[88px] flex items-center gap-3 text-left shadow-2xl';

/** LA CLASSIQUE : un ciel de feu, l'eclair au loin, la coupe a aller chercher. */
export function CarteClassique({ titre, sous, onChoisir }: { titre: string; sous: string; onChoisir: () => void }) {
  return (
    <button onClick={onChoisir} className={CARTE}>
      <span aria-hidden className="mc-fond">
        <span className="mc-ciel"><img src={cielClassique} alt="" className="mc-decor" /></span>
        <span className="mc-foudre" />
        <span className="absolute inset-0 bg-gradient-to-r from-[#5A1206]/60 via-[#5A1206]/25 to-transparent" />
        <Couloirs couleur="#FFE9B8" force=".6" /><Grains couleur="#FFD45E" />
      </span>
      <Reflet couleur="#ffffff4d" />
      <span aria-hidden className="mc-objet size-16 shrink-0">
        <img src={coupe} alt="" className="mc-coupe size-full" />
        <Eclats points={[[30, 16, 17, 0], [66, 34, 12, 1.3], [50, 78, 10, 2.2]]} />
      </span>
      <Mots titre={titre}><span className="mc-sous text-[13px] md:text-[15px]">{sous}</span></Mots>
      <Rond />
    </button>
  );
}

/** LA LEGENDE : la nuit du grand stade. Fermee (`fermee`), elle attend dans l'ombre et ne se touche pas. */
export function CarteLegende({ titre, sous, onChoisir, fermee }: {
  titre: string; sous: string; onChoisir: () => void; fermee?: { compte: string; part: number };
}) {
  const dedans = (
    <>
      <span aria-hidden className="mc-fond">
        <span className="mc-ciel"><img src={nuitLegende} alt="" className="mc-decor" /></span>
        <span className="absolute inset-0 bg-gradient-to-r from-[#1A0B4A]/75 via-[#1A0B4A]/35 to-transparent" />
        {!fermee && <>
          <span className="mc-faisceau" style={style({ '--x': '74%', '--a': '-24deg', '--b': '6deg', '--r': '0s' })} />
          <span className="mc-faisceau" style={style({ '--x': '90%', '--a': '20deg', '--b': '-14deg', '--r': '-2.4s' })} />
          <Feu x="83%" y="12%" t={52} r={0} couleur="#FFC94A" />
          <Feu x="96%" y="22%" t={46} r={1.5} couleur="#4FE3E0" />
          <Feu x="95%" y="84%" t={42} r={2.9} couleur="#FF8FC7" />
          <span className="mc-rayons" /><span className="mc-or" /><Grains />
        </>}
        {fermee && <span className="absolute inset-0 bg-[#0B0626]/60" />}
      </span>
      {!fermee && <Reflet couleur="#ffe9a859" />}
      <span aria-hidden className="mc-objet size-16 shrink-0">
        <img src={couronne} alt="" className={`size-full ${fermee ? 'mc-eteinte' : 'mc-couronne'}`} />
        {!fermee && <Eclats points={[[50, 12, 18, .4], [30, 24, 11, 1.7], [68, 60, 12, 2.6]]} />}
        {fermee && <span className="mc-verrou"><Lock size={19} strokeWidth={2.8} className="mc-cadenas" /></span>}
      </span>
      <Mots titre={titre}>
        <span className="mc-sous text-[13px] md:text-[15px]">{sous}</span>
        {fermee && <span className="mc-compte text-[13px] md:text-[15px]">{fermee.compte}</span>}
      </Mots>
      {!fermee && <Rond />}
      {fermee && <span className="!absolute left-0 bottom-0 h-1.5 w-full bg-white/20">
        <span className="mc-jauge block h-full bg-[#FFC94A]" style={{ width: `${fermee.part * 100}%` }} />
      </span>}
    </>
  );
  const v = style({ '--i': '1', '--or': '#FFC94A' });
  // FERMEE : pas un bouton, rien ne s'y passe au toucher.
  return fermee ? <div aria-disabled className={`${CARTE} cursor-default`} style={v}>{dedans}</div>
    : <button onClick={onChoisir} className={CARTE} style={v}>{dedans}</button>;
}

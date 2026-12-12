// LES AUTRES JEUX, MIS EN VALEUR (12/12/2026, « mets Jumper, Hurdlers et
// Thrower plus en valeur, indique aussi la navigation entre chaque jeu »).
//
// Avant : trois mots de 9 px a 40 % d'opacite, qu'on ne voyait pas. Ici, une
// tuile par jeu, dans sa couleur (MONDES, game/mondes.ts), avec son pictogramme,
// et — c'est le point — l'endroit ou il se trouve par rapport a Sprinter : a
// gauche, en bas, a droite. Les tuiles sont rangees comme les jeux le sont
// autour de l'accueil, la fleche pousse dans cette direction, et une ligne
// rappelle qu'on peut aussi glisser l'ecran (hooks/use-geste-mondes.ts).
//
// Depuis Hurdlers et Jumper, le meme langage pour revenir : une pastille
// SPRINTER dans sa couleur, la fleche du retour et le geste qui y mene.

import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { MONDES, allerAu, type Monde } from '@/game/mondes';
import { SprinterApp } from '@/game/engine';

type Autre = Exclude<Monde, 'sprinter'>;

/** Les pictogrammes, dessines au trait pour rester lisibles a 18 px. */
function Picto({ monde, className }: { monde: Autre; className?: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (monde === 'hurdlers') {
    // une haie : deux montants, la latte, les pieds
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path {...p} d="M4 7h16M6 7v13M18 7v13M3 20h6M15 20h6" />
      </svg>
    );
  }
  if (monde === 'jumper') {
    // la parabole du saut, de l'appel a la reception
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path {...p} d="M3 19c3-11 13-11 18 0" />
        <path {...p} d="M2 20h5M17 20h5" />
        <circle cx="12" cy="9.5" r="2" fill="currentColor" />
      </svg>
    );
  }
  // le cercle de lancer et l'engin qui part
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <ellipse {...p} cx="8" cy="17" rx="5.5" ry="2.5" />
      <path {...p} strokeDasharray="2 3" d="M9 13c2-6 7-8 11-6" />
      <circle cx="19.5" cy="7" r="2.2" fill="currentColor" />
    </svg>
  );
}

const PLACEMENT: Record<Autre, { lieu: string; Fleche: typeof ChevronLeft; pousse: string }> = {
  thrower: { lieu: 'jeux_gauche', Fleche: ChevronLeft, pousse: 'jeux-pousse-g' },
  hurdlers: { lieu: 'jeux_bas', Fleche: ChevronDown, pousse: 'jeux-pousse-b' },
  jumper: { lieu: 'jeux_droite', Fleche: ChevronRight, pousse: 'jeux-pousse-d' },
};

function Tuile({ monde }: { monde: Autre }) {
  const { N } = SprinterApp;
  const d = MONDES[monde];
  const { lieu, Fleche, pousse } = PLACEMENT[monde];
  const gauche = monde === 'thrower';
  return (
    <button
      onClick={() => allerAu(monde)}
      aria-label={`${d.nom} — ${N.t(lieu)}`}
      className="group relative min-w-0 flex flex-col items-center gap-0.5 rounded-xl border
                 px-1.5 py-2 serre:py-1.5 backdrop-blur-sm transition-transform
                 active:scale-[0.97] hover:brightness-125"
      style={{
        borderColor: d.accent.replace('rgb(', 'rgba(').replace(')', ',0.55)'),
        background: `linear-gradient(180deg, ${d.accent.replace('rgb(', 'rgba(').replace(')', ',0.22)')}, rgba(0,0,0,0.6))`,
        boxShadow: `0 0 14px ${d.accent.replace('rgb(', 'rgba(').replace(')', ',0.18)')}`,
      }}
    >
      <span className="flex items-center gap-1.5 min-w-0" style={{ color: d.accent }}>
        {gauche && <Fleche className={`w-4 h-4 shrink-0 ${pousse}`} />}
        <Picto monde={monde} className="w-[18px] h-[18px] shrink-0" />
        <span className="font-display font-black tracking-wide text-[13px] md:text-sm leading-none truncate">
          {d.nom}
        </span>
        {!gauche && <Fleche className={`w-4 h-4 shrink-0 ${pousse}`} />}
      </span>
      <span className="text-[9px] tracking-widest uppercase text-white/60 leading-none">
        {N.t(lieu)}
      </span>
    </button>
  );
}

/** Sur l'accueil de Sprinter : les trois autres jeux, a leur place. */
export function SelecteurJeux() {
  const { N } = SprinterApp;
  return (
    <div className="pt-1.5 pb-1">
      <div className="flex items-center justify-center gap-2 mb-1 text-[9px] tracking-[0.2em] uppercase text-white/55">
        <span className="h-px flex-1 bg-white/15" />
        <span className="font-bold text-white/80">{N.t('jeux_autres')}</span>
        <span>·</span>
        <span>{N.t('jeux_geste')}</span>
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <Tuile monde="thrower" />
        <Tuile monde="hurdlers" />
        <Tuile monde="jumper" />
      </div>
    </div>
  );
}

/**
 * Depuis Hurdlers (on remonte) ou Jumper (on revient a gauche) : le chemin du
 * retour, dans la couleur de Sprinter, avec le geste qui y mene.
 */
export function RetourSprinter({ depuis }: { depuis: 'hurdlers' | 'jumper' }) {
  const { N } = SprinterApp;
  const s = MONDES.sprinter;
  const haut = depuis === 'hurdlers';
  const Fleche = haut ? ChevronUp : ChevronLeft;
  return (
    <div className={`flex items-center gap-2 pt-1.5 pb-1 ${haut ? 'justify-center' : 'justify-start'}`}>
      <button
        onClick={() => allerAu('sprinter')}
        className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 backdrop-blur-sm
                   active:scale-[0.97] hover:brightness-125 transition-transform"
        style={{ borderColor: 'rgba(248,205,74,0.55)', background: 'rgba(0,0,0,0.55)', color: s.accent }}
      >
        <Fleche className={`w-4 h-4 ${haut ? 'jeux-pousse-h' : 'jeux-pousse-g'}`} />
        <span className="font-display font-black tracking-wide text-[13px] leading-none">{s.nom}</span>
      </button>
      <span className="text-[9px] tracking-widest uppercase text-white/55">
        {N.t(haut ? 'jeux_retour_haut' : 'jeux_retour_droite')}
      </span>
    </div>
  );
}

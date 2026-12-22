import React, { useState } from 'react';
import { Film, ImageDown, Loader2 } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { partager, type Course, type Sortie } from '@/game/affiche';
import { compteARebours, type Sortie as SortieVideo } from '@/game/review';
import { partagerLeFilm, useFilmDeLaCourse } from '@/game/film-course';

/**
 * L'IMAGE ET LE REPLAY D'UN DUEL DE SAUT, cote a cote comme a la fin d'une
 * course (OneShotEndScreen) : les memes modules, les memes mots, les memes
 * etats. Le replay ne s'annonce que s'il existe et qu'il est celui de ces sauts.
 */
const CASE = 'flex-1 min-w-0 py-2.5 md:py-3 rounded-xl font-black font-display tracking-widest text-[10px] md:text-xs border disabled:opacity-50 disabled:pointer-events-none transition-colors flex flex-col items-center justify-center leading-tight gap-0.5 ';
const SOUS = 'font-sans font-normal text-[9px] md:text-[10px] tracking-normal opacity-80 leading-snug text-center';

export function PartageDuel({ course, avecFilm }: { course: Course | null; avecFilm: boolean }) {
  const { N } = SprinterApp;
  const film = useFilmDeLaCourse();
  const [image, poser] = useState<'repos' | 'fabrique' | Sortie>('repos');
  const [video, sortir] = useState<SortieVideo | null>(null);
  const replay = avecFilm && film.genre === 'saut' && ['enregistre', 'prete', 'rendue', 'expiree'].includes(film.phase);
  if (!course && !replay) return null;
  const partagerLImage = async () => {
    poser('fabrique');
    poser(await partager(course!));
    setTimeout(() => poser('repos'), 3200);
  };
  return <div className="flex flex-row items-stretch gap-2 w-full">
    {course && <button onClick={partagerLImage} disabled={image === 'fabrique'}
      className={CASE + 'text-primary bg-primary/10 border-primary/30 hover:bg-primary/20'}>
      <span className="flex items-center gap-1.5 text-center">
        {image === 'fabrique' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageDown className="w-4 h-4" />}
        {N.t(image === 'fabrique' ? 'affiche_making' : 'sf_affiche')}
      </span>
      <span className={SOUS}>{N.t(image === 'telechargement' ? 'affiche_saved' : image === 'echec' ? 'affiche_failed' : 'sf_affiche_sous')}</span>
    </button>}
    {replay && <button onClick={async () => sortir(await partagerLeFilm())} disabled={film.phase !== 'prete'}
      className={CASE + 'text-emerald-300 bg-emerald-400/10 border-emerald-400/30 hover:bg-emerald-400/20'}>
      <span className="flex items-center gap-1.5 text-center">
        {film.phase === 'enregistre' ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" /> : <Film className="w-4 h-4 shrink-0" />}
        {N.t('video_replay')}
      </span>
      <span className={SOUS}>
        {film.phase === 'enregistre' ? N.t('review_making') : film.phase === 'expiree' ? N.t('review_gone')
          : film.phase === 'rendue' ? N.t(video === 'telechargement' ? 'review_saved' : 'review_rendue')
          : video === 'echec' ? N.t('review_failed')
          : `${N.t('review_left', { t: compteARebours(film.reste) })}${film.taille ? ` · ${(film.taille / 1_048_576).toFixed(1)} Mo` : ''}`}
      </span>
    </button>}
  </div>;
}

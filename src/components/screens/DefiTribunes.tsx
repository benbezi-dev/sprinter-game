import { useMemo, useState } from 'react';
import { Timer, Zap, ChevronDown } from 'lucide-react';
import type { Edition } from '@/game/championnats';
import type { CourseDuProgramme } from '@/game/regarder';
import { cleDuDefi, courirLeDefi, monMeilleur } from '@/game/defi-demie';
import { defisPublics, entrainementDepart } from '@/game/defi-tribunes';
import { SprinterApp } from '@/game/engine';

export function DefiTribunes({ e, programme, choix, choisir }: {
  e: Edition; programme: CourseDuProgramme[]; choix: string; choisir: (id: string) => void;
}) {
  const en = SprinterApp.N.getLang() === 'en';
  const defis = useMemo(() => defisPublics(e, programme), [e, programme]);
  const [erreur, signaler] = useState(false);
  const solo = entrainementDepart(e);
  if (!defis.length) return null;
  const d = defis.find(c => c.course.phase + '-' + c.course.numero === choix)
    ?? defis.find(c => c.genre === defis[defis.length - 1].genre)!;
  const chrono = (ms: number) => (ms / 1000).toFixed(3).replace('.', en ? '.' : ',') + ' s';
  const record = monMeilleur(cleDuDefi(d));
  const cible = d.coureurs[d.directs - 1] ?? d.coureurs[0];
  const titre = d.genre === 'serie' ? (en ? 'Would you have made the semis?' : 'Tu serais passé en demie ?')
    : d.genre === 'demie' ? (en ? 'Would you have made the final?' : 'Tu serais passé en finale ?')
    : (en ? 'Could you have won gold?' : 'Tu aurais pris l’or ?');
  return (
    <section aria-label={en ? 'Fan challenge' : 'Défi du public'}
      className="rounded-xl border border-primary/40 bg-gradient-to-br from-primary/15 via-[#111526] to-[#090c18] p-4 flex flex-col gap-3">
      <div>
        <div className="flex items-center gap-1.5 text-primary font-black text-[10px] tracking-[.18em] uppercase">
          <Zap size={14} fill="currentColor"/>{en ? 'Fan challenge · 60 m' : 'Défi du public · 60 m'}
        </div>
        <h2 className="font-display font-black text-xl leading-tight mt-1.5">{titre}</h2>
      </div>
      <label className="relative">
        <select aria-label={en ? 'Pick a race' : 'Choisis ta course'}
          className="appearance-none w-full min-h-11 rounded-lg bg-[#080b16] border border-white/20 text-white font-bold text-sm pl-3 pr-9"
          value={d.course.phase + '-' + d.course.numero} onChange={ev => { signaler(false); choisir(ev.target.value); }}>
          {defis.map(c => <option key={cleDuDefi(c)} value={c.course.phase + '-' + c.course.numero}>{c.titre} · {c.coureurs[0].nom} {chrono(c.coureurs[0].ms!)}</option>)}
        </select>
        <ChevronDown size={18} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"/>
      </label>
      <div className="text-[13px] leading-snug">
        <p className="flex items-center gap-1.5 mb-1.5 font-bold text-primary">
          <Timer size={15}/>{d.directs && d.coureurs.length >= d.directs ? (en ? 'Direct qualification' : 'Qualif directe') : (en ? 'Winning time' : 'Victoire')} · {chrono(cible.ms!)}
        </p>
        <p className="text-white/85">{en ? 'Wait for the gun. Tap left and right in turn, or use the arrow keys.' : 'Attends le coup de feu. Alterne vite gauche et droite avec tes pouces ou les flèches du clavier.'}</p>
      </div>
      <button onClick={() => { choisir(d.course.phase + '-' + d.course.numero); signaler(!courirLeDefi(d)); }}
        className="rounded-lg min-h-12 bg-primary text-primary-foreground font-black text-sm tracking-wider active:scale-[.98]">
        {en ? 'RUN THE 60 M' : 'COURIR LE 60 M'}
      </button>
      {solo && <button className="min-h-11 rounded-lg border border-teal-300/50 bg-teal-300/10 text-teal-200 font-bold text-sm"
        onClick={() => signaler(!courirLeDefi(solo))}>
        {en ? 'Practice the start · Dark track' : 'Travailler mon départ · Piste noire'}
      </button>}
      {erreur && <p role="alert">{en ? 'Choose another race.' : 'Choisis une autre course.'}</p>}
      <p className="text-center text-[11px] text-white/70 -mt-1">
        {record?.meilleur ? (en ? 'Personal best ' : 'Ton record ') + chrono(record.meilleur) : (en ? 'No account needed' : 'Sans compte')}
        {en ? ' · Unofficial' : ' · Hors classement'}
      </p>
    </section>
  );
}

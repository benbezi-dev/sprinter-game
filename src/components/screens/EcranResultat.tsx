// LA FIN D'UNE COURSE DE LA CARRIERE (24/12/2026, l'auteur : « la version avec le chrono en grand »), dans le style clair
// (maquettes-carriere/STYLE-CARRIERE.md) : l'athlete, le chrono en grand, ce qui s'est passe, et un seul bouton vert.
// Tout tient sans glisser ; le detail du repechage s'ouvre au toucher. Aucun calcul de regle ici : FinDeCourseAthlete
// (CarriereAthlete.tsx) lit le resultat et donne des textes prets.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, HeartPulse, Star, Wind, type LucideIcon } from 'lucide-react';
import { dans } from '@/game/athlete/mots';
import icTrophee from '@/game/athlete/decors/ic-trophee.webp';
import icArgent from '@/game/athlete/decors/ic-argent.webp';
import { AthleteEnScene, DecorStade, POSES, Retour, useEcran } from './CarriereClair';

export type Bilan = {
  sur: string; titre: string; bras: boolean;
  chrono?: number; record?: boolean; podium?: boolean; place?: string; vent?: string; ventTropFort?: boolean; blessure?: string;
  message?: string; prime?: string; reputation?: string;
  repechage?: { resume: string; lignes: [string, string][]; note: string };
};
export type Suite = { petit?: string; texte: string; faire: () => void };

/** Le chrono qui monte jusqu'au vrai temps, en une seconde ; tout de suite le vrai si les animations sont reduites. */
function Chrono({ s }: { s: number }) {
  const [v, setV] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? s : 0);
  useEffect(() => {
    if (v === s) return;
    const t0 = performance.now(); let id = 0;
    const tic = (t: number) => { const u = Math.min(1, Math.max(0, (t - t0) / 900)); setV(u === 1 ? s : s * (1 - (1 - u) ** 3)); if (u < 1) id = requestAnimationFrame(tic); };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [s]);
  return <span role="text" aria-label={`${s.toFixed(2)} s`}>{v.toFixed(2)}<small className="text-[.42em]"> s</small></span>;
}

export function EcranResultat({ b, look, secours, suite, plusTard }: {
  b: Bilan; look: any | null; secours: React.ReactNode; suite: Suite; plusTard?: Suite;
}) {
  const { large, h } = useEcran();
  const [ouvert, setOuvert] = useState(false);
  // on finit la course en tapant sur le bas de l'ecran : le bouton vert n'ecoute qu'une fois les doigts poses
  const [pret, setPret] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPret(true), 900); return () => clearTimeout(t); }, []);
  // (32 px en haut : le bandeau « version de test » s'y pose)
  // l'athlete se cadre entre le titre et le panneau, dont la hauteur depend de ce qu'il y a a dire
  const tete = useRef<HTMLElement>(null), panneau = useRef<HTMLDivElement>(null);
  const [zone, setZone] = useState<[number, number]>([0.2, 0.7]);
  useLayoutEffect(() => {
    const mesurer = () => {
      const t = tete.current, p = panneau.current; if (!t || !p) return;
      const H = window.innerHeight, z: [number, number] = [(t.offsetTop + t.offsetHeight) / H, window.innerWidth > window.innerHeight ? 1 : (H - p.offsetHeight) / H];
      setZone(v => Math.abs(v[0] - z[0]) + Math.abs(v[1] - z[1]) > 0.004 ? z : v);
    };
    mesurer();
    const o = new ResizeObserver(mesurer); o.observe(tete.current!); o.observe(panneau.current!);
    window.addEventListener('resize', mesurer);
    return () => { o.disconnect(); window.removeEventListener('resize', mesurer); };
  }, []);
  const cadre = cadrer(large ? 0.16 : zone[0], large ? 0.98 : zone[1], b.bras);
  const tuile = (I: LucideIcon, couleur: string, nom: string, v: string) => (
    <div className="cc-carte flex items-center gap-1.5 px-1.5 py-1.5 flex-auto min-w-0" style={{ ['--c' as any]: couleur }}>
      <span className="cc-pastille !w-8 !h-8"><I size={17} strokeWidth={2.6} /></span>
      <span className="min-w-0"><span className="cc-etiquette">{nom}</span><b className="font-black text-[16.5px] leading-none tabular-nums whitespace-nowrap">{v}</b></span>
    </div>
  );
  return (
    <div className="cc-ecran z-30 pointer-events-auto">
      <DecorStade />
      {look && <AthleteEnScene look={look} pose={b.bras ? POSES.bras : POSES.pret} secours={secours} x={large ? -0.24 : 0} y={cadre.y}
        plan={{ vise: [0, 1.05, 0], dist: cadre.dist, angle: -0.16, plongee: -0.05, champ: 25 }} />}
      <header ref={tete} className="absolute z-[2] top-[calc(env(safe-area-inset-top)+32px)] landscape:top-[max(12px,env(safe-area-inset-top))] left-[max(14px,env(safe-area-inset-left))] right-[max(14px,env(safe-area-inset-right))] landscape:right-auto landscape:w-[40%] text-center landscape:text-left">
        <p className="cc-sous cc-tombe text-[13px] leading-tight">{b.sur}</p>
        {b.chrono !== undefined ? <>
          <h2 className={`cc-titre cc-tombe ${h < 700 ? 'text-[58px]' : 'text-[clamp(58px,20vw,86px)]'} landscape:text-[48px] tabular-nums mt-1`}><Chrono s={b.chrono} /></h2>
          <p className="cc-titre cc-tombe text-[23px] landscape:text-[20px] mt-1" style={{ ['--i' as any]: 3 }}>{b.titre}</p>
        </> : <h2 className="cc-titre cc-tombe text-[clamp(38px,12.5vw,56px)] landscape:text-[34px] mt-1">{b.titre}</h2>}
      </header>
      <div ref={panneau} className={`cc-panneau cc-cote cc-vient z-[3] max-h-[72%] landscape:max-h-none overflow-y-auto ${pret ? '' : 'pointer-events-none'}`}>
        {ouvert && b.repechage ? <>
          <Retour titre={dans(['Repêchage au temps', 'Time qualifiers'])} onClick={() => setOuvert(false)} />
          <div className="cc-carte px-3 py-1 mb-2">{b.repechage.lignes.map(([g, d]) => <p key={g} className="flex justify-between py-1 text-[15px] font-bold"><span>{g}</span><b className="font-black tabular-nums">{d}</b></p>)}</div>
          <p className="text-[13px] font-medium leading-snug text-[#3F5478] px-1 mb-3">{b.repechage.note}</p>
        </> : <>
          {(b.record || b.podium) && <p className="flex items-center justify-center gap-2 font-black italic text-[18px] leading-tight mb-2 text-[#8A5200]">
            <img src={icTrophee} alt="" className="size-9" />{b.record ? dans(['Record personnel !', 'Personal best!']) : dans(['Sur le podium !', 'On the podium!'])}</p>}
          {(b.place || b.vent) && <div className="flex gap-2 mb-2">
            {b.place && tuile(Star, '#8B5CF6', dans(['Place', 'Place']), b.place)}
            {b.vent && tuile(Wind, b.ventTropFort ? '#FF9416' : '#0EA5C6', b.ventTropFort ? dans(['Vent trop fort : record non homologué', 'Too windy: not a legal record']) : dans(['Vent', 'Wind']), b.vent)}
          </div>}
          {b.blessure && <p className="cc-carte flex items-center gap-2 px-3 py-2 mb-2 text-[14px] font-bold leading-tight text-[#B3261E]"><HeartPulse size={19} className="shrink-0" />{b.blessure}</p>}
          {b.repechage && <button onClick={() => setOuvert(true)} className="cc-carte w-full flex items-center justify-between px-3 min-h-11 mb-2 text-[14px] font-bold text-left"><span>{b.repechage.resume}</span><ChevronRight size={18} strokeWidth={3} className="shrink-0" /></button>}
          {b.message && <p className="text-[14.5px] font-bold leading-snug text-center text-balance px-1 mb-2">{b.message}</p>}
          {(b.prime || b.reputation) && <p className="flex justify-center gap-4 text-[13.5px] font-bold text-[#3F5478] mb-2.5">
            {b.prime && <span className="flex items-center gap-1"><img src={icArgent} alt="" className="size-6" />{b.prime}</span>}
            {b.reputation && <span className="flex items-center gap-1"><Star size={16} fill="#F5B301" color="#F5B301" />{b.reputation}</span>}
          </p>}
        </>}
        <button className={`cc-go shrink-0 ${suite.petit ? '' : 'centre'}`} onClick={suite.faire}>
          <span className="texte">{suite.petit && <small>{suite.petit}</small>}<span>{suite.texte}</span></span>
          {suite.petit && <ChevronRight size={24} strokeWidth={3} className="shrink-0" />}
        </button>
        {plusTard && <button onClick={plusTard.faire} className="block mx-auto mt-1 min-h-11 px-4 text-[14px] font-bold underline text-[#0B2250]">{plusTard.texte}</button>}
      </div>
    </div>
  );
}

/**
 * La camera pour que le corps tienne entre `haut` et `bas` (parts de la hauteur de l'ecran). Un corps fait 1,8 m, 2,25 m
 * bras leves. Quand la place manque, les jambes passent derriere le panneau : le visage ne rapetisse pas davantage.
 */
function cadrer(haut: number, bas: number, bras: boolean) {
  const taille = bras ? 2.3 : 1.9, marge = 0.02, place = Math.max(0.2, bas - haut - 2 * marge);
  const vus = 2 * Math.tan((25 * Math.PI) / 360);                    // hauteur vue a 1 m, champ de 25 degres
  const part = Math.min(0.62, Math.max(place, bras ? 0.5 : 0.42));   // part de l'ecran prise par le corps
  const dist = taille / part / vus;
  // le sommet du corps se pose sous le titre ; s'il reste de la place, le corps descend au milieu
  const sommet = haut + marge + Math.max(0, place - part) / 2;
  return { dist: Math.round(dist * 10) / 10, y: Math.round((sommet + ((taille - 1.05) / taille) * part - 0.5) * 100) / 100 };
}

import { useMemo, useEffect, useRef, useState } from 'react';
import { dessinerReleve, type LignePhoto } from '@/game/photo-finish';
import './photo-finish.css';

export function PhotoFinish({ lignes, fr }: { lignes: LignePhoto[]; fr: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [couloir, choisir] = useState<number | null>(null);
  const [loupe, grossir] = useState(false);
  const arrives = useMemo(() => lignes.filter((l): l is LignePhoto & { ms: number; couloir: number } =>
    l.ms != null && Number.isFinite(l.ms) && l.couloir != null && l.couloir >= 1 && l.couloir <= 8
  ).sort((a, b) => a.ms - b.ms), [lignes]);
  const actif = arrives.find(l => l.couloir === couloir) ?? arrives[0];
  const voisin = arrives.filter(l => l !== actif).sort((a, b) =>
    Math.abs(a.ms - actif.ms) - Math.abs(b.ms - actif.ms))[0];
  const temps = (ms: number) => (ms / 1000).toLocaleString(fr ? 'fr-FR' : 'en-US',
    { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  useEffect(() => {
    const ctx = toile.current?.getContext('2d');
    if (!ctx || !actif) return;
    ctx.clearRect(0, 0, 1000, 460);
    dessinerReleve(ctx, 32, 4, 940, 406, { lignes: arrives }, { ms: actif.ms, rival: voisin?.ms, loupe });
  }, [arrives, actif, voisin, loupe]);
  if (!actif) return null;
  const ecart = voisin && Math.abs(voisin.ms - actif.ms);
  return <section className="lecture-photo" aria-label="Photo-finish">
    <header><h2>Photo-finish</h2><div className="pf-switch">
      <button type="button" aria-pressed={!loupe} onClick={() => grossir(false)}>{fr ? 'Ensemble' : 'Overview'}</button>
      <button type="button" aria-pressed={loupe} onClick={() => grossir(true)}>{fr ? 'Loupe' : 'Zoom'}</button>
    </div></header>
    <canvas ref={toile} width={1000} height={460} role="img" aria-label={fr
      ? 'Bande d’arrivée reconstituée, temps décroissant vers la droite'
      : 'Reconstructed finish strip, time decreases to the right'} />
    <div className="lecture-couloirs"><span>{fr ? 'Couloir' : 'Lane'}</span>
      {[...arrives].sort((a,b) => a.couloir-b.couloir).map(l =>
        <button type="button" key={l.couloir} aria-pressed={l === actif} onClick={() => choisir(l.couloir)}
          aria-label={(fr ? 'Couloir ' : 'Lane ') + l.couloir + ' · ' + l.nom}>{l.couloir}</button>)}</div>
    <div className="pf-verdict" aria-live="polite">
      {[actif, voisin].map((l, i) => l && <div className="pf-athlete" key={l.couloir}>
        <small>{fr ? 'Couloir' : 'Lane'} {l.couloir}</small>
        <strong>{l.nom}</strong><b>{temps(l.ms)} s</b><i className={i ? 'rival' : ''}/></div>)}
      {ecart != null && <div className="pf-ecart"><small>{fr ? 'Écart' : 'Gap'}</small>
        <b>{ecart === 0 ? (fr ? 'Ex æquo' : 'Tie') : ecart + ' ms'}</b></div>}
    </div>
    <footer>{fr ? 'Bande reconstituée à partir des chronos de la course.' : 'Finish strip reconstructed from race times.'}</footer>
  </section>;
}

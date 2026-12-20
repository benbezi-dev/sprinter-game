import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { SprinterApp } from '@/game/engine';
import { getDeviceId } from '@/game/leaderboard';
import allumee from '@/assets/cloture/allumee.mp4?url';
import noire from '@/assets/cloture/noire.mp4?url';
import lieux from '../../../worker/src/stades-mars-2027.json';

const adresse = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev/champ/vote-stade-mars-2027';
const cleVote = 'sprinter.test.stade-mars-2027';

export default function ClotureChampionnat({ onFerme }: { onFerme: () => void }) {
  const en = SprinterApp.N.getLang() === 'en';
  const doux = useReducedMotion();
  const [vote, ouvrirVote] = useState(!!doux);
  const [lectureManuelle, demanderLecture] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [choix, setChoix] = useState(() => {
    try { return localStorage.getItem(cleVote); } catch { return null; }
  });
  const video = useRef<HTMLVideoElement>(null);
  const requete = useRef<AbortController | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const variante = new URLSearchParams(location.search).get('cloture') === 'allumee' ? allumee : noire;

  useEffect(() => {
    if (vote) { titre.current?.focus(); return; }
    const film = video.current;
    if (!film) return;
    film.muted = !SprinterApp.Audio_.on;
    film.volume = 0.65;
    let actif = true;
    film.play().catch(() => { if (actif) demanderLecture(true); });
    return () => { actif = false; film.pause(); };
  }, [vote]);
  useEffect(() => () => requete.current?.abort(), []);

  async function voter(stade: string) {
    if (requete.current) return;
    const controle = new AbortController();
    requete.current = controle;
    const delai = window.setTimeout(() => controle.abort(), 10000);
    setErreur(false);
    setEnvoi(true);
    try {
      const r = await fetch(adresse, { method: 'POST', signal: controle.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: getDeviceId(), stade }) });
      if (!r.ok || (await r.json()).stade !== stade) throw new Error('vote');
      setChoix(stade);
      try { localStorage.setItem(cleVote, stade); } catch { /* vote reçu */ }
    } catch { setErreur(true); }
    finally { clearTimeout(delai); requete.current = null; setEnvoi(false); }
  }

  return <section role="dialog" aria-modal="true" aria-label={en ? 'Closing ceremony' : 'Cérémonie de clôture'}
    className="fixed inset-0 z-50 overflow-y-auto text-center text-white" style={{ background: '#04050a', fontFamily: 'Outfit, sans-serif' }}>
    {vote ? <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6 py-6">
      <p className="text-sm font-bold tracking-widest text-rose-200">{en ? 'IN THREE MONTHS' : 'DANS TROIS MOIS'}</p>
      <p className="mt-1 text-4xl font-black">{en ? 'March' : 'Mars'} 2027</p>
      <span aria-hidden className="mx-auto my-6 h-px w-24" style={{background:'linear-gradient(90deg,#4783ff 33%,white 33% 66%,#ff3249 66%)'}} />
      <h2 ref={titre} tabIndex={-1} className="mb-5 text-3xl font-bold leading-tight">
        {en ? 'Which stadium should join the game?' : 'Quel stade entrera dans le jeu ?'}</h2>
      {lieux.map(l => <button key={l.id} disabled={envoi} aria-pressed={choix === l.id} onClick={() => voter(l.id)}
        className="border-b border-rose-200/20 py-2 focus-visible:outline-white">
        <strong className="block text-xl text-rose-100" style={{textShadow:'0 0 11px #ff324968'}}>{choix === l.id ? '✓ ' : ''}{l.ville}</strong>
        <span className="text-sm text-slate-300">{l.stade}</span></button>)}
      <p role="status" className="my-3 min-h-5 text-sm text-rose-100">{erreur
        ? (en ? 'Vote not received. Tap a stadium to retry.' : 'Vote non reçu. Touchez un stade pour réessayer.')
        : envoi ? (en ? 'Sending…' : 'Envoi…') : choix ? (en ? 'Vote recorded' : 'Vote enregistré') : ''}</p>
      <button onClick={onFerme} className="py-2">{en ? 'Continue' : 'Continuer'}</button>
    </div> : <>
      <video ref={video} src={variante} playsInline preload="auto" onEnded={() => ouvrirVote(true)}
        onError={() => ouvrirVote(true)} className="absolute inset-0 h-full w-full object-contain" />
      {lectureManuelle && <button className="absolute inset-x-0 top-1/2 mx-auto w-fit rounded-full bg-black/70 px-4 py-2"
        onClick={() => video.current?.play().then(() => demanderLecture(false)).catch(() => ouvrirVote(true))}>
        {en ? 'Play ceremony' : 'Lire la cérémonie'}</button>}
      <button className="absolute right-4 rounded-full bg-black/60 px-3 py-2 text-xs" style={{ top: 'max(1rem,env(safe-area-inset-top))' }}
        onClick={() => ouvrirVote(true)}>{en ? 'Skip' : 'Passer'}</button>
    </>}
  </section>;
}

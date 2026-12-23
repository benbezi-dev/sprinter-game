// MON VISAGE (22/12/2026, l'auteur : « ils prennent la photo, ils mettent sur la tete de l'asset, et leur visage remplace
// le visage de l'asset »). Une page, sans defilement : l'image d'un cote, les boutons de l'autre (dessous en portrait).
//   accueil  -> prendre une photo, en choisir une, retirer son visage
//   camera   -> l'appareil photo, un ovale pour se placer
//   analyse  -> on cherche le visage (game/visage/photo.ts, sur l'appareil)
//   echec    -> pourquoi, et deux sorties : recommencer, ou placer son visage a la main
//   main     -> la photo glisse et se pince sous les reperes du corps
//   resultat -> la tete du coureur avec sa photo ; on garde, ou on recommence
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Camera, Check, ChevronLeft, Hand, ImagePlus, Loader2, Lock, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { SprinterApp, SprinterCore, SprinterI18N, buzz } from '@/game/engine';
import { VOILE } from '@/lib/mouvement';
import { useRetour } from '@/hooks/use-retour';
import { demanderRetour } from '@/game/retour';
import { usePiste } from '@/game/piste';
import { useVestiaire, choisirAvatar, choisirPro, reposerLeVisage, PEAUX } from '@/game/vestiaire';
import { athletePro, buildDe } from '@/game/athlete/athletes-pro';
import { corpsDuLook, memeCorps, peauxDesCorps, premiumCle } from '@/game/athlete/corps-gens';
import { garderVisage, lireVisage, resteAEffacer, retirerVisage, visageActif, type Fiche } from '@/game/visage/etat';
import { analyser, placerVisage, preparerDetection, toileDe, toileDuFichier, type Essai, type Raison } from '@/game/visage/photo';
import { teteDe } from '@/game/visage/texture';
import { viderLesPoses } from '@/game/visage/poser';
import { OVALE } from '@/game/visage/maillage';
import { ApercuTete } from './ApercuTete';

const dans = (t: [string, string]) => t[SprinterI18N.index()];
const rgb = (c: readonly number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
const OR = 'rgb(248, 205, 74)', PISTE = '#2D5BD8';
type Etape = 'accueil' | 'camera' | 'analyse' | 'echec' | 'main' | 'resultat';
type Corps = { corps: 'm' | 'f'; peau: string; pro: string | null };

const RAISONS: Record<Raison, [string, string]> = {
  aucun: ['On ne trouve pas de visage. Approche-toi, de face, en pleine lumière.', 'No face found. Move closer, look straight ahead, in good light.'],
  tourne: ['Ton visage est tourné. Regarde bien l’objectif.', 'Your face is turned. Look straight at the camera.'],
  loin: ['Ton visage est trop petit. Rapproche-toi.', 'Your face is too small. Move closer.'],
  coupe: ['Ton visage sort de la photo. Recule un peu.', 'Your face goes past the edge. Move back a little.'],
  illisible: ['Cette image ne s’ouvre pas. Essaie avec une autre.', 'This picture will not open. Try another one.'],
  reseau: ['La recherche du visage n’a pas pu se charger. Vérifie ta connexion.', 'Face search could not load. Check your connection.'],
};
const lookDe = (c: Corps): any => {
  const ap = c.pro ? athletePro(c.pro) : undefined;
  return { ...SprinterCore.PLAYER_LOOK, visage: 0, pro: ap?.id, build: ap ? buildDe(ap) : c.corps, ...(ap ? {} : { skin: SprinterCore.SKIN[c.peau] }) };
};
/** La pastille (vestiaire) du corps dont la peau est la plus proche de celle de la photo. */
const peauProche = (corps: 'm' | 'f', peau: readonly number[]) => {
  const cle = premiumCle({ build: corps, skin: peau }), l = peauxDesCorps(PEAUX, (p) => SprinterCore.SKIN[p]);
  return l.find((p) => premiumCle({ build: corps, skin: SprinterCore.SKIN[p] }) === cle) || l[0];
};

function Bouton({ onClick, icone, children, fort, danger, inactif }: { onClick: () => void; icone?: React.ReactNode; children: React.ReactNode; fort?: boolean; danger?: boolean; inactif?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={inactif}
            className={`w-full min-h-11 rounded-xl px-3 py-2.5 flex items-center justify-center gap-2 font-black font-display tracking-wide transition disabled:opacity-50
              ${fort ? 'text-base text-background bg-primary border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1'
                     : `text-sm border border-white/15 bg-white/5 hover:bg-white/10 active:scale-[0.98] ${danger ? 'text-red-300' : ''}`}`}>
      {icone}{children}
    </button>
  );
}

/** L'ovale ou se placer, par-dessus la camera. */
const Ovale = () => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
    <defs><mask id="visage-trou"><rect x="-200" y="-200" width="500" height="500" fill="#fff" /><ellipse cx="50" cy="49" rx="27" ry="37" fill="#000" /></mask></defs>
    <rect x="-200" y="-200" width="500" height="500" fill="rgba(5,7,13,0.55)" mask="url(#visage-trou)" />
    <ellipse cx="50" cy="49" rx="27" ry="37" fill="none" stroke={OR} strokeWidth="0.9" />
  </svg>
);

function Objectif({ onPhoto, onPanne }: { onPhoto: (c: HTMLCanvasElement) => void; onPanne: () => void }) {
  const video = useRef<HTMLVideoElement>(null), [pret, setPret] = useState(false), panne = useRef(onPanne);
  panne.current = onPanne;
  useEffect(() => {
    let flux: MediaStream | null = null, vivant = true;
    const couper = (f: MediaStream | null) => f?.getTracks().forEach((t) => t.stop());
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } }).then(async (f) => {
      if (!vivant || !video.current) { couper(f); return; }
      flux = f; video.current.srcObject = f; await video.current.play(); if (vivant) setPret(true);
    }).catch(() => { couper(flux); if (vivant) panne.current(); });
    return () => { vivant = false; couper(flux); };
  }, []);
  const prendre = () => {
    const v = video.current; if (!v || !v.videoWidth) return;
    buzz(20); onPhoto(toileDe(v, v.videoWidth, v.videoHeight));
  };
  return (
    <>
      {/* (l'apercu est en miroir, comme dans une glace ; la photo, elle, est prise a l'endroit) */}
      <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
      <Ovale />
      {!pret && <Loader2 className="absolute left-1/2 top-1/2 -ml-4 -mt-4 w-8 h-8 animate-spin" style={{ color: OR }} />}
      <button type="button" onClick={prendre} disabled={!pret} aria-label={dans(['Prendre la photo', 'Take the photo'])}
              className="absolute left-1/2 -translate-x-1/2 bottom-3 w-16 h-16 rounded-full border-4 border-white bg-white/25 active:scale-95 transition disabled:opacity-40">
        <span className="block w-11 h-11 mx-auto rounded-full bg-white" />
      </button>
    </>
  );
}

/** Placer la photo sous les reperes du corps : elle glisse d'un doigt, grandit de deux (ou aux boutons, ou a la molette). */
type Place = { x: number; y: number; k: number };
function ALaMain({ toile, corps, garde, surPret }: { toile: HTMLCanvasElement; corps: string; garde: React.MutableRefObject<{ toile: HTMLCanvasElement; p: Place } | null>; surPret: (f: (() => Float32Array) | null) => void }) {
  const cadre = useRef<HTMLDivElement>(null), vue = useRef<HTMLCanvasElement>(null);
  const [q, setQ] = useState<{ q: Float32Array; rapport: number } | null>(null), [t, setT] = useState({ l: 0, h: 0 });
  const [p, setP] = useState<Place | null>(() => (garde.current?.toile === toile ? garde.current.p : null));   // (on revient ajuster : la photo est ou on l'avait mise)
  useEffect(() => { if (p) garde.current = { toile, p }; }, [p, toile, garde]);
  useEffect(() => { let v = true; teteDe(corps).then((T) => { if (v && T) setQ({ q: T.q, rapport: (T.cadre[1] - T.cadre[0]) / (T.cadre[3] - T.cadre[2]) }); }).catch(() => { /* sans reperes, pas de placement : le bouton reste ferme */ }); return () => { v = false; }; }, [corps]);
  useEffect(() => {
    const el = cadre.current!; const lire = () => setT({ l: el.clientWidth, h: el.clientHeight });
    const r = new ResizeObserver(lire); r.observe(el); lire(); return () => r.disconnect();
  }, []);
  useEffect(() => { const c = vue.current!; c.width = toile.width; c.height = toile.height; c.getContext('2d')!.drawImage(toile, 0, 0); }, [toile]);
  // au depart, la photo remplit le cadre, centree
  const place = p || { x: t.l / 2, y: t.h / 2, k: Math.max(t.l / toile.width, t.h / toile.height) || 1 };
  const G = q && t.h ? (() => { const h = Math.min(t.h * 0.8, t.l * 0.8 / q.rapport), l = h * q.rapport; return { l, h, x: (t.l - l) / 2, y: (t.h - h) / 2 }; })() : null;
  const rendre = useRef<() => Float32Array>(() => new Float32Array(0));
  rendre.current = () => {
    const r = new Float32Array(468 * 3); if (!q || !G) return r;
    for (let i = 0; i < 468; i++) {
      r[i * 3] = (G.x + q.q[i * 2] * G.l - place.x) / place.k + toile.width / 2;
      r[i * 3 + 1] = (G.y + q.q[i * 2 + 1] * G.h - place.y) / place.k + toile.height / 2;
    }
    return r;
  };
  const pret = !!G;
  useEffect(() => { surPret(pret ? () => rendre.current() : null); return () => surPret(null); }, [pret, surPret]);
  const zoom = (f: number, cx = t.l / 2, cy = t.h / 2) => setP((a) => {
    const b = a || place, m = Math.min(t.l / toile.width, t.h / toile.height) || 1, k = Math.max(m * 0.5, Math.min(m * 12, b.k * f)), g = k / b.k;
    return { k, x: cx + (b.x - cx) * g, y: cy + (b.y - cy) * g };
  });
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const bouge = (e: React.PointerEvent) => {
    const d = doigts.current, a = d.get(e.pointerId); if (!a) return;
    const r = cadre.current!.getBoundingClientRect(), n = { x: e.clientX - r.left, y: e.clientY - r.top }, autre = [...d.entries()].find(([i]) => i !== e.pointerId)?.[1];
    d.set(e.pointerId, n);
    if (autre) zoom(Math.max(0.5, Math.min(2, Math.hypot(n.x - autre.x, n.y - autre.y) / Math.max(8, Math.hypot(a.x - autre.x, a.y - autre.y)))), (n.x + autre.x) / 2, (n.y + autre.y) / 2);
    const part = autre ? 0.5 : 1;
    setP((b) => { const c = b || place; return { ...c, x: c.x + (n.x - a.x) * part, y: c.y + (n.y - a.y) * part }; });
  };
  const trait = (l: number[], ferme = true) => (q && G ? l.map((i, n) => `${n ? 'L' : 'M'}${(G.x + q.q[i * 2] * G.l).toFixed(1)} ${(G.y + q.q[i * 2 + 1] * G.h).toFixed(1)}`).join('') + (ferme ? 'Z' : '') : '');
  return (
    <div ref={cadre} className="absolute inset-0 overflow-hidden touch-none cursor-grab"
         onPointerDown={(e) => { const r = cadre.current!.getBoundingClientRect(); doigts.current.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); e.currentTarget.setPointerCapture?.(e.pointerId); }}
         onPointerMove={bouge} onPointerUp={(e) => doigts.current.delete(e.pointerId)} onPointerCancel={(e) => doigts.current.delete(e.pointerId)}
         onWheel={(e) => zoom(Math.exp(-e.deltaY / 500))}>
      <canvas ref={vue} className="absolute left-0 top-0 origin-top-left max-w-none"
              style={{ width: toile.width, height: toile.height, transform: `translate(${place.x - toile.width * place.k / 2}px, ${place.y - toile.height * place.k / 2}px) scale(${place.k})` }} />
      <svg className="absolute inset-0 w-full h-full pointer-events-none" fill="none" stroke={OR} strokeWidth="2" strokeLinejoin="round" aria-hidden>
        <path d={trait(OVALE)} strokeDasharray="7 5" />
        <path d={trait([33, 160, 158, 133, 153, 144])} /><path d={trait([263, 387, 385, 362, 380, 373])} />
        <path d={trait([61, 39, 0, 269, 291, 405, 17, 181])} /><path d={trait([98, 2, 327], false)} />
      </svg>
      <span className="absolute right-2 bottom-2 flex gap-2">
        {([[1 / 1.12, <Minus key="m" className="w-5 h-5" />, dans(['Réduire', 'Smaller'])], [1.12, <Plus key="p" className="w-5 h-5" />, dans(['Agrandir', 'Bigger'])]] as [number, React.ReactNode, string][]).map(([f, i, n]) =>
          <button key={n} type="button" aria-label={n} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoom(f)} className="w-11 h-11 rounded-xl bg-black/60 border border-white/20 flex items-center justify-center active:scale-95">{i}</button>)}
      </span>
    </div>
  );
}

export function MonVisage({ onFermer }: { onFermer: () => void }) {
  const { avatar, pro } = useVestiaire();
  const depart = useMemo<Corps>(() => ({ corps: (avatar?.corps ?? SprinterCore.PLAYER_LOOK.build) === 'f' ? 'f' : 'm', peau: avatar?.peau || 'ebene', pro }), [avatar, pro]);
  const [etape, setEtape] = useState<Etape>('accueil');
  const [corps, setCorps] = useState<Corps>(depart);
  const [garde, setGarde] = useState<Fiche | null>(null);
  const [essai, setEssai] = useState<Essai | null>(null);
  const [toile, setToile] = useState<HTMLCanvasElement | null>(null);
  const [raison, setRaison] = useState<Raison>('aucun');
  const [sansCamera, setSansCamera] = useState(() => !navigator.mediaDevices?.getUserMedia);
  const [avis, setAvis] = useState('');
  const [occupe, setOccupe] = useState(false);
  const fichier = useRef<HTMLInputElement>(null), appareil = useRef<HTMLInputElement>(null);
  const place = useRef<{ toile: HTMLCanvasElement; p: Place } | null>(null), [main, setMain] = useState(false);   // (main : ce resultat vient du placement a la main)
  const placer = useRef<(() => Float32Array) | null>(null), [placable, setPlacable] = useState(false);
  const surPret = useCallback((f: (() => Float32Array) | null) => { placer.current = f; setPlacable(!!f); }, []);
  const tour = useRef(0);   // (un retour pendant une analyse : son resultat ne doit plus rien ouvrir)

  const accueil = () => { tour.current++; setEssai(null); setToile(null); setCorps(depart); setEtape('accueil'); };
  const reculer = () => { if (etape === 'accueil') { tour.current++; onFermer(); } else accueil(); };
  // (deux etages : un retour du telephone rend l'accueil de la page, le suivant la ferme)
  useRetour(onFermer); useRetour(accueil, etape !== 'accueil');
  useEffect(() => {
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); demanderRetour(); } };
    window.addEventListener('keydown', echap); return () => window.removeEventListener('keydown', echap);
  }, []);
  const piste = usePiste();
  useEffect(() => { if (piste) onFermer(); }, [piste, onFermer]);
  const version = visageActif();
  useEffect(() => { let v = true; lireVisage().then((f) => { if (v) setGarde(f); }).catch((e) => console.warn('visage', e)); preparerDetection().catch(() => { /* redemande a la photo */ }); return () => { v = false; }; }, [version]);

  const montrer = (e: Essai) => {
    // son athlete pro ou son avatar restent les siens ; sans choix fait, le corps prend la peau de la photo
    setCorps(!pro && !avatar ? { ...depart, peau: peauProche(depart.corps, e.peau) } : depart);
    setEssai(e); setEtape('resultat'); buzz(30);
  };
  const chercher = async (c: HTMLCanvasElement) => {
    const n = ++tour.current; setAvis(''); setToile(c); setEtape('analyse');
    const r = await analyser(c);
    if (n !== tour.current) return;
    setMain(false); if (r.ok) montrer(r.essai); else { setRaison(r.raison); setEtape('echec'); }
  };
  const duFichier = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const n = ++tour.current; setToile(null); setEtape('analyse');
    let c: HTMLCanvasElement;
    try { c = await toileDuFichier(f); } catch { if (n === tour.current) { setRaison('illisible'); setEtape('echec'); } return; }
    if (n === tour.current) void chercher(c);
  };
  const photographier = () => { setAvis(''); if (sansCamera) appareil.current?.click(); else { tour.current++; setEssai(null); setEtape('camera'); } };
  const validerMain = async () => {
    if (!toile || !placer.current) return;
    const n = ++tour.current;
    try { const e = await placerVisage(toile, placer.current()); if (n === tour.current) { setMain(true); montrer(e); } } catch { if (n === tour.current) { setRaison('illisible'); setEtape('echec'); } }
  };
  const garder = async () => {
    if (!essai || occupe) return; setOccupe(true);
    try {
      const durable = await garderVisage(essai.photo, essai.pts);
      if (corps.pro !== pro) choisirPro(corps.pro);
      if (!corps.pro && (corps.corps !== depart.corps || corps.peau !== depart.peau || !avatar))
        choisirAvatar({ corps: corps.corps, peau: corps.peau, coiffure: avatar?.coiffure || 'crop', cheveux: avatar?.cheveux || 'noir' });
      reposerLeVisage(); buzz(40); setEssai(null); setToile(null); setEtape('accueil');
      setAvis(durable ? dans(['C’est fait : ton coureur a ta tête.', 'Done: your runner has your face.'])
                       : dans(['Ton coureur a ta tête jusqu’à la fermeture du jeu : cet appareil refuse de garder la photo.', 'Your runner has your face until you close the game: this device will not store the photo.']));
    } finally { setOccupe(false); }
  };
  const retirer = async () => {
    setOccupe(true);
    const ok = await retirerVisage(); setGarde(null); reposerLeVisage(); viderLesPoses(); setOccupe(false);
    setAvis(ok ? dans(['Ta photo est effacée de cet appareil.', 'Your photo is erased from this device.'])
               : dans(['Ton visage est retiré, mais la photo n’a pas pu être effacée. Réessaie.', 'Your face is off, but the photo could not be erased. Try again.']));
  };

  const vu = etape === 'resultat' ? corps : depart;
  const cle = `${vu.pro}/${vu.corps}/${vu.peau}`;
  const look = useMemo(() => lookDe(vu), [cle]);   // eslint-disable-line react-hooks/exhaustive-deps
  const fiche = etape === 'resultat' ? essai : garde;
  const ap = corps.pro ? athletePro(corps.pro) : undefined;
  const reprendre = <Bouton onClick={photographier} icone={<RotateCcw className="w-4 h-4" />}>{dans(['REPRENDRE LA PHOTO', 'RETAKE THE PHOTO'])}</Bouton>;
  const choisir = <Bouton onClick={() => { setAvis(''); fichier.current?.click(); }} icone={<ImagePlus className="w-4 h-4" />}>{dans(['CHOISIR UNE PHOTO', 'CHOOSE A PHOTO'])}</Bouton>;

  return createPortal(
    <motion.div {...VOILE} role="dialog" aria-modal="true" aria-labelledby="mon-visage-titre"
      className="fixed inset-0 z-[70] flex flex-col bg-[#05070d]/[0.98] text-foreground pointer-events-auto select-none
                 px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                 pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <input ref={fichier} type="file" accept="image/*" hidden onChange={duFichier} />
      <input ref={appareil} type="file" accept="image/*" capture="user" hidden onChange={duFichier} />
      <div className="shrink-0 w-full max-w-4xl mx-auto flex items-center gap-3 pb-2">
        <button type="button" onClick={reculer} aria-label={SprinterApp.N.t('page_retour')}
                className="shrink-0 w-11 h-11 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-95 transition"><ChevronLeft className="w-5 h-5" /></button>
        <h2 id="mon-visage-titre" className="flex-1 font-black font-display text-xl text-primary">{dans(['MON VISAGE', 'MY FACE'])}</h2>
      </div>

      <div className="flex-1 min-h-0 w-full max-w-4xl mx-auto flex flex-col gap-3 [@media(orientation:landscape)]:flex-row">
        <div className="relative flex-1 min-h-0 min-w-0 rounded-2xl overflow-hidden"
             style={{ background: `linear-gradient(180deg, #BFE0F5 0%, #DDEFF8 60%, #8DBF77 61%, #7AB266 90%, ${PISTE} 90%)` }}>
          {(etape === 'accueil' || etape === 'resultat') && <ApercuTete look={look} fiche={fiche} />}
          {etape === 'camera' && <Objectif onPhoto={(c) => void chercher(c)} onPanne={() => { setSansCamera(true); setEtape('accueil'); setAvis(dans(['L’appareil photo n’est pas disponible ici. Autorise-le, ou choisis une photo.', 'The camera is not available here. Allow it, or choose a photo.'])); }} />}
          {etape === 'main' && toile && <ALaMain toile={toile} corps={corpsDuLook(lookDe(depart))} garde={place} surPret={surPret} />}
          {(etape === 'analyse' || etape === 'echec') && (
            <span className="absolute inset-0 bg-[#05070d] flex items-center justify-center">
              {toile && <Photo toile={toile} />}
              {etape === 'analyse' && <Loader2 className="relative w-10 h-10 animate-spin" style={{ color: OR }} />}
            </span>
          )}
        </div>

        <div className="shrink-0 flex flex-col justify-center gap-2 [@media(orientation:landscape)]:w-[min(44%,22rem)]" aria-live="polite">
          {etape === 'accueil' && (
            <>
              <p className="text-sm leading-snug">{avis || (version ? dans(['Ton coureur porte ton visage.', 'Your runner wears your face.']) : dans(['Prends-toi en photo : ton visage remplace celui de ton coureur.', 'Take a photo: your face replaces your runner’s.']))}</p>
              <Bouton fort onClick={photographier} icone={<Camera className="w-5 h-5" />}>{version ? dans(['NOUVELLE PHOTO', 'NEW PHOTO']) : dans(['PRENDRE UNE PHOTO', 'TAKE A PHOTO'])}</Bouton>
              {choisir}
              {(!!version || resteAEffacer()) && <Bouton danger inactif={occupe} onClick={() => void retirer()} icone={<Trash2 className="w-4 h-4" />}>{version ? dans(['RETIRER MON VISAGE', 'REMOVE MY FACE']) : dans(['EFFACER LA PHOTO', 'ERASE THE PHOTO'])}</Bouton>}
              <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-px" />
                {dans(['Ta photo reste sur cet appareil. Les autres ne voient ton visage que si tu partages une vidéo de ta course.', 'Your photo stays on this device. Others only see your face if you share a video of your race.'])}
              </p>
            </>
          )}
          {etape === 'camera' && <p className="text-sm leading-snug text-center">{dans(['Visage dans l’ovale, de face, bouche fermée. Retire lunettes et casquette.', 'Face in the oval, straight ahead, mouth closed. No glasses, no cap.'])}</p>}
          {etape === 'analyse' && <p className="text-sm font-bold text-center">{dans(['On cherche ton visage…', 'Looking for your face…'])}</p>}
          {etape === 'echec' && (
            <>
              <p className="text-sm leading-snug">{dans(RAISONS[raison])}</p>
              {reprendre}{choisir}
              {toile && raison !== 'illisible' && <Bouton onClick={() => setEtape('main')} icone={<Hand className="w-4 h-4" />}>{dans(['PLACER À LA MAIN', 'PLACE IT BY HAND'])}</Bouton>}
            </>
          )}
          {etape === 'main' && (
            <>
              <p className="text-sm leading-snug">{dans(['Glisse la photo et agrandis-la : ton visage dans les traits.', 'Drag and zoom the photo: your face on the lines.'])}</p>
              <Bouton fort inactif={!placable} onClick={() => void validerMain()} icone={<Check className="w-5 h-5" />}>{dans(['C’EST EN PLACE', 'IT FITS'])}</Bouton>
            </>
          )}
          {etape === 'resultat' && (
            <>
              {essai?.rit && <p className="text-xs leading-snug text-primary">{dans(['Plus ressemblant bouche fermée : tu peux reprendre la photo.', 'Closer to you with your mouth closed: you can retake the photo.'])}</p>}
              {ap ? <p className="text-sm leading-snug">{dans([`Tu cours dans la peau de ${ap.nom}.`, `You race as ${ap.nom}.`])}</p> : (
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    {(['m', 'f'] as const).map((g) => (
                      <button key={g} type="button" aria-pressed={corps.corps === g} onClick={() => setCorps({ ...corps, corps: g })}
                              className="flex-1 min-h-9 rounded-lg text-[11px] font-black tracking-widest"
                              style={corps.corps === g ? { background: OR, color: '#000' } : { background: 'rgba(255,255,255,0.08)' }}>
                        {g === 'm' ? dans(['GARÇON', 'BOY']) : dans(['FILLE', 'GIRL'])}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between gap-2 px-1 py-1">
                    {peauxDesCorps(PEAUX, (p) => SprinterCore.SKIN[p]).map((p) => {
                      const actif = memeCorps(SprinterCore.SKIN[corps.peau], SprinterCore.SKIN[p]);
                      return <button key={p} type="button" aria-label={p} aria-pressed={actif} onClick={() => setCorps({ ...corps, peau: p })} className="flex-1 max-w-8 aspect-square rounded-full"
                                     style={{ background: rgb(SprinterCore.SKIN[p]), boxShadow: actif ? `0 0 0 2px #05070d, 0 0 0 4px ${OR}` : 'inset 0 0 0 1px rgba(255,255,255,0.25)' }} />;
                    })}
                  </div>
                </div>
              )}
              <Bouton fort inactif={occupe} onClick={() => void garder()} icone={occupe ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}>{dans(['C’EST MOI', 'THAT’S ME'])}</Bouton>
              {main && toile ? <Bouton onClick={() => { setEssai(null); setEtape('main'); }} icone={<Hand className="w-4 h-4" />}>{dans(['AJUSTER LE PLACEMENT', 'ADJUST THE POSITION'])}</Bouton> : reprendre}
            </>
          )}
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}

/** La photo qu'on vient de prendre, estompee pendant la recherche. */
function Photo({ toile }: { toile: HTMLCanvasElement }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const v = c.current!; v.width = toile.width; v.height = toile.height; v.getContext('2d')!.drawImage(toile, 0, 0); }, [toile]);
  return <canvas ref={c} className="absolute inset-0 w-full h-full object-contain opacity-50" />;
}

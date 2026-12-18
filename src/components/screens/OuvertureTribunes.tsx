import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { useMusiqueTribunes } from '@/game/musique-tribunes';
import { SprinterApp } from '@/game/engine';
import { renduCourant, suivreRendu } from '@/game/canal';
import type { Edition } from '@/game/championnats';
import { niveauDuLieu } from '@/game/champ-rejeu';
import { couloirsDe } from '@/game/regarder';
import {
  charger, DUREE_SPECTACLE, fermerLeSpectacle, leSpectacle, ouvrirLeSpectacle,
  sonDesTribunes, spectaclePossible,
} from '@/game/spectacle-ouverture';
import { SpectacleOuverture } from './SpectacleOuverture';

const DUREE = DUREE_SPECTACLE * 1000;
const PREPARATION = 9000;

export function debutOuverture(e: Edition): number | null {
  if (e.id !== '8FSNUVQP' || e.etat !== 'ouverte' || e.phase !== 'series' || e.epreuve !== '60'
    || e.echelon !== 'national' || e.zone !== 'FR' || e.resultats.length) return null;
  const depart = e.calendrier?.find(r => r.phase === 'series' && r.course === 1)?.at;
  return depart ? depart - 5 * 60_000 : null;
}

// Heure du site, sans utiliser les données privées ou la connexion d'un coureur.
// L'en-tête HTTP Date est arrondi à la seconde. Recaler au retour de veille.
export function useHeureTribunes(debut: number | null) {
  const [offset, setOffset] = useState<number | null>(null);
  useEffect(() => {
    if (!debut) return;
    let fini = false, prochain: ReturnType<typeof setTimeout>;
    let requete: AbortController | undefined;
    async function caler() {
      clearTimeout(prochain);
      requete?.abort();
      if (document.hidden) return;
      const ctrl = requete = new AbortController();
      const t = Date.now();
      const timeout = setTimeout(() => ctrl.abort(), 3500);
      let ecart = 0;
      try {
        const rep = await fetch('/sw.js?tribunes=' + t, { method: 'HEAD', cache: 'no-store', signal: ctrl.signal });
        const date = Date.parse(rep.headers.get('Date') || '');
        if (!rep.ok || !Number.isFinite(date)) throw Error('horloge');
        ecart = Math.round(date + 500 - (t + Date.now()) / 2);
      } catch {
        if (!fini && requete === ctrl) setOffset(v => v ?? 0);
        return;
      } finally {
        clearTimeout(timeout);
        if (!fini && requete === ctrl) prochain = setTimeout(caler, 60000);
      }
      if (!fini && requete === ctrl) {
        setOffset(v => v != null && Date.now() + v >= debut! - PREPARATION ? v : ecart);
        if (Date.now() + ecart > debut! + DUREE) clearTimeout(prochain);
      }
    }
    void caler();
    document.addEventListener('visibilitychange', caler);
    return () => {
      fini = true;
      clearTimeout(prochain);
      requete?.abort();
      document.removeEventListener('visibilitychange', caler);
    };
  }, [debut]);
  return offset;
}

// Préparer la scène locale. Pas de connexion à une salle, de chrono ni de résultat.
function preparer(e: Edition, fin: number, son: boolean) {
  const { G } = SprinterApp;
  const grille = couloirsDe(e, 'series', 1);
  if (grille.length !== 8 || leSpectacle() || G.state !== 'title') return null;
  G.champFrance = true;
  G.champNoir = 'serie';
  SprinterApp.startLive([e.epreuve], {
    levelIdx: niveauDuLieu(e.lieu), spectateur: true, sansOrdinateur: true, championnat: true,
    autres: grille.map((p, i) => ({ id: p.name_key, nom: p.nom, couloir: i + 1 })),
  });
  G.spectateur = true;
  G.runners = G.runners.filter((r: unknown) => r !== G.player);
  G.suivi = G.lives.get(grille[0].name_key)?.runner;
  G.entreeEnScene = {};
  ouvrirLeSpectacle({ finA: fin, pays: 'FR', nom: 'FRANCE', serie: '60 M', sonTribunes: son });
  const scene = leSpectacle();
  return () => {
    if (leSpectacle() && leSpectacle() !== scene) return;
    fermerLeSpectacle();
    G.champNoir = G.entreeEnScene = G.suivi = null;
    G.spectateur = G.champDirect = G.champFrance = false;
    SprinterApp.goHome();
  };
}

function chrono(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
}

export function useOuverture(e: Edition, maintenant: number, debut: number | null, offset: number | null) {
  const fr = SprinterApp.N.getLang() !== 'en';
  const rendu = useSyncExternalStore(suivreRendu, renduCourant);
  const [son, setSon] = useState(false);
  const [sorti, sortir] = useState(false);
  const [scene, setScene] = useState(false);
  const [visible, montrer] = useState(false);
  const [erreur, echec] = useState(false);
  const etat = useRef({ e, son });
  etat.current = { e, son };
  const t0 = debut != null && offset != null ? debut - offset : null;
  const dans = t0 == null ? Infinity : t0 - maintenant;
  const enTribunes = e.id === '8FSNUVQP' && e.etat === 'ouverte';
  const spectaclePrevu = debut != null && !sorti && !erreur && rendu === '3d' && dans > -DUREE;
  useMusiqueTribunes(enTribunes, son && (!spectaclePrevu || t0 != null),
    spectaclePrevu ? t0 : null, maintenant);
  const proche = dans <= PREPARATION + 2000 && dans > -DUREE;
  useEffect(() => {
    if (t0 == null || !proche || sorti || erreur || rendu !== '3d') return;
    let fermer: (() => void) | null = null;
    const fin = t0 + DUREE;
    let arrivee = Date.now();
    function nettoyer() {
      fermer?.(); fermer = null; arrivee = 0;
      setScene(false); montrer(false);
    }
    function suivre() {
      const t = Date.now();
      if (document.hidden || t >= fin) { nettoyer(); return; }
      if (!fermer && arrivee === 0) arrivee = t;
      if (t < t0! - PREPARATION) return;
      if (!fermer && spectaclePossible()) {
        fermer = preparer(etat.current.e, fin, etat.current.son);
        if (fermer) setScene(true);
      }
      if (fermer && t >= t0!) montrer(true);
      // Un visiteur arrivé en cours de spectacle doit aussi avoir le temps de charger la 3D.
      const sp = leSpectacle();
      const depuis = sp?.ouvertA ?? arrivee;
      if (t > Math.max(t0!, depuis) + 8500 && !sp?.pret) {
        nettoyer(); echec(true); clearInterval(timer);
      }
    }
    const timer = setInterval(suivre, 100);
    document.addEventListener('visibilitychange', suivre);
    suivre();
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', suivre); nettoyer(); };
  }, [t0, proche, sorti, erreur, rendu]);

  async function basculer() {
    if (son) { sonDesTribunes(false); setSon(false); return; }
    const A = SprinterApp.Audio_;
    try {
      A.init();
      await A.ctx?.resume();
      if (A.ctx?.state !== 'running') return;
      if (debut != null && dans > -DUREE) void charger();
      setSon(true); sonDesTribunes(true);
    } catch { /* Le bouton reste disponible si le navigateur bloque le son. */ }
  }

  const sonBouton = <button type="button" onClick={basculer} aria-pressed={son}
    className="flex items-center justify-center gap-2 min-h-11 rounded-full bg-black/70 border border-white/25 px-4 text-xs font-bold text-white">
    {son ? <Volume2 size={16}/> : <VolumeX size={16}/>}
    {son ? (fr ? 'Couper le son' : 'Mute') : (fr ? 'Activer le son' : 'Enable sound')}
  </button>;
  const heureLocale = debut ? new Date(debut).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}) : '';
  const heureParis = debut ? new Date(debut).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'}) : '';
  const titre = fr ? 'Cérémonie d’ouverture' : 'Opening ceremony';
  const indisponible = rendu !== '3d' || erreur;
  const direct = visible && scene && !sorti && !indisponible && proche;
  const carte = debut != null && dans > -DUREE && !sorti ? (
    <section aria-label={titre} className="rounded-2xl overflow-hidden border border-teal-300/40 bg-gradient-to-br from-teal-900/80 via-slate-950 to-blue-950 px-4 py-3 text-white">
      <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-widest text-teal-200">
        <span>Val-de-Reuil</span><span>{heureParis} · Paris</span>
      </div>
      <h2 className="font-display text-xl font-black mt-1">{titre}</h2>
      {heureLocale !== heureParis && <p className="text-xs text-teal-200">{heureLocale} {fr ? 'chez toi' : 'local time'}</p>}
      {indisponible ? <p className="text-sm">{fr ? 'La cérémonie nécessite un navigateur en mode 3D. Le programme et les votes restent accessibles.' : 'The show needs 3D mode. Voting and the schedule are still available.'}</p> :
      <>
        <div className="flex flex-wrap gap-2 items-center justify-between my-1">
          <span role="timer" className="text-3xl font-black tabular-nums tracking-tight text-teal-200">{t0 == null ? '––:––:––' : chrono(dans)}</span>
          {sonBouton}
        </div>
        <p className="text-xs text-slate-200">{fr ? 'Garde cette page ouverte. Le spectacle démarrera automatiquement.' : 'Keep this page open. The show starts automatically.'}</p>
      </>}
    </section>
  ) : null;
  const spectacle = direct ? <>
    <SpectacleOuverture titre={titre} course="France · 60 m"/>
    <div className="fixed inset-x-0 top-[max(env(safe-area-inset-top),1rem)] z-50 flex justify-between px-3 pointer-events-auto">
      {sonBouton}
      <button onClick={() => sortir(true)} className="bg-black/70 rounded-full text-white font-bold text-xs px-4 min-h-11 flex gap-2 items-center border border-white/25">
        <X size={15}/>{fr ? 'Programme' : 'Schedule'}
      </button>
    </div>
  </> : null;
  const musique = enTribunes && (!carte || indisponible) && !direct
    ? <div className="flex items-center justify-between gap-2 text-xs font-bold text-teal-200">
        {fr ? 'Son des tribunes' : 'Fan zone audio'}{sonBouton}
      </div> : null;
  return { carte, spectacle, scene, musique };
}

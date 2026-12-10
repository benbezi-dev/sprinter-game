import { EST_TEST } from './canal';

/**
 * LA VIDEO « SPRINTER » (l'auteur, 9/12/2026) : elle se lance a l'ouverture du jeu UNE seule fois, on peut la
 * passer, puis on peut la revoir pendant une semaine, et la partager. Visible « a partir de demain 21 h » :
 * du 10/12 21 h (Paris) au 17/12 21 h. Le canal de test la montre tout de suite, pour la relire avant.
 */
export const VIDEO_DEBUT = Date.parse('2026-12-10T21:00:00+01:00');
export const VIDEO_FIN = VIDEO_DEBUT + 7 * 24 * 3600_000;

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const VIDEO_URL = `${BASE}/videos/sprinter.mp4`;
export const VIDEO_IMAGE = `${BASE}/videos/sprinter.jpg`;
const CLE_VUE = 'sprinter_video_sprinter_vue';

// LA VERSION DE TEST S'OUVRE SUR LA VIDEO, A CHAQUE OUVERTURE, PENDANT 7 JOURS (l'auteur, 10/12/2026) :
// jusqu'a la fin de la semaine de la video (VIDEO_FIN, 17/12 21 h). Une fois par chargement de la page,
// pas a chaque retour a l'accueil : `lanceeIci` ne vit que le temps de la page. Le public garde sa regle :
// une seule fois, retenue dans le telephone.
export const videoVisible = (t = Date.now()) => (EST_TEST && t < VIDEO_FIN) || (t >= VIDEO_DEBUT && t < VIDEO_FIN);
let lanceeIci = false;
export function videoDejaLancee(): boolean {
  if (EST_TEST) return lanceeIci;
  try { return !!localStorage.getItem(CLE_VUE); } catch { return true; }
}
export function marquerVideoLancee() {
  lanceeIci = true;
  try { localStorage.setItem(CLE_VUE, String(Date.now())); } catch { /* */ }
}

/** L'adresse publique de la video : celle de la page sur le web, sprinter-game.com dans les applications. */
function lienPublic(): string {
  try {
    if (/^https?:$/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname)) return new URL(VIDEO_URL, location.href).href;
  } catch { /* */ }
  return 'https://sprinter-game.com/videos/sprinter.mp4';
}

function greffons(): any { try { return (window as any).Capacitor?.Plugins ?? null; } catch { return null; } }
const enBase64 = (blob: Blob) => new Promise<string>((ok, ko) => {
  const l = new FileReader();
  l.onerror = () => ko(l.error);
  l.onload = () => ok(String(l.result).split(',')[1] ?? '');
  l.readAsDataURL(blob);
});
const annule = (e: any) => /cancel|abort/i.test(String(e?.message ?? e)) || e?.name === 'AbortError';

export type SortieVideo = 'partage' | 'lien' | 'telechargement' | 'annule' | 'echec';

/**
 * Partager LA VIDEO elle-meme (pas un lien) : c'est elle qu'on poste en story ou qu'on envoie a un ami.
 * Application : feuille de partage du systeme (greffons Share + Filesystem). Web : `navigator.share` avec le
 * fichier si le navigateur l'accepte. Sinon le lien, partage ou copie : rend 'lien' pour que l'ecran dise
 * ce qui s'est vraiment passe.
 */
export async function partagerVideo(fr: boolean): Promise<SortieVideo> {
  const texte = fr ? 'SprinterGame, le jeu d\'athlétisme : viens courir sur sprinter-game.com' : 'SprinterGame, the athletics game: come and race at sprinter-game.com';
  let blob: Blob | null = null;
  try { const r = await fetch(VIDEO_URL); if (r.ok) blob = await r.blob(); } catch { /* */ }

  const P = greffons();
  if (blob && P?.Share && P?.Filesystem) {
    try {
      const f = await P.Filesystem.writeFile({ path: 'SprinterGame.mp4', data: await enBase64(blob), directory: 'CACHE' });
      await P.Share.share({ files: [f.uri], text: texte });
      return 'partage';
    } catch (e) { if (annule(e)) return 'annule'; }
  }
  const n: any = navigator;
  if (blob && typeof n?.share === 'function' && typeof n?.canShare === 'function') {
    const fichier = new File([blob], 'SprinterGame.mp4', { type: 'video/mp4' });
    try {
      if (n.canShare({ files: [fichier] })) { await n.share({ files: [fichier], text: texte }); return 'partage'; }
    } catch (e) { if (annule(e)) return 'annule'; }
  }
  const lien = lienPublic();
  if (P?.Share) {
    try { await P.Share.share({ text: texte, url: lien }); return 'partage'; } catch (e) { if (annule(e)) return 'annule'; }
  }
  if (typeof n?.share === 'function') {
    try { await n.share({ text: texte, url: lien }); return 'partage'; } catch (e) { if (annule(e)) return 'annule'; }
  }
  try { await navigator.clipboard.writeText(lien); return 'lien'; } catch { /* page sans le presse-papiers */ }
  // Un ordinateur sans feuille de partage : on enregistre la video, que le joueur postera lui-meme.
  if (blob) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'SprinterGame.mp4';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      return 'telechargement';
    } catch { /* */ }
  }
  return 'echec';
}

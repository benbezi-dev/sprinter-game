// LE REPLAY D'UN DUEL DE SAUT (22/12/2026), celui de Sprinter pour Jumper.
//
// L'auteur : « Garde exactement les memes mecanismes que sur Sprinter ». Le
// film est le meme (review.ts, film-course.ts) : une seule prise, mise en pause
// entre deux essais comme elle l'est entre deux epreuves d'un one shot, un
// carton a la fin, le partage depuis l'ecran d'apres duel. On y voit SES sauts,
// pas ceux de l'adversaire : le film d'une course montre sa propre course.
//
// Seuls les pinceaux changent. Ceux de la course (hud-film.ts, carton-film.ts)
// lisent un chrono, un rang et un code de defi qu'un saut n'a pas.

import { SprinterApp } from './engine';
import { getSavedName } from './leaderboard';
import { Review, type Carton } from './review';
import { arreterLeFilm, demarrerLeFilm, filmDeLaCourse, genreDuFilm } from './film-course';
import { sonnerLeCarton } from './carton-film';
import { OR, TEXTE, SOURDINE, CARTE, ROUGE, CYAN_CLAIR, AFFICHE, CHIFFRES, ecrire, remplir, tailler, type Ecriture } from './pinceau-film';

type Essai = {
  epreuve: 'longueur' | 'triple'; numero: number; total: number;
  rival: string;
  /** Le meilleur saut connu du rival, en centimetres ; 0 tant qu'il n'en a pas. */
  cible: number;
};
let essai: Essai | null = null;
/** La marque de l'essai en cours, une fois tombee : des centimetres, 0 pour un nul. */
let marque: number | null = null;

const metres = (cm: number) => (cm / 100).toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.') + ' m';
const titre = (e: Essai) => String(SprinterApp.N.t('disc_' + e.epreuve));

/** La camera tourne pour cet essai : une prise neuve au premier, la meme ensuite. */
export function filmerEssai(e: Essai) {
  if (!Review.supporte()) return;
  essai = e; marque = null;
  if (e.numero > 1 && genreDuFilm() === 'saut' && filmDeLaCourse().filme()) filmDeLaCourse().reprendre();
  else demarrerLeFilm('saut', [], peindreLEssai);
}
export function marquerEssai(cm: number) { marque = cm; }
/** Entre deux essais : l'adversaire saute, le film attend. */
export function suspendreLeFilmDuSaut() { if (genreDuFilm() === 'saut') filmDeLaCourse().pause(); }
/** Le dernier essai est fait. A appeler AVANT que le stade ne soit range : le carton gele cette image. */
export function finirLeFilmDuSaut(meilleur: number) {
  if (genreDuFilm() === 'saut' && essai) void arreterLeFilm('saut', cartonDuSaut(essai, meilleur));
}

/** En haut : l'epreuve et l'essai, la marque a battre ; la marque, en grand, quand elle tombe. */
function peindreLEssai(ctx: CanvasRenderingContext2D, l: number, h: number) {
  if (!essai) return;
  const M = 16, haut = 52;
  remplir(ctx, M, M, l - M * 2, haut, 14, `rgba(${CARTE}, 0.8)`, 'rgba(255,255,255,0.1)');
  ecrire(ctx, titre(essai), M + 14, M + 18, { taille: 13, gras: 900, police: AFFICHE, couleur: TEXTE });
  ecrire(ctx, `${SprinterApp.N.t('saut_essai')} ${essai.numero}/${essai.total}`, M + 14, M + 36,
    { taille: 11, police: CHIFFRES, couleur: SOURDINE });
  if (essai.cible) {
    const droite: Ecriture = { taille: 11, gras: 700, aligne: 'right', couleur: CYAN_CLAIR };
    ecrire(ctx, tailler(ctx, essai.rival, l * 0.4, droite), l - M - 14, M + 18, droite);
    ecrire(ctx, metres(essai.cible), l - M - 14, M + 36, { ...droite, taille: 13, police: CHIFFRES });
  }
  if (marque === null) return;
  const dit = marque ? metres(marque) : String(SprinterApp.N.t('saut_mordu'));
  ecrire(ctx, dit, l / 2, h * 0.24, { taille: Math.min(l, h) * 0.14, gras: 900, police: marque ? CHIFFRES : AFFICHE,
    aligne: 'center', couleur: marque ? OR : ROUGE, ombre: true });
}

/** Le carton de fin : la meilleure marque, qui, face a qui, et l'adresse du jeu. */
function cartonDuSaut(e: Essai, meilleur: number): Carton {
  const nom = String(getSavedName() || '').trim();
  const carton: Carton = (ctx, l, h, avancement) => {
    const a = Math.min(1, avancement / 0.11), u = l > h ? h * 0.62 : l, cx = l / 2, M = l * 0.082;
    ctx.save();
    ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#060913'; ctx.fillRect(0, 0, l, h);
    ctx.restore();
    const centre = { aligne: 'center' as CanvasTextAlign, police: AFFICHE, alpha: a };
    ecrire(ctx, `JUMPER · ${titre(e)}`, cx, h * 0.12, { ...centre, taille: l * 0.0245, espace: l * 0.006, couleur: SOURDINE });
    ecrire(ctx, meilleur ? metres(meilleur) : String(SprinterApp.N.t('saut_mordu')), cx, h * 0.44,
      { ...centre, taille: u * 0.17, police: CHIFFRES, couleur: OR });
    const qui = { ...centre, taille: u * 0.042, gras: 800 };
    if (nom) ecrire(ctx, tailler(ctx, nom, l - M * 2, qui), cx, h * 0.44 + u * 0.16, qui);
    const face = { ...centre, taille: u * 0.034, gras: 500, couleur: CYAN_CLAIR };
    ecrire(ctx, tailler(ctx, SprinterApp.N.t('duel_vs', { n: e.rival }), l - M * 2, face), cx, h * 0.44 + u * 0.23, face);
    const pied: Ecriture = { taille: l * 0.0245, police: AFFICHE, alpha: a, couleur: SOURDINE };
    ecrire(ctx, 'SPRINTER', M, h - M * 0.92, pied);
    ecrire(ctx, 'sprinter-game.com', l - M, h - M * 0.92, { ...pied, aligne: 'right', couleur: OR });
  };
  carton.sonner = sonnerLeCarton;
  return carton;
}

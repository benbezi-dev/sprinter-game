// LES IMAGES DU TCHAT (12/12/2026) — la preparation avant l'envoi.
//
// Le serveur (worker/src/tchat-images.js) accepte 900 Ko au plus, en JPEG,
// PNG ou WebP. On reduit donc ici toute image choisie a COTE_MAX pixels sur
// son plus grand cote et on la reencode en JPEG : une photo de telephone de
// 4 Mo part a ~200 Ko, et le reencodage efface les donnees EXIF — la position
// GPS d'une photo ne quitte pas le telephone.

const COTE_MAX = 1280;
const OCTETS_MAX = 850_000;

export type ImagePrete = { donnee: string; apercu: string; largeur: number; hauteur: number };

function charger(fichier: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, non) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); non(new Error('illisible')); };
    img.src = url;
  });
}

/** Le poids d'une data URL base64, en octets decodes. */
const poids = (d: string) => Math.floor((d.length - d.indexOf(',') - 1) * 3 / 4);

/**
 * Une image choisie, prete a partir : `donnee` pour le serveur, `apercu`
 * pour l'ecran (la meme). Rend null si le fichier n'est pas une image que
 * le navigateur sait lire.
 */
export async function preparerImageTchat(fichier: File): Promise<ImagePrete | null> {
  if (!fichier.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(fichier.name)) return null;
  let img: HTMLImageElement;
  try { img = await charger(fichier); } catch { return null; }
  const l0 = img.naturalWidth, h0 = img.naturalHeight;
  if (!l0 || !h0) return null;
  for (const [cote, qualite] of [[COTE_MAX, 0.82], [COTE_MAX, 0.7], [1024, 0.7], [800, 0.65]] as const) {
    const k = Math.min(1, cote / Math.max(l0, h0));
    const l = Math.max(1, Math.round(l0 * k)), h = Math.max(1, Math.round(h0 * k));
    const toile = document.createElement('canvas');
    toile.width = l; toile.height = h;
    const ctx = toile.getContext('2d');
    if (!ctx) return null;
    // un PNG transparent sur fond blanc, pas noir
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, l, h);
    ctx.drawImage(img, 0, 0, l, h);
    const donnee = toile.toDataURL('image/jpeg', qualite);
    if (donnee.startsWith('data:image/jpeg') && poids(donnee) <= OCTETS_MAX) {
      return { donnee, apercu: donnee, largeur: l, hauteur: h };
    }
  }
  return null;
}

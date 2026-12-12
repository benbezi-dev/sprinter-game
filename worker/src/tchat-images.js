/* ---------------------------------------------------------------------------
   LES IMAGES DU TCHAT (demande de l'auteur, 12/12/2026)
   ---------------------------------------------------------------------------
   « Je ne peux toujours pas ajouter d'image dans le chat. » Le tchat
   (tchat-marques.js) ne portait que du texte. L'auteur fixe le cadre :
   tout le monde, partout (commun et prives), « pas d'image sexuelle, pas
   d'image d'insulte, pas d'image degradante » ; une image acceptee
   s'affiche tout de suite et se signale comme un message.

   LE FILTRE : un modele de vision de Workers AI (liaison `AI`, wrangler.toml)
   regarde chaque image AVANT qu'elle soit gardee. Il ne rend qu'un mot : OK
   ou REFUS. Tout le reste — modele absent, panne, delai, reponse ambigue —
   vaut REFUS : on prefere perdre une photo de chaussures que publier ce que
   l'auteur a interdit. Le signalement reste la seconde barriere : un modele
   se trompe, et `trancher` retire le message et son image.

   LE STOCKAGE : le seau R2 deja lie (`EPISODES`), sous `tchat/`, avec une
   cle tiree au hasard. L'image ne se sert que par son message
   (/marques/tchat/image?id=...), a qui peut lire ce message : un prive
   reste entre ses deux personnes, un message retire ne sert plus rien.

   L'ENVOI : le jeu reduit l'image a 1280 px au plus et la reencode en JPEG
   avant de l'envoyer (src/game/tchat-image.ts) — ce qui efface aussi les
   donnees EXIF, la position GPS d'une photo comprise. Le serveur n'accepte
   que du JPEG, du PNG ou du WebP reconnus a leurs premiers octets, et
   IMAGE_MAX_OCTETS au plus.
--------------------------------------------------------------------------- */

export const IMAGE_MAX_OCTETS = 900_000;
/** Images par auteur et par jour : chacune coute un passage au modele. */
export const IMAGES_PAR_JOUR = 30;
export const PREFIXE_R2 = 'tchat/';
export const MODELE_FILTRE = '@cf/meta/llama-4-scout-17b-16e-instruct';
/** Au-dela, le filtre n'a pas repondu : REFUS. */
export const FILTRE_DELAI_MS = 20_000;

/** Le type d'une image d'apres ses premiers octets, ou null. */
export function typeImage(o) {
  if (!o || o.length < 12) return null;
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return 'image/jpeg';
  if (o[0] === 0x89 && o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47) return 'image/png';
  if (o[0] === 0x52 && o[1] === 0x49 && o[2] === 0x46 && o[3] === 0x46
      && o[8] === 0x57 && o[9] === 0x45 && o[10] === 0x42 && o[11] === 0x50) return 'image/webp';
  return null;
}

/**
 * Une image recue en `data:image/...;base64,...` (ou en base64 nu). Rend
 * `{ ok: true, octets, type }` ou `{ ok: false, raison }` — 'format',
 * 'lourde'. Le type annonce ne compte pas : on lit les octets.
 */
export function lireImage(donnee) {
  const s = typeof donnee === 'string' ? donnee : '';
  if (!s) return { ok: false, raison: 'format' };
  const b64 = s.startsWith('data:') ? s.slice(s.indexOf(',') + 1) : s;
  // une limite sur la chaine avant de decoder : 4 caracteres pour 3 octets
  if (b64.length > Math.ceil(IMAGE_MAX_OCTETS / 3) * 4 + 4) return { ok: false, raison: 'lourde' };
  let octets;
  try {
    const bin = atob(b64.replace(/\s+/g, ''));
    octets = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
  } catch { return { ok: false, raison: 'format' }; }
  if (octets.length > IMAGE_MAX_OCTETS) return { ok: false, raison: 'lourde' };
  const type = typeImage(octets);
  if (!type) return { ok: false, raison: 'format' };
  return { ok: true, octets, type };
}

function enBase64(octets) {
  let bin = '';
  for (let i = 0; i < octets.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, octets.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export const CONSIGNE_FILTRE = [
  'You are the image moderator of a chat inside a running game played by teenagers and adults.',
  'Answer REFUS if the image contains ANY of the following:',
  '- sexual content: nudity, exposed genitals, buttocks or female nipples, underwear or swimwear shown in a sexual way, sexual acts, sexual gestures, sex toys, suggestive poses;',
  '- insults: an obscene gesture (middle finger...), or written text that insults, swears or mocks someone, in any language;',
  '- degrading content: humiliation of a person, hate symbols, racism, sexism, homophobia, mockery of a disability, bullying, a photo of someone in a humiliating situation;',
  '- violence, gore, blood, weapons pointed at people, self-harm, drugs.',
  'Answer OK only if the image clearly contains none of this.',
  'If you are unsure, answer REFUS.',
  'Reply with exactly one word: OK or REFUS.',
].join('\n');

/** Ce que le modele a rendu, lu comme un verdict. Seul un « OK » net passe. */
export function lireVerdict(reponse) {
  const r = reponse && typeof reponse === 'object' ? (reponse.response ?? reponse.result?.response ?? '') : reponse;
  const t = String(r ?? '').trim().toUpperCase().replace(/[^A-Z]/g, ' ').trim();
  if (!t) return false;
  const mots = t.split(/\s+/);
  return mots[0] === 'OK' && !mots.includes('REFUS');
}

/**
 * Le filtre. Rend `{ ok: true }` ou `{ ok: false, raison }` : 'image' (le
 * modele refuse) ou 'filtre' (il n'a pas pu juger — on refuse aussi).
 */
export async function filtrerImage(ai, { octets, type }) {
  if (!ai || typeof ai.run !== 'function') return { ok: false, raison: 'filtre' };
  const url = `data:${type};base64,${enBase64(octets)}`;
  let minuterie;
  try {
    const reponse = await Promise.race([
      ai.run(MODELE_FILTRE, {
        messages: [
          { role: 'system', content: CONSIGNE_FILTRE },
          { role: 'user', content: [
            { type: 'text', text: 'Moderate this image. One word: OK or REFUS.' },
            { type: 'image_url', image_url: { url } },
          ] },
        ],
        max_tokens: 5,
        temperature: 0,
      }),
      new Promise((_, non) => { minuterie = setTimeout(() => non(new Error('delai')), FILTRE_DELAI_MS); }),
    ]);
    return lireVerdict(reponse) ? { ok: true } : { ok: false, raison: 'image' };
  } catch (e) {
    console.log('tchat-images: filtre indisponible', String(e && e.message || e));
    return { ok: false, raison: 'filtre' };
  } finally { clearTimeout(minuterie); }
}

/**
 * Le geste complet que `poster` appelle une fois le reste verifie (texte,
 * cadence, destinataire) : filtrer, puis garder. Rend `{ cle }` ou
 * `{ refus }`.
 */
export function preparerImage(env, image) {
  return async () => {
    const f = await filtrerImage(env.AI, image);
    if (!f.ok) return { refus: f.raison };
    if (!env.EPISODES) return { refus: 'filtre' };
    const cle = crypto.randomUUID();
    await env.EPISODES.put(PREFIXE_R2 + cle, image.octets, { httpMetadata: { contentType: image.type } });
    return { cle };
  };
}

/** Servir l'image d'un message dont l'acces a ete verifie (`imageDuMessage`). */
export async function servirImage(env, cle) {
  if (!env.EPISODES) return null;
  const obj = await env.EPISODES.get(PREFIXE_R2 + cle);
  if (!obj) return null;
  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'image/jpeg',
      'Content-Length': String(obj.size),
      // elle ne change jamais ; privee, un message peut etre prive
      'Cache-Control': 'private, max-age=604800, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

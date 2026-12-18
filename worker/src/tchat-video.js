import { ensureTchatTables, OFFICIEL, imiteOfficiel, reserverSonnerie } from './tchat-marques.js';
import { EVENEMENT } from './marques.js';

export const LIMITE_VIDEO = 12 * 1024 * 1024;
const prefixe = 'tchat-videos/';
const echec = (status, error) => ({ status, corps: { error } });

// Contrôle du conteneur avant stockage (aucune conversion, aucun transcodage).
export function mp4(o) {
  if (!o || o.byteLength < 32 || o.byteLength > LIMITE_VIDEO) return false;
  const v = new DataView(o);
  let media = false, film = false, pos = 0;
  while (pos + 8 <= o.byteLength) {
    const n = v.getUint32(pos);
    const type = String.fromCharCode(...new Uint8Array(o, pos + 4, 4));
    if (pos === 0 && (type !== 'ftyp' || n < 16)) return false;
    if (n < 8 || pos + n > o.byteLength) return false;
    if (type === 'moov' && n > 8) film = true;
    if (type === 'mdat' && n > 8) media = true;
    pos += n;
  }
  return film && media && pos === o.byteLength;
}
async function empreinte(o) {
  const d = await crypto.subtle.digest('SHA-256', o);
  return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, '0')).join('');
}

// Appel réservé à la route authentifiée du compte officiel. Le message est
// forcément privé, même si le client se trompe d'onglet.
export async function deposerVideo(env, pour, fichier) {
  const db = env.DB;
  if (!env.EPISODES) return echec(503, 'stockage');
  const k = typeof pour === 'string' ? pour.trim().toLowerCase() : '';
  if (!k || k.length > 40 || imiteOfficiel(k)) return echec(400, 'destinataire');
  if (!fichier || !fichier.size || !fichier.arrayBuffer || fichier.size > LIMITE_VIDEO) return echec(413, 'taille');
  const joueur = await db.prepare('SELECT name FROM players WHERE name_key=?').bind(k).first();
  if (!joueur) return echec(404, 'destinataire');
  const contenu = await fichier.arrayBuffer();
  if (!mp4(contenu)) return echec(422, 'mp4');
  await ensureTchatTables(db);
  const cle = prefixe + crypto.randomUUID();
  const video = JSON.stringify({ cle, sha: await empreinte(contenu) });
  const texte = 'Ta vidéo privée est prête. Ouvre le tchat sur sprinter-game.com avec ton compte si le bouton manque dans ton application.';
  await env.EPISODES.put(cle, contenu, { httpMetadata: { contentType: 'video/mp4', cacheControl: 'private, no-store' } });
  let r;
  try {
    r = await db.prepare(`INSERT INTO marques_tchat
      (evenement,quand,auteur_key,auteur_name,camp,pour_key,pour_name,prive,texte,video)
      VALUES (?,?,?,?,?,?,?,1,?,?)`).bind(EVENEMENT,Date.now(),OFFICIEL.key,OFFICIEL.name,OFFICIEL.camp,k,joueur.name,texte,video).run();
  } catch (e) {
    await env.EPISODES.delete(cle);
    throw e;
  }
  const sonner = await reserverSonnerie(db, k, 'marques_tchat').catch(() => false);
  return {status:200, corps:{ok:true,id:r.meta.last_row_id}, sonner:sonner ? k : null};
}

// Bloquer d'abord la lecture. Si le seau est hors ligne, le cron reprend
// la suppression sans jamais rendre le fichier de nouveau accessible.
async function effacer(env, id, valeur) {
  const { cle } = JSON.parse(valeur);
  if (!cle?.startsWith(prefixe)) throw Error('cle video');
  await env.EPISODES.delete(cle);
  await env.DB.prepare('UPDATE marques_tchat SET video=NULL WHERE id=? AND video=?').bind(id,valeur).run();
}
export async function purgerVideos(env) {
  if (!env.EPISODES) return;
  await ensureTchatTables(env.DB);
  const { results } = await env.DB.prepare(`SELECT id,video FROM marques_tchat
    WHERE video IS NOT NULL AND (retire=1 OR json_extract(video,'$.retiree')=1) LIMIT 12`).all();
  for (const m of results) await effacer(env,m.id,m.video);
}

// Un clic explicite, jamais un GET préchargé par un téléphone. La réservation
// empêche deux appareils de récupérer simultanément le même dossard.
export async function retirerVideo(env, lecteur, { id, action, ticket, sha }, now=Date.now()) {
  if (!Number.isSafeInteger(id) || id<1 || typeof ticket!=='string' || !/^[a-f0-9]{32}$/.test(ticket)
      || !['ouvrir','confirmer','annuler'].includes(action)) return echec(400,'demande');
  const db=env.DB;
  await ensureTchatTables(db);
  const m=await db.prepare(`SELECT video FROM marques_tchat WHERE id=? AND evenement=? AND auteur_key=?
    AND camp=? AND prive=1 AND pour_key=? AND retire=0`).bind(id,EVENEMENT,OFFICIEL.key,OFFICIEL.camp,lecteur).first();
  if (!m?.video) return echec(404,'indisponible');
  const v=JSON.parse(m.video);
  if (v.retiree || !v.cle.startsWith(prefixe)) return echec(404,'indisponible');
  if (action==='ouvrir' ? (v.ticket && v.ticket!==ticket && v.fin>now) : v.ticket!==ticket) return echec(409,'retrait en cours');
  if (action==='confirmer' && sha!==v.sha) return echec(422,'incomplet');
  const fini=action==='confirmer';
  const suivant=JSON.stringify(fini ? { cle:v.cle, retiree:1 }
    : action==='ouvrir' ? { ...v,ticket,fin:now+5*60_000 } : {cle:v.cle,sha:v.sha});
  const r=await db.prepare(`UPDATE marques_tchat SET video=?,
      texte=CASE WHEN ? THEN 'Vidéo récupérée et retirée du tchat.' ELSE texte END,
      modifie=CASE WHEN ? THEN ? ELSE modifie END
      WHERE id=? AND video=? AND pour_key=? AND retire=0`)
    .bind(suivant,Number(fini),Number(fini),now,id,m.video,lecteur).run();
  if (!r.meta.changes) return echec(409,'retrait en cours');
  if (fini) await effacer(env,id,suivant).catch(()=>console.warn('Suppression vidéo à reprendre'));
  if (action!=='ouvrir') return {status:200,corps:{ok:true}};
  const objet=await env.EPISODES.get(v.cle);
  if (!objet) return echec(404,'indisponible');
  return {status:200, reponse:new Response(objet.body,{headers:{
    'Content-Type':'video/mp4', 'Cache-Control':'private, no-store',
    'Content-Disposition':'attachment; filename="SprinterGame-'+id+'.mp4"', 'X-Content-Type-Options':'nosniff'
  }})};
}

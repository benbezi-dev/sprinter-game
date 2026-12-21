// Même découpage à l'envoi et à l'affichage. Aucune requête au site cible.
export function morceauxTchat(texte) {
  /** @type {{texte:string, href?:string}[]} */
  const morceaux = [];
  let fin = 0;
  for (const m of texte.matchAll(/(?:^|[\s(\[<«“"'])((?:https:\/\/)[^\s<>"«»“”]+?)(?=[\s<>"«»“”]|$)/giu)) {
    let brut = m[1].replace(/[.,;:!?…'’\]]+$/u, '');
    if (brut.endsWith(')') && brut.split(')').length > brut.split('(').length) brut = brut.slice(0,-1);
    if (!/^https:\/\/[^/\\?#]/i.test(brut) || /[\\\p{Cc}\p{Cf}]/u.test(brut)) continue;
    const hote = brut.slice(8).split(/[/?#]/, 1)[0];
    if (/[@%]/.test(hote)) continue;
    let u;
    try { u = new URL(brut); } catch { continue; }
    if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')
        || u.hostname.endsWith('.local') || u.hostname.endsWith('.localhost')
        || u.hostname.split('.').some(s => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(s))) continue;
    const debut = m.index + m[0].length - m[1].length;
    if (debut > fin) morceaux.push({texte:texte.slice(fin, debut)});
    morceaux.push({texte:brut, href:u.href});
    fin = debut + brut.length;
  }
  if (fin < texte.length) morceaux.push({texte:texte.slice(fin)});
  return morceaux;
}

export function sansLiensHttps(texte) {
  return morceauxTchat(texte).map(m => m.href ? ' ' : m.texte).join('');
}

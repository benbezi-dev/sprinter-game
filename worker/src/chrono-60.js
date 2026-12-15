// Minimum du 60 m dans SprinterCore.RECORDS_DU_MONDE, verifie par le test du moteur.
export const MIN_60_MS = 6340;

// Le profil synchronise chaque cle de stockage sous forme de texte. Une ancienne
// appli peut renvoyer le chrono retire lors d'une fusion, meme apres correction
// du classement. Ne toucher qu'au 60 m concerne, jamais aux cumuls ni aux haies.
export function nettoyerChrono60(cle, texte) {
  if (typeof texte !== 'string' || !texte.includes('5.58')) return texte;
  try {
    const data = JSON.parse(texte);
    if (cle === 'sprinter_history' && Array.isArray(data)) {
      const reste = data.filter(c => !(c?.r === '60' && c.t === 5.58));
      if (reste.length !== data.length) return JSON.stringify(reste);
    }
    if (cle === 'sprinter_web_v1' && data) {
      let change = false;
      for (const [niveau, liste] of Object.entries(data.scores || {})) {
        if (niveau.startsWith('60:') && Array.isArray(liste) && liste.includes(5.58)) {
          data.scores[niveau] = liste.filter(t => t !== 5.58);
          change = true;
        }
      }
      if (Array.isArray(data.runs?.['60']) && data.runs['60'].includes(5.58)) {
        data.runs['60'] = data.runs['60'].filter(t => t !== 5.58);
        change = true;
      }
      if (change) return JSON.stringify(data);
    }
  } catch { /* Ne pas ecraser une sauvegarde illisible. */ }
  return texte;
}

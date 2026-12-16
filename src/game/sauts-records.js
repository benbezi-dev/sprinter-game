/* ---------------------------------------------------------------------------
   JUMPER — LA REGLE DES RECORDS DU MONDE, ET LA REMISE A ZERO DES RECORDS
   ---------------------------------------------------------------------------
   « Sur Jumper applique les memes regles que Sprinter en terme de records et
   l'impossibilite de passer au-dessus des records du monde. On prend pour
   reference les records du monde homme. Efface les precedents records
   enregistres pour Jumper et repars sur une base propre. » (l'auteur,
   16/12/2026 ; canal.ts, SAUTS_RECORDS_DU_MONDE)

   Les plafonds eux-memes vivent avec chaque epreuve (longueur-jeu.js,
   triple-jeu.js, hauteur-jeu.js). Ce module tient ce qui les relie : la
   REGLE sous laquelle un record a ete saute.

   UN RECORD D'AVANT N'EST PAS UN RECORD D'AUJOURD'HUI. Avant la regle, le
   saut parfait valait 10,44 m en longueur ; une marque de 8,40 m d'alors
   n'a pas coute ce qu'elle coute maintenant. Les memoires des sauts
   (sauts-commun.tsx, lireMemoire) portent donc la regle sous laquelle elles
   ont ete ecrites : une memoire sans elle garde ses etapes debloquees, mais
   perd son record personnel et ses meilleures marques. La fusion des profils
   (profil-fusion.js) applique la meme chose, sinon le record d'un autre
   appareil reviendrait par la synchronisation. Et le serveur (worker/src/
   sauts.js) refuse un record envoye sans elle : une ancienne version de
   l'appli saute encore sans plafond.

   Pur JavaScript, sans drapeau : les harnais (tools/*.mjs) le chargent tel
   quel. C'est l'appelant qui sait si la regle est ouverte.
--------------------------------------------------------------------------- */

/** Le nom de la regle, ecrit dans chaque memoire et envoye avec chaque record. */
export const REGLE_SAUTS = 'records-du-monde';

/**
 * Une memoire des sauts, lue sous la regle des records : celle d'avant garde
 * `debloque` et `plusLoin`, et repart sans record ni marques.
 */
export function sousLaRegle(m) {
  if (!m || typeof m !== 'object') return m;
  if (m.regle === REGLE_SAUTS) return m;
  return { ...m, pb: null, marques: [], regle: REGLE_SAUTS };
}

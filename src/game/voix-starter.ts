// LA VOIX DU STARTER (12/12/2026, l'auteur : « un son beaucoup plus naturel et une voix qui donne la pression »).
//
// Elle remplace la voix de synthese a formants, fabriquee echantillon par echantillon. Ce sont maintenant quatre prises
// d'une voix dessinee pour le jeu (ElevenLabs, voice design : grave, posee, sans crier), passees au haut-parleur du
// stade. Les sources et le traitement sont dans assets-sources/starter-cdf/voix.
// Canal de test seulement : vite.config.ts (HORS_PRODUCTION) tient src/assets/starter/ hors du build public.

const URLS: Record<string, () => Promise<{ default: string }>> = {
  marques_fr: () => import('@/assets/starter/marques-fr.mp3?url'),
  pret_fr: () => import('@/assets/starter/pret-fr.mp3?url'),
  marques_en: () => import('@/assets/starter/marques-en.mp3?url'),
  pret_en: () => import('@/assets/starter/pret-en.mp3?url'),
  // AU CHAMPIONNAT DE FRANCE (13/12, l'auteur : « le a vos marques n'est pas assez marque ») : les memes prises, dites
  // plus lentement, bien plus fortes, avec les trois renvois de la halle.
  marques_salle_fr: () => import('@/assets/starter/marques-salle-fr.mp3?url'),
  pret_salle_fr: () => import('@/assets/starter/pret-salle-fr.mp3?url'),
  marques_salle_en: () => import('@/assets/starter/marques-salle-en.mp3?url'),
  pret_salle_en: () => import('@/assets/starter/pret-salle-en.mp3?url'),
};

/** Charge les commandes dans `A.buf`. Une prise qui manque laisse le starter muet : la carte ecrite reste. */
export function chargerLaVoixDuStarter(A: any): void {
  for (const [nom, url] of Object.entries(URLS)) {
    if (A.buf[nom]) continue;
    (async () => {
      const rep = await fetch((await url()).default);
      if (!rep.ok) throw new Error(String(rep.status));
      const octets = await rep.arrayBuffer();
      // (la forme a rappels : la seule que les vieux Safari acceptent)
      A.buf[nom] = await new Promise<AudioBuffer>((ok, ko) => A.ctx.decodeAudioData(octets, ok, ko));
    })().catch((e) => console.warn('voix du starter', nom, e));
  }
}

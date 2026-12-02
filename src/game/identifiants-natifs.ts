// Les identifiants du joueur, doublés dans le stockage natif de l'appli.
//
// Dans l'appli, le localStorage est celui de la WebView : iOS ne le garantit pas
// et peut le vider (une mise à jour sur le même téléphone suffisait à perdre
// l'identifiant d'appareil, le nom et son code — donc le droit au nom).
// Preferences écrit dans UserDefaults (iOS) / SharedPreferences (Android), que
// le système garde d'une mise à jour à l'autre. Sur le site : sans effet.

import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const EST_NATIF = Capacitor.isNativePlatform();

export const CLES_IDENTITE = ['sprinter_device_id', 'sprinter_player_name', 'sprinter_recovery_code'] as const;

/** Le nom remis en place au lancement après une purge du localStorage ('' sinon). */
export let nomRestaure = '';

/** Recopie une clé dans le stockage natif (après chaque écriture). */
export function doublerIdentifiant(cle: string, valeur: string) {
  if (!EST_NATIF || !valeur) return;
  void Preferences.set({ key: cle, value: valeur }).catch(() => { /* natif indisponible */ });
}

/**
 * Au lancement, AVANT le premier rendu : le natif fait foi s'il a la clé (un
 * module aurait pu tirer un nouvel identifiant d'appareil entre-temps) ; sinon
 * on y dépose ce que le localStorage connaît (joueurs d'avant cette version).
 */
export async function restaurerIdentifiants(): Promise<void> {
  if (!EST_NATIF) return;
  const avantNom = localStorage.getItem('sprinter_player_name') || '';
  for (const cle of CLES_IDENTITE) {
    try {
      const { value } = await Preferences.get({ key: cle });
      const ici = localStorage.getItem(cle) || '';
      if (value && value !== ici) localStorage.setItem(cle, value);
      else if (!value && ici) await Preferences.set({ key: cle, value: ici });
    } catch { /* natif ou stockage refusé : on garde ce qu'on a */ }
  }
  const nom = localStorage.getItem('sprinter_player_name') || '';
  // Le nom revient d'une purge : la progression locale est partie avec, à reprendre du serveur.
  if (nom && !avantNom) nomRestaure = nom;
}

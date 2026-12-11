import React, { useEffect, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import { EST_NATIF, EST_TEST } from '@/game/canal';

/*
 * LES BADGES DES STORES, SUR PC (demande de l'auteur, 11/12/2026 : « pour les versions PC plutot un lien ou des
 * badges pour inciter les personnes a aller sur Android ou iOS »).
 *
 * Sur l'accueil seulement, dans le coin bas GAUCHE, sous le titre SPRINTER : sur un ecran d'ordinateur le menu tient
 * la moitie droite (a 1024 px, le coin bas droit tombait sur COMMENCER) et le bas gauche reste vide, et le menu (qui ne defile pas, use-menu-sans-defiler) ne perd pas un pixel.
 * Jamais dans l'application, ni sur un telephone ou une tablette (le site y reste tel quel) : seulement avec une
 * souris (hover + pointeur fin) et au moins 900 px de large, la ou le coin est vide.
 *
 * D'ABORD SUR LE CANAL DE TEST (l'auteur, 11/12 : « mets-les d'abord dans la version test pour que je puisse
 * constater ») : `BADGES_STORES_OUVERTS` ; le serveur de dev les montre aussi, pour les essais.
 *
 * Les liens : la fiche App Store (SprinterGame, id6829487830) et la fiche Google Play (dev.benbezi.sprinter).
 * Badges dessines ici, aux couleurs des badges officiels (fond noir, bord gris) ; on pourra y poser les images
 * officielles d'Apple et de Google si on les ajoute au depot.
 */
export const LIEN_APP_STORE = 'https://apps.apple.com/app/sprintergame/id6829487830';
export const LIEN_GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=dev.benbezi.sprinter';

export const BADGES_STORES_OUVERTS = EST_TEST || !!(import.meta as any).env?.DEV;

const REQUETE = '(hover: hover) and (pointer: fine) and (min-width: 900px) and (min-height: 560px)';

function usePC(): boolean {
  const [pc, setPc] = useState(() => BADGES_STORES_OUVERTS && !EST_NATIF && typeof window !== 'undefined' && !!window.matchMedia?.(REQUETE).matches);
  useEffect(() => {
    if (!BADGES_STORES_OUVERTS || EST_NATIF || !window.matchMedia) return;
    const m = window.matchMedia(REQUETE);
    const maj = () => setPc(m.matches);
    m.addEventListener?.('change', maj);
    return () => m.removeEventListener?.('change', maj);
  }, []);
  return pc;
}

const Pomme = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden fill="currentColor">
    <path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.75.73 1.05 1.6 2.24 2.73 2.2 1.1-.05 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.3-.88-2.32-3.5zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.55 1.31-.56.64-1.05 1.68-.92 2.67.97.08 1.96-.49 2.57-1.22z" />
  </svg>
);

const Jouer = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden>
    <path d="M4.2 2.6 13.6 12l-9.4 9.4c-.3-.2-.5-.6-.5-1.1V3.7c0-.5.2-.9.5-1.1z" fill="#34a853" />
    <path d="m16.7 8.9-3.1 3.1 3.1 3.1 3.6-2c.9-.5.9-1.7 0-2.2z" fill="#fbbc04" />
    <path d="M4.2 2.6c.3-.2.8-.2 1.2 0l11.3 6.3-3.1 3.1z" fill="#4285f4" />
    <path d="m13.6 12 3.1 3.1L5.4 21.4c-.4.2-.9.2-1.2 0z" fill="#ea4335" />
  </svg>
);

function Badge({ href, haut, bas, icone }: { href: string; haut: string; bas: string; icone: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
       className="flex items-center gap-2 w-44 px-3 py-1.5 rounded-lg bg-black text-white border border-white/35
                  hover:border-white/80 hover:-translate-y-0.5 transition-[transform,border-color] duration-150">
      {icone}
      <span className="flex flex-col leading-none text-left">
        <span className="text-[9px] tracking-wide opacity-85">{haut}</span>
        <span className="text-[17px] font-semibold tracking-tight mt-0.5">{bas}</span>
      </span>
    </a>
  );
}

export function BadgesStores() {
  const pc = usePC();
  if (!pc) return null;
  const fr = SprinterApp.N.getLang() !== 'en';
  return (
    <aside aria-label={fr ? "Sprinter sur ton téléphone" : 'Sprinter on your phone'}
           className="fixed z-20 left-4 bottom-4 flex flex-col items-start gap-1.5">
      <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
        {fr ? 'Joue sur ton téléphone' : 'Play on your phone'}
      </span>
      <Badge href={LIEN_APP_STORE} icone={<Pomme />}
             haut={fr ? "Télécharger dans l'" : 'Download on the'} bas="App Store" />
      <Badge href={LIEN_GOOGLE_PLAY} icone={<Jouer />}
             haut={fr ? 'Disponible sur' : 'Get it on'} bas="Google Play" />
    </aside>
  );
}

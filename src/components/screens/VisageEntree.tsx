// L'ENTREE DE « MON VISAGE » : un bouton (MON AVATAR, le profil) et l'hote de la page, pose une fois dans App.tsx.
// L'ecran lui-meme (MonVisage.tsx : appareil photo, reseaux, apercu 3D) ne se charge qu'a l'ouverture.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence } from 'motion/react';
import { Camera, ChevronRight } from 'lucide-react';
import { SprinterI18N } from '@/game/engine';
import { VISAGE_PHOTO, renduCourant, suivreRendu } from '@/game/canal';
import { useVestiaire } from '@/game/vestiaire';
import { visageActif } from '@/game/visage/etat';

const OUVRIR_VISAGE = 'sprinter:mon-visage';
const dans = (t: [string, string]) => t[SprinterI18N.index()];
const Page = /* @__PURE__ */ React.lazy(() => import('./MonVisage').then((m) => ({ default: m.MonVisage })));

export function HoteVisage() {
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    const f = () => setOuvert(true);
    window.addEventListener(OUVRIR_VISAGE, f);
    return () => window.removeEventListener(OUVRIR_VISAGE, f);
  }, []);
  return <React.Suspense fallback={null}><AnimatePresence>{ouvert && <Page key="visage" onFermer={() => setOuvert(false)} />}</AnimatePresence></React.Suspense>;
}

/** La ligne « MON VISAGE ». `avant` : ce qu'il faut fermer d'abord (la fenetre du profil). */
export function BoutonVisage({ avant, clair }: { avant?: () => void; clair?: boolean }) {
  useVestiaire();   // (le visage pose ou retire repasse par le vestiaire : le sous-titre suit)
  const rendu = useSyncExternalStore(suivreRendu, renduCourant);
  if (!VISAGE_PHOTO || (rendu !== '3d' && !visageActif())) return null;   // (en 2D, il reste a qui veut retirer sa photo)
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => { avant?.(); window.dispatchEvent(new Event(OUVRIR_VISAGE)); }}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left ${clair ? '' : 'bg-secondary/50 hover:bg-secondary'}`}
            style={clair ? { background: 'rgb(248, 205, 74)', color: '#14213A' } : undefined}>
      <Camera className={`w-5 h-5 shrink-0 ${clair ? '' : 'text-primary'}`} />
      <span className="flex-1 min-w-0 flex flex-col leading-tight">
        <span className="font-black font-display text-base">{dans(['MON VISAGE', 'MY FACE'])}</span>
        <span className={`text-[11px] ${clair ? '' : 'text-muted-foreground'}`}>
          {visageActif() ? dans(['Ton coureur a ta tête.', 'Your runner has your face.'])
                         : dans(['Mets ta tête sur ton coureur.', 'Put your face on your runner.'])}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
    </button>
  );
}

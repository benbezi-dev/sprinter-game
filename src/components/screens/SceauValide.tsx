import React from 'react';
import { motion } from 'motion/react';
import { DUREE, COURBE, RESSORT, useAnimationsReduites } from '@/lib/mouvement';

/**
 * Le sceau « c'est validé ».
 *
 * Une demande de recuperation se tranche a la main, parfois des heures plus
 * tard. Quand la reponse arrive, une ligne de texte ne suffit pas : le joueur
 * a attendu, il doit voir d'un coup d'oeil que c'est fait. D'ou un geste qui
 * se fete — le disque tombe en rebondissant (RESSORT.trophee, reserve a ce
 * qui se fete), la coche se trace, deux ondes partent du centre, puis un halo
 * continue de respirer tant que le sceau est a l'ecran.
 *
 * Le vert est voulu, et ne suit pas le theme : la couleur primaire change
 * d'une edition a l'autre (jaune, cyan, vert), et « valide » doit se lire
 * pareil partout.
 *
 * Animations reduites : pas d'ondes ni de halo en boucle, le sceau apparait
 * simplement (MotionConfig a la racine neutralise deja le rebond).
 */
export function SceauValide({ taille = 56 }: { taille?: number }) {
  const reduit = useAnimationsReduites();
  return (
    <div className="relative grid place-items-center shrink-0" style={{ width: taille, height: taille }} aria-hidden="true">
      {!reduit && (
        <>
          {/* deux ondes, une seule fois, a l'arrivee */}
          {[0, 0.18].map(d => (
            <motion.span
              key={d}
              className="absolute inset-0 rounded-full border-2 border-emerald-400"
              initial={{ scale: 0.6, opacity: 0.9 }}
              animate={{ scale: 2.1, opacity: 0 }}
              transition={{ duration: DUREE.scene, ease: COURBE.sortie, delay: 0.15 + d }}
            />
          ))}
          {/* le halo qui reste : on revoit l'ecran, on sait que c'est bon */}
          <motion.span
            className="absolute inset-0 rounded-full bg-emerald-400/30 blur-md"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: [0.35, 0.8, 0.35], scale: [1, 1.25, 1] }}
            transition={{ duration: 1.7, repeat: Infinity, ease: COURBE.respiration, delay: 0.6 }}
          />
        </>
      )}
      <motion.svg
        viewBox="0 0 52 52"
        className="relative w-full h-full drop-shadow-[0_0_12px_rgba(52,211,153,0.55)]"
        initial={{ scale: 0.3, opacity: 0, rotate: -25 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={RESSORT.trophee}
      >
        <circle cx="26" cy="26" r="24" className="fill-emerald-400" />
        <circle cx="26" cy="26" r="24" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" />
        <motion.path
          d="M15 27 l7.5 7.5 L37.5 19"
          fill="none" stroke="#04140c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: DUREE.base, ease: COURBE.elan, delay: 0.25 }}
        />
      </motion.svg>
    </div>
  );
}

/**
 * Le bouton VERIFIER une fois la demande acceptee : il passe au vert, un
 * reflet le traverse en boucle et il pulse doucement. Il ne refait rien —
 * il n'y a plus rien a verifier — mais c'est la qu'etait le regard du joueur.
 */
export function BoutonValide({ libelle, onClick }: { libelle: string; onClick?: () => void }) {
  const reduit = useAnimationsReduites();
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ scale: 0.85, opacity: 0 }}
      animate={reduit
        ? { scale: 1, opacity: 1 }
        : { scale: [0.85, 1.08, 1], opacity: 1, boxShadow: [
            '0 0 0px rgba(52,211,153,0)', '0 0 28px rgba(52,211,153,0.75)', '0 0 14px rgba(52,211,153,0.45)'] }}
      transition={{ duration: DUREE.ample, ease: COURBE.elan }}
      className="relative overflow-hidden px-4 py-2.5 rounded-xl font-black tracking-[0.2em] text-xs
                 text-[#04140c] bg-emerald-400 ring-2 ring-emerald-300/70
                 flex items-center justify-center gap-2"
    >
      {!reduit && (
        <motion.span
          className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent skew-x-[-20deg]"
          initial={{ x: '0%' }}
          animate={{ x: ['0%', '400%'] }}
          transition={{ duration: 1.1, ease: COURBE.sortie, repeat: Infinity, repeatDelay: 1.4, delay: 0.5 }}
        />
      )}
      <svg viewBox="0 0 24 24" className="relative w-4 h-4" aria-hidden="true">
        <motion.path
          d="M5 12.5 l4.5 4.5 L19 7.5"
          fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: DUREE.base, ease: COURBE.elan, delay: 0.2 }}
        />
      </svg>
      <span className="relative">{libelle}</span>
    </motion.button>
  );
}

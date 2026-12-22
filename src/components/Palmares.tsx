import React, { useEffect, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import { COULEURS_MEDAILLE } from '@/components/Insignes';
import { nomDiscipline } from '@/game/duels';
import { chargerPalmares, dateMedaille, type MedailleGagnee } from '@/game/palmares';

const COULEUR_MOT = ['nations_or', 'nations_argent', 'nations_bronze'];

/**
 * LE PALMARES D'UN JOUEUR : chaque medaille avec son championnat, sa discipline
 * et sa date. Devant le nom ne se porte que le dernier championnat (voir
 * `medaillesDe` cote worker) ; ici, tout reste, pour toujours.
 */
export function Palmares({ nom, className = '' }: { nom: string; className?: string }) {
  const { N } = SprinterApp;
  // undefined : en route ; null : le serveur n'a pas repondu.
  const [liste, setListe] = useState<MedailleGagnee[] | null | undefined>();
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let actif = true;
    setListe(undefined);
    chargerPalmares(nom).then(l => { if (actif) setListe(l); });
    return () => { actif = false; };
  }, [nom, essai]);

  return (
    <section className={`flex flex-col gap-1.5 ${className}`}>
      <h3 className="text-[10px] font-bold uppercase tracking-widest" style={{ color: COULEURS_MEDAILLE[0] }}>
        {N.t('fiche_palmares')}
      </h3>
      {liste === undefined && <p role="status" className="text-xs text-muted-foreground">…</p>}
      {liste === null && (
        <button type="button" onClick={() => setEssai(n => n + 1)} className="text-left text-xs text-muted-foreground underline">
          {N.t('palm_erreur')}
        </button>
      )}
      {liste?.length === 0 && <p className="text-xs text-muted-foreground">{N.t('palm_vide')}</p>}
      {!!liste?.length && (
        <ul className="flex flex-col gap-1.5">
          {liste.map(m => {
            const i = Math.min(2, Math.max(0, m.place - 1));
            const c = COULEURS_MEDAILLE[i];
            return (
              <li key={`${m.edition}-${m.place}-${m.obtenu_le}`}
                  className="flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left"
                  style={{ borderColor: c + '55', backgroundColor: c + '14' }}>
                <span aria-hidden className="mt-1 w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c }} />
                <span className="flex flex-col min-w-0 leading-tight">
                  <span className="text-xs font-bold text-foreground break-words">
                    <span className="uppercase tracking-widest" style={{ color: c }}>{N.t(COULEUR_MOT[i])}</span>
                    {' · '}{N.titreEdition(m)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {nomDiscipline(m.epreuve)} · {dateMedaille(m.obtenu_le, N.getLang())}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

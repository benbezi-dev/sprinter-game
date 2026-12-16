import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { Drapeau } from '@/components/Insignes';
import { paysDe } from '@/game/identity';
import { getSavedName, type RaceKey } from '@/game/leaderboard';
import { fetchTableauRecords, nomDuStade, sigle, secondes } from '@/game/records-monde';

/**
 * L'ONGLET RECORDS DU TOP 500 (records-monde.ts, 9/12/2026).
 *
 * Comme dans la vraie vie : le record du monde, puis celui de chaque
 * continent, celui de chaque pays — selon le drapeau de son detenteur —, et
 * le record de chaque stade, avec le nom de qui l'a couru. Sur la distance
 * choisie dans la rangee du haut, comme les autres onglets.
 *
 * Mon pays et mon continent sont mis en avant : c'est la ligne qu'on vient lire.
 */

type Tableau = Awaited<ReturnType<typeof fetchTableauRecords>>;

/**
 * JUMPER A LE MEME ONGLET (16/12/2026, MenuSauts.tsx) : ses records se lisent
 * en metres et se chargent ailleurs (worker/src/records-sauts.js). `charger`
 * et `valeur` le disent ; sans eux, c'est l'onglet de Sprinter, en secondes.
 */
type Ligne = { ms?: number; cm?: number };
type Props = {
  epreuve: string;
  charger?: () => Promise<any>;
  valeur?: (l: Ligne | null | undefined) => string;
};

const OR = '#ffd23a';

function Rangee({ s, titre, val, nom, pays, moi = false, fort = false }: {
  s: string; titre: string; val: string; nom?: string; pays?: string | null; moi?: boolean; fort?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs md:text-sm
      ${moi ? 'bg-primary/10 border-primary/40' : 'border-white/5 bg-black/20'}`}>
      <span className="shrink-0 w-8 text-center rounded font-black text-[9px] md:text-[10px] py-0.5"
            style={{ background: fort ? OR : 'rgba(255,255,255,0.12)', color: fort ? '#111' : '#fff' }}>{s}</span>
      <span className="min-w-0 flex-1 truncate font-bold tracking-wide">{titre}</span>
      <span className="shrink-0 font-mono font-black tabular-nums" style={fort ? { color: OR } : undefined}>{val}</span>
      <span className="shrink-0 w-[7.5rem] md:w-40 flex items-center gap-1 min-w-0 text-muted-foreground">
        <Drapeau pays={pays} />
        <span className="truncate">{nom || '—'}</span>
      </span>
    </div>
  );
}

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="px-1 text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground">{titre}</div>
      {children}
    </div>
  );
}

export function PanneauRecords({ epreuve, charger, valeur = l => secondes(l?.ms) }: Props) {
  const { N } = SprinterApp;
  const en = N.getLang() === 'en';
  const [tab, setTab] = useState<Tableau | null>(null);
  const [erreur, setErreur] = useState(false);
  const [monPays, setMonPays] = useState('');
  useEffect(() => {
    const nom = getSavedName();
    if (!nom) return;
    let vivant = true;
    paysDe(nom).then((r: any) => { if (vivant) setMonPays(String(r?.pays || '').toUpperCase()); }).catch(() => { /* sans drapeau */ });
    return () => { vivant = false; };
  }, []);

  useEffect(() => {
    let vivant = true;
    setTab(null); setErreur(false);
    (charger ? charger() : fetchTableauRecords(epreuve as RaceKey))
      .then(t => { if (vivant) setTab(t); })
      .catch(() => { if (vivant) setErreur(true); });
    return () => { vivant = false; };
  }, [epreuve, charger]);

  const cadre = 'w-full bg-card/70 border border-white/10 rounded-2xl p-3 md:p-4 shadow-2xl';
  if (erreur) return <div className={cadre}><p className="text-center text-sm text-destructive py-6">{N.t('score_save_fail')}</p></div>;
  if (!tab) return <div className={cadre}><div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div></div>;

  // La pastille RC / RN dit deja « record » : la ligne n'a qu'a nommer le pays ou le continent
  // (« RECORD DES AMÉRIQUES » ne tenait pas sur un telephone).
  const nomZone = (z: { nom: string; nomEn: string } | null, code: string) => (z ? (en ? z.nomEn : z.nom) : code);
  const monContinent = tab.nationaux.find(n => n.pays === monPays)?.continent || null;
  return (
    <div className={`${cadre} flex flex-col gap-4 max-h-[calc(100dvh-20rem)] min-h-[36vh] overflow-y-auto overscroll-contain`}>
      <Section titre={en ? 'WORLD RECORD' : 'RECORD DU MONDE'}>
        <Rangee fort s={sigle('monde')} titre={en ? 'World' : 'Monde'}
                val={valeur(tab.monde)} nom={tab.monde?.nom} pays={tab.monde?.pays} />
      </Section>
      <Section titre={en ? 'CONTINENTAL RECORDS' : 'RECORDS CONTINENTAUX'}>
        {tab.continentaux.length === 0 && <p className="text-xs text-muted-foreground px-1">—</p>}
        {tab.continentaux.map(c => (
          <Rangee key={c.continent} s={sigle('continent')} titre={nomZone(c.zone, c.continent)}
                  val={valeur(c)} nom={c.nom} pays={c.pays} moi={c.continent === monContinent} />
        ))}
      </Section>
      <Section titre={en ? 'NATIONAL RECORDS · BY NATIONALITY' : 'RECORDS NATIONAUX · SELON LA NATIONALITÉ'}>
        {tab.nationaux.length === 0 && <p className="text-xs text-muted-foreground px-1">—</p>}
        {tab.nationaux.map(n => (
          <Rangee key={n.pays} s={sigle('pays')} titre={nomZone(n.zone, n.pays)}
                  val={valeur(n)} nom={n.nom} pays={n.pays} moi={n.pays === monPays} />
        ))}
      </Section>
      <Section titre={en ? 'STADIUM RECORDS' : 'RECORDS DES STADES'}>
        {tab.stades.length === 0 && (
          <p className="text-xs text-muted-foreground px-1">
            {charger
              ? (en ? 'No stadium record yet: the first one to jump sets it.' : 'Aucun record de stade pour l\'instant : le premier qui saute le pose.')
              : (en ? 'No stadium record yet: the first one to run sets it.' : 'Aucun record de stade pour l\'instant : le premier qui court le pose.')}
          </p>
        )}
        {tab.stades.map(s => (
          <Rangee key={s.stade} s={sigle('stade')} titre={nomDuStade(s.stade)} val={valeur(s)} nom={s.nom} pays={s.pays} />
        ))}
      </Section>
    </div>
  );
}

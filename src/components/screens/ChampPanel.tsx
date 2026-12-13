import React, { useEffect, useState } from 'react';
import { monEdition, lancerChampionnatAccelere } from '@/game/championnats';
import { EST_TEST } from '@/game/canal';
import { getSavedName } from '@/game/leaderboard';
import { Championnat } from './Championnat';
import { DefiDemieSpectateur } from './DefiDemie';

/**
 * Le championnat, s'il y en a un.
 *
 * Rien n'est affiche a qui n'y participe pas : un championnat auquel on n'est
 * pas engage n'est pas une fonctionnalite, c'est du bruit sur l'accueil. On
 * cherche par le nom du joueur, comme partout ailleurs dans le jeu.
 *
 * UNE EXCEPTION, LE DEFI DE LA DEMI (27/09). Entre les deux demi-finales, qui
 * n'est pas engage a quelque chose a jouer : courir la demi-finale 1 contre ses
 * vrais chronos. Il ne voit que cette carte, et seulement a ce moment-la.
 */
export function ChampPanel() {
  const [editions, setEditions] = useState<string[]>([]);
  const [dehors, setDehors] = useState(false);
  const [tour, setTour] = useState(0);

  useEffect(() => {
    let vivant = true;
    const nom = getSavedName();
    if (!nom) { setDehors(true); return; }
    monEdition(nom).then(r => {
      if (!vivant) return;
      const ids = r?.editions?.length ? r.editions : r?.edition ? [r.edition] : [];
      if (ids.length) setEditions(ids);
      else if (r) setDehors(true);
    });
    return () => { vivant = false; };
  }, [tour]);

  // Deux championnats le meme weekend (duel des epreuves a egalite) : un panneau chacun.
  // (canal de test : on peut recommencer un championnat accelere sans attendre la fin de celui-ci)
  if (editions.length) return <>{editions.map(id => <Championnat key={id} edition={id} />)}
    {EST_TEST && <LancerAccelere encore relire={() => setTour(t => t + 1)} />}</>;
  if (dehors) return <>{EST_TEST && <LancerAccelere relire={() => setTour(t => t + 1)} />}<DefiDemieSpectateur /></>;
  return null;
}

/**
 * CANAL DE TEST SEULEMENT (05/12) : ouvrir soi-meme un Championnat de France
 * accelere (65 min) pour le repeter de bout en bout depuis le telephone, sans
 * la cle d'administration. Le serveur refuse hors du canal de test.
 */
function LancerAccelere({ relire, encore = false }: { relire: () => void; encore?: boolean }) {
  const [etat, setEtat] = useState<'' | 'envoi' | string>('');
  const [sur, setSur] = useState(false);
  const lancer = async () => {
    // Recommencer efface le championnat en cours : deux touches.
    if (encore && !sur) { setSur(true); setEtat('Le championnat accéléré en cours sera remplacé. Touche encore pour confirmer.'); return; }
    setSur(false);
    const nom = getSavedName();
    if (!nom) { setEtat('Choisis d abord ton nom dans le jeu.'); return; }
    setEtat('envoi');
    const r = await lancerChampionnatAccelere(nom);
    if ('error' in r) { setEtat('Refus : ' + r.error); return; }
    const h = new Date(r.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    setEtat('Ouvert ! Première série vers ' + h + '. La tienne t’attend : elle part une minute après ton entrée.');
    setTimeout(relire, 1500);
  };
  return (
    <div className="bg-card/70 border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-2 text-center">
      <span className="text-[10px] tracking-widest text-foreground/50">VERSION DE TEST</span>
      <button onClick={lancer} disabled={etat === 'envoi'}
        className="px-4 py-2 rounded-full border text-[11px] font-black tracking-widest active:scale-95 transition disabled:opacity-50"
        style={{ borderColor: 'rgba(248,205,74,0.7)', backgroundColor: 'rgba(248,205,74,0.18)', color: '#f8cd4a' }}>
        {etat === 'envoi' ? 'OUVERTURE…' : sur ? 'CONFIRMER' : encore ? 'RECOMMENCER LE CHAMPIONNAT' : 'LANCER UN CHAMPIONNAT ACCÉLÉRÉ (65 MIN)'}
      </button>
      <span className="text-[10px] text-foreground/60">
        {etat && etat !== 'envoi' ? etat : 'Championnat de France 60 m en salle : séries, demies, finale. Tes courses t’attendent, et tu vas jusqu’en finale même battu.'}
      </span>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, Ghost, Loader2, Swords, X, Zap } from 'lucide-react';
import { SprinterApp, buzz } from '@/game/engine';
import { DUEL_SAUT_ALTERNE } from '@/game/canal';
import { getSavedName } from '@/game/leaderboard';
import { nomPourLeDirect } from '@/game/identity';
import { defierUnAmi } from '@/game/challenge';
import { toast } from '@/hooks/use-toast';
import { useRetour } from '@/hooks/use-retour';
import { sonDefiance } from '@/game/ui-son';
import { defiFantome, fantomesRecus, lireTableau, nouvelleRequete, type DefiFantome, type FantomeRecu } from '@/game/sauts-classement';
import { surCourrier } from '@/game/boite';
import type { EpreuveSaut } from '@/game/sauts-partie';
import { Envoi, messageFantome } from './FantomeEnvoi';
import { PanneauIdentite } from './NameChip';

/**
 * ENVOYER LE FANTOME DU CONCOURS QU'ON VIENT DE FAIRE (15/12/2026).
 *
 * L'auteur : « On ne peut pas envoyer de fantomes aux adversaires. [...] Ca
 * casse avec Sprinter et Hurdler. » Dans Sprinter, la course qu'on vient de
 * courir part en defi depuis son ecran de fin (OneShotEndScreen) : « A qui ? »
 * — les duels ou le TOP 500 —, puis DEFIER, et les adversaires choisis la
 * recoivent. Jumper fait pareil avec son concours : le meilleur saut en
 * fantome, sur 1 saut ou sur les 3, et ceux qu'on vise le retrouvent dans
 * leurs defis recus (onglet DEFI), prevenus sur leur telephone.
 */

const MAX_CIBLES = 50; // le plafond du worker (fantome-sauts.js), celui de Sprinter
const cle = (n: string) => n.trim().toLowerCase();
const choix = (actif: boolean) => 'flex items-center justify-center gap-1 py-2 rounded-xl border-b-2 text-[11px] font-bold tracking-wider transition-colors ' +
  (actif ? 'bg-primary/20 text-primary border-primary' : 'bg-black/30 text-muted-foreground border-transparent hover:bg-white/10');

export function EnvoiFantomeConcours({ epreuve, essais, trace, traces, rival, titre, sous, bouton, choisirDAbord = false, auto = false }: {
  epreuve: EpreuveSaut;
  /** Les essais du concours, en centimetres (0 pour un nul). */
  essais: number[];
  /** Le meilleur saut, image par image (fantome-saut.js). */
  trace: number[][];
  /** Le saut de chaque essai, pour un duel chacun son tour. */
  traces?: (number[][] | null)[];
  /** Le rival d'un duel de l'arene : c'est a lui que le fantome part d'abord. */
  rival?: string;
  /** L'apres-duel (FinDuelFantome) : ses propres mots, la liste ouverte d'emblee,
      ou l'envoi qui part seul — une revanche gagnee, comme dans Sprinter. */
  titre?: string; sous?: string; bouton?: string; choisirDAbord?: boolean; auto?: boolean;
}) {
  const { N } = SprinterApp;
  const [format, fixer] = useState<1 | 3>(essais.length >= 3 ? 3 : 1);
  const [cibles, viser] = useState<string[]>(rival ? [rival] : []);
  const [choisir, ouvrirChoix] = useState(choisirDAbord);
  const [occupe, patienter] = useState(false);
  // Le motif du refus (sauts-classement.ts) : tout passait pour une coupure de reseau.
  const [erreur, alerte] = useState('');
  const [identite, identifier] = useState(false);
  const [defi, afficher] = useState<DefiFantome | null>(null);
  // Une requete par envoi : rejouee apres une coupure, elle rend le meme code.
  // Changer le format ou les adversaires en fait une autre.
  const requete = useRef('');
  useEffect(() => { requete.current = nouvelleRequete(); }, [format, cibles]);

  const parti = useRef(false);
  useEffect(() => {
    if (!auto || parti.current) return;
    parti.current = true;
    void creerRef.current?.();
  }, [auto]);
  const creerRef = useRef<(() => Promise<void>) | null>(null);

  const meilleur = Math.max(0, ...essais);
  if ((epreuve !== 'longueur' && epreuve !== 'triple') || !meilleur || trace.length < 2) return null;

  const creer = async () => {
    if (occupe) return;
    patienter(true); alerte('');
    try {
      if (await nomPourLeDirect() !== 'ok') { identifier(true); return; }
      const marques = format === 1 ? [meilleur] : [0, 1, 2].map(i => essais[i] || 0);
      const d = await defiFantome(epreuve, { operation: 'creer', requete: requete.current, essais: marques, trace, cibles,
        ...(format === 3 && traces?.length === 3 ? { traces } : {}) });
      afficher(d);
      // Comme dans Sprinter : sans adversaire choisi, la feuille de partage s'ouvre aussitot.
      if (!cibles.length) {
        const issue = await defierUnAmi(messageFantome(d));
        if (issue === 'copie') toast({ title: N.t('defi_ami_copie_titre'), description: N.t('defi_ami_copie_texte') });
      }
    } catch (e) {
      alerte(e instanceof Error && e.message.startsWith('saut_') ? e.message : 'challenge_net');
    } finally { patienter(false); }
  };

  creerRef.current = creer;

  const prevenus = defi?.prevenus ?? [];
  const rates = defi ? cibles.filter(n => !prevenus.some(p => cle(p) === cle(n))) : [];

  return <div className="rounded-xl border border-primary/30 bg-primary/10 p-2.5 flex flex-col gap-2 text-left">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 justify-center">
      <span className="flex items-center gap-1.5 shrink-0">
        <Ghost className="w-4 h-4 text-primary" />
        <h3 className="font-bold tracking-widest text-primary text-xs">{defi ? N.t('sf_pret') : titre ?? N.t('sf_envoyer')}</h3>
      </span>
      {!defi && <span className="text-[10px] text-muted-foreground">{sous ?? `· ${N.t('sf_concours_sous')}`}</span>}
    </div>
    {!defi ? <>
      <div className="grid grid-cols-2 gap-1.5">
        {([1, 3] as const).map(n => <button key={n} className={choix(format === n)} aria-pressed={format === n}
          disabled={n === 3 && essais.length < 3} onClick={() => fixer(n)}>
          {n === 1 && <Zap size={12}/>}{N.t(n === 1 ? 'sf_n_un' : 'sf_n_trois').toUpperCase()}
        </button>)}
      </div>
      <div className="flex gap-2">
        <button onClick={() => ouvrirChoix(true)} disabled={occupe}
          className="flex-1 min-w-0 flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-left text-sm hover:border-primary/50 transition-colors">
          <Swords className="w-4 h-4 shrink-0 text-primary" />
          <span className={`flex-1 min-w-0 truncate ${cibles.length ? 'text-foreground font-bold' : 'text-muted-foreground'}`}>
            {cibles.length ? cibles.join(', ') : N.t('sf_a_qui')}
          </span>
          {cibles.length > 1 && <span className="shrink-0 text-[10px] font-bold text-primary">{cibles.length}</span>}
          <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
        </button>
        <button onClick={creer} disabled={occupe}
          className="shrink-0 px-4 py-2 rounded-xl font-bold tracking-wide text-xs md:text-sm text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-2">
          {occupe && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {occupe ? N.t('challenge_making') : bouton ?? N.t('sf_defier')}
        </button>
      </div>
      {erreur && <p role="alert" className="text-center text-xs text-destructive">{N.t(erreur === 'saut_indisponible' ? 'challenge_net' : erreur)}</p>}
    </> : <>
      {prevenus.length > 0 && <p className="text-center text-[10px] md:text-xs text-cyan-300">{N.t('target_sent', { n: prevenus.join(', ') })}</p>}
      {rates.length > 0 && <p className="text-center text-[10px] md:text-xs text-amber-300/90 leading-snug">{N.t('defi_non_joints', { n: rates.join(', ') })}</p>}
      <Envoi defi={defi} />
    </>}
    {choisir && <ChoixSauteurs epreuve={epreuve} initial={cibles} onValider={viser} onClose={() => ouvrirChoix(false)} />}
    {identite && <PanneauIdentite onFermer={() => identifier(false)} />}
  </div>;
}

/**
 * « A QUI ? » : le choix des adversaires de Sprinter (ChoixAdversaires), sur
 * les classements de Jumper — l'arene des duels et le TOP 500 de l'epreuve.
 * Un nom tape qui n'est dans aucune liste se prend tel quel : il retrouvera le
 * fantome dans ses defis recus des qu'il ouvrira Jumper sous ce nom.
 */
function ChoixSauteurs({ epreuve, initial, onValider, onClose }: {
  epreuve: EpreuveSaut; initial: string[]; onValider: (noms: string[]) => void; onClose: () => void;
}) {
  useRetour(onClose);
  const { N } = SprinterApp;
  const [onglet, setOnglet] = useState<'arene' | 'top'>('arene');
  const [vue, setVue] = useState<EpreuveSaut>(epreuve);
  const [pris, setPris] = useState<Map<string, string>>(() => new Map(initial.map(n => [cle(n), n])));
  const [filtre, setFiltre] = useState('');
  const [lignes, setLignes] = useState<string[] | null>(null);
  const moi = cle(getSavedName() || '');

  useEffect(() => {
    const ctrl = new AbortController();
    setLignes(null);
    lireTableau(vue, onglet, ctrl.signal)
      .then(c => setLignes(c.lignes.map(l => l.name)))
      .catch(() => { if (!ctrl.signal.aborted) setLignes([]); });
    return () => ctrl.abort();
  }, [vue, onglet]);

  const visibles = useMemo(() => {
    const f = cle(filtre);
    const vus = new Set<string>();
    return (lignes || []).filter(n => {
      const k = cle(n);
      if (!k || k === moi || vus.has(k)) return false;
      vus.add(k);
      return !f || k.includes(f);
    });
  }, [lignes, filtre, moi]);

  const libre = filtre.trim();
  const nomLibre = libre && cle(libre) !== moi && !visibles.some(n => cle(n) === cle(libre))
    && !pris.has(cle(libre)) ? libre.slice(0, 20) : '';
  const plein = pris.size >= MAX_CIBLES;
  const basculer = (nom: string) => {
    const k = cle(nom);
    if (pris.has(k)) sonDefiance(false);
    else if (pris.size < MAX_CIBLES) { sonDefiance(true); buzz(14); }
    setPris(m => {
      const n = new Map(m);
      if (n.has(k)) n.delete(k);
      else if (n.size < MAX_CIBLES) n.set(k, nom);
      return n;
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex flex-col items-center pointer-events-auto
                    px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                    pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
      <div className="w-full max-w-lg mx-auto flex flex-col gap-3 h-full py-2">
        <div className="flex items-center gap-2">
          <Swords className="w-5 h-5 text-primary shrink-0" />
          <h2 className="flex-1 font-black font-display tracking-tight text-primary text-lg md:text-xl">{N.t('defi_choisir')}</h2>
          <button onClick={onClose} aria-label={N.t('close')}
            className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/10 text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-2" role="tablist">
          {(['arene', 'top'] as const).map(o => (
            <button key={o} role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)}
              className={`flex-1 py-2 rounded-xl text-xs font-bold tracking-widest border transition-colors
                ${onglet === o ? 'bg-primary text-background border-primary' : 'border-white/10 text-muted-foreground'}`}>
              {N.t(o === 'arene' ? 'defi_onglet_duels' : 'defi_onglet_top')}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(['longueur', 'triple'] as const).map(k => (
            <button key={k} onClick={() => setVue(k)} aria-pressed={vue === k}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold tracking-wider border transition-colors
                ${vue === k ? 'bg-primary/20 text-primary border-primary/60' : 'border-white/10 text-muted-foreground'}`}>
              {N.t('disc_' + k)}
            </button>
          ))}
        </div>
        <input value={filtre} onChange={e => setFiltre(e.target.value)} placeholder={N.t('defi_chercher')}
          className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50" />
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-1.5 pr-1">
          {lignes === null && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto my-6" />}
          {nomLibre && (
            <button data-son="propre" onClick={() => { basculer(nomLibre); setFiltre(''); }} disabled={plein}
              className="flex items-center gap-3 px-3 py-2 rounded-xl border border-dashed border-primary/40 text-left text-sm disabled:opacity-40">
              <Swords className="w-4 h-4 shrink-0 text-primary" />
              <span className="flex-1 min-w-0 truncate">{N.t('defi_ajouter_nom', { n: nomLibre })}</span>
            </button>
          )}
          {lignes !== null && visibles.length === 0 && !nomLibre && (
            <p className="text-center text-sm text-muted-foreground py-6">{N.t('defi_vide')}</p>
          )}
          {visibles.map((nom, i) => {
            const coche = pris.has(cle(nom));
            return (
              <button key={cle(nom)} data-son="propre" onClick={() => basculer(nom)} disabled={!coche && plein}
                role="checkbox" aria-checked={coche}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl border text-left transition-colors disabled:opacity-40
                  ${coche ? 'bg-primary/15 border-primary/40' : 'border-white/5 bg-black/20'}`}>
                <span className="w-7 shrink-0 text-xs font-bold text-muted-foreground">{i + 1}.</span>
                <span className="flex-1 min-w-0 truncate text-sm font-bold">{nom}</span>
                <span className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center
                  ${coche ? 'bg-primary border-primary text-background' : 'border-white/30'}`}>
                  {coche && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
        {plein && <p className="text-center text-[10px] text-amber-300/90">{N.t('defi_max', { n: MAX_CIBLES })}</p>}
        <button onClick={() => { onValider([...pris.values()]); onClose(); }}
          className="w-full py-3 rounded-xl font-black font-display tracking-widest text-sm text-background bg-primary hover:bg-primary/90">
          {N.t('defi_valider', { n: pris.size })}
        </button>
      </div>
    </div>,
    document.body,
  );
}

/**
 * LES DEFIS RECUS, en tete de l'onglet DEFI de Jumper : les fantomes que des
 * adversaires m'ont envoyes. RELEVER ouvre le CODE DU DEFI sur ce fantome.
 * Rien ne s'affiche tant qu'il n'y en a aucun. La liste se relit quand la
 * boite sonne (un fantome vient d'arriver) et a chaque retour sur l'onglet.
 */
export function DefisRecusSauts({ ouvrir }: { ouvrir: (code: string) => void }) {
  const { N } = SprinterApp;
  const [recus, setRecus] = useState<FantomeRecu[]>([]);
  useEffect(() => {
    let actif = true;
    const lire = () => { fantomesRecus().then(r => { if (actif) setRecus(r); }).catch(() => {}); };
    lire();
    const fin = surCourrier(q => { if (q === 'defi_saut') lire(); });
    return () => { actif = false; fin(); };
  }, []);
  if (!recus.length) return null;
  const metres = (cm: number) => (cm / 100).toFixed(2).replace('.', N.getLang() === 'fr' ? ',' : '.') + ' m';
  const aRelever = recus.filter(r => !r.fait).length;
  return <div className="bg-card/70 border border-primary/30 rounded-2xl p-3 flex flex-col gap-2">
    <div className="flex items-center gap-2">
      <Ghost className="w-4 h-4 text-primary shrink-0" />
      <h3 className="flex-1 font-bold tracking-widest text-primary text-xs md:text-sm">{N.t('sf_recus')}</h3>
      {aRelever > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-background text-[10px] font-black flex items-center justify-center">{aRelever}</span>}
    </div>
    <p className="text-[10px] md:text-xs text-muted-foreground -mt-1">{N.t('sf_recus_sous')}</p>
    <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto overscroll-contain pr-0.5">
      {recus.map(r => <div key={r.code} className={'flex items-center gap-2 rounded-xl px-2.5 py-2 border ' +
        (r.fait ? 'border-white/5 bg-black/20' : 'border-primary/30 bg-primary/10')}>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate">{r.nom}</p>
          <p className="text-[10px] text-muted-foreground truncate">
            {N.t('disc_' + r.epreuve)} · {N.t(r.format === 1 ? 'sf_n_un' : 'sf_n_trois')}{(r.fait || !DUEL_SAUT_ALTERNE) && <> · <span className="font-mono">{metres(r.cible)}</span></>}
          </p>
        </div>
        {r.fait
          ? <span className="shrink-0 text-[10px] font-bold tracking-wider text-muted-foreground flex items-center gap-1">
              <Check className="w-3 h-3" />{N.t('sf_releve')}{r.moi != null && <span className="font-mono"> · {r.moi ? metres(r.moi) : 'X'}</span>}
            </span>
          : <button onClick={() => ouvrir(r.code)}
              className="shrink-0 px-3 py-1.5 rounded-lg font-bold tracking-wide text-[11px] text-background bg-primary hover:bg-primary/90 flex items-center gap-1">
              <Swords className="w-3.5 h-3.5" />{N.t('sf_relever')}
            </button>}
      </div>)}
    </div>
  </div>;
}

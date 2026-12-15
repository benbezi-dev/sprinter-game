import React, { useState } from 'react';
import { Check, Copy, Ghost, RefreshCw, Zap } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { nomPourLeDirect } from '@/game/identity';
import { defiFantome, type DefiFantome } from '@/game/sauts-classement';
import { choisirEpreuveSaut, useEpreuveSaut } from '@/game/sauts-partie';
import { Longueur } from './Longueur';
import { PanneauIdentite } from './NameChip';
import { PagePleinEcran } from './Repliable';

const bouton = 'w-full py-3 rounded-xl font-black font-display tracking-widest bg-primary text-black disabled:opacity-40';
const petit = 'text-[11px] font-bold tracking-widest';
const choix = (actif: boolean) => 'flex items-center justify-center gap-1 py-3 rounded-xl border text-xs font-bold ' +
  (actif ? 'border-cyan-300/60 bg-cyan-300/10 text-cyan-300' : 'border-white/10 bg-black/40 text-white/70');
const metres = (cm: number) => cm ? (cm / 100).toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.') + ' m' : '–';
type Action = Parameters<typeof defiFantome>[1];

function Essais({ marques }: { marques: number[] }) {
  if (marques.length === 1) return null;
  const best = Math.max(...marques);
  return <div className="grid grid-cols-3 gap-1 font-mono text-xs">
    {marques.map((cm, i) => <span key={i} className={'rounded-md py-1.5 ' +
      (cm && cm === best ? 'bg-primary/15 text-primary font-bold' : 'bg-white/5 text-white/65')}>
      {cm ? metres(cm) : 'X'}
    </span>)}
  </div>;
}

export default function FantomeSaut({ onQuitter }: { onQuitter: () => void }) {
  const { N } = SprinterApp;
  const selection = useEpreuveSaut();
  const epreuve = selection === 'triple' ? 'triple' : 'longueur';
  const [format, fixer] = useState<1 | 3>(1);
  const [code, saisir] = useState('');
  const [defi, afficher] = useState<DefiFantome | null>(null);
  const [joue, jouer] = useState(false);
  const [copie, copier] = useState(false);
  const [identite, identifier] = useState(false);
  const [occupe, patienter] = useState(false);
  const [erreur, alerte] = useState('');
  const [attente, conserver] = useState<Action | null>(null);
  const [sansMarque, echec] = useState(false);

  async function ouvrir(action?: Action) {
    if (occupe) return;
    patienter(true); alerte('');
    try {
      if (!action || action.operation === 'lire') {
        if (await nomPourLeDirect() !== 'ok') { identifier(true); return; }
      }
      if (!action) { echec(false); jouer(true); return; }
      const d = await defiFantome(epreuve, action);
      choisirEpreuveSaut(d.epreuve);
      afficher(d); conserver(null);
    } catch (e) {
      alerte(e instanceof Error && ['sj_invalide', 'saut_identite', 'saut_actualiser'].includes(e.message)
        ? e.message : 'saut_indisponible');
    } finally { patienter(false); }
  }
  function terminer(essais: number[], trace: number[][]) {
    jouer(false);
    if (!defi && !Math.max(...essais)) { echec(true); return; }
    const action: Action = defi ? { operation: 'repondre', code: defi.code, essais }
      : { operation: 'creer', requete: crypto.randomUUID(), essais, trace };
    conserver(action);
    void ouvrir(action);
  }
  if (joue) return <Longueur etape={5} epreuve={defi?.epreuve ?? epreuve} carriere={false}
    fantome={{ format: defi?.format ?? format, trace: defi?.trace ?? null, rival: defi?.nom, cible: defi?.cible ?? 0, terminer }}
    onQuitter={onQuitter} onSuivant={onQuitter} onCarriere={onQuitter} onRejouer={onQuitter} />;

  const retour = () => {
    if (!defi && !attente && !sansMarque) return onQuitter();
    afficher(null); conserver(null); echec(false); alerte(''); copier(false);
  };
  const resultat = defi?.resultats.find(j => j.moi);
  const titre = (cm: number, cible: number) =>
    N.t(cm > cible ? 'saut_gagne_duel' : cm === cible ? 'saut_nul_duel' : 'saut_perdu_duel');

  return <PagePleinEcran ouverte titre={N.t('sf_titre')} couleur="text-cyan-300" icone={<Ghost size={18} />}
    onRetour={occupe ? onQuitter : retour}>
    {erreur && <p role="alert" className="text-center text-sm text-red-300">{N.t(erreur)}</p>}
    {attente ? (occupe ? <p className="text-center text-sm">{N.t('saut_envoi')}</p>
      : <button className={bouton} onClick={() => ouvrir(attente)}>{N.t('saut_reessayer')}</button>)
    : sansMarque ? <>
      <p className="text-sm text-white/80">{N.t('sf_manque')}</p>
      <button className={bouton} onClick={() => ouvrir()}>{N.t('saut_reessayer')}</button>
    </> : defi ? <>
      <div className="flex items-center justify-between gap-2">
        <strong className="text-primary font-display">{N.t('disc_' + defi.epreuve)}</strong>
        <span className={petit}>{N.t(defi.format === 1 ? 'sf_un' : 'sf_trois')}</span>
      </div>
      <div className="rounded-2xl bg-cyan-300/5 border border-cyan-300/25 p-4 text-center space-y-3">
        <h2 className="text-cyan-300 font-display text-xl">{resultat ? titre(resultat.cm, defi.cible)
          : N.t(defi.createur ? 'sf_pret' : 'sf_cible')}</h2>
        <div className="flex justify-between gap-2 font-bold">
          <span className="truncate">{defi.nom}</span><span className="font-mono shrink-0">{metres(defi.cible)}</span>
        </div>
        <Essais marques={defi.marques} />
        {resultat && <div className="flex justify-between text-primary font-bold">
          <span>{N.t('you')}</span><span className="font-mono">{metres(resultat.cm)}</span>
        </div>}
        {resultat && <Essais marques={resultat.essais} />}
      </div>
      {defi.createur ? <>
        <p className="text-center text-white/75 text-xs">{N.t('sf_partage')}</p>
        <strong className="block text-center text-3xl font-mono tracking-[0.2em] select-text">{defi.code}</strong>
        <button className={bouton + ' flex items-center justify-center gap-2'} onClick={async () => {
          try { await navigator.clipboard.writeText(defi.code); copier(true); }
          catch { window.prompt(N.t('challenge_copy_code'), defi.code); }
        }}>{copie ? <Check size={16}/> : <Copy size={16}/>}{N.t(copie ? 'code_copied' : 'challenge_copy_code')}</button>
        <button disabled={occupe} className={petit + ' py-2 text-cyan-300 flex items-center justify-center gap-2'}
          onClick={() => ouvrir({ operation: 'lire', code: defi.code })}>
          <RefreshCw size={14} className={occupe ? 'animate-spin' : ''}/>{N.t('sf_resultats')}
        </button>
        {defi.resultats.map(r => <div key={r.name} className="flex items-center gap-2 bg-white/5 rounded-lg text-xs p-2">
          <strong className="truncate flex-1">{r.name}</strong><span>{metres(r.cm)}</span>
          <span className="text-[10px] text-cyan-300">{titre(defi.cible, r.cm)}</span>
        </div>)}
      </> : !resultat && <>
        <p className="text-xs text-white/70 text-center">{N.t('sf_rejoue')}</p>
        <button className={bouton} onClick={() => jouer(true)}>{N.t('sf_affronter')}</button>
      </>}
      <button className={petit + ' py-3 text-white/70'} onClick={onQuitter}>{N.t('sj_terminer')}</button>
    </> : <>
      <p className="text-xs leading-relaxed text-white/75">{N.t('sf_intro')}</p>
      <div className="grid grid-cols-2 gap-2">
        {(['longueur', 'triple'] as const).map(e => <button key={e} className={choix(epreuve === e)}
          aria-pressed={epreuve === e} onClick={() => choisirEpreuveSaut(e)}>{N.t('disc_' + e)}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {([1, 3] as const).map(n => <button key={n} className={choix(format === n)} aria-pressed={format === n}
          onClick={() => fixer(n)}>{n === 1 && <Zap size={14}/>}{N.t(n === 1 ? 'sf_un' : 'sf_trois')}</button>)}
      </div>
      <p className="text-xs text-center text-white/75">{N.t(format === 1 ? 'sf_rapide' : 'sf_meilleur')}</p>
      <button disabled={occupe} className={bouton} onClick={() => ouvrir()}>{N.t('sf_creer')}</button>
      <div className="flex items-center text-[10px] uppercase gap-3 text-muted-foreground">
        <span className="flex-1 h-px bg-white/10"/>{N.t('live_or')}<span className="flex-1 h-px bg-white/10"/>
      </div>
      <form className="flex gap-2" onSubmit={ev => { ev.preventDefault(); if (code.length === 6) void ouvrir({ operation: 'lire', code }); }}>
        <input value={code} autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          onChange={ev => saisir(ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
          placeholder={N.t('challenge_enter')} aria-label={N.t('challenge_enter')}
          className="min-w-0 flex-1 text-center py-3 text-sm font-mono tracking-widest placeholder:font-sans placeholder:tracking-normal border border-white/15 bg-black/40 rounded-xl" />
        <button disabled={occupe || code.length !== 6} className="px-4 bg-cyan-300 rounded-xl font-bold text-xs text-black disabled:opacity-40">{N.t('sf_ouvrir')}</button>
      </form>
    </>}
    {identite && <PanneauIdentite onFermer={() => identifier(false)} />}
  </PagePleinEcran>;
}

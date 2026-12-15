import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Ghost, Loader2, MessageCircle, MessageSquare, RefreshCw, Share2, Swords, Zap } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { nomPourLeDirect } from '@/game/identity';
import { adressePublique } from '@/game/canal';
import { copierTexte, defierUnAmi, smsUrl, whatsappUrl } from '@/game/challenge';
import { toast } from '@/hooks/use-toast';
import { defiFantome, type DefiFantome } from '@/game/sauts-classement';
import { choisirEpreuveSaut, prendreCodeFantome, useEpreuveSaut } from '@/game/sauts-partie';
import { Longueur } from './Longueur';
import { PanneauIdentite } from './NameChip';
import { PagePleinEcran } from './Repliable';

/**
 * LE CODE DU DEFI DE JUMPER (15/12/2026).
 *
 * C'etait le « MODE FANTOME », une page a part. L'auteur : « par rapport au
 * fantome qu'on envoie, c'est pas le meme mode [que Sprinter] ». La page est
 * donc celle de Sprinter (ModePanels, ChallengePanel) : le code recu, CHARGER,
 * la carte du defi, RELEVER LE DEFI ; et l'envoi se fait comme a la fin d'un
 * one shot de Sprinter — un code, DEFIER UN AMI (la feuille de partage),
 * WhatsApp, SMS, copier le code ou le lien.
 *
 * Ce que Jumper garde, et qui compte (« tu peux envoyer soit un fantome pour
 * un saut ou 3 sauts. Ca, c'est important ») : le choix 1 saut / 3 sauts, la
 * marque a battre, les essais, et les resultats de ceux qui ont repondu.
 */

const grand = 'w-full py-3 md:py-5 rounded-xl font-black font-display text-lg md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none';
const titreSection = 'text-[10px] md:text-xs font-bold tracking-widest text-primary';
const petit = 'text-[11px] font-bold tracking-widest';
const choix = (actif: boolean) => 'flex items-center justify-center gap-1 py-2.5 rounded-xl border-b-2 text-xs font-bold tracking-wider transition-colors ' +
  (actif ? 'bg-primary/20 text-primary border-primary shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.2)]' : 'bg-card/80 text-muted-foreground border-transparent hover:bg-white/10');
const metres = (cm: number) => cm ? (cm / 100).toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.') + ' m' : '–';
type Action = Parameters<typeof defiFantome>[1];

function Essais({ marques }: { marques: number[] }) {
  if (marques.length === 1) return null;
  const best = Math.max(...marques);
  return <div className="grid grid-cols-3 gap-1 font-mono text-xs text-center">
    {marques.map((cm, i) => <span key={i} className={'rounded-md py-1.5 ' +
      (cm && cm === best ? 'bg-primary/15 text-primary font-bold' : 'bg-white/5 text-white/65')}>
      {cm ? metres(cm) : 'X'}
    </span>)}
  </div>;
}

/** Le lien qui ouvre Jumper sur ce fantome (sauts-partie, codeFantomeUrl). */
const lienDuFantome = (code: string) => `${adressePublique()}?fantome=${code}&src=share`;

/** L'envoi, comme a la fin d'un one shot de Sprinter (OneShotEndScreen). */
function Envoi({ defi }: { defi: DefiFantome }) {
  const { N } = SprinterApp;
  const [copie, setCopie] = useState<'code' | 'lien' | null>(null);
  const message = N.t('sf_message', {
    m: metres(defi.cible), e: N.t('disc_' + defi.epreuve).toLowerCase(),
    n: N.t(defi.format === 1 ? 'sf_n_un' : 'sf_n_trois'), url: lienDuFantome(defi.code),
  });
  const partager = async () => {
    const issue = await defierUnAmi(message);
    if (issue === 'copie') toast({ title: N.t('defi_ami_copie_titre'), description: N.t('defi_ami_copie_texte') });
    else if (issue === 'echec') toast({ title: N.t('defi_ami_echec_titre'), description: N.t('defi_ami_echec_texte', { c: defi.code }) });
  };
  const copier = async (quoi: 'code' | 'lien') => {
    const ok = await copierTexte(quoi === 'code' ? defi.code : lienDuFantome(defi.code));
    if (!ok) { window.prompt(N.t('challenge_copy_code'), defi.code); return; }
    setCopie(quoi); setTimeout(() => setCopie(null), 1800);
  };
  return <div className="flex flex-col items-center gap-2">
    <div className="font-mono font-black text-3xl md:text-4xl tracking-[0.35em] text-primary pl-[0.35em] select-text">{defi.code}</div>
    <span className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground mt-1">{N.t('share_send')}</span>
    <button onClick={partager}
      className="w-full max-w-xs px-4 py-3 rounded-xl font-black tracking-wide text-sm md:text-base text-background bg-primary hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-primary/20">
      <Share2 className="w-4 h-4" />{N.t('challenge_make')}
    </button>
    <div className="flex flex-wrap gap-2 justify-center">
      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer"
        className="px-4 py-2 rounded-xl font-bold tracking-wide text-[10px] md:text-xs text-background hover:opacity-90 transition-opacity flex items-center gap-2"
        style={{ backgroundColor: '#25D366' }}>
        <MessageCircle className="w-3.5 h-3.5" />{N.t('share_whatsapp')}
      </a>
      <a href={smsUrl(message)}
        className="px-4 py-2 rounded-xl font-bold tracking-wide text-[10px] md:text-xs text-background hover:opacity-90 transition-opacity flex items-center gap-2"
        style={{ backgroundColor: '#4FC3F7' }}>
        <MessageSquare className="w-3.5 h-3.5" />{N.t('share_sms')}
      </a>
    </div>
    <div className="flex flex-wrap gap-x-5 gap-y-1 justify-center pt-1">
      <button onClick={() => copier('code')}
        className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5">
        {copie === 'code' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
        {copie === 'code' ? N.t('code_copied') : N.t('challenge_copy_code')}
      </button>
      <button onClick={() => copier('lien')}
        className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5">
        {copie === 'lien' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
        {copie === 'lien' ? N.t('challenge_copied') : N.t('challenge_copy')}
      </button>
    </div>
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

  // Un lien ?fantome=CODE (ou un code passe par l'accueil) se charge tout seul,
  // comme ?defi=CODE dans le CODE DU DEFI de Sprinter.
  const pris = useRef(false);
  useEffect(() => {
    if (pris.current) return;
    pris.current = true;
    const recu = prendreCodeFantome();
    if (recu.length === 6) { saisir(recu); void ouvrir({ operation: 'lire', code: recu }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    afficher(null); conserver(null); echec(false); alerte('');
  };
  const resultat = defi?.resultats.find(j => j.moi);
  const titre = (cm: number, cible: number) =>
    N.t(cm > cible ? 'saut_gagne_duel' : cm === cible ? 'saut_nul_duel' : 'saut_perdu_duel');
  const valide = code.length === 6;

  return <PagePleinEcran ouverte titre={N.t('challenge_code')} couleur="text-primary" icone={<Swords size={18} />}
    sous={N.t('versus_desc')} onRetour={occupe ? onQuitter : retour}>
    {erreur && <p role="alert" className="text-center text-xs text-destructive">{N.t(erreur)}</p>}
    {attente ? (occupe
      ? <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground"><Loader2 className="w-3.5 h-3.5 animate-spin" />{N.t('saut_envoi')}</div>
      : <button className={grand} onClick={() => ouvrir(attente)}>{N.t('saut_reessayer')}</button>)
    : sansMarque ? <>
      <p className="text-sm text-white/80">{N.t('sf_manque')}</p>
      <button className={grand} onClick={() => ouvrir()}>{N.t('saut_reessayer')}</button>
    </> : defi ? <>
      {/* LA CARTE DU DEFI, celle de Sprinter : de qui, quelle epreuve, sur combien de sauts. */}
      <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2 justify-center">
          <Ghost className="w-4 h-4 text-primary" />
          <span className="font-bold text-sm text-primary tracking-wide truncate">
            {defi.createur ? N.t('sf_pret') : N.t('challenge_from', { n: defi.nom })}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 justify-center">
          <span className="text-[10px] md:text-xs font-mono bg-black/30 border border-white/10 rounded-md px-2 py-1">{N.t('disc_' + defi.epreuve)}</span>
          <span className="text-[10px] md:text-xs font-mono bg-black/30 border border-white/10 rounded-md px-2 py-1">{N.t(defi.format === 1 ? 'sf_un' : 'sf_trois')}</span>
        </div>
        <div className="flex justify-between gap-2 font-bold text-sm">
          <span className="truncate">{resultat ? titre(resultat.cm, defi.cible) : N.t('sf_cible')}</span>
          <span className="font-mono shrink-0">{defi.nom} · {metres(defi.cible)}</span>
        </div>
        <Essais marques={defi.marques} />
        {resultat && <div className="flex justify-between text-primary font-bold text-sm">
          <span>{N.t('you')}</span><span className="font-mono">{metres(resultat.cm)}</span>
        </div>}
        {resultat && <Essais marques={resultat.essais} />}
      </div>
      {defi.createur ? <>
        <p className="text-center text-muted-foreground text-[11px] leading-snug">{N.t('sf_partage')}</p>
        <Envoi defi={defi} />
        <button disabled={occupe} className={petit + ' py-2 text-primary flex items-center justify-center gap-2'}
          onClick={() => ouvrir({ operation: 'lire', code: defi.code })}>
          <RefreshCw size={14} className={occupe ? 'animate-spin' : ''}/>{N.t('sf_resultats')}
        </button>
        {defi.resultats.map(r => <div key={r.name} className="flex items-center gap-2 bg-white/5 rounded-lg text-xs p-2">
          <strong className="truncate flex-1">{r.name}</strong><span>{metres(r.cm)}</span>
          <span className="text-[10px] text-primary">{titre(defi.cible, r.cm)}</span>
        </div>)}
      </> : !resultat && <>
        <p className="text-center text-[11px] md:text-xs text-muted-foreground">{N.t('sf_rejoue')}</p>
        <button className={grand} onClick={() => jouer(true)}>{N.t('challenge_accept')}</button>
      </>}
      <button className={petit + ' py-3 text-white/70'} onClick={onQuitter}>{N.t('sj_terminer')}</button>
    </> : <>
      {/* RECEVOIR : le code, CHARGER, puis RELEVER LE DEFI — la page de Sprinter. */}
      <form className="flex gap-2" onSubmit={ev => { ev.preventDefault(); if (valide) void ouvrir({ operation: 'lire', code }); }}>
        <input value={code} autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={6}
          onChange={ev => saisir(ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
          placeholder={N.t('challenge_enter')} aria-label={N.t('challenge_enter')}
          className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono tracking-[0.3em] text-center text-foreground placeholder:text-muted-foreground placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-primary/50" />
        <button disabled={occupe || !valide}
          className="shrink-0 px-4 py-2 rounded-xl font-bold tracking-wide text-xs md:text-sm text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors">
          {N.t('challenge_load')}
        </button>
      </form>
      {occupe && <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />{N.t('challenge_loading')}
      </div>}
      <button className={grand} disabled>{N.t('challenge_accept')}</button>

      <div className="flex items-center text-[10px] uppercase gap-3 text-muted-foreground">
        <span className="flex-1 h-px bg-white/10"/>{N.t('live_or')}<span className="flex-1 h-px bg-white/10"/>
      </div>

      {/* ENVOYER : son fantome, sur 1 saut ou sur 3. */}
      <div className="bg-card/70 border border-white/10 rounded-2xl p-3 md:p-4 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className={titreSection}>{N.t('sf_envoyer')}</h3>
          <p className="text-[11px] leading-snug text-muted-foreground">{N.t('sf_envoyer_sous')}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['longueur', 'triple'] as const).map(e => <button key={e} className={choix(epreuve === e)}
            aria-pressed={epreuve === e} onClick={() => choisirEpreuveSaut(e)}>{N.t('disc_' + e)}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([1, 3] as const).map(n => <button key={n} className={choix(format === n)} aria-pressed={format === n}
            onClick={() => fixer(n)}>{n === 1 && <Zap size={14}/>}{N.t(n === 1 ? 'sf_un' : 'sf_trois')}</button>)}
        </div>
        <p className="text-[11px] text-center text-muted-foreground">{N.t(format === 1 ? 'sf_rapide' : 'sf_meilleur')}</p>
        <button disabled={occupe} onClick={() => ouvrir()}
          className="w-full py-3 rounded-xl font-black font-display text-base md:text-lg tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 disabled:opacity-40">
          {N.t('sf_creer')}
        </button>
      </div>
    </>}
    {identite && <PanneauIdentite onFermer={() => identifier(false)} />}
  </PagePleinEcran>;
}

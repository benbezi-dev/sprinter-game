import React, { useEffect, useState } from 'react';
import { JUMPER_CORRECTIFS } from '@/game/canal';
import { Check, Copy, ListOrdered, Loader2, Radio, Trophy, UserRound } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { nomPourLeDirect } from '@/game/identity';
import { nomDeManche } from '@/game/tournoi-direct';
import { getSavedName } from '@/game/leaderboard';
import { TOURNOI_MIN } from '@/game/live';
import { choisirEpreuveSaut, prendreCodeDirect, useEpreuveSaut } from '@/game/sauts-partie';
import { inviterEnDirect } from '@/game/invitations-directes';
import { noterDefi } from '@/game/journal-defis';
import type { TableauSaut } from '@/game/sauts-classement';
import { useConcoursDirect, type Discipline, type Feuille, type Inscription, type Sauteur } from '@/game/concours-direct';
import { PagePleinEcran } from './Repliable';
import { OptionTournoi } from './OptionTournoi';
import { PanneauIdentite } from './NameChip';
import { Longueur } from './Longueur';
import { TableauSauts } from './MenuSauts';

const bouton = 'w-full py-3 rounded-xl font-black font-display tracking-widest text-background bg-primary disabled:opacity-40';
const petit = 'text-[10px] font-bold tracking-widest uppercase';
const meilleur = (j: Sauteur) => Math.max(0, ...j.marques);
const format = (cm: number) => cm ? (cm / 100).toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.') : '–';
const disciplines: Discipline[] = ['longueur', 'triple'];

function Configuration({ entrer }: { entrer: (i: Inscription) => void }) {
  const { N } = SprinterApp;
  const choix = useEpreuveSaut();
  const epreuve = choix === 'triple' ? 'triple' : 'longueur';
  const [places, fixer] = useState(2);
  const [tournoi, changer] = useState(false);
  const [code, saisir] = useState('');
  const [occupe, patienter] = useState(false);
  const [identite, identifier] = useState(false);
  const possible = places >= TOURNOI_MIN;
  const elimination = possible && tournoi;
  async function ouvrir(invite: boolean) {
    if (occupe || (invite && code.length !== 6)) return;
    patienter(true);
    try {
      if (await nomPourLeDirect() !== 'ok') { identifier(true); return; }
      entrer(invite ? { code } : { epreuve, places, tournoi: elimination });
    } finally { patienter(false); }
  }
  return <>
    <p className="text-xs leading-relaxed text-white/70">{N.t(JUMPER_CORRECTIFS ? 'sj_desc_mini' : 'sj_desc')}</p>
    <div className="grid grid-cols-2 gap-2">
      {disciplines.map(e => <button key={e} onClick={() => choisirEpreuveSaut(e)} aria-pressed={e === epreuve}
        className={'rounded-xl border-b-2 py-3 text-xs tracking-wide font-bold ' + (e === epreuve
          ? 'border-primary text-primary bg-primary/10' : 'border-transparent bg-black/40 text-muted-foreground')}>
        {N.t('disc_' + e)}
      </button>)}
    </div>
    <fieldset>
      <legend className={petit + ' mb-2 text-muted-foreground'}>{N.t('sj_joueurs')}</legend>
      <div className="grid grid-cols-8 gap-1">
        {Array.from({ length: 15 }, (_, i) => i + 2).map(n =>
          <button key={n} onClick={() => fixer(n)} aria-pressed={n === places}
            className={'py-2 rounded-lg text-xs font-mono font-bold border ' +
              (n === places ? 'border-primary/60 text-primary bg-primary/15' : 'border-transparent bg-black/40 text-white/75') +
              (n === 16 ? ' col-span-2' : '')}>{n}</button>)}
      </div>
    </fieldset>
    <OptionTournoi tournoi={tournoi} tournoiPossible={possible} changer={changer}
      aide={JUMPER_CORRECTIFS ? N.t('sj_tournoi', { n: String(Math.min(8, Math.ceil(places / 2))) }) : N.t(places === 16 ? 'sj_16' : 'tournoi_option')} minimum={N.t('sj_min')} />
    <p className="text-center text-[11px] text-white/70">{N.t(elimination ? 'sj_par_manche' : 'sj_regle')}</p>
    <button className="flex items-center gap-2 p-3 rounded-xl bg-black/30 border border-white/10 text-sm" onClick={() => identifier(true)}>
      <UserRound size={15} className="text-muted-foreground" /> {getSavedName() || N.t('your_name')}
    </button>
    <button disabled={occupe} onClick={() => ouvrir(false)} className={bouton}>{N.t('sj_ouvrir')}</button>
    <div className="flex items-center text-[10px] uppercase gap-3 text-muted-foreground">
      <span className="flex-1 h-px bg-white/10" />{N.t('live_or')}<span className="flex-1 h-px bg-white/10" />
    </div>
    <form className="flex gap-2" onSubmit={ev => { ev.preventDefault(); void ouvrir(true); }}>
      <input value={code} autoCapitalize="characters" autoCorrect="off" spellCheck={false}
        onChange={ev => saisir(ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
        placeholder={N.t('challenge_enter')} aria-label={N.t('challenge_enter')}
        className="min-w-0 flex-1 text-center py-3 text-sm font-mono tracking-widest placeholder:font-sans placeholder:tracking-normal border border-white/15 bg-black/40 rounded-xl" />
      <button disabled={occupe || code.length !== 6} className="px-4 bg-primary rounded-xl font-bold text-xs text-black disabled:opacity-40">{N.t('live_join')}</button>
    </form>
    {identite && <PanneauIdentite onFermer={() => identifier(false)} />}
  </>;
}

function Code({ code }: { code: string }) {
  const { N } = SprinterApp;
  const [copie, copier] = useState(false);
  return <div className="flex flex-col items-center gap-2 text-center p-4 bg-primary/5 border border-primary/30 rounded-2xl">
    <strong className="font-mono tracking-[0.2em] text-3xl text-primary select-text">{code}</strong>
    <button className={petit + ' flex items-center gap-2 p-2 text-primary'} onClick={async () => {
      try { await navigator.clipboard.writeText(code); copier(true); }
      catch { window.prompt(N.t('challenge_copy_code'), code); }
    }}>{copie ? <Check size={14} /> : <Copy size={14} />}{N.t(copie ? 'code_copied' : 'challenge_copy_code')}</button>
    <p className="text-xs text-white/70">{N.t('sj_salon')}</p>
  </div>;
}

function Tableau({ s, moi }: { s: Feuille; moi: Sauteur }) {
  const { N } = SprinterApp;
  const salon = s.phase === 'salon';
  const bilan = s.phase === 'jeu' && s.essai === 1 && s.precedente.length > 0 &&
    !s.joueurs.some(j => !j.place && j.marques.length);
  const classement = new Map(s.precedente.map((x, i) => [x.id, { rang: i + 1, cm: x.cm }]));
  const lignes = salon ? s.joueurs : [...s.joueurs].sort((a, b) =>
    (a.place ?? 0) - (b.place ?? 0) || (bilan
      ? (classement.get(a.id)?.rang ?? 0) - (classement.get(b.id)?.rang ?? 0)
      : meilleur(b) - meilleur(a)));
  const nombre = s.phase === 'jeu' ? s.joueurs.filter(j => !j.place).length : s.joueurs.length;
  const compact = lignes.length > 12;
  return <div className={compact ? 'space-y-0.5' : 'space-y-1'}>
    <div className={petit + ' flex justify-between text-white/55 px-1 pb-1'}>
      <span>{N.t('sj_joueurs')} · {nombre}{s.phase !== 'fin' && '/' + s.places}</span>
      {!salon && <span>{N.t(bilan ? 'sj_avant' : 'sj_essais')}{!bilan && ' · m'}</span>}
    </div>
    {lignes.map(j => <div key={j.id} className={'flex items-center gap-2 rounded-lg px-2 text-xs ' +
      (compact ? 'py-1.5 ' : 'py-2 ') +
      (j.id === moi.id ? 'bg-primary/15 text-primary' : j.sorti ? 'bg-white/5 text-white/50' : 'bg-white/5')}>
      <span className="w-5 text-white/60 tabular-nums">{j.place ? j.place + '.' : bilan ? classement.get(j.id)?.rang + '.' : '·'}</span>
      <strong className="flex-1 truncate">{j.nom}</strong>
      {j.forfait ? <span>{N.t('tournoi_forfait')}</span> : j.absent && !j.place ? <span>{N.t('sj_reprise')}</span>
        : salon ? <span className={petit + (j.pret ? ' text-primary' : ' text-muted-foreground')}>{N.t(j.pret ? 'live_ready' : 'live_notready')}</span>
        : bilan ? <>
          <span className={petit + (j.sorti ? ' text-white/50' : ' text-primary')}>
            {N.t(j.sorti ? 'tournoi_out' : 'tournoi_qualifie')}
          </span>
          <strong className="w-14 text-right tabular-nums">{format(classement.get(j.id)?.cm ?? meilleur(j))} m</strong>
        </>
        : <>
          {j.sorti && <span className="text-[9px]">{N.t('tournoi_out')}</span>}
          {[0, 1, 2].map(i => <span key={i} className={'w-9 text-right text-[11px] font-mono ' +
            (j.marques[i] && j.marques[i] === meilleur(j) ? 'font-bold text-primary' : 'text-white/60')}>
            {j.marques[i] === 0 ? 'X' : format(j.marques[i])}
          </span>)}
          {!!j.tirs.length && <span className="font-mono text-amber-300">+{format(j.tirs[j.tirs.length - 1])}</span>}
        </>}
    </div>)}
  </div>;
}

export default function ConcoursDirect({ onQuitter }: { onQuitter: () => void }) {
  const { N } = SprinterApp;
  // Une invitation acceptee (InvitationDirecte.tsx) ouvre la page sur sa salle.
  const [entree, entrer] = useState<Inscription | null>(() => {
    const code = prendreCodeDirect();
    return code ? { code } : null;
  });
  /** Le classement ouvert par-dessus le salon, pour y choisir qui convier. */
  const [classement, ouvrirClassement] = useState<TableauSaut | null>(null);
  const [convies, convier] = useState<string[]>([]);
  const [injoignable, signaler] = useState<string | null>(null);
  const { etat, erreur, reprise, envoyer } = useConcoursDirect(entree);
  const [, horloge] = useState(0);
  const s = etat?.salle;
  const moi = s?.joueurs.find(j => j.id === etat?.moi);
  const secondes = s && etat ? Math.ceil((s.depart - Date.now() - etat.decalage) / 1000) : 0;
  useEffect(() => {
    if (s?.phase !== 'jeu' || secondes <= 0) return;
    const id = setTimeout(() => horloge(n => n + 1), 200);
    return () => clearTimeout(id);
  });
  useEffect(() => { if (s) choisirEpreuveSaut(s.epreuve); }, [s?.epreuve]);
  const retour = () => entree ? entrer(null) : onQuitter();
  const page = (contenu: React.ReactNode, tenir = false) => <PagePleinEcran ouverte tenir={tenir} titre={N.t('sj_titre')}
    couleur="text-primary" icone={<Radio size={17} />} onRetour={retour}>{contenu}</PagePleinEcran>;
  if (!entree) return page(<Configuration entrer={entrer} />);
  if (erreur) return page(<p role="alert" className="text-sm text-center text-red-300">{N.t(erreur)}</p>);
  if (!s || !moi) return page(<p className="flex gap-2 items-center justify-center text-sm"><Loader2 size={16} className="animate-spin" />{N.t('sj_connexion')}</p>);

  const salon = s.phase === 'salon', fin = s.phase === 'fin';
  const actifs = s.joueurs.filter(j => !j.place);
  const joue = !moi.place && (!s.barrage.length || s.barrage.includes(moi.id));
  // Le mini-championnat a deux manches : les qualifications, puis la finale, ou
  // `qualifies` vaut 1 (concours-sauts.js). Un serveur d'avant cette regle
  // elimine encore un sauteur par manche : on garde alors l'ancien nom.
  const manche = !s.tournoi ? N.t('sj_direct')
    : s.manche >= 2 && s.qualifies === 1 ? N.t('tournoi_finale')
    : s.manche <= 1 && s.qualifies === Math.min(8, Math.ceil(s.joueurs.length / 2)) ? N.t('sj_qualifs')
    : nomDeManche(N, s.manche, s.manche + s.qualifies - 1, actifs.length);
  const titre = s.essai > 3 ? N.t('sj_barrage') : manche;
  if (s.phase === 'jeu' && joue && secondes <= 0 && moi.valide !== s.essai) {
    const autres = actifs.filter(j => j.id !== moi.id).sort((a, b) => meilleur(b) - meilleur(a));
    const tableau = <div className="rounded-lg bg-black/80 border border-primary/25 p-2 text-xs">
      <p className={petit + ' text-primary'}>{reprise ? N.t('sj_reprise') : '● ' + N.t('sj_direct')}</p>
      {autres.slice(0, 3).map(j => <div key={j.id} className="mt-1 flex justify-between gap-2">
        <span className="truncate max-w-[25vw]">{j.nom}</span>
        <span className="font-mono">{format(meilleur(j))} m</span>
      </div>)}
    </div>;
    return <Longueur key={s.manche + '-' + s.essai} etape={5} epreuve={s.epreuve} carriere={false}
      direct={{ numero: s.essai, titre, marques: moi.marques, tableau, cible: Math.max(0, ...autres.map(meilleur)),
        noter: cm => envoyer({ t: 'essai', manche: s.manche, essai: s.essai, cm }) }}
      onQuitter={onQuitter} onSuivant={onQuitter} onCarriere={onQuitter} onRejouer={onQuitter} />;
  }
  const qualifie = !moi.place && s.manche > 1 && s.essai === 1 && secondes > 0;
  const tousPrets = s.joueurs.every(j => j.pret && !j.absent);
  const gagnants = s.joueurs.filter(j => j.place === 1 && !j.forfait);
  return page(<>
    <header className="flex justify-between items-center gap-2">
      <strong className="font-display text-lg text-primary">{N.t('disc_' + s.epreuve)}</strong>
      {s.tournoi && <span className={petit}>{N.t('tournoi_titre')}</span>}
    </header>
    {salon ? <>
      <Code code={s.code} />
      <p className="text-xs text-center text-white/75">{!s.tournoi ? N.t('sj_regle') : JUMPER_CORRECTIFS ? N.t('sj_tournoi', { n: String(Math.min(8, Math.ceil(s.places / 2))) }) : N.t(s.places === 16 ? 'sj_16' : 'tournoi_option')}</p>
      {/* Choisir ses adversaires dans le classement, comme dans le salon de
          Sprinter (LivePanel) : le code suppose qu'on a deja la personne
          quelque part ; ceci s'adresse a ceux qu'on ne connait que par leur
          pseudonyme. L'invitation arrive chez eux dans la seconde. */}
      {s.joueurs.length < s.places && <div className="flex flex-col items-center gap-1">
        <button onClick={() => ouvrirClassement('arene')}
          className="px-4 py-2 rounded-xl font-bold tracking-wide text-[10px] md:text-xs text-emerald-300 bg-emerald-400/10
                     border border-emerald-400/30 hover:bg-emerald-400/20 transition-colors flex items-center gap-2">
          <ListOrdered className="w-3.5 h-3.5" />{N.t('live_choisir')}
        </button>
        <p role="status" className="text-[9px] md:text-[10px] text-muted-foreground text-center leading-snug">
          {injoignable ? N.t('live_injoignable', { n: injoignable })
            : convies.length ? N.t('live_convies', { n: String(convies.length) }) : N.t('live_choisir_sub')}
        </p>
      </div>}
    </> : <div className="rounded-xl bg-primary/10 p-3 text-center space-y-1">
      <p className={petit + ' text-primary'}>{fin ? N.t('sj_final') : qualifie ? N.t('tournoi_qualifie') + ' · ' + titre : titre}</p>
      {fin ? <div className="flex items-center justify-center gap-2 font-bold text-lg">
        <Trophy size={20} className="text-primary" /> {gagnants.map(j => j.nom).join(' · ') || '–'}
      </div> : <>
        <strong className="block text-lg">{moi.place ? N.t('sj_spectateur') : !joue ? N.t('tournoi_qualifie')
          : secondes > 0 ? N.t('sj_depart', { s: secondes }) : N.t('sj_restant')}</strong>
        <p className="text-xs text-white/75">{s.essai > 3 ? N.t('sj_egalite') : N.t('saut_tour', { n: s.essai, t: 3 })}
          {s.tournoi && s.manche === 1 && ' · ' + N.t('sj_top', { n: s.qualifies })}</p>
      </>}
    </div>}
    {reprise && <p role="status" className="text-amber-300 text-center">{N.t('sj_reprise')}</p>}
    <Tableau s={s} moi={moi} />
    <div className="sticky bottom-0 py-2 bg-[#05070d] space-y-2">
      {salon && <button className={bouton} disabled={reprise} onClick={() => envoyer({ t: 'pret', pret: !moi.pret })}>
        {N.t(moi.pret ? 'live_unready' : 'live_go')}
      </button>}
      {salon && s.joueurs[0] === moi && s.joueurs.length >= 2 && s.joueurs.length < s.places && tousPrets &&
        <button className={bouton} disabled={reprise} onClick={() => envoyer({ t: 'partir' })}>
          {N.t('live_partir_a', { n: s.joueurs.length })}
        </button>}
      <button onClick={onQuitter} className={fin ? bouton : petit + ' block mx-auto p-2 text-white/70'}>
        {N.t(fin ? 'sj_terminer' : 'sj_fermer')}
      </button>
    </div>
    {/* Par-dessus le salon, qui reste ouvert derriere : choisir un adversaire
        ne fait perdre ni le code ni les sauteurs deja arrives. */}
    {salon && classement && <TableauSauts tableau={classement} ouvrir={ouvrirClassement}
      epreuve={s.epreuve} convies={convies}
      surInviter={async nom => {
        const r = await inviterEnDirect([nom], s.code, 'saut-' + s.epreuve);
        if (r.invites.length) {
          convier(c => [...c, nom]);
          signaler(null);
          // Au journal, comme Sprinter : seulement ceux qui ont ete joints.
          noterDefi({
            cle: `direct:${s.code}:${nom.trim().toLowerCase()}`,
            genre: 'direct', sens: 'lance', etat: 'attente', nom, salle: s.code, epreuves: ['saut-' + s.epreuve],
          });
          return true;
        }
        // Injoignable n'est pas une panne : beaucoup figurent au classement
        // sans avoir reserve leur nom. On le dit plutot que de feindre un envoi.
        signaler(nom);
        return false;
      }} />}
  </>, fin);
}

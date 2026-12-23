import React, { useEffect, useState } from 'react';
import { Confrontation } from './Confrontation';
import { Fantomes } from './Fantomes';
import { DefierEquipes } from './DefierEquipes';
import { surCourrier } from '@/game/boite';
import { ChoixCoureurs } from './ChoixCoureurs';
import { entrerSurLaPiste } from '@/game/piste';
import { recordSolo } from '@/game/salle-relais-solo';
import { EST_TEST, TUTOS_ECHELLE, relais2D, poserRelais2D } from '@/game/canal';
import { ouvrirTutoEchelle } from '@/game/tuto-ouvert';
import { Users, Loader2, Check, X, ArrowUpDown, Trophy, LogOut, Swords, User, GraduationCap } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { getSavedName } from '@/game/leaderboard';
import { Repliable } from './Repliable';
import {
  mesEquipes, creerEquipe, repondre, ordonner, classementRelais, mesDefis, ouvrirSalon,
  titulaires, ceQuiManque,
  type EquipeRelais, type LigneRelais, type DefiRelais,
} from '@/game/relais';

/**
 * Le vestiaire du relais.
 *
 * Une equipe EST sa composition : quatre noms, quel que soit l'ordre, forment
 * toujours la meme equipe. Deux consequences visibles ici — on ne peut pas
 * changer un coequipier sans changer d'equipe, et le nom se choisit une fois.
 *
 * Les invitations passent avant tout le reste a l'ecran. Quelqu'un qui ouvre le
 * jeu et decouvre qu'on l'a inscrit dans une equipe doit pouvoir dire oui ou
 * non tout de suite, pas le chercher sous trois panneaux.
 */

/**
 * DEUX EQUIPES PAR JOUEUR, PAS TROIS.
 *
 * Une equipe EST sa composition : on ne remplace pas un coequipier, on monte
 * une autre equipe. Sans limite, le vestiaire se remplit donc tout seul —
 * chaque essai de composition laisse derriere lui une equipe qui ne courra
 * jamais, et les trois autres joueurs gardent une invitation en attente pour
 * une equipe que personne ne mene.
 *
 * Deux, parce que c'est le nombre qui laisse mener quelque chose tout en
 * essayant autre chose. Au-dela, le jeu ne refuse pas en silence : il demande
 * laquelle on quitte, et c'est le seul moment ou l'on quitte une equipe.
 *
 * LA REGLE EST TENUE ICI, PAS PAR LE SERVEUR. Le serveur accepterait une
 * troisieme equipe ; rien ne l'en empeche aujourd'hui. C'est un garde-fou de
 * confort, pas de securite, et il faudra le poser aussi dans `worker/src/
 * relais.js` le jour ou le relais sortira du canal de test.
 */
const MAX_EQUIPES = 2;

const chrono = (ms: number) => (ms / 1000).toFixed(2) + ' s';

function Membre({ m, position, surMoi, onMonter }: {
  m: { nom: string; cle: string; relais: number | null; etat: string };
  position: number;
  surMoi: boolean;
  onMonter?: () => void;
}) {
  const { N } = SprinterApp;
  const attend = m.etat === 'invited';
  const dehors = m.etat === 'out';
  return (
    <div className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border
      ${dehors ? 'border-destructive/30 bg-destructive/5'
        : attend ? 'border-white/10 bg-black/20 border-dashed'
        : surMoi ? 'border-emerald-400/40 bg-emerald-400/[0.08]'
        : 'border-white/10 bg-black/25'}`}>
      <span className="font-mono text-[11px] w-4 shrink-0 text-muted-foreground tabular-nums">
        {m.relais ?? position}
      </span>
      <span className={`flex-1 text-xs font-bold tracking-wide truncate
        ${dehors ? 'text-destructive/70 line-through' : 'text-foreground'}`}>
        {m.nom}
      </span>
      <span className="text-[9px] tracking-widest shrink-0
                       text-muted-foreground">
        {N.t(attend ? 'relais_attend' : dehors ? 'relais_refuse' : 'relais_ok')}
      </span>
      {onMonter && (
        <button onClick={onMonter} aria-label="monter d'un rang"
                className="shrink-0 text-muted-foreground hover:text-emerald-300">
          <ArrowUpDown className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

function Equipe({ e, onChange, onCourir, onQuitter }: {
  e: EquipeRelais; onChange: () => void; onCourir: (id: string) => void;
  onQuitter: (id: string) => Promise<void>;
}) {
  const { N } = SprinterApp;
  const moi = (getSavedName() || '').trim().toLowerCase();
  const [ordre, setOrdre] = useState<string[]>(() => titulaires(e).map(m => m.cle));
  const [occupe, setOccupe] = useState(false);
  /** Quitter se demande deux fois : le premier clic pose la question. */
  const [surLeDepart, setSurLeDepart] = useState(false);
  const manque = ceQuiManque(e);

  const monter = (i: number) => {
    if (i === 0) return;
    const o = [...ordre];
    [o[i - 1], o[i]] = [o[i], o[i - 1]];
    setOrdre(o);
  };

  const enregistrer = async () => {
    setOccupe(true);
    await ordonner(e.id, ordre);
    setOccupe(false);
    onChange();
  };

  // Une equipe complete porte deja un ordre — celui des acceptations. On le
  // montre donc toujours, et on le laisse changer : c'est la seule decision
  // tactique du relais, qui part et qui finit.
  const prete = manque === null;
  const parCle = new Map(e.membres.map(m => [m.cle, m]));
  const lignes = prete ? ordre.map(c => parCle.get(c)!).filter(Boolean) : e.membres;

  return (
    <div className="flex flex-col gap-2 p-3 rounded-2xl border border-white/10 bg-black/20">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold tracking-wide text-sm truncate text-foreground">{e.nom}</span>
        <span className="font-mono text-[10px] text-muted-foreground shrink-0">{e.id}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {lignes.map((m, i) => (
          <Membre key={m.cle} m={m} position={i + 1}
                  surMoi={m.cle === moi}
                  onMonter={prete ? () => monter(i) : undefined} />
        ))}
      </div>

      {/* On dit ce qui manque plutot que de griser un bouton sans rien
          expliquer : « pas encore prete » n'aide personne a agir. */}
      {prete ? (
        <>
        <button onClick={() => onCourir(e.id)}
          className="w-full py-3 rounded-xl font-black font-display tracking-widest text-sm
                     text-background bg-emerald-400 hover:bg-emerald-400/90">
          {N.t('relais_courir')}
        </button>
        <button onClick={enregistrer} disabled={occupe}
          className="w-full py-2 rounded-xl font-bold tracking-widest text-xs text-background
                     bg-emerald-400 hover:bg-emerald-400/90 disabled:opacity-40
                     flex items-center justify-center gap-2">
          {occupe && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {N.t('relais_fixer_ordre')}
        </button>
        </>
      ) : (
        <p className="text-[10px] text-center text-muted-foreground leading-snug">
          {N.t(manque === 'attente' ? 'relais_manque_reponses' : 'relais_manque_refus')}
        </p>
      )}

      {/* QUITTER, en bas et en petit. C'est la seule sortie d'une equipe, et
          la seule facon de faire de la place pour en monter une autre — mais
          ce n'est pas ce qu'on vient faire ici, et ca ne doit pas se cliquer
          par erreur a cote de « ENTRER SUR LA PISTE ». D'ou les deux temps. */}
      {surLeDepart ? (
        <div className="flex items-center gap-2 pt-1 border-t border-white/8">
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-[10px] text-destructive font-bold tracking-wide">
              {N.t('relais_quitter_sur')}
            </span>
            <span className="text-[9px] text-muted-foreground leading-snug">
              {N.t('relais_quitter_sub')}
            </span>
          </span>
          <button onClick={() => setSurLeDepart(false)}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-widest
                             text-muted-foreground bg-white/5 hover:text-foreground">
            {N.t('mod_annuler')}
          </button>
          <button onClick={async () => { setOccupe(true); await onQuitter(e.id); }}
                  disabled={occupe}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-widest
                             text-background bg-destructive hover:bg-destructive/90
                             disabled:opacity-40 flex items-center gap-1.5">
            {occupe && <Loader2 className="w-3 h-3 animate-spin" />}
            {N.t('relais_quitter')}
          </button>
        </div>
      ) : (
        <button onClick={() => setSurLeDepart(true)}
                className="self-center flex items-center gap-1.5 text-[9px] tracking-widest
                           text-muted-foreground/70 hover:text-destructive transition-colors">
          <LogOut className="w-3 h-3" />
          {N.t('relais_quitter')}
        </button>
      )}
    </div>
  );
}

/**
 * COURIR SEUL, sans attendre personne.
 *
 * Le relais en equipe demande quatre joueurs sur la piste au meme moment, et
 * c'est le plus souvent ce qui manque. Ici le joueur choisit sa place — partir
 * des blocs, prendre et donner le temoin, ou finir — et le jeu court les trois
 * autres portions (voir salle-relais-solo.ts). Memes regles, memes zones,
 * memes eliminations ; seul le classement des equipes n'en sait rien.
 *
 * La place choisie est retenue d'une fois sur l'autre : on revient souvent
 * travailler le meme passage.
 */
const CLE_RANG_SOLO = 'sprinter.relais.solo.rang';

function lireRangSolo(): number {
  try {
    const v = Number(localStorage.getItem(CLE_RANG_SOLO));
    return v >= 1 && v <= 4 ? v : 1;
  } catch { return 1; }
}

/**
 * AVEC L'ORDINATEUR : A DEUX, OU SEUL (22/11/2026 : « le relais doit pouvoir se
 * jouer a deux et le reste des personnes sont des ordinateurs, les joueurs
 * doivent pouvoir choisir leurs positions »).
 *
 * La place se choisit une fois, en haut, et vaut pour les deux facons de
 * courir. A DEUX passe en premier : c'est un salon (worker/src/salle-relais.js)
 * ouvert par un code qu'on envoie a l'ami ; chacun y prend sa place, et
 * l'ordinateur court celles que personne ne prend — a trois ou quatre aussi.
 */
function CourirSeul() {
  const { N } = SprinterApp;
  const [rang, setRang] = useState(lireRangSolo);
  const [rendu, setRendu] = useState<'2d' | '3d'>(() => (relais2D() ? '2d' : '3d'));
  const [code, setCode] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const ouvrir = async () => {
    setOccupe(true); setErreur('');
    const r: any = await ouvrirSalon();
    setOccupe(false);
    if (!r || r.error || !r.id) { setErreur(N.t('relais_salon_erreur')); return; }
    entrerSurLaPiste({ genre: 'relais_salon', code: String(r.id).toUpperCase(), rang });
  };
  const choisir = (r: number) => {
    setRang(r);
    try { localStorage.setItem(CLE_RANG_SOLO, String(r)); } catch { /* sans memoire */ }
  };
  return (
    <div className="flex flex-col gap-2.5 p-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.04]">
      {/* CANAL DE TEST : le relais en 2D reste disponible a cote de la 3D, pour comparer. */}
      {EST_TEST && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-amber-300/30 bg-amber-300/[0.06]">
          <span className="text-[9px] tracking-widest text-amber-300">{N.t('relais_rendu_test')}</span>
          <div className="flex gap-1">
            {(['3d', '2d'] as const).map(m => (
              <button key={m} onClick={() => { poserRelais2D(m === '2d'); setRendu(m); }}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black tracking-widest border
                  ${rendu === m ? 'border-amber-300/60 bg-amber-300/20 text-amber-200' : 'border-white/10 text-muted-foreground'}`}>
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TA PLACE, pour les deux facons de courir. */}
      <span className="text-[9px] tracking-widest text-emerald-400">{N.t('relais_ta_place')}</span>
      <div className="grid grid-cols-4 gap-1.5" role="radiogroup">
        {[1, 2, 3, 4].map(r => (
          <button key={r} role="radio" aria-checked={rang === r} onClick={() => choisir(r)}
            className={`flex flex-col items-center gap-0.5 py-2 rounded-xl border transition-colors
              ${rang === r ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300'
                           : 'border-white/10 bg-black/25 text-muted-foreground hover:text-foreground'}`}>
            <span className="font-black font-display text-sm tracking-wide">{N.t('relais_solo_r' + r)}</span>
            <span className="text-[8px] tracking-wider leading-none opacity-80">{N.t('relais_solo_s' + r)}</span>
            {/* Le record perso de la place, quand il existe : ce qu'on vient battre. */}
            {recordSolo(r) != null && (
              <span className="font-mono text-[9px] tabular-nums leading-none text-foreground/80">
                {(recordSolo(r)! / 1000).toFixed(2)}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* A DEUX : un salon, un code a envoyer, l'ordinateur aux places libres. */}
      <div className="flex flex-col gap-1.5 pt-2 border-t border-white/8">
        <span className="flex items-center gap-1.5 text-[9px] tracking-widest text-emerald-400">
          <Users className="w-3 h-3" /> {N.t('relais_salon_titre')}
        </span>
        <p className="text-[10px] text-muted-foreground leading-snug">{N.t('relais_salon_desc')}</p>
        <button onClick={ouvrir} disabled={occupe}
          className="w-full py-3 rounded-xl font-black font-display tracking-widest text-sm
                     text-background bg-emerald-400 hover:bg-emerald-400/90
                     disabled:opacity-40 flex items-center justify-center gap-2">
          {occupe && <Loader2 className="w-4 h-4 animate-spin" />}
          {N.t('relais_salon_ouvrir')}
        </button>
        <div className="flex gap-1.5">
          <input value={code} maxLength={10}
            onChange={ev => setCode(ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder={N.t('relais_salon_saisir')}
            className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono
                       tracking-widest text-foreground placeholder:text-muted-foreground placeholder:tracking-normal
                       placeholder:font-sans focus:outline-none focus:border-emerald-400/50" />
          <button onClick={() => code.length >= 4 && entrerSurLaPiste({ genre: 'relais_salon', code, rang })}
            disabled={code.length < 4}
            className="shrink-0 px-3 py-2 rounded-xl font-black font-display tracking-widest text-xs
                       text-emerald-300 border border-emerald-400/50 bg-emerald-400/10 disabled:opacity-40">
            {N.t('relais_salon_rejoindre')}
          </button>
        </div>
        {erreur && <p className="text-center text-xs text-destructive">{erreur}</p>}
      </div>

      {/* SEUL : les trois autres places a l'ordinateur. */}
      <div className="flex flex-col gap-1.5 pt-2 border-t border-white/8">
        <span className="flex items-center gap-1.5 text-[9px] tracking-widest text-emerald-400">
          <User className="w-3 h-3" /> {N.t('relais_solo_titre')}
        </span>
        <p className="text-[10px] text-muted-foreground leading-snug">{N.t('relais_solo_desc')}</p>
        <button onClick={() => entrerSurLaPiste({
                  genre: 'relais_solo', rang, equipe: N.t('relais_solo_equipe') })}
          className="w-full py-2.5 rounded-xl font-black font-display tracking-widest text-xs
                     text-emerald-300 border border-emerald-400/50 bg-emerald-400/10 hover:bg-emerald-400/20">
          {N.t('relais_solo_courir')}
        </button>
      </div>
    </div>
  );
}

export function RelaisPanel() {
  const { N } = SprinterApp;
  const [equipes, setEquipes] = useState<EquipeRelais[]>([]);
  const [invitations, setInvitations] = useState<EquipeRelais[]>([]);
  const [classement, setClassement] = useState<LigneRelais[]>([]);
  const [defis, setDefis] = useState<DefiRelais[]>([]);
  const [chargement, setChargement] = useState(true);
  const [nom, setNom] = useState('');
  const [coequipiers, setCoequipiers] = useState(['', '', '']);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);

  const recharger = async () => {
    const [m, c, d] = await Promise.all([mesEquipes(), classementRelais(), mesDefis()]);
    if (m) { setEquipes(m.equipes || []); setInvitations(m.invitations || []); }
    if (d) setDefis(d.defis || []);
    if (c) setClassement(c.classement || []);
    setChargement(false);
  };

  useEffect(() => { recharger(); }, []);
  // Un defi recu, ou une invitation : la boite sonne, on relit tout de suite.
  useEffect(() => surCourrier(quoi => {
    if (quoi === 'relais_defi' || quoi === 'relais') recharger();
  }), []);

  /** Seules les equipes au complet peuvent entrer sur une piste. */
  const pretes = equipes.filter(e => ceQuiManque(e) === null);

  /** Deux equipes tenues : au-dela, on ne refuse pas, on demande d'en quitter une. */
  const plein = equipes.length >= MAX_EQUIPES;

  const quitter = async (id: string) => {
    // Quitter, c'est repondre non — la meme route que pour une invitation.
    // Le serveur ne distingue pas les deux, et c'est heureux : un membre qui
    // sort passe a « out » qu'il ait accepte hier ou jamais repondu.
    await repondre(id, false);
    setErreur('');
    recharger();
  };

  const creer = async () => {
    if (plein) { setErreur(N.t('relais_plein')); return; }
    const autres = coequipiers.map(s => s.trim()).filter(Boolean);
    if (!nom.trim() || autres.length !== 3) { setErreur(N.t('relais_incomplet')); return; }
    setOccupe(true); setErreur('');
    const r: any = await creerEquipe(nom.trim(), autres);
    setOccupe(false);
    if (r && r.error) { setErreur(r.error); return; }
    setNom(''); setCoequipiers(['', '', '']);
    recharger();
  };

  const repondreA = async (id: string, oui: boolean) => {
    // Refuser reste toujours possible : c'est ce qui vide la file. Seule
    // l'acceptation compte contre la limite, puisqu'elle seule fait courir.
    if (oui && plein) { setErreur(N.t('relais_plein_invit')); return; }
    setErreur('');
    await repondre(id, oui);
    recharger();
  };

  return (
    <Repliable
      pleinEcran
      titre={N.t('relais_titre')}
      sous={N.t('relais_desc')}
      icone={<Users className="w-4 h-4" />}
      /* Une invitation attend une reponse : elle ouvre le panneau d'elle-meme,
         sinon personne ne saurait qu'elle est la. */
      ouvertParDefaut={invitations.length > 0 || defis.length > 0}
      marque={
        invitations.length + defis.length > 0 ? (
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums
                           text-background bg-emerald-400">
            {invitations.length + defis.length}
          </span>
        ) : equipes.length > 0 ? (
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
            {equipes.length}/{MAX_EQUIPES}
          </span>
        ) : undefined
      }
    >
      {TUTOS_ECHELLE && (
        <button onClick={() => ouvrirTutoEchelle('relais')}
                className="w-full py-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold tracking-widest
                           text-primary bg-primary/10 border border-primary/35">
          <GraduationCap className="w-4 h-4" />{N.t('relais_comment')}
        </button>
      )}

      {chargement && (
        <div className="flex justify-center py-4">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Les defis en direct avant tout : ils perissent en un quart d'heure,
          et quatre coureurs de chaque equipe doivent entrer sur la piste. */}
      {defis.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-[9px] tracking-widest text-primary">
            <Swords className="w-3 h-3" /> {N.t('defis_recus')}
          </span>
          {defis.map(d => (
            <div key={d.conf + d.equipe} className="flex items-center gap-2 p-3 rounded-2xl
                                       border border-primary/30 bg-primary/[0.06]">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-xs tracking-wide truncate text-foreground">
                  {d.lance_par_moi ? N.t('defi_lance', { moi: d.equipe_nom })
                    : d.role === 'lanceur' ? N.t('defi_lance_par', { qui: d.lance_par, moi: d.equipe_nom })
                    : N.t('defi_recu', { de: d.de, moi: d.equipe_nom })}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {N.t('defi_contre', { l: d.adversaires.join(' · ') })}
                  {' · '}{Math.ceil(d.reste_ms / 60000)} min
                </p>
              </div>
              <button onClick={() => entrerSurLaPiste({
                        genre: 'confrontation', code: d.conf, equipe: d.equipe,
                        max: d.max, fantomes: [] })}
                      className="shrink-0 px-3 py-2 rounded-xl font-black font-display tracking-widest
                                 text-[10px] text-background bg-primary">
                {N.t('defi_entrer')}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Les invitations d'abord : elles attendent une reponse. */}
      {invitations.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-[9px] tracking-widest text-emerald-400">
            {N.t('relais_invitations')}
          </span>
          {invitations.map(e => (
            <div key={e.id} className="flex items-center gap-2 p-3 rounded-2xl
                                       border border-emerald-400/30 bg-emerald-400/[0.06]">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-xs tracking-wide truncate text-foreground">{e.nom}</p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {e.membres.map(m => m.nom).join(' · ')}
                </p>
              </div>
              <button onClick={() => repondreA(e.id, true)} aria-label="accepter"
                      disabled={plein}
                      title={plein ? N.t('relais_plein_invit') : undefined}
                      className="shrink-0 p-2 rounded-xl bg-emerald-400 text-background
                                 disabled:opacity-30 disabled:cursor-not-allowed">
                <Check className="w-4 h-4" />
              </button>
              <button onClick={() => repondreA(e.id, false)} aria-label="refuser"
                      className="shrink-0 p-2 rounded-xl bg-white/5 text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <CourirSeul />

      {equipes.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-[9px] tracking-widest text-muted-foreground">
            {N.t('relais_mes_equipes')}
          </span>
          {equipes.map(e => <Equipe key={e.id} e={e} onChange={recharger}
                                    onQuitter={quitter}
                                    onCourir={id => entrerSurLaPiste(
                                      { genre: 'relais', equipe: id })} />)}
        </div>
      )}

      {/* Les deux facons de courir contre quelqu'un plutot que contre le
          chrono : d'autres equipes maintenant, ou les meilleures courses deja
          enregistrees. Elles ne s'excluent pas — une confrontation peut
          melanger les deux. */}
      {pretes.length > 0 && <DefierEquipes equipes={pretes} />}
      {pretes.length > 0 && <Confrontation equipes={pretes} />}
      {pretes.length > 0 && <Fantomes equipes={pretes} />}

      {/* Creer une equipe. Le nom se choisit une fois : la composition le
          possede, et changer un coequipier change d'equipe.

          Quand les deux places sont prises, le formulaire disparait au profit
          de la raison. Le laisser grise ferait chercher pourquoi ; le laisser
          actif ferait remplir quatre champs pour un refus a la fin. */}
      {plein ? (
        <div className="flex flex-col gap-1.5 pt-2 border-t border-white/8">
          <span className="text-[9px] tracking-widest text-amber-300">
            {N.t('relais_plein_titre')}
          </span>
          <p className="text-[10px] text-muted-foreground leading-snug">
            {N.t('relais_plein')}
          </p>
        </div>
      ) : (
      <div className="flex flex-col gap-2 pt-1 border-t border-white/8">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[9px] tracking-widest text-muted-foreground">
            {N.t('relais_creer')}
          </span>
          {equipes.length > 0 && (
            <span className="font-mono text-[9px] tabular-nums text-muted-foreground/70">
              {N.t(equipes.length > 1 ? 'relais_places' : 'relais_place', { n: equipes.length })}
            </span>
          )}
        </span>
        <input
          value={nom} onChange={e => setNom(e.target.value)} maxLength={24}
          placeholder={N.t('relais_nom_equipe')}
          className="bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm
                     text-foreground placeholder:text-muted-foreground
                     focus:outline-none focus:border-emerald-400/50"
        />
        {coequipiers.map((c, i) => (
          <input
            key={i} value={c} maxLength={20}
            onChange={e => setCoequipiers(v => v.map((x, j) => j === i ? e.target.value : x))}
            placeholder={N.t('relais_coequipier', { n: i + 2 })}
            className="bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm
                       text-foreground placeholder:text-muted-foreground
                       focus:outline-none focus:border-emerald-400/50"
          />
        ))}
        {/* On peut taper les trois noms, ou les prendre au tableau mondial :
            un pseudo mal orthographie invite un inconnu qui ne repondra
            jamais, et l'equipe attend une reponse impossible. */}
        <ChoixCoureurs coequipiers={coequipiers} onChanger={setCoequipiers} />
        <button onClick={creer} disabled={occupe}
          className="w-full py-2.5 rounded-xl font-black font-display tracking-widest
                     text-background bg-emerald-400 hover:bg-emerald-400/90
                     disabled:opacity-40 flex items-center justify-center gap-2">
          {occupe && <Loader2 className="w-4 h-4 animate-spin" />}
          {N.t('relais_inviter')}
        </button>
        {erreur && <p className="text-center text-xs text-destructive">{erreur}</p>}
      </div>
      )}
      {plein && erreur && (
        <p className="text-center text-xs text-destructive">{erreur}</p>
      )}

      {classement.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1 border-t border-white/8">
          <span className="flex items-center gap-1.5 text-[9px] tracking-widest text-muted-foreground">
            <Trophy className="w-3 h-3" /> {N.t('relais_classement')}
          </span>
          {classement.slice(0, 10).map(l => (
            <div key={l.id} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg
                                        border border-white/6 bg-black/20">
              <span className="font-mono text-[10px] w-5 text-muted-foreground tabular-nums">
                {l.rang}.
              </span>
              <span className="flex-1 text-[11px] font-bold tracking-wide truncate text-foreground">
                {l.nom}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {chrono(l.meilleur_ms)}
              </span>
            </div>
          ))}
        </div>
      )}
    </Repliable>
  );
}

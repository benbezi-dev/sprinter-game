import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Mic, Square, Play, Send, Loader2, Check, Trash2, Flag, Ban, MessageCircle } from 'lucide-react';
import { getSavedName } from '@/game/leaderboard';
import { lireTchat } from '@/game/tchat-marques';
import { SprinterApp, SprinterI18N } from '@/game/engine';
import {
  Enregistreur, poserMot, blobDeLaVoix, ecouterLaVoix, MAX_TEXTE, MAX_VOIX_MS,
  REPONSES, repondreAuMot, maReponse, estReponse,
  type EtatVoix, type MotPose, type Reponse,
} from '@/game/mot';
import { REPONSE_PERDANT_OUVERTE } from '@/game/canal';
import {
  signaler, bloquer, dejaSignale, estBloque, MOTIFS, type Motif,
} from '@/game/moderation';

/**
 * Le mot du vainqueur : celui qui l'ecrit, et celui qui le recoit.
 *
 * Les deux moities vivent dans le meme fichier parce qu'elles sont un seul
 * geste vu des deux bouts. Les separer ferait deriver l'une de l'autre — un
 * jour la voix serait proposee d'un cote et plus jouable de l'autre.
 */

/* ------------------------------------------------------- ecrire son mot */

/**
 * Offert au vainqueur, et une seule fois.
 *
 * Deux facons de dire la meme chose : le texte, qui se lit sans son et se
 * relit ; la voix, qui porte le ton et ne se relit pas. On ne demande pas de
 * choisir d'avance — le champ est la, le bouton du micro aussi, et le premier
 * des deux qu'on utilise devient le mot.
 */
export function LaisserUnMot({ duel, adversaire, onPose, poser, titre, confirme }: {
  duel: string; adversaire: string; onPose?: () => void;
  /**
   * Ou envoyer le mot, quand ce n'est pas un duel.
   *
   * Une course de championnat le depose ailleurs et pour sept lecteurs (voir
   * `poserMotDeCourse`). Le geste, lui, est le meme : un champ, un micro, un
   * bouton — et c'est bien pour cela qu'on ne duplique pas cet ecran.
   */
  poser?: (m: { texte?: string; voix?: Blob | null }) => Promise<MotPose>;
  /** Le libelle du haut, quand « laisse un mot a Untel » ne convient pas. */
  titre?: string;
  /** Ce qu'on affiche une fois pose. */
  confirme?: string;
}) {
  const { N } = SprinterApp;
  const [texte, setTexte] = useState('');
  const [etat, setEtat] = useState<EtatVoix>('repos');
  const [ecoule, setEcoule] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const [pose, setPose] = useState(false);
  const [erreur, setErreur] = useState('');
  // L'ecoute de controle n'a rien rendu : on le dit, plutot qu'un bouton mort.
  const [muet, setMuet] = useState(false);
  const enr = useRef<Enregistreur | null>(null);

  useEffect(() => {
    enr.current = new Enregistreur((e, ms) => { setEtat(e); setEcoule(ms); });
    // Le micro se rend au demontage s'il tourne encore : on ne laisse jamais
    // un voyant allume derriere soi.
    return () => { enr.current?.jeter(); };
  }, []);

  const envoyer = async () => {
    const t = texte.trim();
    const v = enr.current?.blob || null;
    if (!t && !v) return;
    setEnvoi(true); setErreur('');
    const r = poser
      ? await poser({ texte: t || undefined, voix: v })
      : await poserMot(duel, { texte: t || undefined, voix: v }, adversaire);
    setEnvoi(false);
    if (r.error) { setErreur(r.error); return; }
    setPose(true);
    onPose?.();
  };

  if (pose) {
    return (
      <p className="w-full text-center text-[11px] md:text-xs text-emerald-400
                    flex items-center justify-center gap-1.5">
        <Check className="w-3.5 h-3.5" />
        {confirme || N.t('mot_envoye', { n: adversaire })}
      </p>
    );
  }

  const enregistre = etat === 'enregistre';
  const prete = etat === 'prete';
  const reste = Math.max(0, Math.ceil((MAX_VOIX_MS - ecoule) / 1000));

  return (
    <div className="w-full flex flex-col gap-1.5 md:gap-2 court:gap-1.5 rounded-xl border border-white/10
                    bg-black/25 p-2.5 md:p-3 court:p-2">
      <span className="text-[9px] md:text-[10px] tracking-widest text-muted-foreground text-center">
        {titre || N.t('mot_titre', { n: adversaire })}
      </span>

      {!prete && (
        <input
          value={texte}
          onChange={e => setTexte(e.target.value.slice(0, MAX_TEXTE))}
          placeholder={N.t('mot_placeholder')}
          maxLength={MAX_TEXTE}
          disabled={enregistre}
          className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 court:py-1.5 text-sm court:text-xs
                     text-foreground placeholder:text-muted-foreground
                     focus:outline-none focus:border-primary/50 disabled:opacity-40"
        />
      )}

      <div className="flex items-center gap-2">
        {/* La voix : on appuie pour parler, on relache pour finir. Six
            secondes maximum, et le compte a rebours est visible — un
            enregistrement qui se coupe sans prevenir se refait toujours. */}
        {!prete ? (
          <button
            onClick={() => enregistre ? enr.current?.arreter() : enr.current?.demarrer()}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 court:py-1.5 rounded-xl
                        font-bold tracking-widest text-[10px] md:text-xs transition-colors
                        ${enregistre ? 'bg-destructive text-background'
                          : 'bg-white/10 text-foreground hover:bg-white/15'}`}
          >
            {enregistre ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {enregistre ? `${reste} s` : N.t('mot_vocal')}
          </button>
        ) : (
          <>
            <button
              onClick={() => {
                const b = enr.current?.blob;
                setMuet(false);
                // Par le graphe du jeu, voir `ecouterLaVoix` : c'est la que
                // l'ecoute avant l'envoi se perdait.
                if (b) ecouterLaVoix(b, () => setMuet(true));
              }}
              className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl
                         bg-white/10 text-foreground font-bold tracking-widest text-[10px] md:text-xs"
            >
              <Play className="w-3.5 h-3.5" /> {N.t('mot_ecouter')}
            </button>
            <button
              onClick={() => { setMuet(false); enr.current?.jeter(); }}
              aria-label={N.t('mot_refaire')}
              className="shrink-0 p-2 rounded-xl bg-white/5 text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <button
          onClick={envoyer}
          disabled={envoi || enregistre || (!texte.trim() && !prete)}
          className="flex-1 py-2 court:py-1.5 rounded-xl font-black font-display tracking-widest text-[11px] md:text-xs
                     text-background bg-primary hover:bg-primary/90 disabled:opacity-40
                     disabled:pointer-events-none flex items-center justify-center gap-1.5"
        >
          {envoi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          {N.t('mot_envoyer')}
        </button>
      </div>

      {prete && muet && (
        <p className="text-center text-[10px] text-destructive">{N.t('mot_ecoute_ratee')}</p>
      )}
      {etat === 'refuse' && (
        <p className="text-center text-[10px] text-muted-foreground">{N.t('mot_micro_refuse')}</p>
      )}
      {erreur && <p className="text-center text-[10px] text-destructive">{erreur}</p>}
    </div>
  );
}

/* ------------------------------------------------------ recevoir le mot */

// Le tiroir du tchat, charge seulement quand le perdant veut repondre.
const TchatMarques = /* @__PURE__ */ lazy(() => import('./TchatMarques')
  .then(m => ({ default: m.TchatMarques })));

/**
 * Ce que le vainqueur a laisse, montre au perdant.
 *
 * La voix ne part pas toute seule : les navigateurs refusent de jouer un son
 * sans un geste, et c'est aussi bien — on choisit d'ecouter quelqu'un qui vient
 * de vous battre. Une fois cette fenetre fermee, l'enregistrement est efface du
 * serveur et ne se rejoue plus.
 */
export function LireLeMot({ duel, texte, voix, voixType, auteur, repondre = true, ephemere }: {
  duel?: string;
  texte?: string | null; voix?: string | null; voixType?: string | null; auteur: string;
  /**
   * Proposer la reponse du perdant. Pas en direct : la reponse s'adresse au
   * vainqueur par le guichet des defis, qu'une course en direct n'a pas — et
   * les deux sont encore en ligne, la voix de la salle suffit.
   */
  repondre?: boolean;
  /** Ce que devient la voix, quand ce n'est pas « effacee a la fermeture ». */
  ephemere?: string;
}) {
  const { N } = SprinterApp;
  const [enreg, setEnreg] = useState<Blob | null>(null);
  const [muet, setMuet] = useState(false);
  // Le recours du destinataire. `repos` est l'etat ordinaire : deux liens
  // discrets, parce que c'est un ecran de defaite et pas un formulaire.
  const [recours, setRecours] = useState<'repos' | 'choix' | 'envoye' | 'bloque'>(
    () => (duel && dejaSignale(duel)) ? 'envoye'
        : estBloque(auteur) ? 'bloque' : 'repos');

  // LE MOT ECRIT EST AUSSI DANS LE PRIVE (9/12) : le serveur l'y depose quand
  // le vainqueur a un nom reserve (worker/src/tchat-marques.js,
  // `deposerMotEnPrive`). Le perdant y repond en texte libre, dans le tiroir
  // du tchat ouvert sur cette conversation. On regarde s'il y est vraiment —
  // sans reserver le nom dans le dos du joueur — pour retirer la liste de
  // phrases toutes faites, qui ne sert plus qu'a qui n'a pas ce chemin.
  const nom = getSavedName() || '';
  const [tchat, setTchat] = useState(false);
  const [dansLePrive, setDansLePrive] = useState(false);
  useEffect(() => {
    if (!texte || !duel || !nom) return;
    let vivant = true;
    const cleAuteur = auteur.trim().toLowerCase();
    void lireTchat(0, false, false).then(l => {
      if (!vivant || 'refus' in l) return;
      setDansLePrive(l.messages.some(m => m.prive && !m.a_moi && m.de.trim().toLowerCase() === cleAuteur));
    });
    return () => { vivant = false; };
  }, [texte, duel, nom, auteur]);
  const fr = N.getLang() === 'fr';

  useEffect(() => {
    if (!voix) { setEnreg(null); return; }
    try { setEnreg(blobDeLaVoix(voix, voixType || 'audio/webm')); }
    catch { setEnreg(null); }
  }, [voix, voixType]);

  /**
   * Jouer, et dire quand ca ne joue pas.
   *
   * L'echec etait avale : on appuyait, il ne se passait rien, et il n'y avait
   * aucun moyen de savoir si l'autre s'etait tu ou si le telephone refusait le
   * format. Une ligne vaut mieux qu'un bouton mort — et depuis que le mot part
   * en WAV, ce cas ne devrait plus concerner que de vieux enregistrements.
   */
  const jouer = () => {
    if (!enreg) return;
    setMuet(false);
    ecouterLaVoix(enreg, () => setMuet(true));
  };

  if (!texte && !enreg) return null;

  return (
    <div className="w-full rounded-xl border border-destructive/30 bg-destructive/[0.07]
                    px-4 py-3 flex flex-col items-center gap-2">
      {texte && (
        <p className="text-sm md:text-base text-foreground text-center leading-snug">
          « {texte} »
        </p>
      )}
      {enreg && (
        <button
          onClick={jouer}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10
                     text-foreground font-bold tracking-widest text-[10px] md:text-xs
                     hover:bg-white/15 transition-colors"
        >
          <Play className="w-3.5 h-3.5" /> {N.t('mot_ecouter_sa_voix')}
        </button>
      )}
      {muet && (
        <span className="text-[10px] text-destructive text-center leading-snug">
          {N.t('mot_illisible')}
        </span>
      )}
      <span className="text-[10px] md:text-xs font-bold tracking-widest text-cyan-300
                       truncate max-w-full">
        {auteur}
      </span>
      {enreg && (
        <span className="text-[9px] text-muted-foreground text-center leading-snug">
          {ephemere || N.t('mot_ephemere')}
        </span>
      )}

      {/* LA REPONSE, avant le recours : c'est le geste ordinaire, signaler
          est l'exception. Elle disparait si le mot est signale ou son auteur
          bloque — on ne repond pas poliment a ce qu'on vient de refuser. */}
      {texte && duel && nom && recours === 'repos' && (
        <div className="w-full pt-2 mt-1 border-t border-white/10 flex flex-col items-center gap-1">
          <button
            onClick={() => setTchat(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-black
                       font-black tracking-widest text-[10px] md:text-xs
                       hover:brightness-110 transition"
          >
            <MessageCircle className="w-3.5 h-3.5" /> {N.t('reponse_prive', { n: auteur })}
          </button>
          {dansLePrive && (
            <span className="text-[9px] text-muted-foreground text-center leading-snug">
              {N.t('reponse_prive_d')}
            </span>
          )}
        </div>
      )}
      {tchat && nom && (
        <Suspense fallback={null}>
          <TchatMarques fr={fr} duel={false} moi={{ name: nom, inscrit: true }}
            deplie onDeplier={v => { if (!v) setTchat(false); }}
            avecQui={auteur} sansBulle />
        </Suspense>
      )}
      {REPONSE_PERDANT_OUVERTE && repondre && duel && recours === 'repos' && !dansLePrive && (
        <RepondreAuMot duel={duel} auteur={auteur} />
      )}

      {/* SIGNALER ET BLOQUER.
          Ici, et pas ailleurs : la voix est effacee du serveur des que cette
          fenetre se ferme, et le signalement en copie le contenu au moment ou
          il part. Une seconde plus tard, il n'y aurait plus rien a montrer a
          qui doit le relire. Voir game/moderation.ts. */}
      <div className="w-full pt-2 mt-1 border-t border-white/10 flex flex-col items-center gap-1.5">
        {recours === 'repos' && (
          <div className="flex items-center gap-4">
            <button
              onClick={() => setRecours('choix')}
              className="flex items-center gap-1.5 text-[10px] text-muted-foreground
                         hover:text-foreground transition-colors"
            >
              <Flag className="w-3 h-3" /> {N.t('mod_signaler')}
            </button>
            <button
              onClick={() => { void bloquer(auteur); setRecours('bloque'); }}
              className="flex items-center gap-1.5 text-[10px] text-muted-foreground
                         hover:text-foreground transition-colors"
            >
              <Ban className="w-3 h-3" /> {N.t('mod_bloquer', { n: auteur })}
            </button>
          </div>
        )}

        {recours === 'choix' && (
          <>
            <span className="text-[10px] text-foreground text-center leading-snug">
              {N.t('mod_titre')}
            </span>
            <div className="flex flex-wrap justify-center gap-1.5">
              {MOTIFS.map((m: Motif) => (
                <button
                  key={m}
                  onClick={() => {
                    if (duel) void signaler(duel, m);
                    setRecours('envoye');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15
                             text-[10px] text-foreground transition-colors"
                >
                  {N.t('mod_' + m)}
                </button>
              ))}
            </div>
            <button
              onClick={() => setRecours('repos')}
              className="text-[9px] text-muted-foreground hover:text-foreground transition-colors"
            >
              {N.t('mod_annuler')}
            </button>
          </>
        )}

        {recours === 'envoye' && (
          <span className="text-[10px] text-cyan-300 text-center leading-snug">
            {N.t('mod_envoye')}
          </span>
        )}

        {recours === 'bloque' && (
          <span className="text-[10px] text-cyan-300 text-center leading-snug">
            {N.t('mod_bloque', { n: auteur })}
          </span>
        )}

        {recours !== 'choix' && (
          <span className="text-[9px] text-muted-foreground text-center leading-snug">
            {N.t('mod_explique')}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------- la reponse du perdant */

/** Un duel de saut ('SJ' + son code, worker/src/duel-sauts.js) : ni chrono ni
 *  blocs. Le meme identifiant voyage, seuls ces mots-la changent. */
const REPONSES_SAUT: Record<string, [string, string]> = {
  r_bien: ['Bien sauté. Rien à dire.', 'Well jumped. Nothing to say.'],
  r_note: ['Marque notée. Je viens la chercher.', 'Mark noted. I’m coming for it.'],
  r_blocs: ['J’ai dormi sur la piste d’élan.', 'I napped on the runway.'],
};
const direReponse = (q: string, duel: string): string =>
  (/^SJ[A-Z0-9]{6}$/.test(duel) && REPONSES_SAUT[q]?.[SprinterI18N.index()]) || SprinterApp.N.t('reponse_' + q);

/**
 * Le perdant repond au mot : une phrase, choisie dans la liste du jeu.
 *
 * Pas de champ : le cote frustre d'une rencontre est le dernier a qui ouvrir
 * du texte libre. Les phrases sont celles d'un coureur battu — beau joueur, ou
 * de mauvaise foi assumee. Une seule reponse, et l'echange s'arrete la : le
 * vainqueur la lit, il n'y repond pas. Voir game/mot.ts.
 */
function RepondreAuMot({ duel, auteur }: { duel: string; auteur: string }) {
  const { N } = SprinterApp;
  const [choisie, setChoisie] = useState<Reponse | null>(() => maReponse(duel));
  const [envoi, setEnvoi] = useState<Reponse | null>(null);
  const [rate, setRate] = useState(false);

  const choisir = async (q: Reponse) => {
    if (envoi) return;
    setEnvoi(q); setRate(false);
    const ok = await repondreAuMot(duel, q);
    setEnvoi(null);
    if (ok) setChoisie(q); else setRate(true);
  };

  if (choisie) {
    return (
      <div className="w-full pt-2 mt-1 border-t border-white/10 flex flex-col items-center gap-1">
        <span className="flex items-center gap-1.5 text-[11px] md:text-xs text-emerald-400 text-center leading-snug">
          <Check className="w-3.5 h-3.5 shrink-0" />
          « {direReponse(choisie, duel)} »
        </span>
        <span className="text-[9px] text-muted-foreground text-center leading-snug">
          {N.t('reponse_envoyee', { n: auteur })}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full pt-2 mt-1 border-t border-white/10 flex flex-col items-center gap-1.5">
      <span className="text-[9px] md:text-[10px] tracking-widest text-muted-foreground text-center">
        {N.t('reponse_titre', { n: auteur })}
      </span>
      {/* Deux colonnes : une phrase par ligne faisait six lignes, et
          l'annonce ne tenait plus dans un telephone couche. */}
      <div className="w-full grid grid-cols-2 gap-1.5">
        {REPONSES.map(q => (
          <button
            key={q}
            onClick={() => { void choisir(q); }}
            disabled={!!envoi}
            className="px-2 py-1 court:py-0.5 rounded-lg border border-white/10 bg-white/[0.06]
                       hover:bg-white/15 hover:border-primary/40 text-[10px] md:text-[11px]
                       leading-tight text-foreground transition-colors disabled:opacity-50
                       flex items-center justify-center gap-1 text-center"
          >
            {envoi === q && <Loader2 className="w-3 h-3 animate-spin" />}
            {direReponse(q, duel)}
          </button>
        ))}
      </div>
      {rate && (
        <span className="text-[10px] text-destructive text-center leading-snug">
          {N.t('reponse_ratee')}
        </span>
      )}
    </div>
  );
}

/**
 * Ce que le perdant a repondu, montre au vainqueur.
 *
 * A la place du champ du mot : il a deja parle, c'est l'autre qui a eu le
 * dernier mot, et il n'y a rien a ajouter. Un identifiant inconnu — une
 * phrase retiree de la liste depuis — ne s'affiche pas plutot que d'ecrire
 * sa cle en toutes lettres.
 */
export function ReponseRecue({ duel, reponse, auteur }: { duel: string; reponse: string; auteur: string }) {
  const { N } = SprinterApp;
  if (!estReponse(reponse)) return null;
  return (
    <div className="w-full rounded-xl border border-cyan-300/30 bg-cyan-300/[0.06]
                    px-4 py-3 court:py-2 flex flex-col items-center gap-1.5">
      <span className="text-[9px] md:text-[10px] tracking-widest text-muted-foreground text-center">
        {N.t('reponse_recue', { n: auteur })}
      </span>
      <p className="text-sm md:text-base court:text-xs text-foreground text-center leading-snug">
        « {direReponse(reponse, duel)} »
      </p>
    </div>
  );
}

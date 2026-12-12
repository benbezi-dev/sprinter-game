import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { VOILE, PANNEAU, MONTEE, FONDU, SURGISSEMENT, FEUILLE, TRANSITION, RESSORT, retarde, cascade, useAnimationsReduites } from '@/lib/mouvement';
import { Flag, Trophy, ChevronRight, X, Crown } from 'lucide-react';
import { SprinterApp, useGameStore } from '@/game/engine';
import { Drapeau } from '@/components/Insignes';
import { getSavedName } from '@/game/leaderboard';
import { maSelection, restant, engager, qualifiables, repondre, type MaSelection, type Qualifiables, type StatutSelection } from '@/game/championnats';
import { phaseSimulee, selectionSimulee, listeSimulee, repondreSimule } from './selection-simulation';
import { useRetour } from '@/hooks/use-retour';
import { EST_TEST } from '@/game/canal';
import './banderole-championnat.css';

/* ---------------------------------------------------------------------------
   LA SÉLECTION, VUE DU JEU
   ---------------------------------------------------------------------------
   Deux écrans, et ils ne racontent pas la même chose parce qu'ils ne tombent
   pas au même moment. La clôture de la sélection coupe le temps en deux, et
   c'est elle qui décide de ce qu'il y a à dire :

   - AVANT, le classement bouge encore. Jouer change quelque chose, et la seule
     phrase qui compte est l'écart : « tu es 41e, il te manque 9 places ». Ça
     vit dans une banderole permanente sur l'accueil — discrète, consultable,
     jamais bloquante.

   - APRÈS, le classement ne décide plus de rien : la grille est gelée. Il n'y
     a plus d'écart à combler, il y a un verdict. Ça mérite qu'on arrête le
     jeu, UNE fois.

   Pourquoi pas la scène tout le temps. Une scène plein écran répétée à chaque
   ouverture devient une publicité qu'on tape pour passer — le jeu a déjà
   appris ce réflexe à ses joueurs avec les cinématiques et leur « touche à
   nouveau pour passer ». L'interruption plein écran est une monnaie : elle
   vaut quelque chose exactement une fois, quand il y a une nouvelle.

   Pourquoi pas la banderole seule. Elle est bonne en ambiance et incapable de
   porter le moment où la nouvelle est grosse. « Tu es dans la grille, série 3 »
   ne se glisse pas dans un bandeau de deux lignes sur un écran d'accueil.
--------------------------------------------------------------------------- */

/**
 * Une réponse fraîche du serveur, diffusée à toutes les copies du hook : la
 * banderole, la scène et la barre du classement tiennent chacune la leur, et
 * un engagement pris dans la banderole doit se voir partout à la fois.
 */
const abonnes = new Set<(s: MaSelection) => void>();
const diffuser = (s: MaSelection) => abonnes.forEach(f => f(s));

/** Le nombre de places, le rang, l'écart : tout vient du serveur, rien d'ici. */
function useMaSelection() {
  const [s, setS] = useState<MaSelection | null>(null);
  useEffect(() => {
    abonnes.add(setS);
    return () => { abonnes.delete(setS); };
  }, []);
  // Le décompte s'affiche à la seconde près à la fin, à la journée près au
  // début. Un état qui n'existe que pour forcer le rendu : la valeur affichée
  // se recalcule depuis `s.cloture`, jamais depuis un compteur qu'on
  // décrémenterait — un compteur dérive quand l'onglet passe en arrière-plan,
  // une soustraction sur l'horloge ne dérive pas.
  const [, battement] = useState(0);
  const dernier = useRef(0);

  const demander = React.useCallback(() => {
    // En développement : une sélection fabriquée, à la phase demandée.
    if (phaseSimulee()) { setS(selectionSimulee(dureeSimulee())); return; }
    const nom = getSavedName();
    if (!nom) return;
    dernier.current = Date.now();
    maSelection(nom).then(r => { if (r) setS(r); });
  }, []);

  useEffect(() => { demander(); }, [demander]);

  useEffect(() => {
    const id = setInterval(() => {
      battement(n => n + 1);
      // On ne sonde pas le serveur en boucle pour un décompte qui se calcule
      // tout seul. Une seule chose justifie de redemander : l'heure de clôture
      // est passée et le serveur dit encore que rien n'est gelé — le cron a
      // jusqu'à cinq minutes de retard, et c'est le moment où l'écran doit
      // basculer sans qu'on recharge le jeu.
      const s0 = s;
      if (!s0) return;
      // Apres une course, la revelation deplace les qualifies vers le tour
      // suivant : on redemande toutes les cinq minutes, pour que la banderole
      // passe a « DEMI-FINALE 1 » sans qu'on recharge le jeu.
      if (phaseSimulee()) return;
      if (s0.gele && courue(s0.course)) {
        if (Date.now() - dernier.current >= 5 * 60_000) demander();
        return;
      }
      // La fin des confirmations : la liste officielle tombe au passage du
      // cron qui suit l'échéance, et l'écran doit basculer sans recharger.
      if (s0.phase === 'confirmation') {
        if (s0.confirmationFin != null && Date.now() >= s0.confirmationFin
            && Date.now() - dernier.current >= 60_000) demander();
        return;
      }
      if (s0.gele || s0.cloture == null) return;
      if (Date.now() < s0.cloture) return;
      if (Date.now() - dernier.current < 60_000) return;
      demander();
    }, 30_000);
    return () => clearInterval(id);
  }, [s, demander]);

  return s;
}

/**
 * Le temps qu'il reste, d'autant plus précis qu'il en reste peu.
 *
 * « 8 j » suffit quand l'échéance est loin — le joueur veut savoir s'il a le
 * temps, pas à quelle minute. Elle se resserre en approchant : « 1 j 6 h »,
 * puis « 6 h 20 min », parce qu'à ce moment-là la question devient « est-ce
 * que je peux encore faire un duel ce soir » et qu'une réponse à la journée
 * près n'y répond plus.
 *
 * Sert à la barre du classement. La banderole de l'accueil et la feuille des
 * qualifiables portent un vrai compte à rebours (`Rebours`, 12/12/2026).
 *
 * Ici, jamais de secondes. Un compte à rebours qui défile attire l'oeil sur
 * lui-même, et dans la dernière minute il n'y a de toute façon plus rien à
 * faire — sauf regarder tourner un chiffre, ce qui n'est pas le but.
 */
function decompte(echeance: number | null): string | null {
  const r = restant(echeance);
  if (!r) return null;
  const { N } = SprinterApp;
  if (r.jours >= 2) return N.t('sel_j', { n: r.jours });
  if (r.jours === 1) return N.t('sel_jh', { n: 1, h: r.heures });
  if (r.heures >= 6) return N.t('sel_h', { n: r.heures });
  if (r.heures > 0) return N.t('sel_hmin', { n: r.heures, m: r.minutes });
  return N.t('sel_min', { n: Math.max(1, r.minutes) });
}

/** Vrai quand l'échéance mérite qu'on la regarde : moins de deux jours. */
const presse = (echeance: number | null) => {
  const r = restant(echeance);
  return !!r && r.jours < 2;
};

/**
 * LES PALIERS D'URGENCE de la banderole et de la feuille.
 *
 * Des marches nettes plutôt qu'un dégradé : une couleur qui gagne un pour
 * cent par jour ne se remarque jamais, une marche se remarque le jour où elle
 * tombe. Les seuils sont ceux où la question du joueur change :
 *
 *   - calme      plus de 7 jours  — « il y a un championnat » ;
 *   - ligne      7 jours à 72 h   — « c'est la dernière semaine » ;
 *   - urgence    72 h à 24 h      — « il reste quelques soirs » ;
 *   - critique   moins de 24 h    — « c'est ce soir ou jamais » ;
 *   - clos       la grille est gelée.
 *
 * Les couleurs vivent dans banderole-championnat.css, dérivées de l'accent
 * du monde.
 */
export type Palier = 'calme' | 'ligne' | 'urgence' | 'critique' | 'clos';
const HEURE = 3_600_000;
export function palierDe(echeance: number | null, gele: boolean, maintenant = Date.now()): Palier {
  if (gele) return 'clos';
  if (echeance == null) return 'calme';
  const h = (echeance - maintenant) / HEURE;
  if (h <= 0) return 'clos';
  if (h <= 24) return 'critique';
  if (h <= 72) return 'urgence';
  if (h <= 168) return 'ligne';
  return 'calme';
}

/**
 * Simuler l'échéance, pour voir chaque palier sans attendre la date.
 *
 * `?champ_simule=48h` (ou `5j`, `30min`, `0` pour une sélection close) dans
 * l'adresse, en développement ou sur le canal de test seulement : en
 * production le paramètre est ignoré, un joueur ne doit pas pouvoir se
 * fabriquer une échéance. Rend la durée en millisecondes, ou `null`.
 */
function dureeSimulee(): number | null {
  if (!(import.meta.env.DEV || EST_TEST)) return null;
  try {
    const v = new URLSearchParams(window.location.search).get('champ_simule');
    if (v == null) return null;
    const m = /^(\d+(?:\.\d+)?)\s*(j|h|min)?$/i.exec(v.trim());
    if (!m) return null;
    const n = Number(m[1]);
    const u = (m[2] || 'h').toLowerCase();
    return n * (u === 'j' ? 24 * HEURE : u === 'min' ? 60_000 : HEURE);
  } catch {
    return null;
  }
}

/** L'échéance et le gel tels que l'écran doit les montrer, simulation comprise. */
function echeanceVue(s: { cloture: number | null; gele: boolean }) {
  const d = dureeSimulee();
  if (d == null) return { cloture: s.cloture, gele: s.gele };
  return { cloture: Date.now() + d, gele: s.gele || d <= 0 };
}

/**
 * Un instant dans le fuseau du joueur : « mercredi 16 sept., 02:00 ».
 *
 * Le jour ET l'heure, toujours les deux. La clôture tombe à minuit UTC, soit
 * 02:00 à Paris : dire « mercredi » sans l'heure laisserait croire à une
 * journée entière de mercredi, alors qu'il s'agit de la nuit de mardi à
 * mercredi. C'est l'écart qui rendrait l'échéance injuste, et le seul remède
 * est de l'écrire.
 */
function dateLocale(at: number | null, avecDate = true): string | null {
  if (at == null) return null;
  try {
    return new Date(at).toLocaleString(SprinterApp.N.getLang() === 'en' ? 'en-GB' : 'fr-FR', {
      weekday: 'long',
      ...(avecDate ? { day: 'numeric', month: 'short' } : {}),
      hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return null;
  }
}

/** L'heure d'une convocation : le jour et l'heure suffisent, la date non. */
const heureLocale = (at: number | null) => dateLocale(at, false);

/**
 * La course ou l'on est convoque, par son nom : « SÉRIE 2 », « DEMI-FINALE 1 »,
 * « FINALE ». Le serveur donne la phase avec le numero ; sans elle, un qualifie
 * lisait « SÉRIE 1 » le dimanche, pour sa demi-finale comme pour sa finale.
 */
function maCourse(c: { phase: string; numero: number }): string {
  const { N } = SprinterApp;
  if (c.phase === 'series' && c.numero > 4) return String(N.courseNom('series', c.numero, 4)).toUpperCase();
  if (c.phase !== 'demies' && c.phase !== 'finale') return N.t('sel_ma_serie', { n: c.numero });
  const nom = String(N.t('champ_course_' + c.phase)).toUpperCase();
  return c.phase === 'finale' ? nom : `${nom} ${c.numero}`;
}

/**
 * Vrai quand la course de la convocation est passée. Le serveur garde la
 * derniere course du partant jusqu'a la revelation suivante — et pour toujours
 * s'il est elimine — si bien que la banderole annoncait encore « SÉRIE 1 ·
 * samedi 11:00 » a 21 h. Quinze minutes apres le depart : le cron range a ce
 * moment-la les courses restees vides, la course est donc finie dans tous les
 * cas.
 */
const COURUE_APRES = 15 * 60_000;
const courue = (c: { at: number | null } | null) =>
  !!c && c.at != null && Date.now() >= c.at + COURUE_APRES;

/** Même jour du calendrier, dans le fuseau du joueur. */
const memeJour = (a: number, b: number) =>
  new Date(a).toDateString() === new Date(b).toDateString();

/**
 * La phrase sous la convocation d'une serie. « À samedi » etait ecrit en dur :
 * faux le samedi meme, a une minute du depart. On nomme le jour de la course,
 * ou l'on dit que c'est aujourd'hui.
 */
function aBientot(at: number | null): string {
  const { N } = SprinterApp;
  if (at == null) return N.t('sel_gelee');
  if (memeJour(at, Date.now())) return N.t('sel_aujourdhui');
  try {
    const j = new Date(at).toLocaleDateString(N.getLang() === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long' });
    return N.t('sel_bonne_chance', { j });
  } catch {
    return N.t('sel_gelee');
  }
}

/* -------------------------------------------------------------- le décompte */

/**
 * LE COMPTE À REBOURS, À LA SECONDE (demande de l'auteur, 12/12/2026 : « à la
 * place des jours restants, mets un compte à rebours »). Les jours s'il en
 * reste, puis 06:12:45. Il bat tout seul : la banderole qui le porte, elle, ne
 * se redessine que toutes les trente secondes. L'heure se relit à l'horloge,
 * un compteur qu'on décrémente dériverait en arrière-plan.
 *
 * `empile` : les jours au-dessus, l'horloge dessous — la pastille de l'accueil
 * garde ainsi sa largeur, et le titre à sa gauche la sienne.
 */
function Rebours({ echeance, empile = false }: { echeance: number | null; empile?: boolean }) {
  const [, battre] = useState(0);
  useEffect(() => {
    if (echeance == null) return;
    const id = window.setInterval(() => battre(n => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [echeance]);
  const { N } = SprinterApp;
  const r = restant(echeance) || { jours: 0, heures: 0, minutes: 0, secondes: 0 };
  const deux = (n: number) => String(n).padStart(2, '0');
  const jours = r.jours > 0 ? N.t('sel_j', { n: r.jours }) : '';
  return (
    <span role="timer" className={empile ? 'flex flex-col items-center' : undefined}>
      {jours && <span>{jours}{empile ? '' : ' '}</span>}
      <span>{deux(r.heures)}:{deux(r.minutes)}:{deux(r.secondes)}</span>
    </span>
  );
}

/**
 * La pastille du temps restant. Sa couleur vient du palier de la carte qui la
 * porte ; elle ne se tend (légère pulsation) que dans les dernières vingt-
 * quatre heures. Avant, une pastille qui bat n'est plus un signal, c'est un
 * décor — et le jour où elle voudra dire quelque chose personne ne la verra.
 */
function Decompte({ echeance, palier }: { echeance: number | null; palier: Palier }) {
  const { N } = SprinterApp;
  const clos = palier === 'clos';
  return (
    <span className={`bc-pastille shrink-0 flex flex-col items-center justify-center rounded-xl
                      min-w-[62px] px-2.5 py-1.5 ${palier === 'critique' ? 'bc-pulse' : ''}`}>
      <span className="text-[8px] font-bold tracking-[0.18em] uppercase leading-none opacity-80">
        {clos ? N.t('selq_p_q') : N.t('sel_reste')}
      </span>
      <span className="font-mono font-black tabular-nums leading-tight whitespace-nowrap text-[13px] md:text-sm">
        {clos ? N.t('sel_clos') : <Rebours echeance={echeance} empile />}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------ la réponse */

type Reponse = 'confirme' | 'decline' | 'disponible' | 'attente';

/**
 * Répondre pendant la confirmation. Confirmer, décliner et se dire disponible
 * passent par une boîte de confirmation explicite : les deux premiers sont
 * définitifs, le troisième engage à courir. Se retirer de la liste d'attente
 * ne demande rien — c'est revenir en arrière, pas s'engager.
 *
 * La réponse du serveur est la sélection relue : elle remplace celle de toutes
 * les copies du hook. Si la réponse était déjà enregistrée (un autre appareil,
 * un double appui), on relit la sélection pour montrer la vraie.
 */
function useReponse() {
  const [demande, setDemande] = useState<Reponse | null>(null);
  const [etat, setEtat] = useState<string>('');

  const envoyer = async (rep: Reponse) => {
    if (phaseSimulee()) { diffuser(repondreSimule(rep, dureeSimulee())); setDemande(null); return; }
    const nom = getSavedName();
    if (!nom || etat === 'attente') return;
    setEtat('attente');
    const r = await repondre(nom, rep);
    if ('error' in r) {
      setEtat(r.error === 'delai depasse' ? 'selc_err_delai'
            : r.error === 'reponse deja donnee' ? 'selc_err_deja' : 'selc_err');
      if (r.error === 'reponse deja donnee' || r.error === 'delai depasse') {
        maSelection(nom).then(x => { if (x) diffuser(x); });
      }
      return;
    }
    setEtat(''); setDemande(null); diffuser(r);
  };
  const demander = (rep: Reponse) => {
    setEtat('');
    if (rep === 'attente') envoyer(rep); else setDemande(rep);
  };
  const dialogue = (
    <DialogueReponse demande={demande} etat={etat}
      annuler={() => { setDemande(null); setEtat(''); }}
      valider={() => { if (demande) envoyer(demande); }} />
  );
  return { demander, dialogue, etat };
}

/** La boîte de confirmation : un titre, la conséquence en clair, deux boutons. */
function DialogueReponse({ demande, etat, annuler, valider }: {
  demande: Reponse | null; etat: string; annuler: () => void; valider: () => void;
}) {
  const { N } = SprinterApp;
  const ok = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!demande) return;
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') annuler(); };
    window.addEventListener('keydown', touche);
    const id = setTimeout(() => ok.current?.focus(), 60);
    return () => { window.removeEventListener('keydown', touche); clearTimeout(id); };
  }, [demande, annuler]);
  const cle = demande === 'decline' ? 'dec' : demande === 'disponible' ? 'dispo' : 'conf';
  const destructif = demande === 'decline';
  return createPortal(
    <AnimatePresence>
      {demande && (
        <motion.div {...VOILE} onClick={annuler}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 px-4 pointer-events-auto">
          <motion.div {...PANNEAU} role="alertdialog" aria-modal="true" aria-labelledby="selc-d-titre"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 flex flex-col gap-3">
            <h2 id="selc-d-titre" className="text-lg font-black font-display uppercase tracking-tight text-foreground">
              {N.t(`selc_d_${cle}_titre`)}
            </h2>
            <p className="text-sm text-muted-foreground leading-snug">{N.t(`selc_d_${cle}_texte`)}</p>
            {etat && etat !== 'attente' && <p className="text-xs text-red-400">{N.t(etat)}</p>}
            <div className="mt-1 flex flex-col-reverse sm:flex-row gap-2">
              <button type="button" onClick={annuler}
                className="flex-1 py-3 rounded-xl border border-border text-foreground font-bold text-xs tracking-widest uppercase hover:bg-white/5">
                {N.t('selc_annuler')}
              </button>
              <button type="button" ref={ok} onClick={valider} disabled={etat === 'attente'}
                className={`flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase disabled:opacity-50
                  ${destructif ? 'border border-foreground/40 text-foreground hover:bg-white/10' : 'bg-primary text-background'}`}>
                {N.t(`selc_d_${cle}_ok`)}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Ce que la banderole dit pendant la confirmation et après : une puce de
 * phase, une phrase, une précision, et les gestes possibles. `null` avant le
 * gel, ou pour une édition d'avant la confirmation (sans statuts) : la
 * banderole garde alors ses phrases d'origine.
 */
function texteConfirmation(s: MaSelection): {
  puce: string; ligne: string; sous: string; gestes: Reponse[]; dedans: boolean; presse: boolean;
} | null {
  const { N } = SprinterApp;
  if (!s.phase || s.phase === 'qualif' || s.statut === undefined) return null;
  const st = s.statut;
  const quand = dateLocale(s.confirmationFin ?? null) || '';
  const officielleLe = N.t('selc_officielle_le', { d: quand });
  if (s.phase === 'confirmation') {
    const libres = s.libres ?? 0;
    const txtLibres = libres === 0 ? N.t('selc_libres_0') : libres === 1 ? N.t('selc_libres_1') : N.t('selc_libres_n', { n: libres });
    const besoin = s.besoin ?? null;
    const passe = besoin == null ? txtLibres
      : besoin === 1 ? N.t('selc_passe_si_1') : N.t('selc_passe_si_n', { n: besoin });
    const r = N.ord(s.rangAttente ?? 0);
    switch (st) {
      case 'a_confirmer': return { puce: N.t('selc_puce_requise'), ligne: N.t('selc_a_confirmer'),
        sous: N.t('selc_avant', { d: quand }), gestes: ['confirme', 'decline'], dedans: true, presse: true };
      case 'confirme': return { puce: N.t('selc_puce_confirme'), ligne: N.t('selc_confirme'),
        sous: officielleLe, gestes: [], dedans: true, presse: false };
      case 'decline': return { puce: N.t('selc_puce_encours'), ligne: N.t('selc_decline'),
        sous: officielleLe, gestes: [], dedans: false, presse: false };
      // En attente sans s'être dit disponible : il ne montera pas tant qu'il
      // ne l'a pas dit, et c'est la seule chose à lui apprendre.
      case 'attente': return { puce: N.t('selc_puce_attente'), ligne: N.t('selc_attente', { r }),
        sous: `${N.t('selc_attente_sous')} · ${txtLibres}`, gestes: ['disponible'], dedans: false, presse: true };
      case 'disponible': return { puce: N.t('selc_puce_attente'), ligne: N.t('selc_disponible', { r }),
        sous: `${passe} · ${txtLibres}`, gestes: ['attente'], dedans: false, presse: true };
      default: return { puce: N.t('selc_puce_encours'), ligne: N.t('selc_dehors'),
        sous: officielleLe, gestes: [], dedans: false, presse: false };
    }
  }
  // La liste officielle.
  const dedans = st === 'confirme' || st === 'repeche';
  const sous = dedans && s.course
    ? (courue(s.course) ? N.t('sel_courue', { c: maCourse(s.course) })
                        : `${maCourse(s.course)} · ${heureLocale(s.course.at) || ''}`)
    : N.t('sel_prochaine');
  return {
    puce: N.t('selc_puce_officielle'),
    ligne: dedans ? N.t('sel_dedans_fige')
         : st === 'forfait' ? N.t('selc_forfait')
         : st === 'decline' ? N.t('selc_decline') : N.t('selc_pas_retenu'),
    sous, gestes: [], dedans, presse: false,
  };
}

/* ------------------------------------------------------------- la banderole */

/**
 * La banderole de l'accueil.
 *
 * Elle parle à qui n'est PAS sélectionné, et c'est sa raison d'être. Jusqu'ici
 * le championnat n'existait que pour ses trente-deux partants — `ChampPanel`
 * n'affiche rien à qui n'y est pas engagé, et son commentaire le justifie :
 * « un championnat auquel on n'est pas engagé n'est pas une fonctionnalité,
 * c'est du bruit sur l'accueil ». C'était vrai d'un bandeau qui aurait annoncé
 * une date et une règle. Ce n'est plus vrai d'un bandeau qui dit au joueur
 * combien de places le séparent de la grille.
 *
 * Ce qu'elle ne dit jamais : « joue plus ». Le classement récompense les
 * victoires et pas les parties — enchaîner les duels contre plus faible que
 * soi ne rapproche de rien. Promettre le contraire serait mentir sur ce que le
 * jeu mesure.
 */
export function BanderoleSelection({ onVoir }: { onVoir?: () => void }) {
  const s = useMaSelection();
  const { N } = SprinterApp;
  const [envoi, setEnvoi] = useState<'' | 'attente' | 'erreur'>('');
  const [liste, setListe] = useState(false);
  const reponse = useReponse();

  // S'engager, ou se retirer. La réponse est la sélection relue par le
  // serveur : elle remplace celle de toutes les copies du hook.
  const basculer = async (oui: boolean) => {
    const nom = getSavedName();
    if (!nom || envoi === 'attente') return;
    setEnvoi('attente');
    const r = await engager(nom, oui);
    if ('error' in r) { setEnvoi('erreur'); return; }
    setEnvoi('');
    diffuser(r);
  };

  // Rien à dire : pas de nom, pas de championnat annoncé dans ce pays, ou un
  // pays qui n'en tient pas. On disparaît plutôt que d'annoncer une échéance
  // qui n'existe pas.
  if (!s || !s.edition) return null;

  const pays = s.pays;
  const vue = echeanceVue(s);
  const gele = vue.gele;
  const nom = N.titreEdition(s) || N.t('sel_titre');

  // Trois situations, trois phrases. Elles se lisent de haut en bas dans
  // l'ordre où elles deviennent vraies pour un joueur : pas de pays, pas
  // classé, puis un rang et un écart.
  // L'engagement. Tant que la sélection est ouverte, qui ne s'est pas engagé
  // lit d'abord qu'il doit le faire — son rang vient en dessous, c'est celui
  // qu'il aurait en s'engageant. Après la clôture, qui ne l'a pas fait lit
  // que sa place est partie.
  const engagement = !!s.engagement && !!pays;
  const aEngager = engagement && !gele;
  const pasEngage = engagement && !s.engage;
  const cede = gele && pasEngage;

  const ligne = !pays
    ? N.t('sel_pas_de_pays')
    : cede
      ? N.t('sel_pas_engage')
      : aEngager && pasEngage
        ? N.t('sel_engage_toi')
        : s.rang == null
          ? N.t('sel_pas_classe')
          : s.retenu
            ? (gele ? N.t('sel_dedans_fige') : N.t('sel_dedans'))
            : s.manque === 1
              ? N.t('sel_manque_1')
              : N.t('sel_manque_n', { n: s.manque ?? 0 });

  const dedans = !!s.retenu && !!pays && s.rang != null && !pasEngage;
  // Toute la banderole ouvre la liste des qualifiables dès qu'il y a un pays :
  // c'est là que « tu es 2e » devient des noms. L'accès au championnat gelé
  // (`onVoir`) passe dans la feuille.
  const ouvrable = !!pays;
  // Pendant la confirmation et après, la banderole parle de la réponse : sa
  // puce, sa phrase, ses gestes. L'urgence se compte alors jusqu'à la fin des
  // confirmations, et seulement pour qui a encore quelque chose à faire.
  const c = texteConfirmation(s);
  const dedansVu = c ? c.dedans : dedans;
  const finConf = s.confirmationFin ?? null;
  const palier: Palier = !c ? palierDe(vue.cloture, gele)
    : s.phase === 'officielle' ? 'clos'
    : c.presse ? palierDe(dureeSimulee() != null ? Date.now() + (dureeSimulee() as number) : finConf, false)
    : 'calme';
  const finPastille = c && s.phase === 'confirmation' ? finConf : vue.cloture;
  const puce = c ? c.puce : (gele ? null : N.t('selc_puce_qualif'));
  const balaye = palier === 'ligne' || palier === 'urgence' || palier === 'critique';
  const ouvrir = () => { if (ouvrable) setListe(true); };

  return (
    <>
    <motion.div {...MONTEE}>
      <div
        {...(ouvrable ? {
          role: 'button', tabIndex: 0, onClick: ouvrir,
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(); }
          },
          'aria-haspopup': 'dialog',
          'aria-label': `${nom} — ${N.t('selq_liste')}`,
        } : {})}
        data-palier={palier}
        data-dedans={dedansVu ? '1' : '0'}
        className="bc w-full rounded-2xl px-4 py-3 serre:py-2 flex items-center gap-3 text-left tabular-nums"
      >
        {balaye && <span className="bc-balai" aria-hidden />}

        {dedansVu
          ? <Trophy className="bc-accent w-5 h-5 shrink-0" />
          : <Flag className="bc-accent w-5 h-5 shrink-0" />}

        <div className="relative flex-1 min-w-0 flex flex-col">
          {/* La phase, en un mot : c'est elle qui dit ce qu'on attend du joueur. */}
          {puce && (
            <span className="bc-accent self-start mb-1 rounded border border-current px-1.5 py-px
                             text-[8px] font-black tracking-[0.18em] uppercase leading-tight">
              {puce}
            </span>
          )}
          <span className="flex items-center gap-1.5 min-w-0">
            {(s.echelon || 'national') === 'national' && <Drapeau pays={pays} className="text-[12px]" />}
            {/* Le nom entier, quitte à passer sur deux lignes : tronqué, « Championnat
                continental… » perdait justement le continent. */}
            <span className="bc-accent text-[9px] font-bold tracking-[0.22em] uppercase leading-tight line-clamp-2">
              {nom}
            </span>
          </span>

          <span className="bc-texte font-bold text-sm md:text-base leading-tight">
            {c ? c.ligne : ligne}
          </span>

          {/* La deuxième ligne : ce qu'il reste à faire, ou ce qui est décidé.
              Avant le gel c'est le rang et l'ÉCHÉANCE EN TOUTES LETTRES — le
              décompte relatif vit dans la pastille à droite, celle-ci dit
              quand. Les deux sont nécessaires : « 8 j » ne permet pas de
              décider quand jouer, « mercredi 02:00 » ne dit pas si c'est loin.
              Après le gel, c'est sa série. */}
          <span className="bc-doux text-[9px] md:text-[10px] truncate">
            {c ? c.sous : cede
              ? N.t('sel_place_cedee')
              : gele
              ? (dedans && s.course
                  ? (courue(s.course)
                      ? N.t('sel_courue', { c: maCourse(s.course) })
                      : `${maCourse(s.course)} · ${heureLocale(s.course.at) || ''}`)
                  : N.t('sel_prochaine'))
              : s.rang == null
                ? (pays ? N.t('sel_pour_entrer') : N.t('sel_places', { n: s.places }))
                : `${N.t('sel_tu_es', { r: N.ord(s.rang) })} · ${
                    dateLocale(vue.cloture)
                      ? N.t('sel_le', { d: dateLocale(vue.cloture) })
                      : N.t('sel_ferme')}`}
          </span>

          {/* LA CONFIRMATION DE PARTICIPATION, tant que la sélection est
              ouverte. Sans elle, la clôture passe au suivant de la liste. */}
          {/* LES GESTES DE LA CONFIRMATION, directement sur la banderole. */}
          {c && c.gestes.length > 0 && (
            <span className="mt-1.5 flex items-center gap-2 flex-wrap"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  onKeyDown={(e: React.KeyboardEvent) => e.stopPropagation()}>
              {c.gestes.includes('confirme') && (
                <button type="button" onClick={() => reponse.demander('confirme')}
                  className="bc-bouton rounded-full px-3 py-1.5 text-[10px] font-black tracking-widest uppercase">
                  {N.t('selc_btn_confirmer_court')}
                </button>
              )}
              {c.gestes.includes('decline') && (
                <button type="button" onClick={() => reponse.demander('decline')}
                  className="bc-doux text-[10px] underline underline-offset-2">
                  {N.t('selc_btn_decliner')}
                </button>
              )}
              {c.gestes.includes('disponible') && (
                <button type="button" onClick={() => reponse.demander('disponible')}
                  className="bc-bouton rounded-full px-3 py-1.5 text-[10px] font-black tracking-widest uppercase">
                  {N.t('selc_btn_dispo')}
                </button>
              )}
              {c.gestes.includes('attente') && (
                <button type="button" onClick={() => reponse.demander('attente')}
                  disabled={reponse.etat === 'attente'}
                  className="bc-doux text-[10px] underline underline-offset-2 disabled:opacity-50">
                  {N.t('selc_btn_retirer')}
                </button>
              )}
              {reponse.etat && reponse.etat !== 'attente' && (
                <span className="text-[9px] text-red-400">{N.t(reponse.etat)}</span>
              )}
            </span>
          )}

          {!c && aEngager && (
            <span className="mt-1.5 flex items-center gap-2 flex-wrap"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  onKeyDown={(e: React.KeyboardEvent) => e.stopPropagation()}>
              {s.engage ? (
                <>
                  <span className="bc-accent text-[10px] font-bold tracking-widest uppercase">
                    ✓ {N.t('sel_engage')}
                  </span>
                  <button type="button" onClick={() => basculer(false)} disabled={envoi === 'attente'}
                          className="bc-doux text-[10px] underline underline-offset-2 disabled:opacity-50">
                    {N.t('sel_retirer')}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => basculer(true)} disabled={envoi === 'attente'}
                          className="bc-bouton rounded-full px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase
                                     disabled:opacity-50">
                    {N.t('sel_engager')}
                  </button>
                  <span className="bc-doux text-[9px] leading-tight">
                    {N.t('sel_engage_regle')}
                  </span>
                </>
              )}
              {envoi === 'erreur' && (
                <span className="text-[9px] text-red-400">{N.t('sel_engager_err')}</span>
              )}
            </span>
          )}
        </div>

        {(restant(finPastille) || palier === 'clos') && <Decompte echeance={finPastille} palier={palier} />}
        {ouvrable && <ChevronRight className="bc-fleche relative w-4 h-4 shrink-0 -ml-1" aria-hidden />}
      </div>
    </motion.div>
    <FeuilleQualifiables
      ouvert={liste}
      fermer={() => setListe(false)}
      edition={s.edition}
      selection={s}
      onVoir={dedansVu && gele && s.phase !== 'confirmation' && onVoir ? () => { setListe(false); onVoir(); } : undefined}
      demanderReponse={reponse.demander}
      etatReponse={reponse.etat}
    />
    {reponse.dialogue}
    </>
  );
}

/* ------------------------------------------------- la feuille des qualifiables */

/**
 * LA LISTE DES QUALIFIABLES.
 *
 * Ce que la banderole résume en une phrase, en noms : qui est dedans si la
 * sélection fermait maintenant, où passe la ligne, et où est le joueur. Sa
 * position est donnée dans la portée de l'édition — nationale pour un
 * championnat national, continentale pour un continental, mondiale pour un
 * mondial — parce que c'est le classement qui décide de CETTE grille.
 */
/** Le badge d'un statut de confirmation, sur fond sombre ou sur la ligne du joueur. */
const STYLE_STATUT: Record<StatutSelection | 'dehors', string> = {
  a_confirmer: 'border border-primary text-primary',
  confirme: 'bg-primary text-background',
  repeche: 'bg-primary text-background',
  decline: 'border border-border text-muted-foreground',
  forfait: 'border border-border text-muted-foreground',
  attente: 'border border-border text-foreground',
  disponible: 'border border-primary/60 text-primary',
  dehors: 'border border-border text-muted-foreground',
};
function BadgeStatut({ statut, surAccent = false }: { statut: StatutSelection | null | undefined; surAccent?: boolean }) {
  const { N } = SprinterApp;
  const st = statut || 'dehors';
  return (
    <span className={`shrink-0 rounded px-1.5 py-px text-[8px] font-black tracking-[0.14em] uppercase whitespace-nowrap
      ${surAccent ? 'border border-background/40 text-background' : STYLE_STATUT[st]}`}>
      {N.t('selc_s_' + st)}
    </span>
  );
}

function FeuilleQualifiables({ ouvert, fermer, edition, selection, onVoir, demanderReponse, etatReponse }: {
  ouvert: boolean;
  fermer: () => void;
  edition: string | null;
  selection: MaSelection;
  onVoir?: () => void;
  demanderReponse?: (r: Reponse) => void;
  etatReponse?: string;
}) {
  const { N } = SprinterApp;
  const reduit = useAnimationsReduites();
  const [q, setQ] = useState<Qualifiables | null>(null);
  const [etat, setEtat] = useState<'' | 'attente' | 'erreur'>('');
  const maLigne = useRef<HTMLDivElement | null>(null);
  useRetour(fermer, ouvert);

  useEffect(() => {
    if (!ouvert) return;
    if (phaseSimulee()) { setQ(listeSimulee(dureeSimulee())); setEtat(''); return; }
    const nom = getSavedName();
    if (!nom) return;
    let vivant = true;
    setEtat('attente');
    qualifiables(nom, edition).then(r => {
      if (!vivant) return;
      if (!r) { setEtat('erreur'); return; }
      setQ(r); setEtat('');
    });
    return () => { vivant = false; };
    // Le statut du joueur change quand il répond : la liste se relit.
  }, [ouvert, edition, selection.statut]);

  // On amène sa propre ligne sous les yeux, une fois la cascade passée.
  useEffect(() => {
    if (!ouvert || !q) return;
    const id = setTimeout(() => {
      maLigne.current?.scrollIntoView({ block: 'center', behavior: reduit ? 'auto' : 'smooth' });
    }, reduit ? 0 : 650);
    return () => clearTimeout(id);
  }, [ouvert, q, reduit]);

  // Échap ferme, et le focus va au bouton de fermeture à l'ouverture : au
  // clavier, on doit pouvoir entrer et sortir sans chercher.
  const boutonFermer = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); };
    window.addEventListener('keydown', touche);
    const id = setTimeout(() => boutonFermer.current?.focus(), 60);
    return () => { window.removeEventListener('keydown', touche); clearTimeout(id); };
  }, [ouvert, fermer]);

  const portee = q?.portee || 'national';
  const pNom = N.t('selq_p_' + portee);
  const places = q?.places ?? selection.places;
  const lignes = q?.lignes || [];
  const moiDansListe = (q?.phase === 'officielle' && selection.statut !== undefined
    ? (q?.lignes || []).filter(l => l.retenu) : (q?.lignes || [])).some(l => l.moi);
  const vue = echeanceVue({ cloture: q?.cloture ?? selection.cloture, gele: q ? !!q.gele : selection.gele });
  const gele = vue.gele;
  // La phase : qualifications, confirmation, liste officielle. Une édition
  // d'avant la confirmation n'a pas de phase : gelée, elle est officielle.
  const phase = q?.phase ?? selection.phase ?? (gele ? 'officielle' : 'qualif');
  const conf = phase === 'confirmation';
  const off = phase === 'officielle';
  const avecStatuts = phase !== 'qualif' && selection.statut !== undefined;
  const c = texteConfirmation(selection);
  const finConf = selection.confirmationFin ?? q?.confirmationFin ?? null;
  const finVue = dureeSimulee() != null && conf ? Date.now() + (dureeSimulee() as number) : finConf;
  const palier: Palier = conf ? (c && !c.presse ? 'calme' : palierDe(finVue, false))
    : off ? 'clos' : palierDe(vue.cloture, gele);
  // La liste officielle ne montre que les sélectionnés : le reste n'est plus
  // une information, c'est du bruit.
  const lignesVues = off && avecStatuts ? lignes.filter(l => l.retenu) : lignes;
  const nb = (st: StatutSelection) => lignes.filter(l => l.statut === st).length;
  const titre = (q && N.titreEdition(q)) || N.titreEdition(selection) || N.t('sel_titre');
  const drapeauParLigne = portee !== 'national';
  const rz = q?.moi?.rangZone ?? null;
  const zone = q ? (N.getLang() === 'en' ? (q.zoneNomEn || q.zoneNom) : q.zoneNom) : null;

  // Le rang dans l'ordre de sélection : celui de la liste, ou, hors liste au
  // national, celui que la banderole connaît déjà.
  const rangSel = q?.moi?.rangSelection
    ?? (portee === 'national' && q?.edition === selection.edition ? selection.rang : null);
  const manque = rangSel != null && rangSel > places ? rangSel - places : null;
  const avance = rangSel != null && rangSel <= places ? places - rangSel : null;

  // Le statut, en un mot : c'est la première chose que le joueur doit lire.
  type Statut = 'ok' | 'ligne' | 'dehors' | 'selectionne' | 'pas' | 'inconnu';
  const statut: Statut = !q?.moi || (rz == null && rangSel == null)
    ? 'inconnu'
    : q.moi.retenu
      ? (gele ? 'selectionne' : avance != null && avance <= 2 ? 'ligne' : 'ok')
      : (gele ? 'pas' : 'dehors');
  const styleStatut: Record<Statut, string> = {
    ok: 'bg-primary text-background',
    selectionne: 'bg-primary text-background',
    ligne: 'border border-primary text-primary',
    dehors: 'border border-border text-foreground',
    pas: 'border border-border text-foreground',
    inconnu: 'border border-border text-muted-foreground',
  };
  const precision = statut === 'ligne'
    ? (avance === 0 ? N.t('selq_derniere') : avance === 1 ? N.t('selq_avance_1') : N.t('selq_avance_n', { n: avance }))
    : statut === 'dehors' && manque != null
      ? (manque === 1 ? N.t('sel_manque_1') : N.t('sel_manque_n', { n: manque }))
      : rangSel != null
        ? N.t('selq_sel_rang', { r: N.ord(rangSel) })
        : statut === 'inconnu' ? N.t('sel_pour_entrer') : '';

  // Rendue dans <body> : posée dans l'accueil, la feuille héritait de son
  // contexte d'empilement et passait sous la bulle du tchat.
  return createPortal(
    <AnimatePresence>
      {ouvert && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/75
                     pointer-events-auto"
          {...VOILE}
          onClick={fermer}
        >
          <motion.div
            {...FEUILLE}
            transition={RESSORT.glissement}
            role="dialog" aria-modal="true" aria-labelledby="selq-titre"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className="relative w-full md:max-w-md max-h-[86vh] flex flex-col rounded-t-3xl md:rounded-3xl
                       border border-b-0 md:border-b border-border bg-card tabular-nums
                       pb-[env(safe-area-inset-bottom)]"
          >
            {/* L'en-tête : le championnat, la promesse de la liste, l'échéance. */}
            <div className="relative shrink-0 px-5 pt-4 pb-3">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 md:hidden" />
              <button ref={boutonFermer} onClick={fermer} aria-label={N.t('selq_fermer')}
                      className="absolute right-3 top-3 p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors
                                 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <X className="w-4 h-4" />
              </button>
              <span className="flex items-center gap-1.5">
                {portee === 'national' && <Drapeau pays={selection.pays} className="text-[13px]" />}
                <span className="text-[9px] font-bold tracking-[0.25em] uppercase text-primary truncate pr-8">
                  {titre}
                </span>
              </span>
              <h2 id="selq-titre" className="mt-1 text-2xl font-black font-display tracking-tight uppercase text-foreground">
                {conf ? N.t('selc_titre_conf') : off ? N.t('selc_titre_off')
                  : gele ? N.t('selq_titre_gele') : N.t('selq_titre')}
              </h2>
              <span className="text-[11px] text-muted-foreground">
                {conf ? N.t('selc_officielle_le', { d: dateLocale(finConf) || '' })
                  : off ? N.t('selc_sous_off', { n: places })
                  : `${gele ? N.t('selq_sous_gele') : N.t('selq_sous')} · ${N.t('selq_places', { n: places })}`}
              </span>

              {/* L'échéance, au même palier que la banderole. */}
              <div data-palier={palier}
                   className="bc mt-2.5 flex items-center justify-between gap-2 rounded-xl px-3 py-2">
                <span className="bc-texte text-[11px] font-bold">
                  {conf ? N.t('selc_fin') : gele ? N.t('selq_close') : N.t('selq_cloture')}
                </span>
                <span className="bc-accent font-mono font-black text-[13px] whitespace-nowrap">
                  {!conf && gele ? N.t('sel_clos') : <Rebours echeance={conf ? finVue : vue.cloture} />}
                </span>
              </div>
              {/* Où en sont les réponses : ce qui fait bouger la liste d'attente. */}
              {conf && q && (
                <p className="mt-1.5 text-[10px] text-muted-foreground tabular-nums">
                  {N.t('selc_bilan', { c: nb('confirme'), a: nb('a_confirmer'), l: nb('decline') })}
                </p>
              )}
            </div>

            {/* MA POSITION, dans la portée de l'édition. */}
            <div className="shrink-0 mx-4 mb-3 rounded-2xl border border-border bg-background px-4 py-3 flex items-center gap-4">
              <div className="flex flex-col items-center min-w-[76px]">
                <span className="text-[8px] font-bold tracking-[0.2em] uppercase text-muted-foreground whitespace-nowrap">
                  {N.t('selq_classement', { p: String(pNom).toUpperCase() })}
                </span>
                <span className="font-display font-black text-4xl leading-none text-primary">
                  {rz != null
                    ? <>{rz}<span className="text-lg align-top">{String(N.ord(rz)).replace(/^\d+/, '')}</span></>
                    : '—'}
                </span>
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                {etat === 'attente' && !q ? (
                  <span className="text-sm text-muted-foreground">{N.t('selq_chargement')}</span>
                ) : (
                  <>
                    {avecStatuts && c ? (
                      <>
                        <span className={`self-start rounded-md px-1.5 py-0.5 text-[10px] font-black tracking-[0.14em] uppercase
                                          ${STYLE_STATUT[selection.statut || 'dehors']}`}>
                          {N.t('selc_s_' + (selection.statut || 'dehors'))}
                        </span>
                        <span className="text-[13px] font-bold text-foreground leading-tight">{c.ligne}</span>
                        <span className="text-[11px] text-muted-foreground">{c.sous}</span>
                      </>
                    ) : (
                      <>
                        <span className={`self-start rounded-md px-1.5 py-0.5 text-[10px] font-black tracking-[0.14em] uppercase
                                          ${styleStatut[statut]}`}>
                          {N.t('selq_statut_' + statut)}
                        </span>
                        {precision && (
                          <span className="text-[13px] font-bold text-foreground leading-tight">{precision}</span>
                        )}
                      </>
                    )}
                    {rz != null && (
                      <span className="text-[11px] text-muted-foreground">
                        {N.t('selq_sur', { n: q?.moi?.total ?? 0 })}{zone ? ` · ${zone}` : ''}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* LA LISTE. */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 overscroll-contain">
              {etat === 'erreur' && (
                <p className="text-center text-xs text-red-400 py-6">{N.t('selq_erreur')}</p>
              )}
              {etat === 'attente' && !q && (
                <div className="flex flex-col gap-1.5 py-1">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <motion.div key={i} className="h-9 rounded-lg bg-white/[0.05]"
                      animate={reduit ? undefined : { opacity: [0.4, 0.8, 0.4] }}
                      transition={reduit ? undefined : { ...TRANSITION.battement, delay: i * 0.08 }} />
                  ))}
                </div>
              )}
              {q && lignes.length === 0 && (
                <p className="text-center text-xs text-muted-foreground py-6">{N.t('selq_vide')}</p>
              )}
              {lignesVues.map((l, i) => (
                <React.Fragment key={l.rang + ':' + l.nom}>
                  <motion.div
                    ref={l.moi ? maLigne : undefined}
                    {...cascade(MONTEE, Math.min(i, 14), 0.035)}
                    className={`relative flex items-center gap-2.5 px-3 py-2 rounded-lg mb-1
                      ${l.moi
                        ? 'bg-primary text-background'
                        : l.retenu ? 'bg-white/[0.05]' : 'bg-transparent'}
                      ${!l.moi && !off && Math.abs(i + 0.5 - places) <= 3 ? 'bc-limite' : ''}`}
                  >
                    <span className={`w-7 text-right font-mono font-black tabular-nums text-sm
                      ${l.moi ? '' : l.rang <= 3 ? 'text-primary' : 'text-muted-foreground'}`}>
                      {l.rang}
                    </span>
                    {drapeauParLigne && <Drapeau pays={l.pays} className="text-[12px]" />}
                    <span className={`flex-1 min-w-0 truncate font-bold text-sm
                      ${l.moi ? '' : (l.statut === 'decline' || l.statut === 'forfait') ? 'text-foreground/45 line-through decoration-foreground/30'
                        : l.retenu || l.statut === 'disponible' ? 'text-foreground' : 'text-foreground/45'}`}>
                      {l.nom}
                    </span>
                    {l.doffice && (
                      <span className={`flex items-center gap-0.5 text-[8px] font-bold tracking-widest uppercase
                        ${l.moi ? '' : 'text-primary'}`}>
                        <Crown className="w-3 h-3" /> {N.t('selq_doffice')}
                      </span>
                    )}
                    {avecStatuts && l.statut && <BadgeStatut statut={l.statut} surAccent={l.moi} />}
                    {l.moi && (
                      <span className="text-[9px] font-black tracking-widest uppercase">{N.t('selq_toi')}</span>
                    )}
                  </motion.div>
                  {/* La ligne de sélection se trace sous la dernière place. */}
                  {!off && i === places - 1 && i < lignesVues.length - 1 && (
                    <div className="flex items-center gap-2 py-2 px-1 select-none">
                      <motion.span className="h-[2px] flex-1 bg-primary origin-right"
                        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                        transition={{ duration: 0.6, delay: reduit ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }} />
                      <motion.span {...retarde(SURGISSEMENT, reduit ? 0 : 0.7)}
                        className="text-[8px] font-bold tracking-[0.2em] uppercase text-primary whitespace-nowrap">
                        {conf ? N.t('selc_zone_attente') : gele ? N.t('selq_grille') : N.t('sel_barre')}
                      </motion.span>
                      <motion.span className="h-[2px] flex-1 bg-primary origin-left"
                        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                        transition={{ duration: 0.6, delay: reduit ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }} />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Le joueur hors de la liste : sa ligne reste épinglée en bas. */}
            {q && !moiDansListe && (
              <motion.div {...retarde(MONTEE, 0.3)}
                className="shrink-0 mx-3 mb-3 flex items-center gap-2.5 px-3 py-2 rounded-lg bg-primary/10 border border-primary">
                <span className="min-w-7 text-right font-mono font-black text-sm text-primary">
                  {rangSel ?? rz ?? '—'}
                </span>
                <span className="flex-1 min-w-0 truncate font-bold text-sm text-foreground">
                  {getSavedName()}
                </span>
                {avecStatuts ? <BadgeStatut statut={selection.statut} /> :
                <span className="text-[9px] font-bold tracking-widest uppercase text-primary whitespace-nowrap">
                  {rangSel == null && rz == null
                    ? N.t('selq_pas_classe')
                    : manque != null
                      ? (manque === 1 ? N.t('selq_a_1') : N.t('selq_a_n', { n: manque }))
                      : N.t('selq_hors')}
                </span>}
              </motion.div>
            )}

            {/* SES GESTES, collés en bas : on ne doit pas chercher le bouton
                dans une liste de quarante noms. */}
            {conf && c && c.gestes.length > 0 && demanderReponse && (
              <div className="shrink-0 border-t border-border px-4 pt-3 pb-4 flex flex-col gap-2">
                {c.gestes.includes('confirme') && (
                  <button type="button" onClick={() => demanderReponse('confirme')}
                    className="w-full py-3 rounded-xl bg-primary text-background font-black tracking-widest text-xs uppercase">
                    {N.t('selc_btn_confirmer')}
                  </button>
                )}
                {c.gestes.includes('decline') && (
                  <button type="button" onClick={() => demanderReponse('decline')}
                    className="w-full py-2 text-muted-foreground text-xs underline underline-offset-2">
                    {N.t('selc_btn_decliner')}
                  </button>
                )}
                {c.gestes.includes('disponible') && (
                  <button type="button" onClick={() => demanderReponse('disponible')}
                    className="w-full py-3 rounded-xl bg-primary text-background font-black tracking-widest text-xs uppercase">
                    {N.t('selc_btn_dispo')}
                  </button>
                )}
                {c.gestes.includes('attente') && (
                  <button type="button" onClick={() => demanderReponse('attente')}
                    disabled={etatReponse === 'attente'}
                    className="w-full py-2 text-muted-foreground text-xs underline underline-offset-2 disabled:opacity-50">
                    {N.t('selc_btn_retirer')}
                  </button>
                )}
                {etatReponse && etatReponse !== 'attente' && (
                  <p className="text-center text-[11px] text-red-400">{N.t(etatReponse)}</p>
                )}
              </div>
            )}

            {onVoir && (
              <div className="shrink-0 px-4 pb-4">
                <button onClick={onVoir}
                  className="w-full py-3 rounded-xl bg-primary text-background font-bold tracking-widest text-xs uppercase">
                  {N.t('selq_champ')}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* --------------------------------------------------- la barre du classement */

/**
 * Où tracer la ligne de sélection dans le classement des duels.
 *
 * C'est la pièce qui manquait, et je la crois plus efficace que les deux
 * autres réunies : le joueur ne lit pas une règle, il se voit neuf lignes sous
 * une barre, avec une horloge en haut de l'écran. Une règle se comprend, une
 * position se ressent.
 *
 * Rend la clé de la ligne après laquelle tracer, ou `null` — et `null` veut
 * dire « ne trace rien », jamais « trace au hasard ». Trois raisons de ne rien
 * tracer, et chacune vaut mieux qu'une barre approximative :
 *
 *   - aucun championnat annoncé dans ce pays : il n'y a pas de sélection ;
 *   - la sélection est close : le classement du jour ne décide plus de rien ;
 *   - le dernier qualifié n'est pas dans les lignes visibles — le classement
 *     s'arrête aux 500 premiers du monde, et un pays peut avoir son 32e
 *     au-delà.
 *
 * La position vient du serveur (`barre`) et jamais d'un comptage local : voir
 * le champ dans `MaSelection`.
 *
 * `epreuve` est la discipline du classement affiché, et c'est une quatrième
 * raison de ne rien tracer : les niveaux ne sont pas partagés, une édition se
 * court sur UNE distance, et sa barre n'a de sens que dans le classement de
 * cette distance-là. Tracée dans celui du 400 m, la barre d'un championnat du
 * 100 m désignerait des gens qui ne courent pas — et le rang lu au-dessus
 * d'elle serait celui d'une autre course.
 */
export function useBarreSelection(rows: { name: string }[], epreuve?: string) {
  const s = useMaSelection();
  return React.useMemo(() => {
    if (!s || !s.edition || !s.pays || s.gele || !s.barre) return null;
    if (epreuve && s.epreuve && s.epreuve !== epreuve) return null;
    const visible = rows.some(r => r.name.trim().toLowerCase() === s.barre);
    if (!visible) return null;
    return { apres: s.barre, titre: SprinterApp.N.titreEdition(s) || s.titre, places: s.places, cloture: s.cloture,
             echelon: s.echelon || 'national' };
  }, [s, rows, epreuve]);
}

/** La ligne elle-même : un trait, un nom, un décompte. */
export function LigneSelection({ barre }: {
  barre: { titre: string | null; places: number; cloture: number | null; echelon?: string };
}) {
  const { N } = SprinterApp;
  const reste = decompte(barre.cloture);
  const quand = dateLocale(barre.cloture);
  const urgent = presse(barre.cloture);
  return (
    <motion.div {...FONDU} className="flex items-center gap-2 py-1.5 px-1 select-none">
      <span className="h-px flex-1 bg-primary/50" />
      <span className="flex flex-col items-center shrink-0">
        <span className="text-[8px] md:text-[9px] font-bold tracking-[0.2em] text-primary uppercase">
          {N.t('sel_barre')}
          {reste && <span className={`ml-1.5 ${urgent ? 'text-primary' : 'text-muted-foreground'}`}>
            {N.t('sel_ferme_dans', { n: reste })}
          </span>}
        </span>
        <span className="text-[8px] text-muted-foreground/80 text-center leading-tight">
          {N.t(barre.echelon === 'continental' ? 'sel_barre_desc_continental'
               : barre.echelon === 'mondial' ? 'sel_barre_desc_mondial' : 'sel_barre_desc',
               { t: barre.titre || '', n: barre.places })}
          {/* L'échéance datée sous la barre. C'est ici qu'un joueur compare sa
              ligne aux autres, donc c'est ici qu'il décide s'il a le temps
              d'aller chercher un duel — et « dans 8 j » ne suffit pas pour ça. */}
          {quand && <span className="block">{N.t('sel_le', { d: quand })}</span>}
        </span>
      </span>
      <span className="h-px flex-1 bg-primary/50" />
    </motion.div>
  );
}

/* ------------------------------------------------------------------ la scène */

const VUE = 'sprinter.selection.vue';

/** Les verdicts déjà montrés, par édition. */
function dejaVue(edition: string): boolean {
  try {
    const brut = localStorage.getItem(VUE);
    return !!brut && JSON.parse(brut).includes(edition);
  } catch { return false; }
}

function marquerVue(edition: string) {
  try {
    const brut = localStorage.getItem(VUE);
    const liste: string[] = brut ? JSON.parse(brut) : [];
    if (!liste.includes(edition)) liste.push(edition);
    // On ne garde que les dernières : une liste qui grandit sans fin dans le
    // stockage local finirait par ne plus tenir, et un verdict de l'an dernier
    // n'a plus à être retenu — l'édition qui le portait est terminée.
    localStorage.setItem(VUE, JSON.stringify(liste.slice(-12)));
  } catch { /* stockage refusé : la scène repassera, ce n'est pas grave */ }
}

/**
 * La scène du gel. Une fois par édition, et seulement s'il y a une nouvelle.
 *
 * « Y a-t-il une nouvelle » a une réponse exacte et gratuite : le serveur ne
 * garde en archive de clôture que les trente-deux retenus et les quelques
 * suivants. Donc après le gel, un `rang` non nul veut dire « tu étais dans la
 * zone où ça se jouait » — qualifié, ou battu de peu. Au-delà, le serveur
 * répond `null` et on n'affiche rien : « tu n'y es pas, 200e » n'est pas une
 * nouvelle, c'est du bruit, et la banderole le dit déjà pour qui veut le lire.
 *
 * Posée sur l'accueil et nulle part ailleurs. Interrompre quelqu'un qui vient
 * de lancer une course pour lui parler de samedi prochain, c'est lui prendre
 * la seule chose qu'il était venu faire.
 */
export function SceneSelection() {
  const state = useGameStore(s => s.state);
  const { N } = SprinterApp;
  const s = useMaSelection();
  const [ouvert, setOuvert] = useState(false);
  const decide = useRef<string | null>(null);

  useEffect(() => {
    if (state !== 'title') return;
    if (!s || !s.edition || !s.gele || s.rang == null) return;
    // Pendant la confirmation, la nouvelle n'est pas encore tombée : la
    // scène attend la liste officielle.
    if (s.phase === 'confirmation') return;
    if (decide.current === s.edition) return;
    decide.current = s.edition;
    if (dejaVue(s.edition)) return;
    setOuvert(true);
  }, [s, state]);

  const fermer = () => {
    if (s?.edition) marquerVue(s.edition);
    setOuvert(false);
  };
  // Le glissement depuis le bord gauche ferme le verdict, comme un clic a
  // cote : la selection est lue, on n'y revient pas.
  useRetour(fermer, ouvert);

  if (!s) return null;
  const dedans = !!s.retenu;

  return (
    <AnimatePresence>
      {ouvert && (
        <motion.div
          className="fixed inset-0 z-[62] flex items-center justify-center bg-black/90 backdrop-blur-md
                     pointer-events-auto px-[max(env(safe-area-inset-left),1rem)]
                     pr-[max(env(safe-area-inset-right),1rem)]"
          {...VOILE}
          onClick={fermer}
        >
          <motion.div
            {...PANNEAU}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className={`relative w-full max-w-sm rounded-3xl border-2 bg-card/95 p-6 md:p-8
                        flex flex-col items-center gap-3 text-center
              ${dedans
                ? 'border-primary/60 shadow-[0_0_60px_rgb(var(--primaire-rgb)/0.35)]'
                : 'border-white/20 shadow-[0_0_40px_rgba(0,0,0,0.6)]'}`}
          >
            {dedans && (
              // Le halo ne bat que pour la bonne nouvelle. Faire respirer un
              // cadre autour de « tu n'y es pas » serait célébrer l'échec.
              <motion.div
                aria-hidden
                className="absolute inset-0 rounded-3xl border-2 border-primary/50 pointer-events-none"
                animate={{ opacity: [0.15, 0.7, 0.15], scale: [1, 1.03, 1] }}
                transition={TRANSITION.battement}
              />
            )}

            <motion.div {...SURGISSEMENT}
              transition={{ ...RESSORT.trophee, delay: 0.1 }}>
              {dedans
                ? <Trophy className="w-10 h-10 text-primary" />
                : <Flag className="w-10 h-10 text-foreground/40" />}
            </motion.div>

            <span className="flex items-center gap-1.5">
              <Drapeau pays={s.pays} className="text-[13px]" />
              <span className="text-[9px] font-bold tracking-[0.25em] uppercase text-muted-foreground">
                {N.titreEdition(s) || N.t('sel_titre')}
              </span>
            </span>

            <h2 className={`text-3xl md:text-4xl font-black font-display tracking-tight uppercase
              ${dedans ? 'text-primary' : 'text-foreground'}`}>
              {dedans ? N.t('sel_dedans_fige') : N.t('sel_dehors_fige')}
            </h2>

            <div className="h-1 w-2/3" style={{ backgroundColor: dedans ? 'var(--primary)' : 'rgba(255,255,255,0.2)' }} />

            {/* Le fait, nu. Une série et une heure pour qui court, un rang pour
                qui ne court pas — et dans les deux cas quelque chose de vrai
                plutôt qu'un encouragement. */}
            {dedans ? (
              <motion.div {...retarde(MONTEE, 0.25)} className="flex flex-col gap-1">
                {s.course && (
                  <span className="font-black font-display text-2xl md:text-3xl text-foreground">
                    {maCourse(s.course)}
                  </span>
                )}
                {s.course && heureLocale(s.course.at) && (
                  <span className="text-sm font-bold text-primary">
                    {N.t('sel_convoque', { n: heureLocale(s.course.at) })}
                  </span>
                )}
                <span className="text-[11px] text-muted-foreground mt-1">
                  {s.course && courue(s.course)
                    ? N.t('sel_courue', { c: maCourse(s.course) })
                    : s.course && s.course.phase !== 'series'
                      ? N.t('sel_qualifie')
                      : aBientot(s.course ? s.course.at : null)}
                </span>
              </motion.div>
            ) : (
              <motion.div {...retarde(MONTEE, 0.25)} className="flex flex-col gap-1">
                <span className="font-black font-display text-2xl md:text-3xl text-foreground">
                  {N.t('sel_tu_es', { r: N.ord(s.rang || 0) })}
                </span>
                {/* Avec la confirmation, ce n'est plus le classement qui a
                    tranché pour qui était dans la zone : c'est sa réponse, ou
                    son rang en liste d'attente. « Il te manque 0 places »
                    disait l'inverse de ce qui s'est passé. */}
                <span className="text-sm font-bold text-foreground/70">
                  {s.statut === 'forfait' ? N.t('selc_forfait')
                    : s.statut === 'decline' ? N.t('selc_decline')
                    : (s.statut === 'attente' || s.statut === 'disponible') && s.rangAttente != null
                      ? N.t('selc_attente', { r: N.ord(s.rangAttente) })
                    : s.manque === 1
                      ? N.t('sel_manque_1')
                      : N.t('sel_manque_n', { n: s.manque ?? 0 })}
                </span>
                <span className="text-[11px] text-muted-foreground mt-1">
                  {N.t('sel_prochaine')}
                </span>
              </motion.div>
            )}

            <button
              onClick={fermer}
              className={`mt-2 w-full py-3 rounded-xl font-bold tracking-widest text-xs uppercase
                ${dedans
                  ? 'bg-primary text-background'
                  : 'bg-white/10 text-foreground hover:bg-white/15 transition-colors'}`}
            >
              {N.t('champ_continue')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

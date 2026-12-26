import React, { useEffect, useRef, useState } from 'react';
import { SprinterApp, useGameStore } from '@/game/engine';
import { motion } from 'motion/react';
import { MONTEE, SURGISSEMENT } from '@/lib/mouvement';
import { Ghost, Loader2, Copy, Check, MessageCircle, MessageSquare, Share2, Globe2, Swords, Radio, RotateCcw, ImageDown, Film, ChevronRight } from 'lucide-react';
import { ligneCadence } from '@/game/cadence';
import {
  getSavedName, saveName, qualifyingRaces, submitRaceRecord, raisonDe, NO_RUN_MS,
  type RaceKey, type RaceOutcome,
} from '@/game/leaderboard';
import { garder, oublier } from '@/game/record-attente';
import { MascotteFin } from '@/components/MascotteFin';
import { primeTopNames } from '@/game/engine';
import {
  createChallenge, challengeLink,
  messageDefi, defierUnAmi, copierTexte, whatsappUrl, smsUrl, type RaisonDuel,
} from '@/game/challenge';
import { toast } from '@/hooks/use-toast';
import { lancerLeDefiDeLaCamera } from '@/game/defi-camera';
import { noterDefi } from '@/game/journal-defis';
import { envoyerLeDuel, surDuelParti, raisonDuel, estGarde, type DuelAEnvoyer } from '@/game/duel-attente';
import { pushReprise } from '@/game/history';
import { feterRecordPerso } from '@/game/fete';
import { feteDuRecordOuverte } from '@/game/canal';
import { DuelRanking } from './DuelRanking';
import { ChoixAdversaires, type CibleDefi } from './ChoixAdversaires';
import { nomDuRang, Flamme, Approche, ComboBreak } from '@/components/Insignes';
import { cleDiscipline, nomDiscipline } from '@/game/duels';
import { pique, boost, relance } from '@/game/piques';
import { LaisserUnMot, LireLeMot } from './MotDuel';
import { motDuDirect } from '@/game/mot';
import type { DuelIssue } from '@/game/duels';
import { DUELS_OUVERTS } from '@/game/duels';
import { RECOMMENCER_OUVERT, SERIE_OUVERTE } from '@/game/canal';
import { verrouDeReprise, fauxDepartEstUneDefaite } from '@/game/reprise';
import { useTenirDansLEcran } from '@/hooks/use-tenir-dans-lecran';
import { partager as partagerAffiche, type Sortie } from '@/game/affiche';
import { compteARebours, type Sortie as SortieVideo } from '@/game/review';
import { useFilmDeLaCourse, partagerLeFilm } from '@/game/film-course';
import { EcartRecord } from './RecordPerso';
import { mesPointsDe, tournoiLance, type PointsDuel, type ResultatTournoi } from '@/game/live';
import { RevancheDirecte } from './RevancheDirecte';
import { RevanchePub, useRevancheRachetable } from './RevanchePub';
import { Reprises, repriseOfferte } from './Reprises';
import { usePieces, PIECES_OUVERTES } from '@/game/pieces';
import { pubPossible, PUBS_PAR_CARRIERE } from '@/game/pub';
import { garderLeFauxDepart, oublierLeFauxDepart, envoyerLeFauxDepartEnAttente } from '@/game/dsq-attente';
import { BlocTournoi } from './TournoiDirect';
import { PastilleFFA, LigneNiveauFFA } from '@/components/NiveauFFA';
import { pointsFFA, ligneBaremeFFA } from '@/game/bareme-ffa';
import { voterRevanche, useSalonDirect } from '@/game/salon-direct';
import { nomDeManche, maPlace } from '@/game/tournoi-direct';

/**
 * Chrono envoye au serveur apres une elimination au faux depart. Le duel se
 * tranche en comparant deux totaux : un abandon doit perdre, et cette marque
 * — la meme qui signale ailleurs une ligne sans course derriere elle — le dit
 * sans ajouter de colonne. C'est aussi la borne haute que le serveur accepte :
 * au-dela il rejette l'envoi, et le duel resterait ouvert alors qu'il est
 * bel et bien perdu.
 */
const DSQ_MS = NO_RUN_MS;

/** Chrono ou abandon, sans jamais appeler toFixed sur un null. */
function fmt(v: number | null | undefined, dnf: string) {
  return v == null ? dnf : `${v.toFixed(2)} s`;
}

/**
 * Le defi qu'on vient de lancer entre au journal.
 *
 * Sans nom quand le code part sans destinataire : la ligne dit alors « defi
 * lance », et c'est honnete — on ne sait pas encore qui le relevera. Le nom
 * arrivera avec l'issue, qui reprend la meme cle.
 */
function noterDefiLance(id: string, nom: string, epreuves: string[]) {
  noterDefi({
    cle: `defi:${id}`, genre: 'defi', sens: 'lance', etat: 'attente',
    nom, epreuves,
  });
}

export function OneShotEndScreen() {
  const runTime = useGameStore(s => s.runTime);
  const runSplits = useGameStore(s => s.runSplits);
  const shotRaces = useGameStore(s => s.shotRaces);
  const ghostName = useGameStore(s => s.ghostName);
  const ghostTime = useGameStore(s => s.ghostTime);
  const challenge = useGameStore(s => s.challenge);
  const falseOut = useGameStore(s => s.falseOut);
  const liveOn = useGameStore(s => s.liveOn);
  const liveNom = useGameStore(s => s.liveNom);
  const liveResultat = useGameStore(s => s.liveResultat);
  const liveDuel = useGameStore(s => s.liveDuel);
  const liveMot = useGameStore(s => s.liveMot);
  const player = useGameStore(s => s.player);
  const { N, RACES } = SprinterApp;

  // Ce qui depasse est reduit, pas cache — voir le crochet.
  const { cadre, contenu, echelle, hauteur, remplir, largeur } = useTenirDansLEcran(0.6, 1, true);   // 07/11 : plus d'etalement, des ecarts reguliers comme les autres fins

  const [name, setName] = useState(getSavedName());
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  /**
   * Les destinataires du defi : celui choisi avant la course (TOP 500), plus
   * ceux qu'on coche ici. `prevenus` est ce que le serveur a vraiment joint.
   */
  const [cibles, setCibles] = useState<CibleDefi[]>(() => {
    // plusieurs adversaires choisis d'un coup dans les duels : tous recoivent le fantome
    const plusieurs = SprinterApp.G.challengeTargets as CibleDefi[] | null;
    if (plusieurs?.length) return plusieurs.map(c => ({ ...c }));
    const t = SprinterApp.G.challengeTarget as { scoreId: number; name: string } | null;
    if (t) return [{ name: t.name, scoreId: t.scoreId }];
    // venu des duels sans ligne au TOP 500 : le serveur le retrouve par son nom
    const nom = SprinterApp.G.defiSansCible as string | null;
    return nom ? [{ name: nom }] : [];
  });
  const [prevenus, setPrevenus] = useState<string[] | null>(null);
  const [choisir, setChoisir] = useState(false);
  const [err, setErr] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [sent, setSent] = useState(false);
  // Retient le defi deja envoye, pas un simple booleen : si l'ecran survit
  // au passage d'un defi au suivant, un booleen bloquerait le second envoi.
  const submitted = useRef<string | null>(null);
  /** La revanche deja envoyee — evite un doublon si l'ecran se rejoue. */
  const revancheEnvoyee = useRef<string | null>(null);
  /**
   * Le nom de celui a qui la revanche vient de partir.
   *
   * Il double `G.revanche`, et il le faut : G est vide des l'envoi — sans quoi
   * la course suivante repartirait vers le meme adversaire — et l'ecran
   * perdrait a la seconde meme sa confirmation, pour se rabattre sur « DEFIER
   * UN AMI » alors que le defi vient de partir tout seul.
   */
  const [revancheFaite, setRevancheFaite] = useState<string | null>(null);
  /** Qui l'on visait, meme si le serveur n'a finalement touche personne. */
  const [revancheVise, setRevancheVise] = useState<string>('');
  // Issue du duel telle que le serveur l'a tranchee. Elle ne depend pas du
  // chrono affiche ici : c'est lui qui fait foi, et il ne se rejoue pas.
  const [duel, setDuel] = useState<DuelIssue | null>(null);
  const [duelEnCours, setDuelEnCours] = useState(!!challenge);
  /** L'envoi du resultat a rate, et pourquoi. Il attend alors sur l'appareil (duel-attente.ts). */
  const [duelRate, setDuelRate] = useState<RaisonDuel | null>(null);
  const duelAEnvoyer = useRef<DuelAEnvoyer | null>(null);
  const [voirDuels, setVoirDuels] = useState(false);
  /**
   * Ou en est l'image de la course.
   *
   * Quatre etats et pas un booleen « en cours » : ce qui arrive au bout n'est
   * pas toujours le meme geste. Sur un telephone l'image part dans une
   * application, sur un ordinateur elle se range dans les telechargements, et
   * annoncer « envoye » a quelqu'un qui vient de recevoir un fichier est le
   * genre de petit mensonge qui se voit tout de suite.
   */
  const [affiche, setAffiche] = useState<'repos' | 'fabrique' | Sortie>('repos');

  /**
   * LA VIDEO DE LA COURSE, A COTE DE L'IMAGE.
   *
   * Les deux repondent a la meme envie et ne se remplacent pas : l'image se
   * republie et se lit d'un coup d'oeil, la video montre la course. On les
   * propose donc ensemble, sous le meme titre.
   *
   * Elle n'a rien a fabriquer au moment du clic — elle a ete tournee PENDANT
   * la course, image par image, par le crochet pose a la racine (voir
   * game/film-course.ts). Le bouton ne fait que la faire sortir, et c'est ce
   * qui explique tout le reste de son comportement : une image ratee se
   * refabrique, une video partie ne revient pas.
   */
  const film = useFilmDeLaCourse();
  const [video, setVideo] = useState<SortieVideo | null>(null);
  // La phrase de resultat ne se joue qu'une fois par defi.
  const sonne = useRef(false);

  // Les chronos d'un one shot ou d'un defi valent ceux de la carriere : un
  // 100 m reste un 100 m. On les propose donc au TOP 500, epreuve par epreuve
  // dans la categorie PAR COURSE, et seulement ceux qui y entrent vraiment.
  const [outcomes, setOutcomes] = useState<RaceOutcome[] | null>(null);
  const [topName, setTopName] = useState(getSavedName());
  const [topStatus, setTopStatus] = useState<'checking' | 'idle' | 'sending' | 'done' | 'error'>('checking');
  // Les traces du programme, relevees au montage : chacune est la preuve du
  // chrono de meme rang dans runSplits, et part avec lui au classement.
  const [traces] = useState<number[][]>(() =>
    (SprinterApp.G.shotTraces || []).map((t: unknown) => (Array.isArray(t) ? t.slice() : [])));

  useEffect(() => {
    let cancelled = false;
    qualifyingRaces(shotRaces as RaceKey[], runSplits)
      .then(list => {
        if (cancelled) return;
        setOutcomes(list);
        const aEnvoyer = list.filter(o => o.beatsOwn);
        if (!aEnvoyer.length) { setTopStatus('done'); return; }
        // Nom deja connu : on enregistre sans rien demander. Un chrono qui
        // ameliore son propre record n'a aucune raison d'attendre un clic,
        // et c'est deja ce que fait la carriere.
        const nom = getSavedName().trim();
        if (nom) envoyer(nom, aEnvoyer);
        else setTopStatus('idle');
      })
      .catch(() => { if (!cancelled) { setOutcomes([]); setTopStatus('error'); } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const envoyer = async (nom: string, liste: RaceOutcome[]) => {
    saveName(nom);
    setTopStatus('sending');
    // Un refus sur une epreuve ne doit ni faire tomber les suivantes, ni
    // emporter le chrono avec lui : chacune est tentee pour elle-meme, et
    // celles qui echouent sont gardees pour un prochain envoi. Un `for` qui
    // laisse filer la premiere erreur abandonnait les deux dernieres courses
    // d'un one shot a cause de la premiere.
    let refuse = false;
    for (const t of liste) {
      try {
        await submitRaceRecord(t.race, nom, t.ms, traces[t.index]);
        oublier(t.race);
      } catch (e) {
        garder(t.race, t.ms, nom, raisonDe(e), traces[t.index]);
        refuse = true;
      }
    }
    primeTopNames();            // le plateau des Jeux mondiaux se met a jour
    setTopStatus(refuse ? 'error' : 'done');
  };

  // Seuls les chronos qui ameliorent le record personnel sont envoyes : le
  // serveur ecarterait les autres de toute facon.
  const tops = (outcomes || []).filter(o => o.beatsOwn);

  /**
   * LES CONFETTIS SONT DEMANDES ICI, ILS NE TOMBENT PLUS ICI.
   *
   * Le TOP 500 se mesure chez le serveur, et un record personnel battu hors
   * ligne — ou en carriere, qui ne passe jamais par cet ecran — ne ferait
   * voler aucun papier s'il fallait etre sur cet ecran pour le voir. Le calque
   * de la fete ecoute les deux sources et n'en monte qu'une toile ; celle-ci
   * reste la sienne pour le TOP 500, la seule que le moteur, seul sur
   * l'appareil, ne peut pas juger.
   */
  //
  // PAS DE RECORD SANS CHRONO A BATTRE. `beatsOwn` vaut vrai quand le serveur
  // ne connait encore aucun chrono de l'appareil (premiere course, ou
  // fetchMyRank en echec) : c'est juste pour l'envoi, faux pour la fete. Seul
  // un chrono qui bat un chrono existant fait tomber les confettis.
  const battus = tops.filter(o => o.ownMs !== null && o.ms < o.ownMs).length;
  useEffect(() => {
    if (feteDuRecordOuverte() && battus > 0) feterRecordPerso(player);
  }, [battus, player]);
  const kept = (outcomes || []).filter(o => !o.beatsOwn);

  const handleSaveTop = () => {
    const finalName = topName.trim();
    if (!finalName || !tops.length) return;
    envoyer(finalName, tops);
  };

  const cible = cibles.length ? { name: cibles.map(c => c.name).join(', ') } : null;
  const sansCible = SprinterApp.G.defiSansCible as string | null;

  // Message envoye a l'ami : epreuve, chrono realise, lien direct (src=share).
  const fr = N.getLang() === 'fr';
  const msg = code ? messageDefi(code, shotRaces, runTime * 1000, fr) : '';

  /**
   * DEFIER UN AMI : la feuille de partage du telephone (Instagram, WhatsApp,
   * Discord, TikTok… tout ce qui est installe), sinon le message copie et un
   * toast qui dit ou le coller. Un « copie » silencieux, dans un navigateur
   * integre, laisse croire que le bouton n'a rien fait.
   */
  const partagerLeDefi = async (id: string) => {
    const issue = await defierUnAmi(messageDefi(id, shotRaces, runTime * 1000, fr));
    if (issue === 'copie') {
      toast({ title: N.t('defi_ami_copie_titre'), description: N.t('defi_ami_copie_texte') });
    } else if (issue === 'echec') {
      toast({ title: N.t('defi_ami_echec_titre'), description: N.t('defi_ami_echec_texte', { c: id }) });
    }
  };

  const ghostSplits: number[] = (SprinterApp.G.ghostSplits || []) as number[];
  const topVisible = tops.length > 0 && topStatus !== 'checking' && topStatus !== 'done';
  const complete = runSplits.length === shotRaces.length && runSplits.every(s => s != null);

  /**
   * Fabrique l'image de la course et la fait sortir de l'application.
   *
   * Elle ne demande ni code, ni adversaire, ni nom : le partage textuel qui
   * vit plus bas a besoin d'un defi cree, celui-ci n'a besoin que d'un chrono.
   * C'est la raison d'etre du bouton — un joueur qui vient de courir seul
   * n'avait jusqu'ici rien a montrer.
   */
  async function partagerMaCourse() {
    setAffiche('fabrique');
    const sortie = await partagerAffiche({
      chronoMs: runTime * 1000,
      epreuves: shotRaces,
      nom: name || undefined,
      // Le fantome ne s'affiche que s'il a vraiment couru : `ghostTime` vaut
      // zero hors d'un defi, et un ecart calcule dessus annoncerait une
      // avance de neuf secondes sur personne.
      fantomeNom: aFantome ? ghostName : undefined,
      fantomeMs: aFantome ? ghostTime * 1000 : null,
      battus: battusDeLaCourse(),
    });
    setAffiche(sortie);
    // L'aveu revient au repos tout seul : ce n'est pas un etat durable, et un
    // « image enregistree » qui reste affiche jusqu'a la course suivante finit
    // par parler d'un fichier que le joueur a oublie.
    setTimeout(() => setAffiche('repos'), 3200);
  }
  /**
   * Fait sortir la video de l'application.
   *
   * Pas d'etat « en cours » : il n'y a rien a fabriquer, la feuille de partage
   * s'ouvre dans la foulee du clic. Et pas de retour au repos apres trois
   * secondes comme pour l'image : ce que le bouton dit ensuite n'est pas un
   * accuse de reception qui s'efface, c'est l'etat du film — il est parti, et
   * il ne reviendra pas.
   */
  async function partagerLaVideo() {
    setVideo(await partagerLeFilm());
  }

  /**
   * La distance ou ce duel a compte.
   *
   * Elle sert aux annonces de montee et de descente, qui ne veulent plus rien
   * dire sans elle : les niveaux ne sont pas partages, on monte sur 400 m et
   * pas partout. Le serveur la dit quand il repond ; sinon c'est la course
   * qu'on vient de faire, ce qui revient au meme et tient meme hors ligne.
   */
  const disciplineCourue = nomDiscipline(cleDiscipline(shotRaces as string[]));

  const beaten = !!challenge && complete && runTime < ghostTime;
  /**
   * Un fantome a-t-il couru dans ce couloir ?
   *
   * Ce n'etait pas la meme question que « suis-je dans un defi », et les
   * confondre coutait tout l'ecran de la revanche : elle se court desormais
   * contre le fantome du vainqueur, hors de tout defi — l'ecran comparait donc
   * deux chronos qu'il refusait d'afficher l'un a cote de l'autre.
   *
   * `ghostTime` ne vaut plus zero que quand personne n'a couru : le one shot
   * ordinaire, le TOP 500, la course en direct le remettent a zero au depart.
   */
  const aFantome = ghostTime > 0;
  // Un duel contre le fantome d'un coureur du duel des marques (DuelMarques.tsx) :
  // RECOMMENCER le redefie au lieu de repartir seul.
  const duelMarquesFantome = aFantome && !!(SprinterApp.G.shotOpts as any)?.duelMarques;

  /**
   * Cette course venge un duel perdu, si `revancheId` est pose.
   *
   * `revancheMs` est le chrono qu'il fallait battre — celui qui nous a battus
   * la premiere fois. Tant qu'on ne l'a pas battu, le defi ne part pas : on
   * ne derange pas quelqu'un avec un temps moins bon que le sien. C'est la
   * seule condition ; les points du duel qu'on venge restent perdus, la
   * revanche n'efface rien, elle ouvre juste une seconde manche.
   */
  const revancheId = SprinterApp.G.revancheId as string | null;
  const revancheNom = SprinterApp.G.revanche as string | null;
  const revancheMs = (SprinterApp.G.revancheMs as number) || 0;
  const revancheBattue = !!revancheId && !falseOut && complete && runTime * 1000 < revancheMs;
  // Faux depart dans une revanche : une pub ou des pieces la rendent (RevanchePub.tsx).
  const revancheRachetable = useRevancheRachetable(revancheId);

  /**
   * LE FAUX DEPART SE RACHETE (l'auteur, 10/11/2026 : « pareil pour tous les
   * faux departs du jeu sauf en championnat »). Une pub (PUBS_PAR_CARRIERE par
   * one shot) ou des pieces reprennent l'epreuve du faux depart, les chronos
   * d'avant gardes (reprendreOneShot du moteur).
   *
   * Seulement la ou RECOMMENCER ne rend pas deja la meme chose gratuitement :
   * un enchainement de plusieurs epreuves, un duel, un fantome. Jamais en
   * direct (les autres n'attendent pas) ni en championnat. La revanche a son
   * propre bloc (RevanchePub), le duel des marques recommence deja contre son
   * fantome.
   */
  const pieces = usePieces();
  const repriseOS = falseOut && !liveOn && !SprinterApp.G.champDirect && !revancheId
    && !(SprinterApp.G.shotOpts as any)?.duelMarques && SprinterApp.G.fauxDepartIdx != null
    && (shotRaces.length > 1 || !!challenge || ghostTime > 0);
  const parcoursOS = repriseOS ? String(SprinterApp.G.shotRunId || '') : '';
  const repriseOSOfferte = repriseOS && repriseOfferte(pieces, {
    parcours: parcoursOS, achetes: SprinterApp.G.shotRepAchats || 0,
    pubs: SprinterApp.G.shotRepPubs || 0, pubsMax: PUBS_PAR_CARRIERE,
  });
  /**
   * UN DUEL PERDU SUR FAUX DEPART ATTEND QUE LE JOUEUR RENONCE avant de partir
   * chez l'adversaire (dsq-attente.ts). Decide sur ce qui PEUT etre offert —
   * pub possible ou pieces ouvertes — et pas sur le solde, qui arrive apres :
   * sans quoi la defaite partirait avant que le bouton n'apparaisse.
   */
  const [renonce, setRenonce] = useState(false);
  const dsqGarde = useRef(false);
  const reprisLeDuel = useRef(false);
  const duelEnSuspens = !!challenge && repriseOS && !renonce && (pubPossible() || PIECES_OUVERTES);
  const reprendreLeOneShot = (parPub: boolean) => {
    if (dsqGarde.current) { reprisLeDuel.current = true; oublierLeFauxDepart(); }
    SprinterApp.reprendreOneShot(parPub);
  };
  // Quitter l'ecran sans racheter ni renoncer : la defaite part quand meme.
  useEffect(() => () => {
    if (dsqGarde.current && !reprisLeDuel.current) envoyerLeFauxDepartEnAttente();
  }, []);


  /** Envoie mon resultat ; rate, il reste garde et l'ecran le dit avec RÉESSAYER. */
  const envoyerMonDuel = () => {
    const d = duelAEnvoyer.current;
    if (!d) return;
    setDuelRate(null); setDuelEnCours(true);
    envoyerLeDuel(d)
      .catch(e => { if (duelAEnvoyer.current === d) setDuelRate(raisonDuel(e)); })
      .finally(() => { if (duelAEnvoyer.current === d) setDuelEnCours(false); });
  };
  // Le resultat arrive par ici, qu'il parte a l'arrivee, par RÉESSAYER, ou tout seul au retour du reseau.
  useEffect(() => surDuelParti((id, r) => {
    if (id !== duelAEnvoyer.current?.id) return;
    setSent(true); setDuel(r.duel || null); setDuelRate(null);
  }), []);

  // Defi en cours : on envoie le resultat une seule fois, des l'arrivee.
  // Un faux depart eliminatoire s'envoie aussi — c'est une defaite, pas une
  // course qui n'a pas eu lieu, et l'adversaire doit toucher ses points.
  useEffect(() => {
    if (!challenge || submitted.current === challenge.id || (!complete && !falseOut)) return;
    // Faux depart rachetable : la defaite attend que le joueur y renonce.
    if (falseOut && duelEnSuspens) {
      garderLeFauxDepart({ id: challenge.id, name: getSavedName() || undefined });
      dsqGarde.current = true;
      return;
    }
    if (dsqGarde.current) { oublierLeFauxDepart(); dsqGarde.current = false; }
    submitted.current = challenge.id;
    setDuel(null); setSent(false); sonne.current = false;
    duelAEnvoyer.current = {
      id: challenge.id,
      totalMs: falseOut ? DSQ_MS : runTime * 1000,
      splits: falseOut ? [] : runSplits.map(s => (s || 0) * 1000),
      name: getSavedName() || undefined,
      // Ma course devient a son tour un fantome : celui que l'adversaire
      // aura a courir s'il perd et prend sa revanche. Un faux depart n'a
      // rien enregistre, et il n'y a rien a faire courir.
      traces: falseOut ? [] : (SprinterApp.G.shotTraces || []),
      adversaire: challenge.owner_name || '',
      epreuves: shotRaces,
    };
    envoyerMonDuel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge && challenge.id, complete, falseOut, duelEnSuspens]);

  // La musique du resultat. Elle ne part qu'une fois l'issue connue : jouer
  // une fanfare avant de savoir qui a gagne serait pire que le silence.
  // Apres un faux depart la phrase de defaite a deja retenti pendant la
  // cinematique, on ne la rejoue pas.
  useEffect(() => {
    if (!duel || sonne.current || falseOut) return;
    sonne.current = true;
    SprinterApp.Audio_.cue(duel.issue === 'opponent' ? 'fanfare'
                         : duel.issue === 'draw' ? 'win' : 'dirge');
  }, [duel, falseOut]);

  /**
   * Envoie la revanche toute seule, des que le chrono la bat.
   *
   * On n'attend pas un clic : la promesse du bouton « PRENDRE MA REVANCHE »
   * etait justement de ne plus avoir a recopier un code. Rien ne part si le
   * chrono ne bat pas `revancheMs` — le champ reste vide, et le bouton de
   * relance, plus bas, laisse retenter sans avoir perdu la trace de qui l'on
   * venge.
   *
   * Consommee des l'envoi : sans quoi une nouvelle course lancee depuis cet
   * ecran — un defi different, ou un fantome du TOP 500 — se retrouverait
   * elle aussi adressee a l'adversaire d'une revanche deja partie.
   */
  useEffect(() => {
    if (!revancheId || revancheEnvoyee.current === revancheId) return;
    if (!complete && !falseOut) return;          // la course n'est pas finie
    if (falseOut || !revancheBattue) return;      // pas battu : rien ne part
    revancheEnvoyee.current = revancheId;
    (async () => {
      setBusy(true); setErr(false);
      try {
        // LE DEFI DE LA CAMERA D'ABORD. Elle en a pose un a l'arrivee, et
        // c'est son code qui est ecrit sur le carton de fin du film. En creer
        // un second ici donnerait deux codes pour une seule course — celui
        // qu'on voit dans la video, et celui qui est parti a l'adversaire. On
        // lance donc celui qui existe, et on ne retombe sur la creation que
        // s'il n'y en a pas (hors ligne a l'arrivee, course qui ne pouvait pas
        // faire un defi).
        const { id, cible: prevenu } =
          await lancerLeDefiDeLaCamera({ name: name.trim() || undefined, revancheDe: revancheId })
          ?? await createChallenge({
            races: shotRaces as ('100' | '200' | '400')[],
            levelIdx: SprinterApp.G.shotLevel,
            totalMs: runTime * 1000,
            splits: runSplits.map(s => (s || 0) * 1000),
            traces: SprinterApp.G.shotTraces || [],
            name: name.trim() || undefined,
            revancheDe: revancheId,
          });
        setCode(id);
        noterDefiLance(id, prevenu || revancheNom || '', shotRaces);
        setRevancheVise(revancheNom || '');
        // On annonce « envoye a X » seulement si le serveur a bien touche
        // quelqu'un. Sinon le code existe et c'est tout : on le dira comme
        // tel, plutot que d'affirmer une remise qui n'a pas eu lieu.
        setRevancheFaite(prevenu || '');
        SprinterApp.G.revanche = null;
        SprinterApp.G.revancheId = null;
        SprinterApp.G.revancheMs = 0;
      } catch {
        setErr(true);
        revancheEnvoyee.current = null;           // le prochain rendu retentera
      } finally {
        setBusy(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revancheId, complete, falseOut, revancheBattue]);

  /**
   * Repartir sur la meme course, contre le meme fantome, hors du defi.
   *
   * Sert deux fois : au perdant d'un defi qui prend sa revanche, et a celui qui
   * la retente apres l'avoir ratee. Les options du depart sont reprises telles
   * quelles — c'est ce qui embarque la trace de l'adversaire, ses chronos et son
   * nom — moins le defi lui-meme, qui est joue et ne se rejoue pas.
   *
   * Les reconstruire a la main aurait donne une course qui ressemble a la
   * premiere : meme distance, mais plus de fantome. C'est ce que faisait le
   * bouton avant aujourd'hui, et la revanche se courait sur une piste vide.
   */
  const memeCourseSansLeDefi = () => {
    const opts = (SprinterApp.G.shotOpts || {}) as any;
    SprinterApp.startOneShot(shotRaces as any, {
      ...opts,
      levelIdx: opts.levelIdx == null ? SprinterApp.G.shotLevel : opts.levelIdx,
      challenge: null,
    });
  };

  /** Prendre sa revanche apres un duel perdu : le fantome qui vient de nous
   *  battre repart avec elle, sa trace est deja celle du defi couru. */
  const prendreLaRevanche = () => {
    if (!challenge) return;
    SprinterApp.G.revanche = challenge.owner_name;
    SprinterApp.G.revancheId = challenge.id;
    SprinterApp.G.revancheMs = challenge.total_ms;
    memeCourseSansLeDefi();
  };

  const handleCreate = async (): Promise<string | null> => {
    const finalName = name.trim();
    if (finalName) saveName(finalName);
    setBusy(true); setErr(false);
    try {
      // Le defi que la camera a pose a l'arrivee, s'il existe : c'est son
      // code qui est ecrit sur la video, et il n'y en a qu'un par course.
      // Voir `defi-camera.ts` — poser n'est pas lancer, et ce bouton est le
      // lancement.
      const ids = cibles.flatMap(c => (c.scoreId != null ? [c.scoreId] : []));
      const vise = {
        // le premier aussi en champ simple : un serveur plus ancien en joint au moins un
        targetScoreId: ids[0] ?? null,
        targetScoreIds: ids,
        targetNames: cibles.filter(c => c.scoreId == null).map(c => c.name),
      };
      const { id, cibles: joints } =
        await lancerLeDefiDeLaCamera({ name: finalName || undefined, ...vise })
        ?? await createChallenge({
          races: shotRaces as ('100' | '200' | '400')[],
          levelIdx: SprinterApp.G.shotLevel,
          totalMs: runTime * 1000,
          splits: runSplits.map(s => (s || 0) * 1000),
          traces: SprinterApp.G.shotTraces || [],
          name: finalName || undefined,
          ...vise,
        });
      setCode(id);
      setPrevenus(joints);
      noterDefiLance(id, joints.join(', ') || cibles.map(c => c.name).join(', '), shotRaces);
      return id;
    } catch {
      setErr(true);
      return null;
    } finally {
      setBusy(false);
    }
  };

  /**
   * Un seul appui : le code est cree, puis la feuille de partage s'ouvre
   * aussitot. Avant, il fallait « defier », attendre, puis choisir ou envoyer
   * — deux decisions la ou une suffit. Si le telephone refuse la feuille apres
   * l'aller-retour au serveur (iOS juge alors le geste trop ancien), le
   * message est copie et le toast le dit ; le bouton du dessous la rouvre
   * d'un geste neuf.
   */
  const creerEtPartager = async () => {
    const id = code || await handleCreate();
    if (id) await partagerLeDefi(id);
  };

  // Le code se dicte, le lien s'envoie : les deux servent, on propose les deux.
  const handleCopy = async (what: 'code' | 'link') => {
    try {
      const ok = await copierTexte(what === 'code' ? code : challengeLink(code, shotRaces, 'share'));
      if (!ok) return;
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // presse-papiers refuse : le code reste lisible et recopiable a la main
    }
  };

  // Course en direct : l'issue vient de la salle, pas du chrono local — c'est
  // elle qui a vu les arrivees.
  const live = !!liveOn && !!liveResultat;

  /**
   * A DEUX, la salle annonce le duel avec ses champs historiques : l'issue,
   * l'hote, l'invite. Au-dela, elle envoie un ordre d'arrivee — ce sont des
   * duels contre chacun, et c'est la place qui les raconte. Cet ecran lisait
   * pourtant `liveResultat.hote.id` sans condition — sur une piste a quatre,
   * six ou huit couloirs, la lecture echouait et emportait TOUT l'ecran de
   * fin. On ne voyait donc aucun resultat apres la course : pas une omission
   * d'affichage, une page qui tombait.
   */
  const duo = live && !!liveResultat.hote && !!liveResultat.invite;
  const monRole = duo && liveResultat.hote.id === liveResultat.moi ? 'hote' : 'invite';
  const liveNul = duo && liveResultat.issue === 'draw';
  const monMs = duo ? liveResultat[monRole].ms : 0;
  const sonMs = duo ? liveResultat[monRole === 'hote' ? 'invite' : 'hote'].ms : 0;

  /**
   * LES DEUX CHRONOS ET LEUR ECART, LISIBLES ENSEMBLE.
   *
   * Constate sur l'arrivee serree du 15 septembre : « 9.37 », « 9.35 », et
   * dessous « 0.01 s d'ecart ». Chaque nombre etait juste — 9 366 et 9 354 ms,
   * douze millisecondes d'ecart — mais arrondis chacun de son cote, ils ne se
   * soustrayaient plus : on lisait deux centiemes au-dessus d'un seul.
   *
   * Deux regimes, chacun coherent :
   *   - une arrivee serree (moins d'un dixieme, egalite comprise) se lit au
   *     millieme, comme le photo-finish qui vient de la trancher en course :
   *     9.366, 9.354, 0.012 ;
   *   - au-dela, au centieme, et l'ecart est la difference des deux chronos
   *     AFFICHES, pas celle des millisecondes : ce qu'on lit se soustrait.
   * Les centiemes sont arrondis a l'entier, pas par `toFixed`, qui arrondit
   * la representation binaire et peut rendre 9.36 pour 9 365 ms.
   */
  const centiemes = (ms: number) => Math.round(ms / 10);
  const duelAuMillieme = duo && Math.abs(monMs - sonMs) < 100;
  const chronoDuel = (ms: number) => duelAuMillieme
    ? (ms / 1000).toFixed(3) : (centiemes(ms) / 100).toFixed(2);
  const ecartDuel = duelAuMillieme
    ? (Math.abs(monMs - sonMs) / 1000).toFixed(3)
    : (Math.abs(centiemes(monMs) - centiemes(sonMs)) / 100).toFixed(2);

  /**
   * Les points que CETTE course a rapportes, de mon cote.
   *
   * La salle annonce chaque partant par son identifiant : on prend le sien,
   * sans avoir a traduire « hote » en « lanceur ». De deux a huit couloirs :
   * chaque paire de partants est un duel, et la salle en rend le total. Nul
   * tant qu'elle n'a rien annonce — l'ecriture au classement suit le verdict
   * de peu, mais elle le suit, et cet ecran est deja la quand elle arrive. Nul
   * aussi quand il n'y a rien a annoncer : seul sur la piste, pas de nom, ou
   * une revanche que le classement a deja tranchee.
   */
  const mesPoints: PointsDuel | null =
    live && liveDuel ? mesPointsDe(liveDuel, liveResultat.moi) : null;

  /** L'ordre d'arrivee, quand il y a plus de deux couloirs sur la piste. */
  const classement: Array<{ place: number; id: string; nom: string; ms: number; abandon?: boolean;
                            elimine?: boolean }> =
    (live && !duo && Array.isArray(liveResultat.classement)) ? liveResultat.classement : [];
  const maLigne = classement.find(x => x.id === liveResultat?.moi) || null;
  /**
   * Un chrono de l'ordre d'arrivee, au centieme — et au millieme seulement
   * quand un voisin affiche le meme centieme sans avoir le meme temps. C'est
   * la regle des resultats d'athletisme : deux coureurs a « 9.35 » classes
   * 1er et 2e se lisaient comme une erreur, 9.351 et 9.354 comme un
   * photo-finish. Une vraie egalite partage la place (la salle la rend ainsi)
   * et n'a pas besoin de millieme pour se comprendre.
   */
  const chronoClasse = (i: number) => {
    const l = classement[i];
    const voisinSerre = [classement[i - 1], classement[i + 1]].some(v =>
      v && !v.abandon && v.ms !== l.ms && centiemes(v.ms) === centiemes(l.ms));
    return voisinSerre ? (l.ms / 1000).toFixed(3) : (centiemes(l.ms) / 100).toFixed(2);
  };
  // Le temps affiche en tete, en direct : le MEME nombre que la carte du duel
  // ou la ligne de l'ordre d'arrivee, et non le chrono local arrondi a part —
  // a une demi-milliseconde pres d'un demi-centieme, les deux arrondis ne
  // tombaient pas du meme cote, et l'ecran affichait deux temps differents.
  const iMaLigne = maLigne ? classement.indexOf(maLigne) : -1;
  const tempsEnTete = duo && monMs > 0 ? chronoDuel(monMs)
    : iMaLigne >= 0 && !maLigne!.abandon ? chronoClasse(iMaLigne)
    : runTime.toFixed(2);

  /**
   * Ceux que cette course a devances, pour l'image qu'on partage.
   *
   * Une course en direct se court CONTRE quelqu'un, et l'affiche n'en disait
   * rien : elle montrait un chrono seul, comme un tour de piste joue dans son
   * coin. Nommer l'adversaire est ce qui transforme un resultat en recit.
   *
   * `function` et non `const` : elle est appelee au clic sur le bouton de
   * partage, qui est declare plus haut dans le fichier. Une constante fleche
   * n'existerait pas encore a cet endroit-la.
   *
   * Deux formes de course en direct, et une seule sortie :
   *   - le duo, ou l'adversaire est `liveNom` et son chrono `sonMs` ;
   *   - les couloirs multiples, ou le classement porte tout le monde.
   *
   * On ne rend QUE ceux qui sont derriere. Se vanter de gens qui vous ont
   * battu n'a pas de sens, et l'affiche n'a pas la place de tout montrer.
   */
  function battusDeLaCourse() {
    if (!live) return undefined;

    if (duo) {
      // Un nul ne devance personne, et perdre non plus.
      if (liveNul || !(monMs > 0) || !(sonMs > monMs)) return undefined;
      return [{ nom: liveNom || N.t('ghost_label'), ms: sonMs }];
    }

    if (!maLigne) return undefined;
    const derriere = classement
      .filter(l => l.id !== liveResultat.moi && l.place > maLigne.place)
      .map(l => ({ nom: l.nom, ms: l.abandon ? null : l.ms, abandon: !!l.abandon }));
    return derriere.length ? derriere : undefined;
  }

  /**
   * UN SEUL COULOIR : ce n'est plus une course, c'est un tour de piste seul.
   *
   * La salle rend le meme message qu'a huit — un ordre d'arrivee — et cet ecran
   * l'aurait affiche tel quel : « 1re sur 1 partants », un classement d'une
   * ligne, et un ton de victoire pour avoir battu personne. Rien de faux, et
   * rien qui veuille dire quelque chose. On repasse donc par l'affichage
   * ordinaire du one-shot : le chrono, les splits, le classement mondial —
   * c'est-a-dire tout ce que cette course-la avait vraiment en jeu.
   *
   * Deux sources, et il en faut deux. Le resultat de la salle tranche des
   * qu'il arrive ; mais cet ecran s'affiche AUSSI sans lui — un faux depart le
   * montre avant que la salle n'ait rendu son verdict — et c'est precisement
   * la qu'il ne faut pas annoncer un duel perdu a quelqu'un qui courait seul.
   * La piste, elle, sait tout de suite : un direct a un couloir n'a arme aucun
   * adversaire, `lives` y est vide.
   */
  const seul = !!liveOn && (liveResultat
    ? (!duo && classement.length <= 1)
    : ((SprinterApp.G.lives?.size || 0) === 0 && !SprinterApp.G.ghost));

  const liveGagne = duo
    ? ((monRole === 'hote' && liveResultat.issue === 'challenger') ||
       (monRole === 'invite' && liveResultat.issue === 'opponent'))
    : !!maLigne && maLigne.place === 1 && !maLigne.abandon;

  /**
   * LA RENCONTRE D'UN DUEL EN DIRECT, telle que la salle l'a rangee :
   * `LIVE-<salle>-<pistolet>`. C'est a elle que le vainqueur accroche son mot,
   * comme a un defi differe. A deux seulement — au-dela il n'y a pas UN perdant
   * a qui parler — et entre deux noms : un anonyme court, mais la salle
   * n'ecrit pas sa rencontre, et il n'y aurait rien ou poser le mot.
   */
  const nomme = (n?: string) => !!n && n.trim().toLowerCase() !== 'anonyme';
  const duelDirect = duo && !liveNul && liveResultat.course && liveResultat.code
      && nomme(liveResultat.hote?.nom) && nomme(liveResultat.invite?.nom)
    ? `LIVE-${String(liveResultat.code).toUpperCase()}-${liveResultat.course}` : null;
  /** Le mot que le vainqueur m'a laisse, s'il parle bien de cette course. */
  const motRecu = duelDirect && liveMot && liveMot.duel === duelDirect ? liveMot : null;

  /**
   * LE PERDANT VA CHERCHER LE MOT LUI-MEME.
   *
   * La salle le pousse dans la seconde — quand elle le peut. Le 14/10, en
   * production, des mots bien poses n'ont jamais ete vus du perdant : on ne
   * depend donc plus de ce seul chemin. Tant que cet ecran de defaite est
   * affiche, il releve le serveur toutes les quatre secondes, et s'arrete des
   * que le mot est la. Deux minutes au plus : le vainqueur ecrit dans la
   * foulee ou pas du tout, et la salle se referme a quatre-vingt-dix secondes.
   */
  const perdantDirect = !!duelDirect && !liveGagne;
  const aDejaLeMot = !!motRecu;
  useEffect(() => {
    if (!perdantDirect || aDejaLeMot || !duelDirect) return;
    let fini = false;
    const debut = Date.now();
    const relever = async () => {
      if (fini) return;
      const m = await motDuDirect(duelDirect);
      if (fini) return;
      if (m) {
        // Meme garde que la salle : un verdict plus recent a pu remplacer
        // celui-ci entre-temps.
        const r = SprinterApp.G.liveResultat;
        if (r && `LIVE-${String(r.code || '').toUpperCase()}-${r.course}` === m.duel) {
          SprinterApp.G.liveMot = m;
        }
        return;
      }
      if (Date.now() - debut < 120_000) minuteur = setTimeout(relever, 4000);
    };
    let minuteur: ReturnType<typeof setTimeout> = setTimeout(relever, 1500);
    return () => { fini = true; clearTimeout(minuteur); };
  }, [perdantDirect, aDejaLeMot, duelDirect]);

  /**
   * UNE MANCHE DE TOURNOI A ELIMINATION.
   *
   * Le verdict est celui d'une course a plusieurs, et l'ecran le lit comme tel
   * — l'ordre d'arrivee, les points. Mais ce qui compte n'est plus d'avoir
   * gagne : c'est de ne pas etre le dernier. Finir quatrieme sur six et passer
   * n'est pas une defaite, et le titre ne doit pas le dire en rouge. Trois
   * issues, donc : QUALIFIE, ELIMINE, et CHAMPION au bout de la finale.
   */
  const salon = useSalonDirect();
  const resTournoi: ResultatTournoi | null = live && liveResultat.tournoi ? liveResultat.tournoi : null;
  const sortiIci = !!resTournoi && resTournoi.elimines.includes(liveResultat.moi);
  const sacre = !!resTournoi && resTournoi.fini && resTournoi.champion?.id === liveResultat.moi;
  /** Ma place finale dans le tournoi, une fois sorti ou sacre. */
  const placeTournoi = resTournoi ? (sacre ? 1 : maPlace(salon?.dernierEtat?.tournoi, liveResultat.moi)) : null;
  /** Battu en finale : deuxieme, pas « elimine » comme les autres. */
  const finaliste = sortiIci && !!resTournoi?.fini && placeTournoi === 2;
  /** Le tournoi se court encore : on ne recourt pas seul au milieu. */
  const tournoiEnCours = tournoiLance(salon?.dernierEtat?.tournoi);

  // D'ou sort-on : d'une victoire, d'une defaite, ou de nulle part ?
  //
  // Sert au ton du bouton qui mene au classement, et a rien d'autre. Le duel
  // tranche par le serveur fait foi quand il est connu — « opponent », c'est
  // celui qui releve le defi, donc nous ; avant sa reponse on se rabat sur le
  // chrono local, qui dit deja la meme chose dans presque tous les cas.
  //
  // Un faux depart en duel est une defaite meme sans chrono : c'est justement
  // la ou la vanne tombe le mieux.
  const issue: 'gagne' | 'perdu' | null =
      live && !seul ? (liveGagne ? 'gagne' : liveNul ? null : 'perdu')
    : challenge ? (falseOut ? 'perdu'
                 : duel ? (duel.issue === 'opponent' ? 'gagne'
                         : duel.issue === 'draw' ? null : 'perdu')
                 : beaten ? 'gagne' : 'perdu')
    : null;

  // La phrase du bouton, tiree d'une graine stable : le code du defi quand il
  // y en a un, le chrono sinon. Elle ne doit pas changer pendant qu'on lit.
  const mots = issue ? relance(issue, challenge?.id || String(runTime)) : null;

  // Ce qui interdit de rejouer, ou rien. `code` est l'identifiant du defi cree
  // depuis cette course : sa presence dit que le chrono est parti. `revanche`
  // marque une course lancee depuis un duel — elle survit a une reprise, sans
  // quoi il suffirait de rejouer une fois pour sortir de la chaine.
  const etatCourse = {
    // Une course en direct emprunte toute la plomberie du one shot et finit
    // ici, sans defi recu ni envoye. Sans cette ligne elle passait entre les
    // autres verrous et proposait de rejouer un duel deja tranche par la
    // salle, contre quelqu'un qui a couru au meme instant.
    //
    // Sauf a un couloir : il n'y a alors personne en face, donc rien de
    // definitif et personne a qui perdre. C'est ce que dit le commentaire de
    // fauxDepartEstUneDefaite, et le laisser a `true` y aurait fait revenir
    // exactement le mensonge qu'il decrit — « eliminé, le duel est perdu »
    // affiche a quelqu'un qui courait seul.
    courseEnDirect: !!liveOn && !seul,
    defiRecu: !!challenge,
    defiEnvoye: !!code,
    fauxDepart: falseOut,
    chaineDeDuel: !!SprinterApp.G.revanche,
  };
  const verrou = verrouDeReprise(etatCourse);
  // Un faux depart ne fait perdre que s'il y a quelqu'un a qui perdre. Seul
  // sur la piste, il arrete la course et rien d'autre.
  const defaiteSeche = fauxDepartEstUneDefaite(etatCourse);

  const dnf = N.t('dnf_short');

  /**
   * L'IMAGE ET LE REPLAY, CHACUN A SES CONDITIONS.
   *
   * L'image annonce un chrono : sans course terminee, elle n'a rien a montrer,
   * et un faux depart n'en a pas — d'ou `!falseOut`.
   *
   * Le replay, lui, n'a besoin que d'un film. Une course en direct en a
   * toujours un — celui de TOUTE la course, la ou les autres ont couru. Et
   * depuis le 20/10/2026 un FAUX DEPART en garde un aussi : le depart manque se
   * partage (le crochet l'arrete au lieu de le jeter, voir film-course.ts), et
   * son carton sort sans chrono. On propose donc le replay des qu'il y a un
   * film — course terminee OU faux depart. Le film doit etre celui de CETTE
   * course : en direct, celui du direct, pas celui d'une course d'avant.
   */
  const aUnFilm = film.phase === 'enregistre' || film.phase === 'prete' ||
                  film.phase === 'rendue' || film.phase === 'expiree';
  const imageDispo = complete && !falseOut && runTime > 0;
  const replayDispo = aUnFilm && (liveOn ? film.genre === 'direct' : (imageDispo || falseOut));

  /**
   * LES POINTS D'UNE COURSE EN DIRECT, de deux a huit couloirs.
   *
   * La meme presentation que le bloc du defi, plus bas, parce que c'est le
   * meme classement et le meme bareme : le total des points, le changement de
   * division quand il y en a un, et la serie — qui s'allume, monte d'un cran,
   * ou casse. A plus de deux, une ligne de plus dit combien de partants on a
   * devances et combien nous ont devances : ce sont autant de duels.
   */
  const pointsDuDirect = (p: PointsDuel) => {
    const duels = p.duels || [];
    const gagnes = duels.filter(d => d.issue === 'gagne').length;
    const perdus = duels.filter(d => d.issue === 'perdu').length;
    return (
      <div className="flex flex-col items-center gap-1">
        <span className="font-mono font-black text-2xl md:text-3xl court:text-xl
                         tabular-nums text-foreground">
          {p.lp > 0 ? '+' : ''}{p.lp}
          <span className="text-xs font-normal ml-1 text-muted-foreground">
            {N.t('duel_lp')}
          </span>
        </span>
        {!duo && duels.length > 0 && (
          <span className="text-[11px] md:text-xs text-muted-foreground">
            {N.t('live_bilan', { v: gagnes, d: perdus })}
          </span>
        )}
        {/* Un changement de division est le seul moment ou le classement se
            raconte tout seul. */}
        {p.rang && (p.monte || p.descend) && (
          <span className={`text-[11px] md:text-xs font-bold tracking-widest
            ${p.monte ? 'text-emerald-400' : 'text-destructive'}`}>
            {N.t(p.monte ? 'duel_promu' : 'duel_relegue', {
              r: nomDuRang(p.rang.etage, p.rang.division),
              e: disciplineCourue,
            })}
          </span>
        )}
        {/* LA SERIE, comme apres un defi. Une course en direct est une suite
            de duels : la gagner allonge la flamme d'autant de partants
            battus, finir derriere quelqu'un l'eteint. Les deux nombres
            viennent de la salle, sans quoi une serie a zero apres zero se
            lirait comme une casse. */}
        {SERIE_OUVERTE && (
          (p.serie ?? 0) >= 1 ? (
            <span className="flex items-center gap-2">
              <Flamme serie={p.serie} taille="grand" />
              <Approche serie={p.serie} />
            </span>
          ) : (
            <ComboBreak serie={p.serie_avant} />
          )
        )}
      </div>
    );
  };

  return (
    <div ref={cadre} className="w-full h-full flex flex-col pointer-events-auto bg-black/90 backdrop-blur-md overflow-y-auto overflow-x-hidden px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
      {/* CENTRE QUAND IL Y A DE LA PLACE, ENTIER QUAND IL N'Y EN A PAS.

          `justify-center` faisait les deux mal : des que le contenu depassait,
          il debordait des DEUX cotes et le haut devenait inatteignable — le
          titre de l'ecran se retrouvait cent pixels au-dessus du premier pixel
          qu'on puisse faire defiler. On pouvait descendre, jamais remonter
          jusqu'a lui, et « DEFI REMPORTE » n'existait simplement plus.

          Les marges automatiques centrent aussi bien et s'effacent d'elles
          memes quand la place manque : rien ne sort de l'ecran par le haut. */}
      <div className="min-h-full flex flex-col items-center w-full">
        {/* La reduction vit sur ce calque-ci, et pas sur celui d'en dessous :
            l'animation d'entree anime deja son echelle, et deux transformations
            sur le meme element s'ecrasent l'une l'autre. La hauteur reservee
            est celle d'apres reduction, sans quoi le conteneur croirait
            deborder encore. */}
        {/* REMPLIR L'ECRAN QUAND IL RESTE DE LA PLACE.

            Deux regimes, et un seul drapeau pour en decider. Quand la
            reduction est a l'oeuvre — l'ecran est trop charge, on rapetisse —
            rien ne change : le bloc garde sa hauteur reservee et se centre,
            comme avant. Mais quand tout tient deja, le centrage laissait un
            vide en bas de l'ecran, d'autant plus grand depuis que le TOP 500
            ne s'affiche plus ici : le resultat flottait au milieu, avec un
            tiers de noir sous les boutons.

            Dans ce regime-la, la colonne s'etire sur toute la hauteur et
            repartit ce qu'il reste entre ses blocs. Rien ne grossit — un
            agrandissement deborderait par les cotes, la colonne occupe deja
            toute la largeur — c'est l'espace entre les blocs qui prend la
            place, ce qui est exactement ce qu'une affiche demande.

            Et seulement quand il ne manque pas grand-chose : c'est le crochet
            qui tranche, en comparant ce qu'il faut a ce qu'il y a. Un ecran a
            moitie vide qu'on etire ne se remplit pas, il se troue. */}
        <div className={`w-full flex flex-col items-center ${remplir ? 'flex-1' : 'my-auto'}`}
             style={{ height: hauteur ?? undefined }}>
        {/* LA LARGEUR EST RENDUE EN MEME TEMPS QU'ELLE EST PRISE.

            Une reduction agit sur les deux dimensions : celle qui faisait
            tenir l'ecran en hauteur le retirait aussi des bords, et les
            panneaux finissaient au milieu avec deux bandes noires autour.

            La colonne est donc posee PLUS LARGE que l'ecran — `1 / echelle`
            de la place — et la reduction la ramene pile dedans. Le point de
            reduction est ce qui fait tenir les deux : centre, le debordement
            est symetrique et se resorbe des deux cotes a la fois.

            `--tenir` sert la meme correction a la largeur maximale de la
            colonne, plus bas : sans elle, un ecran large garderait une
            colonne reduite pour rien. */}
        <div ref={contenu} className={`w-full flex flex-col items-center ${remplir ? 'flex-1' : ''}`}
             style={echelle < 1
               ? { width: largeur, transform: `scale(${echelle})`, transformOrigin: 'top center',
                   ...({ '--tenir': echelle } as Record<string, unknown>) }
               : undefined}>
        <motion.div {...SURGISSEMENT}
          className={`flex flex-col items-center largeur-tenue w-full
                     py-2 md:py-6 court:py-1 gap-2 md:gap-5 court:gap-0
                     colonnes-si-bas ${remplir ? 'flex-1 justify-between' : ''}`}>

          {/* la mascotte reagit a la course (MascotteFin) ; pas pendant un tournoi en direct.
              Un DUEL releve : c'est le rival qui reagit — il toise tant que le serveur n'a pas
              tranche, puis enrage si tu gagnes (issue « opponent »), te nargue si tu perds. */}
          {!resTournoi && <MascotteFin rival={!challenge ? undefined
            : !duel ? 'attente'
            : duel.issue === 'opponent' ? 'gagne' : duel.issue === 'draw' ? 'nul' : 'perdu'} />}

          <div className="flex flex-col items-center text-center gap-1 md:gap-2">
            {/* Titre en trois mots : tracking-tighter les collait en un seul
                bloc. On respire un peu et on garde le mot entier soude. */}
            <h1 className={`text-3xl sm:text-4xl md:text-[2.75rem] court:text-xl font-black font-display tracking-tight uppercase text-balance drop-shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.35)]
              ${resTournoi
                ? (sacre ? 'text-primary' : finaliste ? 'text-slate-200'
                   : sortiIci ? 'text-destructive' : 'text-emerald-400')
                : falseOut || (challenge && !beaten) || (live && !seul && !liveGagne && !liveNul)
                ? 'text-destructive' : live && !seul && liveGagne ? 'text-emerald-400' : 'text-primary'}`}>
              {resTournoi
                ? N.t(sacre ? 'tournoi_champion' : finaliste ? 'tournoi_finaliste'
                      : sortiIci ? 'tournoi_elimine' : 'tournoi_qualifie')
                : falseOut ? N.t('false_out')
                : live && !duo && !seul && maLigne
                  ? `${N.ord(maLigne.place)} ${N.t('live_sur', { n: classement.length })}`
                : live && !seul ? N.t(liveGagne ? 'live_won' : liveNul ? 'live_tie' : 'live_lost')
                : challenge ? N.t(beaten ? 'challenge_won' : 'challenge_lost')
                : N.t('oneshot_done')}
            </h1>
            {falseOut ? (
              <div className="text-[11px] sm:text-xs md:text-base court:text-[11px] font-bold text-destructive tracking-widest uppercase">
                {/* En tournoi, le titre dit deja ELIMINE : on dit pourquoi. */}
                {resTournoi ? N.t('false_out')
                  : N.t(duelEnSuspens ? 'false_out_suspens' : defaiteSeche ? 'false_out_sub' : 'false_out_seul')}
              </div>
            ) : (
              <div className="text-[11px] sm:text-xs md:text-base court:text-[11px] font-medium text-foreground/80 tracking-widest uppercase">
                {N.t('total_in')}<span className="text-white font-bold ml-1 md:ml-2">{tempsEnTete} s</span>
              </div>
            )}
            {aFantome && !falseOut && (
              <div className="text-[11px] sm:text-xs md:text-sm court:text-[11px] font-bold tracking-widest text-cyan-300 uppercase">
                {N.t('challenge_gap', { s: (Math.abs(runTime - ghostTime)).toFixed(2) })}
              </div>
            )}
            {!falseOut && ligneCadence(player, N.t) && (
              <div className="text-[11px] sm:text-xs md:text-sm court:text-[11px] font-bold tracking-widest text-cyan-200 uppercase">
                {ligneCadence(player, N.t)}
              </div>
            )}
            {/* La manche, et ce qu'elle a fait de nous : la place dans la
                manche quand on passe, la place dans le tournoi quand on sort
                ou qu'on le gagne. */}
            {resTournoi && (
              <div className={`text-[11px] sm:text-xs md:text-sm court:text-[11px] font-bold tracking-widest uppercase
                ${sacre ? 'text-primary' : finaliste ? 'text-slate-300'
                  : sortiIci ? 'text-destructive' : 'text-emerald-300'}`}>
                {nomDeManche(N, resTournoi.manche, resTournoi.manches, classement.length)}
                {placeTournoi != null
                  ? ` · ${N.t('tournoi_place', { p: N.ord(placeTournoi) })}`
                  : maLigne ? ` · ${N.ord(maLigne.place)} ${N.t('live_sur', { n: classement.length })}` : ''}
              </div>
            )}
          </div>

          {/* Course en direct : les deux chronos face a face. Le classement des
              duels est alimente par la salle elle-meme, donc rien a envoyer
              d'ici — seulement a montrer. */}
          {duo && (
            <motion.div
              {...MONTEE}
              className={`w-full rounded-2xl border px-4 py-4 flex flex-col items-center gap-2 shadow-2xl
                ${liveGagne ? 'border-emerald-400/50 bg-emerald-400/[0.10]'
                  : liveNul ? 'border-white/20 bg-white/5'
                  : 'border-destructive/50 bg-destructive/10'}`}
            >
              <div className="flex items-center gap-2">
                <Radio className={`w-4 h-4 ${liveGagne ? 'text-emerald-400' : liveNul ? 'text-foreground' : 'text-destructive'}`} />
                <span className="text-[11px] md:text-xs font-bold tracking-[0.25em] text-muted-foreground">
                  {N.t('live_vs', { n: liveNom || N.t('ghost_label') })}
                </span>
              </div>
              <div className="w-full rounded-xl border border-white/10 bg-black/25 divide-y divide-white/5">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-xs md:text-sm font-bold tracking-wide text-primary">{N.t('duel_you')}</span>
                  <span className={`font-mono font-bold text-sm md:text-base ${liveGagne ? 'text-emerald-400' : 'text-foreground'}`}>
                    {chronoDuel(monMs)} s
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-xs md:text-sm font-bold tracking-wide text-cyan-300 truncate min-w-0">
                    {liveNom || '—'}
                  </span>
                  <span className={`font-mono font-bold text-sm md:text-base ${liveGagne ? 'text-foreground' : 'text-destructive'}`}>
                    {chronoDuel(sonMs)} s
                  </span>
                </div>
              </div>
              {!liveNul && (
                <span className="text-[11px] md:text-xs text-muted-foreground">
                  {N.t('live_gap', { s: ecartDuel })}
                </span>
              )}

              {/* Les points, comme apres un defi releve.
                  Une course en direct comptait au classement sans le dire :
                  il fallait ouvrir le tableau et deviner ce qui avait bouge. */}
              {mesPoints && typeof mesPoints.lp === 'number' && pointsDuDirect(mesPoints)}
            </motion.div>
          )}

          {/* Plus de deux couloirs : un duel contre chacun des autres, et
              c'est l'ordre d'arrivee qui les raconte. Les points de tous ces
              duels se lisent dessous, en un seul total. */}
          {live && !duo && !seul && classement.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className={`w-full rounded-2xl border px-4 py-4 flex flex-col items-center gap-2 shadow-2xl
                ${liveGagne ? 'border-emerald-400/50 bg-emerald-400/[0.10]'
                  : 'border-white/15 bg-card/60'}`}
            >
              <div className="flex items-center gap-2">
                <Radio className={`w-4 h-4 ${liveGagne ? 'text-emerald-400' : 'text-foreground'}`} />
                <span className="text-[11px] md:text-xs font-bold tracking-[0.25em] text-muted-foreground">
                  {N.t('live_ordre')}
                </span>
              </div>
              <div className="w-full rounded-xl border border-white/10 bg-black/25 divide-y divide-white/5">
                {classement.map((l, i) => {
                  const moi = l.id === liveResultat.moi;
                  return (
                    <div key={l.id} className={`flex items-center justify-between px-3 py-2
                      ${moi ? 'bg-primary/10' : ''}`}>
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={`font-bold w-6 shrink-0 text-xs md:text-sm
                          ${l.place === 1 ? 'text-primary' : l.place === 2 ? 'text-slate-300'
                            : l.place === 3 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                          {l.place}.
                        </span>
                        <span className={`font-bold tracking-wide truncate text-xs md:text-sm
                          ${moi ? 'text-primary' : 'text-foreground'}`}>
                          {moi ? N.t('duel_you') : l.nom}
                        </span>
                        {/* Tournoi : qui sort a l'issue de cette manche. Pas
                            en finale : le battu y est finaliste. */}
                        {l.elimine && !resTournoi?.fini && (
                          <span className="shrink-0 px-1.5 py-px rounded text-[11px] font-black tracking-widest
                                           text-destructive border border-destructive/50 bg-destructive/10">
                            {N.t('tournoi_out')}
                          </span>
                        )}
                      </span>
                      <span className={`font-mono font-bold shrink-0 text-sm md:text-base
                        ${l.abandon ? 'text-destructive' : 'text-foreground'}`}>
                        {l.abandon ? N.t('dnf') : `${chronoClasse(i)} s`}
                      </span>
                    </div>
                  );
                })}
              </div>
              {mesPoints && typeof mesPoints.lp === 'number' && pointsDuDirect(mesPoints)}
            </motion.div>
          )}

          {/* La pique, apres une course en direct perdue.
              Elle existait pour le defi differe et manquait ici, alors que
              c'est le moment ou elle porte le plus : l'autre vient de nous
              battre en meme temps que nous, et il est encore la. */}
          {/* En tournoi, seulement pour celui qui sort : passer quatrieme
              n'appelle pas de pique. */}
          {/* Le mot du vainqueur, a la place de la pique : une phrase ecrite par
              le jeu ne vaut pas la vraie voix de celui qui vient de gagner.
              Il arrive par la salle, quand il a fini de l'ecrire. */}
          {motRecu && !liveGagne && (
            <LireLeMot duel={motRecu.duel} texte={motRecu.texte} voix={motRecu.voix}
                       voixType={motRecu.voix_type} auteur={motRecu.nom || liveNom}
                       repondre={false} ephemere={N.t('mot_ephemere_direct')} />
          )}
          {!motRecu && live && !seul && !liveGagne && !liveNul && (!resTournoi || sortiIci) && (
            <div className="w-full rounded-xl border border-destructive/30 bg-destructive/[0.07]
                            px-4 py-3 flex flex-col items-center gap-1.5">
              <p className="text-sm md:text-base text-foreground text-center leading-snug">
                « {pique(`${liveNom}${monMs || (maLigne ? maLigne.ms : 0)}`,
                         duo ? liveNom : (classement[0] ? classement[0].nom : liveNom))} »
              </p>
              <span className="text-[11px] md:text-xs font-bold tracking-widest text-cyan-300
                               truncate max-w-full">
                {duo ? liveNom : (classement[0] ? classement[0].nom : liveNom)}
              </span>
            </div>
          )}

          {/* Et le boost apres une victoire, ou il n'y avait rien.
              Ni cadre ni nom : ce n'est plus l'adversaire qui parle — il vient
              de perdre, on ne va pas lui faire dire sa defaite — c'est le jeu
              qui porte le gagnant. Voir game/piques.ts. */}
          {live && !seul && liveGagne && (
            <p className="text-sm md:text-base court:text-xs font-semibold text-emerald-300
                          text-center leading-snug px-2">
              {boost(`${liveNom}${monMs || (maLigne ? maLigne.ms : 0)}`)}
            </p>
          )}

          {/* Le mot du vainqueur, comme apres un defi releve. Les cinq
              secondes de micro ouvert ne s'entendent que si l'autre ecoute a
              cet instant-la ; le mot, lui, l'attend sur son ecran de fin. */}
          {duelDirect && liveGagne && (
            <LaisserUnMot duel={duelDirect} adversaire={liveNom || ''}
                          confirme={N.t('mot_envoye_direct', { n: liveNom || '' })} />
          )}

          {/* La revanche, dans la meme salle et sous le meme code — si tout
              le monde dit oui. Voir RevancheDirecte. */}
          {/* En tournoi, la suite n'est pas une revanche : c'est la manche
              suivante, et elle part sans qu'on la demande. Voir TournoiDirect. */}
          {live && !seul && (resTournoi || salon?.dernierEtat?.tournoi
            ? <BlocTournoi /> : <RevancheDirecte />)}

          {/* Resultat du duel : les points comptent pour le classement des
              duels, et une seule fois. On l'annonce comme definitif parce
              qu'il l'est — relancer le meme defi ne redistribue rien. */}
          {/* PAS ENCORE PARTI : on le dit, et on donne de quoi le renvoyer. Avant le 26/12/2026 le
              panneau disparaissait, et l'ecran affirmait que le chrono etait chez l'adversaire. */}
          {challenge && !duelEnSuspens && !duelEnCours && !duel && duelRate && (
            <div role="status" className="w-full rounded-2xl border border-amber-300/50 bg-amber-300/10 px-4 py-3 md:py-4 court:px-3 court:py-2 flex flex-col items-center gap-1.5 text-center shadow-2xl">
              <span className="font-black font-display tracking-tight uppercase text-lg md:text-2xl court:text-base text-amber-300">
                {N.t(duelRate === 'refus' ? 'duel_refuse' : 'duel_garde')}
              </span>
              <span className="text-xs md:text-sm text-foreground/85 leading-snug">
                {N.t(duelRate === 'refus' ? 'duel_refuse_sous'
                   : !estGarde(challenge.id) ? 'duel_garde_non'
                   : duelRate === 'nom' ? 'duel_garde_nom' : 'duel_garde_sous')}
              </span>
              {duelRate !== 'refus' && (
                <button onClick={envoyerMonDuel}
                  className="mt-1 px-6 py-2.5 court:py-2 rounded-xl font-black font-display tracking-widest text-sm text-background bg-amber-300 hover:bg-amber-200 transition-colors flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 shrink-0" />{N.t('arene_reessayer')}
                </button>
              )}
            </div>
          )}

          {challenge && !duelEnSuspens && (duelEnCours || duel) && (
            <motion.div
              {...MONTEE}
              className={`w-full rounded-2xl border px-4 py-3 md:py-4 court:px-3 court:py-2 flex flex-col items-center gap-1.5 shadow-2xl
                ${!duel ? 'border-white/10 bg-card/60'
                  : duel.issue === 'opponent' ? 'border-primary/50 bg-primary/10'
                  : duel.issue === 'draw' ? 'border-white/20 bg-white/5'
                  : 'border-destructive/50 bg-destructive/10'}`}
            >
              <div className="flex items-center gap-2">
                <Swords className={`w-4 h-4 ${!duel ? 'text-muted-foreground'
                  : duel.issue === 'opponent' ? 'text-primary'
                  : duel.issue === 'draw' ? 'text-foreground' : 'text-destructive'}`} />
                <span className={`font-black font-display tracking-tight uppercase text-lg md:text-2xl court:text-base
                  ${!duel ? 'text-muted-foreground'
                    : duel.issue === 'opponent' ? 'text-primary'
                    : duel.issue === 'draw' ? 'text-foreground' : 'text-destructive'}`}>
                  {!duel ? N.t('duel_await')
                    : N.t(duel.issue === 'opponent' ? 'duel_won'
                        : duel.issue === 'draw' ? 'duel_tie' : 'duel_lost')}
                </span>
              </div>

              {duel && (
                <>
                  {/* Un duel deja tranche ne redistribue rien : afficher un
                      « 0 PL » laisserait croire a un match nul. */}
                  {typeof duel.lp === 'number' && (
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-mono font-black text-2xl md:text-3xl court:text-xl
                                       tabular-nums text-foreground">
                        {duel.lp > 0 ? '+' : ''}{duel.lp}
                        <span className="text-xs font-normal ml-1 text-muted-foreground">
                          {N.t('duel_lp')}
                        </span>
                      </span>
                      {/* Un changement de division est le seul moment ou le
                          classement se raconte tout seul. On ne le laisse pas
                          passer dans une ligne de chiffres. */}
                      {duel.rang && (duel.monte || duel.descend) && (
                        <span className={`text-[11px] md:text-xs font-bold tracking-widest
                          ${duel.monte ? 'text-emerald-400' : 'text-destructive'}`}>
                          {N.t(duel.monte ? 'duel_promu' : 'duel_relegue', {
                            r: nomDuRang(duel.rang.etage, duel.rang.division),
                            e: duel.epreuve ? nomDiscipline(duel.epreuve) : disciplineCourue,
                          })}
                        </span>
                      )}
                      {/* LE COMBO, ici et pas seulement au classement.
                          C'est le seul instant ou il se passe quelque chose :
                          il s'allume, il monte d'un cran, ou il casse. Vu
                          uniquement sur une ligne de classement qu'il faut
                          aller ouvrir, un palier atteint ne se remarque
                          jamais — et un palier perdu encore moins.

                          Trois etats qui s'excluent, et l'ordre des conditions
                          les separe : une serie a zero APRES en avoir eu une
                          est une casse ; une serie a zero apres zero n'est
                          rien du tout, et ne doit rien afficher. C'est pour
                          cela que le serveur rend les deux nombres. */}
                      {SERIE_OUVERTE && (
                        (duel.serie ?? 0) >= 1 ? (
                          <span className="flex items-center gap-2">
                            <Flamme serie={duel.serie} taille="grand" />
                            <Approche serie={duel.serie} />
                          </span>
                        ) : (
                          <ComboBreak serie={duel.serie_avant} />
                        )
                      )}
                    </div>
                  )}
                  {/* Gagne : le vainqueur est la, et l'autre est parti depuis
                      longtemps. C'est ici, et nulle part ailleurs, qu'il peut
                      lui laisser un mot.

                      Derriere le meme interrupteur que le classement des duels,
                      et pas seulement par prudence : le serveur refuse le depot
                      hors du canal de test. Sans cette condition, un joueur de
                      la vraie version verrait le champ, ecrirait sa phrase, et
                      recevrait un refus — on lui aurait promis quelque chose
                      qui n'existe pas encore. Les deux verrous s'ouvriront le
                      meme jour. */}
                  {/* Le defi releve et gagne n'avait qu'un champ de saisie :
                      on demandait au vainqueur d'ecrire avant de lui avoir
                      rien dit. Le boost passe devant — c'est la reponse du
                      jeu, le mot est celle du joueur. */}
                  {duel.issue === 'opponent' && (
                    <p className="text-sm md:text-base court:text-xs font-semibold text-primary
                                  text-center leading-snug px-2">
                      {boost(challenge.id)}
                    </p>
                  )}
                  {DUELS_OUVERTS && duel.issue === 'opponent' && (
                    <LaisserUnMot duel={challenge.id}
                                  adversaire={challenge.owner_name || N.t('opponent')} />
                  )}

                  {/* Perdu : le mot de l'adversaire, et la revanche.
                      Un ecart de chronos est exact et froid ; c'est la phrase
                      qui donne envie de repartir, et le bouton qui le permet
                      dans la foulee. */}
                  {duel.issue === 'challenger' && (
                    <>
                      <p className="text-sm md:text-base text-foreground text-center leading-snug
                                    px-2 mt-0.5">
                        « {pique(challenge.id, challenge.owner_name)} »
                      </p>
                      {/* Perdu sur faux depart : la revanche coute une pub
                          (RevanchePub.tsx) ou des pieces, decision du 10/11/2026. Sans pub
                          possible, pas de bouton : RECOMMENCER, sans revanche. */}
                      {falseOut ? (
                        <RevanchePub cle={challenge.id} adversaire={challenge.owner_name || N.t('opponent')} onRevanche={prendreLaRevanche} />
                      ) : (
                      <button
                        onClick={prendreLaRevanche}
                        className="mt-1 px-5 py-2.5 rounded-xl font-black font-display tracking-widest
                                   text-background bg-primary hover:bg-primary/90 transition-colors
                                   flex flex-col items-center leading-tight text-sm"
                      >
                        {N.t('duel_revanche')}
                        <span className="font-sans font-normal text-[11px] tracking-normal opacity-70">
                          {N.t('duel_revanche_sub')}
                        </span>
                      </button>
                      )}
                    </>
                  )}
                  <span className="text-[11px] md:text-xs text-muted-foreground tracking-wide text-center">
                    {N.t('duel_vs', { n: challenge.owner_name || N.t('ghost_label') })}
                    {' · '}
                    {N.t(duel.deja ? 'duel_seen' : 'duel_final')}
                  </span>
                </>
              )}
            </motion.div>
          )}

          {/* Chronos epreuve par epreuve, face au fantome si defi */}
          <div className="w-full bg-card/60 border border-white/10 rounded-2xl p-2 sm:p-3 md:p-8 court:p-2 shadow-2xl">
            <div className="flex flex-col gap-1.5 md:gap-3 court:gap-1">
              {shotRaces.map((r, i) => {
                const mine = runSplits[i];
                const his = aFantome ? ghostSplits[i] : undefined;
                const ahead = mine != null && his != null && mine < his;
                return (
                  <div key={i} className="flex items-center justify-between px-3 py-1.5 md:px-4 md:py-3 court:px-1.5 court:py-1 rounded-xl border border-white/5 bg-black/20 gap-2 court:gap-1">
                    <span className="font-bold tracking-wide text-foreground text-sm md:text-base court:text-[11px] court:tracking-normal court:leading-tight truncate court:whitespace-normal">
                      {RACES[r].label}
                    </span>
                    <div className="flex items-center gap-3 md:gap-5 court:gap-2 shrink-0">
                      {his != null && (
                        <span className="font-mono text-xs md:text-sm court:text-[11px] text-cyan-300/70">
                          {his.toFixed(2)} s
                        </span>
                      )}
                      {mine != null && <PastilleFFA cle={r} perf={mine} points={shotRaces.length > 1} />}
                      <span className={`font-mono font-bold text-base md:text-lg court:text-xs
                        ${mine == null ? 'text-destructive' : his == null ? 'text-primary' : ahead ? 'text-emerald-400' : 'text-destructive'}`}>
                        {fmt(mine, dnf)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 md:mt-4 pt-2 md:pt-4 court:mt-2 court:pt-2 border-t border-white/10 flex justify-between items-center px-2 md:px-4 gap-2">
              <span className="font-bold tracking-widest text-foreground uppercase text-sm md:text-base court:text-xs min-w-0 truncate">
                {challenge ? N.t('you_label') : 'TOTAL'}
              </span>
              <span className={`font-mono font-black text-xl md:text-2xl court:text-sm shrink-0 whitespace-nowrap
                ${falseOut ? 'text-destructive' : 'text-primary'}`}>
                {falseOut ? dnf : `${runTime.toFixed(2)} s`}
              </span>
            </div>
            {/* L'ecart au record, sous le chrono du parcours. Il ne s'affiche
                que sur une epreuve seule : sur un programme de plusieurs
                courses, `runTime` est un cumul, et le comparer a un record de
                100 m annoncerait un retard de vingt secondes sur soi-meme. */}
            {!falseOut && shotRaces.length === 1 && (
              <div className="flex justify-center mt-2">
                <EcartRecord race={shotRaces[0] as any} ms={runTime * 1000} />
              </div>
            )}
            {/* Le niveau FFA. Sur une epreuve seule, la ligne entiere ; sur un
                programme, le total des points du bareme, comme une equipe
                additionne les siens au classement des clubs. */}
            {!falseOut && shotRaces.length === 1 && (
              <div className="flex justify-center mt-2">
                <LigneNiveauFFA cle={shotRaces[0] as string} perf={runTime} />
              </div>
            )}
            {!falseOut && shotRaces.length > 1 && shotRaces.some(r => ligneBaremeFFA(r as string)) && (
              <div className="flex justify-between items-center px-2 md:px-4 gap-2 mt-1 text-xs md:text-sm court:text-[11px] font-bold tracking-widest uppercase">
                <span className="text-muted-foreground">{N.getLang() === 'en' ? 'Scale points' : 'Points barème'}</span>
                <span className="font-mono font-black text-amber-300">
                  {shotRaces.reduce((t, r, i) => t + pointsFFA(r as string, [runSplits[i]]), 0)} pts
                </span>
              </div>
            )}
            {aFantome && (
              <div className="flex justify-between items-center px-2 md:px-4 gap-2 mt-1">
                <span className="font-bold tracking-widest text-cyan-300 uppercase text-sm md:text-base court:text-xs min-w-0 truncate flex items-center gap-2">
                  <Ghost className="w-4 h-4 court:w-3 court:h-3 shrink-0" />
                  <span className="truncate">{ghostName || N.t('ghost_label')}</span>
                </span>
                <span className="font-mono font-black text-xl md:text-2xl court:text-sm shrink-0 whitespace-nowrap text-cyan-300">{ghostTime.toFixed(2)} s</span>
              </div>
            )}
          </div>

          {/* LE TOP 500 NE S'AFFICHE PLUS ICI — SAUF QUAND IL FAUT UN NOM.
              Ce panneau disait six nombres et un rang pour une information
              que le joueur n'attendait pas a cet endroit : il vient lire s'il
              a gagne, pas ou son chrono se range. Il prenait le tiers de
              l'affiche et repoussait les boutons vers le bas.

              Ce qui reste est ce qui AGIT. Un chrono qui ameliore son propre
              record part tout seul des que le nom est connu — c'est le cas de
              presque tout le monde, et cela ne demande rien. Sans nom, en
              revanche, personne ne peut enregistrer a la place du joueur : le
              retirer aussi ferait perdre le record en silence. Le formulaire
              reste donc, seul, et seulement dans ce cas-la. */}
          {topVisible && (
            <div className="w-full bg-card/60 border border-white/10 rounded-2xl p-2 sm:p-3 md:p-4 court:p-2 shadow-2xl flex flex-col gap-1.5 court:gap-1">
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                <span className="flex items-center gap-2 shrink-0">
                  <Globe2 className="w-4 h-4 court:w-3 court:h-3 text-primary" />
                  <h2 className="font-bold tracking-widest text-primary text-xs md:text-sm court:text-[11px]">{N.t('top500')}</h2>
                </span>
                <span className="text-[11px] md:text-xs text-primary font-bold tracking-wide">
                  · {N.t(tops.length > 1 ? 'os_top_intro_n' : 'os_top_intro', { n: tops.length })}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={topName}
                  onChange={e => { setTopName(e.target.value); setName(e.target.value); }}
                  placeholder={N.t('your_name')}
                  aria-label={N.t('your_name')}
                  maxLength={20}
                  className="flex-[999_1_5rem] min-w-0 bg-black/30 border border-white/10 rounded-xl px-3 py-2 court:px-2 court:py-1.5 text-sm court:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
                />
                <button
                  onClick={handleSaveTop}
                  disabled={!topName.trim() || topStatus === 'sending'}
                  className="grow shrink-0 max-w-full justify-center px-4 py-2 court:px-2 court:py-1.5 rounded-xl font-bold tracking-wide text-xs md:text-sm court:text-[11px] text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-2"
                >
                  {topStatus === 'sending' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {N.t('save_score')}
                </button>
              </div>
              {topStatus === 'error' && (
                <p className="text-center text-xs text-destructive">{N.t('score_save_fail')}</p>
              )}
            </div>
          )}

          {/* LE FAUX DEPART SE RACHETE (voir repriseOS) : pub ou pieces, et
              l'on repart a l'epreuve du faux depart. Dans un duel, renoncer
              envoie la defaite — c'est seulement alors qu'elle part. */}
          {repriseOSOfferte && (
            <div className="w-full bg-card/60 border border-primary/40 rounded-2xl p-2 sm:p-3 md:p-5 court:p-2 shadow-2xl flex flex-col items-center gap-2 court:gap-1.5">
              <p className="text-center text-[11px] md:text-xs text-amber-300/90 leading-snug">
                {N.t(challenge ? 'fd_reprise_duel' : 'fd_reprise', { e: nomDiscipline(cleDiscipline([shotRaces[SprinterApp.G.fauxDepartIdx] as string])) })}
              </p>
              <Reprises parcours={parcoursOS}
                achetes={SprinterApp.G.shotRepAchats || 0} pubs={SprinterApp.G.shotRepPubs || 0}
                pubsMax={PUBS_PAR_CARRIERE} revanche
                etape={nomDiscipline(cleDiscipline([shotRaces[SprinterApp.G.fauxDepartIdx] as string]))}
                recaler={n => { SprinterApp.G.shotRepAchats = n; }}
                reprendre={reprendreLeOneShot} />
              {duelEnSuspens && (
                <button onClick={() => setRenonce(true)}
                  className="text-[11px] md:text-xs font-bold tracking-widest uppercase text-muted-foreground underline underline-offset-2 hover:text-foreground">
                  {N.t('fd_renoncer_duel')}
                </button>
              )}
            </div>
          )}
          {/* Duel en suspens mais rien a offrir (pas de solde, pas de pub) : le
              seul bouton qui fasse partir la defaite et montrer l'issue. */}
          {duelEnSuspens && !repriseOSOfferte && (
            <button onClick={() => setRenonce(true)}
              className="text-xs font-bold tracking-widest uppercase text-muted-foreground underline underline-offset-2">
              {N.t('fd_renoncer_duel')}
            </button>
          )}

          {/* Creer un defi a partir de cette course. Hors defi c'est le
              partage normal ; une revanche part toute seule des qu'elle bat
              le chrono qu'elle venge. */}
          {/* Un faux depart dans une revanche ne la termine pas : rien n'est
              parti chez l'adversaire, rien n'est perdu du duel qu'on venge —
              seule la tentative est brulee. Le panneau restait pourtant cache,
              et avec lui le seul bouton qui gardait la trace de qui l'on
              venge : il fallait repasser par RECOMMENCER, qui sort de la
              chaine. On le garde donc ouvert, sans le formulaire de creation
              — celui-la reste ferme, il n'y a pas de chrono a envoyer. 
              Depuis le 10/11/2026, la nouvelle tentative coute une pub ou
              des pieces (RevanchePub.tsx) ; sans pub, RECOMMENCER repart sans revanche. */}
          {(!falseOut || !!revancheId) && (!challenge || beaten || complete) && (
            <div className={`w-full bg-card/60 border rounded-2xl p-2 sm:p-3 md:p-6 court:p-2 shadow-2xl flex flex-col gap-2 court:gap-1.5
              ${beaten || revancheBattue || revancheFaite !== null
                ? 'border-primary/40' : 'border-white/10'}`}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 justify-center">
                <span className="flex items-center gap-2 shrink-0">
                  <Ghost className="w-4 h-4 court:w-3 court:h-3 text-primary" />
                  <h2 className="font-bold tracking-widest text-primary text-xs md:text-sm court:text-[11px]">
                    {N.t(revancheFaite !== null ? 'duel_revanche_envoyee'
                       : revancheId ? (revancheBattue ? 'duel_revanche_envoyee' : 'duel_revanche_ratee_titre')
                       : beaten ? 'challenge_rematch' : 'os_code')}
                  </h2>
                </span>
                {/* La phrase qui expliquait le panneau vivait sous lui, en
                    ligne pleine ; a cote du titre elle dit la meme chose et
                    rend une ligne a l'ecran. */}
                {!code && !revancheId && revancheFaite === null && (
                  <span className="text-[11px] md:text-xs text-muted-foreground">
                    · {N.t(beaten ? 'challenge_rematch_sub' : 'os_code_sous')}
                  </span>
                )}
              </div>
              {/* Defi adresse a quelqu'un du TOP 500 : on le rappelle, sinon
                  le joueur ne sait plus a qui son code va partir. */}
              {cible && code && prevenus && prevenus.length > 0 && (
                <p className="text-center text-[11px] md:text-xs text-cyan-300">
                  {N.t('target_sent', { n: prevenus.join(', ') })}
                </p>
              )}
              {cible && code && prevenus && (() => {
                const rates = cibles.map(c => c.name)
                  .filter(n => !prevenus.some(p => p.toLowerCase() === n.toLowerCase()));
                return rates.length > 0 && (
                  <p className="text-center text-[11px] md:text-xs text-amber-300/90 leading-snug">
                    {N.t('defi_non_joints', { n: rates.join(', ') })}
                  </p>
                );
              })()}
              {/* Defi lance depuis le classement des duels, mais la personne
                  n'a pas ete retrouvee au TOP 500 de cette epreuve : le code
                  existe, personne ne l'a recu. On le dit ici plutot que de
                  laisser croire qu'elle a ete prevenue. */}
              {!cible && !revancheId && revancheFaite === null && sansCible && (
                <p className="text-center text-[11px] md:text-xs text-amber-300/90 leading-snug">
                  {N.t('os_defi_sans_cible', { n: sansCible })}
                </p>
              )}
              {/* Revanche gagnee : le defi vient de partir tout seul, comme
                  pour une cible du TOP 500 — meme phrase, meme confiance. */}
              {!cible && (revancheFaite || (revancheId && revancheBattue)) && (
                <p className="text-center text-[11px] md:text-xs text-cyan-300">
                  {N.t(code ? 'target_sent' : 'target_run',
                       { n: revancheFaite || revancheVise || revancheNom, d: shotRaces[0] })}
                </p>
              )}
              {/* La revanche est partie, mais le serveur n'a retrouve
                  personne : le code existe, il reste a l'envoyer soi-meme. On
                  le dit plutot que d'affirmer une remise qui n'a pas eu lieu. */}
              {!cible && revancheFaite === '' && (
                <p className="text-center text-[11px] md:text-xs text-amber-300/90 leading-snug">
                  {N.t('os_revanche_sans_cible', { n: revancheVise })}
                </p>
              )}
              {/* Revanche pas encore gagnee : le chrono n'a pas suffi, rien
                  n'est parti, et le meme adversaire reste vise — on ne perd
                  pas la main en retentant. */}
              {!cible && revancheId && !revancheBattue && revancheFaite === null && (
                <div className="flex flex-col items-center gap-2.5">
                  <p className="text-center text-[11px] md:text-xs text-amber-300/90 leading-snug">
                    {falseOut
                      ? N.t(revancheRachetable ? 'duel_revanche_fd_pub' : 'duel_revanche_fd_perdue', { n: revancheNom })
                      : N.t('duel_revanche_ratee', { n: revancheNom, s: (revancheMs / 1000).toFixed(2) })}
                  </p>
                  {/* Faux depart : la tentative est brulee, une pub la rend
                      ou des pieces la rendent (RevanchePub.tsx). Sinon RECOMMENCER,
                      qui oublie la revanche. */}
                  {falseOut ? (
                    <RevanchePub cle={revancheId} adversaire={revancheNom || N.t('opponent')} onRevanche={memeCourseSansLeDefi} />
                  ) : (
                  <button
                    onClick={memeCourseSansLeDefi}
                    className="px-5 py-2 rounded-xl font-black font-display tracking-widest text-xs md:text-sm
                               text-background bg-primary hover:bg-primary/90 transition-colors"
                  >
                    {N.t('duel_revanche')}
                  </button>
                  )}
                </div>
              )}

              {/* La saisie manuelle — nom, puis « défier » — ne concerne pas
                  une revanche : elle part d'elle-meme, ou pas du tout. */}
              {!code && !revancheId && revancheFaite === null && (
                <>
                  {/* Un seul champ nom a l'ecran : celui du TOP 500 sert aussi
                      au defi ; sans lui, on ne le demande que s'il manque. */}
                  {/* relu a chaque rendu : un nom enregistre via le TOP 500 l'efface aussi */}
                  {!topVisible && !(getSavedName() || '').trim() && (
                    <input
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder={N.t('your_name')}
                      aria-label={N.t('your_name')}
                      maxLength={20}
                      className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 court:px-2 court:py-1.5 text-sm court:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    {/* Les destinataires a la place du champ : un clic ouvre
                        les duels et le TOP 500, on y coche qui l'on veut. */}
                    <button
                      onClick={() => setChoisir(true)}
                      disabled={busy}
                      className="flex-[999_1_7rem] min-w-0 flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-3 py-2 court:px-2 court:py-1.5 text-left text-sm court:text-xs hover:border-primary/50 transition-colors"
                    >
                      <Swords className="w-4 h-4 shrink-0 text-primary" />
                      <span className={`flex-1 min-w-0 truncate ${cibles.length ? 'text-foreground font-bold' : 'text-muted-foreground'}`}>
                        {cibles.length ? cibles.map(c => c.name).join(', ') : N.t('defi_a_qui')}
                      </span>
                      {cibles.length > 1 && <span className="shrink-0 text-[11px] font-bold text-primary">{cibles.length}</span>}
                      <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
                    </button>
                    <button
                      onClick={creerEtPartager}
                      disabled={busy || !complete}
                      className="grow shrink-0 max-w-full justify-center px-4 py-2 court:px-2 court:py-1.5 rounded-xl font-bold tracking-wide text-xs md:text-sm court:text-[11px] text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-2"
                    >
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {busy ? N.t('challenge_making') : N.t(cibles.length ? 'challenge_them' : beaten ? 'challenge_rematch' : 'os_code')}
                    </button>
                  </div>
                  {err && <p className="text-center text-xs text-destructive">{N.t('challenge_net')}</p>}
                </>
              )}
              {choisir && (
                <ChoixAdversaires epreuves={shotRaces} initial={cibles}
                                  onValider={setCibles} onClose={() => setChoisir(false)} />
              )}

              {code && (
                <div className="flex flex-col items-center gap-2">
                  <div className="font-mono font-black text-3xl md:text-4xl tracking-[0.35em] text-primary pl-[0.35em]">
                    {code}
                  </div>

                  {/* Envoi direct. WhatsApp et SMS acceptent un message
                      prerempli par simple lien. Snapchat et Instagram non :
                      ils passent par la feuille de partage du telephone. */}
                  <span className="text-[11px] md:text-xs font-bold tracking-widest text-muted-foreground mt-1">
                    {N.t('share_send')}
                  </span>
                  {/* LE BOUTON PRINCIPAL : feuille de partage, ou copie + toast. */}
                  <button
                    onClick={() => partagerLeDefi(code)}
                    className="w-full max-w-xs px-4 py-3 court:py-2 rounded-xl font-black tracking-wide text-sm md:text-base court:text-xs text-background bg-primary hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                  >
                    <Share2 className="w-4 h-4" />
                    {N.t('challenge_make')}
                  </button>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <a
                      href={whatsappUrl(msg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl font-bold tracking-wide text-[11px] md:text-xs text-background hover:opacity-90 transition-opacity flex items-center gap-2"
                      style={{ backgroundColor: '#25D366' }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {N.t('share_whatsapp')}
                    </a>
                    <a
                      href={smsUrl(msg)}
                      className="px-4 py-2 rounded-xl font-bold tracking-wide text-[11px] md:text-xs text-background hover:opacity-90 transition-opacity flex items-center gap-2"
                      style={{ backgroundColor: '#4FC3F7' }}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {N.t('share_sms')}
                    </a>
                  </div>

                  {/* Copier reste un repli : traite en lien discret pour que
                      la rangee d'envoi garde le premier plan. */}
                  <div className="flex flex-wrap gap-x-5 gap-y-1 justify-center pt-1">
                    <button
                      onClick={() => handleCopy('code')}
                      className="text-[11px] md:text-xs font-bold tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
                    >
                      {copied === 'code' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied === 'code' ? N.t('code_copied') : N.t('challenge_copy_code')}
                    </button>
                    <button
                      onClick={() => handleCopy('link')}
                      className="text-[11px] md:text-xs font-bold tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
                    >
                      {copied === 'link' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied === 'link' ? N.t('challenge_copied') : N.t('challenge_copy')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {challenge && sent && (
            <p className="text-[11px] md:text-xs text-muted-foreground tracking-wide">
              {N.t('challenge_from', { n: challenge.owner_name })} &middot; {challenge.id}
            </p>
          )}

          {/* PARTAGER MA COURSE — une image, pas un code.
              Le partage qui vit plus haut envoie du texte : un code a six
              lettres dans une conversation ne ressemble a rien et personne ne
              le republie. Celui-ci sort une image de la course, et il ne
              demande ni defi ni adversaire — seulement un chrono.

              Il ne s'affiche donc pas aux memes conditions que le reste : une
              course non terminee ou un faux depart n'ont pas de chrono a
              montrer, et le bouton disparait plutot que de produire une image
              qui annoncerait un temps qui n'existe pas. */}
          {/* RECOMMENCER — le raccourci, et la raison de tout ce qui suit.
              Ce que les joueurs demandaient n'etait pas d'effacer un chrono
              mais d'en relancer un : apres un faux depart ou une course ratee,
              il fallait repasser par l'accueil, le menu, le mode, puis
              demarrer. Quatre ecrans pour refaire dix secondes de course.

              Le bouton est donc INCONDITIONNEL. Recommencer ne reprend rien a
              personne : la course qui vient de finir garde son chrono, et s'il
              etait parti dans un duel il y reste. Ce qui est acquis se dit
              juste en dessous, a cote du bouton et non a sa place. */}
          {/* Sur un ecran bas, cette barre traverse les colonnes et se met a
              l'horizontale : trois boutons empiles avec leurs phrases faisaient
              deux cents pixels d'un seul bloc, qu'aucune colonne ne pouvait
              prendre sans deborder. Chaque bouton garde la sienne, dessous. */}
          {/* CHAQUE BOUTON PORTE SA PHRASE.

              Elles vivaient dessous, en paragraphes : trois lignes de texte
              gris separees des boutons qu'elles expliquent, et trente pixels
              de perdus a chaque fois. Dedans, elles disent la meme chose au
              meme endroit — c'est deja ce que fait « PRENDRE MA REVANCHE »
              depuis le debut, et personne n'a jamais eu de mal a le lire. */}
          <div className="flex flex-col gap-2 md:gap-4 court:gap-1.5 w-full largeur-tenue court:mt-0
                          court:flex-row court:items-start court:[column-span:all] boutons-si-bas">
            {/* PARTAGER MA COURSE — une image, pas un code.
                Le partage qui vit plus haut envoie du texte : un code a six
                lettres dans une conversation ne ressemble a rien et personne
                ne le republie. Celui-ci sort une image de la course, et il ne
                demande ni defi ni adversaire — seulement un chrono. D'ou sa
                condition propre : une course non terminee ou un faux depart
                n'ont pas de chrono a montrer, et le bouton disparait plutot
                que de produire une image qui annoncerait un temps qui
                n'existe pas. */}
            {(imageDispo || replayDispo) && (
              /* DEUX BOUTONS, UN SEUL RANG.
                 L'ecran d'apres victoire dit deja huit choses et se reduit tout
                 seul pour tenir sur un telephone (voir useTenirDansLEcran) : une
                 ligne de plus, c'est un cran de reduction de plus pour TOUT le
                 reste. L'image et le replay partagent donc la ligne qui existait
                 deja — ils repondent a la meme envie, ils se lisent bien cote a
                 cote, et le rang des boutons ne bouge pas. */
              <div className="paire-partage flex flex-row items-stretch gap-2 court:gap-1.5 w-full court:flex-1 court:min-w-0">
              {imageDispo && <button
                onClick={partagerMaCourse}
                disabled={affiche === 'fabrique'}
                className="flex-1 min-w-0 py-2.5 md:py-3 court:py-2 rounded-xl font-black font-display tracking-widest
                           text-[11px] md:text-xs text-primary bg-primary/10 border border-primary/30
                           hover:bg-primary/20 disabled:opacity-50 disabled:pointer-events-none
                           transition-colors flex flex-col items-center justify-center leading-tight gap-0.5"
              >
                <span className="flex items-center gap-1.5 text-center">
                  {affiche === 'fabrique'
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <ImageDown className="w-4 h-4" />}
                  {affiche === 'fabrique' ? N.t('affiche_making') : N.t('affiche_share')}
                </span>
                {/* Ce qui s'est reellement passe. « Enregistre » et « envoye »
                    ne se disent pas au meme moment, et le module rend lequel
                    des deux a eu lieu precisement pour qu'on ne devine pas. */}
                <span className="font-sans font-normal text-[11px] tracking-normal opacity-80 leading-snug text-center">
                  {affiche === 'telechargement' ? N.t('affiche_saved')
                    : affiche === 'echec' ? N.t('affiche_failed')
                    : N.t('affiche_hint')}
                </span>
              </button>}

              {/* LE REPLAY, A COTE DE L'IMAGE.
                  Il ne s'annonce que s'il existe : un appareil qui ne sait pas
                  encoder — ou une course dont le film a ete jete — laisse
                  l'image prendre toute la ligne, plutot qu'un bouton eteint qui
                  ferait croire a une panne.

                  Les quatre etats disent quatre choses differentes, et aucune
                  n'est interchangeable. « Enregistrement » : le fichier se
                  ferme encore, c'est l'affaire d'un instant. « Prete » : le
                  compte a rebours tourne. « Rendue » : le replay est sorti, par
                  la feuille de partage, et le jeu ne l'a plus. « Expiree » : il
                  a vecu ses deux heures sans que personne y touche. */}
              {replayDispo && (
                <button
                  onClick={partagerLaVideo}
                  disabled={film.phase !== 'prete'}
                  className="flex-1 min-w-0 py-2.5 md:py-3 court:py-2 rounded-xl font-black font-display tracking-widest
                             text-[11px] md:text-xs text-emerald-300 bg-emerald-400/10 border border-emerald-400/30
                             hover:bg-emerald-400/20 disabled:opacity-50 disabled:pointer-events-none
                             transition-colors flex flex-col items-center justify-center leading-tight gap-0.5"
                >
                  <span className="flex items-center gap-1.5 text-center">
                    {film.phase === 'enregistre'
                      ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      : <Film className="w-4 h-4 shrink-0" />}
                    {N.t('video_replay')}
                  </span>
                  <span className="font-sans font-normal text-[11px] tracking-normal opacity-80 leading-snug text-center">
                    {film.phase === 'enregistre' ? N.t('review_making')
                      : film.phase === 'expiree' ? N.t('review_gone')
                      : film.phase === 'rendue'
                        ? (video === 'telechargement' ? N.t('review_saved') : N.t('review_rendue'))
                      : video === 'echec' ? N.t('review_failed')
                      /* Le poids a cote du compte a rebours : ce fichier part
                         souvent en donnees mobiles, et savoir avant d'appuyer
                         si l'on envoie 4 ou 40 Mo change le geste. */
                      : `${N.t('review_left', { t: compteARebours(film.reste) })}${
                          film.taille ? ` · ${(film.taille / 1_048_576).toFixed(1)} Mo` : ''}`}
                  </span>
                </button>
              )}
              </div>
            )}
            <div className="flex flex-col gap-2 md:gap-4 court:gap-1 court:flex-1 court:min-w-0">
            {/* Pas au milieu d'un tournoi : la manche suivante partirait par-
                dessus la course qu'on recourrait seul. */}
            {RECOMMENCER_OUVERT && !(liveOn && tournoiEnCours) && <button
              onClick={() => {
                // Recourir seul, c'est renoncer a la revanche qu'on avait
                // demandee : sans quoi les autres, en l'acceptant, feraient
                // partir une presentation par-dessus notre course.
                if (live) voterRevanche(false);
                pushReprise();
                // Le duel des marques fait exception : on y recommence CONTRE
                // le meme fantome, cible comprise — repasser par l'ecran du
                // duel pour le redefier, c'est trois ecrans pour un essai. Le
                // serveur ne compte qu'un K.O. par paire, retenter apres une
                // victoire ne change rien au duel.
                if (duelMarquesFantome) memeCourseSansLeDefi();
                else SprinterApp.recommencer();
              }}
              className="w-full py-3 md:py-4 court:py-2 rounded-xl font-black font-display text-base sm:text-lg md:text-xl court:text-sm
                         tracking-widest text-background bg-emerald-400 hover:bg-emerald-300 transition-all
                         border-b-4 border-emerald-600 active:border-b-0 active:translate-y-1
                         flex flex-col items-center leading-tight gap-0.5"
            >
              <span className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 shrink-0" />
                {N.t('os_rejouer')}
              </span>
              <span className="font-sans font-normal text-[11px] md:text-xs tracking-normal opacity-80 leading-snug">
                {duelMarquesFantome ? N.t('os_rejouer_fantome_sub', { n: ghostName }) : N.t('os_rejouer_sub')}
              </span>
            </button>}

            {/* Ce qui est joue de la course precedente. Un constat, plus un
                verrou : il n'empeche plus rien, il informe. */}
            {verrou && !duelEnSuspens && (verrou !== 'defi_recu' || sent) && (
              <p className={`text-center text-[11px] md:text-xs tracking-wide leading-snug max-w-sm mx-auto
                ${verrou === 'faux_depart_duel' ? 'text-destructive font-bold'
                                                : 'text-muted-foreground'}`}>
                {N.t(verrou === 'course_directe' ? 'os_verrou_direct'
                   : verrou === 'defi_recu' ? 'os_verrou_recu'
                   : verrou === 'defi_envoye' ? 'os_verrou_envoye'
                   : 'os_verrou_faux')}
              </p>
            )}
            </div>
            <div className="flex flex-col gap-2 md:gap-4 court:gap-1 court:flex-1 court:min-w-0">

            {/* Le classement s'AJOUTE au raccourci. Une version precedente le
                mettait a sa place le 5 septembre — mais defier quelqu'un est
                un autre ecran et un autre parcours, et la plainte des joueurs
                serait revenue ce jour-la telle quelle.
                Ferme tant que DUELS_OUVERTS vaut false (voir game/duels). */}
            {DUELS_OUVERTS && <button
              onClick={() => setVoirDuels(true)}
              className="w-full py-3 md:py-4 court:py-2 rounded-xl font-black font-display text-base sm:text-lg md:text-xl court:text-sm
                         tracking-widest court:tracking-wide court:px-2 text-background bg-primary hover:bg-primary/90 transition-all
                         border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1
                         flex flex-col items-center leading-tight gap-0.5"
            >
              <span className="flex items-center gap-2">
                <Swords className="w-4 h-4 shrink-0" />
                {N.t(mots ? mots.titre : 'os_adversaire')}
              </span>
              <span className="font-sans font-normal text-[11px] md:text-xs tracking-normal opacity-80 leading-snug">
                {N.t(mots ? mots.sous : 'os_adversaire_sous')}
              </span>
            </button>}
            </div>
            <button onClick={() => SprinterApp.goHome()} className="w-full court:flex-1 court:self-stretch py-3 md:py-4 court:py-2 court:text-sm rounded-xl font-bold tracking-widest text-foreground bg-secondary hover:bg-secondary/80 transition-all border-b-4 border-black active:border-b-0 active:translate-y-1">
              {N.t('home')}
            </button>
          </div>

        </motion.div>
        </div>
        </div>
      </div>

      {/* voirDuels ne peut devenir vrai que par le bouton lui-meme ferme tant
          que DUELS_OUVERTS vaut false ; le repeter ici est ce qui permet au
          bundler de le prouver sans suivre l'etat a l'execution. */}
      {DUELS_OUVERTS && voirDuels && <DuelRanking onClose={() => setVoirDuels(false)}
                                 epreuves={shotRaces as string[]} />}
    </div>
  );
}

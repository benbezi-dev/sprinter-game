// Course en direct — de un a huit coureurs, une piste, en meme temps.
//
// Le defi differe fait courir contre une trace : on rattrape quelqu'un qui a
// deja fini. Ici l'adversaire court pendant qu'on court, personne ne connait
// l'issue, et c'est ce qui change tout.
//
// Trois problemes a resoudre, dans l'ordre d'importance :
//
// 1. Partir ensemble. Le serveur n'envoie pas un « partez » — il annonce une
//    date. Chaque joueur mesure son decalage d'horloge avec la salle et
//    declenche son propre depart a l'instant voulu. Un signal diffuse
//    arriverait avec la latence de chacun ; une date, non.
// 2. Voir l'autre bouger sans a-coups. Les positions arrivent dix fois par
//    seconde ; le moteur dessine soixante images. L'interpolation se fait
//    cote moteur (voir stepGhost), ici on ne fait que transmettre.
// 3. Ne pas mentir. Le chrono est calcule par le client — c'est inevitable,
//    la physique tourne chez lui. Le serveur borne ce qu'il accepte.

import { getSavedName, getDeviceId } from './leaderboard';
import { avecAcces, codeAcces, EST_TEST, adressePublique } from './canal';
import { brancherRapide, debrancherRapide, recevoirRapide, refusRapide } from './tchat-rapide';
import type { Etage } from './duels';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';
const WS_BASE = API_BASE.replace(/^http/, 'ws');

/**
 * Les tailles de piste possibles.
 *
 * Huit couloirs, c'est une piste d'athletisme. Un, c'est un tour de piste
 * seul — le stade et la video, sans personne a attendre. Et entre les deux,
 * TOUTES les tailles, y compris les impaires : on se retrouve a trois bien
 * plus souvent qu'a quatre, et une piste qu'on ne peut pas remplir ne part
 * jamais, puisque le depart attend qu'elle le soit.
 */
export const MIN_COULOIRS = 1;
export const MAX_COULOIRS = 8;
/** Les tailles proposees, dans l'ordre. */
export const COULOIRS: number[] =
  Array.from({ length: MAX_COULOIRS - MIN_COULOIRS + 1 }, (_, i) => MIN_COULOIRS + i);

/**
 * Le tournoi a elimination commence a trois : a deux, eliminer le dernier,
 * c'est deja la finale. Voir TOURNOI_MIN dans worker/src/salle.js.
 */
export const TOURNOI_MIN = 3;

/** Un coureur sorti du tournoi, et la place qu'il y a prise. */
export type EliminTournoi = {
  id: string; nom: string;
  /** La manche ou il est sorti. */
  manche: number;
  /** Sa place finale : 8 pour le premier sorti a huit, 2 pour le finaliste. */
  place: number;
  ms: number | null; abandon: boolean; forfait: boolean;
};

/**
 * Le tournoi a elimination, tel que la salle l'annonce.
 *
 * De trois a huit partants : des manches successives, le dernier de chacune
 * sort, jusqu'a la finale a deux. Voir « LE TOURNOI A ELIMINATION » dans
 * worker/src/salle.js.
 */
export type EtatTournoi = {
  etat: 'inscription' | 'manche' | 'pause' | 'fini';
  /** La manche en cours, ou la derniere courue. */
  manche: number;
  /** Combien il en faudra en tout — elle grandit si une manche se recourt. */
  manches: number;
  en_lice: string[];
  elimines: EliminTournoi[];
  champion: { id: string; nom: string } | null;
  /** Le depart automatique de la manche suivante, horloge de la salle. */
  prochaine_a: number | null;
};

/** Un tournoi se court : on est en manche, ou entre deux. */
export function tournoiLance(t: EtatTournoi | null | undefined): boolean {
  return !!t && (t.etat === 'manche' || t.etat === 'pause');
}

/** Ce coureur est-il encore en course dans ce tournoi ? */
export function enLiceDans(t: EtatTournoi | null | undefined, id: string): boolean {
  return !tournoiLance(t) || !!t!.en_lice.includes(id);
}

export type JoueurSalle = {
  id: string; nom: string; pret: boolean; d: number;
  fin: number | null; hote: boolean;
  /** Couloir attribue par la salle, dans l'ordre d'arrivee. */
  couloir?: number;
  /** Tournoi : encore en course (absent hors tournoi). */
  en_lice?: boolean;
  /** En championnat seulement : 'engage', 'dq', 'abandon'... */
  statut?: string;
  /**
   * Championnat : le chrono vise d'un partant fictif. Il ne court pas par le
   * reseau — le telephone le fait courir a ce temps, comme un rejeu.
   */
  cible_ms?: number;
};

/**
 * Ce qu'une salle de CHAMPIONNAT ajoute a l'etat d'une salle en direct.
 * Voir worker/src/salle-championnat.js.
 */
export type EtatChamp = {
  edition: string; phase: string; course: number;
  titre: string; phaseNom: string; lieu: string | null;
  /** Nombre de courses de la phase : « Serie 2 », mais « Finale » tout court. */
  courses: number;
  /** Le pistolet prevu, horloge de la salle. */
  at: number | null;
  etat: 'ouverte' | 'appel' | 'course' | 'terminee';
  depart_n: number;
  spectateurs: number;
  grille: {
    cle: string; nom: string; couloir: number; present: boolean;
    statut: 'attente' | 'engage' | 'dq' | 'abandon' | 'forfait';
    motif: string | null; motif_ms: number | null;
  }[];
};

/** Le rappel apres un faux depart, tel que la salle l'annonce. */
export type Rappel = {
  fautifs: { id: string; cle: string; nom: string; couloir: number; ms: number }[];
  /** Le nouveau pistolet, horloge de la salle ; null si personne ne repart. */
  depart_a: number | null;
  depart_n?: number;
  /** Duree de la scene du rappel, avant le decompte du nouveau depart. */
  rappel_ms: number;
};

export type Couloir = {
  id: string; nom: string; couloir: number;
  /**
   * Championnat, demi-finales et finale : la phrase que ce partant a posee
   * pour son creneau de presentation, affichee en bulle au-dessus de sa tete.
   * Null ou absent : rien a dire, ou une salle d'avant les bulles.
   */
  bulle?: string | null;
};

/** Le mot du vainqueur, relaye par la salle a ceux qui y sont encore. */
export type MotDirect = { nom: string; texte: string | null; a_voix: boolean };

/**
 * Le mot du vainqueur d'un DUEL en direct, remis au seul perdant.
 *
 * Voix comprise, a la difference de celui du championnat : il n'a qu'un
 * lecteur, et ce lecteur ne le reverra nulle part ailleurs. `duel` est
 * l'identifiant de la rencontre, `LIVE-<salle>-<pistolet>` — celui qu'un
 * signalement designe. Voir /duel/mot dans le worker.
 */
export type MotDuelDirect = {
  duel: string; nom: string;
  texte: string | null; voix: string | null; voix_type: string | null;
};

/** La sequence de presentation, telle que la salle l'annonce. */
export type Presentation = {
  /** Millisecondes avant le premier participant, dans notre horloge a nous. */
  dansMs: number;
  /** Duree d'affichage par participant. */
  par: number;
  /** Duree de la fenetre micro dans le creneau de chacun. */
  micro: number;
  ordre: Couloir[];
};

export type EtatSalle = {
  joueurs: JoueurSalle[];
  /** Nombre de couloirs de cette piste : de 1 a 8, 2 pour un duel. */
  max?: number;
  epreuves: string[] | null;
  niveau: number;
  depart_a: number | null;
  termine: boolean;
  /**
   * Plusieurs distances : celle qui se court, de 0. Chaque distance a son
   * pistolet, et `depart_a` est celui de celle-ci. Absent d'une salle d'avant.
   */
  etape?: number;
  presentation?: {
    debut_a: number; par: number; micro: number; ordre: Couloir[];
  } | null;
  champ?: EtatChamp | null;
  /** Championnat : le mot du vainqueur, une fois pose. */
  mot?: MotDirect | null;
  /** Le tournoi a elimination, sur une piste ouverte en tournoi. */
  tournoi?: EtatTournoi | null;
  /** La meute : le rang de la nuit que la salle court. */
  nuit?: number;
};

export type Arrivee = {
  place: number; id: string; nom: string; ms: number; abandon?: boolean;
  /** En championnat : pourquoi il n'y a pas de chrono. */
  motif?: 'faux_depart' | 'abandon' | 'forfait' | null;
  motif_ms?: number | null;
  couloir?: number;
  /** Tournoi : ce coureur sort a l'issue de cette manche. */
  elimine?: boolean;
  /** La meute : mordu a tant de metres du depart. */
  mordu?: number;
};

/** Ce que le verdict d'une manche de tournoi ajoute a celui d'une course. */
export type ResultatTournoi = {
  manche: number; manches: number;
  /** Ceux qui sortent a l'issue de cette manche. */
  elimines: string[];
  fini: boolean;
  champion: { id: string; nom: string } | null;
};

export type ResultatDirect = {
  /** L'ordre d'arrivee, quel que soit le nombre de partants. */
  classement: Arrivee[];
  partants: number;
  /**
   * L'instant du pistolet, en temps serveur : il distingue une revanche de la
   * course d'avant dans la meme salle. Absent d'une salle deployee avant lui.
   */
  course?: number;
  /** Present seulement a deux : les champs historiques du duel a deux. */
  issue?: 'challenger' | 'opponent' | 'draw';
  hote?: { id: string; nom: string; ms: number };
  invite?: { id: string; nom: string; ms: number };
  /** Une manche de tournoi : qui sort, et si c'etait la finale. */
  tournoi?: ResultatTournoi;
};

/** Un des duels d'une course en direct, vu d'un partant. */
export type DuelDeCourse = {
  /** L'identifiant de l'adversaire dans la salle. */
  id: string;
  nom: string;
  issue: 'gagne' | 'perdu' | 'nul';
  /** Ce que ce duel-la a rapporte. */
  lp: number;
};

/**
 * Ce qu'une course en direct a rapporte, a un partant.
 *
 * De deux a huit couloirs, chaque paire de partants est un duel (voir
 * rencontresDeLaCourse, worker/src/salle.js) : on lit ici le total de la
 * course, la division d'apres, la serie, et le detail duel par duel. La salle
 * nomme chacun par son identifiant : le jeu prend le sien et ignore les
 * autres. Rien n'arrive quand il n'y a pas de points — seul sur la piste, un
 * partant sans nom, ou une course deja tranchee.
 */
export type PointsDuel = {
  id: string;
  /** Points de ligue gagnes ou perdus sur cette course. */
  lp: number;
  rang?: { palier: number; etage: Etage; division: number };
  monte?: boolean;
  descend?: boolean;
  /** La serie apres la course, et celle d'avant le pistolet. Absentes d'une
   *  salle deployee avant elles. */
  serie?: number;
  serie_avant?: number;
  duels?: DuelDeCourse[];
};

export type DuelDirect = {
  /** Chaque partant classe, quel que soit le nombre de couloirs. */
  joueurs?: PointsDuel[];
  course?: number;
  /** Les champs historiques, a deux seulement. */
  hote?: PointsDuel;
  invite?: PointsDuel;
};

/** Ce que la course m'a rapporte, a moi, quelle que soit la forme du message. */
export function mesPointsDe(d: DuelDirect | null | undefined, moi: string): PointsDuel | null {
  if (!d || !moi) return null;
  const tous = [...(d.joueurs || []), d.hote, d.invite];
  return tous.find((x): x is PointsDuel => !!x && x.id === moi) || null;
}

type Ecouteurs = {
  onEtat?: (e: EtatSalle) => void;
  onPresentation?: (p: Presentation) => void;
  /**
   * Le pistolet. `dansMs` est l'attente restante, comptee chez soi ; `departA`
   * la date du coup en temps serveur — la meme pour tout le monde, et c'est ce
   * qui permet aux huit couloirs d'entendre « pret » au meme instant. Voir
   * poserLeDepart dans sprinter-app.js.
   */
  onDepart?: (dansMs: number, departA: number) => void;
  /** Position d'un adversaire. `id` le designe : a huit, savoir QUI a bouge
   *  est la moitie de l'information. `c` est l'instant de SA course ou il y
   *  etait, en millisecondes depuis son coup de pistolet — absent d'une salle
   *  deployee avant ce champ. Voir recevoirPosition dans sprinter-app.js. */
  onPos?: (id: string, d: number, c?: number) => void;
  /** Un chrono d'arrivee. `id` dit a qui il appartient : c'est lui qui permet
   *  de poser CE coureur sur la ligne a son vrai temps. Voir liveFiniDe. */
  /** `mordu` : la meute de la nuit du molosse — ou la bete l'a pris, en metres. */
  onFini?: (nom: string, ms: number, abandon: boolean, id?: string, mordu?: number,
            etapeMs?: number) => void;
  /**
   * Plusieurs distances : un coureur a franchi la ligne de la distance `i`,
   * qui n'est pas la derniere, en `ms`. (`onFini` porte le cumul, et le
   * chrono de la derniere distance seule dans `etapeMs`.)
   */
  onEtape?: (id: string, i: number, ms: number) => void;
  onResultat?: (r: ResultatDirect) => void;
  /** Les points de la course, juste apres le resultat. Absent s'il n'y en a pas. */
  onDuel?: (d: DuelDirect) => void;
  onSorti?: (nom: string) => void;
  onFerme?: (raison: string) => void;
  /**
   * Championnat : le rappel apres un faux depart. `dansMs` est l'attente
   * jusqu'au nouveau pistolet, comptee chez soi (null si personne ne repart).
   */
  onRappel?: (r: Rappel, dansMs: number | null) => void;
  /** Championnat : la salle a range la course en base. */
  onEnregistre?: (ok: boolean, erreur: string | null) => void;
  /** Signalisation WebRTC arrivee de l'autre pair. */
  onSignal?: (type: 'sdp' | 'ice', charge: any) => void;
  /** Championnat : le vainqueur vient de poser son mot. */
  onMot?: (mot: MotDirect) => void;
  /** Duel : le vainqueur m'a laisse son mot. */
  onMotDuel?: (mot: MotDuelDirect) => void;
};

/** Demande un code de salle au serveur : meme alphabet que les defis. */
export async function ouvrirSalle(): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/live/nouveau`, { method: 'POST' });
    if (!res.ok) return null;
    return (await res.json()).id || null;
  } catch {
    return null;
  }
}

/** La salle existe-t-elle, et reste-t-il une place ? */
export async function etatSalle(code: string) {
  try {
    const res = await fetch(`${API_BASE}/live/${encodeURIComponent(code)}/etat`);
    if (!res.ok) return null;
    return await res.json() as EtatSalle & { existe: boolean; complete: boolean; en_cours?: boolean };
  } catch {
    return null;
  }
}

export class Salle {
  private ws: WebSocket | null = null;
  private ec: Ecouteurs;
  /** Decalage entre l'horloge de la salle et la notre, en millisecondes. */
  private decalage = 0;
  private pings = 0;
  private timerPing: any = null;
  /** La veille : un battement toutes les 20 s, pour que la connexion ne s'endorme pas. */
  private timerVeille: any = null;
  private departPose = false;
  /** La distance dont on a deja donne le pistolet (plusieurs distances). */
  private etapePosee = 0;
  moi = '';
  code: string;
  suisHote = false;
  /** Championnat : 'coureur' ou 'spectateur', dit par la salle a l'entree. */
  role: 'coureur' | 'spectateur' = 'coureur';
  /**
   * Championnat : le numero du depart en cours. Chaque position et chaque
   * chrono le portent, pour qu'apres un rappel la salle reconnaisse ce qui
   * vient du depart annule. Nul hors championnat : rien n'est ajoute.
   */
  departN: number | null = null;
  adversaire = '';
  /**
   * Le dernier etat recu de la salle.
   *
   * Il est garde ici parce que l'ecran qui l'affiche peut disparaitre et
   * revenir — au coup de pistolet, puis a la fin de la course. A son retour, il
   * doit pouvoir se redessiner sans attendre le prochain message : sans cela on
   * retomberait sur un salon vide alors que la salle, elle, n'a pas bouge.
   */
  dernierEtat: EtatSalle | null = null;
  /** Les epreuves et le niveau de cette piste, pour un ecran qui revient. */
  epreuves: string[] = [];
  /** De quoi refaire la meme piste sous le meme code : voir rouvrir(). */
  private niveau = 5;
  private places = 2;
  /** Une piste ouverte en tournoi a elimination se rouvre en tournoi. */
  private tournoi = false;
  /** Ce que la piste demande en plus a son ouverture — la nuit de la meute. */
  private extra: Record<string, string> = {};
  /**
   * La salle a coupe la liaison d'elle-meme — fin de course, inactivite,
   * reseau. Pas quand on la quitte : fermer() la coupe aussi, mais il n'y a
   * plus personne pour s'en soucier.
   */
  coupee = false;
  /** Se redeclarer pret des que la salle rouverte nous a reconnus. */
  private pretAuRetour = false;
  /**
   * Ceux qui regardent la salle sans la piloter.
   *
   * `ec` n'en tient qu'un, et c'est voulu : c'est le panneau qui decide de ce
   * que la salle fait faire au jeu. Mais l'ecran de fin de course doit aussi
   * savoir qui veut la revanche, et il n'a rien a piloter — il regarde.
   */
  private observateurs = new Set<() => void>();

  constructor(code: string, ec: Ecouteurs) {
    this.code = code.toUpperCase();
    this.ec = ec;
  }

  /**
   * Rebrancher les ecouteurs sur un ecran qui vient d'etre remonte.
   *
   * Les precedents pointaient sur un composant demonte ; leurs appels a React
   * ne faisaient plus rien, ce qui est sans danger mais sans effet.
   */
  ecouter(ec: Ecouteurs) { this.ec = ec; }

  /** Etre prevenu de tout changement de la salle. Rend de quoi se desabonner. */
  observer(f: () => void): () => void {
    this.observateurs.add(f);
    return () => { this.observateurs.delete(f); };
  }

  private notifier() {
    for (const f of this.observateurs) {
      try { f(); } catch { /* un ecran casse n'empeche pas les autres */ }
    }
  }

  /** Suis-je pret, d'apres la salle ? C'est elle qui fait foi, pas l'ecran. */
  get pretMoi(): boolean {
    return !!this.dernierEtat?.joueurs?.some(j => j.id === this.moi && j.pret);
  }

  /**
   * Tournoi : suis-je sorti ? Un elimine reste dans la salle et regarde les
   * manches suivantes, mais ne les court plus. Faux hors tournoi, et avant
   * qu'on ait une identite dans la salle.
   */
  get elimineMoi(): boolean {
    const t = this.dernierEtat?.tournoi;
    return !!this.moi && tournoiLance(t) && !enLiceDans(t, this.moi);
  }

  /**
   * ROUVRIR LA MEME PISTE, SOUS LE MEME CODE.
   *
   * Une salle se ferme d'elle-meme apres le verdict quand personne ne se
   * redeclare pret, et apres quelques minutes sans rien. Elle n'existait alors
   * plus que dans la memoire du telephone : un code affiche, une liste de
   * joueurs figee, et un bouton PRET qui ne partait nulle part. Il fallait
   * quitter, ouvrir une autre piste, renvoyer un autre code — pour courir
   * contre les memes personnes.
   *
   * Le code, lui, n'a pas expire : le serveur adresse la salle par son nom. On
   * s'y reconnecte donc avec la piste d'avant — memes epreuves, meme niveau,
   * meme nombre de couloirs. Le premier qui revient la refonde, les autres la
   * rejoignent en revenant a leur tour.
   *
   * @param pret se redeclarer pret aussitot reconnu : c'est ce que veut dire
   *   « revanche » quand on le demande a une salle fermee.
   */
  rouvrir(pret = false) {
    if (this.enVie()) { if (pret) this.pret(true); return; }
    this.pretAuRetour = pret;
    // La piste est celle que la SALLE courait, pas celle des selecteurs de
    // cet ecran : qui l'a rejointe n'a rien choisi — ni la distance, ni le
    // nombre de couloirs — et ses selecteurs sont restes sur leurs valeurs.
    // S'il revient le premier, c'est pourtant lui qui la refonde.
    const avant = this.dernierEtat;
    const epreuves = avant?.epreuves?.length ? avant.epreuves : this.epreuves;
    const niveau = avant ? avant.niveau : this.niveau;
    const places = avant?.max || this.places;
    const tournoi = avant ? !!avant.tournoi : this.tournoi;
    // Ce que le dernier etat dit des autres — presents, prets — decrit une
    // salle qui n'existe plus, et l'ecran l'afficherait comme vrai.
    this.dernierEtat = avant
      ? { ...avant, joueurs: [], depart_a: null, presentation: null }
      : null;
    // Une nouvelle liaison, une nouvelle identite : la salle nous en donnera
    // une a l'arrivee. Garder l'ancienne ferait croire qu'on y est deja.
    this.moi = '';
    this.suisHote = false;
    this.connecter(epreuves, niveau, places, tournoi, this.extra);
  }

  /**
   * @param tournoi ouvrir la piste en tournoi a elimination. Comme la taille,
   *   seul le premier arrive le decide, et la salle l'ignore sous trois
   *   couloirs.
   */
  connecter(epreuves: string[], niveau: number, places = 2, tournoi = false,
            extra: Record<string, string> = {}) {
    this.extra = { ...extra };
    this.epreuves = epreuves.slice();
    this.niveau = niveau;
    this.places = places;
    this.tournoi = tournoi;
    this.coupee = false;
    const q = new URLSearchParams({
      name: getSavedName() || 'Anonyme',
      // La preuve du nom, comme au championnat. A envoyer avant que le serveur
      // ne l'exige : les applis installees ne se mettent pas a jour seules.
      device: getDeviceId(),
      races: epreuves.join(','),
      level: String(niveau),
      // Seul le premier arrive fixe la taille ; pour les autres le serveur
      // ignore ce parametre, la piste etant deja formee. Elle est bornee des
      // deux cotes ici comme la-bas : le serveur ne fait jamais confiance a ce
      // qu'on lui envoie, et l'ecran n'a pas a proposer ce que la salle
      // refuserait.
      max: String(Math.max(MIN_COULOIRS, Math.min(MAX_COULOIRS, Math.round(places) || 2))),
    });
    if (tournoi && places >= TOURNOI_MIN) q.set('tournoi', '1');
    for (const k in extra) q.set(k, extra[k]);
    // Une WebSocket de navigateur n'accepte pas d'en-tetes : le code d'acces
    // passe donc par la requete.
    //
    // Et sans code, sur le canal de test, on ne se connecte pas du tout. Une
    // salle de test et une salle de production portant le meme code sont deux
    // objets distincts : partir sans code menerait a la piste de production,
    // ou l'on attendrait tout seul un adversaire qui court ailleurs. Mieux
    // vaut ne pas partir et le dire.
    if (EST_TEST && !codeAcces()) {
      this.coupee = true;
      this.ec.onFerme?.('acces');
      this.notifier();
      return;
    }
    const ws = new WebSocket(avecAcces(`${WS_BASE}/live/${this.code}?${q}`));
    this.ws = ws;
    brancherRapide(this);
    this.notifier();

    ws.onopen = () => {
      // Trois mesures d'horloge d'affilee : on garde la meilleure, celle dont
      // l'aller-retour a ete le plus court. Une mesure isolee peut tomber sur
      // un hoquet du reseau et decaler le depart de tout le monde.
      this.pings = 0;
      this.meilleur = Infinity;
      clearInterval(this.timerPing);
      this.ping();
      this.timerPing = setInterval(() => this.ping(), 700);
    };

    ws.onmessage = ev => this.recu(ev.data);
    ws.onerror = () => this.ec.onFerme?.('reseau');
    ws.onclose = () => {
      // Une liaison remplacee par rouvrir() n'a plus rien a dire : c'est la
      // nouvelle qui parle pour la salle.
      if (this.ws && this.ws !== ws) return;
      clearInterval(this.timerPing);
      debrancherRapide(this);
      // fermer() a deja vide `ws` : on est parti, ce n'est pas la salle qui
      // nous a laisses.
      if (this.ws === ws) this.coupee = true;
      this.ec.onFerme?.('fermee');
      this.notifier();
    };
  }

  /**
   * Entrer dans la salle d'une serie de championnat.
   *
   * Meme protocole que le direct, autre adresse — et l'identifiant de
   * l'appareil en plus : c'est avec lui que le serveur verifie que ce
   * telephone porte bien le nom d'un partant. Sans cette preuve, on entre en
   * spectateur.
   */
  connecterChampionnat(edition: string, phase: string, course: number) {
    const q = new URLSearchParams({
      name: getSavedName() || '', device: getDeviceId(),
    });
    if (EST_TEST && !codeAcces()) { this.ec.onFerme?.('acces'); return; }
    this.departN = 0;
    const chemin = `/champ/salle/${encodeURIComponent(edition)}/${encodeURIComponent(phase)}/${course}`;
    this.ouvrir(new WebSocket(avecAcces(`${WS_BASE}${chemin}?${q}`)));
  }

  private ouvrir(ws: WebSocket) {
    this.ws = ws;
    brancherRapide(this);
    ws.onopen = () => {
      this.pings = 0;
      this.meilleur = Infinity;
      this.ping();
      this.timerPing = setInterval(() => this.ping(), 700);
      // LA VEILLE (27/09). Les pings d'horloge s'arretent apres quatre ; une
      // chambre d'appel peut ensuite rester des minutes sans un message, et
      // une connexion muette finit coupee quelque part entre le telephone et
      // la salle. Un battement toutes les vingt secondes la garde eveillee ;
      // la salle ne repond pas, elle note seulement que le coureur est la.
      clearInterval(this.timerVeille);
      this.timerVeille = setInterval(() => this.envoyer({ t: 'veille' }), 20_000);
    };
    ws.onmessage = ev => this.recu(ev.data);
    ws.onerror = () => this.ec.onFerme?.('reseau');
    ws.onclose = (ev: CloseEvent) => {
      clearInterval(this.timerPing);
      clearInterval(this.timerVeille);
      debrancherRapide(this);
      // 4001 : la salle a donne notre couloir a une connexion plus recente du
      // meme joueur (un autre onglet, un autre telephone). Celle-ci ne doit
      // pas se reconnecter d'elle-meme, sinon les deux se le renverraient.
      this.ec.onFerme?.(ev && ev.code === 4001 ? 'remplace' : 'fermee');
    };
  }

  /** La connexion est-elle ouverte (ou en train de s'ouvrir) ? */
  enVie(): boolean {
    const ws = this.ws;
    return !!ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING);
  }

  private meilleur = Infinity;

  private ping() {
    if (this.pings++ >= 4) { clearInterval(this.timerPing); return; }
    this.envoyer({ t: 'ping', a: Date.now() });
  }

  private recu(brut: string) {
    let m: any;
    try { m = JSON.parse(brut); } catch { return; }

    switch (m.t) {
      case 'pong': {
        const aller = Date.now() - m.a;
        if (aller < this.meilleur) {
          this.meilleur = aller;
          this.decalage = m.serveur - (m.a + aller / 2);
        }
        return;
      }
      case 'bienvenue':
        this.moi = m.moi;
        if (m.role === 'spectateur' || m.role === 'coureur') this.role = m.role;
        this.suisHote = (m.joueurs || []).some((j: JoueurSalle) => j.id === m.moi && j.hote);
        this.majEtat(m);
        // Une revanche demandee a une salle fermee : on y revient pour courir.
        if (this.pretAuRetour) { this.pretAuRetour = false; this.pret(true); }
        return;
      case 'salle':
        this.majEtat(m);
        return;
      case 'pos':
        this.ec.onPos?.(m.id, m.d, Number.isFinite(m.c) ? m.c : undefined);
        return;
      case 'fini':
        this.ec.onFini?.(m.nom, m.ms, !!m.abandon, m.id,
                         Number.isFinite(m.mordu) ? m.mordu : undefined,
                         Number.isFinite(m.etape_ms) ? m.etape_ms : undefined);
        return;
      case 'etape':
        if (m.id && Number.isFinite(m.i) && Number.isFinite(m.ms)) this.ec.onEtape?.(m.id, m.i, m.ms);
        return;
      case 'sorti':
        this.ec.onSorti?.(m.nom);
        this.majEtat(m);
        return;
      case 'resultat':
        this.departPose = false;
        this.etapePosee = 0;
        this.presentationPose = false;
        this.ec.onResultat?.(m as ResultatDirect);
        this.notifier();
        return;
      // Les points arrivent APRES le verdict, et parfois pas du tout : la
      // salle ecrit au classement hors du chemin de l'annonce, pour qu'une
      // base indisponible ne retienne pas un resultat.
      case 'duel':
        this.ec.onDuel?.(m as DuelDirect);
        return;
      // LE RAPPEL. Il porte le nouveau pistolet, qu'on ramene dans notre
      // horloge comme le premier. `departPose` reste vrai : l'etat qui suit
      // porte deja ce nouveau depart, et il ne doit pas le redonner une
      // seconde fois par le chemin ordinaire.
      case 'rappel': {
        if (Number.isFinite(m.depart_n)) this.departN = m.depart_n;
        if (m.champ) this.dernierEtat = m as EtatSalle;
        const moiSorti = (m.fautifs || []).some((f: any) => f.id === this.moi);
        if (moiSorti) this.role = 'spectateur';
        this.ec.onRappel?.(m as Rappel,
          m.depart_a ? m.depart_a - (Date.now() + this.decalage) : null);
        return;
      }
      case 'enregistre':
        this.ec.onEnregistre?.(!!m.ok, m.erreur || null);
        return;
      // Le tchat rapide : il ne regarde pas l'ecran en cours, et passe donc
      // a cote des ecouteurs — les bulles vivent au-dessus des ecrans.
      case 'rapide':
        recevoirRapide(this, m);
        return;
      case 'rapide_refus':
        refusRapide();
        return;
      case 'mot':
        if (m.mot) this.ec.onMot?.(m.mot as MotDirect);
        return;
      case 'mot_duel':
        if (m.mot && m.mot.duel) this.ec.onMotDuel?.(m.mot as MotDuelDirect);
        return;
      // La salle ne fait que transporter : ce qui arrive ici n'a de sens que
      // pour la connexion audio, qui s'en charge.
      case 'sdp':
      case 'ice':
        this.ec.onSignal?.(m.t, m.charge);
        return;
    }
  }

  private presentationPose = false;

  private majEtat(m: any) {
    // L'hote peut changer en cours de salle (il est parti) : on relit le role
    // a chaque etat, pas seulement a la bienvenue.
    if (Array.isArray(m.joueurs) && this.moi) {
      this.suisHote = m.joueurs.some((j: JoueurSalle) => j.id === this.moi && j.hote);
    }
    if (m.champ && Number.isFinite(m.champ.depart_n) && this.departN != null) {
      this.departN = Math.max(this.departN, m.champ.depart_n);
    }
    // En tournoi, l'adversaire est quelqu'un qui court encore : un elimine
    // regarde depuis les tribunes.
    const autres = (m.joueurs || []).filter((j: JoueurSalle) => j.id !== this.moi);
    const autre = autres.find((j: JoueurSalle) => j.en_lice !== false) || autres[0];
    this.adversaire = autre ? autre.nom : '';
    // La distance est celle de la SALLE, fixee par celui qui l'a ouverte. Ce
    // qu'on avait demande en se connectant ne compte que si l'on etait le
    // premier ; pour tous les autres, le serveur l'a ignore.
    if (Array.isArray(m.epreuves) && m.epreuves.length) this.epreuves = m.epreuves.slice();
    this.dernierEtat = m as EtatSalle;
    this.ec.onEtat?.(m as EtatSalle);

    // Comme le depart, la presentation est annoncee a une date absolue. On la
    // ramene dans notre horloge une seule fois, et le reste se compte en local.
    const p = m.presentation;
    if (p && p.debut_a && !this.presentationPose) {
      this.presentationPose = true;
      this.ec.onPresentation?.({
        dansMs: p.debut_a - (Date.now() + this.decalage),
        par: p.par, micro: p.micro, ordre: p.ordre || [],
      });
    }
    if (!p) this.presentationPose = false;

    // Plusieurs distances : chacune a son pistolet, annonce sans que le
    // precedent ait ete retire. Une distance plus loin que celle dont on a
    // donne le depart en est donc un nouveau.
    const etape = Number.isFinite(m.etape) ? m.etape : 0;
    if (m.depart_a && (!this.departPose || etape > this.etapePosee)) {
      this.departPose = true;
      this.etapePosee = etape;
      // Le depart est une date, pas un signal : on la ramene dans notre
      // propre horloge et on laisse le jeu compter tout seul.
      this.ec.onDepart?.(m.depart_a - (Date.now() + this.decalage), m.depart_a);
    }
    if (!m.depart_a) { this.departPose = false; this.etapePosee = 0; }
    this.notifier();
  }

  private envoyer(o: any) {
    try {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(o));
      }
    } catch {
      // socket morte : onclose previendra
    }
  }

  /** Une date de la salle, ramenee dans notre horloge. */
  versLocal(tServeur: number): number { return tServeur - this.decalage; }

  pret(v: boolean) { this.envoyer({ t: 'pret', pret: v }); }
  /**
   * Hote : ramener la piste a ceux qui sont la et partir sans attendre les
   * couloirs vides. Vaut aussi « pret » pour lui ; les autres le disent encore.
   */
  lancerMaintenant() { this.envoyer({ t: 'lancer' }); }
  /** Passe une offre, une reponse ou un candidat ICE a l'autre pair. */
  signaler(type: 'sdp' | 'ice', charge: any) { this.envoyer({ t: type, charge }); }
  /** `c` : l'instant de notre course, en millisecondes. Une salle qui ne le
   *  connait pas l'ignore, et la course se joue comme avant. */
  position(d: number, c?: number, e?: number) {
    const o: any = c == null ? { t: 'pos', d } : { t: 'pos', d, c: Math.round(c) };
    if (this.departN) o.n = this.departN;
    // Plusieurs distances : laquelle. Une salle d'avant l'ignore.
    if (e != null) o.e = e;
    this.envoyer(o);
  }
  /** Plusieurs distances : la ligne de la distance `i`, qui n'est pas la derniere. */
  etape(i: number, ms: number) { this.envoyer({ t: 'etape', i, ms: Math.round(ms) }); }
  fini(ms: number) {
    const o: any = { t: 'fini', ms: Math.round(ms) };
    if (this.departN) o.n = this.departN;
    this.envoyer(o);
  }
  /**
   * Championnat : parti avant le coup. `ms` est l'instant de l'appui compte
   * depuis le pistolet, donc negatif. La salle juge et sanctionne ; le
   * telephone ne fait que dire ce qu'il a vu.
   */
  fauxDepart(ms: number) {
    this.envoyer({ t: 'faux_depart', ms: Math.round(ms), n: this.departN });
  }
  abandon() { this.envoyer({ t: 'abandon' }); }
  /** La meute : la bete m'a rattrape a `d` metres du depart. */
  mordu(d: number) { this.envoyer({ t: 'mordu', d: Math.round(d * 10) / 10 }); }
  /** Une phrase du tchat rapide : son identifiant, jamais son texte. */
  rapide(q: string) { this.envoyer({ t: 'rapide', q }); }

  fermer() {
    clearInterval(this.timerPing);
    clearInterval(this.timerVeille);
    debrancherRapide(this);
    try { this.ws?.close(); } catch { /* deja fermee */ }
    this.ws = null;
  }
}

/** Le lien a partager pour rejoindre une salle. */
export function lienSalle(code: string): string {
  const u = new URL(adressePublique());
  u.search = `?direct=${encodeURIComponent(code)}`;
  u.hash = '';
  return u.toString();
}

/** Un lien ?direct=CODE ouvre directement la salle correspondante. */
export function codeDirectUrl(): string {
  try {
    const v = new URL(window.location.href).searchParams.get('direct') || '';
    return /^[A-Za-z0-9]{4,10}$/.test(v) ? v.toUpperCase() : '';
  } catch {
    return '';
  }
}

export function nettoyerUrlDirect() {
  try {
    const u = new URL(window.location.href);
    if (!u.searchParams.has('direct')) return;
    u.searchParams.delete('direct');
    window.history.replaceState({}, '', u.toString());
  } catch {
    // pas d'historique : l'URL restera, sans consequence
  }
}

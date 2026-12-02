import React, { useEffect, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import { motion, AnimatePresence } from 'motion/react';
import { RESSORT, useAnimationsReduites } from '@/lib/mouvement';
import { Swords, ChevronUp, ChevronDown, Loader2, Radio, Check } from 'lucide-react';
import {
  fetchDuels, defierDepuisClassement, cleDiscipline, nomDiscipline,
  type DuelBoard, type DuelRow, type MonRang,
} from '@/game/duels';
import { getSavedName } from '@/game/leaderboard';
import {
  Drapeau, Medaille, Ecusson, Flamme, Approche, Sursis, MeilleureSerie, nomDuRang,
} from '@/components/Insignes';
import { useBarreSelection, LigneSelection } from './Selection';
import { Recruteurs } from './Recruteurs';
import { Nations } from './Nations';
import { SERIE_OUVERTE, ARENE_OUVERTE } from '@/game/canal';
import { ArenaDuels } from './arene/ArenaDuels';
import { useJeu, epreuvesDuJeu, nomCourt, jeuDe } from '@/game/jeux';
import { useRetour } from '@/hooks/use-retour';
import { usePresences, parNom } from '@/game/presence';
import { PointPresence } from './PointPresence';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');


/**
 * Fleche de deplacement depuis la derniere visite.
 *
 * La fleche et la couleur ne suffisent pas : un lecteur d'ecran ne voit ni
 * l'une ni l'autre, et « 2 » tout seul ne veut rien dire. Le texte lu est donc
 * ecrit a cote, invisible a l'oeil.
 */
function Mouvement({ move, reduit }: { move: number; reduit: boolean }) {
  const { N } = SprinterApp;
  if (!move) return <span className="w-8 shrink-0" />;
  const monte = move > 0;
  return (
    <motion.span
      initial={reduit ? false : { opacity: 0, y: monte ? 6 : -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`w-8 shrink-0 flex items-center justify-center gap-0.5 text-[10px] font-bold
        ${monte ? 'text-emerald-400' : 'text-destructive'}`}
    >
      {monte ? <ChevronUp className="w-3 h-3" aria-hidden />
             : <ChevronDown className="w-3 h-3" aria-hidden />}
      <span aria-hidden>{Math.abs(move)}</span>
      <span className="sr-only">
        {N.t(monte ? 'duel_monte_a11y' : 'duel_descend_a11y', { n: String(Math.abs(move)) })}
      </span>
    </motion.span>
  );
}

/**
 * Le classement des duels, et l'endroit d'ou l'on repart au combat.
 *
 * On y prend quelqu'un en duel comme au TOP 500 : une epreuve en haut, une
 * epee sur chaque ligne. C'est la meme mecanique parce que c'est le meme
 * geste, et la difference entre les deux ecrans n'a jamais ete la — le TOP 500
 * classe la vitesse, celui-ci l'engagement.
 *
 * `epreuves` sont celles qu'on vient de courir, quand on arrive d'une course.
 * Elles ne commandent plus le bouton, elles le PREREGLENT : sortir d'un 400 m
 * et defier quelqu'un dessus reste ce qu'on veut faire neuf fois sur dix, mais
 * ne pas en sortir n'est plus une raison de ne rien pouvoir faire. C'etait le
 * defaut de cet ecran : ouvert depuis l'accueil, il n'etait qu'une page qu'on
 * lit, sans un seul moyen d'entrer dans un duel.
 */
type ProprietesClassement = {
  onClose: () => void;
  epreuves?: string[];
  surInviter?: (nom: string) => Promise<boolean>;
};

/**
 * L'AIGUILLAGE. Les six ecrans qui ouvrent le classement des duels l'importent d'ici :
 * l'arene les remplace tous d'un coup quand ARENE_OUVERTE est vraie (le canal de test
 * pour commencer), et l'ancien classement reste celui de la production en attendant.
 */
export function DuelRanking(props: ProprietesClassement) {
  return ARENE_OUVERTE ? <ArenaDuels {...props} /> : <DuelRankingClassique {...props} />;
}

function DuelRankingClassique({ onClose, epreuves, surInviter }: {
  onClose: () => void;
  epreuves?: string[];
  /**
   * Quand elle est fournie, l'ecran ne sert plus a defier mais a CHOISIR des
   * adversaires pour une course en direct.
   *
   * Une prop plutot qu'un drapeau `mode` : ce qui change n'est pas un
   * affichage, c'est ce que fait le bouton de chaque ligne — et le passer
   * directement evite d'avoir a deviner, depuis ici, ce que le parent veut
   * faire du nom. Le classement ne connait pas les salles, et c'est bien.
   *
   * Rend `true` si le choix a ete pris en compte, `false` sinon : la ligne
   * s'allume ou pas selon la reponse, sans que cet ecran ait a savoir
   * pourquoi.
   */
  surInviter?: (nom: string) => Promise<boolean>;
}) {
  // Le glissement depuis le bord gauche fait ce que fait la croix. Les
  // tableaux ouverts d'ici — nations, recruteurs — s'annoncent a leur tour :
  // un retour rend donc les duels avant de rendre l'accueil.
  useRetour(onClose);
  /** Ceux qu'on vient de convier, pour que la ligne le montre. */
  const [convies, setConvies] = useState<string[]>([]);
  const [invitEnCours, setInvitEnCours] = useState<string | null>(null);

  const inviter = async (nom: string) => {
    if (!surInviter || invitEnCours || convies.includes(nom)) return;
    setInvitEnCours(nom);
    const ok = await surInviter(nom);
    setInvitEnCours(null);
    if (ok) setConvies(c => [...c, nom]);
  };
  const [defiEnCours, setDefiEnCours] = useState<string | null>(null);
  /**
   * L'AUTRE CLASSEMENT, a une touche d'ici.
   *
   * Celui-ci classe la vitesse ; l'autre classe la portee — contre qui on
   * court le plus. Ils se lisent au meme endroit parce qu'on y vient pour la
   * meme raison : se chercher. Et le second donne une place a ceux que le
   * premier ne recompensera jamais.
   */
  const [voirRecruteurs, setVoirRecruteurs] = useState(false);
  const [voirNations, setVoirNations] = useState(false);
  /**
   * Les trois epreuves du jeu courant, dans l'ordre d'un programme.
   *
   * Jumper n'en a pas : ses concours n'ont pas encore de duels. Ouvert
   * depuis son accueil, l'ecran montre donc ceux du sprint, les seuls qui
   * existent, plutot qu'un selecteur vide.
   */
  const jeu = useJeu();
  const RACE_KEYS: readonly string[] = epreuvesDuJeu(jeu).length ? epreuvesDuJeu(jeu) : epreuvesDuJeu('sprinter');

  /**
   * L'epreuve du duel a venir.
   *
   * On garde un tableau, et pas une seule cle : quand on arrive d'un one shot
   * a plusieurs epreuves, le defi rejoue la meme combinaison — c'est ce qui
   * existait, et le perdre ferait d'un 100 + 200 un simple 100. Toucher un
   * bouton ramene a une epreuve unique, ce qui est la lecture normale d'un
   * selecteur.
   */
  const [choix, setChoix] = useState<string[]>(() => {
    const e = (epreuves || []).filter(k => RACE_KEYS.includes(k));
    return e.length ? e : [RACE_KEYS[0]];
  });

  const defier = async (nom: string) => {
    if (!choix.length || defiEnCours) return;
    setDefiEnCours(nom);
    try {
      const { cible } = await defierDepuisClassement(nom, choix);
      // Sans cible retrouvee, la course part quand meme et finira sur un code
      // a envoyer soi-meme. On le retient pour que l'ecran d'arrivee le dise.
      SprinterApp.G.defiSansCible = !cible ? nom : null;
      onClose();
    } catch {
      setDefiEnCours(null);
    }
  };

  const { N } = SprinterApp;
  const [board, setBoard] = useState<DuelBoard | null>(null);
  const [chargement, setChargement] = useState(true);
  const moiKey = (getSavedName() || '').trim().toLowerCase();

  /**
   * La discipline affichée, déduite du sélecteur.
   *
   * Le sélecteur ne préréglait que le duel à venir ; il commande maintenant
   * aussi le classement qu'on lit, parce qu'il n'y en a plus un seul. C'est le
   * même geste et la même ligne à l'écran : choisir le 400 m, c'est demander
   * qui est fort sur 400 m ET partir se battre dessus.
   */
  const discipline = cleDiscipline(choix);

  useEffect(() => {
    let annule = false;
    setChargement(true);
    fetchDuels(discipline).then(b => { if (!annule) { setBoard(b); setChargement(false); } });
    // Le classement bouge pendant qu'on le regarde : on rafraichit sans
    // remettre le repere de visite, sinon les fleches s'effaceraient seules.
    const id = setInterval(() => {
      fetchDuels(discipline, false).then(b => { if (!annule && b) setBoard(b); });
    }, 20000);
    return () => { annule = true; clearInterval(id); };
  }, [discipline]);

  const rows = board?.classement || [];
  const bareme = board?.bareme;
  /**
   * QUI EST LA. Croise avec le classement par le nom : la presence ne connait
   * que des noms reserves et relies a leur appareil, c'est-a-dire exactement
   * ceux qu'une invitation peut joindre.
   */
  const presences = usePresences();
  const presents = parNom(presences);
  const presentDe = (nom: string) => presents.get(nom.trim().toLowerCase());
  /**
   * Ne montrer que ceux qui sont la. Allume d'office quand on choisit des
   * adversaires pour un direct : c'est la seule question qu'on se pose alors —
   * qui peut venir courir maintenant.
   */
  const [seulEnLigne, setSeulEnLigne] = useState(!!surInviter);
  /**
   * EN LIGNE, MAIS PAS DANS CE CLASSEMENT (03/10). Une epreuve ne classe que
   * ceux qui s'y sont deja battus — le 03/10, deux joueurs au 110 m haies,
   * aucun au 100 m haies —, si bien que dans Hurdlers les joueurs en ligne
   * n'apparaissaient nulle part. Ils viennent sous le classement, sans rang :
   * ce sont justement ceux qu'on peut defier ou inviter maintenant.
   */
  const classes = new Set(rows.map(r => r.name.trim().toLowerCase()));
  const horsClassement = [...presents.values()].filter(p => {
    const k = String(p.nom).trim().toLowerCase();
    return k !== '' && k !== moiKey && !classes.has(k);
  });
  const autresEnLigne = rows.filter(r =>
    r.name.trim().toLowerCase() !== moiKey && presentDe(r.name)).length + horsClassement.length;
  const lignes = seulEnLigne
    ? rows.filter(r => r.name.trim().toLowerCase() === moiKey || presentDe(r.name))
    : rows;
  /** Defier, ou convier en direct : les memes boutons pour toute ligne. */
  const boutons = (nom: string) => (
    <>
      {/* Prendre cette personne en duel, sur l'epreuve
          choisie au-dessus. Sur toutes les lignes sauf la
          sienne, et depuis n'importe ou — l'accueil compris,
          ou le classement n'ouvrait sur rien. */}
      {!surInviter && (
        <button
          onClick={() => defier(nom)}
          disabled={!!defiEnCours}
          title={`${N.t('challenge_them')} — ${nom}`}
          aria-label={`${N.t('challenge_them')} ${nom}`}
          className="shrink-0 w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center
                     text-primary/70 border border-primary/30 hover:bg-primary/15
                     hover:text-primary disabled:opacity-30 transition-colors"
        >
          {defiEnCours === nom
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Swords className="w-3.5 h-3.5 md:w-4 md:h-4" />}
        </button>
      )}
      {/* Le meme geste, mais pour une course en direct : on
          convie au lieu de defier. Une ligne deja conviee
          reste allumee et ne se reclique pas — sans quoi on
          enverrait trois invitations a la meme personne sans
          s'en apercevoir. */}
      {surInviter && (
        <button
          onClick={() => inviter(nom)}
          disabled={!!invitEnCours || convies.includes(nom)}
          title={`${N.t('live_inviter')} — ${nom}`}
          aria-label={`${N.t('live_inviter')} ${nom}`}
          className={`shrink-0 w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center
                     border transition-colors ${
            convies.includes(nom)
              ? 'text-background bg-emerald-400 border-emerald-400'
              : 'text-primary/70 border-primary/30 hover:bg-primary/15 hover:text-primary'
          } disabled:opacity-100`}
        >
          {invitEnCours === nom
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : convies.includes(nom)
              ? <Check className="w-3.5 h-3.5 md:w-4 md:h-4" />
              : <Radio className="w-3.5 h-3.5 md:w-4 md:h-4" />}
        </button>
      )}
    </>
  );
  const reduit = useAnimationsReduites();
  // Où tombe la barre des sélectionnés, si elle tombe quelque part. Le hook
  // rend `null` dès qu'elle ne serait pas exacte — voir useBarreSelection.
  // La discipline en fait partie : le championnat de France du 100 m ne
  // sélectionne personne dans le classement du 400 m, et y tracer sa barre
  // désignerait des gens qui ne courent pas.
  const barre = useBarreSelection(rows, discipline);
  // Mes divisions ailleurs, pour la ligne qui les rappelle sous la mienne.
  // Les autres disciplines DU MEME JEU : les haies n'ont rien a dire sous un
  // classement de sprint.
  const ailleurs = (board?.mes_epreuves || []).filter(r => r.epreuve !== discipline
    && jeuDe(String(r.epreuve).split('+')[0]) === jeuDe(String(discipline).split('+')[0]));

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col items-center
                    pointer-events-auto overflow-y-auto overflow-x-hidden
                    px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                    pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
      <div className="w-full max-w-lg mx-auto flex flex-col items-center py-6 md:py-8 gap-4">

        {/* L'EN-TETE TIENT DANS LA LARGEUR D'UN TELEPHONE, CROIX COMPRISE.
            Le titre et les trois boutons sur une seule ligne demandaient 403 px
            la ou un telephone en offre 375 : la croix tombait entierement hors
            du cadre, et comme le panneau defile aussi de cote, il fallait
            pousser la page vers la droite pour decouvrir qu'elle existait.
            En dessous de 640 px, les deux tableaux voisins passent donc sur une
            seconde ligne et la croix reste seule a droite du titre — la ou on
            la cherche, visible des l'ouverture. */}
        <div className="w-full flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Swords className="w-5 h-5 text-primary shrink-0" />
            <div className="flex flex-col min-w-0">
              <h2 className="font-black font-display tracking-tight text-primary text-xl md:text-2xl leading-tight">
                {N.t('duel_title')}
              </h2>
              <span className="text-[9px] md:text-[10px] text-muted-foreground tracking-wide">
                {N.t('duel_sub')}
              </span>
            </div>
          </div>
          {/* La croix avant les deux autres dans le flux : c'est elle qui doit
              rester collee au titre quand la ligne se casse en deux. `order`
              la renvoie a sa place habituelle — tout a droite — des que la
              largeur revient. */}
          <button onClick={onClose}
                  className="order-2 sm:order-3 shrink-0 p-2 rounded-xl bg-card/80 border border-white/10 hover:bg-white/10 transition-colors">
            <img src={`${BASE}/icons/cross.png`} alt="" className="w-4 h-4 opacity-80" />
          </button>
          {/* LES TROIS TABLEAUX SONT VOISINS, ET C'EST LE PROPOS. Celui des
              duels classe des chronos, celui des recruteurs classe ce qu'on
              amene, celui des nations classe ce qu'on est ensemble. Un joueur
              qui ne gagnera jamais le premier peut gagner les deux autres —
              encore faut-il qu'il les voie depuis le premier. */}
          <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-end gap-2 shrink-0">
            <button onClick={() => setVoirNations(true)}
                    className="px-3 py-2 rounded-xl bg-card/80 border border-white/10
                               hover:bg-white/10 transition-colors
                               text-[10px] font-bold tracking-widest text-muted-foreground">
              {N.t('nat_ouvrir')}
            </button>
            <button onClick={() => setVoirRecruteurs(true)}
                    className="px-3 py-2 rounded-xl bg-card/80 border border-white/10
                               hover:bg-white/10 transition-colors
                               text-[10px] font-bold tracking-widest text-muted-foreground">
              {N.t('recr_ouvrir')}
            </button>
          </div>
        </div>

        {/* La regle, en une phrase.
            Les chiffres du bareme ne sont plus affiches, et pas par pudeur :
            ils ne veulent plus rien dire pris seuls. Ce qu'un duel rapporte
            depend d'ou l'on se situe par rapport a sa division — annoncer
            « +25 » a quelqu'un qui en recevra quarante serait faux. Ce qui
            reste vrai, et suffit a jouer, c'est le sens de l'asymetrie. */}
        {bareme && (
          <p className="w-full text-[9px] md:text-[10px] text-muted-foreground/80
                        text-center leading-snug px-2">
            {N.t('duel_regle')}
          </p>
        )}

        {/* La discipline : celle du classement affiché, et celle du duel.
            Meme selecteur qu'au TOP 500, au meme endroit de l'ecran : c'est le
            meme choix, et deux presentations differentes du meme choix se
            paient a chaque fois qu'on passe de l'un a l'autre.
            Il est PREREGLE sur ce qu'on vient de courir quand on arrive d'une
            course, et sur le 100 m sinon — jamais vide : un ecran ou il faut
            choisir avant de pouvoir agir demande deux gestes la ou il en
            fallait un.
            Depuis que les niveaux ne sont plus partagés, il fait aussi CHANGER
            DE CLASSEMENT : il y a une échelle par distance, et la montrer
            revient à répondre à la seule question qu'on se pose ici — qui est
            fort sur ce que je m'apprête à courir. */}
        <div className="w-full flex flex-col gap-1.5">
          <span className="text-[9px] md:text-[10px] font-bold tracking-widest
                           text-muted-foreground text-center">
            {N.t('duel_sur')}
          </span>
          <div className="flex gap-2">
            {RACE_KEYS.map(k => (
              <button
                key={k}
                onClick={() => setChoix([k])}
                aria-pressed={choix.includes(k)}
                className={`flex-1 py-2 rounded-xl font-bold tracking-wider transition-all
                            border-b-2 text-sm md:text-base
                  ${choix.includes(k)
                    ? 'bg-primary/20 text-primary border-primary'
                    : 'bg-card/80 text-muted-foreground border-transparent hover:bg-white/10'}`}
              >
                {nomCourt(k)}
              </button>
            ))}
          </div>
        </div>

        {/* Ma position, mise en avant.
            Le rang general reste, mais ce n'est plus lui qu'on vient chercher :
            a mille joueurs, « 347e » ne raconte rien. La division, si — et la
            barre dit combien il reste avant la suivante, ce qu'un total de
            points ne disait pas. */}
        {board?.moi && (
          <div className="w-full rounded-xl border border-primary/40 bg-primary/10 px-4 py-3
                          flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-black text-primary text-lg shrink-0">
                  {N.ord(board.moi.rank)}
                </span>
                <span className="font-bold text-primary truncate">{N.t('duel_you')}</span>
                {/* Sur SA ligne, et seulement la : le combo, ce qu'il reste
                    avant de l'allumer quand on en est a une ou deux victoires,
                    et le record a cote. Les trois sur cinq cents lignes
                    seraient cinq cents comptes a rebours qui ne regardent
                    personne ; sur la sienne, c'est ce qu'on vient chercher. */}
                {SERIE_OUVERTE && <>
                  <Flamme serie={board.moi.serie} taille="grand" />
                  <Sursis fin={board.moi.serie_fin} />
                  <Approche serie={board.moi.serie} />
                  <MeilleureSerie max={board.moi.serie_max} serie={board.moi.serie} />
                </>}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Mouvement move={board.moi.move || 0} reduit={reduit} />
              </div>
            </div>
            {/* Le rang en entier, sur sa propre ligne : c'est la seule ligne
                de l'ecran ou il a la place de s'ecrire, et c'est celle qu'on
                vient lire. Sans la distance : elle est écrite en toutes
                lettres dans le sélecteur, juste au-dessus. */}
            <Ecusson etage={board.moi.etage} division={board.moi.division}
                     className="self-start" />
            {board.echelle && board.moi.etage !== 'legende' && (
              <div className="flex flex-col gap-1">
                <div className="h-1.5 rounded-full bg-black/40 overflow-hidden"
                     role="progressbar" aria-valuemin={0}
                     aria-valuemax={board.echelle.lp_par_palier}
                     aria-valuenow={board.moi.lp}
                     aria-label={nomDuRang(board.moi.etage, board.moi.division)}>
                  <motion.span className="block h-full bg-primary rounded-full"
                    initial={false}
                    animate={{ width: `${Math.min(100, (board.moi.lp / board.echelle.lp_par_palier) * 100)}%` }}
                    transition={reduit ? { duration: 0 } : RESSORT.jauge} />
                </div>
                <span className="text-[9px] text-primary/80 tabular-nums text-right">
                  {N.t('duel_reste', {
                    n: `${Math.max(0, board.echelle.lp_par_palier - board.moi.lp)} ${N.t('duel_lp')}`,
                  })}
                </span>
              </div>
            )}
            {board.moi.etage === 'legende' && (
              <span className="text-[9px] text-primary/80 tabular-nums text-right">
                {board.moi.lp} {N.t('duel_lp')}
              </span>
            )}
          </div>
        )}
        {!chargement && !board?.moi && (
          <div className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-2 text-center">
            <span className="text-[10px] md:text-xs text-muted-foreground">
              {N.t(ailleurs.length ? 'duel_unranked_ici' : 'duel_unranked')}
            </span>
          </div>
        )}

        {/* MES AUTRES DISTANCES.
            C'est la ligne qui rend le changement visible : être régional sur
            100 m et débutant sur 400 m n'est plus une contradiction, c'est ce
            que raconte cette rangée. Elle ne s'affiche que s'il y a autre
            chose à dire — un joueur qui n'a couru qu'une distance n'a pas
            besoin qu'on lui rappelle qu'il n'en a couru qu'une. */}
        {!chargement && ailleurs.length > 0 && (
          <div className="w-full flex flex-col gap-1">
            <span className="text-[9px] font-bold tracking-widest text-muted-foreground/80">
              {N.t('duel_ailleurs')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ailleurs.map((r: MonRang) => (
                <button key={r.epreuve}
                        onClick={() => setChoix(r.epreuve.split('+'))}
                        title={nomDiscipline(r.epreuve)}
                        className="rounded-md hover:opacity-80 transition-opacity">
                  <Ecusson etage={r.etage} division={r.division}
                           epreuve={r.epreuve} compact />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="w-full bg-card/70 border border-white/10 rounded-2xl p-3 md:p-4 shadow-2xl">
          {chargement && (
            <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-8">
              <Loader2 className="w-4 h-4 animate-spin" /> {N.t('loading_ranks')}
            </p>
          )}
          {!chargement && rows.length === 0 && (
            <div className="py-8 flex flex-col items-center gap-2">
              <p className="text-sm text-muted-foreground text-center">{N.t('duel_empty')}</p>
              <p className="text-[10px] text-muted-foreground/70 text-center">{N.t('duel_must')}</p>
            </div>
          )}
          {!chargement && rows.length > 0 && (
            <>
              <div className="flex items-center justify-between gap-2 px-1 pb-2 mb-1 border-b border-white/10">
                <span className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground shrink-0">
                  {/* sous le filtre, ce qu'on voit : pas les 237 du classement */}
                  {(seulEnLigne ? lignes : rows).length} {(seulEnLigne ? lignes : rows).length > 1 ? 'joueurs' : 'joueur'}
                </span>
                {/* Le filtre, et combien il en garde. Le chiffre compte les
                    AUTRES : se compter soi-meme ferait croire qu'il y a
                    quelqu'un a inviter quand on est seul. */}
                <button
                  onClick={() => setSeulEnLigne(v => !v)}
                  aria-pressed={seulEnLigne}
                  aria-label={N.t('pres_filtre_a11y')}
                  className={`shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-lg border
                              text-[9px] md:text-[10px] font-bold tracking-widest transition-colors
                    ${seulEnLigne
                      ? 'bg-emerald-400/15 border-emerald-400/60 text-emerald-300'
                      : 'bg-black/20 border-white/10 text-muted-foreground hover:bg-white/10'}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${autresEnLigne ? 'bg-emerald-400' : 'bg-white/25'}`} />
                  {N.t('pres_filtre')}
                  <span className="tabular-nums">{autresEnLigne}</span>
                </button>
                <span className="text-[9px] md:text-[10px] text-muted-foreground/70 truncate min-w-0 text-right">
                  {N.t('duel_since')}
                </span>
              </div>
              {seulEnLigne && autresEnLigne === 0 && (
                <div className="py-6 flex flex-col items-center gap-3">
                  <p className="text-xs text-muted-foreground text-center">{N.t('pres_personne')}</p>
                  <button onClick={() => setSeulEnLigne(false)}
                          className="px-3 py-2 rounded-xl bg-card/80 border border-white/10 hover:bg-white/10
                                     text-[10px] font-bold tracking-widest text-muted-foreground transition-colors">
                    {N.t('pres_tout')}
                  </button>
                </div>
              )}
              {/* layout anime : une ligne qui change de rang glisse a sa place.
                  Pas de hauteur minimale sous le filtre EN LIGNE : la liste y
                  tient souvent en une ligne, et ce vide repoussait sous le bord
                  de l'ecran les joueurs en ligne pas encore classes (21/10). */}
              <div className={`flex flex-col gap-1.5 max-h-[calc(100dvh-24rem)] ${seulEnLigne ? '' : 'min-h-[36vh]'} overflow-y-auto overscroll-contain pr-1`}>
                <AnimatePresence initial={false}>
                  {(seulEnLigne && autresEnLigne === 0 ? [] : lignes).map((r: DuelRow) => {
                    const moi = r.name.trim().toLowerCase() === moiKey;
                    const present = moi ? undefined : presentDe(r.name);
                    return (
                      <React.Fragment key={r.name.toLowerCase()}>
                      <motion.div
                        layout={reduit ? false : true}
                        transition={reduit ? { duration: 0 } : RESSORT.rang}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border
                          ${moi ? 'bg-primary/15 border-primary/40' : 'border-white/5 bg-black/20'}`}
                      >
                        <span className={`font-bold w-6 md:w-8 shrink-0 text-xs md:text-sm
                          ${r.rank === 1 ? 'text-primary' : r.rank === 2 ? 'text-slate-300'
                            : r.rank === 3 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                          {r.rank}.
                        </span>
                        <Mouvement move={r.move || 0} reduit={reduit} />
                        {/* Le pseudo occupe sa ligne entiere. La medaille est
                            passee en dessous, avec le bilan : mise a cote du
                            nom elle le faisait tronquer, et c'est le nom qu'on
                            vient lire. */}
                        <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Drapeau pays={r.pays} className="text-[13px]" />
                            <span className={`font-bold tracking-wide truncate text-xs md:text-sm
                              ${moi ? 'text-primary' : 'text-foreground'}`}>
                              {r.name}
                            </span>
                            <PointPresence p={present} />
                            {/* Le combo reste sur la ligne du pseudo, la ou la
                                medaille n'a pas pu rester : une serie se lit A
                                COTE DU NOM, sinon c'est une statistique de
                                plus. Il y tient parce qu'il n'a ni cadre ni
                                fond — c'est sa couleur qui le detache, pas une
                                forme de plus sur une ligne qui en porte
                                deja cinq. */}
                            {SERIE_OUVERTE && <Flamme serie={r.serie} />}
                          </span>
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Medaille m={r.medaille} />
                            <Ecusson etage={r.etage} division={r.division} lp={r.lp} compact />
                            {/* Ce qu'il fait, avant le bilan : c'est ce qui
                                decide si on l'invite maintenant. */}
                            {present && (
                              <span className={`text-[9px] md:text-[10px] font-bold shrink-0
                                ${present.quoi === 'menu' ? 'text-emerald-400' : 'text-amber-400'}`}>
                                {N.t('pres_' + present.quoi)}
                              </span>
                            )}
                            <span className="text-[9px] md:text-[10px] text-muted-foreground truncate">
                              {N.t('duel_record', { v: r.wins, d: r.losses, n: r.draws })}
                            </span>
                          </span>
                        </div>
                        {!moi && boutons(r.name)}
                      </motion.div>
                      {/* LA LIGNE DE SÉLECTION, tracée juste sous le dernier
                          qualifié du pays de ce joueur.
                          Elle ne dit rien à qui n'a pas de championnat annoncé,
                          et elle disparaît dès la clôture : après le gel, ce
                          classement ne sélectionne plus personne, et un trait
                          posé dessus désignerait des gens qui ne courent pas. */}
                      {barre?.apres === r.name.trim().toLowerCase() && (
                        <LigneSelection barre={barre} />
                      )}
                      </React.Fragment>
                    );
                  })}
                </AnimatePresence>
              </div>
            </>
          )}
          {!chargement && horsClassement.length > 0 && (
            <div className={`flex flex-col gap-1.5 ${rows.length > 0 ? 'mt-3 pt-3 border-t border-white/10' : ''}`}>
              <span className="px-1 text-[9px] md:text-[10px] font-bold tracking-widest text-emerald-300/90">
                {N.t('pres_hors_classement')}
              </span>
              {horsClassement.map(p => (
                <div key={'enligne-' + p.nom.toLowerCase()}
                     className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/5 bg-black/20">
                  <span className="font-bold w-6 md:w-8 shrink-0 text-xs md:text-sm text-muted-foreground/50">–</span>
                  <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold tracking-wide truncate text-xs md:text-sm text-foreground">
                        {p.nom}
                      </span>
                      <PointPresence p={p} />
                    </span>
                    <span className={`text-[9px] md:text-[10px] font-bold
                      ${p.quoi === 'menu' ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {N.t('pres_' + p.quoi)}
                    </span>
                  </div>
                  {boutons(p.nom)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Il se pose PAR-DESSUS plutot que de remplacer la liste : on y jette
          un oeil et on revient, sans perdre l'epreuve choisie ni la position
          de defilement de celui qu'on etait en train de regarder. */}
      {voirRecruteurs && <Recruteurs onClose={() => setVoirRecruteurs(false)} />}
      {voirNations && <Nations onClose={() => setVoirNations(false)} />}
    </div>
  );
}

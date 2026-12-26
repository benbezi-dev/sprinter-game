import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MONTEE } from '@/lib/mouvement';
import { Loader2, Eye, Share2 } from 'lucide-react';
import { adressePublique } from '@/game/canal';
import { SprinterApp, brancherSalle } from '@/game/engine';
import { SalleRelais, TAILLE, PORTEE, ELAN, type EtatRelais, type UneSalleRelais } from '@/game/salle-relais';
import { SalleRelaisSolo, noterRecordSolo } from '@/game/salle-relais-solo';
import { simulerEquipesAdverses, graine, indexDe, temoinDe, type EquipeAdverse } from '@/game/relais-adverses';
import { programmerLeFilm, arreterLeFilm, jeterLeFilm } from '@/game/film-course';
import { Marque, Couloir, BoutonTemoin, Fin, pourquoiElimine, Vestiaire, couleurDe, chrono } from './relais-pieces';

/**
 * La course de relais d'une equipe, cote joueur.
 *
 * Quatre ecrans qui n'en font qu'un, parce qu'ils se suivent sans qu'on ait le
 * temps de naviguer : l'attente en zone, la tape du temoin, la vue spectateur
 * pendant les portions des autres, et la fin.
 *
 * Le client n'arbitre rien. Il annonce sa marque, sa position, sa tape et son
 * chrono ; c'est la salle qui date les deux tapes sur son horloge, verifie la
 * geometrie et tranche. Un passage rate elimine toute l'equipe — laisser ce
 * jugement a l'un des deux telephones serait laisser une equipe se faire
 * eliminer par la latence de son coequipier.
 *
 * Cet ecran se pose PAR-DESSUS la piste, et non dans l'onglet du vestiaire :
 * le temoin se passe pendant la course, et l'onglet, lui, disparait au coup de
 * pistolet avec tout l'ecran-titre.
 */

export function CourseRelais({ equipe, solo, salon, onQuitter, onRejouer }: {
  equipe: string;
  /** Relais en solo : mon rang, les trois autres sont des relayeurs fictifs. */
  solo?: { rang: number };
  /**
   * Salon de relais : `equipe` est son code. On y court a deux, trois ou
   * quatre, et les places libres sont courues par des fictifs du serveur.
   */
  salon?: { rang: number };
  onQuitter: () => void;
  /** Solo et salon : recourir tout de suite, a la place qu'on tient (`rang`). */
  onRejouer?: (rang: number) => void;
}) {
  const { N } = SprinterApp;
  const [e, setE] = useState<EtatRelais | null>(null);
  const [pret, setPret] = useState(false);
  const [marque, setMarque] = useState(0);
  const [erreur, setErreur] = useState('');
  /**
   * Ou est le temoin, en direct.
   *
   * Il ne peut pas venir de `e.temoin_d` : les messages d'etat complets
   * n'arrivent qu'aux passages et aux entrees, si bien que le temoin y reste
   * fige entre deux transmissions. Un receveur ne verrait jamais son porteur
   * approcher, et son bouton ne s'armerait pas — la seule chose qu'il ait a
   * faire de toute la course.
   */
  const [temoinD, setTemoinD] = useState(0);
  /**
   * LA DISTANCE ENTRE MON PARTENAIRE ET MOI, en metres.
   *
   * C'est elle qui decide de la transmission depuis qu'un contact est exige
   * (`PORTEE` dans worker/src/relais-course.js). Avant, le bouton s'armait
   * sur la seule approche du temoin — « le porteur est a douze metres de ma
   * zone » — et le temoin sautait par-dessus vingt metres de piste.
   *
   * `null` tant qu'il n'y a personne a qui tendre la main.
   */
  const [bras, setBras] = useState<number | null>(null);
  /** Une main tendue dans le vide, a montrer une seconde. */
  const [rate, setRate] = useState(0);
  const salle = useRef<UneSalleRelais | null>(null);
  /**
   * Un pistolet a-t-il retenti depuis qu'on est entre ? Au salon, revenir apres
   * une arrivee (REJOUER) retrouve la course precedente, close, telle que le
   * serveur la garde pour les autres : sans ce drapeau on tomberait aussitot
   * sur son ecran d'arrivee, au lieu de la salle d'attente.
   */
  const departVu = useRef(false);
  /** Ou est notre temoin, en direct : il sert au classement des equipes. */
  const temoinVu = useRef(0);
  /** Les equipes adverses de cette course, calculees au pistolet (relais-adverses.ts). */
  const adverses = useRef<EquipeAdverse[]>([]);
  const rejeuAdverses = useRef<ReturnType<typeof setInterval> | null>(null);
  const porteur = useRef(1);
  /** Ou est chacun, par rang de relais — nourri par la salle, dix fois par seconde. */
  const ou = useRef<Record<number, number>>({});
  /**
   * Le dernier etat recu, en miroir.
   *
   * Les rappels de la salle sont poses UNE FOIS, au montage : ils capturent
   * le `e` de ce rendu-la, c'est-a-dire `null`. Lire l'etat depuis une ref
   * est ce qui leur donne acces a l'etat courant — la liste des joueurs, sans
   * laquelle on ne sait pas a quel identifiant appartient un rang de relais.
   */
  const etatRef = useRef<EtatRelais | null>(null);

  /**
   * Recalcule la distance qui me separe de mon partenaire de transmission.
   *
   * Mon partenaire n'est pas n'importe qui : c'est le porteur si je recois,
   * le relayeur suivant si je donne, et personne le reste du temps. Hors de
   * ces deux cas, le bouton n'a pas a s'armer.
   */
  const majBras = () => {
    const moi = salle.current?.monRelais || 0;
    const p = porteur.current;
    const partenaire = moi === p + 1 ? p : (moi === p && moi < TAILLE ? moi + 1 : 0);
    if (!partenaire || !moi) { setBras(null); return; }
    const a = ou.current[moi], b = ou.current[partenaire];
    if (a == null || b == null) { setBras(null); return; }
    setBras(Math.abs(a - b));
  };

  useEffect(() => {
    const ecouteurs: ConstructorParameters<typeof SalleRelais>[1] = {
      onEtat: (etat) => {
        porteur.current = etat.porteur;
        etatRef.current = etat;
        // Le temoin change de main : le dessin le lit sur le coureur, et
        // c'est la salle qui dit lequel l'a.
        SprinterApp.porteurDuTemoin(etat.porteur);
        setTemoinD(etat.temoin_d); temoinVu.current = etat.temoin_d;
        setE(etat);
        majBras();
      },
      // Le porteur ne recoit pas ses propres positions en echo : les siennes
      // lui viennent du moteur, celles des autres de la salle.
      //
      // On ne s'en sert plus seulement pour suivre le temoin. Chaque position
      // recue fait DEUX choses de plus : elle fait avancer le coequipier sur
      // ma piste — sans quoi il n'y serait pas — et elle remet a jour la
      // distance qui nous separe, celle dont depend la transmission.
      onPos: (relais, d, c) => {
        ou.current[relais] = d;
        if (relais === porteur.current) { setTemoinD(d); temoinVu.current = d; }
        const j = (etatRef.current?.joueurs || []).find(x => x.relais === relais);
        // Avec l'instant de SA course, quand la salle le transmet : le
        // coequipier est dessine ou il en est a notre instant, et non ou il
        // etait quand le paquet est parti — la transmission se voit la ou
        // elle se joue. Voir recevoirPosition dans sprinter-app.js.
        if (j) SprinterApp.liveDistDe(j.id, d, c);
        majBras();
      },
      onDepart: (dansMs, departA) => {
        departVu.current = true;
        // Le coup de pistolet est celui de TOUT LE MONDE, pas seulement du
        // premier relayeur. Les quatre entrent en course a la meme seconde :
        // les trois autres sont debout dans leur zone, libres de s'elancer
        // quand ils jugent le temoin assez proche. C'est exactement le sport —
        // partir trop tot fait sortir de la zone, partir trop tard laisse le
        // porteur depasser — et cela ne demande aucun bouton : s'elancer,
        // c'est se mettre a courir.
        // LES TROIS AUTRES ENTRENT SUR MA PISTE, dans mon couloir.
        //
        // `autres: []` laissait l'ecran vide de tout coequipier : on voyait
        // un coureur seul, et le temoin changeait de main sans que rien ne se
        // croise a l'image. `equipiers` les pose a leur marque, decales d'un
        // tiers de couloir pour qu'on lise les deux corps au moment ou ils se
        // rejoignent.
        const mesEquipiers = (etatRef.current?.joueurs || [])
          .filter(j => j.relais !== s.monRelais)
          .map(j => ({ id: j.id, nom: j.nom, relais: j.relais }));
        // Les marques d'elan : toutes en solo, ou la salle connait chacun ;
        // en equipe, la mienne seulement — celles des autres ne sont pas
        // transmises par le serveur.
        const marquesElan = s.marquesElan
          ? s.marquesElan()
          : (s.monRelais > 1 ? [{ relais: s.monRelais, d: s.marque - ELAN }] : []);
        SprinterApp.startRelais({
          relais: s.monRelais, marque: s.marque, autres: [], equipiers: mesEquipiers, marquesElan,
        });
        SprinterApp.liveDepart(dansMs, departA);
        // LES EQUIPES ADVERSES, une par couloir voisin (relais-adverses.ts). Calculees ici, au
        // pistolet, d'une graine tiree de sa date et du code : les quatre telephones d'une equipe —
        // ou d'un salon — voient les memes adversaires courir la meme course.
        {
          const moiLane = Math.round(SprinterApp.G.player?.lane ?? 3);
          const nl = SprinterApp.C.LANE_COUNT || 8;
          const voisins = Array.from({ length: nl }, (_, i) => i).filter(i => i !== moiLane);
          adverses.current = simulerEquipesAdverses(graine(departA, equipe), voisins);
          SprinterApp.armerEquipesAdverses(adverses.current);
          if (rejeuAdverses.current) clearInterval(rejeuAdverses.current);
          const porteurs = new Map<number, number>();
          rejeuAdverses.current = setInterval(() => {
            const t = s.msCourse();
            if (t < 0) return;
            for (const eq of adverses.current) {
              const k = indexDe(t, eq);
              eq.membres.forEach((m, r) => SprinterApp.liveDistDe(m.id, eq.traces[r][k], t));
              const p = eq.porteur[k];
              if (porteurs.get(eq.lane) !== p) { porteurs.set(eq.lane, p); SprinterApp.temoinAdverse(eq.lane, p); }
            }
            // LA PLACE, CELLE DE L'EQUIPE : combien de temoins adverses sont devant le notre (ou deja
            // arrives). Le haut de l'ecran la montre au lieu du rang de chaque coureur.
            const total = etatRef.current?.total;
            SprinterApp.G.relaisPlace = 1 + adverses.current.filter(eq =>
              total != null ? (eq.total != null && eq.total < total)
                : (eq.total != null && eq.total <= t) || temoinDe(eq, t) > temoinVu.current).length;
          }, 50);
        }
        // Au coup de pistolet, le temoin est dans la main du premier.
        SprinterApp.porteurDuTemoin(1);
        // L'HORLOGE DU RELAIS EST CELLE DE LA SALLE. Le temps de l'equipe se
        // compte sur elle, et c'est elle qui arbitre la distance entre deux
        // relayeurs : chaque position part donc datee sur elle, et les
        // coequipiers se dessinent sur elle. Le chronometre du moteur, lui,
        // prend du retard des qu'un telephone gele une seconde, et un
        // coequipier se dessinait alors cinq metres a cote de sa place. Voir
        // instantLive dans sprinter-app.js. APRES `startRelais`, qui remet
        // l'horloge par defaut.
        SprinterApp.G.horlogeLive = () => s.msCourse() / 1000;
        brancherSalle({
          position: (d) => {
            s.avancer(d, Math.max(0, s.msCourse()));
            ou.current[s.monRelais] = d;
            if (s.monRelais === porteur.current) { setTemoinD(d); temoinVu.current = d; }
            majBras();
          },
          fini: () => s.terminer(),
          fauxDepart: () => s.fauxDepart(),
        });

        // ET LA CAMERA TOURNE, POUR LES QUATRE CENTS METRES ENTIERS.
        //
        // Pas seulement pour sa portion : un relais ne se raconte pas par un
        // quart de relais. Le film part du coup de pistolet et s'arrete au
        // chrono de l'equipe — on y voit donc son propre passage, mais aussi
        // les trois autres, la transmission qu'on a recue et celle qu'on a
        // donnee. C'est la seule course du jeu ou ce qu'on partage appartient
        // a quatre personnes.
        //
        // La date du pistolet vient de la salle, comme en direct : on prend
        // l'avance qu'il faut pour ne pas perdre la sortie des blocs.
        programmerLeFilm('relais', dansMs);
      },
      onPasse: (p, etat) => {
        SprinterApp.porteurDuTemoin(p.vers);
        // Le temoin est parti de mes mains : ma course est finie, et il n'y a
        // plus de raison d'annoncer ou je vais.
        if (p.de === s.monRelais) brancherSalle(null);
        // Il arrive dans les miennes : c'est la salle qui a mesure l'ecart
        // entre les deux tapes, sur la seule horloge commune aux deux
        // telephones. Le jeu n'a plus qu'a en tirer la vitesse gardee.
        if (p.vers === s.monRelais) {
          const derniere = etat.passes?.[etat.passes.length - 1] as any;
          SprinterApp.recevoirTemoin(derniere?.ecart ?? 0);
        }
      },
      // Hors de portee : on l'annonce, et la course continue. Sans ce retour,
      // les deux coureurs tapent dans le vide sans comprendre pourquoi le
      // temoin ne part pas — et le receveur finit par sortir de sa zone, ce
      // qui, lui, elimine l'equipe.
      onTropLoin: ({ de, vers }) => {
        if (de !== s.monRelais && vers !== s.monRelais) return;
        setRate(Date.now());
      },
      // La course s'arrete ici, et le film avec elle — dans les deux cas.
      //
      // Un relais elimine garde sa video : le passage rate est justement ce
      // qu'on veut revoir, et l'ecran d'arrivee est la pour le proposer. C'est
      // ce qui le distingue d'un faux depart en one shot, qui ne laisse aucune
      // course derriere lui.
      onElimine: (raison) => {
        brancherSalle(null); setErreur(raison);
        void arreterLeFilm('relais');
      },
      onFini: () => { brancherSalle(null); void arreterLeFilm('relais'); },
      // La salle se ferme seule quand personne ne bouge (5 min au relais, 8 en confrontation). Le dire : sans quoi l'ecran
      // d'attente restait affiche et PRET partait dans le vide. La raison deja donnee, s'il y en a une, reste.
      onFerme: (r) => {
        if (salle.current !== s) return;
        setPret(false);
        setErreur(d => d || (r === 'fermee' ? N.t('champ_salle_fermee') : r));
      },
    };
    // Seul, la salle est locale et les trois autres relayeurs sont fictifs ;
    // l'ecran ne fait aucune difference.
    const s: UneSalleRelais = solo
      ? new SalleRelaisSolo(solo.rang, equipe, ecouteurs)
      : new SalleRelais(equipe, ecouteurs, salon ? { salon: true, relais: salon.rang } : {});
    salle.current = s;
    s.connecter();
    // En sortant de la piste, le film s'en va aussi : l'ecran d'arrivee est le
    // seul a le proposer, et un fichier que plus personne ne peut voir n'a
    // aucune raison d'occuper la memoire de l'onglet pendant deux heures.
    return () => {
      if (rejeuAdverses.current) clearInterval(rejeuAdverses.current);
      rejeuAdverses.current = null;
      SprinterApp.G.relaisPlace = null;
      // L'horloge de la salle part avec elle : une course suivante reporterait
      // ses adversaires sur une salle fermee.
      SprinterApp.G.horlogeLive = null;
      brancherSalle(null); s.fermer(); jeterLeFilm('relais');
    };
  }, [equipe, solo?.rang, !!salon]);

  /**
   * LE MOTEUR EST RENTRE A L'ACCUEIL SANS NOUS : ON SORT DE LA PISTE.
   *
   * La pause (ACCUEIL), une invitation acceptee, un championnat qui appelle :
   * tous ramenent le moteur a l'accueil par goHome, sans rien savoir du
   * relais. La salle continuait alors de tourner, et son bandeau — « TON
   * RELAIS », le temoin, « ATTENDS » — restait pose par-dessus l'accueil
   * (capture du 22/11/2026). Apres le pistolet, un moteur a l'accueil veut
   * dire que la course est quittee.
   */
  const quitterRef = useRef(onQuitter);
  quitterRef.current = onQuitter;
  useEffect(() => {
    const veille = setInterval(() => {
      if (departVu.current && SprinterApp.G.state === 'title') {
        clearInterval(veille);
        quitterRef.current();
      }
    }, 300);
    return () => clearInterval(veille);
  }, []);

  // La marque part de l'entree de la zone : c'est le placement le plus sur, et
  // c'est celui qu'on veut par defaut pour qui ne touche a rien.
  // Au salon, changer de place change de zone : la marque repart de l'entree
  // de la nouvelle.
  const placeVue = useRef(0);
  useEffect(() => {
    const z = salle.current?.maZone;
    const r = salle.current?.monRelais || 0;
    if (r !== placeVue.current) { placeVue.current = r; setPret(false); setMarque(z ? z.debut : 0); return; }
    if (z && marque === 0) setMarque(z.debut);
  }, [e]);

  /** Au salon, la place demandee etait prise : on le dit, au lieu de basculer en silence. */
  const placeDemandee = useRef(salon?.rang || 0);
  const placeRefusee = !!salon && !!e && placeDemandee.current > 0
    && (salle.current?.monRelais || 0) > 0 && salle.current!.monRelais !== placeDemandee.current;

  /** Le code du salon, copie pour l'envoyer aux autres. */
  const [copie, setCopie] = useState(false);
  const copierCode = async () => {
    try { await navigator.clipboard.writeText(equipe); setCopie(true); setTimeout(() => setCopie(false), 1500); }
    catch { /* le code reste affiche */ }
  };
  /**
   * ENVOYER LE CODE A L'AMI, par la feuille de partage du telephone (WhatsApp,
   * SMS, Snapchat…). Le lien `?relais=CODE` ouvre le jeu directement dans ce
   * salon (PisteRelais). Sans feuille de partage, on copie le message.
   */
  const partagerCode = async () => {
    const lien = `${adressePublique()}?relais=${equipe}`;
    const texte = N.t('relais_salon_message', { c: equipe, l: lien });
    try {
      if (typeof (navigator as any).share === 'function') {
        await (navigator as any).share({ title: 'Sprinter', text: texte });
        return;
      }
    } catch { /* feuille fermee : on retombe sur la copie */ }
    try { await navigator.clipboard.writeText(texte); setCopie(true); setTimeout(() => setCopie(false), 1500); }
    catch { /* le code reste affiche */ }
  };

  /**
   * SEUL, ON PEUT RECOURIR, ET IL Y A UN TEMPS A BATTRE. Un relais en equipe ne
   * se rejoue pas (il faudrait rassembler quatre personnes) ; seul, si — et
   * c'est apres une elimination qu'on en a le plus envie. Le record perso de
   * la place est note une fois, a l'arrivee.
   */
  const [record, setRecord] = useState<{ nouveau: boolean; avant: number | null } | null>(null);
  const totalSolo = solo && e && !e.elimine ? e.total : null;
  useEffect(() => {
    if (solo && totalSolo != null) setRecord(noterRecordSolo(solo.rang, totalSolo));
  }, [totalSolo]);

  if (!e) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05070d]/80">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const mon = salle.current?.monRelais || 0;
  const zone = salle.current?.maZone || null;
  const partie = !!e.depart_a;
  const fini = (e.total != null || !!e.elimine) && (!salon || departVu.current);
  const jeRecois = partie && mon === e.porteur + 1;
  const jeDonne = partie && mon === e.porteur && mon < TAILLE;
  /**
   * LA TAPE NE S'OFFRE QU'AU CONTACT.
   *
   * Elle s'armait sur l'approche — « le porteur est a douze metres de ma
   * zone » — et le donneur, lui, l'avait des qu'il courait. Deux coureurs
   * separes de vingt metres se passaient donc le temoin, qui traversait la
   * piste tout seul. La regle exige maintenant un contact
   * (`PORTEE`, worker/src/relais-course.js) et le bouton dit la meme chose
   * que l'arbitre : il s'allume quand les deux corps sont a portee de bras,
   * pour le donneur comme pour le receveur.
   */
  const aPortee = !!((jeRecois || jeDonne) && bras != null && bras <= PORTEE);

  if (fini) {
    return (
      <AnimatePresence>
        <Fin
          rate={!!e.elimine}
          titre={N.t(e.elimine ? 'relais_elimine' : 'relais_arrivee')}
          detail={e.elimine ? pourquoiElimine(e.elimine) : ''}
          temps={e.total}
          passes={e.passes}
          // la place de l'equipe parmi les adverses, quand le relais est boucle
          place={!e.elimine && e.total != null && adverses.current.length
            ? 1 + adverses.current.filter(eq => eq.total != null && eq.total < e.total!).length : null}
          onFermer={onQuitter}
          enfants={(solo || salon) ? (
            <div className="flex flex-col items-center gap-2">
              {record?.nouveau && (
                <span className="px-3 py-1 rounded-full text-[10px] font-black tracking-widest
                                 text-background bg-primary">
                  {N.t('relais_solo_nouveau')}
                </span>
              )}
              {record && !record.nouveau && record.avant != null && (
                <span className="text-[11px] text-muted-foreground">
                  {N.t('relais_solo_record', { t: chrono(record.avant) })}
                </span>
              )}
              {onRejouer && (
                <button onClick={() => onRejouer(salle.current?.monRelais || solo?.rang || salon?.rang || 1)}
                  className="px-6 py-2.5 rounded-xl font-black font-display tracking-widest text-sm
                             text-emerald-300 border border-emerald-400/50 bg-emerald-400/10
                             hover:bg-emerald-400/20">
                  {N.t('relais_solo_rejouer')}
                </button>
              )}
            </div>
          ) : undefined}
        />
      </AnimatePresence>
    );
  }

  /* ------------------------------------------------- pendant la course */

  if (partie) {
    return (
      // AU-DESSUS DES DEUX PAVES, PAS DESSOUS. Les paves tactiles (TouchControls)
      // tiennent le bas de l'ecran en z-50, sur 20 % de la hauteur en portrait,
      // 17 % en paysage, entre 70 et 250 px. Pose en bas lui aussi, ce panneau
      // passait dessous : sur telephone, le bouton du temoin etait invisible et
      // le porteur restait plante au bout de sa zone (constate le 14/11/2026).
      <div className="fixed inset-x-0 z-40 p-3 pointer-events-none flex flex-col gap-2
                      portrait:bottom-[clamp(70px,20vh,250px)] landscape:bottom-[clamp(70px,17vh,250px)]">
        <div className="mx-auto w-full max-w-sm flex flex-col gap-2">
          <div className="rounded-xl bg-black/60 backdrop-blur-md border border-white/10 p-2">
            <Couloir nom={e.equipe} code={String(mon)} d={temoinD}
                     porteur={e.porteur} couleur={couleurDe(0)} moi />
          </div>

          {jeRecois || jeDonne ? (
            <BoutonTemoin role={jeDonne ? 'donne' : 'recoit'}
                          arme={aPortee}
                          bras={bras} portee={PORTEE} rate={rate}
                          pars={jeRecois && bras != null && bras <= ELAN}
                          onTaper={() => salle.current?.temoin()} />
          ) : (
            <div className="rounded-xl bg-black/60 backdrop-blur-md border border-white/10
                            px-3 py-2 flex items-center gap-2">
              <Eye className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span className="text-[10px] tracking-widest text-muted-foreground truncate">
                {N.t('relais_spectateur')}
              </span>
              <span className="flex-1" />
              <span className="font-mono text-xs tabular-nums text-emerald-300">
                {Math.round(temoinD)} m
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ------------------------------------------------- avant le pistolet */

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center px-4 py-8
                    overflow-y-auto bg-[#05070d]/90 backdrop-blur-sm">
      <motion.div
        {...MONTEE}
        className="w-full max-w-sm bg-card/80 backdrop-blur-xl border border-emerald-400/30
                   rounded-2xl p-4 md:p-5 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold tracking-widest text-emerald-400">
            {e.equipe}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {N.t('relais_mon_rang', { n: N.ord(mon) })}
          </span>
        </div>

        {zone && mon > 1 && (
          <Marque zone={zone} valeur={marque}
                  onChange={d => { setMarque(d); salle.current?.placer(d); }} />
        )}
        {mon === 1 && (
          <p className="text-[11px] text-muted-foreground text-center leading-snug">
            {N.t('relais_premier')}
          </p>
        )}

        {/* LE SALON : son code a partager, et les quatre places. Une place
            tenue par un fictif se prend d'un doigt ; celle d'un autre joueur,
            non. Le fictif garde les places que personne ne prend. */}
        {salon && (
          <div className="flex flex-col gap-2">
            <button onClick={copierCode}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl
                         border border-emerald-400/30 bg-emerald-400/[0.06]">
              <span className="text-[10px] tracking-widest text-muted-foreground">{N.t('relais_salon_code')}</span>
              <span className="font-mono font-black tracking-[0.3em] text-emerald-300">{equipe}</span>
              <span className="text-[9px] tracking-widest text-emerald-400">
                {N.t(copie ? 'relais_salon_copie' : 'relais_salon_copier')}
              </span>
            </button>
            <button onClick={partagerCode}
              className="w-full py-2.5 rounded-xl font-black font-display tracking-widest text-xs
                         text-background bg-emerald-400 hover:bg-emerald-400/90 flex items-center justify-center gap-2">
              <Share2 className="w-3.5 h-3.5" /> {N.t('relais_salon_partager')}
            </button>
            {(() => {
              const humains = e.joueurs.filter(j => !j.fictif).length;
              return (
                <p className={`text-[10px] text-center leading-snug ${humains < 2 ? 'text-amber-300' : 'text-emerald-300'}`}>
                  {humains < 2 ? N.t('relais_salon_seul')
                    : N.t('relais_salon_ensemble', { h: String(humains), o: String(TAILLE - humains) })}
                </p>
              );
            })()}
            {placeRefusee && (
              <p className="text-[10px] text-center text-amber-300 leading-snug">
                {N.t('relais_salon_refusee', { a: N.ord(placeDemandee.current), n: N.ord(mon) })}
              </p>
            )}
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map(r => {
                const j = e.joueurs.find(x => x.relais === r);
                const autre = !!j && !j.fictif && r !== mon;
                return (
                  <button key={r} disabled={autre || r === mon}
                    onClick={() => { placeDemandee.current = r; if (salle.current && 'choisirPlace' in salle.current)
                      (salle.current as SalleRelais).choisirPlace(r); }}
                    className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl border text-[10px]
                      ${r === mon ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300'
                        : autre ? 'border-white/8 bg-black/20 text-muted-foreground/50'
                        : 'border-white/10 bg-black/25 text-muted-foreground hover:text-foreground'}`}>
                    <span className="font-black font-display text-xs">{N.t('relais_solo_r' + r)}</span>
                    <span className="text-[8px] tracking-wider leading-none truncate max-w-full px-1">
                      {r === mon ? N.t('relais_salon_toi') : autre ? j!.nom : N.t('relais_salon_libre')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Vestiaire joueurs={e.joueurs} monRelais={mon} />

        <button
          onClick={() => { const v = !pret; setPret(v); salle.current?.pret(v); }}
          disabled={e.joueurs.length < TAILLE}
          className={`w-full py-3 rounded-xl font-black font-display tracking-widest
            disabled:opacity-40 disabled:pointer-events-none
            ${pret ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                   : 'bg-emerald-400 text-background'}`}>
          {N.t(pret ? 'live_unready' : 'live_go')}
        </button>
        {e.joueurs.length < TAILLE && (
          <p className="text-[10px] text-center text-muted-foreground">
            {N.t('relais_attend_equipe', { n: String(TAILLE - e.joueurs.length) })}
          </p>
        )}

        {(solo || salon) && (
          <p className="text-[10px] text-center text-muted-foreground leading-snug">
            {N.t(solo ? 'relais_solo_note' : 'relais_salon_note')}
          </p>
        )}

        {erreur && <p className="text-center text-xs text-destructive">{erreur}</p>}
        <button onClick={onQuitter}
                className="text-[10px] tracking-widest text-muted-foreground hover:text-foreground">
          {N.t('live_leave')}
        </button>
      </motion.div>
    </div>
  );
}

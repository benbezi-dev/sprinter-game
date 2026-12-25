import { useEffect, useRef, useState } from 'react';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { getSavedName } from '@/game/leaderboard';
import { DUREE, COURBE, MONTEE, VOILE } from '@/lib/mouvement';
import {
  useChampDirect, quitterDirect, suivre, versLocal, finirLaCelebration,
  type EtatChampDirect,
  echauffer, finirEchauffement, peutSEchauffer, resteEchauffement,
  poserMaBulle,
} from '@/game/champ-direct';
import type { Arrivee } from '@/game/live';
import { poserMotDeCourse, BULLES_PRETES, BULLE_MAX, type MotPose } from '@/game/mot';
import { LaisserUnMot } from './MotDuel';
import { SignalerChampionnat } from './SignalerChampionnat';
import { MotDuGagnant } from './RejeuChampionnat';
import { MotNeon, POLICE, coeur, halo, tailleQuiTient } from './CeremonieNeon';
import { SpectacleOuverture, TitreDeSerie } from './SpectacleOuverture';
import { useSpectacle } from '@/game/spectacle-ouverture';

/**
 * UNE SERIE DE CHAMPIONNAT EN DIRECT, VUE DE L'ECRAN.
 *
 * Quatre moments, et un seul composant parce qu'ils se succedent sans jamais
 * se superposer : la chambre d'appel avant la presentation, la scene du
 * rappel apres un faux depart, le bandeau du spectateur pendant la course, le
 * tableau d'arrivee a la fin. La presentation elle-meme est celle du direct
 * (PresentationDirect), et la course a son HUD ordinaire.
 *
 * Il est monte a la racine, comme le rejeu : la piste une fois montee, le
 * panneau du championnat qui l'a ouvert n'existe plus.
 */

const OR = '#F8CD4A';
const ROUGE = '#EF4444';

export function ChampDirect() {
  const e = useChampDirect();
  if (!e.ouvert) return null;
  return (
    <AnimatePresence>
      {(e.etape === 'connexion' || e.etape === 'attente' || e.etape === 'erreur') &&
        <ChambreDAppel key="appel" e={e} />}
      {e.etape === 'rappel' && e.rappel &&
        <RappelEnScene key={'rappel' + e.rappel.debut}
                       fautifs={e.rappel.fautifs} moiSorti={e.rappel.moiSorti} />}
      {e.etape === 'echauffement' && <BandeauEchauffement key="echauf" />}
      {e.etape === 'entree' && <EntreeEnScene key="entree" e={e} />}
      {e.etape === 'course' && e.role === 'spectateur' && <BandeauSpectateur key="spec" e={e} />}
      {e.etape === 'fin' && e.vainqueur && <VainqueurSurLaPiste key="vainqueur" v={e.vainqueur} e={e} />}
      {e.etape === 'fin' && e.resultat && !e.vainqueur && <TableauDArrivee key="fin" e={e} />}
      {e.verdictLent && !e.resultat && e.etape !== 'rappel' && <AttenteDuVerdict key="attente" e={e} />}
      {e.reconnexion && e.etape !== 'erreur' && <BandeauReconnexion key="reco" />}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------- l'attente du verdict */

/**
 * LIGNE FRANCHIE, VERDICT EN RETARD (05/12). Le joueur voyait une piste figee,
 * sans rien a toucher. L'ecran dit ou l'on en est et offre le retour : la
 * course est enregistree par la salle, le panneau du championnat la montrera.
 */
function AttenteDuVerdict({ e }: { e: ReturnType<typeof useChampDirect> }) {
  return (
    <motion.div {...VOILE}
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm pointer-events-auto px-6">
      <div className="w-full max-w-xs bg-card/90 border border-white/10 rounded-2xl p-5 flex flex-col items-center gap-3 text-center">
        <span className="text-[10px] tracking-widest text-foreground/60">{e.meeting ? 'MEETING' : 'CHAMPIONNAT DE FRANCE'}</span>
        <span className="font-black font-display text-lg" style={{ color: OR }}>RÉSULTAT OFFICIEL EN ATTENTE</span>
        {e.monChrono != null && (
          <span className="font-mono tabular-nums text-2xl text-foreground">{(e.monChrono / 1000).toFixed(3)} s</span>
        )}
        <span className="text-[11px] text-foreground/70 leading-snug">
          Ta course est arrivée à la salle. Le classement s'affichera dans {e.meeting ? 'la page du meeting' : 'le championnat'}.
        </span>
        <button onClick={() => quitterDirect()}
          className="px-4 py-2 rounded-full border border-primary/40 bg-primary/10
                     text-primary text-[10px] font-bold tracking-widest active:scale-95 transition">
          {SprinterApp.N.t(e.meeting ? 'champ_retour_meeting' : 'champ_retour')}
        </button>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------ la reconnexion */

/**
 * La connexion est tombee avant le pistolet et le telephone la reprend tout
 * seul (voir `reprendre` dans champ-direct.ts). Un bandeau en haut, par-dessus
 * tout, qui ne prend aucun appui : le joueur n'a rien a faire, sinon garder
 * l'ecran allume.
 */
function BandeauReconnexion() {
  const { N } = SprinterApp;
  return (
    <motion.div {...VOILE}
      className="fixed left-1/2 -translate-x-1/2 z-[60] pointer-events-none
                 top-[max(env(safe-area-inset-top),0.75rem)] px-3 py-1.5 rounded-full
                 bg-amber-500/95 text-black text-[11px] font-bold shadow-lg whitespace-nowrap">
      {N.t('champ_reconnexion')}
    </motion.div>
  );
}

/* ------------------------------------------------------- l'entree en scene */

/**
 * LE TITRE DE LA SERIE, pendant que la salle s'eteint (champ-direct.ts, planifierLaScene). Un carton de
 * retransmission, bas, sur deux lignes : l'image est a la salle.
 */
function EntreeEnScene({ e }: { e: EtatChampDirect }) {
  const spectacle = useSpectacle(), a = e.annonce;
  if (!a) return null;
  return spectacle.ouvert
    ? <SpectacleOuverture titre={a.titre} course={a.course} couloir={a.couloir} />
    : <TitreDeSerie titre={a.titre} course={a.course} couloir={a.couloir} />;
}

/* ---------------------------------------------------------- l'echauffement */

/**
 * Pendant l'echauffement, un bandeau en haut : combien de temps avant le
 * retour force en chambre d'appel, et de quoi y revenir tout de suite. Le reste
 * de l'ecran est la piste : rien ne doit s'y poser sur les touches de course.
 */
function BandeauEchauffement() {
  const { N } = SprinterApp;
  useMaintenant();
  const r = resteEchauffement();
  return (
    <motion.div {...MONTEE}
      className="absolute left-0 right-0 z-40 flex justify-center pointer-events-none
                 px-[max(env(safe-area-inset-left),1rem)]"
      style={{ top: 'calc(max(env(safe-area-inset-top), 0.5rem) + 3.2rem)' }}>
      <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-primary/50
                      bg-black/80 px-4 py-1.5">
        <span className="text-[10px] font-bold tracking-widest text-white/85">
          {N.t('champ_echauffement', { d: r == null ? '—' : mmss(Math.max(0, r)) })}
        </span>
        <button onClick={() => finirEchauffement()}
          className="text-[10px] font-bold tracking-widest text-primary active:scale-95 transition">
          {N.t('champ_echauf_retour')}
        </button>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------ la chambre d'appel */

function useMaintenant(pas = 250) {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), pas);
    return () => clearInterval(id);
  }, [pas]);
  return t;
}

function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * LA CHAMBRE D'APPEL. Sur une vraie piste, c'est la piece ou l'on attend son
 * nom avant d'entrer dans le stade — et ou l'on apprend qu'un absent est
 * forfait. On y voit sa serie, son couloir, qui est la, et le temps qui reste.
 * Les deux regles qui peuvent couter la course sont dites ici, avant.
 *
 * A partir des demies, chacun y pose aussi la bulle de sa presentation.
 *
 * ELLE DEFILE, ET ELLE TIENT COUCHEE. Huit couloirs et la bulle ne tiennent
 * pas dans un telephone en paysage : la colonne defile, et en paysage
 * (`court:`) elle se partage en deux — la grille a gauche, la bulle a droite.
 */
function ChambreDAppel({ e }: { e: EtatChampDirect }) {
  const { N } = SprinterApp;
  const maintenant = useMaintenant();
  const c = e.salle?.champ;
  const grille = c?.grille || [];
  const moi = grille.find(g => g.cle === e.moi);
  // UN PARTANT QUE LA SALLE FAIT REGARDER. Son nom est sur la grille, mais la
  // salle l'a range parmi les spectateurs : ce telephone n'est pas relie a ce
  // nom, ou il arrive apres l'appel. Sans un mot, il attendait un depart qui
  // ne venait pas et finissait forfait (Steph Grondin27, serie 1, 26/09).
  const monNom = (getSavedName() || '').trim().toLowerCase();
  const partantEcarte = e.role === 'spectateur' && !!monNom
    && grille.some(g => g.cle === monNom);
  const pistolet = c?.at ? versLocal(c.at) - maintenant : null;
  const erreur = e.etape === 'erreur' ? (e.erreur || '') : (e.salle as any)?.erreur;
  // La bulle : un partant reconnu, a partir des demies, tant que l'appel n'est
  // pas fait — l'ordre de presentation est fige a l'appel.
  const bulleOuverte = !!moi && e.role === 'coureur' && c?.etat === 'ouverte'
    && (c?.phase === 'demies' || c?.phase === 'finale');
  return (
    <motion.div {...VOILE}
      className="absolute inset-0 z-40 bg-black/85 pointer-events-auto">
      <TenirDansLEcran className="w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain px-[max(env(safe-area-inset-left),1rem)]
                      pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]
                      court:pt-[max(env(safe-area-inset-top),0.5rem)] court:pb-[max(env(safe-area-inset-bottom),0.5rem)]">
      <motion.div {...MONTEE}
        className={`w-full max-w-[420px] grid grid-cols-1 gap-3 court:gap-y-2 court:items-start
                    ${bulleOuverte ? 'court:max-w-[880px] court:grid-cols-2 court:gap-x-5' : ''}`}>
        <div className="flex flex-col gap-3 court:gap-2 min-w-0">
          <div className="text-center">
            <div className="text-[9px] font-bold tracking-[0.45em] text-white/45 uppercase">
              {c ? `${c.titre} · ${N.courseNom(c.phase, c.course, c.courses, c.phaseNom)}` : ''}
            </div>
            <div className="font-display font-black text-2xl court:text-xl tracking-widest" style={{ color: OR }}>
              {N.t('champ_appel')}
            </div>
            {moi && e.role === 'coureur' && (
              <div className="text-[12px] font-bold tracking-widest text-white/80 mt-1 court:mt-0">
                {N.t('champ_ton_couloir', { c: moi.couloir })}
              </div>
            )}
            <div className="font-mono text-lg court:text-base tabular-nums mt-1 court:mt-0 text-white">
              {pistolet == null ? '' : pistolet > 30000
                ? N.t('champ_pistolet', { d: mmss(pistolet) })
                : N.t('champ_pistolet_imm')}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            {grille.map(g => {
              const forfait = g.statut === 'forfait';
              return (
                <div key={g.cle}
                  className={`flex items-center gap-3 px-3 py-1.5 court:py-1 rounded-xl border
                    ${g.cle === e.moi ? 'border-primary/60 bg-primary/15' : 'border-white/8 bg-black/30'}
                    ${forfait ? 'opacity-40' : ''}`}>
                  <span className="font-mono text-[10px] w-5 h-5 shrink-0 grid place-items-center
                                   rounded border border-white/15 bg-white/[0.04] text-white/50">
                    {g.couloir}
                  </span>
                  <span className="flex-1 min-w-0 truncate text-[12px] font-bold tracking-wide">
                    {g.nom}
                  </span>
                  <span className={`text-[9px] font-bold tracking-widest uppercase
                    ${forfait ? 'text-destructive' : g.present ? 'text-emerald-400' : 'text-white/35'}`}>
                    {forfait ? N.t('champ_dns') : g.present ? N.t('champ_present') : N.t('champ_attendu')}
                  </span>
                </div>
              );
            })}
          </div>

          {partantEcarte && (
            <div className="text-center text-[11px] leading-relaxed rounded-xl border px-3 py-2
                            border-destructive/60 bg-destructive/15 text-white">
              {N.t(c?.etat === 'ouverte' ? 'champ_pas_reconnu' : 'champ_appel_ferme',
                   { n: getSavedName() || monNom })}
            </div>
          )}
          <div className="text-center text-[10px] tracking-wide text-white/55 leading-relaxed">
            {e.role === 'spectateur'
              ? N.t('champ_spectateur_n')
              : <>{N.t('champ_regle_appel')}<br />{N.t('champ_regle_fd')}</>}
          </div>
          {erreur && (
            <div className="text-center text-[11px] text-destructive">
              {erreur === 'fermee' || erreur === 'reseau' ? N.t('champ_salle_fermee')
                : erreur === 'remplace' ? N.t('champ_salle_remplace') : String(erreur)}
            </div>
          )}
        </div>

        {bulleOuverte && (
          <div className="flex flex-col gap-3 court:gap-2 min-w-0">
            <MaBulle e={e} />
          </div>
        )}

        <div className={`flex flex-col items-center gap-3 court:gap-2
                        court:flex-row court:justify-center ${bulleOuverte ? 'court:col-span-2' : ''}`}>
          {/* S'echauffer : seulement pour un partant, et tant qu'il reste le
              temps d'une course avant la fin forcee (40 s avant l'appel). */}
          {peutSEchauffer() && (
            <button onClick={() => echauffer()}
              className="px-4 py-2 rounded-full bg-primary text-background text-[11px]
                         font-bold tracking-widest active:scale-95 transition">
              {N.t('champ_echauffer')}
            </button>
          )}
          <button onClick={() => quitterDirect()}
            className="px-4 py-1.5 rounded-full border border-white/20 text-[10px]
                       font-bold tracking-widest text-white/70 active:scale-95 transition">
            {N.t('champ_dir_quitter')}
          </button>
        </div>
      </motion.div>
      </TenirDansLEcran>
    </motion.div>
  );
}

/* ------------------------------------------------ la bulle de presentation */

const RAISONS_BULLE = ['vide', 'long', 'lien', 'contact', 'grossier', 'trop_tard'];

function refusBulle(r: string) {
  const { N } = SprinterApp;
  return RAISONS_BULLE.includes(r) ? N.t('champ_bulle_refus_' + r) : N.t('champ_bulle_refus', { e: r });
}

/**
 * TA BULLE. Une phrase au-dessus de ta tete pendant tes trois secondes de
 * presentation — demies et finale, en direct et au rejeu. Une puce l'envoie
 * telle quelle, dans la langue du joueur ; le champ libre en prend quarante
 * caracteres. Le serveur filtre les deux, et on peut la changer jusqu'a
 * l'appel.
 */
function MaBulle({ e }: { e: EtatChampDirect }) {
  const { N } = SprinterApp;
  const en = N.getLang() === 'en';
  const [texte, setTexte] = useState('');
  // Le champ ne se vide que si c'est SON texte qui a ete accepte : une puce
  // touchee entre-temps ne doit pas effacer ce qu'on etait en train d'ecrire.
  const duChamp = useRef(false);
  const envoi = e.bulleEtat === 'envoi';
  useEffect(() => {
    if (e.bulleEtat === 'ok' && duChamp.current) { duChamp.current = false; setTexte(''); }
    if (e.bulleEtat === 'refus') duChamp.current = false;
  }, [e.bulleEtat, e.bulle]);
  const poser = (t: string, depuisLeChamp: boolean) => {
    if (envoi) return;
    duChamp.current = depuisLeChamp;
    void poserMaBulle(t);
  };
  return (
    <div className="flex flex-col gap-2 court:gap-1.5 rounded-xl border border-white/10 bg-black/30 p-3 court:p-2">
      <div className="text-[9px] font-bold tracking-[0.3em] uppercase" style={{ color: OR }}>
        {N.t('champ_bulle_titre')}
      </div>
      <div className="text-[10px] leading-snug text-white/55">{N.t('champ_bulle_aide')}</div>
      <div className="flex flex-wrap gap-1.5 court:flex-nowrap court:overflow-x-auto court:pb-1
                      [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {BULLES_PRETES.map(([fr, anglais]) => {
          const p = en ? anglais : fr;
          const choisie = e.bulle === p;
          return (
            <button key={fr} onClick={() => poser(p, false)} disabled={envoi}
              className={`shrink-0 px-2.5 py-1 rounded-full border text-[10px] font-bold
                active:scale-95 transition disabled:opacity-50
                ${choisie ? 'bg-white text-black border-white' : 'bg-black/40 text-white/80 border-white/20'}`}>
              {p}
            </button>
          );
        })}
      </div>
      <form className="flex gap-2"
        onSubmit={ev => { ev.preventDefault(); if (texte.trim()) poser(texte, true); }}>
        <input value={texte} maxLength={BULLE_MAX} enterKeyHint="done"
          onChange={ev => setTexte(ev.target.value.slice(0, BULLE_MAX))}
          placeholder={N.t('champ_bulle_champ')}
          className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-[12px]
                     text-foreground placeholder:text-muted-foreground
                     focus:outline-none focus:border-primary/50" />
        <button type="submit" disabled={envoi || !texte.trim()}
          className="shrink-0 px-3 py-1.5 rounded-xl bg-primary text-background text-[10px] font-black
                     tracking-widest active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none">
          {envoi ? '…' : N.t('champ_bulle_poser')}
        </button>
      </form>
      {/* Un refus ne retire pas la bulle deja posee : elle reste celle-la. */}
      {e.bulle && (
        <div className="text-[10px] text-emerald-400 leading-snug break-words">
          {N.t('champ_bulle_posee', { t: e.bulle })}
        </div>
      )}
      {e.bulleEtat === 'refus' && e.bulleRefus && (
        <div className="text-[10px] text-destructive leading-snug">{refusBulle(e.bulleRefus)}</div>
      )}
    </div>
  );
}

/* -------------------------------------------------------- la scene du rappel */

/**
 * L'instant de la scene, lu dans le moteur a chaque image.
 *
 * Le moteur tient le calendrier (G.rappel : la roulette, ses reperes) et fait
 * battre la camera et le son dessus ; l'ecran le lit au lieu de compter de
 * son cote, pour que l'image, le tic et le numero allume tombent ensemble —
 * en direct comme au rejeu, qui passent tous deux par rappelChamp.
 */
function useRappelDuMoteur() {
  const [, battre] = useState(0);
  // LE DERNIER ETAT CONNU. La scene se ferme en fondu, et le moteur a deja
  // efface son rappel quand le fondu commence : sans ce souvenir, l'ecran
  // retombait sur son premier plan et « FAUX DEPART » reapparaissait deux
  // dixiemes de seconde, en sortant.
  const dernier = useRef<ReturnType<typeof lire>>(null);
  useEffect(() => {
    let id = 0;
    const tic = () => { battre(x => x + 1); id = requestAnimationFrame(tic); };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, []);
  const m = lire();
  if (m) dernier.current = m;
  return m || dernier.current;
}

function lire() {
  const R = SprinterApp.G.rappel;
  if (!R) return null;
  let lane: number | null = null;
  if (R.t >= R.qui) for (const e of R.roulette) { if (e.t <= R.t) lane = e.lane; else break; }
  return { t: R.t as number, qui: R.qui as number, verdict: R.verdict as number,
           lignes: R.lignes as number[], cibles: R.cibles as number[], lane };
}

/**
 * LE RAPPEL, EN TROIS PLANS — cales sur le moteur (voir rappelChamp).
 *
 *   « FAUX DEPART »  le double coup de feu ; tout le monde revient ;
 *   « QUI ? »        on sait qu'il y a eu faute, pas qui. Les numeros de la
 *                    ligne en haut d'ecran, une lumiere qui passe de l'un a
 *                    l'autre en ralentissant, s'arrete sur un voisin… puis
 *                    bascule. Le mot bat avec le coeur ;
 *   LE VERDICT       le couloir vire au rouge, le carton tombe — nom,
 *                    couloir, instant, que personne ne le conteste. Un second
 *                    fautif a le sien, une demi-seconde apres.
 *
 * Rien n'est dessine sur la piste : ni nom ni cerceau en championnat. Le
 * voile reste leger, la scene se passe SUR la piste.
 */
export function RappelEnScene({ fautifs, moiSorti }: {
  fautifs: { id: string; nom: string; couloir: number; ms: number }[];
  moiSorti: boolean;
}) {
  const { N } = SprinterApp;
  const m = useRappelDuMoteur();
  const t = m ? m.t : 0;
  const qui = m ? m.qui : 1.4, verdict = m ? m.verdict : 4.3;
  const plan: 'fd' | 'qui' | 'verdict' = t < qui ? 'fd' : t < verdict ? 'qui' : 'verdict';
  // les couloirs tels qu'on les lit peints : l'indice du moteur plus un
  const lignes = (m ? m.lignes : []).map(l => l + 1);
  const rouges = new Set((m ? m.cibles : []).map(l => l + 1));
  const allume = m && m.lane != null ? m.lane + 1 : null;
  // le battement du « QUI ? », de plus en plus serre
  const avance = Math.min(1, Math.max(0, (t - qui) / (verdict - qui)));
  const periode = 0.62 - 0.26 * avance;
  const phase = ((t - qui) % periode) / periode;
  const pouls = plan === 'qui' ? 1 + 0.09 * Math.max(0, 1 - phase * 4) : 1;
  const tries = [...fautifs].sort((a, b) => a.couloir - b.couloir);
  const virgule = (ms: number) => (Math.abs(ms) / 1000).toFixed(3)
    .replace('.', N.getLang() === 'en' ? '.' : ',') + ' s';

  return (
    <motion.div className="absolute inset-0 z-40 pointer-events-none flex flex-col items-center justify-center"
      initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: DUREE.rapide } }}>
      {/* le flash du double coup de feu, puis celui du verdict */}
      <motion.div className="absolute inset-0 bg-destructive"
        initial={{ opacity: 0.8 }}
        animate={{ opacity: [0.8, 0.08, 0.45, 0.06] }}
        transition={{ duration: DUREE.scene, times: [0, 0.2, 0.35, 1] }} />
      {plan === 'verdict' && (
        <motion.div key="eclair" className="absolute inset-0 bg-destructive"
          initial={{ opacity: 0.7 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} />
      )}
      {/* pendant le doute, l'image s'assombrit sur les bords : on retient son souffle */}
      <motion.div className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.55) 100%)' }}
        animate={{ opacity: plan === 'qui' ? 1 : 0 }} transition={{ duration: 0.4 }} />
      {[0, 1].map(i => (
        <motion.div key={i} className="absolute left-0 right-0 h-px bg-destructive/70"
          style={{ top: i === 0 ? '34%' : '66%' }}
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, delay: 0.2 + i * 0.1, ease: COURBE.sortie }} />
      ))}

      {/* LA LIGNE, EN HAUT : les couloirs presents, la lumiere qui cherche */}
      {plan !== 'fd' && lignes.length > 0 && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="absolute top-[calc(max(env(safe-area-inset-top),0.75rem)+2.5rem)] flex gap-1.5">
          {lignes.map(c => {
            const cible = plan === 'verdict' && rouges.has(c);
            const lumiere = plan === 'qui' && allume === c;
            return (
              <motion.div key={c}
                animate={cible ? { scale: [1, 1.35, 1.15] } : { scale: lumiere ? 1.12 : 1 }}
                transition={{ duration: cible ? 0.35 : 0.08 }}
                className={`w-8 h-9 rounded-md grid place-items-center font-display font-black text-base
                  tabular-nums border transition-colors duration-75
                  ${cible ? 'bg-destructive border-destructive text-white shadow-[0_0_24px_rgba(239,68,68,0.8)]'
                    : lumiere ? 'bg-white border-white text-black shadow-[0_0_18px_rgba(255,255,255,0.7)]'
                    : 'bg-black/55 border-white/20 text-white/70'}`}>
                {c}
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {plan === 'fd' && (
          <motion.div key="fd" className="relative flex flex-col items-center gap-2 text-center"
            exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}>
            <motion.h1
              initial={{ scale: 1.7, opacity: 0, letterSpacing: '0.3em' }}
              animate={{ scale: 1, opacity: 1, letterSpacing: '0em' }}
              transition={{ duration: DUREE.ample, ease: COURBE.elan }}
              className="text-5xl sm:text-6xl font-black font-display uppercase
                         text-destructive drop-shadow-[0_0_40px_rgba(239,68,68,0.55)]">
              {N.t('champ_fd')}
            </motion.h1>
            <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="text-sm font-black tracking-[0.35em] uppercase text-white
                         drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
              {N.t('champ_fd_retour')}
            </motion.span>
          </motion.div>
        )}

        {plan === 'qui' && (
          <motion.div key="qui" className="relative flex flex-col items-center gap-2 text-center"
            initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.3, transition: { duration: 0.12 } }}>
            <div style={{ transform: `scale(${pouls})` }}
              className="font-display font-black text-7xl text-white tracking-tight
                         drop-shadow-[0_0_30px_rgba(0,0,0,0.9)]">
              {N.t('champ_qui')}
            </div>
            <span className="text-[11px] font-bold tracking-[0.3em] uppercase text-white/75
                             drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
              {N.t('champ_juge')}
            </span>
          </motion.div>
        )}

        {plan === 'verdict' && (
          <motion.div key="verdict" className="relative flex flex-col items-center gap-3">
            <div className="flex gap-3">
              {tries.map((f, i) => (
                <motion.div key={f.id}
                  initial={{ y: -260, rotate: -24, opacity: 0, scale: 1.4 }}
                  animate={{ y: 0, rotate: -6 + i * 10, opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 16, delay: i * 0.45 }}
                  className="w-[118px] h-[160px] rounded-lg flex flex-col items-center justify-between
                             py-3 px-2 shadow-[0_18px_40px_rgba(0,0,0,0.6)]"
                  style={{ background: `linear-gradient(160deg, #ff5a5a, ${ROUGE} 45%, #b91c1c)` }}>
                  <span className="text-[9px] font-black tracking-[0.3em] text-white/85">
                    {N.t('champ_carton')}
                  </span>
                  <span className="font-display font-black text-4xl text-white tabular-nums">
                    {f.couloir}
                  </span>
                  <span className="text-[11px] font-black text-white text-center leading-tight line-clamp-2">
                    {f.nom}
                  </span>
                </motion.div>
              ))}
            </div>
            {tries.length > 1 && (
              <motion.div initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 }}
                className="text-sm font-black tracking-widest uppercase text-destructive
                           drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                {N.t('champ_deuxieme')}
              </motion.div>
            )}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ delay: 0.35 + (tries.length - 1) * 0.45 }}
              className="text-[10px] font-mono tracking-widest text-white/85
                         drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] text-center">
              {tries.map(f => `${f.nom} — ${N.t('champ_fd_instant', { ms: virgule(f.ms) })}`).join('  ·  ')}
            </motion.div>
            {moiSorti && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="text-sm font-black tracking-widest uppercase text-white
                           drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
                {N.t('champ_fd_moi')}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ------------------------------------------------------ le bandeau spectateur */

/**
 * SORTI, ON REGARDE. Le bandeau dit pourquoi — un carton rouge, ou tout
 * simplement qu'on n'est pas partant — et les couloirs encore en lice se
 * touchent pour changer de coureur suivi. Rien d'autre : c'est la course
 * qu'on est venu voir.
 */
function BandeauSpectateur({ e }: { e: EtatChampDirect }) {
  const { N } = SprinterApp;
  const enLice = (e.salle?.joueurs || []).filter(j => j.statut === 'engage')
    .sort((a, b) => (a.couloir || 0) - (b.couloir || 0));
  return (
    <motion.div {...MONTEE}
      className="absolute top-[calc(max(env(safe-area-inset-top),0.75rem)+2.25rem)] left-0 right-0 z-30
                 flex flex-col items-center gap-2 pointer-events-none">
      <div className={`px-3 py-1 rounded-full text-[10px] font-black tracking-[0.3em]
        ${e.sorti ? 'bg-destructive text-white' : 'bg-black/60 text-white/80 border border-white/15'}`}>
        {N.t(e.sorti ? 'champ_spectateur' : 'champ_regarde')}
      </div>
      <div className="flex gap-1.5 pointer-events-auto">
        {enLice.map(j => (
          <button key={j.id} onClick={() => suivre(j.id)}
            title={`${N.t('champ_suivre')} ${j.nom}`}
            className={`min-w-7 h-7 px-1.5 rounded-md text-[11px] font-black tabular-nums border
              active:scale-95 transition
              ${e.suivi === j.id ? 'bg-white text-black border-white' : 'bg-black/55 text-white border-white/25'}`}>
            {j.couloir}
          </button>
        ))}
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------- le vainqueur d'un meeting */

/**
 * LE VAINQUEUR CELEBRE SUR LA PISTE (l'auteur, 25/12/2026 : « pas de podium, celebration direct sur la piste »). La
 * scene est celle du stade (course-3d/danse-victoire.ts, G.sceneVictoire) ; ici, son nom et son chrono, en bas, sous
 * ses pieds. Le tableau d'arrivee vient de lui-meme, ou tout de suite avec PASSER.
 */
function VainqueurSurLaPiste({ v, e }: { v: Arrivee; e: EtatChampDirect }) {
  const { N } = SprinterApp;
  const doux = !!useReducedMotion();
  const nom = String(v.nom || '').toUpperCase();
  const large = Math.min(innerWidth - 40, 560), bas = innerHeight < 480;
  const taille = tailleQuiTient(nom, large * 0.94, bas ? 34 : 52);
  useEffect(() => { try { SprinterApp.Audio_.sfx('win'); } catch { /* muet */ } }, []);
  return (
    <motion.div {...VOILE} className="absolute inset-0 z-40 flex flex-col items-center justify-end text-center pointer-events-none
                    px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] bg-gradient-to-t from-black/85 via-black/25 via-35% to-transparent">
      {e.salle?.champ && (
        <div className="text-[9px] font-bold tracking-[0.35em] text-white/60 uppercase mb-1.5">{e.salle.champ.titre}</div>
      )}
      <MotNeon texte={N.t('champ_meeting_titre')} couleur={ROUGE} taille={bas ? 12 : 15} a={0.2} duree={0.5} doux={doux} espace={3} />
      <div className="mt-2"><MotNeon texte={nom} couleur={OR} taille={taille} a={0.75} duree={0.5} doux={doux} /></div>
      <motion.div className="mt-1.5 tabular-nums" style={{ fontFamily: POLICE, fontWeight: 800, fontSize: bas ? 17 : 22, color: coeur(OR), textShadow: halo(OR, 0.4) }}
        initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 0.4 }}>
        {chrono(v.ms)}
      </motion.div>
      <button type="button" onClick={() => finirLaCelebration()}
        className="pointer-events-auto mt-4 court:mt-2 flex items-center gap-2 min-h-11 whitespace-nowrap rounded-full border border-white/35
                   bg-black/65 backdrop-blur-md pl-7 pr-5 text-sm font-black tracking-[0.2em] text-white shadow-lg active:scale-95">
        {N.t('passer_fin')} <ChevronRight size={19} strokeWidth={3} aria-hidden />
      </button>
    </motion.div>
  );
}

/* ------------------------------------------------------ le tableau d'arrivee */

function chrono(ms: number) {
  return (ms / 1000).toFixed(3).replace('.', SprinterApp.N.getLang() === 'en' ? '.' : ',');
}

function marque(l: Arrivee): { texte: string; couleur: string } {
  const { N } = SprinterApp;
  if (l.motif === 'faux_depart') return { texte: N.t('champ_dq'), couleur: ROUGE };
  if (l.motif === 'forfait') return { texte: N.t('champ_dns'), couleur: 'rgba(255,255,255,0.4)' };
  if (l.abandon || l.motif === 'abandon') return { texte: N.t('champ_dnf'), couleur: 'rgba(255,255,255,0.55)' };
  return { texte: chrono(l.ms), couleur: l.place === 1 ? OR : 'rgba(255,255,255,0.75)' };
}

/** Les refus du filtre qu'on sait dire ; tout autre refus s'affiche tel quel. */
const RAISONS_MOT = ['vide', 'long', 'lien', 'contact', 'grossier'];

/**
 * L'ARRIVEE. Les classes au chrono, puis ceux qui n'en ont pas, chacun avec
 * la raison — DQ en rouge, abandon, forfait. Un carton rouge n'est pas une
 * neuvieme place : il n'a pas de rang.
 *
 * LE MOT DU VAINQUEUR SE POSE ICI, EN DIRECT. Le gagnant l'ecrit ou le dit
 * sur l'ecran meme de sa victoire, une fois la course rangee (le serveur relit
 * le vainqueur en base) ; la salle le relaie a ceux qui y sont encore. Un mot
 * pose ferme la porte, et le vainqueur le relit comme les autres.
 */
function TableauDArrivee({ e }: { e: EtatChampDirect }) {
  const { N } = SprinterApp;
  const c = e.salle?.champ;
  const lignes = e.resultat!.classement;
  const premier = lignes.find(l => l.place === 1 && !l.motif && !l.abandon);
  const jaiGagne = e.role === 'coureur' && !!premier && !!e.moi && premier.id === e.moi
    && !!e.enregistre?.ok;
  // Le refus du filtre, dit dans la langue du joueur plutot que tel que le
  // serveur l'ecrit.
  const poser = async (m: { texte?: string; voix?: Blob | null }): Promise<MotPose> => {
    if (!c) return { error: 'course inconnue' };
    const r = await poserMotDeCourse({ edition: c.edition, phase: c.phase, course: c.course }, m);
    if (r.error && r.raison && RAISONS_MOT.includes(r.raison)) {
      return { ...r, error: N.t('champ_mot_direct_refus_' + r.raison) };
    }
    return r;
  };
  return (
    <motion.div {...MONTEE}
      className="absolute inset-0 z-40 bg-gradient-to-b from-black/85 via-black/75 to-black/90 pointer-events-auto">
      <TenirDansLEcran className="w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain px-[max(env(safe-area-inset-left),1rem)]
                      pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]
                      court:pt-[max(env(safe-area-inset-top),0.5rem)] court:pb-[max(env(safe-area-inset-bottom),0.5rem)]">
      <div className="w-full max-w-[420px] flex flex-col gap-3 court:gap-2">
        <div className="text-center">
          <div className="text-[9px] font-bold tracking-[0.45em] text-white/45 uppercase">
            {c ? c.titre : ''}
          </div>
          <div className="font-display font-black text-2xl court:text-xl tracking-widest" style={{ color: OR }}>
            {c ? (N.courseNom(c.phase, c.course, c.courses, c.phaseNom)) : ''}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          {lignes.map((l, i) => {
            const m = marque(l);
            return (
              <motion.div key={l.id}
                initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06, duration: 0.22 }}
                className={`flex items-center gap-3 px-3 py-2 court:py-1 rounded-xl border
                  ${l.id === e.moi ? 'border-primary/60 bg-primary/15'
                    : l.motif === 'faux_depart' ? 'border-destructive/40 bg-destructive/10'
                    : 'border-white/8 bg-black/30'}`}>
                <span className="font-display font-black text-base w-5 shrink-0 tabular-nums"
                      style={{ color: l.place === 1 ? OR : 'rgba(255,255,255,0.55)' }}>
                  {l.motif ? '—' : l.place}
                </span>
                <span className="font-mono text-[10px] w-5 h-5 shrink-0 grid place-items-center
                                 rounded border border-white/15 bg-white/[0.04] text-white/50">
                  {l.couloir ?? '—'}
                </span>
                <span className="flex-1 min-w-0 truncate text-[12px] font-bold tracking-wide">{l.nom}</span>
                <span className="font-mono text-[12px] tabular-nums shrink-0 font-bold"
                      style={{ color: m.couleur }}>{m.texte}</span>
              </motion.div>
            );
          })}
        </div>
        <div className="text-center text-[10px] tracking-wide text-white/55 min-h-[14px]">
          {e.enregistre ? (e.enregistre.ok ? N.t('champ_officiel')
            : N.t('champ_officiel_ko', { e: e.enregistre.erreur || '?' })) : ''}
        </div>
        {e.mot && c ? (
          <MotDuGagnant mot={e.mot}
            course={{ edition: c.edition, phase: c.phase, numero: c.course }} />
        ) : jaiGagne && c ? (
          <LaisserUnMot
            duel="" adversaire=""
            titre={N.t('champ_mot_direct_titre')}
            confirme={N.t('champ_mot_direct_envoye')}
            poser={poser} />
        ) : null}
        {c && (
          <SignalerChampionnat
            course={{ edition: c.edition, phase: c.phase, numero: c.course }} mot={e.mot}
            presentes={e.presentes.map(p => ({ cle: p.id, nom: p.nom, bulle: p.bulle }))} />
        )}
        <button onClick={() => quitterDirect()}
          className="self-center px-4 py-2 rounded-full border border-primary/40 bg-primary/10
                     text-primary text-[10px] font-bold tracking-widest active:scale-95 transition">
          {N.t(e.meeting ? 'champ_retour_meeting' : 'champ_retour')}
        </button>
      </div>
      </TenirDansLEcran>
    </motion.div>
  );
}

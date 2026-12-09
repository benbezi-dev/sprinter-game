import React, { useEffect, useRef, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import { Ghost, Loader2 } from 'lucide-react';
import { fetchChallenge, codeFromUrl, clearUrlCode, normalizeCode, estReleve, surReleve, type Challenge } from '@/game/challenge';
import type { RaceKey } from '@/game/leaderboard';
import { estInstallee, estIOS } from '@/game/pwa';
import { UA_INTEGRE } from '@/game/navigateur';
import { LivePanel } from './LivePanel';
import { ChampPanel } from './ChampPanel';
import { RelaisPanel } from './RelaisPanel';
import { RELAIS_OUVERT, TROIS_D_OUVERTE, lieuParDefaut } from '@/game/canal';
import { DUELS_OUVERTS } from '@/game/duels';
import { OneShotTuto, oneShotTutoVu, marquerOneShotTutoVu } from './OneShotTuto';
import { GraduationCap, Swords } from 'lucide-react';
import { motion } from 'motion/react';
import { InterrupteurLieu, LigneEpreuves, equivalente, type Lieu } from './ChoixEpreuves';
import { Repliable } from './Repliable';
import { useJeu, epreuvesDuJeu, nomCourt, nomEnLigne, epreuvesDuLieu } from '@/game/jeux';
import { stadeDebloque, VEDETTES, defiPossible } from '@/game/vedettes';
import { mot } from '@/game/vedettes-mots';

/* ------------------------------------------------------------------ one shot
   Une ou plusieurs epreuves choisies, courues une seule fois. Pas de
   cinematique, pas d'elimination : seul le cumul des chronos compte. */
export function OneShotPanel() {
  const { N, LEVELS } = SprinterApp;
  // Les epreuves du jeu courant : le one shot de Hurdlers enchaine des haies.
  const jeu = useJeu();
  const [level, setLevel] = useState(4);
  // LA SALLE SE CHOISIT PAR SES EPREUVES (l'auteur, 02/11) : le 60 m, le 200 m et le 400 m en salle
  // se prennent dans le one shot sans passer par le choix du stade couvert Jesse Owens. Pour tenir
  // en une ligne, un interrupteur PLEIN AIR / EN SALLE a cote du titre change les trois distances
  // (100 -> 60, 200 -> 200 salle, 400 -> 400 salle) en gardant les memes cases cochees. Une epreuve
  // en salle se court au stade couvert : le one shot part la-bas, et le choix du niveau s'efface.
  const idxSalle = LEVELS.findIndex((l: any) => l.salle);
  // (Hurdlers aussi depuis le 02/11 : le 60 m haies, femmes et hommes, au meme stade couvert)
  const salleOuverte = (jeu === 'sprinter' || jeu === 'hurdlers') && TROIS_D_OUVERTE && idxSalle >= 0;
  const [lieu, setLieu] = useState<Lieu>(lieuParDefaut);
  const enSalle = salleOuverte && lieu === 'salle';
  const RACE_KEYS = (salleOuverte
    ? epreuvesDuLieu(jeu, enSalle ? 'salle' : 'dehors')
    : epreuvesDuJeu(jeu).filter(k => epreuvesDuLieu(jeu, 'dehors').includes(k))) as readonly RaceKey[];
  const [picked, setPicked] = useState<RaceKey[]>(() => [RACE_KEYS[0]]);
  useEffect(() => {
    const l = salleOuverte ? lieuParDefaut() : 'dehors';
    setLieu(l); setPicked([epreuvesDuLieu(jeu, l)[0]]);
  }, [jeu]);
  const niveau = enSalle ? idxSalle : level;

  const basculer = (vers: Lieu) => {
    // (sans doublon : aux haies, le 110 m H et le 400 m H ont tous deux le 60 m H ♂ en face)
    setPicked(p => p.map(k => equivalente(k, vers)).filter((k, i, t) => t.indexOf(k) === i));
    setLieu(vers);
  };

  const toggle = (k: RaceKey) => {
    setPicked(p => (p.includes(k) ? p.filter(x => x !== k) : [...p, k]));
  };

  // Le mode est peu utilise, et le premier obstacle est de comprendre a quoi
  // il sert. On l'explique donc une fois, au moment ou l'on s'y interesse.
  const [tuto, setTuto] = useState(false);
  const vuDeja = useRef(false);
  useEffect(() => {
    if (vuDeja.current) return;
    vuDeja.current = true;
    if (!oneShotTutoVu()) setTuto(true);
  }, []);

  const partir = () => {
    if (!picked.length) return;
    // On garde l'ordre 100 / 200 / 400 quel que soit l'ordre des clics :
    // c'est l'ordre d'un vrai programme d'athletisme.
    const races = RACE_KEYS.filter(k => picked.includes(k));
    SprinterApp.startOneShot(races, { levelIdx: niveau });
  };

  const launch = partir;

  const fermerTuto = (lancer: boolean) => {
    marquerOneShotTutoVu();
    setTuto(false);
    if (lancer) partir();
  };

  return (
    <div className="flex flex-col gap-3 md:gap-4 serre:gap-2">
      {tuto && <OneShotTuto onClose={fermerTuto} />}

      <div className="bg-card/70 backdrop-blur-xl border border-white/10 rounded-2xl p-4 md:p-6 serre:p-3 shadow-2xl flex flex-col gap-4 serre:gap-2.5">
        <div>
          {/* Le titre et l'interrupteur sur la meme ligne : la salle ne coute pas une ligne de plus. */}
          <div className="flex items-center justify-between mb-2 gap-2">
            {/* « A quoi sert ce mode » : une icone a cote du titre plutot qu'une ligne a elle seule
                (l'auteur, 02/11 : tout doit tenir sans defiler). */}
            <span className="flex items-center gap-1.5">
              <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary">
                {N.t('pick_events')}
              </h3>
              <button
                onClick={() => setTuto(true)}
                aria-label={N.t('os_tuto_open')}
                title={N.t('os_tuto_open')}
                className="p-1 -m-1 rounded-full text-muted-foreground hover:text-primary transition-colors"
              >
                <GraduationCap className="w-3.5 h-3.5" />
              </button>
            </span>
            {salleOuverte && <InterrupteurLieu lieu={lieu} onChange={basculer} id="oneshot" />}
          </div>
          <LigneEpreuves epreuves={RACE_KEYS} coche={k => picked.includes(k)} onToggle={toggle} />
        </div>

        <div>
          <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary mb-2">
            {N.t('pick_level')}
          </h3>
          {enSalle ? (
            <motion.div
              key="salle"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground"
            >
              {N.levelName(idxSalle)}
            </motion.div>
          ) : (
          <select
            value={level}
            onChange={e => setLevel(Number(e.target.value))}
            className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50"
          >
            {/* Les six etapes du championnat, numerotees comme dans la
                carriere : le chiffre est ce qui dit la difficulte. */}
            {LEVELS.map((l: any, i: number) => (l.horsSerie ? null : (
              <option key={i} value={i} className="bg-neutral-900">
                {i + 1}. {N.levelName(i)}
              </option>
            )))}
            {/* Les stades hors serie, a part et SANS numero. Les numeroter
                les ferait passer pour une septieme etape, alors qu'ils ne
                sont pas sur l'echelle : ce sont des lieux ou courir, que le
                championnat ignore. Un <optgroup> vide ne s'affiche pas, si
                bien que le groupe disparait quand aucun stade n'est ouvert. */}
            {LEVELS.some((l: any) => l.horsSerie) && (
              <optgroup label={N.t('pick_venue')} className="bg-neutral-900">
                {/* Un lieu `reserve` n'est pas a choisir : c'est une
                    competition qui l'ouvre (le Champ-de-Mars, reserve au
                    premier Championnat de France). Sur le canal de test,
                    il se choisit comme les autres. Un stade d'`evenement`
                    (le defi Aurel Manga) ne se choisit nulle part : on n'y
                    entre que par sa banniere, pour l'epreuve qu'il met en jeu. */}
                {/* Un lieu qui SE GAGNE (`debloque` : le Stade de la Riviera,
                    contre Meba-Mickael Zeze battu au 100 m et au 200 m) ne se
                    choisit qu'une fois gagne. Avant, il se montre grise, avec
                    ce qu'il faut faire — tant que son defi est ouvert. */}
                {/* Les lieux de la carriere Legende (`legende`, inscrits par
                    game/legende/stades.ts sur le canal de test) ne se
                    choisissent pas non plus : on y arrive etape par etape. */}
                {LEVELS.map((l: any, i: number) => {
                  if (!l.horsSerie || l.evenement || l.legende || (l.reserve && import.meta.env.VITE_CANAL !== 'test')) return null;
                  // (le stade couvert Jesse Owens n'existe qu'en 3D : il attend sa sortie, canal.ts)
                  if (l.avecLa3D && !TROIS_D_OUVERTE) return null;
                  // la salle ne se choisit plus ici : on y va en prenant une de ses epreuves
                  if (l.salle) return null;
                  if (stadeDebloque(l)) return (
                    <option key={i} value={i} className="bg-neutral-900">
                      {N.levelName(i)}
                    </option>
                  );
                  const v = VEDETTES[l.debloque];
                  return v && defiPossible(v) ? (
                    <option key={i} value={i} disabled className="bg-neutral-900">
                      🔒 {mot('vd_stade_verrou', { nom: N.levelName(i), qui: `${v.prenom} ${v.nom}` }, v.cle)}
                    </option>
                  ) : null;
                })}
              </optgroup>
            )}
          </select>
          )}
        </div>
      </div>

      <button
        onClick={launch}
        disabled={!picked.length}
        className="w-full py-3 md:py-5 serre:py-2.5 rounded-xl font-black font-display text-xl md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none"
      >
        {N.t('launch_oneshot')}
      </button>
      {!picked.length && (
        <p className="text-center text-[10px] md:text-xs text-muted-foreground -mt-1">
          {N.t('pick_none')}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- defi
   On charge le defi d'un autre joueur a partir de son code, puis on court
   les memes epreuves contre son fantome. */
export function ChallengePanel() {
  const { N } = SprinterApp;
  const jeu = useJeu();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<'none' | 'bad' | 'net' | 'releve'>('none');
  const [ch, setCh] = useState<Challenge | null>(null);
  const autoTried = useRef(false);

  const load = async (raw: string) => {
    const id = normalizeCode(raw);
    if (!id) return;
    setBusy(true); setErr('none'); setCh(null);
    try {
      const found = await fetchChallenge(id);
      if (!found) setErr('bad');
      // un defi qu'on vient de relever ne se recourt pas en retapant son code (challenge.ts, estReleve)
      else if (estReleve(found.id)) setErr('releve');
      else setCh(found);
    } catch {
      setErr('net');
    } finally {
      setBusy(false);
    }
  };

  const [venuDuLien, setVenuDuLien] = useState('');
  // LE DEFI RELEVE QUITTE LE PANNEAU A L'INSTANT (9/12/2026) : perdu comme gagne, son bouton restait la, pret a le
  // recourir, tant que l'ecran n'etait pas recharge. Il s'en va des que son resultat part (challenge.ts, estReleve).
  useEffect(() => surReleve(id => {
    setCh(c => (c && normalizeCode(c.id) === id ? null : c));
    setVenuDuLien(v => (v && normalizeCode(v) === id ? '' : v));
    setCode(c => (c && normalizeCode(c) === id ? '' : c));
  }), []);

  // Un lien ?defi=CODE ouvre directement le defi correspondant.
  useEffect(() => {
    if (autoTried.current) return;
    autoTried.current = true;
    const fromUrl = codeFromUrl();
    if (fromUrl) { setCode(fromUrl); setVenuDuLien(fromUrl); clearUrlCode(); load(fromUrl); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lien ouvert dans Safari alors que le jeu est peut-etre installe. Android
  // et les navigateurs de bureau ouvrent d'eux-memes l'application (scope +
  // handle_links dans le manifeste) ; iOS n'a rien de tel et aucune page web
  // ne peut reveiller l'icone de l'ecran d'accueil. On rend donc le code
  // recopiable plutot que de laisser le joueur revenir en arriere le chercher.
  //
  // Pas dans le navigateur integre d'Instagram, TikTok ou Snapchat : on y
  // arrive par un message prive, presque toujours SANS le jeu installe, et cet
  // encadre passait AVANT le defi — la premiere chose lue etait « tu as le jeu
  // installe ? » au lieu du fantome a battre. Ailleurs il reste, mais SOUS le
  // bouton : on court d'abord, on se demande ensuite ou jouer.
  const horsApp = !!venuDuLien && estIOS() && !estInstallee()
    && !UA_INTEGRE.test(navigator.userAgent || '');
  // Arrive par le lien, defi charge : le code est deja la, le champ de saisie
  // ne ferait que repousser le bouton. Il revient si le chargement echoue.
  const pretACourir = !!venuDuLien && !!ch;
  const [copie, setCopie] = useState(false);
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(venuDuLien);
      setCopie(true); setTimeout(() => setCopie(false), 1800);
    } catch {
      // presse-papiers refuse : le code reste lisible et recopiable a la main
    }
  };

  const accept = () => {
    if (!ch) return;
    SprinterApp.startOneShot(ch.races, {
      levelIdx: ch.level_idx,
      ghosts: ch.traces,
      ghostSplits: ch.splits.map(ms => ms / 1000),
      ghostName: ch.owner_name,
      ghostTime: ch.total_ms / 1000,
      challenge: { id: ch.id, owner_name: ch.owner_name, total_ms: ch.total_ms },
    });
  };

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {/* Deux facons de se defier, dans l'ordre ou on les decouvre : celle qui
          demande que l'autre soit la maintenant, puis celle qui s'accommode
          d'une reponse le lendemain. La premiere alimente le meme classement
          que la seconde, elle passe donc par le meme interrupteur. */}
      {DUELS_OUVERTS && <LivePanel />}
      {/* Le championnat n'apparait que si le joueur y est engage. */}
      {/* Le championnat et le relais sont a Sprinter : la selection se tient
          sur les duels de sprint, et le relais ne se court pas avec des haies. */}
      {DUELS_OUVERTS && jeu === 'sprinter' && <ChampPanel />}
      {/* Le relais, ouvert comme le reste. Le drapeau vit dans game/canal :
          a false, le bundler retire tout le panneau du build. */}
      {RELAIS_OUVERT && jeu === 'sprinter' && <RelaisPanel />}

      <Repliable
        pleinEcran
        titre={N.t('challenge_code')}
        sous={N.t('versus_desc')}
        icone={<Swords className="w-4 h-4" />}
        couleur="text-primary"
        /* Un lien ?defi=CODE ouvre le panneau : le joueur arrive ici POUR ca,
           et le trouver replie serait le renvoyer chercher ce qu'il tient. */
        ouvertParDefaut={!!venuDuLien || !!ch}
      >

        {!pretACourir && (
        <div className="flex gap-2">
          <input
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            onKeyDown={e => { if (e.key === 'Enter') load(code); }}
            placeholder={N.t('challenge_enter')}
            maxLength={10}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono tracking-[0.3em] text-center text-foreground placeholder:text-muted-foreground placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-primary/50"
          />
          <button
            onClick={() => load(code)}
            disabled={busy || !normalizeCode(code)}
            className="shrink-0 px-4 py-2 rounded-xl font-bold tracking-wide text-xs md:text-sm text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            {N.t('challenge_load')}
          </button>
        </div>
        )}

        {busy && (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            {N.t('challenge_loading')}
          </div>
        )}
        {err === 'bad' && <p className="text-center text-xs text-destructive">{N.t('challenge_bad')}</p>}
        {err === 'net' && <p className="text-center text-xs text-destructive">{N.t('challenge_net')}</p>}
        {err === 'releve' && <p className="text-center text-xs text-muted-foreground">{N.t('challenge_releve')}</p>}

        {ch && (
          <div className="mt-1 rounded-xl border border-primary/30 bg-primary/10 p-3 flex flex-col gap-2">
            <div className="flex items-center gap-2 justify-center">
              <Ghost className="w-4 h-4 text-primary" />
              <span className="font-bold text-sm text-primary tracking-wide">
                {N.t('challenge_from', { n: ch.owner_name })}
              </span>
            </div>
            {/* Les epreuves, sans les chronos.
                Connaitre le temps a battre avant de partir transforme le duel
                en calcul : on regarde le nombre et on decide si ca vaut la
                peine d'essayer. On l'apprend en courant, comme sur une piste —
                le fantome est la, a cote, et il dit tout ce qu'il faut. */}
            <div className="flex flex-wrap gap-1.5 justify-center">
              {ch.races.map((r, i) => (
                <span key={i} className="text-[10px] md:text-xs font-mono bg-black/30 border border-white/10 rounded-md px-2 py-1">
                  {nomEnLigne(r)}
                </span>
              ))}
            </div>
            <div className="text-center text-[11px] md:text-xs text-muted-foreground">
              {N.t('challenge_aveugle')}
            </div>
            <div className="text-center text-[10px] text-muted-foreground">
              {N.levelName(ch.level_idx)}
            </div>
          </div>
        )}

        {/* RELEVER LE DEFI vit DANS le panneau depuis qu'il se replie. Dehors,
            il restait seul et gris sous un titre ferme : un grand bouton
            inerte que rien n'expliquait, puisque le champ qui l'active etait
            replie juste au-dessus. */}
        <button
          onClick={accept}
          disabled={!ch}
          className="w-full py-3 md:py-5 rounded-xl font-black font-display text-lg md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none"
        >
          {N.t('challenge_accept')}
        </button>
        {horsApp && (
          <div className="rounded-xl border border-cyan-400/35 bg-cyan-400/[0.07] px-3 py-2.5
                          flex flex-col items-center gap-1.5">
            <span className="text-[10px] md:text-xs font-bold tracking-widest text-cyan-300 text-center">
              {N.t('link_in_app')}
            </span>
            <span className="text-[9px] md:text-[10px] text-muted-foreground text-center leading-snug">
              {N.t('link_in_app_sub')}
            </span>
            <button
              onClick={copier}
              className="mt-0.5 px-4 py-1.5 rounded-lg bg-black/40 border border-white/10
                         font-mono font-bold tracking-[0.3em] text-sm text-cyan-200
                         hover:bg-black/60 transition-colors pl-[0.3em]"
            >
              {copie ? N.t('code_copied') : venuDuLien}
            </button>
          </div>
        )}
      </Repliable>
    </div>
  );
}

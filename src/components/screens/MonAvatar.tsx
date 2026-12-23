// MON AVATAR — le corps du coureur du joueur (game/vestiaire.ts, Avatar), dans MES COURSES.
// Meme facture que le vestiaire (DefiVedette.tsx, SkinsMesCourses) : panneau repliable, carte sombre au liseré or.
import React, { useEffect, useRef } from 'react';
import { UserRound } from 'lucide-react';
import { Repliable } from './Repliable';
import { SprinterApp, SprinterCore, SprinterI18N } from '@/game/engine';
import { charger as chargerMaillage, pret, dessiner } from '@/game/vedette-3d';
import { cheminDe, peauxDesCorps, memeCorps } from '@/game/athlete/corps-gens';
import { useVestiaire, choisirAvatar, choisirPro, PEAUX, type Avatar } from '@/game/vestiaire';
import { ATHLETES_PRO, athletePro } from '@/game/athlete/athletes-pro';
import { RENDU_3D, VISAGE_PHOTO } from '@/game/canal';
import { BoutonVisage } from './VisageEntree';

const dans = (t: [string, string]) => t[SprinterI18N.index()];
const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
/** L'or du maillot du joueur (PLAYER_LOOK), comme la carte TON MAILLOT. */
const OR = 'rgb(248, 205, 74)';
/** Le stade de jour : le ciel, la pelouse, la piste bleue. */
const ENCRE = '#14213A', PISTE = '#2D5BD8';

/** Le coureur 3D de la course (Rocketbox), debout, qui tourne lentement ; les facettes tant qu'il charge. */
function Apercu({ av, haut }: { av: Avatar | null; haut: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const A = SprinterApp as any, dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    cv.width = Math.round(haut * 0.62 * dpr); cv.height = Math.round(haut * dpr);
    const c = cv.getContext('2d')!;
    // PLAYER_LOOK porte deja l'avatar (vestiaire.ts) : une copie, pour ne rien laisser au dessin
    const look = { ...SprinterCore.PLAYER_LOOK } as any;
    look.maillage = cheminDe(look); chargerMaillage(look.maillage);
    // en pleine course, en boucle : debout et bras ballants, le coureur n'a plus rien d'un athlete
    const corps = { look, stride: 0, v: 9, maxSpeed: 12, fallAnim: 0, celebrate: 0, drivePitch: 0 } as any;
    let id = 0, avant = 0;
    const tic = (t: number) => {
      look.visage = (SprinterCore.PLAYER_LOOK as any).visage;   // (MON VISAGE s'ouvre par-dessus : pose ou retire pendant qu'on est la)
      corps.stride += Math.min(0.05, (t - (avant || t)) / 1000) * 2 * Math.PI * 2.2; avant = t; // 2,2 foulees/s
      c.clearRect(0, 0, cv.width, cv.height);
      const k = cv.height * 0.47, cap = -Math.PI / 2 + Math.sin(t / 1600) * 0.45;
      const caps = A.personCapsules(corps, cap, 0, false, false, A.niveauDetail(k));
      if (!(pret(look.maillage) && dessiner(c, look.maillage, corps.squelette || null,
            A.repereDuCoureur(corps, cap, 0, false, false), cv.width / 2, cv.height * 0.97, k, look)))
        A.drawFacetFigure(c, caps, cv.width / 2, cv.height * 0.97, k);
      id = requestAnimationFrame(tic);
    };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [av, haut]);
  return <canvas ref={ref} className="block" style={{ height: haut, width: haut * 0.62, filter: 'brightness(1.25)' }} aria-hidden />;
}

/** Un intitulé de rangée, comme les petites capitales du vestiaire. */
const Titre = ({ children }: { children: React.ReactNode }) =>
  <span className="text-[10px] font-black tracking-[0.22em]" style={{ color: PISTE }}>{children}</span>;

/** Une pastille de couleur : liseré or quand elle est choisie. */
function Pastille({ couleur, actif, nom, onClick }: { couleur: number[]; actif: boolean; nom: string; onClick: () => void }) {
  return (
    <button aria-label={nom} aria-pressed={actif} onClick={onClick}
            className="w-8 h-8 rounded-full transition-transform"
            style={{ background: rgb(couleur), boxShadow: actif ? `0 0 0 2px #fff, 0 0 0 4px ${PISTE}` : 'inset 0 0 0 1px rgba(20,33,58,0.2)',
                     transform: actif ? 'scale(1.08)' : undefined }} />
  );
}

/** Un choix en toutes lettres : or quand il est pris, blanc sinon (les boutons PORTER du vestiaire). */
function Choix({ actif, onClick, children, large }: { actif: boolean; onClick: () => void; children: React.ReactNode; large?: boolean }) {
  return (
    <button onClick={onClick} aria-pressed={actif}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest ${large ? 'flex-1' : ''}`}
            style={actif ? { background: OR, color: '#000', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.15)' } : { background: '#fff', color: ENCRE, boxShadow: 'inset 0 0 0 1px rgba(20,33,58,0.15)' }}>
      {children}
    </button>
  );
}

export function MonAvatar() {
  const { avatar, pro } = useVestiaire();
  const ap = RENDU_3D && pro ? athletePro(pro) : undefined;
  // sans avatar choisi, on part du corps d'origine du joueur
  const av: Avatar = avatar || { corps: 'm', peau: 'ebene', coiffure: 'crop', cheveux: 'noir' };
  // (retoucher son avatar, c'est le reprendre : on quitte la peau de l'athlete pro)
  const changer = (p: Partial<Avatar>) => { choisirAvatar({ ...av, ...p }); if (pro) choisirPro(null); };

  return (
    <div className="w-full">
      <Repliable
        titre={dans(['MON AVATAR', 'MY AVATAR'])}
        sous={dans(['Choisis le corps de ton coureur.', 'Pick your runner’s body.'])}
        icone={<UserRound className="w-4 h-4" />}
        couleur="text-primary"
        marque={<span className="shrink-0 w-6 h-6 rounded-full" style={{ background: rgb(SprinterCore.PLAYER_LOOK.skin), boxShadow: `0 0 0 2px ${OR}` }} />}
      >
        <div className="rounded-2xl border-2 p-3 flex gap-3"
             style={{ borderColor: OR, background: 'linear-gradient(180deg, #EAF5FD, #D8EDD0)', opacity: ap ? 0.5 : 1 }}>
          <span className="shrink-0 self-start rounded-xl overflow-hidden"
                style={{ background: `linear-gradient(180deg, #BFE0F5 0%, #DDEFF8 55%, #8DBF77 56%, #7AB266 88%, ${PISTE} 88%)`,
                         boxShadow: 'inset 0 0 0 1px rgba(20,33,58,0.15)' }}>
            <Apercu av={avatar} haut={190} />
          </span>
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <span className="font-black font-display text-lg leading-none" style={{ color: ENCRE }}>{dans(['TON COUREUR', 'YOUR RUNNER'])}</span>
            <div className="flex gap-2">
              <Choix large actif={av.corps === 'm'} onClick={() => changer({ corps: 'm' })}>{dans(['GARÇON', 'BOY'])}</Choix>
              <Choix large actif={av.corps === 'f'} onClick={() => changer({ corps: 'f' })}>{dans(['FILLE', 'GIRL'])}</Choix>
            </div>
            <Titre>{dans(['PEAU', 'SKIN'])}</Titre>
            <div className="flex flex-wrap gap-2">
              {/* une pastille par corps premium ; la coiffure et les cheveux ne s'y voient pas (corps-gens.ts, peauxDesCorps) */}
              {peauxDesCorps(PEAUX, p => SprinterCore.SKIN[p]).map(p => <Pastille key={p} nom={p} couleur={SprinterCore.SKIN[p]} actif={memeCorps(SprinterCore.SKIN[av.peau] || SprinterCore.SKIN.ebene, SprinterCore.SKIN[p])} onClick={() => changer({ peau: p })} />)}
            </div>
            {avatar && (
              <button onClick={() => choisirAvatar(null)}
                      className="self-start mt-1 px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest text-white" style={{ background: ENCRE }}>
                {dans(['COUREUR D’ORIGINE', 'ORIGINAL RUNNER'])}
              </button>
            )}
          </div>
        </div>
        {VISAGE_PHOTO && <div className="mt-3"><BoutonVisage clair /></div>}
        {/* L'ATHLETE PRO (4/12, l'auteur : « Choix + rivaux pro », athlete/roster-course.ts) : courir dans sa peau, en 3D */}
        {RENDU_3D && (
          <div className="mt-3 rounded-2xl border-2 p-3 flex flex-col gap-2"
               style={{ borderColor: OR, background: 'linear-gradient(180deg, #EAF5FD, #D8EDD0)' }}>
            <span className="font-black font-display text-lg leading-none" style={{ color: ENCRE }}>{dans(['ATHLÈTE PRO', 'PRO ATHLETE'])}</span>
            <span className="text-[11px] leading-snug" style={{ color: ENCRE }}>
              {ap ? dans([`Tu cours dans la peau de ${ap.nom}.`, `You race as ${ap.nom}.`])
                  : dans(['Choisis un athlète qui te ressemble. Tes adversaires en sont aussi.', 'Pick an athlete who looks like you. Your rivals are pros too.'])}
            </span>
            <Choix actif={!ap} onClick={() => choisirPro(null)}>{dans(['MON COUREUR', 'MY RUNNER'])}</Choix>
            {(['male', 'female'] as const).map(g => (
              <div key={g} className="flex flex-col gap-1">
                <Titre>{g === 'male' ? dans(['HOMMES', 'MEN']) : dans(['FEMMES', 'WOMEN'])}</Titre>
                <div className="flex flex-wrap gap-1.5">
                  {ATHLETES_PRO.filter(a => a.genre === g && a.corps).map(a => (
                    <button key={a.id} onClick={() => choisirPro(a.id)} aria-pressed={pro === a.id}
                            className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-black"
                            style={pro === a.id ? { background: OR, color: '#000' } : { background: '#fff', color: ENCRE, boxShadow: 'inset 0 0 0 1px rgba(20,33,58,0.15)' }}>
                      <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: a.peau ? rgb(a.peau as unknown as number[]) : '#999' }} />
                      {a.prenom}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-2 text-[10px] leading-snug text-white/45">
          {dans(['Sur toutes tes courses. Un skin gagné le remplace là où il se porte.',
                 'In all your races. A won skin replaces it where it is worn.'])}
        </p>
      </Repliable>
    </div>
  );
}

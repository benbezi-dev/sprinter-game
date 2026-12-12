import { SprinterApp } from '@/game/engine';

/**
 * LE DEPART POUR QUI JOUE SANS LE SON (12/12/2026, l'auteur : « il faut que les personnes qui jouent sans le son
 * puissent aussi prendre le depart »).
 *
 * Sans 3, 2, 1, le coup de pistolet ne se devine plus : il doit se VOIR aussi vite qu'il s'entend. Tout l'ecran le dit,
 * bords compris, parce que le regard est sur la piste et non sur une carte :
 *   - « a vos marques » : un cadre blanc, fin ;
 *   - « prets » : un cadre orange, epais, qui ne bouge plus — seul le signal suivant compte ;
 *   - LE COUP : l'ecran passe au vert d'un seul coup, PARTEZ en tres grand, puis s'efface.
 * Trois etats qui different par l'epaisseur, le mot et l'eclat autant que par la couleur : ils se lisent aussi quand on
 * distingue mal le rouge du vert. Aucune animation d'entree : elle mangerait le temps de reaction. Un seul eclair, pas
 * de clignotement.
 */
const VERT = '#35E06B', ORANGE = '#FF8A1F';

export default function FeuDeDepart({ phase, depuis }: { phase: 'marques' | 'prets' | 'coup'; depuis: number }) {
  const coup = phase === 'coup';
  const k = coup ? Math.max(0, 1 - depuis / 0.9) : 1;
  const cadre = coup ? 18 : phase === 'prets' ? 12 : 4;
  return (
    <div className="absolute inset-0 z-30 pointer-events-none" data-feu={phase} aria-live="assertive">
      {coup && <div className="absolute inset-0" style={{ background: VERT, opacity: 0.5 * Math.max(0, 1 - depuis / 0.28) }} />}
      <div className="absolute inset-0" style={{
        border: `${cadre}px solid ${coup ? VERT : phase === 'prets' ? ORANGE : 'rgba(255,255,255,0.85)'}`,
        boxShadow: phase === 'marques' ? undefined : `inset 0 0 ${coup ? 90 : 45}px ${coup ? VERT : ORANGE}`, opacity: k }} />
      {coup && (
        <div className="absolute inset-x-0 top-[30%] flex justify-center px-4" style={{ opacity: Math.min(1, k * 1.8) }}>
          <span className="font-display font-black tracking-tight leading-none text-center text-white"
            style={{ fontSize: 'min(21vw, 30vh)', textShadow: '0 0 6px #04240f, 0 4px 26px rgba(0,60,20,0.95)' }}>
            {SprinterApp.N.t('go')}
          </span>
        </div>
      )}
    </div>
  );
}

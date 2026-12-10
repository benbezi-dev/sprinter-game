import { vueMascotteMixamo } from '../../src/game/mascotte-mixamo';
import { chargeurGLTF } from '../../src/game/chargeur-gltf';

const m = new URLSearchParams(location.search).get('m') === 'kyro' ? 'kyro' : 'zuka';
const p = m === 'kyro' ? 'rival' : 'heros';
const vue = vueMascotteMixamo({ toile: document.getElementById('t') as HTMLCanvasElement, lacet: 0.3 });
const g = await chargeurGLTF().loadAsync(`/modeles/mascotte/mixamo/${m}.glb`);
const noms = g.animations.map((c) => c.name);
(window as any).essai = { noms, ok: vue.ok };
const b = document.getElementById('b')!;
for (const n of noms) {
  const e = document.createElement('button');
  e.textContent = n;
  e.onclick = () => vue.jouer(p, n, 'idle');
  b.appendChild(e);
}
await vue.enchainer(noms.map((n) => [p, n] as ['heros', string]), { p, gestes: noms });
(window as any).essai.pret = true;

// LA PRECOMPILATION SANS PLANTAGE (15/12/2026, « Corrige l'erreur isReady de la course 3D »).
//
// compileAsync de three.js (r180) attend que chaque materiau compile ait son programme pret, en relisant
// properties.get(materiau).currentProgram toutes les 10 ms. Un materiau libere (dispose) pendant cette attente
// n'a plus de programme : « Cannot read properties of undefined (reading 'isReady') », une erreur que rien ne
// rattrape (elle part d'un setTimeout, hors du try de l'appelant), et une promesse qui ne se resout plus.
// En course, c'est le stade rebati pendant la presentation : libererLAncienStade (stade.ts) rend les materiaux
// du premier stade alors que leur precompilation attend encore. Vu 3 fois sur 3 dans Chromium avant ce correctif.
//
// compilerEnFond fait le meme travail que compileAsync (compile(), puis l'attente des programmes, des la
// premiere sonde avec KHR_parallel_shader_compile, sinon apres 10 ms), a une difference pres : un materiau
// libere sort de l'attente, il n'a plus rien a compiler. Ne rejette jamais : au pire, on cesse d'attendre.

import type { Camera, Object3D, Scene, WebGLRenderer } from 'three';

export function compilerEnFond(R: WebGLRenderer, objet: Object3D, camera: Camera, cible: Scene | null = null): Promise<void> {
  const materiaux = R.compile(objet, camera, cible);
  const proprietes = R.properties;
  return new Promise<void>(ok => {
    const sonder = () => {
      try {
        for (const m of materiaux) {
          // (has avant get : get recreerait une fiche vide pour un materiau libere)
          const programme = proprietes.has(m) ? (proprietes.get(m) as any).currentProgram : undefined;
          if (!programme || programme.isReady()) materiaux.delete(m);
        }
      } catch { materiaux.clear(); }
      if (materiaux.size === 0) ok(); else setTimeout(sonder, 10);
    };
    if (R.extensions.has('KHR_parallel_shader_compile')) sonder(); else setTimeout(sonder, 10);
  });
}

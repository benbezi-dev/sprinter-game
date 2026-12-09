// LA MEMOIRE GRAPHIQUE RENDUE (9/12/2026, « lenteur, freeze, RAM, ecran qui devient noir » : ce que les joueurs
// disent a l'auteur). Ce qui quittait la scene n'etait pas libere : ~50 textures a chaque changement de stade, et
// 16 a chaque course (le dossard et le squelette de chacun des 8 coureurs), mesures dans le volet navigateur avec
// un compteur de textures WebGL. La memoire montait course apres course jusqu'a ce que le telephone sature.
//
// LA REGLE : on libere ce que les objets retires utilisaient et que plus rien ne montre. « Plus rien » = la scene
// entiere (le nouveau stade, les coureurs, la foule, le ciel) et les sources gardees en cache (les corps charges
// une fois, reclones a chaque course). Une ressource partagee qu'un objet futur reprendra se renvoie simplement au
// GPU a ce moment-la : three ne ferme pas l'image source au dispose. Les cibles de rendu (cartes d'environnement,
// miroir) ont chacune leur proprietaire : on n'y touche pas.
import * as THREE from 'three';

export type Ressources = { geos: Set<any>; mats: Set<any>; texs: Set<any>; objs: Set<any> };

export function ressources(): Ressources {
  return { geos: new Set(), mats: new Set(), texs: new Set(), objs: new Set() };
}

function texture(r: Ressources, v: any) {
  if (!v) return;
  if (v.isTexture) r.texs.add(v);
  else if (Array.isArray(v)) v.forEach(x => texture(r, x));
  else if (typeof v === 'object' && v.value !== undefined) texture(r, v.value);
}

/** Tout ce qu'un arbre d'objets tient sur le GPU : formes, materiaux, textures (uniformes compris). */
export function ressourcesDe(racine: THREE.Object3D | null | undefined, r: Ressources = ressources()) {
  racine?.traverse((o: any) => {
    r.objs.add(o);
    if (o.geometry) r.geos.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (r.mats.has(m)) continue;
      r.mats.add(m);
      for (const k in m) if (k !== 'uniforms' && k !== 'userData') texture(r, m[k]);
      if (m.uniforms) for (const k in m.uniforms) texture(r, m.uniforms[k]);
      // les uniformes branches dans onBeforeCompile (la tenue des corps Tripo : le dossard) ne sont pas sur le
      // materiau : leur proprietaire les y range (corps-gens.ts, tenueTripo)
      const u = m.userData?.uniforms;
      if (u) for (const k in u) texture(r, u[k]);
    }
  });
  return r;
}

/** Libere ce que `vieux` tenait et que `garde` ne tient pas. */
export function liberer(vieux: Ressources, garde: Ressources) {
  for (const g of vieux.geos) if (!garde.geos.has(g)) g.dispose();
  for (const m of vieux.mats) if (!garde.mats.has(m)) m.dispose();
  for (const t of vieux.texs) if (!garde.texs.has(t) && !t.isRenderTargetTexture) t.dispose();
  // les instances (matrices, couleurs) et les squelettes (la texture des os) ont leurs propres tampons sur le GPU
  const squelettes = new Set<any>();
  for (const o of garde.objs) if (o.skeleton) squelettes.add(o.skeleton);
  for (const o of vieux.objs) {
    if ((o.isInstancedMesh || o.isBatchedMesh) && !garde.objs.has(o)) o.dispose();
    if (o.skeleton && !squelettes.has(o.skeleton)) { o.skeleton.dispose(); squelettes.add(o.skeleton); }
  }
}

/** Compteur pour les mesures, dans la console : `__memoire3d()`. */
export function compter(racine: THREE.Object3D | null | undefined) {
  const r = ressourcesDe(racine);
  return { objets: r.objs.size, geometries: r.geos.size, materiaux: r.mats.size, textures: r.texs.size };
}

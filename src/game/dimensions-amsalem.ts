// LA TRIBUNE ETIREE (« le gradin est trop resserre sur lui-meme », l'auteur, 27/10) : le modele Tripo sort a 25,3 m de
// long pour 13,8 m de haut et 12,3 m de profondeur — trapu, la ou les photos de l'auteur montrent une tribune longue et
// basse. Il est etire de 35 % en longueur (34,2 m), ramene a 9,8 m de haut (OSM : 9,5) et 9,8 m de profondeur (OSM :
// 9,9), autour de son milieu (a = 0,15). `echelle` : x long, y profondeur, z hauteur, dans le repere du modele.
export const TRIBUNE_AMSALEM = { a0: 0.15 - 25.3 * 1.35 / 2, long: 25.3 * 1.35, n0: 53.7, prof: 9.9, haut: 9.5, echelle: [1.35, 0.8, 0.71] as [number, number, number] };

// L'emprise en ville conserve son implantation sur la carte de Val-de-Reuil.
// Le grand axe du terrain est tiré des deux sommets de sa ligne de touche.
const c = 52.5 / Math.hypot(52.5, 90.3), s = 90.3 / Math.hypot(52.5, 90.3);
export const centreTribune = 67.3;
export const bordTribune = TRIBUNE_AMSALEM.long / 2;
export function pointDuParc(a: number, n: number): [number, number] {
  return [-972.4 + a * c - n * s, 131.2 + a * s + n * c];
}
export const cibleTribune = pointDuParc(0.15, centreTribune);

// Entrée et sortie progressives du cadrage stade, sans modifier la taille des corps.
export function proximiteTribune(x: number, z: number) {
  const d = Math.hypot(x - cibleTribune[0], z - cibleTribune[1]);
  const t = Math.max(0, Math.min(1, (60 - d) / 26));
  return t * t * (3 - 2 * t);
}

// Limites du complexe depuis les maisons, avec les terrains, la halle,
// les gymnases, le parking et les courts du nord. Les coordonnées sont en mètres.
const limites = [
  [-1125, 216], [-1017, 348], [-969, 300], [-864, 201], [-870, 120],
  [-1180, 15], [-1150, -22], [-1095, -131], [-1001, -140], [-968,-90],
  [-917, -41], [-918, 18],
];
export const cibleParc = [-1019, 0, 110] as const;
export const penteVueParc = .72;
export const champVueParc = 50;
export function reculVueParc(aspect: number, angle: number) {
  // Projeter les limites sur les deux axes de la caméra avant de fixer le recul.
  // Les mêmes marges restent libres sur téléphone et après une rotation.
  const cos = Math.cos(angle), sin = Math.sin(angle), k = Math.hypot(1, penteVueParc);
  const demiChamp = Math.tan(champVueParc * Math.PI / 360);
  let recul = 258;
  for (const [x, z] of limites) {
    const dx = x - cibleParc[0], dz = z - cibleParc[2];
    const distance = dx * cos + dz * sin;
    const lateral = dx * sin - dz * cos;
    for (const h of [0, 15]) {
      const vertical = (h - distance * penteVueParc) / k;
      const profondeur = Math.max(Math.abs(lateral) / (.93 * aspect), Math.abs(vertical) / .81) / demiChamp;
      recul = Math.max(recul, (profondeur + (distance + h * penteVueParc) / k) / k);
    }
  }
  return recul;
}

// Le tracé est partagé par le sol, les barrières et leurs collisions.
export function axeAllee(a: number) {
  return a < -17 ? 52.2 + (a+17)*.8/15 : 52.2 + (a+17)*7.25/17.15;
}
export function bordEchauffement(a: number) {
  return axeAllee(a) - 2.64 - .095 * Math.max(0,a+8)**2;
}

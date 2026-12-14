/* -----------------------------------------------------------------------
   SPRINTER — couche navigateur : rendu, ecrans, tactile, son.
   ----------------------------------------------------------------------- */
import { sponsorDeLaCourse } from './panneaux';

(function () {
  'use strict';
  const K = globalThis.SprinterCore;
  const { TAU, C, RACES, LEVELS, Track, Runner, pose, ZEZE, PLAYER_LOOK,
          CUBE, FACES, LIGHT } = K;

  const THEMES = {
    day: {
      // Couleurs calees sur le decor du jeu de reference (bmp_field) :
      // ciel #4451a7, piste #8d0000, quasiment plates. La pelouse s'en est
      // ecartee d'un cran : le #1e6f00 d'origine, sans une trace de bleu, est
      // un vert de synthese qui couvrait un tiers de l'image. Un rien de bleu
      // et de gris, et c'est une pelouse de stade.
      skyTop: [68, 81, 167], skyBot: [82, 95, 181], stars: 0,
      grass: [36, 106, 26], grassEdge: [24, 84, 16],
      trackA: [138, 10, 10], trackB: [122, 6, 8],
      lane: [246, 242, 234], kerb: [252, 252, 252],
      tread: [176, 178, 186], riser: [132, 136, 148], roof: [78, 82, 98],
      barrier: [232, 234, 238],
      panels: [[214, 74, 62], [44, 108, 186], [240, 196, 70], [60, 152, 118]],
      crowdLo: [44, 40, 54], crowdHi: [250, 242, 232],
      accent: [240, 158, 46], dust: [226, 190, 160],
      // tondue dans le sens de la piste : voir tonteEnLong (rendu-premium.js)
      tonte: 'long',
      // un rideau de platanes derriere les tribunes ouvertes (drawFeuillus)
      feuillus: true, feuillage: [44, 104, 38],
      // se court a l'heure ou l'on joue, de jour comme de nuit (heure-du-jour.js)
      heure: true
    },
    // LA HALLE DE VAL-DE-REUIL (stade couvert Jesse Owens ; piste-salle.js) : d'apres les
    // replays des championnats U18-U20 (assets-sources/piste-couverte-val-de-reuil) — une
    // piste bleue aux lignes blanches, l'interieur gris du plateau, un toit clair, des
    // banderoles aux couleurs vives. Aucune marque ni federation sur les panneaux.
    // Pas d'heure, pas de nuages : on est sous le toit ; le mur suit de pres les gradins.
    salle: {
      skyTop: [214, 222, 232], skyBot: [178, 190, 206], stars: 0,
      grass: [128, 132, 140], grassEdge: [104, 108, 118],
      trackA: [42, 82, 160], trackB: [34, 70, 140],
      lane: [246, 248, 252], kerb: [252, 252, 252],
      tread: [186, 190, 198], riser: [124, 130, 146], roof: [220, 226, 236],
      barrier: [238, 240, 244],
      panels: [[26, 44, 96], [214, 44, 122], [72, 172, 222], [240, 240, 246]],
      crowdLo: [44, 46, 62], crowdHi: [246, 240, 232],
      accent: [72, 172, 222], dust: [190, 196, 210],
      horizon: 14
    },
    // LE STADE BERNARD AMSALEM, VAL-DE-REUIL (27/10) : la piste exterieure renovee par Polytan,
    // ses couleurs relevees sur les vues aeriennes (assets-sources/stade-bernard-amsalem-polytan) —
    // tartan rouge rgb(195, 70, 70), bordure beige rgb(229, 201, 160), lignes blanches. `amsalem` est
    // lu par la course 3D (amsalem-3d.ts : tribune, halle, aire des sauts, demi-lune, mats, champs).
    amsalem: {
      // UN CIEL DE BEAU TEMPS (« ameliore la couleur du ciel pour lui donner un aspect plus de beau temps », l'auteur,
      // 27/10) : un bleu franc en haut, presque blanc a l'horizon, la brume legere et claire des fins d'ete (course-3d.ts
      // en tire le degrade et la brume)
      skyTop: [46, 122, 214], skyBot: [150, 198, 236], stars: 0,
      grass: [36, 106, 26], grassEdge: [24, 84, 16],
      trackA: [195, 70, 70], trackB: [195, 70, 70],
      lane: [246, 242, 234], kerb: [229, 201, 160],
      tread: [176, 178, 186], riser: [132, 136, 148], roof: [240, 240, 236],
      barrier: [232, 234, 238],
      panels: [[195, 70, 70], [229, 201, 160], [85, 195, 239], [60, 152, 118]],
      crowdLo: [44, 40, 54], crowdHi: [250, 242, 232],
      accent: [195, 70, 70], dust: [229, 201, 160],
      tonte: 'long',
      heure: true,
      amsalem: true
    },
    // Le vide, et non une pelouse de nuit : `espace` le peuple d'etoiles, de
    // nebuleuses et de planetes qui defilent sous la piste, et `neon` allume
    // ses deux bords (voir decor-cosmos.js). Le fond est plus noir qu'avant
    // pour que les etoiles s'y lisent.
    cosmos: {
      skyTop: [11, 7, 26], skyBot: [58, 24, 92], stars: 220,
      grass: [12, 8, 28], grassEdge: [44, 28, 74],
      espace: true, neon: [96, 226, 255], neonExt: [236, 110, 226],
      nebuleuses: [[196, 72, 190], [52, 150, 220], [120, 70, 210]],
      trackA: [98, 40, 134], trackB: [83, 31, 118],
      lane: [228, 204, 255], kerb: [234, 216, 250],
      tread: [58, 38, 88], riser: [40, 24, 64], roof: [26, 15, 44],
      barrier: [120, 84, 168],
      panels: [[196, 72, 190], [86, 92, 220], [52, 190, 196], [236, 158, 72]],
      crowdLo: [56, 44, 78], crowdHi: [214, 188, 244],
      accent: [232, 121, 216], dust: [216, 196, 236],
      // Stade de nuit : les panneaux du sponsor s'y allument comme de vrais
      // ecrans LED — halo autour du logo, lumiere au sol (voir panneauPub).
      pubsLed: true
    },
    // LA PISTE ARC-EN-CIEL : un pont de lumiere pose dans l'espace. Le vide
    // sous elle est celui du stade cosmos (`espace`, decor-cosmos.js), mais
    // plus noir et semé d'autres nebuleuses ; la piste elle-meme ne passe pas
    // par `trackA` — chaque couloir a sa couleur, des dalles, un reflet qui
    // court et des guirlandes sur ses bords (voir piste-arc-en-ciel.js).
    // `trackA` reste pose : c'est la teinte qu'on lit la ou le moteur a
    // besoin d'UNE couleur de piste.
    arcenciel: {
      skyTop: [4, 2, 16], skyBot: [26, 10, 58], stars: 260,
      grass: [6, 3, 18], grassEdge: [34, 22, 70],
      trackA: [120, 70, 200], trackB: [100, 56, 180],
      lane: [255, 255, 255], kerb: [255, 255, 255],
      tread: [48, 36, 88], riser: [30, 20, 60], roof: [20, 12, 42],
      barrier: [200, 180, 255],
      // Les panneaux au pied des gradins restent dans l'ombre : en jaune vif,
      // une bande de quarante-huit metres disputait la vedette a la piste.
      panels: [[64, 40, 132], [40, 36, 110], [86, 38, 128], [46, 56, 140]],
      crowdLo: [56, 44, 90], crowdHi: [236, 226, 255],
      accent: [255, 206, 64], dust: [236, 226, 255],
      // Les bords rayonnent de la couleur de leur couloir, pas de blanc : une
      // lueur blanche posee sur du rouge le rend rose.
      espace: true, neon: [255, 40, 64], neonExt: [255, 50, 210],
      nebuleuses: [[236, 72, 170], [52, 170, 236], [140, 80, 236], [255, 170, 60]],
      // Des teintes PURES, de la corde vers l'exterieur. Une piste de lumiere
      // n'a pas de gris dans ses couleurs.
      arcEnCiel: [[255, 40, 64], [255, 136, 0], [255, 222, 0], [36, 222, 80],
                  [0, 208, 255], [30, 96, 255], [140, 56, 255], [255, 50, 210]],
      // Ni brume ni grain sur cette piste : l'une posait un voile violet sur
      // le haut de l'image, l'autre du gris dans chaque couleur.
      brumeForce: 0, sansGrain: true,
      // `astres` (les grandes planetes du fond rendues dans Blender, voir
      // astres.py et decor-cosmos.js) viendra quand leurs images seront
      // rendues ; d'ici la, les planetes peintes du stade cosmos.
      toiture: false, gradins: 3,
    },
    // Jeux mondiaux : piste bleue, lignes blanches et liseret vert au
    // couloir interieur, comme la piste d'athletisme de Vallehermoso.
    mondiaux: {
      skyTop: [68, 81, 167], skyBot: [82, 95, 181], stars: 0,
      grass: [36, 106, 26], grassEdge: [24, 84, 16],
      trackA: [21, 70, 158], trackB: [16, 56, 132],
      lane: [255, 255, 255], kerb: [56, 196, 92],
      tread: [176, 178, 186], riser: [132, 136, 148], roof: [78, 82, 98],
      barrier: [232, 234, 238],
      panels: [[56, 196, 92], [255, 255, 255], [240, 196, 70], [214, 74, 62]],
      crowdLo: [44, 40, 54], crowdHi: [250, 242, 232],
      accent: [56, 196, 92], dust: [210, 222, 236],
      tonte: 'long', heure: true
    },
    // Stade de la Riviera : le ciel, la piscine et les palmiers des affiches
    // de Hiroshi Nagai. La palette ne cherche pas le realisme d'un stade, elle
    // cherche l'aplat — turquoise, corail, creme, poses cote a cote et jamais
    // desatures : chez Nagai le soleil ne fatigue aucune couleur. Les gradins
    // sont blancs, et leur ombre tire sur le violet plutot que sur le gris.
    //
    // LA TOITURE EST TURQUOISE, ET C'EST UN REPORT. Le ciel de ce stade ne se
    // voit presque jamais : la camera colle au coureur, et le cadre s'arrete
    // une quinzaine de metres au-dela du bord de piste — les gradins bouchent
    // l'horizon pendant toute la course. Le grand aplat bleu-vert de l'image,
    // celui qui fait tenir la triade, doit donc etre porte par la seule
    // surface haute qu'on voit vraiment : le toit des tribunes. Le ciel, lui,
    // et les nuages qui vont avec, reviennent des qu'on joue en paysage ou sur
    // grand ecran, ou le champ s'ouvre.
    //
    // Les quatre derniers champs n'existent que pour ce stade. `clouds` et
    // `palms` allument un decor que les autres n'ont pas — des nuages a bord
    // net, des palmiers derriere les tribunes — et les deux teintes qui
    // suivent habillent ces palmiers. Un stade qui ne les porte pas ne paie
    // rien : le test se fait sur le theme, pas sur le niveau.
    riviera: {
      // LE CIEL EST PROFOND, PAS PALE. Sur la toile de reference — le court de
      // tennis — le bleu reste franc jusqu'au ras de la haie : il ne blanchit
      // pas a l'horizon comme un ciel de photo. Le degrade existe, mais il va
      // du cobalt au bleu moyen, jamais au blanc. Notre ciel delavait tout le
      // haut de l'image et emportait avec lui la saturation du reste.
      skyTop: [12, 92, 186], skyBot: [116, 194, 234], stars: 0,
      grass: [58, 168, 104], grassEdge: [40, 140, 88],
      trackA: [236, 124, 106], trackB: [222, 108, 92],
      lane: [255, 252, 244], kerb: [86, 206, 208],
      tread: [246, 242, 232], riser: [178, 168, 202], roof: [72, 184, 194],
      barrier: [255, 253, 247],
      panels: [[240, 131, 156], [46, 190, 200], [247, 201, 96], [40, 122, 193]],
      crowdLo: [92, 78, 128], crowdHi: [255, 248, 236],
      accent: [247, 138, 100], dust: [240, 222, 196],
      clouds: true, avion: true, arbres: 'palmier', piscine: true,
      // L'horizon pose pres, et la mer derriere : voir drawWorld. C'est ce qui
      // fait entrer le ciel — et donc l'avion et les nuages — dans le cadre de
      // la course, au lieu de les peindre pour personne.
      // Mesure : avec quatre gradins et un toit, le ciel occupe 4 % du haut de
      // l'image ; a deux gradins et sans toit, 35 %. C'est tout l'ecart entre
      // un ciel qu'on peint pour personne et un ciel qu'on regarde en courant.
      horizon: 6, lointain: [96, 198, 224], lointainFond: [18, 104, 168],
      vagues: true, toiture: false, gradins: 2, immeubles: true, transats: true,
      haie: true, haieSombre: [24, 104, 76], musique: 'riviera',
      eau: [96, 214, 226], eauFond: [22, 146, 190],
      palmTrunk: [206, 172, 132], palmLeaf: [20, 122, 100],
      heure: true
    },
    // Stade de la Nuit etoilee : Van Gogh, et non une nuit de jeu video. La
    // difference tient en un mot, le MOUVEMENT. Chez lui le ciel n'est pas un
    // fond sombre pique de points blancs, c'est une matiere qui tourne — des
    // tourbillons, des astres cernes d'un halo, et le coup de pinceau visible
    // jusque dans l'herbe. Un aplat bleu nuit avec des etoiles ne rappellerait
    // personne ; c'est deja ce que fait le stade Inter galactique, deux lignes
    // plus haut.
    //
    // Meme report que pour la Riviera, et pour la meme raison : le ciel ne se
    // voit presque pas en course. Ce qui porte le tableau a l'ecran, c'est la
    // piste — un jaune de chrome, SA couleur — posee sur une pelouse bleu-vert
    // entre des gradins outremer. Les trois couleurs du tableau, aux trois
    // surfaces qu'on regarde.
    nuit: {
      skyTop: [10, 24, 72], skyBot: [42, 88, 156], stars: 300,
      grass: [26, 68, 72], grassEdge: [46, 108, 98],
      trackA: [206, 152, 46], trackB: [188, 134, 38],
      lane: [248, 236, 190], kerb: [246, 210, 96],
      tread: [58, 92, 140], riser: [28, 50, 102], roof: [22, 44, 96],
      barrier: [176, 200, 232],
      panels: [[240, 200, 70], [46, 86, 168], [126, 148, 74], [214, 122, 44]],
      crowdLo: [22, 34, 68], crowdHi: [220, 228, 246],
      accent: [246, 214, 110], dust: [188, 200, 224],
      tourbillons: true, arbres: 'cypres', pinceau: true,
      horizon: 6, lointain: [28, 52, 96], toiture: false, gradins: 2,
      village: true, villageSombre: [12, 24, 56], musique: 'nuit',
      // un stade de nuit : l'heure bleue hors de la nuit (heure-du-jour.js)
      heure: 'nuit',
      cypresSombre: [16, 38, 34], cypresClair: [48, 88, 58]
    },
    // Stade des Trois Soleils : la planete verte des mangas de combat, peinte
    // comme un dessin anime des annees quatre-vingt-dix — des aplats cernes,
    // trois ou quatre couleurs par objet, et pas un degrade sur le decor.
    //
    // CE QUI FAIT LA PLANETE, C'EST LE CIEL VERT, ET RIEN D'AUTRE. Une piste
    // orange sous un ciel bleu est un stade ordinaire ; la meme piste sous un
    // ciel jaune-vert n'est plus sur Terre, et ca se lit en un dixieme de
    // seconde, sans qu'aucun ecran ait a l'annoncer. Tout le theme est bati
    // sur cette inversion : le ciel prend le vert que la pelouse aurait du
    // avoir, et la pelouse prend le bleu-vert de la mer.
    //
    // Meme report que pour la Riviera et la Nuit etoilee : la camera colle au
    // coureur, le ciel ne se voit qu'a peine. On pose donc l'horizon pres
    // (six metres) et on n'empile que deux gradins sans toiture, sinon ce
    // ciel — qui EST le sujet — resterait derriere les tribunes toute la
    // course. Les trois soleils, eux, sont assez haut pour tenir dans la
    // bande qui reste.
    //
    // Le triangle de couleurs : ciel vert / piste orange / bleu franc au
    // liseret et aux panneaux. C'est la tenue du personnage, pas une palette
    // choisie a l'oeil — orange, bleu, et un peu d'or pour l'accent.
    namek: {
      skyTop: [86, 174, 74], skyBot: [188, 224, 118], stars: 0,
      grass: [46, 138, 156], grassEdge: [34, 116, 136],
      trackA: [226, 108, 40], trackB: [206, 92, 32],
      lane: [252, 246, 232], kerb: [46, 108, 196],
      tread: [236, 230, 208], riser: [116, 150, 142], roof: [74, 108, 104],
      barrier: [250, 248, 238],
      panels: [[240, 140, 40], [46, 108, 196], [247, 201, 60], [40, 168, 140]],
      crowdLo: [56, 92, 80], crowdHi: [246, 238, 214],
      accent: [247, 181, 40], dust: [220, 208, 176],
      horizon: 6, lointain: [104, 206, 168], lointainFond: [26, 140, 128],
      vagues: true, toiture: false, gradins: 2, musique: 'namek',
      // Les trois decors qui n'appartiennent qu'a ce stade : les soleils dans
      // le ciel, les aiguilles de roche et leurs arches sur la bande de
      // lointain, les arbres a chapeau derriere les tribunes et dans la
      // pelouse. Un theme qui ne les porte pas ne paie rien — le test se fait
      // sur le theme, pas sur le niveau.
      soleils: true, rochers: true, arbres: 'namek',
      // l'heure du jour (heure-du-jour.js) ; la nuit, le ciel reste vert
      heure: true, cielNuit: [[8, 30, 22], [30, 72, 52]],
      eau: [96, 214, 176], eauFond: [22, 150, 132],
      roche: [122, 176, 168], rocheSombre: [56, 110, 116],
      namekTronc: [206, 186, 142], namekChapeau: [34, 148, 118]
    },
    // Stade du Danube : les couleurs d'une soiree d'athletisme au bord du
    // fleuve, relevees sur les visuels de la reunion et rien de plus.
    //
    // CE STADE SE COURT LA NUIT, ET TOUT DECOULE DE LA.
    //
    // Une premiere version l'avait peint en plein jour — piste terre cuite,
    // pelouse verte, ciel pale — d'apres des photographies du lieu prises
    // trois ans plus tot, l'apres-midi. Le batiment etait le bon et le decor
    // etait faux : une grande reunion ne se court pas l'apres-midi sur du
    // gazon vert, elle se court le soir, sous les projecteurs, et le stade
    // est alors habille pour la television.
    //
    // TROIS CHOSES FONT CE DECOR, ET AUCUNE N'EST UN NOM.
    //
    // 1. LA PISTE EST ORANGE VIF, pas rouge brique. C'est la surface la plus
    //    claire de toute l'image, et la seule chose vraiment eclairee.
    // 2. TOUT LE RESTE DU SOL EST NOIR. L'aire interieure comme le pourtour :
    //    la piste ne pose pas sur de l'herbe, elle flotte dans du noir. C'est
    //    ce contraste-la qui fait le decor, et c'est aussi ce qui le distingue
    //    au premier coup d'oeil des six etapes du championnat, qui ont toutes
    //    de la pelouse.
    // 3. LES PROJECTEURS. Le ciel est un violet de nuit, la toiture s'y noie,
    //    et ce qu'on voit en haut de l'image est une rangee de lampes tres
    //    blanches (voir `projecteurs` et drawProjecteurs). Sans elles, un
    //    stade de nuit n'est qu'un stade sombre.
    //
    // Les panneaux prennent le magenta, le cyan et le violet des bandeaux
    // lumineux qui font le tour de l'enceinte. Ce sont des couleurs ; aucun
    // nom, aucun embleme, aucune typographie n'entre dans ce theme — voir
    // juridique/edition-danube.md.
    // LE STADE D'OR (Dark Luxury) : noir profond et filets d'or. `luxe` est lu par
    // la course 3D (course-3d.ts) : piste laquee, nez des gradins dores, pylones
    // d'or, projecteurs chauds, poussiere doree dans la lumiere.
    or: {
      skyTop: [8, 6, 5], skyBot: [28, 21, 13], stars: 0,
      grass: [12, 10, 9], grassEdge: [22, 18, 13],
      trackA: [17, 15, 13], trackB: [14, 12, 11],
      lane: [201, 164, 92], kerb: [226, 189, 110],
      tread: [24, 21, 18], riser: [15, 13, 11], roof: [10, 9, 8],
      barrier: [201, 164, 92],
      panels: [[201, 164, 92], [22, 22, 24], [217, 207, 189], [74, 20, 24]],
      crowdLo: [14, 13, 15], crowdHi: [217, 207, 189],
      accent: [226, 189, 110], dust: [120, 96, 60],
      projecteurs: true, pubsLed: true,
      luxe: true
    },
    // LE STADE NEON (cyberpunk) : `cyber` est lu par la course 3D (course-3d.ts) — piste
    // mouillee, neons, ville de tours, hologrammes, pluie. Le 2D n'en reprend que les couleurs.
    cyber: {
      skyTop: [12, 4, 24], skyBot: [40, 10, 60], stars: 0,
      grass: [8, 6, 14], grassEdge: [20, 10, 30],
      trackA: [16, 14, 22], trackB: [12, 10, 18],
      lane: [0, 229, 255], kerb: [255, 43, 214],
      tread: [22, 20, 30], riser: [14, 12, 20], roof: [10, 8, 16],
      barrier: [255, 43, 214],
      panels: [[255, 43, 214], [0, 229, 255], [140, 60, 255], [255, 220, 30]],
      crowdLo: [10, 10, 16], crowdHi: [120, 200, 230],
      accent: [0, 229, 255], dust: [80, 40, 120],
      neon: [255, 43, 214], neonExt: [255, 43, 214],
      projecteurs: true, pubsLed: true,
      cyber: true
    },
    // LA PLAGE PARADIS : `plage` est lu par la course 3D (plage-3d.ts) — sable, lagon,
    // palmiers, yachts BENBEZI, pas de gradins. Le 2D n'en reprend que les couleurs.
    plage: {
      skyTop: [70, 120, 220], skyBot: [250, 196, 130], stars: 0,
      grass: [240, 214, 166], grassEdge: [226, 196, 146],
      trackA: [204, 86, 60], trackB: [192, 78, 54],
      lane: [250, 246, 236], kerb: [250, 246, 236],
      tread: [240, 214, 166], riser: [226, 196, 146], roof: [200, 170, 120],
      barrier: [250, 246, 236],
      panels: [[235, 87, 87], [242, 201, 76], [45, 156, 219], [39, 174, 96]],
      crowdLo: [60, 50, 40], crowdHi: [255, 248, 236],
      accent: [255, 170, 80], dust: [240, 214, 166],
      // la plage suit l'heure (22/10) : la nuit, ce sont les yachts qui l'eclairent (plage-3d.ts)
      heure: true,
      plage: true
    },
    // LE PALAIS ROYAL : `palais` est lu par la course 3D (palais-3d.ts) — galerie de
    // glaces, marbre, lustres, invites a table. Un interieur : pas d'heure, pas de ciel.
    palais: {
      skyTop: [58, 40, 30], skyBot: [150, 112, 70], stars: 0,
      grass: [236, 226, 206], grassEdge: [214, 198, 170],
      // LE BLEU DE GLACE DU PREMIER JET, de retour (« reviens sur la couleur de piste d'avant mais
      // ameliore la qualite et les details », 24/10) : le bleu de Sevres du 23/10 (« manque de force »)
      // est rendu ; la force vient desormais de la taille du cristal (palais-3d.ts, cristalTaille)
      trackA: [84, 158, 214], trackB: [126, 190, 232],
      lane: [236, 190, 86], kerb: [236, 190, 86],
      tread: [236, 226, 206], riser: [138, 15, 30], roof: [120, 84, 40],
      barrier: [214, 172, 72],
      panels: [[138, 15, 30], [214, 172, 72], [30, 40, 90], [236, 226, 206]],
      crowdLo: [40, 30, 30], crowdHi: [250, 240, 226],
      accent: [214, 172, 72], dust: [236, 226, 206],
      palais: true
    },
    danube: {
      // un stade de nuit : l'heure bleue hors de la nuit (heure-du-jour.js)
      heure: 'nuit',
      // LE CIEL EST PLUS CLAIR QUE LE TOIT, et c'est ce qui donne au stade sa
      // silhouette. Peints tous les deux dans le meme violet sombre, la
      // toiture disparaissait purement et simplement : il ne restait qu'une
      // bande noire sans bord, et les projecteurs n'avaient plus rien a
      // surplomber.
      skyTop: [30, 20, 52], skyBot: [84, 56, 112], stars: 0,
      // L'AIRE INTERIEURE EST NOIRE, et le pourtour aussi. `grass` ne parle
      // plus d'herbe ici : c'est la couleur du sol autour de la piste, et
      // dans ce stade ce sol est une surface sombre, pas une pelouse.
      grass: [22, 21, 26], grassEdge: [33, 32, 39],
      trackA: [232, 104, 38], trackB: [206, 86, 28],
      lane: [255, 255, 255], kerb: [244, 244, 250],
      // Gradins violet-noir : la foule est dedans, pas devant. Des sieges
      // clairs, dans une scene de nuit, auraient ramene le regard en haut de
      // l'image alors que tout se passe sur la piste.
      tread: [52, 44, 68], riser: [30, 26, 44], roof: [20, 17, 32],
      barrier: [74, 62, 98],
      panels: [[236, 46, 150], [56, 214, 236], [128, 78, 222], [240, 122, 40]],
      crowdLo: [26, 22, 36], crowdHi: [196, 182, 214],
      accent: [236, 46, 150], dust: [130, 108, 150],
      // La rangee de lampes au-dessus des tribunes. Elle remplace les fanions
      // a damier, qui n'ont rien a faire dans une enceinte de nuit : un
      // fanion ne se voit que le jour, une lampe ne se voit que la nuit.
      projecteurs: true,
      // Et pour la meme raison, les panneaux du sponsor y sont allumes comme
      // de vrais ecrans LED (voir panneauPub).
      pubsLed: true
    },
    // LE VILLAGE DE L'ETOILE — l'evenement de Noel 2026 (noel-3d.ts, docs/NOEL_HISTOIRE.md).
    //
    // Une nuit d'hiver, et UNE idee : la neige. Le sol autour de la piste est blanc
    // bleute, le ciel est un bleu nuit froid et etoile ; la seule chaleur de l'image est
    // celle des lumieres — les guirlandes, les vitrines des chalets, l'etoile du sapin
    // quand elle s'allume. La piste reste rouge brique : c'est elle qu'on regarde.
    noel: {
      heure: 'nuit',
      // (« plus lumineux », l'auteur, 15/11) : le crepuscule d'hiver plutot que la nuit noire
      skyTop: [22, 46, 112], skyBot: [128, 158, 214], stars: 1,
      grass: [200, 214, 238], grassEdge: [186, 202, 230],
      trackA: [176, 52, 44], trackB: [154, 42, 36],
      lane: [250, 250, 255], kerb: [244, 248, 255],
      tread: [58, 66, 92], riser: [34, 40, 62], roof: [228, 236, 248],
      barrier: [196, 36, 44],
      panels: [[196, 36, 44], [22, 92, 58], [222, 176, 72]],
      crowdLo: [30, 34, 52], crowdHi: [236, 226, 214],
      accent: [222, 176, 72], dust: [230, 238, 250],
      projecteurs: true, pubsLed: true,
      noel: true
    },
    // LE CIMETIERE MUNICIPAL — la nuit du molosse, edition limitee.
    //
    // Un stade d'Halloween peut virer a la decoration de supermarche en trois
    // couleurs : citrouille, violet, vert fluo, et l'on ne voit plus la piste.
    // Celui-ci s'en tient a UNE idee — on court de nuit dans un cimetiere,
    // poursuivi — et range chaque teinte selon ce qu'elle doit faire voir.
    //
    // LA PISTE EST ORANGE PARCE QUE C'EST ELLE QU'ON REGARDE. C'est la seule
    // grande surface saturee de l'image ; tout le reste est sombre. Un stade
    // d'Halloween ou le ciel serait orange et la piste grise aurait mis la
    // couleur la ou personne ne la cherche, et le joueur n'a pas le temps de
    // lever les yeux : il a un chien derriere lui.
    //
    // LES GRADINS SONT DE LA PIERRE, PAS DU BETON. Gris-violet, froids, sous
    // un toit presque noir. La foule est dedans et non devant : des silhouettes
    // pales sur du sombre — ce qui, dans un cimetiere, se lit tout seul.
    //
    // Le vert ne prend que le liseret. Pose en grand il tirait le stade vers
    // le neon, et c'est exactement le supermarche qu'on evite ; sur une
    // bordure de dix centimetres il ne fait plus qu'une chose, mais il la fait
    // bien : dire que ce qui est peint la n'est pas normal.
    halloween: {
      // un stade de nuit : l'heure bleue hors de la nuit (heure-du-jour.js)
      heure: 'nuit',
      // Un ciel de pleine lune : noir-violet en haut, un peu moins bas, et
      // beaucoup d'etoiles. La lune elle-meme est dessinee par le molosse
      // (halloween-molosse.js) et non par le theme : elle doit passer DEVANT
      // le degrade et derriere les gradins.
      skyTop: [14, 8, 26], skyBot: [46, 24, 58], stars: 340,
      // LA RUELLE (09/10, « un decor dans une ruelle avec la piste qui se
      // fond dans la ruelle »). Le sol n'est plus de l'herbe mais des pavés
      // mouilles (`paves`, voir tuileDePaves) : la rue est d'un gris bleute
      // sombre, et la piste, faite des memes pierres, n'en garde qu'une teinte
      // rouille — de la peinture usee sur les pavés. Les lignes sont a moitie
      // effacees (`ligneUsee`), le liseret vert est devenu une bordure de
      // pierre. Les maisons et les reverberes viennent de Tripo
      // (decors-stades.js, PLAN.halloween).
      grass: [46, 48, 58], grassEdge: [30, 32, 40],
      trackA: [150, 78, 40], trackB: [132, 66, 32],
      paves: true, sansGrain: true, herbe: false, sansPanneaux: true,
      // les maisons et les reverberes Tripo, rendus en plein jour, passent a
      // la nuit (decors-stades.js, `eteinte`) ; les reverberes s'allument
      assombrir: [92, 96, 128],
      // caniveaux, flaques, feuilles et guirlandes (ruelle-nuit.js)
      ruelle: true,
      // Les lignes sont couleur d'os, pas blanches, et usees.
      lane: [242, 232, 208], kerb: [96, 92, 96], ligneUsee: 0.42,
      tread: [64, 58, 78], riser: [40, 36, 52], roof: [18, 16, 26],
      barrier: [96, 88, 116],
      panels: [[236, 124, 32], [138, 74, 200], [124, 208, 78], [242, 232, 208]],
      crowdLo: [24, 20, 34], crowdHi: [206, 196, 218],
      accent: [236, 124, 32], dust: [148, 136, 164],
      // Ce que le stade emprunte au decor de la nuit etoilee : des cypres
      // derriere les tribunes — l'arbre des cimetieres, et le seul du jeu qui
      // monte droit et noir — et un village endormi a l'horizon, fenetres
      // allumees. Il ne prend ni les tourbillons ni le coup de pinceau : la
      // piste doit rester nette sous les pieds de quelqu'un qui fuit.
      // (plus de cypres : une ruelle n'en a pas — voir `paves`)
      // LES DEUX TEINTES DU CYPRES SONT OBLIGATOIRES DES QU'ON DEMANDE CET
      // ARBRE. Le dessin les lit sans garde (cypresTile), et un theme qui
      // reclame des cypres sans les fournir fait tomber toute l'image du
      // stade sur un « cannot read properties of undefined ». C'est arrive
      // ici meme, a la premiere course lancee au cimetiere.
      //
      // Elles ne sont pas celles de la nuit etoilee : un cypres de cimetiere
      // est plus noir et moins vert que celui de Van Gogh — il doit se lire
      // comme une silhouette contre le ciel, pas comme un arbre.
      cypresSombre: [12, 18, 16], cypresClair: [34, 52, 38],
      // LE SEUL STADE DU JEU QUI DEMANDE UN MORCEAU ENREGISTRE. Les autres
      // musiques sortent de `buildRace`, quelques oscillateurs et pas un
      // octet de donnees ; celle-ci est ecrite note a note et rendue en
      // audio (voir game/halloween-musique.ts et tools/musique/). La
      // synthese du jeu sait faire une pulsation, pas un orgue d'eglise.
      //
      // `raceTrack` ne retient ce nom que si le buffer est la. Tant que le
      // fichier n'est pas charge — ou s'il ne l'est jamais — la course part
      // sur la musique ordinaire, et personne ne court en silence.
      musique: 'halloween',
      // PAS DE GRADINS (demande de l'auteur, 09/10) : un cimetiere n'a pas de
      // tribune. La barriere reste au bord de la piste ; derriere, l'herbe,
      // les cypres et le village. Voir tribuneDe.
      sansGradins: true,
      village: true, villageSombre: [16, 10, 28],
      lointain: [30, 18, 44],
      // Les lampes au-dessus des tribunes, comme au Danube : une enceinte de
      // nuit s'eclaire, sans quoi on ne comprend pas pourquoi on y voit.
      projecteurs: true
    },
    // LE CHAMP-DE-MARS — la course hors stade du premier championnat de France.
    //
    // IL N'Y A PAS DE STADE, ET C'EST LE SUJET. La piste est posee au milieu
    // des parterres, entre les rideaux de tilleuls tailles au carre, et la
    // tour se dresse au bout. Une seule tribune provisoire, d'un gradin, borde
    // la piste : assez pour porter le public et ses drapeaux, trop basse pour
    // cacher le parc. L'horizon est pose pres, comme a la Riviera, pour que le
    // ciel — et donc la tour — tienne dans le cadre pendant toute la course.
    //
    // LA PISTE EST LE DRAPEAU. Elle passe du bleu au blanc puis au rouge le
    // long de la course (voir decor-champ-de-mars.js) : `trackA` n'est que la
    // teinte de secours, celle qu'utilisent les ecrans qui dessinent une piste
    // sans passer par drawWorld.
    //
    // Tout le reste vient des photographies du lieu : l'herbe tondue en
    // passes, le sable clair des allees, le bronze-gris de la tour, la pierre
    // creme et le zinc bleu des facades du septieme.
    champdemars: {
      skyTop: [38, 104, 206], skyBot: [158, 204, 240], stars: 0,
      grass: [86, 160, 52], grassEdge: [64, 134, 40],
      trackA: [236, 238, 246], trackB: [222, 226, 236],
      lane: [22, 40, 96], kerb: [255, 255, 255],
      tread: [240, 240, 236], riser: [26, 60, 150], roof: [30, 44, 90],
      barrier: [250, 250, 248],
      // Un panneau court QUARANTE-HUIT metres en ligne droite : en trois
      // couleurs, la barriere devenait trois grands aplats sans rapport avec
      // le drapeau. Elle reste marine, et la couleur est aux drapeaux.
      panels: [[22, 40, 96]],
      crowdLo: [40, 44, 66], crowdHi: [250, 244, 236],
      accent: [222, 34, 48], dust: [226, 214, 186],
      horizon: 3, lointain: [226, 212, 176], lointainFond: [214, 198, 160],
      toiture: false, gradins: 1, tonte: true, clouds: true,
      // QUINZE DEGRES, et pas davantage. A 26,6° la tour ne montrait que sa
      // pointe ; a 12° elle etait grande, mais la piste s'ecrasait et les
      // coureurs se chevauchaient d'un couloir a l'autre. A quinze, le ciel
      // prend le haut du cadre et on lit encore la course.
      angle: 15,
      champDeMars: true, arbres: 'if',
      tour: [128, 100, 78], pierre: [232, 216, 186], zinc: [110, 126, 150],
      rideau: [62, 130, 46], ifFeuille: [34, 94, 42],
      heure: true
    },
    // LE STADE JEAN-DELBERT, A MONTREUIL — le defi Aurel Manga.
    //
    // Un vrai stade, celui du meeting international de Montreuil, releve sur
    // deux photos du lieu (la tribune depuis la pelouse, et l'affiche du
    // meeting Premium de juin) :
    //
    //   - LA PISTE EST ROUGE BRIQUE, tirant sur l'orange au soleil, lignes
    //     blanches, bordee d'une pelouse de football bien verte ;
    //   - LA TRIBUNE EST DU BETON NU : des gradins-bancs gris tres clairs,
    //     sans sieges de couleur, sous un grand toit sombre, presque noir, qui
    //     avance tres loin au-dessus des rangs — c'est lui qu'on reconnait
    //     d'abord. D'ou des marches claires, des contremarches a peine plus
    //     sombres, et un toit anthracite ;
    //   - au pied de la tribune, une barriere blanche et des panneaux blancs
    //     et bleus (la Region), quelques jaunes ;
    //   - derriere, des arbres et un ciel d'ete clair.
    //
    // Ce qui n'est pas encore la : la cabine blanche du chronometrage sur ses
    // pilotis, au bout de la tribune, et les mats d'eclairage. Ce seront des
    // pieces Blender (tools/blender/decors/), comme la tour du Champ-de-Mars.
    montreuil: {
      skyTop: [86, 136, 206], skyBot: [206, 222, 236], stars: 0,
      grass: [58, 142, 46], grassEdge: [44, 118, 36],
      trackA: [196, 74, 52], trackB: [178, 62, 44],
      lane: [250, 250, 248], kerb: [248, 248, 246],
      tread: [214, 212, 206], riser: [168, 166, 160], roof: [44, 46, 52],
      barrier: [244, 244, 242],
      panels: [[246, 246, 244], [30, 70, 150], [246, 246, 244], [238, 196, 40]],
      crowdLo: [44, 42, 54], crowdHi: [250, 244, 234],
      accent: [30, 70, 150], dust: [226, 190, 164],
      gradins: 3, tonte: true, heure: true,
      // La musique du teaser des haies, en boucle (game/musique-defi-aurel.ts,
      // tools/musique/defi-aurel.py). Comme pour le cimetiere, `raceTrack` ne
      // la retient que si le fichier est charge ; sinon, musique ordinaire.
      musique: 'defi_aurel'
    },
  };
  // LE STADE BERNARD AMSALEM, EDITION CHAMPIONNAT DE FRANCE (27/10 : « ce sera le prochain stade pour les championnats de
  // France, fais-moi quelque chose de sensationnel » ; « tout cela, retirable en edition classique, et tout en edition
  // championnat de France »). Le meme lieu (`amsalem`), habille (`championnat` : panneaux LED, ecran geant, arche
  // d'arrivee, mats allumes — amsalem-3d.ts, course-3d.ts) et fige a la finale du soir : un coucher de soleil, sans
  // `heure` (heure-du-jour.js rend tel quel un theme sans heure). Aucune marque ni federation : les couleurs du jeu.
  THEMES.amsalemFrance = Object.assign({}, THEMES.amsalem, {
    skyTop: [58, 84, 168], skyBot: [246, 168, 116],
    moment: 'soir', heure: false, championnat: true,
    accent: [247, 138, 60],
  });

  // DU PEPS. Les palettes avaient ete reglees une a une, et toutes tiraient
  // vers le gris : une piste brique, une pelouse olive, des panneaux ternes —
  // et par-dessus, la brume et le vignettage retiraient encore de l'eclat.
  // Plutot que de reprendre soixante couleurs a la main, chacune gagne vingt-
  // deux pour cent de saturation, a luminosite egale : les blancs et les gris
  // n'en prennent pas, les couleurs franches deviennent franches. Fait une
  // fois, au chargement, sur les tableaux eux-memes — les caches de teintes
  // les retrouvent tels quels.
  (function aviver(gain) {
    const vive = (c) => {
      const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      if (mx - mn < 1e-3) return;
      const d = mx - mn;
      let s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6; s = Math.min(1, s * gain);
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      const f = (t) => {
        t = (t + 1) % 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      c[0] = Math.round(f(h + 1 / 3) * 255);
      c[1] = Math.round(f(h) * 255);
      c[2] = Math.round(f(h - 1 / 3) * 255);
    };
    const estCouleur = (v) => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number');
    for (const th of Object.values(THEMES)) {
      for (const v of Object.values(th)) {
        if (estCouleur(v)) vive(v);
        else if (Array.isArray(v)) for (const w of v) if (estCouleur(w)) vive(w);
      }
    }
  })(1.22);

  // Le stade en plus n'entre dans la liste que sur le canal de test.
  //
  // Pourquoi ici, et pas dans le moteur ou vivent les donnees de jeu : le
  // moteur est charge tel quel par les harnais de `tools/` — parfois en module
  // Node, parfois evalue dans un `new Function` — et `import.meta` n'existe
  // dans ni l'un ni l'autre. La ligne ci-dessous, ecrite la-bas, casserait
  // trois outils d'un coup. Elle vit donc dans la couche navigateur, la seule
  // qui passe toujours par Vite.
  //
  // CE QUE CE DRAPEAU FAIT, ET CE QU'IL NE FAIT PAS. Ecrite exactement ainsi,
  // la condition se replie en `false` a la compilation publique, et le stade
  // n'entre jamais dans LEVELS : aucun ecran ne le propose, aucune course ne
  // s'y court. Mais sa description, elle, VOYAGE : `STADES_HORS_SERIE` est
  // pose sur un objet global par le moteur, et un bundler ne peut pas suivre
  // ce qui est publie sur un global. Ce n'est pas le cas de canal.ts, ou le
  // drapeau retire vraiment le code du bundle. Ici il rend le stade
  // inatteignable, pas absent — sept noms et huit chronos font le voyage. Le
  // jour ou il faudra qu'il ne parte plus du tout, c'est la definition
  // elle-meme qu'il faudra sortir du moteur, pas cette condition.
  //
  // La troisieme etape, elle, CHANGE DE DECOR SANS CHANGER DE RANG.
  //
  // « Niveau national » dit ou l'on en est sur l'echelle du championnat, pas ou
  // la reunion se tient : le nom reste donc celui-la. Poser un nom de lieu au
  // milieu de scolaire / regional / mondial / olympique casserait la seule
  // chose que cette liste raconte, la montee — et l'ecran d'etape annonce
  // « ETAPE 3 » a partir de cette place, pas a partir du nom.
  //
  // Rien d'autre ne bouge : meme plateau, memes adversaires, meme foule. Seul
  // le theme change, donc seules les couleurs et le bord de mer.
  //
  // Et LES ZEZE ONT DEUX STADES.
  //
  // La finale intergalactique se court tantot dans le stade cosmos, tantot
  // sous la nuit etoilee de Van Gogh — et LEQUEL DES DEUX N'EST PAS UN HASARD :
  // il depend du chrono qu'on vient de poser a l'etape precedente (voir
  // buildLevel et enDessousDuNiveau). Qui arrive a leur vitesse est recu dans
  // le stade cosmos, celui de la vraie finale ; qui arrive plus lent que le
  // plus lent d'entre eux est recu ailleurs, sous les etoiles.
  //
  // Un tirage au sort aurait dit « les ZEZE ont deux stades ». Celui-ci dit
  // quelque chose de plus : il donne au decor le role d'un verdict, rendu
  // avant meme le coup de pistolet, et que le joueur peut lire sans qu'on le
  // lui ecrive.
  const ETAPE_BORD_DE_MER = 2, ETAPE_ZEZE = 5;
  // Un stade `ouvert` part avec la version publique ; les autres n'existent
  // que sur le canal de test. La condition garde la forme litterale exacte
  // decrite plus haut, sans quoi elle cesserait de se replier a la
  // compilation et le code des stades fermes repartirait dans le build.
  //
  // L'ORDRE DE `STADES_HORS_SERIE` EST UN CONTRAT, ET IL SE LIT ICI.
  //
  // Les stades ouverts viennent EN PREMIER dans cette liste, et ce n'est pas
  // une question de gout : l'index d'un stade voyage avec les courses —
  // l'historique le garde, le classement l'affiche, LEVEL_NAMES s'en sert
  // pour le nommer. Si le canal de test poussait deux stades fermes avant le
  // stade ouvert, l'index 6 designerait la Riviera ici et le Danube la-bas,
  // et le classement public se mettrait a annoncer un stade que personne
  // n'a couru. Ouverts d'abord, fermes ensuite : l'index veut alors dire la
  // meme chose sur les deux canaux.
  //
  // ET LES STADES-EVENEMENTS ENTRENT A L'HEURE DU LANCEMENT (02/10) : ceux qui
  // portent `auLancement` — les deux defis des vedettes, a la suite —, des
  // que l'heure de l'appareil a passe celle de vite.config.ts. Ils gardent
  // ainsi l'index qu'ils ont sur le canal de test.
  // (hors de Vite — un harnais de tools/ qui charge ce fichier —, la valeur
  // n'existe pas : les evenements restent fermes)
  // ET ILS EN RESSORTENT UNE SEMAINE APRES (03/10, `__DUREE_EVENEMENT_MS__`,
  // vite.config.ts) : derniers de la liste, leur depart ne deplace l'index
  // d'aucun autre stade.
  const LANCES = typeof __LANCEMENT_DEFI_MEBA__ === 'number'
    && typeof __DUREE_EVENEMENT_MS__ === 'number'
    && Date.now() >= __LANCEMENT_DEFI_MEBA__
    && Date.now() < __LANCEMENT_DEFI_MEBA__ + __DUREE_EVENEMENT_MS__;
  for (const stade of K.STADES_HORS_SERIE) {
    if (stade.ouvert || import.meta.env.VITE_CANAL === 'test'
        || (stade.auLancement && LANCES) || stade.brancheTest) {
      LEVELS.push(stade);
      // un stade qui n'est pas a sa place du canal de test y porte son nom (voir `noms`)
      const N0 = globalThis.SprinterI18N;
      if (stade.noms && N0 && N0.LEVEL_NAMES) N0.LEVEL_NAMES[LEVELS.length - 1] = stade.noms;
    }
  }
  if (import.meta.env.VITE_CANAL === 'test') {
    LEVELS[ETAPE_BORD_DE_MER].theme = 'riviera';
    LEVELS[ETAPE_ZEZE].stades = { aNiveau: 'cosmos', enDessous: 'nuit' };
  }

  /**
   * Combien d'ETAPES compte le championnat — six, et six seulement.
   *
   * A ne pas confondre avec `LEVELS.length`, qui compte aussi les stades hors
   * serie. La confusion n'etait pas theorique : la fin du championnat se
   * testait sur `LEVELS.length`, si bien que sur le canal de test — le seul
   * ou des stades hors serie entraient dans la liste — la finale ZEZE ne
   * terminait plus rien. Le jeu enchainait sur la Riviera, puis sur les Trois
   * Soleils, et l'ecran de sacre n'arrivait jamais.
   *
   * On compte donc les barreaux de l'echelle, pas les lieux.
   */
  const NB_ETAPES = LEVELS.filter(l => !l.horsSerie).length;

  // Public dans les gradins : des personnages a facettes cuits dans une
  // tuile (voir getCrowdPattern), et non plus des sprites plats. Le
  // remplissage croit avec l'importance de l'etape — une competition
  // scolaire n'attire pas la meme foule qu'une finale intergalactique.
  const CROWD_BASE = (typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.BASE_URL : '/').replace(/\/$/, '');
  // LES SIX ETAPES DU CHAMPIONNAT, ET ELLES SEULES.
  //
  // Les stades hors serie portaient autrefois leur remplissage a la suite de
  // ce tableau, par position. Ca tenait tant qu'ils entraient tous, dans le
  // meme ordre, sur le meme canal — c'est-a-dire tant qu'il n'y en avait
  // qu'une sorte. Des qu'un stade s'ouvre a la version publique pendant que
  // les autres restent sur le canal de test, les positions ne coincident
  // plus et un stade herite de la foule d'un autre.
  //
  // Chaque stade hors serie porte donc SON remplissage (`foule`), et ce
  // tableau ne parle plus que de l'echelle du championnat.
  const CROWD_DENSITY = [0.25, 0.40, 0.60, 0.80, 0.95, 1.00];
  /**
   * Combien de monde il y a dans les gradins, de 0 a 1.
   *
   * Un stade hors serie porte sa propre affluence (`foule`), les six etapes du
   * championnat suivent l'echelle ci-dessus. Trois endroits le lisaient
   * chacun de leur cote — la tuile de public, la cadence des flashs, la rafale
   * de l'arrivee — et un quatrieme aurait fini par se tromper.
   */
  // LA TRIBUNE GRANDIT AVEC LA COMPETITION.
  //
  // Le stade des quatre premieres etapes est le meme, et il avait la meme
  // tribune de quatre rangs couverte d'un toit du scolaire au championnat du
  // monde. Or une rencontre scolaire se court devant deux rangs de bancs a
  // ciel ouvert, et un mondial devant une enceinte. La foule grossissait deja
  // d'une etape a l'autre ; la tribune qui la porte grossit maintenant avec
  // elle, et c'est le premier signe de la montee qu'on lit a l'ecran.
  //
  // Seul le stade de ces quatre etapes est concerne : les stades a theme ont
  // chacun leur tribune, reglee pour leur ciel (voir `gradins`).
  const TRIBUNE_ETAPE = [
    { gradins: 2, toiture: false },   // scolaire : deux rangs de bancs
    { gradins: 3, toiture: false },   // regional
    { gradins: 4, toiture: true },    // national
    { gradins: 5, toiture: true },    // championnat du monde
  ];
  function tribuneDe(th) {
    // Un stade sans tribune (le cimetiere d'Halloween) : la barriere reste,
    // ni gradins, ni public, ni toit.
    if (th.sansGradins) return { gradins: 0, toiture: false };
    // `base` : le meme stade, a une autre heure (heure-du-jour.js)
    const etape = (th.base || th) === THEMES.day ? TRIBUNE_ETAPE[G.levelIdx] : null;
    return {
      gradins: etape ? etape.gradins : (th.gradins || 4),
      toiture: etape ? etape.toiture : th.toiture !== false,
    };
  }

  function fouleDe(idx) {
    const lvl = LEVELS[idx];
    if (lvl && lvl.foule != null) return lvl.foule;
    return CROWD_DENSITY[idx] ?? 1;
  }
  // LE SPONSOR DES PANNEAUX PUBLICITAIRES : le logo BENBEZI en relief,
  // modelise et rendu dans Blender depuis le SVG de la marque (dossier
  // BENBEZI/logo-3d, construire_logo_3d.py), en argent sur fond transparent.
  // Deux affiches : le logo seul, et le logo dans son cadre arrondi. Une
  // seule par course, tiree au sort (voir pubDeLaCourse) ; elle occupe un
  // panneau sur deux (voir panneauPub). Tant qu'elle n'est pas chargee, les
  // panneaux gardent leurs couleurs et le stade reste celui d'avant.
  //   h   : hauteur de l'image sur le panneau, en metres (il en fait 1,03)
  //   pas : ecart vise entre deux logos, en metres
  // Chaque affiche a son halo (« -halo ») : la lueur d'un ecran LED, pour les
  // stades de nuit (voir `pubsLed` dans THEMES, et exporter_pour_le_jeu.py).
  const PUBS = [
    { nom: 'benbezi-logo-3d', h: 0.567, pas: 7.2 },
    { nom: 'benbezi-logo-3d-cadre', h: 0.82, pas: 5.0 },
  ].map(p => {
    const charge = f => {
      const img = new Image();
      img.decoding = 'async';
      img.src = CROWD_BASE + '/pubs/' + f + '.webp';
      return img;
    };
    return { img: charge(p.nom), halo: charge(p.nom + '-halo'), h: p.h, pas: p.pas };
  });

  const GOLD = 'rgb(248,205,74)', CREAM = 'rgb(238,240,248)';
  const MUTED = 'rgb(140,146,182)', CYAN = 'rgb(104,216,236)';
  const GREEN = 'rgb(108,226,138)', RED = 'rgb(250,106,106)';
  const MAGENTA = 'rgb(232,121,216)';
  const rgb = (c, f) => 'rgb(' + Math.min(255, c[0] * (f || 1) | 0) + ',' +
    Math.min(255, c[1] * (f || 1) | 0) + ',' + Math.min(255, c[2] * (f || 1) | 0) + ')';
  // Meme chose que rgb(), mais avec une part AJOUTEE apres la multiplication.
  // C'est ce qu'il faut pour un liseret : multiplier du bleu marine par 1,3 le
  // laisse bleu marine, lui ajouter trente donne le bord eclaire qu'on cherche.
  const rgbEclaire = (c, f, add) => 'rgb(' +
    Math.min(255, c[0] * f + add | 0) + ',' +
    Math.min(255, c[1] * f + add | 0) + ',' +
    Math.min(255, c[2] * f + add | 0) + ')';
  const rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' +
    (c[2] | 0) + ',' + a + ')';
  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t),
                            lerp(a[2], b[2], t)];

  // -------------------------------------------------------------------
  // TEXTES : ils vivent tous dans sprinter-i18n.js, en francais et en
  // anglais. On ne garde ici que les raccourcis.
  // -------------------------------------------------------------------
  const N = globalThis.SprinterI18N;
  const t = (k, v) => N.t(k, v);
  const CUT_INTRO = N.CUT_INTRO, CUT_DEFEAT = N.CUT_DEFEAT;
  const CUT_CHAMPION = N.CUT_CHAMPION, CUT_TAUNT = N.CUT_TAUNT;
  const CUT_ENDING = N.CUT_ENDING;
  // chaque variante est un couple [francais, anglais]
  const pickLang = a => a[Math.floor(Math.random() * a.length)][N.index()];

  // -------------------------------------------------------------------
  // LA VOIX DU STARTER
  // -------------------------------------------------------------------
  /**
   * « A VOS MARQUES »… « PRET »… ET LE COUP DE PISTOLET.
   *
   * Tout ce qui suit ne sert que le canal de test : le jeu publie donne le
   * meme depart au decompte, mais sans une parole (voir « deux departs, un
   * par canal »).
   * Les tampons ne s'y fabriquent donc pas — le code, lui, reste, parce qu'il
   * n'attend qu'un drapeau pour resservir.
   *
   * Ces trois sons sont synthetises, comme tout le reste du jeu — la musique,
   * les tambours, les bruitages. Ce n'est pas une coquetterie, c'est ce qui
   * leur permet d'exister partout :
   *
   * - un enregistrement, il aurait fallu le faire dans deux langues, le
   *   livrer avec le jeu et l'attendre au chargement, pour trois secondes de
   *   son. Le jeu tient aujourd'hui sans un seul fichier audio.
   * - `speechSynthesis` parle vraiment, mais il ne passe pas par le graphe
   *   audio du jeu : il ne serait ni dans le replay ni coupe par le bouton
   *   son, il prendrait la voix systeme de l'appareil — et il arrive quand il
   *   veut. Un depart se joue au centieme ; on ne le confie pas a un moteur
   *   qui peut repondre trois cents millisecondes plus tard.
   *
   * LE PRINCIPE, LUI, EST CELUI DE LA PAROLE. Une voyelle n'est rien d'autre
   * que trois bosses dans le spectre — ses formants. On excite trois
   * resonateurs avec une source (des impulsions glottales pour ce qui est
   * voise, du bruit pour les consonnes), on fait GLISSER leurs frequences
   * d'un phoneme au suivant, et l'oreille entend des mots. C'est la glissade
   * qui fait la voix : trois bourdons poses cote a cote ne s'entendent que
   * comme trois bourdons.
   *
   * Les valeurs sont celles d'une voix d'homme grave, passee au haut-parleur
   * du stade — c'est ce qu'on attend d'un starter, et cela tombe bien : ce
   * timbre-la pardonne beaucoup a une synthese.
   */
  const FORMANTS = {
    //          F1    F2    F3   source
    a:        [ 730, 1150, 2450, 'v'],   // « a », « marques »
    ah:       [ 700, 1220, 2500, 'v'],   // « marks », anglais
    o:        [ 400,  760, 2400, 'v'],   // « vos »
    aw:       [ 570,  900, 2450, 'v'],   // « on », anglais
    eh:       [ 550, 1770, 2490, 'v'],   // « pret », « set »
    j:        [ 300, 2200, 3000, 'v'],   // le yod de « your »
    m:        [ 250, 1100, 2200, 'n'],
    n:        [ 250, 1700, 2600, 'n'],
    v:        [ 350, 1300, 2200, 'z'],   // fricative voisee
    r:        [ 420, 1250, 1900, 'z'],   // le R francais, gratte dans la gorge
    rr:       [ 320, 1000, 1500, 'v'],   // le r anglais : F3 tres bas
    s:        [1300, 4800, 7000, 'f'],   // sifflante : tout est dans l'aigu
    k:        [ 450, 1800, 2400, 'x'],   // occlusive : silence, puis explosion
    p:        [ 400,  900, 2100, 'x'],
    t:        [ 400, 1900, 2700, 'x'],
    _:        [ 400, 1400, 2400, '.'],   // le silence, et le repos des formants
  };

  /**
   * Les deux commandes, dans les deux langues.
   *
   * Les durees ne sont pas decoratives : ce sont elles qui donnent le debit
   * d'un starter — pose sur les voyelles, net sur les consonnes. « A vos
   * marques » s'etire, « pret » se tient.
   */
  const COMMANDES = {
    marques_fr: [['a', 0.26], ['v', 0.07], ['o', 0.23], ['m', 0.09],
                 ['a', 0.18], ['r', 0.09], ['k', 0.08]],
    pret_fr:    [['p', 0.07], ['r', 0.07], ['eh', 0.40]],
    marques_en: [['aw', 0.21], ['n', 0.07], ['j', 0.05], ['o', 0.12],
                 ['rr', 0.09], ['m', 0.08], ['ah', 0.23], ['rr', 0.08],
                 ['k', 0.06], ['s', 0.14]],
    pret_en:    [['s', 0.14], ['eh', 0.28], ['t', 0.07]],
  };

  // -------------------------------------------------------------------
  // SON
  // -------------------------------------------------------------------
  // Les morceaux de Hurdlers : l'accueil, puis les quatre paliers de course,
  // qui montent comme ceux de Sprinter — tempo, densite, bourdon — mais sur
  // leurs propres accords. Voir buildHaies.
  const SUS2 = [0, 2, 7], SUS4 = [0, 5, 7], ADD9 = [0, 4, 7, 14],
        MIN9 = [0, 3, 7, 14], MAJ7 = [0, 4, 7, 11];
  const MUSIQUES_HAIES = {
    h_menu: {
      bpm: 96, cle: 5, prog: [[0, ADD9], [-5, SUS2], [-3, MIN9], [-7, SUS4]],
      kick: [0, 2], snare: [], hats: 4,
      bassPat: [0, null, null, null, 7, null, null, null], bassAmp: 0.22,
      padAmp: 0.10, arp: 8, motif: [0, 1, 2, 3, 2, 1, 2, 3], arpOct: 4,
      arpAmp: 0.07, swing: 0.18, envol: 0.05, drone: 0,
    },
    h_race0: {                              // etapes 1 a 3
      bpm: 118, cle: 5, prog: [[0, ADD9], [-2, SUS2], [3, MAJ7], [-5, SUS4]],
      kick: [0, 1, 2], snare: [1, 2.5], hats: 8,
      bassPat: [0, 12, 0, 7, 0, 12, 5, 7], bassAmp: 0.30,
      padAmp: 0.08, arp: 8, motif: [0, 1, 2, 1, 0, 1, 2, 3], arpOct: 5,
      arpAmp: 0.09, swing: 0.22, envol: 0.10, drone: 0,
    },
    h_race1: {                              // championnat du monde
      bpm: 128, cle: 5, prog: [[0, MIN9], [-2, SUS2], [-4, ADD9], [-5, SUS4]],
      kick: [0, 1, 2], snare: [1, 2.5], hats: 8,
      bassPat: [0, 12, 0, 7, 0, 12, 3, 7], bassAmp: 0.34,
      padAmp: 0.085, arp: 8, motif: [0, 2, 1, 3, 0, 2, 1, 3], arpOct: 5,
      arpAmp: 0.10, swing: 0.16, envol: 0.12, drone: 0.06,
    },
    h_race2: {                              // jeux mondiaux
      bpm: 138, cle: 5, prog: [[0, MIN9], [1, ADD9], [-4, MAJ7], [-5, SUS4]],
      kick: [0, 0.5, 1, 2], snare: [1, 2.5, 2.75], hats: 16,
      bassPat: [0, 0, 12, 7, 0, 0, 12, 10], bassAmp: 0.38,
      padAmp: 0.09, arp: 12, motif: [0, 1, 2, 3, 2, 1], arpOct: 5,
      arpAmp: 0.11, swing: 0, envol: 0.14, drone: 0.10,
    },
    h_race3: {                              // inter galactique
      bpm: 148, cle: 5, prog: [[0, SUS4], [-1, SUS4], [-2, SUS2], [-3, ADD9]],
      kick: [0, 0.5, 1, 1.5, 2], snare: [1, 2.5, 2.75], hats: 16,
      bassPat: [0, 0, 6, 0, 12, 0, 6, 11], bassAmp: 0.42,
      padAmp: 0.095, arp: 16, motif: [0, 1, 2, 3, 3, 2, 1, 0], arpOct: 5,
      arpAmp: 0.12, swing: 0, envol: 0.16, drone: 0.14,
    },
  };

  // LES MORCEAUX DE JUMPER, sur le meme metier que ceux de Hurdlers mais avec
  // ce que les concours de saut ont en propre : le public qui frappe dans ses
  // mains, lentement, avant chaque essai. Plus lents que Sprinter — un sauteur
  // ne court que vingt metres, il attend beaucoup —, sur des septiemes un peu
  // funk, en mi. Ils montent d'une etape a l'autre comme les autres : tempo,
  // densite, bourdon, et des mains de plus en plus serrees.
  //
  // Pour tout le monde depuis le 2/12/2026, comme la longueur et le triple
  // (canal.ts) : avant, le tableau se repliait a vide hors du canal de test.
  const m7 = [0, 3, 7, 10], D7 = [0, 4, 7, 10], M7 = [0, 4, 7, 11], D9 = [0, 4, 10, 14];
  const MUSIQUES_SAUTS = {
    s_menu: {
      bpm: 92, cle: 7, prog: [[0, m7], [5, D7], [3, M7], [-2, D9]],
      kick: [0, 2.5], snare: [], claps: [1, 3], clapAmp: 0.9, hats: 8,
      bassPat: [0, null, 7, null, 10, null, 7, 12], bassAmp: 0.26,
      padAmp: 0.09, arp: 8, motif: [0, 2, 1, 3, 2, 1, 3, 2], arpOct: 5,
      arpAmp: 0.07, swing: 0.28, envol: 0.04, drone: 0,
    },
    s_race0: {                              // etapes 1 a 3
      bpm: 100, cle: 7, prog: [[0, m7], [5, D9], [3, M7], [-2, D7]],
      kick: [0, 1.5, 2.5], snare: [], claps: [0, 1, 2, 3], clapAmp: 1, hats: 8,
      bassPat: [0, 12, null, 7, 10, null, 7, 5], bassAmp: 0.32,
      padAmp: 0.08, arp: 8, motif: [0, 1, 2, 3, 1, 2, 3, 2], arpOct: 5,
      arpAmp: 0.08, swing: 0.30, envol: 0.08, drone: 0,
    },
    s_race1: {                              // championnat du monde
      bpm: 108, cle: 7, prog: [[0, m7], [-4, M7], [5, D9], [7, D7]],
      kick: [0, 1.5, 2.5, 3], snare: [], claps: [0, 1, 2, 3, 3.5], clapAmp: 1.05, hats: 8,
      bassPat: [0, 12, 10, 7, 0, 12, 7, 3], bassAmp: 0.36,
      padAmp: 0.085, arp: 8, motif: [0, 2, 3, 1, 0, 2, 3, 1], arpOct: 5,
      arpAmp: 0.09, swing: 0.24, envol: 0.10, drone: 0.05,
    },
    s_race2: {                              // jeux mondiaux
      bpm: 116, cle: 7, prog: [[0, m7], [1, M7], [-4, D9], [7, D7]],
      kick: [0, 1, 1.5, 2.5, 3], snare: [], claps: [0, 1, 1.5, 2, 3, 3.5], clapAmp: 1.1, hats: 16,
      bassPat: [0, 0, 12, 10, 0, 7, 12, 10], bassAmp: 0.40,
      padAmp: 0.09, arp: 12, motif: [0, 1, 2, 3, 2, 1], arpOct: 5,
      arpAmp: 0.10, swing: 0, envol: 0.12, drone: 0.09,
    },
    s_race3: {                              // inter galactique
      bpm: 124, cle: 7, prog: [[0, D9], [-1, D9], [-3, M7], [-5, D7]],
      kick: [0, 0.75, 1.5, 2.5, 3], snare: [], claps: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], clapAmp: 0.95, hats: 16,
      bassPat: [0, 0, 6, 0, 12, 0, 10, 11], bassAmp: 0.42,
      padAmp: 0.095, arp: 16, motif: [0, 1, 2, 3, 3, 2, 1, 0], arpOct: 6,
      arpAmp: 0.10, swing: 0, envol: 0.15, drone: 0.13,
    },
  };

  /** Mener une fabrique (un generateur) a son terme, d'une traite : rend sa valeur. */
  function jusquAuBout(gen) {
    let r = gen.next();
    while (!r.done) r = gen.next();
    return r.value;
  }

  const Audio_ = {
    ok: false, on: true, ctx: null, buf: {}, boucles: {}, src: null, cur: null, gain: null,
    // La SORTIE unique, et la prise branchee dessus.
    //
    // Tout passait auparavant directement sur `ctx.destination` : la musique
    // par son gain, les bruitages et les annonces par le leur. Trois fils vers
    // la meme prise murale, ce qui marche tant qu'on ne veut qu'entendre — et
    // qui ne donne aucun endroit ou POSER UN MICRO quand on veut aussi
    // enregistrer. Les trois passent maintenant par un seul noeud, et c'est de
    // celui-la que part le replay. Voir `prise`.
    sortie: null, capture: null,
    /**
     * LE SON SE FABRIQUE AVANT LA COURSE, PAS AU PREMIER APPUI.
     *
     * Toute la musique du jeu est calculee ici, echantillon par echantillon :
     * pres de deux secondes de calcul sur un telephone (1,95 s mesurees,
     * processeur bride quatre fois). C'etait le premier geste de la partie
     * qui la declenchait — et sur Android, le premier geste est le premier
     * appui de la premiere course : le depart gelait.
     *
     * Elle avance donc par petits pas (`avancer`), a l'ouverture et a
     * l'accueil (engine.ts), quelques millisecondes par image. Le contexte
     * audio nait pour cela sans geste : les navigateurs le laissent alors
     * suspendu, muet, et c'est le premier geste qui le reveille (`init`). Ce
     * qui reste a fabriquer continue par tranches entre les evenements.
     * Memes calculs, dans le meme ordre : les memes echantillons, au bit pres.
     */
    chantier: null,
    /** Le morceau propre a Hurdlers ou a Jumper en cours de fabrique : { cle, gen }. */
    morceau: null,
    preparer() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.sortie = this.ctx.createGain();
        this.sortie.connect(this.ctx.destination);
        this.gain = this.ctx.createGain();
        this.gain.gain.value = 0.34;
        this.gain.connect(this.sortie);
        this.chantier = this.fabrique();
        this.guetterLePremierGeste();
        return true;
      } catch (e) { this.ok = false; return false; }
    },
    /**
     * LE PREMIER GESTE, OU QU'IL SOIT, REVEILLE LE SON. Un contexte ne hors
     * d'un geste reste muet jusqu'au premier, et le reveiller coute : la
     * sortie audio du telephone s'ouvre. Sur Android, ce premier geste etait
     * le premier appui de la course — le depart payait. Le moindre toucher
     * dans les menus suffit aux navigateurs : c'est la qu'il se paie
     * desormais, comme le faisaient deja le direct et la page Regarder. Et
     * l'accueil a sa musique des ce premier toucher.
     */
    guetterLePremierGeste() {
      const evts = ['pointerup', 'touchend', 'click', 'keydown'];
      const reveil = () => {
        this.init();
        if (this.ctx && this.ctx.state !== 'suspended') {
          evts.forEach(t => window.removeEventListener(t, reveil, true));
        }
      };
      evts.forEach(t => window.addEventListener(t, reveil, true));
    },
    init() {
      if (!this.ctx && !this.preparer()) return;
      // ne hors d'un geste, il attendait celui-ci pour parler
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => { /* muet */ }); } catch (e) { /* muet */ }
      }
      // Un premier geste ne doit pas finir toute la synthese sur le fil
      // des commandes. Le contexte est reveille ici, dans le geste ; les
      // echantillons restants avancent par tranches, entre deux evenements.
      this.continuerFabrique();
    },
    repriseFabrique: null,
    continuerFabrique() {
      if (!this.chantier || this.repriseFabrique !== null) return;
      this.avancer(2);
      if (this.chantier) {
        this.repriseFabrique = setTimeout(() => {
          this.repriseFabrique = null;
          this.continuerFabrique();
        }, 0);
      }
    },
    /**
     * Avancer la fabrique de `ms` millisecondes au plus. Rend faux quand il
     * n'y a plus rien a faire. Apres les sons communs, les morceaux du jeu
     * courant — Hurdlers, Jumper — qu'on fabriquait sinon au decompte.
     */
    avancer(ms) {
      if (!this.ctx && !this.preparer()) return false;
      const fin = performance.now() + ms;
      if (this.chantier) {
        try {
          while (!this.chantier.next().done) if (performance.now() >= fin) return true;
          this.ok = true;
        } catch (e) { this.ok = false; }
        this.chantier = null;
        return true;
      }
      if (!this.ok) return false;
      if (!this.morceau) {
        const table = G.jeu === 'hurdlers' ? MUSIQUES_HAIES : G.jeu === 'jumper' ? MUSIQUES_SAUTS : null;
        const cle = table && Object.keys(table).find(c => !this.buf[c]);
        if (!cle) return false;
        this.morceau = { cle, gen: this.fabriquerHaies(table[cle]) };
      }
      try {
        let r;
        while (!(r = this.morceau.gen.next()).done) if (performance.now() >= fin) return true;
        this.buf[this.morceau.cle] = r.value;
      } catch (e) { /* il se refera a la demande, comme avant */ }
      this.morceau = null;
      return true;
    },
    /** Le morceau `cle`, s'il etait en fabrique : acheve d'une traite, ou null. */
    morceauFini(cle) {
      if (!this.morceau || this.morceau.cle !== cle) return null;
      const m = this.morceau;
      this.morceau = null;
      try { return jusquAuBout(m.gen); } catch (e) { return null; }
    },

    /**
     * LE SON DU JEU, SOUS FORME DE FLUX — pour le replay, et rien d'autre.
     *
     * On derive, on ne detourne pas : `sortie` reste branchee sur les
     * haut-parleurs, et la prise est un SECOND fil pose a cote. Le joueur
     * continue donc d'entendre exactement ce qu'il entendait, enregistrement
     * ou pas.
     *
     * Elle se cree une fois et ne se defait jamais : un noeud de capture qui
     * ne recoit personne ne coute rien, et le rebrancher a chaque course
     * ferait claquer le graphe au pire moment.
     *
     * Ce qui est coupe n'est pas enregistre — la prise est APRES le bouton
     * son. C'est voulu : le replay rend ce que la course a sonne, et non ce
     * qu'elle aurait sonne si on avait ecoute.
     */
    prise() {
      this.init();
      if (!this.ok || !this.ctx || typeof this.ctx.createMediaStreamDestination !== 'function') return null;
      try {
        if (!this.capture) {
          this.capture = this.ctx.createMediaStreamDestination();
          this.sortie.connect(this.capture);
        }
        // Un contexte suspendu ne produit rien : le premier geste du joueur l'a
        // normalement reveille, mais un depart lance au clavier peut arriver
        // avant. On insiste ici, ou cela ne coute qu'une promesse ignoree.
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { /* muet */ });
        return this.capture.stream;
      } catch (e) { return null; }
    },
    tone(d, t0, dur, f, amp, wave, decay) {
      const sr = d.sampleRate, ch = d.getChannelData(0);
      const i0 = (t0 * sr) | 0, n = (dur * sr) | 0;
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const k = i0 + i; if (k >= ch.length) break;
        ph += f / sr; const p = ph - (ph | 0);
        let s;
        if (wave === 'sq') s = p < 0.5 ? 1 : -1;
        else if (wave === 'saw') s = 2 * p - 1;
        else if (wave === 'tri') s = 4 * Math.abs(p - 0.5) - 1;
        else if (wave === 'pulse') s = p < 0.25 ? 1 : -1;
        else s = Math.sin(TAU * p);
        let env = Math.exp(-decay * i / sr);
        if (i < 120) env *= i / 120;
        ch[k] += amp * env * s;
      }
    },
    drum(d, t0, kind) {
      const sr = d.sampleRate, ch = d.getChannelData(0);
      const i0 = (t0 * sr) | 0;
      const n = ((kind === 'k' ? 0.16 : kind === 's' ? 0.13 : 0.05) * sr) | 0;
      let ph = 0, seed = 12345;
      for (let i = 0; i < n; i++) {
        const k = i0 + i; if (k >= ch.length) break;
        const q = i / n;
        seed = (Math.imul(1103515245, seed) + 12345) & 0x7fffffff;
        const nz = seed / 0x3fffffff - 1;
        if (kind === 'k') {
          ph += (118 * Math.exp(-5.2 * q) + 42) / sr;
          ch[k] += 0.9 * Math.exp(-7 * q) * Math.sin(TAU * ph);
        } else if (kind === 's') {
          ph += 190 / sr;
          ch[k] += 0.42 * Math.exp(-13 * q) * (0.72 * nz + 0.28 * Math.sin(TAU * ph));
        } else {
          ch[k] += 0.15 * Math.exp(-42 * i / sr) * nz;
        }
      }
    },
    norm(d) { return jusquAuBout(this.normaliser(d)); },
    // (par tranches : chaque echantillon recoit exactement le meme calcul)
    *normaliser(d) {
      const ch = d.getChannelData(0), TRANCHE = 32768;
      let pk = 0;
      for (let i = 0; i < ch.length; i++) {
        pk = Math.max(pk, Math.abs(ch[i]));
        if (i % TRANCHE === TRANCHE - 1) yield;
      }
      const g = pk > 0.001 ? 0.86 / pk : 1;
      const fade = (0.006 * d.sampleRate) | 0;
      for (let i = 0; i < ch.length; i++) {
        let v = ch[i] * g;
        if (v > 1) v = 1; else if (v < -1) v = -1;
        if (i < fade) v *= i / fade;
        else if (i > ch.length - fade) v *= (ch.length - i) / fade;
        ch[i] = v;
        if (i % TRANCHE === TRANCHE - 1) yield;
      }
      return d;
    },
    note(name, oct) {
      const N = { A: 0, B: 2, C: 3, D: 5, E: 7, F: 8, G: 10 };
      return 55 * Math.pow(2, oct - 1) * Math.pow(2, N[name] / 12);
    },
    // frequence a partir d'un ecart en demi-tons depuis le la de l'octave
    semi(s, oct) { return 55 * Math.pow(2, (oct || 2) - 1) * Math.pow(2, s / 12); },

    // Une seule fabrique pour les quatre musiques de course. La tension
    // monte par le tempo, l'harmonie (mineur simple -> dominante -> napolitain
    // -> accords diminues chromatiques), la densite rythmique et un bourdon
    // grave qui n'apparait qu'a partir du championnat du monde.
    buildRace(cfg) { return jusquAuBout(this.fabriquerCourse(cfg)); },
    // (une fabrique qui s'arrete apres chaque note : voir `avancer`)
    *fabriquerCourse(cfg) {
      const sr = this.ctx.sampleRate;
      const beat = 60 / cfg.bpm, bar = beat * 4, tot = bar * 4;
      const d = this.ctx.createBuffer(1, (tot * sr) | 0, sr);
      const F = (s, o) => this.semi(s, o);
      for (let b = 0; b < cfg.prog.length; b++) {
        const ch = cfg.prog[b];
        const t = b * bar, root = ch[0], tri = ch[1];
        // grosse caisse et caisse claire
        for (const x of cfg.kick) { this.drum(d, t + x * beat, 'k'); yield; }
        for (const x of cfg.snare) { this.drum(d, t + x * beat, 's'); yield; }
        // les mains du public, celles des concours de saut (MUSIQUES_SAUTS)
        for (const x of (cfg.claps || [])) { this.mains(d, t + x * beat, cfg.clapAmp || 1, b * 16 + x * 4); yield; }
        for (let i = 0; i < cfg.hats; i++)
          this.drum(d, t + i * beat * 4 / cfg.hats, 'h');
        yield;
        // basse
        const div = cfg.bassDiv, bl = beat * 4 / div;
        for (let i = 0; i < div; i++) {
          const sm = cfg.bassPat[i % cfg.bassPat.length];
          this.tone(d, t + i * bl, bl * 0.92, F(root + sm, 2),
                    cfg.bassAmp, 'saw', 5);
          yield;
        }
        // nappe d'accord
        for (const n of tri) {
          this.tone(d, t, bar * 0.94, F(root + n, 3), cfg.padAmp, 'tri', 1.1);
          yield;
        }
        // bourdon grave, seulement quand la tension monte
        if (cfg.drone > 0) {
          this.tone(d, t, bar * 0.99, F(cfg.droneSemi, 1), cfg.drone, 'sin', 0.22);
          yield;
          this.tone(d, t, bar * 0.99, F(cfg.droneSemi + 0.14, 1), cfg.drone * 0.7,
                    'sin', 0.22);   // battement lent, effet d'oppression
          yield;
        }
        // arpege aigu
        const n2 = cfg.arp;
        for (let i = 0; i < n2; i++) {
          this.tone(d, t + i * bar / n2, bar / n2 * 0.55,
                    F(root + tri[i % tri.length], 5), cfg.arpAmp, 'pulse', 9);
          yield;
        }
        // coups de tension : quinte diminuee sur le dernier temps (ou la note
        // que le morceau choisit : la seconde mineure du flamenco...)
        if (cfg.stab)
          this.tone(d, t + beat * 3.5, beat * 0.45, F(root + (cfg.stabSemi ?? 6), 4),
                    cfg.stab, 'saw', 7);
        // LES MUSIQUES DES DESTINATIONS DE LA LEGENDE (game/legende/race3-
        // lieux.js) : race3 decline par pays. Des accords plaques sur les
        // contretemps (le skank), et le refrain, couche par couche, joue par
        // un instrument du pays fait des memes briques (`instrument`). Les
        // morceaux qui n'en ont pas ne passent pas ici.
        if (cfg.contretemps) {
          const c = cfg.contretemps;
          for (const x of c.temps) for (const n of tri)
            this.instrument(c.instrument, d, t + x * beat, beat * 0.3, F(root + n, c.octave), c.amp);
          yield;
        }
        for (const c of (cfg.couches || [])) {
          for (const [s, x, l] of c.melodie[b % c.melodie.length]) {
            this.instrument(c.instrument, d, t + x * beat, l * beat, F(s, c.octave), c.amp);
            yield;
          }
        }
      }
      yield;
      return yield* this.normaliser(d);
    },
    /**
     * Un instrument du refrain des destinations, rien que des `tone`
     * superposes : `pincee` (guitare, koto, charango, guembri), `souffle`
     * (flute, quena, shakuhachi, dizi), `anche` (zurna, accordeon, cuivres),
     * `cloche` (kalimba, carillon, gong). Recopie dans
     * tools/musique/legende-race3.mjs pour l'ecoute hors du navigateur.
     */
    instrument(nom, d, t, dur, f, a) {
      if (nom === 'pincee') {
        this.tone(d, t, dur * 1.6, f, a, 'saw', 7);
        this.tone(d, t, dur * 0.8, f * 2, a * 0.35, 'pulse', 16);
        this.tone(d, t, 0.03, f * 4, a * 0.25, 'saw', 60);
      } else if (nom === 'souffle') {
        this.tone(d, t, dur * 0.95, f, a, 'sin', 1.2);
        this.tone(d, t, dur * 0.95, f * 2, a * 0.18, 'tri', 2.0);
        this.tone(d, t, dur * 0.95, f * 1.004, a * 0.5, 'sin', 1.2);
      } else if (nom === 'anche') {
        this.tone(d, t, dur * 0.95, f, a * 0.8, 'pulse', 1.5);
        this.tone(d, t, dur * 0.95, f * 1.003, a * 0.5, 'saw', 1.5);
      } else if (nom === 'cloche') {
        this.tone(d, t, dur * 2.5, f, a, 'sin', 4);
        this.tone(d, t, dur * 1.2, f * 2.76, a * 0.4, 'sin', 9);
        this.tone(d, t, dur * 0.6, f * 5.4, a * 0.2, 'sin', 16);
      }
    },

    // HURDLERS A SA MUSIQUE, ET ELLE SE RECONNAIT A L'OREILLE.
    //
    // Meme synthese que Sprinter, autre morceau : une autre tonalite (re au
    // lieu de la), des accords suspendus plutot que des triades, une basse
    // carree qui rebondit au lieu d'une scie qui pousse, un arpege en
    // triangle, et surtout LE RYTHME DES HAIES. Chaque mesure compte quatre
    // temps comme un intervalle compte quatre appuis : la grosse caisse frappe
    // les trois premiers, se tait sur le quatrieme, et un glissando monte a sa
    // place — l'envol. On entend la course avant de la voir.
    //
    // Une fabrique a part, et non des options de plus dans buildRace : les
    // morceaux de Sprinter restent ce qu'ils sont, a l'echantillon pres.
    buildHaies(cfg) { return jusquAuBout(this.fabriquerHaies(cfg)); },
    *fabriquerHaies(cfg) {
      const sr = this.ctx.sampleRate;
      const beat = 60 / cfg.bpm, bar = beat * 4, tot = bar * cfg.prog.length;
      const d = this.ctx.createBuffer(1, (tot * sr) | 0, sr);
      const F = (st, o) => this.semi(st + cfg.cle, o);
      // Les croches impaires tombent un peu en retard : le balancement d'une
      // foulee de hurdleur, qui n'est jamais tout a fait reguliere.
      const croche = i => (i + (i % 2 ? cfg.swing : 0)) * beat / 2;
      for (let b = 0; b < cfg.prog.length; b++) {
        const ch = cfg.prog[b];
        const t = b * bar, root = ch[0], acc = ch[1], haut = acc[acc.length - 1];
        for (const x of cfg.kick) { this.drum(d, t + x * beat, 'k'); yield; }
        for (const x of cfg.snare) { this.drum(d, t + x * beat, 's'); yield; }
        for (let i = 0; i < cfg.hats; i++) {
          this.drum(d, t + (cfg.hats === 8 ? croche(i) : i * bar / cfg.hats), 'h');
        }
        yield;
        for (let i = 0; i < cfg.bassPat.length; i++) {
          const st = cfg.bassPat[i];
          if (st === null) continue;
          this.tone(d, t + croche(i), beat * 0.42, F(root + st, 2), cfg.bassAmp, 'sq', 7);
          yield;
        }
        for (const n of acc) { this.tone(d, t, bar * 0.96, F(root + n, 3), cfg.padAmp, 'sin', 0.9); yield; }
        for (let i = 0; i < cfg.arp; i++) {
          const n = acc[cfg.motif[i % cfg.motif.length] % acc.length];
          const at = cfg.arp === 8 ? croche(i) : i * bar / cfg.arp;
          this.tone(d, t + at, bar / cfg.arp * 0.6, F(root + n, cfg.arpOct), cfg.arpAmp, 'tri', 6);
          yield;
        }
        this.envol(d, t + beat * 3, beat * 0.9, F(root + haut, 3), F(root + haut, 5), cfg.envol);
        yield;
        if (cfg.drone > 0) { this.tone(d, t, bar * 0.99, F(root, 1), cfg.drone, 'sin', 0.25); yield; }
      }
      yield;
      return yield* this.normaliser(d);
    },
    /**
     * DES MAINS QUI FRAPPENT, dans un stade. Un claquement est une rafale de
     * bruit tres breve, dedoublee a quelques millisecondes — la main qui rebondit
     * sur l'autre. Un stade en fait des milliers qui ne tombent jamais tout a
     * fait ensemble : on en superpose une dizaine, decales de moins de vingt
     * millisecondes et d'intensites inegales. C'est ce flou qui fait la foule.
     */
    mains(d, t0, amp, graine) {
      const sr = d.sampleRate, ch = d.getChannelData(0);
      let g = (graine * 7919 + 17) | 0;
      const alea = () => { g = (Math.imul(1103515245, g) + 12345) & 0x7fffffff; return g / 0x7fffffff; };
      for (let c = 0; c < 10; c++) {
        const i0 = ((t0 + (alea() - 0.3) * 0.022) * sr) | 0;
        const a = amp * (0.05 + 0.05 * alea());
        const n = (0.05 * sr) | 0;
        let seed = (g ^ (c * 2654435761)) & 0x7fffffff, prev = 0;
        for (let i = 0; i < n; i++) {
          const k = i0 + i; if (k < 0 || k >= ch.length) continue;
          seed = (Math.imul(1103515245, seed) + 12345) & 0x7fffffff;
          const nz = seed / 0x3fffffff - 1;
          // bruit derive : le grave s'en va, reste le claquement
          const hp = nz - prev; prev = nz;
          const q = i / sr;
          const env = Math.exp(-q * 95) + 0.6 * (q > 0.006 ? Math.exp(-(q - 0.006) * 120) : 0);
          ch[k] += a * env * hp;
        }
      }
    },
    /** Un glissando qui monte d'une octave ou deux, en cloche : l'envol. */
    envol(d, t0, dur, f0, f1, amp) {
      if (!amp) return;
      const sr = d.sampleRate, ch = d.getChannelData(0);
      const i0 = (t0 * sr) | 0, n = (dur * sr) | 0;
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const k = i0 + i; if (k >= ch.length) break;
        const q = i / n;
        ph += f0 * Math.pow(f1 / f0, q) / sr;
        const env = Math.pow(Math.sin(Math.PI * Math.min(1, q * 1.15)), 2);
        ch[k] += amp * env * Math.sin(TAU * ph);
      }
    },

    build() { jusquAuBout(this.fabrique()); },
    // Tout le son du jeu, d'une note a l'autre : voir `avancer`.
    *fabrique() {
      const sr = this.ctx.sampleRate;
      const prog = [['A', 2, ['A', 'C', 'E']], ['F', 2, ['F', 'A', 'C']],
                    ['C', 2, ['C', 'E', 'G']], ['G', 2, ['G', 'B', 'D']]];

      // --- les quatre paliers de course -------------------------------
      const MIN = [0, 3, 7], MAJ = [0, 4, 7], AUG = [0, 4, 8], DIM = [0, 3, 6];
      this.buf.race0 = yield* this.fabriquerCourse({          // etapes 1 a 3 : entrainant
        bpm: 124, prog: [[0, MIN], [-4, MAJ], [3, MAJ], [-2, MAJ]],
        kick: [0, 1.5, 2, 3.5], snare: [1, 3], hats: 8,
        bassDiv: 8, bassPat: [0, 0, 12, 0, 7, 0, 12, 3], bassAmp: 0.40,
        padAmp: 0.075, arp: 8, arpAmp: 0.10, drone: 0, droneSemi: 0, stab: 0
      });
      this.buf.race1 = yield* this.fabriquerCourse({          // championnat du monde
        bpm: 132, prog: [[0, MIN], [-4, MAJ], [5, MIN], [7, MAJ]],
        kick: [0, 1.5, 2, 2.75, 3.5], snare: [1, 3], hats: 12,
        bassDiv: 8, bassPat: [0, 0, 7, 0, 12, 0, 7, -1], bassAmp: 0.44,
        padAmp: 0.085, arp: 8, arpAmp: 0.11, drone: 0.10, droneSemi: 0, stab: 0
      });
      this.buf.race2 = yield* this.fabriquerCourse({          // jeux mondiaux
        bpm: 140, prog: [[0, MIN], [1, MAJ], [-4, MAJ], [7, AUG]],
        kick: [0, 1, 1.5, 2, 3, 3.5], snare: [1, 3, 3.75], hats: 16,
        bassDiv: 16, bassPat: [0, 0, 0, 12, 0, 0, 7, 0, 0, 0, 12, 0, 1, 0, 7, 0],
        bassAmp: 0.48, padAmp: 0.095, arp: 12, arpAmp: 0.12,
        drone: 0.15, droneSemi: 0, stab: 0.14
      });
      this.buf.race3 = yield* this.fabriquerCourse({          // inter galactique
        bpm: 150, prog: [[0, DIM], [-1, DIM], [-2, DIM], [-3, AUG]],
        kick: [0, 0.75, 1.5, 2, 2.75, 3.5], snare: [1, 2.5, 3, 3.75], hats: 16,
        bassDiv: 16,
        bassPat: [0, 0, 6, 0, 0, 0, 6, 0, 12, 0, 6, 0, 0, 6, 0, 6],
        bassAmp: 0.52, padAmp: 0.10, arp: 16, arpAmp: 0.13,
        drone: 0.20, droneSemi: -5, stab: 0.20
      });
      this.buf.race = this.buf.race0;

      // --- les deux stades qui ont leur propre musique -----------------
      //
      // Les quatre paliers ci-dessus racontent une MONTEE : le tempo, la
      // densite et l'harmonie se tendent d'une etape a l'autre, et une piste
      // de plus dans cette suite n'aurait rien voulu dire. Ces deux stades ne
      // sont pas des paliers, ce sont des lieux — ils ont donc leur morceau,
      // accroche au theme et non au rang (voir raceTrack).
      //
      // Ils ne sont fabriques que sur le canal de test : ecrite ainsi, la
      // condition se replie a la compilation publique, et ce sont deux tampons
      // de pres d'un mega-octet et demi chacun qu'on evite d'allouer pour une
      // musique qu'aucun ecran ne peut jouer.
      if (import.meta.env.VITE_CANAL === 'test') {
        const M7 = [0, 4, 7, 11], D7 = [0, 4, 7, 10], m7 = [0, 3, 7, 10];

        // LA RIVIERA — city pop. Le tour d'accords des annees quatre-vingt
        // japonaises : quatrieme degre majeur sept, dominante, tierce mineure,
        // retour a la tonique mineure. Tempo pose, batterie qui ne pousse
        // jamais, basse bavarde — c'est elle qui fait avancer le morceau, pas
        // la grosse caisse. Rien ici ne doit donner envie de courir plus vite
        // que le soleil ne le permet.
        this.buf.riviera = yield* this.fabriquerCourse({
          bpm: 112, prog: [[-4, M7], [-2, D7], [-5, m7], [0, m7]],
          kick: [0, 2, 2.5], snare: [1, 3], hats: 8,
          bassDiv: 8, bassPat: [0, 0, 7, 12, 0, 7, 10, 7], bassAmp: 0.38,
          padAmp: 0.105, arp: 8, arpAmp: 0.085, drone: 0, droneSemi: 0, stab: 0
        });

        // LA NUIT ETOILEE — le contraire. Lent, large, et un arpege deux fois
        // plus rapide que tout le reste : c'est le ciel qui tourne au-dessus
        // d'une piste ou rien ne presse. Le bourdon grave tient la nuit, la
        // caisse claire ne tombe qu'une fois par mesure, et l'harmonie
        // s'eloigne puis revient — la, fa, re, mi, comme on rentre chez soi.
        this.buf.nuit = yield* this.fabriquerCourse({
          bpm: 84, prog: [[0, m7], [-4, M7], [5, m7], [7, D7]],
          kick: [0, 2], snare: [3], hats: 8,
          bassDiv: 4, bassPat: [0, 0, 7, 0], bassAmp: 0.36,
          padAmp: 0.115, arp: 16, arpAmp: 0.10, drone: 0.12, droneSemi: 0, stab: 0
        });

        // LES TROIS SOLEILS — les cuivres du dessin anime de combat. Rapide,
        // mais surtout FRAPPE : ce qui fait ce genre-la, ce n'est pas le
        // tempo, c'est l'accord plaque a la trompette sur le contretemps.
        // `stab` monte donc plus haut qu'ailleurs dans le jeu, et la basse
        // marche en doubles-croches sous les cuivres au lieu de tenir la
        // fondamentale. L'harmonie glisse d'un demi-ton vers le haut a la
        // troisieme mesure — c'est le tour de passe-passe des generiques de
        // l'epoque : on ne redescend jamais tout a fait d'ou l'on est parti.
        this.buf.namek = yield* this.fabriquerCourse({
          bpm: 156, prog: [[0, MIN], [3, MAJ], [1, D7], [-4, AUG]],
          kick: [0, 0.75, 1.5, 2, 2.5, 3.25], snare: [1, 3, 3.5], hats: 16,
          bassDiv: 16,
          bassPat: [0, 0, 0, 7, 0, 0, 10, 0, 12, 0, 7, 0, 3, 0, 7, 0],
          bassAmp: 0.50, padAmp: 0.075, arp: 12, arpAmp: 0.095,
          drone: 0.10, droneSemi: 0, stab: 0.24
        });
      }

      // accueil
      let beat, bar, tot, d;
      beat = 60 / 92; bar = beat * 4; tot = bar * 4;
      d = this.ctx.createBuffer(1, (tot * sr) | 0, sr);
      for (let b = 0; b < prog.length; b++) {
        const ch = prog[b];
        const t = b * bar;
        this.drum(d, t, 'k'); this.drum(d, t + beat * 2, 'k');
        yield;
        this.tone(d, t, bar * 0.96, this.note(ch[0], ch[1]), 0.26, 'tri', 1.4);
        yield;
        for (const n of ch[2]) { this.tone(d, t, bar * 0.96, this.note(n, 4), 0.085, 'sin', 1.0); yield; }
        this.tone(d, t + beat * 2, beat * 0.8, this.note(ch[2][2], 5), 0.09,
                  'sin', 2.4);
        yield;
      }
      this.buf.menu = yield* this.normaliser(d);
      yield;
      // bruitages
      const blip = (f, dur, amp, glide) => {
        const b = this.ctx.createBuffer(1, (dur * sr) | 0, sr);
        const ch = b.getChannelData(0); let ph = 0;
        for (let i = 0; i < ch.length; i++) {
          const q = i / ch.length;
          ph += f * (1 + (glide - 1) * q) / sr;
          ch[i] = amp * Math.exp(-6 * q) * Math.min(1, i / 90) * Math.sin(TAU * ph);
        }
        return this.norm(b);
      };
      yield;
      this.buf.beep = blip(660, 0.16, 0.3, 1);
      this.buf.go = blip(1050, 0.34, 0.34, 1.3);
      this.buf.trip = blip(160, 0.22, 0.32, 0.55);
      this.buf.win = blip(760, 0.6, 0.3, 1.6);
      this.buf.lose = blip(300, 0.5, 0.3, 0.6);
      // Le rappel d'un faux depart en championnat : le tic de la roulette qui
      // cherche le fautif, et le coeur qui bat pendant qu'elle cherche.
      this.buf.tic = blip(1480, 0.045, 0.22, 1);
      this.buf.coeur = blip(58, 0.2, 0.55, 0.72);
      yield;
      // Deux phrases pour les fins de duel. Un blip de 0,5 s ne porte pas un
      // resultat definitif : la fanfare monte a l'octave, la chute descend.
      this.buf.fanfare = this.phrase([
        [0, 0.00, 0.16], [4, 0.15, 0.16], [7, 0.30, 0.16],
        [12, 0.45, 0.22], [7, 0.68, 0.14], [12, 0.83, 0.85],
      ], 3);
      yield;
      // LE CLAQUEMENT D'UNE HAIE QU'ON POSE.
      //
      // Deux choses arrivent ensemble quand une haie se redresse : le choc du
      // patin sur la piste, et le tube d'acier qui sonne juste derriere. Le
      // choc est du bruit qui meurt en quelques millisecondes ; le metal, ce
      // sont trois partiels INHARMONIQUES — un tube frappe ne donne pas une
      // note, c'est ce qui le distingue d'un carillon.
      //
      // LE SON COMMENCE HUIT MILLISECONDES APRES LE DEBUT DU TAMPON, et ce
      // detail fait tout : `norm` termine chaque son par un fondu de six
      // millisecondes aux deux bouts, pour qu'aucun tampon ne commence ni ne
      // finisse sur une marche. Sur une musique, on ne l'entend pas. Sur un
      // claquement, ce fondu tombe pile sur l'attaque — la seule partie qui
      // compte — et le « tac » devenait un « pof » a moitie moins fort. On
      // laisse donc le fondu mordre sur du silence.
      const claque = (dur, amp) => {
        const debut = 0.008;
        const b = this.ctx.createBuffer(1, ((dur + debut) * sr) | 0, sr);
        const ch = b.getChannelData(0);
        const i0 = (debut * sr) | 0;
        let seed = 8675309;
        for (let i = i0; i < ch.length; i++) {
          const q = (i - i0) / (ch.length - i0);
          seed = (Math.imul(1103515245, seed) + 12345) & 0x7fffffff;
          ch[i] = 0.95 * Math.exp(-140 * q) * (seed / 0x3fffffff - 1);
        }
        [1830, 2740, 4310].forEach((f, k) =>
          this.tone(b, debut, dur, f, amp * (0.52 - k * 0.13), 'sin', 28 + k * 10));
        return this.norm(b);
      };
      this.buf.haie = claque(0.11, 0.5);
      yield;
      this.buf.dirge = this.phrase([
        [0, 0.00, 0.34], [-1, 0.34, 0.34], [-4, 0.68, 0.40],
        [-9, 1.10, 1.10],
      ], 2, 'tri');

      // Le depart : les deux commandes dans les deux langues, et le pistolet.
      //
      // Les quatre sont fabriquees ici, une fois pour toutes, et non a la
      // demande : le starter parle a l'instant ou il parle, et une seconde de
      // synthese au milieu d'un depart se verrait. La langue peut changer
      // en cours de partie, on tient donc les deux pretes.
      //
      // ET SEULEMENT SUR LE CANAL DE TEST, parce que le starter n'est que la
      // (voir le bloc « deux departs, un par canal » plus bas). Le jeu publie
      // donne le depart au decompte : le bip de la seconde et le signal, deja
      // fabriques plus haut. Ecrite ainsi, la condition se replie a la
      // compilation, et ce sont cinq tampons de synthese — pres de deux
      // secondes de parole rendue echantillon par echantillon — qu'on ne
      // calcule pas au premier son d'une partie qui ne les jouera jamais.
      if (import.meta.env.VITE_CANAL === 'test') {
        yield;
        this.buf.marques_fr = this.parole(COMMANDES.marques_fr);
        yield;
        this.buf.pret_fr = this.parole(COMMANDES.pret_fr, { f0: 112 });
        yield;
        this.buf.marques_en = this.parole(COMMANDES.marques_en);
        yield;
        this.buf.pret_en = this.parole(COMMANDES.pret_en, { f0: 112 });
        yield;
        this.buf.coup = this.pistolet();
      }
    },
    // Une phrase jouee une seule fois : [demi-tons, depart, duree].
    phrase(notes, oct, wave) {
      const sr = this.ctx.sampleRate;
      const fin = notes.reduce((m, n) => Math.max(m, n[1] + n[2]), 0);
      const d = this.ctx.createBuffer(1, ((fin + 0.3) * sr) | 0, sr);
      notes.forEach(n => {
        this.tone(d, n[1], n[2], this.semi(n[0], oct), 0.34, wave || 'tri', 2.0);
        this.tone(d, n[1], n[2], this.semi(n[0], oct + 1), 0.15, 'sin', 2.4);
        this.tone(d, n[1], n[2], this.semi(n[0], oct - 1), 0.18, 'sq', 3.0);
      });
      return this.norm(d);
    },
    /* ---------------------------------------------------- la voix du stade */

    /**
     * UNE PHRASE, RENDUE ECHANTILLON PAR ECHANTILLON.
     *
     * Le detail de la fabrique — voir l'en-tete de FORMANTS pour le principe.
     *
     * La source change avec le phoneme : des impulsions glottales pour une
     * voyelle, du bruit pour une sifflante, les deux pour un « v », un silence
     * suivi d'une explosion pour un « k ». Les trois resonateurs, eux, ne
     * s'arretent jamais : leur etat traverse les phonemes, et leurs
     * frequences GLISSENT vers celles du suivant sur quarante
     * millisecondes. Sans cette glissade, on entend une suite de sons ; avec,
     * on entend quelqu'un parler.
     *
     * La sortie passe ensuite par un haut-parleur de stade : coupe dans les
     * graves, un peu saturee, et renvoyee deux fois par les tribunes.
     */
    parole(seq, opts) {
      const sr = this.ctx.sampleRate;
      const o = opts || {};
      const f0 = o.f0 || 104;
      const duree = seq.reduce((s, p) => s + p[1], 0);
      // La queue laisse la place aux renvois du stade.
      const d = this.ctx.createBuffer(1, ((duree + 0.5) * sr) | 0, sr);
      const ch = d.getChannelData(0);
      const n = ch.length;

      // Etat des trois resonateurs : deux echantillons chacun, plus les deux
      // derniers echantillons de la source, communs aux trois.
      const y1 = [0, 0, 0], y2 = [0, 0, 0];
      let x1 = 0, x2 = 0;
      // Le poids de chaque formant, une fois la source aplanie (voir la
      // pre-accentuation plus bas). Le deuxieme formant est celui qui porte la
      // voyelle : c'est lui qui separe un « a » d'un « o », et il ne doit pas
      // rester dix decibels sous le premier.
      const AMP = [1, 0.80, 0.50];
      const BW = [70, 110, 170];
      let phase = 0;                       // phase glottale, en periodes
      let pic = 0;                         // echantillons restants d'une impulsion
      const PIC = [1, 0.8, 0.35];          // sa forme, sur trois echantillons
      let seed = 22222;
      const bruit = () => {
        seed = (Math.imul(1103515245, seed) + 12345) & 0x7fffffff;
        return seed / 0x3fffffff - 1;
      };

      let i0 = 0;
      let avant = FORMANTS._;
      for (let k = 0; k < seq.length; k++) {
        const nom = seq[k][0], dur = seq[k][1];
        const ici = FORMANTS[nom] || FORMANTS._;
        const src = ici[3];
        const len = Math.max(1, (dur * sr) | 0);
        const gliss = Math.min(len, (0.04 * sr) | 0);
        // Une occlusive, c'est d'abord une bouche fermee : le silence fait
        // autant pour l'entendre que l'explosion qui le suit.
        const fermeture = src === 'x' ? (len * 0.55) | 0 : 0;
        const att = Math.min((0.012 * sr) | 0, (len / 3) | 0);
        const rel = Math.min((0.025 * sr) | 0, (len / 3) | 0);
        // Les nasales sont sourdes : on elargit les bandes, le son s'etouffe.
        const large = src === 'n' ? 2.4 : 1;
        for (let i = 0; i < len; i++) {
          const idx = i0 + i; if (idx >= n) break;
          const g = gliss > 0 ? Math.min(1, i / gliss) : 1;
          // L'intonation : la voix du starter descend en fin de commande.
          const q = (i0 + i) / (duree * sr);
          const f = f0 * (1.06 - 0.16 * q);
          // La source.
          let x = 0;
          if (i >= fermeture) {
            const voise = src === 'v' || src === 'n' || src === 'z';
            if (voise) {
              // L'EXCITATION EST UNE IMPULSION PAR PERIODE, ET RIEN ENTRE DEUX.
              //
              // C'est la source de la synthese a formants depuis Klatt, et
              // elle a une propriete qu'aucune forme plus douce n'a : son
              // spectre est PLAT. Toutes les harmoniques sortent au meme
              // niveau, les trois resonateurs recoivent donc de quoi
              // travailler jusqu'a trois mille hertz, et ce sont eux — et eux
              // seuls — qui dessinent la voyelle.
              //
              // Une forme arrondie sonnerait plus humaine et ne dirait plus
              // rien : son energie retombe d'elle-meme avant le deuxieme
              // formant, celui qui separe justement un « a » d'un « o ». On
              // garde donc le grain un peu dur d'une voix de haut-parleur,
              // qui est de toute facon celle qu'on veut ici.
              phase += f / sr;
              if (phase >= 1) { phase -= 1; pic = 3; }
              if (pic > 0) { x += PIC[3 - pic]; pic--; }
              x *= src === 'n' ? 0.55 : 1;
            }
            if (src === 'z') x = x * 0.55 + bruit() * 0.45;
            if (src === 'f') x = bruit() * 0.9;
            if (src === 'x') {
              // L'explosion : tout est dans les dix premieres millisecondes.
              const e = (i - fermeture) / Math.max(1, len - fermeture);
              x = bruit() * Math.exp(-9 * e);
            }
          }
          // Les trois resonateurs, en parallele.
          //
          // Chacun recoit `x - x2`, c'est-a-dire la source privee de son
          // continu et de son extreme aigu. C'est ce qui rend le montage en
          // parallele utilisable : un resonateur ordinaire laisse passer les
          // graves presque autant qu'il amplifie sa propre frequence, et les
          // trois cumulaient donc leurs fuites — un ronflement grave qui
          // couvrait les deux formants du haut, c'est-a-dire tout ce qui
          // distingue un « a » d'un « o ».
          const xd = x - x2;
          let out = 0;
          for (let b = 0; b < 3; b++) {
            const F = avant[b] + (ici[b] - avant[b]) * g;
            const th = TAU * F / sr;
            const r = Math.exp(-Math.PI * BW[b] * large / sr);
            const a1 = 2 * r * Math.cos(th), a2 = -r * r;
            // Chaque branche est ramenee a un gain de UN a sa propre
            // frequence : sans cela, la formule favorise mecaniquement les
            // formants graves, et « pret » sort avec la couleur d'un « o ».
            const c2 = Math.cos(2 * th), s2 = Math.sin(2 * th);
            const den = Math.sqrt((1 - r * c2) * (1 - r * c2) + r * s2 * r * s2);
            const gain = (1 - r) * den / Math.max(1e-4, 2 * Math.sin(th));
            const v = gain * xd + a1 * y1[b] + a2 * y2[b];
            y2[b] = y1[b]; y1[b] = v;
            out += v * AMP[b];
          }
          x2 = x1; x1 = x;
          // L'enveloppe du phoneme : pas de clic au raccord.
          let env = 1;
          if (i < att) env *= i / att;
          if (i > len - rel) env *= (len - i) / rel;
          ch[idx] += out * env * (o.amp || 1);
        }
        i0 += len;
        avant = ici;
      }

      // Le haut-parleur du stade : rien sous deux cents hertz, rien au-dessus
      // de quatre mille cinq cents, et une legere saturation. Les trois font
      // la meme chose — ils enlevent a cette voix ce qu'elle a de trop propre,
      // et c'est ce qui la rend croyable.
      let bas = 0, haut = 0;
      const kb = TAU * 190 / sr, kh = TAU * 4500 / sr;
      for (let i = 0; i < n; i++) {
        bas += (ch[i] - bas) * kb;
        haut += (ch[i] - bas - haut) * kh;
        ch[i] = Math.tanh(1.5 * haut);
      }
      // Et les tribunes renvoient la voix, deux fois. L'ecriture en place fait
      // d'elle-meme une queue qui s'eteint : chaque renvoi renvoie a son tour.
      const r1 = (0.085 * sr) | 0, r2 = (0.17 * sr) | 0;
      for (let i = r1; i < n; i++) {
        ch[i] += 0.30 * ch[i - r1];
        if (i >= r2) ch[i] += 0.16 * ch[i - r2];
      }
      return this.norm(d);
    },

    /**
     * LE COUP DE PISTOLET.
     *
     * Trois choses en une : le claquement — du bruit qui s'eteint en un
     * dixieme de seconde —, le coup dans la poitrine — une sinusoide qui
     * plonge de cent cinquante a quarante hertz —, et le stade qui le renvoie
     * trois fois. C'est le troisieme qui fait le stade : un claquement sec et
     * seul, c'est une porte qui claque.
     */
    pistolet() {
      const sr = this.ctx.sampleRate;
      const d = this.ctx.createBuffer(1, (1.2 * sr) | 0, sr);
      const ch = d.getChannelData(0);
      let seed = 7777;
      const bruit = () => {
        seed = (Math.imul(1103515245, seed) + 12345) & 0x7fffffff;
        return seed / 0x3fffffff - 1;
      };
      const nb = (0.14 * sr) | 0;
      for (let i = 0; i < nb; i++) {
        const q = i / nb;
        ch[i] += bruit() * Math.exp(-15 * q) * Math.min(1, i / 8);
      }
      let ph = 0;
      const nl = (0.24 * sr) | 0;
      for (let i = 0; i < nl; i++) {
        const q = i / nl;
        ph += (155 * Math.exp(-9 * q) + 44) / sr;
        ch[i] += 0.8 * Math.exp(-10 * q) * Math.sin(TAU * ph);
      }
      // Les renvois, de plus en plus flous : chacun est une moyenne du
      // precedent, ce qui emousse les aigus comme le fait une tribune.
      [[0.075, 0.38], [0.155, 0.22], [0.29, 0.13]].forEach(([t, a]) => {
        const dec = (t * sr) | 0;
        for (let i = dec + 2; i < ch.length; i++) {
          ch[i] += a * (ch[i - dec] + ch[i - dec - 1] + ch[i - dec - 2]) / 3;
        }
      });
      return this.norm(d);
    },

    /**
     * LE STARTER PARLE — ou tire.
     *
     * `quoi` vaut « marques », « pret » ou « feu ». La langue est celle du
     * jeu : un starter qui donnerait ses ordres dans une autre langue que
     * l'ecran serait un starter qu'on n'ecoute pas.
     *
     * Rend la duree de ce qui vient d'etre lance, en secondes — zero si le
     * son est coupe ou indisponible.
     */
    starter(quoi) {
      if (!this.ok || !this.on) return 0;
      const nom = quoi === 'feu' ? 'coup'
        : (quoi === 'pret' ? 'pret_' : 'marques_') + (N.index() ? 'en' : 'fr');
      const b = this.buf[nom]; if (!b) return 0;
      const s = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      g.gain.value = quoi === 'feu' ? 0.95 : 0.85;
      s.buffer = b; s.connect(g); g.connect(this.sortie); s.start();
      // La musique passe derriere le temps de l'annonce. Une consigne de
      // depart qu'on n'entend pas est une consigne qui n'existe pas — et sur
      // un telephone, le stade couvre tout.
      if (quoi !== 'feu') this.retrait(b.duration);
      return b.duration;
    },

    /** Met la musique en retrait, et la remonte toute seule. */
    retrait(duree) {
      if (!this.gain || !this.ctx) return;
      try {
        const t0 = this.ctx.currentTime;
        this.gain.gain.cancelScheduledValues(t0);
        this.gain.gain.setTargetAtTime(0.10, t0, 0.04);
        this.gain.gain.setTargetAtTime(0.34, t0 + Math.max(0.1, duree), 0.15);
      } catch (e) { /* le navigateur refuse : on parlera par-dessus */ }
    },

    // La musique de course se durcit a partir du championnat du monde.
    /**
     * Quelle musique pour quelle etape.
     *
     * LE STADE PASSE AVANT L'ECHELLE. Les quatre pistes `race0..3` disent un
     * RANG — la tension monte avec l'etape — et c'est juste tant qu'on gravit
     * le championnat. Un stade qui n'est pas un palier n'a rien a faire dans
     * cette suite : il porte sa musique dans son theme, et elle gagne.
     *
     * Le repli en fin de ligne repare un trou au passage : au-dela de la
     * sixieme etape, l'ancienne formule reclamait un `race4` qui n'existe pas,
     * et `music()` sortait sans rien jouer. Un stade hors serie se courait donc
     * en silence, sans que rien ne le signale.
     */
    raceTrack(level) {
      const lvl = LEVELS[level];
      // UN STADE-EVENEMENT PEUT PORTER SON MORCEAU, par-dessus celui de son
      // theme : le defi Meba-Mickael Zeze se court dans le decor de la Riviera
      // mais pas sur sa musique. Tant que le morceau n'est pas charge, il
      // joue son repli — jamais la musique du theme qu'il a ecartee.
      if (lvl && lvl.musique) {
        if (this.buf[lvl.musique]) return lvl.musique;
        if (lvl.musiqueRepli && this.buf[lvl.musiqueRepli]) return lvl.musiqueRepli;
      }
      const th = lvl && THEMES[lvl.theme];
      if (th && th.musique && this.buf[th.musique]) return th.musique;
      return 'race' + (level <= 2 ? 0 : Math.min(3, level - 2));
    },
    /**
     * Le morceau de CE jeu. Hurdlers joue les siens a la place de ceux de
     * Sprinter — l'accueil et les quatre paliers de course —, et les fabrique a
     * la premiere ecoute : un joueur qui ne quitte jamais Sprinter ne paie ni
     * leur calcul ni leur memoire. Un stade qui porte sa propre musique la
     * garde dans les deux jeux.
     */
    duJeu(name) {
      // Jumper joue les siens, sur le meme metier (MUSIQUES_SAUTS).
      if (G.jeu === 'jumper') {
        const j = 's_' + name;
        if (!MUSIQUES_SAUTS[j]) return name;
        if (!this.buf[j]) this.buf[j] = this.morceauFini(j) || this.buildHaies(MUSIQUES_SAUTS[j]);
        return j;
      }
      const h = 'h_' + name;
      if (G.jeu !== 'hurdlers' || !MUSIQUES_HAIES[h]) return name;
      if (!this.buf[h]) this.buf[h] = this.morceauFini(h) || this.buildHaies(MUSIQUES_HAIES[h]);
      return h;
    },
    music(name) {
      if (!this.ok || !this.on) return;
      name = this.duJeu(name);
      if (this.cur === name) return;
      if (this.src) { try { this.src.stop(); } catch (e) { } }
      const b = this.buf[name]; if (!b) return;
      const s = this.ctx.createBufferSource();
      s.buffer = b; s.loop = true;
      // UNE INTRO QUI NE REVIENT PAS. Un morceau peut boucler sur une partie
      // de lui-meme seulement (`boucles`, en secondes) : celui du defi
      // Meba-Mickael Zeze ouvre sur trois secondes de decompte qui retombent
      // sur le coup de pistolet, et ne doivent pas se rejouer en pleine course.
      const bo = this.boucles && this.boucles[name];
      if (bo && bo[1] > bo[0] && bo[1] <= b.duration + 0.001) { s.loopStart = bo[0]; s.loopEnd = bo[1]; }
      s.connect(this.gain); s.start();
      this.src = s; this.cur = name;
    },
    stop() {
      if (this.src) { try { this.src.stop(); } catch (e) { } }
      this.src = null; this.cur = null;
    },
    // Annonce de fin : la boucle de fond s'arrete, la phrase reste seule.
    // Une fanfare par-dessus la musique de course ne s'entendrait pas.
    cue(name) {
      if (!this.ok || !this.on) return;
      this.stop();
      const b = this.buf[name]; if (!b) return;
      const s = this.ctx.createBufferSource();
      const g = this.ctx.createGain(); g.gain.value = 0.75;
      s.buffer = b; s.connect(g); g.connect(this.sortie); s.start();
    },
    // `reglages` est facultatif : { gain, rate, delay }. Dix haies qui se
    // redressent l'une apres l'autre ont besoin de ces trois boutons — sans
    // eux, dix copies du meme echantillon a la meme hauteur, au meme volume et
    // au meme instant ne font pas une rangee de haies, elles font un bruit.
    sfx(name, reglages) {
      if (!this.ok || !this.on) return null;
      const b = this.buf[name]; if (!b) return null;
      const s = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      g.gain.value = reglages && reglages.gain != null ? reglages.gain : 0.55;
      if (reglages && reglages.rate) s.playbackRate.value = reglages.rate;
      s.buffer = b; s.connect(g); g.connect(this.sortie);
      // `delay` fait demarrer le son PLUS TARD, sur l'horloge audio, et la
      // source est rendue pour qu'on puisse encore l'annuler. La boucle
      // d'image ne sait placer un son qu'a seize millisecondes pres : dix
      // haies espacees de dix-sept tombaient a deux par image, et deux
      // claquements identiques au meme instant n'en font qu'un.
      s.start(this.ctx.currentTime + (reglages && reglages.delay > 0 ? reglages.delay : 0));
      return s;
    },

    toggle() { this.on = !this.on; if (!this.on) this.stop(); return this.on; }
  };

  // -------------------------------------------------------------------
  // JEU
  // -------------------------------------------------------------------
  const SAVE = 'sprinter_web_v1';
  const G = {
    cv: null, cx: null, VW: 960, VH: 640, dpr: 1, portrait: false,
    state: 'open', t: 0, openT: 0,
    raceKey: '100', race: RACES['100'], track: null,
    levelIdx: 0, runners: [], player: null, parts: [],
    elapsed: 0, countT: 0, camX: 0, camY: 0,
    /** Le depart en cours : sa longueur, sa tenue, et ce que le starter a
     *  deja dit. Voir poserLeDepart. */
    depart: null,
    // Le nom de celui a qui renvoyer le code apres une defaite. Nul le reste
    // du temps : c'est ce qui distingue une course ordinaire d'une revanche.
    revanche: null,
    // L'identifiant du duel qu'on venge, et le chrono qu'il faut battre pour
    // que le defi reparte tout seul — voir /challenge, cote worker. Sans le
    // second, `revanche` ne suffirait pas a savoir si le nouveau chrono a
    // suffi : c'est la regle « on ne derange pas avec un temps moins bon ».
    revancheId: null, revancheMs: 0,
    /** L'athlete mis en avant pendant la presentation, ou nul. */
    presente: null,
    /** Sa bulle de presentation (championnat), ou nul : voir drawBulle. */
    presBulle: null,
    champion: null, championTime: 0,
    ranking: [], won: false, badge: null, entryRank: null,
    runTime: 0, runSplits: [], runRank: null,
    // En carriere, la trace de chaque chrono de runSplits, dans le meme ordre :
    // c'est la preuve qui part avec le meilleur au classement. Le one-shot a
    // la sienne, shotTraces, qui sert aussi aux defis.
    runTraces: [],
    // LE CONTINUE. `runId` nomme la carriere en cours aupres du serveur, qui
    // compte les Continue achetes pour elle (le prix monte a chaque fois) ;
    // `runContinues` est ce compte vu d'ici. Une carriere qui en a utilise un
    // ne s'inscrit pas au classement des parcours. Voir game/pieces.ts.
    // `runPubs` compte les reprises payees d'une pub (game/pub.ts), a part :
    // le serveur ne les connait pas, et elles laissent la carriere au
    // classement (decision du 3/11/2026 : seule la reprise achetee en sort).
    runId: '', runContinues: 0, runPubs: 0,
    cut: null, cutQueue: [], cutAfter: 'count', skipArm: 0,
    // La cinematique qui s'efface par-dessus celle qui commence. Nulle en
    // dehors du seul fondu enchaine du jeu — le sacre vers le generique.
    sortie: null,
    overChoice: 0, shake: 0, flash: 0, stumbleFlash: 0,
    // Le cadrage pose par un mode. 1 = celui du sprint. Voir zoomDuMode().
    zoomMode: 1,
    reactFlash: 0, transFlash: 0, falseFlash: 0,
    // le dernier geste du joueur (le casse, un coup de coude, le couloir 2) : ce que le HUD en dit, et combien de temps
    geste: null, gesteFlash: 0,
    reactShown: false, transShown: false,
    // Faux depart eliminatoire : vrai le temps de la cinematique et de
    // l'ecran de fin, remis a zero au depart de la course suivante.
    falseOut: false, falseOutT: 0,
    // Course en direct : l'adversaire court en meme temps que nous.
    liveOn: false, liveNom: '', liveFin: null, liveResultat: null,
    // Championnat en direct : la salle juge le faux depart (voir rappelChamp).
    // `spectateur` quand on a pris le carton rouge ; `suivi` est alors le
    // coureur que la camera accompagne ; `rappel` vit le temps de la scene.
    champDirect: false, spectateur: false, suivi: null, rappel: null,
    // Le defi de la demi (game/defi-demie.ts) : une course contre les chronos
    // de la demi-finale 1, en attendant la 2. `{ edition, essai }` ou null.
    defiDemie: null,
    // Les points du duel, quand la salle les annonce : ils arrivent apres le
    // resultat et se lisent sur l'ecran de fin.
    liveDuel: null,
    liveMot: null,
    // Un adversaire par identifiant de joueur. Vide en duel a deux ancienne
    // maniere, remplie des qu'on court a plusieurs.
    lives: null,
    // Le photo-finish de la course en direct : voir suivrePhoto. `photoFinish`
    // dit si la course en a un — la course en direct, pas le relais, dont les
    // chronos d'arrivee ne passent pas par ici.
    photo: null, photoFinish: false,
    // L'horloge sur laquelle on reporte les adversaires en direct, quand ce
    // n'est pas celle de la course : voir instantLive.
    horlogeLive: null,
    scores: {}, runs: { '100': [], '200': [], '400': [], '100h': [], '110h': [], '400h': [] },
    furthest: { '100': 0, '200': 0, '400': 0, '100h': 0, '110h': 0, '400h': 0 },
    keyLeft: false, touches: {}, acc: 0, last: 0, fps: 60,

    // Joueur du TOP 500 que l'on est en train de defier : retenu le temps de
    // la course, pour adresser le defi a la bonne personne a l'arrivee.
    challengeTarget: null,
    // Nom vise par un defi lance depuis le classement des duels, quand le
    // TOP 500 ne l'a pas retrouve : le code partira, mais a personne.
    defiSansCible: null,
    // Plusieurs adversaires choisis d'un coup dans le classement des duels
    // (11/12/2026) : le meme fantome part chez chacun a l'arrivee.
    challengeTargets: null,

    // Course suspendue. Sans cela, ouvrir la sortie laisserait le chrono
    // tourner : renoncer couterait la course qu'on voulait justement garder.
    paused: false,

    // Noms du haut du TOP 500 par discipline, charges en tache de fond et
    // servis aux Jeux mondiaux. Vides tant que le reseau n'a pas repondu :
    // le plateau maison prend alors le relais.
    topNames: { '100': [], '200': [], '400': [], '100h': [], '110h': [], '400h': [] },

    // --- mode one-shot ---------------------------------------------------
    // 'campaign' : les six etapes d'affilee, comme avant.
    // 'oneshot'  : une ou plusieurs epreuves choisies, courues une fois. Le
    //              classement face aux adversaires n'interrompt plus rien :
    //              seul le chrono cumule compte, c'est un contre-la-montre.
    mode: 'campaign',
    shotRaces: [], shotIdx: 0, shotLevel: 4,

    // --- fantome -----------------------------------------------------------
    // recTrace : la course en cours est echantillonnee (distance tous les
    // REC_STEP) pour pouvoir etre rejouee plus tard par un adversaire.
    // ghost : la trace d'un autre joueur, rejouee en direct a cote de nous.
    recTrace: null, recNext: 0, shotTraces: [],
    // La graine du defi en cours, ou null. Voir startShotRace.
    graineCourse: null,
    ghost: null, ghostName: '', ghostTime: 0,
    challenge: null,     // defi en cours (voir challenge.ts)
    // Le vrai mode de la course pour le tableau de bord, quand les drapeaux
    // ci-dessus ne le disent pas (vedette, Legende...). Voir contexte-course.ts.
    etiquette: null,
    // Les coefficients du corps de l'athlete de la carriere, ou null. Voir buildLevel.
    reglagesJoueur: null
  };
  // pas de trace ultra-fine : 12,5 relevés par seconde suffisent a rejouer
  // une course de maniere fluide, et gardent la trace assez courte pour
  // tenir dans la base sans compression.
  const REC_STEP = 0.08;

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE) || '{}');
      if (d.scores) G.scores = d.scores;
      if (d.runs) G.runs = Object.assign(G.runs, d.runs);
      if (d.furthest) G.furthest = Object.assign(G.furthest, d.furthest);
      // LES CHRONOS DE RELAIS D'AVANT L'ALLURE (l'auteur, 07/11 : « retire les chronos et les records sur 4x100 ») :
      // jusqu'au 07/11 le relais se courait sans ALLURE_DU_JOUEUR, ~32 s, hors d'atteinte depuis. Une fois par appareil.
      if (!d.relaisAllure) {
        Object.keys(G.scores).forEach(k => { if (k.indexOf('4x100:') === 0) delete G.scores[k]; });
        delete G.runs['4x100'];
        try {
          const h = JSON.parse(localStorage.getItem(HIST) || '[]');
          // (1794011132000 : fin du deploiement de l'allure du relais, 07/11/2026 00:25 UTC)
          localStorage.setItem(HIST, JSON.stringify(h.filter(e => !(e && e.r === '4x100' && e.d < 1794011132000))));
        } catch (e) { /* historique illisible : rien a retirer */ }
        G.relaisAllure = true;
        save();
      }
      N.setLang(d.lang || N.detect());
    } catch (e) { N.setLang(N.detect()); }
  }
  function save() {
    try {
      localStorage.setItem(SAVE, JSON.stringify({
        scores: G.scores, runs: G.runs, furthest: G.furthest,
        relaisAllure: !!G.relaisAllure,
        lang: N.getLang()
      }));
    } catch (e) { }
  }
  // Historique personnel : toutes les courses terminees, pas seulement celles
  // qui entrent au classement. Le TOP 500 ne garde qu'un chrono par joueur et
  // par epreuve, le meilleur ; tout le reste de ce qu'on a couru disparaissait
  // sans laisser de trace. Garde ici, sur l'appareil, et plafonne.
  const HIST = 'sprinter_history';
  const HIST_MAX = 300;
  function recordHistory(t) {
    if (t == null) return;
    try {
      const h = JSON.parse(localStorage.getItem(HIST) || '[]');
      h.unshift({ r: G.raceKey, t: Math.round(t * 100) / 100,
                  m: G.mode, l: G.levelIdx, d: Date.now() });
      if (h.length > HIST_MAX) h.length = HIST_MAX;
      localStorage.setItem(HIST, JSON.stringify(h));
    } catch (e) { /* stockage plein ou refuse : l'historique n'est pas vital */ }
    // ...puis au serveur, pour que l'historique suive d'un appareil a l'autre.
    try { G.onRaceRecorded && G.onRaceRecorded(G.raceKey, t, G.mode, G.levelIdx); }
    catch (e) { /* le local est deja ecrit, on n'en fait pas un echec */ }
  }
  function raceHistory() {
    try { return JSON.parse(localStorage.getItem(HIST) || '[]'); }
    catch (e) { return []; }
  }

  const skey = i => G.raceKey + ':' + i;
  function levelScores(i) { return G.scores[skey(i)] || []; }
  function recordTime(i, t) {
    const a = (G.scores[skey(i)] || []).concat([Math.round(t * 100) / 100]);
    a.sort((x, y) => x - y); a.length = Math.min(10, a.length);
    G.scores[skey(i)] = a;
    const p = a.indexOf(Math.round(t * 100) / 100);
    return p < 0 ? null : p + 1;
  }
  function recordRun(t) {
    // (les tables du depart n'ont que les six epreuves de plein air : la salle et les autres y entrent ici)
    const a = (G.runs[G.raceKey] || []).concat([Math.round(t * 100) / 100]);
    a.sort((x, y) => x - y); a.length = Math.min(10, a.length);
    G.runs[G.raceKey] = a;
    const p = a.indexOf(Math.round(t * 100) / 100);
    return p < 0 ? null : p + 1;
  }

  // Aux Jeux mondiaux, le plateau n'est plus invente : ce sont les sept
  // meilleurs chronos mondiaux de la discipline, tires du TOP 500 par course.
  //
  // Trois regles. Un joueur peut occuper plusieurs lignes du tableau, il ne
  // prend qu'un seul couloir — on descend alors chercher le suivant. Le nom du
  // joueur lui-meme est retire, sinon il courrait contre son propre fantome
  // homonyme. Et s'il n'y a pas encore sept noms au tableau, on complete avec
  // les adversaires maison, sans doublon.
  const MONDIAUX = 4;
  function myNameKey() {
    try { return (localStorage.getItem('sprinter_player_name') || '').trim().toLowerCase(); }
    catch (e) { return ''; }
  }
  function mondiauxNames() {
    const base = LEVELS[MONDIAUX].names;
    const top = (G.topNames && G.topNames[G.raceKey]) || [];
    const mine = myNameKey();
    const seen = new Set(), out = [];
    for (const n of top) {
      const k = String(n).trim().toLowerCase();
      if (!k || k === mine || seen.has(k)) continue;
      seen.add(k); out.push(n);
      if (out.length === base.length) return out;
    }
    for (const n of base) {
      const k = n.trim().toLowerCase();
      if (k === mine || seen.has(k)) continue;
      seen.add(k); out.push(n);
      if (out.length === base.length) break;
    }
    return out;
  }

  /**
   * Est-on arrive SOUS le niveau qu'il faut pour gagner ici ?
   *
   * On compare le chrono de la course precedente aux cotes de l'etape ou l'on
   * entre. Le seuil est la borne HAUTE de la fourchette, c'est-a-dire le plus
   * lent des adversaires : y etre superieur, c'est n'avoir battu aucun d'eux
   * au tour precedent — un « en dessous du niveau » qui ne se discute pas. La
   * borne basse aurait demande de battre le meilleur, ce qu'aucun plateau
   * anterieur ne permet vraiment de prouver.
   *
   * On ne compare que des courses COMPARABLES. En championnat la question ne
   * se pose pas : les six etapes se courent sur la meme distance. En one shot,
   * l'epreuve precedente peut etre un 400 m avant un 100 m, et un chrono de
   * 43 s dirait n'importe quoi — on renonce alors, et le stade reste celui de
   * la finale.
   */
  // LA 3D COURT A L'ECHELLE DES RECORDS DU MONDE, LA 2D GARDE SES TEMPS D'AVANT (l'auteur, 29/10) : plafond, allure
  // du joueur et conversion des adversaires (sprinter-core.js) ne valent qu'en rendu 3D — `?rendu=2d` (GameCanvas) les ote.
  // (le meme choix que GameCanvas.tsx : la 3D a tout le monde a son heure, canal.ts TROIS_D_OUVERTE)
  const TROIS_D = import.meta.env.VITE_CANAL === 'test' || (typeof __LANCEMENT_3D__ === 'number' && Date.now() >= __LANCEMENT_3D__);
  const RENDU_3D = (() => {
    try { const r = new URLSearchParams(location.search).get('rendu'); return r === '3d' || (TROIS_D && r !== '2d'); }
    catch (e) { return false; }
  })();
  function enTroisD(table, cle) { return RENDU_3D ? table[cle] : undefined; }

  // DIFFICULTE RELEVEE (l'auteur, 07/11 : « trop lent », et la salle n'a pas la base du plein air). En 3D, chaque
  // niveau est le chrono que le joueur fait a une cadence donnee, mesure sur CE moteur et pour CHAQUE epreuve (salle et
  // haies comprises, chacune sa courbe et son record) : niveau 1 battu a 8 appuis/s, 2 a 10, 3 a 13, 4 a 16, 5 a 19,
  // ZEZE a 24 ; l'adversaire le plus lent du niveau est le chrono a la cadence du palier d'en dessous (7 / 8,5 / 10,5 /
  // 13 / 15 / 20). Chronos 3D finaux, en secondes. Aux haies la courbe plafonne vers 15 appuis/s (l'appel commande) :
  // les niveaux 4 a 6 du 110 m haies et du 60 m haies hommes sont lisses a la main pour garder un ecart entre eux.
  // RETOUCHE DE L'AUTEUR (07/11) : niveaux 1, 3, 5 et ZEZE du 60, 100, 200, 400 et 400 m salle donnes a la main ; le
  // niveau 4 est pose entre le 3 et le 5. Le 200 m salle et les haies gardent la mesure.
  // Remesurer (tools/records-du-monde-test.mjs, fonctions parfait / haiesJouees) si ALLURE_DU_JOUEUR ou la physique change.
  const PLATEAUX_3D = {
    '60':   [[8.57, 10.41], [7.76, 8.31], [7.30, 7.67], [7.12, 7.30], [6.99, 7.12], [6.89, 6.99]],
    '100':  [[12.56, 14.95], [11.14, 12.03], [10.64, 11.02], [10.45, 10.64], [10.35, 10.45], [10.05, 10.30]],
    '200':  [[23.75, 27.63], [21.09, 22.59], [20.52, 20.96], [20.40, 20.52], [20.20, 20.40], [19.90, 20.20]],
    '400':  [[50.27, 57.85], [45.84, 47.58], [45.70, 45.90], [45.50, 45.75], [45.30, 45.60], [45.00, 45.20]],
    '200s': [[27.35, 32.02], [23.13, 25.77], [21.66, 22.69], [21.19, 21.66], [20.91, 21.31], [20.64, 20.84]],
    '400s': [[56.64, 65.33], [48.79, 53.55], [47.60, 48.27], [47.45, 47.75], [47.20, 47.60], [46.90, 47.20]],
    '100h': [[16.04, 18.39], [13.86, 15.33], [12.99, 13.54], [12.79, 12.99], [12.58, 12.79], [12.45, 12.55]],
    '110h': [[16.64, 19.10], [14.54, 15.20], [14.05, 14.31], [13.45, 14.05], [13.25, 13.45], [13.10, 13.25]],
    '400h': [[51.69, 56.38], [49.45, 50.86], [48.66, 49.45], [48.22, 48.66], [47.56, 48.22], [47.27, 47.56]],
    '60h':  [[9.60, 11.00], [8.58, 9.16], [7.95, 8.15], [7.76, 7.95], [7.62, 7.76], [7.40, 7.55]],
    '60hf': [[10.36, 12.21], [8.82, 9.87], [8.47, 8.79], [8.32, 8.47], [8.11, 8.32], [7.90, 8.11]],
    // Le relais, mesure avec tools/relais-simulation.mjs (quatre relayeurs a la meme cadence, allure du 100 m comme en
    // jeu, meilleurs placement et depart, passages parfaits). Les passages plafonnent le haut ; la simulation n'a pas
    // tenu au-dela de 20 appuis/s : ZEZE est estime juste sous les 39,22 s de 20 appuis/s.
    '4x100': [[48.37, 54.75], [40.90, 45.70], [39.96, 40.29], [39.50, 39.96], [39.25, 39.50], [38.95, 39.22]],
  };
  // Le reste (2D par ?rendu=2d) : les tables d'origine, -10 % aux niveaux 1 a 5 et -3 % aux ZEZE.
  const DURCI = [0.90, 0.90, 0.90, 0.90, 0.90, 0.97];
  function plateauDuNiveau(R, i) {
    const p3 = RENDU_3D && PLATEAUX_3D[R.key] && PLATEAUX_3D[R.key][i];
    // buildLevel multiplie le tirage par CONVERSION_ADVERSAIRES en 3D : on la retire ici pour tomber sur le chrono vise.
    if (p3) { const c = K.CONVERSION_ADVERSAIRES[R.key] || 1; return [p3[0] / c, p3[1] / c]; }
    const r = R.ranges && R.ranges[i];
    const k = DURCI[i] || 1;
    return r ? [r[0] * k, r[1] * k] : undefined;
  }

  function enDessousDuNiveau(R, idx) {
    const s = G.runSplits;
    if (!s || !s.length) return false;
    if (G.mode === 'oneshot' && G.shotRaces[G.shotIdx - 1] !== G.raceKey) return false;
    const precedent = s[s.length - 1];
    const bornes = plateauDuNiveau(R, idx);
    if (precedent == null || !bornes) return false;
    return precedent > bornes[1] * (enTroisD(K.CONVERSION_ADVERSAIRES, R.key) || 1);
  }

  // --- mise en place d'une course ------------------------------------
  /* ----------------------------------------------------------- le depart */

  /**
   * DEUX DEPARTS, UN PAR CANAL.
   *
   * Les deux partent au DECOMPTE : trois secondes, un signal au bout. Le jeu
   * publie marque chaque seconde d'un bip. Le canal de test y ajoute le
   * STARTER, cale sur le meme chiffre : « a vos marques » au 3, « pret » au 1,
   * le coup de pistolet au signal — et, sur la pelouse, le prof d'ecole a la
   * competition scolaire, le juge en blanc ensuite. L'essai d'un starter qui
   * tirait quand il voulait, entre trois et dix secondes, est abandonne : le
   * depart est toujours le 3, 2, 1.
   *
   * La forme compte : ecrite ainsi, la condition se replie a la compilation
   * publique, et tout ce qui pend au starter — sa voix de synthese, le juge
   * de depart sur la pelouse — sort du build au lieu d'y voyager en silence.
   * Voir DEPART_STARTER dans game/canal.ts, qui dit la meme chose du cote
   * moderne, et l'en-tete de ce fichier-la pour le pourquoi de cette forme.
   */
  const STARTER = import.meta.env.VITE_CANAL === 'test';

  /** Le decompte du jeu publie : trois secondes, et le joueur les connait. */
  const DECOMPTE = 3;

  // LE DEPART EST TOUJOURS CALE SUR LE 3, 2, 1.
  //
  // Le canal de test avait essaye un starter qui tirait quand il voulait,
  // entre trois et dix secondes apres « a vos marques ». L'essai s'arrete la,
  // a la demande : le joueur part sur le decompte, partout. Le starter reste
  // sur la pelouse de la version de test, mais il suit le chiffre — « a vos
  // marques » au 3, « pret » au 1, le coup au signal.
  function tirerLeDepart() {
    return DECOMPTE;
  }

  /**
   * POSE LE DEPART : ou tombent les deux commandes, et le coup.
   *
   * `secondes` est le temps qui reste jusqu'au pistolet. Seul, c'est le
   * decompte (voir tirerLeDepart). En direct et en relais, c'est la SALLE qui
   * l'annonce et il n'est pas negociable : le coup doit tomber a la meme
   * milliseconde sur tous les telephones, sinon ce n'est plus la meme course.
   *
   * `graine` rendait reproductible une tenue tiree au sort ; les commandes
   * tombent maintenant sur le 3 et sur le 1, identiques sur tous les
   * telephones, et elle n'est plus lue. Les salles la passent toujours.
   *
   * LE DECOMPTE NE CHANGE PAS DE FORME. `countT` monte toujours jusqu'a 3, et
   * 3 reste le coup de pistolet ; c'est son POINT DE DEPART qui bouge. Tout ce
   * qui lit ce nombre ailleurs — la presentation suspendue a -99, le tableau
   * de course, la camera — continue de le lire comme avant.
   */
  function poserLeDepart(secondes, graine) {
    G.depart = dessinerLeDepart(secondes, graine);
    G.pistoletA = null;      // seule une salle en donne la date (liveDepart)
    G.countT = 3 - Math.max(0, Number(secondes) || 0);
    return G.depart;
  }

  /**
   * Le dessin d'un depart, sans le poser : sa longueur et sa tenue.
   *
   * Le tutoriel s'en sert pour faire repeter le vrai depart sans toucher a
   * l'etat du jeu — c'est un exercice, pas une course.
   */
  function dessinerLeDepart(secondes, graine) {
    const d = Math.max(0, Number(secondes) || 0);
    // Sur le decompte : « a vos marques » quand le 3 s'affiche, « pret »
    // quand c'est le 1. Une salle en direct peut annoncer un depart plus
    // lointain — le chiffre compte alors depuis plus haut, et les deux
    // commandes tombent toujours sur le 3 et sur le 1. `graine` ne sert plus :
    // il n'y a plus de tenue a tirer au sort.
    void graine;
    const duree = Math.min(d, DECOMPTE);
    return { duree, tenue: Math.min(1, duree), dit: 0 };
  }

  /**
   * LE STARTER, D'UNE IMAGE A L'AUTRE.
   *
   * `annoncerLeDepart` l'appelle a chaque tour de boucle, sur le canal qui
   * l'essaie ; il dit ce qu'il a a dire quand l'heure est venue, et se tait le
   * reste du temps. Rend 1 ou 2 quand il vient de parler, pour qui voudrait
   * s'en servir.
   */
  function starterParle() {
    const d = G.depart;
    if (!d) return 0;
    if (d.dit < 1 && G.countT >= 3 - d.duree) {
      d.dit = 1; Audio_.starter('marques'); return 1;
    }
    if (d.dit < 2 && G.countT >= 3 - d.tenue) {
      d.dit = 2; Audio_.starter('pret'); return 2;
    }
    return 0;
  }

  /**
   * LE DEPART, D'UNE IMAGE A L'AUTRE, DANS L'UNE OU L'AUTRE VERSION.
   *
   * La boucle appelle ceci a chaque tour pendant le compte, avec la valeur
   * qu'avait `Math.floor(G.countT)` AVANT l'increment : c'est ce qui permet
   * de reconnaitre le passage d'une seconde a la suivante sans tenir un
   * compteur de plus.
   *
   * Chaque seconde franchie vaut un bip — il dit dans combien de temps le
   * signal tombe, ce qui est toute la fonction d'un decompte. Quand le
   * starter est la, ses deux commandes tombent sur le 3 et sur le 1 et y
   * remplacent le bip ; le 2 garde le sien.
   */
  function annoncerLeDepart(avant) {
    // Au starter, sa voix prend la place du bip au 3 et au 1 ; le 2 garde son
    // bip. Le rythme du decompte s'entend donc toujours, seconde par seconde.
    // (un depart DEBOUT — la nuit du molosse, `G.departDebout` — n'a pas de
    // starter : on fuit, on ne s'aligne pas ; le decompte seul, en bips)
    const dit = STARTER && !G.departDebout ? starterParle() : 0;
    if (!dit && Math.floor(G.countT) !== avant && G.countT < DECOMPTE) Audio_.sfx('beep');
    return dit;
  }

  /**
   * LE COUP DE PISTOLET — ou le signal, selon qui donne le depart.
   *
   * Au starter : le son, l'eclair du canon, la secousse. L'eclair n'est pas un
   * ornement — un telephone tenu a bout de bras dans le bruit, et c'est l'oeil
   * qui part en premier, comme sur une piste ou le juge de depart leve son
   * pistolet bien en vue.
   *
   * Au decompte, c'est le signal seul, sans eclair ni secousse : rien n'est
   * parti d'un canon, et un ecran qui tremble sur un bip ne raconterait rien.
   */
  function coupDePistolet() {
    // Un depart debout n'a ni blocs ni canon : le signal seul.
    if (G.departDebout) { Audio_.sfx('go'); return; }
    // Huit paires de pointes qui lachent les blocs en meme temps : c'est la
    // seule image de la course ou toute la piste bouge d'un coup, et elle ne
    // durait rien. La poussiere du depart la tient un demi-seconde.
    if (PREM() && G.track && G.runners) PREM().depart(theme(), G.runners, G.track);
    if (!STARTER) { Audio_.sfx('go'); return; }
    Audio_.starter('feu');
    G.flash = 0.45; G.shake = 0.4;
    if (G.depart) G.depart.dit = 3;
  }

  function buildLevel(idx, retourSaut = false) {
    // Un index hors du tableau ne doit pas faire tomber le jeu, et le cas
    // n'est pas theorique : les stades hors serie n'existent que sur le canal
    // de test, et un defi enregistre la-bas porte son index avec lui. Ouvert
    // dans la version publique, cet index designerait un stade absent — on
    // court alors au stade olympique plutot que sur un ecran noir.
    // (MONDIAUX est l'etape olympique. Ce repli visait un OLYMPIC qui n'a
    // jamais ete declare : il aurait leve une erreur au lieu de replier.)
    if (!LEVELS[idx]) idx = MONDIAUX;
    G.levelIdx = idx;
    // Aucun reste du plan serre d'une presentation interrompue — ni de celui
    // d'un cri de Meba-Mickael (engine.ts, applaudir).
    G.zoomPres = 1; G.presPousse = 0; G.presDepuis = 0;
    if (G.viseCamera && G.viseCamera.cri) G.viseCamera = null;
    const lvl = LEVELS[idx], R = G.race;
    // L'ALLURE DE L'EPREUVE, posee ici et nulle part ailleurs : c'est le seul
    // passage par lequel toutes les courses entrent — carriere, one-shot,
    // defi, direct, relais, haies. Voir FOULEE_DES_EPREUVES dans
    // sprinter-core.js : le cent et le deux cents courent en veloce, tout le
    // reste dans la foulee tenue.
    K.poserLAllure(R && R.key);
    // Deux decors pour une meme etape : lequel se decide en arrivant, sur le
    // chrono de la course precedente (voir enDessousDuNiveau).
    if (lvl.stades) {
      lvl.theme = enDessousDuNiveau(R, idx) ? lvl.stades.enDessous : lvl.stades.aNiveau;
    }
    // Un stade hors serie porte son propre plateau : les `ranges` d'une
    // epreuve sont alignees sur les six etapes du championnat, et il n'en est
    // pas une.
    //
    // UNE EPREUVE ABSENTE DU PLATEAU NE FAIT PAS TOMBER LA COURSE. Les stades
    // hors serie ont ete ecrits pour le sprint : un 110 m haies choisi au
    // Danube lisait `plateau['110h']`, qui n'existe pas, et la construction
    // tombait. On court alors au plateau olympique de l'epreuve, comme un
    // index hors du tableau court au stade olympique.
    // Une marche de la carriere d'athlete peut porter ses chronos (game/athlete/regles.ts).
    const impose = G.reglagesJoueur && G.reglagesJoueur.plateau;
    const [lo, hi] = (impose && impose[R.key]) || (lvl.plateau && lvl.plateau[R.key]) || plateauDuNiveau(R, idx) || plateauDuNiveau(R, MONDIAUX);
    // UN CHRONO FIXE, pour qui en a un. Un athlete reel qu'on vient defier
    // (voir `cibles`, STADES_HORS_SERIE) court le meme temps a chaque
    // tentative : sans cela, « le battre » dependrait du tirage.
    const cibles = (lvl.cibles && lvl.cibles[R.key]) || null;
    G.track = new Track(R);
    // (la face du tapis est a 26,07 m de la ligne, salle-3d.ts ; le coureur s'y arrete les mains devant)
    // (pas de tapis dehors : au Village de l'Etoile, le 60 m finit sur la piste, comme un 100 m)
    K.Runner.prototype.tapis = R.salleDroite && RENDU_3D && lvl.cle !== 'noel' ? 25.7 : null;
    K.Runner.prototype.tapisRecord = K.RECORDS_DU_MONDE[R.key] || null;
    // (le poing du vainqueur apres le tapis — Runner.apresLigne : ouvert a tous le 09/12/2026, l'auteur)
    K.Runner.prototype.feteAuTapis = true;
    G.runners = [];
    // LE COULOIR TIRE AU SORT SUR L'ANNEAU COUVERT (« le couloir 6 a plus de montee, le couloir 1 un angle
    // plus serre », l'auteur, 27/10) : chaque couloir s'y court autrement — le joueur n'est plus toujours au 4
    const monCouloir = G.track.salle ? Math.floor(K.alea() * G.track.lanes) : 3;
    const record = enTroisD(K.RECORDS_DU_MONDE, R.key) || null;   // (le plafond de l'epreuve, sprinter-core.js)
    const pl = new Runner('TOI', monCouloir, { isPlayer: true, maxSpeed: R.maxSpeed,
      best: R.best, total: G.track.total, record, allure: enTroisD(K.ALLURE_DU_JOUEUR, R.key) });
    pl.cadenceLancee = true;   // (C.CADENCE_LANCEE : les haies l'otent, haies-pas.js)
    // la piste couverte : la montee et la descente des virages releves (Track.accelPente)
    if (G.track.salle) { const T = G.track; pl.pente = (s, v) => T.accelPente(s, pl.lane, v); pl.bouscule = bousculade; }
    // LE CORPS DE L'ATHLETE DE LA CARRIERE (game/athlete/) : ses stats, son
    // materiel et sa forme reglent sa vitesse de pointe, sa poussee, ce qu'il
    // perd entre deux appuis et son risque de faux pas. Des coefficients
    // proches de 1 : c'est toujours la frequence des appuis qui fait la course.
    // Pose par le mode avant `startOneShot`, retire au retour a l'accueil.
    if (G.reglagesJoueur) {
      const rj = G.reglagesJoueur;
      pl.maxSpeed *= rj.vitesse || 1;
      pl.coefBoost = rj.boost || 1;
      pl.coefDrag = rj.drag || 1;
      pl.coefChute = rj.chute || 1;
      // et son apparence, choisie a la creation (game/athlete/apparence.ts)
      if (rj.look) pl.look = rj.look;
    }
    G.player = pl; G.runners.push(pl);
    let best = 1e9;
    const names = idx === MONDIAUX ? mondiauxNames() : lvl.names;
    // l'anneau couvert n'a que six couloirs : cinq adversaires autour du joueur (couloir 4, tire au sort en salle)
    (G.track.lanes < C.LANE_COUNT ? names.slice(0, G.track.lanes - 1) : names).forEach((n, i) => {
      // Seme pendant un defi : c'est CE tirage qui decide du plateau — qui
      // court a cote de toi, et en combien. Le laisser au hasard rendrait deux
      // defis « identiques » incomparables.
      // Le tirage se fait meme pour un chrono fixe : le sauter decalerait la
      // suite, et les autres couloirs d'un defi seme changeraient de temps.
      const tire = lo + K.alea() * (hi - lo);
      const t = (cibles && cibles[n] ? cibles[n] : tire) * (enTroisD(K.CONVERSION_ADVERSAIRES, R.key) || 1);
      const lane = i < monCouloir ? i : i + 1;
      const r = new Runner(n, lane, { target: t, maxSpeed: R.maxSpeed,
        total: G.track.total, pool: lvl.pool, record, allure: 1 / (enTroisD(K.CONVERSION_ADVERSAIRES, R.key) || 1) });
      if (r.target < best) { best = r.target; G.champion = n; G.championTime = r.target; }
      G.runners.push(r);
    });
    G.parts = [];
    // La poussiere et les eclats de la course precedente ne traversent pas le
    // noir entre deux courses : ils sont poses dans LE MONDE, et le monde
    // vient d'etre reconstruit — un autre stade, parfois une autre piste.
    if (PREM()) { PREM().viderPoussiere(); PREM().viderFlashs(); }
    G.rafaleTiree = false;
    G.elapsed = 0; G.shake = 0; G.flash = 0;
    // Le depart de CETTE course : sa longueur, et l'heure de ses deux
    // commandes. Le direct et le relais le reposeront sur l'heure annoncee par
    // leur salle — voir liveDepart.
    poserLeDepart(tirerLeDepart());
    // Le depart debout est l'affaire d'un mode (la nuit du molosse le pose
    // apres la construction) : toute course neuve repart des blocs.
    G.departDebout = null;
    // LES ATTITUDES D'AVANT LE DEPART (02/10, voir pose et engine.ts) :
    // chaque coureur tire les deux siennes, et son decalage. Math.random et
    // non K.alea : le tirage seme d'un defi decide du plateau, il ne doit
    // rien savoir de ce qui ne se voit qu'a l'image. L'attente elle-meme est
    // reposee par le moteur (`attitudesFaites`), et le cri d'une course
    // precedente ne doit pas la couvrir.
    G.attitudesFaites = false; G.attT = 0; G.avantDepart = null;
    // L'attente du stade repart de zero (voir stadeEnPreparation, engine.ts).
    G.attenteStade = 0; G.attenteImages = 0; G.enPreparation = false;
    for (const r of G.runners) {
      const k1 = Math.floor(Math.random() * 6);
      r.attitudes = [k1, (k1 + 1 + Math.floor(Math.random() * 5)) % 6];
      r.attDecal = Math.random() * 10;
      r.attitudeW = 0;
    }
    G.stumbleFlash = 0; G.acc = 0;
    G.reactFlash = G.transFlash = G.falseFlash = G.gesteFlash = 0; G.geste = null;
    G.reactShown = G.transShown = false;
    G.falseOut = false; G.falseOutT = 0;
    G.paused = false;
    // Toute course neuve efface le rejeu. Le drapeau est pose APRES l'armement
    // par `champ-rejeu`, si bien qu'une course ordinaire lancee ensuite le
    // trouve eteint : sans cela, un rejeu regarde une fois laisserait le
    // joueur pilote par la machine pour toutes les courses suivantes.
    G.rejeu = false; G.rejeuFini = false;
    // Et le championnat en direct : un carton rouge ne suit pas le joueur dans
    // sa course suivante.
    G.champDirect = false; G.spectateur = false; G.suivi = null; G.rappel = null;
    // Et le defi de la demi : `defi-demie` le pose APRES startLive, comme le
    // rejeu. Une course lancee ensuite le trouve eteint, et son ecran de fin
    // n'est pas celui du defi.
    G.defiDemie = null;
    // nouvelle course : on repart sur une trace vierge
    G.recTrace = []; G.recNext = 0; G.ghost = null;
    // Et sur une piste sans adversaire en direct.
    //
    // La table ne mourait qu'a l'accueil. Une course lancee juste apres une
    // course en direct — RECOMMENCER, un defi, un fantome — heritait donc de
    // la table de la precedente, et stepGhost prend cette branche des qu'elle
    // n'est pas vide : le fantome qu'on venait d'armer n'etait jamais avance,
    // et la camera suivait un coureur qui n'est plus sur la piste. Les deux
    // chemins du direct la reinstallent juste apres buildLevel — voir
    // armLives et armLive.
    G.lives = null;
    G.fictifs = null;
    const p0 = G.track.pos(0, 3);
    G.camX = p0[0]; G.camY = p0[1];
    // CE QU'UN AUTRE JEU AJOUTE A LA PISTE. Les haies se posent ici, a chaque
    // course construite, quel que soit le chemin qui l'a construite — carriere,
    // one-shot, defi ou direct. Le moteur ne sait pas qu'elles existent : c'est
    // game/jeux.ts qui pose ce crochet.
    if (G.apresConstruction) G.apresConstruction(retourSaut);
  }

  function queueCuts(kinds, after) {
    G.cutAfter = after; G.cutQueue = kinds.slice(); G.sortie = null; nextCut();
  }

  // LE SACRE NE COUPE PAS SUR LE GENERIQUE : IL S'Y FOND.
  //
  // Les cinematiques du jeu se succedent par une coupe — l'une s'arrete, la
  // suivante commence a l'image d'apres — et c'est tres bien pour toutes sauf
  // une. Entre la scenette du sacre (« L'ETRE LE PLUS RAPIDE ») et le
  // generique, la jointure s'entend autant qu'elle se voit : le morceau part a
  // cet instant precis. Une coupe franche y arrivait comme un raccord manque —
  // la scenette disparaissait d'un coup, la nuit tombait d'un coup, et la
  // premiere note tombait sur une image deja changee.
  //
  // Les deux se croisent donc pendant CUT_CROISEMENT secondes : le generique
  // demarre — sa nuit monte, sa musique part — pendant que le sacre s'efface
  // par-dessus. Ce qui reste du sacre tient dans G.sortie : son coureur, son
  // texte, et l'opacite qui lui reste. La boucle le fait vieillir (engine.ts),
  // le canvas et l'ecran de cinematique le lisent.
  //
  // LE SACRE N'EST PAS ALLONGE POUR AUTANT : il bascule un croisement plus
  // tot, et dure au total exactement ce qu'il durait avant.
  const CUT_DUREE = 15.4, CUT_CROISEMENT = 2;

  function nextCut() {
    const precedent = G.cut;
    if (!G.cutQueue.length) {
      G.cut = null; G.sortie = null; G.skipArm = 0; G.state = G.cutAfter; return;
    }
    const kind = G.cutQueue.shift();
    // Le seul fondu enchaine du jeu. Partout ailleurs, G.sortie retombe a
    // nul : une cinematique passee ne doit pas trainer sur la suivante.
    G.sortie = (kind === 'ending' && precedent && precedent.kind === 'champion')
      ? { kind: precedent.kind, lines: precedent.lines, man: precedent.man,
          name: precedent.name, t: precedent.t, age: 0, a: 1,
          duree: CUT_CROISEMENT }
      : null;
    let lines, man;
    if (kind === 'ending') {
      // LE GENERIQUE. Une seule variante, et le tour d'honneur plutot que le
      // salut fige du sacre : cette scene-la dure une chanson entiere, et un
      // coureur immobile pendant deux minutes serait une photographie.
      lines = CUT_ENDING[0][N.index()].slice();
      man = { look: PLAYER_LOOK, stride: 0, v: G.race.maxSpeed * 0.30,
              maxSpeed: G.race.maxSpeed, fallAnim: 0, celebrate: 1 };
    } else if (kind === 'champion') {
      lines = pickLang(CUT_CHAMPION).slice();
      man = { look: PLAYER_LOOK, stride: 0, v: G.race.maxSpeed * 0.18,
              maxSpeed: G.race.maxSpeed, fallAnim: 0, celebrate: 1 };
    } else {
      const tbl = kind === 'intro' ? CUT_INTRO : (kind === 'taunt' ? CUT_TAUNT : CUT_DEFEAT);
      // UNE CINEMATIQUE QUI N'EXISTE PAS SE PASSE, ELLE NE FAIT PAS TOMBER LE
      // JEU. Ces trois tables sont alignees sur les six ETAPES du championnat ;
      // les stades hors serie n'y ont pas d'entree, et c'est normal — on y
      // entre par le one-shot, qui ne demande aucune cinematique. Mais un
      // index voyage : un defi enregistre sur le canal de test porte le sien,
      // et `buildLevel` se garde deja contre exactement ce cas. Sans cette
      // ligne, le meme index ouvrait ici sur un `undefined` et la partie
      // s'arretait au lieu de simplement enchainer sur la course.
      if (!tbl[G.levelIdx]) return nextCut();
      const first = (G.champion || 'Le favori').split(' ')[0];
      lines = pickLang(tbl[G.levelIdx]).map(s => s.split('{n}').join(first));
      man = { name: G.champion || '',
              look: ZEZE[G.champion] ||
                    K.lookFor(G.champion || 'X', LEVELS[G.levelIdx].pool),
              stride: 0, maxSpeed: G.race.maxSpeed,
              v: kind === 'intro' ? G.race.maxSpeed : G.race.maxSpeed * 0.22,
              fallAnim: 0, celebrate: kind === 'taunt' ? 1 : 0 };
    }
    G.cut = { kind, t: 0, lines, man, name: G.champion || '' };
    G.skipArm = 0; G.state = 'cut';
  }

  function startRun() {
    G.mode = 'campaign'; G.ghost = null; G.ghostSet = null; G.challenge = null;
    G.etiquette = null;
    G.runTime = 0; G.runSplits = []; G.runRank = null; G.runTraces = [];
    G.runId = nouveauParcours(); G.runContinues = 0; G.runPubs = 0; G.runPieces = 0;
    startLevel(0);
  }
  // LA TOUTE PREMIERE COURSE PART SANS CINEMATIQUE (game/premiers-pas.ts) : un
  // joueur qui ouvre le jeu pour la premiere fois n'a encore rien touche, et
  // quinze secondes de presentation avant sa premiere foulee etaient quinze
  // secondes de plus pour fermer l'onglet. Les etapes suivantes la gardent.
  function startLevel(i) { buildLevel(i); queueCuts(G.premiereCourse && i === 0 ? [] : ['intro'], 'count'); }

  // Un identifiant par carriere, que le serveur accepte (lettres, chiffres,
  // tirets, 8 a 64). Il ne sert qu'a compter les Continue de CETTE carriere.
  function nouveauParcours() {
    try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* pas de crypto */ }
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }

  // LE CONTINUE : repartir de l'etape perdue, et non de la premiere.
  //
  // Le parcours garde tout ce qu'il a gagne — chronos des etapes passees,
  // leurs traces, le cumul — et recourt l'etape ou il est tombe. La course
  // perdue n'entre pas au cumul, comme avant : seul ce qu'on gagne y entre.
  // Le paiement se fait AVANT, cote serveur (game/pieces.ts) ; le moteur ne
  // sait rien des pieces, il compte seulement qu'un Continue a eu lieu.
  function continuerCarriere(parPub) {
    if (G.mode !== 'campaign' || G.state !== 'over') return false;
    if (parPub) G.runPubs += 1; else G.runContinues += 1;
    startLevel(G.levelIdx);
    return true;
  }

  // Retour a l'accueil. On repasse en carriere et on oublie l'adversaire :
  // sans ca un defi termine resterait actif sur la course suivante.
  function goHome() {
    // La revanche ne concerne qu'une course : de retour a l'accueil, le nom
    // de celui a qui renvoyer le code n'a plus rien a designer.
    G.revanche = null; G.revancheId = null; G.revancheMs = 0;
    G.presente = null; G.zoomPres = 1; G.presPousse = 0; G.presBulle = null;
    if (G.viseCamera && G.viseCamera.cri) G.viseCamera = null;
    G.paused = false;
    G.echauffementChamp = false;
    G.defiDemie = null;
    G.falseOut = false;
    G.liveOn = false; G.liveNom = ''; G.liveFin = null; G.liveResultat = null;
    G.liveDuel = null; G.liveMot = null;
    G.lives = null;
    G.photo = null; G.photoFinish = false;
    G.challengeTarget = null;
    G.defiSansCible = null;
    G.challengeTargets = null;
    G.mode = 'campaign';
    G.ghost = null; G.ghostSet = null; G.ghostSplits = [];
    G.ghostName = ''; G.ghostTime = 0; G.challenge = null;
    G.etiquette = null;
    G.shotRaces = []; G.shotIdx = 0;
    G.state = 'title';
    // CE QUI S'EST GREFFE SUR LA COURSE S'EN VA AVEC ELLE.
    //
    // Le crochet est pose par les modes qui ajoutent quelque chose par-dessus
    // une course ordinaire — aujourd'hui la nuit du molosse, qui doit
    // remballer sa bete. On les previent ICI parce que c'est le seul passage
    // que TOUS les chemins de sortie empruntent : le bouton de l'ecran de
    // fin, l'abandon en pleine course, le retour arriere du telephone. Un
    // mode qui rangerait ses affaires depuis son propre bouton les aurait
    // oubliees sur les deux autres chemins — et le 100 m suivant serait parti
    // avec un chien derriere.
    const retourSaut = !!G.sautEnCours;
    if (G.surRetourAccueil) { try { G.surRetourAccueil(); } catch (e) { /* un mode qui tombe ne retient pas le joueur */ } }
    buildLevel(0, retourSaut);
  }

  // --- one-shot : une ou plusieurs epreuves, courues une seule fois -------
  // opts.ghost / opts.challenge permettent de rejouer contre un adversaire.
  function startOneShot(races, opts) {
    opts = opts || {};
    // On retient de quoi refaire EXACTEMENT cette course. Rejouer en
    // reconstruisant les options a la main donnerait une course qui ressemble
    // a la premiere : meme distance, mais plus de fantome, ou un plateau par
    // defaut. Le joueur croirait rejouer et courrait autre chose.
    G.shotOpts = opts;
    G.mode = 'oneshot';
    G.etiquette = opts.etiquette || null;
    // Un one-shot n'a pas de photo-finish : l'adversaire, s'il y en a un, est
    // une trace dont on connait deja chaque centieme.
    G.photo = null; G.photoFinish = false;
    G.shotRaces = races.slice();
    G.shotIdx = 0;
    G.shotLevel = opts.levelIdx == null ? 4 : opts.levelIdx;
    G.runTime = 0; G.runSplits = []; G.runRank = null;
    G.shotTraces = [];
    G.challenge = opts.challenge || null;
    G.ghostSet = opts.ghosts || null;   // une trace par epreuve, si defi
    G.ghostSplits = opts.ghostSplits || [];
    G.ghostName = opts.ghostName || '';
    G.ghostTime = opts.ghostTime || 0;
    // LES REPRISES DE CE ONE SHOT (pub ou pieces apres un faux depart, voir
    // reprendreOneShot) : un identifiant neuf par one shot lance, que le
    // serveur des pieces accepte ([a-zA-Z0-9-]{8,64}), et ses compteurs.
    G.shotRunId = 'os-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    G.shotRepAchats = 0; G.shotRepPubs = 0;
    G.fauxDepartIdx = null;
    startShotRace();
  }

  /**
   * REPRENDRE UN ONE SHOT A L'EPREUVE DU FAUX DEPART (l'auteur, 10/11/2026 :
   * le faux depart se rachete partout, sauf en championnat, par une pub ou des
   * pieces). Les epreuves deja courues gardent leur chrono et leur trace ;
   * celle du faux depart repart, avec le meme plateau, le meme fantome, le
   * meme defi. Ce n'est pas RECOMMENCER, qui repart de zero et seul.
   *
   * Refuse hors one shot, sans faux depart, en direct et en championnat.
   */
  function reprendreOneShot(parPub) {
    if (G.mode !== 'oneshot' || !G.falseOut || G.liveOn || G.champDirect) return false;
    const i = G.fauxDepartIdx;
    if (i == null || i < 0 || !G.shotRaces || i >= G.shotRaces.length) return false;
    if (parPub) G.shotRepPubs = (G.shotRepPubs || 0) + 1;
    else G.shotRepAchats = (G.shotRepAchats || 0) + 1;
    G.runSplits = G.runSplits.slice(0, i);
    G.shotTraces = G.shotTraces.slice(0, i);
    G.runTime = G.runSplits.reduce((t, x) => t + (x || 0), 0);
    G.runRank = null;
    G.falseOut = false; G.falseOutT = 0; G.falseFlash = 0;
    G.fauxDepartIdx = null;
    G.shotIdx = i;
    startShotRace();
    return true;
  }
  function startShotRace() {
    G.raceKey = G.shotRaces[G.shotIdx];
    G.race = RACES[G.raceKey];
    // LA GRAINE SE REPOSE A CHAQUE COURSE, ET C'EST INDISPENSABLE.
    //
    // Un defi se joue autant de fois qu'on veut, et les tentatives doivent se
    // courir sur LE MEME plateau — sinon « seule la meilleure compte » revient
    // a garder le tirage le plus chanceux. Semer une seule fois au depart ne
    // suffit pas : la course consomme le tirage, et la deuxieme tentative
    // repartirait de la ou la premiere s'est arretee, avec d'autres
    // adversaires.
    //
    // `graineCourse` est posee par le jeu quand il entre dans un defi, et
    // retiree quand il en sort. Hors defi elle vaut null, et le tirage reste
    // celui du systeme.
    if (G.graineCourse != null) K.semer(G.graineCourse); else K.desemer();
    buildLevel(G.shotLevel);
    armGhost();
    // pas de cinematique de presentation : le one-shot va droit au but
    queueCuts([], 'count');
  }
  /**
   * RECOMMENCER : lancer une course de plus, tout de suite.
   *
   * Ce n'est pas rejouer la precedente, et la nuance porte tout le reste. La
   * course qui vient de finir garde son chrono ; s'il etait parti dans un
   * duel, il y reste. On en commence simplement une autre, sur les memes
   * epreuves et au meme plateau — ce que le joueur faisait jusqu'ici en
   * repassant par l'accueil, le menu et le mode, soit quatre ecrans pour
   * refaire dix secondes de course.
   *
   * ON REPART SEUL, ET C'EST VOULU. Le defi auquel on repondait est joue,
   * l'adversaire en direct est parti, la revanche est consommee : les
   * rembarquer ferait croire qu'on recourt la meme rencontre. Seule la cible
   * d'un defi survit, parce qu'elle est une intention et non un resultat —
   * qui visait quelqu'un au TOP 500 avant un faux depart le vise encore.
   *
   * Le detour par les options d'origine n'aurait pas convenu ici : pour une
   * course en direct elles ne passent meme pas par startOneShot, et l'on
   * relancerait une salle qui n'existe plus.
   */
  function recommencer() {
    if (G.mode !== 'oneshot' || !G.shotRaces || !G.shotRaces.length) return false;
    G.liveOn = false; G.liveResultat = null; G.liveNom = null; G.liveDuel = null; G.liveMot = null;
    G.photo = null; G.photoFinish = false;
    // La revanche est consommee ici comme partout ailleurs sur ce chemin :
    // RECOMMENCER part sur une course neuve, pas sur une nouvelle tentative
    // de la meme revanche — pour ca, c'est le bouton dedie qui relance
    // startOneShot en laissant G.revancheId intact.
    G.revanche = null; G.revancheId = null; G.revancheMs = 0; G.defiSansCible = null;
    startOneShot(G.shotRaces, { levelIdx: G.shotLevel });
    return true;
  }

  // Faux depart eliminatoire. Reserve au one-shot et au defi : partir avant le
  // signal met fin a la course, comme sur une vraie piste.
  //
  // Ce qui suit depend de qui court. Seul, on peut la reprendre — voir
  // game/reprise. Engage dans un duel, non : le faux depart y est une defaite,
  // pour celui qui recoit le defi comme pour celui qui le renvoie. Les
  // epreuves restantes comptent pour abandon et le duel est perdu — c'est ce
  // que renvoie le vrai : true si l'on vient bien d'eliminer le joueur.
  //
  // EN CARRIERE AUSSI depuis le 3 novembre 2026 : l'etape est perdue, et
  // l'ecran de defaite (OverScreen) propose pieces, pub ou premiere etape.
  // Seule la toute premiere course du joueur (premiers-pas) garde le simple
  // blocage : il n'a encore rien appris du depart.
  function falseStartOut() {
    if (G.falseOut) return false;
    const carriere = G.mode === 'campaign' && !G.premiereCourse && !G.rejeu;
    if (G.mode !== 'oneshot' && !carriere) return false;
    G.falseOut = true; G.falseOutT = 0;
    G.player.jumped = true;
    if (G.mode === 'oneshot') {
      // L'epreuve du faux depart, pour la reprendre contre une pub ou des
      // pieces (reprendreOneShot) : shotIdx est pousse au bout juste apres.
      G.fauxDepartIdx = G.shotIdx;
      while (G.runSplits.length < G.shotRaces.length) G.runSplits.push(null);
      while (G.shotTraces.length < G.shotRaces.length) G.shotTraces.push([]);
      G.shotIdx = G.shotRaces.length;
    }
    G.flash = 1; G.shake = 1.6; G.falseFlash = 2.4;
    Audio_.cue('dirge');
    G.state = 'falseout';
    return true;
  }

  /**
   * Course en direct. On emprunte toute la plomberie du one-shot — chronos,
   * splits, entree au TOP 500, absence de reprise — et on remplace seulement
   * l'adversaire : au lieu d'une trace enregistree, quelqu'un qui court
   * maintenant, a l'autre bout d'une WebSocket.
   *
   * Le depart n'est pas « dans trois secondes » mais « a telle date ». Le
   * decompte est donc cale sur ce que la salle a annonce, converti en temps
   * de jeu : les deux joueurs voient le meme 3-2-1 et partent ensemble, quelle
   * que soit leur latence.
   *
   * @param opts.sansOrdinateur ne garder sur la piste que les vrais partants —
   *   c'est ce que veut la course en direct. Le relais, qui passe par ici
   *   aussi, garde son plateau : une portion courue seule contre le chrono n'a
   *   sinon plus personne autour.
   * @param opts.photoFinish trancher les arrivees serrees sur les chronos
   *   reels, voir suivrePhoto. Seule la course en direct le demande : c'est
   *   elle qui transmet le chrono de chacun a chacun (liveFiniDe). Le relais ne
   *   le fait pas, et une photo qui attend un chrono qui ne viendra jamais
   *   resterait « en cours » jusqu'a la fin de la course.
   */
  function startLive(races, opts) {
    opts = opts || {};
    G.mode = 'oneshot';
    G.etiquette = opts.etiquette || null;
    G.liveOn = true;
    G.liveNom = opts.adversaire || '';
    G.liveFin = null;
    G.liveResultat = null;
    G.photo = null;
    G.photoFinish = !!opts.photoFinish;
    // Par defaut, l'horloge de la course. Le relais pose la sienne apres ceci.
    G.horlogeLive = null;
    // Une revanche ne rejoue pas les points de la course d'avant, ni son mot.
    G.liveDuel = null; G.liveMot = null;
    G.shotRaces = races.slice();
    G.shotIdx = 0;
    G.shotLevel = opts.levelIdx == null ? 4 : opts.levelIdx;
    G.runTime = 0; G.runSplits = []; G.runRank = null;
    G.shotTraces = [];
    G.challenge = null;
    G.ghostSet = null; G.ghostSplits = []; G.ghostName = opts.adversaire || '';
    G.ghostTime = 0;
    G.raceKey = G.shotRaces[0];
    G.race = RACES[G.raceKey];
    buildLevel(G.shotLevel);
    // UNE SERIE DE CHAMPIONNAT : chacun court dans le couloir que le semis
    // lui donne, le joueur compris — ce n'est plus « le 3, chez soi ». Et le
    // faux depart ne se juge plus ici : c'est la salle qui le fait.
    if (opts.championnat) {
      G.champDirect = true;
      const l = opts.monCouloir;
      // Le couloir peint est l'indice plus un : voir indiceDuCouloir.
      if (l >= 1 && l <= NL() && G.player) G.player.lane = l - 1;
    }
    // Un seul chemin, a deux comme a huit.
    //
    // Il y en a eu deux un moment, et cela s'est paye tout de suite : les
    // positions recues etaient routees par identifiant vers une table que le
    // chemin « a deux » ne remplissait pas. L'adversaire restait donc immobile
    // sur la ligne pendant toute la course — dans le mode dont c'est
    // precisement le seul interet.
    // Une liste vide n'est pas une liste absente. Un relais couru seul contre
    // le chrono annonce `autres: []` : lui armer l'adversaire du vieux chemin
    // posait sur la piste un coureur immobile etiquete ADVERSAIRE, contre qui
    // personne ne courait.
    if (opts.autres) armLives(opts.autres);
    else armLive(G.liveNom);
    // Une piste en direct ne se remplit pas : voir retirerOrdinateur.
    if (opts.sansOrdinateur) retirerOrdinateur();
    queueCuts([], 'count');
    // Le decompte reste suspendu tant que la salle n'a pas donne l'heure.
    G.countT = -99;
  }

  /**
   * PLUSIEURS DISTANCES EN DIRECT : la distance `i` du programme, montee pour
   * le pistolet que la salle vient d'annoncer.
   *
   * Le one shot enchaine ses epreuves quand le joueur appuie sur « epreuve
   * suivante » ; en direct, c'est la salle qui donne le depart suivant, a une
   * date, quand tous ceux qui courent encore ont franchi la ligne (voir
   * `peutEnchainer` dans worker/src/salle.js). La piste se remonte comme au
   * premier depart — memes adversaires dans les memes couloirs, sans
   * l'ordinateur — et le decompte reste suspendu jusqu'a liveDepart.
   *
   * @param opts.autres les partants de cette distance : [{ id, nom, couloir }].
   * @returns faux si rien n'est a enchainer (pas en direct, distance hors du
   *   programme) — l'appelant ne donne alors pas de depart.
   */
  function liveEtape(i, opts) {
    opts = opts || {};
    if (!G.liveOn || G.mode !== 'oneshot' || !(i > 0) || i >= G.shotRaces.length) return false;
    // LE DERNIER A FRANCHIR LA LIGNE est encore dans ses metres d'apres-ligne
    // quand la salle annonce la suite : sa distance se clot maintenant, comme
    // elle l'aurait fait quelques secondes plus tard (engine.ts, `slow`).
    if (G.state === 'race' && !G.spectateur && G.player && G.player.finished
        && G.shotIdx === i - 1) {
      for (const r of G.runners)
        if (!r.finished && !r.isPlayer) r.finishTime = r.target + (r.retard || 0);
      finishRace();
    }
    // Une distance qu'on n'a pas courue (un elimine qui regardait) compte vide.
    while (G.runSplits.length < i) G.runSplits.push(null);
    while (G.shotTraces.length < i) G.shotTraces.push([]);
    G.shotIdx = i;
    G.photo = null; G.liveFin = null;
    G.raceKey = G.shotRaces[i];
    G.race = RACES[G.raceKey];
    buildLevel(G.shotLevel);
    armLives(opts.autres || []);
    retirerOrdinateur();
    queueCuts([], 'count');
    G.countT = -99;
    return true;
  }

  /**
   * Une portion de relais.
   *
   * On ne joue PAS un cent metres. La piste est celle du 4x100 — un tour
   * complet, quatre cents metres — et le relayeur y est pose a sa marque. Cela
   * n'a l'air que d'un detail de mise en place, et ce sont trois choses :
   *
   * - les distances n'ont plus a etre traduites. Le moteur compte en metres
   *   absolus depuis le depart, exactement comme la salle. Une portion posee
   *   sur une piste de cent metres obligeait a ajouter la marque a chaque
   *   position sortante, et le troisieme relayeur franchissait sa ligne
   *   d'arrivee a trois cent quinze metres du depart.
   * - le relayeur peut courir jusqu'a la zone suivante. Sur cent metres il
   *   terminait sa course avant d'avoir pu donner le temoin, et le jeu
   *   affichait un ecran de fin au milieu du relais.
   * - la zone de lancement existe. Un receveur ne part pas des blocs : il a
   *   trente metres pour se lancer, et c'est ce que le moteur note a la place
   *   de la poussee. Sans cela, le troisieme relayeur serait juge sur une
   *   phase qu'il a franchie depuis longtemps.
   *
   * @param opts.relais 1 a 4 — le rang de ce coureur.
   * @param opts.marque ou il est pose, en metres absolus.
   * @param opts.autres les temoins adverses : [{ id, nom, couloir }].
   */
  /**
   * LES DEUX MOITIES D'UN COULOIR.
   *
   * Une equipe de relais court dans UN couloir, et les quatre s'y repartissent
   * comme sur une vraie piste : les relayeurs impairs a gauche — cote corde,
   * l'interieur — les pairs a droite. Ce n'est pas decoratif : c'est ce qui
   * fait que le porteur et son receveur se voient arriver l'un a cote de
   * l'autre au lieu de se marcher dessus, et que la main tendue part du bon
   * cote.
   *
   * Les nombres sont des indices de couloir, pas des metres, et ils sont
   * calcules pour que PERSONNE NE DEBORDE. `Track.radius(l)` vaut
   * `R1 + l × 1,22 + 0,20` : la ligne de mesure passe a vingt centimetres du
   * bord interieur, si bien que le couloir l s'etend de l − 0,164 a l + 0,836
   * dans cette unite. Les deux moities sont donc centrees a +0,09 et +0,58,
   * ce qui laisse de chaque cote la demi-largeur d'un coureur avant la ligne
   * blanche.
   */
  const ZONE_RELAIS = 30;          // la zone de transmission, comme au serveur
  /*
   * Les deux moities, en METRES depuis la ligne de mesure du couloir — et non
   * en fractions de couloir. Un couloir fait 1,22 m et sa ligne de mesure
   * passe a 0,20 m du bord interieur : les centres des deux moities tombent
   * donc a 0,305 m et 0,915 m de ce bord, soit +0,105 m et +0,715 m de la
   * ligne. Il reste 0,305 m de chaque cote avant la ligne blanche, de quoi
   * loger un coureur sans deborder.
   */
  const DEMI_GAUCHE = 0.105, DEMI_DROITE = 0.715;
  const demiCouloir = (relais) => (relais % 2 === 1 ? DEMI_GAUCHE : DEMI_DROITE);

  /**
   * Qui porte le temoin, a cet instant.
   *
   * Le dessin le lit sur le coureur lui-meme (`r.temoin`, voir `pose` dans
   * sprinter-core) : un seul l'a en main, et il change de main a chaque
   * transmission. C'est la salle qui tranche, comme pour tout le reste du
   * relais ; l'ecran ne fait que suivre.
   */
  function porteurDuTemoin(rang) {
    for (const r of G.runners) {
      // les equipes adverses ont leur propre temoin (temoinAdverse)
      if (r.relaisRang == null || r.adverse) continue;
      // La main du cote de la camera : de dos, l'autre est masquee par le
      // corps, et un temoin a moitie cache ne raconte rien.
      r.temoin = (r.relaisRang === rang) ? -1 : null;
    }
    // La camera suit le temoin quand je ne l'ai pas (voir cibleRelais).
    G.relaisPorteur = rang;
  }

  /**
   * AU RELAIS, LA CAMERA SUIT LE TEMOIN, PAS SEULEMENT MOI.
   *
   * Elle ne montre qu'une poignee de metres autour de sa cible. Collee au
   * joueur, elle le regardait attendre a sa marque sans rien montrer du
   * porteur qui arrivait, puis le regardait ralentir au bout de sa zone
   * pendant que les coequipiers couraient le reste du relais hors champ
   * (l'auteur, 14/11/2026 : « on ne voit pas les autres participants de
   * notre equipe »). Elle suit donc le porteur tant que ce n'est pas moi, et
   * revient sur moi quand il arrive a ma hauteur : la transmission se joue
   * la, et c'est moi qui tape. Renvoie la distance a viser, ou null hors
   * relais.
   */
  function cibleRelais() {
    if (!G.liveOn || G.raceKey !== '4x100' || !G.player || G.player.relaisRang == null) return null;
    const moi = G.player.relaisRang, p = G.relaisPorteur || 1;
    if (p === moi) return null;
    const porteur = G.runners.find(r => r !== G.player && !r.adverse && r.relaisRang === p);
    if (!porteur) return null;
    // Il arrive sur moi : on cadre entre nous deux, puis sur moi.
    if (p === moi - 1) {
      const ecart = G.player.d - porteur.d;
      if (ecart <= 12) return Math.max(porteur.d, G.player.d - Math.max(0, ecart) * 0.5);
    }
    return porteur.d;
  }

  function armRelayeurs(autres, monRelais) {
    // ON AJOUTE, ON NE REMPLACE PAS. En confrontation, `startLive` vient
    // d'armer les temoins adverses — un par couloir — et remettre la table a
    // zero ici les effacerait tous : les sept autres equipes disparaitraient
    // de la piste tout en figurant au classement d'arrivee.
    if (!G.lives) G.lives = new Map();
    if (!autres || !autres.length) return;
    // Le couloir de l'equipe, en entier : `startRelais` decalera ensuite le
    // joueur local dans sa propre moitie, et deux moities ne s'additionnent
    // pas.
    const monCouloir = Math.round(G.player ? G.player.lane : 3);
    const teinte = couleurCouloir(Math.round(monCouloir));
    for (const a of autres) {
      // Celui qui me precede arrive par l'exterieur, celui qui me suit attend
      // a l'interieur : de mon ecran, l'un entre par derriere et l'autre est
      // devant, du bon cote.
      // Sa moitie de couloir depend de SON rang, pas de sa position par
      // rapport a moi : les quatre ecrans doivent placer les memes coureurs
      // aux memes endroits, sinon la transmission se voit d'un cote et pas
      // de l'autre.
      const r = new Runner(a.nom || '', monCouloir, {
        maxSpeed: G.race.maxSpeed, total: G.track.total, pool: LEVELS[G.levelIdx].pool,
      });
      r.isGhost = true; r.isLive = true; r.relaisRang = a.relais;
      r.demi = demiCouloir(a.relais);
      // Chacun s'arrete au bout de SA zone : le troisieme ne doit pas
      // continuer dans la portion du quatrieme.
      r.relaisFin = a.relais < 4 ? a.relais * 100 + 30 : null;
      // Un relayeur attend a SA marque, pas sur la ligne de depart. Le poser a
      // zero le ferait traverser la piste entiere a la premiere position
      // recue, et le troisieme coureur apparaitrait en train de remonter
      // deux cents metres en une image.
      r.d = Math.max(0, ((a.relais || 1) - 1) * 100);
      r.v = 0;
      r.repere = { couleur: teinte, nom: a.nom || '' };
      G.runners.push(r);
      G.lives.set(a.id, suiviLive(r, 0, { equipier: true }));
    }
  }

  /**
   * LES EQUIPES ADVERSES DU RELAIS (game/relais-adverses.ts). Quatre relayeurs par couloir voisin,
   * chacun dans SA moitie de couloir, attendus a sa marque — comme nos coequipiers (armRelayeurs),
   * mais sans repere ni nom au-dessus de la tete : ce sont des adversaires, ils ne se suivent pas.
   * Leurs positions arrivent par liveDistDe, rejouees depuis une course calculee d'avance.
   */
  // UN MAILLOT PAR EQUIPE : la couleur dit a quelle equipe appartient un relayeur, la silhouette
  // (carnation, gabarit, cheveux) reste celle de chacun. Pas de jaune : c'est la couleur du joueur.
  const MAILLOTS_ADVERSES = [[64, 178, 235], [236, 92, 88], [176, 108, 235], [46, 206, 190],
                             [246, 166, 52], [226, 96, 168], [236, 238, 244], [120, 200, 90]];
  function armerEquipesAdverses(equipes) {
    if (!G.lives) G.lives = new Map();
    const pool = LEVELS[G.levelIdx].pool;
    (equipes || []).forEach((eq, i) => {
      const maillot = MAILLOTS_ADVERSES[i % MAILLOTS_ADVERSES.length];
      for (const a of eq.membres) {
        const r = new Runner('', eq.lane, {
          maxSpeed: G.race.maxSpeed, total: G.track.total, pool,
        });
        r.look = Object.assign({}, K.lookFor(a.nom || a.id, pool), {
          jersey: maillot, shorts: maillot.map(c => Math.round(c * 0.35)),
        });
        r.isGhost = true; r.isLive = true; r.adverse = true; r.relaisRang = a.relais;
        r.demi = demiCouloir(a.relais);
        r.relaisFin = a.relais < 4 ? a.relais * 100 + 30 : null;
        r.d = Math.max(0, (a.relais - 1) * 100);
        r.v = 0;
        r.temoin = a.relais === 1 ? -1 : null;
        G.runners.push(r);
        G.lives.set(a.id, suiviLive(r, 0, { equipier: true }));
      }
    });
  }

  /** Le temoin d'une equipe adverse change de main. */
  function temoinAdverse(lane, rang) {
    for (const r of G.runners) {
      if (!r.adverse || Math.round(r.lane) !== lane) continue;
      r.temoin = r.relaisRang === rang ? -1 : null;
    }
  }

  function startRelais(opts) {
    opts = opts || {};
    const relais = Math.max(1, Math.min(4, opts.relais || 1));
    const marque = Math.max(0, Number(opts.marque) || (relais - 1) * 100);
    startLive(['4x100'], {
      levelIdx: opts.levelIdx == null ? 4 : opts.levelIdx,
      adversaire: '', autres: opts.autres || [],
      // PAS DE COUREURS DE L'ORDINATEUR SEULS SUR 400 M A COTE D'UN RELAIS : les couloirs voisins
      // recoivent des equipes adverses (armerEquipesAdverses), ou les autres equipes d'une confrontation.
      sansOrdinateur: true,
    });
    G.relaisPlace = null;
    // APRES `startLive`, qui a monte la piste et arme d'eventuels adversaires :
    // les coequipiers viennent par-dessus, dans mon couloir a moi.
    if (opts.equipiers && opts.equipiers.length) armRelayeurs(opts.equipiers, relais);
    const p = G.player;
    p.legStart = marque;
    p.d = marque;
    p.relaisRang = relais;
    // Ma moitie de couloir, par mon rang — la meme que celle que les trois
    // autres ecrans me donneront. Le COULOIR, lui, ne bouge pas : c'est de
    // lui que vient l'abscisse, et deux coequipiers doivent la partager.
    p.demi = demiCouloir(relais);
    /* LE DONNEUR NE VA PAS PLUS LOIN QUE SA ZONE. Sa portion s'arrete au bout
       des trente metres de transmission ; au-dela, il courrait celle du
       suivant. Le quatrieme, lui, va jusqu'a la ligne. */
    p.relaisFin = relais < 4 ? relais * 100 + ZONE_RELAIS : null;
    // Le premier part des blocs, avec sa poussee et sa reaction ; les trois
    // autres partent lances, et c'est la zone que l'on note.
    if (relais > 1) {
      p.driveEnd = C.RELAY_LAUNCH;
      p.reaction = 0;
    }
    G.relaisRang = relais;
    // Les marques d'elan des receveurs, a dessiner sur la piste (voir le
    // dessin des zones). Remises a zero a chaque depart : celles d'un relais
    // precedent n'ont rien a faire sur celui-ci.
    G.relaisMarques = Array.isArray(opts.marquesElan) ? opts.marquesElan : [];
    G.relaisPorteur = 1;
    return marque;
  }

  /**
   * Le temoin vient d'arriver dans mes mains.
   *
   * L'ecart entre les deux tapes est mesure par la salle, sur son horloge :
   * c'est la seule qui soit commune aux deux telephones. Il ne reste au jeu
   * qu'a en tirer les consequences physiques — la vitesse gardee, le plafond
   * et le freinage pour le reste du relais.
   */
  function recevoirTemoin(ecartMs) {
    if (!G.player) return null;
    return G.player.gradeHandoff((Number(ecartMs) || 0) / 1000);
  }

  /**
   * Cale le decompte sur le coup de pistolet annonce par la salle.
   *
   * `departA` est la date du coup en temps serveur — la meme pour tout le
   * monde. Elle ne sert pas a compter (chacun compte chez lui, sur l'ecart
   * qu'il a mesure) mais a tirer la tenue du starter : c'est ce qui fait que
   * les huit couloirs entendent « pret » au meme instant.
   */
  function liveDepart(dansMs, departA) {
    if (!G.liveOn) return;
    poserLeDepart(Math.max(0, dansMs) / 1000, departA == null ? null : departA);
    // LE PISTOLET DE LA SALLE EST UNE DATE : on la retient, et c'est elle que
    // le decompte suit (avancerDecompte). Sans date — un rejeu, un defi qui
    // emprunte ce chemin —, le decompte se compte en images, comme partout.
    if (departA != null) G.pistoletA = performance.now() + Math.max(0, dansMs);
    G.state = 'count';
  }

  /**
   * Fait avancer le decompte d'une image.
   *
   * EN DIRECT, A LA MONTRE, PAS AUX IMAGES (12/12/2026, l'auteur : « on se
   * voit devant le concurrent alors qu'il est devant nous sur le chrono »).
   * Le pas d'une image est plafonne (GameCanvas.tsx) : un stade qui se charge
   * pendant le compte, et chaque a-coup retardait le coup de pistolet de CE
   * telephone, pas de l'autre. Les deux chronometres partaient decales, parfois
   * d'une seconde, et chacun voyait l'autre en retard d'autant. La date de la
   * salle, elle, ne bouge pas : apres un a-coup, le compte la rattrape.
   */
  function avancerDecompte(dt) {
    if (G.liveOn && G.pistoletA != null) {
      G.countT = Math.max(G.countT, 3 - (G.pistoletA - performance.now()) / 1000);
    } else G.countT += dt;
  }

  function nextShotRace() {
    G.shotIdx++;
    if (G.shotIdx >= G.shotRaces.length) { G.state = 'winall'; return; }
    startShotRace();
  }

  // Prepare le fantome de l'epreuve courante : un coureur pilote par une
  // trace enregistree, place dans le couloir d'un adversaire (qu'on retire)
  // pour rester lisible a cote du joueur.
  function armGhost() {
    G.ghost = null;
    const set = G.ghostSet;
    if (!set) return;
    const trace = set[G.shotIdx];
    if (!trace || !trace.length) return;
    const lane = 4;
    const idx = G.runners.findIndex(r => !r.isPlayer && r.lane === lane);
    if (idx >= 0) G.runners.splice(idx, 1);
    const r = new Runner(G.ghostName || 'FANTOME', lane, {
      maxSpeed: G.race.maxSpeed, total: G.track.total, pool: LEVELS[G.levelIdx].pool
    });
    r.isGhost = true; r.d = 0; r.v = 0;
    // Un fantome est l'adversaire aussi, meme s'il a couru hier : sur une piste
    // a huit, savoir lequel des coureurs porte le chrono a battre vaut autant
    // qu'en direct.
    r.repere = { couleur: CYAN, nom: G.ghostName || t('ghost_label') };
    const splits = G.ghostSplits || [];
    G.ghost = { trace, step: REC_STEP, runner: r, time: splits[G.shotIdx] || 0 };
    marquerJoueur();
  }
  // Avance le fantome a la position qu'avait l'adversaire au meme instant.
  /**
   * Ou en etait le fantome a l'instant t. Sert a dessiner sa trainee : sans
   * elle il glisse le long du couloir comme un decor, avec elle on lit d'un
   * coup d'oeil s'il accelere ou s'il rentre dans le mur.
   */
  /**
   * Adversaire en direct : meme couloir que le fantome, meme rendu, mais
   * pilote par le reseau au lieu d'une trace enregistree. Tout ce qui lit
   * G.ghost — la camera, le classement, l'ecart affiche — continue de
   * fonctionner sans rien savoir de la difference.
   */
  /**
   * Plusieurs adversaires en direct, un par couloir.
   *
   * `autres` vient de la salle : [{ id, nom, couloir }], sans le joueur local.
   *
   * Les coureurs reseau entrent dans G.runners a la place des adversaires
   * pilotes par la machine, plutot que de vivre a cote comme le fantome. C'est
   * ce qui fait que tout le rendu, les ombres, le classement en course et la
   * camera continuent de fonctionner sans savoir qu'ils viennent du reseau.
   *
   * G.ghost continue d'exister et pointe, a chaque image, sur l'adversaire le
   * plus proche du joueur. Tout ce qui le lit — la camera, l'ecart affiche —
   * montre donc celui contre qui on se bat vraiment a cet instant, ce qui a
   * plus de sens a huit que de suivre toujours le meme.
   */
  function armLives(autres) {
    G.ghost = null;
    G.lives = new Map();
    G.fictifs = new Map();
    marquerJoueur();
    if (!autres || !autres.length) return;

    const monCouloir = G.player ? G.player.lane : 3;
    // Le joueur occupe toujours le meme couloir chez lui ; les adversaires se
    // repartissent sur les autres. On tient la liste de ce qui est pris, sinon
    // deux adversaires finissent superposes et l'un des deux devient invisible.
    const pris = new Set([monCouloir]);
    const [bas, haut] = bornesDesCouloirs();
    const suivantLibre = () => {
      for (let l = bas; l <= haut; l++) if (!pris.has(l)) return l;
      return monCouloir === bas ? bas + 1 : bas;   // piste pleine : cas theorique
    };

    autres.forEach((autre) => {
      // On respecte le couloir annonce par la salle quand il est libre : les
      // deux clients doivent placer les memes gens aux memes endroits, sans
      // quoi on ne se double pas au meme couloir.
      let lane = indiceDuCouloir(autre.couloir);
      if (lane == null || lane < bas || lane > haut || pris.has(lane)) lane = suivantLibre();
      pris.add(lane);
      const idx = G.runners.findIndex(r => !r.isPlayer && r.lane === lane);
      if (idx >= 0) G.runners.splice(idx, 1);
      // UN PARTANT FICTIF ne court pas par le reseau : son chrono est fixe
      // d'avance par la salle, et le moteur le fait courir a ce temps comme
      // un adversaire de campagne. Il reste hors de G.lives — rien n'arrive
      // pour lui sur la socket.
      if (autre.cible_ms > 0) {
        const f = new Runner(autre.nom || 'ADVERSAIRE', lane, {
          target: autre.cible_ms / 1000, maxSpeed: G.race.maxSpeed,
          total: G.track.total, pool: LEVELS[G.levelIdx].pool,
        });
        f.fictif = true; f.cibleFictive = autre.cible_ms / 1000;
        G.runners.push(f);
        (G.fictifs || (G.fictifs = new Map())).set(autre.id, f);
        return;
      }
      const r = new Runner(autre.nom || 'ADVERSAIRE', lane, {
        maxSpeed: G.race.maxSpeed, total: G.track.total, pool: LEVELS[G.levelIdx].pool
      });
      r.isGhost = true; r.isLive = true; r.d = 0; r.v = 0;
      r.repere = { couleur: couleurCouloir(lane), nom: autre.nom || '' };
      G.runners.push(r);
      G.lives.set(autre.id, suiviLive(r, 0));
    });
  }

  /**
   * Ce que le jeu retient d'un adversaire en direct.
   *
   * `cible`, `vEst` et `depuis` sont la derniere position recue, la vitesse
   * qu'on en tire et l'instant de NOTRE course ou elle est arrivee. `c` est
   * l'instant de SA course a lui ou il y etait, quand la salle le transmet —
   * voir recevoirPosition, c'est toute la difference entre montrer ou il EST
   * et montrer ou il ETAIT. `hist` garde les derniers points pour en tirer une
   * vitesse qui ne tressaute pas ; `fin` est son chrono reel des qu'il
   * l'annonce, voir liveFiniDe.
   */
  function suiviLive(r, depuis, extra) {
    return Object.assign({
      live: true, cible: r.d, vEst: 0, depuis: depuis || 0, runner: r,
      trace: [], step: REC_STEP, time: 0,
      c: null, hist: [[0, r.d]], fin: null, abandon: false,
    }, extra || {});
  }

  /**
   * Met la piste d'accord avec la salle, sans rien remettre a zero.
   *
   * `armLives` monte la piste une fois pour toutes, et pour la course en
   * direct cela arrive au debut de la PRESENTATION — plusieurs dizaines de
   * secondes avant le coup de pistolet. Entre les deux, la salle continue de
   * vivre : quelqu'un ferme l'application, quelqu'un d'autre arrive. La piste,
   * elle, ne le savait pas.
   *
   * Un partant qui s'en va laissait donc son coureur plante sur la ligne de
   * depart, immobile toute la course sans faux depart ni elimination — il
   * n'emet plus rien, et rien ne le retirait. Un partant qui arrive apres le
   * montage, a l'inverse, n'avait aucun coureur a son identifiant : ses
   * positions tombaient dans le vide (voir liveDistDe), il ne se voyait nulle
   * part sur la piste, et il figurait pourtant au classement rendu par la
   * salle, qui l'avait bien compte.
   *
   * On reconcilie donc plutot que de remonter : ceux qui restent gardent leur
   * couloir, leur couleur et leur interpolation en cours, ce qu'un
   * `armLives` neuf leur ferait perdre au milieu d'une course.
   */
  function majLives(autres) {
    // Hors course en direct, la piste n'appartient pas a une salle : un
    // message qui arriverait pendant une etape de campagne ou un defi n'a rien
    // a y retirer ni a y ajouter.
    if (!G.liveOn || !G.lives) return;
    const voulus = new Map((autres || []).map(a => [a.id, a]));

    // Ceux qui ne sont plus la quittent la piste.
    for (const [id, g] of [...G.lives]) {
      if (voulus.has(id)) continue;
      const i = G.runners.indexOf(g.runner);
      if (i >= 0) G.runners.splice(i, 1);
      // Le fantome designe pointait peut-etre sur lui : stepGhost en redesigne
      // un a l'image suivante, mais la camera ne doit pas suivre un absent
      // d'ici la.
      if (G.ghost === g) G.ghost = null;
      G.lives.delete(id);
    }

    // Ceux qui viennent d'arriver prennent un couloir libre. Le couloir
    // annonce par la salle est respecte quand il l'est encore : c'est ce qui
    // fait que les huit telephones placent les memes gens aux memes endroits.
    const pris = new Set(G.runners.map(r => r.lane));
    const [bas, haut] = bornesDesCouloirs();
    for (const [id, a] of voulus) {
      if (G.lives.has(id)) continue;
      // Un fictif est deja sur la piste depuis armLives, et ne vit pas ici.
      if (a.cible_ms > 0 || (G.fictifs && G.fictifs.has(id))) continue;
      let lane = indiceDuCouloir(a.couloir);
      if (lane == null || lane < bas || lane > haut || pris.has(lane)) {
        lane = null;
        for (let l = bas; l <= haut && lane == null; l++) if (!pris.has(l)) lane = l;
        if (lane == null) continue;      // piste pleine : cas theorique
      }
      pris.add(lane);
      const i = G.runners.findIndex(r => !r.isPlayer && !r.isLive && r.lane === lane);
      if (i >= 0) G.runners.splice(i, 1);
      const r = new Runner(a.nom || 'ADVERSAIRE', lane, {
        maxSpeed: G.race.maxSpeed, total: G.track.total, pool: LEVELS[G.levelIdx].pool
      });
      r.isGhost = true; r.isLive = true; r.d = 0; r.v = 0;
      r.repere = { couleur: couleurCouloir(lane), nom: a.nom || '' };
      G.runners.push(r);
      G.lives.set(id, suiviLive(r, G.elapsed));
    }
  }

  /**
   * Ne laisse sur la piste que ceux qui courent vraiment.
   *
   * `buildLevel` remplit toujours les sept couloirs voisins avec le plateau de
   * l'ordinateur, parce que c'est ce qu'il faut a une etape de campagne : une
   * finale olympique sans personne dans les couloirs d'a cote n'est pas une
   * finale. En direct, c'est l'inverse. Les gens presents dans la salle sont
   * la raison d'etre du mode ; poser six coureurs maison a cote d'un duel
   * revient a noyer l'adversaire au milieu de figurants qui, eux, ne risquent
   * rien. On ne sait plus qui regarder, et le classement d'arrivee melange
   * deux natures de coureurs.
   *
   * Un couloir vide se lit donc comme ce qu'il est : une place que personne
   * n'a prise. C'est aussi ce que dit le salon avant le depart.
   *
   * Le favori annonce disparait avec le plateau : il venait de ses chronos
   * vises, et le HUD n'a pas a afficher un nom a battre qui ne court pas.
   */
  /**
   * LE COULOIR ANNONCE, EN INDICE DU MOTEUR.
   *
   * Le moteur numerote ses couloirs a partir de zero : le chiffre peint devant
   * les blocs est l'indice plus un (voir les numeros de couloir dans
   * drawWorld), et le rejeu s'y tient (`r.lane + 1 === couloir`). Le direct,
   * lui, pose chacun a l'indice du couloir de la salle — le « couloir 4 »
   * court dans le 5 peint, le « couloir 8 » hors de la piste. Pour un duel la
   * difference ne se voit pas ; pour une serie de championnat, ou le couloir
   * est annonce, presente et affiche au tableau, c'est une erreur. En
   * championnat, donc, le couloir est celui qu'on voit peint.
   */
  function indiceDuCouloir(c) {
    const n = Number(c);
    if (!Number.isFinite(n) || n < 1) return null;
    return G.champDirect ? n - 1 : n;
  }
  function bornesDesCouloirs() {
    return G.champDirect ? [0, C.LANE_COUNT - 1] : [1, 8];
  }

  function retirerOrdinateur() {
    // Le fantome vit hors de G.runners sur le chemin a un seul adversaire ; le
    // test le garde quand il y est, sur le chemin a plusieurs.
    const fantome = G.ghost ? G.ghost.runner : null;
    G.runners = G.runners.filter(r => r.isPlayer || r.isLive || r.fictif || r === fantome);
    G.champion = ''; G.championTime = 0;
  }

  /**
   * Le joueur porte son propre repere.
   *
   * Se retrouver soi-meme est la premiere chose qu'on cherche sur une piste a
   * huit, et le maillot ne suffit pas : la camera suit le joueur, mais elle
   * suit aussi ceux qui le doublent.
   */
  function marquerJoueur() {
    if (!G.player) return;
    G.player.repere = { couleur: couleurCouloir(G.player.lane), nom: t('you'), moi: true };
  }

  /**
   * Position annoncee par un adversaire donne.
   *
   * `c`, quand la salle le transmet, est l'instant de SA course — en
   * millisecondes depuis SON coup de pistolet — ou il etait a `d`. Voir
   * recevoirPosition.
   */
  function liveDistDe(id, d, c) {
    // Le filet : si la table est vide, c'est qu'on est sur l'ancien chemin a
    // un seul adversaire. Mieux vaut le faire avancer que de laisser la course
    // se jouer contre une statue.
    const g = (G.lives && G.lives.get(id)) || (!G.lives || !G.lives.size ? G.ghost : null);
    if (!g || !g.live) return;
    recevoirPosition(g, d, c);
  }

  /**
   * LE DIRECT MONTRAIT L'ADVERSAIRE LA OU IL ETAIT, PAS LA OU IL EST.
   *
   * Constate le 15 septembre 2026 sur une arrivee filmee (rush
   * 06-arrivee-serree) : VOLT termine en 9,37 s, ZEPHYR en 9,35 s, l'ecran de
   * fin dit « COURSE PERDUE » — et sur le telephone de VOLT, son coureur passe
   * la ligne AVANT celui de ZEPHYR, le panneau d'ecart affichant encore
   * « +0,8 m » un dixieme avant la ligne. Un joueur se voyait gagner, puis
   * lisait qu'il avait perdu.
   *
   * La cause n'etait pas le resultat, calcule juste sur les deux chronos : elle
   * etait dans l'image. L'adversaire s'affichait avec un retard qui
   * s'additionnait en trois morceaux :
   *
   *   - le trajet du paquet, de son telephone a la salle puis au notre, que
   *     rien ne compensait : la position arrivee etait posee comme celle de
   *     l'instant ou elle arrivait ;
   *   - l'ecart entre les deux coups de pistolet, chaque telephone partant sur
   *     sa propre horloge recalee — quelques centiemes, dans un sens ou dans
   *     l'autre ;
   *   - et surtout le lissage : le coureur glissait vers sa cible a raison
   *     d'un onzieme de l'ecart par image, ce qui, a vitesse constante, le
   *     laisse durablement un douzieme de seconde derriere elle.
   *
   * Mesure en rejouant ce code sur une trajectoire connue : 0,10 s de retard
   * pour 20 ms de trajet, 0,14 s pour 60 ms — 1,3 a 1,8 m a pleine vitesse.
   * Sur le rush, ZEPHYR franchit la ligne a l'ecran quand le chrono affiche
   * 9,45 a 9,50. Toute arrivee plus serree que ce retard pouvait donc
   * s'afficher a l'envers, et c'est le cas ordinaire d'un duel.
   *
   * Le remede tient en une idee : l'emetteur date chaque position sur SON
   * chronometre de course, et on la reporte sur le NOTRE. Les deux comptent
   * depuis leur propre coup de pistolet, exactement comme les chronos que la
   * salle compare pour rendre le verdict. Montrer l'adversaire a « notre
   * instant de course », c'est donc le montrer sur la meme echelle que celle
   * du resultat : le trajet et l'ecart des pistolets s'effacent ensemble, sans
   * avoir a les mesurer. Il ne reste qu'a extrapoler d'un ou deux dixiemes a
   * sa vitesse — quelques centimetres d'erreur au pire — et a supprimer le
   * retard du lissage (voir avancerLive).
   *
   * Sans `c` — une salle deployee avant ce champ, ou le relais qui passe par
   * ici sans le transmettre — on retombe sur l'instant d'arrivee, comme avant.
   * Le retard du lissage disparait quand meme ; celui du trajet reste, et le
   * photo-finish (suivrePhoto) tranche ce que l'image ne peut pas garantir.
   */
  function recevoirPosition(g, d, c) {
    if (!Number.isFinite(d)) return;
    if (Number.isFinite(c) && c >= 0) {
      const t = c / 1000;
      // La salle renvoie le meme point tant qu'il n'y en a pas de plus loin :
      // un instant deja vu n'apprend rien. Les paquets d'un meme emetteur
      // arrivent dans l'ordre — une WebSocket ne les melange pas — donc un
      // instant plus ancien ne peut etre qu'un doublon.
      if (g.c != null && t <= g.c) return;
      // Un meme instant plus loin, jamais moins loin : un coureur ne recule
      // pas. Un point qui n'avance pas, en revanche, compte — c'est ainsi
      // qu'on apprend qu'il s'est arrete, et qu'on cesse de l'extrapoler.
      d = Math.max(d, g.cible);
      noterPoint(g, t, d, 0.15);
      g.cible = d; g.c = t; g.depuis = instantLive();
      return;
    }
    // Un point sans instant, quand les precedents en avaient : on l'ignore
    // plutot que de melanger dans la meme trace deux horloges — l'instant de
    // l'emetteur et celui de l'arrivee chez nous — qui n'ont rien a voir.
    if (g.c != null) return;
    // Sans horloge : l'instant est celui ou le paquet arrive chez nous. Il
    // porte donc toute l'irregularite du reseau, et la vitesse se prend sur
    // une base plus longue pour ne pas en heriter.
    // L'arrivee se date sur la meme horloge que celle ou on le dessinera
    // (instantLive) : sur deux horloges differentes, son age serait faux.
    if (d > g.cible) {
      const ici = instantLive();
      noterPoint(g, ici, d, 0.3);
      g.cible = d;
      g.depuis = ici;
    }
  }

  /**
   * Retient un point et en tire la vitesse.
   *
   * Deux points consecutifs ne suffisent pas toujours. Le dernier paquet
   * avant la ligne et celui de la ligne elle-meme peuvent etre separes de
   * quatre millisecondes : sur une base aussi courte, le centimetre
   * d'arrondi devient une vitesse fantaisiste. On remonte donc au point le
   * plus ancien qui tient dans `fenetre`, sans jamais descendre sous six
   * centiemes de base.
   */
  function noterPoint(g, t, d, fenetre) {
    const h = g.hist || (g.hist = []);
    h.push([t, d]);
    // Six secondes de trace : de quoi relire ou il etait quand notre instant
    // est en retard sur le sien (voir viseLive).
    if (h.length > 60) h.shift();
    const n = h.length;
    if (n < 2) return;
    let k = n - 2;
    while (k > 0 && (t - h[k][0] < 0.06 || t - h[k - 1][0] <= fenetre)) k--;
    const base = t - h[k][0];
    if (base > 0) g.vEst = Math.max(0, Math.min(15, (d - h[k][1]) / base));
    // L'ALLURE, SUR UNE BASE LONGUE : sa vitesse des quatre derniers dixiemes,
    // comparee a celle des quatre d'avant. Elle sert a le reporter loin devant
    // son dernier point (porteLive), ou le tremblement d'un paquet deviendrait
    // des metres. Un freinage, lui, ne se prolonge pas.
    const avantDe = (borne, i) => { while (i > 0 && h[i][0] > borne) i--; return i; };
    const k1 = avantDe(t - 0.399, n - 1), k0 = avantDe(h[k1][0] - 0.399, k1);
    const b1 = t - h[k1][0], b0 = h[k1][0] - h[k0][0];
    if (b1 > 0.2 && b0 > 0.2) {
      const v1 = (d - h[k1][1]) / b1, v0 = (h[k1][1] - h[k0][1]) / b0;
      g.aEst = Math.max(0, Math.min(8, (v1 - v0) / ((b1 + b0) / 2)));
      g.vLong = v1 + g.aEst * b1 / 2;
    } else { g.aEst = 0; g.vLong = null; }
  }

  /**
   * Ce qu'un adversaire parcourt en `s` secondes apres son dernier point, et
   * la vitesse ou il en est alors.
   *
   * Sur un ou deux dixiemes — le cas ordinaire —, sa vitesse du moment suffit.
   * Plus loin, on prend son allure sur une base longue, plus ce que son
   * acceleration lui ajoute encore en s'eteignant : un sprinteur tend vers sa
   * pointe, il n'accelere pas sans fin. Entre les deux, on passe de l'un a
   * l'autre sans saut.
   */
  const ELAN_LIVE_S = 1.25;
  function porteLive(g, s) {
    const vmax = G.race.maxSpeed * 1.15;
    const court = Math.min(g.vEst, vmax);
    const loin = g.vLong == null ? 0 : Math.max(0, Math.min(1, (s - 0.15) / 0.25));
    const v = court + (Math.min(g.vLong || 0, vmax) - court) * loin;
    const gain = Math.min((g.aEst || 0) * ELAN_LIVE_S, vmax - v) * loin;
    const reste = Math.exp(-s / ELAN_LIVE_S);
    return { d: v * s + gain * (s - ELAN_LIVE_S * (1 - reste)), v: v + gain * (1 - reste) };
  }

  /**
   * De combien porter son dernier point horodate pour le montrer a `T`.
   *
   * DEUX RETARDS, A NE PAS CONFONDRE (12/12/2026). L'ecart entre nos deux
   * chronometres — son pistolet parti plus tard, des images qu'il a perdues —
   * est un fait : il se reporte EN ENTIER, meme s'il vaut deux secondes,
   * puisque le verdict compare les chronos et non les instants. Le silence
   * depuis son dernier paquet, lui, est une ignorance : au-dela d'une
   * demi-seconde, on ne sait plus. Le plafond portait sur la somme des deux,
   * et un adversaire dont le chronometre avait une seconde de retard se
   * dessinait six metres derriere nous en nous battant de deux dixiemes
   * (tools/direct-arrivee-test.mjs).
   */
  function ageLive(g, T) {
    const horloges = Math.min(5, g.depuis - g.c);
    return Math.max(0, horloges + Math.min(0.5, Math.max(0, T - g.depuis)));
  }

  /**
   * Le chrono reel d'un adversaire, tel qu'il l'a annonce en passant la ligne.
   *
   * Il arrive un trajet de reseau APRES son passage : trop tard pour dessiner
   * l'arrivee a sa place, mais assez tot pour qu'elle ne soit jamais dessinee
   * a l'envers — des cet instant, il est pose au-dela de la ligne a la
   * distance que son chrono impose (voir viseLive), il se classe sur ce
   * chrono et non sur l'instant ou on l'a vu passer, et le photo-finish peut
   * trancher. Un abandon n'est pas un chrono : la salle en envoie un
   * sentinelle, qu'on ne doit surtout pas prendre pour un temps de passage.
   *
   * On ne cherche que dans la table : la salle renvoie aussi notre propre
   * arrivee, et elle ne doit pas etre prise pour celle d'un adversaire.
   */
  function liveFiniDe(id, ms, abandon) {
    const g = G.lives && G.lives.get(id);
    if (!g || !g.live) return;
    if (abandon || !(ms > 0)) { g.abandon = true; return; }
    g.fin = ms / 1000;
  }

  function armLive(nom) {
    G.ghost = null;
    // Ce chemin-ci n'a qu'un adversaire, tenu par G.ghost : la table doit
    // rester vide, sinon liveDistDe et stepGhost iraient la chercher.
    G.lives = null;
    const lane = 4;
    const idx = G.runners.findIndex(r => !r.isPlayer && r.lane === lane);
    if (idx >= 0) G.runners.splice(idx, 1);
    const r = new Runner(nom || 'ADVERSAIRE', lane, {
      maxSpeed: G.race.maxSpeed, total: G.track.total, pool: LEVELS[G.levelIdx].pool
    });
    r.isGhost = true; r.d = 0; r.v = 0;
    // Un duel n'a qu'un adversaire, et c'est justement la ou le repere compte
    // le plus : sept coureurs de l'ordinateur l'entourent, tous pareils.
    r.repere = { couleur: couleurCouloir(lane), nom: nom || t('opponent') };
    G.ghost = suiviLive(r, 0);
    marquerJoueur();
  }

  /** Derniere position connue de l'adversaire, telle qu'annoncee par lui. */
  function liveDist(d, c) {
    const g = G.ghost;
    if (!g || !g.live) return;
    recevoirPosition(g, d, c);
  }

  function ghostDistAt(t) {
    const g = G.ghost;
    if (!g || g.live || t <= 0) return 0;
    const tr = g.trace, last = tr.length - 1;
    if (last < 0) return 0;
    const x = t / g.step;
    if (x >= last) return tr[last] / 10;
    const i0 = Math.max(0, Math.floor(x));
    const i1 = Math.min(last, i0 + 1);
    const f = Math.max(0, Math.min(1, x - i0));
    return (tr[i0] + (tr[i1] - tr[i0]) * f) / 10;
  }

  /**
   * Ou doit se trouver un adversaire en direct a l'instant `T` de NOTRE course.
   *
   * Avec un point horodate, c'est son dernier point porte a notre instant : il
   * etait a `cible` quand SON chrono marquait `c`, notre chrono marque `T`, il
   * a donc couru `T - c` de plus a sa vitesse. L'ecart est de l'ordre du
   * trajet d'un paquet, et il peut etre negatif — si notre pistolet est parti
   * apres le sien, ou si notre telephone a gele, son point vient de « notre
   * futur », et on relit sa trace a notre instant. Sans horloge, on part de
   * l'instant d'arrivee, comme avant.
   *
   * L'extrapolation ne va pas au-dela de ce qu'un coureur peut faire, ni au
   * dela de quelques dixiemes de silence (voir ageLive) : quand un paquet tarde, mieux vaut un
   * adversaire legerement en retard qu'un adversaire qui file a vingt metres
   * par seconde puis s'arrete net au paquet suivant.
   *
   * Et quand son chrono est connu, il decide de la ligne : avant cet instant il
   * ne l'a pas encore franchie, apres il l'a passee d'autant qu'il a couru
   * depuis. C'est ce qui interdit de dessiner son arrivee a contretemps de
   * celle que la salle va proclamer.
   */
  function viseLive(g, T) {
    const vmax = G.race.maxSpeed * 1.15;
    const v = Math.min(g.vEst, vmax);
    let vise;
    if (g.c != null && T < g.c && g.hist && g.hist.length > 1) {
      // NOTRE INSTANT EST EN RETARD SUR LE SIEN. Ce n'est pas seulement
      // l'ecart des pistolets : un telephone qui gele une seconde — un appel,
      // le volet des notifications — perd cette seconde sur son chronometre,
      // chaque image etant bornee a un vingtieme. Extrapoler a l'envers sur
      // une seconde a la vitesse du moment serait faux des qu'il accelere ;
      // on relit donc sa trace, ou il etait vraiment a cet instant-la.
      const h = g.hist;
      vise = h[0][1];
      for (let i = h.length - 1; i > 0; i--) {
        if (h[i - 1][0] <= T) {
          const [t0, d0] = h[i - 1], [t1, d1] = h[i];
          vise = t1 > t0 ? d0 + (d1 - d0) * (T - t0) / (t1 - t0) : d1;
          break;
        }
      }
    } else if (g.c != null) {
      vise = g.cible + porteLive(g, ageLive(g, T)).d;
    } else {
      vise = g.cible + v * Math.min(0.4, Math.max(0, T - g.depuis));
    }
    if (g.fin != null) {
      const L = G.track.total;
      vise = T < g.fin ? Math.min(vise, L - 0.01) : Math.max(vise, L + v * (T - g.fin));
    }
    return vise;
  }

  /**
   * Avance un adversaire en direct d'une image.
   *
   * Les positions arrivent par paquets, dix fois par seconde au mieux. Sauter
   * d'un paquet a l'autre ferait tressauter l'adversaire a chaque message : on
   * extrapole depuis la derniere position connue et sa vitesse (viseLive),
   * puis on glisse vers cette cible.
   *
   * GLISSER SANS TRAINER. La glissade seule — un onzieme de l'ecart par image
   * — laissait le coureur, a vitesse constante, un douzieme de seconde
   * DERRIERE sa cible : c'etait la plus grosse part du retard constate a
   * l'arrivee (voir recevoirPosition). Le coureur avance maintenant de lui-meme
   * a la vitesse ou la cible avance, et la glissade ne corrige plus que ce que
   * le dernier paquet a appris de neuf — quelques centimetres, resorbes en un
   * dixieme de seconde. A vitesse constante il ne reste plus d'ecart du tout.
   */
  /**
   * L'instant, en secondes depuis le coup de pistolet, sur lequel on reporte
   * les adversaires en direct — celui de l'horloge qui rend le verdict.
   *
   * En course en direct, c'est le chronometre de la course, `G.elapsed` : la
   * salle compare les chronos que chacun y a mesures, et c'est la meme echelle
   * qui doit dessiner l'arrivee. Au relais, c'est l'horloge de la salle : le
   * temps d'une equipe se compte sur elle (msCourse), et c'est elle aussi qui
   * arbitre la distance entre deux relayeurs. Les deux ne different que
   * lorsqu'un telephone gele — ses images sont bornees, son chronometre prend
   * du retard sur le temps qui passe — mais alors la difference atteint la
   * seconde, et un coequipier se dessinait cinq metres a cote de sa place.
   * Le relais pose donc la sienne dans `G.horlogeLive`.
   */
  function instantLive() {
    return G.horlogeLive ? G.horlogeLive() : G.elapsed;
  }

  function avancerLive(g, dt) {
    const r = g.runner;
    const vmax = G.race.maxSpeed * 1.15;
    const L = G.track.total;
    const T = instantLive();
    // PASSE LA LIGNE, IL VA AU TAPIS DU 60 M CHEZ NOUS AUSSI : plus aucun paquet n'en decide (son rebond n'est pas le notre,
    // son geste non plus), seul son chrono compte encore
    // (des la ligne, sans attendre l'arrivee annoncee par la salle : d'ici la, il suivait les paquets sans geste, puis
    // restait plante a son point le plus loin — « un adversaire ne recule jamais »)
    if (r.tapis != null && r.total === 60 && r.d >= L) {
      if (!r.finished) { r.finished = true; r.finishTime = g.fin != null ? g.fin : (g.time || G.elapsed); }
      if (g.fin != null && T >= g.fin) r.finishTime = g.fin;
      r.apresLigne(dt, 1.15);
      r.stride += r.v * dt * (Math.PI / r.strideLength());
      r.drivePitch = 0;
      return;
    }
    const vise = viseLive(g, T);
    // La pente est prise sur la cible elle-meme, a paquet egal. Elle vaut la
    // vitesse estimee tant qu'on extrapole, zero quand l'extrapolation a
    // atteint sa borne — un coureur dont on n'a plus de nouvelles ne file pas
    // tout seul. Elle se mesure EN AVANT, sur une milliseconde : mesuree en
    // arriere, elle tombait a zero a chaque image ou un paquet arrive — sans
    // horloge, l'extrapolation repart de cet instant-la — et le coureur
    // butait dix fois par seconde. Elle ne depasse jamais la vitesse estimee :
    // le seul saut de la cible — quand son chrono le fait passer la ligne —
    // se rattrape par la glissade, pas en filant a la vitesse maximale.
    const vVue = g.c != null && T >= g.c ? porteLive(g, ageLive(g, T)).v : g.vEst;
    const pente = Math.max(0, Math.min(vVue, vmax,
      (viseLive(g, T + 0.001) - vise) / 0.001));
    // Deja arrive selon son propre chrono, et encore dessine avant la ligne :
    // l'image a du retard sur ce que l'on sait. On le rattrape en quelques
    // images plutot qu'en un dixieme de seconde.
    const enRetard = g.fin != null && T >= g.fin && r.d < L;
    const avant = r.d;
    const prevu = r.d + pente * dt;
    r.d = prevu + (vise - prevu) * Math.min(1, dt * (enRetard ? 30 : 11));
    if (r.d < avant) r.d = avant;          // un adversaire ne recule jamais
    // La vitesse sert a animer la foulee et a chiffrer l'ecart : elle doit
    // etre lisse. Une difference brute d'une image a l'autre, avec des paquets
    // irreguliers, donne des pics qui font battre les jambes n'importe comment
    // et clignoter l'ecart affiche.
    const brut = dt > 0 ? (r.d - avant) / dt : r.v;
    r.v = r.v * 0.78 + Math.max(0, Math.min(vmax, brut)) * 0.22;
    r.stride += r.v * dt * (Math.PI / r.strideLength());
    r.drivePitch = r.pitchAt();
    if (g.fin != null) {
      // Son chrono fait foi, pour le classement en course comme pour l'ordre
      // d'arrivee : l'instant ou on l'a VU passer n'est qu'une estimation, et
      // elle est remplacee des que le vrai temps arrive.
      if (T >= g.fin) { r.finished = true; r.finishTime = g.fin; }
    } else if (!r.finished && r.d >= L) {
      r.finished = true; r.finishTime = g.time || G.elapsed;
    }
  }

  /**
   * LE PHOTO-FINISH.
   *
   * Recaler l'adversaire sur notre chronometre (recevoirPosition) rend l'image
   * juste a quelques centimetres pres — mais pas a coup sur. Au moment ou l'on
   * franchit la ligne, ce qu'on sait de lui date d'un trajet de reseau, et une
   * arrivee a un centieme se joue sur onze centimetres : l'extrapolation peut
   * encore se tromper de cote. Sans horloge (une salle d'avant ce champ), elle
   * se trompe a coup sur des qu'on est plus pres que le trajet d'un paquet.
   *
   * On fait donc comme un vrai stade : quand l'oeil ne peut pas trancher, on
   * ne tranche pas a l'oeil. Au passage de la ligne, si l'adversaire le plus
   * proche est a portee de doute, le tableau de course cesse d'afficher une
   * place et annonce un PHOTO-FINISH ; il le resout des que le chrono de
   * l'adversaire arrive (liveFiniDe), avec les deux temps au millieme pres — les
   * memes millisecondes que la salle compare pour rendre le verdict, arrondies
   * de la meme facon. L'ecran de fin ne peut donc plus dire autre chose que
   * ce que la photo vient de montrer.
   *
   * La photo s'affiche aussi quand l'image s'est trompee sans qu'on ait eu de
   * doute (un paquet reste coince, et l'adversaire qu'on voyait derriere
   * etait devant), et pour toute arrivee plus serree que PHOTO_SERRE, meme
   * juste — c'est une arrivee qu'on a envie de voir tranchee.
   *
   * Etats : 'attente' (on attend son chrono, affiche), 'tranche' (affiche,
   * resolu), 'veille' (pas de doute, on surveille seulement une
   * contradiction), 'aucun' (rien a montrer).
   */
  // Avec horloge, l'image ne se trompe que de quelques centimetres.
  const PHOTO_DOUTE_HORODATE = 0.06;
  // Sans elle, du trajet d'un paquet : jusqu'a deux dixiemes sur un mauvais reseau.
  const PHOTO_DOUTE = 0.25;
  const PHOTO_SERRE = 0.05;
  // Un chrono qui ne vient pas — l'adversaire a ferme l'application — ne
  // laisse pas « photo-finish » affiche jusqu'a la fin de la course.
  const PHOTO_ATTENTE_MAX = 2.5;

  function suivrePhoto() {
    if (!G.photoFinish || !G.player || !G.player.finished || G.player.finishTime == null) return;
    if (!G.photo) G.photo = ouvrirPhoto();
    const p = G.photo;
    if (p.etat !== 'attente' && p.etat !== 'veille') return;
    const g = G.lives && G.lives.get(p.id);
    // Parti, ou abandon : il n'y a plus de chrono a attendre, et la salle
    // rendra de toute facon son verdict.
    if (!g || g !== p.g || g.abandon) { p.etat = 'aucun'; return; }
    if (g.fin != null) {
      p.luiMs = Math.round(g.fin * 1000);
      const ecart = p.luiMs - p.moiMs;
      const contredit = (ecart < 0) !== p.devant && ecart !== 0;
      if (p.etat === 'attente' || contredit || Math.abs(ecart) <= PHOTO_SERRE * 1000) {
        p.etat = 'tranche';
        // L'ecart en metres au moment ou le premier passe la ligne : celui du
        // second, a sa vitesse d'arrivee. C'est ce que montrerait la photo.
        const vmax = G.race.maxSpeed * 1.15;
        const vSecond = ecart >= 0 ? Math.min(g.vEst, vmax) : (p.vMoi || 0);
        p.ecartM = Math.abs(ecart) / 1000 * vSecond;
      } else {
        p.etat = 'aucun';
      }
      return;
    }
    if (p.etat === 'attente' && G.elapsed - p.depuis > PHOTO_ATTENTE_MAX) p.etat = 'aucun';
  }

  /** Le premier instant apres la ligne : contre qui, et y a-t-il doute ? */
  function ouvrirPhoto() {
    const moi = G.player;
    let id = null, g = null, ecart = Infinity;
    for (const [k, x] of G.lives || []) {
      if (x.equipier) continue;
      const e = Math.abs(x.runner.d - moi.d);
      if (e < ecart) { ecart = e; g = x; id = k; }
    }
    if (!g) return { etat: 'aucun' };
    const r = g.runner, L = G.track.total;
    // Ou en est-il, en temps, par rapport a nous ? Son chrono s'il est connu,
    // sinon l'instant ou on l'a vu passer, sinon ce qu'il lui reste a courir.
    const lui = g.fin != null ? g.fin
      : r.finished ? r.finishTime
      : G.elapsed + Math.max(0, L - r.d) / Math.max(5, r.v);
    const frais = g.c != null && instantLive() - g.c < 0.25;
    const doute = frais ? PHOTO_DOUTE_HORODATE : PHOTO_DOUTE;
    return {
      id, g, nom: r.name,
      moiMs: Math.round(moi.finishTime * 1000), luiMs: null, vMoi: moi.v,
      // Ce que l'image montrait a cet instant : lui devant, ou lui derriere.
      devant: r.d >= moi.d,
      etat: Math.abs(lui - moi.finishTime) <= doute ? 'attente' : 'veille',
      depuis: G.elapsed, ecartM: 0,
    };
  }

  /** Ce que le tableau de course affiche de la photo, ou rien. */
  function photoPourHud() {
    const p = G.photo;
    if (!p || (p.etat !== 'attente' && p.etat !== 'tranche')) return null;
    return { etat: p.etat, nom: p.nom, moi: p.moiMs, lui: p.luiMs, ecartM: p.ecartM };
  }

  function stepGhost(dt) {
    // A plusieurs, chaque adversaire avance pour son compte, puis on designe
    // le plus proche comme « le » fantome : la camera et l'ecart affiche n'ont
    // rien a savoir de plus.
    if (G.lives && G.lives.size) {
      let meilleur = null, ecart = Infinity;
      const moi = G.player ? G.player.d : 0;
      for (const g of G.lives.values()) {
        avancerLive(g, dt);
        const e = Math.abs(g.runner.d - moi);
        if (e < ecart) { ecart = e; meilleur = g; }
      }
      G.ghost = meilleur;
      suivrePhoto();
      return;
    }
    const g = G.ghost;
    if (!g) return;
    const r = g.runner;
    // En direct, les positions arrivent par paquets, dix fois par seconde au
    // mieux. Sauter d'un paquet a l'autre ferait tressauter l'adversaire a
    // chaque message : on extrapole doucement depuis la derniere position
    // connue et sa vitesse, puis on glisse vers cette cible. Le resultat est
    // une foulee continue, avec un retard de quelques centiemes — invisible a
    // l'oeil, alors qu'un saut de 40 cm ne l'est pas.
    if (g.live) { avancerLive(g, dt); return; }
    // AU 60 M EN SALLE, LA TRACE CONTINUE APRES LA LIGNE : le tapis, puis le retour (engine.ts l'enregistre jusqu'a la
    // fin de la course). Rejouee, elle faisait reculer le fantome, foulee figee dans la pose du choc (« l'adversaire
    // reste bloque dans une position et recule », l'auteur, 3/11). Passe la ligne, il fait son propre tapis.
    if (r.tapis != null && r.total === 60 && r.d >= G.track.total) {
      if (!r.finished) { r.finished = true; r.finishTime = g.time || G.elapsed; }
      r.apresLigne(dt, 1.15);
      r.stride += r.v * dt * (Math.PI / r.strideLength());
      r.drivePitch = 0;
      return;
    }
    const tr = g.trace;
    const last = tr.length - 1;
    const x = G.elapsed / g.step;
    if (x >= last) {
      // Trace epuisee : l'adversaire a franchi la ligne. On le laisse
      // decelerer comme un vrai coureur plutot que de le figer net sur la
      // piste, ce qui se verrait immediatement.
      if (!r.finished) { r.finished = true; r.finishTime = g.time || last * g.step; }
      r.apresLigne(dt, 1.15);
      r.stride += r.v * dt * (Math.PI / r.strideLength());
      r.drivePitch = 0;
      return;
    }
    const i0 = Math.max(0, Math.floor(x));
    const i1 = Math.min(last, i0 + 1);
    const f = Math.max(0, Math.min(1, x - i0));
    const d = (tr[i0] + (tr[i1] - tr[i0]) * f) / 10;
    r.v = dt > 0 ? Math.max(0, (d - r.d) / dt) : r.v;
    r.d = d;
    r.stride += r.v * dt * (Math.PI / r.strideLength());
    r.drivePitch = r.pitchAt();
  }

  function finishRace() {
    // Pose par engine.ts juste avant l'appel, lu une seule fois.
    const plante = !!G.finPlante; G.finPlante = false;
    // Le fantome court hors de G.runners (il n'a pas d'IA), mais il doit
    // apparaitre au classement comme n'importe quel adversaire. S'il n'a pas
    // eu le temps de finir avant l'arret de la course, on lui rend son chrono
    // reel plutot que de l'afficher abandonnant.
    let field = G.runners;
    if (G.ghost) {
      const gr = G.ghost.runner;
      if (gr.finishTime == null) gr.finishTime = G.ghost.time || null;
      // A plusieurs, l'adversaire designe vit DANS G.runners : l'y ajouter une
      // seconde fois le faisait figurer deux fois au classement d'arrivee, une
      // ligne par exemplaire du meme coureur.
      if (field.indexOf(gr) < 0) field = G.runners.concat([gr]);
    }
    const order = field.slice().sort((a, b) =>
      (a.finishTime === null ? 1e9 : a.finishTime) -
      (b.finishTime === null ? 1e9 : b.finishTime));
    G.ranking = order;
    const rank = order.indexOf(G.player) + 1;
    G.won = rank === 1 && G.player.finishTime !== null;
    G.badge = null; G.entryRank = null;
    if (G.player.finishTime !== null) {
      const p = recordTime(G.levelIdx, G.player.finishTime);
      G.entryRank = p;
      if (p === 1) G.badge = ['new_record', GOLD];
      else if (p && p <= 3) G.badge = ['top3', CYAN];
      else if (p) G.badge = ['top10', GREEN];
    }
    Audio_.stop();
    // Toute course terminee entre a l'historique personnel, qu'elle batte un
    // record ou non — c'est justement ce que le classement ne peut pas garder.
    recordHistory(G.player.finishTime);
    // One-shot : contre-la-montre. La place face aux adversaires ne decide
    // plus de la suite — on enchaine toujours, et c'est le cumul des chronos
    // qui departage, y compris face au fantome d'un adversaire.
    if (G.mode === 'oneshot') {
      const tt = G.player.finishTime;
      G.runSplits.push(tt);
      G.runTime += tt || 0;
      G.shotTraces.push(G.recTrace || []);
      save(); G.flash = 1;
      // UN MODE QUI A UN ADVERSAIRE A BATTRE DIT LUI-MEME QUI A GAGNE. Seul,
      // le moteur ne sait que « tu as passe la ligne » : il jouait la victoire
      // a qui finissait derriere Aurel Manga. Le crochet (G.sonDArrivee, pose
      // par le defi des vedettes) rend le nom d'une phrase de fin, ou null
      // pour garder le son ordinaire.
      const son = G.sonDArrivee ? G.sonDArrivee() : null;
      if (son) Audio_.cue(son); else Audio_.sfx(tt !== null ? 'win' : 'lose');
      // RESTE PLANTE APRES L'ARRIVEE DE TOUS (engine.ts, G.finPlante) : c'est
      // la fin de la partie, pas seulement de cette course. Les epreuves
      // restantes comptent pour abandon, comme apres un faux depart.
      if (plante) {
        while (G.runSplits.length < G.shotRaces.length) G.runSplits.push(null);
        while (G.shotTraces.length < G.shotRaces.length) G.shotTraces.push([]);
        G.shotIdx = G.shotRaces.length - 1;
      }
      if (G.shotIdx + 1 < G.shotRaces.length) { G.state = 'result'; return; }
      G.state = 'winall'; return;
    }
    if (G.won) {
      G.runSplits.push(G.player.finishTime);
      G.runTraces.push(G.recTrace || []);
      G.runTime += G.player.finishTime;
      G.furthest[G.raceKey] = Math.max(G.furthest[G.raceKey] || 0, G.levelIdx + 1);
      // CHAQUE ETAPE GAGNEE RAPPORTE DES PIECES (1, 1, 2, 3, 5, puis 15 pour
      // les ZEZE — le bareme vit sur le serveur, worker/src/pieces.js). Une
      // carriere seulement, pas un rejeu. Le crochet ne doit rien casser.
      if (G.mode === 'campaign' && !G.rejeu && G.onEtapeGagnee && G.runId
          && G.levelIdx < NB_ETAPES) {
        try { G.onEtapeGagnee(G.runId, String(G.raceKey), G.levelIdx); } catch (e) { /* pieces perdues, course intacte */ }
      }
      if (G.levelIdx + 1 >= NB_ETAPES) {
        // Une carriere reprise par un Continue n'entre pas aux meilleurs
        // parcours : son cumul ne compte que les courses gagnees, la
        // tentative ratee en moins — ce serait un parcours qu'on achete.
        G.runRank = G.runContinues ? null : recordRun(G.runTime); save(); G.flash = 1;
        // UNE CARRIERE GAGNEE DE BOUT EN BOUT : on la compte, c'est la clef de
        // la Legende (game/legende/compte.ts, branche par engine.ts). On n'arrive
        // ici que par la : une carriere part toujours de la premiere etape
        // (startRun) et s'arrete a la premiere defaite. Le crochet ne doit rien
        // pouvoir casser — le sacre passe avant le compte.
        if (!G.rejeu && G.onCarriereGagnee) {
          try { G.onCarriereGagnee(G.raceKey); } catch (e) { /* compte perdu, sacre intact */ }
        }
        Audio_.sfx('win');
        // LE GENERIQUE, APRES LE SACRE.
        //
        // La carriere s'arretait sur l'ecran de sacre, puis sur le tableau des
        // chronos : six etapes gagnees se terminaient par un formulaire. Une
        // fin en a maintenant une — sa scene et son morceau, voir
        // game/generique.ts et game/scene-generique.ts.
        queueCuts(['defeat', 'champion', 'ending'], 'winall');
        return;
      }
      save(); G.flash = 1; Audio_.sfx('win');
      queueCuts(['defeat'], 'result'); return;
    }
    save(); Audio_.sfx('lose'); G.overChoice = 0;
    queueCuts(['taunt'], 'over'); return;
  }

  // --- projection -----------------------------------------------------
  // Echelle commune a toute l'interface. On prend la plus petite des deux
  // dimensions rapportee a un ecran de reference : sur un telephone etroit
  // et haut, se caler sur la hauteur seule ferait deborder tout le texte.
  function ui() {
    return Math.max(0.62, Math.min(1.7, Math.min(G.VW / 430, G.VH / 660)));
  }
  function scaleM() {
    return ui() * (G.race.arc > 0 ? 44 : 30) * zoomDuGenerique() * zoomDuMode()
      * zoomDeLaPresentation();
  }
  /* LE CADRAGE D'UN MODE — pose par le mode, remis par lui.
     ---------------------------------------------------------------------
     `G.zoomMode` et `G.angleMode` sont la moitie moteur du chantier de
     camera de l'edition d'Halloween. Un sprint se court vu de 26,6° au-dessus
     de l'horizon, ce qui montre bien une course ; une fuite se court plus bas
     et plus pres, ou l'on ne voit plus la piste mais ce qui arrive derriere.

     POURQUOI ICI ET PAS DANS LE MODE. `scaleM` est appele dix-neuf fois dans
     ce fichier, et l'angle treize : un mode ne peut pas les intercepter de
     l'exterieur. Il pose donc deux nombres sur `G`, et le rendu les lit —
     exactement comme `G.obstacles` et `G.pasMolosse`, qui sont deja la
     facon dont un mode parle au moteur sans que le moteur le connaisse.

     L'ANGLE, LUI, N'EST PAS ICI : il vit dans `C.ISO_COS` / `C.ISO_SIN`, que
     le mode ecrit a l'armement et remet au rangement. Deux endroits plutot
     qu'un, parce que le zoom est un facteur d'echelle et l'angle une
     direction — les melanger dans une seule valeur aurait demande de
     recalculer l'un a partir de l'autre a chaque image.

     VAUT 1 PARTOUT AILLEURS, donc le sprint ne change pas d'un pixel. */
  function zoomDuMode() {
    return G.zoomMode || 1;
  }
  // LE PLAN SERRE DU GENERIQUE. Le tour d'honneur se joue dans le stade, a
  // l'echelle du monde (voir game/scene-generique.ts) ; a l'echelle de la
  // course, le champion n'y mesurait qu'une soixantaine de pixels. La scene
  // pose son cadrage dans `G.zoomScene`, et il ne vaut QUE pendant elle : lu
  // ici sous condition, il ne peut pas deborder sur l'ecran d'apres.
  function zoomDuGenerique() {
    return (G.state === 'cut' && G.cut && G.cut.kind === 'ending' && G.zoomScene) || 1;
  }
  // LE PLAN QUI SE RESSERRE sur l'athlete presente (voir presenterCoureur).
  // Il ne vaut que pendant le decompte, ou vit la presentation : lu hors de
  // lui, un reste de zoom deborderait sur la course.
  function zoomDeLaPresentation() {
    return (G.state === 'count' && G.zoomPres) || 1;
  }
  // Pendant la course, le joueur doit rester au centre exact de l'image ;
  // ailleurs (titre, cinematiques...) on garde la composition d'origine,
  // decalee pour laisser de la place au HUD et au decor.
  // L'elimination au faux depart garde le cadre de la course : c'est la meme
  // piste, figee, et elle ne doit pas sauter d'un dixieme d'ecran a l'instant
  // ou le joueur est elimine.
  function originX() {
    if (G.state === 'race' || G.state === 'count' || G.state === 'falseout') return G.VW * 0.5;
    return G.VW * (G.portrait ? 0.58 : 0.60);
  }
  function originY() {
    // AU FAUX DEPART, LE JOUEUR DESCEND SOUS LE TEXTE (24/10) : il jaillit des blocs puis se prend la
    // tete (faux-depart.ts), et la cinematique (FalseStartCut) assombrit la bande du milieu, de 32 a
    // 68 % de la hauteur. Il y glisse en huit dixiemes de seconde, sans sauter.
    if (G.state === 'falseout') {
      const u = Math.min(1, (G.falseOutT || 0) / 0.8);
      return G.VH * (0.5 + 0.2 * u * u * (3 - 2 * u));
    }
    if (G.state === 'race' || G.state === 'count') return G.VH * 0.5;
    return G.VH * (G.portrait ? 0.44 : 0.56);
  }

  const WROT = -14 * Math.PI / 180, WC = Math.cos(WROT), WS = Math.sin(WROT);
  function ground(X, Y) {
    let ax = X - G.camX, ay = Y - G.camY;
    if (G.track && G.track.curved) {
      const t = ax * WC - ay * WS; ay = ax * WS + ay * WC; ax = t;
    }
    const m = scaleM(), u = ax * m, v = ay * m;
    return [originX() - u * C.ISO_COS + v * C.ISO_COS,
            originY() - u * C.ISO_SIN - v * C.ISO_SIN];
  }
  function solid(X, Y, z) {
    const p = ground(X, Y);
    return [p[0], p[1] - z * scaleM()];
  }
  function depthOf(X, Y) {
    let ax = X - G.camX, ay = Y - G.camY;
    if (G.track && G.track.curved) {
      const t = ax * WC - ay * WS; ay = ax * WS + ay * WC; ax = t;
    }
    return (ax + ay) * scaleM();
  }

  /**
   * La presentation des athletes, sur la piste.
   *
   * Le moteur est deja entre en course — decompte suspendu, tout le monde en
   * place dans son couloir — et cette fonction ne fait que trois choses : elle
   * amene la camera sur celui qu'on presente, elle lui fait lever les bras, et
   * elle laisse les autres tranquilles.
   *
   * Le salut n'est pas une animation nouvelle : c'est `celebrate`, deja utilise
   * par les cinematiques, qui melange la position des bras vers le haut. Un
   * geste que le jeu sait deja faire vaut mieux qu'un geste de plus a entretenir.
   *
   * `reglages.bulle` : le mot court que l'athlete a pose pour son creneau
   * (demi-finales et finale du championnat), dessine en bulle au-dessus de
   * lui par drawBulle. Pose a CHAQUE appel, et pas seulement au changement
   * d'athlete : chaque appel ouvre un creneau, et une bulle ne doit jamais
   * survivre a celui qui l'a posee.
   */
  function presenterCoureur(r, reglages) {
    const nouveau = (r || null) !== G.presente;
    G.presente = r || null;
    const bulle = r && reglages && typeof reglages.bulle === 'string' ? reglages.bulle.trim() : '';
    G.presBulle = bulle || null;
    if (nouveau) {
      G.presDepuis = 0;
      G.presPousse = r && reglages && reglages.pousse > 0 ? reglages.pousse : 0;
    }
  }

  const CELEBRE_MONTEE = 2.6, CELEBRE_DESCENTE = 3.4;

  /**
   * LE PLAN QUI SE RESSERRE — la grammaire des retransmissions quand elles
   * veulent faire monter la tension : la camera ne se contente pas d'arriver
   * sur l'athlete, elle avance lentement vers lui pendant qu'il leve les bras.
   *
   * `pousse` (dans `presenterCoureur`) est l'ampleur de ce zoom avant : 0,2
   * veut dire un cinquieme plus pres a la fin du creneau. Zero, c'est le plan
   * fixe d'avant — ce que demande le reglage « reduire les animations », et
   * ce que garde le direct ordinaire.
   *
   * Au changement d'athlete, le plan se desserre VITE pendant que la camera
   * glisse vers le suivant, puis se resserre LENTEMENT sur lui : la courbe de
   * la poussee part a plat (smoothstep), ce qui laisse au recul le temps de
   * finir avant que l'avancee ne commence.
   */
  const POUSSE_DUREE = 2.6;
  function pousserLePlan(dt) {
    G.presDepuis = (G.presDepuis || 0) + dt;
    const t = Math.min(1, G.presDepuis / POUSSE_DUREE);
    const cible = G.presente && G.presPousse ? 1 + G.presPousse * t * t * (3 - 2 * t) : 1;
    const z = G.zoomPres || 1;
    const vite = cible < z ? 7 : 12;
    G.zoomPres = z + (cible - z) * (1 - Math.exp(-vite * dt));
  }

  function stepPresentation(dt) {
    if (!G.track || !G.runners) return;
    // La camera glisse plus lentement que pendant la course : c'est un
    // travelling de presentation, pas une poursuite.
    const vise = G.presente || G.player;
    if (vise) {
      const p = G.track.pos(vise.d, vise.lane);
      const k = 1 - Math.exp(-3.4 * dt);
      G.camX += (p[0] - G.camX) * k;
      G.camY += (p[1] - G.camY) * k;
    }
    for (const r of G.runners) {
      const cible = r === G.presente ? 1 : 0;
      const vitesse = cible > (r.celebrate || 0) ? CELEBRE_MONTEE : CELEBRE_DESCENTE;
      const c = r.celebrate || 0;
      r.celebrate = c + Math.max(-vitesse * dt, Math.min(vitesse * dt, cible - c));
      // Un souffle dans la foulee : sans lui les athletes sont des statues, et
      // une piste de statues se voit immediatement.
      r.stride += dt * (r === G.presente ? 1.1 : 0.5);
      r.drivePitch = 0;
    }
    pousserLePlan(dt);
  }

  /**
   * Les bras redescendent quand la presentation est finie.
   *
   * `celebrate` est monte a 1 sur l'athlete presente, et redescendu a 0 sur
   * les autres — mais uniquement DANS stepPresentation, qui cesse d'etre
   * appele au coup de pistolet. Le dernier presente gardait donc son salut
   * pendant toute la course : on courait les bras en l'air, sans que rien ne
   * puisse l'annuler avant le retour a l'accueil. C'etait d'autant plus
   * visible que le dernier presente est souvent le joueur lui-meme.
   *
   * On redescend au lieu de remettre a zero d'un coup : un salut qui se coupe
   * net a l'image du depart se voit autant que le salut bloque.
   */
  function finirLesSaluts(dt) {
    G.presente = null;
    // la camera, allee chercher Meba-Mickael pendant son cri (engine.ts,
    // applaudir), revient au joueur
    if (G.viseCamera && G.viseCamera.cri) G.viseCamera = null;
    // La bulle part avec le creneau : elle ne se lit pas pendant le decompte.
    G.presBulle = null;
    // Le plan se desserre avec les bras : le decompte se regarde au cadre de
    // la course, et le coup de pistolet ne doit pas faire sauter l'image.
    G.presPousse = 0;
    if (G.zoomPres && G.zoomPres !== 1) {
      G.zoomPres = 1 + (G.zoomPres - 1) * Math.exp(-5 * dt);
      if (Math.abs(G.zoomPres - 1) < 0.002) G.zoomPres = 1;
    }
    if (!G.runners) return;
    for (const r of G.runners) {
      // et celui qui attendait debout derriere ses blocs (le cri, engine.ts)
      // se laisse aller a la commande : phaseBlocs le pose dans les blocs
      if (r.debout) r.debout = Math.max(0, r.debout - 2.5 * dt);
      // et son cri, s'il n'etait pas tout a fait retombe
      if (r.cri) r.cri = Math.max(0, r.cri - 4 * dt);
      if (r.criHaut) r.criHaut = Math.max(0, r.criHaut - 4 * dt);
      r.criCoup = 0; r.criBond = 0;
      // et l'entree d'Aurel Manga : il baisse le bras, il ne marche plus
      if (r.pointe) r.pointe = Math.max(0, r.pointe - 4 * dt);
      if (r.marche) r.marche = Math.max(0, r.marche - 4 * dt);
      if (!r.celebrate) continue;
      r.celebrate = Math.max(0, r.celebrate - CELEBRE_DESCENTE * dt);
    }
  }

  /* --------------------------------------------- LE RAPPEL, EN CHAMPIONNAT
   *
   * Le premier fautif declenche le rappel, et c'est la salle qui l'annonce :
   * rien ici ne decide qu'il y a eu faux depart. La scene dure ce que la
   * salle a dit (`rappel_ms`, six secondes et demie), et elle est construite
   * pour la TENSION : on sait qu'il y a eu faute, on ne sait pas encore qui.
   *
   *   0 → 1,3 s   le double coup de feu, et tout le monde revient sur la
   *               ligne — en trottinant, tourne vers les blocs, en accelere ;
   *   1,4 → 4,3 s « QUI ? » — une roulette passe de couloir en couloir en
   *               ralentissant, un tic a chaque couloir, le coeur qui bat, et
   *               la camera qui suit le long de la ligne. Juste avant la fin,
   *               elle s'arrete sur un VOISIN… puis bascule sur le fautif ;
   *   4,3 s       le verdict : secousse, eclair rouge, le carton tombe
   *               (l'ecran le dessine, voir ChampDirect) ;
   *   5,4 s       le fautif s'efface, et son couloir reste vide.
   *
   * La roulette n'est PAS dessinee sur la piste — ni nom ni cerceau en
   * championnat : elle vit dans l'interface, et le moteur n'en tient que le
   * calendrier, pour que la camera, le son et l'ecran battent ensemble.
   *
   * Puis le decompte du nouveau depart, le meme qu'au premier.
   */
  const RAPPEL_RETOUR = 1.3, RAPPEL_QUI = 1.4, RAPPEL_VERDICT = 4.3;
  const RAPPEL_SORTIE = 5.4, RAPPEL_FONDU = 0.6;
  /** La fausse fin : l'arret sur le voisin avant la bascule sur le fautif. */
  const RAPPEL_FAUSSE_FIN = 0.55;

  /**
   * Le calendrier de la roulette : [{ t, lane }], le dernier sur le fautif.
   *
   * Deterministe — memes couloirs, meme fautif, meme sequence — pour que deux
   * spectateurs de la meme serie voient la meme scene. Elle va et vient le
   * long de la ligne en ralentissant, et se pose sur un couloir VOISIN du
   * fautif une demi-seconde avant le verdict.
   */
  function rouletteDuRappel(lignes, fautif) {
    const L = lignes.length;
    const iF = lignes.indexOf(fautif);
    if (L < 2 || iF < 0) return [{ t: RAPPEL_VERDICT, lane: fautif }];
    // le voisin : a cote du fautif, du cote ou il y a quelqu'un
    const iV = iF + 1 < L ? iF + 1 : iF - 1;
    const fin = RAPPEL_VERDICT - RAPPEL_FAUSSE_FIN;
    const ecarts = [];
    let g = 0.07, total = 0;
    while (total + g < fin - RAPPEL_QUI) { ecarts.push(g); total += g; g *= 1.13; }
    const echelle = (fin - RAPPEL_QUI) / (total || 1);
    const n = ecarts.length;
    // l'aller-retour le long de la ligne, cale pour finir sur le voisin
    const periode = 2 * (L - 1);
    const aller = (k) => { const m = ((k % periode) + periode) % periode; return m < L ? m : periode - m; };
    let o = 0;
    while (o < periode && aller(o + n) !== iV) o++;
    const out = [];
    let t = RAPPEL_QUI;
    for (let k = 0; k <= n; k++) {
      out.push({ t, lane: lignes[aller(o + k)] });
      if (k < n) t += ecarts[k] * echelle;
    }
    out.push({ t: RAPPEL_VERDICT, lane: fautif });
    return out;
  }

  /**
   * @param fautifs identifiants de salle des fautifs (des cles de joueur)
   * @param moiSorti vrai si le joueur de ce telephone est parmi eux
   * @param coureurs des coureurs du moteur a sortir en plus, designes
   *   directement : c'est ainsi que le rejeu, qui n'a pas de salle, rejoue le
   *   faux depart d'une course deja courue.
   */
  function rappelChamp(fautifs, moiSorti, coureurs) {
    if (!G.track || !G.runners) return;
    const sortants = new Set(coureurs || []);
    for (const id of fautifs || []) {
      const g = G.lives && G.lives.get(id);
      if (g && g.runner) sortants.add(g.runner);
      // Un fictif peut voler le depart : la salle le designe par sa cle, et
      // il n'est pas dans G.lives — il court hors du reseau.
      const f = G.fictifs && G.fictifs.get(id);
      if (f) sortants.add(f);
    }
    if (moiSorti && G.player) sortants.add(G.player);
    const depart = new Map();
    for (const r of G.runners) depart.set(r, r.d);
    const lignes = [...new Set(G.runners.map(r => r.lane))].sort((a, b) => a - b);
    const cibles = [...sortants].map(r => r.lane).sort((a, b) => a - b);
    const vise = [...sortants].sort((a, b) => a.lane - b.lane)[0] || null;
    G.rappel = {
      t: 0, sortants, depart, moiSorti: !!moiSorti, vise,
      // ce que l'ecran lit : les couloirs sur la ligne (en indices du moteur),
      // les fautifs, le calendrier de la roulette et ses trois reperes
      lignes, cibles,
      roulette: rouletteDuRappel(lignes, vise ? vise.lane : lignes[0]),
      qui: RAPPEL_QUI, verdict: RAPPEL_VERDICT,
      iTic: 0, prochainCoeur: RAPPEL_QUI, verdictDit: false,
    };
    // La piste se fige sur la scene : le decompte est suspendu, comme pendant
    // la presentation, et c'est stepRappel qui fait vivre l'image.
    G.state = 'count'; G.countT = -99;
    G.flash = 1; G.shake = 1.2;
    // Le double coup de feu : c'est lui, sur une vraie piste, qui rappelle.
    Audio_.starter('feu');
    setTimeout(() => Audio_.starter('feu'), 190);
  }

  /** Le couloir que la roulette montre a l'instant t, ou null hors roulette. */
  function couloirDeLaRoulette(R) {
    if (!R || R.t < R.qui) return null;
    let lane = null;
    for (const e of R.roulette) { if (e.t <= R.t) lane = e.lane; else break; }
    return lane;
  }

  function stepRappel(dt) {
    const R = G.rappel;
    if (!R || !G.track) return;
    R.t += dt;
    const k = Math.min(1, R.t / RAPPEL_RETOUR);
    const doux = k * k * (3 - 2 * k);
    for (const r of G.runners) {
      const d0 = R.depart.get(r) || 0;
      if (d0 > 0.05 && k < 1) {
        r.d = d0 * (1 - doux);
        r.retour = true;
        // Une foulee de footing, pas de course : on revient, on ne sprinte pas.
        r.stride += dt * 9;
        r.v = 0;
      } else {
        if (d0 > 0.05) r.d = 0;
        r.retour = false;
        // Sur la ligne, on attend le verdict : un souffle, pas une statue.
        r.stride += dt * 0.5;
      }
      r.drivePitch = 0;
      r.celebrate = 0;
      if (R.sortants.has(r)) {
        r.opacite = R.t < RAPPEL_SORTIE ? 1
          : Math.max(0, 1 - (R.t - RAPPEL_SORTIE) / RAPPEL_FONDU);
      }
    }

    // LE SON DE LA ROULETTE : un tic par couloir, le coeur entre les tics,
    // de plus en plus vite a mesure qu'elle ralentit — puis le verdict.
    while (R.iTic < R.roulette.length && R.roulette[R.iTic].t <= R.t) {
      const dernier = R.iTic === R.roulette.length - 1;
      if (!dernier) Audio_.sfx('tic', { gain: 0.34, rate: 0.9 + 0.2 * (R.iTic % 2) });
      R.iTic++;
    }
    if (R.t >= R.qui && R.t < R.verdict && R.t >= R.prochainCoeur) {
      Audio_.sfx('coeur', { gain: 0.7 });
      const avance = (R.t - R.qui) / (R.verdict - R.qui);
      R.prochainCoeur = R.t + 0.62 - 0.26 * avance;
    }
    if (!R.verdictDit && R.t >= R.verdict) {
      R.verdictDit = true;
      G.flash = 1; G.shake = 1.8;
      Audio_.sfx('trip', { gain: 0.8, rate: 0.7 });
      Audio_.cue('dirge');
    }

    // LA CAMERA : la ligne pendant le retour, puis elle suit la roulette de
    // couloir en couloir, et se pose sur le fautif au verdict.
    const lane = R.t >= R.verdict && R.vise ? R.vise.lane
      : (couloirDeLaRoulette(R) ?? 3);
    const p = G.track.pos(0, lane);
    const kc = 1 - Math.exp(-(R.t >= R.qui ? 7 : 3.4) * dt);
    G.camX += (p[0] - G.camX) * kc;
    G.camY += (p[1] - G.camY) * kc;
  }

  /**
   * Remet un coureur dans ses blocs, neuf : ni reaction, ni foulee, ni chrono
   * du depart annule. On repart d'un coureur construit a l'instant, dont on
   * garde ce qui le distingue — son nom, son couloir, son apparence, et ce
   * qui fait de lui le joueur ou un adversaire en direct.
   */
  // ---------------------------------------------------------------------
  // LE PELOTON DU 400 M EN SALLE (piste-salle.js, PELOTON, CONTACT, COUDE)
  // ---------------------------------------------------------------------
  // Un adversaire dont la course se joue ici : ni en direct, ni fantome, ni fictif d'une salle (leur course est
  // ecrite ailleurs, un coup de coude ne la changerait que sur cet ecran). Lui seul donne et prend des coups.
  const adversaireLocal = (o) => !o.isPlayer && !o.isLive && !o.isGhost && !o.fictif;
  // la part du peloton faite : rabattu (diagonale passee a moitie au moins), on y occupe une place
  const auPeloton = (T, r) => T.rabattu(r.d, r.lane) >= 0.5;
  // (le dessin 2D : la place en travers, prise pendant la diagonale — course-3d.ts fait de meme)
  function enPelotonDessin(T, r, d) {
    return T.salle && T.salle.rabat ? T.rabattu(d, r.lane) * (r.travers || 0) : 0;
  }
  // Le geste du coude, a l'image : monte en 0,08 s, tenu 0,1 s, rendu en 0,17 s (Runner.coude, voir pose).
  const COUDE_IMAGE = { monte: 0.08, tient: 0.1, rend: 0.17 };
  function poidsCoude(r) {
    if (r.coudeT == null) return 0;
    const t = G.elapsed - r.coudeT, K = COUDE_IMAGE;
    if (t < 0 || t > K.monte + K.tient + K.rend) return 0;
    return t < K.monte ? t / K.monte : t < K.monte + K.tient ? 1 : 1 - (t - K.monte - K.tient) / K.rend;
  }
  /** Ce que le joueur voit d'un geste : un mot, une ligne dessous, une couleur (RaceHUD.tsx, hud-film.ts). */
  function annoncerGeste(cle, sous, ton) {
    G.geste = { cle, sous: sous || null, ton: ton || 'neutre' };
    G.gesteFlash = 1.6;
  }

  // LE PELOTON A CHAQUE PAS (engine.ts) : la place de chacun en travers (Track.placerPeloton), le geste du coude
  function placerPeloton(dt) {
    const T = G.track, P = T && T.salle;
    if (!P || !P.rabat) return;
    T.placerPeloton(G.runners, dt);
    for (const r of G.runners) {
      if (!r) continue;
      // le geste du coude, et ce qu'il reste d'un coup pris (pose : fallShape ; stepAI ne l'use pas)
      r.coude = poidsCoude(r);
      if (!r.isPlayer) {
        if (r.fallAnim > 0) r.fallAnim = Math.max(0, r.fallAnim - dt / C.FALL_TIME);
        if (r.colere > 0) r.colere = Math.max(0, r.colere - dt);
      }
    }
  }

  // LE JOUEUR DANS LE PELOTON DU 400 M EN SALLE : appelee a chaque pas (this), avant qu'il n'avance (Runner.stepPlayer)
  function bousculade(dt) {
    const T = G.track;
    if (!T || !T.salle || !T.salle.rabat || this.finished) return;
    const P = T.salle, Z = P.coude;
    // son chemin : loin de la corde, un virage est plus long (Track.trajetPeloton)
    this.trajet = T.trajetPeloton(this.d, this.lane, this.travers);
    if (!auPeloton(T, this)) return;
    // ENFERME (Track.placerPeloton) : derriere le coureur de sa place, il ne court pas plus vite que lui
    if (T.retenir(this, G.runners)) {
      if (!this.ditEnferme) { this.ditEnferme = true; annoncerGeste('enferme', null, 'alerte'); }
    } else if (!this.enferme) this.ditEnferme = false;
    // LES COUPS DE COUDE DES ADVERSAIRES : PAR_S par seconde a qui reste a leur hauteur, trois fois plus en colere
    this.repitCoude = Math.max(0, (this.repitCoude || 0) - dt);
    if (this.repitCoude <= 0) {
      for (const o of G.runners) {
        if (o === this || !adversaireLocal(o) || o.finished || !T.auContact(this, o, Z)) continue;
        if (Math.random() >= Z.parS * (o.colere > 0 ? 3 : 1) * dt) continue;
        o.coudeT = G.elapsed; o.coudeCote = (o.travers || 0) < (this.travers || 0) ? -1 : 1;
        this.v *= Z.recu;
        this.fallAnim = Math.max(this.fallAnim, 0.35);
        this.repitCoude = Z.repitRecu;
        this.coupsRecus = (this.coupsRecus || 0) + 1;
        G.shake = Math.max(G.shake || 0, 0.5);
        Audio_.sfx('trip', { gain: 0.5, rate: 1.3 });
        annoncerGeste('coude_recu', o.name, 'alerte');
        break;
      }
    }
    // LES ACCROCHAGES avec un adversaire en direct, un fantome ou un fictif : un contact subi, comme avant (CONTACT)
    this.repitContact = Math.max(0, (this.repitContact || 0) - dt);
    if (this.repitContact > 0) return;
    for (const o of G.runners) {
      if (o === this || adversaireLocal(o) || !T.auContact(this, o)) continue;
      this.v *= P.contact.garde;
      this.fallAnim = Math.max(this.fallAnim, 0.35);
      this.repitContact = P.contact.repit;
      this.contacts = (this.contacts || 0) + 1;
      break;
    }
  }

  /**
   * LE JOUEUR DONNE UN COUP DE COUDE (engine.ts, coupDeCoude) : au voisin le plus proche s'il est au coude a coude
   * (piste-salle.js, COUDE), sinon dans le vide. Rend ce qui s'est passe : 'touche', 'vide', ou null (rien a faire ici).
   */
  function coupDeCoude() {
    const T = G.track, p = G.player;
    if (!T || !T.salle || !T.salle.rabat || !p || p.finished || G.state !== 'race' || !auPeloton(T, p)) return null;
    const Z = T.salle.coude;
    if ((p.repitDonne || 0) > G.elapsed) return null;
    p.repitDonne = G.elapsed + Z.repit;
    let cible = null;
    for (const o of G.runners) {
      if (o === p || !adversaireLocal(o) || o.finished || !T.auContact(p, o, Z)) continue;
      if (!cible || Math.abs(o.d - p.d) < Math.abs(cible.d - p.d)) cible = o;
    }
    p.coudeT = G.elapsed;
    if (!cible) {
      p.coudeCote = 1;
      p.v *= Z.vide;
      annoncerGeste('coude_vide', null, 'neutre');
      return 'vide';
    }
    // (la corde est a gauche : le voisin plus pres d'elle prend le coude gauche)
    p.coudeCote = (cible.travers || 0) < (p.travers || 0) ? 1 : (cible.travers || 0) > (p.travers || 0) ? -1 : 1;
    p.v *= Z.cout;
    cible.retardVise = Math.max(cible.retardVise || 0, cible.retard || 0) + Z.retard;
    cible.fallAnim = Math.max(cible.fallAnim || 0, 0.45);
    cible.colere = Z.colere;
    p.coupsDonnes = (p.coupsDonnes || 0) + 1;
    G.shake = Math.max(G.shake || 0, 0.35);
    Audio_.sfx('trip', { gain: 0.45, rate: 0.85 });
    annoncerGeste('coude_donne', cible.name, 'bon');
    return 'touche';
  }

  /**
   * LE JOUEUR CHANGE DE COULOIR AU PELOTON DU 400 M EN SALLE (engine.ts) : 2, le couloir 2 — ni coups ni
   * enfermement, plus de chemin dans les virages ; 1, retour au couloir 1. Rend true si la place change.
   */
  function changerCouloir(vers) {
    const T = G.track, p = G.player;
    if (!T || !T.salle || !T.salle.rabat || !p || p.finished || G.state !== 'race' || !auPeloton(T, p)) return false;
    const dehors = vers === 2;
    if (!!p.couloir2 === dehors) return false;
    p.couloir2 = dehors;
    annoncerGeste(dehors ? 'couloir_2' : 'couloir_1', null, 'neutre');
    return true;
  }
  function reposer(r) {
    const R = G.race;
    const neuf = r.isPlayer
      ? new Runner(r.name, r.lane, { isPlayer: true, maxSpeed: R.maxSpeed,
                                     best: R.best, total: G.track.total, record: enTroisD(K.RECORDS_DU_MONDE, R.key) || null,
                                     allure: enTroisD(K.ALLURE_DU_JOUEUR, R.key) })
      : new Runner(r.name, r.lane, { maxSpeed: R.maxSpeed, total: G.track.total,
                                     pool: LEVELS[G.levelIdx].pool, record: enTroisD(K.RECORDS_DU_MONDE, R.key) || null,
                                     allure: 1 / (enTroisD(K.CONVERSION_ADVERSAIRES, R.key) || 1) });
    if (neuf.isPlayer) neuf.cadenceLancee = !r.enHaies;
    if (neuf.isPlayer && G.track.salle) { const T = G.track; neuf.pente = (s, v) => T.accelPente(s, neuf.lane, v); neuf.bouscule = bousculade; }
    const garde = { name: r.name, lane: r.lane, look: r.look, isPlayer: r.isPlayer,
                    isGhost: r.isGhost, isLive: r.isLive, repere: r.repere,
                    fictif: r.fictif, cibleFictive: r.cibleFictive };
    Object.assign(r, neuf, garde);
    r.retour = false; r.opacite = 1; r.celebrate = 0;
    // Un fictif repart avec le chrono que la salle lui a fixe.
    if (r.fictif && r.cibleFictive) r.setPace(r.cibleFictive);
  }

  /**
   * La fin de la scene : les fautifs quittent la piste, les autres repartent
   * de leurs blocs, et le decompte du nouveau depart commence.
   *
   * @param dansMs l'attente jusqu'au nouveau pistolet, chez soi ; null si
   *   personne ne repart (tous fautifs).
   * @param reArmer appele une fois les coureurs remis dans leurs blocs, avant
   *   le decompte : le rejeu y rend a chacun son chrono vise, que `reposer`
   *   efface avec le reste.
   */
  function finRappelChamp(dansMs, departA, reArmer) {
    const R = G.rappel;
    G.rappel = null;
    if (!R) return;
    for (const r of R.sortants) {
      const i = G.runners.indexOf(r);
      if (i >= 0) G.runners.splice(i, 1);
      if (G.lives) {
        for (const [id, g] of [...G.lives]) {
          if (g.runner === r) { G.lives.delete(id); if (G.ghost === g) G.ghost = null; }
        }
      }
      if (G.fictifs) {
        for (const [id, f] of [...G.fictifs]) if (f === r) G.fictifs.delete(id);
      }
    }
    if (R.moiSorti) {
      G.spectateur = true;
      if (!G.suivi || R.sortants.has(G.suivi)) G.suivi = premierEnLice();
    }
    // Le spectateur qui suivait un fautif — un fictif compris — change de couloir.
    else if (G.suivi && R.sortants.has(G.suivi)) G.suivi = premierEnLice();
    for (const r of G.runners) reposer(r);
    if (G.lives) {
      for (const g of G.lives.values()) {
        Object.assign(g, { cible: 0, vEst: 0, depuis: 0, c: null, hist: [[0, 0]],
                           fin: null, abandon: false, trace: [], time: 0 });
      }
    }
    G.elapsed = 0; G.acc = 0;
    G.recTrace = []; G.recNext = 0;
    G.reactShown = G.transShown = false;
    G.reactFlash = G.transFlash = G.falseFlash = G.stumbleFlash = G.gesteFlash = 0; G.geste = null;
    G.photo = null; G.liveFin = null;
    if (reArmer) reArmer();
    if (dansMs != null) liveDepart(dansMs, departA);
  }

  /** Le coureur du plus petit couloir encore sur la piste, pour la camera. */
  function premierEnLice() {
    let mieux = null;
    for (const g of (G.lives || new Map()).values()) {
      if (!mieux || g.runner.lane < mieux.lane) mieux = g.runner;
    }
    for (const f of (G.fictifs || new Map()).values()) {
      if (!mieux || f.lane < mieux.lane) mieux = f;
    }
    return mieux;
  }

  /** Spectateur : suivre ce coureur-la. */
  function suivreCoureurChamp(id) {
    const g = G.lives && G.lives.get(id);
    if (g && g.runner) { G.suivi = g.runner; return; }
    const f = G.fictifs && G.fictifs.get(id);
    if (f) G.suivi = f;
  }

  /**
   * LA FERVEUR DU STADE, de 0 a 1.
   *
   * Le public etait le meme au coup de pistolet et sur la ligne : chacun
   * changeait de geste a son heure, sans rien savoir de la course. Ce nombre
   * est ce que le stade SAIT d'elle. Il se tait avant le depart, monte a
   * mesure que la tete approche de l'arrivee, gagne un cran sur un coude a
   * coude du joueur dans le dernier tiers, explose quand le premier franchit
   * la ligne, puis retombe.
   *
   * Les gradins le lisent pour se lever et s'enflammer (voir tribune.js).
   *
   * La nuit d'Halloween n'en a pas : ce qui se tient dans ce cimetiere n'est
   * pas venu pour applaudir (voir son entree dans sprinter-core.js).
   */
  function cibleFerveur() {
    const lvl = LEVELS[G.levelIdx];
    if (G.pasMolosse || (lvl && lvl.theme === 'halloween')) return 0;
    const s = G.state;
    // La presentation des athletes fait parler les gradins ; le decompte
    // les fait taire. C'est le silence d'avant le coup de pistolet.
    if (s === 'count') return G.countT <= -90 ? 0.2 : 0.06;
    if (s === 'cut') return 0.16;
    if (s !== 'race' || !G.track) return 0;
    const tot = G.track.total;
    let tete = 0, premier = null, rival = Infinity;
    const P = G.player;
    for (const r of G.runners) {
      if (r.isGhost) continue;
      if (r.d > tete) tete = r.d;
      if (r.finished && r.finishTime != null && (premier === null || r.finishTime < premier))
        premier = r.finishTime;
      if (P && r !== P) rival = Math.min(rival, Math.abs(r.d - P.d));
    }
    // L'OVATION : un pic a l'arrivee du premier, qui s'eteint en quelques
    // secondes sans jamais retomber au murmure — la course est finie, pas
    // oubliee.
    if (premier !== null) return 0.55 + 0.45 * Math.exp(-(G.elapsed - premier) / 3.2);
    const q = Math.min(1, tete / tot);
    let e = 0.24 + 0.52 * q * q;
    if (P && q > 0.6 && rival < 1.5) e += 0.12;
    return Math.min(1, e);
  }
  function majFerveur(dt) {
    const cible = cibleFerveur();
    const cur = G.ferveur || 0;
    // Le stade s'enflamme vite et se calme lentement.
    const k = 1 - Math.exp(-(cible > cur ? 3.0 : 0.9) * dt);
    G.ferveur = cur + (cible - cur) * k;
    if (G.ferveur < 0.002 && cible === 0) G.ferveur = 0;
  }

  function followCam(dt) {
    // Sorti au faux depart, on regarde : la camera accompagne le coureur
    // choisi, plus le joueur qui n'est plus sur la piste.
    const vise = (G.spectateur && G.suivi) || G.player;
    // LA MEUTE DE LA NUIT (halloween.ts) : le mordu regarde celui que la bete
    // chasse, et la camera va dans SON couloir. Au couloir 3, une camera aussi
    // basse le laissait au bord de l'ecran, a moitie dehors.
    const lane = G.spectateur && G.suivi && G.pasMolosse ? G.suivi.lane : 3;
    const relais = G.spectateur ? null : cibleRelais();
    const T = G.track, s = relais != null ? relais : (vise ? vise.d : 0);
    // La camera vise la position exacte du joueur (pas de decalage vers
    // l'avant) : combine a l'origine centree, il reste au milieu de l'ecran.
    //
    // Sauf quand un jeu la pose lui-meme : le sauteur ne court pas dans le
    // couloir 4 mais sur sa piste d'elan, dans la pelouse, et la camera doit
    // aller le chercher la, puis garder la fosse dans le cadre. Voir
    // longueur-course.js.
    const p = G.viseCamera ? G.viseCamera() : T.pos(s, lane);
    const tx = p[0], ty = p[1];
    const k = 1 - Math.exp(-6.5 * dt);
    G.camX += (tx - G.camX) * k; G.camY += (ty - G.camY) * k;
  }

  // --- rendu de la piste ---------------------------------------------
  // Decoupage de la piste en tranches. Dans le virage, trente segments de
  // six degres se voyaient : la courbe apparaissait facettee. On echantillonne
  // maintenant tous les 1,2 m environ, et la ligne droite au meme pas pour
  // que les bandes du decor gardent la meme longueur partout.
  const ARC_STEPS = 96;
  function segLen() { return Math.PI * C.R1 / ARC_STEPS; }
  function decorStride() { return G.track.curved ? 12 : 4; }
  /**
   * @param pas  longueur d'une tranche, en metres. Sans argument, le pas de
   *   rendu habituel — celui qui a ete regle pour que la courbe ne se voie pas
   *   facettee. Un appelant qui a besoin de tranches PLUS FINES que le decor
   *   (les passes de tondeuse, qui font six metres et non douze) le demande
   *   ici plutot que de refaire la geometrie du tour de son cote.
   */
  function samples(pas) {
    const T = G.track, out = [];
    if (T.curved) {
      const N = pas ? Math.max(8, Math.round(Math.PI * C.R1 / pas)) : ARC_STEPS;
      const st = Math.PI * C.R1 / N;
      // LA PISTE NE COMMENCE PAS AU DEPART. Un 200 m part a l'entree du
      // virage, et le trace du jeu commencait la : derriere le couloir 1 il
      // n'y avait rien, et le coureur de ce couloir — qui part le plus en
      // arriere — posait ses blocs au bord du vide. Une piste est un ovale :
      // avant le virage vient la ligne opposee. On en dessine donc quarante
      // metres, dans le prolongement exact du trace (voir Track.posLap2).
      if (!T.fullLap) {
        const debut = Math.max(st, T.straight - 40);
        for (let x = debut; x < T.straight - st * 0.5; x += st) out.push([false, x, 1]);
      }
      for (let i = 0; i <= N; i++)
        out.push([true, Math.PI * (1 - i / N), 0]);
      const s1End = T.fullLap ? T.straight : T.straight + finDuDecor();
      for (let x = st; x <= s1End; x += st) out.push([false, x, 0]);
      // Tour complet (400 m) : second virage + seconde ligne droite,
      // symetriques du premier couple (voir Track.posLap2), pour que le
      // decor (pelouse, gradins, couloirs) existe sur tout le tour et pas
      // seulement sur la moitie ou demarre la course.
      if (T.fullLap) {
        for (let i = 0; i <= N; i++)
          out.push([true, Math.PI * (1 - i / N), 1]);
        // La ligne opposee s'arrete a l'arrivee, ou le premier virage — deja
        // la, en tete de liste — prend le relais : la decelaration se court
        // dans le virage, comme sur une vraie piste (voir Track.posLap2).
        // Prolongee tout droit, elle traversait en biais les couloirs et les
        // gradins du depart.
        for (let x = st; x < T.straight - st * 0.5; x += st) out.push([false, x, 1]);
        out.push([false, T.straight, 1]);
      }
    } else {
      // Le terrain continue derriere la ligne de depart. A vingt metres, un
      // telephone tenu debout montrait deja le bout du stade — un coin de
      // ciel en bas de l'image, sous les blocs.
      const d = pas || 12;
      for (let x = -60; x <= T.straight + finDuDecor() + d; x += d) out.push([false, x, 0]);
    }
    return out;
  }
  // ET IL CONTINUE APRES L'ARRIVEE. Le stade s'arretait douze metres apres la
  // zone de decelaration : en course la camera, centree sur le coureur, n'y
  // arrivait jamais. Les scenettes d'apres course, elles, cadrent plus a droite
  // et plus bas — et depuis qu'elles ne sont plus voilees de noir et de flou,
  // le coin du haut montrait le bout du monde : un aplat de ciel au bout de la
  // piste. On prolonge donc le decor de quarante metres de plus, comme
  // derriere le depart.
  function finDuDecor() {
    return C.RUNOUT + 40;
  }
  // Les eclats d'appareils dans la tribune : en course, et dans les scenettes,
  // qui se jouent devant le meme public — un sacre sans un flash dans les
  // gradins serait une photo de stade vide.
  function flashsActifs() {
    return G.state === 'race' || G.state === 'count' || G.state === 'cut';
  }
  // TROIS FONCTIONS PORTENT LE RENDU DU DECOR, ET CHACUNE ALLOUAIT.
  //
  // band(), bandBrute() et bandPattern() tracent toutes les surfaces du
  // stade — piste, pelouse, gradins, bandes, voiles. Pour CHAQUE sommet
  // elles faisaient quatre tableaux : celui de ptOf, celui du spread qui le
  // deplie, celui de ground, celui de solid. Mesure en course : 1 289 appels
  // a ground par image, soit pres de quatre-vingt mille tableaux par
  // seconde, et le ramasse-miettes qui passe quarante fois par seconde. Sur
  // un telephone, chaque passage est l'a-coup qu'on voit dans le defilement.
  //
  // Les versions « Into » ecrivent dans un tampon fourni. Les anciennes
  // restent, mot pour mot, pour les dizaines d'appelants qui gardent le
  // point qu'on leur rend — c'est la meme geometrie, ecrite deux fois pour
  // que rien d'autre n'ait a bouger.
  const _ptA = [0, 0], _ptB = [0, 0], _solA = [0, 0];

  function ptOfInto(sm, r, out) {
    const T = G.track;
    if (!T.curved) { out[0] = sm[1]; out[1] = r; return out; }
    if (sm[2] === 1) {
      if (sm[0] && T.salle) {
        // l'anneau couvert : ses virages sont allonges (piste-salle.js)
        const q = T.salle.virage(sm[1], r - T.salle.rayon);
        out[0] = T.straight + q[0]; out[1] = -q[1];
      } else if (sm[0]) {
        out[0] = T.straight + r * Math.sin(sm[1]);
        out[1] = -r * Math.cos(sm[1]);
      } else { out[0] = T.straight - sm[1]; out[1] = -r; }
      return out;
    }
    const q = T.posR(sm[1], r, sm[0]);
    out[0] = q[0]; out[1] = q[1];
    return out;
  }

  function groundInto(X, Y, out) {
    let ax = X - G.camX, ay = Y - G.camY;
    if (G.track && G.track.curved) {
      const t = ax * WC - ay * WS; ay = ax * WS + ay * WC; ax = t;
    }
    const m = scaleM(), u = ax * m, v = ay * m;
    out[0] = originX() - u * C.ISO_COS + v * C.ISO_COS;
    out[1] = originY() - u * C.ISO_SIN - v * C.ISO_SIN;
    return out;
  }

  /** Le point d'un echantillon de piste, projete a l'ecran, sans allocation. */
  function sommetInto(sm, r, z, out) {
    ptOfInto(sm, r, _ptB);
    groundInto(_ptB[0], _ptB[1], out);
    if (z) out[1] -= z * scaleM();
    return out;
  }

  function ptOf(sm, r) {
    const T = G.track;
    if (!T.curved) return [sm[1], r];
    if (sm[2] === 1) {
      // Second demi-tour (voir Track.posLap2) : meme rotation de 180
      // degres + translation, mais a partir d'un angle phi deja calcule
      // (comme pour le premier virage) plutot que d'une distance s.
      if (sm[0] && T.salle) { const q = T.salle.virage(sm[1], r - T.salle.rayon); return [T.straight + q[0], -q[1]]; }
      if (sm[0]) return [T.straight + r * Math.sin(sm[1]), -r * Math.cos(sm[1])];
      return [T.straight - sm[1], -r];
    }
    return T.posR(sm[1], r, sm[0]);
  }
  /**
   * LA PART DU TRACE QUI SE VOIT.
   *
   * En virage, le trace compte pres de deux cent soixante echantillons — un
   * tous les metre vingt, sur la ligne droite comme dans la courbe —, et
   * chaque bande du decor les projetait tous, alors que le cadre n'en montre
   * qu'une trentaine. Mesure le 29/09/2026 sur un 200 m, processeur bride
   * comme celui d'un telephone : la tonte et le toit y coutaient a eux deux
   * plus de trois millisecondes par image, presque tout hors champ.
   *
   * Renvoie la tranche contigue des echantillons dont le point (rayon r,
   * hauteur z) tombe dans le cadre elargi de `marge` pixels, et un echantillon
   * de plus de chaque cote : le segment qui entre dans le cadre part d'un
   * point qui n'y est pas. `null` si rien n'y tombe. La marge doit couvrir la
   * demi-largeur de ce qu'on trace et l'ecart entre deux echantillons.
   */
  function fenetre(sm, r, z, marge) {
    let i0 = -1, i1 = -1;
    const x1 = G.VW + marge, y1 = G.VH + marge;
    for (let i = 0; i < sm.length; i++) {
      const p = sommetInto(sm[i], r, z || 0, _solA);
      if (p[0] >= -marge && p[0] <= x1 && p[1] >= -marge && p[1] <= y1) {
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    }
    if (i0 < 0) return null;
    return sm.slice(Math.max(0, i0 - 1), Math.min(sm.length, i1 + 2));
  }
  /**
   * LE CADRE QUE L'IMAGE MONTRE, POUR NE PAS TRACER L'OVALE ENTIER.
   *
   * En virage, chaque bande du stade — piste, pelouse, barrieres, gradins,
   * lignes, et les voiles de la finition — courait sur tout le trace : pres
   * de trois cent quarante echantillons au 400 m, alors que le cadre n'en
   * montre qu'une trentaine. Mesure le 04/10/2026 sur un telephone emule
   * (processeur bride quatre fois) : trente et un mille ordres de dessin par
   * image dans le virage du 400 m, contre douze mille au 100 m, et le
   * virage coutait deux fois et demie la ligne droite.
   *
   * drawWorld pose donc le cadre (poserLeCadre) : le rectangle de la toile,
   * ramene dans le repere ou l'on dessine — la camera d'un passage ou la
   * secousse d'une chute comprises —, elargi de MARGE_CADRE. Chaque passe ne
   * trace alors que la tranche contigue des quadrilateres qui le touchent
   * (trancheVue). Ce qui est dans le cadre ne change pas : memes sommets,
   * memes couleurs. Hors virage, ou le trace ne compte qu'une vingtaine de
   * points, et hors drawWorld, rien n'est decoupe.
   */
  let _cadre = null;
  const MARGE_CADRE = 64;
  const _qA = [0, 0], _qB = [0, 0];
  function poserLeCadre(ctx) {
    _cadre = null;
    if (!G.track || !G.track.curved || !ctx || !ctx.getTransform || !ctx.canvas) return;
    const m = ctx.getTransform();
    if (!m.is2D) return;
    const inv = m.inverse();
    if (!isFinite(inv.a) || !isFinite(inv.e) || !isFinite(inv.f)) return;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < 4; k++) {
      const X = k & 1 ? W : 0, Y = k & 2 ? H : 0;
      const x = inv.a * X + inv.c * Y + inv.e, y = inv.b * X + inv.d * Y + inv.f;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    _cadre = [x0 - MARGE_CADRE, y0 - MARGE_CADRE, x1 + MARGE_CADRE, y1 + MARGE_CADRE];
  }
  /**
   * Les quadrilateres de `sm` (de l'echantillon i au suivant) qui touchent le
   * cadre, entre les rayons rA et rB et les hauteurs zA et zB : [premier,
   * dernier], ou null. La projection est affine en r et en z — z ne fait que
   * monter le point — : deux points par echantillon bornent tout ce qui s'y
   * trace.
   */
  function quadsVus(sm, rA, rB, zA, zB) {
    const c = _cadre, s = scaleM(), hA = (zA || 0) * s, hB = (zB || 0) * s;
    const hMin = Math.min(hA, hB), hMax = Math.max(hA, hB);
    let first = -1, last = -1, pnx = 0, pxx = 0, pny = 0, pxy = 0;
    for (let i = 0; i < sm.length; i++) {
      sommetInto(sm[i], rA, 0, _qA);
      sommetInto(sm[i], rB, 0, _qB);
      const nx = Math.min(_qA[0], _qB[0]), xx = Math.max(_qA[0], _qB[0]);
      const ny = Math.min(_qA[1], _qB[1]) - hMax, xy = Math.max(_qA[1], _qB[1]) - hMin;
      if (i > 0 && !(Math.max(xx, pxx) < c[0] || Math.min(nx, pnx) > c[2] ||
                     Math.max(xy, pxy) < c[1] || Math.min(ny, pny) > c[3])) {
        if (first < 0) first = i - 1;
        last = i - 1;
      }
      pnx = nx; pxx = xx; pny = ny; pxy = xy;
    }
    return first < 0 ? null : [first, last];
  }
  /**
   * La tranche de `sm` qui se voit (voir le cadre, plus haut) ; `sm` lui-meme
   * sans cadre. `pas` aligne ses bouts sur les troncons de wall() : un gradin
   * eclaire par pans de `pas` echantillons garde exactement les memes pans.
   */
  function trancheVue(sm, rA, rB, zA, zB, pas) {
    if (!_cadre || sm.length < 3) return sm;
    const q = quadsVus(sm, rA, rB, zA, zB);
    if (!q) return [];
    let a = q[0], b = q[1] + 1;
    if (pas > 1) { a = Math.floor(a / pas) * pas; b = Math.min(sm.length - 1, Math.ceil(b / pas) * pas); }
    return a === 0 && b === sm.length - 1 ? sm : sm.slice(a, b + 1);
  }
  /**
   * Les echantillons du DECOR, pas ceux de la piste : un tous les quatre
   * metres en virage. A cinquante metres de rayon, la corde s'ecarte de l'arc
   * de quatre centimetres — un pixel a l'ecran —, et un toit ou une passe de
   * tondeuse n'a pas besoin de plus. En ligne droite, le pas ordinaire.
   */
  function samplesDecor() {
    // A l'ULTRA, le pas de la piste : quatre centimetres d'ecart a l'arc, c'est
    // cinq pixels a trois pixels par point — la rive du toit en polygone.
    return samples(G.track.curved && !decorUltra() ? 4 : 0);
  }
  function band(ctx, sm, rIn, rOut, col, z) {
    if (sm.length < 2) return;
    ctx.beginPath();
    const zz = z || 0;
    for (let i = 0; i < sm.length; i++) {
      const p = sommetInto(sm[i], rIn, zz, _solA);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    for (let i = sm.length - 1; i >= 0; i--) {
      const p = sommetInto(sm[i], rOut, zz, _solA);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  // LES PAVES DE LA RUELLE (theme `paves`, la nuit du molosse, 09/10).
  //
  // « La piste qui se fond dans la ruelle » : la rue et la piste sont faites
  // des memes pavés, et seule une teinte rouille et des lignes usees disent
  // encore ou court la piste. Une tuile de pierres est dessinee une fois —
  // joints sombres, pierres a peine teintees, un reflet mouille en haut de
  // chacune — en TRANSPARENCE : posee sur l'aplat de la rue, elle fait des
  // pavés gris ; sur la piste, des pavés rouilles. Elle se plaque sur le sol
  // avec la projection meme du jeu (affine au sol, comme les pieces au sol de
  // decors-stades.js) : elle defile avec la piste et suit la camera basse.
  const PAVES_PX = 256;
  let _tuilePaves = null;
  function tuileDePaves() {
    if (_tuilePaves) return _tuilePaves;
    const S = PAVES_PX, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.62)';
    g.fillRect(0, 0, S, S);
    let graine = 9;
    const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    // DES PIERRES IRREGULIERES, PAS DES BRIQUES. Une grille reguliere de
    // pierres rectangulaires, posee a plat a l'ecran, se lisait comme un mur :
    // chaque pave est un galet a sept cotes, de taille et d'assise variables,
    // et les rangs se decalent au hasard.
    const rangs = 10, par = 7, hR = S / rangs, wP = S / par;
    const galet = (cx, cy, rx, ry) => {
      const n = 7, pts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + alea() * 0.4;
        const k = 0.82 + 0.18 * alea();
        pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
      }
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % n];
        const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
        i ? g.quadraticCurveTo(p0[0], p0[1], mx, my) : g.moveTo(mx, my);
      }
      const p0 = pts[0], p1 = pts[1];
      g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
      g.closePath();
    };
    for (let r = 0; r < rangs; r++) {
      const decal = alea();
      for (let k = -1; k <= par; k++) {
        const cx = (k + decal) * wP + (alea() - 0.5) * wP * 0.15;
        const cy = (r + 0.5) * hR + (alea() - 0.5) * hR * 0.12;
        const rx = wP * (0.40 + 0.08 * alea()), ry = hR * (0.38 + 0.08 * alea());
        const ombre = alea(), lustre = alea();
        for (const dx of [0, S]) {
          const x = cx + (cx < S / 2 ? dx : -dx);
          g.globalCompositeOperation = 'destination-out';
          galet(x, cy, rx, ry); g.fillStyle = 'rgba(0,0,0,0.86)'; g.fill();
          g.globalCompositeOperation = 'source-over';
          g.fillStyle = `rgba(0,0,0,${0.04 + 0.22 * ombre})`; g.fill();
          const gr = g.createLinearGradient(0, cy - ry, 0, cy + ry);
          gr.addColorStop(0, `rgba(205,220,240,${0.12 + 0.12 * lustre})`);
          gr.addColorStop(0.5, 'rgba(205,220,240,0)');
          gr.addColorStop(1, 'rgba(0,0,0,0.25)');
          g.fillStyle = gr; g.fill();
        }
      }
    }
    _tuilePaves = c;
    return c;
  }
  let _motifPaves = null, _motifCtx = null;
  function motifDePaves(ctx) {
    if (!_motifPaves || _motifCtx !== ctx) {
      _motifPaves = ctx.createPattern(tuileDePaves(), 'repeat');
      _motifCtx = ctx;
    }
    // LES PIERRES SONT POSEES A L'ECRAN, PAS AU SOL. Plaquee par la vraie
    // projection, la tuile s'ecrasait sous les cameras basses du mode (cinq a
    // vingt degres) en fines rayures — de la tole ondulee, pas des pavés. On
    // la pose donc a plat a l'ecran, aplatie de moitie comme le serait un sol
    // vu de loin, a la taille d'un pave de vingt-huit centimetres, et ACCROCHEE
    // AU MONDE : son origine suit ground(0, 0), elle defile avec la piste.
    const o = ground(0, 0), s = 0.20 * scaleM() / (PAVES_PX / 7);
    if (_motifPaves && _motifPaves.setTransform) {
      _motifPaves.setTransform(new DOMMatrix([s, 0, 0, s * 0.42, o[0], o[1]]));
    }
    return _motifPaves;
  }

  // Meme trace que band(), mais SANS teinte : elle remplit avec ce que
  // l'appelant a deja pose dans fillStyle. C'est ce qu'il faut pour les voiles
  // de la couche de finition — une occlusion n'a pas de couleur a elle, elle
  // n'a qu'une opacite, et lui faire fabriquer une chaine « rgba(0,0,0,x) »
  // par bande et par image serait payer un texte pour un noir.
  function bandBrute(ctx, sm, rIn, rOut, z) {
    if (sm.length < 2) return;
    ctx.beginPath();
    const zz = z || 0;
    for (let i = 0; i < sm.length; i++) {
      const p = sommetInto(sm[i], rIn, zz, _solA);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    for (let i = sm.length - 1; i >= 0; i--) {
      const p = sommetInto(sm[i], rOut, zz, _solA);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath(); ctx.fill();
  }
  // LE PEINTRE : ce que la couche de finition a le droit de savoir du rendu.
  //
  // Les effets de rendu-premium.js doivent suivre la piste — les passes de
  // tondeuse tournent dans le virage, le grain defile avec le sol, un flash
  // se pose sur un gradin et pas sur l'ecran. Tout cela demande la projection
  // et l'echantillonnage, qui vivent ici.
  //
  // On passe donc ces quelques fonctions plutot que d'exporter le module
  // entier : la finition peut peindre dans le monde, elle ne peut ni changer
  // l'etat du jeu ni s'inserer dans sa geometrie.
  const PEINTRE = {
    G, C, rgb, mix, ui, scaleM, ground, solid, ptOf, samples, decorStride,
    band, bandBrute, bandPattern, rail, fenetre, samplesDecor, trancheVue,
  };
  const PREM = () => globalThis.RenduPremium;
  const HEURE = () => globalThis.SprinterHeure;
  // LE DECOR AU PALIER ULTRA (voir rendu-premium.js). Deux questions, et deux
  // reponses differentes :
  //
  //  - la GEOMETRIE — combien de points par courbe, combien de facettes
  //    d'eclairage le long d'un gradin — se paie a chaque image. Elle suit
  //    donc le palier, et redescend avec lui des qu'un telephone ne tient
  //    plus l'ultra ;
  //  - la DEFINITION des tuiles cuites — arbres, rochers, immeubles — se paie
  //    une fois, a la cuisson. Elle suit la densite de la toile, qui ne change
  //    qu'aux menus (voir dpr() et GameCanvas) : a trois pixels par point, une
  //    tuile cuite pour deux s'affichait agrandie d'une fois et demie, floue.
  function decorUltra() {
    const P = PREM();
    return !!(P && P.ULTRA !== undefined && P.niveau >= P.ULTRA);
  }
  function finesseTuile() { return G.dpr > 2 ? 2 : 1; }
  /** Les tuiles deja cuites d'un theme, a la definition du moment. */
  function casierTuiles(map, th) {
    const k = finesseTuile();
    let parTheme = map.get(th);
    if (!parTheme) { parTheme = []; map.set(th, parTheme); }
    return parTheme[k] || (parTheme[k] = []);
  }
  /**
   * La toile d'une tuile de W x H, a la definition du moment. Le contexte est
   * deja mis a l'echelle : le dessin garde ses coordonnees d'origine, et les
   * poseurs ne lisent que le rapport largeur / hauteur de la tuile.
   */
  function toileTuile(W, H) {
    const k = finesseTuile();
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    const c = cv.getContext('2d');
    c.scale(k, k);
    return [cv, c];
  }
  // Le vide sous la piste intergalactique (decor-cosmos.js) : ne dessine rien
  // pour un theme qui ne porte pas `espace`.
  const COS = () => globalThis.DecorCosmos;
  // La piste arc-en-ciel (piste-arc-en-ciel.js) : pour le theme qui porte
  // `arcEnCiel`, et lui seul.
  const ARC = () => globalThis.PisteArcEnCiel;
  // Les decors rendus dans Blender (decors-stades.js). Lus a chaque image
  // plutot qu'au chargement, comme la couche de finition : le jeu tourne sans.
  const DEC = () => globalThis.DecorsStades;
  // La ruelle du molosse, ce qui s'y peint a la main (ruelle-nuit.js).
  const RUE = () => globalThis.RuelleNuit;
  // Le Champ-de-Mars : tout son decor vit dans decor-champ-de-mars.js, et ne
  // se dessine que pour le theme qui porte `champDeMars`.
  const CDM = () => globalThis.ChampDeMars;
  let _apiCdm = null;
  function apiCdm() {
    if (!_apiCdm) {
      _apiCdm = { G, C, ground, solid, ptOf, samples, scaleM, ui, band, wall, rail,
                  auFond, rangeeDeToiture, finDuDecor };
    }
    return _apiCdm;
  }
  let _apiDecor = null;
  /**
   * Les troncons du trace ou la tribune est AU FOND de l'image, et non du
   * cote de la camera : s'eloigner de la piste y fait gagner en profondeur.
   * Chaque troncon garde un echantillon de recouvrement avec le suivant, pour
   * que les bandes se rejoignent sans fente.
   */
  // FRANCHEMENT au fond : un metre vers l'exterieur doit y gagner au moins
  // les deux tiers de la profondeur qu'il gagne face a la camera (racine de
  // deux). Vue de profil, a la bascule entre les deux cotes, la tribune
  // montrait encore son toit en travers de ses spectateurs.
  function auFond(q, r) {
    const a = ptOf(q, r), b = ptOf(q, r + 1);
    return (depthOf(b[0], b[1]) - depthOf(a[0], a[1])) / scaleM() > 0.9;
  }

  function tribunesDuFond(sm, r) {
    const runs = [];
    let run = null;
    for (let i = 0; i < sm.length; i++) {
      const fond = auFond(sm[i], r);
      if (fond) {
        if (!run) { run = i > 0 ? [sm[i - 1]] : []; runs.push(run); }
        run.push(sm[i]);
      } else if (run) {
        run.push(sm[i]);
        run = null;
      }
    }
    return runs.filter(r2 => r2.length > 1);
  }

  let _apiTribune = null;
  function apiTribune() {
    if (!_apiTribune) {
      _apiTribune = { G, ptOf, solid, ground, depthOf, scaleM, WROT_DEG: WROT * 180 / Math.PI };
    }
    return _apiTribune;
  }
  // Ce que le rendu prete aux obstacles poses par un autre jeu (les haies).
  let _apiObstacles = null;
  function apiObstacles() {
    if (!_apiObstacles) _apiObstacles = { G, C, ground, solid, depthOf, scaleM };
    return _apiObstacles;
  }
  function apiDecor() {
    if (!_apiDecor) {
      _apiDecor = { G, C, THEMES, ground, depthOf, scaleM, WROT_DEG: WROT * 180 / Math.PI,
                    // la vue du sprint, quand un lieu l'a changee (angleDuLieu)
                    get vueGardee() { return angleGarde; } };
    }
    return _apiDecor;
  }
  // Meme trace que band(), mais rempli avec un motif au lieu d'une teinte
  // unie : utilise pour le public des gradins (voir getCrowdPattern), qui
  // doit paraitre completement dense sans dessiner un sprite par personne
  // (des dizaines de milliers d'appels drawImage par image feraient chuter
  // le framerate, surtout sur telephone).
  // (ox, oy) decale l'origine du motif sans bouger la forme remplie : on
  // translate le contexte puis on retranche le meme decalage aux points du
  // trace. C'est ce qui permet d'ancrer la foule au monde (elle defile avec
  // la piste). On evite volontairement pattern.setTransform(), qui refait
  // le rendu de la tuile a chaque image et coutait ~35% du framerate.
  function bandPattern(ctx, sm, rIn, rOut, pattern, z, ox, oy) {
    if (sm.length < 2 || !pattern) return;
    ox = ox || 0; oy = oy || 0;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.beginPath();
    const zz = z || 0;
    for (let i = 0; i < sm.length; i++) {
      const p = sommetInto(sm[i], rIn, zz, _solA);
      i ? ctx.lineTo(p[0] - ox, p[1] - oy) : ctx.moveTo(p[0] - ox, p[1] - oy);
    }
    for (let i = sm.length - 1; i >= 0; i--) {
      const p = sommetInto(sm[i], rOut, zz, _solA);
      ctx.lineTo(p[0] - ox, p[1] - oy);
    }
    ctx.closePath(); ctx.fillStyle = pattern; ctx.fill();
    ctx.restore();
  }
  // Motif de foule : une tuile dessinee une seule fois (des dizaines de
  // supporters juxtapoles et decales, toujours opaques), repetee ensuite
  // par le moteur canvas lui-meme sur toute la surface du gradin. Le
  // remplissage progressif par etape vient du NOMBRE de personnes bakees
  // dans la tuile (une tuile clairsemee pour la 1ere competition, dense
  // pour la finale) plutot que d'une opacite reduite sur tout le motif —
  // sinon le public entier parait transparent au lieu d'etre juste moins
  // nombreux.
  // LA TAILLE DE LA TUILE EST UNE AFFAIRE DE REPETITION, PAS DE DENSITE.
  //
  // A cent-quatre-vingts pixels, la tuile se repetait cinq fois en travers du
  // cadre : on reconnaissait les memes groupes de spectateurs, aux memes
  // ecarts, d'un bout a l'autre du gradin. Une foule ne se lit pas a la
  // personne, elle se lit au MOTIF — et un motif qui se voit n'est plus une
  // foule, c'est un papier peint.
  //
  // Deux cent cinquante-six pixels, soit deux fois la surface, donc deux fois
  // moins de raccords dans le cadre. La densite, elle, ne doit pas changer
  // d'un pouce : on compte donc les spectateurs AU METRE CARRE de tuile
  // (voir FOULE_PAR_TUILE), et non a la tuile. Sans cela, agrandir la tuile
  // aurait vide les gradins de moitie.
  const CROWD_TILE = 256;
  const FOULE_REF = 180 * 180;       // la tuile d'origine, et son etalonnage
  const crowdPatternCache = {};
  function getCrowdPattern(ctx, levelIdx) {
    if (crowdPatternCache[levelIdx]) return crowdPatternCache[levelIdx];
    const lvl = LEVELS[levelIdx];
    const density = fouleDe(levelIdx);
    const surface = (CROWD_TILE * CROWD_TILE) / FOULE_REF;
    const count = Math.round(Math.max(15, 90 * density) * surface);
    const tile = document.createElement('canvas');
    tile.width = CROWD_TILE; tile.height = CROWD_TILE;
    const tctx = tile.getContext('2d');
    // Chaque supporter est un vrai personnage a facettes, eclaire comme les
    // coureurs, et non plus un sprite plat. Comme tout est cuit une seule
    // fois dans la tuile puis repete par le moteur canvas, le public gagne
    // du volume sans rien couter par frame — ce qui serait impossible en
    // dessinant les dizaines de milliers de spectateurs un par un.
    //
    // Peints du plus haut au plus bas de la tuile (03/10, « les personnages se
    // superposent ») : plus haut, c'est plus loin dans le gradin. Dans
    // l'ordre de leur tirage, un supporter du rang de derriere passait sur
    // celui de devant. On les tire d'abord, on les peint ensuite.
    const aPeindre = [];
    for (let n = 0; n < count; n++) {
      const seed = ((n + 1) * 2654435761) >>> 0;
      const fan = {
        look: K.lookFor('fan' + levelIdx + '_' + n, 'divers'),
        stride: (seed % 628) / 100,
        v: 0, maxSpeed: 12, fallAnim: 0,
        // bras leves : un public qui encourage, pas qui court
        celebrate: 0.72 + (seed % 28) / 100
      };
      const k = 11 + (seed % 5);
      const caps = personCapsules(fan, 0, 0, (seed & 1) === 1, false,
                                  niveauDetail(k));
      const x = seed % CROWD_TILE;
      const y = ((seed / 211) | 0) % CROWD_TILE;
      // dessine aussi les copies debordantes, sinon la tuile se raccorde
      // sur des corps coupes et le raccord se voit
      for (const dx of [0, -CROWD_TILE]) {
        for (const dy of [0, -CROWD_TILE]) {
          if ((dx || dy) && x + dx < -40 && y + dy < -40) continue;
          aPeindre.push([y + dy, caps, x + dx, k]);
        }
      }
    }
    aPeindre.sort((a, b) => a[0] - b[0]);
    for (const [y, caps, x, k] of aPeindre) drawFacetFigure(tctx, caps, x, y, k);
    crowdPatternCache[levelIdx] = ctx.createPattern(tile, 'repeat');
    return crowdPatternCache[levelIdx];
  }
  // Face VERTICALE le long de la piste, entre deux hauteurs. C'est ce qui
  // manquait au decor : les gradins n'etaient qu'un empilement de bandes
  // horizontales, donc plats. Avec la contremarche reellement dessinee et
  // eclairee selon son orientation, l'escalier se lit en volume.
  //
  // La normale d'une contremarche est horizontale et tourne avec la piste :
  // en virage les gradins ne prennent donc pas la lumiere de la meme
  // maniere partout. On decoupe en troncons pour capter cette variation
  // sans payer une facette par echantillon.
  function wall(ctx, sm, r, zLo, zHi, baseCol, chunk) {
    if (sm.length < 2) return;
    const step = Math.max(1, chunk | 0);
    for (let i = 0; i < sm.length - 1; i += step) {
      const j = Math.min(i + step, sm.length - 1);
      const a = ptOf(sm[i], r), aOut = ptOf(sm[i], r + 1);
      let nx = aOut[0] - a[0], ny = aOut[1] - a[1];
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      const d = nx * LIGHT[0] + ny * LIGHT[1];
      const shade = 0.45 + 0.55 * (d > 0 ? d : 0);
      // On ne reprend pas tous les echantillons du troncon : quelques
      // points suffisent a epouser la courbe a cette echelle, et cela
      // divise par trois le nombre de projections a calculer.
      // A l'ULTRA, tous les points : une corde de trois metres et demi sur un
      // gradin de cinquante metres de rayon s'ecarte de l'arc de quatre
      // pixels a trois pixels par point, et la courbe se voyait en pans.
      const sub = decorUltra() ? 1 : Math.max(1, step >> 2);
      ctx.beginPath();
      let first = true;
      for (let q = i; q <= j; q += sub) {
        const p = solid(...ptOf(sm[q], r), zLo);
        first ? (ctx.moveTo(p[0], p[1]), first = false) : ctx.lineTo(p[0], p[1]);
      }
      const pEndLo = solid(...ptOf(sm[j], r), zLo);
      ctx.lineTo(pEndLo[0], pEndLo[1]);
      const pEndHi = solid(...ptOf(sm[j], r), zHi);
      ctx.lineTo(pEndHi[0], pEndHi[1]);
      for (let q = j - sub; q >= i; q -= sub) {
        const p = solid(...ptOf(sm[q], r), zHi);
        ctx.lineTo(p[0], p[1]);
      }
      const pStartHi = solid(...ptOf(sm[i], r), zHi);
      ctx.lineTo(pStartHi[0], pStartHi[1]);
      ctx.closePath();
      ctx.fillStyle = rgb(baseCol, shade);
      ctx.fill();
    }
  }
  // PANNEAU DU SPONSOR : un ecran LED noir (le fond, trace par wall()), et
  // l'affiche repetee le long du panneau, a la hauteur et au pas qu'elle
  // demande (voir PUBS) — a pas regulier, calcule sur la longueur du panneau,
  // pour qu'aucun logo ne soit coupe a son bout.
  //
  // La projection est affine : sur un troncon droit, une seule matrice plaque
  // l'image exactement, et un troncon droit ne garde donc que ses deux bouts.
  // Dans le virage, le logo est debite en tranches, une par echantillon du
  // trace, chacune avec sa matrice : il epouse la courbe au lieu de la couper.
  // Seule la face tournee vers la camera porte le logo ; de l'autre cote du
  // stade, on voit le dos du panneau.
  const PUB_FOND = [14, 14, 18];
  // Reperes au sol : uniquement le depart, la ligne des 100 m et celle des 50
  // derniers metres (comme les marquages permanents d'une vraie piste). Leur
  // distance s'ecrit sur l'herbe, a ECART_REPERES du bord exterieur : c'est
  // derriere les panneaux, et a l'ecran elle se lit donc SUR eux. Un logo ne
  // se pose pas sous un repere ; le mot s'affiche alors sur le noir du panneau.
  const ECART_REPERES = 2.4;
  function reperesDeDistance(T) {
    const s = new Set([0]);
    if (T.total - 100 > 0) s.add(T.total - 100);
    if (T.total - 50 > 0) s.add(T.total - 50);
    return Array.from(s).sort((a, b) => a - b);
  }
  const pubPrete = p => p.img.complete && p.img.naturalWidth > 0;
  const haloPret = p => p.halo.complete && p.halo.naturalWidth > 0;
  // LES DEUX AFFICHES NE PARAISSENT JAMAIS ENSEMBLE. L'affiche est tiree au
  // sort quand la piste change — chaque course en pose une neuve (startLevel)
  // — et toute la course la garde, scenes comprises. Si l'image tiree n'est
  // pas encore chargee, les panneaux restent aux couleurs du theme plutot que
  // de montrer l'autre en attendant.
  //
  // SA COULEUR EST TIREE AVEC ELLE, parmi les teintes qui se detachent du
  // stade (teintes-pub.js). Le logo garde son relief : son metal est multiplie
  // par la teinte, puis une part de l'argent d'origine lui rend ses reflets.
  // Le halo et la lumiere au sol prennent la meme couleur. Les images teintes
  // se font une fois par course, a la premiere image qui les demande.
  let _pubPiste = null, _pubTirage = 0, _teinteTirage = 0, _affiche = null;
  function pubDeLaCourse(th) {
    if (G.track !== _pubPiste) {
      _pubPiste = G.track;
      _pubTirage = Math.random();
      _teinteTirage = Math.random();
      _affiche = null;
    }
    // Une campagne en cours prend toute la place du logo, dans ses couleurs :
    // ni teinte, ni halo, ni eclat, une marque ne se recolore pas.
    const img = sponsorDeLaCourse(G);
    if (img) {
      if (!_affiche || _affiche.img !== img) {
        _affiche = { pub: { halo: new Image() }, th, rgb: null, h: 0.82, pas: 5.0, img, halo: null, flaque: null, marque: true };
      }
      return _affiche;
    }
    const p = PUBS[Math.floor(_pubTirage * PUBS.length)];
    if (!pubPrete(p)) return null;
    if (!_affiche || _affiche.pub !== p || _affiche.th !== th) {
      const TP = globalThis.TeintesPub;
      const teinte = TP ? TP.choisir(th, _teinteTirage) : null;
      // le blanc est le logo tel qu'il sort de Blender : rien a teindre
      const rgb = teinte && !teinte.origine ? teinte.rgb : null;
      _affiche = { pub: p, th, rgb, h: p.h, pas: p.pas,
                   img: rgb ? teinter(p.img, rgb, true) : p.img, halo: null, flaque: null };
    }
    return _affiche;
  }
  // Multiplie une image par la teinte `rgb`. `relief` : l'image est le logo,
  // sur fond transparent — on lui rend sa forme, puis ses reflets d'argent.
  // Sinon c'est une lumiere sur fond noir (le halo) : le noir reste noir, et le
  // blanc prend la teinte.
  function teinter(src, rgb, relief) {
    const w = largeurImg(src), h = hauteurImg(src);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = 'rgb(' + rgb.join(',') + ')';
    x.fillRect(0, 0, w, h);
    if (relief) {
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(src, 0, 0);
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = 0.18;
      x.drawImage(src, 0, 0);
    }
    return c;
  }
  // Le halo d'une affiche, teint a la premiere demande.
  function haloDe(a) {
    if (!a.halo && haloPret(a.pub)) a.halo = a.rgb ? teinter(a.pub.halo, a.rgb, false) : a.pub.halo;
    return a.halo;
  }
  // Une image chargee ou un canevas deja teint : les deux se dessinent pareil.
  const largeurImg = im => im.naturalWidth || im.width;
  const hauteurImg = im => im.naturalHeight || im.height;
  // LES NEONS PASSENT DEVANT LA LUMIERE DU JOUR. L'ecran ne s'allumait que
  // dans un stade de nuit : le jour, le logo n'etait qu'un metal teint, a la
  // valeur de la piste et des gradins, et l'etalonnage de l'apres-midi et du
  // soir, qui multiplie toute l'image, le ternissait avec le reste. Un ecran
  // LED brille en plein soleil : son halo est donc la a toute heure, et le
  // logo recoit sa propre lumiere, un second passage ajoute ('lighter'), plus
  // fort aux heures ou l'etalonnage va l'eteindre. La flaque au sol, elle, ne
  // se voit que dans un stade sombre : elle reste aux ecrans de nuit (`led`).
  const ECLAT_PUBS = { jour: 0.6, 'apres-midi': 0.8, soir: 0.8, nuit: 0.6 };
  const eclatPubs = th => ECLAT_PUBS[(th && th.moment) || 'jour'];
  function panneauPub(ctx, seg, r, zLo, zHi, reperes, pub, led, eclat) {
    const img = pub.img;
    const iw = largeurImg(img), ih = hauteurImg(img);
    const W = pub.h * iw / ih;
    const droit = q => !q[0];
    const P = [], S = [];
    let L = 0;
    for (let k = 0; k < seg.length; k++) {
      const q = seg[k];
      if (k > 0 && k < seg.length - 1 && droit(seg[k - 1]) && droit(q) &&
          droit(seg[k + 1]) && seg[k - 1][2] === seg[k + 1][2]) continue;
      const p = ptOf(q, r);
      if (P.length) L += Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]);
      P.push(p); S.push(L);
    }
    if (L < W) return;
    const nb = Math.max(1, Math.round(L / pub.pas));
    const zTop = (zLo + zHi) / 2 + pub.h / 2;
    // L'ecran eclaire : son halo deborde du logo d'une marge fixe (celle de
    // l'image), et dans un stade de nuit une flaque de lumiere s'etale au sol
    // devant lui.
    const halo = haloDe(pub);
    const marge = halo ? (largeurImg(halo) - iw) / 2 * pub.h / ih : 0;
    for (let q = 0; q < nb; q++) {
      const s0 = (q + 0.5) * L / nb - W / 2, s1 = s0 + W;
      if (reperes && reperes.length) {
        const sc = (s0 + s1) / 2;
        let k = 0;
        while (k + 2 < P.length && S[k + 1] < sc) k++;
        const t = (sc - S[k]) / (S[k + 1] - S[k]);
        const cx = P[k][0] + (P[k + 1][0] - P[k][0]) * t;
        const cy = P[k][1] + (P[k + 1][1] - P[k][1]) * t;
        if (reperes.some(m => Math.hypot(m[0] - cx, m[1] - cy) < W / 2 + 1)) continue;
      }
      if (led && halo) flaqueDeLumiere(ctx, P, S, (s0 + s1) / 2, W / 2 + 0.6, imageFlaque(pub));
      plaquer(ctx, img, P, S, s0, s1, zTop, pub.h, false);
      if (eclat > 0) {
        ctx.save();
        ctx.globalAlpha = eclat;
        plaquer(ctx, img, P, S, s0, s1, zTop, pub.h, true);
        ctx.restore();
      }
      if (halo) plaquer(ctx, halo, P, S, s0 - marge, s1 + marge, zTop + marge,
                        pub.h + 2 * marge, true);
    }
  }
  // Plaque une image sur le mur du panneau, de s0 a s1 le long du trace (P, S)
  // et de zTop vers le bas sur hM metres. `ajout` : la lumiere s'ajoute a ce
  // qui est deja peint (mode 'lighter'), pour un halo.
  function plaquer(ctx, img, P, S, s0, s1, zTop, hM, ajout) {
    const iw = largeurImg(img), ih = hauteurImg(img);
    const W = s1 - s0, hPx = hM * scaleM();
    for (let k = 0; k + 1 < P.length; k++) {
      const a = Math.max(s0, S[k]), b = Math.min(s1, S[k + 1]);
      if (b <= a) continue;
      const dS = S[k + 1] - S[k], ta = (a - S[k]) / dS, tb = (b - S[k]) / dS;
      const dx = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1];
      const A = solid(P[k][0] + dx * ta, P[k][1] + dy * ta, zTop);
      const B = solid(P[k][0] + dx * tb, P[k][1] + dy * tb, zTop);
      // Vue de face, la course file vers la gauche de l'ecran : B, plus loin
      // sur le trace, est a gauche de A. Sinon, c'est le dos du panneau.
      if (B[0] >= A[0]) continue;
      if (A[0] < -40 || B[0] > G.VW + 40 ||
          Math.max(A[1], B[1]) + hPx < -40 || Math.min(A[1], B[1]) > G.VH + 40) continue;
      // l'image se lit de gauche a droite : son bord gauche est au bout s1
      const u0 = (s1 - b) / W * iw, u1 = (s1 - a) / W * iw;
      if (u1 - u0 < 0.25) continue;
      // un demi-pixel de recouvrement entre deux tranches : sans lui, un fil
      // sombre passe entre deux morceaux du logo. Pas pour un halo, dont la
      // lumiere s'additionne : le recouvrement y tracerait un fil clair.
      const sw = ajout ? u1 - u0 : Math.min(iw, u1 + 0.5) - u0;
      ctx.save();
      if (ajout) ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingQuality = 'high';
      ctx.transform((A[0] - B[0]) / (u1 - u0), (A[1] - B[1]) / (u1 - u0),
                    0, hPx / ih, B[0], B[1]);
      ctx.drawImage(img, u0, 0, sw, ih, 0, 0, sw, ih);
      ctx.restore();
    }
  }
  // LA LUMIERE AU SOL DEVANT UN ECRAN ALLUME : une demi-ellipse posee au pied
  // du panneau, a l'aplomb du logo, qui s'etale vers la piste. Le trace de la
  // piste, peint apres, la coupe a son bord : elle ne vit que sur la bande
  // entre la piste et les panneaux. Elle a la teinte de l'affiche, et son
  // image est faite une fois par course, a la demande.
  function imageFlaque(a) {
    if (a.flaque) return a.flaque;
    const teinte = (a.rgb || [206, 216, 255]).join(',');
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 0, 0, 128, 0, 128);
    g.addColorStop(0, 'rgba(' + teinte + ',0.34)');
    g.addColorStop(0.45, 'rgba(' + teinte + ',0.12)');
    g.addColorStop(1, 'rgba(' + teinte + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 128);
    return (a.flaque = c);
  }
  function flaqueDeLumiere(ctx, P, S, sc, demi, image) {
    let k = 0;
    while (k + 2 < P.length && S[k + 1] < sc) k++;
    const dS = S[k + 1] - S[k], t = (sc - S[k]) / dS;
    const tx = (P[k + 1][0] - P[k][0]) / dS, ty = (P[k + 1][1] - P[k][1]) / dS;
    const cx = P[k][0] + (P[k + 1][0] - P[k][0]) * t, cy = P[k][1] + (P[k + 1][1] - P[k][1]) * t;
    // la piste est a droite du sens de course, le mur exterieur a sa gauche
    const nx = ty, ny = -tx, fond = 1.5;
    const O = ground(cx, cy), E = ground(cx + tx * demi, cy + ty * demi);
    const N = ground(cx + nx * fond, cy + ny * fond);
    const ex = [E[0] - O[0], E[1] - O[1]], ey = [N[0] - O[0], N[1] - O[1]];
    if (ex[0] >= 0) return;                 // le dos du panneau
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.transform(ex[0] / 128, ex[1] / 128, ey[0] / 128, ey[1] / 128, O[0] - ex[0], O[1] - ex[1]);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
  // Meme trace que band(), mais rempli d'un DEGRADE plutot que d'un aplat.
  //
  // Les affiches de Nagai ne sont pas faites que d'aplats, et c'est l'erreur
  // qu'on avait faite ici : le ciel, la mer et l'eau d'un bassin y fondent
  // d'un ton a l'autre, du profond vers le clair. C'est ce fondu, et lui seul,
  // qui donne la profondeur — sans ajouter un detail, sans texture, sans
  // ombre. Un aplat de mer ressemble a du papier bleu ; la meme bande avec
  // deux tons ressemble a de l'eau.
  //
  // Le degrade est calcule sur l'emprise REELLE de la bande a l'ecran, pas sur
  // la hauteur de l'ecran : la bande est oblique et sa position bouge avec la
  // camera, un degrade fixe se decalerait a chaque pas du coureur.
  function bandeDegradee(ctx, sm, rA, rB, colLoin, colPres, z) {
    if (sm.length < 2) return;
    const pts = [];
    let y0 = Infinity, y1 = -Infinity;
    const pousse = (p) => { pts.push(p); if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; };
    for (let i = 0; i < sm.length; i++) pousse(solid(...ptOf(sm[i], rA), z || 0));
    for (let i = sm.length - 1; i >= 0; i--) pousse(solid(...ptOf(sm[i], rB), z || 0));
    y0 = Math.max(y0, -400); y1 = Math.min(y1, G.VH + 400);
    if (!(y1 > y0)) { band(ctx, sm, rA, rB, rgb(colPres), z); return; }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgb(colLoin));
    g.addColorStop(1, rgb(colPres));
    ctx.fillStyle = g; ctx.fill();
  }

  function rail(ctx, sm, r, col, w, z) {
    if (sm.length < 2) return;
    ctx.beginPath();
    for (let i = 0; i < sm.length; i++) {
      const p = solid(...ptOf(sm[i], r), z || 0);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke();
  }

  /* ------------------------------------------------------ le bord de mer
   *
   * Deux decors qui n'appartiennent qu'au stade de la Riviera : des nuages
   * plats dans le ciel, des palmiers derriere les tribunes. Ce sont les deux
   * signatures des affiches de Hiroshi Nagai, et la palette seule ne les
   * remplace pas — un ciel bleu sans nuage decoupe reste un ciel de jeu.
   *
   * Ils ne coutent rien aux trois autres stades : leur theme ne porte pas les
   * drapeaux, et personne ne les appelle.
   */

  // Le nuage de Nagai : un blanc franc, un contour decoupe, un dessous plat.
  // Ni degrade ni flou — c'est ce qui le distingue d'un nuage de jeu video,
  // et c'est aussi ce qui le rend gratuit a dessiner.
  function nuage(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - 1.85 * s, y);
    ctx.arc(x - 1.12 * s, y, 0.73 * s, Math.PI, 0);
    ctx.arc(x - 0.20 * s, y, 1.02 * s, Math.PI, 0);
    ctx.arc(x + 0.86 * s, y, 0.68 * s, Math.PI, 0);
    ctx.lineTo(x + 1.54 * s, y);
    ctx.closePath();
    // Blanc franc en haut, a peine bleute en bas : le nuage a une EPAISSEUR.
    // Le contour reste decoupe — c'est le remplissage qui fond, pas le bord,
    // et c'est toute la difference avec un nuage flou de jeu video.
    const gn = ctx.createLinearGradient(0, y - 1.05 * s, 0, y);
    gn.addColorStop(0, 'rgba(255,255,255,0.98)');
    gn.addColorStop(0.62, 'rgba(248,252,255,0.97)');
    gn.addColorStop(1, 'rgba(214,234,248,0.96)');
    ctx.fillStyle = gn;
    ctx.fill();
    // Le liseret du dessous, plus marque : il pose le nuage a plat dans le ciel.
    ctx.fillStyle = 'rgba(178,214,240,0.92)';
    ctx.fillRect(x - 1.85 * s, y - 0.07 * s, 3.39 * s, 0.07 * s);
  }

  // Position et taille de chaque nuage, en fractions de l'ecran : le ciel est
  // compose une fois pour toutes, il ne se retire pas au hasard a chaque
  // course. Une image dont les nuages sautent d'une partie a l'autre n'est
  // plus une affiche, c'est un fond d'ecran.
  const CLOUDS = [
    [0.05, 0.14, 1.25], [0.23, 0.52, 0.78], [0.37, 0.05, 1.00],
    [0.54, 0.34, 1.50], [0.71, 0.12, 0.72], [0.85, 0.46, 1.05],
    [0.96, 0.22, 0.88]
  ];
  function drawClouds(ctx) {
    // Ils suivent la camera au douzieme, et derivent lentement d'eux-memes.
    // Fixes a l'ecran, ils auraient l'air peints sur la vitre ; poses dans le
    // monde a l'echelle du reste, ils passeraient devant les gradins.
    const anchor = ground(0, 0);
    const derive = performance.now() / 1000 * 4.2;
    const s0 = ui() * 25;
    const large = G.VW + s0 * 8;
    const bande = G.VH * (G.portrait ? 0.30 : 0.26);
    for (let i = 0; i < CLOUDS.length; i++) {
      const c = CLOUDS[i], s = s0 * c[2];
      let x = (c[0] * large - anchor[0] * 0.085 - derive) % large;
      if (x < 0) x += large;
      nuage(ctx, x - s0 * 4, 14 + c[1] * bande, s);
    }
  }

  // LES TROIS SOLEILS, ET POURQUOI ILS NE SE RESSEMBLENT PAS.
  //
  // Un soleil, c'est la Terre. Trois, c'est ailleurs — et c'est la tout ce
  // que le joueur a besoin de voir pour savoir sur quelle planete il court.
  // Encore faut-il qu'on les COMPTE : trois disques de meme taille alignes a
  // la meme hauteur passeraient pour un motif d'interface, pas pour un ciel.
  // Ils ont donc trois calibres et trois hauteurs, et le plus gros est le
  // plus bas — c'est lui qui tombe dans la bande de ciel qui reste visible
  // au-dessus des deux gradins.
  //
  // AUCUN DEGRADE. Un halo, ici, c'est un second disque translucide pose
  // sous le premier, et le bord du soleil est un cercle net, cerne d'or. Un
  // fondu radial donnerait un lampadaire de jeu video ; le dessin anime,
  // lui, ne connait que l'aplat et le trait.
  const SOLEILS = [[0.17, 0.150, 1.00], [0.55, 0.072, 0.56],
                   [0.84, 0.185, 0.76]];
  function drawSoleils(ctx, th) {
    // Ils derivent au centieme de la camera. Assez pour ne pas etre peints
    // sur la vitre, pas assez pour traverser l'ecran pendant un cent metres :
    // un astre a cette distance ne bouge pas, et s'il bouge, il devient un
    // ballon.
    const anchor = ground(0, 0);
    const r0 = ui() * 26;
    for (const a of SOLEILS) {
      const x = a[0] * G.VW - anchor[0] * 0.012;
      const y = a[1] * G.VH;
      const r = r0 * a[2];
      ctx.fillStyle = 'rgba(255,246,190,0.22)';
      ctx.beginPath(); ctx.arc(x, y, r * 1.70, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,250,212,0.42)';
      ctx.beginPath(); ctx.arc(x, y, r * 1.28, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = 'rgb(255,251,226)'; ctx.fill();
      ctx.lineWidth = Math.max(1.4, r * 0.11);
      ctx.strokeStyle = rgb(th.accent); ctx.stroke();
    }
  }

  // La mer, au-dela de la pelouse : quelques rides blanches, plates et
  // courtes, posees dans le monde pour qu'elles defilent avec la piste. Chez
  // Nagai l'eau n'a pas de matiere — c'est un aplat, et deux traits blancs
  // suffisent a dire que c'est la mer et non un mur bleu.
  function vaguesDuLointain(ctx, sm, rMer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2 * ui();
    ctx.lineCap = 'round';
    const stp = G.track.curved ? 8 : 1;
    for (let i = 0; i + 1 < sm.length; i += stp) {
      const graine = ((i + 5) * 2654435761) >>> 0;
      for (let k = 0; k < 2; k++) {
        const rr = rMer + 0.8 + ((graine >>> (k * 5)) % 3);
        const a = ground(...ptOf(sm[i], rr));
        if (a[0] < -30 || a[0] > G.VW + 30 || a[1] < -30 || a[1] > G.VH + 30) continue;
        const b = ground(...ptOf(sm[i + 1], rr + 0.2));
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        ctx.lineTo(a[0] + (b[0] - a[0]) * 0.5, a[1] + (b[1] - a[1]) * 0.5);
        ctx.stroke();
      }
    }
  }

  // L'AVION DE NAGAI.
  //
  // Il y en a un dans presque chaque affiche, minuscule, tres haut, et c'est
  // lui qui donne l'echelle du ciel : sans lui le bleu n'a pas de fond. Il
  // traverse l'ecran en trois quarts de minute, assez lentement pour qu'on le
  // remarque sans le suivre.
  //
  // Il vit en coordonnees d'ecran, comme les nuages, et passe DERRIERE eux :
  // un avion peint par-dessus un nuage se colle a la vitre.
  function drawAvion(ctx, th) {
    const u = ui(), t = performance.now() / 1000;
    const L = G.VW + 300 * u;
    const x = ((t % 44) / 44) * L - 150 * u;
    const y = G.VH * (G.portrait ? 0.085 : 0.075) + Math.sin(t * 0.18) * 5 * u;
    const e = 13 * u;                    // demi-longueur du fuselage

    // la trainee, qui s'efface vers l'arriere
    const g = ctx.createLinearGradient(x - 12 * e, y, x - e, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.55)');
    ctx.strokeStyle = g; ctx.lineWidth = 2.2 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 12 * e, y + 0.6 * u); ctx.lineTo(x - e, y); ctx.stroke();

    // ailes en fleche, empennage, fuselage : des aplats, pas un modele
    ctx.fillStyle = 'rgba(246,248,252,0.96)';
    ctx.beginPath();
    ctx.moveTo(x + 0.15 * e, y);
    ctx.lineTo(x - 0.75 * e, y - 0.95 * e);
    ctx.lineTo(x - 0.30 * e, y - 0.05 * e);
    ctx.lineTo(x - 0.75 * e, y + 0.95 * e);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 0.80 * e, y);
    ctx.lineTo(x - 1.15 * e, y - 0.45 * e);
    ctx.lineTo(x - 0.95 * e, y);
    ctx.lineTo(x - 1.15 * e, y + 0.45 * e);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - 0.35 * e, y, e, 0.24 * e, 0, 0, TAU);
    ctx.fill();
    // le liseret : la seule couleur de l'appareil, prise a l'accent du stade
    ctx.strokeStyle = rgb(th.accent); ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(x - 1.1 * e, y - 0.05 * e); ctx.lineTo(x + 0.6 * e, y - 0.05 * e);
    ctx.stroke();
  }

  // Une palme : un fuseau courbe qui se souleve puis retombe. Le rayon `w`
  // ecarte les deux bords perpendiculairement a la palme, sinon les palmes
  // horizontales seraient larges et les verticales plates.
  function palme(c, x, y, ang, len, w, col) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const px = -dy * w, py = dx * w;
    const mx = x + dx * len * 0.5, my = y + dy * len * 0.5 - len * 0.14;
    const ex = x + dx * len, ey = y + dy * len + len * 0.40;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx + px, my + py, ex, ey);
    c.quadraticCurveTo(mx - px, my - py, x, y);
    c.closePath();
    c.fillStyle = col; c.fill();
  }

  // Le palmier est CUIT UNE FOIS dans une tuile, comme le public des gradins,
  // puis repose par drawImage. Le dessiner trait par trait a chaque image —
  // un tronc courbe, ses anneaux, neuf palmes, trois noix — reviendrait a
  // repayer une trentaine de chemins remplis par arbre et par image, pour un
  // objet qui ne bouge pas. Trois inclinaisons suffisent a ce que l'alignement
  // ne se voie pas.
  // Le palmier eventail (washingtonia), tel qu'il est peint : une boule de
  // palmes raides en etoile, chacune pointue, et un stipe epais couvert de
  // vieilles palmes. Rien ne retombe — c'est exactement l'inverse du cocotier,
  // et c'est ce contraste qui fait une vraie palmeraie.
  function eventailTile(th) {
    const W = 460, H = 512;
    const [cv, c] = toileTuile(W, H);
    const axe = W / 2, by = H, ty = H * 0.40;

    // le stipe : epais, droit, et hirsute — des encoches courtes plutot que
    // les anneaux nets du cocotier
    const b0 = 26, b1 = 20;
    c.beginPath();
    c.moveTo(axe - b0, by);
    c.quadraticCurveTo(axe - b1 * 1.2, (by + ty) / 2, axe - b1, ty);
    c.lineTo(axe + b1, ty);
    c.quadraticCurveTo(axe + b1 * 1.2, (by + ty) / 2, axe + b0, by);
    c.closePath();
    c.fillStyle = rgb(th.palmTrunk, 0.92); c.fill();
    c.save(); c.clip();
    c.strokeStyle = rgb(th.palmTrunk, 0.66); c.lineWidth = 4;
    for (let i = 1; i < 26; i++) {
      const y = ty + (by - ty) * i / 26;
      const d = 10 + (i % 3) * 7;
      c.beginPath(); c.moveTo(axe - d, y); c.lineTo(axe + d, y - 2); c.stroke();
    }
    c.restore();

    // la couronne : des palmes en etoile, plus longues sur les cotes, a peine
    // tombantes en bas. Chacune est une lame pointue, pas un fuseau.
    const n = 17;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 1.06 + (i + 0.5) / n * Math.PI * 1.12;
      const haute = Math.sin(a) < -0.35;
      const len = 150 + ((i * 53) % 34);
      const dx = Math.cos(a), dy = Math.sin(a);
      const px = -dy, py = dx;
      const tombe = haute ? 0 : len * 0.16;
      const w = 17 + (i % 3) * 4;
      c.beginPath();
      c.moveTo(axe, ty + 6);
      c.quadraticCurveTo(axe + dx * len * 0.55 + px * w, ty + dy * len * 0.55 + py * w,
                         axe + dx * len, ty + dy * len + tombe);
      c.quadraticCurveTo(axe + dx * len * 0.55 - px * w, ty + dy * len * 0.55 - py * w,
                         axe, ty + 6);
      c.closePath();
      c.fillStyle = rgb(th.palmLeaf, haute ? 1.26 : 0.84);
      c.fill();
      // la nervure, qui fait la raideur de la palme
      c.strokeStyle = rgb(th.palmLeaf, 0.58); c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(axe, ty + 6);
      c.lineTo(axe + dx * len * 0.96, ty + dy * len * 0.96 + tombe * 0.9);
      c.stroke();
    }
    // le manchon de vieilles palmes, sous la couronne
    c.fillStyle = rgb(th.palmTrunk, 0.78);
    c.beginPath();
    c.moveTo(axe - 30, ty + 2);
    c.lineTo(axe + 30, ty + 2);
    c.lineTo(axe + 22, ty + 52);
    c.lineTo(axe - 22, ty + 52);
    c.closePath(); c.fill();

    return cv;
  }

  const PALM_W = 460, PALM_H = 512;
  const palmTiles = new Map();
  function palmTile(th, variante) {
    const tab = casierTuiles(palmTiles, th);
    if (tab[variante]) return tab[variante];
    // La troisieme variante n'est pas un cocotier mais un PALMIER EVENTAIL, et
    // c'est celui de la toile de reference : couronne ronde de palmes raides
    // qui rayonnent, tronc epais et hirsute. Les deux especes cohabitent chez
    // Nagai, et n'avoir que des cocotiers donnait une palmeraie trop molle.
    if (variante === 2) { tab[2] = eventailTile(th); return tab[2]; }

    const [cv, c] = toileTuile(PALM_W, PALM_H);
    const bx = PALM_W / 2, by = PALM_H;
    const pente = (variante - 1) * 28;
    const tx = bx + pente, ty = PALM_H * 0.34;
    const kx = bx + pente * 0.12, ky = PALM_H * 0.64;

    // le stipe : deux bords quadratiques, du pied evase a la tete fine
    const b0 = 18, b1 = 9;
    c.beginPath();
    c.moveTo(bx - b0, by);
    c.quadraticCurveTo(kx - b1 * 1.7, ky, tx - b1, ty);
    c.lineTo(tx + b1, ty);
    c.quadraticCurveTo(kx + b1 * 1.7, ky, bx + b0, by);
    c.closePath();
    c.fillStyle = rgb(th.palmTrunk); c.fill();

    // les anneaux, dans le trace du stipe : c'est ce qui empeche le tronc de
    // n'etre qu'un ruban beige.
    c.save(); c.clip();
    c.strokeStyle = rgb(th.palmTrunk, 0.74); c.lineWidth = 3.5;
    for (let i = 1; i < 18; i++) {
      const t = i / 18, u = 1 - t;
      const px = u * u * bx + 2 * u * t * kx + t * t * tx;
      const py = u * u * by + 2 * u * t * ky + t * t * ty;
      c.beginPath(); c.moveTo(px - 22, py - 3); c.lineTo(px + 22, py + 3); c.stroke();
    }
    c.restore();

    // la couronne : neuf palmes en eventail, les hautes eclairees, les basses
    // dans l'ombre de la tete. On dessine celles qui partent vers le haut en
    // premier, pour que les retombantes passent devant.
    const feuilles = 9;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < feuilles; i++) {
        const a = -Math.PI + (i + 0.5) / feuilles * Math.PI;
        const haute = Math.sin(a) < -0.55;
        if ((pass === 0) !== haute) continue;
        const len = 152 + ((i * 37) % 30);
        palme(c, tx, ty, a, len, 25 + (i % 3) * 5,
              rgb(th.palmLeaf, haute ? 1.22 : 0.86));
      }
    }
    // la nervure, un ton plus sombre : la palme se lit alors en deux moities
    for (let i = 0; i < feuilles; i++) {
      const a = -Math.PI + (i + 0.5) / feuilles * Math.PI;
      const len = 152 + ((i * 37) % 30);
      c.strokeStyle = rgb(th.palmLeaf, 0.62); c.lineWidth = 3;
      c.beginPath(); c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + Math.cos(a) * len * 0.5,
                         ty + Math.sin(a) * len * 0.5 - len * 0.14,
                         tx + Math.cos(a) * len, ty + Math.sin(a) * len + len * 0.40);
      c.stroke();
    }
    // les noix, sous la tete
    c.fillStyle = rgb(th.palmTrunk, 0.72);
    for (const d of [[-13, 9], [5, 15], [16, 4]]) {
      c.beginPath(); c.arc(tx + d[0], ty + d[1], 9, 0, TAU); c.fill();
    }

    tab[variante] = cv;
    return cv;
  }

  // Les palmiers, plantes juste derriere les tribunes.
  //
  // La distance n'est pas decorative, elle decide si on les voit. La camera
  // colle au coureur et le cadre est etroit : passe une douzaine de metres au
  // dela du bord de piste, un objet sort du champ par le coin haut-droit et
  // n'y revient jamais. Plantes la, en revanche, leur tete depasse du toit des
  // gradins et traverse le haut de l'ecran pendant la course.
  // Le cypres de Van Gogh, cuit dans sa tuile comme le palmier.
  //
  // Ce n'est pas un cone : c'est une FLAMME. Le profil s'ouvre vite au-dessus
  // du pied, se referme en pointe, et les deux bords ondulent en se decalant
  // l'un par rapport a l'autre — c'est ce decalage qui fait la torsion, et la
  // torsion qui fait le cypres. Un triangle vert sombre n'aurait rien dit.
  const CYPRES_W = 150, CYPRES_H = 620;
  const cypresTiles = new Map();
  function cypresTile(th, variante) {
    const tab = casierTuiles(cypresTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(CYPRES_W, CYPRES_H);
    // Trente-deux points par bord ; soixante-quatre quand la tuile est cuite
    // pour l'ULTRA (voir toileTuile).
    const axe = CYPRES_W / 2, N = finesseTuile() > 1 ? 64 : 32;
    const torsion = (t) => Math.sin(t * 3.1 + variante * 1.7) * CYPRES_W * 0.14;
    // Le profil fait tout. Pointe en haut, ventre au premier tiers, pied
    // etroit : c'est cette silhouette-la qu'on reconnait de loin. Un fuseau
    // regulier, large au milieu et arrondi aux deux bouts, donne un cocon.
    // L'ondulation est multipliee par le profil lui-meme, pour qu'elle
    // s'eteigne a la pointe au lieu d'y decouper des dents.
    const bord = (sens) => {
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;                       // 0 au sommet, 1 au pied
        const prof = Math.sin(Math.pow(t, 0.62) * Math.PI * 0.98);
        const large = Math.pow(prof, 0.78) * CYPRES_W * 0.40;
        const ond = Math.sin(t * 13 + variante * 2.2 + (sens > 0 ? 0 : 1.6))
                  * CYPRES_W * 0.07 * prof;
        pts.push([axe + torsion(t) + sens * (large + ond), 6 + t * (CYPRES_H - 6)]);
      }
      return pts;
    };
    const g = bord(-1), d = bord(1);
    c.beginPath();
    c.moveTo(g[0][0], g[0][1]);
    for (const q of g) c.lineTo(q[0], q[1]);
    for (let i = d.length - 1; i >= 0; i--) c.lineTo(d[i][0], d[i][1]);
    c.closePath();
    c.fillStyle = rgb(th.cypresSombre); c.fill();

    // Les coups de pinceau du dedans : ils montent en tournant, plus clairs
    // que la masse. Sans eux le cypres redevient une silhouette decoupee.
    c.save(); c.clip();
    c.lineCap = 'round';
    c.globalAlpha = 0.55;
    for (let k = 0; k < 30; k++) {
      const t0 = 0.04 + ((k * 7) % 15) / 15 * 0.93, cote = k % 2 ? -1 : 1;
      const y0 = 6 + t0 * (CYPRES_H - 6);
      const x0 = axe + torsion(t0) + cote * CYPRES_W * (0.06 + (k % 3) * 0.06);
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(x0 + cote * 16, y0 - 26, x0 - cote * 7, y0 - 48);
      c.strokeStyle = rgb(th.cypresClair, k % 3 ? 1.15 : 0.78);
      c.lineWidth = 2.4;
      c.stroke();
    }
    c.restore();

    tab[variante] = cv;
    return cv;
  }

  // LE FEUILLU DES STADES MUNICIPAUX.
  //
  // Derriere la tribune d'une rencontre scolaire, il n'y avait que de
  // l'herbe jusqu'au bord du monde : un gradin pose dans un pre. Un stade
  // municipal est borde d'arbres — platanes, tilleuls, un rideau vert au-dessus
  // duquel depassent les poteaux d'eclairage. C'est lui qui dit « une ville,
  // un samedi », la ou l'herbe seule disait « nulle part ».
  //
  // Un houppier se lit comme une masse de boules qui se chevauchent, pas
  // comme un disque : trois valeurs de vert, le clair du cote du soleil (en
  // haut a droite, comme partout dans le stade — voir LIGHT), le sombre dessous.
  const FEUILLU_W = 300, FEUILLU_H = 400;
  const feuilluTiles = new Map();
  function feuilluTile(th, variante) {
    const tab = casierTuiles(feuilluTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(FEUILLU_W, FEUILLU_H);
    const al = (k) => {
      const v = Math.sin((k + 1) * 127.1 + variante * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const feuille = th.feuillage || [34, 96, 30];
    const sombre = rgb(feuille, 0.62), moyen = rgb(feuille, 0.86);
    const clair = rgbEclaire(feuille, 1.12, 14), eclat = rgbEclaire(feuille, 1.25, 30);
    // le tronc, et deux branches maitresses qui partent dans le houppier
    const pied = FEUILLU_H - 4, axe = FEUILLU_W / 2;
    c.strokeStyle = 'rgb(84,70,58)'; c.lineCap = 'round';
    c.lineWidth = 16;
    c.beginPath(); c.moveTo(axe, pied); c.lineTo(axe + 4, pied - 150); c.stroke();
    c.lineWidth = 8;
    c.beginPath(); c.moveTo(axe + 3, pied - 120); c.lineTo(axe - 42, pied - 205); c.stroke();
    c.beginPath(); c.moveTo(axe + 4, pied - 140); c.lineTo(axe + 46, pied - 215); c.stroke();
    // le houppier : des boules, du fond vers le devant, de la masse sombre
    // aux eclats de lumiere
    const cy = 150, rx = FEUILLU_W * 0.40, ry = 128;
    const boules = [];
    for (let k = 0; k < 26; k++) {
      const a = al(k) * Math.PI * 2, d = Math.sqrt(al(k + 40));
      boules.push([axe + Math.cos(a) * rx * d * 0.78, cy + Math.sin(a) * ry * d * 0.72,
                   34 + al(k + 80) * 30]);
    }
    const passes = [[sombre, 1.0, 0, 10], [moyen, 0.86, -6, -4], [clair, 0.62, -14, -14],
                    [eclat, 0.34, -20, -22]];
    for (const [col, f, dx, dy] of passes) {
      c.fillStyle = col;
      for (const [x, y, r] of boules) {
        // la lumiere vient d'en haut a droite : les passes claires glissent
        // de ce cote, et seules les boules du dessus les recoivent
        if (f < 0.9 && y > cy + ry * 0.3) continue;
        c.beginPath();
        c.arc(x - dx * 0.6, y + dy, r * f, 0, TAU);
        c.fill();
      }
    }
    tab[variante] = cv;
    return cv;
  }

  /**
   * Le rideau d'arbres derriere les tribunes a ciel ouvert. Plantes AVANT
   * elles, dans la pelouse : le gradin leur passe devant le pied, et seuls
   * les houppiers depassent. Seulement derriere la tribune d'en face — de
   * l'autre cote, ils se dresseraient entre la camera et la piste.
   */
  function drawFeuillus(ctx, th, sm, rOut, recul) {
    const m = scaleM();
    // UN RIDEAU, PAS UNE ALLEE : un arbre tous les cinq metres, sur deux
    // profondeurs, pour que les houppiers se touchent. Et bas — sept a neuf
    // metres : sur un telephone tenu debout, le haut du cadre coupait des
    // arbres de onze metres au ras des branches, et il ne restait que des
    // troncs plantes derriere la tribune.
    const rangee = rangeeDeToiture(sm, 5);
    for (let i = 0; i < rangee.length; i++) {
      const q = rangee[i];
      if (!auFond(q, rOut)) continue;
      const graine = ((i + 31) * 2654435761) >>> 0;
      const r = rOut + recul + (i % 2) * 2.2 + (graine % 3) * 0.5;
      const h = (7 + ((graine >>> 5) % 6) * 0.45) * m;
      const tuile = feuilluTile(th, (graine >>> 11) % 4);
      const w = h * (tuile.width / tuile.height);
      const p = solid(...ptOf(q, r), 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // LA HAIE FLEURIE.
  //
  // Sur la toile de reference, entre le mur du court et le ciel, court une
  // ligne de buissons ronds pointilles de petites fleurs blanches. C'est un
  // detail qu'on ne remarque qu'une fois enleve : sans elle, le decor se
  // reduit a trois aplats qui se touchent, et le stade a l'air decoupe aux
  // ciseaux. Avec elle, il y a quelque chose entre le sol et le ciel.
  const HAIE_W = 260, HAIE_H = 110;
  const haieTiles = new Map();
  function haieTile(th, variante) {
    const tab = casierTuiles(haieTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(HAIE_W, HAIE_H);
    const sol = HAIE_H;
    // des boules qui se chevauchent, deux tons de vert : la haie n'est jamais
    // une bande, c'est une suite de touffes
    for (let k = 0; k < 9; k++) {
      const g2 = ((k + variante * 7 + 3) * 2654435761) >>> 0;
      const x = 14 + k * 29 + (g2 % 9);
      const r = 26 + (g2 >>> 5) % 14;
      c.beginPath(); c.arc(x, sol - r * 0.55, r, 0, TAU);
      c.fillStyle = rgb(th.haieSombre || th.palmLeaf, k % 2 ? 1.0 : 0.78);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.90)';
    for (let k = 0; k < 26; k++) {
      const g2 = ((k + variante * 13 + 5) * 2246822519) >>> 0;
      const x = (g2 % (HAIE_W - 20)) + 10;
      const y = sol - 10 - ((g2 >>> 7) % 46);
      c.fillRect(x, y, 3.4, 3.4);
    }
    tab[variante] = cv;
    return cv;
  }

  function drawHaie(ctx, th, sm, rOut, horizon) {
    const stp = G.track.curved ? 6 : 1;
    for (let i = 0; i < sm.length; i += stp) {
      const graine = ((i + 23) * 2654435761) >>> 0;
      // Juste au-dela de la pelouse, et assez haute pour depasser du dernier
      // gradin : posee en deca, elle disparaissait entierement derriere le
      // public — les gradins sont traces apres elle.
      const r = rOut + horizon + 0.8;
      const h = 2.8 * scaleM();
      const tuile = haieTile(th, (graine >>> 9) % 3);
      const w = h * (tuile.width / tuile.height);
      const p = solid(...ptOf(sm[i], r), 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // L'IMMEUBLE BLANC, DE L'AUTRE COTE DE L'EAU.
  //
  // Apres la piscine et le palmier, c'est l'objet le plus reconnaissable de
  // Nagai : un bloc blanc a toit plat, des rangees de balcons, une face a
  // l'ombre franche, et pas un degrade dessus. Il n'a rien d'un batiment
  // realiste — c'est une architecture de decor, posee la pour que l'eau ait
  // une rive et le ciel une hauteur.
  //
  // Il se tient au-DELA de la mer, jamais devant : l'ordre de trace le met
  // derriere elle, et c'est ce qui fait la rive opposee.
  const IMM_W = 340, IMM_H = 260;
  const immTiles = new Map();
  function immeubleTile(th, variante) {
    const tab = casierTuiles(immTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(IMM_W, IMM_H);
    const blanc = rgb(th.barrier), ombre = rgb(th.riser, 1.06);
    const sol = IMM_H;

    // Trois silhouettes : un long bloc bas, une tour, un bloc a redans. Ce
    // sont les trois qu'il peint, et trois suffisent a faire une station.
    const plans = [
      [[24, 118, 3], [150, 92, 2], [252, 66, 2]],
      [[30, 70, 2], [116, 168, 4], [230, 88, 3]],
      [[20, 96, 3], [128, 74, 2], [214, 132, 4]]
    ][variante % 3];

    for (const [x, h, etages] of plans) {
      const l = 78;
      // le corps, puis la face a l'ombre : deux aplats, pas un fondu
      c.fillStyle = blanc; c.fillRect(x, sol - h, l, h);
      c.fillStyle = ombre; c.fillRect(x + l - 18, sol - h, 18, h);
      // l'acrotere : le toit plat de Nagai a toujours ce petit rebord
      c.fillStyle = blanc; c.fillRect(x - 4, sol - h - 7, l + 8, 7);
      c.fillStyle = ombre; c.fillRect(x - 4, sol - h - 1, l + 8, 2);
      // les balcons : des fentes sombres barrees d'un garde-corps clair
      for (let e = 0; e < etages; e++) {
        const y = sol - h + 16 + e * (h - 22) / Math.max(1, etages);
        c.fillStyle = rgb(th.riser, 0.72);
        c.fillRect(x + 7, y, l - 32, 9);
        c.fillStyle = blanc;
        c.fillRect(x + 7, y + 7, l - 32, 3);
      }
    }
    // Le liseret de la station, a l'accent du stade : un seul trait de couleur
    // sur tout ce blanc, comme l'auvent d'un motel.
    c.fillStyle = rgb(th.accent);
    c.fillRect(plans[0][0] - 4, sol - 9, 96, 4);

    tab[variante] = cv;
    return cv;
  }

  function drawImmeubles(ctx, th, sm, rOut, horizon) {
    // Un echantillon sur un : la fenetre ou un objet de cette hauteur tient
    // dans le cadre ne fait que quelques metres de piste, et un immeuble tous
    // les vingt-quatre metres n'y tombait presque jamais. Le tiers saute
    // au-dessous, ce qui laisse des trous : une station balneaire, pas un mur.
    const stp = G.track.curved ? 11 : 1;
    for (let i = 0; i < sm.length; i += stp) {
      const graine = ((i + 17) * 2654435761) >>> 0;
      if ((graine >>> 3) % 3 === 0) continue;      // des trous : pas un mur
      // SUR LA RIVE, PAS DERRIERE L'EAU. Pose au-dela de la mer, l'immeuble
      // n'entrait dans le cadre que sur deux metres de piste — la hauteur
      // compte plus de deux fois la distance au sol a l'ecran, et tout ce qui
      // s'eloigne sort par le haut. Pose au bord, la mer passe DERRIERE lui
      // (elle est tracee avant), ce qui est de toute facon la vraie image :
      // l'hotel sur la plage, l'eau dans son dos.
      const r = rOut + horizon + 0.3 + (graine % 2);
      const h = (3.4 + ((graine >>> 5) % 3) * 0.55) * scaleM();
      const tuile = immeubleTile(th, (graine >>> 11) % 3);
      const w = h * (tuile.width / tuile.height);
      const p = solid(...ptOf(sm[i], r), 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // LES AIGUILLES DE ROCHE ET LEURS ARCHES.
  //
  // Le relief de cette planete tient en deux formes, et elles ne sont pas
  // interchangeables : des aiguilles qui montent tout droit — plus hautes
  // que larges, penchees, jamais des cones symetriques — et des arches, ces
  // ponts de pierre poses sur deux pieds que tout le monde reconnait sans
  // savoir les nommer. Les unes seules donneraient des stalagmites ; les
  // autres seules, un decor de western.
  //
  // Elles se tiennent AU-DELA de la mer, comme les immeubles de la Riviera :
  // l'ordre du trace les met derriere elle, et c'est ce qui fait la rive
  // d'en face. Deux aplats par rocher, le clair et son ombre, coupes net —
  // ce que fait une cellulo, et ce que ne fait pas un degrade.
  const ROC_W = 380, ROC_H = 320;
  const rocTiles = new Map();
  function rocherTile(th, variante) {
    const tab = casierTuiles(rocTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(ROC_W, ROC_H);
    const sol = ROC_H, clair = rgb(th.roche), sombre = rgb(th.rocheSombre);

    // La moitie droite de chaque rocher est dans l'ombre, et c'est un
    // RECTANGLE pris dans le trace : la coupure est verticale et franche,
    // au lieu de suivre le galbe. C'est exactement ce que fait la peinture
    // sur cellulo, et c'est ce qui empeche la pierre de ressembler a une
    // sculpture 3D mal eclairee.
    const ombrer = (x, w, h) => {
      c.fillStyle = sombre;
      c.fillRect(x, sol - h, w, h);
    };

    const aiguille = (x, base, h, pente) => {
      c.beginPath();
      c.moveTo(x - base / 2, sol);
      c.quadraticCurveTo(x - base * 0.30, sol - h * 0.58, x + pente, sol - h);
      c.quadraticCurveTo(x + base * 0.36, sol - h * 0.50, x + base / 2, sol);
      c.closePath();
      c.fillStyle = clair; c.fill();
      c.save(); c.clip(); ombrer(x + base * 0.06, base, h); c.restore();
    };

    const arche = (x, l, h) => {
      c.beginPath();
      c.moveTo(x, sol);
      c.lineTo(x, sol - h * 0.55);
      c.quadraticCurveTo(x + l / 2, sol - h * 1.24, x + l, sol - h * 0.55);
      c.lineTo(x + l, sol);
      c.lineTo(x + l - 38, sol);
      c.lineTo(x + l - 38, sol - h * 0.52);
      c.quadraticCurveTo(x + l / 2, sol - h * 0.88, x + 38, sol - h * 0.52);
      c.lineTo(x + 38, sol);
      c.closePath();
      c.fillStyle = clair; c.fill();
      c.save(); c.clip(); ombrer(x + l * 0.52, l, h * 1.3); c.restore();
    };

    // Trois compositions : une crete d'aiguilles, une arche flanquee d'une
    // aiguille, une arche entre deux petites. Trois suffisent — au-dela, le
    // joueur ne les distingue plus, et chaque variante coute une tuile.
    // LES BASES SONT LARGES, ET C'EST UNE CORRECTION. Taillees fines, les
    // aiguilles arrivaient a l'ecran hautes de trente pixels et larges de
    // quatre : des lames, pas des rochers. A cette distance, une pierre doit
    // etre trapue pour se lire comme de la pierre.
    if (variante === 0) {
      aiguille(96, 96, 250, 16); aiguille(212, 64, 172, -12);
      aiguille(306, 104, 120, 8);
    } else if (variante === 1) {
      arche(34, 206, 216); aiguille(320, 80, 194, -14);
    } else {
      aiguille(66, 72, 150, -8); arche(122, 190, 170);
      aiguille(340, 62, 118, 10);
    }

    tab[variante] = cv;
    return cv;
  }

  function drawRochers(ctx, th, sm, rOut, horizon) {
    // Un echantillon sur dix, et un rocher sur quatre saute : une cote
    // decoupee, avec des trouees ou l'on voit la mer. Sans les trous, la
    // bande de lointain devient une muraille, et le stade se retrouve au
    // fond d'un puits.
    const stp = G.track.curved ? 10 : 1;
    for (let i = 0; i < sm.length; i += stp) {
      const graine = ((i + 29) * 2654435761) >>> 0;
      if ((graine >>> 3) % 4 === 0) continue;
      const r = rOut + horizon + 0.4 + (graine % 3);
      // Plus haut qu'un immeuble de la Riviera, et c'est voulu : une aiguille
      // qui ne depasse pas le toit des gradins n'est plus une aiguille. Mais
      // pas de beaucoup — la hauteur compte plus de deux fois la distance au
      // sol a l'ecran, et tout ce qui monte trop sort par le haut du cadre.
      const h = (4.4 + ((graine >>> 5) % 4) * 0.7) * scaleM();
      const tuile = rocherTile(th, (graine >>> 11) % 3);
      const w = h * (tuile.width / tuile.height);
      const p = solid(...ptOf(sm[i], r), 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // LE BORD DU BASSIN : PARASOL ET TRANSATS.
  //
  // Trois objets minuscules, et pourtant c'est eux qui disent qu'on est chez
  // lui plutot qu'au bord d'une piscine municipale. Le parasol a des quartiers
  // alternes, le transat une seule couleur : chez Nagai le mobilier n'a jamais
  // plus de deux tons.
  const MOB_W = 190, MOB_H = 200;
  const mobTiles = new Map();
  function mobilierTile(th, variante) {
    const tab = casierTuiles(mobTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(MOB_W, MOB_H);
    const sol = MOB_H, blanc = rgb(th.barrier);

    // le transat : une assise inclinee, deux pieds
    const transat = (x, col) => {
      c.strokeStyle = col; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, sol - 6); c.lineTo(x + 30, sol - 20);
      c.lineTo(x + 46, sol - 46); c.stroke();
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(x + 6, sol - 4); c.lineTo(x + 18, sol - 22); c.stroke();
      c.beginPath(); c.moveTo(x + 34, sol - 4); c.lineTo(x + 40, sol - 24); c.stroke();
    };
    if (variante === 2) {
      // le parasol : un mat, une toile a quartiers alternes
      const px = 96, py = sol - 118;
      c.strokeStyle = blanc; c.lineWidth = 5;
      c.beginPath(); c.moveTo(px, sol - 6); c.lineTo(px, py); c.stroke();
      for (let k = 0; k < 8; k++) {
        c.beginPath();
        c.moveTo(px, py - 6);
        c.arc(px, py - 6, 56, Math.PI + k * Math.PI / 8, Math.PI + (k + 1) * Math.PI / 8);
        c.closePath();
        c.fillStyle = k % 2 ? blanc : rgb(th.accent);
        c.fill();
      }
      transat(20, rgb(th.accent));
    } else if (variante === 1) {
      transat(30, blanc); transat(96, rgb(th.accent));
    } else {
      transat(46, rgb(th.eau, 0.9)); transat(112, blanc);
    }

    tab[variante] = cv;
    return cv;
  }

  // Le mobilier vit sur la margelle, entre le bassin et la piste, et seulement
  // le long du bassin : des transats en pleine pelouse, cent metres plus loin,
  // ne voudraient rien dire.
  function drawMobilier(ctx, th, rIn) {
    const T = G.track;
    const at = (m, r) => T.curved ? T.posAtR(m, r) : [m, r];
    const r = rIn - PISCINE.dedans0 + 1.1;
    for (let k = 0; k < 4; k++) {
      const m = PISCINE.m0 + 2 + k * ((PISCINE.m1 - PISCINE.m0 - 4) / 3);
      const q = at(m, r);
      if (!q) continue;
      const h = 2.9 * scaleM();
      const tuile = mobilierTile(th, k % 3);
      const w = h * (tuile.width / tuile.height);
      const p = solid(q[0], q[1], 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // LE VILLAGE SOUS LES ETOILES.
  //
  // Le dernier morceau de la toile, et le plus facile a oublier : sous le ciel
  // qui tourne, Van Gogh a peint un village endormi, ses fenetres allumees, et
  // un clocher qui monte plus haut que les toits. Sans lui la nuit n'a pas de
  // sol — les tourbillons flottent au-dessus de rien.
  //
  // Il est pose sur la bande de lointain, juste derriere les tribunes : assez
  // loin pour etre un decor, assez pres pour que ses fenetres se voient.
  const VILLAGE_W = 300, VILLAGE_H = 200;
  const villageTiles = new Map();
  function villageTile(th, variante) {
    const tab = casierTuiles(villageTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(VILLAGE_W, VILLAGE_H);
    const sol = VILLAGE_H;
    const sombre = rgb(th.villageSombre || [14, 26, 58]);
    const feu = 'rgba(250,214,110,0.92)';

    // une maison : un bloc, un toit en bache, deux fenetres allumees
    const maison = (x, l, h, fenetres) => {
      c.fillStyle = sombre;
      c.fillRect(x, sol - h, l, h);
      c.beginPath();
      c.moveTo(x - 5, sol - h);
      c.lineTo(x + l / 2, sol - h - l * 0.42);
      c.lineTo(x + l + 5, sol - h);
      c.closePath(); c.fill();
      c.fillStyle = feu;
      for (let i = 0; i < fenetres; i++) {
        c.fillRect(x + 7 + i * 15, sol - h + 11, 8, 9);
      }
    };
    // l'eglise : la meme chose, plus un clocher qui depasse tout
    const eglise = (x) => {
      const l = 42, h = 54;
      maison(x, l, h, 2);
      c.fillStyle = sombre;
      c.fillRect(x + l * 0.34, sol - h - 46, 16, 50);
      c.beginPath();
      c.moveTo(x + l * 0.34 - 5, sol - h - 46);
      c.lineTo(x + l * 0.34 + 8, sol - h - 84);
      c.lineTo(x + l * 0.34 + 21, sol - h - 46);
      c.closePath(); c.fill();
      c.fillStyle = feu;
      c.fillRect(x + l * 0.34 + 5, sol - h - 34, 6, 8);
    };

    if (variante === 0) { eglise(120); maison(30, 52, 40, 3); maison(200, 60, 34, 3); }
    else if (variante === 1) { maison(24, 58, 38, 3); maison(110, 46, 46, 2); maison(190, 70, 32, 4); }
    else { maison(40, 64, 34, 4); maison(130, 50, 44, 2); maison(206, 54, 38, 3); }

    tab[variante] = cv;
    return cv;
  }

  // Le village, pose sur la bande de lointain. Il est trace AVANT les
  // tribunes : elles doivent lui passer devant, sinon les maisons flottent
  // au-dessus du public.
  function drawVillage(ctx, th, sm, rOut, horizon) {
    // Un hameau tous les douze metres : la fenetre de vue est etroite (une
    // vingtaine de metres de piste), et un village espace de quarante metres
    // n'etait dans le cadre qu'une fois sur trois.
    const stp = G.track.curved ? 12 : 1;
    for (let i = 0; i < sm.length; i += stp) {
      const graine = ((i + 13) * 2654435761) >>> 0;
      // Bas et pres : la hauteur compte plus de deux fois la distance au sol
      // a l'ecran, et un village de six metres pose neuf metres plus loin sort
      // par le haut du cadre — on n'en voyait que les fenetres allumees.
      const r = rOut + horizon + 0.5 + (graine % 2);
      const h = (3.2 + ((graine >>> 5) % 3) * 0.45) * scaleM();
      const tuile = villageTile(th, (graine >>> 11) % 3);
      const w = h * (tuile.width / tuile.height);
      const p = solid(...ptOf(sm[i], r), 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // L'ARBRE A CHAPEAU DE LA PLANETE VERTE.
  //
  // Ni palmier ni cypres : un tronc mince et courbe, et par-dessus une
  // calotte pleine, large comme trois fois le tronc, posee comme un chapeau
  // trop grand. C'est une silhouette de champignon, et c'est justement ce
  // qui la rend etrangere — un arbre a feuillage nous ramenerait sur Terre
  // aussi surement qu'un ciel bleu.
  //
  // Trois tons, jamais plus : la calotte, son dessous, et un croissant clair
  // en haut a gauche. Le dessous est trace EN PREMIER et deborde un peu, ce
  // qui donne l'epaisseur du chapeau sans une seule ombre portee.
  // La tuile est ETROITE : 340 sur 480. Elle est posee a l'ecran a sa
  // proportion, donc chaque pixel de vide sur les cotes est de la place
  // perdue par la couronne — dans une tuile large, l'arbre arrivait deux fois
  // trop petit pour son metrage.
  const NAMEK_W = 340, NAMEK_H = 480;
  const namekTiles = new Map();
  function namekTile(th, variante) {
    const tab = casierTuiles(namekTiles, th);
    if (tab[variante]) return tab[variante];

    const [cv, c] = toileTuile(NAMEK_W, NAMEK_H);
    const bx = NAMEK_W / 2, by = NAMEK_H;
    // Trois inclinaisons, comme pour le palmier : tous droits, les arbres
    // d'une rangee se lisent comme une palissade.
    const pente = (variante - 1) * 26;
    const tx = bx + pente, ty = NAMEK_H * 0.43;
    const kx = bx + pente * 0.15, ky = NAMEK_H * 0.70;

    // le tronc : deux bords quadratiques, du pied evase a la tete fine
    // EPAIS, ET C'EST UNE CORRECTION. A dix-sept pixels au pied, le tronc
    // devenait un mat de parasol des qu'on le voyait en entier depuis la
    // pelouse interieure : ce qui porte une couronne pareille doit avoir
    // l'air de la porter.
    const b0 = 27, b1 = 17;
    c.beginPath();
    c.moveTo(bx - b0, by);
    c.quadraticCurveTo(kx - b1 * 1.6, ky, tx - b1, ty);
    c.lineTo(tx + b1, ty);
    c.quadraticCurveTo(kx + b1 * 1.6, ky, bx + b0, by);
    c.closePath();
    c.fillStyle = rgb(th.namekTronc); c.fill();
    // sa face a l'ombre, coupee droit dans le trace
    c.save(); c.clip();
    c.fillStyle = rgb(th.namekTronc, 0.74);
    c.fillRect(bx + pente * 0.4, 0, NAMEK_W, by);
    c.restore();

    const chapeau = rgb(th.namekChapeau);
    const dessous = rgb(th.namekChapeau, 0.72);
    const eclat = rgb(th.namekChapeau, 1.30);
    // le dessous, qui deborde : c'est lui qui donne l'epaisseur
    // LA COURONNE EST BOSSELEE, ET C'EST UNE CORRECTION.
    //
    // Elle etait une calotte lisse, et de tout l'arbre les gradins ne
    // laissent voir QUE LE HAUT : le pied disparait derriere la tribune, ici
    // comme pour les palmiers de la Riviera. Une demi-ellipse qui depasse du
    // toit ne ressemble alors plus a un arbre, mais a une colline posee
    // derriere le stade — on ne peut pas compter sur le tronc pour dire ce
    // que c'est, puisqu'on ne le voit pas.
    //
    // Trois bulbes qui se chevauchent, eux, se lisent comme du vegetal du
    // premier coup d'oeil : c'est la bosse, et rien d'autre, qui distingue
    // une plante d'un relief. Le plus haut prend la lumiere, celui de droite
    // reste dans l'ombre, et une pousse pointue depasse au sommet — le detail
    // qui acheve de dire que ca a pousse.
    c.fillStyle = dessous;
    c.beginPath(); c.ellipse(tx, ty, 92, 22, 0, 0, TAU); c.fill();
    const bulbe = (dx, dy, rx, ry, col) => {
      c.fillStyle = col;
      c.beginPath(); c.ellipse(tx + dx, ty + dy, rx, ry, 0, Math.PI, TAU);
      c.fill();
      c.fillRect(tx + dx - rx, ty + dy - 2, rx * 2, 4);
    };
    // HAUTE PLUTOT QUE LARGE. Etalee, la couronne retombait en soucoupe :
    // un parasol, et rien d'autre. Ce qui pousse monte.
    bulbe(50, 6, 64, 76, dessous);
    bulbe(-54, 4, 68, 84, chapeau);
    bulbe(-2, -22, 84, 126, chapeau);
    bulbe(-24, -34, 48, 84, eclat);
    // la pousse : un cone mince plante au sommet
    c.fillStyle = eclat;
    c.beginPath();
    c.moveTo(tx - 14, ty - 132);
    c.quadraticCurveTo(tx - 2, ty - 188, tx + 12, ty - 196);
    c.quadraticCurveTo(tx + 8, ty - 154, tx + 14, ty - 130);
    c.closePath(); c.fill();
    // quatre gouttes sous le chapeau : la seule chose qui pende de cet arbre
    c.fillStyle = dessous;
    for (const d of [[-70, 6], [-24, 14], [30, 12], [72, 4]]) {
      c.beginPath();
      c.moveTo(tx + d[0] - 17, ty + d[1]);
      c.quadraticCurveTo(tx + d[0], ty + d[1] + 58, tx + d[0] + 17, ty + d[1]);
      c.closePath(); c.fill();
    }

    tab[variante] = cv;
    return cv;
  }

  // Quel arbre pousse dans quel stade, et de quelle taille. Les hauteurs sont
  // en metres : un cypres depasse un palmier, et les deux rangees ne font pas
  // la meme taille — celle du dedans reste plus basse pour ne pas manger
  // l'ecran, puisqu'elle est beaucoup plus pres de la camera.
  // `pas` espace la rangee : a 1 un arbre par echantillon utile, a 2 un sur
  // deux. La palmeraie de la Riviera etait trop dense — une haie plutot qu'un
  // decor — et se compte donc par deux.
  const ARBRE = {
    palmier: { tuile: palmTile,   dehors: [6.2, 0.55], dedans: [5.6, 0.50], pas: 2 },
    cypres:  { tuile: cypresTile, dehors: [8.6, 0.70], dedans: [7.2, 0.60], pas: 1 },
    // L'arbre a chapeau est LARGE avant d'etre haut : monte a la taille du
    // cypres, sa calotte barrait le ciel d'un bout a l'autre de l'ecran et
    // avalait les trois soleils. On le tient donc entre le palmier et lui,
    // et on l'espace par deux.
    namek:   { tuile: namekTile,  dehors: [7.6, 0.60], dedans: [5.6, 0.45], pas: 2 },
    // L'if taille en cone des parterres du Champ-de-Mars : bas, serre, un
    // par echantillon. Il borde la pelouse, il ne l'ombrage pas.
    if:      { tuile: (th, v) => globalThis.ChampDeMars.ifTile(th, v),
               dehors: [2.0, 0.15], dedans: [1.8, 0.12], pas: 1 }
  };

  // LA ZONE QU'UN JEU S'EST RESERVEE (le sautoir, voir decors-stades.js) :
  // aucun arbre n'y pousse, ni sa couronne — d'ou la marge, en metres.
  function dansLaZoneReservee(X, Y, marge) {
    const Z = G.zoneReservee;
    return !!Z && X >= Z.x0 - marge && X <= Z.x1 + marge && Y >= Z.y0 - marge && Y <= Z.y1 + marge;
  }

  function drawArbres(ctx, th, sm, rOut) {
    const A = ARBRE[th.arbres];
    if (!A) return;
    // `arbresDehors: false` : la rangee de la pelouse seulement. Celle du
    // dehors passerait devant ce qui se dresse au loin (les monuments de la
    // Legende, game/legende/decors.ts).
    if (th.arbresDehors === false) return;
    // Le pas se compte en ECHANTILLONS, et ceux-ci ne mesurent pas la meme
    // longueur partout : 1,2 m dans le virage, 12 m en ligne droite (voir
    // samples()). Un pas unique donnerait des arbres tous les vingt metres
    // d'un cote et un seul de l'autre — un cent metres n'a qu'une douzaine
    // d'echantillons en tout.
    const stp = (G.track.curved ? 10 : 1) * A.pas;
    // Ils tiennent DANS la pelouse, quelle que soit sa largeur : plantes plus
    // loin que l'horizon du stade, ils pousseraient dans la mer.
    const large = (th.horizon || 46) - 2;
    for (let i = 0; i < sm.length; i += stp) {
      const graine = ((i + 7) * 2654435761) >>> 0;
      const r = rOut + Math.min(9, large - 2) + (graine % Math.max(1, Math.min(5, large - 7)));
      const h = (A.dehors[0] + ((graine >>> 5) % 5) * A.dehors[1]) * scaleM();
      const tuile = A.tuile(th, (graine >>> 11) % 3);
      const w = h * (tuile.width / tuile.height);
      const q = ptOf(sm[i], r);
      if (dansLaZoneReservee(q[0], q[1], 3)) continue;
      const p = solid(...q, 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  // L'ombre portee d'un arbre : longue, dure, toujours dans la meme
  // direction. Chez Nagai l'ombre est un aplat, jamais un degrade, et c'est
  // elle qui pose l'objet au sol — un palmier sans ombre flotte au-dessus de
  // la pelouse. Elle donne aussi l'heure : longue, elle dit un soleil bas.
  function ombreArbre(ctx, x, y, h) {
    ctx.fillStyle = 'rgba(10,52,64,0.24)';
    ctx.beginPath();
    ctx.ellipse(x - h * 0.30, y + h * 0.03, h * 0.33, h * 0.07, -0.30, 0, TAU);
    ctx.fill();
  }

  // LA RANGEE DE PALMIERS DU DEDANS, ET POURQUOI ELLE EXISTE.
  //
  // Ceux de derriere les tribunes ne se voient qu'en paysage ou sur grand
  // ecran : le cadre du jeu s'ouvre vers l'INTERIEUR de la piste, jamais vers
  // l'exterieur — mesure faite, un objet pose au-dela d'une douzaine de metres
  // du bord sort par le coin haut-droit et n'y revient plus. Or un stade de
  // Nagai sans palmier visible n'est plus qu'une piste corail. On en plante
  // donc une seconde rangee dans la pelouse interieure, la ou le joueur les a
  // reellement sous les yeux pendant qu'il court.
  //
  // Ils sont traces APRES la piste, et ce n'est pas un detail : ce qui se
  // trouve en deca du couloir 1 est PLUS PRES de la camera que la piste (la
  // profondeur croit avec la distance au centre), donc doit la recouvrir.
  // Traces avant, ils se faisaient repeindre par les couloirs des que leur
  // tete montait assez haut.
  function drawArbresDedans(ctx, th, sm, rIn) {
    const A0 = ARBRE[th.arbres];
    if (!A0) return;
    const stp = (G.track.curved ? 12 : 1) * A0.pas;
    for (let i = 0; i < sm.length; i += stp) {
      const graine = ((i + 3) * 2246822519) >>> 0;
      // Entre la piste et le bassin, jamais dedans : le bassin commence a
      // sept metres du bord (voir PISCINE), et un palmier plante au milieu de
      // l'eau se remarque tout de suite.
      //
      // LA LIMITE ASSUMEE : les coureurs, eux, sont traces apres tout le
      // decor, donc un coureur des premiers couloirs passe DEVANT la palme
      // quand elle deborde sur la piste. Trier les arbres avec les huit
      // athletes couterait un tri global a chaque image pour rattraper une
      // demi-seconde de recouvrement — on prefere l'arbre visible.
      const r = rIn - 4 - (graine % 3);
      const A = ARBRE[th.arbres];
      if (!A) return;
      const h = (A.dedans[0] + ((graine >>> 5) % 4) * A.dedans[1]) * scaleM();
      const tuile = A.tuile(th, (graine >>> 11) % 3);
      const w = h * (tuile.width / tuile.height);
      const q = ptOf(sm[i], r);
      if (dansLaZoneReservee(q[0], q[1], 3)) continue;
      const p = solid(...q, 0);
      if (p[0] < -w || p[0] > G.VW + w || p[1] < -h || p[1] > G.VH + h) continue;
      ombreArbre(ctx, p[0], p[1], h);
      ctx.drawImage(tuile, p[0] - w / 2, p[1] - h, w, h);
    }
  }

  /* -------------------------------------------------------- la piscine
   *
   * L'objet de Nagai, et le clin d'oeil du stade. Un rectangle d'eau, sa
   * margelle blanche, trois rides plates, un plongeoir : aucun degrade nulle
   * part. Chez lui l'eau est un aplat turquoise raye de blanc, et c'est
   * precisement cette absence de matiere qui la rend reconnaissable d'un coup
   * d'oeil — une eau texturee ferait un moteur de jeu, pas une affiche.
   *
   * Elle vit dans la pelouse interieure pour la meme raison que les palmiers
   * du dedans : c'est le seul cote que le cadre montre. Etant plate, elle ne
   * recouvre jamais la piste, et peut donc rester tracee avec la pelouse.
   */
  const PISCINE = { m0: 38, m1: 62, dedans0: 7, dedans1: 16 };
  function drawPiscine(ctx, th, rIn) {
    const T = G.track;
    const at = (m, r) => T.curved ? T.posAtR(m, r) : [m, r];
    const r0 = rIn - PISCINE.dedans1, r1 = rIn - PISCINE.dedans0;

    // Le bassin suit la piste : sur un tour, un rectangle a quatre coins
    // couperait la courbe en biais. On decoupe donc les deux longs cotes.
    const contour = (marge) => {
      // Huit troncons de trois metres : a l'ULTRA, sur un tour, la corde
      // s'ecartait de la courbe de sept pixels. Soixante-quatre, alors — le
      // minimum de l'ULTRA pour une forme courbe.
      const pts = [], N = decorUltra() ? 64 : 8;
      const a0 = PISCINE.m0 - marge, a1 = PISCINE.m1 + marge;
      for (let i = 0; i <= N; i++) {
        const q = at(a0 + (a1 - a0) * i / N, r0 - marge);
        if (q) pts.push(ground(q[0], q[1]));
      }
      for (let i = N; i >= 0; i--) {
        const q = at(a0 + (a1 - a0) * i / N, r1 + marge);
        if (q) pts.push(ground(q[0], q[1]));
      }
      return pts;
    };
    const remplir = (pts, col) => {
      if (pts.length < 3) return;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };

    const eau = contour(0);
    if (!eau.length) return;
    // Hors champ : on ne paie ni la margelle ni les rides.
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const q of eau) {
      if (q[0] < minx) minx = q[0]; if (q[0] > maxx) maxx = q[0];
      if (q[1] < miny) miny = q[1]; if (q[1] > maxy) maxy = q[1];
    }
    if (maxx < -40 || minx > G.VW + 40 || maxy < -40 || miny > G.VH + 40) return;

    remplir(contour(1.7), rgb(th.barrier));
    // L'eau fond du fond vers le bord, comme chez lui : le turquoise n'est
    // jamais le meme d'un bout a l'autre du bassin.
    if (th.eauFond && eau.length > 2) {
      let y0 = Infinity, y1 = -Infinity;
      for (const q of eau) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
      ctx.beginPath(); ctx.moveTo(eau[0][0], eau[0][1]);
      for (let i = 1; i < eau.length; i++) ctx.lineTo(eau[i][0], eau[i][1]);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, rgb(th.eauFond)); g.addColorStop(1, rgb(th.eau));
      ctx.fillStyle = g; ctx.fill();
    } else {
      remplir(eau, rgb(th.eau));
    }

    // Les rides : trois traits blancs poses a plat, pas une texture.
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2.2 * ui(); ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const rr = r0 + (r1 - r0) * (0.26 + k * 0.24);
      const a = at(PISCINE.m0 + 4 + k * 2.4, rr), b = at(PISCINE.m0 + 12.5 + k * 2.4, rr);
      if (!a || !b) continue;
      const pa = ground(a[0], a[1]), pb = ground(b[0], b[1]);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
    }

    // Le plongeoir : une planche blanche en porte-a-faux, a un metre au-dessus
    // de l'eau. Elle est basse — assez pour se lire en volume, pas assez pour
    // aller mordre sur les couloirs quand elle monte a l'ecran.
    const rm = (r0 + r1) / 2, z = 1.15;
    const coins = [[PISCINE.m1 + 1.2, rm - 0.6], [PISCINE.m1 + 1.2, rm + 0.6],
                   [PISCINE.m1 - 4.2, rm + 0.6], [PISCINE.m1 - 4.2, rm - 0.6]];
    const proj = coins.map(c => { const q = at(c[0], c[1]); return q ? solid(q[0], q[1], z) : null; });
    if (proj.every(Boolean)) {
      // le pied, puis la planche
      const pied = at(PISCINE.m1 + 0.9, rm);
      if (pied) {
        const bas = ground(pied[0], pied[1]), haut = solid(pied[0], pied[1], z);
        ctx.strokeStyle = rgb(th.barrier, 0.82);
        ctx.lineWidth = 4 * ui();
        ctx.beginPath(); ctx.moveTo(bas[0], bas[1]); ctx.lineTo(haut[0], haut[1]); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(proj[0][0], proj[0][1]);
      for (let i = 1; i < 4; i++) ctx.lineTo(proj[i][0], proj[i][1]);
      ctx.closePath(); ctx.fillStyle = rgb(th.barrier); ctx.fill();
    }
  }

  /* ---------------------------------------------------- la nuit etoilee
   *
   * Trois gestes, et c'est tout ce qui separe une nuit de Van Gogh d'une nuit
   * de jeu video : le ciel TOURNE, les astres portent un halo qui mord sur le
   * bleu, et la matiere se voit — le coup de pinceau reste lisible partout,
   * jusque dans l'herbe. Rien de tout cela n'est une texture : ce sont des
   * traits, traces un par un, comme ils l'ont ete sur la toile.
   */

  // Les tourbillons. Quatre spirales qui se repondent, et de longues coulees
  // entre elles. Elles tournent tres lentement sur elles-memes : le ciel de ce
  // tableau n'est pas un decor pose derriere, c'est ce qui bouge le plus.
  const SPIRALES = [
    [0.14, 0.34, 0.21, 1], [0.42, 0.15, 0.14, -1],
    [0.70, 0.36, 0.25, 1], [0.92, 0.13, 0.12, -1]
  ];
  function drawTourbillons(ctx) {
    const anchor = ground(0, 0);
    const t = performance.now() / 1000;
    const w = G.VW, h = G.VH * (G.portrait ? 0.30 : 0.26);
    const dx = -anchor[0] * 0.07, L = w * 1.4;
    const enroule = (x) => ((x % L) + L) % L - w * 0.2;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = (0.07 + i * 0.15) * h;
      ctx.beginPath();
      for (let x = -30; x <= w + 30; x += 22) {
        const yy = y + Math.sin((x - dx) / 84 + i * 1.7) * 8 * ui();
        x === -30 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = i % 2 ? 'rgba(126,170,228,0.22)' : 'rgba(74,116,190,0.30)';
      ctx.lineWidth = 2.4 * ui();
      ctx.stroke();
    }
    for (let n = 0; n < SPIRALES.length; n++) {
      const sp = SPIRALES[n];
      const cx = enroule(sp[0] * w + dx), cy = sp[1] * h;
      const R = sp[2] * Math.min(w, h * 2.4), sens = sp[3];
      for (let k = 0; k < 5; k++) {
        const r = R * (0.30 + k * 0.18);
        const a0 = sens * (t * 0.05 + k * 0.62 + n * 1.3);
        ctx.beginPath();
        ctx.arc(cx, cy, r, a0, a0 + sens * 2.2, sens < 0);
        ctx.strokeStyle = k % 2 ? 'rgba(158,196,244,0.30)' : 'rgba(238,226,150,0.20)';
        ctx.lineWidth = (2.8 - k * 0.32) * ui();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // La lune et les grosses etoiles. Ce ne sont pas des points : chez Van Gogh
  // l'astre est un disque entoure d'un halo qui deborde largement sur le ciel,
  // et c'est le halo qui fait la lumiere, pas le disque.
  // Onze, comme sur la toile — Van Gogh en a peint onze autour de sa lune, et
  // c'est leur NOMBRE qui fait la nuit : trois etoiles font un ciel degage,
  // onze font une nuit qui bouge.
  const ASTRES = [
    [0.05, 0.16, 1.00], [0.13, 0.05, 0.55], [0.21, 0.28, 0.72],
    [0.31, 0.11, 0.88], [0.39, 0.33, 0.50], [0.48, 0.07, 0.95],
    [0.57, 0.24, 0.62], [0.66, 0.13, 0.78], [0.79, 0.30, 0.58],
    [0.88, 0.09, 1.00], [0.95, 0.22, 0.66]
  ];
  function drawAstres(ctx) {
    const anchor = ground(0, 0);
    // Une bande BASSE, et c'est mesure : au-dela du quart superieur, les
    // gradins et la pelouse reprennent la main et l'astre disparait derriere
    // eux. La lune et les onze etoiles se tiennent donc toutes dans le ciel
    // reellement visible pendant la course.
    const w = G.VW, h = G.VH * (G.portrait ? 0.22 : 0.19);
    const dx = -anchor[0] * 0.07, L = w * 1.4;
    const enroule = (x) => ((x % L) + L) % L - w * 0.2;
    // L'ASTRE DE VAN GOGH N'EST PAS UN POINT FLOU.
    //
    // C'est un noyau clair cerne d'ANNEAUX concentriques, poses au pinceau
    // l'un apres l'autre — du jaune au bleu pale, de plus en plus larges et de
    // plus en plus effaces. Un degrade radial donne une lampe de jeu video, et
    // c'est exactement ce qu'on avait ; les anneaux donnent la toile. Le
    // dernier anneau est volontairement le plus large et le plus pale : c'est
    // lui qui fait mordre l'astre sur le bleu au lieu de s'y poser.
    //
    // Une legere ovalisation et un decalage par astre evitent la cible de
    // flechettes : chez lui aucun cercle n'est parfait.
    const astre = (x, y, r, chaud) => {
      const u = ui();
      // le voile, tres pale, qui empeche les anneaux de flotter dans le vide
      const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.4);
      g.addColorStop(0, chaud ? 'rgba(250,224,140,0.30)' : 'rgba(226,236,255,0.22)');
      g.addColorStop(1, 'rgba(226,236,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, TAU); ctx.fill();
      // les anneaux, du plus large au plus serre
      for (let k = 4; k >= 1; k--) {
        const rr = r * (0.72 + k * 0.62);
        const chaudK = k <= 2;
        ctx.beginPath();
        ctx.ellipse(x + (k % 2 ? 0.5 : -0.5) * u, y, rr, rr * 0.94, 0.3, 0, TAU);
        ctx.strokeStyle = chaudK
          ? 'rgba(250,220,124,' + (0.40 - k * 0.055).toFixed(2) + ')'
          : 'rgba(186,214,250,' + (0.34 - k * 0.05).toFixed(2) + ')';
        ctx.lineWidth = (1.4 + k * 0.9) * u;
        ctx.stroke();
      }
      // le noyau : petit, franc, sans transparence
      ctx.fillStyle = chaud ? 'rgba(255,246,206,0.99)' : 'rgba(255,252,232,0.99)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    };

    for (const e of ASTRES) {
      astre(enroule(e[0] * w + dx), e[1] * h, e[2] * 8.5 * ui(), false);
    }

    // La lune : les memes anneaux, en plus large et en plus chaud, et un
    // croissant a la place du noyau. Deux arcs, celui du dedans trace a
    // l'envers — un disque troue serait plus simple, mais il faudrait effacer,
    // et on ne peut pas effacer un ciel deja peint.
    const mx = enroule(0.74 * w + dx), my = 0.16 * h, mr = 21 * ui();
    astre(mx, my, mr * 0.34, true);
    for (let k = 5; k >= 1; k--) {
      ctx.beginPath();
      ctx.ellipse(mx, my, mr * (1 + k * 0.42), mr * (1 + k * 0.42) * 0.95, 0.2, 0, TAU);
      ctx.strokeStyle = 'rgba(250,214,116,' + (0.30 - k * 0.045).toFixed(2) + ')';
      ctx.lineWidth = (1.6 + k * 1.1) * ui();
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,244,190,0.99)';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0.62, Math.PI * 2 - 0.62);
    ctx.arc(mx + mr * 0.62, my, mr * 0.92, Math.PI * 2 - 0.95, 0.95, true);
    ctx.closePath(); ctx.fill();
  }

  // LE COUP DE PINCEAU DANS L'HERBE.
  //
  // Les autres stades cassent l'aplat de la pelouse avec un grain pointilliste
  // — de petits carres plus clairs ou plus sombres. Van Gogh ne pointille pas,
  // il tire des traits, et ces traits suivent une direction. La pelouse reprend
  // donc le geste : de courts arcs orientes le long de la piste, poses dans le
  // monde (ils defilent avec elle), des DEUX cotes — celui du dedans est le
  // seul que le cadre montre vraiment pendant la course.
  function coupsDePinceau(ctx, th, rIn, rOut, horizon) {
    // On avance EN METRES, pas en echantillons. Les echantillons du decor sont
    // espaces de 1,2 m dans le virage et de 12 m en ligne droite : un trait
    // tire de l'un au suivant mesurerait douze metres de long sur une ligne
    // droite, ce qui n'est plus un coup de pinceau mais une rayure.
    const T = G.track;
    const at = (m, r) => T.curved ? T.posAtR(m, r) : [m, r];
    const fin = T.total + 20;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.1 * ui();
    for (let m = -10, n = 0; m < fin; m += 2.0, n++) {
      const graine = ((n + 11) * 2654435761) >>> 0;
      for (let k = 0; k < 3; k++) {
        const g2 = (graine >>> (k * 8)) & 0xffff;
        const rr = k < 2 ? rIn - 1.5 - (g2 % 14)
                         : rOut + 3 + (g2 % Math.max(6, (horizon || 46) - 4));
        const q0 = at(m + (g2 % 7) * 0.3, rr);
        if (!q0) continue;
        const a = ground(q0[0], q0[1]);
        if (a[0] < -30 || a[0] > G.VW + 30 || a[1] < -30 || a[1] > G.VH + 30) continue;
        const q1 = at(m + (g2 % 7) * 0.3 + 1.9, rr + 0.8);
        if (!q1) continue;
        const b = ground(q1[0], q1[1]);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo((a[0] + b[0]) / 2 + 6 * ui(), (a[1] + b[1]) / 2 - 5 * ui(),
                             b[0], b[1]);
        ctx.strokeStyle = rgb(th.grassEdge, g2 & 1 ? 1.28 : 0.76);
        ctx.stroke();
      }
    }
  }

  /**
   * Les positions d'une rangee d'objets le long du toit, espacees en METRES.
   *
   * A NE PAS CONFONDRE AVEC LES ECHANTILLONS DU DECOR, et c'est tout l'objet
   * de cette fonction. `samples()` produit un point tous les DOUZE metres en
   * ligne droite — une douzaine pour tout le cent metres. C'est le bon pas
   * pour des bandes (pelouse, gradins, piste) et pour des panneaux
   * publicitaires, qui font justement quarante-huit metres de large. C'est
   * beaucoup trop grossier pour une suite de petits objets : a douze metres
   * d'ecart, deux voisins sont separes de plus de trois cents pixels a
   * l'ecran, soit plus large que le cadre d'un telephone.
   *
   * Mesure faite sur le cent metres : sur les treize positions que donnait
   * `sm`, UNE SEULE tombait dans le cadre, quelle que soit la hauteur
   * essayee. Les fanions a damier du toit, eux, etaient pris un echantillon
   * sur huit — un tous les quatre-vingt-seize metres, soit deux pour toute la
   * ligne droite. Un asset dessine deux fois par course n'est pas un decor,
   * c'est une rumeur.
   *
   * On rend donc des positions a l'espacement demande. Dans le virage, les
   * echantillons sont deja tres serres (quatre-vingt-seize pour un demi-tour,
   * soit un peu plus d'un metre) : on y prend simplement un echantillon sur
   * n, calcule depuis le meme espacement.
   */
  // Le trace ou se tient une tribune, quand elle ne fait pas tout le tour
  // (voir le Champ-de-Mars dans drawWorld). Nul partout ailleurs.
  let _dansTribune = null;
  function rangeeDeToiture(sm, pasMetres) {
    if (_dansTribune) {
      const f = _dansTribune;
      _dansTribune = null;
      const tout = rangeeDeToiture(sm, pasMetres);
      _dansTribune = f;
      return tout.filter(f);
    }
    const out = [];
    if (G.track.curved) {
      // Longueur d'arc entre deux echantillons de virage, pour convertir
      // l'espacement demande en nombre d'echantillons.
      const arc = Math.PI * C.LANE_W * NL() / ARC_STEPS;
      const n = Math.max(1, Math.round(pasMetres / Math.max(0.4, arc)));
      for (let i = 0; i < sm.length; i += n) out.push(sm[i]);
      return out;
    }
    // La rangee deborde de part et d'autre de la piste : le cadre montre du
    // decor avant la ligne de depart et apres l'arrivee.
    const fin = G.track.straight + finDuDecor();
    for (let x = -24; x <= fin; x += pasMetres) out.push([false, x, 0]);
    return out;
  }

  /**
   * LES ESCALIERS DES TRIBUNES.
   *
   * Les gradins etaient trois bandes horizontales de public, du bord gauche au
   * bord droit du cadre, sans une interruption. Aucune tribune n'est batie
   * ainsi : on ne peut pas entrer dans un gradin de cent metres de long sans
   * escalier, et c'est precisement ce qu'on voit sur toute photographie de
   * stade — des volees de marches pales qui montent en travers du public, tous
   * les quinze metres, et qui donnent au gradin son echelle et sa hauteur.
   *
   * PEINTES PAR-DESSUS LA FOULE, ET C'EST LA BONNE FACON. On pourrait croire
   * qu'il faut retirer les spectateurs de l'emprise de l'escalier — c'est le
   * contraire : un escalier vu de face EST une bande claire qui coupe le
   * public, et le motif de foule est justement ce qu'on ne peut pas trouer
   * (voir getCrowdPattern, une tuile repetee par le moteur canvas). On le
   * recouvre donc, ce qui donne exactement le meme resultat pour un seul
   * remplissage.
   *
   * ET C'EST UN VRAI ESCALIER, PAS UNE RAMPE PEINTE. Le premier essai posait
   * un seul quadrilatere du bas au haut du gradin : une plaque de marbre
   * blanc qui flottait au-dessus du stade, parce qu'une surface lisse sur des
   * gradins en marches ne peut pas se lire autrement. Chaque marche est donc
   * construite comme le sont les gradins eux-memes — une contremarche
   * verticale, une marche horizontale — a ceci pres qu'aucun spectateur n'est
   * assis dessus. Meme geometrie, meme lumiere, meme beton : c'est le vide qui
   * fait tout le contraste.
   */
  function drawAllees(ctx, th, sm, near, tiers, sr, sz) {
    // La largeur d'une volee se mesure en METRES sur le gradin, pas en
    // echantillons : en ligne droite ils sont espaces de douze metres, en
    // virage d'un peu plus d'un metre, et un escalier large de « un
    // echantillon » aurait donc dix fois la bonne largeur d'un bout du tour a
    // l'autre. On avance donc a partir de l'echantillon, au rayon ou
    // l'escalier se trouve vraiment.
    const rMoy = near + tiers * sr * 0.5;
    const avancer = (q, metres) => q[0]
      ? [true, q[1] - metres / rMoy, q[2]]
      : [false, q[1] + metres, q[2]];
    const coin = (q, r, z) => { const a = ptOf(q, r); return solid(a[0], a[1], z); };
    // DEUX MARCHES PAR GRADIN, ET C'EST LA MESURE REELLE. Un rang de sieges
    // est deux fois plus profond qu'une marche : l'escalier qui le dessert
    // monte donc deux fois plus souvent que les gradins ne s'elevent. Une
    // marche par gradin donnait un emmarchement d'un metre soixante-dix, ce
    // qui n'est plus un escalier mais une terrasse.
    const N = tiers * 2, pr = sr / 2, pz = sz / 2;
    // A PEINE PLUS CLAIR QUE LES GRADINS, ET C'EST DEJA BEAUCOUP.
    //
    // Premier essai a +16 % : une volee de marbre blanc qui flottait au-dessus
    // du stade. L'ecart de valeur ne vient pas de la peinture, il vient de ce
    // qu'il n'y a PERSONNE dessus — a cote, le gradin est couvert de
    // spectateurs sombres. Le beton de l'escalier est le meme que celui des
    // gradins ; c'est le vide qui l'eclaircit.
    const marche = rgb(th.tread, 0.97), contre = rgb(th.riser, 1.06);

    ctx.save();
    for (const q of rangeeDeToiture(sm, 15)) {
      const q2 = avancer(q, 1.2);
      // Un seul test de cadre, sur le bas de la volee : le haut n'en est
      // jamais loin, et huit escaliers hors champ ne doivent rien couter.
      const bas = coin(q, near, 1.05);
      if (bas[0] < -120 || bas[0] > G.VW + 120 ||
          bas[1] < -260 || bas[1] > G.VH + 120) continue;
      const quad = (r0, z0, r1, z1, col) => {
        const a = coin(q, r0, z0), b = coin(q2, r0, z0);
        const c = coin(q2, r1, z1), d = coin(q, r1, z1);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
        ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      };
      // Meme geometrie que les gradins eux-memes (voir drawWorld : wall pour
      // la contremarche, band pour la marche), a ceci pres qu'aucun
      // spectateur n'est assis dessus. C'est exactement ce qu'est une volee :
      // les memes marches, sans les sieges.
      for (let t = 0; t < N; t++) {
        const r0 = near + t * pr, z1 = 1.05 + (t + 1) * pz;
        quad(r0, z1 - pz, r0, z1, contre);   // la contremarche, verticale
        quad(r0, z1, r0 + pr, z1, marche);   // la marche, horizontale
      }
    }
    ctx.restore();
  }

  /**
   * La rangee de projecteurs, accrochee a la rive du toit.
   *
   * TROIS COUCHES, ET L'ORDRE COMPTE : un halo, un boitier, une lampe.
   *
   * Le halo d'abord, tres large et tres transparent — c'est lui qui fait la
   * nuit. Une lampe sans halo est un rectangle blanc colle sur du noir ; ce
   * qu'on reconnait d'un stade eclaire, ce n'est pas la lampe, c'est l'air
   * autour d'elle. Puis le boitier, sombre, qui la tient ; la lampe enfin, une
   * barre franchement plus claire que tout le reste de l'image.
   *
   * LE JOUR, LES MEMES, ETEINTES. Un stade couvert porte sa rampe d'eclairage
   * en plein midi : ce sont les boitiers alignes sous la rive qui disent
   * « grand stade », bien avant la foule. Eteints, ils n'ont ni halo ni
   * eclat — un verre pale dans un boitier gris.
   *
   * ELLES NE CLIGNOTENT PAS. Un scintillement au fil du temps attirerait
   * l'oeil en haut de l'image a chaque frame, pendant que la course se joue
   * en bas. La seule variation est fixe et tiree de la position : deux
   * lampes voisines n'ont pas exactement la meme intensite, ce qui suffit a
   * ce que la rangee ne paraisse pas imprimee.
   */
  function drawProjecteurs(ctx, th, sm, near, fr, fz, allumees) {
    const m = scaleM();
    // SOUS LE TOIT, PAS DESSUS : dans un stade couvert, les projecteurs sont
    // accroches au BORD INFERIEUR de la toiture et pointent vers la piste. Un
    // mat qui depasse au-dessus du toit, c'est un stade des annees
    // soixante-dix — et la hauteur compte plus de deux fois la distance au
    // sol a l'ecran (voir solid()) : tout ce qu'on pose au-dessus du toit
    // sort du cadre. Trois hauteurs avaient ete essayees au-dessus des
    // gradins, et les trois donnaient une rangee qu'on ne voyait jamais en
    // course. Depuis que le toit a une rive (voir drawToiture), les lampes y
    // sont fixees, exactement ou elles sont sur un vrai stade : c'est aussi
    // le plus bas qu'elles puissent etre, donc le plus sur d'etre dans le
    // cadre. SUR la rive et non dessous : pendues a une potence, eteintes,
    // elles flottaient devant le public comme des etiquettes.
    //
    // Une lampe tous les quatre metres : ce qu'est vraiment une rampe
    // d'eclairage de stade, une suite serree de projecteurs et non trois
    // lampadaires. Voir rangeeDeToiture pour ce que cet espacement corrige.
    // seulement au-dessus de la tribune d'en face : voir tribunesDuFond
    const positions = rangeeDeToiture(sm, 4).filter(q => auFond(q, near));
    const larg = m * 0.62, haut = m * 0.15;
    // Le boitier se detache de la rive, un ton au-dessus d'elle.
    const boitier = rgb(th.roof, allumees ? 0.7 : 0.95);
    const verre = allumees ? null : rgbEclaire(th.roof, 0.45, 96);

    ctx.save();
    for (let i = 0; i < positions.length; i++) {
      const p = solid(...ptOf(positions[i], fr), fz);
      if (p[0] < -160 || p[0] > G.VW + 160 || p[1] < -160 || p[1] > G.VH + 160) continue;

      // Variation fixe, tiree de l'indice : deux lampes voisines ne sont pas
      // jumelles, et ca ne bouge pas d'une frame a l'autre.
      const v = 0.86 + ((i * 2654435761 >>> 0) % 100) / 100 * 0.14;

      // 1. le halo, quand elles sont allumees, a la mesure de leur puissance
      // (`allumees`, de 0 a 1 : le soir a moitie, la nuit en plein)
      if (allumees) {
        const R = m * 1.35;
        const halo = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R);
        halo.addColorStop(0, 'rgba(255,252,240,' + (0.34 * v * allumees).toFixed(3) + ')');
        halo.addColorStop(0.45, 'rgba(246,236,255,' + (0.10 * v * allumees).toFixed(3) + ')');
        halo.addColorStop(1, 'rgba(228,214,255,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, TAU); ctx.fill();
      }

      // 2. le boitier, un peu plus large que la lampe
      ctx.fillStyle = boitier;
      ctx.fillRect(p[0] - larg * 0.58, p[1] - haut * 0.95, larg * 1.16, haut * 1.9);

      // 3. la lampe
      if (allumees) {
        ctx.fillStyle = 'rgba(255,253,246,' + v.toFixed(2) + ')';
        ctx.fillRect(p[0] - larg / 2, p[1] - haut / 2, larg, haut);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * v).toFixed(2) + ')';
        ctx.fillRect(p[0] - larg / 2, p[1] - haut / 2, larg, haut * 0.34);
      } else {
        ctx.fillStyle = verre;
        ctx.fillRect(p[0] - larg / 2, p[1] - haut / 2, larg, haut);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(p[0] - larg / 2, p[1] - haut / 2, larg, haut * 0.3);
      }
    }
    ctx.restore();
  }

  // LA TOITURE : sa hauteur au-dessus du dernier gradin, et celle de sa rive.
  const TOIT_HAUT = 2.4, TOIT_RIVE = 0.9;

  /**
   * Une face verticale le long du trace, remplie de ce que l'appelant a pose
   * dans fillStyle. C'est wall() sans son eclairage : un voile d'ombre n'a
   * pas d'orientation a eclairer, il n'a qu'une opacite.
   */
  function faceBrute(ctx, sm, r, zLo, zHi) {
    if (sm.length < 2) return;
    ctx.beginPath();
    for (let i = 0; i < sm.length; i++) {
      const p = sommetInto(sm[i], r, zLo, _solA);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    for (let i = sm.length - 1; i >= 0; i--) {
      const p = sommetInto(sm[i], r, zHi, _solA);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath(); ctx.fill();
  }

  /**
   * LA TOITURE, CONSTRUITE AU LIEU D'ETRE POSEE.
   *
   * C'etait une dalle : une seule bande grise, d'un aplat, posee au-dessus
   * du public. Elle remplissait le haut de l'image sans rien dire — ni
   * epaisseur, ni structure, ni l'ombre qu'un toit jette sur ceux qu'il
   * abrite — et ses fanions, poses sous elle mais dessines apres elle,
   * flottaient sur sa surface comme des confettis. Sur une photographie de
   * stade, un toit se lit par trois choses, et aucune ne coute une image :
   *
   *   - son OMBRE : les derniers rangs sont a couvert, plus sombres que ceux
   *     du bas. C'est elle qui met le public SOUS le toit, et non devant ;
   *   - sa RIVE : le bandeau vertical qui le borde cote piste, a contre-jour
   *     puisque le soleil vient de derriere la tribune, avec l'arete qui
   *     accroche la lumiere. C'est ce qui donne au toit une epaisseur ;
   *   - sa CHARPENTE : des fermes regulieres qui courent de la rive vers le
   *     fond, et une bande claire le long de la rive — la partie translucide
   *     des toitures de stade. Elles donnent au toit son echelle.
   *
   * La hauteur et l'emprise n'ont pas bouge d'un centimetre : le toit occupe
   * exactement la place qu'il occupait, il a seulement cesse d'etre plat.
   */
  function drawToiture(ctx, th, sm, near, tiers, sr, sz) {
    const zT = 1.05 + tiers * sz + TOIT_HAUT, zRive = zT - TOIT_RIVE;
    const rAv = near + 0.3, rAr = near + tiers * sr + 1;
    const m = scaleM();
    // Les bandes et les faces du toit : au pas du decor, et seulement la part
    // du trace qui entre dans le cadre (voir fenetre). La marge couvre la
    // profondeur du toit et la hauteur de son ombre.
    const vus = fenetre(samplesDecor(), (rAv + rAr) / 2, zRive,
                        m * ((rAr - rAv) / 2 + TOIT_RIVE + 3) + 80);
    const runs = vus ? tribunesDuFond(vus, near) : [];

    // 1. L'OMBRE, suspendue a la rive : des voiles de plus en plus legers vers
    // le bas, sur le public des derniers rangs. Six voiles de quarante-cinq
    // centimetres : sous le toit il fait sombre, au bord de la rive deja
    // moins, et au milieu du gradin la lumiere du ciel reprend tout.
    ctx.save();
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = 'rgba(8,10,26,' + (0.24 * (1 - k / 6)).toFixed(3) + ')';
      for (const run of runs) {
        faceBrute(ctx, run, rAv, zRive - (k + 1) * 0.45, zRive - k * 0.45);
      }
    }
    ctx.restore();

    for (const run of runs) {
      // 2. LE DESSUS : la bande claire de la rive, puis le reste du toit.
      const translucide = rAv + (rAr - rAv) * 0.24;
      band(ctx, run, rAv, translucide, rgb(th.roof, 1.16), zT);
      band(ctx, run, translucide, rAr, rgb(th.roof, 0.96), zT);
      // 3. LA RIVE, a contre-jour, et son arete eclairee.
      // Troncons de QUATRE echantillons, et non decorStride() : le toit suit
      // deja le pas du decor (quatre metres en virage), et wall() ne garde
      // qu'un point sur trois d'un troncon de douze. La face avant tombait a une
      // corde tous les seize metres sous une rive qui, elle, suivait chaque
      // point — un ecart de soixante centimetres en plein virage. A quatre,
      // tous les points, et l'eclairage change tous les seize metres comme
      // avant.
      wall(ctx, run, rAv, zRive, zT, th.roof, 4);
      ctx.fillStyle = 'rgba(0,0,12,0.18)';
      faceBrute(ctx, run, rAv, zRive, zRive + TOIT_RIVE * 0.28);
      rail(ctx, run, rAv, rgbEclaire(th.roof, 1.1, 90), Math.max(1, m * 0.05), zT);
    }

    // 4. LA CHARPENTE : une ferme tous les cinq metres, de la rive au fond.
    // Un trait clair et son ombre, decale le long du toit : c'est ce decalage
    // qui fait lire une nervure en relief plutot qu'une ligne peinte.
    const fermes = rangeeDeToiture(sm, 5).filter(q => auFond(q, near));
    const clair = rgbEclaire(th.roof, 1.05, 34), ombre = rgb(th.roof, 0.72);
    const lw = Math.max(1, m * 0.06);
    ctx.save();
    ctx.lineCap = 'butt';
    for (const q of fermes) {
      const a = solid(...ptOf(q, rAv), zT), b = solid(...ptOf(q, rAr), zT);
      if ((a[0] < -80 && b[0] < -80) || (a[0] > G.VW + 80 && b[0] > G.VW + 80) ||
          (a[1] < -80 && b[1] < -80) || (a[1] > G.VH + 80 && b[1] > G.VH + 80)) continue;
      ctx.strokeStyle = ombre; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(a[0] + lw, a[1]); ctx.lineTo(b[0] + lw, b[1]); ctx.stroke();
      ctx.strokeStyle = clair; ctx.lineWidth = lw * 0.8;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();

    // 5. SUR LA RIVE, la rampe d'eclairage, allumee la nuit.
    // allumees selon la puissance des rampes : le soir a moitie, la nuit en plein
    drawProjecteurs(ctx, th, sm, near, rAv - 0.05, zRive + TOIT_RIVE * 0.45,
                    th.eclairage != null ? th.eclairage : th.projecteurs ? 1 : 0);
  }

  /**
   * LE DOS D'UNE TRIBUNE A CIEL OUVERT.
   *
   * Sans toit, le dernier rang s'arretait net, et derriere lui commencait la
   * pelouse : une tribune de rencontre scolaire posee dans un pre, comme un
   * decor de theatre dont on verrait l'envers. Une tribune est un ouvrage —
   * son dernier gradin s'adosse a un mur d'appui, a hauteur de coude, coiffe
   * d'une couvertine. C'est ce mur qui dit que les gradins MONTENT et qu'il y
   * a du vide derriere eux.
   *
   * Trace AVANT le public : le dernier rang s'y adosse, et les tetes des
   * spectateurs le depassent.
   */
  function drawDosTribune(ctx, th, sm, near, tiers, sr, sz) {
    const rDos = near + tiers * sr, zHaut = 1.05 + tiers * sz, h = 1.1;
    for (const run of tribunesDuFond(sm, near)) {
      // A l'ULTRA, l'eclairage du mur tourne tous les cinq metres et non plus
      // tous les quatorze : en virage, les pans d'ombre se voyaient.
      wall(ctx, run, rDos, zHaut, zHaut + h, th.riser, decorUltra() ? 4 : decorStride());
      band(ctx, run, rDos, rDos + 0.28, rgb(th.tread, 1.06), zHaut + h);
      rail(ctx, run, rDos, rgbEclaire(th.tread, 1.0, 26), Math.max(1, scaleM() * 0.035), zHaut + h);
    }
  }

  // L'IMAGE DU BLOC SE CHOISIT A L'ECRAN, PAS DANS LE MONDE.
  //
  // Les blocs sont rendus dans Blender sous la vue standard (26,6°). Un theme
  // peut incliner la vue autrement — le Champ-de-Mars la pose a 15° (`angle`
  // du theme) — et le cap du couloir ne designe plus alors la bonne image :
  // les blocs y partaient de biais, plus pentus que les lignes, depuis le
  // 25/09. On mesure donc la direction du couloir A L'ECRAN, avec la vue du
  // moment, et on retrouve le cap qui, sous la vue standard des images, donne
  // cette meme direction. Sous la vue standard, c'est exactement le cap d'avant.
  function capALEcran(q, cap, vue) {
    const a = ground(q[0], q[1]);
    const b = ground(q[0] + Math.cos(cap), q[1] + Math.sin(cap));
    // La vue standard : gardee par le theme qui l'a changee, sinon la courante.
    const std = angleGarde || { cos: C.ISO_COS, sin: C.ISO_SIN };
    const sx = (b[0] - a[0]) / std.cos, sy = (b[1] - a[1]) / std.sin;
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || (sx === 0 && sy === 0)) {
      return cap * 180 / Math.PI + vue;
    }
    // ground() : x = -u·cos + v·cos, y = -u·sin - v·sin (u, v : le monde).
    return Math.atan2((sx - sy) / 2, -(sx + sy) / 2) * 180 / Math.PI;
  }

  function drawBlocs(ctx, th) {
    // LE DEPART DEBOUT (la nuit du molosse, `G.departDebout`) : pas de blocs.
    if (G.departDebout) return;
    const T = G.track;
    // LE BLOC RENDU DANS BLENDER, AU PIED DU COUREUR.
    //
    // Pose exactement la ou pose() met le coureur au coup de feu — T.pos(0)
    // et T.heading(0) du couloir —, et non au milieu geometrique du couloir :
    // ses pedales sont modelisees sous les pieds de la posture de depart, et
    // quelques centimetres d'ecart suffisaient a faire flotter un pied a cote
    // de sa plaque.
    //
    // IL N'Y A PLUS DE BLOC AU TRAIT (09/10, « je ne veux plus jamais voir ce
    // type de starting block »). Il servait de secours tant que l'image
    // n'etait pas chargee, et sous les cameras basses des nuits du molosse,
    // ou l'image du sprint partait de travers. Ces cameras ont maintenant
    // leur propre serie (decors-stades.js, materielDeLaVue) ; une image pas
    // encore la ne dessine rien — le decompte attend les decors de toute
    // facon (images-pretes.js).
    if (!DEC()) return;
    const vue = T.curved ? WROT * 180 / Math.PI : 0;
    for (let e = 0; e < NL(); e++) {
      const q = T.pos(0, e);
      const g2 = ground(q[0], q[1]);
      const cap = capALEcran(q, T.heading(0, e), vue);
      if (g2[0] < -80 || g2[0] > G.VW + 80 || g2[1] < -80 || g2[1] > G.VH + 80) {
        // Hors du cadre, il ne se dessine pas, mais son image se demande
        // avant le pistolet : au 400 m, la camera rattrape les blocs decales
        // en pleine course (voir images-pretes.js).
        if (G.state !== 'race') DEC().demanderBloc(apiDecor(), cap);
        continue;
      }
      DEC().bloc(ctx, apiDecor(), q[0], q[1], cap);
    }
  }

  /**
   * LES POTEAUX D'ARRIVEE.
   *
   * Une ligne d'arrivee n'est pas qu'un damier peint : de chaque cote de la
   * piste se dresse un poteau blanc, et c'est LUI que vise la camera de photo
   * finish. Sans eux, le damier flottait au milieu du rouge sans que rien ne
   * dise ou la course s'arrete vraiment — et c'est pourtant le seul endroit
   * du stade que le joueur regarde pendant les dix derniers metres.
   *
   * Deux poteaux, donc, et une camera sur celui du dedans. Un vrai stade en a
   * une de chaque cote, mais la seconde serait cachee par les tribunes : on ne
   * dessine que ce qui se voit.
   *
   * Ils sont dessines AVANT les athletes, comme les palmiers du dedans : ils
   * recouvrent la piste, pas les coureurs. Un poteau qui passerait devant le
   * vainqueur sur la ligne serait la pire image possible de cette course.
   */
  const POTEAU_CLAIR = [246, 248, 252], POTEAU_OMBRE = [168, 174, 190],
        POTEAU_BANDE = [34, 36, 46];

  function drawPoteaux(ctx, th, rIn, rOut) {
    const T = G.track, m = scaleM();
    const at = (d, r) => T.curved ? T.posAtR(d, r) : [d, r];
    const coin = (d, r, z) => { const q = at(d, r); return solid(q[0], q[1], z); };
    const quad = (a, b, c, d, col) => {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    const D = T.total, e = 0.07, H = 1.30;
    for (const [rr, camera] of [[rIn - 0.80, true], [rOut + 1.00, false]]) {
      const pied = coin(D, rr, 0);
      if (pied[0] < -60 || pied[0] > G.VW + 60 ||
          pied[1] < -120 || pied[1] > G.VH + 60) continue;
      // Deux faces verticales du fut : celle qui regarde la ligne d'arrivee et
      // celle qui regarde la piste. Un poteau n'a pas besoin de ses quatre
      // faces pour se lire, il a besoin d'un clair et d'un sombre.
      const bandes = [[0, H * 0.62, POTEAU_CLAIR], [H * 0.62, H * 0.78, POTEAU_BANDE],
                      [H * 0.78, H, POTEAU_CLAIR]];
      for (const [z0, z1, col] of bandes) {
        quad(coin(D - e, rr - e, z0), coin(D + e, rr - e, z0),
             coin(D + e, rr - e, z1), coin(D - e, rr - e, z1), rgb(col));
        quad(coin(D + e, rr - e, z0), coin(D + e, rr + e, z0),
             coin(D + e, rr + e, z1), coin(D + e, rr - e, z1),
             col === POTEAU_BANDE ? rgb(col, 0.78) : rgb(POTEAU_OMBRE));
      }
      // Le dessus du fut : sans lui le poteau est deux rectangles colles.
      quad(coin(D - e, rr - e, H), coin(D + e, rr - e, H),
           coin(D + e, rr + e, H), coin(D - e, rr + e, H), rgb(POTEAU_CLAIR, 1.04));
      if (!camera) continue;
      // La camera de photo finish : un boitier sombre, pose en haut du poteau
      // du dedans et tourne vers la piste. Elle ne fait rien — mais c'est elle
      // qui dit a quoi sert ce poteau-la.
      const cz0 = H, cz1 = H + 0.26, cr = rr + 0.10, ce = 0.13;
      quad(coin(D - ce, cr - ce, cz0), coin(D + ce, cr - ce, cz0),
           coin(D + ce, cr - ce, cz1), coin(D - ce, cr - ce, cz1), rgb(POTEAU_BANDE, 1.9));
      quad(coin(D + ce, cr - ce, cz0), coin(D + ce, cr + ce, cz0),
           coin(D + ce, cr + ce, cz1), coin(D + ce, cr - ce, cz1), rgb(POTEAU_BANDE, 1.2));
      quad(coin(D - ce, cr - ce, cz1), coin(D + ce, cr - ce, cz1),
           coin(D + ce, cr + ce, cz1), coin(D - ce, cr + ce, cz1), rgb(POTEAU_BANDE, 2.4));
    }
    // L'ombre des deux poteaux, pour qu'ils tiennent au sol comme le reste.
    if (PREM()) {
      for (const rr of [rIn - 0.80, rOut + 1.00]) {
        const q = at(D, rr), p = ground(q[0], q[1]);
        if (p[0] < -60 || p[0] > G.VW + 60) continue;
        PREM().ombre(ctx, p[0], p[1], m * 0.42, 1, 0, th.projecteurs, th);
      }
    }
  }

  // L'ANGLE D'UN LIEU.
  //
  // Le jeu se regarde de 26,6° au-dessus de l'horizon, et a cet angle le
  // haut du cadre est encore du sol : le ciel n'est qu'un coin. Un lieu dont
  // le sujet est ce qui se dresse a l'horizon — la tour, au Champ-de-Mars —
  // peut demander une camera plus basse (`angle`, en degres). Elle se pose
  // quand on dessine ce lieu et se retire des qu'on en dessine un autre :
  // un theme qui ne demande rien ne touche jamais a la camera, et celle du
  // mode Halloween reste la sienne.
  let angleGarde = null;
  function angleDuLieu(th) {
    if (th.angle) {
      if (!angleGarde) angleGarde = { cos: C.ISO_COS, sin: C.ISO_SIN };
      const r = th.angle * Math.PI / 180;
      C.ISO_COS = Math.cos(r); C.ISO_SIN = Math.sin(r);
    } else if (angleGarde) {
      C.ISO_COS = angleGarde.cos; C.ISO_SIN = angleGarde.sin;
      angleGarde = null;
    }
  }

  function drawWorld(ctx, th) {
    // le cadre de cette image (voir trancheVue)
    poserLeCadre(ctx);
    try { drawWorldDansLeCadre(ctx, th); } finally { _cadre = null; }
  }
  function drawWorldDansLeCadre(ctx, th) {
    // Chaque appelant passe le theme du niveau tel qu'il est range dans
    // THEMES : c'est ici qu'il prend l'heure, une fois pour tous.
    th = eclaire(th);
    if (HEURE()) HEURE().poser(th);
    angleDuLieu(th);
    const T = G.track;
    // ciel
    const g = ctx.createLinearGradient(0, 0, 0, G.VH);
    g.addColorStop(0, rgb(th.skyTop)); g.addColorStop(1, rgb(th.skyBot));
    ctx.fillStyle = g; ctx.fillRect(0, 0, G.VW, G.VH);
    // Les tourbillons passent SOUS les etoiles : ce sont eux le ciel, les
    // etoiles sont posees dessus.
    if (th.tourbillons) drawTourbillons(ctx);
    if (th.stars) {
      // La bande ou elles tombent depend du stade. Etalees sur les deux tiers
      // de la hauteur, comme au stade cosmos, les neuf dixiemes finissent
      // derriere la pelouse et les gradins : il n'en restait qu'une poignee au
      // ras du bord. Le ciel peint en montre une nappe entiere — on les
      // resserre donc dans la bande qui se voit vraiment.
      const bande = G.VH * (th.tourbillons ? 0.24 : 0.7);
      for (let i = 0; i < th.stars; i++) {
        const s = (i * 7919) % 9973;
        if (!th.tourbillons) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect((s * 13) % G.VW, (s * 7) % bande, 1.4, 1.4);
          continue;
        }
        // LE SEMIS, ET POURQUOI IL A FALLU LE REFAIRE. Les deux modulos
        // ci-dessus tirent x et y de la MEME suite : leurs restes marchent au
        // pas, et sur une bande large ca ne se voit pas. Resserree au quart
        // superieur, la correlation saute aux yeux — le ciel se rayait de
        // diagonales pointillees, ce qui est tout sauf une nuit peinte. On
        // brasse donc les bits avant de prendre les restes.
        let a = Math.imul(i + 1, 2654435761) >>> 0;
        a ^= a >>> 13; a = Math.imul(a, 1274126177) >>> 0; a ^= a >>> 16;
        let b2 = Math.imul((i + 7) ^ (a >>> 9), 2246822519) >>> 0;
        b2 ^= b2 >>> 15; b2 = Math.imul(b2, 3266489917) >>> 0; b2 ^= b2 >>> 11;
        // trois calibres : un ciel de Van Gogh n'a pas deux etoiles pareilles
        const t = (a % 7) / 7, c = 1.1 + t * 1.6;
        ctx.fillStyle = 'rgba(255,252,' + (208 + ((a % 3) * 16)) + ',' +
                        (0.52 + t * 0.45).toFixed(2) + ')';
        ctx.fillRect(a % G.VW, b2 % bande, c, c);
      }
    }
    if (th.tourbillons) drawAstres(ctx);
    if (th.soleils) drawSoleils(ctx, th);
    if (th.avion) drawAvion(ctx, th);
    if (th.clouds) drawClouds(ctx);
    const sm = samples();
    const rIn = T.curved ? T.edge(0) : 0;
    const rOut = T.curved ? T.edge(NL()) : C.LANE_W * NL();
    // La patrouille, puis la tour : tracees sur le ciel, avant tout le sol,
    // pour que les rideaux d'arbres lui passent devant le pied.
    const cdm = th.champDeMars && CDM();
    if (cdm) {
      // toutes ses pieces demandees avant le pistolet (voir preparer)
      if (G.state !== 'race') cdm.preparer();
      // la Patrouille de France ne vole pas de nuit
      if (th.moment !== 'nuit') cdm.patrouille(ctx, apiCdm());
      cdm.tour(ctx, apiCdm(), th, sm, rOut, (th.horizon || 46) + (G.ecartTribune || 0));
      // le ballon de la marque, plus pres que la tour, derriere les facades
      cdm.montgolfiere(ctx, apiCdm(), th, sm, rOut, (th.horizon || 46) + (G.ecartTribune || 0));
    }
    // LE LOINTAIN D'UN EVENEMENT : le monument d'une etape de la Legende
    // (game/legende/decors.ts, canal de test), trace sur le ciel avant tout
    // le sol, comme la tour — la tribune lui passe devant le pied. Pose par
    // l'evenement qui le fournit, retire a son rangement ; une erreur la-bas
    // ne coute qu'une image sans monument.
    if (G.lointainEvenement) {
      try { G.lointainEvenement(ctx, apiCdm(), th, sm, rOut, (th.horizon || 46) + (G.ecartTribune || 0)); }
      catch (e) { /* le stade sans son monument */ }
    }

    // pelouse interieure
    if (T.curved) {
      ctx.beginPath();
      sm.forEach((s, i) => {
        const p = ground(...ptOf(s, rIn));
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      });
      if (T.fullLap) {
        // Tour complet : les echantillons font deja tout le tour du bord
        // interieur (les deux virages et les deux lignes droites) ; on
        // referme simplement la boucle plutot que de couper par le centre.
        ctx.closePath();
      } else {
        let p = ground(T.straight + finDuDecor(), 0); ctx.lineTo(p[0], p[1]);
        p = ground(0, 0); ctx.lineTo(p[0], p[1]);
        ctx.closePath();
      }
      ctx.fillStyle = rgb(th.grass); ctx.fill();
      if (th.paves) { ctx.fillStyle = motifDePaves(ctx); ctx.fill(); }
    } else {
      band(ctx, sm, rIn - 60, rIn, rgb(th.grass));
      if (th.paves) band(ctx, sm, rIn - 60, rIn, motifDePaves(ctx));
    }
    // LA PELOUSE EXTERIEURE, ET SURTOUT OU ELLE S'ARRETE.
    //
    // Par defaut elle court sur quarante-six metres. Si loin que le ciel du
    // stade ne se voit jamais en course : la camera colle au coureur, et
    // au-dessus des tribunes on trouve encore de l'herbe. Sans consequence
    // pour un stade ordinaire ; mais cela vide de leur sujet ceux dont le
    // ciel EST le sujet — les nuages et l'avion de la Riviera, les etoiles et
    // la lune de la Nuit etoilee. On les peignait pour personne.
    //
    // Un theme peut donc poser son horizon plus pres. La pelouse s'arrete
    // alors juste derriere les tribunes, une bande de lointain prend le
    // relais — la mer d'un cote, les collines de l'autre — et le ciel occupe
    // enfin le haut de l'image pendant toute la course.
    //
    // ET QUAND UN SAUT RECULE LA TRIBUNE, TOUT LE PAYSAGE RECULE AVEC ELLE.
    // Le saut en longueur pose sa piste d'elan et sa fosse entre la piste et
    // le public, et ecarte la tribune d'autant (G.ecartTribune, voir
    // longueur-course.js). Le reste du dehors restait cale sur l'ancien bord :
    // les palmiers de la Riviera poussaient sur la piste d'elan, sa haie
    // sortait des panneaux LED, la mer et les immeubles venaient buter contre
    // les gradins. La pelouse s'allonge donc de l'ecart, et tout ce qui se
    // pose au-dela — lointain, mer, immeubles, rochers, haie, village, tour,
    // arbres du dehors — recule du meme pas : piste, sautoir, tribune, puis
    // le paysage, dans cet ordre, comme au 100 m.
    const horizon = (th.horizon || 46) + (G.ecartTribune || 0);
    band(ctx, trancheVue(sm, rOut, rOut + horizon), rOut, rOut + horizon, rgb(th.grass));
    if (th.paves) band(ctx, trancheVue(sm, rOut, rOut + horizon), rOut, rOut + horizon, motifDePaves(ctx));
    // Les passes de tondeuse, sur les deux pelouses a la fois. Elles viennent
    // ici, avant tout ce qui se pose dessus (piscine, transats, arbres), et
    // apres les deux aplats qu'elles habillent. Voir rendu-premium.js.
    if (PREM()) PREM().tonte(ctx, th, PEINTRE, rIn, rOut, horizon);
    // Le grain de la pelouse, au meme endroit et pour la meme raison : c'est
    // ce qui remplace les passes de tondeuse depuis qu'elles sont eteintes.
    // Voir herbe() dans rendu-premium.js.
    if (PREM()) PREM().herbe(ctx, th, PEINTRE, rIn, rOut, horizon);
    // L'espace, pour le stade qui en porte un : etoiles, nebuleuses et
    // planetes a la place de la pelouse, sous tout ce qui suit.
    if (th.espace && COS()) COS().fond(ctx, PEINTRE, th);
    if (th.lointain) {
      // La bande de lointain est etroite A DESSEIN, et c'est mesure : la
      // hauteur a l'ecran compte plus de deux fois la distance au sol (voir
      // solid()), si bien que le toit des tribunes monte plus haut que le bord
      // de la pelouse. Le ciel visible commence donc au-dessus du toit, et il
      // n'en reste qu'un cinquieme d'image. Une mer de quatorze metres le
      // remplissait a elle seule ; a quatre, elle n'est plus que la couture
      // entre la pelouse et le ciel, et laisse la place aux nuages, a l'avion
      // et aux etoiles.
      if (th.lointainFond) {
        bandeDegradee(ctx, sm, rOut + horizon, rOut + horizon + 3.5,
                      th.lointainFond, th.lointain);
      } else {
        band(ctx, sm, rOut + horizon, rOut + horizon + 3.5, rgb(th.lointain));
      }
      if (th.vagues) vaguesDuLointain(ctx, sm, rOut + horizon);
      if (th.immeubles) drawImmeubles(ctx, th, sm, rOut, horizon);
      if (th.rochers) drawRochers(ctx, th, sm, rOut, horizon);
      if (th.haie) drawHaie(ctx, th, sm, rOut, horizon);
      if (th.village) drawVillage(ctx, th, sm, rOut, horizon);
      if (cdm) cdm.lointain(ctx, apiCdm(), th, sm, rOut, horizon);
    }

    // Grain sur la pelouse exterieure : quelques touches plus claires/sombres
    // ancrees au monde (elles defilent avec la piste, pas avec l'ecran), pour
    // casser l'aplat plutot qu'une texture image plaquee sans rapport avec
    // notre perspective isometrique maison.
    if (th.pinceau) coupsDePinceau(ctx, th, rIn, rOut, horizon);
    else if (th.herbe !== false) for (let i = 0; i < sm.length; i += 3) {
      const seed = i * 13;
      for (let k = 0; k < 3; k++) {
        const rr = rOut + 3 + ((seed + k * 17) % Math.max(6, horizon - 4));
        const p = ground(...ptOf(sm[i], rr));
        if (p[0] < -20 || p[0] > G.VW + 20 || p[1] < -20 || p[1] > G.VH + 20) continue;
        const light = (seed + k) % 2 === 0;
        ctx.fillStyle = rgb(th.grassEdge, light ? 1.35 : 0.85);
        ctx.fillRect(p[0], p[1], 1.6 * ui(), 1.6 * ui());
      }
    }

    // La piscine, posee dans la pelouse interieure (voir drawPiscine).
    if (th.piscine) drawPiscine(ctx, th, rIn);
    if (th.transats) drawMobilier(ctx, th, rIn);
    // Les marquages au sol rendus dans Blender — fosse, cercle de lancer —
    // avec la pelouse, sous les gradins, la piste et tout ce qui se tient
    // debout.
    if (DEC()) DEC().sol(ctx, apiDecor(), th, G.levelIdx);
    if (cdm) cdm.pelouse(ctx, apiCdm(), th, rIn);

    // Palmiers derriere les tribunes. Ils sont traces AVANT elles, et c'est
    // ce qui les met derriere : sans tampon de profondeur, l'ordre du trace
    // est le seul rangement dont on dispose. Leur pied disparait donc derriere
    // les gradins, comme il le ferait vraiment, et seule la tete depasse.
    // Au saut, la tribune recule pour loger le sautoir (G.ecartTribune) : ce
    // qui pousse derriere elle recule avec elle.
    const ecartDehors = G.ecartTribune || 0;
    if (th.arbres) drawArbres(ctx, th, sm, rOut + ecartDehors);
    // Le rideau de feuillus des tribunes a ciel ouvert (voir drawFeuillus) :
    // il se plante derriere le mur d'appui, a une dizaine de metres.
    if (th.feuillus && !tribuneDe(th).toiture) {
      drawFeuillus(ctx, th, sm, rOut + ecartDehors, 1.6 + tribuneDe(th).gradins * 1.7 + 3.2);
    }

    // Les pieces du FOND (la ruelle du molosse) : derriere la piste, avant
    // elle et avant les coureurs, comme les gradins. Voir decors-stades.js.
    // Le sol de la ruelle d'abord : caniveaux, flaques, feuilles (a plat).
    if (th.ruelle && RUE()) RUE().sol(ctx, PEINTRE, th, rIn, rOut);
    if (DEC() && DEC().fond) DEC().fond(ctx, apiDecor(), th, G.levelIdx);

    // Tribune simplifiee : muret, gradins, toiture. Elle est dessinee AVANT
    // la piste. Ces bandes sont posees en hauteur, et dans le virage leur
    // projection retombe sur la surface de course : peintes apres, elles
    // recouvraient la piste et les coureurs.
    // Le nombre de gradins est un reglage de THEME, pas une constante : une
    // tribune haute remplit le haut de l'image (voir la toiture, plus bas), et
    // un stade dont le sujet est le ciel ne peut pas se le permettre.
    const tribune = tribuneDe(th);
    // UNE COURSE HORS STADE N'A PAS DE STADE. Au Champ-de-Mars la tribune
    // provisoire ne borde que la fin de course ; avant elle, du public debout
    // derriere les barrieres. `smT` est le trace de la tribune, `sm` celui des
    // barrieres — ailleurs les deux sont le meme.
    const enTribune = cdm ? cdm.tribuneSur(apiCdm(), sm) : null;
    const smT = enTribune ? enTribune.sm : sm;
    _dansTribune = enTribune ? enTribune.dans : null;
    // Un concours de saut pose son sautoir entre la piste et la tribune
    // (longueur-course.js) : la tribune recule d'autant, panneaux compris.
    const near = rOut + 1.6 + (G.ecartTribune || 0), tiers = tribune.gradins, sr = 1.7, sz = 0.58;
    const stp = decorStride();
    if (cdm) cdm.badauds(ctx, apiCdm(), th, sm, near, enTribune.dans);
    // Au Champ-de-Mars, des barrieres Vauban rendues dans Blender remplacent
    // les panneaux — quand elles sont chargees et valent pour cette vue.
    // (une ruelle n'a ni barriere ni panneaux : `sansPanneaux`)
    if (!th.sansPanneaux && !(cdm && cdm.barrieres(ctx, apiCdm(), th, near))) {
      band(ctx, trancheVue(sm, near, near + 0.35, 1.05, 1.05), near, near + 0.35, rgb(th.barrier), 1.05);
      // Panneaux publicitaires : face verticale eclairee au lieu d'une bande
      // posee a plat, pour qu'ils se dressent vraiment devant les gradins.
      // Un sur deux porte le sponsor (panneauPub), avec l'affiche tiree pour la
      // course ; les autres gardent les couleurs du theme, toutes, dans leur
      // ordre.
      const affiche = pubDeLaCourse(th), pub = affiche !== null;
      const reperes = pub ? reperesDeDistance(T)
        .map(m => ptOf(T.markAt(m, NL() - 1), rOut + ECART_REPERES))
        .filter(Boolean) : null;
      // les panneaux hors du cadre ne se tracent pas ; l'alternance des
      // sponsors se compte toujours depuis le debut du trace
      const vus = _cadre ? quadsVus(sm, near, near, 0.02, 1.05) : [0, sm.length];
      for (let i = 0; i + stp < sm.length; i += stp) {
        if (!vus || i + stp <= vus[0] || i > vus[1]) continue;
        const seg = sm.slice(i, i + stp + 1), n = i / stp;
        if (pub && n % 2 === 1) {
          wall(ctx, seg, near, 0.02, 1.05, PUB_FOND, stp);
          panneauPub(ctx, seg, near, 0.02, 1.05, reperes, affiche, !!th.pubsLed, affiche.marque ? 0 : eclatPubs(th));
        } else {
          wall(ctx, seg, near, 0.02, 1.05,
               th.panels[(pub ? n >> 1 : n) % th.panels.length], stp);
        }
      }
    }
    // DEUX RANGEES DE SIEGES PAR GRADIN. Un « gradin » du decor fait un
    // metre soixante-dix de profondeur : c'est la mesure de deux rangees
    // reelles, pas d'une. En une seule marche, la tribune se lisait comme
    // trois terrasses ; en marches de quatre-vingt-cinq centimetres, comme
    // un gradin. L'enveloppe ne change pas — meme pied, meme sommet, meme
    // toiture —, seul l'escalier se resserre.
    const TR = globalThis.Tribune;
    const rangs = tiers * 2, pr = sr / 2, pz = sz / 2;
    const smTVu = trancheVue(smT, near, near + rangs * pr, 1.05, 1.05 + rangs * pz, stp);
    for (let t = 0; t < rangs; t++) {
      const r0 = near + t * pr, z1 = 1.05 + (t + 1) * pz, f = 1 - t * 0.025;
      // contremarche : vraie face verticale, du gradin precedent a celui-ci,
      // eclairee selon son orientation -> l'escalier a du relief
      wall(ctx, smTVu, r0, z1 - pz, z1, th.riser, stp);
      // marche : surface horizontale, pleinement exposee a la lumiere
      band(ctx, smTVu, r0, r0 + pr, rgb(th.tread, f), z1);
    }
    // Le mur d'appui des tribunes a ciel ouvert, avant le public qui s'y
    // adosse (voir drawDosTribune). Le Champ-de-Mars a sa tribune provisoire.
    if (!tribune.toiture && !cdm && tiers) drawDosTribune(ctx, th, smT, near, tiers, sr, sz);
    // LE PUBLIC ASSIS, rangee par rangee, quand ses images sont la (voir
    // tribune.js). Les escaliers passent d'abord, et personne ne s'assied
    // dessus. Sinon, l'ancienne foule en tuile, plus bas.
    let publicAssis = false;
    if (tiers && TR && TR.pret()) {
      drawAllees(ctx, th, smT, near, tiers, sr, sz);
      const rMoy = near + tiers * sr * 0.5;
      const allees = rangeeDeToiture(smT, 15).map(q => {
        const q2 = q[0] ? [true, q[1] - 0.6 / rMoy, q[2]] : [false, q[1] + 0.6, q[2]];
        return ptOf(q2, rMoy);
      });
      const nomTheme = (LEVELS[G.levelIdx] && LEVELS[G.levelIdx].theme) || 'day';
      publicAssis = TR.dessiner(ctx, apiTribune(), th, nomTheme, smT, near, rangs, pr, pz,
                                fouleDe(G.levelIdx), allees);
    }
    // Public dans les gradins : motif de foule dense (getCrowdPattern) plutot
    // que des sprites individuels. Multiplier encore le nombre de personnes
    // dessinees une a une (deja 35 000+ a l'etape 6) ferait chuter le
    // framerate, surtout sur telephone, sans que ca se voie vraiment a
    // l'ecran — un motif repete donne un gradin visuellement complet, sans
    // aucun cout supplementaire quelle que soit la "densite" recherchee.
    // Uniquement sur les lignes droites : dans le virage, seuls les gradins
    // nus restent visibles (pas de tribune principale en courbe).
    const crowdPat = publicAssis || !tiers ? null : getCrowdPattern(ctx, G.levelIdx);
    if (crowdPat) {
      // Le motif est ancre au MONDE, pas a l'ecran : on le decale de la
      // position ecran d'un point fixe du terrain (l'origine). Comme la
      // projection est lineaire en (X - camX, Y - camY), un deplacement de
      // camera se traduit par une simple translation : les spectateurs
      // defilent donc avec la piste et sortent de l'ecran quand le coureur
      // les depasse, au lieu de rester colles a l'affichage. Le decalage est
      // ramene modulo la taille de la tuile (le motif se repete de toute
      // facon) pour garder de petites valeurs. Une legere oscillation dans
      // le temps s'y ajoute pour le mouvement de foule.
      const tnow = performance.now() / 1000;
      const anchor = ground(0, 0);
      const ox = (anchor[0] + Math.sin(tnow * 1.3) * 2.4) % CROWD_TILE;
      const oy = (anchor[1] + Math.cos(tnow * 0.85) * 1.2) % CROWD_TILE;
      const straightRuns = [];
      let run = null;
      for (const s of smT) {
        if (!s[0]) { if (!run) { run = []; straightRuns.push(run); } run.push(s); }
        else run = null;
      }
      for (let t = 0; t < tiers; t++) {
        const r0 = near + t * sr, z1 = 1.05 + (t + 1) * sz + sr * 0.55;
        // CHAQUE RANG DECALE LE MOTIF, ET C'EST CE QUI CASSE LA GRILLE.
        //
        // Les quatre rangs partageaient le meme decalage : les raccords de la
        // tuile tombaient donc les uns AU-DESSUS des autres, et la repetition,
        // deja lisible sur une ligne, devenait une grille de colonnes qu'on ne
        // pouvait plus ne pas voir. Deux nombres premiers entre eux et avec la
        // tuile suffisent a la defaire — la foule ne coute pas un pixel de
        // plus, elle cesse simplement d'etre alignee avec elle-meme.
        const dx = (ox + t * 71) % CROWD_TILE, dy = (oy + t * 47) % CROWD_TILE;
        for (const straightRun of straightRuns) bandPattern(ctx, straightRun, r0, r0 + sr, crowdPat, z1, dx, dy);
      }
      // Les eclats d'appareils dans la foule. Ils suivent la meme densite que
      // le public — une rencontre scolaire ne scintille pas comme une finale —
      // et se posent sur un vrai gradin, pas sur l'ecran. Voir rendu-premium.js.
      if (PREM() && flashsActifs()) {
        PREM().avancerFlashs(fouleDe(G.levelIdx), PEINTRE, near, tiers, sr, sz);
        PREM().dessinerFlashs(ctx, PEINTRE);
      }
    }
    // Les escaliers PAR-DESSUS le public, et hors du bloc qui le dessine : un
    // gradin vide a lui aussi ses volees, et c'est justement dans le virage —
    // ou la foule n'est pas peinte — qu'un gradin sans escalier redevient une
    // simple bande. Voir drawAllees. Avec le public assis, ils sont deja la.
    if (!publicAssis && tiers) drawAllees(ctx, th, smT, near, tiers, sr, sz);
    // les eclats d'appareils suivent le public, quel qu'il soit
    if (publicAssis && PREM() && flashsActifs()) {
      PREM().avancerFlashs(fouleDe(G.levelIdx), PEINTRE, near, tiers, sr, sz);
      PREM().dessinerFlashs(ctx, PEINTRE);
    }
    // les drapeaux du public et les mats du Champ-de-Mars, sur la foule
    if (cdm) cdm.tribune(ctx, apiCdm(), th, smT, near, tiers, sr, sz);

    // LA TOITURE, ET POURQUOI DEUX STADES S'EN PASSENT.
    //
    // Elle est posee tres haut, et la hauteur compte plus de deux fois la
    // distance au sol a l'ecran (voir solid()) : le toit monte donc plus haut
    // que le bord lointain de la pelouse, et REMPLIT tout le haut de l'image
    // pendant la course. Mesure faite sur un cadre de telephone : au ras du
    // bord superieur, il n'y avait que du toit, d'un cote a l'autre.
    //
    // Aucune importance pour un stade couvert. Mais un stade dont le sujet est
    // le ciel — les nuages et l'avion de la Riviera, les etoiles de la Nuit
    // etoilee — n'a alors plus de ciel du tout. Ces deux-la ont donc des
    // gradins A CIEL OUVERT : le public s'arrete, et au-dessus commence
    // l'horizon. C'est aussi ce que sont vraiment un stade de bord de mer et
    // une reunion nocturne.
    // LE TOIT NE SE POSE QUE SUR LA TRIBUNE D'EN FACE. Dans un virage, la
    // tribune exterieure passe du cote de la camera : son toit se retrouvait
    // alors ENTRE l'objectif et le public, et une grande bande gris-bleu
    // couvrait tous les spectateurs de la sortie du virage. Une camera placee
    // dans le stade ne voit pas le toit qui est au-dessus d'elle.
    // LE TOIT, CONSTRUIT : son ombre sur les derniers rangs, sa rive, sa
    // charpente, et la rampe de projecteurs pendue a la rive — allumee la
    // nuit, eteinte le jour (voir drawToiture). Sans toit, ni ombre ni rampe.
    if (tribune.toiture) drawToiture(ctx, th, smT, near, tiers, sr, sz);

    _dansTribune = null;

    // LA PISTE EST D'UNE SEULE COULEUR, ET C'EST UN RETOUR EN ARRIERE ASSUME.
    //
    // Elle etait peinte en deux teintes alternees — une bande sur deux en
    // `trackB` par-dessus `trackA` —, ce qui donnait une piste rayee EN
    // TRAVERS : un damier de jeu video, visible surtout dans les virages ou
    // le pas d'echantillonnage passe a huit metres. Une piste de tartan est
    // coulee d'un seul tenant ; ce qui la sauve de l'aplat, c'est le grain de
    // la resine et l'occlusion des bords (voir rendu-premium.js), pas un
    // changement de couleur tous les huit metres.
    // la part de la piste qui se voit, pour elle, ses lignes et ses voiles
    const smPiste = trancheVue(sm, rIn, rOut);
    if (cdm) cdm.surface(ctx, apiCdm(), th, sm, rIn, rOut);
    else if (th.arcEnCiel && ARC()) ARC().surface(ctx, PEINTRE, th, sm);
    else band(ctx, smPiste, rIn, rOut, rgb(th.trackA));

    // Le grain du tartan, avant les lignes : une ligne peinte est lisse, elle
    // ne porte pas le granulat de la resine qu'elle recouvre.
    if (PREM() && !th.sansGrain) PREM().grain(ctx, PEINTRE, rIn, rOut);
    if (th.paves) band(ctx, smPiste, rIn, rOut, motifDePaves(ctx));

    // LES LIGNES DE COULOIR NE SONT PAS OPAQUES, ET C'EST VOULU.
    //
    // De la peinture sur du tartan ne recouvre pas le granulat, elle s'y
    // depose : le grain de la resine transparait a travers, et c'est ce qui
    // fait qu'une ligne peinte appartient a la piste. A cent pour cent elle
    // etait posee DESSUS — un trait de logiciel de dessin, d'autant plus
    // visible depuis que la piste a du grain (voir rendu-premium.js).
    //
    // Le liseret interieur et le bord exterieur, eux, restent francs : ce
    // sont des reperes de course, pas des marques d'usage.
    if (!(cdm && cdm.lignes(ctx, apiCdm(), th, sm, rIn, rOut,
                            (e) => T.curved ? T.edge(e) : e * C.LANE_W, NL()))) {
      if (th.neon && COS()) COS().neon(ctx, PEINTRE, th, sm, rIn, rOut);
      rail(ctx, smPiste, rIn, rgb(th.kerb), 3);
      for (let e = 1; e < NL(); e++) {
        rail(ctx, smPiste, T.curved ? T.edge(e) : e * C.LANE_W, rgba(th.lane, th.ligneUsee || 0.87), 1.6);
      }
      rail(ctx, smPiste, rOut, th.ligneUsee ? rgba(th.lane, th.ligneUsee) : rgb(th.lane), 2.2);
      if (th.arcEnCiel && ARC()) ARC().guirlandes(ctx, PEINTRE, th, rIn, rOut);
    }

    // L'ombre que les tribunes jettent sur le bord de la piste, et celle du
    // liseret contre la pelouse. Apres les lignes : un mur de vingt metres
    // assombrit aussi la peinture blanche qui court a son pied.
    if (PREM()) PREM().occlusion(ctx, PEINTRE, rIn, rOut);

    // Rayon d'une ligne peinte, ligne droite comprise.
    const lineR = (e) => T.curved ? T.edge(e) : e * C.LANE_W;

    // Un repere de couloir se trace RADIALEMENT, a l'angle de ce couloir :
    // court, perpendiculaire a SA propre trajectoire, d'une ligne peinte a
    // l'autre. C'est ce qui donne le depart en quinconce — sur un 400 m,
    // cinquante-trois metres separent le repere du couloir 1 de celui du
    // couloir 8, et les reperes voisins ne se rejoignent pas. Relier deux
    // points pris a la meme distance parcourue donnerait un trait de
    // travers : dans un virage ils ne sont pas sur le meme rayon.
    const tick = (m, e, col, w) => {
      const sa = T.markAt(m, e);
      const qa = ptOf(sa, lineR(e)), qb = ptOf(sa, lineR(e + 1));
      const a = ground(qa[0], qa[1]), b = ground(qb[0], qb[1]);
      if ((a[0] < -200 && b[0] < -200) || (a[0] > G.VW + 200 && b[0] > G.VW + 200)) return;
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    };

    // Reperes au sol (voir reperesDeDistance), plus la ligne d'arrivee
    // dessinee plus bas. Pas de grille tous les 10 m, ca n'existe pas sur
    // une piste reelle.
    const markers = reperesDeDistance(T);

    for (const m of markers)
      for (let e = 0; e < NL(); e++)
        tick(m, e, 'rgba(255,255,255,0.90)', m === 0 ? 3 : 1.6);

    // Zones de transmission du relais, en jaune comme sur une piste.
    // La zone fait trente metres depuis 2018 — l'ancienne zone de vingt
    // metres a absorbe la zone d'elan de dix — et porte une ligne de
    // repere a vingt metres de son debut. Le jeu pose le receveur au debut
    // de sa zone et lui donne trente metres pour se lancer : l'ensemble est
    // donc decale de vingt metres par rapport au marquage officiel, mais la
    // geometrie est la bonne, et les debuts de zone restent a cent metres
    // l'un de l'autre comme sur une vraie piste.
    if (T.relay && T.legLength > 0) {
      for (let k = 1; k < T.legs; k++) {
        const z0 = k * T.legLength;
        for (let e = 0; e < NL(); e++) {
          tick(z0, e, 'rgba(255,206,0,0.92)', 2.4);
          tick(z0 + C.RELAY_LAUNCH, e, 'rgba(255,206,0,0.92)', 2.4);
          tick(z0 + 20, e, 'rgba(255,206,0,0.45)', 1.4);
        }
      }
      // LA MARQUE D'ELAN DE CHAQUE RECEVEUR, dans le couloir de l'equipe.
      //
      // Sur une vraie piste, le receveur colle un ruban au sol quelques
      // metres avant sa place : quand le porteur y arrive, il part. Le jeu
      // n'en montrait rien — on voyait les zones, pas QUAND s'elancer, ni ou
      // les coequipiers prendraient le leur (l'auteur, 14/11/2026). Posees par
      // startRelais (`marquesElan`), en cyan pour ne pas se confondre avec le
      // jaune des zones, un trait epais barre d'un second plus fin.
      const marques = G.relaisMarques || [];
      if (marques.length && G.player) {
        const e = Math.round(G.player.lane);
        for (const m of marques) {
          tick(m.d, e, 'rgba(70,230,255,0.95)', 4.2);
          tick(m.d - 0.6, e, 'rgba(70,230,255,0.55)', 1.8);
        }
      }
    }

    // Numeros de couloir, peints juste avant chaque ligne de depart. Ce
    // sont des chiffres traces, pas du texte : une piste porte l'identite
    // graphique de sa competition, et une fonte systeme n'a jamais ete
    // peinte au sol nulle part. Voir chiffres-piste.js.
    const CH = globalThis.ChiffresPiste;
    if (CH) {
      for (let e = 0; e < NL(); e++) {
        const q = ptOf(T.markAt(-1.7, e), lineR(e) + C.LANE_W * 0.5);
        const p = ground(q[0], q[1]);
        if (p[0] < -60 || p[0] > G.VW + 60 || p[1] < -40 || p[1] > G.VH + 40) continue;
        CH.dessiner(ctx, e + 1, p[0], p[1], 17 * ui(), 'rgba(255,255,255,0.60)');
      }
    }

    // Distances sur l'herbe exterieure, aux memes reperes — posees a cote
    // du repere du couloir exterieur, qui est celui qu'elles annoncent.
    // Memes chiffres que les numeros de couloir : tout ce qui est chiffre
    // autour d'une piste vient du meme dessin. Seul le mot du depart reste
    // du texte — on n'a pas de lettres, seulement des chiffres.
    ctx.save();
    ctx.font = '600 ' + (13 * ui()) + 'px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const m of markers) {
      const q = ptOf(T.markAt(m, NL() - 1), rOut + ECART_REPERES);
      if (!q) continue;
      const p = ground(q[0], q[1]);
      if (p[0] < -80 || p[0] > G.VW + 80) continue;
      if (m === 0) ctx.fillText(t('depart'), p[0], p[1]);
      else if (CH) CH.dessinerNombre(ctx, m, p[0], p[1], 15 * ui(), 'rgba(255,255,255,0.80)');
      else ctx.fillText(String(m), p[0], p[1]);
    }
    ctx.restore();

    // damier d'arrivee : positionne par distance de course (qui gere le
    // second demi-tour du 400 m) plutot que par coordonnee locale fixe,
    // sinon la ligne d'arrivee tomberait au mauvais endroit sur un tour
    // complet. Elle, au moins, est bien radiale : tous les couloirs y
    // arrivent au meme endroit, c'est la definition d'une ligne d'arrivee.
    const at = (m, r) => T.curved ? T.posAtR(m, r) : [m, r];
    for (let i = 0; i < NL() * 2; i++) {
      const rr = rIn + i * C.LANE_W * 0.5;
      ctx.fillStyle = i % 2 ? 'rgb(56,58,72)' : '#fff';
      ctx.beginPath();
      const c0 = at(T.total - 0.35, rr), c1 = at(T.total + 0.35, rr),
            c2 = at(T.total + 0.35, rr + C.LANE_W * 0.5), c3 = at(T.total - 0.35, rr + C.LANE_W * 0.5);
      const q = [ground(c0[0], c0[1]), ground(c1[0], c1[1]),
                 ground(c2[0], c2[1]), ground(c3[0], c3[1])];
      ctx.moveTo(q[0][0], q[0][1]);
      for (let j = 1; j < 4; j++) ctx.lineTo(q[j][0], q[j][1]);
      ctx.closePath(); ctx.fill();
    }

    // LES BLOCS DE DEPART.
    //
    // Il manquait a ce stade la seule piece de materiel qu'un sprint ne peut
    // pas ne pas avoir. Une ligne de depart nue, huit couloirs numerotes et
    // personne accroupi dessus : c'etait une piste d'entrainement, pas une
    // course. Les blocs se voient pendant les deux premieres secondes de
    // chaque course, et c'est precisement le moment ou le joueur regarde la
    // piste plutot que son chrono.
    //
    // Ils restent en place apres le coup, comme sur une vraie piste — on ne
    // les retire pas pendant qu'on court — et ils sortent du cadre d'eux-memes
    // puisqu'ils sont poses dans le monde.
    //
    // POSES AU COULOIR, PAS A LA COURSE. Sur un 400 m les huit departs sont
    // en quinconce, et cinquante-trois metres separent le bloc du couloir 1 de
    // celui du couloir 8 : `markAt` donne a chacun le sien, exactement comme
    // pour les reperes peints juste au-dessus.
    if (T.markAt) drawBlocs(ctx, th);
    // Les guirlandes de la ruelle, au-dessus de la piste, avant les coureurs.
    if (th.ruelle && RUE()) RUE().guirlandes(ctx, PEINTRE, th, rIn, rOut);

    // Les poteaux d'arrivee, apres le damier qu'ils encadrent.
    if (T.total) drawPoteaux(ctx, th, rIn, rOut);
    // Le portique d'arrivee du Champ-de-Mars. ICI, AVANT LES COUREURS, et
    // c'est ce qui le rend sur : il enjambe les couloirs, mais un coureur
    // n'est jamais dessine derriere lui.
    if (cdm) cdm.portique(ctx, apiCdm(), th);

    // LES NAPPES DES PROJECTEURS, APRES TOUT CE QUI EST PEINT AU SOL.
    //
    // Apres, et non avant : la lumiere tombe aussi sur les lignes, sur le
    // damier d'arrivee et sur les numeros de couloir. Peintes par-dessus, ces
    // marques seraient restees les seules choses du stade que les lampes
    // n'eclairent pas.
    if (PREM()) PREM().nappes(ctx, PEINTRE, th, rIn, rOut);

    // Les palmiers du dedans, en dernier : ils sont plus pres que la piste et
    // doivent la recouvrir (voir drawArbresDedans). Sous une camera basse, ils
    // passent apres les coureurs (G.arbresDevant, voir drawAthletes).
    if (th.arbres && !G.arbresDevant) drawArbresDedans(ctx, th, sm, rIn);
    // LE PREMIER PLAN D'UN EVENEMENT : ce qu'il pose dans la pelouse (les
    // pirogues tirees sur le sable de Menole, game/legende/decors.ts), trace
    // ici pour la meme raison que les palmiers — en deca du couloir 1, plus
    // pres de la camera que la piste.
    if (G.premierPlanEvenement) {
      try { G.premierPlanEvenement(ctx, apiCdm(), th, sm, rIn); }
      catch (e) { /* la pelouse sans son decor */ }
    }

    // Hors course, les decors debout se posent ici. En course, ils passent
    // apres les coureurs : voir la fin de drawAthletes.
    if (DEC() && G.state !== 'race' && G.state !== 'count') {
      DEC().debout(ctx, apiDecor(), th, G.levelIdx);
    }

    // LA BRUME, APRES TOUT LE DECOR ET AVANT LES ATHLETES.
    //
    // C'est la seule place qui marche. Avant le decor, elle ne voilerait rien ;
    // apres les coureurs, elle les voilerait AUTANT que l'horizon, alors qu'ils
    // sont a trois metres de la camera. Entre les deux, elle fait exactement ce
    // que fait l'air : elle mange le lointain et laisse le premier plan franc.
    if (PREM()) PREM().brume(ctx, th, G);
  }

  // -------------------------------------------------------------------
  // RENDU A FACETTES
  // -------------------------------------------------------------------
  // Un seul style pour toute l'appli (course, cinematiques, accueil), a
  // partir du meme squelette pose() : chaque segment est un volume
  // eclaire, et non plus une capsule 2D a teinte plate. La rotation en
  // virage (headAng) reste correcte puisqu'elle fait partie du meme
  // calcul que pour le reste de la scene.
  //
  // Chaque segment du corps est un tronc de cone a N faces, eclairees une
  // par une par LIGHT. Le corps a donc un vrai relief, la ou la capsule
  // ne donnait qu'un aplat cerne.
  //
  // Trois choses tiennent le cout de rendu, indispensable avec huit
  // coureurs a l'ecran :
  //   - le nombre de faces suit la taille a l'ecran du segment (un doigt
  //     ne merite pas autant de facettes qu'un torse) ;
  //   - les faces qui tournent le dos a la camera sont eliminees, ce qui
  //     retire la moitie du travail ;
  //   - le tri reste par segment (un tube est convexe, donc trier ses
  //     propres faces suffit) plutot qu'un tri global de milliers de faces.

  // Direction de vue de la projection isometrique, deduite de la
  // projection elle-meme : ecran = ((Y-X)*ISO_COS, -(X+Y)*ISO_SIN - Z).
  const VIEW = (function () {
    const v = [C.ISO_COS, C.ISO_COS, -2 * C.ISO_COS * C.ISO_SIN];
    const n = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / n, v[1] / n, v[2] / n];
  })();

  // Soixante-quatre, pour le palier ULTRA et pour le sauteur de Jumper (voir
  // facetCount). Les tampons se dimensionnent dessus une fois pour toutes ;
  // ailleurs on en dessine seize au plus, comme avant.
  const RING_MAX = 64;
  // tampons reutilises d'une frame a l'autre : ce code tourne des
  // centaines de fois par image, il ne doit rien allouer.
  const _p0x = new Float64Array(RING_MAX), _p0y = new Float64Array(RING_MAX), _p0z = new Float64Array(RING_MAX);
  const _p1x = new Float64Array(RING_MAX), _p1y = new Float64Array(RING_MAX), _p1z = new Float64Array(RING_MAX);
  const _nx = new Float64Array(RING_MAX), _ny = new Float64Array(RING_MAX), _nz = new Float64Array(RING_MAX);
  const _s0x = new Float64Array(RING_MAX), _s0y = new Float64Array(RING_MAX);
  const _s1x = new Float64Array(RING_MAX), _s1y = new Float64Array(RING_MAX);
  // rayon unitaire de chaque arete, garde pour asseoir la calotte dessus
  const _rrx = new Float64Array(RING_MAX), _rry = new Float64Array(RING_MAX),
        _rrz = new Float64Array(RING_MAX);
  // l'anneau de la calotte : a l'ecran, et sa profondeur dans le monde
  const _cx = new Float64Array(RING_MAX), _cy = new Float64Array(RING_MAX),
        _cw = new Float64Array(RING_MAX);
  // un segment porte au plus ses N faces laterales, les N de sa calotte et
  // un disque
  const FMAX = 2 * RING_MAX + 2;
  const _fDepth = new Float64Array(FMAX);
  const _fShade = new Float64Array(FMAX);
  const _fRim = new Float64Array(FMAX);
  const _fKind = new Int32Array(FMAX);
  const _fOrder = new Int32Array(FMAX);

  // Le nombre de faces suit la taille a l'ecran, et il monte plus haut
  // qu'avant. Dix faces suffisent a un coureur de quarante pixels ; sur la
  // presentation d'avant-course, ou le meme torse en fait trois cents, on
  // lisait le prisme taille au couteau. Les paliers du bas ne bougent pas :
  // une course a huit coute exactement ce qu'elle coutait, et les
  // spectateurs des gradins gardent leurs quatre facettes.
  //
  // A L'ULTRA, LA FACETTE SE REGLE SUR SA LARGEUR A L'ECRAN, et non plus sur
  // des paliers. Un pan plat se voit tant qu'il fait plus de deux ou trois
  // pixels : c'est lui qui donne au corps son air de prisme taille au
  // couteau. On en met donc autant qu'il faut pour que chacun tombe sous
  // deux pixels et demi — une cuisse de course en garde huit, un torse
  // presente en gros plan en prend soixante-quatre — et le relief se lit
  // comme une surface, plus comme une suite de pans. Sous deux pixels et demi
  // de rayon, rien ne change : les doigts et les spectateurs gardent leurs
  // quatre faces. `_ultra` est pose par drawFacetFigure, une fois par
  // personnage, plutot que relu ici a chaque segment. Le sauteur de Jumper,
  // seul au centre de l'image, y a droit a tous les paliers (drawRunner).
  let _ultra = false;
  // UN PLANCHER DE FACETTES, pour qui en demande un (`facettes` du look : le
  // skin premium de Mickael Meba-Zeze en veut soixante-quatre). Il ne joue
  // qu'a l'ultra, et sur tous ses volumes, doigts compris : un telephone
  // descendu au plein ou plus bas garde les paliers de tout le monde. Pose par
  // drawFacetFigure le temps d'une figure, remis a zero juste apres.
  let _facettesMin = 0;
  const LARGEUR_FACETTE_PX = 2.5;
  function facetCount(rpx) {
    if (_ultra && _facettesMin) {
      const n = Math.ceil(TAU * rpx / LARGEUR_FACETTE_PX);
      return Math.min(RING_MAX, Math.max(_facettesMin, n));
    }
    if (rpx < 2.5) return 4;
    if (_ultra) {
      const n = Math.ceil(TAU * rpx / LARGEUR_FACETTE_PX);
      return n < 6 ? 6 : (n > RING_MAX ? RING_MAX : n);
    }
    if (rpx < 5) return 6;
    if (rpx < 10) return 8;
    if (rpx < 17) return 10;
    if (rpx < 28) return 13;
    return 16;
  }

  /**
   * L'ECLAIRAGE D'UNE FACETTE, ET POURQUOI IL A FALLU TROIS TERMES DE PLUS.
   *
   * Le modele d'origine tenait en une ligne : une part fixe, plus la part de
   * face tournee vers le soleil. C'est le plus simple des eclairages, et il a
   * un defaut qu'on ne voit qu'une fois qu'il est corrige — TOUT CE QUI N'EST
   * PAS FACE AU SOLEIL A EXACTEMENT LA MEME VALEUR. Le dessous d'un bras, le
   * dos, l'interieur d'une cuisse, le talon : un seul et meme gris. Les
   * volumes s'y fondaient, et un athlete de dos n'etait plus qu'une
   * silhouette plate en deux tons.
   *
   * Trois termes le reparent, et aucun ne coute plus qu'une multiplication :
   *
   *   LE CIEL. Dehors, la lumiere ne vient pas que du soleil : la voute
   *   entiere en renvoie. Une surface tournee vers le haut est donc toujours
   *   plus claire qu'une surface tournee vers le sol, meme a l'ombre. C'est
   *   ce terme qui redonne du relief a tout ce que le soleil ne touche pas.
   *
   *   LE SOL. Ce que le sol renvoie a son tour, teinte de sa couleur — la
   *   piste rougeoie sous les mollets. Tres faible, mais c'est lui qui empeche
   *   les dessous d'etre noirs.
   *
   *   LE LISERET. Les faces rasantes — celles qui tournent le dos a la camera
   *   sans lui etre cachees — captent un filet de lumiere sur toute la
   *   silhouette. Il est AJOUTE et non multiplie : multiplier une couleur
   *   sombre par un facteur la laisse sombre, alors que le propre d'un bord
   *   eclaire est d'etre clair quelle que soit la teinte qu'il borde. C'est ce
   *   qui detache enfin les coureurs d'une piste de valeur voisine.
   */
  // Force du liseret pour le segment en cours. Un tube a quatre facettes n'a
  // AUCUNE face de plein fouet : toutes y sont rasantes, et le liseret, qui
  // devrait n'eclairer qu'un bord, repeint alors le personnage entier. C'est
  // ce qui blanchissait les spectateurs — onze pixels de haut, donc quatre
  // facettes chacun. On l'attenue donc a mesure que la silhouette se
  // simplifie : pleine force a huit facettes et au-dela, moitie a quatre.
  let _rimK = 1;

  function eclairer(i, nl, nz, vd) {
    const cle = nl > 0 ? nl : 0;                  // le soleil
    const ciel = 0.5 + 0.5 * nz;                  // la voute, de haut en bas
    const sol = 0.5 - 0.5 * nz;                   // le rebond du sol
    _fShade[i] = 0.34 + 0.60 * cle + 0.20 * ciel + 0.06 * sol;
    // vd vaut 0 pour une face rasante et -1 pour une face de plein fouet :
    // le liseret ne prend donc que sur les bords de la silhouette.
    const bord = 1 + (vd < 0 ? vd : 0);
    _fRim[i] = _rimK * 42 * bord * bord * (0.26 + 0.74 * ciel);
  }

  // LE VRAI COUT DE CE RENDU, C'EST LA CHAINE 'rgb(...)'.
  //
  // Une par facette, des milliers par image, chacune allouee puis analysee
  // par le canvas. Mesure sur une course : le jeu alloue 525 Ko PAR IMAGE,
  // soit 31 Mo par seconde, et le ramasse-miettes passe 45 fois par seconde.
  // Un ordinateur encaisse ; un telephone s'arrete le temps d'un nettoyage,
  // et c'est l'a-coup regulier qu'on voit dans le defilement.
  //
  // On quantifie donc l'eclairage — cinquante-six niveaux de diffus, huit de
  // liseret, personne ne verra la marche — et on garde les chaines par
  // couleur. Les couleurs d'un look sont des tableaux stables, un WeakMap
  // suffit et rien ne s'accumule.
  const TON_D = 56, TON_R = 8, TON_PAS = 2 / TON_D, TON_RIM_MAX = 48;
  const _tons = new WeakMap();
  const oct = v => v > 255 ? 255 : (v < 0 ? 0 : v | 0);
  function tonEclaire(col, f, add) {
    let tab = _tons.get(col);
    if (tab === undefined) { tab = []; _tons.set(col, tab); }
    let di = (f / TON_PAS) | 0;
    if (di < 0) di = 0; else if (di >= TON_D) di = TON_D - 1;
    let ri = (add * (TON_R - 1) / TON_RIM_MAX + 0.5) | 0;
    if (ri < 0) ri = 0; else if (ri >= TON_R) ri = TON_R - 1;
    const idx = di * TON_R + ri;
    let out = tab[idx];
    if (out === undefined) {
      const ff = (di + 0.5) * TON_PAS, aa = ri * (TON_RIM_MAX / (TON_R - 1));
      out = 'rgb(' + oct(col[0] * ff + aa) + ',' + oct(col[1] * ff + aa) + ',' +
            oct(col[2] * ff + aa) + ')';
      tab[idx] = out;
    }
    return out;
  }

  // UN SEGMENT N'EST PAS UN TUYAU ROND.
  //
  // Les corps mesures dans Blender donnent, a chaque hauteur, une PROFONDEUR
  // et une LARGEUR distinctes : un buste de sprinter est une fois et demie
  // plus large que profond, un crane et une cuisse sont l'inverse. Les
  // ecraser en un rayon unique rendait ces corps-la sous forme de colonnes,
  // et la mesure partait a la poubelle.
  //
  // La section est donc une ellipse. Pour l'orienter il faut savoir ou est
  // la largeur du coureur une fois qu'il a tourne : c'est W, le cote du
  // corps, promene par personCapsules a travers les memes rotations que les
  // points (lacet, inclinaison, cap, virage). On le redresse
  // perpendiculairement a l'os, et l'autre axe suit. Un segment aux deux
  // demi-axes egaux — cheveux, chaussures, tout ce qui n'est pas mesure — se
  // dessine exactement comme avant.
  function drawSegmentFacets(ctx, col, e0, e1, ax, ay, k, bout, W) {
    const r0 = e0[3], r1 = e1[3];
    const hx0 = e0[4], hy0 = e0[5], hx1 = e1[4], hy1 = e1[5];
    let dx = e1[0] - e0[0], dy = e1[1] - e0[1], dz = e1[2] - e0[2];
    let len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) { dx = 0; dy = 0; dz = 1; len = 1e-6; }
    const axx = dx / len, axy = dy / len, axz = dz / len;

    // v = la largeur du corps, redressee perpendiculairement a l'os.
    const wd = W[0] * axx + W[1] * axy + W[2] * axz;
    let vx = W[0] - axx * wd, vy = W[1] - axy * wd, vz = W[2] - axz * wd;
    let vl = Math.hypot(vx, vy, vz);
    if (vl < 1e-4) {
      // os parallele a la largeur du corps : le plan de l'ellipse n'est plus
      // defini. A cet angle-la profondeur et largeur ne se distinguent de
      // toute facon pas, une base quelconque suffit.
      let bx = 0, by = 0, bz = 1;
      if (Math.abs(axz) > 0.9) { bx = 1; bz = 0; }
      vx = axy * bz - axz * by; vy = axz * bx - axx * bz; vz = axx * by - axy * bx;
      vl = Math.hypot(vx, vy, vz) || 1;
    }
    vx /= vl; vy /= vl; vz /= vl;
    const ux = axy * vz - axz * vy, uy = axz * vx - axx * vz, uz = axx * vy - axy * vx;

    const rpx = Math.max(hx0, hy0, hx1, hy1) * k;
    const N = facetCount(rpx);
    _rimK = N >= 8 ? 1 : N / 8;
    const dr = (r1 - r0) / len;
    // pour la normale, l'ellipse moyenne du tronc suffit : l'ombrage ne se
    // joue pas au dixieme de degre.
    const mhx = (hx0 + hx1) * 0.5, mhy = (hy0 + hy1) * 0.5;
    // la calotte s'assied sur le bout visible : son ellipse a elle
    const vd0 = axx * VIEW[0] + axy * VIEW[1] + axz * VIEW[2];
    const qx = (vd0 > 0 ? hx0 / (r0 || 1) : hx1 / (r1 || 1)),
          qy = (vd0 > 0 ? hy0 / (r0 || 1) : hy1 / (r1 || 1));

    for (let i = 0; i < N; i++) {
      const a = TAU * i / N, ca = Math.cos(a), sa = Math.sin(a);
      _rrx[i] = ux * ca * qx + vx * sa * qy;
      _rry[i] = uy * ca * qx + vy * sa * qy;
      _rrz[i] = uz * ca * qx + vz * sa * qy;
      // La normale d'une ellipse ne pointe pas vers son centre : elle se
      // redresse vers le petit axe. C'est ce qui fait qu'un dos large prend
      // la lumiere a plat au lieu de la rouler comme un tube.
      let mx = ux * ca * mhy + vx * sa * mhx,
          my = uy * ca * mhy + vy * sa * mhx,
          mz = uz * ca * mhy + vz * sa * mhx;
      const mn = Math.hypot(mx, my, mz) || 1;
      mx = mx / mn - axx * dr; my = my / mn - axy * dr; mz = mz / mn - axz * dr;
      const ml = Math.hypot(mx, my, mz) || 1;
      _nx[i] = mx / ml; _ny[i] = my / ml; _nz[i] = mz / ml;

      const X0 = e0[0] + ux * ca * hx0 + vx * sa * hy0,
            Y0 = e0[1] + uy * ca * hx0 + vy * sa * hy0,
            Z0 = e0[2] + uz * ca * hx0 + vz * sa * hy0;
      const X1 = e1[0] + ux * ca * hx1 + vx * sa * hy1,
            Y1 = e1[1] + uy * ca * hx1 + vy * sa * hy1,
            Z1 = e1[2] + uz * ca * hx1 + vz * sa * hy1;
      _p0x[i] = X0; _p0y[i] = Y0; _p0z[i] = Z0;
      _p1x[i] = X1; _p1y[i] = Y1; _p1z[i] = Z1;
      _s0x[i] = ax + (Y0 - X0) * C.ISO_COS * k;
      _s0y[i] = ay - (X0 + Y0) * C.ISO_SIN * k - Z0 * k;
      _s1x[i] = ax + (Y1 - X1) * C.ISO_COS * k;
      _s1y[i] = ay - (X1 + Y1) * C.ISO_SIN * k - Z1 * k;
    }

    // faces laterales visibles, plus les deux disques de bout
    let nf = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const mx = (_nx[i] + _nx[j]) * 0.5, my = (_ny[i] + _ny[j]) * 0.5, mz = (_nz[i] + _nz[j]) * 0.5;
      if (mx * VIEW[0] + my * VIEW[1] + mz * VIEW[2] >= 0) continue;   // dos a la camera
      _fKind[nf] = i;
      _fDepth[nf] = (_p0x[i] + _p0y[i] + _p0x[j] + _p0y[j] +
                     _p1x[i] + _p1y[i] + _p1x[j] + _p1y[j]) * 0.25;
      // n·L, avec LIGHT dirige VERS la source : positif = face au soleil.
      // C'est la convention de wall(), et jusqu'ici le rendu des personnages
      // prenait l'oppose — toutes les faces tournees vers la camera tombaient
      // donc du cote sombre, et l'athlete n'avait plus qu'une seule valeur.
      const nl = mx * LIGHT[0] + my * LIGHT[1] + mz * LIGHT[2];
      eclairer(nf, nl, mz, mx * VIEW[0] + my * VIEW[1] + mz * VIEW[2]);
      nf++;
    }
    // LE BOUT DES MEMBRES : UN DISQUE, PUIS UNE CALOTTE.
    //
    // Sans bouchon, les extremites — mains, pieds, tete — sont creuses. Mais
    // un bouchon seul est un disque plat : sur un orteil de trois pixels
    // personne ne le voit, sur le crane d'un coureur presente en gros plan
    // on voyait un cylindre coupe a la scie, et la meme coupe au bout des
    // mains et des chaussures.
    //
    // Le bout visible recoit donc une calotte : un anneau pousse vers
    // l'exterieur, puis le disque, bien plus petit et vu de biais. Deux
    // garde-fous la retiennent :
    //
    //   - elle ne va que sur un bout DECLARE LIBRE par le squelette. Posee
    //     partout, elle depassait des segments qui s'emboitent — le buste
    //     portait une collerette au-dessus des epaules ;
    //   - et seulement au-dela de cinq pixels de rayon. En dessous il n'y a
    //     rien a arrondir, et la course a huit ne paye pas un pixel de plus.
    //
    // Un seul bout est traite : l'autre tourne le dos a la camera et n'est
    // de toute facon jamais dessine.
    const vd = axx * VIEW[0] + axy * VIEW[1] + axz * VIEW[2];
    const bout0 = vd > 0;                  // le disque de e0 nous fait face
    const rBout = bout0 ? r0 : r1;
    const sgnB = bout0 ? -1 : 1;           // sens sortant du bout visible
    const eB = bout0 ? e0 : e1;
    // Un bout ENFOUI dans le segment voisin ne recoit ni calotte ni disque.
    // Dans une chaine de troncs empiles sur un meme os, ces disques-la ne
    // devraient jamais se voir — mais deux troncs voisins sont a la meme
    // profondeur, leur ordre tient au millimetre, et ils ressortaient en
    // anneaux le long des membres.
    const enfoui = (bout & (bout0 ? 2 : 4)) !== 0;
    const rond = !enfoui && (bout & 1) === 1 && rBout * k > 5;
    if (rond) {
      const off = 0.55 * rBout, rc = 0.80 * rBout;
      for (let i = 0; i < N; i++) {
        const X = eB[0] + sgnB * axx * off + _rrx[i] * rc;
        const Y = eB[1] + sgnB * axy * off + _rry[i] * rc;
        const Z = eB[2] + sgnB * axz * off + _rrz[i] * rc;
        _cx[i] = ax + (Y - X) * C.ISO_COS * k;
        _cy[i] = ay - (X + Y) * C.ISO_SIN * k - Z * k;
        _cw[i] = X + Y;
      }
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const rmx = (_rrx[i] + _rrx[j]) * 0.5, rmy = (_rry[i] + _rry[j]) * 0.5,
              rmz = (_rrz[i] + _rrz[j]) * 0.5;
        // normale de sphere, a mi-chemin entre l'equateur et le pole
        const mx = 0.90 * rmx + sgnB * 0.28 * axx,
              my = 0.90 * rmy + sgnB * 0.28 * axy,
              mz = 0.90 * rmz + sgnB * 0.28 * axz;
        const fv = mx * VIEW[0] + my * VIEW[1] + mz * VIEW[2];
        if (fv >= 0) continue;
        _fKind[nf] = RING_MAX + i;
        _fDepth[nf] = (_cw[i] + _cw[j]) * 0.5 - 0.001;
        eclairer(nf, mx * LIGHT[0] + my * LIGHT[1] + mz * LIGHT[2], mz, fv);
        nf++;
      }
    }
    if (!enfoui) {
      // le disque : celui de la calotte s'il y en a une, sinon le bout nu.
      // Le bout visible est toujours le plus proche de l'oeil, d'ou
      // l'epsilon qui le tire vers l'avant du tri, quel que soit le sens de
      // l'axe du segment.
      const nx2 = sgnB * axx, ny2 = sgnB * axy, nz2 = sgnB * axz;
      _fKind[nf] = rond ? -3 : (bout0 ? -1 : -2);
      _fDepth[nf] = eB[0] + eB[1] - (rond ? 0.4 * rBout : 0.002);
      eclairer(nf, nx2 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2], nz2, sgnB * vd);
      nf++;
    }

    for (let i = 0; i < nf; i++) _fOrder[i] = i;
    // tri par insertion : nf vaut au plus 2 x RING_MAX + 2 — N faces
    // laterales, autant pour la calotte, un disque — et reste sous la dizaine
    // dans une course. Plus rapide qu'un sort() a ces tailles, et sans
    // allocation. A l'ULTRA, sur un gros plan, il monte a une soixantaine de
    // faces visibles : le cout reste celui du remplissage, pas du tri.
    for (let i = 1; i < nf; i++) {
      const cur = _fOrder[i], d = _fDepth[cur];
      let j = i - 1;
      while (j >= 0 && _fDepth[_fOrder[j]] < d) { _fOrder[j + 1] = _fOrder[j]; j--; }
      _fOrder[j + 1] = cur;
    }

    // LES FENTES ENTRE FACETTES.
    //
    // Chaque face est remplie separement : entre deux voisines, l'anti-
    // aliasing laisse une demi-teinte qui prend la couleur de ce qu'il y a
    // derriere. Sur une piste rouge, ces coutures dessinaient un grillage
    // sombre le long des cuisses et du torse. Un trait de la meme couleur
    // que la face les ferme, et on ne le paye que sur les corps assez grands
    // pour que la fente se voie.
    const seam = Math.max(r0, r1) * k > 1.6;
    if (seam) { ctx.lineWidth = 0.75; ctx.lineJoin = 'round'; }
    for (let f = 0; f < nf; f++) {
      const id = _fOrder[f], kind = _fKind[id];
      ctx.beginPath();
      // LA CALOTTE D'ABORD. Ses faces portent un numero a partir de RING_MAX,
      // qui est aussi un nombre positif : testees apres les faces laterales,
      // elles tombaient dans leur branche, avec un indice hors de l'anneau, et
      // n'etaient jamais dessinees. Il ne restait du bout arrondi que son
      // disque, qui flottait au-dessus du cylindre — la chevelure en anneau
      // sous un couvercle detache, les poings et les pieds coupes net.
      if (kind >= RING_MAX) {
        const i = kind - RING_MAX, j = (i + 1) % N;
        const bx = bout0 ? _s0x : _s1x, by = bout0 ? _s0y : _s1y;
        ctx.moveTo(bx[i], by[i]);
        ctx.lineTo(bx[j], by[j]);
        ctx.lineTo(_cx[j], _cy[j]);
        ctx.lineTo(_cx[i], _cy[i]);
      } else if (kind >= 0) {
        const i = kind, j = (i + 1) % N;
        ctx.moveTo(_s0x[i], _s0y[i]);
        ctx.lineTo(_s0x[j], _s0y[j]);
        ctx.lineTo(_s1x[j], _s1y[j]);
        ctx.lineTo(_s1x[i], _s1y[i]);
      } else if (kind === -3) {
        ctx.moveTo(_cx[0], _cy[0]);
        for (let i = 1; i < N; i++) ctx.lineTo(_cx[i], _cy[i]);
      } else if (kind === -1) {
        ctx.moveTo(_s0x[0], _s0y[0]);
        for (let i = 1; i < N; i++) ctx.lineTo(_s0x[i], _s0y[i]);
      } else {
        ctx.moveTo(_s1x[0], _s1y[0]);
        for (let i = 1; i < N; i++) ctx.lineTo(_s1x[i], _s1y[i]);
      }
      ctx.closePath();
      const teinte = tonEclaire(col, _fShade[id], _fRim[id]);
      ctx.fillStyle = teinte;
      ctx.fill();
      if (seam) { ctx.strokeStyle = teinte; ctx.stroke(); }
    }
    if (seam) { ctx.lineWidth = 1; ctx.lineJoin = 'miter'; }
  }

  function drawFacetFigure(ctx, caps, ax, ay, k, ultra, facettesMin) {
    const fin = PREM();
    _ultra = !!ultra || !!(fin && fin.ULTRA !== undefined && fin.niveau >= fin.ULTRA);
    _facettesMin = facettesMin || 0;
    // LA PROFONDEUR SE MESURE DANS L'AXE DE LA VUE, HAUTEUR COMPRISE. La
    // camera regarde d'en haut : un segment plus haut est plus PRES d'elle.
    // Trie sur le seul plan du sol, le crane passait par-dessus la calotte de
    // cheveux posee dessus, et la chevelure ne restait qu'un anneau.
    const order = [];
    let avant = null;
    for (let i = 0; i < caps.length; i++) {
      const e0 = caps[i][1], e1 = caps[i][2];
      // Une piece COLLEE (16, voir coureur-premium.js) prend la profondeur
      // de celle qui la precede, un rien plus pres : elle se dessine juste
      // apres elle, par-dessus.
      // Une piece APRES (32) garde sa profondeur si elle passe deja apres la
      // precedente, et s'y colle sinon.
      const f = caps[i][3];
      const propre = (e0[0] + e1[0]) * VIEW[0] + (e0[1] + e1[1]) * VIEW[1] +
                     (e0[2] + e1[2]) * VIEW[2];
      const d = (f & 16) && avant !== null ? avant - 1e-6
              : (f & 32) && avant !== null ? Math.min(propre, avant - 1e-6)
              : propre;
      order.push([d, i]);
      avant = d;
    }
    order.sort((a, b) => b[0] - a[0]);
    for (let n = 0; n < order.length; n++) {
      const c = caps[order[n][1]];
      drawSegmentFacets(ctx, c[0], c[1], c[2], ax, ay, k, c[3], c[4]);
    }
    _facettesMin = 0;
  }

  // Combien de volumes vaut la peine de payer, a cette taille-la.
  //
  // Le corps mesure dans Blender existe en trois echantillonnages du meme
  // maillage. Un coureur presente en gros plan merite ses soixante-dix
  // troncs de cone ; un spectateur de onze pixels n'en tirerait rien, et il
  // y en a des centaines dans les gradins. Le niveau le plus grossier coute
  // a peu pres ce que coutait le corps d'avant.
  //
  // Et le telephone qui rame paye moins. La couche de finition mesure deja
  // le temps d'image et descend d'elle-meme en palier sobre quand il ne
  // tient plus : les corps suivent alors d'un cran. Sur une course a huit,
  // c'est eux qui coutent — mesure sur ordinateur, 3,4 ms d'image sans les
  // corps mesures, 4,9 ms avec.
  //
  // A L'ULTRA, CHAQUE COUREUR MONTE D'UN CRAN, et les gros plans prennent le
  // quatrieme niveau (3), coupe deux fois plus fin que le niveau pres. Pas
  // en dessous de soixante pixels le metre : une tranche de l'ultra fait
  // moins de trois centimetres, soit moins de deux pixels a l'echelle d'une
  // course. La y mettre doublerait le travail sans changer une image ; c'est
  // sur la presentation des athletes, le podium, l'accueil et les scenettes
  // qu'elle se voit.
  function niveauDetail(k) {
    const fin = PREM();
    if (fin && fin.ULTRA !== undefined && fin.niveau >= fin.ULTRA) {
      return k >= 60 ? 3 : (k >= 20 ? 0 : (k >= 10 ? 1 : 2));
    }
    let n = k >= 40 ? 0 : (k >= 20 ? 1 : 2);   // pres, moyen, loin
    if (fin && fin.niveau === 0 && n < 2) n++;
    return n;
  }

  /**
   * LE REPERE DU COUREUR TOUT ENTIER, tel que personCapsules le tourne.
   *
   * Tout ce que personCapsules applique a CHAQUE point apres ses os — le roulis
   * du virage, la bascule de la sortie des blocs et de la chute, le miroir, le
   * cap, la courbe de la piste — est une rotation autour de l'origine : une
   * matrice. Un athlete en maillage (game/vedette-3d.ts) la recoit telle
   * quelle, pour tourner exactement comme ses troncs l'auraient fait. Rend les
   * images des trois axes, en colonnes : [ex, ey, ez].
   */
  function repereDuCoureur(person, headAng, lean, mirror, applyCurve) {
    const sgn = mirror ? -1 : 1;
    const hc = Math.cos(headAng || 0), hs = Math.sin(headAng || 0);
    const fsh = K.fallShape(person.fallAnim);
    const roll = (lean || 0) + (fsh ? fsh.roll : 0);
    const rc = Math.cos(roll), rs = Math.sin(roll);
    const sautW = person.saut ? Math.max(0, Math.min(1, person.saut.w)) : 0;
    const fall = (fsh ? fsh.pitch : 0) -
      (person.drivePitch || 0) * Math.pow(1 - Math.max(0, Math.min(1, person.enBloc || 0)), 2) *
      (1 - sautW);
    const fc = Math.cos(fall), fs = Math.sin(fall);
    const axe = (x, y, z) => {
      let wx = x, wy = y, wz = z, t;
      if (roll) { t = wy * rc - wz * rs; wz = wy * rs + wz * rc; wy = t; }
      if (Math.abs(fall) > 0.001) { t = wx * fc - wz * fs; wz = wx * fs + wz * fc; wx = t; }
      wx *= sgn;
      let rx = wx, ry = wy;
      if (headAng) { t = wx * hc - wy * hs; ry = wx * hs + wy * hc; rx = t; }
      if (applyCurve) { t = rx * WC - ry * WS; ry = rx * WS + ry * WC; rx = t; }
      return [rx, ry, wz];
    };
    return [axe(1, 0, 0), axe(0, 1, 0), axe(0, 0, 1)];
  }

  function personCapsules(person, headAng, lean, mirror, applyCurve, lod) {
    const parts = pose(person, lod === undefined ? 0 : lod);
    const sgn = mirror ? -1 : 1;
    const hc = Math.cos(headAng || 0), hs = Math.sin(headAng || 0);
    // La chute ajoute son propre deport lateral par-dessus l'inclinaison
    // du virage : le coureur part de travers au lieu de piquer droit devant.
    const fsh = K.fallShape(person.fallAnim);
    const roll = (lean || 0) + (fsh ? fsh.roll : 0);
    const rc = Math.cos(roll), rs = Math.sin(roll);
    // Dans les blocs, le corps n'est pas « penche en avant » : il est pose,
    // mains au sol. L'inclinaison de sortie des blocs ne revient qu'avec la
    // course, a mesure que le coureur quitte sa posture (voir enBloc, pose).
    // Par-dessus une haie non plus : le saut porte sa propre inclinaison du
    // buste (voir SAUT dans sprinter-core.js), et la bascule d'acceleration,
    // qui tourne tout le corps autour du pied, le projetait a quatre-vingts
    // centimetres devant son ombre une fois le bassin leve — a la premiere
    // haie, elle vaut encore 0,36 rad.
    const sautW = person.saut ? Math.max(0, Math.min(1, person.saut.w)) : 0;
    const fall = (fsh ? fsh.pitch : 0) -
      (person.drivePitch || 0) * Math.pow(1 - Math.max(0, Math.min(1, person.enBloc || 0)), 2) *
      (1 - sautW);
    const fc = Math.cos(fall), fs = Math.sin(fall);
    const caps = [];
    for (const [col, pv, ang, off, hf, yaw, bout, roule] of parts) {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const yc = Math.cos(yaw), ys = Math.sin(yaw);
      // LE ROULIS D'UN OS (pose(), huitieme champ) : il tourne autour de l'axe
      // de course, sur le pivot de l'os, avant le lacet. Nul presque partout.
      const rlc = roule ? Math.cos(roule) : 1, rls = roule ? Math.sin(roule) : 0;
      const ends = [];
      for (const zSign of [-1, 1]) {
        const hx = zSign < 0 ? hf[0] : hf[2], hy = zSign < 0 ? hf[1] : hf[3];
        // UNE CAMBRURE PAR BOUT, ET LE MEMBRE NE SE FEND PLUS.
        //
        // La cambrure est de combien la chair deborde vers l'avant : elle
        // court le long de l'os, de +3 mm a la cheville a -10 mm au mollet.
        // Un tronc unique la portait tout entiere sur son axe, parallele a
        // l'os : deux troncs voisins se retrouvaient donc decales de leur
        // ecart de cambrure — jusqu'a cinq millimetres — et leurs bords de
        // jonction, de meme taille mais plus au meme endroit, ne se
        // rejoignaient plus. C'etait la marche, et la fente, qui traversaient
        // la cuisse et le mollet a chaque joint, d'autant plus visibles que
        // le coureur etait montre de pres.
        //
        // Un bout peut donc porter sa propre cambrure (off[3] pour le haut,
        // off[0] pour le bas) : l'axe du tronc suit la courbe de la chair au
        // lieu de rester parallele a l'os, et deux troncs qui se suivent
        // partagent exactement le meme bord. Les pieces ecrites a la main
        // n'ont qu'une cambrure : sans off[3], les deux bouts la partagent,
        // comme avant.
        const lx = zSign < 0 || off[3] === undefined ? off[0] : off[3];
        const lz = off[2] + zSign * hf[4];
        let wx = pv[0] + lx * ca - lz * sa;
        let wz = pv[2] + lx * sa + lz * ca;
        let wy = pv[1] + off[1];
        if (roule) {
          const dy = wy - pv[1], dz = wz - pv[2];
          wy = pv[1] + dy * rlc - dz * rls;
          wz = pv[2] + dy * rls + dz * rlc;
        }
        if (yaw) { const t = wx * yc - wy * ys; wy = wx * ys + wy * yc; wx = t; }
        if (lean) { const t = wy * rc - wz * rs; wz = wy * rs + wz * rc; wy = t; }
        if (Math.abs(fall) > 0.001) { const t = wx * fc - wz * fs; wz = wx * fs + wz * fc; wx = t; }
        if (wz < 0) wz = 0;
        wx *= sgn;
        let rx = wx, ry = wy;
        if (headAng) { const t = wx * hc - wy * hs; ry = wx * hs + wy * hc; rx = t; }
        if (applyCurve) { const t = rx * WC - ry * WS; ry = rx * WS + ry * WC; rx = t; }
        // Seule une section mesuree garde ses deux demi-axes : les pieces
        // ecrites a la main restent arrondies en moyenne, comme toujours.
        const rm = (hx + hy) * 0.5;
        if (bout & 8) ends.push([rx, ry, wz, rm, hx, hy]);
        else ends.push([rx, ry, wz, rm, rm, rm]);
      }
      // OU EST LA LARGEUR DU CORPS, UNE FOIS LE COUREUR TOURNE. On promene
      // le vecteur lateral dans exactement les memes rotations que les
      // points. L'angle de l'os et le pique du buste tournent autour de cet
      // axe-la et le laissent intact, d'ou leur absence.
      let Wx = -ys * rlc, Wy = yc * rlc, Wz = rls, t;
      if (lean) { t = Wy * rc - Wz * rs; Wz = Wy * rs + Wz * rc; Wy = t; }
      if (Math.abs(fall) > 0.001) { t = Wx * fc - Wz * fs; Wz = Wx * fs + Wz * fc; Wx = t; }
      Wx *= sgn;
      if (headAng) { t = Wx * hc - Wy * hs; Wy = Wx * hs + Wy * hc; Wx = t; }
      if (applyCurve) { t = Wx * WC - Wy * WS; Wy = Wx * WS + Wy * WC; Wx = t; }
      caps.push([col, ends[0], ends[1], bout, [Wx, Wy, Wz]]);
    }
    return caps;
  }

  // --- rendu d'un athlete en course --------------------------------------
  function drawRunner(ctx, r, ax, ay, adepth, k, headAng, lean) {
    // Un obstacle sur la piste change la posture : c'est a lui de la poser,
    // a chaque dessin — les echos et la trainee du fantome compris, qui
    // dessinent le meme coureur un peu plus loin en arriere.
    if (G.obstacles) G.obstacles.preparer(r, G, C);
    const curved = !!(G.track && G.track.curved);
    // Le sauteur de Jumper est mesure au niveau ULTRA (coureur-hd.js) et
    // facette plus finement : c'est le seul athlete du concours a l'ecran.
    const ultra = !!(G.sautEnCours && r === G.player);
    const caps = personCapsules(r, headAng, lean, false, curved, ultra ? 3 : niveauDetail(k));
    if (r.look && r.look.maillage && maillage3D(ctx, r, ax, ay, k, headAng, lean, false, curved)) return;
    drawFacetFigure(ctx, caps, ax, ay, k, ultra, r.look && r.look.facettes);
  }

  /**
   * UN ATHLETE EN VRAI MAILLAGE (look.maillage, game/vedette-3d.ts).
   *
   * Ses troncs viennent d'etre calcules — c'est pose() qui a releve, au passage,
   * les angles de son squelette (r.squelette) ; on les donne a son maillage,
   * tourne par le meme repere que ses troncs l'auraient ete. Rend faux tant
   * que le maillage n'est pas la : l'appelant dessine alors les troncs, sa
   * doublure. Le premier appel demande le chargement, une fois.
   */
  const maillagesDemandes = new Set();
  function maillage3D(ctx, r, ax, ay, k, headAng, lean, mirror, curved) {
    const V = globalThis.SprinterVedette3D, chemin = r.look.maillage;
    if (!V || !V.pret(chemin)) {
      const demander = globalThis.SprinterDemanderMaillage;
      if (demander && !maillagesDemandes.has(chemin)) { maillagesDemandes.add(chemin); demander(chemin); }
      return false;
    }
    return V.dessiner(ctx, chemin, r.squelette || null,
                      repereDuCoureur(r, headAng, lean, mirror, curved), ax, ay, k, r.look);
  }

  /* ------------------------------------------------- reperes des coureurs */

  /**
   * Une couleur par couloir.
   *
   * Le couloir vient de la salle, jamais du client : les huit telephones
   * placent donc les memes gens aux memes endroits, et cette couleur-ci se
   * deduit du couloir plutot que de s'echanger. Deux joueurs voient forcement
   * le meme adversaire de la meme couleur, sans qu'un seul message ait ete
   * ajoute au protocole.
   *
   * Huit teintes ecartees les unes des autres, et aucune ne ressemble au
   * maillot des coureurs de l'ordinateur — c'est precisement ce qu'il faut
   * pouvoir distinguer.
   */
  const REPERES = ['rgb(52,211,153)', 'rgb(248,205,74)', 'rgb(96,165,250)',
                   'rgb(244,114,182)', 'rgb(167,139,250)', 'rgb(251,146,60)',
                   'rgb(45,212,191)', 'rgb(248,113,113)'];
  function couleurCouloir(lane) {
    return REPERES[(Math.max(1, lane || 1) - 1) % REPERES.length];
  }

  /**
   * Le cerceau au sol, et le nom au-dessus.
   *
   * Sept coureurs pilotes par l'ordinateur et un adversaire reel se ressemblent
   * trait pour trait : sur une piste a huit, rien ne disait lequel etait
   * l'autre joueur. Le cerceau se lit du coin de l'oeil pendant qu'on court,
   * le nom se lit quand on releve la tete.
   *
   * Jamais la couleur seule : le nom est ecrit a cote, et le joueur porte un
   * cerceau double. Huit teintes sur un ecran de telephone, en pleine course,
   * ne suffisent a personne — et a plus forte raison a qui les distingue mal.
   */
  function drawRepere(ctx, r, x, y, m) {
    const rep = r.repere;
    if (!rep) return;
    // PAS DE CERCEAU EN CHAMPIONNAT, pas meme sous le joueur (demande du
    // 23 septembre 2026). Il s'y retrouve par « TOI », au-dessus de sa tete —
    // voir drawNomRepere, qui garde cette pastille-la et elle seule.
    // L'echauffement en chambre d'appel aussi (G.echauffementChamp) : meme
    // piste, meme regle que la course qui suit.
    if (G.champDirect || G.rejeu || G.echauffementChamp) return;
    const rx = 19 * m / 30, ry = 7.6 * m / 30;
    ctx.save();
    ctx.strokeStyle = rep.couleur;
    ctx.lineWidth = Math.max(1.6, 2.4 * ui());
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.stroke();
    // Le joueur porte un second cerceau : sur une piste pleine, se retrouver
    // soi-meme est la premiere chose qu'on cherche.
    if (rep.moi) {
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(x, y, rx * 1.32, ry * 1.32, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Le nom, en pastille, au-dessus de la tete. */
  function drawNomRepere(ctx, r, x, y, m) {
    const rep = r.repere;
    if (!rep || !rep.nom) return;
    // PAS DE NOM DES AUTRES SUR LA PISTE EN CHAMPIONNAT — ni en direct, ni
    // au rejeu. Seul « TOI » reste, au-dessus du joueur. Decision deja prise
    // pour le rejeu (voir « PAS DE NOM AU-DESSUS DES TETES » dans
    // champ-rejeu.ts), redite le 23 septembre 2026 quand la serie en direct
    // avait fait revenir les noms par la piste du direct. Les athletes sont
    // presentes un par un avant le pistolet ; le cerceau au sol suffit.
    if ((G.champDirect || G.rejeu || G.echauffementChamp) && !rep.moi) return;
    const taille = Math.max(9, 11 * ui());
    // En championnat, « TOI » flotte AU-DESSUS de la tete, il ne s'y pose pas
    // (demande du 23 septembre 2026) : le bas de la pastille laisse un jour
    // net entre elle et le crane. Ailleurs, le placement d'origine.
    const hPastille = taille + 6 * ui();
    const haut = (G.champDirect || G.rejeu || G.echauffementChamp)
      ? y - m * (r.look.h / C.MODEL_H) * 1.5 - hPastille / 2 - 6 * ui()
      : y - m * (r.look.h / C.MODEL_H) * 1.34 - 6 * ui();
    ctx.save();
    ctx.font = '800 ' + taille + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const l = ctx.measureText(rep.nom).width + 10 * ui();
    const h = taille + 6 * ui();
    ctx.fillStyle = 'rgba(6,9,19,0.72)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - l / 2, haut - h / 2, l, h, h / 2);
    else ctx.rect(x - l / 2, haut - h / 2, l, h);
    ctx.fill();
    ctx.strokeStyle = rep.couleur;
    ctx.lineWidth = Math.max(1, 1.4 * ui());
    ctx.stroke();
    ctx.fillStyle = rep.couleur;
    ctx.fillText(rep.nom, x, haut + 0.5);
    ctx.restore();
  }

  /**
   * LA BULLE DE PRESENTATION — le mot court qu'un partant de demi-finale ou
   * de finale a pose pour ses trois secondes (decision du 26 septembre 2026).
   *
   * C'EST UNE EXCEPTION VOULUE a la regle « pas d'etiquette des autres sur la
   * piste en championnat » (voir drawNomRepere) : elle ne vaut QUE pendant le
   * creneau de presentation de celui qui l'a posee — `G.presente` et
   * `G.presBulle`, poses ensemble par presenterCoureur et remis a nul par
   * finirLesSaluts et goHome. Hors presentation, rien ne se dessine ici, et
   * la course reste nue.
   *
   * Une bulle de bande dessinee blanche, la queue vers la tete. Elle se pose
   * AU-DESSUS des bras leves (le salut de `celebrate`) et, si l'athlete
   * presente est le joueur, au-dessus de sa pastille « TOI » : elle ne doit
   * couvrir ni l'un ni l'autre. Deux lignes au plus, soixante pour cent de la
   * largeur de l'ecran au plus, et jamais hors de l'ecran — on la pousse vers
   * l'interieur, la queue continue de viser l'athlete.
   */
  /** Le haut des mains levees, en hauteurs de coureur au-dessus des pieds. */
  const BULLE_BRAS_LEVES = 2.12;
  let bulleMiseEnPage = null;
  function lignesDeBulle(ctx, texte, largeurMax) {
    const mots = texte.split(/\s+/).filter(Boolean);
    const lignes = [];
    let cour = '';
    // Un mot plus long que la bulle se coupe a la lettre, plutot que de
    // deborder : quarante caracteres sans espace existent.
    const pousser = (mot) => {
      if (ctx.measureText(mot).width <= largeurMax) { cour = mot; return; }
      let bout = '';
      for (const ch of Array.from(mot)) {
        if (bout && ctx.measureText(bout + ch).width > largeurMax) { lignes.push(bout); bout = ch; }
        else bout += ch;
      }
      cour = bout;
    };
    for (const mot of mots) {
      if (!cour) { pousser(mot); continue; }
      const essai = cour + ' ' + mot;
      if (ctx.measureText(essai).width <= largeurMax) cour = essai;
      else { lignes.push(cour); pousser(mot); }
    }
    if (cour) lignes.push(cour);
    if (lignes.length <= 2) return lignes;
    // Plus de deux lignes : la seconde se termine par des points de
    // suspension, raccourcie jusqu'a tenir.
    let fin = lignes.slice(1).join(' ');
    while (fin.length > 1 && ctx.measureText(fin + '…').width > largeurMax) fin = fin.slice(0, -1);
    return [lignes[0], fin.trimEnd() + '…'];
  }
  // `ecran` (course 3D) : le point de l'ecran au-dessus de sa tete, projete par course-3d.ts
  function drawBulle(ctx, vis, m, ecran) {
    const texte = G.presBulle;
    if (!texte || !G.presente || G.state !== 'count') return;
    const vu = ecran ? null : vis.find(v => v[0] === G.presente);
    if (!vu && !ecran) return;
    const r = ecran ? G.presente : vu[0];
    const x = ecran ? ecran.x : vu[1][0], y = ecran ? ecran.y : vu[1][1];
    const u = ui();
    // Lisible sur un telephone tenu en portrait : treize pixels au moins, et
    // la bulle grandit avec le plan qui se resserre, comme l'athlete.
    const taille = Math.round(Math.max(13, Math.min(26, 14.5 * u * zoomDeLaPresentation())));
    const padX = Math.round(taille * 0.75), padY = Math.round(taille * 0.5);
    const interligne = Math.round(taille * 1.22);
    const largeurMax = Math.max(120, G.VW * 0.6) - padX * 2;
    ctx.save();
    ctx.font = '700 ' + taille + 'px system-ui, sans-serif';
    const cle = texte + '|' + taille + '|' + Math.round(largeurMax);
    if (!bulleMiseEnPage || bulleMiseEnPage.cle !== cle) {
      const lignes = lignesDeBulle(ctx, texte, largeurMax);
      let large = 0;
      for (const l of lignes) large = Math.max(large, ctx.measureText(l).width);
      bulleMiseEnPage = { cle, lignes, large };
    }
    const { lignes, large } = bulleMiseEnPage;
    const w = Math.ceil(large) + padX * 2;
    const h = lignes.length * interligne + padY * 2;
    const rayon = Math.min(12 * u, h / 2);
    const queue = Math.max(7, 9 * u);

    // LA POINTE DE LA QUEUE : au-dessus des mains levees, et au-dessus de la
    // pastille « TOI » quand elle est dessinee (memes calculs que
    // drawNomRepere, qui la place).
    const s = m * (r.look.h / C.MODEL_H);
    let pointe = ecran ? ecran.y : y - s * BULLE_BRAS_LEVES;
    const rep = r.repere;
    if (!ecran && rep && rep.nom && (rep.moi || !(G.champDirect || G.rejeu || G.echauffementChamp))) {
      const tNom = Math.max(9, 11 * u);
      const hNom = tNom + 6 * u;
      const hautNom = (G.champDirect || G.rejeu || G.echauffementChamp)
        ? y - s * 1.5 - hNom / 2 - 6 * u
        : y - s * 1.34 - 6 * u;
      pointe = Math.min(pointe, hautNom - hNom / 2);
    }
    pointe -= 4 * u;

    // Jamais hors de l'ecran : poussee vers l'interieur, en largeur comme en
    // hauteur.
    const marge = Math.max(8, 10 * u);
    const gauche = Math.max(marge, Math.min(G.VW - marge - w, x - w / 2));
    const haut = Math.max(marge, pointe - queue - h);
    const bas = haut + h;
    // La queue part du bas de la bulle, a l'aplomb de l'athlete tant que
    // c'est possible, et ne mord jamais sur les coins arrondis.
    const demiBase = Math.max(5, 7 * u);
    const xBase = Math.max(gauche + rayon + demiBase, Math.min(gauche + w - rayon - demiBase, x));
    const xPointe = Math.max(marge, Math.min(G.VW - marge, x));
    const yPointe = bas + queue;

    // Un fondu court a l'ouverture du creneau.
    ctx.globalAlpha = Math.min(1, (G.presDepuis || 0) / 0.2);
    ctx.beginPath();
    ctx.moveTo(gauche + rayon, haut);
    ctx.lineTo(gauche + w - rayon, haut);
    ctx.arcTo(gauche + w, haut, gauche + w, haut + rayon, rayon);
    ctx.lineTo(gauche + w, bas - rayon);
    ctx.arcTo(gauche + w, bas, gauche + w - rayon, bas, rayon);
    ctx.lineTo(xBase + demiBase, bas);
    ctx.lineTo(xPointe, yPointe);
    ctx.lineTo(xBase - demiBase, bas);
    ctx.lineTo(gauche + rayon, bas);
    ctx.arcTo(gauche, bas, gauche, bas - rayon, rayon);
    ctx.lineTo(gauche, haut + rayon);
    ctx.arcTo(gauche, haut, gauche + rayon, haut, rayon);
    ctx.closePath();
    ctx.fillStyle = '#F8F8F8';
    ctx.fill();
    // Un liseré sombre d'un pixel : sur la pelouse claire d'un stade de jour,
    // le blanc seul ne se detache pas.
    ctx.strokeStyle = 'rgba(11,16,32,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#0B1020';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = gauche + w / 2;
    lignes.forEach((l, i) => {
      ctx.fillText(l, cx, haut + padY + interligne * (i + 0.5) + 0.5);
    });
    ctx.restore();
  }

  /* ----------------------------------------------------------- le starter */

  /**
   * LE JUGE DE DEPART, EN CHAIR ET EN OS.
   *
   * On l'entend depuis que le decompte a laisse la place a un starter ; il
   * fallait aussi le voir. Trois positions, et rien de plus :
   *
   *   « a vos marques »  le pistolet pend le long du corps
   *   « pret »           il leve le bras, l'arme vise le ciel
   *   le coup            recul, eclair au canon, fumee qui monte
   *
   * Rien de tout cela n'est anime a la main : le canon prolonge l'avant-bras
   * (voir `pose` dans sprinter-core.js), donc lever le bras suffit a lever
   * l'arme. Le reste est du temps — `countT` avant le coup, `elapsed` apres.
   *
   * OU IL SE TIENT, ET POURQUOI DEVANT.
   *
   * Sur la pelouse, en dedans du premier couloir, et quelques metres DEVANT
   * les blocs — c'est la place du starter sur un vrai stade. Il ne se met pas
   * derriere : il faut que les huit coureurs le voient sans tourner la tete,
   * et qu'ils partent vers lui plutot que de le laisser dans leur dos. A
   * l'ecran, cela le pose dans la bande d'herbe en bas a gauche, juste devant
   * la ligne, et les coureurs le depassent dans la premiere seconde.
   */
  const STARTER_D = 2.0;           // deux metres APRES la ligne, donc devant eux
  const STARTER_COULOIR = -1.0;    // en dedans du premier couloir, sur l'herbe

  /** Sa tenue : le blanc des officiels, un pantalon, des chaussures de ville. */
  const LOOK_STARTER = K.look({
    build: 'm', skin: 'ambre', jersey: [234, 238, 246], shorts: [34, 38, 58],
    pantalon: [34, 38, 58], shoe: [38, 40, 50], hair: 'crop', h: 1.78,
    civil: true,
  });

  /**
   * A LA RENCONTRE SCOLAIRE, LE STARTER EST LE PROF.
   *
   * Pas d'officiel en blanc pour une course entre eleves : c'est le prof qui
   * donne le depart, et il n'en fait pas une affaire. Gilet bordeaux sur
   * chemise, pantalon beige, lunettes, les cheveux qui grisonnent — et un livre
   * ouvert dans la main gauche, qu'il ne quitte pas des yeux. Il leve le
   * pistolet au 1 sans relever la tete, a moitie, et tire sur le signal comme
   * on tourne une page. C'est le premier stade du jeu : tout y dit que rien
   * n'est encore serieux.
   */
  const LOOK_PROF = K.look({
    build: 'm', skin: 'clair', jersey: [132, 46, 54], manches: [132, 46, 54],
    shorts: [196, 174, 134], pantalon: [196, 174, 134], shoe: [96, 64, 42],
    hair: 'fade', hairCol: [150, 146, 142], lunettes: [34, 34, 40], h: 1.76,
    civil: true, morph: { sh: 0.94, hip: 1.10, arm: 0.90, leg: 0.94 },
  });

  /**
   * ET AU STADE DES ZEZE, LE STARTER N'EST PAS D'ICI.
   *
   * La finale intergalactique se court chez eux, pas chez nous : le juge de
   * depart y est un autochtone — vert, deux antennes, un peu plus grand que
   * nous et un peu plus fin. Rien d'autre ne change, ni le geste ni le
   * pistolet : les regles de l'athletisme sont les memes dans toute la
   * galaxie.
   */
  const LOOK_ALIEN = (() => {
    // Le meme blanc d'officiel que son collegue d'ici : c'est ce qui le fait
    // lire comme un starter et non comme un spectateur, et c'est aussi ce qui
    // detache sa peau verte sur une piste violette.
    const l = K.look({
      build: 'm', skin: 'ambre', jersey: [230, 236, 250], shorts: [58, 26, 96],
      pantalon: [58, 26, 96], shoe: [186, 128, 246], hair: 'shaved', h: 1.96,
      morph: { sh: 0.92, hip: 0.90, arm: 1.16, leg: 1.14 }, civil: true,
    });
    // Une peau qui n'est dans aucune table de carnations, et c'est voulu :
    // celles-la sont humaines, celle-ci ne l'est pas.
    l.skin = [126, 216, 140];
    l.hairCol = [126, 216, 140];
    return l;
  })();

  /** L'eclair au canon, et la fumee qui monte. */
  function dessinerLeCoup(ctx, x, y, t, k) {
    ctx.save();
    // L'eclair ne dure rien — un dixieme de seconde, comme le vrai.
    if (t < 0.15) {
      // Plein feu pendant quatre centiemes, puis il s'eteint. Un eclair qui
      // commence deja a moitie efface ne ressemble a rien.
      const a = t < 0.04 ? 1 : 1 - (t - 0.04) / 0.11;
      const r = k * 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,242,' + (0.96 * a).toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(255,214,120,' + (0.66 * a).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,170,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      // Quatre branches : c'est ce qui fait lire un eclair plutot qu'une
      // lampe. Elles s'ecartent avec le temps, comme la lumiere se dilue.
      ctx.strokeStyle = 'rgba(255,244,210,' + (0.95 * a).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.8, k * 0.06);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const ang = i * Math.PI / 2 + 0.5;
        const l = r * (1.1 + 0.5 * (1 - a));
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l * 0.7);
      }
      ctx.stroke();
    }
    // La fumee : trois bouffees qui montent, s'ouvrent et s'effacent. C'est
    // elle qui dit, une seconde plus tard, que le coup a bien ete tire.
    for (let i = 0; i < 3; i++) {
      const tt = t - i * 0.17;
      if (tt <= 0 || tt > 1.7) continue;
      const q = tt / 1.7;
      const rr = k * (0.06 + 0.30 * q);
      const yy = y - k * (0.10 + 0.72 * q) - i * k * 0.04;
      const xx = x + k * 0.16 * q * (i - 1);
      ctx.fillStyle = 'rgba(226,228,236,' + (0.36 * (1 - q) * (1 - q)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(xx, yy, rr, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Le starter, s'il est a l'image : sa profondeur, son ombre, et lui.
   *
   * drawAthletes les range a part (03/10, « les personnages se superposent ») :
   * l'ombre au sol avec celles des coureurs, lui dans la pile triee par
   * profondeur. Peint avant tout le monde, comme s'il se tenait derriere eux,
   * il passait en ligne droite sous les couloirs 1 et 2 : il se tient devant
   * les blocs, en bas a gauche, et les coureurs de ces couloirs, plus loin que
   * lui des deux ou trois metres apres le coup, lui passaient sur le buste
   * avec leur ombre et leur cerceau. En virage, il est plus loin qu'eux tous :
   * la pile le peint alors d'abord, comme avant.
   */
  function leStarter() {
    // Personne sur la pelouse quand c'est un decompte qui donne le depart :
    // le jeu publie n'a pas de starter, et un officiel plante la sans rien
    // faire serait plus etrange que son absence.
    if (!STARTER || G.departDebout) return null;
    const T = G.track, d = G.depart;
    if (!T || !d) return null;
    // Le coup est parti quand la course a commence : `elapsed` compte alors
    // exactement le temps ecoule depuis, ce qui donne le recul, l'eclair et
    // la fumee sans qu'on ait a tenir un chronometre de plus.
    const tir = G.state === 'race' ? G.elapsed : -1;
    if (G.state !== 'count' && G.state !== 'falseout' && !(tir >= 0 && tir < 2.6)) return null;
    // Pendant la presentation des athletes, il attend comme les autres.
    const p = T.pos(STARTER_D, STARTER_COULOIR);
    const g2 = ground(p[0], p[1]);
    if (g2[0] < -240 || g2[0] > G.VW + 240 || g2[1] < -280 || g2[1] > G.VH + 260) return null;
    const m = scaleM();
    return {
      profondeur: depthOf(p[0], p[1]),
      ombre(ctx) {
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(g2[0], g2[1], 15 * m / 30, 6 * m / 30, 0, 0, TAU);
        ctx.fill();
      },
      dessiner(ctx) { dessinerLeStarter(ctx, T, d, tir, g2, m); },
    };
  }

  function dessinerLeStarter(ctx, T, d, tir, g2, m) {
    const alien = G.levelIdx === ETAPE_ZEZE;
    const prof = G.levelIdx === 0;
    const look = alien ? LOOK_ALIEN : (prof ? LOOK_PROF : LOOK_STARTER);
    const k = m * (look.h / C.MODEL_H);

    // Le bras monte au « pret », en une demi-seconde — un starter ne leve pas
    // son arme d'un coup sec — et redescend une fois la course partie. Le prof
    // prend son temps, et ne le leve qu'a moitie.
    const montee = prof ? 0.9 : 0.45;
    let leve = d.dit >= 2 ? clamp((G.countT - (3 - d.tenue)) / montee, 0, 1) : 0;
    if (tir >= 0) leve = 1 - clamp((tir - 0.7) / 0.9, 0, 1);
    const recul = tir >= 0 && tir < 1 ? (prof ? 0.16 : 0.30) * Math.exp(-tir * 8) : 0;
    const BAS = 0.12, HAUT = prof ? 2.15 : 2.98;
    const bras = BAS + (HAUT - BAS) * leve + recul;
    const lecture = performance.now() / 1000;

    const person = {
      look: look, stride: 0.55, v: 0, maxSpeed: 12, fallAnim: 0, celebrate: 0,
      // Un seul bras travaille ; l'autre reste le long du corps. Le coude se
      // deplie a mesure que le bras monte : on ne vise pas le ciel avec un
      // bras casse.
      //
      // C'est le bras du COTE DE LA CAMERA qui tient l'arme. Sur l'autre, le
      // corps la masque a moitie — et une arme a moitie cachee ne raconte pas
      // grand-chose.
      //
      // Le prof, lui, garde le bras gauche plie devant la poitrine, le livre
      // dans la main, et le coude du bras arme reste casse : il ne vise rien.
      bras: prof ? [0.30, bras, 1.72, 0.55 * (1 - leve) + 0.30]
                 : [0.08, bras, 0.16, 0.20 * (1 - leve) + 0.04],
      pistolet: -1,
      livre: prof ? 1 : 0,
      // le nez dans son livre, et il lit vraiment : la tete bouge a peine
      tete: prof ? -0.62 + 0.03 * Math.sin(lecture * 0.8) : 0,
      buste: prof ? 0.07 : 0,
      // Les bulbes prennent l'accent du stade : le magenta des tribunes
      // cosmos. Il est d'ici, lui, et cela se voit jusque sur sa tete.
      antennes: alien ? [236, 132, 220] : null,
    };
    // Il fait face aux blocs, donc a la camera : demi-tour par rapport au sens
    // de la course. Les coureurs, eux, sont dessines dans l'axe de leur
    // course — de dos ; un starter de dos ne montrerait ni son bras ni son
    // arme, et surtout ne regarderait personne.
    const caps = personCapsules(person, T.heading(STARTER_D, 0) + Math.PI,
                                0, false, !!T.curved, niveauDetail(k));
    drawFacetFigure(ctx, caps, g2[0], g2[1], k);

    // Le bout du canon, pour y poser l'eclair : c'est la derniere capsule que
    // `pose` ajoute, et son premier bout. Le contrat est ecrit des deux cotes.
    if (tir >= 0) {
      const bout = caps[caps.length - 1][1];
      const x = g2[0] + (bout[1] - bout[0]) * C.ISO_COS * k;
      const y = g2[1] - (bout[0] + bout[1]) * C.ISO_SIN * k - bout[2] * k;
      dessinerLeCoup(ctx, x, y, tir, k);
    }
  }

  /**
   * Le theme du stade en cours.
   *
   * Trois endroits le cherchaient chacun de leur cote — le monde le recoit en
   * argument, la finition en a besoin aussi, et la boucle d'image le relit une
   * troisieme fois. Un seul acces, et le niveau hors-serie (qui n'a pas
   * d'entree dans LEVELS) ne peut plus faire tomber l'un des trois.
   */
  function theme() {
    return eclaire(themeBrut());
  }
  /** Le nombre de couloirs de la piste du moment : six sur l'anneau couvert (piste-salle.js). */
  function NL() { return (G.track && G.track.lanes) || C.LANE_COUNT; }

  /** Le meme, tel que le stade a ete regle, sans la lumiere de l'heure. */
  function themeBrut() {
    // LA PISTE COUVERTE DE VAL-DE-REUIL (piste-salle.js) : sa halle, quel que soit le niveau
    // ... sauf le 60 m au Village de l'Etoile, qui se court dehors (salle-3d.ts, salleDroiteDehors)
    const lvl = LEVELS[G.levelIdx];
    if (G.race && (G.race.salle || (G.race.salleDroite && !(lvl && lvl.cle === 'noel')))) return THEMES.salle;
    return THEMES[(lvl && lvl.theme) || 'day'] || THEMES.day;
  }

  /**
   * `th` a l'heure ou l'on joue (heure-du-jour.js) — les sauts aussi depuis
   * le 18/10. Rend `th` tel quel tant que le module n'est pas charge.
   */
  function eclaire(th) {
    const H = HEURE();
    return H ? H.eclairer(th, G) : th;
  }

  /**
   * OU EN EST CHAQUE COUREUR DE SON DEPART.
   *
   * Pose `enBloc` (0 en course, 1 dans les blocs) et `prets` (0 a vos marques,
   * 1 prets) sur chaque coureur, pour pose(). C'est un etat d'AFFICHAGE : la
   * physique de la course n'en lit rien.
   *
   * - Pendant le decompte, tout le monde est dans ses blocs. Au starter, on
   *   s'y installe a « a vos marques » et on se leve a « prets », a l'heure
   *   ou il les dit. Au decompte a trois bips, on est a vos marques des le
   *   depart et prets au dernier bip.
   * - Au coup de feu, on quitte la posture en poussant : sur les quatre-vingt-
   *   dix premiers centimetres, pendant que la poussee de sortie (drivePitch)
   *   prend le relais. Pas au chronometre — un joueur qui n'a pas encore
   *   reagi reste en position de prets, au lieu de se relever sur place.
   * - Un coureur qui ne part pas de la ligne — un relayeur qui attend son
   *   temoin — n'a pas de blocs.
   */
  const SORTIE_BLOCS = 0.9;
  /* LE DEPART DEBOUT — la nuit du molosse (09/10, « pas de start sur ce
     schema »). `G.departDebout` vaut :
       - 'surpris' : debout, a l'aise, jusqu'a ce que la bete gronde derriere
         (G.avantDepart, halloween.ts) ; alors plus d'attitudes, le buste un
         peu penche, et le decompte ;
       - 'elan' : le PRE-ELAN des sprinteurs. Pendant le decompte, et jusqu'au
         premier appui, le coureur bascule les epaules et le buste d'avant en
         arriere pour prendre de la vitesse. Partir buste EN AVANT rapporte
         plus que le bonus de reaction ordinaire, buste en arriere moins
         (`r.elan`, lu par Runner.press).
     Jamais de blocs : `enBloc` reste a zero, du decompte a la course.

     LA BASCULE DU JOUEUR SUIT LE DECOMPTE, PAS LA MONTRE (09/10). Premiere
     version : une bascule libre de 0,9 s, sur l'horloge du navigateur. Le
     pistolet tombait n'importe ou dans le cycle, et une fois sur deux buste
     en arriere — sans recours : le bonus de reaction fond de 5 % tous les dix
     millisecondes, attendre la bascule suivante coutait toujours plus qu'elle
     ne rapportait (calcule : a 0,9 s, 0,6 s ou 0,5 s de periode, le meilleur
     appui possible etait le meme, 0,77 a 1,80). L'elan etait un tirage.
     Desormais le buste du joueur passe en avant `ELAN_AVANT` apres chaque bip
     — une seconde, le pas du decompte — et donc apres le coup de feu : la
     bascule donne le rythme, et partir des qu'on entend le pistolet, c'est
     partir penche. Les autres couloirs gardent un decalage, pour que la
     ligne ne bascule pas comme un seul homme. */
  const ELAN_PERIODE = 1.0, ELAN_AVANT = 0.15, ELAN_PENCHE = 0.12, ELAN_BASCULE = 0.20;
  function departDebout(r) {
    r.enBloc = 0;
    r.prets = 0;
    const avD = G.avantDepart, avant = avD && avD.reste > 0;
    const elan = G.departDebout === 'elan';
    // l'heure du pistolet : negative pendant le decompte, zero au coup de feu
    const auPistolet = () => (G.state === 'count' ? (G.countT || 0) - DECOMPTE : (G.elapsed || 0));
    const decalage = r === G.player ? 0 : (r.lane || 0) * 0.7;
    const bascule = (s) => Math.cos(((s - ELAN_AVANT) / ELAN_PERIODE) * Math.PI * 2 + decalage);
    if (G.state === 'count') {
      // avant le grondement (ou les attitudes du depart ordinaire) : a l'aise
      const libre = avant && !(avD && avD.dit && avD.cri);
      r.attitudeW = libre ? 1 - Math.min(1, r.celebrate || 0) : 0;
      r.attitudeT = G.attT || 0;
      if (elan && !avant) {
        const b = bascule(auPistolet());
        r.drivePitch = ELAN_PENCHE + ELAN_BASCULE * b;
        r.elan = 0.6 + 0.8 * (b + 1) / 2;
      } else {
        r.drivePitch = libre ? 0 : 0.12;
      }
      return;
    }
    if (G.state === 'race') {
      r.debout = 0; r.cri = 0; r.criHaut = 0; r.criBond = 0;
      r.attitudeW = 0;
      r.prets = 1;
      // le pre-elan continue jusqu'au premier appui : c'est la qu'il compte
      if (elan && r === G.player && r.reaction === null) {
        const b = bascule(auPistolet());
        r.drivePitch = ELAN_PENCHE + ELAN_BASCULE * b;
        r.elan = 0.6 + 0.8 * (b + 1) / 2;
      }
      return;
    }
    r.attitudeW = 0;
  }
  function phaseBlocs(r) {
    // Un sauteur part debout. Au triple, sa marque est même avant le zéro
    // de la piste : la distance seule plaquerait le clap dans les blocs.
    if (G.sautEnCours && r === G.player) {
      r.enBloc = 0;
      r.prets = 0;
      r.rituel = 0;
      r.attitudeW = 0;
      return;
    }
    // pendant la presentation, l'echauffement mene la posture (game/echauffement.ts)
    if (r.echauffe && G.state === 'cut') return;
    const doux = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    if (!(r.d <= SORTIE_BLOCS + 0.3)) { r.enBloc = 0; r.attitudeW = 0; return; }
    // Elimine au faux depart : la piste est figee, et chacun reste la ou le
    // decompte l'a laisse — dans ses blocs, pas debout d'un coup derriere eux.
    if (G.state === 'falseout') return;
    r.rituel = 0;
    if (G.departDebout) { departDebout(r); return; }
    if (G.state === 'count') {
      const d = G.depart;
      let marques, prets;
      // l'instant de « a vos marques », et celui de « prets »
      const t0 = STARTER && d ? 3 - d.duree : 0;
      const tP = STARTER && d ? 3 - d.tenue : DECOMPTE - 1;
      if (STARTER && d) {
        marques = doux((G.countT - t0) / 0.7);
        prets = doux((G.countT - tP) / 0.45);
        // avant « a vos marques », debout derriere les blocs
        r.enBloc = marques;
      } else {
        r.enBloc = doux(G.countT / 0.6);
        prets = doux((G.countT - tP) / 0.45);
      }
      // SON RITUEL, pour qui en a un (Mickael Meba-Zeze : voir BLOC.rituel et
      // pose). Il entre dans les blocs a la meme commande que les autres, mais
      // bassin haut ; il y balance, puis descend se poser, et il est a vos
      // marques bien avant « prets ». Sur un decompte trop court pour lui, le
      // rituel se resserre plutot que de deborder sur la commande.
      if (r.look && r.look.rituel) {
        const u = G.countT - t0, place = Math.max(0.4, Math.min(1, (tP - t0 - 0.3) / 1.7));
        r.rituel = u < 0 ? 0 : 1 - doux((u - 1.1 * place) / (0.6 * place));
        r.rituelT = u;
      }
      r.prets = prets;
      // SES ATTITUDES, debout derriere les blocs (voir pose) : elles s'eteignent
      // a mesure qu'il y entre, et laissent la place au salut de la
      // presentation (`celebrate`) et au cri de Meba-Mickael (`debout`).
      r.attitudeW = (1 - r.enBloc) * (1 - Math.min(1, r.celebrate || 0)) * (1 - Math.min(1, r.debout || 0))
        // ni pendant l'entree d'Aurel Manga : il marche, puis il pointe (MARCHE, POINTE)
        // ni pendant celle d'un boss de la Legende, menee par une posture
        // imposee (game/legende/entrees.ts) : appliquees apres elle, les
        // attitudes l'effacaient — la torche de la statue de la Liberte
        // retombait le long du corps (vu a l'image le 06/10)
        * (1 - Math.min(1, (r.marche || 0) + (r.pointe || 0) + (r.posture ? r.posture.w || 0 : 0)));
      r.attitudeT = G.attT || 0;
      // DEBOUT, DROIT (02/10, « ils sont toujours penches par rapport a la
      // ligne de depart, lorsqu'ils sont debout ») : repereDuCoureur couche le
      // corps entier de `drivePitch`, la poussee de sortie, des qu'il n'est pas
      // dans ses blocs — et le constructeur la pose d'emblee a C.DRIVE_PITCH.
      // Debout derriere les blocs, chacun penchait donc de 25 degres vers
      // l'avant, comme deja pendant le cri de Meba-Mickael. Personne ne pousse
      // avant le pistolet : la course la recalcule a chaque pas (pitchAt), et
      // dans les blocs elle ne compte pas.
      r.drivePitch = 0;
      return;
    }
    if (G.state === 'race') {
      r.debout = 0;
      r.cri = 0; r.criHaut = 0; r.criBond = 0;
      r.attitudeW = 0;
      r.enBloc = 1 - doux(r.d / SORTIE_BLOCS);
      r.prets = 1;
      return;
    }
    r.enBloc = 0;
    r.attitudeW = 0;
  }

  function drawAthletes(ctx) {
    const T = G.track, m = scaleM(), th = theme();
    for (const r of G.runners) phaseBlocs(r);
    if (G.ghost && G.ghost.runner) phaseBlocs(G.ghost.runner);
    // Le starter : son ombre ici, avec celles des coureurs ; lui dans la pile,
    // a sa profondeur (voir leStarter).
    const starter = leStarter();
    if (starter) starter.ombre(ctx);
    const vis = [];
    // A plusieurs, les adversaires en direct sont deja dans G.runners : le
    // fantome designe ne doit pas etre dessine une seconde fois par-dessus
    // lui-meme, ce qui doublerait son opacite et le ferait paraitre plus net
    // que les autres.
    const all = (G.ghost && G.runners.indexOf(G.ghost.runner) < 0)
      ? G.runners.concat([G.ghost.runner]) : G.runners;
    for (const r of all) {
      // (au peloton du 400 m en salle, sa place en travers : la corde, l'epaule ou le couloir 2 — placerPeloton)
      const p = T.posDemi(r.d, r.lane, (r.demi || 0) + enPelotonDessin(T, r, r.d)), g2 = ground(p[0], p[1]);
      if (g2[0] > -200 && g2[0] < G.VW + 200 && g2[1] > -260 && g2[1] < G.VH + 200)
        vis.push([r, g2, p]);
    }
    const prem = PREM();
    // CE QU'UN AUTRE JEU POSE A PLAT SUR LE SOL — la piste d'elan, la planche,
    // la fosse et ses empreintes. Sous les ombres, et c'est tout l'enjeu : une
    // ombre d'athlete doit tomber SUR le sable, pas dessous.
    if (G.obstacles && G.obstacles.sol) G.obstacles.sol(ctx, apiObstacles());
    // LE PASSAGE DE LA LIGNE, VU D'ICI ET NON DU MOTEUR.
    //
    // `finishRace` ne s'execute que trois secondes plus tard, quand tout le
    // monde s'est arrete : c'est le bon endroit pour un classement, pas pour
    // une reaction. L'instant ou le joueur coupe la ligne, lui, se lit sur
    // `finished` — et le rendu est deja la, a chaque image. Le drapeau repart
    // avec la course (voir buildLevel).
    if (prem && G.player && G.player.finished && !G.rafaleTiree) {
      G.rafaleTiree = true;
      // A LA MESURE DU STADE. Trente photographes a une rencontre scolaire
      // seraient aussi faux qu'aucun a une finale : la rafale suit
      // l'affluence, comme tout le reste de ce gradin.
      prem.rafale(Math.round(6 + 34 * fouleDe(G.levelIdx)));
    }
    for (const [r, g2] of vis) {
      if (r.isGhost) continue;          // un fantome ne porte pas d'ombre
      if (r.opacite != null && r.opacite < 0.5) continue;   // il s'efface
      // Au-dessus d'un tapis de saut, l'ombre tombe sur le tapis, pas sur la
      // pelouse soixante-dix centimetres plus bas : c'est le jeu du saut qui la
      // pose, sur son calque (voir hauteur-rendu.js).
      if (r.sansOmbre) continue;
      if (prem) {
        // Deux ombres — la penombre large et le contact serre — plutot qu'un
        // disque noir a bord net. Voir rendu-premium.js : c'est ce qui pose
        // reellement les athletes au sol.
        prem.ombre(ctx, g2[0], g2[1], m, r.look.h / C.MODEL_H, r.stride,
                   th.projecteurs, th);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(g2[0], g2[1], 15 * m / 30, 6 * m / 30, 0, 0, TAU);
        ctx.fill();
      }
    }
    // LA POUSSIERE, ENTRE LES OMBRES ET LES COUREURS.
    //
    // Chaque appui en arrache au sol ; elle part en arriere, monte un peu et
    // se disperse. Elle est dessinee ICI, donc sous les athletes : une
    // poussiere qui passerait devant le coureur qui la souleve viendrait de
    // nulle part.
    if (prem && (G.state === 'race' || G.state === 'count')) {
      for (const [r, , p] of vis) {
        // Une posture imposee n'est pas une foulee : un sauteur qui pedale en
        // l'air, ou assis dans le sable, ne souleve pas de poussiere de piste.
        if (r.isGhost || r.finished || (r.posture && r.posture.w > 0.5)) continue;
        // Un appui par demi-cycle de foulee : les deux jambes sont a pi l'une
        // de l'autre (voir pose()), donc le pas change quand stride/pi change
        // d'entier. C'est l'instant ou un pied touche.
        const phase = Math.floor(r.stride / Math.PI);
        if (r._pasVu === undefined) { r._pasVu = phase; continue; }
        if (phase === r._pasVu) continue;
        r._pasVu = phase;
        // La direction de la foulee, prise sur la piste elle-meme plutot que
        // sur un angle : trente centimetres plus loin dans le meme couloir, et
        // la difference EST la direction — juste en ligne droite comme en
        // virage, sans avoir a rejouer la geometrie du tour.
        const q = T.pos(r.d + 0.3, r.lane);
        let dx = q[0] - p[0], dy = q[1] - p[1];
        // Un coureur qui ne suit pas le couloir — l'elan en J du saut en
        // hauteur — pousse la poussiere dans SA direction, pas celle de la piste.
        if (r.cap) {
          const c = Math.cos(r.cap), s2 = Math.sin(r.cap);
          const t = dx * c - dy * s2; dy = dx * s2 + dy * c; dx = t;
        }
        const dl = Math.hypot(dx, dy) || 1;
        prem.appui(th, p[0], p[1], dx / dl, dy / dl, r.v);
      }
      prem.avancerPoussiere();
      prem.dessinerPoussiere(ctx, PEINTRE);
    }
    // Les cerceaux passent apres toutes les ombres et avant tous les coureurs :
    // sinon l'ombre du voisin recouvrirait le cerceau de celui de devant.
    for (const [r, g2] of vis) {
      if (r.opacite != null && r.opacite < 0.5) continue;
      drawRepere(ctx, r, g2[0], g2[1], m);
    }
    // LES ECHOS DE POUSSEE.
    //
    // Trois copies du joueur, derriere lui, le temps d'un tiers de seconde,
    // quand il vient de reussir sa reaction ou sa transition. Rien n'est
    // ajoute dans l'air et rien n'est floute dans le decor : c'est LUI qui
    // porte l'effet, puisque c'est lui qui vient de faire le geste. Un stade
    // ne va pas plus vite parce qu'un coureur part bien.
    //
    // Le procede est celui de la trainee du fantome, juste au-dessus : on
    // recule le coureur sur sa propre foulee et on le redessine. Il n'y a
    // donc rien de nouveau a maintenir, et les echos sont aussi nets que le
    // coureur — ce sont les memes facettes.
    // OUVERT AUX DEUX CANAUX LE 19 SEPTEMBRE 2026. La garde qui tenait ici —
    // `import.meta.env.VITE_CANAL === 'test'` — retirait le dessin du build
    // public ; ce qui decide desormais est l'autre bout, et lui seul : le
    // declenchement, POUSSEE_OUVERTE dans game/canal.ts. Sans impulsion armee
    // la, `partPoussee()` rend zero et rien ne se dessine — une image de
    // course ordinaire ne paie donc que ce test.
    const pouss = PREM() && PREM().partPoussee ? PREM().partPoussee() : 0;
    // Les echos se peignent dans la pile des coureurs, juste avant le joueur
    // (voir plus bas) : sous lui, mais par-dessus les coureurs plus loin que
    // lui. Peints ici, avant tout le monde, le voisin du couloir exterieur leur
    // passait dessus alors qu'ils sont derriere le joueur, donc plus pres.
    let echosDuJoueur = null;
    if (pouss > 0.02 && G.player) {
      const age = PREM().agePoussee ? PREM().agePoussee() : -1;
      // LES ECHOS SE DEMANDENT A PART, et pour deux raisons qui se lisent au
      // meme endroit. Ils redessinent le coureur trois fois : la couche de
      // finition les reserve aux appareils qui les tiennent, comme la
      // poussiere des appuis, et c'est elle qui sait ce qu'ils coutent — on
      // lit ce qu'on peut se payer, on ne teste pas son niveau d'ici. Et ils
      // n'appartiennent qu'a UN des deux gestes : la transition parfaite les
      // porte, le depart canon non, ce que l'impulsion sait depuis son
      // armement. A zero, l'onde et l'aura restent, et c'est voulu — le halo
      // est ce que les deux gestes ont en commun.
      const echos = PREM().partEchos ? PREM().partEchos() : 0;
      // ET COMBIEN DE COPIES, ce qui est l'autre question et la seule que le
      // niveau de detail tranche encore : trois, deux ou une selon ce que la
      // machine tient. On la pose plutot que d'y repondre — le prix d'un
      // dessin est la decision de la couche de finition, pas d'ici.
      const copies = PREM().echosCopies ? PREM().echosCopies() : 3;
      for (const [r, g2, p] of vis) {
        if (r !== G.player || r.isGhost) continue;
        drawOndePoussee(ctx, g2, m, pouss, age);
        if (echos > 0.02) echosDuJoueur = { profondeur: depthOf(p[0], p[1]) + 1e-6,
                                            dessiner: () => drawPousseeTrail(ctx, r, m, echos, copies) };
      }
    }
    const coureur = ([r, g2, p]) => {
      // le fantome est translucide : on voit qu'il n'est pas vraiment la,
      // tout en suivant precisement l'ecart avec lui
      // La trainee raconte une trace enregistree. En direct il n'y a rien a
      // rejouer : l'adversaire est la, maintenant, et on le dessine plein.
      // LE FAUTIF S'EFFACE : un carton rouge ne laisse pas de corps sur la
      // piste. Voir stepRappel — c'est le seul endroit ou l'opacite bouge.
      const op = r.opacite == null ? 1 : r.opacite;
      if (op <= 0.01) return;
      if (r.isGhost) {
        const live = r.isLive || (G.ghost && G.ghost.live && G.ghost.runner === r);
        if (!live) drawGhostTrail(ctx, r, m);
        ctx.globalAlpha = (live ? 0.92 : 0.42) * op;
      } else if (op < 1) ctx.globalAlpha = op;
      // Au rappel, on revient vers les blocs : tourne vers eux, pas a
      // reculons.
      // `cap` et `roulis` sont ceux d'un athlete qui ne suit pas le couloir :
      // le sauteur en hauteur prend sa courbe, puis tourne le dos a la barre.
      // Sans eux, ils valent zero et rien ne change.
      const cap = T.heading(r.d, r.lane) + (r.retour ? Math.PI : 0) + (r.cap || 0);
      drawRunner(ctx, r, g2[0], g2[1], depthOf(p[0], p[1]),
                 m * (r.look.h / C.MODEL_H),
                 cap + capDuClap(r, cap),
                 T.lean(r.d, r.lane, r.v) + (r.roulis || 0));
      ctx.globalAlpha = 1;
    };
    // LES COUREURS, LE PLUS LOIN D'ABORD — ET LES OBSTACLES PARMI EUX.
    //
    // Toujours dans l'ordre de profondeur, obstacle ou pas (03/10, « les
    // personnages se superposent »). Peints dans l'ordre de G.runners — le
    // joueur, puis les couloirs un a huit —, le couloir exterieur passait
    // par-dessus le couloir interieur des qu'ils ne se tenaient plus cote a
    // cote : Aurel Manga, arrete a deux metres derriere son bloc
    // (entrerEnBoss), avait les pieds du couloir 6 sur les epaules. A
    // profondeur egale, deux coureurs sont l'un a cote de l'autre a l'ecran :
    // leur ordre ne se voit pas.
    //
    // Une haie se franchit : le coureur passe devant elle tant qu'il ne l'a
    // pas atteinte, derriere des qu'il l'a depassee. Rien de fixe ne peut
    // donc la dessiner ni avant ni apres les athletes ; elle prend sa place
    // dans la meme pile. Le starter aussi (voir leStarter), et les echos de
    // poussee, a la place du joueur et juste avant lui.
    const pieces = G.obstacles ? G.obstacles.pieces(apiObstacles()) : null;
    const pile = [];
    for (const it of vis) pile.push([depthOf(it[2][0], it[2][1]), () => coureur(it)]);
    if (pieces) for (const pc of pieces) pile.push([pc.profondeur, () => G.obstacles.dessiner(ctx, apiObstacles(), pc)]);
    if (starter) pile.push([starter.profondeur, () => starter.dessiner(ctx)]);
    if (echosDuJoueur) pile.push([echosDuJoueur.profondeur, echosDuJoueur.dessiner]);
    pile.sort((a, b) => b[0] - a[0]);
    for (const [, dessiner] of pile) dessiner();
    // LES DECORS DEBOUT, APRES LES COUREURS ET AVANT LEURS NOMS.
    //
    // Tout ce qui se tient dans la pelouse interieure est plus pres de la
    // camera que le couloir 1 : une cage de lancer ou un chandelier de perche
    // doit donc passer DEVANT le coureur qui court derriere, jamais
    // l'inverse. Les noms, eux, restent au-dessus de tout — un nom cache par
    // un mat ne se lit plus.
    if (DEC()) DEC().debout(ctx, apiDecor(), th, G.levelIdx);
    // Le premier plan debout d'un evenement (torii, cerisiers, pirogues :
    // game/legende/decors.ts), pour la meme raison.
    if (G.premierPlanEvenement && G.premierPlanEvenement.devant && th && G.track) {
      try { G.premierPlanEvenement.devant(ctx, apiCdm(), th, samples(), G.track.curved ? G.track.edge(0) : 0); }
      catch (e) { /* la pelouse sans son decor */ }
    }
    // LES ARBRES DU DEDANS, DEVANT LES COUREURS, QUAND LA CAMERA DESCEND.
    //
    // Sous la vue du jeu, un cypres du dedans ne mord que les pieds du
    // couloir 1, et la limite etait assumee (drawArbresDedans). Une nuit du
    // molosse filme a six degres avec un zoom de 2,5 : le meme arbre monte
    // alors jusqu'au haut de l'ecran, et le coureur se peignait PAR-DESSUS un
    // tronc plante entre lui et la camera (07/10, « le personnage ne passe pas
    // derriere le decor mais devant »). Ces arbres sont plus pres que tout le
    // couloir 1 : les peindre apres les athletes est juste, sans aucun tri.
    if (G.arbresDevant && th && th.arbres && G.track) {
      drawArbresDedans(ctx, th, samples(), G.track.curved ? G.track.edge(0) : 0);
    }
    // Le haut du portique du Champ-de-Mars, par-dessus les coureurs qui sont
    // passes dessous (voir portiqueDevant).
    if (th && th.champDeMars && CDM()) CDM().portiqueDevant(ctx, apiCdm(), th);
    // Les noms tout en haut de la pile : une pastille a demi cachee par le
    // coureur de devant ne se lit pas, et c'est la seule chose qui distingue
    // deux adversaires de couleurs voisines.
    for (const [r, g2] of vis) drawNomRepere(ctx, r, g2[0], g2[1], m);
    // La bulle de presentation, au-dessus de tout — pastilles comprises.
    drawBulle(ctx, vis, m);
  }

  /**
   * IL SE RETOURNE POUR APPLAUDIR (look.clap). La course finie, Meba-Mickael
   * Zeze frappe dans ses mains devant son visage ; vu de dos et d'en haut, par
   * la camera du jeu, des mains a hauteur des yeux passaient au-dessus du
   * crane. Il se tourne donc vers l'objectif — de trois quarts, un peu vers
   * la tribune — a mesure qu'il s'arrete : rien tant qu'il court a plus de
   * 3,5 m/s, face a nous sous 1 m/s. Le cap vise est pris dans le repere de
   * l'ecran (la camera regarde vers +x +y), d'ou le virage du stade retire.
   */
  const CAP_SALUT = -2.62;   // -150 degres : face a la camera (-135), un rien vers la tribune
  function capDuClap(r, cap) {
    if (!r.look || !r.look.clap || !r.finished) return 0;
    const w = Math.max(0, Math.min(1, (3.5 - (r.v || 0)) / 2.5));
    if (w <= 0) return 0;
    const vise = CAP_SALUT - (G.track && G.track.curved ? WROT : 0);
    let d = (vise - cap) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d * w * w * (3 - 2 * w);
  }

  /**
   * Trois echos derriere le fantome, pris sur sa propre trace. Ils espacent
   * l'image quand il va vite et la resserrent quand il ralentit : l'ecart
   * devient lisible sans quitter la piste des yeux, ce que ne donne aucun
   * chiffre affiche en haut de l'ecran.
   */
  /**
   * CE QUI PART DU COUREUR, ET RIEN D'AUTRE.
   *
   * Une onde au sol qui s'ouvre depuis ses appuis, et une aura courte posee
   * sur lui. Les deux naissent a SA position, pas au centre de l'ecran :
   * l'effet appartient a celui qui vient de reussir son geste, et le stade
   * autour n'a aucune raison de changer d'aspect.
   *
   * L'onde est couchee dans le plan du sol — meme aplatissement que les
   * ombres — sans quoi elle flotterait comme un cerceau debout. Elle s'ouvre
   * avec l'AGE de l'impulsion et s'efface avec sa FORCE : les deux ne suivent
   * pas la meme courbe, et il faut les deux.
   */
  function drawOndePoussee(ctx, g2, m, force, age) {
    if (age < 0) return;
    // m est le nombre de PIXELS PAR METRE : ces rayons sont donc des metres,
    // comme l'ellipse d'ombre juste au-dessus. Premier essai a 0,34 m de
    // rayon d'aura : sept pixels a l'ecran, on ne voyait rien du tout.
    const r = m * (0.5 + 3.6 * age);
    ctx.save();
    ctx.globalAlpha = force * 0.55 * (1 - age);
    ctx.strokeStyle = 'rgb(248,205,74)';
    ctx.lineWidth = Math.max(1.5, m * 0.13 * force);
    ctx.beginPath();
    ctx.ellipse(g2[0], g2[1], r, r * 0.38, 0, 0, TAU);
    ctx.stroke();
    // l'aura, serree sur lui, qui donne le depart de l'onde
    const ra = m * (1.15 + 0.75 * force), hy = g2[1] - m * 0.95;
    const gr = ctx.createRadialGradient(g2[0], hy, 0, g2[0], hy, ra);
    gr.addColorStop(0, 'rgba(248,205,74,' + (0.34 * force).toFixed(3) + ')');
    gr.addColorStop(0.5, 'rgba(250,190,64,' + (0.16 * force).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(248,205,74,0)');
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(g2[0], hy, ra, ra * 0.92, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Les echos de poussee : le joueur, recule sur sa propre foulee.
   *
   * `copies` vaut trois, deux ou une — ce que la machine tient. On compte a
   * rebours depuis la plus lointaine, si bien que la copie perdue en premier
   * est la plus pale et la plus loin derriere : celle qui manquera le moins.
   * La plus proche du coureur, qui porte l'essentiel de la lecture, est la
   * derniere a partir.
   */
  function drawPousseeTrail(ctx, r, m, force, copies) {
    const T = G.track;
    const dNow = r.d, strideNow = r.stride;
    for (let k = copies == null ? 3 : copies; k >= 1; k--) {
      const recul = Math.max(0.35, r.v * 0.055) * k;
      const d = dNow - recul;
      if (d <= 0) continue;
      const q = T.posDemi(d, r.lane, (r.demi || 0) + enPelotonDessin(T, r, d)), g2 = ground(q[0], q[1]);
      ctx.globalAlpha = force * 0.30 * (4 - k) / 3;
      r.d = d; r.stride = strideNow - recul * (Math.PI / r.strideLength());
      drawRunner(ctx, r, g2[0], g2[1], depthOf(q[0], q[1]),
                 m * (r.look.h / C.MODEL_H),
                 T.heading(d, r.lane), T.lean(d, r.lane, r.v));
    }
    r.d = dNow; r.stride = strideNow;
    ctx.globalAlpha = 1;
  }

  function drawGhostTrail(ctx, r, m) {
    const T = G.track;
    const dNow = r.d;
    const strideNow = r.stride;
    for (let k = 3; k >= 1; k--) {
      const d = ghostDistAt(G.elapsed - k * 0.13);
      if (d <= 0 || dNow - d < 0.05) continue;
      const p = T.posDemi(d, r.lane, r.demi || 0), g2 = ground(p[0], p[1]);
      if (g2[0] < -200 || g2[0] > G.VW + 200) continue;
      ctx.globalAlpha = 0.10 * (4 - k) / 3;
      r.d = d; r.stride = strideNow - (dNow - d) * (Math.PI / r.strideLength());
      drawRunner(ctx, r, g2[0], g2[1], depthOf(p[0], p[1]),
                 m * (r.look.h / C.MODEL_H),
                 T.heading(d, r.lane), T.lean(d, r.lane, r.v));
    }
    r.d = dNow; r.stride = strideNow;
    ctx.globalAlpha = 1;
  }

  // athlete isole, pour les cinematiques et l'accueil : meme style que
  // pendant la course, sans rotation de virage (personnage pose seul).
  function drawIcon(ctx, man, cx2, cy2, pxFor2m, mirror) {
    const k = pxFor2m * (man.look.h / C.MODEL_H) / 2;
    const caps = personCapsules(man, 0, 0, mirror, false, niveauDetail(k));
    if (man.look && man.look.maillage && maillage3D(ctx, man, cx2, cy2, k, 0, 0, mirror, false)) return;
    drawFacetFigure(ctx, caps, cx2, cy2, k, false, man.look && man.look.facettes);
  }

  globalThis.SprinterApp = { G, THEMES, fouleDe, eclaire, Audio_, load, save, levelScores,
    falseStartOut,
    recordTime, recordRun, buildLevel, queueCuts, nextCut, startRun,
    startLevel, continuerCarriere, finishRace, ground, solid, depthOf, followCam, drawWorld, ui,
    majFerveur,
    theme, themeBrut, PEINTRE,
    startOneShot, recommencer, reprendreOneShot, startShotRace, nextShotRace, stepGhost, ghostDistAt,
    finirLesSaluts,
    // le peloton du 400 m en salle : la place de chacun, les coups de coude, le couloir 2 (engine.ts)
    placerPeloton, coupDeCoude, changerCouloir, annoncerGeste,
    armLive, liveDist, armLives, majLives, liveDistDe, liveFiniDe, photoPourHud,
    startLive, liveEtape, liveDepart, avancerDecompte,
    rappelChamp, stepRappel, finRappelChamp, suivreCoureurChamp,
    armRelayeurs, porteurDuTemoin, armerEquipesAdverses, temoinAdverse,
    // Le rejeu d'une course de championnat repeint les huit couloirs avec les
    // noms et les chronos d'une course qui a deja eu lieu : il lui faut la
    // meme couleur de repere que celle que la piste pose d'elle-meme, sans
    // quoi le coureur du couloir 4 changerait de couleur selon qu'on le
    // regarde courir ou qu'on le revoit.
    couleurCouloir,
    startRelais, recevoirTemoin, presenterCoureur, stepPresentation,
    poserLeDepart, dessinerLeDepart, tirerLeDepart, starterParle,
    annoncerLeDepart, coupDePistolet,
    REC_STEP, goHome,
    CUT_DUREE, CUT_CROISEMENT,
    raceHistory,
    drawAthletes, drawIcon, drawBulle3D: (ctx, ecran) => drawBulle(ctx, null, 1, ecran), scaleM, originX, originY, rgb, clamp, lerp, mix,
    // Ce qu'il faut pour dessiner un obstacle hors d'une course : l'accueil
    // de Hurdlers montre ses haies, et le passage les y installe.
    apiObstacles,
    // Le rendu des personnages, sorti tel quel : c'est par la que
    // tools/apercu-coureur.html verifie les corps hors course — de face, de
    // profil, et surtout EN VIRAGE, ou la course elle-meme ne se laisse pas
    // arreter sur l'image qu'on veut regarder.
    personCapsules, drawFacetFigure, niveauDetail, repereDuCoureur,
    // la posture des blocs, que la course en 3D (game/course-3d.ts) pose elle-meme
    phaseBlocs,
    // les tenues des starters, pour tools/apercu-starter.html
    LOOK_PROF, LOOK_STARTER,
    CUT_INTRO, CUT_DEFEAT, CUT_CHAMPION, CUT_TAUNT, CUT_ENDING,
    GOLD, CREAM, MUTED, CYAN, GREEN,
    N, t,
    RED, MAGENTA };
})();

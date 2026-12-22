/* -----------------------------------------------------------------------
   SPRINTER — LA COUCHE DE FINITION.

   Ce qui separe une image lisible d'une image qu'on a envie de regarder ne
   tient jamais a la geometrie. Le stade etait deja juste : la piste est a la
   bonne echelle, les gradins montent, les athletes ont du volume. Ce qui
   manquait, ce sont les choses qu'aucun trace ne donne — la profondeur de
   l'air, le grain d'une surface, la douceur d'une ombre, la poussiere qu'un
   pied souleve, et le fait qu'une image est REGARDEE depuis un point, donc
   plus sombre sur ses bords.

   Tout tient ici, dans un seul module, et RIEN n'y est indispensable : le jeu
   tourne sans, exactement comme avant. C'est voulu. Chaque effet a un cout, et
   le telephone d'entree de gamme qui rame doit pouvoir les perdre un par un,
   du plus cher au moins cher, sans qu'une seule ligne du rendu principal ait
   a le savoir (voir `mesurer`).

   AUCUN DE CES EFFETS N'EST EN TROIS DIMENSIONS. Le jeu reste ce qu'il est :
   une projection isometrique dessinee au canvas 2D. Mais la projection a une
   propriete dont on ne se servait pas — l'ecran = (Y-X)·cos, -(X+Y)·sin - Z —
   la PROFONDEUR y descend tout droit vers le bas de l'image. Ce qui est haut
   est loin. Une simple degradation verticale devient donc une vraie brume de
   distance, et c'est gratuit.
   ----------------------------------------------------------------------- */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // -------------------------------------------------------------------
  // LE NIVEAU DE DETAIL, ET POURQUOI IL SE REGLE TOUT SEUL.
  //
  // Un reglage graphique dans un menu suppose que le joueur sache ce qu'est
  // un « grain de surface » et ce qu'il coute sur SON telephone. Personne ne
  // le sait, et personne ne devrait avoir a le savoir : c'est au jeu de
  // mesurer ce qu'il tient et de s'y tenir.
  //
  // Quatre paliers, du plus complet au plus sobre. On ne descend qu'apres une
  // seconde entiere passee sous le seuil — une image longue arrive a tout le
  // monde (un ramasse-miettes, un onglet qui revient au premier plan) et ne
  // doit rien declencher. On remonte deux fois plus lentement qu'on ne
  // descend, sinon la qualite oscillerait juste au-dessus du seuil, et une
  // image qui change de finition toutes les deux secondes est bien pire
  // qu'une image constamment sobre.
  //
  // L'ULTRA, AU-DESSUS DU PLEIN. Ce n'est pas un effet de plus, c'est la
  // DEFINITION : l'image a la resolution native de l'ecran (trois pixels par
  // point au lieu de deux, voir `dpr`), des corps coupes deux fois plus fin
  // (le quatrieme niveau de coureur-hd.js, mesure dans Blender) et des volumes
  // dont chaque facette tombe sous deux pixels et demi — jusqu'a soixante-
  // quatre au lieu de seize (facetCount, sprinter-app.js).
  //
  // ON PART D'EN HAUT, COMME AVANT. La mesure ne sait voir qu'un appareil qui
  // RAME : elle lit le temps entre deux images, et sur un ecran a soixante
  // images par seconde il vaut 16,7 ms que le rendu en prenne trois ou quinze.
  // Elle ne pourrait donc jamais decider de monter a l'ultra ; elle sait en
  // descendre. Le telephone qui ne le tient pas le quitte en une
  // demi-seconde (voir plus bas), et le reste de la partie se joue au plein,
  // comme aujourd'hui.
  //
  // ET UN ULTRA QU'ON A DU QUITTER NE REVIENT PAS. Il coute beaucoup plus que
  // le palier du dessous — c'est tout son objet —, si bien qu'un ecran rapide
  // qui y remonterait retomberait aussitot : la resolution changerait toutes
  // les cinq secondes, ce qui est exactement l'oscillation que ce reglage
  // existe pour empecher.
  //
  // L'ULTRA EXIGE LA CADENCE PLEINE, ET LA PERD VITE. Les autres paliers
  // tolerent une image lente et ne descendent qu'apres une seconde au-dela de
  // 26 ms ; l'ultra, lui, se quitte des qu'on passe 20 ms en moyenne pendant
  // une demi-seconde. C'est une question de centiemes : un telephone qui
  // arrive a l'ultra sur l'accueil, plus leger qu'une course, et qui ne le
  // tient pas a huit coureurs, doit le lacher PENDANT le compte a rebours —
  // trois secondes — et non une seconde apres le coup de pistolet, en plein
  // depart.
  //
  // SUR UN ECRAN A TROIS PIXELS PAR POINT, L'ULTRA ARRIVE APRES LE CHARGEMENT.
  // C'est la que l'ultra change d'images : un public de cent soixante-quinze
  // megaoctets une fois decode au lieu de quatre-vingt-cinq, des decors deux
  // fois plus denses. Parti d'en haut, un telephone chargeait d'abord tout
  // cela, puis, s'il ne tenait pas, le jetait pendant le compte a rebours pour
  // recharger le palier du dessous — et recomposait son public spectateur par
  // spectateur, en pleine course. Il part donc du plein, celui que l'ecran
  // d'ouverture charge (chargement.ts) ; les images de l'ultra se telechargent
  // ensuite, et `apporterUltra` le pose a l'accueil, jamais en course. La
  // regle d'en haut reste : s'il ne le tient pas, il le quitte.
  // Ailleurs (deux pixels par point et moins), l'ultra n'a pas d'images a
  // lui : on part d'en haut, comme avant.
  // -------------------------------------------------------------------
  const ULTRA = 3, PLEIN = 2, MOYEN = 1, SOBRE = 0;
  const SEUIL_ULTRA_MS = 20, DUREE_ULTRA_S = 0.5;
  const DENSE = typeof window !== 'undefined' && (window.devicePixelRatio || 1) > 2;
  // L'APPAREIL SE SOUVIENT D'UN ULTRA PERDU. Un telephone ne devient pas plus
  // rapide d'une partie a l'autre : celui qui l'a quitte une fois le
  // retentait a chaque ouverture, pour trois secondes d'images saccadees a
  // l'accueil et vingt et un megaoctets d'images telechargees pour rien
  // (mesure sur un Galaxy Z Flip6 le 2/10/2026 : 17 images par seconde a
  // l'accueil en ultra, 60 au plein). La cle porte une version : un rendu
  // allege demain la changera, et chacun retentera sa chance.
  const CLE_ULTRA = 'sprinter-ultra-perdu-v1';
  const lireUltraPerdu = () => { try { return localStorage.getItem(CLE_ULTRA) === '1'; } catch { return false; } };
  const noterUltraPerdu = () => { try { localStorage.setItem(CLE_ULTRA, '1'); } catch { /* sans stockage, on retentera */ } };
  let ultraPerdu = DENSE && lireUltraPerdu();
  let niveau = DENSE || ultraPerdu ? PLEIN : ULTRA;
  // Tant que les images de l'ultra ne sont pas arrivees, on n'y monte pas ;
  // quand elles le sont, on attend l'accueil pour y monter.
  let ultraAttendu = DENSE && !ultraPerdu, ultraPret = false;
  const aLAccueil = () => {
    const G = globalThis.SprinterApp && globalThis.SprinterApp.G;
    return !!G && G.state === 'title';
  };
  let budget = 0, lent = 0, rapide = 0;
  // Le pas de temps de l'image en cours. Le rendu du monde ne le recoit pas —
  // il dessine, il ne simule pas — mais la poussiere et les flashs, eux, en
  // ont besoin. La boucle d'image le depose ici en appelant `mesurer`, et les
  // effets le relisent : une seule source, jamais deux horloges.
  let _dt = 1 / 60;
  // Un reglage pose a la main (depuis la console, ou par un futur menu)
  // desarme la mesure : entre le jugement du joueur et celui d'une moyenne
  // glissante, c'est le joueur qui gagne.
  let verrou = false;
  // En mode Performance, garder la baisse automatique vers SOBRE sous charge.
  // Restaurer le palier precedent en quittant la 2D, sans marquer l'ultra perdu.
  let niveauAvant2D = null;
  function modePerformance(actif) {
    if (actif === (niveauAvant2D !== null)) return;
    if (actif) {
      niveauAvant2D = niveau;
      niveau = Math.min(niveau, MOYEN);
    } else {
      niveau = niveauAvant2D;
      niveauAvant2D = null;
    }
    lent = rapide = budget = 0;
  }

  // LE CHOIX DU JOUEUR (22/12/2026, game/qualite.ts) borne la mesure sans l'eteindre : economie plafonne a MOYEN,
  // haute ne descend pas sous PLEIN. Le mode Performance (2D) garde son propre plafond.
  let plancherJoueur = SOBRE, plafondJoueur = ULTRA;
  function choixDuJoueur(q) {
    plafondJoueur = q === 'economie' ? MOYEN : ULTRA;
    plancherJoueur = q === 'haute' ? PLEIN : SOBRE;
    const borner = (n) => q === 'economie' ? Math.min(n, MOYEN) : Math.max(n, PLEIN);
    if (niveauAvant2D !== null) niveauAvant2D = borner(niveauAvant2D);
    else niveau = borner(niveau);
    lent = rapide = budget = 0;
  }

  /** Les images de l'ultra sont la : on y montera au prochain passage a l'accueil. */
  function apporterUltra() {
    if (!ultraAttendu) return;
    ultraAttendu = false;
    ultraPret = true;
  }

  // LE DEPART NE SE JUGE PAS. Le decompte compose le public (douze
  // millisecondes par image, voulues : rien ne court, voir tribune.js), et la
  // premiere seconde de course ouvre les decors qui entrent dans le cadre et
  // en teint les images pour l'heure du jour. Ce travail-la ne revient pas.
  // Mesure sur un Galaxy Z Flip6 le 2/10/2026 : au plein, des images de 42 a
  // 58 ms pendant le decompte et le depart, 16,7 ms ensuite ; la regle les
  // prenait pour de la lenteur, descendait de deux paliers avant la fin de la
  // premiere seconde de course, et sur un ecran a soixante images ne
  // remontait jamais. On ne juge donc ni le decompte ni les DEPART_S
  // premieres secondes de course : ce qui se mesure ensuite est la course.
  const DEPART_S = 2;
  const GRACE_ULTRA_MS = 3000;
  let graceJusqua = 0;
  const auDepart = () => {
    const G = globalThis.SprinterApp && globalThis.SprinterApp.G;
    return !!G && (G.state === 'count' || (G.state === 'race' && G.elapsed < DEPART_S));
  };

  // LES IMAGES QUI COMPOSENT LE PUBLIC D'AVANCE NE SE JUGENT PAS NON PLUS.
  // A l'ouverture et a l'accueil, le jeu compose le public de la prochaine
  // course quelques millisecondes par image (avancerLePublic, chargement.ts) :
  // c'est un travail qui finit, pas la mesure de ce que l'appareil tient. Le
  // juger aurait fait perdre l'ultra, pour de bon, a un telephone qui le tient
  // en course. `composeDAvance` : l'heure jusqu'a laquelle on ne juge pas.
  let composeDAvance = 0;

  function mesurer(dt) {
    _dt = dt;
    if (verrou) return;
    if (auDepart() || performance.now() < composeDAvance) { lent = 0; rapide = 0; return; }
    // Moyenne glissante du temps d'image, en millisecondes.
    budget += ((dt * 1000) - budget) * 0.08;
    if (niveauAvant2D === null && ultraPret && aLAccueil()) {
      ultraPret = false;
      if (!ultraPerdu && niveau === PLEIN) {
        niveau = ULTRA; lent = 0; rapide = 0;
        // La montee elle-meme coute : la toile change de definition et le
        // public de l'ultra se decode. Jugee sur ces images-la, elle etait
        // perdue en une demi-seconde, et pour de bon.
        graceJusqua = performance.now() + GRACE_ULTRA_MS;
      }
    }
    if (performance.now() < graceJusqua) { lent = 0; rapide = 0; return; }
    const plafond = Math.min(plafondJoueur, niveauAvant2D !== null ? MOYEN : (ultraPerdu || ultraAttendu ? PLEIN : ULTRA));
    const ultra = niveau === ULTRA;
    if (budget > (ultra ? SEUIL_ULTRA_MS : 26) && niveau > (niveauAvant2D !== null ? SOBRE : plancherJoueur)) {
      lent += dt; rapide = 0;
      if (lent > (ultra ? DUREE_ULTRA_S : 1.0)) {
        if (ultra) { ultraPerdu = true; if (DENSE) noterUltraPerdu(); }
        niveau--; lent = 0;
      }
    } else if (budget < 15 && niveau < plafond) {
      rapide += dt; lent = 0;
      if (rapide > 4.0) { niveau++; rapide = 0; }
    } else { lent = 0; rapide = 0; }
  }

  /**
   * LA DEFINITION DE L'IMAGE : combien de pixels reels par point d'ecran.
   *
   * Le jeu plafonnait a deux partout, et c'etait raisonnable — un telephone a
   * trois pixels par point en affiche deux fois et quart plus qu'a deux. A
   * l'ultra on prend la densite native de l'ecran, jusqu'a trois ; ailleurs
   * on garde deux. La toile du jeu et la scene des sauts la lisent ici plutot
   * que de recopier la regle : c'est une decision, et elle ne doit se prendre
   * qu'une fois. Les confettis et les feux d'artifice gardent deux, eux : des
   * rectangles de six pixels n'y gagneraient rien.
   */
  function dpr() {
    const d = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    return Math.min(d, [1, 1.5, 2, 3][niveau]);
  }

  // -------------------------------------------------------------------
  // LA BRUME DE DISTANCE.
  //
  // Trente metres de piste, deux mille personnes dans les gradins et la ligne
  // d'horizon etaient peints avec la meme franchise que la chaussure du
  // coureur au premier plan. C'est ce qui donnait a l'image son aspect de
  // decoupage : tout y etait a la meme distance parce que tout y avait le
  // meme contraste.
  //
  // L'air n'est pas transparent. Sur cent metres ca ne se voit pas, mais sur
  // la profondeur d'un stade entier — les tribunes d'en face, la colline
  // derriere — la couleur du ciel s'interpose et mange le contraste. C'est le
  // seul indice de profondeur qu'un dessin plat puisse donner sans perspective,
  // et le cinema ne s'en prive jamais.
  //
  // Ici la profondeur descend vers le bas de l'image (voir l'en-tete) : une
  // degradation verticale suffit, et elle coute un seul remplissage.
  // -------------------------------------------------------------------
  let _brumeCle = '', _brumeDeg = null;

  function brume(ctx, th, G) {
    // Un theme peut la refuser : `brumeForce: 0` (la piste arc-en-ciel).
    if (niveau < MOYEN || th.brumeForce === 0) return;
    const c = th.brumeCol || th.lointain || th.skyBot;
    if (!c) return;
    // La brume s'arrete au coureur : devant lui, l'air est transparent.
    const bas = G.VH * 0.50;
    const cle = c.join() + '|' + (bas | 0) + '|' + (th.brumeForce || 1);
    if (cle !== _brumeCle) {
      const g = ctx.createLinearGradient(0, 0, 0, bas);
      const f = th.brumeForce == null ? 1 : th.brumeForce;
      const col = (a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
      // Trois arrets plutot que deux : une brume lineaire se voit comme un
      // voile pose sur l'image, une brume qui s'eteint en courbe se lit comme
      // de l'air.
      // Deux fois plus legere qu'avant : a 17 %, elle delavait le haut de
      // l'image et retirait aux gradins et au decor l'eclat de leurs couleurs.
      g.addColorStop(0, col((0.08 * f).toFixed(3)));
      g.addColorStop(0.45, col((0.025 * f).toFixed(3)));
      g.addColorStop(1, col(0));
      _brumeDeg = g; _brumeCle = cle;
    }
    ctx.fillStyle = _brumeDeg;
    ctx.fillRect(0, 0, G.VW, bas);
  }

  // -------------------------------------------------------------------
  // LES BANDES DE TONTE.
  //
  // La pelouse interieure est la plus grande surface de l'image — souvent un
  // bon tiers — et c'etait un aplat parfaitement uni. Aucune pelouse au monde
  // n'est unie : on la tond en passes, et chaque passe couche les brins dans
  // un sens. Une passe sur deux renvoie donc la lumiere vers vous et parait
  // claire, l'autre parait sombre. C'est ce qui fait qu'on reconnait un stade
  // sur une photographie prise de trop loin pour y lire quoi que ce soit.
  //
  // Cinq pour cent d'ecart, pas davantage : au-dela, ce ne sont plus des
  // passes de tondeuse mais des rayures peintes.
  //
  // Le trace reprend exactement la machinerie des bandes de la piste (le
  // peintre passe en argument), donc les passes suivent les virages et
  // defilent avec le monde, sans un calcul de plus.
  // -------------------------------------------------------------------
  const PASSE = 6;      // la largeur d'une passe de tondeuse, en metres

  function tonte(ctx, th, P, rIn, rOut, horizon) {
    // LA PELOUSE EST UNIE PAR DEFAUT, ET IL FAUT LA DEMANDER POUR L'AVOIR
    // RAYEE. Le drapeau existait deja, mais dans l'autre sens : tous les
    // stades etaient tondus, et un theme pouvait s'en dispenser. A l'ecran ou
    // se joue la course — la camera colle au coureur — ces passes ne se
    // lisaient pas comme une tonte mais comme deux verts qui alternent, la
    // meme rayure que la piste avait en travers. Un stade qui veut ses passes
    // pose maintenant `tonte: true` dans son theme.
    if (niveau < MOYEN || th.pinceau || !th.tonte) return;
    if (th.tonte === 'long') { tonteEnLong(ctx, th, P, rIn, rOut, horizon); return; }
    // Des tranches DEUX FOIS plus fines que celles du decor. Le pas de rendu
    // ordinaire fait douze metres : a l'echelle ou la camera tient le
    // coureur, une passe de douze metres barre le tiers de l'ecran, et ce
    // n'est plus une tonte, c'est un damier. Six metres, c'est la largeur
    // reelle d'un passage de tondeuse autoportee.
    const sm = P.samples(PASSE), courbe = P.G.track.curved;
    // Quatre pour cent d'ecart. La tonte ne doit pas SE VOIR : elle doit
    // empecher la pelouse d'etre un aplat, ce qui n'est pas la meme chose.
    // Au-dela, on peint des rayures sur un terrain de jeu video.
    const clair = P.rgb(th.grass, 1.045), sombre = P.rgb(th.grass, 0.955);
    for (let i = 0; i + 1 < sm.length; i++) {
      const col = i % 2 === 0 ? clair : sombre;
      const tranche = [sm[i], sm[i + 1]];
      // Le dedans : du centre au bord interieur de la piste.
      P.band(ctx, tranche, courbe ? 0 : rIn - 60, rIn, col);
      // Le dehors : du bord exterieur jusqu'a l'horizon du stade.
      P.band(ctx, tranche, rOut, rOut + horizon, col);
    }
  }

  // -------------------------------------------------------------------
  // LES PASSES EN LONG.
  //
  // Les passes en travers ont ete eteintes pour une bonne raison : la
  // camera suit le coureur, et des bandes perpendiculaires a la course
  // DEFILENT sous lui — deux verts qui alternent a chaque foulee, la meme
  // rayure que la piste avait en travers. Le defaut n'etait pas la tonte,
  // c'etait son sens.
  //
  // Tondues dans le sens de la piste, les passes ne defilent plus : elles
  // glissent sur elles-memes, comme les lignes de couloir, et restent a leur
  // place dans le cadre pendant toute la course. C'est le sens dans lequel on
  // tond un terrain d'honneur d'un bout a l'autre, et c'est ce qu'on lit sur
  // toute photographie de stade prise des tribunes : de longues bandes
  // claires et sombres, paralleles a la ligne droite.
  //
  // Elles suivent le virage — une bande de rayon constant, comme un couloir.
  // Seule la bande CLAIRE est peinte, par-dessus l'aplat qui fait la sombre :
  // la moitie de la surface a remplir, et pas un pixel de plus.
  // -------------------------------------------------------------------
  const PASSE_LONG = 5.2;   // metres ; un peu plus que la moitie de la piste

  function tonteEnLong(ctx, th, P, rIn, rOut, horizon) {
    // Au pas du decor, et bande par bande seulement ce qui entre dans le
    // cadre (voir fenetre, sprinter-app.js) : en virage, tracees sur les deux
    // cent soixante echantillons de la piste, les passes coutaient deux
    // millisecondes par image sur un processeur de telephone, hors champ pour
    // l'essentiel.
    const T = P.G.track, sm = P.samplesDecor();
    const clair = P.rgb(th.grass, 1 + (th.tonteForce || 0.10));
    // LE DEDANS D'UN DEMI-TOUR NE SUIT PAS TOUT LE TRACE. Les quarante metres
    // de ligne opposee qui precedent le virage (voir samples()) bordent une
    // pelouse que drawWorld referme en biais par le centre : une bande qui
    // les suivrait deborderait de l'herbe. On garde le virage et la ligne
    // d'arrivee, qui bordent la pelouse sur toute leur longueur.
    const dedans = T.curved && !T.fullLap ? sm.filter(q => q[0] || q[2] === 0) : sm;
    const fond = T.curved ? 0 : rIn - 60;
    const marge = P.scaleM() * (PASSE_LONG / 2 + 4.5) + 60;
    const passe = (liste, r0, r1) => {
      const vus = P.fenetre(liste, (r0 + r1) / 2, 0, marge);
      if (vus) P.band(ctx, vus, r0, r1, clair);
    };
    // La premiere passe longe la corde, et elle est SOMBRE : contre le
    // liseret blanc, une bande claire se lirait comme un second liseret.
    for (let r = rIn - PASSE_LONG; r > fond; r -= 2 * PASSE_LONG) {
      passe(dedans, Math.max(fond, r - PASSE_LONG), r);
    }
    for (let r = rOut + PASSE_LONG; r < rOut + horizon; r += 2 * PASSE_LONG) {
      passe(sm, r, Math.min(rOut + horizon, r + PASSE_LONG));
    }
  }

  // -------------------------------------------------------------------
  // LE GRAIN DE LA PISTE.
  //
  // Le tartan d'une piste est une resine chargee de granulat : de pres c'est
  // une peau, jamais une teinte plate. A l'echelle ou on la voit ici, ce n'est
  // pas le granulat qu'on distingue mais son effet — une surface qui n'a pas
  // partout exactement la meme valeur.
  //
  // La tuile est cuite UNE FOIS, en noir et blanc translucide : posee sur du
  // rouge elle donne un rouge grene, sur le jaune de la Nuit etoilee un jaune
  // grene. Un grain colore aurait demande une tuile par stade.
  //
  // Et elle est ancree au MONDE, pas a l'ecran : le meme decalage que pour la
  // foule (voir bandPattern). Sans cela le grain resterait colle a
  // l'affichage et la piste aurait l'air de glisser dessous.
  // -------------------------------------------------------------------
  const TUILE_GRAIN = 192;
  let _grainMotif = null, _grainK = 0;

  // LE GRAIN A LA DENSITE DE LA TOILE. Cuit a un pixel par point, il
  // s'affichait agrandi trois fois sur une toile ULTRA : des taches floues de
  // trois pixels, un grain qui se voyait. On le cuit a la densite de la toile
  // des qu'elle depasse deux, et le motif est reduit d'autant : il garde sa
  // periode a l'ecran, et l'ancrage au monde (bandPattern) ne change pas.
  // Sans CanvasPattern.setTransform, on reste a un pixel par point. (Pas
  // l'herbe : voir motifHerbe.)
  const _motifReductible = typeof DOMMatrix !== 'undefined' && typeof CanvasPattern !== 'undefined'
    && typeof CanvasPattern.prototype.setTransform === 'function';
  function finesseMotif(P) {
    const d = (P && P.G && P.G.dpr) || 1;
    return _motifReductible && d > 2 ? d : 1;
  }
  /** Un motif tire d'une tuile de `W` pixels cuite pour `taille` points. */
  function motifReduit(ctx, t, taille) {
    const m = ctx.createPattern(t, 'repeat');
    if (m && t.width !== taille) {
      const r = taille / t.width;
      m.setTransform(new DOMMatrix([r, 0, 0, r, 0, 0]));
    }
    return m;
  }

  function motifGrain(ctx, k) {
    if (_grainMotif && _grainK === k) return _grainMotif;
    const t = document.createElement('canvas');
    const W = Math.round(TUILE_GRAIN * k);
    t.width = W; t.height = W;
    const c = t.getContext('2d');
    // Suite deterministe : la piste doit avoir le meme grain d'une partie a
    // l'autre. Un stade qui se reteinte a chaque lancement n'est pas un lieu.
    let s = 0x9e3779b9 >>> 0;
    const al = () => {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    // DEUX ECHELLES, ET C'EST LA TOUT LE SUJET.
    //
    // Une seule donnait soit des taches (des pastilles regulierement semees,
    // qu'on lisait comme de la rougeole) soit rien du tout. Une surface
    // reelle a les deux a la fois : un grain serre, a l'echelle du pixel, et
    // une variation lente qui court sur des metres — l'usure du couloir, la
    // reprise de resine, la trace des annees.
    //
    // La grande echelle passe d'abord, tres douce et tres pale ; le grain fin
    // se pose dessus, pixel par pixel. Aucun des deux ne se voit seul, et
    // c'est ainsi qu'il faut les regler : un grain qui SE VOIT est un defaut
    // d'impression, pas une piste.
    // LES GRANDES TACHES SONT RETIREES. Elles devaient figurer l'usure du
    // tartan ; a l'ecran elles faisaient des plaques claires et sombres qui
    // couraient sur toute la piste, et se lisaient comme un filtre sale pose
    // sur l'image. Il ne reste que le grain fin, qui ne se voit pas.
    for (let i = 0; i < 0; i++) {
      const x = al() * TUILE_GRAIN, y = al() * TUILE_GRAIN;
      const r = TUILE_GRAIN * (0.08 + al() * 0.16), clair = al() < 0.5;
      for (const dx of [0, -TUILE_GRAIN, TUILE_GRAIN]) {
        for (const dy of [0, -TUILE_GRAIN, TUILE_GRAIN]) {
          const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, clair ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.050)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g;
          c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
      }
    }
    // Le grain fin, ecrit directement dans les pixels : quinze mille arcs de
    // cercle donneraient la meme chose en cent fois plus de temps, et la
    // tuile est cuite une seule fois de toute la partie.
    // A la densite de la toile, un pixel de tuile par pixel d'ecran : le
    // grain reste « a l'echelle du pixel », comme il a ete regle.
    const img = c.getImageData(0, 0, W, W);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = al();
      // Un pixel sur deux reste intact : un bruit qui touche tout est un
      // voile, un bruit clairseme est un granulat.
      if (n < 0.5) continue;
      const clair = n > 0.75;
      const a = Math.round((n - 0.5) * (clair ? 46 : 40));
      const av = d[i + 3];
      // Composition « source-over » a la main, pour ne pas ecraser les taches
      // larges deja posees.
      const na = av + a - (av * a) / 255;
      if (na <= 0) continue;
      const cv = clair ? 255 : 0;
      d[i] = (d[i] * av * (255 - a) / 255 + cv * a) / na;
      d[i + 1] = (d[i + 1] * av * (255 - a) / 255 + cv * a) / na;
      d[i + 2] = (d[i + 2] * av * (255 - a) / 255 + cv * a) / na;
      d[i + 3] = na;
    }
    c.putImageData(img, 0, 0);
    _grainMotif = motifReduit(ctx, t, TUILE_GRAIN); _grainK = k;
    return _grainMotif;
  }

  function grain(ctx, P, rIn, rOut) {
    if (niveau < PLEIN) return;
    const m = motifGrain(ctx, finesseMotif(P));
    if (!m) return;
    const a = P.ground(0, 0);
    // (la part du trace qui se voit : voir trancheVue, sprinter-app.js)
    P.bandPattern(ctx, P.trancheVue(P.samples(), rIn, rOut), rIn, rOut, m, 0,
                  a[0] % TUILE_GRAIN, a[1] % TUILE_GRAIN);
  }

  // -------------------------------------------------------------------
  // LE GRAIN DE LA PELOUSE.
  //
  // La pelouse est la plus grande surface de l'image — un bon tiers du cadre
  // en course — et depuis que les passes de tondeuse sont eteintes (voir
  // `tonte`) c'est un aplat parfait. Un aplat de cette taille ne se lit pas
  // comme de l'herbe : il se lit comme du papier de couleur, et il tire tout
  // le reste de l'image vers l'illustration.
  //
  // Le remede n'est pas de remettre des rayures, c'est de rendre la surface
  // IRREGULIERE. Une pelouse de stade n'est jamais d'une seule valeur : elle
  // a des plaques plus denses, des reprises plus pales, l'ombre du gradin sur
  // un bord. Rien de tout cela n'est aligne, et c'est ce qui la distingue
  // d'une tonte.
  //
  // Meme machinerie que le grain du tartan — une tuile noir et blanc
  // translucide, cuite une fois, ancree au monde — avec trois reglages
  // opposes : des taches DEUX FOIS plus larges (l'herbe pousse par plaques),
  // deux fois plus contrastees, et un bruit fin plus doux (un gazon n'a pas
  // de granulat, il a des brins).
  // -------------------------------------------------------------------
  const TUILE_HERBE = 256;
  let _herbeMotif = null;

  // L'HERBE RESTE A UN PIXEL PAR POINT, MEME A L'ULTRA. Cuits a la densite
  // de la toile (voir finesseMotif), les brins devenaient des traits nets
  // qu'on pouvait compter — essaye le 29/09/2026 — et c'est exactement ce
  // qu'ils ne doivent pas etre (plus bas). A trois pixels par point, c'est
  // l'agrandissement qui les fond dans la matiere.
  function motifHerbe(ctx) {
    if (_herbeMotif) return _herbeMotif;
    const t = document.createElement('canvas');
    t.width = TUILE_HERBE; t.height = TUILE_HERBE;
    const c = t.getContext('2d');
    // Meme suite deterministe que le grain de piste, autre graine : deux
    // surfaces qui partageraient leur semis se reconnaitraient l'une l'autre.
    let s = 0x85ebca6b >>> 0;
    const al = () => {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    // Meme retrait que sur la piste : les plaques d'herbe se lisaient comme
    // des taches d'ombre semees sur tout le jeu. Les brins restent.
    for (let i = 0; i < 0; i++) {
      const x = al() * TUILE_HERBE, y = al() * TUILE_HERBE;
      const r = TUILE_HERBE * (0.10 + al() * 0.22), clair = al() < 0.48;
      for (const dx of [0, -TUILE_HERBE, TUILE_HERBE]) {
        for (const dy of [0, -TUILE_HERBE, TUILE_HERBE]) {
          const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, clair ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.075)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g;
          c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
      }
    }
    // LES TOUFFES, avant les brins. Pas les grandes plaques retirees plus
    // haut — elles couraient sur des metres et salissaient l'image — mais de
    // petites taches de quelques centimetres, a peine plus sombres ou plus
    // claires : la difference entre un gazon et un feutre, c'est qu'il n'a
    // pas partout la meme epaisseur. A cette taille, l'oeil ne lit pas des
    // taches, il lit une matiere.
    for (let i = 0; i < 1400; i++) {
      const x = al() * TUILE_HERBE, y = al() * TUILE_HERBE;
      const r = 2 + al() * 4, clair = al() < 0.5;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, clair ? 'rgba(255,255,210,0.035)' : 'rgba(0,20,0,0.045)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Les brins : de courts traits, tous dans des sens differents. C'est la
    // difference avec le granulat de la piste, qui est un semis de points —
    // et c'est ce qui empeche l'oeil d'y lire une direction, donc une tonte.
    //
    // ILS DOIVENT SE SENTIR ET NON SE VOIR. A pleine opacite le semis se
    // lisait comme des confettis poses sur du vert : on comptait les traits.
    // Six cent vingt traits a 3 % ne se sentaient plus du tout — la pelouse
    // restait un aplat. Beaucoup plus de brins, plus courts et a peine plus
    // marques : aucun ne se compte, et la surface cesse d'etre lisse.
    c.lineWidth = 1;
    for (let i = 0; i < 2600; i++) {
      const x = al() * TUILE_HERBE, y = al() * TUILE_HERBE;
      const a = al() * Math.PI, lg = 1.2 + al() * 2.4;
      c.strokeStyle = al() < 0.5 ? 'rgba(255,255,220,0.055)' : 'rgba(0,16,0,0.07)';
      c.beginPath();
      c.moveTo(x - Math.cos(a) * lg, y - Math.sin(a) * lg);
      c.lineTo(x + Math.cos(a) * lg, y + Math.sin(a) * lg);
      c.stroke();
    }
    _herbeMotif = ctx.createPattern(t, 'repeat');
    return _herbeMotif;
  }

  /**
   * Les deux pelouses : celle du dedans, celle qui court jusqu'a l'horizon.
   * Memes bornes que `tonte`, qui habillait les memes surfaces.
   */
  function herbe(ctx, th, P, rIn, rOut, horizon) {
    // Pas de gazon dans l'espace : le vide a sa propre matiere (decor-cosmos.js).
    // Ni dans un sol de nuages (`herbe: false`, l'Olympe de la Legende).
    if (niveau < MOYEN || th.pinceau || th.espace || th.herbe === false) return;
    const m = motifHerbe(ctx);
    if (!m) return;
    const a = P.ground(0, 0);
    const ox = a[0] % TUILE_HERBE, oy = a[1] % TUILE_HERBE;
    const sm = P.samples(), courbe = P.G.track.curved, r0 = courbe ? 0 : rIn - 60;
    P.bandPattern(ctx, P.trancheVue(sm, r0, rIn), r0, rIn, m, 0, ox, oy);
    P.bandPattern(ctx, P.trancheVue(sm, rOut, rOut + horizon), rOut, rOut + horizon, m, 0, ox, oy);
  }

  // -------------------------------------------------------------------
  // L'OCCLUSION DES BORDS.
  //
  // Les gradins se dressent au ras de la piste, et pourtant la piste etait
  // aussi claire contre eux qu'en son milieu : rien ne disait qu'un mur de
  // vingt metres de haut lui coupait la lumiere du ciel. C'est le defaut le
  // plus visible d'un rendu sans occlusion — les volumes ne SE TOUCHENT pas,
  // ils sont simplement poses cote a cote.
  //
  // Quatre bandes noires de plus en plus transparentes, du bord vers le
  // milieu, suffisent a recoller les deux : la piste s'assombrit contre le
  // muret et l'ensemble tient au sol. Meme chose au liseret interieur, contre
  // la pelouse.
  // -------------------------------------------------------------------
  function occlusion(ctx, P, rIn, rOut) {
    if (niveau < MOYEN) return;
    const sm = P.trancheVue(P.samples(), rIn, rOut);
    for (let i = 0; i < 4; i++) {
      const a = (0.085 * (1 - i / 4)).toFixed(3);
      ctx.fillStyle = 'rgba(0,0,0,' + a + ')';
      // Le bord exterieur, contre les tribunes : l'ombre porte plus loin.
      P.bandBrute(ctx, sm, rOut - (i + 1) * 0.55, rOut - i * 0.55);
      // Le bord interieur, contre la pelouse : plus courte, plus douce.
      if (i < 3) P.bandBrute(ctx, sm, rIn + i * 0.32, rIn + (i + 1) * 0.32);
    }
  }

  // -------------------------------------------------------------------
  // LES NAPPES DES PROJECTEURS.
  //
  // Le stade de nuit avait ses lampes — une rangee de rampes tres blanches
  // au-dessus des tribunes, avec leur halo — ET UNE PISTE ECLAIREE PAR
  // PERSONNE. La surface orange y avait partout exactement la meme valeur,
  // d'un bout du cadre a l'autre, comme en plein midi. Les projecteurs
  // etaient un objet du decor, pas une source de lumiere, et c'est la
  // difference entre un stade de nuit et un stade sombre avec des lampes
  // dessinees dedans.
  //
  // Une reunion nocturne se reconnait justement a CA : la piste n'y est pas
  // uniformement claire, elle est une suite de nappes qui se recouvrent, avec
  // des coutures un peu plus sombres entre deux rampes. On les pose donc au
  // sol, sous la rangee, a l'echelle de la piste.
  //
  // LA NAPPE EST UNE ELLIPSE PROJETEE, PAS UNE ELLIPSE DESSINEE. Un cercle
  // pose a plat sur le sol devient, a l'ecran, un parallelogramme incline qui
  // tourne avec le virage. On prend donc deux vecteurs sur le sol lui-meme —
  // un le long de la piste, un en travers —, on en fait la matrice du
  // contexte, et on remplit un simple disque : c'est la projection qui se
  // charge de l'incliner, exactement comme pour le reste du stade.
  // -------------------------------------------------------------------
  const NAPPE_PAS = 16;          // une nappe tous les seize metres

  function nappes(ctx, P, th, rIn, rOut) {
    // `eclairage` (heure-du-jour.js) : la puissance des rampes, de 0 a 1. Le
    // soir elles sont deja allumees, a moitie ; les stades de nuit n'en
    // posent pas, ils sont a pleine puissance.
    const E = th.eclairage != null ? th.eclairage : th.projecteurs ? 1 : 0;
    if (niveau < MOYEN || !(E > 0)) return;
    const sm = P.samples(NAPPE_PAS);
    if (sm.length < 2) return;
    const G = P.G;
    // LE CENTRE DE LA NAPPE N'EST PAS LE MILIEU DE LA PISTE.
    //
    // Les rampes sont d'un seul cote — celui des tribunes qu'on voit — et une
    // lampe n'eclaire pas aussi bien ce qui est loin d'elle. La nappe se pose
    // donc un peu vers l'exterieur, et le couloir 1, contre la pelouse, reste
    // le plus sombre. C'est exactement ce qu'on lit sur une photographie de
    // nocturne, et ca ne coute qu'un coefficient.
    const rc = rIn + (rOut - rIn) * 0.60;
    // Un peu plus large que la piste : une nappe qui s'arreterait pile au
    // liseret aurait un bord, et la lumiere n'a pas de bord.
    const demiLarge = (rOut - rIn) * 0.74;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i + 1 < sm.length; i++) {
      const a = P.ptOf(sm[i], rc);
      const p = P.ground(a[0], a[1]);
      // Le long de la piste : jusqu'a la nappe suivante, et un peu au-dela,
      // pour que deux nappes voisines se recouvrent au lieu de se toucher.
      const b = P.ptOf(sm[i + 1], rc);
      const pb = P.ground(b[0], b[1]);
      const lx = (pb[0] - p[0]) * 0.68, ly = (pb[1] - p[1]) * 0.68;
      // En travers : un metre, puis mis a l'echelle de la demi-largeur.
      const c = P.ptOf(sm[i], rc + 1);
      const pc = P.ground(c[0], c[1]);
      const tx = (pc[0] - p[0]) * demiLarge, ty = (pc[1] - p[1]) * demiLarge;
      if (!(Math.abs(lx) + Math.abs(ly) > 0.5)) continue;
      // Le cadrage se fait sur l'EMPRISE REELLE de la nappe, pas sur son
      // centre avec une marge au jugé. Une nappe fait presque mille pixels de
      // long : une marge fixe assez large pour ne jamais en couper une en
      // laissait passer trois ou quatre entierement hors champ, et un degrade
      // radial hors champ se paie au meme prix qu'un degrade visible.
      const ex = Math.abs(lx) + Math.abs(tx), ey = Math.abs(ly) + Math.abs(ty);
      if (p[0] + ex < 0 || p[0] - ex > G.VW ||
          p[1] + ey < 0 || p[1] - ey > G.VH) continue;
      ctx.save();
      ctx.transform(lx, ly, tx, ty, p[0], p[1]);
      // Variation fixe tiree de la position : deux rampes voisines n'ont pas
      // exactement la meme puissance, et une rangee de nappes rigoureusement
      // identiques se lit comme un motif imprime. Voir drawProjecteurs, qui
      // fait deja la meme chose sur les lampes elles-memes.
      const v = 0.82 + ((Math.imul(i + 1, 2654435761) >>> 0) % 100) / 100 * 0.18;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(255,248,228,' + (0.145 * v * E).toFixed(4) + ')');
      g.addColorStop(0.55, 'rgba(255,244,216,' + (0.062 * v * E).toFixed(4) + ')');
      g.addColorStop(1, 'rgba(255,240,208,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------
  // LES OMBRES DES COUREURS.
  //
  // C'etait une ellipse noire a 42 % — un disque de peinture pose sous les
  // pieds, a bord net, de la meme densite partout. Une ombre reelle n'a pas
  // de bord : le soleil est une source large, la penombre s'etale, et seul le
  // contact du pied reste franc.
  //
  // On dessine donc DEUX ombres. Une large et tres douce, qui pose le coureur
  // dans le stade ; une petite et dense, sous les appuis, qui le pose au sol.
  // C'est exactement ce que fait une ombre au soleil, et c'est ce qui empeche
  // les athletes de flotter.
  //
  // La tache est cuite une fois dans un canevas hors ecran puis etiree a la
  // demande : huit degrades radiaux par image coutent plus cher que huit
  // drawImage, et le resultat est le meme au pixel pres.
  // -------------------------------------------------------------------
  const TACHE = 96;
  const NOIR = [0, 0, 0];
  const _taches = {};

  // -------------------------------------------------------------------
  // LA COULEUR DE L'OMBRE, ET CELLE DES BORDS DE L'IMAGE.
  //
  // Une ombre n'est pas noire. La ou le soleil ne tombe plus, le sol n'est
  // eclaire que par le ciel, et il en prend la couleur : bleue sous un ciel
  // d'ete, violette sous un ciel de nuit, verte sous les trois soleils. Les
  // ombres de jeu video sont noires parce que personne ne s'est pose la
  // question, et c'est ce qui les fait paraitre decoupees dans le papier.
  //
  // La teinte vient donc du bas du ciel — la couleur de l'air, celle que la
  // brume prend deja — ramenee a une LUMINANCE fixe et tres basse. Pas a un
  // canal le plus fort fixe : essaye, un ciel presque blanc (Montreuil) y
  // donnait un gris a 46 qui ne teintait rien et eclaircissait l'ombre de
  // trente niveaux. A luminance egale, un ciel pale donne une teinte presque
  // noire, un ciel franc une teinte franche, et aucune ne pale l'ombre de
  // plus de quelques niveaux : une ombre plus claire ne poserait plus le pied.
  //
  // Le vignettage prend la meme : ce que l'oeil perd sur les bords de l'image,
  // c'est de la lumiere, et ce qui reste est la lumiere du lieu. Un theme peut
  // fixer l'une ou l'autre (`ombreCol`, `vignetteCol`) ; `[0, 0, 0]` rend le
  // rendu d'avant, au pixel pres.
  // -------------------------------------------------------------------
  const TEINTE_LUMA = 18;
  const _teintes = new WeakMap();

  function teinte(th) {
    if (!th) return NOIR;
    let t = _teintes.get(th);
    if (t) return t;
    const c = th.skyBot;
    const l = c ? 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] : 0;
    t = l > 0 ? c.map(v => Math.min(255, Math.round(v * TEINTE_LUMA / l))) : NOIR;
    _teintes.set(th, t);
    return t;
  }
  const teinteOmbre = (th) => (th && th.ombreCol) || teinte(th);
  const teinteVignette = (th) => (th && th.vignetteCol) || teinte(th);

  function tache(col) {
    const cle = col.join();
    if (_taches[cle]) return _taches[cle];
    const t = document.createElement('canvas');
    t.width = TACHE; t.height = TACHE;
    const c = t.getContext('2d');
    const g = c.createRadialGradient(TACHE / 2, TACHE / 2, 0, TACHE / 2, TACHE / 2, TACHE / 2);
    const rgba = (a) => 'rgba(' + (col[0] | 0) + ',' + (col[1] | 0) + ',' + (col[2] | 0) + ',' + a + ')';
    // La courbe compte plus que les valeurs : une ombre s'eteint vite pres du
    // centre puis tres lentement sur ses bords. Un degrade lineaire donnerait
    // un halo de brouillard, pas une ombre.
    g.addColorStop(0, rgba(1));
    g.addColorStop(0.28, rgba(0.74));
    g.addColorStop(0.58, rgba(0.34));
    g.addColorStop(0.82, rgba(0.09));
    g.addColorStop(1, rgba(0));
    c.fillStyle = g; c.fillRect(0, 0, TACHE, TACHE);
    _taches[cle] = t;
    return t;
  }

  /**
   * @param m  echelle du monde en pixels par metre (scaleM)
   * @param k  1 pour un coureur, plus petit pour une silhouette lointaine
   * @param phase  la foulee, pour que l'ombre respire avec les appuis
   * @param th  le theme du stade, pour la couleur de l'ombre ; sans lui, noire
   */
  // L'eventail d'une rampe de projecteurs : les deux lobes lateraux, en
  // fractions de la largeur du contact, et leur part de densite. Le lobe
  // central, lui, reste l'ombre ordinaire — voir `ombre`.
  const FAN = [[-0.78, -0.18, 0.42], [0.86, -0.12, 0.42]];

  function ombre(ctx, x, y, m, k, phase, lampes, th) {
    const t = tache(teinteOmbre(th));
    // A l'appui l'ombre se resserre et fonce, en suspension elle s'etale et
    // palit. Deux appuis par cycle de foulee, donc le double de la phase.
    const appui = phase == null ? 0.5 : 0.5 + 0.5 * Math.cos(phase * 2);
    const large = m * (k || 1) * (1.12 - 0.12 * appui);
    const haut = large * 0.38;
    ctx.save();
    if (niveau >= MOYEN) {
      // La penombre : large, a peine visible, elle situe le corps dans le lieu.
      ctx.globalAlpha = 0.26 + 0.06 * appui;
      ctx.drawImage(t, x - large, y - haut, large * 2, haut * 2);
    }
    const p = large * 0.40, ph = p * 0.44;
    // SOUS UNE RAMPE, UN CORPS A TROIS OMBRES, ET ELLES S'ECARTENT EN EVENTAIL.
    //
    // C'est la premiere chose qu'on remarque sur une photographie de meeting
    // en nocturne, et c'est ce qui ne trompe pas : le soleil est une source,
    // une rangee de projecteurs en est une dizaine, et chacune pose sa propre
    // ombre. Une seule ombre franche sous une rampe de lampes est une image de
    // plein jour a laquelle on aurait baisse la luminosite.
    //
    // Trois suffisent — au-dela, elles se recouvrent et redeviennent une
    // tache — et chacune ne porte qu'un peu plus du tiers de la densite d'une
    // ombre de soleil : dix lampes ne font pas dix fois plus sombre.
    const dense = 0.40 + 0.18 * appui;
    if (lampes && niveau >= MOYEN) {
      // Les deux lobes lateraux D'ABORD, sous le contact : une lampe est plus
      // proche que les autres, son ombre reste la plus franche, et c'est elle
      // qui plante les pieds au sol. Trois ombres de meme densite donnaient
      // une tache large sans centre — un coureur qui flotte.
      for (const [ex, ey, part] of FAN) {
        ctx.globalAlpha = dense * part;
        ctx.drawImage(t, x - p + p * ex, y - ph + ph * ey, p * 2, ph * 2);
      }
      ctx.globalAlpha = dense * 0.82;
      ctx.drawImage(t, x - p + m * 0.04, y - ph + m * 0.01, p * 2, ph * 2);
      ctx.restore();
      return;
    }
    // Le contact : etroit, dense, il pose les pieds au sol.
    ctx.globalAlpha = dense;
    // Decale a l'oppose de la lumiere (elle vient de la gauche et du haut,
    // cf. LIGHT dans sprinter-core) : une ombre parfaitement centree sous les
    // pieds est une ombre de midi, et le stade n'est pas eclaire a midi.
    ctx.drawImage(t, x - p + m * 0.06, y - ph + m * 0.012, p * 2, ph * 2);
    ctx.restore();
  }

  // -------------------------------------------------------------------
  // LA POUSSIERE.
  //
  // Huit athletes a douze metres par seconde sur une piste, et rien ne
  // bougeait au sol. Ce n'est pas un detail de decor : c'est le seul endroit
  // ou la VITESSE devient visible autrement que par un chiffre. Une foulee
  // qui arrache de la matiere au sol se lit instantanement comme un effort.
  //
  // Les particules vivent en coordonnees de MONDE — elles restent ou le pied
  // les a laissees pendant que la camera avance, ce qui est precisement
  // l'effet recherche. Un systeme en coordonnees d'ecran donnerait des points
  // qui suivent le coureur, soit exactement le contraire.
  //
  // Le plafond est dur (cent-vingt) et la plus vieille cede sa place : sur une
  // piste a huit coureurs, un systeme sans plafond finit toujours par couter
  // plus cher que tout le reste de l'image.
  // -------------------------------------------------------------------
  const MAX_POUSSIERE = 120;
  const poudre = [];
  let curseur = 0;

  function semer(X, Y, vx, vy, vz, vie, r, col) {
    let p;
    if (poudre.length < MAX_POUSSIERE) { p = {}; poudre.push(p); }
    else { p = poudre[curseur]; curseur = (curseur + 1) % MAX_POUSSIERE; }
    p.X = X; p.Y = Y; p.z = 0.02;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.t = 0; p.vie = vie; p.r = r; p.col = col;
  }

  /**
   * Un appui. Appele par le rendu des athletes quand la foulee change de
   * pied, jamais par le moteur : c'est un effet, il n'a pas a exister dans la
   * simulation.
   */
  /**
   * L'ARRACHEMENT SOUS L'APPUI, et pourquoi c'est ICI que se dit la vitesse.
   *
   * Un effet de vitesse a deja ete retire de ce fichier, et pour deux raisons
   * qu'il ne faut pas reprendre : il tombait sur deux images sur trois, et il
   * vivait DANS L'AIR, ou des traits se lisent comme du vent de face — donc
   * comme un coureur qu'on freine. Voir le grand commentaire de `poussee`.
   *
   * La poussiere, elle, ne peut rien dire d'autre que ce qu'on veut : elle
   * part du pied, elle file vers l'ARRIERE, elle reste au sol. Personne n'a
   * jamais lu un gravier projete derriere un sprinteur comme un obstacle.
   * C'est donc la qu'on accentue, et nulle part ailleurs.
   *
   * Ce qui a change : a pleine vitesse un appui arrachait deux a cinq grains,
   * il en arrache maintenant deux a huit, projetes une fois et demie plus loin
   * et vivant un tiers plus longtemps — de quoi laisser une trainee derriere
   * le coureur plutot que trois points sous son pied. A basse vitesse, rien ne
   * bouge : `f` vaut zero, et les trois termes retombent sur leurs anciennes
   * valeurs. L'effet se gagne donc en allant vite, ce qui est tout ce qu'on
   * lui demande.
   */
  const DUST_GRAINS = 5.0;    // grains en plus au maximum de vitesse
  const DUST_JET = 3.6;       // et de combien ils partent plus loin
  const DUST_VIE = 0.34;      // combien de temps de plus ils tiennent

  function appui(th, X, Y, dirX, dirY, v) {
    if (niveau < PLEIN || v < 5) return;
    const col = th.dust || [220, 200, 180];
    // Plus on va vite, plus l'arrachement est violent — et plus il part en
    // arriere, parce que le pied pousse vers l'arriere.
    const f = clamp((v - 5) / 7, 0, 1);
    const n = 2 + ((Math.random() * (1 + f * DUST_GRAINS)) | 0);
    for (let i = 0; i < n; i++) {
      const ec = (Math.random() - 0.5) * 0.4;
      semer(X + ec * dirY, Y - ec * dirX,
            -dirX * (1.0 + f * DUST_JET) * (0.5 + Math.random() * 0.9),
            -dirY * (1.0 + f * DUST_JET) * (0.5 + Math.random() * 0.9),
            0.55 + Math.random() * 0.85,
            0.26 + Math.random() * 0.22 + f * DUST_VIE,
            0.015 + Math.random() * 0.030, col);
    }
  }

  /** Le nuage du depart : les huit blocs lachent en meme temps. */
  function depart(th, coureurs, T) {
    if (niveau < PLEIN) return;
    const col = th.dust || [220, 200, 180];
    for (const r of coureurs) {
      const p = T.pos(r.d, r.lane);
      for (let i = 0; i < 5; i++)
        semer(p[0], p[1],
              (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4,
              0.8 + Math.random() * 1.2, 0.42 + Math.random() * 0.34,
              0.03 + Math.random() * 0.055, col);
    }
  }

  function avancerPoussiere() {
    const dt = _dt;
    for (let i = poudre.length - 1; i >= 0; i--) {
      const p = poudre[i];
      p.t += dt;
      if (p.t >= p.vie) { poudre.splice(i, 1); if (curseur > i) curseur--; continue; }
      p.X += p.vx * dt; p.Y += p.vy * dt; p.z += p.vz * dt;
      // Pas de gravite : une poussiere de cette taille ne retombe pas, elle
      // ralentit et se disperse. La freiner suffit, et c'est plus juste.
      p.vx *= 1 - 2.6 * dt; p.vy *= 1 - 2.6 * dt; p.vz *= 1 - 3.4 * dt;
      p.r += dt * 0.20;
    }
  }

  function dessinerPoussiere(ctx, P) {
    if (!poudre.length) return;
    const m = P.scaleM();
    ctx.save();
    for (const p of poudre) {
      const s = P.solid(p.X, p.Y, p.z);
      if (s[0] < -40 || s[0] > P.G.VW + 40 || s[1] < -40 || s[1] > P.G.VH + 40) continue;
      const u = p.t / p.vie;
      // Elle apparait vite et s'efface longuement : une poussiere qui nait en
      // fondu n'a pas ete arrachee, elle a ete allumee.
      const a = (u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88) * 0.26;
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgb(' + p.col[0] + ',' + p.col[1] + ',' + p.col[2] + ')';
      ctx.beginPath();
      ctx.arc(s[0], s[1], Math.max(0.7, p.r * m), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function viderPoussiere() { poudre.length = 0; curseur = 0; }

  // -------------------------------------------------------------------
  // LES FLASHS DANS LES TRIBUNES.
  //
  // Trente-cinq mille personnes immobiles et silencieuses : le public etait
  // dense, il n'etait pas vivant. Un stade plein, vu de la piste, scintille en
  // permanence — des centaines d'ecrans et d'appareils, jamais deux au meme
  // moment. C'est le detail le moins cher et le plus reconnaissable d'une
  // grande soiree d'athletisme.
  //
  // Ils sont poses dans le MONDE (un echantillon de piste, un rang de gradin,
  // une hauteur) et non a l'ecran : ils defilent donc avec les tribunes, et
  // sortent du cadre quand le coureur les depasse.
  // -------------------------------------------------------------------
  const flashs = [];
  let prochain = 0;
  // La rafale de l'arrivee : le nombre d'eclats qu'il reste a lacher.
  let rafaleRestante = 0;

  /**
   * Le passage de la ligne.
   *
   * C'est le seul instant de la course ou une tribune entiere fait la meme
   * chose au meme moment, et il ne se voyait nulle part : le coureur franchit
   * la ligne, le chrono s'arrete, et le stade derriere lui continue de
   * scintiller a son rythme de croisiere comme s'il ne s'etait rien passe.
   *
   * On ne change rien au mecanisme — ce sont les memes eclats, poses sur les
   * memes gradins — on en lache simplement trente d'un coup. Une seconde et
   * demie plus tard le stade a repris son rythme, et c'est exactement la duree
   * d'une arrivee.
   */
  function rafale(n) {
    if (niveau < MOYEN) return;
    rafaleRestante = n || 34;
  }

  function avancerFlashs(densite, P, near, tiers, sr, sz) {
    const dt = _dt;
    for (let i = flashs.length - 1; i >= 0; i--) {
      flashs[i].t += dt;
      if (flashs[i].t > 0.26) flashs.splice(i, 1);
    }
    if (niveau < MOYEN) { rafaleRestante = 0; return; }
    if (rafaleRestante > 0) {
      // Trois par image pendant une seconde et demie : assez dense pour que
      // la tribune paraisse partir d'un bloc, assez etale pour qu'on distingue
      // encore les eclats les uns des autres.
      for (let k = 0; k < 3 && rafaleRestante > 0; k++) {
        rafaleRestante--;
        poserFlash(P, near, tiers, sr, sz);
      }
      return;
    }
    if (densite <= 0) return;
    prochain -= dt;
    if (prochain > 0) return;
    // Un toutes les 90 ms dans une finale, une toutes les 700 ms a la
    // rencontre scolaire. La foule n'a pas la meme densite d'une etape a
    // l'autre, l'eclat non plus.
    prochain = 0.07 + Math.random() * 0.16 / clamp(densite, 0.12, 1);
    poserFlash(P, near, tiers, sr, sz);
  }

  function poserFlash(P, near, tiers, sr, sz) {
    const sm = P.samples();
    if (!sm.length) return;
    // On ne tire que dans les tranches qui sont a l'ecran : tirer sur tout le
    // tour reviendrait a allumer neuf flashs sur dix hors du cadre.
    for (let essai = 0; essai < 6; essai++) {
      const s = sm[(Math.random() * sm.length) | 0];
      const t = (Math.random() * tiers) | 0;
      const r = near + t * sr + Math.random() * sr;
      const z = 1.05 + (t + 1) * sz + sr * 0.5;
      const q = P.ptOf(s, r);
      const pt = P.solid(q[0], q[1], z);
      if (pt[0] < 0 || pt[0] > P.G.VW || pt[1] < 0 || pt[1] > P.G.VH * 0.8) continue;
      flashs.push({ x: pt[0], y: pt[1], t: 0, r: 2.2 + Math.random() * 2.4 });
      return;
    }
  }

  function dessinerFlashs(ctx, P) {
    if (!flashs.length) return;
    const u = P.ui();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flashs) {
      // Montee immediate, extinction en un quart de seconde : un flash n'a
      // pas d'attaque.
      const a = Math.pow(1 - f.t / 0.26, 2.2);
      ctx.globalAlpha = a * 0.9;
      const r = f.r * u * (1 + f.t * 2.2);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, 'rgba(255,255,248,1)');
      g.addColorStop(0.4, 'rgba(220,232,255,0.55)');
      g.addColorStop(1, 'rgba(180,208,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function viderFlashs() { flashs.length = 0; rafaleRestante = 0; }

  // -------------------------------------------------------------------
  // LA PASSE FINALE.
  //
  // Jusqu'ici l'image etait uniformement exposee d'un bord a l'autre, comme
  // un plan technique. Aucune image REGARDEE ne l'est : l'oeil comme
  // l'objectif perdent de la lumiere sur les bords, et c'est ce qui dit au
  // spectateur ou regarder. Le coureur est au centre exact de l'ecran pendant
  // toute la course (voir originX/originY) — le vignettage tombe donc
  // exactement la ou il faut, sans un calcul.
  //
  // S'y ajoute, a pleine vitesse seulement, un resserrement : le vignettage
  // se ferme et de fines trainees filent vers les bords. C'est la traduction
  // visuelle de ce que le joueur fait avec ses doigts, et la seule
  // recompense visuelle qu'il y avait a aller vite etait un nombre en haut a
  // droite.
  // -------------------------------------------------------------------
  // LE VIGNETTAGE EST UNE IMAGE, PAS UN DEGRADE, ET C'EST MESURE.
  //
  // Ecrit naivement — un degrade radial rempli sur toute la surface a chaque
  // image — il coutait A LUI SEUL 14 ms sur cinq millions de pixels, soit
  // presque autant que le stade entier (22 ms). Un degrade radial se calcule
  // pixel par pixel : une racine carree et une interpolation, cinq millions
  // de fois, soixante fois par seconde, pour un resultat qui ne change
  // jamais.
  //
  // On le cuit donc UNE FOIS dans une vignette de 320 pixels de large, et on
  // l'etire. Le degrade n'a aucun detail — c'est sa nature meme — donc
  // l'agrandissement ne se voit pas, et il ne reste que le melange, qu'aucune
  // methode ne peut eviter. Mesure apres : 2 ms.
  const VIG_L = 320;
  let _vigCle = '', _vigImg = null;

  function vignette(ctx, G, force, th) {
    const W = G.VW, H = G.VH;
    // UNE TOILE PAS ENCORE MESUREE. Au premier dessin, avant que le
    // ResizeObserver n'ait donne la taille, VW et VH valent 0 : le rapport est
    // NaN et `createRadialGradient` leve une exception — dans la boucle
    // d'images, qui s'arrete alors avant d'avoir redemande la suivante. Il n'y
    // a rien a assombrir sur une toile vide.
    if (!(W > 0 && H > 0)) return;
    // La teinte entre dans la cle : changer de stade recuit la vignette, une
    // fois, et pas a chaque image (voir `teinte`).
    const col = teinteVignette(th);
    const cle = (W / H).toFixed(3) + '|' + col.join();
    if (cle !== _vigCle) {
      const h = Math.max(8, Math.round(VIG_L * H / W));
      const t = _vigImg || (_vigImg = document.createElement('canvas'));
      t.width = VIG_L; t.height = h;
      const c = t.getContext('2d');
      c.clearRect(0, 0, VIG_L, h);
      const r = Math.hypot(VIG_L, h) * 0.5;
      const g = c.createRadialGradient(VIG_L / 2, h / 2, r * 0.36, VIG_L / 2, h / 2, r);
      const rgba = (a) => 'rgba(' + (col[0] | 0) + ',' + (col[1] | 0) + ',' + (col[2] | 0) + ',' + a + ')';
      g.addColorStop(0, rgba(0));
      g.addColorStop(0.62, rgba(0.05));
      g.addColorStop(1, rgba(0.26));
      c.fillStyle = g; c.fillRect(0, 0, VIG_L, h);
      _vigCle = cle;
    }
    ctx.save();
    ctx.globalAlpha = clamp(force, 0, 1);
    ctx.drawImage(_vigImg, 0, 0, W, H);
    ctx.restore();
  }

  /**
   * LE COUP DE VITESSE, ET POURQUOI CELUI D'AVANT DISAIT LE CONTRAIRE.
   *
   * Il y avait ici trente traits blancs tires en travers de l'ecran des que
   * le coureur passait les trois quarts de sa vitesse. Mesure sur une course
   * entiere, cela faisait DEUX IMAGES SUR TROIS — 65 %, part moyenne 0,50.
   * Un effet permanent n'est plus un effet, c'est un decor.
   *
   * Et il disait le contraire de ce qu'on voulait. Des traits blancs
   * suspendus en l'air, qui filent vers le coureur par-dessus les gradins et
   * le ciel, ne se lisent pas comme de la vitesse : ils se lisent comme du
   * VENT DE FACE. Un sprinteur avec du vent de face, c'est un sprinteur
   * qu'on freine.
   *
   * Deux changements, donc.
   *
   * QUAND. L'effet ne suit plus la vitesse, il recompense un geste : la
   * reaction parfaite au coup de pistolet, la transition parfaite en sortie
   * de poussee. Deux fois par course au mieux, et seulement quand le joueur
   * l'a merite. C'est ce qu'il vient chercher, c'est maintenant ce qui se
   * voit.
   *
   * QUOI. Rien dans l'air, rien sur le decor. Tout part du coureur : sa
   * trainee, l'onde au sol sous ses appuis, l'aura sur son buste. Le dessin
   * vit dans sprinter-app.js, qui seul connait sa position ; ici on ne tient
   * que l'horloge de l'impulsion, dont les trois lectures sont utiles — la
   * FORCE pour ce qui s'allume et s'eteint, l'AGE pour ce qui s'ouvre, et
   * celle des ECHOS, qui n'est pas la meme parce qu'ils ne coutent pas la
   * meme chose.
   *
   * ET DEUX GESTES FONT DEUX SIGNATURES. Un depart canon et une transition
   * parfaite ne se ressemblent pas — le premier est un declic sur un coup de
   * feu, le second une relance tenue en sortie de poussee — et ils
   * recevaient pourtant la meme image. La seconde recompense n'apprenait
   * alors rien de plus que la premiere : deux gestes differents, un seul
   * effet, et le joueur n'avait aucun moyen de lire lequel des deux venait de
   * tomber.
   *
   * LE DEPART GARDE LE HALO : l'onde qui s'ouvre sous ses appuis et l'aura
   * posee sur son buste, qui partent de la ligne au moment ou il la quitte.
   * LA TRANSITION Y AJOUTE L'IMAGE REMANENTE, les trois copies du coureur
   * derriere lui — elle recompense une relance, et une relance se raconte
   * par ce qu'on laisse derriere soi. Qui porte quoi se dit a l'armement,
   * voir `poussee` ; ce que la machine peut s'en payer reste decide ici.
   *
   * A QUEL PRIX, donc — et la reponse a ete mesuree sur le jeu publie plutot
   * que supposee, parce qu'une demi-journee a ete perdue a la supposer. Sur
   * trois cents millisecondes de course, une image ordinaire demande environ
   * deux cent cinquante remplissages. LE HALO EN AJOUTE DEUX : une ellipse au
   * sol et un degrade sur le buste. LES TROIS COPIES DU COUREUR EN AJOUTENT
   * QUATRE CENTS, soit a peu pres une image entiere de plus par image.
   *
   * Deux ordres de grandeur separent donc les deux moities de cet effet, et
   * une seule merite qu'on la refuse. LE HALO NE SE REFUSE PLUS A PERSONNE :
   * moins d'un pour cent d'une image, 0,85 s, au plus deux fois par course —
   * le retirer a l'appareil qui peine ne lui rend rien de mesurable et lui
   * prend sa recompense. Il l'a perdue le 19 septembre 2026 au matin et
   * retrouvee le soir ; entre les deux, un appareil retombe en SOBRE ne
   * recevait RIEN, ni au depart ni a la relance, et c'est exactement le
   * contraire de ce que ce paragraphe disait vouloir.
   *
   * LES COPIES, ELLES, SE NEGOCIENT : trois a PLEIN, deux a MOYEN, une en
   * SOBRE. Un tiers du prix se paie la ou le tout ne se payait pas, et une
   * copie derriere le coureur raconte deja une relance. Voir `echosCopies`.
   *
   * ET RIEN NE S'ETEINT PLUS SOUS LE JOUEUR. La mesure tombe PENDANT une
   * course — c'est une moyenne glissante sur les temps d'image, et le depart
   * est le moment le plus charge — si bien qu'une impulsion armee a PLEIN se
   * coupait en plein vol. Une recompense qui s'evapore a mi-chemin est pire
   * qu'une recompense absente. Ce que le niveau fait desormais pendant
   * l'impulsion, il le fait sans la rompre : il retire une copie, pas l'effet.
   */
  const POUSS_DUREE = 0.85;
  let poussT0 = -1e9, poussF = 0, poussEchos = true;

  /**
   * Arme le coup de vitesse. `force` vaut 1 pour un geste parfait.
   *
   * `echos` dit si CETTE impulsion-ci porte les trois copies du coureur. Ce
   * n'est pas une question de prix — le prix se regle plus bas, au niveau de
   * detail, et cette couche-ci ne le delegue a personne — mais de sens : le
   * depart canon se signe d'un halo, la transition parfaite d'un halo et
   * d'une image remanente. Seul l'appelant sait quel geste vient de tomber.
   *
   * Par defaut l'impulsion les porte, pour que `poussee(1)` continue de
   * vouloir dire « tout l'effet » : c'est l'appelant qui retire, jamais lui
   * qui ajoute, et un appel ecrit avant cette distinction garde son sens.
   */
  function poussee(force, echos) {
    poussF = clamp(force, 0, 1);
    poussEchos = echos !== false;
    poussT0 = performance.now() / 1000;
  }

  /**
   * L'age de l'impulsion : 0 au declenchement, 1 a la fin. C'est lui qu'il
   * faut pour une onde qui s'ouvre — la force, elle, monte puis retombe, et
   * une onde qui se retracte n'existe pas.
   *
   * L'horloge, et rien d'autre : le niveau ne se lit pas ici. Un age ne se
   * dessine pas tout seul, il accompagne une force — et celle-ci vaut zero
   * des que la machine ne suit plus, ce qui suffit a tout eteindre.
   */
  function agePoussee() {
    const t = performance.now() / 1000 - poussT0;
    if (t < 0 || t > POUSS_DUREE) return -1;
    return t / POUSS_DUREE;
  }

  /**
   * Ou en est l'impulsion : elle monte d'un trait et retombe doucement.
   *
   * LE NIVEAU NE SE LIT PAS ICI, ET C'EST UN RETOUR EN ARRIERE ASSUME. Le
   * halo a porte la regle des autres finitions — absent en SOBRE — pendant
   * une demi-journee, et c'etait une erreur de mesure autant que de jugement :
   * il coute DEUX REMPLISSAGES par image, une ellipse et un degrade, sur
   * environ deux cent cinquante qu'une image ordinaire demande. Moins d'un
   * pour cent, le temps de 0,85 s, au plus deux fois par course.
   *
   * Le retirer a l'appareil qui peine ne lui rend donc rien de mesurable, et
   * lui prend la seule chose que ce fichier existe pour donner : la preuve a
   * l'ecran qu'un geste vient d'etre reussi. Ce qui se paie ici, ce sont les
   * copies du coureur, et elles seules — voir `partEchos` et `echosCopies`.
   */
  function partPoussee() {
    const t = performance.now() / 1000 - poussT0;
    if (t < 0 || t > POUSS_DUREE) return 0;
    const u = t / POUSS_DUREE;
    return poussF * (u < 0.10 ? u / 0.10
                              : Math.pow(1 - (u - 0.10) / 0.90, 1.9));
  }

  /**
   * La meme impulsion, pour les copies du coureur — et zero sur une impulsion
   * qui ne les porte pas.
   *
   * UN SEUL REFUS, ET IL EST DE SENS, PAS DE PRIX : un depart canon ne
   * demande pas d'image remanente, meme sur un appareil qui la tiendrait sans
   * peine. Le prix, lui, ne se refuse plus — il se negocie, voir
   * `echosCopies` juste en dessous.
   */
  function partEchos() {
    return poussEchos ? partPoussee() : 0;
  }

  /**
   * COMBIEN DE COPIES L'APPAREIL PEUT S'EN PAYER : trois, deux, ou une.
   *
   * C'est ici que le niveau de detail se lit, et c'est la seule chose de cet
   * effet qui lui reponde encore. Les copies sont ce qu'il a de cher — chacune
   * redessine le coureur entier, facettes comprises, et les trois doublent a
   * peu pres le nombre de remplissages d'une image. Une seule en coute donc
   * le tiers.
   *
   * ET UN TIERS SE PAIE, LA OU LE TOUT NE SE PAYAIT PAS. Le refus net avait
   * ceci de faux qu'il rendait l'effet binaire au pire endroit : l'appareil
   * qui peine est celui a qui il faut le plus dire qu'il a bien joue, et il
   * etait le seul a ne rien recevoir. Une copie derriere le coureur raconte
   * deja une relance ; trois la racontent mieux, voila tout.
   *
   * Le nombre est decide ici plutot que chez l'appelant : le niveau de detail
   * est la decision de cette couche-ci, et sprinter-app.js n'a pas a
   * connaitre le prix de ce qu'il dessine. Il lui suffit de demander combien
   * il peut se payer.
   */
  function echosCopies() {
    return niveau >= PLEIN ? 3 : niveau >= MOYEN ? 2 : 1;
  }

  globalThis.RenduPremium = {
    get niveau() { return niveau; },
    set niveau(v) { niveau = clamp(v | 0, SOBRE, ULTRA); verrou = true; },
    get auto() { return !verrou; },
    get ultraPerdu() { return ultraPerdu; },
    /** Faut-il encore telecharger les images de l'ultra ? (chargement.ts) */
    get ultraAttendu() { return ultraAttendu && plafondJoueur === ULTRA; },
    get composeDAvance() { return composeDAvance; },
    set composeDAvance(t) { composeDAvance = +t || 0; },
    set auto(v) { verrou = !v; },
    ULTRA, PLEIN, MOYEN, SOBRE, DENSE,
    modePerformance, choixDuJoueur, mesurer, apporterUltra, dpr, brume, tonte, herbe, grain, occlusion, nappes, ombre,
    appui, depart, avancerPoussiere, dessinerPoussiere, viderPoussiere,
    avancerFlashs, dessinerFlashs, viderFlashs, rafale,
    vignette, poussee, partPoussee, agePoussee, partEchos, echosCopies,
  };
})();

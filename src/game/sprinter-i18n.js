/* -----------------------------------------------------------------------
   SPRINTER — textes en français et en anglais.
   Source unique : la version Python est générée à partir de ce fichier.
   ----------------------------------------------------------------------- */
(function (root) {
  'use strict';

  // ------------------------------------------------------------ interface
  const UI = {
    // ouverture et accueil
    ouverture_charge: ['Chargement', 'Loading'],
    races:        ['100 - 200 - 400 METRES', '100 - 200 - 400 METRES'],
    tagline:      ['six étapes, un seul chrono à battre',
                   'six stages, one clock to beat'],
    tap_start:    ["touche l'écran pour commencer", 'tap the screen to start'],
    // six_stages porte son propre separateur : reservee au rendu canvas, qui
    // concatene sans mise en forme. En HTML on prend six_stages_bare et on
    // pose le tiret soi-meme, sinon les deux separateurs se cumulent.
    six_stages:   ['   -   six étapes', '   -   six stages'],
    six_stages_bare: ['six étapes', 'six stages'],
    best_runs:    ['MEILLEURS PARCOURS', 'BEST RUNS'],
    no_run:       ["aucun parcours terminé pour l'instant", 'no run finished yet'],
    furthest:     ['étape la plus loin : ', 'furthest stage: '],
    of_six:       [' sur 6', ' of 6'],
    start:        ['COMMENCER', 'START'],
    sound:        ['son : ', 'sound: '],
    yes:          ['oui', 'yes'],
    no:           ['non', 'no'],

    // cinématiques
    rival:        ['LE COUREUR À BATTRE', 'THE ONE TO BEAT'],
    favourite:    ['Le favori', 'The favourite'],
    after_race:   ['APRÈS LA COURSE', 'AFTER THE RACE'],
    crowned:      ['SACRÉ INTERGALACTIQUE', 'INTERGALACTIC TITLE'],
    fastest_1:    ["L'ÊTRE LE PLUS RAPIDE", 'THE FASTEST BEING'],
    fastest_2:    ['DE TOUTES LES GALAXIES', 'IN EVERY GALAXY'],
    full_run_in:  ['parcours complet en ', 'full run in '],
    announced:    ['chrono annoncé : ', 'announced time: '],
    stage_up:     ['ÉTAPE ', 'STAGE '],
    six_cleared:  ['SIX ÉTAPES FRANCHIES', 'SIX STAGES CLEARED'],
    skip_now:     ['touche à nouveau pour passer', 'tap again to skip'],
    passer_fin:   ['PASSER', 'SKIP'],
    skip_twice:   ['touche deux fois pour passer', 'tap twice to skip'],

    // générique de fin de carrière
    ending_over:  ['GÉNÉRIQUE', 'END CREDITS'],
    ending_title: ['FIN DE CARRIÈRE', 'END OF CAREER'],
    ending_run:   ['LE PARCOURS', 'THE RUN'],
    ending_total: ['TOTAL', 'TOTAL'],
    ending_thanks:['merci d\'avoir couru', 'thank you for running'],
    ending_music: ['musique — Dance to the Rock', 'music — Dance to the Rock'],
    ending_end:   ['FIN', 'THE END'],

    // départ et phases de course
    reaction:     ['RÉACTION', 'REACTION'],
    react_top:    ['RÉACTION PARFAITE', 'PERFECT REACTION'],
    false_start:  ['PARTI TROP TÔT', 'WENT TOO EARLY'],
    wait_gun:     ['attends le signal', 'wait for the gun'],
    phase_drive:  ['POUSSÉE', 'DRIVE'],
    phase_trans:  ['TRANSITION', 'TRANSITION'],
    phase_max:    ['VITESSE MAX', 'TOP SPEED'],
    drive_hint:   ['installe ta cadence', 'settle your cadence'],
    trans_2:      ['TRANSITION PARFAITE', 'PERFECT TRANSITION'],
    trans_1:      ['BONNE TRANSITION', 'GOOD TRANSITION'],
    trans_0:      ['TRANSITION RATÉE', 'TRANSITION MISSED'],
    cadence_line: ['cadence : départ {d}/s   -   ensuite {c}/s   -   moyenne {m}/s',
                   'cadence: start {d}/s   -   then {c}/s   -   average {m}/s'],
    start_line:   ['départ : réaction {r} s   -   {g}',
                   'start: {r} s reaction   -   {g}'],
    no_start:     ['départ manqué', 'start missed'],

    // course
    stumble:      ['TU TRÉBUCHES', 'YOU STUMBLE'],
    to_beat:      ['à battre : ', 'to beat: '],
    // Un defi recu se court sans connaitre le chrono d'en face : on sait
    // contre qui, pas contre quoi.
    to_race:      ['tu cours contre ', 'you are racing '],
    // Les deux commandes du starter, dans les termes de la piste — ce sont
    // celles qu'il dit à haute voix, et l'écran ne peut pas en dire d'autres.
    ready:        ['À VOS MARQUES', 'ON YOUR MARKS'],
    get_set:      ['PRÊT', 'SET'],
    ecoute_pistolet: ['ÉCOUTE LE PISTOLET', 'LISTEN FOR THE GUN'],
    go:           ['PARTEZ', 'GO'],
    alternate:    ['alterne les deux touches', 'alternate the two buttons'],
    alternate_kb: ['alterne les deux flèches', 'alternate the two arrows'],
    // Le cassé sur la ligne (sprinter-core.js, CASSE) : les deux pouces glissent vers l'extérieur.
    casse_consigne:    ['écarte les deux pouces : casse sur la ligne', 'slide both thumbs out: dip at the line'],
    casse_consigne_kb: ['flèche du bas : casse sur la ligne', 'down arrow: dip at the line'],
    casse_consigne_pad: ['A ou croix bas : casse sur la ligne', 'A or d-pad down: dip at the line'],
    casse_parfait:     ['CASSÉ PARFAIT', 'PERFECT DIP'],
    casse_bon:         ['BON CASSÉ', 'GOOD DIP'],
    casse_tot:         ['CASSÉ TROP TÔT', 'DIPPED TOO EARLY'],
    casse_tard:        ['CASSÉ TROP TARD', 'DIPPED TOO LATE'],
    casse_gagne:       ['gagné {s} s', '{s} s gained'],
    casse_perdu:       ['perdu {s} s', '{s} s lost'],
    // Le peloton du 400 m en salle (piste-salle.js, PELOTON et COUDE).
    coude_consigne:    ['glisse un pouce vers le haut : coup de coude', 'slide a thumb up: elbow'],
    coude_consigne_kb: ['flèche du haut : coup de coude', 'up arrow: elbow'],
    coude_consigne_pad: ['Y ou croix haut : coup de coude', 'Y or d-pad up: elbow'],
    enferme_consigne:  ['enfermé : pouce droit vers la droite, couloir 2', 'boxed in: right thumb out, lane 2'],
    enferme_consigne_kb: ['enfermé : touche C, couloir 2', 'boxed in: C key, lane 2'],
    enferme_consigne_pad: ['enfermé : clic du stick, couloir 2', 'boxed in: click a stick, lane 2'],
    coude_donne:       ['COUP DE COUDE', 'ELBOW'],
    coude_recu:        ['TU PRENDS UN COUP', 'YOU TAKE A HIT'],
    coude_vide:        ['DANS LE VIDE', 'INTO THIN AIR'],
    enferme:           ['ENFERMÉ', 'BOXED IN'],
    couloir_2:         ['COULOIR 2', 'LANE 2'],
    couloir_1:         ['RETOUR À LA CORDE', 'BACK TO THE RAIL'],
    you:          ['TOI', 'YOU'],
    opponent:     ['ADVERSAIRE', 'RIVAL'],
    depart:       ['DÉPART', 'START'],
    arrivee:      ['ARRIVÉE', 'FINISH'],

    // résultats
    stage_done:   ['ÉTAPE {n} FRANCHIE', 'STAGE {n} CLEARED'],
    first_in:     ['1re place en ', '1st place in '],
    total_of:     [' s   -   cumul ', ' s   -   total '],
    place:        ['{o} PLACE', '{o} PLACE'],
    dnf:          ['abandon', 'did not finish'],
    unfinished:   ['non terminé', 'unfinished'],
    race_again:   ['RECOMMENCER ?', 'RACE AGAIN?'],
    // Les BENBEDOLLARS et le Continue (game/pieces.ts). {n} est un montant.
    pieces_solde:      ['{n} B$', 'B${n}'],
    pieces_continuer:  ['CONTINUER · {n}', 'CONTINUE · {n}'],
    pieces_revanche:   ['REVANCHE · {n}', 'REMATCH · {n}'],
    pieces_reprendre:  ['Reprendre à : {etape}', 'Resume at: {etape}'],
    pieces_manque:     ['Il te manque {n} BENBEDOLLARS', 'You need {n} more BENBEDOLLARS'],
    pieces_gagner:     ['Gagne-les en duel, à l’Objectif du jour et en championnat', 'Earn them in duels, Daily Goals and championships'],
    pieces_epuise:     ['Plus de Continue pour cette carrière', 'No Continue left for this career'],
    pieces_nom:        ['Réserve ton nom pour gagner des BENBEDOLLARS', 'Claim your name to earn BENBEDOLLARS'],
    pieces_reseau:     ['Serveur injoignable, réessaie', 'Server unreachable, try again'],
    pieces_zero:       ['OU REPARTIR DE ZÉRO ?', 'OR START OVER?'],
    pub_continuer:     ['REGARDER UNE PUB · CONTINUER', 'WATCH AN AD · CONTINUE'],
    pub_charge:        ['PUB EN COURS…', 'LOADING AD…'],
    pub_rate:          ['Pas de pub pour l’instant, réessaie', 'No ad right now, try again'],
    pub_revanche:      ['REGARDER UNE PUB · REVANCHE', 'WATCH AN AD · REMATCH'],
    pieces_hors_rang:  ['Carrière reprise : hors classement des parcours', 'Resumed career: not in the career ranking'],
    pieces_carriere:   ['+{n} BENBEDOLLARS pour cette carrière', '+{n} BENBEDOLLARS for this career'],
    pieces_double:     ['REGARDER UNE PUB · ×2 BENBEDOLLARS', 'WATCH AN AD · ×2 BENBEDOLLARS'],
    pieces_double_offert: ['DOUBLER MES BENBEDOLLARS', 'DOUBLE MY BENBEDOLLARS'],
    pieces_doublees:   ['Doublé ! +{n} BENBEDOLLARS', 'Doubled! +{n} BENBEDOLLARS'],
    pieces_double_rien: ['Plafond du jour atteint : rien à doubler', 'Daily limit reached: nothing to double'],
    next_stage:   ['ÉTAPE {n}', 'STAGE {n}'],
    home:         ['ACCUEIL', 'HOME'],
    replay:       ['REJOUER', 'PLAY AGAIN'],
    run_done:     ['PARCOURS TERMINÉ', 'RUN COMPLETE'],

    // Le record personnel. Il existait depuis toujours dans `G.runs` et n'etait
    // nomme nulle part : l'accueil affichait une liste de chronos dont le
    // premier se trouvait etre le meilleur, sans le dire. Ce qu'on ne nomme
    // pas ne se bat pas.
    pb_label:     ['RECORD', 'BEST'],
    pb_mine:      ['ton record', 'your best'],
    pb_new:       ['NOUVEAU RECORD', 'NEW PERSONAL BEST'],
    pb_gain:      ['{n} s repris à ton record', '{n} s off your best'],
    pb_short:     ['il te manque {n} s', '{n} s short'],
    pb_first:     ['premier chrono sur cette épreuve', 'first time on this event'],
    pb_rank:      ['{o} au classement', '{o} overall'],

    // L'Objectif du jour : la revanche, et le micro-conseil.
    // Le conseil ne sert qu'apres trois echecs, et il porte sur CE qui vient
    // de se passer — repeter le meme ecran une quatrieme fois ne fait revenir
    // personne.
    // Les etiquettes qui manquaient. Celles qui existaient deja — obj_titre,
    // obj_cible, obj_reste, obj_valide, obj_points — sont plus bas, avec le
    // reste du decor de l'objectif, et NE SONT PAS REDEFINIES ici : une clef
    // ecrite deux fois dans le meme dictionnaire ne previent pas, elle prend
    // silencieusement la derniere valeur. La carte du defi a affiche « il te
    // manque 239 centiemes » a la place de « 239 min avant la fin » avant que
    // le harnais ne compte les doublons.
    obj_revanche:   ['REVANCHE', 'RUN IT BACK'],
    // Le meme bouton, quand l'objectif est deja pris. « Revanche » n'a plus de
    // sens pour qui vient de gagner, et les tentatives restent illimitees :
    // l'or est encore devant.
    obj_encore:     ['ENCORE MIEUX', 'GO BETTER'],
    obj_manque:     ['il te manque {n} s', '{n} s short'],
    obj_meilleur:   ['meilleur de la session', 'best this session'],
    obj_a_passer:   ['à passer', 'to beat'],
    obj_minutes:    ['{n} min avant la fin', '{n} min left'],
    obj_bonus:      ['encore {n} course avant le bonus', '{n} more run for the bonus'],
    obj_bonus_n:    ['encore {n} courses avant le bonus', '{n} more runs for the bonus'],
    obj_bonus_pris: ['bonus de persévérance acquis', 'perseverance bonus earned'],
    obj_quitter:    ['plus tard', 'later'],
    obj_lancer:     ['COURIR LE DÉFI', 'RUN THE CHALLENGE'],
    obj_courir:     ['COURIR', 'RUN'],
    obj_a_battre:   ['à battre', 'to beat'],
    obj_reussi:     ['réussi', 'cleared'],
    obj_distance:   ['distance', 'distance'],
    obj_fini:       ['créneau terminé', 'window closed'],
    obj_conseil:    ['UN DÉTAIL', 'ONE DETAIL'],
    obj_rythme:     ['RAPPELS DU DÉFI', 'CHALLENGE REMINDERS'],
    obj_rythme_2:   ['deux par jour', 'twice a day'],
    obj_rythme_1:   ['une par jour', 'once a day'],
    obj_rythme_auto:['réduit à une : les dernières n’ont pas été ouvertes',
                     'reduced to one: the last few went unopened'],
    // Les quatre conseils. Chacun designe une chose mesurée sur la course
    // qu'on vient de courir, jamais un encouragement general.
    obj_c_depart:   ['tu perds {n} s au départ. Le départ se joue avant, pas après.',
                     'you lose {n} s at the start. The start is won before it, not after.'],
    obj_c_trans:    ['ta transition casse le rythme. Accélère la cadence AVANT la sortie de poussée.',
                     'your transition breaks the rhythm. Raise the cadence BEFORE the drive ends.'],
    obj_c_chute:    ['tu répètes la même touche. Alterne franchement : deux fois à gauche coûte plus qu\u2019un temps de retard.',
                     'you repeat the same key. Alternate cleanly: two lefts cost more than a slow beat.'],
    obj_c_faux:     ['faux départ. Attends le départ — la réaction se joue en trois centièmes.',
                     'false start. Wait for the start — reaction is decided in three hundredths.'],
    obj_c_proche:   ['il ne manque que {n} s. C\u2019est une foulée mieux tenue, pas une autre course.',
                     'only {n} s to find. That is one better stride, not another race.'],
    // Les deux conseils des haies. Les mots sont ceux du tutoriel et du
    // bandeau de course — la jauge, la cadence juste, le rythme casse — pour
    // que le joueur reconnaisse ce qu'on lui a deja montre.
    obj_c_percute:  ['tu as percuté une haie faute d’appel : elle t’a coupé quatre dixièmes de ta vitesse. Appuie quand la jauge est pleine.',
                     'you hit a hurdle without taking off: it cut four tenths of your speed. Press when the gauge is full.'],
    obj_c_percute_n:['tu as percuté {n} haies faute d’appel, et chacune t’a coupé quatre dixièmes de ta vitesse. Appuie quand la jauge est pleine.',
                     'you hit {n} hurdles without taking off, and each one cut four tenths of your speed. Press when the gauge is full.'],
    obj_c_cadence:  ['ton rythme a cassé entre deux haies. La cadence juste, pas la plus rapide : ni plus vite, ni plus lent.',
                     'your rhythm broke between two hurdles. The right cadence, not the fastest: no faster, no slower.'],
    obj_c_cadence_n:['ton rythme a cassé {n} fois entre les haies. La cadence juste, pas la plus rapide : ni plus vite, ni plus lent.',
                     'your rhythm broke {n} times between hurdles. The right cadence, not the fastest: no faster, no slower.'],
    six_in:       ['six étapes franchies en ', 'six stages cleared in '],
    stage_low:    ['étape ', 'stage '],

    // badges
    new_record:   ['NOUVEAU RECORD', 'NEW RECORD'],
    top3:         ['TOP 3', 'TOP 3'],
    top10:        ['TOP 10', 'TOP 10'],
    best_run:     ['MEILLEUR PARCOURS', 'BEST RUN'],
    top3_runs:    ['TOP 3 DES PARCOURS', 'TOP 3 RUNS'],
    top10_runs:   ['TOP 10 DES PARCOURS', 'TOP 10 RUNS'],

    // classement mondial
    top500:          ['TOP 500 - ALL TIME', 'TOP 500 - ALL TIME'],
    your_name:       ['ton nom', 'your name'],
    save_score:      ['ENREGISTRER MON CHRONO', 'SAVE MY TIME'],
    saving_score:    ['envoi en cours...', 'sending...'],
    score_saved:     ['classé {r}e sur le TOP 500 mondial', 'ranked {r} on the world TOP 500'],
    score_save_fail: ["échec de l'envoi, réessaie plus tard", 'failed to send, try again later'],
    // Le nom appartient à un autre appareil. Ce refus-là ne passera pas avec
    // le temps : il ne doit donc jamais emprunter les mots d'une panne réseau.
    score_name_taken:['ce nom est réservé à un autre appareil',
                      'this name belongs to another device'],
    score_taken_help:['prends-en un autre, ou relie cet appareil à ton nom dans MES COURSES avec ton code de récupération',
                      'pick another, or link this device to your name in MY RACES with your recovery code'],
    view_top500:     ['VOIR LE TOP 500', 'VIEW TOP 500'],
    // Sur un bouton, « VOIR LE » ne dit rien que le bouton ne dise deja.
    top500_court:    ['TOP 500', 'TOP 500'],
    close:           ['FERMER', 'CLOSE'],
    loading_ranks:   ['chargement du classement...', 'loading rankings...'],
    empty_top500:    ['aucun chrono enregistré pour le moment', 'no times recorded yet'],
    your_rank:       ['TON RANG : {r}', 'YOUR RANK: {r}'],
    outside_top500:  ['hors du top 500', 'outside the top 500'],
    edit_name:       ['MODIFIER LE NOM', 'EDIT NAME'],
    best_split_short:['meilleure étape :', 'best stage:'],
    top500_sub:      ['meilleur chrono sur une course', 'best time on a single race'],
    cat_race:        ['PAR COURSE', 'BY RACE'],
    cat_run:         ['PARCOURS', 'FULL RUN'],
    cat_mine:        ['MES COURSES', 'MY RACES'],
    lb_salle:        ['EN SALLE', 'INDOOR'],
    cat_nations:     ['NATIONS', 'NATIONS'],
    cat_records:     ['RECORDS', 'RECORDS'],
    cat_mine_sub:    ['toutes tes courses', 'every race you ran'],
    mine_empty:      ['aucune course sur cette épreuve pour l’instant',
                      'no race on this event yet'],
    mine_count:      ['{n} courses — meilleure : {s} s', '{n} races — best: {s} s'],
    mine_note:       ['Le TOP 500 ne retient que ton meilleur chrono par épreuve ; cet historique garde tout. Réserve ton nom pour le retrouver sur tes autres appareils.',
                      'The TOP 500 keeps only your best time per event; this history keeps everything. Reserve your name to find it on your other devices.'],
    // classement des duels
    duel_title:      ['CLASSEMENT DES DUELS', 'DUEL RANKING'],
    duel_sub:        ['défis lancés et défis relevés', 'challenges sent and answered'],
    duel_open:       ['VOIR LE CLASSEMENT DES DUELS', 'VIEW DUEL RANKING'],
    duel_rules_init: ['DÉFI LANCÉ', 'CHALLENGE SENT'],
    duel_rules_recv: ['DÉFI RELEVÉ', 'CHALLENGE ANSWERED'],
    duel_rules_line: ['victoire {v}   ·   défaite {d}   ·   nul {n}',
                      'win {v}   ·   loss {d}   ·   draw {n}'],
    duel_rules_all:  ['tous les duels comptent, lancés comme relevés',
                      'every duel counts, sent or answered'],
    duel_rules_why:  ['lancer un défi, c’est montrer son chrono le premier',
                      'sending a challenge means showing your time first'],
    duel_counts:     ['{l} lancés · {r} relevés', '{l} sent · {r} answered'],
    // Le selecteur de discipline du classement des duels. « SUR » et pas
    // « CHOISIS » : l'epreuve est deja posee — celle qu'on vient de courir, ou
    // le 100 m — et la ligne dit sur quoi part le duel, elle ne reclame rien.
    //
    // Elle dit deux choses depuis que les niveaux ne sont plus partages : le
    // classement qu'on lit, et le duel qui partira. Ce sont les deux faces du
    // meme choix, et les separer en deux selecteurs demanderait de choisir
    // deux fois la meme distance.
    duel_sur:        ['LE CLASSEMENT ET LE DUEL, SUR', 'RANKING AND DUEL ON'],
    // identite du joueur, sur l'accueil
    name_set:        ['CHOISIS TON NOM', 'PICK YOUR NAME'],
    name_title:      ['TON NOM', 'YOUR NAME'],
    name_why:        ['c’est lui qui apparaît au TOP 500, sur tes défis et dans les duels',
                      'this is what shows on the TOP 500, on your challenges and in duels'],
    name_save:       ['ENREGISTRER', 'SAVE'],
    name_saved:      ['ENREGISTRÉ', 'SAVED'],
    name_taken:      ['ce nom est déjà pris par quelqu’un d’autre', 'that name is already taken'],
    // Le nom est bien le sien, mais pas sur CET appareil : ses courses partent
    // sans lui. Voir src/game/identity.ts — le serveur le signale par
    // `nom_refuse` a chaque course.
    name_wall:       ['ce nom n’est pas à cet appareil — tes courses ne comptent pas pour toi. touche pour le relier',
                      'this name isn’t linked to this device — your races don’t count for you. tap to link it'],
    name_code:       ['TON CODE DE RÉCUPÉRATION', 'YOUR RECOVERY CODE'],
    // La nationalite. OPTIONNELLE, et elle le reste : un joueur sans drapeau
    // court, se classe et gagne exactement comme les autres. Elle ne sert qu'a
    // une chose — savoir dans quel championnat national il se presente — et
    // cette chose-la n'existe pas encore pour les joueurs de la vraie version.
    // Rien dans le jeu ne doit donner l'impression qu'il manque quelque chose
    // a celui qui n'en pose pas.
    pays_title:      ['TA NATIONALITÉ', 'YOUR NATIONALITY'],
    pays_opt:        ['une seule fois', 'once only'],
    pays_aucun:      ['tape le nom de ton pays', 'type your country'],
    // Ce que la nationalite engage, dit AVANT le geste et non apres.
    pays_why:        ['sans choix de ta part, tu cours pour le pays d’où tu te connectes — un choix, lui, ne se change plus',
                      'if you don’t choose, you run for the country you connect from — a choice cannot be changed'],
    pays_vu:         ['sans choix de ta part, tu cours pour {pays} (le pays de ta connexion)',
                      'if you don’t choose, you run for {pays} (where you connect from)'],
    pays_save:       ['CHOISIR', 'CHOOSE'],
    pays_confirm:    ['Courir pour {pays} ?\n\nCe choix est définitif : il décide du championnat national où tu te présentes, et il ne se change plus.',
                      'Run for {pays}?\n\nThis is final: it decides which national championship you enter, and it cannot be changed.'],
    pays_fige:       ['définitif', 'final'],
    pays_on:         ['tu cours pour ce pays — ton drapeau accompagne ton nom au championnat',
                      'you run for this country — your flag follows your name at the championship'],
    pays_deja:       ['ta nationalité est déjà choisie — pour en changer, fais une demande',
                      'your nationality is already chosen — to change it, send a request'],
    // La demande de changement : la seule porte apres un choix, tranchee par
    // l'administration.
    pays_dem_ouvrir: ['demander un changement', 'request a change'],
    pays_dem_envoi:  ['ENVOYER', 'SEND'],
    pays_dem_confirm:['Demander à courir pour {pays} ?\n\nTa nationalité ne change pas tout de suite : la demande sera examinée. Si elle est acceptée, tu ne pourras plus en changer.',
                      'Ask to run for {pays}?\n\nYour nationality does not change right away: the request will be reviewed. Once accepted, you cannot change again.'],
    pays_dem_attente:['demande envoyée pour {pays} — en attente de validation',
                      'request sent for {pays} — waiting for review'],
    pays_dem_refus:  ['ta demande pour {pays} a été refusée', 'your request for {pays} was declined'],
    pays_dem_fait:   ['tu as déjà utilisé ton changement de nationalité', 'you have already used your nationality change'],
    pays_dem_bad:    ['la demande n’est pas partie — réessaie', 'the request did not go through — try again'],
    pays_first:      ['enregistre d’abord ton nom', 'save your name first'],
    pays_bad:        ['pays invalide', 'invalid country'],
    insta_title:     ['TON INSTAGRAM', 'YOUR INSTAGRAM'],
    insta_ph:        ['ton pseudo, avec ou sans le @', 'your handle, with or without the @'],
    insta_why:       ['ton profil devient visitable depuis le TOP 500 et tes défis',
                      'your profile becomes reachable from the TOP 500 and your challenges'],
    insta_note:      ['déclaré par toi, non vérifié — Instagram ne permet plus de vraie connexion pour un compte personnel',
                      'declared by you, unverified — Instagram no longer allows a real login for a personal account'],
    insta_link:      ['LIER MON COMPTE', 'LINK MY ACCOUNT'],
    insta_linked:    ['COMPTE LIÉ', 'ACCOUNT LINKED'],
    insta_unlink:    ['DÉLIER', 'UNLINK'],
    insta_on:        ['ton profil est visible depuis le TOP 500 — touche-le pour l’ouvrir',
                      'your profile shows on the TOP 500 — tap it to open'],
    insta_gone:      ['compte délié, ton profil n’apparaît plus nulle part',
                      'account unlinked, your profile no longer shows anywhere'],
    insta_bad:       ['pseudo invalide — ton @pseudo ou le lien de ton profil',
                      'invalid handle — your @handle or your profile link'],
    insta_first:     ['enregistre d’abord ton nom', 'save your name first'],
    insta_notyours:  ['ce nom ne t’appartient pas sur cet appareil', 'this name is not yours on this device'],
    insta_visit:     ['voir le profil Instagram de {n}', 'view {n}’s Instagram profile'],
    name_code_why:   ['note-le : il te rend ton nom et tes courses sur un autre téléphone',
                      'write it down: it restores your name and races on another phone'],

    // LA BIENVENUE : la meme fenetre d'identite, mais un pas a la fois, au
    // premier lancement. Les titres tiennent en deux mots et les sous-titres
    // en une ligne — c'est un joueur qui n'a pas encore couru, et qui n'est
    // pas venu lire.
    bienvenue_titre: ['BIENVENUE', 'WELCOME'],
    // La sortie du premier pas, avant d'avoir rien pose : « plus plus tard »,
    // pas « passer », parce qu'a ce moment-la on repousse la fenetre entiere.
    bienvenue_plus:  ['PLUS TARD', 'LATER'],
    // Le dernier pas, et le mot qui rend la piste.
    bienvenue_go:    ['À LA PISTE', 'TO THE TRACK'],
    bv_suite:        ['CONTINUER', 'CONTINUE'],
    bv_passer:       ['PASSER', 'SKIP'],
    bv_nom_t:        ['TON NOM', 'YOUR NAME'],
    // Apres la premiere course (game/premiers-pas.ts) : le nom se demande sur
    // un chrono qui existe deja, pas sur une promesse.
    bv_chrono_t:     ['METS TON NOM SUR CE CHRONO', 'PUT YOUR NAME ON THIS TIME'],
    bv_chrono_s:     ['sans nom, il ne compte nulle part : ni au TOP 500, ni dans les duels',
                      'without a name it counts nowhere: not on the TOP 500, not in duels'],
    bv_nom_s:        ['il apparaît au TOP 500, sur tes défis et dans les duels',
                      'it shows on the TOP 500, on your challenges and in duels'],
    bv_pays_t:       ['TON PAYS', 'YOUR COUNTRY'],
    bv_pays_s:       ['facultatif — sans choix, c’est le pays de ta connexion ; un choix est définitif',
                      'optional — if you skip it, it’s where you connect from; a choice is final'],
    bv_insta_t:      ['TON INSTAGRAM', 'YOUR INSTAGRAM'],
    bv_insta_s:      ['facultatif — ton profil devient visitable depuis le TOP 500',
                      'optional — your profile becomes reachable from the TOP 500'],
    // visite du jeu
    tour_open:       ['DÉCOUVRIR LE JEU', 'TAKE THE TOUR'],
    tour_1_t:        ['ALTERNE', 'ALTERNATE'],
    tour_1_s:        ['gauche, droite, gauche. C’est toute la course.',
                      'left, right, left. That is the whole race.'],
    tour_2_t:        ['LA CARRIÈRE', 'THE CAREER'],
    tour_2_s:        ['six étapes, de la cour d’école à l’intergalactique',
                      'six stages, from the schoolyard to the intergalactic final'],
    tour_3_t:        ['LE TOP 500', 'THE TOP 500'],
    tour_3_s:        ['ton chrono contre le monde entier', 'your time against the whole world'],
    tour_4_t:        ['LE FANTÔME', 'THE GHOST'],
    tour_4_s:        ['envoie ta course à un ami — il court contre toi',
                      'send your race to a friend — they run against you'],
    tour_5_t:        ['EN DIRECT', 'LIVE'],
    tour_5_s:        ['même départ, chacun son téléphone',
                      'same start, each on your own phone'],
    tour_play:       ['JE JOUE', 'LET ME PLAY'],
    // tutoriel one shot
    os_tuto_open:    ['À QUOI SERT CE MODE', 'WHAT THIS MODE IS FOR'],
    os_tuto_1_t:     ['CHOISIS TES COURSES', 'PICK YOUR EVENTS'],
    os_tuto_2_t:     ['UNE SEULE FOIS', 'ONE RUN ONLY'],
    os_tuto_3_t:     ['TON CHRONO COMPTE', 'YOUR TIME COUNTS'],
    os_tuto_1_s:     ['une, deux ou les trois', 'one, two or all three'],
    os_tuto_2_s:     ['pas de reprise, pas d’élimination', 'no retry, no elimination'],
    os_tuto_3_s:     ['TOP 500, et défiable par un ami', 'TOP 500, and a friend can take it on'],
    os_tuto_go:      ['LANCER UN ONE SHOT', 'START A ONE SHOT'],
    // tutoriel — on montre le geste, on ne le raconte pas
    tuto_ask_t:      ['PREMIÈRE COURSE', 'FIRST RACE'],
    tuto_ask_s:      ['toutes les bases, en jouant', 'all the basics, by playing'],
    tuto_ask_yes:    ['APPRENDRE LE GESTE', 'LEARN THE GESTURE'],
    tuto_ask_no:     ['JE COURS TOUT DE SUITE', 'LET ME RUN'],
    tuto_watch:      ['REGARDE', 'WATCH'],
    tuto_your_turn:  ['À TOI', 'YOUR TURN'],
    tuto_1_t:        ['ALTERNE', 'ALTERNATE'],
    tuto_2_t:        ['AU SIGNAL', 'ON THE GUN'],
    tuto_3_t:        ['LARGE, PUIS SERRÉ', 'WIDE, THEN TIGHT'],
    // UNE LIGNE PAR ÉTAPE, et une seule. Le tutoriel se joue maintenant
    // sur la piste : ce qui se voit — le pied qui se croise, le coureur
    // qui part — ne s'écrit pas. Ne reste que ce qu'aucune image ne dit.
    tuto_1_s:        ['une touche puis l’autre, jamais deux fois la même',
                      'one pad then the other, never twice the same'],
    tuto_2_s:        ['ne pars pas avant le coup de feu',
                      'don’t go before the gun'],
    tuto_3_s:        ['pars large, resserre à chaque appui, puis tiens',
                      'start wide, tighten every step, then hold'],
    tuto_v_croise:   ['TU T’ES PRIS LES PIEDS', 'YOU TRIPPED'],
    tuto_v_early:    ['TROP TÔT', 'TOO EARLY'],
    tuto_v_late:     ['trop tard', 'too late'],
    tuto_v_perfect:  ['PARFAIT', 'PERFECT'],
    tuto_v_good:     ['BIEN', 'GOOD'],
    tuto_v_slow:     ['PAS ASSEZ RAPIDE', 'NOT FAST ENOUGH'],
    // Le coach de la toute premiere course (CoachPremiereCourse.tsx).
    coach_attends:   ['ATTENDS LE PISTOLET…', 'WAIT FOR THE GUN…'],
    coach_alterne:   ['puis tape gauche, droite, gauche… sans t’arrêter',
                      'then tap left, right, left… and don’t stop'],
    coach_gauche:    ['GAUCHE', 'LEFT'],
    coach_droite:    ['DROITE', 'RIGHT'],
    coach_faute:     ['ALTERNE !', 'ALTERNATE!'],
    coach_vite:      ['PLUS VITE !', 'FASTER!'],
    // Un joueur qui a reinstalle le jeu n'a pas a refaire ses premiers pas.
    coach_deja_joue: ['J’AI DÉJÀ JOUÉ', 'I’VE PLAYED BEFORE'],
    profil_motif:    ['Tape ton nom, puis le code de récupération reçu en le réservant : ta progression revient avec.',
                      'Type your name, then the recovery code you got when you claimed it: your progress comes back with it.'],
    profil_repris:   ['Ta progression est revenue', 'Your progress is back'],
    profil_repris_s: ['Carrière, Légende et vestiaire retrouvés depuis ton autre appareil.',
                      'Career, Legend and locker restored from your other device.'],
    tuto_v_flat:     ['RYTHME PLAT', 'FLAT RHYTHM'],
    tuto_replay_demo:['revoir', 'watch again'],
    tuto_again:      ['ENCORE', 'AGAIN'],
    tuto_next:       ['SUITE', 'NEXT'],
    tuto_done_t:     ['À TOI DE COURIR', 'YOUR TURN TO RUN'],
    tuto_start:      ['COMMENCER', 'START'],
    tuto_replay:     ['revoir le tutoriel', 'watch again'],
    tuto_skip:       ['passer', 'skip'],
    tuto_open:       ['COMMENT ON JOUE', 'HOW TO PLAY'],
    // tutoriel des haies — meme patron, trois gestes qui ne sont pas ceux de
    // Sprinter. Deux mots par titre : ce qu'on peut montrer ne s'ecrit pas.
    tutoh_ask_t:     ['PREMIÈRE HAIE', 'FIRST HURDLE'],
    tutoh_ask_s:     ['le geste n’est pas celui de Sprinter', 'the gesture is not Sprinter’s'],
    tutoh_ask_yes:   ['APPRENDRE LA HAIE', 'LEARN THE HURDLE'],
    tutoh_1_t:       ['L’APPEL', 'THE TAKE-OFF'],
    tutoh_2_t:       ['LE CISEAU', 'THE SCISSOR'],
    tutoh_3_t:       ['LA CADENCE JUSTE', 'THE RIGHT CADENCE'],
    // Une ligne par etape, et une seule. Le tutoriel de Sprinter n'en a pas —
    // « ce qu'on peut montrer ne s'ecrit pas » — mais les haies demandent un
    // geste que personne n'a jamais fait dans ce jeu : appuyer, TENIR,
    // relacher. Sans la ligne, le joueur tape, et taper ne passe pas une haie.
    tutoh_1_s:       ['appuie quand la jauge est pleine',
                      'press when the gauge is full'],
    tutoh_2_s:       ['garde le pouce — relâche quand elle se remplit à nouveau',
                      'hold your thumb — release when it fills again'],
    tutoh_3_s:       ['ni plus vite, ni plus lent',
                      'no faster, no slower'],
    tutoh_4_t:       ['LA RELANCE', 'REBUILDING'],
    tutoh_4_s:       ['une réception ratée te coupe la vitesse — reprends-la en courant',
                      'a bad landing cuts your speed — you run it back'],
    // Ce qu'on dit a celui qui tape au lieu de tenir. C'est la faute la plus
    // frequente, parce que c'est le geste de Sprinter.
    tutoh_tenir:     ['tenir, pas taper', 'hold, don’t tap'],
    // « Tu haches » et « tu t'etires » plutot que « trop vite » et « trop
    // lent » : le joueur doit savoir ce qui arrive a sa foulee, pas seulement
    // dans quel sens corriger.
    // Les trois paliers du tutoriel. On nomme aussi le dernier : savoir
    // qu'on vient de tenir le geste a la vitesse de la course fait partie
    // de ce que le tutoriel enseigne.
    tutoh_ralenti:   ['AU RALENTI', 'SLOWED DOWN'],
    tutoh_mi_vitesse: ['À MI-VITESSE', 'HALF SPEED'],
    tutoh_vitesse_vraie: ['VITESSE RÉELLE', 'FULL SPEED'],
    tutoh_c_juste:   ['CADENCE JUSTE', 'RIGHT CADENCE'],
    tutoh_c_hache:   ['TU HACHES', 'YOU’RE CHOPPING'],
    tutoh_c_etire:   ['TU T’ÉTIRES', 'YOU’RE REACHING'],
    tutoh_open:      ['COMMENT ON PASSE UNE HAIE', 'HOW TO CLEAR A HURDLE'],
    contact:         ['NOUS CONTACTER', 'CONTACT US'],
    // course en direct
    live_title:      ['COURSE EN DIRECT', 'LIVE RACE'],
    live_desc:       ['vous prenez le même départ, chacun sur son téléphone — pas de fantôme, personne ne sait qui gagne',
                      'you both take the same start, each on your own phone — no ghost, nobody knows who wins'],
    live_create:     ['OUVRIR UNE PISTE', 'OPEN A TRACK'],
    live_join:       ['REJOINDRE', 'JOIN'],
    live_or:         ['ou', 'or'],
    live_room:       ['PISTE OUVERTE', 'TRACK OPEN'],
    // Plusieurs distances sur une piste : enchainees, au cumul des chronos.
    live_programme:  ['{n} distances enchaînées, un départ pour chacune — le cumul des chronos classe',
                      '{n} distances back to back, a start for each — the total time ranks'],
    live_programme_aide: ['touche plusieurs distances pour les enchaîner ({n} au plus)',
                      'tap several distances to run them back to back (up to {n})'],
    // Partir sans attendre les couloirs vides : l'hote ramene la piste aux presents.
    live_partir_a:   ['PARTIR À {n} SANS ATTENDRE', 'START WITH {n} NOW'],
    live_partir_a_aide: ['les couloirs vides sont retirés — la course part dès que chacun est prêt',
                      'empty lanes are removed — the race starts once everyone is ready'],
    live_partir_a_duel: ['à deux, le tournoi devient un duel — il part dès que l’autre est prêt',
                      'with two, the tournament becomes a duel — it starts once the other is ready'],
    live_partir_a_invite: ['l’hôte peut lancer la course à {n} sans attendre les couloirs vides',
                      'the host can start the race with {n} without waiting for empty lanes'],
    live_abandon_serie: ['abandonner la série', 'give up the series'],
    live_entre_etapes: ['la distance suivante part pour tout le monde en même temps, dès que les autres ont franchi la ligne',
                      'the next distance starts for everyone at once, as soon as the others have crossed the line'],
    live_waiting:    ['envoie ce code — la course part quand les {n} couloirs sont pris',
                      'send this code — the race starts once all {n} lanes are taken'],
    live_ready:      ['PRÊT', 'READY'],
    live_notready:   ['PAS ENCORE', 'NOT YET'],
    // Le numero du couloir est dessine a cote : la phrase n'a plus a le
    // repeter, elle dit seulement ce qui manque.
    live_empty_seat: ['libre — en attente d’un coureur', 'free — waiting for a runner'],
    live_go:         ['JE SUIS PRÊT', 'I AM READY'],
    live_unready:    ['ANNULER', 'CANCEL'],
    live_leave:      ['quitter la piste', 'leave the track'],
    live_none:       ['aucune piste sous ce code', 'no track under that code'],
    live_full:       ['cette piste est déjà complète', 'that track is already full'],
    live_gone:       ['ton adversaire a quitté la piste', 'your opponent left the track'],
    live_closed:     ['la liaison a été coupée', 'the connection dropped'],
    live_invite:     ['Je t’attends sur la piste. Code {c} — {l}',
                      'I am waiting for you on the track. Code {c} — {l}'],
    // La revanche : meme salle, meme code, et seulement si tout le monde dit
    // oui. La salle remet chacun a « pas pret » a chaque verdict.
    live_revanche:   ['REVANCHE', 'REMATCH'],
    live_coupee:     ['la piste s’est refermée — même code, mêmes couloirs, même distance : rouvre-la, les autres te rejoindront',
                      'the track closed — same code, same lanes, same distance: reopen it and the others will join you'],
    live_rouvrir:    ['ROUVRIR LA PISTE', 'REOPEN THE TRACK'],
    live_rev_titre:  ['REVANCHE ?', 'REMATCH?'],
    live_rev_sub:    ['même piste, même code — elle part quand tout le monde a dit oui',
                      'same track, same code — it starts once everyone says yes'],
    live_rev_accepter: ['ACCEPTER LA REVANCHE', 'ACCEPT THE REMATCH'],
    live_rev_retirer: ['RETIRER MA DEMANDE', 'WITHDRAW MY REQUEST'],
    live_rev_rouvrir: ['ROUVRIR POUR LA REVANCHE', 'REOPEN FOR A REMATCH'],
    live_rev_veut:   ['{n} veut la revanche', '{n} wants a rematch'],
    live_rev_veulent: ['{n} veulent la revanche', '{n} want a rematch'],
    live_rev_attente: ['tu es partant — on attend {n}', 'you’re in — waiting for {n}'],
    live_rev_tous:   ['tout le monde est partant — c’est reparti', 'everyone’s in — here we go'],
    live_rev_place:  ['couloirs libres : {n} — la revanche part quand la piste est pleine, le code se renvoie depuis l’accueil',
                      'free lanes: {n} — the rematch starts once the track is full, resend the code from the home screen'],
    live_rev_coupee: ['la piste s’est refermée — rouvre-la avec le même code, les autres te rejoindront',
                      'the track closed — reopen it with the same code, the others will join you'],
    live_rev_attend: ['{n} t’attend sur la piste', '{n} is waiting for you on the track'],
    live_rev_attendent: ['{n} t’attendent sur la piste', '{n} are waiting for you on the track'],
    live_rev_connexion: ['retour sur la piste…', 'back to the track…'],
    // relais 4x100
    // les modes ouverts en page plein ecran (Repliable)
    page_retour:     ['Retour', 'Back'],
    relais_comment:  ['COMMENT ON PASSE LE TÉMOIN', 'HOW TO PASS THE BATON'],
    poids_comment:   ['COMMENT ON LANCE', 'HOW TO THROW'],
    relais_titre:    ['RELAIS 4 × 100', '4 × 100 RELAY'],
    relais_desc:     ['quatre coureurs, un témoin. Une équipe, c’est sa composition : mêmes quatre noms, même équipe.',
                      'four runners, one baton. A team is its line-up: same four names, same team.'],
    relais_solo_titre: ['SEUL', 'SOLO'],
    relais_solo_desc: ['les trois autres places sont courues par l’ordinateur.',
                       'the three other legs are run by the computer.'],
    relais_ta_place: ['TA PLACE', 'YOUR LEG'],
    relais_solo_r1:  ['1er', 'LEG 1'],
    relais_solo_r2:  ['2e', 'LEG 2'],
    relais_solo_r3:  ['3e', 'LEG 3'],
    relais_solo_r4:  ['4e', 'LEG 4'],
    relais_solo_s1:  ['départ', 'start'],
    relais_solo_s2:  ['prends · donne', 'take · pass'],
    relais_solo_s3:  ['prends · donne', 'take · pass'],
    relais_solo_s4:  ['arrivée', 'finish'],
    relais_solo_courir: ['COURIR LE RELAIS', 'RUN THE RELAY'],
    relais_solo_equipe: ['TON RELAIS', 'YOUR RELAY'],
    relais_solo_note: ['course d’entraînement avec trois relayeurs de l’ordinateur — elle ne compte pas au classement des équipes',
                       'practice run with three computer runners — not counted in the team ranking'],
    relais_invitations: ['ON T’A INVITÉ', 'YOU ARE INVITED'],
    relais_mes_equipes: ['TES ÉQUIPES', 'YOUR TEAMS'],
    relais_creer:    ['MONTER UNE ÉQUIPE', 'BUILD A TEAM'],
    relais_nom_equipe: ['nom de l’équipe', 'team name'],
    relais_coequipier: ['coéquipier {n}', 'teammate {n}'],
    relais_inviter:  ['INVITER LES TROIS', 'INVITE THE THREE'],
    relais_top_ouvrir: ['CHOISIR DANS LE TOP 500', 'PICK FROM THE TOP 500'],
    relais_top_fermer: ['FERMER LE TOP 500', 'CLOSE THE TOP 500'],
    relais_top_chercher: ['chercher un coureur', 'search for a runner'],
    relais_top_aucun: ['personne de ce nom dans ce TOP 500 — tape-le à la main',
                       'nobody by that name in this TOP 500 — type it yourself'],
    relais_top_muet: ['classement injoignable — tape les noms à la main',
                      'ranking unreachable — type the names yourself'],
    relais_top_reste: ['{n} autres coureurs — affine ta recherche',
                       '{n} more runners — refine your search'],
    relais_top_pleines: ['les trois places sont prises — touche un nom choisi pour le retirer',
                         'all three spots are taken — tap a chosen name to remove it'],
    relais_top_toi:  ['toi', 'you'],
    relais_incomplet: ['il faut un nom et trois coéquipiers', 'a name and three teammates are needed'],
    relais_attend:   ['en attente', 'pending'],
    relais_ok:       ['dans l’équipe', 'in'],
    relais_refuse:   ['a refusé', 'declined'],
    relais_fixer_ordre: ['FIXER L’ORDRE DES RELAYEURS', 'SET THE RUNNING ORDER'],
    relais_manque_reponses: ['il manque des réponses avant de pouvoir courir',
                             'still waiting on answers before you can race'],
    relais_manque_refus: ['un coéquipier a refusé — cette équipe ne peut plus courir',
                          'a teammate declined — this team cannot race'],
    relais_prete:    ['équipe prête', 'team ready'],
    relais_classement: ['CLASSEMENT DES ÉQUIPES', 'TEAM RANKING'],
    // deux equipes au plus : au-dela, on choisit celle qu'on quitte
    relais_plein_titre: ['DEUX ÉQUIPES, PAS TROIS', 'TWO TEAMS, NOT THREE'],
    relais_plein:    ['tu cours déjà dans deux équipes. Quitte celle que tu ne cours plus pour en monter une autre.',
                      'you already run for two teams. Leave the one you no longer run for to build another.'],
    relais_plein_invit: ['tu cours déjà dans deux équipes — quitte-en une pour accepter celle-ci.',
                         'you already run for two teams — leave one to accept this.'],
    relais_quitter:  ['QUITTER', 'LEAVE'],
    relais_quitter_sur: ['quitter pour de bon ?', 'leave for good?'],
    relais_quitter_sub: ['on ne revient que sur une nouvelle invitation',
                         'you only come back on a fresh invitation'],
    relais_reste:    ['il te reste une place', 'one slot left'],
    relais_place:    ['1 équipe sur 2', '1 of 2 teams'],
    relais_places:   ['{n} équipes sur 2', '{n} of 2 teams'],
    // la course elle-meme
    relais_courir:   ['ENTRER SUR LA PISTE', 'GO TO THE TRACK'],
    relais_mon_rang: ['tu es le {n} relayeur', 'you are the {n} runner'],
    relais_premier:  ['tu pars des blocs, à l’arrêt. Un faux départ élimine toute l’équipe.',
                      'you start from the blocks, standing. A false start eliminates the whole team.'],
    relais_ta_marque: ['TA MARQUE DANS LA ZONE', 'YOUR MARK IN THE ZONE'],
    relais_zone_debut: ['entrée', 'in'],
    relais_zone_fin: ['sortie', 'out'],
    relais_marque_conseil: ['devant, tu pars lancé mais tu risques de sortir de la zone avant le témoin. Derrière, tu l’as à coup sûr — à l’arrêt.',
                            'further out you start faster but may leave the zone before the baton. Further back you are certain to get it — from a standstill.'],
    relais_attend_equipe: ['il manque {n} coéquipier(s) sur la piste', '{n} teammate(s) still missing'],
    relais_temoin_a:  ['LE TÉMOIN EST À', 'BATON AT'],
    relais_spectateur: ['LA COURSE DES AUTRES', 'THE OTHERS ARE RUNNING'],
    relais_porte:    ['PORTE', 'CARRIES'],
    relais_attends_temoin: ['ATTENDS', 'WAIT'],
    relais_pars:     ['PARS !', 'GO!'],
    relais_prends:   ['PRENDS LE TÉMOIN', 'TAKE THE BATON'],
    relais_donne:    ['DONNE LE TÉMOIN', 'PASS THE BATON'],
    relais_approche: ['RAPPROCHE-TOI', 'GET CLOSER'],
    // la main tendue dans le vide (BoutonTemoin) : la cle manquait, l'ecran
    // affichait son nom brut
    relais_trop_loin: ['TROP LOIN', 'TOO FAR'],
    relais_arrivee:  ['LE RELAIS EST BOUCLÉ', 'RELAY COMPLETE'],
    relais_elimine:  ['ÉQUIPE ÉLIMINÉE', 'TEAM ELIMINATED'],
    relais_elimine_pourquoi: ['au {r} relais : {c}', 'on the {r} leg: {c}'],
    // Les raisons d'elimination, telles que la salle les nomme (worker/src/relais-course.js).
    relais_r_faux_depart: ['faux départ', 'false start'],
    relais_r_sortie_zone: ['sortie de zone sans le témoin', 'left the zone without the baton'],
    relais_r_depasse_zone: ['témoin pas donné dans la zone', 'baton not passed inside the zone'],
    relais_r_hors_zone: ['témoin passé hors de la zone', 'baton passed outside the zone'],
    relais_r_avant_zone: ['témoin donné avant la zone', 'baton passed before the zone'],
    relais_r_vitesse: ['vitesse impossible', 'impossible speed'],
    relais_r_arrivee: ['arrivée impossible', 'impossible finish'],
    relais_r_quitte: ['un relayeur a quitté la course', 'a runner left the race'],
    relais_salon_refusee: ['la {a} place était prise : tu cours en {n}', 'the {a} leg was taken: you run the {n}'],
    relais_r_temps: ['course arrêtée, plus rien ne bougeait', 'race stopped, nothing was moving'],
    relais_solo_rejouer: ['REJOUER', 'RUN AGAIN'],
    relais_fictif:   ['ORDI', 'CPU'],
    relais_rendu_test: ['RENDU DU RELAIS (TEST)', 'RELAY VIEW (TEST)'],
    relais_salon_titre: ['À DEUX', 'WITH A FRIEND'],
    relais_salon_desc: ['invite un ami : chacun choisit sa place, l’ordinateur court les autres. À trois ou quatre aussi.',
                        'invite a friend: each of you picks a leg, the computer runs the others. Works with three or four too.'],
    relais_salon_ouvrir: ['INVITER UN AMI', 'INVITE A FRIEND'],
    relais_salon_partager: ['ENVOYER LE CODE', 'SEND THE CODE'],
    relais_salon_message: ['Rejoins mon relais 4 × 100 sur Sprinter ! Code {c} — {l}', 'Join my 4 × 100 relay on Sprinter! Code {c} — {l}'],
    relais_salon_seul: ['en attente de ton ami — envoie-lui le code. Si tu pars maintenant, l’ordinateur court les trois autres places.',
                        'waiting for your friend — send them the code. Start now and the computer runs the three other legs.'],
    relais_salon_ensemble: ['{h} joueurs · {o} à l’ordinateur — la course part quand tout le monde est prêt',
                            '{h} players · {o} by the computer — the race starts when everyone is ready'],
    relais_salon_rejoindre: ['REJOINDRE', 'JOIN'],
    relais_salon_saisir: ['code du salon', 'lobby code'],
    relais_salon_code: ['SALON', 'LOBBY'],
    relais_salon_copier: ['COPIER', 'COPY'],
    relais_salon_copie: ['COPIÉ', 'COPIED'],
    relais_salon_toi: ['toi', 'you'],
    relais_salon_erreur: ['impossible d’ouvrir un salon — vérifie ta connexion', 'could not open a lobby — check your connection'],
    relais_salon_libre: ['ordi', 'cpu'],
    relais_salon_note: ['les places libres sont courues par l’ordinateur — la course ne compte pas au classement des équipes',
                        'empty legs are run by bots — this race does not count in the team ranking'],
    relais_solo_record: ['ton record à cette place : {t}', 'your best on this leg: {t}'],
    relais_solo_nouveau: ['NOUVEAU RECORD PERSO', 'NEW PERSONAL BEST'],
    relais_passages: ['LES TROIS PASSAGES', 'THE THREE HANDOFFS'],
    relais_elimine_court: ['éliminée', 'out'],
    relais_fantome:  ['FANTÔME', 'GHOST'],
    // confrontations de 2 a 8 equipes
    conf_titre:      ['AFFRONTER D’AUTRES ÉQUIPES', 'RACE OTHER TEAMS'],
    conf_desc:       ['un seul départ, un classement à l’arrivée. Ouvre un code et partage-le, ou entre celui qu’on t’a donné.',
                      'one start, one finish order. Open a code and share it, or enter the one you were given.'],
    conf_ouvrir:     ['OUVRIR UNE CONFRONTATION', 'OPEN A CONFRONTATION'],
    conf_rejoindre:  ['ENTRER', 'JOIN'],
    conf_code:       ['code', 'code'],
    conf_code_court: ['ce code est trop court', 'that code is too short'],
    conf_partage:    ['PARTAGE CE CODE AUX AUTRES ÉQUIPES', 'SHARE THIS CODE WITH THE OTHER TEAMS'],
    conf_places:     ['{n} équipes sur la piste', '{n} teams on the track'],
    conf_engagees:   ['{n} ÉQUIPE(S) SUR {m}', '{n} OF {m} TEAMS'],
    conf_attend_adversaire: ['il faut au moins une autre équipe, ou un fantôme',
                             'you need at least one more team, or a ghost'],
    conf_classement: ['À L’ARRIVÉE', 'FINISH ORDER'],
    conf_encore:     ['les autres courent encore', 'the others are still running'],
    // mode fantome
    fantome_titre:   ['DÉFIER LES DIX MEILLEURES COURSES', 'CHALLENGE THE TOP TEN RUNS'],
    fantome_desc:    ['elles ont déjà été courues : elles rejouent, sans pouvoir être éliminées ni doublées à la transmission. C’est la seule façon d’affronter les meilleures sans réunir huit personnes.',
                      'they have already been run: they replay, and can neither be eliminated nor beaten at a handoff. It is the only way to face the best without gathering eight people.'],
    fantome_aucun:   ['aucune course enregistrée pour l’instant — la première équipe à boucler un relais ouvrira le bal.',
                      'no recorded run yet — the first team to complete a relay opens the ball.'],
    fantome_choisis: ['{n} sur {m} choisis', '{n} of {m} picked'],
    fantome_defier:  ['LES DÉFIER', 'CHALLENGE THEM'],
    // defier des equipes deja formees, en direct
    defier_titre:    ['DÉFIER DES ÉQUIPES', 'CHALLENGE TEAMS'],
    defier_desc:     ['les équipes au complet, celles en ligne d’abord. Choisis-en jusqu’à sept : leurs coureurs et tes coéquipiers reçoivent le défi, et la course part quand chaque équipe présente est prête.',
                      'complete teams, online ones first. Pick up to seven: their runners and your teammates get the challenge, and the race starts when every team present is ready.'],
    defier_chercher: ['équipe ou coureur', 'team or runner'],
    defier_aucune:   ['aucune autre équipe au complet pour l’instant', 'no other complete team yet'],
    defier_rien:     ['aucune équipe ne correspond', 'no team matches'],
    defier_en_ligne: ['{n}/4 en ligne', '{n}/4 online'],
    defier_choisies: ['{n} sur 7 · {m} équipes sur la piste', '{n} of 7 · {m} teams on the track'],
    defier_lancer:   ['LANCER LE DÉFI', 'SEND THE CHALLENGE'],
    defier_avec:     ['avec', 'with'],
    defis_recus:     ['DÉFIS EN DIRECT', 'LIVE CHALLENGES'],
    defi_recu:       ['{de} défie {moi}', '{de} challenges {moi}'],
    defi_lance:      ['ton défi · {moi}', 'your challenge · {moi}'],
    defi_lance_par:  ['{qui} a défié pour {moi}', '{qui} challenged for {moi}'],
    defi_contre:     ['contre {l}', 'against {l}'],
    defi_entrer:     ['ENTRER', 'JOIN'],
    defi_popup:      ['défie {moi} · {n} équipes', 'challenges {moi} · {n} teams'],
    defi_popup_lanceur: ['a lancé un défi pour {moi} · {n} équipes', 'sent a challenge for {moi} · {n} teams'],
    // championnats
    champ_directs:   ['les {n} premiers passent', 'top {n} go through'],
    // Les noms de phases, traduits par leur CLE et non par leur libelle.
    //
    // `FORMAT.phases` arrive du serveur avec ses libelles ecrits en francais —
    // 'Séries', 'Demi-finales', 'Finale' — et le jeu les affichait tels quels :
    // une interface en anglais montrait donc trois mots francais au milieu de
    // son fil de phases et au-dessus de chaque grille. Le defaut ne se voyait
    // pas parce que tout ce qui les entoure, lui, est traduit.
    //
    // On traduit la cle et non le libelle : 'series' ne bougera pas, la ou
    // « Demi-finales » se reecrira le jour ou le format changera. « Heats »
    // plutot que « Series » parce que c'est deja le mot du jeu pour une serie
    // (voir `sel_ma_serie`), et le mot de l'athletisme en anglais.
    // Le titre d'une edition.
    //
    // En francais il arrive tout compose du serveur (`titre`), article inclus,
    // parce que « Championnat de France » et « Championnat du Maroc » ne se
    // devinent pas d'un code pays. L'anglais, lui, pose le nom du pays devant
    // et n'a besoin d'aucun article : on le compose donc ici, a partir de
    // `zoneNomEn`. Le motif francais garde `{t}` — le titre du serveur — pour
    // que rien ne change de ce cote.
    champ_titre_national:    ['{t}', '{z} National Championship'],
    champ_titre_continental: ['{t}', '{z} Championship'],
    champ_titre_mondial:     ['{t}', 'World Championship'],
    champ_phase_series: ['Séries', 'Heats'],
    champ_phase_demies: ['Demi-finales', 'Semi-finals'],
    champ_phase_finale: ['Finale', 'Final'],
    // LE NOM D'UNE COURSE, AU SINGULIER — et ce n'est pas un detail de style.
    // Une PHASE s'appelle « Séries » ; une COURSE de cette phase est UNE série,
    // la troisieme. « Séries 3 » en en-tete d'une video se lit comme un numero
    // de lot ; « Série 3 » dit ce qu'on regarde. Le pluriel garde sa place la
    // ou il est juste : le fil des phases, qui parle bien de toutes les series.
    champ_course_series: ['Série', 'Heat'],
    champ_course_demies: ['Demi-finale', 'Semi-final'],
    champ_course_finale: ['Finale', 'Final'],
    champ_revoir:    ['REVOIR LA COURSE', 'WATCH THE RACE'],
    // LA SERIE EN DIRECT, ET SON FAUX DEPART. Voir game/champ-direct.ts.
    champ_entrer:       ['ENTRER DANS LE STADE', 'ENTER THE STADIUM'],
    champ_regarder_dir: ['REGARDER EN DIRECT', 'WATCH LIVE'],
    champ_appel:        ['CHAMBRE D’APPEL', 'CALL ROOM'],
    champ_ton_couloir:  ['Couloir {c}', 'Lane {c}'],
    // LE SPECTACLE D'OUVERTURE (14/12) : le lieu, et le chemin jusqu'ici (game/spectacle-ouverture.ts)
    champ_spect_stade:     ['Stade couvert Jesse Owens', 'Jesse Owens Indoor Arena'],
    champ_spect_classes:   ['sprinteurs classés sur 60 m', 'sprinters ranked over 60 m'],
    champ_spect_qualifies: ['qualifiés', 'qualified'],
    champ_spect_parmi:     ['parmi les {n} qualifiés', 'one of {n} qualifiers'],
    champ_pistolet:     ['Départ dans {d}', 'Start in {d}'],
    champ_pistolet_imm: ['Les athlètes entrent en piste', 'Athletes are taking the track'],
    champ_present:      ['engagé', 'entered'],
    champ_attendu:      ['attendu', 'expected'],
    champ_regle_appel:  ['Qui n’est pas là 30 s avant le départ est forfait.',
                         'Anyone not here 30 s before the start is a no-show.'],
    champ_regle_fd:     ['Un faux départ : carton rouge, tu regardes la fin.',
                         'One false start: red card, you watch the rest.'],
    // Un partant que la salle fait regarder : on lui dit pourquoi, et quoi faire.
    champ_pas_reconnu:  ['Tu es sur la grille, mais ce téléphone n’est pas relié à « {n} » : ici tu ne peux que regarder. Ouvre le jeu sur l’appareil où tu as créé ce nom, ou relie celui-ci dans MES COURSES avec ton code de récupération, puis reviens avant l’appel.',
                         'You are on the grid, but this phone is not linked to “{n}”: here you can only watch. Open the game on the device where you created this name, or link this one in MY RACES with your recovery code, then come back before the call.'],
    champ_appel_ferme:  ['Tu regardes cette série : l’appel est fermé (30 s avant le départ), ou ce téléphone n’est pas relié à « {n} ».',
                         'You are watching this heat: the call is closed (30 s before the start), or this phone is not linked to “{n}”.'],
    champ_spectateur_n: ['Tu regardes : ce téléphone ne court pas cette série.',
                         'You are watching: this phone is not in this race.'],
    champ_dir_quitter:  ['QUITTER', 'LEAVE'],
    // L'echauffement en chambre d'appel : rien n'est chronometre.
    champ_echauffer:    ['S’ÉCHAUFFER SUR LA PISTE', 'WARM UP ON THE TRACK'],
    // Le navigateur integre d'Instagram & co. : rien ne s'y telecharge.
    iab_texte:  ['Ici, dans l’appli, les vidéos et les images ne peuvent pas être enregistrées. Ouvre la page dans ton navigateur pour les récupérer.',
                 'Inside this app, videos and images cannot be saved. Open the page in your browser to get them.'],
    iab_bouton: ['OUVRIR DANS LE NAVIGATEUR', 'OPEN IN BROWSER'],
    iab_menu:   ['ou : menu ⋯ en haut → « Ouvrir dans le navigateur »',
                 'or: ⋯ menu at the top → “Open in browser”'],
    champ_echauffement: ['ÉCHAUFFEMENT · retour dans {d}', 'WARM-UP · back in {d}'],
    champ_echauf_retour: ['RETOUR', 'BACK'],
    // LE DEFI DE LA DEMI (27/09) : en attendant la demi-finale 2, courir la 1
    // contre ses vrais chronos. Voir game/defi-demie.ts. {c} est le nom de la
    // course (« Demi-finale 1 »), {t} un chrono, {d} un delai.
    defi_attente:     ['EN ATTENDANT LA {c}', 'WHILE WAITING FOR {c}'],
    defi_titre:       ['LE DÉFI DE LA DEMI', 'THE SEMI-FINAL CHALLENGE'],
    defi_texte:       ['Cours la {c} contre les vrais chronos de ses demi-finalistes, sur la piste du championnat. Où aurais-tu fini ?',
                       'Run {c} against the real times of its semi-finalists, on the championship track. Where would you have finished?'],
    defi_texte_moi:   ['Recours ta {c} contre les chronos des autres demi-finalistes. Ton vrai temps : {t}. Fais mieux.',
                       'Run your {c} again against the other semi-finalists’ times. Your real time: {t}. Beat it.'],
    defi_courir:      ['COURIR LA {c}', 'RUN {c}'],
    defi_courir_moi:  ['REJOUER MA {c}', 'REPLAY MY {c}'],
    defi_meilleur:    ['Ton meilleur : {t} · {p}', 'Your best: {t} · {p}'],
    defi_essai:       ['1 essai', '1 try'],
    defi_essais:      ['{n} essais', '{n} tries'],
    defi_dans:        ['{c} dans {d}', '{c} in {d}'],
    defi_couloir:     ['Couloir {c}', 'Lane {c}'],
    defi_remplace:    ['à la place de {n}', 'in place of {n}'],
    defi_qualifie:    ['Tu passais en finale !', 'You were through to the final!'],
    defi_pas_qualifie: ['Il fallait finir dans les {n} premiers pour passer en finale.',
                        'You needed a top {n} finish to make the final.'],
    defi_vrai_mieux:  ['{e} de mieux que ta vraie course ({t})', '{e} faster than your real race ({t})'],
    defi_vrai_moins:  ['{e} de moins que ta vraie course ({t})', '{e} slower than your real race ({t})'],
    defi_vrai_egal:   ['Exactement ta vraie course ({t})', 'Exactly your real race ({t})'],
    defi_fd:          ['Carton rouge, comme en demi-finale. On recommence ?',
                       'Red card, just like in a semi-final. Go again?'],
    defi_sans_chrono: ['Pas de chrono cette fois.', 'No time this time.'],
    defi_nouveau:     ['NOUVEAU MEILLEUR', 'NEW BEST'],
    defi_rejouer:     ['REJOUER', 'RUN AGAIN'],
    defi_retour:      ['RETOUR', 'BACK'],
    defi_ferme:       ['La {c} va partir : place au direct !', '{c} is about to start: time to watch it live!'],
    defi_remplace_fin: ['Tu courais à la place de {n} ({t}).', 'You ran in place of {n} ({t}).'],
    // Apres la revelation des finalistes : la finale avant la finale.
    defi_titre_finale: ['LA FINALE AVANT LA FINALE', 'THE FINAL BEFORE THE FINAL'],
    defi_texte_finale: ['Cours la finale contre les huit finalistes, chacun sur son chrono de demi-finale, sur la piste du championnat. Monteras-tu sur le podium ?',
                        'Run the final against the eight finalists, each on their semi-final time, on the championship track. Will you make the podium?'],
    defi_or:          ['Médaille d’or : le titre était pour toi !', 'Gold medal: the title was yours!'],
    defi_argent:      ['Médaille d’argent !', 'Silver medal!'],
    defi_bronze:      ['Médaille de bronze !', 'Bronze medal!'],
    defi_hors_podium: ['Hors du podium : il fallait finir dans les 3 premiers.', 'Off the podium: you needed a top 3 finish.'],
    defi_fd_finale:   ['Carton rouge, comme en finale. On recommence ?', 'Red card, just like in a final. Go again?'],
    champ_fd:           ['FAUX DÉPART', 'FALSE START'],
    champ_fd_retour:    ['RETOUR SUR LA LIGNE', 'BACK TO THE LINE'],
    champ_qui:          ['QUI ?', 'WHO?'],
    champ_juge:         ['Le juge revoit le départ', 'The starter reviews the start'],
    champ_deuxieme:     ['ET UN DEUXIÈME !', 'AND A SECOND ONE!'],
    champ_carton:       ['CARTON ROUGE', 'RED CARD'],
    champ_fd_moi:       ['Parti trop tôt. Tu regardes la course.',
                         'Went too early. You watch the race.'],
    champ_fd_instant:   ['{ms} avant le coup', '{ms} before the gun'],
    champ_spectateur:   ['CARTON ROUGE · SPECTATEUR', 'RED CARD · SPECTATOR'],
    champ_regarde:      ['EN DIRECT · SPECTATEUR', 'LIVE · SPECTATOR'],
    champ_suivre:       ['Suivre', 'Follow'],
    champ_dq:           ['DQ', 'DQ'],
    champ_dnf:          ['ABANDON', 'DNF'],
    champ_dns:          ['FORFAIT', 'DNS'],
    champ_officiel:     ['Résultat officiel enregistré', 'Official result recorded'],
    champ_officiel_ko:  ['Résultat non enregistré : {e}', 'Result not recorded: {e}'],
    champ_retour:       ['RETOUR AU CHAMPIONNAT', 'BACK TO THE CHAMPIONSHIP'],
    relais_porte_close: ['Impossible d’entrer : salle complète, course déjà partie ou connexion coupée.', 'Cannot get in: room full, race already started or connection lost.'],
    champ_salle_fermee: ['La salle s’est fermée.', 'The room has closed.'],
    champ_pret_non: ['Attention : ce téléphone n’est pas relié à « {n} ». Tel quel, tu ne pourras que regarder ta course. Relie-le dans MES COURSES avec ton code de récupération, ou ouvre le jeu sur le téléphone où tu as créé ce nom.', 'Warning: this phone is not linked to “{n}”. As it is, you can only watch your race. Link it in MY RACES with your recovery code, or open the game on the phone where you created this name.'],
    champ_reconnexion: ['Connexion perdue — reconnexion… garde l’écran allumé', 'Connection lost — reconnecting… keep the screen on'],
    champ_salle_remplace: ['Ta place est reprise sur un autre appareil (autre onglet ou autre téléphone).', 'Your spot was taken over on another device (another tab or phone).'],
    champ_pas_ouverte:  ['La chambre d’appel ouvre 15 min avant la course.',
                         'The call room opens 15 min before the race.'],
    // LA BULLE DE PRESENTATION (demi-finales et finale) : une phrase au-dessus
    // de la tete du partant, pendant ses trois secondes. Voir game/mot.ts.
    champ_bulle_titre:  ['TA BULLE DE PRÉSENTATION', 'YOUR INTRO BUBBLE'],
    champ_bulle_aide:   ['Au-dessus de ta tête pendant tes 3 s de présentation, en direct et au rejeu. Une phrase prête, ou la tienne.',
                         'Above your head during your 3 s introduction, live and in the replay. A ready-made line, or your own.'],
    champ_bulle_champ:  ['Ta phrase (40 caractères)', 'Your line (40 characters)'],
    champ_bulle_poser:  ['POSER', 'SET'],
    champ_bulle_posee:  ['Ta bulle : « {t} »', 'Your bubble: “{t}”'],
    champ_bulle_refus_vide:     ['Écris quelque chose.', 'Write something.'],
    champ_bulle_refus_long:     ['40 caractères au plus.', '40 characters at most.'],
    champ_bulle_refus_lien:     ['Pas de lien dans une bulle.', 'No links in a bubble.'],
    champ_bulle_refus_contact:  ['Pas de pseudo, de numéro ni de réseau social.', 'No handles, phone numbers or social accounts.'],
    champ_bulle_refus_grossier: ['Refusée : ce langage n’est pas accepté.', 'Refused: that language is not allowed.'],
    champ_bulle_refus_trop_tard: ['Trop tard : ta course est appelée.', 'Too late: your race has been called.'],
    champ_bulle_refus:  ['Bulle refusée : {e}', 'Bubble refused: {e}'],
    // LE MOT DU VAINQUEUR, EN DIRECT. Pas `mot_envoye_course` : il dit « les
    // autres le liront en revenant », et ici ils sont encore dans la salle.
    champ_mot_direct_titre:  ['TU AS GAGNÉ · UN MOT À LA SALLE', 'YOU WON · A WORD TO THE ROOM'],
    champ_mot_direct_envoye: ['Mot posé : il s’affiche pour ceux encore dans la salle, et reste avec la course.',
                              'Word posted: it shows for everyone still in the room, and stays with the race.'],
    champ_mot_direct_refus_vide:     ['Écris quelque chose, ou enregistre ta voix.', 'Write something, or record your voice.'],
    champ_mot_direct_refus_long:     ['140 caractères au plus.', '140 characters at most.'],
    champ_mot_direct_refus_lien:     ['Pas de lien dans le mot.', 'No links in your word.'],
    champ_mot_direct_refus_contact:  ['Pas de pseudo, de numéro ni de réseau social.', 'No handles, phone numbers or social accounts.'],
    champ_mot_direct_refus_grossier: ['Refusé : ce langage n’est pas accepté.', 'Refused: that language is not allowed.'],
    // LA PAGE PUBLIQUE « REGARDER » (voir game/regarder.ts). Celui qui la lit
    // n'a pas le jeu : il suit un lien. Rien ici ne suppose qu'il a un nom.
    regarder_direct:     ['EN DIRECT DU STADE', 'LIVE FROM THE STADIUM'],
    regarder_prochaine:  ['PROCHAINE COURSE', 'NEXT RACE'],
    regarder_dans:       ['dans {d}', 'in {d}'],
    regarder_bouton:     ['REGARDER', 'WATCH'],
    regarder_a_venir:    ['À VENIR', 'UPCOMING'],
    regarder_attente:    ['Grille tirée à la fin du tour précédent.',
                          'Start list drawn when the previous round ends.'],
    regarder_nouveau:    ['{c} vient d’être courue', '{c} has just been run'],
    regarder_partager:   ['PARTAGER LE LIEN', 'SHARE LINK'],
    regarder_copie:      ['LIEN COPIÉ', 'LINK COPIED'],
    regarder_jouer:      ['JOUER À SPRINTER', 'PLAY SPRINTER'],
    regarder_rien:       ['Aucun championnat à regarder pour l’instant.',
                          'No championship to watch right now.'],
    regarder_chargement: ['Chargement du stade…', 'Loading the stadium…'],
    regarder_annulee:    ['Championnat annulé : pas assez de partants.',
                          'Championship cancelled: not enough runners.'],
    regarder_champion:   ['CHAMPION', 'CHAMPION'],
    regarder_rejeu_note: ['Chaque course est rejouée à partir des chronos officiels.',
                          'Each race is replayed from the official times.'],
    pf_bouton:       ['PHOTO-FINISH', 'PHOTO FINISH'],
    pf_titre:        ['PHOTO-FINISH', 'PHOTO FINISH'],
    pf_ecart:        ['ÉCART LE PLUS SERRÉ', 'CLOSEST GAP'],
    champ_grille:    ['LISTE DE DÉPART', 'START LIST'],
    champ_partants:  ['PARTANTS', 'ON THE LINE'],
    champ_arrivee:   ['ARRIVÉE', 'FINISH'],
    champ_fermer:    ['FERMER', 'CLOSE'],
    champ_reveal:    ['LES REPÊCHÉS', 'THE FASTEST LOSERS'],
    champ_reveal_desc: ['ils n’ont gagné aucune course. Sous chaque nom, pourquoi il passe.',
                        'they won no race. Under each name, why they go through.'],
    champ_continue:  ['CONTINUER', 'CONTINUE'],
    champ_sacre:     ['{n} est sacré — voir le podium', '{n} is crowned — see the podium'],
    champ_titre_duree: ['titre porté trois mois', 'title held for three months'],
    // L'entracte : ce qui passe entre deux courses.
    //
    // Les libellés sont courts parce qu'ils se lisent en six secondes, entre
    // deux séries, par quelqu'un qui attend autre chose. Une carte d'entracte
    // qu'on n'a pas fini de lire quand elle part est une carte ratée.
    entracte_tenant: ['IL DÉFEND SON TITRE', 'DEFENDING THE TITLE'],
    entracte_nations: ['NATIONS EN LICE', 'NATIONS IN THE FIELD'],
    entracte_chrono: ['MEILLEUR CHRONO DU TOUR', 'FASTEST TIME SO FAR'],
    entracte_restants: ['ENCORE EN COURSE', 'STILL IN'],
    entracte_sortis: ['{n} éliminés', '{n} out'],
    // Le tableau des medailles par nation.
    //
    // « Nations » et non « pays » : c'est le mot des tableaux de medailles
    // partout ailleurs, et il dit qu'on lit un palmares, pas une carte.
    nations_or:      ['Or', 'Gold'],
    nations_argent:  ['Argent', 'Silver'],
    nations_bronze:  ['Bronze', 'Bronze'],
    nations_total:   ['Tot.', 'Tot.'],
    nations_tous:    ['Tous', 'All'],
    nations_national: ['Nationaux', 'National'],
    nations_continental: ['Continentaux', 'Continental'],
    nations_mondial: ['Mondiaux', 'World'],
    nations_vide:    ['Aucune médaille distribuée pour l’instant.',
                      'No medals awarded yet.'],
    nations_athletes: ['{n} athlète médaillé', '{n} medallist'],
    nations_athletes_pl: ['{n} athlètes médaillés', '{n} medallists'],
    // La ligne d'honnêteté : une somme qui ne tombe pas juste sans expliquer
    // pourquoi vaut moins qu'un tableau qui dit ce qui lui manque.
    nations_sans_pays: ['{n} médaille sans drapeau connu, hors tableau.',
                        '{n} medal without a known flag, outside the table.'],
    nations_sans_pays_pl: ['{n} médailles sans drapeau connu, hors tableau.',
                           '{n} medals without a known flag, outside the table.'],
    nations_moi:     ['mon pays', 'my country'],
    nations_compte:  ['{n} pays médaillé', '{n} country with medals'],
    nations_compte_pl: ['{n} pays médaillés', '{n} countries with medals'],
    // le champion en titre.
    //
    // « Tenant du titre » et non « boss » : le second est le nom du declencheur
    // dans le code, pas un mot d'athletisme. Un joueur qui lit « boss » sur un
    // ecran de championnat sort du sport et entre dans le jeu video, et c'est
    // exactement l'inverse de ce que tout le reste de ces textes fait.
    champ_boss:        ['LE TENANT DU TITRE', 'THE DEFENDING CHAMPION'],
    champ_boss_desc:   ['il remet son titre en jeu. Battez-le, ou il le garde trois mois de plus.',
                        'he puts his title on the line. Beat him, or he keeps it three more months.'],
    champ_boss_finale: ['QUALIFIÉ D’OFFICE POUR LA FINALE', 'STRAIGHT TO THE FINAL'],
    // Le sigle sur sa ligne dans la grille. Court, parce qu'une ligne de
    // couloir porte deja un drapeau, un nom, un rang et un chrono.
    champ_tenant:      ['TENANT', 'HOLDER'],
    // La ligne d'en-tete, pour qui ouvre l'ecran en cours de weekend et n'a
    // jamais vu passer la cinematique.
    champ_tenant_defend: ['{n} défend son titre', '{n} is defending the title'],
    // Sur la revelation des repeches : dire qu'une place vient d'un titre et
    // non d'un chrono. Presenter un passe-droit comme un repechage merite
    // serait la seule facon de rendre cette regle detestable.
    champ_repeche_doffice: ['d’office', 'by title'],
    // Sous chaque repeche, la raison en quelques mots.
    champ_rep_chrono:       ['repêché au chrono', 'fastest non-qualifier'],
    champ_rep_doffice:      ['tenant du titre, qualifié d’office', 'title holder, qualified by right'],
    champ_rep_priorite:     ['a couru : priorité aux joueurs', 'ran the heat: players come first'],
    champ_rep_place_libre:  ['prend une place laissée par un forfait', 'fills a place left by a no-show'],
    champ_rep_organisation: ['choix de l’organisation', 'organisers’ decision'],
    champ_rep_repechage:    ['gagne sa place en course de repêchage', 'won a place in the repechage race'],
    champ_course_repechage: ['Repêchage', 'Repechage'],
    champ_rv_course: ['PROCHAINE COURSE', 'NEXT RACE'],
    champ_rv_reveal: ['RÉVÉLATION DES REPÊCHÉS', 'FASTEST LOSERS REVEALED'],
    champ_rv_sacre:  ['CÉRÉMONIE', 'CEREMONY'],
    champ_quitter:   ['quitter le championnat', 'leave the championship'],
    champ_carte:     ['Titre : {n} · toucher pour tous les résultats', 'Title: {n} · tap for all results'],
    champ_toutes:    ['TOUTES LES COURSES ({n})', 'ALL RACES ({n})'],

    // la sélection : la banderole de l'accueil, puis la scène au gel.
    //
    // Deux règles pour tout ce bloc. D'abord aucune phrase ne contient de
    // nombre en dur : le format vient du serveur, et « les 32 premiers »
    // écrit ici serait faux le jour où FORMAT.partants bougera. Ensuite on ne
    // dit jamais « joue plus » — le classement récompense les victoires, pas
    // les parties, et promettre le contraire serait mentir sur ce que le jeu
    // mesure.
    sel_titre:       ['SÉLECTION', 'SELECTION'],
    sel_ferme_dans:  ['clôture dans {n}', 'closes in {n}'],
    sel_ferme:       ['sélection close', 'selection closed'],
    sel_places:      ['les {n} premiers sont sélectionnés',
                      'the top {n} are selected'],
    sel_tu_es:       ['tu es {r}', 'you are {r}'],
    sel_manque_1:    ['il te manque une place', 'you are one place short'],
    sel_manque_n:    ['il te manque {n} places', 'you are {n} places short'],
    sel_dedans:      ['tu es qualifiable', 'you can qualify'],
    sel_dedans_fige: ['SÉLECTIONNÉ', 'YOU ARE IN'],
    lieu_dehors: ['DEHORS', 'OUTDOOR'],
    lieu_salle: ['EN SALLE', 'INDOOR'],
    // l'interrupteur du one shot (ModePanels) : le vocabulaire de l'athletisme, deux mots qui vont ensemble
    os_plein_air: ['PLEIN AIR', 'OUTDOOR'],
    os_salle: ['SALLE', 'INDOOR'],
    sel_dehors_fige: ['TU N’Y ES PAS', 'YOU ARE NOT IN'],
    sel_pas_classe:  ['tu n’es pas encore classé', 'you are not ranked yet'],
    sel_pour_entrer: ['un duel joué, gagné ou perdu, et tu entres au classement',
                      'play one duel, win or lose, and you enter the ranking'],
    sel_pas_de_pays: ['choisis ton pays pour pouvoir être sélectionné',
                      'pick your country to become selectable'],
    sel_ma_serie:    ['SÉRIE {n}', 'HEAT {n}'],
    sel_convoque:    ['départ {n}', 'start {n}'],
    sel_bonne_chance: ['la grille est gelée. À {j}.',
                       'the grid is frozen. See you {j}.'],
    sel_aujourdhui:  ['la grille est gelée. C’est aujourd’hui.',
                      'the grid is frozen. Race day is today.'],
    sel_gelee:       ['la grille est gelée.', 'the grid is frozen.'],
    // Apres la course : la convocation n'est plus a venir.
    sel_courue:      ['{c} courue', '{c} done'],
    // L'engagement : on confirme sa participation avant la clôture, sinon la
    // place va au suivant de la liste.
    sel_engage_toi:  ['confirme dès maintenant', 'confirm now'],
    sel_engager:     ['JE M’ENGAGE', 'I’M IN'],
    sel_engage:      ['ENGAGÉ', 'ENTERED'],
    sel_retirer:     ['se retirer', 'withdraw'],
    // Depuis la confirmation (24 h après la clôture), s'engager avant n'est plus
    // une condition : c'est une confirmation anticipée.
    sel_engage_regle: ['qualifié à la clôture, ta place sera déjà confirmée',
                       'qualify at the close and your place is already confirmed'],
    sel_engager_err: ['échec — réessaie', 'failed — try again'],
    sel_pas_engage:  ['PAS ENGAGÉ', 'NOT ENTERED'],
    sel_place_cedee: ['ta place est allée au suivant de la liste',
                      'your place went to the next player in line'],
    // Le dimanche, on est convoque en demi-finale ou en finale : « À samedi »
    // y serait faux.
    sel_qualifie:    ['tu es qualifié. Bonne course.', 'you made it through. Good luck.'],
    sel_prochaine:   ['le classement continue — la prochaine sélection viendra',
                      'the ranking goes on — the next selection will come'],
    sel_barre:       ['LIGNE DE SÉLECTION', 'SELECTION LINE'],
    sel_barre_desc_continental: ['{t} — {n} places pour le continent',
                                 '{t} — {n} places for the continent'],
    sel_barre_desc_mondial:     ['{t} — {n} places pour le monde',
                                 '{t} — {n} places worldwide'],
    sel_barre_desc:  ['{t} — les {n} premiers de ce pays',
                      '{t} — top {n} of this country'],
    sel_voir:        ['voir', 'view'],
    // La feuille des qualifiables, ouverte depuis la banderole. La portée suit
    // l'échelon : un national se lit dans le pays, un continental sur le
    // continent, un mondial sur la planète.
    selq_titre:      ['QUALIFIABLES', 'QUALIFYING'],
    selq_titre_gele: ['LA SÉLECTION', 'THE SELECTION'],
    selq_sous:       ['si la sélection fermait maintenant', 'if the selection closed now'],
    selq_sous_gele:  ['la grille est gelée', 'the grid is frozen'],
    selq_p_national:    ['national', 'national'],
    selq_p_continental: ['continental', 'continental'],
    selq_p_mondial:     ['mondial', 'world'],
    selq_classement: ['CLASSEMENT {p}', '{p} RANKING'],
    selq_sur:        ['sur {n} classés', 'of {n} ranked'],
    selq_places:     ['{n} places', '{n} spots'],
    selq_sel_rang:   ['{r} dans l’ordre de sélection', '{r} in selection order'],
    selq_doffice:    ['TITRE', 'TITLE'],
    selq_toi:        ['TOI', 'YOU'],
    selq_hors:       ['hors liste', 'outside the list'],
    selq_pas_classe: ['pas encore classé', 'not ranked yet'],
    selq_vide:       ['personne n’est encore classé', 'nobody is ranked yet'],
    selq_chargement: ['chargement…', 'loading…'],
    selq_erreur:     ['classement indisponible — réessaie', 'ranking unavailable — try again'],
    selq_fermer:     ['FERMER', 'CLOSE'],
    selq_liste:      ['la liste', 'the list'],
    selq_champ:      ['VOIR LE CHAMPIONNAT', 'SEE THE CHAMPIONSHIP'],
    // LA CONFIRMATION : entre le gel du classement et la liste officielle.
    selc_puce_qualif:     ['SÉLECTIONS EN COURS', 'SELECTION OPEN'],
    selc_puce_requise:    ['CONFIRMATION REQUISE', 'CONFIRMATION REQUIRED'],
    selc_puce_confirme:   ['CONFIRMÉ', 'CONFIRMED'],
    selc_puce_attente:    ['LISTE D’ATTENTE', 'WAITING LIST'],
    selc_puce_encours:    ['CONFIRMATIONS EN COURS', 'CONFIRMATIONS UNDER WAY'],
    selc_puce_officielle: ['LISTE OFFICIELLE', 'OFFICIAL LIST'],
    selc_a_confirmer: ['confirme ta place', 'confirm your place'],
    selc_avant:       ['avant {d}', 'by {d}'],
    selc_confirme:    ['ta place est verrouillée', 'your place is locked'],
    selc_officielle_le: ['liste officielle {d}', 'official list {d}'],
    selc_decline:     ['tu as libéré ta place', 'you gave up your place'],
    selc_attente:     ['{r} en liste d’attente', '{r} on the waiting list'],
    selc_disponible:  ['disponible · {r} en attente', 'available · {r} in line'],
    selc_libres_0:    ['aucune place libérée pour l’instant', 'no place freed yet'],
    selc_libres_1:    ['1 place libérée', '1 place freed'],
    selc_libres_n:    ['{n} places libérées', '{n} places freed'],
    selc_attente_sous: ['dis-toi disponible pour pouvoir monter', 'mark yourself available to move up'],
    selc_passe_si_1:  ['tu passes si 1 place se libère', 'you get in if 1 place frees up'],
    selc_passe_si_n:  ['tu passes si {n} places se libèrent', 'you get in if {n} places free up'],
    selc_dehors:      ['confirmations en cours', 'confirmations under way'],
    selc_forfait:     ['forfait : pas de réponse à temps', 'forfeit: no reply in time'],
    selc_pas_retenu:  ['pas sélectionné', 'not selected'],
    selc_btn_confirmer: ['CONFIRMER MA PARTICIPATION', 'CONFIRM I’M RACING'],
    selc_btn_confirmer_court: ['CONFIRMER', 'CONFIRM'],
    selc_btn_decliner: ['Décliner', 'Decline'],
    selc_btn_dispo:   ['JE SUIS DISPONIBLE', 'I’M AVAILABLE'],
    selc_btn_retirer: ['me retirer de la liste', 'leave the list'],
    selc_d_conf_titre: ['Confirmer ta participation ?', 'Confirm you will race?'],
    selc_d_conf_texte: ['Ta place sera verrouillée : personne ne pourra plus te la prendre. Tu t’engages à être au départ, et tu ne pourras plus te désister.',
                        'Your place will be locked: no one can take it any more. You commit to being on the start line, and you cannot withdraw.'],
    selc_d_conf_ok:   ['CONFIRMER', 'CONFIRM'],
    selc_d_dec_titre: ['Décliner ta place ?', 'Decline your place?'],
    selc_d_dec_texte: ['Elle ira à la liste d’attente. C’est définitif : tu ne pourras pas revenir sur ce choix.',
                       'It goes to the waiting list. This is final: you cannot change your mind.'],
    selc_d_dec_ok:    ['DÉCLINER DÉFINITIVEMENT', 'DECLINE FOR GOOD'],
    selc_d_dispo_titre: ['Te dire disponible ?', 'Mark yourself available?'],
    selc_d_dispo_texte: ['Si une place se libère et que ton rang l’emporte, tu es sélectionné sans autre confirmation. Tu peux te retirer jusqu’à la fin des confirmations.',
                         'If a place frees up and your rank wins it, you are selected with no further confirmation. You can leave the list until confirmations close.'],
    selc_d_dispo_ok:  ['JE SUIS DISPONIBLE', 'I’M AVAILABLE'],
    selc_annuler:     ['Annuler', 'Cancel'],
    selc_err:         ['échec — réessaie', 'failed — try again'],
    selc_err_deja:    ['réponse déjà enregistrée', 'reply already recorded'],
    selc_err_delai:   ['les confirmations sont closes', 'confirmations are closed'],
    selc_s_a_confirmer: ['À CONFIRMER', 'TO CONFIRM'],
    selc_s_confirme:  ['CONFIRMÉ', 'CONFIRMED'],
    selc_s_decline:   ['PLACE LIBÉRÉE', 'PLACE FREED'],
    selc_s_forfait:   ['FORFAIT', 'FORFEIT'],
    selc_s_attente:   ['LISTE D’ATTENTE', 'WAITING LIST'],
    selc_s_disponible: ['DISPONIBLE', 'AVAILABLE'],
    selc_s_repeche:   ['REPÊCHÉ', 'IN FROM THE LIST'],
    selc_s_dehors:    ['NON QUALIFIÉ', 'NOT QUALIFIED'],
    selc_titre_conf:  ['CONFIRMATIONS', 'CONFIRMATIONS'],
    selc_titre_off:   ['LISTE OFFICIELLE', 'OFFICIAL LIST'],
    selc_sous_off:    ['{n} sélectionnés · verrouillée', '{n} selected · locked'],
    selc_fin:         ['Fin des confirmations', 'Confirmations close'],
    selc_zone_attente: ['LISTE D’ATTENTE', 'WAITING LIST'],
    selc_bilan:       ['{c} confirmés · {a} à confirmer · {l} libérées', '{c} confirmed · {a} to confirm · {l} freed'],
    selc_hors_off:    ['pas dans la liste officielle', 'not on the official list'],
    selq_cloture:    ['Clôture de la sélection', 'Selection closes'],
    selq_close:      ['Sélection close', 'Selection closed'],
    selq_grille:     ['GRILLE', 'GRID'],
    selq_p_q:        ['sélection', 'selection'],
    sel_clos:        ['CLOSE', 'CLOSED'],
    selq_statut_ok:          ['QUALIFIABLE', 'QUALIFYING'],
    selq_statut_ligne:       ['SUR LA LIGNE', 'ON THE LINE'],
    selq_statut_dehors:      ['HORS SÉLECTION', 'OUTSIDE'],
    selq_statut_selectionne: ['SÉLECTIONNÉ', 'SELECTED'],
    selq_statut_pas:         ['PAS SÉLECTIONNÉ', 'NOT SELECTED'],
    selq_statut_inconnu:     ['NON CLASSÉ', 'NOT RANKED'],
    selq_derniere:   ['dernière place qualificative', 'last qualifying place'],
    selq_avance_1:   ['1 place d’avance sur la ligne', '1 place clear of the line'],
    selq_avance_n:   ['{n} places d’avance sur la ligne', '{n} places clear of the line'],
    selq_a_1:        ['à 1 place de la ligne', '1 place from the line'],
    selq_a_n:        ['à {n} places de la ligne', '{n} places from the line'],

    // Le décompte, en toutes lettres. « J-9 » ne se traduit pas, et « 9 j »
    // sur un compteur qui tombe à zéro dans l'heure ne dit pas ce qu'il faut.
    sel_j:           ['{n} j', '{n}d'],
    sel_jh:          ['{n} j {h} h', '{n}d {h}h'],
    sel_h:           ['{n} h', '{n}h'],
    sel_hmin:        ['{n} h {m} min', '{n}h {m}min'],
    sel_min:         ['{n} min', '{n}min'],

    // L'échéance en toutes lettres, sous le décompte.
    //
    // « clôture dans 8 j » ne dit pas QUAND, et c'est justement ce qu'un joueur
    // a besoin de savoir pour décider quand jouer. La clôture tombe à minuit
    // UTC, ce qui fait 02:00 à Paris : appeler ça « mercredi soir » serait
    // faux d'une journée. On donne donc le jour ET l'heure, dans le fuseau du
    // joueur, et on le laisse conclure.
    sel_le:          ['clôture {d}', 'closes {d}'],
    sel_reste:       ['il reste', 'time left'],
    live_lanes:      ['COULOIRS', 'LANES'],
    live_lanes_seul: ['un tour de piste seul : le stade, le chrono, et personne à attendre',
                      'a lap on your own: the stadium, the clock, and nobody to wait for'],
    live_lanes_duel: ['un duel : le vainqueur prend des points, le perdant en rend',
                      'a duel: the winner takes points, the loser gives some back'],
    live_lanes_course: ['une course à {n} : un duel contre chacun, tous comptent au classement des duels',
                        'a {n}-runner race: a duel against each runner, all count on the duel ranking'],
    // LE TOURNOI A ELIMINATION : des manches, le dernier de chacune sort,
    // jusqu'a la finale a deux. Voir worker/src/salle.js.
    tournoi_titre:   ['TOURNOI À ÉLIMINATION', 'ELIMINATION TOURNAMENT'],
    tournoi_option:  ['le dernier de chaque manche sort, jusqu’à la finale à deux',
                      'the last runner of each heat is out, down to a two-runner final'],
    tournoi_min:     ['à partir de 3 couloirs', 'from 3 lanes'],
    tournoi_regle:   ['{n} coureurs, {m} manches : le dernier de chaque manche est éliminé, la finale se court à deux — chaque manche compte au classement des duels',
                      '{n} runners, {m} heats: the last runner of each heat is eliminated, the final is a two-runner race — every heat counts on the duel ranking'],
    tournoi_finale:  ['FINALE', 'FINAL'],
    tournoi_manche:  ['MANCHE {m}/{n}', 'HEAT {m}/{n}'],
    tournoi_en_cours: ['un tournoi se court déjà sur cette piste : on n’y entre plus',
                       'a tournament is already under way on that track: no one can join now'],
    tournoi_en_lice: ['en lice', 'still in'],
    tournoi_sorti:   ['sorti manche {m}', 'out in heat {m}'],
    tournoi_forfait: ['forfait', 'withdrew'],
    tournoi_champion: ['CHAMPION', 'CHAMPION'],
    tournoi_qualifie: ['QUALIFIÉ', 'THROUGH'],
    tournoi_elimine: ['ÉLIMINÉ', 'ELIMINATED'],
    tournoi_out:     ['ÉLIMINÉ', 'OUT'],
    tournoi_place:   ['{p} du tournoi', '{p} in the tournament'],
    tournoi_suivante: ['la manche suivante part dans {s} s', 'the next heat starts in {s} s'],
    tournoi_suivante_finale: ['la finale part dans {s} s', 'the final starts in {s} s'],
    tournoi_pause_sub: ['elle part toute seule à la fin du compte, ou dès que tout le monde est prêt',
                        'it starts on its own when the count ends, or as soon as everyone is ready'],
    tournoi_pret:    ['PRÊT POUR LA SUITE', 'READY FOR THE NEXT HEAT'],
    tournoi_pret_finale: ['PRÊT POUR LA FINALE', 'READY FOR THE FINAL'],
    tournoi_attente: ['tu es prêt — on attend {n}', 'you’re ready — waiting for {n}'],
    tournoi_en_piste: ['MANCHE EN COURS', 'HEAT UNDER WAY'],
    tournoi_regarder: ['REGARDER LA SUITE', 'WATCH THE REST'],
    tournoi_regarder_oui: ['tu suivras chaque manche depuis les tribunes',
                           'you’ll follow every heat from the stands'],
    tournoi_regarder_non: ['les manches se courront sans toi à l’écran',
                           'the heats will run without you on screen'],
    tournoi_tribune: ['ÉLIMINÉ · DANS LES TRIBUNES', 'ELIMINATED · IN THE STANDS'],
    tournoi_sort:    ['{n} est éliminé', '{n} is out'],
    tournoi_sortent: ['{n} sont éliminés', '{n} are out'],
    tournoi_personne: ['ex aequo : personne ne sort, la manche se recourt',
                       'dead heat: nobody is out, the heat is rerun'],
    tournoi_sacre:   ['{n} remporte le tournoi', '{n} wins the tournament'],
    tournoi_sacre_toi: ['tu remportes le tournoi', 'you win the tournament'],
    // Le perdant de la finale n'est pas « elimine » comme les autres : il
    // finit deuxieme, et le titre le dit en argent.
    tournoi_finaliste: ['FINALISTE', 'RUNNER-UP'],
    tournoi_retour:  ['RETOUR AU SALON', 'BACK TO THE LOBBY'],
    tournoi_rejouer: ['NOUVEAU TOURNOI', 'NEW TOURNAMENT'],
    tournoi_rejouer_q: ['NOUVEAU TOURNOI ?', 'NEW TOURNAMENT?'],
    tournoi_classement: ['CLASSEMENT DU TOURNOI', 'TOURNAMENT STANDINGS'],
    // Le nom, avant d'ouvrir ou de rejoindre une salle : une course en direct
    // compte au classement des duels, sous le nom de celui qui court.
    live_nom_motif:  ['Valide ton nom pour courir en direct : c’est sous ce nom que tes duels comptent au classement.',
                      'Confirm your name to race live: your duels count on the ranking under this name.'],
    live_nom_requis: ['valide ton nom pour courir en direct', 'confirm your name to race live'],
    live_won:        ['COURSE GAGNÉE', 'RACE WON'],
    // Au-dela de deux couloirs, on annonce une place et un ordre d'arrivee :
    // ce sont des duels contre chacun, et le titre dit ou l'on a fini.
    live_sur:        ['SUR {n} PARTANTS', 'OF {n} STARTERS'],
    live_ordre:      ['ORDRE D’ARRIVÉE', 'FINISHING ORDER'],
    // Le bilan de ces duels, sous le total des points : combien de partants
    // on a devances, combien nous ont devances.
    live_bilan:      ['{v} duel(s) gagné(s) · {d} perdu(s)', '{v} duel(s) won · {d} lost'],
    live_lost:       ['COURSE PERDUE', 'RACE LOST'],
    // presentation des participants, avant le depart
    pres_title:      ['PRÉSENTATION DES ATHLÈTES', 'ATHLETE INTRODUCTIONS'],
    pres_lane:       ['COULOIR', 'LANE'],
    pres_you:        ['C’EST TOI', 'THAT IS YOU'],
    // LA FICHE DE L'ATHLETE, sous son nom pendant la presentation d'une course
    // de championnat (voir FichePresentation). Ce qu'un speaker dit de lui :
    // son niveau en duel, son bilan, son palmares. Courts, parce qu'ils se
    // lisent en trois secondes, pendant qu'il leve les bras.
    fiche_niveau:     ['NIVEAU EN DUEL', 'DUEL LEVEL'],
    fiche_non_classe: ['NON CLASSÉ', 'UNRANKED'],
    fiche_v:          ['VICTOIRE', 'WIN'],
    fiche_v_pl:       ['VICTOIRES', 'WINS'],
    fiche_d:          ['DÉFAITE', 'LOSS'],
    fiche_d_pl:       ['DÉFAITES', 'LOSSES'],
    fiche_n:          ['MATCH NUL', 'DRAW'],
    fiche_n_pl:       ['MATCHS NULS', 'DRAWS'],
    fiche_palmares:   ['PALMARÈS', 'HONOURS'],
    fiche_monde:      ['MONDE', 'WORLD'],
    palm_vide:        ['Aucune médaille de championnat pour l’instant.', 'No championship medal yet.'],
    palm_erreur:      ['Palmarès indisponible · Réessayer', 'Honours unavailable · Retry'],
    // Le mieux classe en duel de la grille, s'il est seul en tete.
    fiche_favori:     ['LE FAVORI', 'THE FAVOURITE'],
    pres_mic_on:     ['MICRO OUVERT', 'MIC LIVE'],
    pres_mic_off:    ['micro refusé', 'mic declined'],
    mic_winner:      ['LE MOT DU VAINQUEUR', 'THE WINNER SPEAKS'],
    // video de la course : partageable jusqu'a ce qu'elle sorte, deux heures au plus
    review_title:    ['LA VIDÉO DE TA COURSE', 'YOUR RACE VIDEO'],
    // Le rejeu d'un championnat se regarde aussi quand on n'y a pas couru :
    // « ta course » y serait faux, pour un spectateur comme pour un joueur qui
    // revoit la serie d'un autre.
    review_title_rejeu: ['LA VIDÉO DE LA COURSE', 'RACE VIDEO'],
    review_making:   ['enregistrement en cours…', 'recording…'],
    // Un seul libellé pour les deux chemins, comme pour l'affiche : sur
    // téléphone le bouton ouvre la feuille de partage, sur ordinateur il
    // enregistre le fichier. Ce qui a réellement eu lieu se dit dessous.
    review_share:    ['PARTAGER LA VIDÉO', 'SHARE THE VIDEO'],
    review_saved:    ['vidéo enregistrée', 'video saved'],
    review_dl_encore: ['téléchargement lancé — la vidéo reste disponible ici', 'download started — the video stays available here'],
    review_failed:   ['partage impossible', 'sharing failed'],
    review_left:     ['effacée dans {t}', 'deleted in {t}'],
    review_gone:     ['la vidéo a été effacée', 'the video has been deleted'],
    // Partie, et pas effacée : la feuille de partage s'est refermée, donc la
    // vidéo est sortie du jeu — envoyée, enregistrée, ou refusée. Annoncer
    // « effacée » à quelqu'un qui vient de l'envoyer à ses amis lui ferait
    // croire qu'il a perdu ce qu'il vient justement de donner.
    review_rendue:   ['la vidéo est sortie du jeu', 'the video has left the game'],
    review_kept:     ['ce que tu as enregistré reste sur ton téléphone',
                      'what you saved stays on your phone'],
    review_none:     ['cet appareil ne sait pas enregistrer la course',
                      'this device cannot record the race'],
    // Le carton de fin du film — voir game/carton-film.ts. Deux lignes, et pas
    // une de plus : le carton dure une seconde et demie, et il porte deja le
    // chrono, l'epreuve et l'adresse. « DÉFI » précède le code, la seconde
    // ligne dit ce que le code fait — et elle le CONSTATE, comme la charte le
    // demande. Ni « essaie », ni « à toi de jouer » : celui qui regarde décide.
    carton_defi:     ['CODE DU DÉFI', 'CHALLENGE CODE'],
    // Le classement des recruteurs. « Recrue » et non « adversaire » : ce
    // qu'on compte n'est pas qui vous a battu, c'est qui est venu courir —
    // et le mot doit dire que c'est vous qui l'avez amene.
    recr_ouvrir:     ['RECRUTEURS', 'RECRUITERS'],
    recr_title:      ['LES RECRUTEURS', 'THE RECRUITERS'],
    recr_sub:        ['contre qui on court le plus', 'who gets raced the most'],
    // La regle, en une phrase. Elle dit le geste qui fait monter, parce que
    // c'est la seule chose qu'on vient chercher ici.
    recr_regle:      ['Chaque personne qui relève un de tes défis te fait une recrue. Ton code est sur la vidéo de ta course.',
                      'Every person who takes one of your challenges is a recruit. Your code is on the video of your race.'],
    // Le singulier a sa cle. « 1 recrues » est la premiere chose que lira
    // celui qui vient d'en faire une — c'est-a-dire exactement celui qu'on
    // voulait accrocher, et le moment ou le jeu doit avoir l'air soigne.
    recr_recrue:     ['recrue', 'recruit'],
    recr_recrues:    ['recrues', 'recruits'],
    recr_course:     ['course', 'race'],
    recr_courses:    ['courses', 'races'],
    recr_rien:       ['Personne n’a encore couru contre toi.', 'Nobody has raced you yet.'],
    // Pas « partage ! » : on constate qu'une place est libre. La charte
    // bannit l'injonction, et elle a raison — un tableau qui reclame se lit
    // comme une publicite.
    recr_rien_sous:  ['Il suffit d’un code donné.', 'One code given is enough.'],
    recr_vide:       ['le tableau est encore vide', 'the board is still empty'],

    /* LE CLASSEMENT DES NATIONS — le seul tableau qu'on ne gagne pas seul.
       ---------------------------------------------------------------------
       « NATIONS » et non « PAYS » : le mot du sport, celui des championnats
       du jeu, et celui qui dit qu'il s'agit d'une competition entre eux et
       non d'un filtre geographique. */
    nat_ouvrir:      ['NATIONS', 'NATIONS'],
    nat_title:       ['LES NATIONS', 'THE NATIONS'],
    nat_sub:         ['qui court le plus vite, ensemble', 'who runs fastest, together'],
    /* LA REGLE DIT « MEDIANE » ET NON « MOYENNE », parce que ce n'en est pas
       une et que la difference est tout le sujet : une moyenne se laisse
       tirer par un seul chrono, une mediane non. On l'explique en une phrase
       plutot que de laisser croire a un classement au record. */
    nat_regle:       ['Le temps médian des {n} meilleurs de chaque pays. Un seul joueur rapide ne suffit pas : il faut être plusieurs.',
                      'The median time of each country’s top {n}. One fast player is not enough: it takes several.'],
    nat_joueur:      ['joueur', 'player'],
    nat_joueurs:     ['joueurs', 'players'],
    nat_sur_tete:    ['sur la tête', 'behind the leader'],
    /* CE QU'IL MANQUE, ET PAS « TON PAYS N'EST PAS CLASSE ». La premiere
       formule donne un geste a faire, la seconde une porte fermee — et c'est
       precisement le joueur d'un petit pays qu'on veut voir donner son code. */
    nat_manque_un:   ['il manque 1 joueur classé', '1 more ranked player needed'],
    nat_manque:      ['il manque {n} joueurs classés', '{n} more ranked players needed'],
    nat_vide:        ['Aucun pays n’a encore {n} joueurs classés. Le tableau s’ouvrira tout seul.',
                      'No country has {n} ranked players yet. The board will open on its own.'],
    // La signature du pied, a droite — la meme que celle de l'affiche
    // partageable (`poserPied`, trace-affiche.js) et des cartes. Les trois
    // visuels sortent du meme jeu et se croisent dans le meme fil.
    carton_pied:     ['JEU DE SPRINT', 'SPRINT GAME'],
    live_tie:        ['EX AEQUO', 'DEAD HEAT'],
    live_vs:         ['en direct contre {n}', 'live against {n}'],
    live_gap:        ['{s} s d’écart', '{s} s apart'],
    // Le photo-finish d'une arrivee serree en direct : le tableau de course
    // cesse d'afficher une place tant que le chrono de l'autre n'est pas la.
    photo_finish:    ['PHOTO-FINISH', 'PHOTO FINISH'],
    photo_attente:   ['on regarde la photo…', 'checking the photo…'],
    link_in_app:     ['TU AS LE JEU INSTALLÉ ?', 'GAME INSTALLED?'],
    link_in_app_sub: ['ouvre-le depuis ton écran d’accueil et saisis ce code — touche-le pour le copier',
                      'open it from your home screen and enter this code — tap to copy'],
    duel_answered:   ['TON DÉFI A ÉTÉ RELEVÉ', 'YOUR CHALLENGE WAS ANSWERED'],
    duel_more:       ['{n} autre résultat en attente', '{n} more result waiting'],
    duel_mores:      ['{n} autres résultats en attente', '{n} more results waiting'],
    duel_next:       ['SUIVANT', 'NEXT'],
    duel_ok:         ['COMPRIS', 'GOT IT'],
    // mode fantome
    ghost_mode:      ['MODE FANTÔME', 'GHOST MODE'],
    ghost_ahead:     ['DEVANT', 'AHEAD'],
    ghost_behind:    ['DERRIÈRE', 'BEHIND'],
    ghost_level:     ['À HAUTEUR', 'LEVEL'],
    ghost_home:      ['le fantôme a passé la ligne', 'the ghost has crossed the line'],
    ghost_live:      ['le fantôme court à côté de toi', 'the ghost runs beside you'],
    duel_must:       ['lance un défi, ou relève celui d’un ami',
                      'send a challenge, or answer a friend’s'],
    duel_empty:      ['aucun duel joué pour l’instant', 'no duel played yet'],
    duel_pts:        ['pts', 'pts'],
    // Les quatre jeux
    monde_sprinter_sous: ['la ligne droite et le tour de piste', 'the straight and the lap'],
    monde_hurdlers_sous: ['le même couloir, avec dix obstacles dedans',
                          'the same lane, with ten obstacles in it'],
    monde_jumper_sous: ['prendre son élan, et quitter le sol',
                        'build the run-up, and leave the ground'],
    monde_thrower_sous: ['un cercle, un engin, et tout le corps',
                         'a circle, an implement, and the whole body'],
    monde_bientot:   ['BIENTÔT', 'SOON'],
    monde_jouer:     ['JOUER', 'PLAY'],
    // Le lancer du poids.
    //
    // « Mordu » et non « faute » : c'est le mot du terrain, celui que crie le
    // juge quand un lanceur sort du cercle. Un jeu d'athlétisme qui dit
    // « faute » parle comme un jeu, pas comme un stade.
    poids_poussee:   ['POUSSÉE', 'PUSH'],
    poids_angle:     ['ANGLE', 'ANGLE'],
    poids_figer:     ['essai {n} sur {t} — appuie pour figer',
                      'attempt {n} of {t} — tap to lock'],
    poids_suite:     ['appuie pour l’essai suivant', 'tap for the next attempt'],
    poids_mordu:     ['MORDU', 'FOUL'],
    poids_aucune:    ['aucune marque', 'no valid mark'],
    poids_relancer:  ['REFAIRE LE CONCOURS', 'THROW AGAIN'],
    poids_record:    ['record du monde {m} m — {n}, {a}',
                      'world record {m} m — {n}, {a}'],
    // Les cotes des sautoirs restent ici : l’accueil public de Jumper les
    // affiche sous chaque epreuve annoncee « bientot » (Mondes.tsx). Tous les
    // autres mots des sauts vivent dans sauts-mots.js, qui part avec eux.
    triple_cotes:    ['planche à 13 m · fosse jusqu’à 22 m', 'board at 13 m · pit to 22 m'],
    haut_cotes:      ['barre 4 m · montants 4,02 m · tapis 6 × 4 × 0,7 m',
                      'bar 4 m · uprights 4.02 m · mat 6 × 4 × 0.7 m'],
    saut_cotes:      ['élan 40 m · planche 1,22 × 0,20 m · fosse 2,75 m',
                      'run-up 40 m · board 1.22 × 0.20 m · pit 2.75 m'],
    monde_retour:    ['REVENIR À SPRINTER', 'BACK TO SPRINTER'],
    disc_100:        ['100 MÈTRES', '100 METRES'],
    disc_200:        ['200 MÈTRES', '200 METRES'],
    disc_400:        ['400 MÈTRES', '400 METRES'],
    disc_100h:       ['100 M HAIES', '100 M HURDLES'],
    disc_110h:       ['110 M HAIES', '110 M HURDLES'],
    disc_400h:       ['400 M HAIES', '400 M HURDLES'],
    disc_60h:        ['60 M HAIES HOMMES · SALLE', 'MEN’S 60 M HURDLES · INDOOR'],
    disc_60hf:       ['60 M HAIES FEMMES · SALLE', 'WOMEN’S 60 M HURDLES · INDOOR'],
    // le pied de l'accueil de Jumper : ici, et pas dans sauts-mots.js, charge apres lui
    jumper_reglement: ['LE RÈGLEMENT', 'THE RULES'],
    jumper_comment:  ['COMMENT ON SAUTE', 'HOW TO JUMP'],
    disc_longueur:   ['SAUT EN LONGUEUR', 'LONG JUMP'],
    // Hurdlers : ce que la course dit d'une haie, a l'instant ou on la passe.
    // « Trop pres » et « trop loin » plutot que « hache » et « plane » : le
    // joueur doit savoir dans quel sens corriger, pas apprendre un vocabulaire.
    haie_parfait:    ['PARFAIT', 'PERFECT'],
    haie_bon:        ['BIEN', 'GOOD'],
    haie_plane:      ['TROP LOIN', 'TOO FAR'],
    haie_hache:      ['TROP PRÈS', 'TOO CLOSE'],
    // Ce que l'appel du joueur ajoute (canal.ts, APPEL_JOUEUR). « PERCUTE »
    // plutot que « ratee » : le joueur doit entendre le choc, pas un constat.
    haie_percute:    ['PERCUTÉE', 'HIT'],
    haie_jambe:      ['mauvaise jambe', 'wrong leg'],
    // Le ciseau, second temps du geste : on relache le pave et la jambe arriere
    // passe. Les mots sont ceux du bord de piste — un hurdleur doit reconnaitre
    // ce que son entraineur lui dit, pas apprendre un vocabulaire de jeu.
    haie_c_ciseau:   ['CISEAU NET', 'CLEAN SCISSOR'],
    haie_c_bon:      ['CISEAU', 'SCISSOR'],
    haie_c_accroche: ['ACCROCHÉE', 'CLIPPED'],
    haie_c_traine:   ['JAMBE ARRIÈRE', 'TRAIL LEG'],
    haie_c_absent:   ['PAS DE CISEAU', 'NO SCISSOR'],
    haie_c_ms:       ['{n} ms', '{n} ms'],
    // Ce qu'on dit quand la reception a coute le plafond de l'intervalle.
    // « Relance » est le mot du bord de piste : on ne court pas encore, on
    // repart.
    haie_relance:    ['RELANCE', 'REBUILDING'],
    haie_appuis:     ['{n} appuis', '{n} steps'],
    haie_rythme:     ['rythme cassé', 'rhythm broken'],
    haie_n:          ['haie {n}/{t}', 'hurdle {n}/{t}'],
    disc_hauteur:    ['SAUT EN HAUTEUR', 'HIGH JUMP'],
    disc_triple:     ['TRIPLE SAUT', 'TRIPLE JUMP'],
    disc_perche:     ['SAUT À LA PERCHE', 'POLE VAULT'],
    disc_poids:      ['LANCER DE POIDS', 'SHOT PUT'],
    disc_marteau:    ['LANCER DE MARTEAU', 'HAMMER THROW'],
    disc_disque:     ['LANCER DE DISQUE', 'DISCUS THROW'],
    disc_javelot:    ['LANCER DE JAVELOT', 'JAVELIN THROW'],
    // Les piques d'un duel perdu. Ecrites par le jeu et signees du nom de
    // l'adversaire — voir game/piques.ts, qui dit pourquoi. On chambre un
    // ami, on ne l'insulte pas : ce sont des gens qui se connaissent.
    // Le compte doit rester egal a NB_PIQUES : une langue qui en aurait une
    // de moins ferait tomber le tirage sur une clef vide, et `t()` afficherait
    // « pique_12 » en toutes lettres.
    pique_0: ['j’ai même pas eu à forcer.', 'I did not even have to try.'],
    pique_1: ['tu veux que je recommence au ralenti ?',
              'want me to do it again in slow motion?'],
    pique_2: ['j’ai eu le temps de m’ennuyer.', 'I had time to get bored.'],
    pique_3: ['la ligne d’arrivée, c’est de ce côté-ci.',
              'the finish line is over on this side.'],
    pique_4: ['merci pour l’échauffement.', 'thanks for the warm-up.'],
    pique_5: ['j’ai regardé derrière, il n’y avait personne.',
              'I looked back and there was nobody there.'],
    pique_6: ['tu as couru ? je n’ai rien vu passer.',
              'you ran? I did not see anything go by.'],
    pique_7: ['garde ce chrono, il fera un beau souvenir.',
              'keep that time, it will make a nice souvenir.'],
    pique_8: ['préviens-moi quand tu arrives, j’attends.',
              'let me know when you get here, I’m waiting.'],
    pique_9: ['c’était ton meilleur, ou tu en gardais ?',
              'was that your best, or were you saving some?'],
    pique_10: ['on remet ça quand tu veux, j’ai la journée.',
               'again whenever you like, I’ve got all day.'],
    pique_11: ['joli départ. C’est la suite qui a péché.',
               'nice start. It’s the rest that let you down.'],
    pique_12: ['la prochaine fois, pars au coup de feu.',
               'next time, try leaving on the gun.'],
    pique_13: ['rassure-toi, le chronomètre a bien marché.',
               'don’t worry, the clock was working fine.'],
    pique_14: ['la prochaine, je m’échauffe. Promis.',
               'next one I’ll warm up. Promise.'],
    pique_15: ['tu progresses. J’imagine.', 'you’re getting better. I assume.'],

    // ------------------------------------------------------- objectif du jour
    //
    // Le titre et la phrase de l'objectif viennent du SERVEUR, pas d'ici : ils
    // portent le chrono du joueur, que seul le serveur connait au moment ou il
    // le calcule. Ce qui suit est le decor autour — les etiquettes fixes, qui
    // se traduisent comme le reste.
    obj_titre:      ['OBJECTIF DU JOUR', 'OBJECTIVE OF THE DAY'],
    obj_cible:      ['à battre : {t} s', 'to beat: {t} s'],
    obj_record:     ['ton record : {t} s', 'your best: {t} s'],
    obj_reste:      ['il te manque {n} centièmes', '{n} hundredths short'],
    obj_reste_1:    ['il te manque 1 centième', '1 hundredth short'],
    obj_essais:     ['{n} essais', '{n} tries'],
    obj_essai_1:    ['1 essai', '1 try'],
    obj_valide:     ['OBJECTIF VALIDÉ', 'OBJECTIVE CLEARED'],
    obj_points:     ['+{n} pts', '+{n} pts'],
    obj_aucun:      ['pas d\u2019objectif en cours', 'no objective running'],
    obj_classement: ['CLASSEMENT DES OBJECTIFS', 'OBJECTIVES RANKING'],
    obj_serie:      ['série : {n} jours', 'streak: {n} days'],
    obj_serie_1:    ['série : 1 jour', 'streak: 1 day'],
    obj_valides:    ['{n} validés', '{n} cleared'],
    // Et quand on GAGNE : un boost, pas une pique. Ni la meme voix, ni le meme
    // but. Les lignes du dessus sont la parole de l'adversaire et elles
    // piquent ; celles-ci sont le jeu qui parle au vainqueur, et elles
    // portent. On ne degonfle pas quelqu'un qui vient de gagner — il est venu
    // chercher exactement ce moment-la. Le compte doit rester egal a
    // NB_BOOSTS.
    boost_0: ['personne ne t’a vu passer.', 'nobody even saw you go past.'],
    boost_1: ['c’est propre. Vraiment propre.', 'that was clean. Really clean.'],
    boost_2: ['ce chrono-là, tu peux le raconter.',
              'that’s a time worth telling people about.'],
    boost_3: ['tu étais devant, et ça se voyait.',
              'you were in front, and it showed.'],
    boost_4: ['voilà ce que ça donne quand tu pars bien.',
              'that’s what it looks like when you start right.'],
    boost_5: ['rien à dire : c’est mérité.', 'nothing to argue with — you earned it.'],
    boost_6: ['garde cette course en tête. C’est ton niveau.',
              'remember this race. That’s your level.'],
    boost_7: ['la ligne était à toi.', 'that finish line was yours.'],
    /* LE TCHAT RAPIDE, dans les salles de course (voir game/tchat-rapide.ts).
     *
     * Des phrases ecrites par le jeu, envoyees par les joueurs : c'est
     * l'identifiant qui voyage, et chaque telephone ecrit la phrase dans SA
     * langue. Trois familles, dans la voix du reste du jeu :
     * - les PIQUES chambrent comme celles des duels, sans jamais blesser — on
     *   les envoie a un inconnu autant qu'a un ami ;
     * - les ENCOURAGEMENTS parlent comme le starter et les boosts ;
     * - l'ARCADE parle comme la borne, et ses mots ne se traduisent pas, pour
     *   la raison que donne COMBO plus bas.
     * Une cle ajoutee ici doit l'etre aussi dans les deux listes : celle du jeu
     * et celle du serveur (worker/src/tchat-rapide.js), qui refuse le reste. */
    rapide_p_echauffement: ['Merci pour l’échauffement.', 'Thanks for the warm-up.'],
    rapide_p_ralenti:      ['Je te la refais au ralenti ?', 'Want it again in slow motion?'],
    rapide_p_personne:     ['J’ai regardé derrière. Personne.', 'I looked back. Nobody.'],
    rapide_p_blocs:        ['Tu dors dans les blocs ?', 'Asleep in the blocks?'],
    rapide_p_forcer:       ['Même pas forcé.', 'Didn’t even try.'],
    rapide_p_ligne:        ['La ligne, c’est par là.', 'Finish line’s that way.'],
    rapide_e_marques:      ['À vos marques.', 'On your marks.'],
    rapide_e_meilleur:     ['Que le meilleur gagne.', 'May the best one win.'],
    rapide_e_envoie:       ['Allez, envoie !', 'Come on, send it!'],
    rapide_e_propre:       ['C’est propre.', 'That was clean.'],
    rapide_e_bien:         ['Bien couru.', 'Well run.'],
    rapide_e_revanche:     ['Revanche ?', 'Rematch?'],
    rapide_a_go:           ['GO GO GO !', 'GO GO GO!'],
    rapide_a_perfect:      ['PERFECT !', 'PERFECT!'],
    rapide_a_photo:        ['PHOTO-FINISH !', 'PHOTO FINISH!'],
    rapide_a_combo:        ['COMBO !', 'COMBO!'],
    rapide_ouvrir:         ['Tchat rapide', 'Quick chat'],
    rapide_piques:         ['PIQUES', 'TRASH TALK'],
    rapide_encouragements: ['ENCOURAGEMENTS', 'CHEERS'],
    rapide_arcade:         ['ARCADE', 'ARCADE'],
    // Une bulle de la tribune dont le nom n'est pas verifie : elle part sans
    // nom plutot que sous celui de quelqu'un d'autre.
    rapide_tribune:        ['Tribune', 'Stands'],
    rapide_couper:         ['Couper les bulles', 'Mute bubbles'],
    rapide_remettre:       ['Remettre les bulles', 'Show bubbles'],
    rapide_attends:        ['doucement…', 'easy…'],
    rapide_fermer:         ['Fermer', 'Close'],
    // Le mot du vainqueur
    mot_titre:       ['LAISSE UN MOT À {n}', 'LEAVE {n} A WORD'],
    mot_placeholder: ['chambre-le en deux phrases', 'needle them in two lines'],
    mot_vocal:       ['LA VOIX', 'VOICE'],
    mot_ecouter:     ['RÉÉCOUTER', 'REPLAY'],
    mot_refaire:     ['recommencer', 'record again'],
    mot_envoyer:     ['ENVOYER', 'SEND'],
    mot_envoye:      ['{n} le lira en revenant', '{n} will read it when they come back'],
    // LE MOT D'UNE COURSE s'adresse aux sept autres, pas a un adversaire.
    // « Laisse un mot a Untel » n'a plus de sens quand ils sont sept ; et
    // « il le lira » non plus quand c'est « ils le liront ».
    mot_titre_course:  ['LAISSE UN MOT AUX AUTRES', 'LEAVE THE OTHERS A WORD'],
    mot_envoye_course: ['les autres le liront en revenant', 'the others will read it when they come back'],
    mot_du_vainqueur:  ['LE MOT DU VAINQUEUR', 'THE WINNER SPOKE'],
    mot_ecouter_voix:  ['ÉCOUTER', 'LISTEN'],
    // L'IMAGE DE L'ARRIVEE, a cote de la video. Le libelle dit lequel des deux
    // on emporte : « partager » tout seul, sur un ecran qui propose deja une
    // video, ne dit pas ce qui sortira.
    champ_image:       ['L\u2019IMAGE DU RÉSULTAT', 'RESULT IMAGE'],
    champ_image_faite: ['image enregistrée', 'image saved'],
    champ_image_ratee: ['impossible de fabriquer l\u2019image', 'could not build the image'],
    mot_micro_refuse: ['le micro est refusé — le texte marche aussi',
                       'the mic was refused — text works too'],
    mot_ecouter_sa_voix: ['ÉCOUTER CE QU’IL A DIT', 'HEAR WHAT THEY SAID'],
    mot_ephemere:    ['ce vocal disparaît quand tu fermes cette fenêtre',
                      'this recording vanishes when you close this window'],
    mot_illisible:   ['ce message ne se lit pas sur cet appareil',
                      'this message will not play on this device'],
    // L'ecoute de controle, avant l'envoi, qui n'a rien rendu.
    mot_ecoute_ratee: ['rien ne sort — monte le volume ou réenregistre',
                       'nothing plays — turn the volume up or record again'],
    // Le mot d'un duel EN DIRECT : l'autre est encore la, il ne « le lira pas
    // en revenant » ; et la voix s'efface au quart d'heure, pas a la fermeture
    // d'une fenetre qu'il n'ouvre pas (voir VOIX_DIRECT_MS, worker/src/mot.js).
    mot_envoye_direct:   ['envoyé à {n}', 'sent to {n}'],
    mot_ephemere_direct: ['ce vocal s’efface du serveur dans le quart d’heure',
                          'this recording is wiped from the server within fifteen minutes'],
    // La reponse du perdant au mot du vainqueur. Une liste fermee, et seul
    // l'identifiant voyage — voir game/mot.ts (REPONSES) et worker/src/mot.js,
    // qui doivent garder les memes cles. La voix du coureur battu : beau
    // joueur, ou de mauvaise foi assumee (le vent, l'echauffement, les
    // blocs). Jamais une pique retournee : on ne chambre pas celui qui vient
    // de gagner, on lui repond. Et rien d'accorde au genre de qui parle.
    reponse_r_bien:         ['Bien couru. Rien à dire.', 'Well run. Nothing to say.'],
    reponse_r_note:         ['Chrono noté. Je viens le chercher.', 'Time noted. I’m coming for it.'],
    reponse_r_prochaine:    ['La prochaine est pour moi.', 'Next one’s mine.'],
    reponse_r_echauffement: ['J’étais encore à l’échauffement.', 'I was still warming up.'],
    reponse_r_vent:         ['Vent de face. Je dis ça, je dis rien.', 'Headwind. Just saying.'],
    reponse_r_blocs:        ['J’ai dormi dans les blocs.', 'I napped in the blocks.'],
    reponse_titre:   ['RÉPONDS À {n}', 'ANSWER {n}'],
    // Le mot ecrit entre dans le prive (9/12) : on y repond en texte libre.
    reponse_prive:   ['RÉPONDRE À {n}', 'REPLY TO {n}'],
    reponse_prive_d: ['Son mot est dans vos messages privés', 'Their message is in your private chat'],
    reponse_envoyee: ['{n} la lira en revenant', '{n} will read it when they come back'],
    reponse_recue:   ['{n} TE RÉPOND', '{n} ANSWERS'],
    reponse_ratee:   ['pas parti — réessaie', 'not sent — try again'],

    /* Signaler et bloquer. Deux gestes qui ne se confondent pas : signaler
       s'adresse a un humain qui lira plus tard, bloquer agit tout de suite. */
    mod_signaler:    ['signaler', 'report'],
    mod_titre:       ['Pourquoi signales-tu ce mot ?', 'Why are you reporting this?'],
    mod_explique:    ['Un signalement est lu par quelqu’un. Bloquer, c’est immédiat.',
                      'A report is read by a person. Blocking takes effect at once.'],
    mod_insulte:     ['insulte', 'insult'],
    mod_haine:       ['haine, racisme', 'hate, racism'],
    mod_sexuel:      ['sexuel', 'sexual'],
    mod_menace:      ['menace', 'threat'],
    mod_autre:       ['autre', 'other'],
    mod_envoye:      ['Signalé. Quelqu’un le lira.', 'Reported. Someone will read it.'],
    mod_deja:        ['déjà signalé', 'already reported'],
    mod_bloquer:     ['bloquer {n}', 'block {n}'],
    mod_bloque:      ['{n} ne pourra plus t’écrire.', '{n} can no longer write to you.'],
    mod_annuler:     ['annuler', 'cancel'],
    mod_champ_bouton: ['Signaler un message', 'Report a message'],
    mod_champ_quoi:   ['Que veux-tu signaler ?', 'What do you want to report?'],
    mod_champ_bulle:  ['Bulle', 'Bubble'],
    mod_champ_mot:    ['Mot du vainqueur', 'Winner’s message'],
    mod_champ_voix:   ['Message vocal', 'Voice message'],
    mod_champ_lu:     ['Un signalement est lu par quelqu’un. Rien ne disparaît tout de suite.',
                       'A report is read by a person. Nothing disappears right away.'],
    mod_champ_rate:   ['Le signalement n’est pas parti. Réessaie, ou écris à contact@sprinter-game.com.',
                       'The report was not sent. Try again, or write to contact@sprinter-game.com.'],
    legal_conditions: ['conditions', 'terms'],
    legal_vie_privee: ['confidentialité', 'privacy'],
    legal_suppression: ['supprimer mes données', 'delete my data'],
    legal_pub:       ['choix pub', 'ad choices'],
    reg_titre:       ['PARAMÈTRES', 'SETTINGS'],
    prof_titre:      ['PROFIL', 'PROFILE'],
    prof_modifier:   ['modifier', 'edit'],
    prof_records:    ['RECORDS', 'RECORDS'],
    prof_courses:    ['{n} courses terminées', '{n} races finished'],
    prof_sauve:      ['Dernière sauvegarde', 'Last save'],
    prof_jamais:     ['jamais', 'never'],
    prof_sauver:     ['sauvegarder', 'save'],
    prof_sauve_ok:   ['sauvegardé', 'saved'],
    prof_sauve_ko:   ['pas de réseau', 'no network'],
    prof_non_reserve: ['réserve ton nom pour sauvegarder', 'reserve your name to save'],
    prof_reserver:   ['réserver', 'reserve'],
    prof_code:       ['Code de récupération', 'Recovery code'],
    prof_code_note:  ['Garde-le : il te rend ton nom sur un autre téléphone.', 'Keep it: it gives you your name back on another phone.'],
    prof_copier:     ['copier', 'copy'],
    prof_copie:      ['copié', 'copied'],
    succ_titre:      ['SUCCÈS', 'ACHIEVEMENTS'],
    succ_compte:     ['{n} sur {t}', '{n} of {t}'],
    succ_course_1:   ['Premier départ', 'First start'],
    succ_course_1_d: ['Termine une course', 'Finish a race'],
    succ_course_10:  ['Habitué du stade', 'Regular'],
    succ_course_10_d: ['Termine 10 courses', 'Finish 10 races'],
    succ_course_50:  ['Pointes usées', 'Worn spikes'],
    succ_course_50_d: ['Termine 50 courses', 'Finish 50 races'],
    succ_course_100: ['Centurion', 'Centurion'],
    succ_course_100_d: ['Termine 100 courses', 'Finish 100 races'],
    succ_course_300: ['Infatigable', 'Tireless'],
    succ_course_300_d: ['Termine 300 courses', 'Finish 300 races'],
    succ_epreuves_3: ['Touche-à-tout', 'All-rounder'],
    succ_epreuves_3_d: ['Cours 3 épreuves différentes', 'Run 3 different events'],
    succ_epreuves_6: ['Polyvalent', 'Versatile'],
    succ_epreuves_6_d: ['Cours 6 épreuves différentes', 'Run 6 different events'],
    succ_haies:      ['Par-dessus', 'Over the top'],
    succ_haies_d:    ['Termine une course de haies', 'Finish a hurdles race'],
    succ_salle:      ['Sous le toit', 'Under the roof'],
    succ_salle_d:    ['Termine une course en salle', 'Finish an indoor race'],
    succ_saut:       ['Envol', 'Lift-off'],
    succ_saut_d:     ['Réussis un saut mesuré', 'Land a measured jump'],
    succ_carriere_1: ['Première carrière', 'First career'],
    succ_carriere_1_d: ['Gagne une carrière', 'Win a career'],
    succ_carriere_10: ['Vétéran', 'Veteran'],
    succ_carriere_10_d: ['Gagne 10 carrières', 'Win 10 careers'],
    succ_carriere_30: ['Aux portes de la Légende', 'At the gates of Legend'],
    succ_carriere_30_d: ['Gagne 30 carrières', 'Win 30 careers'],
    succ_legende:    ['Légende', 'Legend'],
    succ_legende_d:  ['Accomplis la Légende', 'Complete the Legend'],
    succ_vedette_1:  ['Tombeur', 'Giant slayer'],
    succ_vedette_1_d: ['Bats une vedette', 'Beat a star'],
    succ_vedette_3:  ['Chasseur de vedettes', 'Star hunter'],
    succ_vedette_3_d: ['Bats 3 vedettes', 'Beat 3 stars'],
    succ_tenue:      ['Nouvelle tenue', 'New kit'],
    succ_tenue_d:    ['Gagne une tenue', 'Win a kit'],
    succ_marchal:    ['Dossier Marchal', 'The Marchal file'],
    succ_marchal_d:  ['Vois les 13 pièces du dossier', 'See all 13 pieces of the file'],
    reg_affichage:   ['Affichage en course', 'Race graphics'],
    reg_classique:   ['Classique', 'Classic'],
    reg_performance: ['Performance', 'Performance'],
    reg_actif_2d:    ['Mode Performance actif. Même chrono, graphismes allégés.', 'Performance mode on. Same timing, lighter graphics.'],
    reg_secours_2d:  ['3D indisponible. Le jeu continue en 2D. Choisis 3D pour réessayer.', '3D unavailable. You can keep playing in 2D or select 3D to retry.'],
    reg_qualite:     ['Qualité', 'Quality'],
    reg_q_economie:  ['Économie', 'Saver'],
    reg_q_auto:      ['Auto', 'Auto'],
    reg_q_haute:     ['Haute', 'High'],
    reg_q_economie_n: ['Image allégée pour ménager la batterie. Même chrono.', 'Lighter image to spare the battery. Same timing.'],
    reg_q_auto_n:    ['Le jeu baisse la qualité tout seul si le téléphone peine.', 'The game lowers quality by itself if the phone struggles.'],
    reg_q_haute_n:   ['La plus belle image. Consomme et chauffe plus.', 'The best image. Uses more battery and runs warmer.'],
    reg_son:         ['Son et musique', 'Sound and music'],
    reg_vibration:   ['Vibration', 'Vibration'],
    reg_sans_vibreur: ['pas de vibreur sur cet appareil', 'no vibration on this device'],
    reg_langue:      ['Langue', 'Language'],
    reg_pub:         ['Gérer mon consentement pub', 'Manage ad consent'],
    reg_bloques:     ['Joueurs bloqués', 'Blocked players'],
    reg_notif:       ['Notifications', 'Notifications'],
    reg_notif_note:  ['Coupe tout, ou mets en pause ce que tu ne veux plus recevoir sur ce téléphone.', 'Turn everything off, or pause what you no longer want on this phone.'],
    reg_notif_tout:  ['Toutes les notifications', 'All notifications'],
    reg_notif_tchat: ['Tchat et messages', 'Chat and messages'],
    reg_notif_classement: ['Quand on te double', 'When someone passes you'],
    reg_notif_championnats: ['Championnats', 'Championships'],
    reg_notif_defis: ['Défis, duels et relais', 'Challenges, duels and relays'],
    reg_notif_objectif: ['Objectif du jour', 'Daily objective'],
    reg_notif_annonces: ['Annonces du jeu', 'Game announcements'],
    reg_notif_hors_ligne: ['Réglage indisponible sans connexion.', 'Setting unavailable offline.'],
    reg_bloques_note:['Tu ne vois plus leurs messages ni leurs mots.', 'You no longer see their messages or words.'],
    reg_debloquer:   ['Débloquer', 'Unblock'],
    sp_titre:        ['Sans pubs', 'No ads'],
    sp_note:         ['La 2e chance de carrière sans regarder de vidéo, à vie.', 'Your career second chance without watching a video, for life.'],
    sp_indispo:      ['indisponible', 'unavailable'],
    sp_acquis:       ['acquis', 'owned'],
    sp_restaurer:    ['Restaurer mes achats', 'Restore purchases'],
    sp_restaure_rien: ['aucun achat à restaurer', 'nothing to restore'],
    pub_offerte:     ['2E CHANCE · OFFERTE', '2ND CHANCE · FREE'],
    duel_revanche:   ['PRENDRE MA REVANCHE', 'GET MY REVENGE'],
    duel_revanche_saut: ['les mêmes sauts à battre — bats-les, et le défi repart chez lui',
                         'the same jumps to beat — beat them and the challenge goes back'],
    duel_revanche_sub: ['même épreuve — à toi de poser le chrono',
                        'same event — your turn to set the time'],
    duel_renvoyer:   ['renvoie le code à {n}', 'send the code back to {n}'],
    // La revanche part toute seule, et seulement si elle a battu le chrono
    // qu'elle venge : on ne derange pas quelqu'un avec un temps moins bon.
    duel_revanche_envoyee: ['REVANCHE ENVOYÉE', 'REVENGE SENT'],
    // La revanche est partie, mais le serveur n'a retrouve personne : ce
    // n'est pas la meme chose qu'un defi lance depuis le classement, ou l'on
    // sait que la personne manque au TOP 500 de l'epreuve. Ici on ne sait pas
    // pourquoi — on dit donc ce qui reste vrai, et ce qu'il reste a faire.
    os_revanche_sans_cible: ['{n} n’a pas pu être prévenu — envoie-lui le code toi-même',
                             '{n} could not be notified — send them the code yourself'],
    duel_revanche_ratee_titre: ['PAS ENCORE', 'NOT YET'],
    duel_revanche_ratee: ['il fallait descendre sous {s} s pour renvoyer le défi à {n} — rien n’est parti',
                          'you needed under {s} s to send the challenge back to {n} — nothing went out'],
    // Faux depart en one shot : la revanche se regagne par une pub (RevanchePub.tsx).
    duel_revanche_fd_pub: ['faux départ — une pub ou des BENBEDOLLARS pour retenter ta revanche contre {n}, sinon RECOMMENCER repart sans elle',
                           'false start — an ad or BENBEDOLLARS to retry your rematch against {n}, otherwise RESTART goes on without it'],
    duel_revanche_etape: ['ta revanche contre {n}', 'your rematch against {n}'],
    // Faux depart rachetable hors revanche (OneShotEndScreen, repriseOS).
    fd_reprise:       ['faux départ — une pub ou des BENBEDOLLARS pour ta revanche au {e}, tes chronos d’avant gardés',
                       'false start — an ad or BENBEDOLLARS for your rematch at the {e}, your earlier times kept'],
    fd_reprise_duel:  ['faux départ — une pub ou des BENBEDOLLARS pour ta revanche au {e} ; rien n’est encore parti chez ton adversaire',
                       'false start — an ad or BENBEDOLLARS for your rematch at the {e}; nothing has been sent to your rival yet'],
    false_out_suspens: ['éliminé — le duel n’est pas encore perdu', 'eliminated — the duel is not lost yet'],
    fd_renoncer_duel: ['J’abandonne le duel', 'I give up the duel'],
    duel_revanche_fd_perdue: ['faux départ — la revanche contre {n} est perdue, RECOMMENCER repart sur une course neuve',
                              'false start — the rematch against {n} is lost, RESTART starts a fresh race'],
    // L'echelle des divisions. Les noms viennent de l'athletisme francais
    // plutot que des metaux : on ne monte pas de bronze en argent, on passe du
    // departemental au regional.
    rang_departemental: ['DÉPARTEMENTAL', 'COUNTY'],
    rang_regional:   ['RÉGIONAL', 'REGIONAL'],
    rang_national:   ['NATIONAL', 'NATIONAL'],
    rang_elite:      ['ÉLITE', 'ELITE'],
    rang_legende:    ['LÉGENDE', 'LEGEND'],
    // La forme courte, pour les lignes ou le pseudo doit passer avant le rang.
    rang_court_departemental: ['DÉP.', 'CTY'],
    rang_court_regional: ['RÉG.', 'REG'],
    rang_court_national: ['NAT.', 'NAT'],
    rang_court_elite: ['ÉLITE ', 'ELITE '],
    rang_court_legende: ['LÉGENDE', 'LEGEND'],
    duel_lp:         ['PL', 'LP'],
    duel_monte_a11y: ['monte de {n} places', 'up {n} places'],
    duel_descend_a11y: ['descend de {n} places', 'down {n} places'],
    duel_lp_long:    ['points de ligue', 'league points'],
    // La distance fait partie de l'annonce : un joueur monte en national sur
    // 400 m, pas sur les trois distances a la fois.
    duel_promu:      ['TU MONTES EN {r} — {e}', 'PROMOTED TO {r} — {e}'],
    duel_relegue:    ['TU DESCENDS EN {r} — {e}', 'RELEGATED TO {r} — {e}'],
    duel_reste:      ['{n} avant la division suivante', '{n} to the next division'],
    duel_regle:      ['relever un défi rapporte plus que le lancer : le chrono est déjà posé, et tu sais ce que tu dois battre.',
                      'answering a challenge pays more than sending one: the time is already on the board, and you know what to beat.'],
    duel_record:     ['{v}V · {d}D · {n}N', '{v}W · {d}L · {n}D'],
    /* LA SERIE DE VICTOIRES, dans le vocabulaire d'arcade.
     *
     * Les quatre textes qui suivent sont les SEULS du jeu identiques en
     * francais et en anglais, et c'est voulu. COMBO se lit pareil des deux
     * cotes — c'est le mot que tout joueur a appris devant une borne, sans
     * qu'on le lui traduise — et le « × » dit multiplicateur sans qu'on ait a
     * l'ecrire. Les traduire aurait donne « SERIE » d'un cote et « STREAK »
     * de l'autre : deux mots corrects, aucun des deux arcade.
     *
     * `serie_titre`, lui, reste traduit : ce n'est pas ce qui s'affiche, c'est
     * ce que lisent l'infobulle et le lecteur d'ecran — a qui « COMBO ×5 » ne
     * dirait rien, et pour qui la couleur de la flamme ne dit rien non plus.
     */
    serie_titre:     ['{n} victoires d’affilée', '{n} wins in a row'],
    /** Au classement, a cote du nom : la forme la plus courte. */
    serie_combo:     ['COMBO ×{n}', 'COMBO ×{n}'],
    /** En fin de duel, ou la place existe pour dire de quoi il s'agit. */
    serie_allumee:   ['COMBO {n} WIN', 'COMBO {n} WIN'],
    /** Quand elle casse. Le terme consacre, et il ne se traduit pas non plus. */
    serie_eteinte:   ['COMBO BREAK ×{n}', 'COMBO BREAK ×{n}'],
    /** A une ou deux victoires du seuil : ce qui reste a faire. */
    serie_approche:  ['{n} AVANT COMBO', '{n} TO COMBO'],
    /** La plus longue jamais tenue, gardee a cote de celle en cours. */
    serie_best:      ['BEST {n}', 'BEST {n}'],
    serie_best_a11y: ['meilleure série : {n}', 'best streak: {n}'],
    /** Le sursis, dans les derniers jours : « COMBO ×9 · 2 J ». */
    serie_reste:     ['{n} J', '{n} D'],
    serie_reste_1:   ['DERNIER JOUR', 'LAST DAY'],
    serie_reste_a11y: ['le combo s’éteint dans {n} jours sans duel',
                       'combo ends in {n} days without a duel'],
    duel_you:        ['TOI', 'YOU'],
    duel_since:      ['depuis ta dernière visite', 'since your last visit'],
    /* QUI EST LA. Le point vert dit « dispo tout de suite », l'ambre « la,
       mais occupe » ; le mot a cote dit a quoi. Voir game/presence.ts. */
    pres_n:          ['{n} en ligne', '{n} online'],
    pres_filtre:     ['EN LIGNE', 'ONLINE'],
    pres_filtre_a11y: ['ne montrer que les joueurs en ligne', 'show online players only'],
    pres_personne:   ['personne d’autre n’est en ligne sur ce classement',
                      'nobody else on this ladder is online'],
    pres_tout:       ['VOIR TOUT LE CLASSEMENT', 'SHOW THE WHOLE LADDER'],
    pres_hors_classement: ['EN LIGNE · PAS ENCORE CLASSÉS SUR CETTE ÉPREUVE',
                           'ONLINE · NOT YET RANKED IN THIS EVENT'],
    pres_menu:       ['dispo', 'available'],
    pres_course:     ['en course', 'racing'],
    pres_duel:       ['en duel', 'in a duel'],
    pres_direct:     ['en direct', 'in a live race'],
    pres_championnat: ['en championnat', 'in the championship'],
    pres_relais:     ['en relais', 'in a relay'],
    pres_a11y:       ['en ligne', 'online'],
    duel_unranked:   ['tu n’es pas encore classé — joue un duel', 'not ranked yet — play a duel'],
    // Deux phrases, parce que ce sont deux situations : n'avoir jamais joué de
    // duel, et en avoir joué ailleurs. Dire « tu n'es pas classé » à quelqu'un
    // qui est régional sur 100 m serait faux — il n'est pas classé ICI.
    duel_unranked_ici: ['pas encore classé sur cette distance — chaque distance a son échelle',
                        'not ranked on this distance yet — each distance has its own ladder'],
    duel_ailleurs:   ['TES AUTRES DISTANCES', 'YOUR OTHER DISTANCES'],
    /* L'ARÈNE DES DUELS (aperçu, ?apercu-duels) — voir screens/arene/. Aucun
       de ces textes n'annonce un gain de points : le barème dépend de la
       position de chacun, l'écran ne dit que ce qui se mesure. */
    arene_podium:      ['LE PODIUM', 'THE PODIUM'],
    arene_ton_duel:    ['TON PROCHAIN DUEL', 'YOUR NEXT DUEL'],
    arene_a_battre:    ['À DÉPASSER', 'TO PASS'],
    arene_menace:      ['DANS TON DOS', 'ON YOUR HEELS'],
    arene_ecart_dessus: ['{n} PL devant toi', '{n} LP ahead of you'],
    arene_ecart_dessous: ['{n} PL derrière toi', '{n} LP behind you'],
    arene_egalite:     ['à égalité de points', 'level on points'],
    arene_defier_nom:  ['DÉFIER {nom}', 'CHALLENGE {nom}'],
    // Plusieurs adversaires d'un coup (11/12/2026) : une course, le meme fantome chez chacun.
    arene_defier_n:    ['DÉFIER {n} JOUEURS', 'CHALLENGE {n} PLAYERS'],
    arene_tous_choisir: ['TOUS', 'ALL'],
    arene_aucun:       ['AUCUN', 'NONE'],
    arene_vider:       ['vider la sélection', 'clear selection'],
    arene_selection_aide: ['une seule course : ton fantôme part chez chacun à l’arrivée',
                           'one race: your ghost goes to each of them at the finish'],
    arene_en_tete:     ['tu mènes ce classement — chaque duel relevé contre toi le met en jeu',
                        'you lead this ladder — every challenge you take puts it on the line'],
    arene_propose:     ['ADVERSAIRE PROPOSÉ', 'SUGGESTED OPPONENT'],
    arene_ca_bouge:    ['ÇA BOUGE', 'ON THE MOVE'],
    arene_passe:       ['{nom} passe {r}', '{nom} moves to {r}'],
    arene_monte:       ['{nom} +{n} places', '{nom} +{n} spots'],
    arene_dispo:       ['{n} adversaires dispo', '{n} opponents available'],
    arene_dispo_1:     ['1 adversaire dispo', '1 opponent available'],
    arene_tous:        ['TOUS', 'ALL'],
    arene_autour:      ['AUTOUR DE MOI', 'AROUND ME'],
    arene_feu:         ['EN FEU', 'ON FIRE'],
    arene_filtres_a11y: ['filtrer le classement', 'filter the ladder'],
    arene_classes:     ['{n} classés', '{n} ranked'],
    arene_bilan:       ['BILAN', 'RECORD'],
    arene_taux:        ['VICTOIRES', 'WIN RATE'],
    arene_lances:      ['LANCÉS · RELEVÉS', 'SENT · ANSWERED'],
    arene_dernier:     ['DERNIER DUEL', 'LAST DUEL'],
    arene_serie:       ['SÉRIE', 'STREAK'],
    arene_toi_devant:  ['tu as {n} PL d’avance sur lui', 'you are {n} LP ahead'],
    arene_lui_devant:  ['{n} PL à reprendre', '{n} LP to make up'],
    arene_ma_place:    ['MA PLACE', 'MY SPOT'],
    arene_injoignable: ['classement injoignable pour l’instant', 'ladder unreachable right now'],
    arene_reessayer:   ['RÉESSAYER', 'RETRY'],
    arene_personne:    ['personne ici pour l’instant', 'nobody here right now'],
    arene_detail_a11y: ['voir le détail de {nom}', 'show details for {nom}'],
    /* Le pouls des duels, sur l'accueil (screens/arene/PoulsDuels). */
    pouls_titre:       ['ARÈNE DES DUELS', 'DUEL ARENA'],
    pouls_rival:       ['{nom} à {n} PL devant', '{nom} {n} LP ahead'],
    pouls_egalite:     ['à égalité avec {nom}', 'level with {nom}'],
    pouls_tete:        ['tu mènes le classement', 'you lead the ladder'],
    pouls_entrer:      ['un duel et tu es classé', 'one duel gets you ranked'],
    pouls_gagne:       ['+{n} places depuis ta visite', '+{n} spots since your visit'],
    pouls_perdu:       ['−{n} places depuis ta visite', '−{n} spots since your visit'],
    duel_won:        ['DUEL GAGNÉ', 'DUEL WON'],
    duel_lost:       ['DUEL PERDU', 'DUEL LOST'],
    duel_tie:        ['MATCH NUL', 'DRAW'],
    duel_final:      ['résultat définitif — un défi ne se rejoue pas',
                      'final result — a challenge cannot be replayed'],
    duel_delta:      ['{p} point', '{p} point'],
    duel_deltas:     ['{p} points', '{p} points'],
    false_out:       ['FAUX DÉPART', 'FALSE START'],
    // Deux faux departs, deux phrases. Engage dans un duel, partir avant le
    // signal fait perdre et rien ne se reprend. Seul sur la piste, on n'a rien
    // promis a personne : la course s'arrete, elle ne coute rien, et on la
    // reprend. Annoncer une defaite la ou il n'y a pas d'adversaire etait un
    // mensonge que l'ecran racontait tout seul.
    false_out_sub:   ['éliminé — le duel est perdu', 'eliminated — the duel is lost'],
    false_out_seul:  ['éliminé — cette course s’arrête ici', 'eliminated — this race ends here'],
    false_out_rule:  ['une seule course, aucune reprise', 'one race only, no second chance'],
    false_out_libre: ['tu pourras la reprendre', 'you can run it again'],
    false_out_gun:   ['parti avant le coup de pistolet', 'gone before the gun'],
    duel_await:      ['résultat du duel…', 'duel result…'],
    // Le resultat n'a pas pu partir (game/duel-attente.ts).
    duel_garde:      ['Pas encore envoyé', 'Not sent yet'],
    duel_garde_sous: ['ton résultat est gardé sur cet appareil et repartira tout seul',
                      'your result is saved on this device and will be sent on its own'],
    duel_garde_non:  ['cet appareil ne peut pas le garder : réessaie avant de quitter cet écran',
                      'this device can’t save it: retry before leaving this screen'],
    duel_garde_nom:  ['ton nom est réservé sur un autre appareil : change-le et ton résultat partira',
                      'your name is reserved on another device: change it and your result will be sent'],
    duel_refuse:     ['Résultat refusé', 'Result rejected'],
    duel_refuse_sous: ['le serveur ne l’a pas accepté : il ne compte pas dans ce duel',
                       'the server did not accept it: it does not count in this duel'],
    duel_vs:         ['contre {n}', 'against {n}'],
    duel_seen:       ['duel déjà tranché', 'duel already settled'],
    duel_see:        ['VOIR LE CLASSEMENT', 'VIEW THE RANKING'],
    // Le tutoriel annoncait « cette course ne se rejoue pas ». Ce n'est plus
    // vrai : elle se rejoue tant qu'aucun adversaire n'attend le chrono. Ce
    // qui reste vrai — et qui est le vrai enjeu du mode — c'est qu'une fois le
    // defi parti, le chrono est donne.
    os_once:         ['une fois le défi envoyé, le chrono ne se reprend plus',
                      'once the challenge is sent, the time is final'],
    // La reprise. Le bouton dit ce qu'il fait ; les trois phrases de verrou
    // disent POURQUOI il n'est pas la, ce qui compte davantage — un bouton qui
    // disparait sans raison se cherche, et finit par passer pour une panne.
    // RECOMMENCER, et non REJOUER. Le mot compte : on ne reprend pas la course
    // precedente, on en lance une de plus. La premiere garde son chrono.
    os_rejouer:      ['RECOMMENCER', 'RUN AGAIN'],
    os_rejouer_sub:  ['une course de plus — celle-ci est gardée', 'one more race — this one is kept'],
    os_rejouer_fantome_sub: ['contre le fantôme de {n}, tout de suite',
                             'against {n}’s ghost, right now'],
    // Le classement s'AJOUTE au raccourci, il ne le remplace pas : defier
    // quelqu'un n'est pas relancer une course.
    //
    // Le bouton ne parle pas pareil selon d'ou l'on sort. Apres une victoire
    // il pousse a enchainer ; apres une defaite il propose de descendre d'un
    // cran, ce que tout le monde a deja fait sans l'avouer. Le jeu se moque du
    // joueur, jamais de l'adversaire : la vanne se retourne sur celui qui lit,
    // et c'est ce qui la rend jouable entre amis.
    // Deux gestes, deux noms (26/12/2026) : un code a envoyer soi-meme, ou un adversaire du classement.
    os_code:         ['ENVOYER UN CODE', 'SEND A CODE'],
    os_code_sous:    ['un code se crée : ton ami court contre ton fantôme',
                      'it creates a code: your friend races your ghost'],
    os_adversaire:   ['CHOISIR UN ADVERSAIRE', 'PICK AN OPPONENT'],
    os_adversaire_sous: ['dans le classement des duels', 'in the duel ranking'],
    os_defier:       ['DÉFIER QUELQU’UN', 'CHALLENGE SOMEONE'],
    // Trois relances par issue, tirees d'une graine stable — voir game/piques.
    // Le compte doit rester egal a NB_RELANCES : une langue qui en aurait une
    // de moins ferait tomber le tirage sur une clef vide.
    relance_gagne_0: ['EN FUMER UN AUTRE', 'GO SMOKE ANOTHER ONE'],
    relance_gagne_0_sub: ['celui-là est plié. Au suivant.', 'that one’s done. Next.'],
    relance_gagne_1: ['AU SUIVANT', 'NEXT, PLEASE'],
    relance_gagne_1_sub: ['il y a du monde au classement, et tu es chaud.',
                          'the ranking is full of people, and you’re on fire.'],
    relance_gagne_2: ['QUI D’AUTRE ?', 'WHO ELSE?'],
    relance_gagne_2_sub: ['pose la question au classement. Quelqu’un répondra.',
                          'ask the ranking. Someone will answer.'],
    relance_perdu_0: ['ME REFAIRE SUR PLUS FAIBLE', 'PICK ON SOMEONE SMALLER'],
    relance_perdu_0_sub: ['descends d’une division, personne n’en saura rien',
                          'drop a division — nobody has to know'],
    relance_perdu_1: ['TROUVER PLUS LENT QUE MOI', 'FIND SOMEONE SLOWER'],
    relance_perdu_1_sub: ['il y en a. Statistiquement, il y en a.',
                          'they exist. Statistically, they exist.'],
    relance_perdu_2: ['IL RESTE DES DÉBUTANTS', 'THERE ARE STILL BEGINNERS'],
    relance_perdu_2_sub: ['ils ne se doutent de rien. C’est le moment.',
                          'they suspect nothing. Now’s the time.'],
    os_defi_sans_cible: ['{n} n’est pas au TOP 500 de cette épreuve : envoie-lui le code toi-même',
                         '{n} is not in this event’s TOP 500 — send them the code yourself'],
    // Ce qui suit ne retire plus le bouton : ce sont des constats, poses a
    // cote de lui. D'ou le « celui-la » — il designe la course qui vient de
    // finir, pas celle qu'on peut relancer.
    os_verrou_direct: ['course en direct : ton adversaire a couru en même temps, ce résultat-là est joué',
                       'live race: your opponent ran at the same moment — that result stands'],
    os_verrou_recu:  ['ce chrono-là est parti chez ton adversaire : il ne se reprend pas',
                      'that time has gone to your opponent — it cannot be taken back'],
    os_verrou_envoye: ['le défi est envoyé — ce chrono-là est celui qu’il devra battre',
                       'the challenge is sent — that is the time they have to beat'],
    os_verrou_faux:  ['faux départ dans un duel : la course est perdue. Envoie un nouveau défi pour repartir.',
                      'false start in a duel: the race is lost. Send a new challenge to start over.'],
    cut_skip:        ['PASSER', 'SKIP'],

    // identite : nom reserve et code de recuperation
    id_title:        ['TON NOM', 'YOUR NAME'],
    // Face-a-face (components/screens/FaceAFace.tsx)
    h2h_titre: ['Mes duels', 'My duels'],
    h2h_carte_rivaux: ['Bête noire · Victime favorite', 'Nemesis · Favourite victim'],
    h2h_fiche: ['Face-à-face', 'Head-to-head'],
    h2h_ensemble: ['Toutes épreuves', 'All events'],
    h2h_match: ['1 duel disputé', '1 duel raced'],
    h2h_matchs: ['{n} duels disputés', '{n} duels raced'],
    h2h_gagnes: ['Victoires', 'Wins'],
    h2h_perdus: ['Défaites', 'Losses'],
    h2h_egaux: ['Nuls', 'Draws'],
    h2h_charge: ['Chargement des duels…', 'Loading duels…'],
    h2h_erreur: ['Impossible de charger tes duels.', 'Could not load your duels.'],
    h2h_reessayer: ['Réessayer', 'Try again'],
    h2h_un_nul: ['1 nul', '1 draw'],
    h2h_nuls: ['{n} nuls', '{n} draws'],
    h2h_vide: ['Aucun duel terminé pour l\'instant. Lance un défi pour voir qui te résiste.',
               'No finished duels yet. Challenge someone to see who stands up to you.'],
    h2h_toutes: ['Toutes', 'All'],
    h2h_bete_noire: ['Bête noire', 'Nemesis'],
    h2h_victime: ['Victime favorite', 'Favourite victim'],
    h2h_pas_bete_noire: ['Personne ne t\'a encore battu ici.', 'Nobody has beaten you here yet.'],
    h2h_pas_victime: ['Pas encore de victoire ici.', 'No wins here yet.'],
    h2h_tous: ['Tous mes face-à-face ({n})', 'All my matchups ({n})'],
    // Filtre des pseudos (game/pseudo.ts). Neutre : on ne repete pas le mot.
    pseudo_interdit: ['Ce pseudo n\'est pas autorisé. Choisis-en un autre, sans insulte ni contenu sexuel.',
                      'This name isn\'t allowed. Pick another one, with no insults or sexual content.'],
    pseudo_bloque_titre: ['CHANGE DE PSEUDO', 'CHANGE YOUR NAME'],
    // Mise a jour au lancement (components/screens/MiseAJour.tsx).
    maj_titre:       ['MISE À JOUR DISPONIBLE', 'UPDATE AVAILABLE'],
    maj_texte:       ['Une nouvelle version de Sprinter est disponible, avec des corrections et des nouveautés.',
                      'A new version of Sprinter is available, with fixes and new features.'],
    maj_obligatoire_titre: ['MISE À JOUR REQUISE', 'UPDATE REQUIRED'],
    maj_obligatoire_texte: ['Cette version de Sprinter n\'est plus compatible avec le serveur. Mets le jeu à jour pour continuer à jouer.',
                            'This version of Sprinter no longer works with the server. Update the game to keep playing.'],
    maj_bouton:      ['METTRE À JOUR', 'UPDATE'],
    maj_plus_tard:   ['PLUS TARD', 'LATER'],
    maj_prete_titre: ['MISE À JOUR PRÊTE', 'UPDATE READY'],
    maj_prete_texte: ['La nouvelle version est téléchargée. Le jeu redémarre quelques secondes pour l\'installer.',
                      'The new version is downloaded. The game restarts for a few seconds to install it.'],
    maj_redemarrer:  ['REDÉMARRER', 'RESTART'],
    pseudo_bloque_texte: ['Ton pseudo ne respecte pas les règles de Sprinter. Pour rejouer, choisis-en un nouveau.',
                          'Your name breaks Sprinter\'s rules. Pick a new one to play again.'],
    pseudo_bloque_garde: ['Tes chronos, tes points et ta progression sont conservés.',
                          'Your times, points and progress are kept.'],
    pseudo_bloque_valider: ['VALIDER CE PSEUDO', 'USE THIS NAME'],
    pseudo_libere_texte: ['Ton pseudo « {ancien} » a été libéré après une longue inactivité. Choisis-en un nouveau pour rejouer.',
                          'Your name "{ancien}" was released after a long time away. Pick a new one to play again.'],
    pseudo_changer_titre: ['CHANGER DE PSEUDO', 'CHANGE NAME'],
    pseudo_changer_note: ['Un pseudo libre, ou celui d\'un joueur parti depuis longtemps. Ta demande est validée à la main ; tu gardes toute ta progression.',
                          'A free name, or one from a player long gone. Your request is reviewed by hand; you keep all your progress.'],
    pseudo_changer_bouton: ['DEMANDER', 'REQUEST'],
    pseudo_changer_attente: ['En attente de validation : « {nom} »', 'Waiting for approval: "{nom}"'],
    pseudo_changer_refuse: ['Ta demande pour « {nom} » a été refusée.', 'Your request for "{nom}" was declined.'],
    pseudo_changer_expire: ['Ta demande pour « {nom} » a expiré.', 'Your request for "{nom}" expired.'],
    pseudo_changer_invalide: ['Entre 2 et 20 caractères, sans « Player_ ».', '2 to 20 characters, not starting with "Player_".'],
    pseudo_changer_meme: ['C\'est déjà ton pseudo.', 'That\'s already your name.'],
    pseudo_changer_en_cours: ['Tu as déjà une demande en cours.', 'You already have a pending request.'],
    pseudo_bloque_pris: ['Ce pseudo est déjà pris.', 'This name is already taken.'],
    pseudo_bloque_erreur: ['Impossible de joindre le serveur. Réessaie.', 'Can\'t reach the server. Try again.'],
    id_code_title:   ['CODE DE RÉCUPÉRATION', 'RECOVERY CODE'],
    id_code_note:    ['note-le : il relie tes autres appareils à ce nom, et empêche qu’on te le prenne',
                      'write it down: it links your other devices to this name, and stops anyone taking it'],
    id_show:         ['VOIR MON CODE', 'SHOW MY CODE'],
    id_reserve:      ['RÉSERVER', 'RESERVE'],
    id_taken:        ['ce nom appartient déjà à quelqu’un', 'this name already belongs to someone'],
    id_taken_help:   ['si c’est toi, entre le code de récupération reçu en le réservant',
                      'if that’s you, enter the recovery code you got when reserving it'],
    id_link:         ['RELIER', 'LINK'],
    id_linked:       ['appareil relié à {n}', 'device linked to {n}'],
    id_bad_code:     ['code incorrect', 'wrong code'],
    id_unknown:      ['nom inconnu', 'unknown name'],
    id_link_title:   ['UN AUTRE APPAREIL ?', 'ANOTHER DEVICE?'],
    id_link_help:    ['entre ton nom et ton code pour retrouver ici tes chronos et ton historique',
                      'enter your name and code to find your times and history here'],

    // le code colle dans le champ du nom
    id_is_code:      ['ça, c’est ton code — pas ton nom',
                      'that’s your code — not your name'],
    id_is_code_help: ['il appartient à {n}. On relie cet appareil à ce nom ?',
                      'it belongs to {n}. Link this device to that name?'],
    id_is_code_do:   ['RELIER À {n}', 'LINK TO {n}'],

    // relier un autre telephone sans rien retaper
    id_qr_title:     ['RELIER UN AUTRE TÉLÉPHONE', 'LINK ANOTHER PHONE'],
    id_qr_help:      ['vise ce code avec l’appareil photo de ton autre téléphone',
                      'point your other phone’s camera at this code'],
    id_qr_expire:    ['valable {m} min, une seule fois', 'valid {m} min, once only'],
    id_qr_new:       ['UN NOUVEAU CODE', 'A NEW CODE'],
    id_qr_open:      ['MONTRER LE CODE', 'SHOW THE CODE'],
    id_qr_copy:      ['copier le lien', 'copy the link'],
    id_linking:      ['liaison en cours…', 'linking…'],
    id_link_used:    ['ce lien a déjà servi — demande-en un autre',
                      'this link has already been used — ask for another'],
    id_link_expired: ['ce lien a expiré — demande-en un autre',
                      'this link has expired — ask for another'],
    id_link_bad:     ['ce lien ne mène à aucun nom', 'this link leads to no name'],

    // recuperer un code perdu
    rec_lost:        ['j’ai perdu mon code', 'I lost my code'],
    rec_title:       ['RETROUVER MON NOM', 'RECOVER MY NAME'],
    rec_name_ask:    ['quel nom veux-tu retrouver ?', 'which name do you want back?'],
    rec_insta_title: ['PROUVE QUE C’EST TOI', 'PROVE IT’S YOU'],
    rec_insta_help:  ['envoie ce mot en message privé à {c}, depuis le compte {i}. C’est le seul moyen de vérifier que ce nom est bien le tien.',
                      'send this word as a DM to {c}, from the {i} account. That’s the only way to check this name is really yours.'],
    rec_phrase:      ['MOT DE PASSAGE', 'PASSPHRASE'],
    rec_open:        ['OUVRIR INSTAGRAM', 'OPEN INSTAGRAM'],
    rec_no_insta:    ['ce nom n’a pas de compte Instagram lié',
                      'this name has no Instagram account linked'],
    rec_no_insta_help: ['sans compte lié, il n’y a rien à vérifier : la demande sera tranchée à la main, et cela peut prendre du temps. Dis ce que tu peux sur toi.',
                        'with no linked account there is nothing to check: the request is decided by hand, and it can take a while. Say what you can about yourself.'],
    rec_indice:      ['ce que tu peux dire sur toi (facultatif)',
                      'anything you can say about yourself (optional)'],
    rec_send:        ['ENVOYER LA DEMANDE', 'SEND THE REQUEST'],
    rec_waiting:     ['demande envoyée — on te répond ici',
                      'request sent — the answer shows up here'],
    rec_check:       ['VÉRIFIER', 'CHECK'],
    rec_refused:     ['la demande a été refusée', 'the request was declined'],
    rec_done:        ['c’est bon, ce nom est de nouveau le tien',
                      'done, this name is yours again'],
    rec_unknown:     ['aucun joueur ne porte ce nom', 'no player goes by that name'],
    rec_validated:   ['VALIDÉ', 'APPROVED'],
    rec_validated_by: ['ta demande a été vérifiée et validée par l’équipe Sprinter',
                      'your request was checked and approved by the Sprinter team'],
    rec_avis_ok_title: ['TON NOM T’EST RENDU', 'YOUR NAME IS BACK'],
    rec_avis_ok:     ['ta demande a été acceptée : {n} est de nouveau ton nom sur cet appareil. Ton code de récupération est dans ton profil — note-le.',
                      'your request was accepted: {n} is your name again on this device. Your recovery code is in your profile — write it down.'],
    rec_avis_refus_title: ['DEMANDE REFUSÉE', 'REQUEST DECLINED'],
    rec_avis_refus:  ['ta demande pour {n} n’a pas été acceptée. Si ce nom est bien le tien, lie ton Instagram et refais une demande.',
                      'your request for {n} was not accepted. If this name really is yours, link your Instagram and ask again.'],
    rec_link_insta:  ['lie ton Instagram maintenant — c’est ce qui te permettra de récupérer ton nom si tu perds ce téléphone',
                      'link your Instagram now — it is what will let you recover your name if you lose this phone'],

    // installation sur le telephone
    install_title:   ['INSTALLER LE JEU', 'INSTALL THE GAME'],
    install_why:     ['plein écran, sans barre de navigateur, et jouable hors ligne',
                      'full screen, no browser bar, and playable offline'],
    install_do:      ['INSTALLER', 'INSTALL'],
    install_later:   ['plus tard', 'later'],
    install_ios_1:   ['Appuie sur', 'Tap'],
    install_ios_2:   ['Partager', 'Share'],
    install_ios_3:   ['en bas de Safari, puis sur', 'at the bottom of Safari, then'],
    install_ios_4:   ['Sur l’écran d’accueil', 'Add to Home Screen'],

    // etre prevenu d'un defi, telephone range
    notifs_title:    ['ÊTRE PRÉVENU', 'GET NOTIFIED'],
    notifs_why:      ['un défi, un duel relevé, un mot du vainqueur : tu le sais tout de suite, même le jeu fermé',
                      'a challenge, a duel taken, a word from the winner: you know right away, even with the game closed'],
    notifs_do:       ['ACTIVER', 'TURN ON'],
    notifs_later:    ['plus tard', 'later'],
    notifs_done:     ['c’est bon — tu seras prévenu', 'all set — we will let you know'],

    mode_career_s:   ['carrière', 'career'],
    mode_oneshot_s:  ['one shot', 'one shot'],
    cat_race_sub:    ['meilleur chrono sur une course', 'best time on a single race'],
    cat_run_sub:     ['cumul des six étapes', 'total of all six stages'],
    cat_nations_sub: ['médailles par pays', 'medals by country'],
    empty_cat_run:   ['aucun parcours complet enregistré', 'no full run recorded yet'],
    will_enter:      ['{s} s : {r} au TOP 500, inscris ton nom',
                      '{s} s: {r} on the TOP 500, add your name'],

    // record mondial sur une course
    wr_title:        ['RECORD DU MONDE', 'WORLD RECORD'],
    wr_sub:          ['meilleur chrono mondial sur {d} m', 'best time in the world over {d} m'],
    wr_old:          ['ancien record : {s} s', 'previous record: {s} s'],
    wr_first:        ['premier chrono du tableau', 'first time on the board'],
    wr_gain:         ['{s} s de mieux', '{s} s faster'],
    wr_save:         ['INSCRIRE MON NOM', 'PUT MY NAME ON IT'],
    wr_saving:       ['enregistrement...', 'saving...'],
    wr_done:         ['{n} est {r} au TOP 500', '{n} is {r} on the TOP 500'],
    wr_fail:         ["échec de l'envoi", 'failed to send'],
    wr_too_fast:     ['trop de tentatives coup sur coup', 'too many attempts at once'],
    // Le record est GARDÉ sur l'appareil avant que ces phrases s'affichent :
    // elles disent ce qui va se passer, elles ne demandent rien. Voir
    // src/game/record-attente.ts.
    wr_kept:         ['ton record est gardé — il repartira tout seul',
                      'your record is saved — it will be sent on its own'],
    wr_taken_help:   ['ton record est gardé. relie cet appareil à ton nom dans MES COURSES, ou inscris-le sous un autre nom',
                      'your record is saved. link this device to your name in MY RACES, or put another name on it'],
    wr_see:          ['VOIR LE TOP 500', 'VIEW TOP 500'],
    wr_later:        ['plus tard', 'later'],

    // enregistrement des chronos one shot / defi au TOP 500
    os_top_checking: ['vérification du classement...', 'checking the rankings...'],
    os_top_none:     ['aucun chrono ne rentre au TOP 500', 'no time makes the TOP 500'],
    os_top_intro:    ['{n} chrono entre au TOP 500', '{n} time makes the TOP 500'],
    os_top_intro_n:  ['{n} chronos entrent au TOP 500', '{n} times make the TOP 500'],
    os_top_line:     ['{d} m — {s} s — {r}', '{d} m — {s} s — {r}'],
    os_top_saved:    ['chronos enregistrés au nom de {n}', 'times saved under {n}'],
    top500_count:    ['{n} chronos classés sur 500', '{n} times ranked of 500'],
    os_top_better:   ['ton record sur {d} m reste {s} s', 'your {d} m record stays {s} s'],
    os_kept_title:   ['TON RECORD TIENT', 'YOUR RECORD HOLDS'],
    os_kept_line:    ['{d} m : tu détiens déjà {s} s ({r} au TOP 500)',
                      '{d} m: you already hold {s} s ({r} on the TOP 500)'],
    os_kept_now:     ['ce chrono de {s} s ne le bat pas — le classement ne garde que ton meilleur',
                      'this {s} s does not beat it — the ranking keeps only your best'],

    // sortie de course
    pause_title:     ['COURSE EN PAUSE', 'RACE PAUSED'],
    pause_note:      ['quitter maintenant abandonne le chrono en cours',
                      'leaving now gives up the current time'],
    resume:          ['REPRENDRE', 'RESUME'],

    // defis adresses et boite de reception
    challenge_them:  ['DÉFIER', 'CHALLENGE'],
    target_run:      ['cours ton {d} m : le défi partira à {n}',
                      'run your {d} m: the challenge goes to {n}'],
    target_sent:     ['défi envoyé à {n}', 'challenge sent to {n}'],
    inbox_one:       ['DÉFI REÇU', 'CHALLENGE RECEIVED'],
    inbox_many:      ['{n} DÉFIS REÇUS', '{n} CHALLENGES RECEIVED'],
    // Le chrono de celui qui defie ne s'annonce pas : le connaitre d'avance
    // transforme un duel en calcul — on regarde le nombre et on decide si ca
    // vaut la peine d'essayer. On l'apprend en courant, comme sur une piste.
    inbox_from:      ['{n} te défie sur {d} m',
                      '{n} challenges you on {d} m'],
    inbox_accept:    ['RELEVER', 'ACCEPT'],
    inbox_later:     ['plus tard', 'later'],

    // Une annonce ecrite a la main a tous les joueurs (AnnoncePopup)
    annonce_pastille: ['UN MESSAGE', 'A MESSAGE'],
    annonce_ok:       ['COMPRIS', 'GOT IT'],

    // Le journal des defis, deroulable dans MES COURSES. Une semaine de
    // duels, de defis recus et d'invitations manquees — apres quoi tout part.
    jd_title:        ['DÉFIS ET DUELS', 'CHALLENGES & DUELS'],
    jd_sub:          ['les sept derniers jours — au-delà, ça s’efface',
                      'the last seven days — older than that clears itself'],
    jd_a_relever:    ['{n} à relever', '{n} to answer'],
    jd_recus:        ['ILS T’ONT DÉFIÉ', 'THEY CHALLENGED YOU'],
    jd_manques:      ['DÉFIS MANQUÉS', 'MISSED CHALLENGES'],
    jd_histoire:     ['HISTORIQUE', 'HISTORY'],
    jd_vide:         ['aucun défi cette semaine — défie quelqu’un depuis le classement',
                      'no challenge this week — challenge someone from the ranking'],
    jd_note:         ['Ce journal ne quitte pas ton téléphone, et tout ce qui date de plus d’une semaine s’efface tout seul.',
                      'This log stays on your phone, and anything older than a week clears itself.'],
    jd_redefier:     ['REDÉFIER', 'CHALLENGE BACK'],
    jd_sans_nom:     ['adversaire inconnu', 'unknown opponent'],
    // Ce que la ligne raconte : qui a tendu la main, et par quel chemin.
    jd_l_recu:       ['{n} t’a défié', '{n} challenged you'],
    jd_l_lance:      ['tu as défié {n}', 'you challenged {n}'],
    jd_l_recu_live:  ['{n} t’a invité en direct', '{n} invited you live'],
    jd_l_lance_live: ['tu as invité {n} en direct', 'you invited {n} live'],
    jd_l_direct:     ['en direct contre {n}', 'live against {n}'],
    jd_l_anonyme:    ['défi lancé, sans destinataire', 'challenge sent, no recipient'],
    // Son etat, en un mot.
    jd_e_attente:    ['en attente', 'waiting'],
    jd_e_manque:     ['manqué', 'missed'],
    jd_e_releve:     ['relevé', 'answered'],
    jd_e_gagne:      ['gagné', 'won'],
    jd_e_perdu:      ['perdu', 'lost'],
    jd_e_nul:        ['nul', 'draw'],
    run_total_short: ['parcours complet :', 'full run:'],
    // Variantes courtes pour les lignes du classement : le libelle long
    // mangeait la largeur reservee au nom du joueur.
    run_total_tiny:  ['cumul', 'run'],
    best_split_tiny: ['course', 'race'],
    score_saved_race:['classé {r}e sur le TOP 500 mondial avec {s} s',
                      'ranked {r} on the world TOP 500 with {s} s'],

    // modes de jeu : carrière, one shot, défi différé
    mode_career:     ['CARRIÈRE', 'CAREER'],
    mode_oneshot:    ['ONE SHOT', 'ONE SHOT'],
    mode_versus:     ['DÉFI', 'CHALLENGE'],
    career_desc:     ['les six étapes à la suite, un seul chrono',
                      'all six stages in a row, one single clock'],
    oneshot_desc:    ['choisis tes épreuves, une seule tentative',
                      'pick your events, one single attempt'],
    versus_desc:     ["affronte le fantôme d'un autre joueur",
                      "race another player's ghost"],
    pick_events:     ['ÉPREUVES', 'EVENTS'],
    pick_level:      ['NIVEAU', 'LEVEL'],
    // Le groupe des stades hors serie, dans le choix du niveau. Un stade
    // ouvert y figure sur les deux canaux ; les stades fermes n'apparaissent
    // que sur le canal de test.
    pick_venue:      ['STADES', 'VENUES'],
    // la page du niveau et du stade (ChoixNiveau.tsx)
    choix_ou:        ['Où tu cours ?', 'Where do you race?'],
    choix_niveaux:   ['LES 6 NIVEAUX', 'THE 6 LEVELS'],
    choix_chronos:   ['chronos des adversaires : {e}', 'rivals’ times: {e}'],
    choix_retour:    ['Retour', 'Back'],
    pick_none:       ['choisis au moins une épreuve', 'pick at least one event'],
    launch_oneshot:  ['LANCER', 'GO'],
    event_n:         ['ÉPREUVE {n} / {t}', 'EVENT {n} / {t}'],
    next_event:      ['ÉPREUVE SUIVANTE', 'NEXT EVENT'],
    oneshot_done:    ['ONE SHOT TERMINÉ', 'ONE SHOT COMPLETE'],
    total_in:        ['cumul : ', 'total: '],

    // défi différé
    challenge_code:  ['CODE DU DÉFI', 'CHALLENGE CODE'],

    // ------------------------------------------------------ edition speciale
    //
    // La banniere de l'accueil pendant la fenetre d'une edition (voir
    // game/edition.ts). Elle ne nomme aucune competition reelle, aucun stade
    // reel et aucun athlete : elle annonce un stade du jeu, qui porte le nom
    // d'un fleuve. Voir juridique/edition-danube.md.
    edition_titre:   ['ÉDITION SPÉCIALE', 'SPECIAL EDITION'],
    edition_ligne:   ['Le Stade du Danube ouvre ses portes',
                      'The Danube Stadium opens its gates'],
    edition_sous:    ['piste orange, aire noire, sous les projecteurs',
                      'orange track, black infield, under the floodlights'],
    edition_courir:  ['Y COURIR', 'RUN THERE'],
    edition_reste_n: ['encore {n} jours', '{n} days left'],
    edition_reste_1: ['encore 1 jour', '1 day left'],
    edition_reste_0: ['dernier jour', 'last day'],
    challenge_enter: ['entre le code reçu', 'enter the code you got'],
    challenge_load:  ['CHARGER', 'LOAD'],
    challenge_loading:['chargement du défi...', 'loading challenge...'],
    challenge_bad:   ['code introuvable', 'code not found'],
    challenge_releve: ['défi déjà relevé', 'challenge already taken'],
    challenge_net:   ['connexion impossible, réessaie', 'connection failed, try again'],
    challenge_from:  ['défi de {n}', 'challenge from {n}'],
    challenge_beat:  ['à battre : {s} s', 'to beat: {s} s'],
    challenge_aveugle: ['son chrono, tu le découvriras en courant',
                        'you will find out their time by running'],
    challenge_accept:['RELEVER LE DÉFI', 'ACCEPT THE CHALLENGE'],
    challenge_make:  ['DÉFIER UN AMI', 'CHALLENGE A FRIEND'],
    challenge_making:['création du défi...', 'creating challenge...'],
    defi_choisir:    ['CHOISIR QUI DÉFIER', 'PICK WHO TO CHALLENGE'],
    defi_a_qui:      ['À qui ? Duels ou TOP 500', 'Who? Duels or TOP 500'],
    defi_ajouter_nom: ['Défier « {n} »', 'Challenge “{n}”'],
    defi_onglet_duels:['DUELS', 'DUELS'],
    defi_onglet_top: ['TOP 500', 'TOP 500'],
    defi_chercher:   ['chercher ou taper un nom', 'search or type a name'],
    defi_valider:    ['VALIDER ({n})', 'CONFIRM ({n})'],
    defi_max:        ['{n} joueurs au maximum', '{n} players max'],
    defi_vide:       ['personne dans ce classement', 'nobody in this ranking'],
    defi_non_joints: ['pas joints : {n} — envoie-leur le code', 'not reached: {n} — send them the code'],
    challenge_share: ['envoie ce code, ton ami courra contre ton fantôme',
                      'send this code, your friend races your ghost'],
    challenge_copy:  ['COPIER LE LIEN', 'COPY LINK'],
    challenge_copied:['lien copié', 'link copied'],
    challenge_copy_code:['COPIER LE CODE', 'COPY CODE'],
    share_send:      ['ENVOYER LE DÉFI', 'SEND THE CHALLENGE'],
    // « Défier un ami » : le toast quand la feuille de partage manque ou est
    // refusée (navigateur intégré d'Instagram ou de TikTok, ordinateur).
    defi_ami_copie_titre: ['Message copié ✅', 'Message copied ✅'],
    defi_ami_copie_texte: ['Colle-le dans Instagram, WhatsApp, Discord ou TikTok.',
                           'Paste it in Instagram, WhatsApp, Discord or TikTok.'],
    defi_ami_echec_titre: ['Copie impossible', 'Could not copy'],
    defi_ami_echec_texte: ['Envoie le code {c} à ton ami.', 'Send your friend the code {c}.'],
    share_whatsapp:  ['WhatsApp', 'WhatsApp'],
    share_sms:       ['SMS', 'SMS'],
    share_other:     ['Snapchat, Instagram…', 'Snapchat, Instagram…'],
    share_other_hint:['Snapchat et Instagram s’ouvrent depuis le menu de partage.',
                      'Snapchat and Instagram open from the share menu.'],
    // L'image de la course, a partager. Distincte du defi : elle ne demande ni
    // code ni adversaire, et le libelle doit le dire — « partager ma course »
    // et non « partager le defi », sinon le bouton promet ce qu'il ne fait pas.
    // Inviter a une course en direct depuis le classement des duels.
    live_inviter:    ['INVITER', 'INVITE'],
    live_choisir:    ['CHOISIR DANS LE CLASSEMENT', 'PICK FROM THE RANKING'],
    live_choisir_sub:['ils recevront l\u2019invitation dans le jeu',
                      'they get the invite inside the game'],
    live_convies:    ['{n} invit\u00e9(s)', '{n} invited'],
    live_injoignable:['{n} n\u2019a pas r\u00e9serv\u00e9 son nom : impossible de le joindre',
                      '{n} hasn\u2019t reserved their name: can\u2019t reach them'],
    live_invit_recue:['{n} t\u2019invite \u00e0 courir', '{n} invites you to race'],
    // un concours en direct de Jumper (InvitationDirecte, epreuve « saut-* »)
    live_invit_saut: ['{n} t\u2019invite \u00e0 sauter', '{n} invites you to jump'],
    live_invit_ok:   ['REJOINDRE', 'JOIN'],
    live_invit_non:  ['plus tard', 'later'],
    live_invit_titre:['DÉFI EN DIRECT', 'LIVE CHALLENGE'],
    live_invit_autres:['+{n} en attente', '+{n} waiting'],
    live_invit_occupe:['Quitte d’abord la piste où tu es.', 'Leave your current track first.'],
    live_invit_disparue:['Cette piste n’est plus ouverte.', 'That track is no longer open.'],
    affiche_share:   ['PARTAGER MA COURSE', 'SHARE MY RUN'],
    affiche_making:  ['Image en cours…', 'Making image…'],
    affiche_saved:   ['image enregistrée', 'image saved'],
    affiche_failed:  ['image impossible', 'image failed'],
    affiche_hint:    ['image pour Insta et TikTok', 'image for Insta and TikTok'],
    // Le voisin de « PARTAGER MA COURSE », sur la meme ligne — l'ecran d'apres
    // victoire est deja plein, il ne gagne pas un rang de plus pour ca.
    //
    // « LE REPLAY » et pas « PARTAGER LA VIDÉO » : c'est le mot du stade, celui
    // qu'on entend quand l'arrivee repasse au ralenti sur l'ecran geant. Il
    // tient sur une ligne a mi-largeur, ce que l'autre ne faisait pas, et il
    // dit ce qu'on va voir plutot que le geste qu'on va faire.
    video_replay:    ['LE REPLAY', 'THE REPLAY'],
    code_copied:     ['code copié', 'code copied'],
    challenge_rematch:['DÉFIER À NOUVEAU', 'CHALLENGE BACK'],
    challenge_rematch_sub:['tu as gagné — renvoie-lui un défi sur la course que tu viens de faire',
                      'you won — send them a challenge on the run you just did'],
    challenge_won:   ['DÉFI REMPORTÉ', 'CHALLENGE WON'],
    challenge_lost:  ['DÉFI PERDU', 'CHALLENGE LOST'],
    challenge_gap:   ['écart : {s} s', 'gap: {s} s'],
    ghost_label:     ['FANTÔME', 'GHOST'],
    you_label:       ['TOI', 'YOU'],
    dnf_short:       ['abandon', 'DNF'],

    // ---- version bureau, au clavier ----
    composing:    ['composition de la bande-son...', 'composing the soundtrack...'],
    sound_off:    ['SON COUPÉ  (S)', 'SOUND OFF  (S)'],
    press_enter:  ['appuie sur ENTRÉE', 'press ENTER'],
    skip_now_kb:  ['ENTRÉE à nouveau pour passer', 'press ENTER again to skip'],
    skip_twice_kb:['ENTRÉE deux fois pour passer', 'press ENTER twice to skip'],
    stage_dash:   ['ÉTAPE {n}   -   {s}', 'STAGE {n}   -   {s}'],
    furthest_kb:  ['étape la plus loin atteinte : {a} sur {b}',
                   'furthest stage reached: {a} of {b}'],
    enter_start:  ['ENTRÉE : lancer   -   S : son   -   L : langue   -   ÉCHAP : quitter',
                   'ENTER: start   -   S: sound   -   L: language   -   ESC: quit'],
    how_to_play:  ['COMMENT JOUER', 'HOW TO PLAY'],
    help_1:       ['Alterne  <-  et  ->  sans répéter',
                   'Alternate  <-  and  ->  without'],
    help_2:       ['la même touche.', 'repeating the same key.'],
    help_3:       ['Une cadence régulière fait monter',
                   'A steady rhythm builds up speed;'],
    help_4:       ['la vitesse ; une répétition fait',
                   'a repeat makes you stumble, but'],
    help_5:       ['trébucher, mais on peut repartir.',
                   'you can always get going again.'],
    best_stage:   ["MEILLEURS CHRONOS DE L'ÉTAPE", 'BEST TIMES FOR THIS STAGE'],
    no_time:      ['aucun chrono enregistré', 'no time recorded yet'],
    arrows_pick:  ['flèches pour choisir   -   ENTRÉE pour valider   -   ',
                   'arrows to choose   -   ENTER to confirm   -   '],
    yn_short:     ['O / N en raccourci', 'Y / N shortcut'],
    you_beat:     ['Tu as battu {w} et traversé les six étapes.',
                   'You beat {w} and cleared all six stages.'],
    the_zeze:     ['les ZEZE', 'the ZEZE'],
    your_times:   ['TES CHRONOS', 'YOUR TIMES'],
    total:        ['TOTAL', 'TOTAL'],
    enter_replay: ['ENTRÉE : refaire un parcours      M : accueil',
                   'ENTER: run again      M: home'],
    stumble_kb:   ['TU TRÉBUCHES !', 'YOU STUMBLE!'],
    go_kb:        ['PARTEZ !', 'GO!'],
    to_beat_line: ['À BATTRE :  {n}   -   {s} s', 'TO BEAT:  {n}   -   {s} s'],
    best_times_of:['MEILLEURS CHRONOS  -  {s}', 'BEST TIMES  -  {s}'],
    enter_next:   ['ENTRÉE   ->   ÉTAPE {n} : {s}', 'ENTER   ->   STAGE {n}: {s}'],
    full_run_pc:  ['parcours complet en {s} s', 'full run in {s} s'],
    announced_pc: ['chrono annoncé : {s} s', 'announced time: {s} s'],
    quit:         ['ÉCHAP : quitter', 'ESC: quit']
  };

  const LEVEL_NAMES = [
    ['Compétition scolaire', 'School meeting'],
    ['Niveau régional', 'Regional level'],
    ['Niveau national', 'National level'],
    ['Championnat du monde', 'World Championships'],
    ['0.Games', '0.Games'],
    ['Intergalactique', 'Intergalactic'],
    // Au-dela des six etapes du championnat : les stades hors serie, dans
    // l'ordre ou le moteur les ajoute (voir STADES_HORS_SERIE). Le nom reste
    // ici meme quand le stade, lui, n'existe pas dans la version publique —
    // l'historique des courses garde l'index de l'etape ou elles ont ete
    // courues, et une partie jouee sur le canal de test se relit ailleurs.
    //
    // LES STADES OUVERTS D'ABORD, LES FERMES ENSUITE. L'ordre de cette
    // suite n'est pas decoratif : il doit suivre exactement celui de
    // STADES_HORS_SERIE, sinon un stade prend le nom d'un autre dans le
    // classement. Le Danube est ouvert a tout le monde, il vient donc avant
    // les deux stades du canal de test.
    //
    // Le nom du Danube est celui d'un FLEUVE, et c'est delibere : aucune
    // federation ne possede un fleuve. Le lieu qui l'inspire porte, lui, un
    // nom propre qu'on ne reprend pas — voir juridique/edition-danube.md.
    ['Stade du Danube', 'Danube Stadium'],
    // Le cimetiere municipal — l'edition d'Halloween. Ouvert lui aussi, donc
    // a sa place ici : juste apres le Danube, juste avant les stades du canal
    // de test, comme dans STADES_HORS_SERIE.
    ['Cimetière municipal', 'Municipal Cemetery'],
    // La course hors stade du premier championnat de France. Reserve mais
    // present dans la version publique : il vient donc avec les ouverts,
    // avant les deux stades du canal de test, comme dans STADES_HORS_SERIE.
    ['Champ-de-Mars', 'Champ-de-Mars'],
    // Le stade couvert Jesse Owens de Val-de-Reuil, ouvert avec la 3D (29/10) : avec les ouverts, apres le
    // Champ-de-Mars, comme dans STADES_HORS_SERIE.
    ['Stade couvert Jesse Owens', 'Jesse Owens Indoor Stadium'],
    // Le Village de l'Etoile, le stade de Noel (15/11) : avec les ouverts, apres la salle,
    // comme dans STADES_HORS_SERIE.
    ["Village de l'Étoile", 'Star Village'],
    // Le stade du defi Aurel Manga — l'evenement de Hurdlers. Ferme pour
    // l'instant, mais deja a la place qu'il aura ouvert : premier des stades
    // du canal de test, juste apres les ouverts, comme dans STADES_HORS_SERIE.
    // Un vrai lieu, et un vrai nom : c'est la que le defi se court.
    ['Stade Jean-Delbert', 'Stade Jean-Delbert'],
    // Le defi Meba-Mickael Zeze, juste derriere, comme dans STADES_HORS_SERIE.
    // Il se court a la Riviera : il en porte le nom.
    ['Stade de la Riviera', 'Riviera Stadium'],
    ['Stade de la Riviera', 'Riviera Stadium'],
    // Le Stade Jean-Delbert a gagner contre Aurel Manga (03/10), juste apres
    // la Riviera, comme dans STADES_HORS_SERIE.
    ['Stade Jean-Delbert', 'Stade Jean-Delbert'],
    // Le stade de la planete verte. C'est ICI, et nulle part ailleurs, que se
    // decide comment il s'appelle a l'ecran : le moteur ne connait que sa
    // clef ('namek'). Un nom pris a l'oeuvre qui l'inspire se remplacerait
    // donc sur ces deux lignes, sans toucher au jeu.
    ['Stade des Trois Soleils', 'Three Suns Stadium'],
    // La piste de lumiere. Meme regle que les Trois Soleils : son nom ne se
    // decide qu'ici, et il ne reprend celui d'aucune piste existante.
    ['Piste Arc-en-ciel', 'Rainbow Track'],
    // Le Stade d'Or (Dark Luxury, n° 11 de la planche des styles, 22/10).
    ["Stade d'Or", 'Golden Stadium'],
    // Le Stade Neon (cyberpunk, 22/10).
    ['Stade Néon', 'Neon Stadium'],
    // La plage (22/10).
    ['Plage Paradis', 'Paradise Beach'],
    // Le Palais Royal (23/10).
    ['Palais Royal', 'Royal Palace']
  ];

  const RACE_SUB = {
    '100': ['la ligne droite', 'the straight'],
    '200': ['virage et ligne droite', 'bend and straight'],
    '400': ['un tour de piste', 'one lap of the track']
  };

  // ----------------------------------------------------- présentations
  // Trois variantes par étape et par moment, dans les deux langues.
  const CUT_INTRO = [
    [ // étape 1
      [["{n} gagne toutes les courses de la récréation depuis trois ans.",
        "Son secret : personne n'ose le doubler, il a le ballon.",
        "Il s'échauffe en chaussures de ville, par principe.",
        "Sa mère filme depuis le grillage. Elle filme surtout le grillage."],
       ["{n} has won every playground race for three years.",
        "His secret: nobody dares overtake him, he owns the ball.",
        "He warms up in school shoes, on principle.",
        "His mother films from behind the fence. Mostly the fence."]],
      [["{n} détient le record de l'école, écrit au marqueur sur le gymnase.",
        "Le chrono avait été pris par un camarade, sur une montre à aiguilles.",
        "Le prof de sport a validé d'un hochement de tête. C'est officiel.",
        "Depuis, on repeint le mur en contournant le record."],
       ["{n} holds the school record, written in marker on the gym wall.",
        "A classmate timed it, on a watch with hands.",
        "The PE teacher nodded once. That made it official.",
        "They now repaint the wall around the record."]],
      [["{n} a réclamé le couloir 4. On lui a donné le couloir 4.",
        "Il fait ses gammes : montées de genoux, talons-fesses, soupirs.",
        "Son dossard a été imprimé à la maison, un peu de travers.",
        "Le numéro est 1. Il n'avait pas beaucoup d'autres options."],
       ["{n} asked for lane 4. He was given lane 4.",
        "He runs his drills: high knees, heel flicks, deep sighs.",
        "His bib was printed at home, slightly crooked.",
        "The number is 1. He printed it himself, alone."]]
    ],
    [ // étape 2
      [["{n} s'échauffe depuis quatre heures.",
        "Son survêtement porte son nom brodé dans le dos, en majuscules.",
        "Il a un rituel : trois pas en arrière, un souffle, un clin d'œil.",
        "Le clin d'œil ne s'adresse à personne en particulier."],
       ["{n} has been warming up for four hours.",
        "His tracksuit has his name embroidered on the back, in capitals.",
        "He has a ritual: three steps back, one breath, a wink.",
        "The wink is not aimed at anyone in particular."]],
      [["{n} arrive avec deux paires de pointes et une glacière.",
        "La glacière contient une banane et beaucoup de détermination.",
        "Il pose ses starting-blocks au millimètre, puis les repose.",
        "Puis une troisième fois. Le starter attend, poliment."],
       ["{n} arrives with two pairs of spikes and a cool box.",
        "The cool box holds one banana and a great deal of resolve.",
        "He sets his blocks to the millimetre, then resets them.",
        "Then a third time. The starter waits, politely."]],
      [["{n} a fini deuxième du régional l'an dernier.",
        "Il en parle comme d'une victoire volée par un vent de face.",
        "Le relevé officiel indiquait vent nul. Il conteste le relevé.",
        "Il a apporté son anémomètre. Il ne sait pas s'en servir."],
       ["{n} finished second at regionals last year.",
        "He describes it as a win stolen by a headwind.",
        "The official reading said no wind. He disputes the reading.",
        "He brought his own anemometer. He cannot work it."]]
    ],
    [ // étape 3
      [["{n} est passé à la télévision régionale.",
        "Trente-huit secondes de sujet. Il les a revues six cents fois.",
        "Il signe des autographes avant la course, par gain de temps.",
        "Sur des tickets de caisse, faute de mieux."],
       ["{n} has been on regional television.",
        "Thirty-eight seconds of coverage. He has watched it six hundred times.",
        "He signs autographs before the race, to save time.",
        "On till receipts, for want of anything better."]],
      [["{n} a un surnom que personne n'utilise : la Flèche du Nord.",
        "Il le glisse lui-même dans chacune de ses interviews.",
        "Le speaker vient de l'annoncer sous son vrai nom, par erreur.",
        "Il a demandé une rectification au micro. Elle viendra après."],
       ["{n} has a nickname nobody uses: the Northern Arrow.",
        "He slips it into every interview himself.",
        "The announcer just introduced him by his real name, by mistake.",
        "He has asked for a correction over the PA. It will come later."]],
      [["{n} s'est fait tatouer son record personnel sur l'avant-bras.",
        "Il le montre au ralenti pendant la présentation des athlètes.",
        "Quatre coureurs de cette finale ont déjà fait mieux que ce chiffre.",
        "Le tatouage, lui, ne se rattrape pas."],
       ["{n} had his personal best tattooed on his forearm.",
        "He shows it in slow motion during the athlete presentation.",
        "Four runners in this final have already beaten that number.",
        "The tattoo, unfortunately, does not update."]]
    ],
    [ // étape 4
      [["{n} a un sponsor, un agent et un kinésithérapeute.",
        "Tous les trois lui répètent qu'il est imbattable. Il les paie.",
        "Son agent a déjà réservé la salle de la conférence de victoire.",
        "Le buffet est commandé. Il y a des petits fours."],
       ["{n} has a sponsor, an agent and a physiotherapist.",
        "All three tell him he is unbeatable. He pays all three.",
        "His agent has already booked the room for the victory conference.",
        "The catering is ordered. There are canapes."]],
      [["{n} est numéro un mondial depuis onze mois.",
        "Il l'a appris en direct et n'a plus jamais regardé en arrière.",
        "Littéralement : son kiné le lui a formellement déconseillé.",
        "Il tourne désormais tout le buste. C'est plus lent, mais c'est net."],
       ["{n} has been world number one for eleven months.",
        "He found out live on air and never looked back since.",
        "Literally: his physio strongly advised against it.",
        "He now turns his whole torso. Slower, but it does look sharp."]],
      [["Le speaker annonce {n}. Le stade se lève.",
        "Il tend le bras vers la tribune, puis vers le ciel, puis la caméra.",
        "La caméra était sur un autre athlète. Il recommence tout.",
        "Le réalisateur cède. Le geste durera onze secondes."],
       ["The announcer calls {n}. The stadium rises.",
        "He points at the stand, then at the sky, then at the camera.",
        "The camera was on another athlete. He starts the whole thing again.",
        "The director gives in. The gesture will run eleven seconds."]]
    ],
    [ // étape 5
      [["{n} répète son geste de célébration depuis huit mois.",
        "Il l'a fait breveter. Il ne reste plus qu'à gagner la course.",
        "Une chorale de quarante personnes attend son signal.",
        "Elles ont appris un chant. Le chant dit son nom, longtemps."],
       ["{n} has been rehearsing his celebration for eight months.",
        "He has had it trademarked. All that is left is winning the race.",
        "A choir of forty is waiting for his signal.",
        "They learned a song. The song says his name, at length."]],
      [["{n} porte les couleurs de son pays, et il y tient beaucoup.",
        "Le drapeau est sur les pointes, sur le dossard et sur la serviette.",
        "La serviette ne court pas, mais elle est prête depuis mardi.",
        "Un membre du staff la suit partout depuis la cérémonie."],
       ["{n} wears his national colours, and cares deeply about it.",
        "The flag is on the spikes, on the bib and on the towel.",
        "The towel does not race, but it has been ready since Tuesday.",
        "A staff member has carried it everywhere since the opening ceremony."]],
      [["{n} a juré de ne pas regarder ses adversaires dans les blocs.",
        "Il fixe donc droit devant lui, avec une intensité remarquable.",
        "Un peu trop devant : il a fixé le mur pendant la présentation.",
        "Le mur n'est pas qualifié pour cette finale."],
       ["{n} swore he would not look at his rivals in the blocks.",
        "So he stares straight ahead, with remarkable intensity.",
        "A little too far ahead: he stared at the wall during introductions.",
        "The wall did not qualify for this final."]]
    ],
    [ // étape 6
      [["{n} vient d'un univers où la gravité est une option.",
        "Il termine ses courses avant d'avoir décidé de partir.",
        "Son record est détenu dans onze dimensions simultanément.",
        "Dans la douzième il a trébuché, mais on n'en parle pas."],
       ["{n} comes from a universe where gravity is optional.",
        "He finishes his races before deciding to start them.",
        "His record is held in eleven dimensions at once.",
        "In the twelfth he tripped, but nobody brings that up."]],
      [["{n} a couru ce cent mètres dans onze univers parallèles.",
        "Il l'a gagné onze fois. Le douzième n'a pas été homologué.",
        "Le juge d'arrivée y était une nébuleuse, peu fiable sur la ligne.",
        "La nébuleuse a pris trois saisons de suspension."],
       ["{n} has run this hundred metres in eleven parallel universes.",
        "He won all eleven. The twelfth was never ratified.",
        "The finish judge there was a nebula, unreliable on the line.",
        "The nebula was banned for three seasons."]],
      [["La famille ZEZE occupe les sept couloirs. C'est réglementaire.",
        "Ils ont apporté leur starter, leur vent et leur ligne d'arrivée.",
        "Le règlement a été rédigé par un ZEZE, puis relu par un ZEZE.",
        "Il tient en une phrase : un ZEZE gagne."],
       ["The ZEZE family occupies all seven lanes. This is regulation.",
        "They brought their own starter, their own wind, their own finish.",
        "The rulebook was written by a ZEZE and reviewed by a ZEZE.",
        "It is one sentence long: a ZEZE wins."]]
    ]
  ];

  const CUT_DEFEAT = [
    [ // étape 1
      [["{n} conteste le résultat auprès du surveillant.",
        "Le surveillant mange son sandwich. Le résultat est maintenu.",
        "Il demande alors l'avis du délégué de classe.",
        "Le délégué de classe était dernier. Il savoure."],
       ["{n} appeals the result to the lunch monitor.",
        "The monitor is eating a sandwich. The result stands.",
        "He then asks the class representative for a ruling.",
        "The class representative finished last. He is enjoying this."]],
      [["{n} explique que le sol de la cour est irrégulier.",
        "Il est irrégulier pour tout le monde depuis mille neuf cent soixante.",
        "Il évoque ensuite un lacet défait. Ses chaussures sont à scratch.",
        "Le prof note ton chrono au marqueur. Juste au-dessus du sien."],
       ["{n} explains that the playground surface is uneven.",
        "It has been uneven for everybody since nineteen sixty.",
        "He then mentions an untied lace. His shoes have velcro straps.",
        "The teacher writes your time on the wall. Just above his."]],
      [["{n} annonce qu'il ne courait pas vraiment.",
        "Il s'échauffait. La vraie course, c'était la suivante.",
        "Personne n'avait été prévenu, ce qui explique beaucoup de choses.",
        "La cloche sonne. La course suivante n'aura jamais lieu."],
       ["{n} announces that he was not really racing.",
        "He was warming up. The real race was the next one.",
        "Nobody had been told, which explains a great deal.",
        "The bell rings. The next race will never happen."]]
    ],
    [ // étape 2
      [["{n} explique que sa montre n'était pas lancée.",
        "Donc, techniquement, cette course n'a jamais eu lieu.",
        "Il propose de la refaire tout de suite, entre gens sérieux.",
        "Puis se souvient qu'il a un train. Il n'a pas de train."],
       ["{n} explains that his watch was never started.",
        "So, technically, this race never took place.",
        "He offers to run it again right now, between serious people.",
        "Then remembers he has a train. He has no train."]],
      [["{n} demande à voir la photo d'arrivée.",
        "On la lui montre. Il est nettement derrière, et très net.",
        "Il réclame la même photo sous un autre angle.",
        "Sous cet angle il est toujours derrière, mais un peu flou."],
       ["{n} asks to see the finish photo.",
        "He is shown the photo. Clearly behind, and very much in focus.",
        "He requests the same photo from another angle.",
        "From that angle he is still behind, but slightly blurred."]],
      [["{n} range ses deux paires de pointes sans un mot.",
        "Il annonce un passage au 400 m, discipline plus tactique.",
        "Puis au 800 m. Puis au marathon, où tout se joue à la fin.",
        "Il repart avec sa glacière. La banane est intacte."],
       ["{n} packs both pairs of spikes without a word.",
        "He announces a move up to the 400, a more tactical event.",
        "Then the 800. Then the marathon, where it all ends anyway.",
        "He leaves with his cool box. The banana is untouched."]]
    ],
    [ // étape 3
      [["{n} annonce sa retraite sportive en direct.",
        "Puis se ravise : reprise de l'entraînement dès lundi.",
        "Il précise que ce lundi-ci est un lundi particulièrement chargé.",
        "Le lundi suivant aussi, en réalité."],
       ["{n} announces his retirement live on air.",
        "Then reconsiders: back in training on Monday.",
        "He notes that this particular Monday is an unusually busy one.",
        "So is the Monday after, as it turns out."]],
      [["{n} réclame un contrôle antidopage pour le vainqueur.",
        "Puis un pour lui-même, par souci d'exemplarité.",
        "Les deux sont négatifs. Il trouve cela suspect.",
        "Il demande un troisième contrôle. Celui du chronomètre."],
       ["{n} demands a doping test for the winner.",
        "Then one for himself, in the interest of fairness.",
        "Both come back negative. He finds that suspicious.",
        "He requests a third test. On the timing equipment."]],
      [["{n} montre son avant-bras aux journalistes.",
        "Le record tatoué n'a pas bougé. C'est déjà ça de pris.",
        "Il annonce un stage en altitude de six semaines.",
        "La montagne retenue culmine à deux cents mètres."],
       ["{n} shows the journalists his forearm.",
        "The tattooed record has not moved. Small mercies.",
        "He announces a six-week altitude camp.",
        "The mountain he picked is two hundred metres high."]]
    ],
    [ // étape 4
      [["{n} demande une contre-analyse du vent.",
        "Le vent est convoqué. Le vent ne se présente pas.",
        "La conférence de victoire est maintenue, faute d'annulation possible.",
        "Les petits fours sont excellents. C'est déjà ça."],
       ["{n} demands a second wind reading.",
        "The wind is summoned. The wind does not appear.",
        "The victory conference goes ahead, there is no way to cancel it.",
        "The canapes are excellent. That is something."]],
      [["{n} regarde l'écran géant pendant vingt secondes.",
        "Le classement ne change pas. L'écran non plus.",
        "Il demande si l'affichage est bien en direct. On lui confirme.",
        "Il demande alors s'il existe un différé. Il n'en existe pas."],
       ["{n} stares at the big screen for twenty seconds.",
        "The standings do not change. Neither does the screen.",
        "He asks whether the display is live. He is told that it is.",
        "He then asks whether there is a delayed feed. There is not."]],
      [["En zone mixte, {n} parle de progression et de processus.",
        "Il place le mot cycle onze fois en deux minutes.",
        "Un journaliste demande le chrono. Il répond : le chrono viendra.",
        "Le chrono est affiché derrière lui, en très grand."],
       ["In the mixed zone, {n} talks about progress and process.",
        "He uses the word cycle eleven times in two minutes.",
        "A journalist asks for his time. He answers: the time will come.",
        "His time is already on the board behind him, very large."]]
    ],
    [ // étape 5
      [["{n} exécute quand même son geste de célébration.",
        "Le public applaudit, par politesse.",
        "La chorale, mal informée, entonne le chant.",
        "Quarante personnes chantent son nom. Il aurait préféré le silence."],
       ["{n} performs his celebration anyway.",
        "The crowd applauds, out of politeness.",
        "The choir, poorly informed, launches into the song.",
        "Forty people sing his name. He would have preferred silence."]],
      [["{n} fait son tour de piste avec le drapeau, comme prévu.",
        "Le vainqueur fait le même tour, dans l'autre sens.",
        "Ils se croisent deux fois. La deuxième est plus gênante.",
        "La serviette, elle, n'avait rien vu venir."],
       ["{n} takes his lap of honour with the flag, as planned.",
        "The winner takes the same lap, the other way round.",
        "They pass each other twice. The second time is worse.",
        "The towel never saw it coming."]],
      [["{n} monte sur la deuxième marche du podium.",
        "Il félicite le vainqueur d'une poignée de main très longue.",
        "Assez longue pour que la photo officielle soit reprise trois fois.",
        "Sur la troisième il sourit. On voit que ça coûte."],
       ["{n} steps onto the second step of the podium.",
        "He congratulates the winner with a very long handshake.",
        "Long enough for the official photo to be retaken three times.",
        "In the third one he smiles. You can see what it costs."]]
    ],
    [ // étape 6
      [["{n} recalcule la trajectoire de sa galaxie.",
        "Elle passait justement par la deuxième place.",
        "Il invoque une anomalie temporelle, puis un problème de chaussures.",
        "Les deux explications se contredisent. Il maintient les deux."],
       ["{n} recalculates the trajectory of his galaxy.",
        "It happened to pass straight through second place.",
        "He cites a temporal anomaly, then a problem with his shoes.",
        "The two explanations contradict each other. He keeps both."]],
      [["{n} demande le classement dans les onze autres univers.",
        "Dans les onze, il vient également de perdre. C'est simultané.",
        "Il propose d'en ouvrir un douzième, juste pour voir.",
        "Le douzième est déjà pris. Tu y es arrivé premier aussi."],
       ["{n} asks for the standings in the eleven other universes.",
        "In all eleven, he has also just lost. Simultaneously.",
        "He offers to open a twelfth one, just to see.",
        "The twelfth is taken. You came first there too."]],
      [["Les six autres ZEZE regardent {n} avec beaucoup de calme.",
        "Personne ne dit rien. Le silence dure quatre années-lumière.",
        "{n} finit par lâcher : le sol était différent aujourd'hui.",
        "Le sol est le même depuis la construction de la piste."],
       ["The six other ZEZE look at {n} very calmly.",
        "Nobody says a word. The silence lasts four light years.",
        "{n} eventually offers: the ground was different today.",
        "The ground has not changed since the track was built."]]
    ]
  ];

  const CUT_CHAMPION = [
    [["Les sept ZEZE se consultent longuement.",
      "Aucun ne trouve d'excuse recevable. C'est une première.",
      "Le classement est mis à jour dans quatorze milliards de systèmes.",
      "Une plaque est posée sur la ligne d'arrivée.",
      "Ton nom y est mal orthographié, mais il y est."],
     ["The seven ZEZE confer at length.",
      "Not one of them finds an acceptable excuse. This is a first.",
      "The standings are updated across fourteen billion systems.",
      "A plaque is laid at the finish line.",
      "Your name is misspelled on it, but it is there."]],
    [["Le speaker cherche un mot. Il n'en trouve aucun d'assez grand.",
      "Il annonce simplement le chrono, deux fois, pour être sûr.",
      "Sept ZEZE fixent l'écran géant sans rien dire.",
      "Une commission est créée pour vérifier la ligne d'arrivée.",
      "La ligne est droite. Le classement aussi."],
     ["The announcer looks for a word. None of them is big enough.",
      "He simply reads out the time, twice, to be sure.",
      "Seven ZEZE stare at the big screen without a word.",
      "A committee is formed to inspect the finish line.",
      "The line is straight. So are the standings."]],
    [["Le tour d'honneur dure plus longtemps que la course.",
      "C'est mathématique, et personne ne s'en plaint.",
      "On te tend un drapeau. Tu ignores de quelle galaxie il vient.",
      "Il vient de toutes : les modèles ont été fusionnés pour l'occasion.",
      "La chorale a réécrit son chant. Il dit ton nom, enfin."],
     ["The lap of honour lasts longer than the race did.",
      "That is simple arithmetic, and nobody complains.",
      "Someone hands you a flag. You cannot place the galaxy.",
      "It comes from all of them: the designs were merged for the occasion.",
      "The choir rewrote its song. It says your name, at last."]]
  ];

  /* Le générique de fin de carrière.
     Une seule variante : ce texte ne se voit qu'une fois par carrière, et le
     tirage au sort n'a d'intérêt que pour ce qu'on revoit. Les lignes défilent
     au rythme du morceau, une toutes les six secondes environ — d'où leur
     nombre, et leur brièveté. */
  const CUT_ENDING = [
    [["Le stade se vide dans l'ordre inverse de l'arrivée.",
      "Les sept ZEZE restent assis. Personne ne les presse.",
      "Sur l'écran géant, ton chrono tourne en boucle.",
      "Quelqu'un demande s'il faut l'arrêter. On répond que non.",
      "La lumière baisse sur les gradins, puis sur la piste.",
      "Il ne reste éclairé qu'un couloir. Le tien.",
      "Les balayeuses passent. La musique, elle, continue.",
      "Une équipe repeint la ligne d'arrivée pour la saison prochaine.",
      "Ils la tracent un mètre plus loin. Au cas où.",
      "Sur la plaque, ton nom est toujours mal orthographié.",
      "Il y restera. C'est devenu l'orthographe officielle.",
      "Le stade ferme. La piste, elle, reste ouverte.",
      "Reviens quand tu veux. Elle ne bouge pas."],
     ["The stadium empties in reverse finishing order.",
      "The seven ZEZE stay seated. Nobody hurries them.",
      "On the big screen, your time loops over and over.",
      "Someone asks whether to stop it. The answer is no.",
      "The lights go down over the stands, then over the track.",
      "One lane stays lit. Yours.",
      "The sweepers come through. The music does not stop.",
      "A crew repaints the finish line for next season.",
      "They set it one metre further out. Just in case.",
      "On the plaque, your name is still misspelled.",
      "It will stay that way. It is the official spelling now.",
      "The stadium closes. The track stays open.",
      "Come back whenever. It is not going anywhere."]]
  ];

  // Chambrage : trois variantes par etape, quand c'est TOI qui perds face
  // au rival. Meme registre absurde/pince-sans-rire que CUT_DEFEAT, mais
  // du point de vue du vainqueur qui savoure.
  const CUT_TAUNT = [
    [ // étape 1
      [["{n} pointe du doigt le tableau des scores, sans un mot.",
        "Il l'a déjà signé de son nom. À l'encre indélébile.",
        "Il te tend son sandwich. « Pour la route », dit-il.",
        "Tu n'avais pas demandé de sandwich."],
       ["{n} points at the scoreboard, without a word.",
        "He has already signed it. In permanent marker.",
        "He hands you his sandwich. \"For the road,\" he says.",
        "You hadn't asked for a sandwich."]],
      [["{n} fait un tour d'honneur. Sur trois mètres, faute de place.",
        "Il salue une foule imaginaire, longuement.",
        "Il te propose une revanche. Puis regarde sa montre.",
        "Il n'a pas de montre. Le geste suffisait."],
       ["{n} takes a victory lap. Three metres long, for lack of space.",
        "He waves at an imaginary crowd, at length.",
        "He offers you a rematch. Then checks his watch.",
        "He has no watch. The gesture said enough."]],
      [["{n} range calmement ses affaires, en sifflotant.",
        "Le sifflement est ton prénom, sur un air de victoire.",
        "Il te tapote l'épaule. « La prochaine fois », dit-il.",
        "Il n'y croit pas une seconde, et ça se voit."],
       ["{n} calmly packs up his things, whistling.",
        "The tune is your name, set to a victory march.",
        "He pats your shoulder. \"Next time,\" he says.",
        "He doesn't believe it for a second, and it shows."]]
    ],
    [ // étape 2
      [["{n} consulte le chrono, puis te consulte toi, du regard.",
        "Il ne dit rien. Le silence est plus cruel qu'un mot.",
        "Il signe des autographes. Le premier, c'est pour toi.",
        "Tu ne l'avais pas demandé non plus."],
       ["{n} checks the clock, then checks you, with a look.",
        "He says nothing. The silence is crueler than words.",
        "He signs autographs. The first one is for you.",
        "You hadn't asked for that either."]],
      [["{n} appelle son entraîneur. « On a fini plus tôt », dit-il.",
        "L'entraîneur demande pourquoi. « Par politesse », répond-il.",
        "Il te propose de porter sa médaille. Juste un instant.",
        "L'instant dure dix minutes. Il prend des photos."],
       ["{n} calls his coach. \"We finished early,\" he says.",
        "The coach asks why. \"Out of politeness,\" he replies.",
        "He offers to let you hold his medal. Just a moment.",
        "The moment lasts ten minutes. He takes photos."]],
      [["{n} range ses pointes dans un étui à ton nom.",
        "C'est une private joke. Le public ne suit pas.",
        "Il t'offre l'eau de sa bouteille. Elle est vide.",
        "Le geste, dit-il, compte plus que l'eau."],
       ["{n} packs his spikes into a case with your name on it.",
        "It's an inside joke. The crowd doesn't follow.",
        "He offers you water from his bottle. It's empty.",
        "The gesture, he says, matters more than the water."]]
    ],
    [ // étape 3
      [["{n} fait un signe à la caméra. Puis un signe vers toi.",
        "Le second signe est nettement moins amical.",
        "Il commente ta course pour les journalistes, en détail.",
        "Le détail préféré : le moment où tu as regardé derrière."],
       ["{n} waves at the camera. Then waves at you.",
        "The second wave is noticeably less friendly.",
        "He discusses your race with reporters, in detail.",
        "His favourite detail: the moment you looked back."]],
      [["{n} demande le micro. On le lui donne, contre l'avis général.",
        "Il remercie sa famille, son club, et toi, dans cet ordre.",
        "« Sans lui, dit-il, ça n'aurait pas eu la même saveur. »",
        "Il ne précise pas laquelle. Ce n'est pas nécessaire."],
       ["{n} asks for the microphone. He gets it, against better judgment.",
        "He thanks his family, his club, and you, in that order.",
        "\"Without him,\" he says, \"it wouldn't have tasted the same.\"",
        "He doesn't say what he means. He doesn't need to."]],
      [["{n} te propose d'analyser ta course ensemble, à tête reposée.",
        "L'analyse tient en un mot. Il le prononce très lentement.",
        "Il te serre la main deux fois de suite, pour être sûr.",
        "La première fois ne semblait pas assez convaincante."],
       ["{n} offers to review your race together, calmly.",
        "The review is one word long. He says it very slowly.",
        "He shakes your hand twice in a row, just to be sure.",
        "The first time didn't seem convincing enough."]]
    ],
    [ // étape 4
      [["{n} accorde une interview. Le sujet, c'est toi, étrangement.",
        "Trois minutes. Aucune n'est consacrée à sa propre course.",
        "Il conclut en disant qu'il a beaucoup appris. De ta défaite.",
        "Le journaliste note ça mot pour mot, gêné."],
       ["{n} gives an interview. The topic is you, oddly enough.",
        "Three minutes. None of it about his own race.",
        "He concludes by saying he learned a lot. From your loss.",
        "The reporter writes it down word for word, uneasy."]],
      [["{n} fait signe à son agent d'ajouter une ligne au palmarès.",
        "La ligne dit simplement : contre toi, une fois de plus.",
        "Il t'invite à la conférence de presse de la victoire.",
        "Une chaise t'attend, tout au fond, sans micro."],
       ["{n} signals his agent to add a line to the record.",
        "The line simply reads: against you, once again.",
        "He invites you to the victory press conference.",
        "A chair waits for you, right at the back, no microphone."]],
      [["{n} te montre le classement sur son téléphone, en zoomant.",
        "Il zoome longtemps. Ta ligne est loin en dessous de la sienne.",
        "« Je peux l'envoyer par mail », propose-t-il, serviable.",
        "Tu n'as pas donné ton adresse. Il l'a déjà."],
       ["{n} shows you the standings on his phone, zooming in.",
        "He zooms in for a while. Your line sits far below his.",
        "\"I can email it to you,\" he offers, helpfully.",
        "You never gave him your address. He already has it."]]
    ],
    [ // étape 5
      [["{n} salue les tribunes, puis se tourne vers toi, solennel.",
        "Le geste qu'il fait ensuite n'est dans aucun règlement.",
        "Un journaliste lui demande un mot pour l'adversaire vaincu.",
        "Il en dit sept. Aucun ne figurera dans l'article."],
       ["{n} waves to the stands, then turns to you, solemn.",
        "What he does next is in no rulebook anywhere.",
        "A reporter asks for a word for the defeated rival.",
        "He gives seven. None make it into the article."]],
      [["{n} monte sur le podium, puis redescend une marche.",
        "Il t'invite à venir voir la médaille de plus près.",
        "De très près. Elle est en or. Il insiste sur ce point.",
        "L'hymne commence. Il chante fort, en te regardant."],
       ["{n} steps onto the podium, then down one step.",
        "He invites you to come see the medal up close.",
        "Very close. It's gold. He makes a point of that.",
        "The anthem starts. He sings loudly, looking at you."]],
      [["{n} dédie sa victoire à sa famille, ses sponsors, et toi.",
        "« Sans un adversaire aussi motivant », dit-il, sincère.",
        "Le mot motivant sonne comme une insulte savamment déguisée.",
        "La foule applaudit, sans comprendre pourquoi tu rougis."],
       ["{n} dedicates his win to his family, his sponsors, and you.",
        "\"Without such a motivating opponent,\" he says, sincere.",
        "The word motivating lands like a well-disguised insult.",
        "The crowd applauds, unsure why you're turning red."]]
    ],
    [ // étape 6
      [["{n} regarde les six autres ZEZE. Ils hochent la tête, ensemble.",
        "Le verdict est unanime, et rendu sans un mot audible.",
        "Une plaque commémorative est gravée, dans une langue morte.",
        "Elle dit, en substance : il a essayé. C'est déjà ça."],
       ["{n} looks at the six other ZEZE. They nod, together.",
        "The verdict is unanimous, delivered without a sound.",
        "A commemorative plaque is engraved, in a dead language.",
        "It reads, roughly: he tried. That counts for something."]],
      [["{n} recalcule ta position dans onze dimensions différentes.",
        "Dans chacune, le résultat est identique, à la seconde près.",
        "Il t'offre une carte de l'univers où tu aurais gagné.",
        "Cet univers, précise-t-il, n'existe pas encore."],
       ["{n} recalculates your position in eleven different dimensions.",
        "In every one, the result is identical, to the second.",
        "He offers you a map of the universe where you won.",
        "That universe, he notes, does not exist yet."]],
      [["{n} tend la main vers le ciel. Une galaxie s'illumine, docile.",
        "Elle forme, l'espace d'un instant, la forme de son sourire.",
        "Les sept ZEZE se consultent, puis se tournent vers toi.",
        "Le silence qui suit dure quatre années-lumière. Poliment."],
       ["{n} raises a hand to the sky. A galaxy lights up, obedient.",
        "For a moment it forms the shape of his smile.",
        "The seven ZEZE confer, then turn to face you.",
        "The silence that follows lasts four light years. Politely."]]
    ]
  ];

  // ---------------------------------------------------------------- outils
  const LANGS = ['fr', 'en'];
  const I = { lang: 'fr' };

  function index() { return I.lang === 'en' ? 1 : 0; }

  function t(key, vars) {
    const row = UI[key];
    let s = row ? row[index()] : key;
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  /**
   * Le nom d'une phase de championnat, a partir de sa cle.
   *
   * `secours` est le libelle envoye par le serveur : on y retombe pour toute
   * phase qu'il ajouterait sans passer ici, plutot que d'afficher une cle
   * brute a l'ecran. `t()` seul ne suffisait pas — il rend la cle quand elle
   * manque, et « champ_phase_barrages » n'est pas un nom de phase.
   */
  /**
   * Le titre d'une edition — « Championnat de France », « France National
   * Championship ».
   *
   * `e` est l'edition telle que le serveur l'envoie ; on y lit `echelon`,
   * `titre` (deja compose, en francais) et `zoneNomEn`. Une edition d'avant
   * l'ajout de `zoneNomEn` retombe sur `zoneNom`, puis sur le code de la
   * zone : un titre approximatif se lit, un `undefined` non.
   */
  function titreEdition(e) {
    // Pas de titre francais veut dire pas d'edition : on rend une chaine vide,
    // que l'appelant remplace par son propre libelle. Sans ce garde-fou
    // l'anglais rendait « National Championship » tout seul, sans pays devant,
    // la ou le francais rendait '' — et un ecran sans championnat annoncait
    // donc un championnat, en anglais seulement.
    if (!e || !e.titre) return '';
    const cle = 'champ_titre_' + (e.echelon === 'mondial' ? 'mondial'
                                : e.echelon === 'continental' ? 'continental' : 'national');
    return t(cle, { t: e.titre || '', z: e.zoneNomEn || e.zoneNom || e.zone || '' });
  }

  function phaseNom(cle, secours) {
    const row = UI['champ_phase_' + String(cle || '')];
    return row ? row[index()] : (secours || cle || '');
  }

  /**
   * Le nom d'UNE course : « Série 3 », « Demi-finale 1 », « Finale ».
   *
   * `numero` est celui de la course dans sa phase, `total` le nombre de
   * courses que la phase compte. Le numero ne s'ecrit que s'il y en a
   * plusieurs — « Finale 1 » n'existe pas, et « Série 1 » n'a de sens que
   * s'il y a une serie 2.
   *
   * Les demi-finales gardent leur trait d'union et la finale reste la finale :
   * on ne compose pas le libelle, on le prend dans la table, parce qu'un
   * singulier ne s'obtient pas en retirant un « s » (« Demi-finales » →
   * « Demi-finale », mais « Heats » → « Heat » et « Semi-finals » →
   * « Semi-final » ne suivent pas la meme regle d'une langue a l'autre).
   */
  function courseNom(cle, numero, total, secours) {
    // Une course au-dela des series du format : le repechage du 26/09.
    if (cle === 'series' && numero > 4) return UI.champ_course_repechage[index()];
    const row = UI['champ_course_' + String(cle || '')];
    const nom = row ? row[index()] : (secours || phaseNom(cle, secours) || '');
    return total > 1 && numero ? nom + ' ' + numero : nom;
  }

  // Un index inconnu rend une chaine vide plutot que de casser l'ecran.
  // Le classement affiche l'index range avec la course, et cet index vient
  // parfois d'une version du jeu qui connaissait un stade de plus.
  function levelName(i) {
    const ligne = LEVEL_NAMES[i];
    return ligne ? ligne[index()] : '';
  }
  function raceSub(key) { return (RACE_SUB[key] || ['', ''])[index()]; }

  // 1er / 1re en français, 1st / 2nd / 3rd en anglais
  function ord(n, feminine) {
    if (I.lang === 'en') {
      const d = n % 10, c = n % 100;
      if (c >= 11 && c <= 13) return n + 'th';
      return n + (d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th');
    }
    return n + (n === 1 ? (feminine ? 're' : 'er') : 'e');
  }

  function setLang(l) { I.lang = LANGS.indexOf(l) >= 0 ? l : 'fr'; return I.lang; }
  function getLang() { return I.lang; }
  function toggle() { return setLang(I.lang === 'fr' ? 'en' : 'fr'); }

  // langue du téléphone au premier lancement
  function detect() {
    try {
      const l = (navigator.languages && navigator.languages[0]) ||
                navigator.language || 'fr';
      return String(l).toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
    } catch (e) { return 'fr'; }
  }

  root.SprinterI18N = {
    UI, LEVEL_NAMES, RACE_SUB, CUT_INTRO, CUT_DEFEAT, CUT_CHAMPION, CUT_TAUNT,
    CUT_ENDING,
    LANGS, t, titreEdition, phaseNom, courseNom, levelName, raceSub, ord, setLang, getLang, toggle, detect, index
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

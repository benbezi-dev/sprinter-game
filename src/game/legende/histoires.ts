// LES HISTOIRES DES BOSS — le vieux du quartier raconte qui attend le joueur (l'auteur, 26/12/2026 : « ajoute les
// histoires dans le jeu »). Une par boss, page par page, entre « qui va courir ? » et l'affiche (LegendeHistoire.tsx).
// Chacune explique le geste que le boss fait deja en entrant (entrees.ts) ; sa replique, elle, vient d'etapes.ts.
//
// Le texte francais est celui du document relu par l'auteur, au mot pres : on le corrige LA-BAS d'abord.
// Pas d'histoire pour Kouassi (la sienne est le film « Une paire pour trois ») ni pour Dion (sept boss deja racontes).
// Une page = un paragraphe court : l'ecran ne defile jamais (tools/legende-test.mjs en tient la longueur).

/** Une page : [francais, anglais]. */
export type Page = [string, string];

export const HISTOIRES: Record<string, Page[]> = {
  kyoto: [
    ['À Kyoto, il y a un escalier qui passe sous des milliers de portes rouges. À l’aube, un garçon le monte sans faire de bruit. C’est Sora.',
     'In Kyoto, there is a stairway that runs under thousands of red gates. At dawn, a boy climbs it without a sound. That’s Sora.'],
    ['Avant, il courait en surveillant les autres. Un jour, il menait, il était presque arrivé. Il a tourné la tête, juste pour voir. Quand il a regardé devant, l’autre était passé.',
     'He used to run with one eye on the others. One day he was leading, almost there. He turned his head, just to see. When he looked ahead again, the other one had gone by.'],
    ['Il n’a pas crié. Il s’est incliné devant celui qui l’avait battu. Et le lendemain, il était dans l’escalier.',
     'He didn’t shout. He bowed to the one who had beaten him. And the next day, he was on the stairway.'],
    ['Depuis, si tu veux voir son visage pendant la course, il faut être devant lui.',
     'Ever since, if you want to see his face during a race, you have to be in front of him.'],
  ],
  kingston: [
    ['Kingston. Là-bas, la course des écoles remplit tout un stade.',
     'Kingston. Over there, the school races fill a whole stadium.'],
    ['Damion était le plus petit. On lui a dit : toi, tu porteras les sacs. Il a porté les sacs. Et quand les grands avaient fini leur entraînement, lui, il courait. Avec les sacs.',
     'Damion was the smallest. They told him: you, you’ll carry the bags. He carried the bags. And when the big boys had finished training, he ran. With the bags.'],
    ['L’année d’après, il a gagné. Celle d’après aussi. Et celle d’après encore.',
     'The next year, he won. The year after, too. And the year after that.'],
    ['Les grands sont venus lui demander son secret. Il a dit : vos sacs étaient lourds.',
     'The big boys came to ask him his secret. He said: your bags were heavy.'],
  ],
  izmir: [
    ['İzmir, au bord de la mer. Le grand-père de Kerem dansait le zeybek, la danse des braves. Les bras ouverts comme un aigle, et un genou qui touche la terre.',
     'İzmir, by the sea. Kerem’s grandfather danced the zeybek, the dance of the brave. Arms spread like an eagle, and one knee touching the ground.'],
    ['Petit, Kerem avait honte. Grand-père, pourquoi tu tombes ? Le vieux a ri : je ne tombe pas, je montre comment on se relève.',
     'As a boy, Kerem was ashamed. Grandpa, why do you fall? The old man laughed: I’m not falling, I’m showing how to get back up.'],
    ['Plus tard, Kerem est tombé pour de vrai. En pleine course, devant tout le monde. Alors il a ouvert les bras, un genou par terre, et il s’est relevé.',
     'Later, Kerem fell for real. In the middle of a race, in front of everyone. So he spread his arms, one knee on the ground, and he got back up.'],
    ['Il a fini dernier. Et c’est le seul dont les gens se souviennent.',
     'He finished last. And he is the only one people remember.'],
  ],
  barcelone: [
    ['À Barcelone, les gens montent les uns sur les autres pour faire des tours. Des tours humaines, hautes comme des maisons. Tout en haut, on envoie un enfant. Il lève la main, et la place explose de joie. L’enfant, c’était Marc.',
     'In Barcelona, people climb on top of each other to build towers. Human towers, as tall as houses. To the very top, they send a child. He raises his hand, and the square bursts with joy. That child was Marc.'],
    ['Et puis il a grandi. Trop grand, trop lourd. Un jour, un autre petit est monté à sa place. Marc a pleuré un soir. Le lendemain, il courait.',
     'And then he grew. Too tall, too heavy. One day, another little one climbed up in his place. Marc cried for one evening. The next day, he was running.'],
    ['Mais regarde-le avant le départ : il lève toujours la main. Il dit qu’en dessous, tout le monde le porte encore.',
     'But watch him before the start: he still raises his hand. He says that down below, everyone is still holding him up.'],
  ],
  casablanca: [
    ['Au Maroc, dans les montagnes de l’Atlas, l’école était en bas et la maison était en haut. Chaque soir, Yassine remontait en courant.',
     'In Morocco, in the Atlas mountains, school was at the bottom and home was at the top. Every evening, Yassine ran back up.'],
    ['Il demandait à sa mère : le sommet, c’est encore loin ? Elle répondait : c’est derrière celui-là. Il en a monté un. Derrière, il y en avait un autre. Il en a monté cent.',
     'He would ask his mother: is the summit still far? She would answer: it’s behind that one. He climbed one. Behind it, there was another. He climbed a hundred.'],
    ['Un jour, il est descendu jusqu’à Casablanca, et il a vu la plage. Toute plate. Il a ri tout seul.',
     'One day, he came all the way down to Casablanca, and he saw the beach. Completely flat. He laughed all by himself.'],
    ['Personne ne lui avait dit que courir, ça pouvait être facile.',
     'Nobody had ever told him that running could be easy.'],
  ],
  abuja: [
    ['Près d’Abuja, il y a un rocher si grand qu’on l’appelle la porte de la ville. Zadi, chez nous à Issia, serait content. Au pied du rocher, Chidi court avec son casque. Toujours la musique.',
     'Near Abuja, there is a rock so big they call it the gateway to the city. Zadi, back home in Issia, would love it. At the foot of the rock, Chidi runs with his headphones on. Always the music.'],
    ['Le jour de sa plus grande course, le casque tombe en panne. Plus rien. Chidi reste planté là, comme un téléphone déchargé.',
     'On the day of his biggest race, the headphones die. Nothing. Chidi just stands there, like a phone with no battery.'],
    ['Alors, dans la tribune, une tantie commence à chanter. Puis sa rangée. Puis tout le stade. Il a gagné en dansant.',
     'Then, up in the stand, an auntie starts to sing. Then her row. Then the whole stadium. He won it dancing.'],
    ['Le casque, il le porte encore. Il ne l’a jamais fait réparer.',
     'He still wears the headphones. He never had them fixed.'],
  ],
  paris: [
    ['Paris. Théo court avec un foulard en soie. Les gens disent : celui-là, il se prend pour qui ?',
     'Paris. Théo runs in a silk scarf. People say: who does he think he is?'],
    ['Personne ne demande d’où vient le foulard. Sa grand-mère cousait pour les grandes maisons. Toute sa vie, elle a fait de belles choses qu’elle n’a jamais portées. Un soir, avec un bout de soie qui restait, elle lui a fait ce foulard. Elle a dit : avec ça, tu passeras devant tout le monde.',
     'Nobody asks where the scarf comes from. His grandmother sewed for the great fashion houses. All her life, she made beautiful things she never got to wear. One evening, with a scrap of leftover silk, she made him this scarf. She said: with this, you’ll go ahead of everyone.'],
    ['Alors, avant chaque départ, il le remet bien droit.',
     'So before every start, he sets it perfectly straight.'],
    ['Ce n’est pas lui qu’il veut qu’on regarde. C’est elle.',
     'He isn’t asking you to look at him. He’s asking you to look at her.'],
  ],
  newyork: [
    ['New York, le Bronx. La mère de Jayden travaille la nuit. Quand il part à l’entraînement, elle part au travail. Ils se croisent dans l’escalier.',
     'New York, the Bronx. Jayden’s mother works nights. When he leaves for training, she leaves for work. They pass each other on the stairs.'],
    ['Son bus passe sur le pont, à côté du stade. Ça dure trois secondes. Alors, chaque soir, à la même heure, Jayden s’arrête au milieu de la piste et lève le bras, bien haut, pour qu’elle le voie.',
     'Her bus crosses the bridge next to the stadium. It takes three seconds. So every evening, at the same time, Jayden stops in the middle of the track and raises his arm, way up high, so she can see him.'],
    ['Les gens croient qu’il fait la statue de la Liberté.',
     'People think he’s doing the Statue of Liberty.'],
    ['Il les laisse croire.',
     'He lets them think so.'],
  ],
  londres: [
    ['Londres. Le grand-père d’Oliver conduisait des trains. Quarante ans, jamais en retard.',
     'London. Oliver’s grandfather drove trains. Forty years, never late.'],
    ['Chaque soir, le petit l’attendait derrière la grille de la gare. Quand le train repartait, il courait le long de la grille, jusqu’au bout. Chaque soir, le train gagnait.',
     'Every evening, the boy waited for him behind the station railings. When the train pulled out, he ran along the railings, right to the end. Every evening, the train won.'],
    ['Un soir, c’est Oliver qui a gagné. Le grand-père a arrêté son train à la gare suivante, il a regardé sa montre, très sérieux. Et le lendemain, il la lui a donnée. Il a dit : tu as de l’avance.',
     'One evening, Oliver won. His grandfather stopped the train at the next station and looked at his watch, very serious. And the next day, he gave it to him. He said: you’re ahead of time.'],
    ['Cette avance, Oliver ne l’a jamais rendue.',
     'Oliver has never given that time back.'],
  ],
  karman: [
    ['Le jour où il est né, Hermès a volé un troupeau. Cinquante vaches. Il les a fait marcher à reculons, pour que les traces mentent. Le soir, il était dans son berceau, les yeux fermés, bien sage.',
     'The day he was born, Hermes stole a herd. Fifty cows. He made them walk backwards, so the tracks would lie. By evening he was in his cradle, eyes shut, good as gold.'],
    ['Les dieux ont dit : celui-là, il faut l’occuper. On lui a donné tous les messages du monde à porter.',
     'The gods said: this one needs keeping busy. They gave him every message in the world to carry.'],
    ['Il en a porté des milliers. Des bonnes nouvelles, des mauvaises. Mais lui, personne ne lui a jamais écrit.',
     'He has carried thousands. Good news, bad news. But nobody has ever written to him.'],
    ['Quand il te voit monter, il ne regarde pas tes jambes. Il regarde si tu as quelque chose pour lui.',
     'When he sees you coming up, he doesn’t look at your legs. He looks to see if you have something for him.'],
  ],
  'karman-wukong': [
    ['Celui-là est né d’un rocher. Un singe de pierre qui ne tient pas en place. Il a dit aux dieux : je suis plus rapide que vous tous.',
     'This one was born from a rock. A stone monkey who can’t sit still. He told the gods: I’m faster than all of you.'],
    ['On lui a dit : va au bout du monde, et reviens. Il a sauté sur son nuage. Au bout du monde, il a trouvé cinq colonnes. Il a écrit dessus : Sun est passé ici. Et il est rentré, fier comme un coq.',
     'They told him: go to the end of the world, and come back. He jumped on his cloud. At the end of the world, he found five pillars. He wrote on one: Sun was here. And he came home, proud as a rooster.'],
    ['Alors on lui a montré une main, grande ouverte. Sur un doigt, c’était écrit : Sun est passé ici.',
     'Then they showed him a hand, wide open. On one finger, it said: Sun was here.'],
    ['Il n’était jamais sorti de la main. Depuis, il court pour en sortir.',
     'He had never left the hand. He has been running to get out of it ever since.'],
  ],
  'karman-anansi': [
    ['Lui, on le connaît. Chez nous, on l’appelle Kacou Ananzè. Même ma grand-mère se méfiait de lui.',
     'Him, we know. Back home, we call him Kacou Ananzè. Even my grandmother didn’t trust him.'],
    ['Un jour, il a enfermé toute la sagesse du monde dans une jarre, pour lui tout seul. Il a voulu la cacher en haut d’un arbre, la jarre attachée sur le ventre. Il montait, il glissait. Il montait, il glissait.',
     'One day, he shut all the wisdom in the world inside a jar, just for himself. He tried to hide it at the top of a tree, with the jar tied to his belly. He climbed, he slipped. He climbed, he slipped.'],
    ['En bas, son fils a dit : papa, mets-la sur ton dos.',
     'Down below, his son said: Papa, put it on your back.'],
    ['Il en restait donc un peu chez le petit ! De colère, il a tout lâché. La jarre s’est cassée, et chacun en a ramassé un morceau. Toi aussi. C’est pour ça qu’il veut te battre : il vient récupérer le tien.',
     'So the little one still had some! In his anger, he dropped everything. The jar broke, and everyone picked up a piece. You too. That’s why he wants to beat you: he’s come to take yours back.'],
  ],
  'karman-inti': [
    ['Chaque soir, le Soleil met un genou à terre. Et chaque soir, il y a quelqu’un pour dire : ça y est, il est fini.',
     'Every evening, the Sun goes down on one knee. And every evening, someone says: that’s it, he’s finished.'],
    ['Dans les Andes, les anciens ne disaient pas ça. Une fois par an, quand les jours sont les plus courts, ils se levaient avant lui, dans le froid. Et ils l’attendaient.',
     'In the Andes, the elders didn’t say that. Once a year, when the days are shortest, they got up before him, in the cold. And they waited for him.'],
    ['Il est toujours venu.',
     'He always came.'],
    ['Inti ne court pas pour gagner. Il court parce que quelqu’un, quelque part, l’attend dans le froid.',
     'Inti doesn’t run to win. He runs because someone, somewhere, is waiting for him in the cold.'],
  ],
  apotheose: [
    ['Celui-là, personne ne sait rien de lui. Même moi, dêh.',
     'This one, nobody knows a thing about him. Not even me.'],
    ['On dit qu’une étoile s’est éteinte, très loin, et que sa lumière a continué de courir toute seule. Elle a couru si longtemps qu’il lui a poussé des bras et des jambes.',
     'They say a star went out, very far away, and its light kept running all alone. It ran for so long that it grew arms and legs.'],
    ['Elle a dépassé tout le monde. Et là, elle s’est ennuyée. Quand tu es toujours devant, tu ne vois jamais un visage. Alors Zénith s’est arrêté, tout au bout, et il a attendu.',
     'It passed everyone. And then it got bored. When you’re always in front, you never see a face. So Zénith stopped, at the very end, and waited.'],
    ['Ce soir, sur la plage de Menolé, trois enfants sont couchés dans le sable. Ils regardent le ciel. Là-haut, une lumière court.',
     'Tonight, on Menolé beach, three children are lying in the sand. They are watching the sky. Up there, a light is running.'],
    ['Non. Regarde bien. Il y en a deux.',
     'No. Look closely. There are two.'],
  ],
};

export function histoireDe(cle: string): Page[] | null { return HISTOIRES[cle] || null; }

/* Elle vient d'elle-meme UNE fois par boss ; ensuite elle reste sur l'affiche, derriere « SON HISTOIRE ». */
const CLE = 'sprinter_legende_histoires_v1';

function lues(): string[] {
  try {
    const l = JSON.parse(localStorage.getItem(CLE) || '[]');
    return Array.isArray(l) ? l.filter(x => typeof x === 'string') : [];
  } catch { return []; }
}
export function histoireAMontrer(cle: string): boolean { return !!HISTOIRES[cle] && !lues().includes(cle); }
export function histoireMontree(cle: string) {
  const l = lues();
  if (l.includes(cle)) return;
  try { localStorage.setItem(CLE, JSON.stringify([...l, cle])); } catch { /* stockage ferme : elle repassera */ }
}

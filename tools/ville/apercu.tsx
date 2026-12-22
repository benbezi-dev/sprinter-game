import '../../src/index.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { PanneauAthlete } from '../../src/components/screens/CarriereAthlete';
import { nouvelAthlete } from '../../src/game/athlete/regles';
import { charger, sauver, demanderReouverture, DEMO_ILLUSTREE } from '../../src/game/athlete/carriere';
import { pointDuParc } from '../../src/game/dimensions-amsalem';
import { Ville } from '../../src/game/athlete/ville';
if (import.meta.env.DEV && location.hostname === '127.0.0.1') {
  if (DEMO_ILLUSTREE) {
    const a = nouvelAthlete('Alex','aisee','polyvalent',null,{corps:'f',peau:'olive',coiffure:'bun',cheveux:'noir',taille:1.72,couleur:6});
    Object.assign(a,{age:22,position:pointDuParc(-17,52.2),versionPlan:1,heure:1050,jour:0,semaine:2,club:'quartier',niveau:3,evenement:null,cours:true,velo:true});
    sauver(a);
  } else if (!charger()) {
    const a = nouvelAthlete('Alex', 'aisee', 'polyvalent', null);
    a.evenement = null;
    a.heure = 16 * 60 + 32;
    a.cours = true;
    a.velo = true;
    sauver(a);
  }
  demanderReouverture();
  if (new URLSearchParams(location.search).has('sonde')) {
    const guider = Ville.prototype.guider;
    Ville.prototype.guider = function (l) {
      (window as any).ville = this;
      guider.call(this, l);
    };
  }
  createRoot(document.getElementById('root')!).render(<PanneauAthlete />);
}

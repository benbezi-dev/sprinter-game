import '../../src/index.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { PanneauAthlete } from '../../src/components/screens/CarriereAthlete';
import { nouvelAthlete } from '../../src/game/athlete/regles';
import { charger, sauver, demanderReouverture } from '../../src/game/athlete/carriere';
import { Ville } from '../../src/game/athlete/ville';
if (import.meta.env.DEV && location.hostname === '127.0.0.1') {
  if (!charger()) {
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

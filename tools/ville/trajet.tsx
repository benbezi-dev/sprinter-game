import '../../src/index.css';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TrajetCompetition } from '../../src/components/screens/TrajetCompetition';

function Apercu() {
  const [bus, setBus] = useState(new URLSearchParams(location.search).get('vehicule') !== 'voiture');
  return (
    <TrajetCompetition
      key={String(bus)}
      mode={bus ? 'bus' : 'voiture'}
      club="Les Foulées du Quartier"
      course="Championnats de Normandie · 100 m"
      onFin={() => setBus(!bus)}
    />
  );
}
if (import.meta.env.DEV) createRoot(document.getElementById('root')!).render(<Apercu />);

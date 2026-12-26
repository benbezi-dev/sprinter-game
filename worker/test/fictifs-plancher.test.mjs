// Un chrono invente par le serveur doit etre accepte par le serveur (26/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chronoFictif, chronoExpress, chronoInvente } from '../src/championnats.js';
import { sousLePlancher } from '../src/plancher.js';

for (const epreuve of ['60', '100', '200', '400', '200s', '400s']) {
  test(`${epreuve} : aucun chrono invente sous le plancher`, () => {
    for (let i = 0; i < 20000; i++) {
      for (const f of [chronoFictif, chronoExpress, chronoInvente]) {
        const ms = f('E' + i, 'series', 'c' + i, epreuve);
        assert.ok(!sousLePlancher(epreuve, ms), `${f.name} ${ms}`);
      }
    }
  });
}

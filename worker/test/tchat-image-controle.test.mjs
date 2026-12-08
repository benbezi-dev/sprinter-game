import assert from 'node:assert/strict';
import { controlerImage } from '../src/tchat-image-controle.js';

const image = 'data:image/png;base64,AAAA';
const opts = { image, cle: 'test', modeleVision: 'test-vision' };
const mod = (flagged = false, sexual = 0.001) => ({ results: [{ flagged, category_scores: { sexual } }] });
const lecture = texte => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: texte }] }] });
const serveur = (...reponses) => async () => ({ ok: true, json: async () => reponses.shift() });
assert.equal(await controlerImage({ ...opts, fetcher: serveur(mod(), lecture('AUCUN_TEXTE')) }), 'accepte');
assert.equal(await controlerImage({ ...opts, fetcher: serveur(mod(true)) }), 'refuse');
assert.equal(await controlerImage({ ...opts, fetcher: serveur(mod(false, 0.2)) }), 'attente');
assert.equal(await controlerImage({ ...opts, fetcher: serveur(mod(), lecture('tu es un connard')) }), 'refuse');
assert.equal(await controlerImage({ ...opts, fetcher: serveur(mod(), lecture('INCERTAIN')) }), 'attente');
assert.equal(await controlerImage({ ...opts, fetcher: serveur({ results: [] }) }), 'attente');
assert.equal(await controlerImage({ ...opts, fetcher: async () => { throw Error('indisponible'); } }), 'attente');
assert.equal(await controlerImage({ ...opts, cle: '' }), 'attente');
assert.equal(await controlerImage({ ...opts, image: 'data:image/svg+xml;base64,AAAA' }), 'attente');
console.log('controle des images : ok');

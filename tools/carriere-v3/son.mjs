// La bande-son du film : une musique du jeu + des bruits synthetises, poses aux heures notees par la scene (sons.json).
// node tools/carriere-v3/son.mjs <dossier du film> <musique.mp3> <debut dans la musique (s)> <duree (s)> <sortie.wav> [reprise (s)]
// `reprise` : au « partez », la musique saute a cette seconde (son moment le plus fort), pour que la course ne tombe pas dans un creux.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const [dossier, musique, debut, duree, sortie, reprise] = process.argv.slice(2), sr = 48000, N = Math.ceil(+duree * sr), G = new Float32Array(N), D = new Float32Array(N);
const lire = (f, ss) => { const b = execFileSync('/usr/local/bin/ffmpeg', ['-v', 'error', '-ss', String(ss), '-i', f, '-t', String(duree), '-ac', '2', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length >> 2) * 4)); };
const m = lire(musique, debut), depart = JSON.parse(fs.readFileSync(dossier + '/sons.json', 'utf8')).find(x => x[0] === 'depart')?.[1];
if (reprise && depart) { const n = lire(musique, +reprise), a = Math.round(depart * sr); for (let i = a; i < N; i++) { const f = Math.min(1, (i - a) / 240); m[i * 2] = m[i * 2] * (1 - f) + (n[(i - a) * 2] || 0) * f; m[i * 2 + 1] = m[i * 2 + 1] * (1 - f) + (n[(i - a) * 2 + 1] || 0) * f; } }
 let graine = 7; const bruit = () => (graine = (graine * 16807) % 2147483647) / 1073741823.5 - 1;
const creux = new Float32Array(N).fill(1); // la musique s'efface un peu sous les gros chocs
const poser = (t, d, f, pan = 0) => { const a = Math.round(t * sr); for (let i = 0; i < d * sr && a + i < N; i++) { const v = f(i / sr); G[a + i] += v * (1 - Math.max(0, pan)); D[a + i] += v * (1 + Math.min(0, pan)); } };
const filtre = c => { let y = 0; return x => y += (x - y) * c; }, S = x => Math.sin(x * 2 * Math.PI);
const cloche = (t, f, v, d = .5) => poser(t, d, u => v * Math.exp(-u * 9) * (S(f * u) + .4 * S(f * 2.01 * u) + .15 * S(f * 3.9 * u)));
const SONS = {
  impact: (t, f) => { const b = filtre(.12), h = filtre(.5); poser(t, 1.1, u => f * (.62 * S(46 * u + 5.2 * (1 - Math.exp(-u * 24))) * Math.exp(-u * 5) + .5 * b(bruit()) * Math.exp(-u * 7) + .1 * h(bruit()) * Math.exp(-u * 30))); for (let i = 0; i < .4 * sr; i++) { const k = Math.round(t * sr) + i; if (k >= 0 && k < N) creux[k] = Math.min(creux[k], .55 + .45 * i / (.4 * sr)); } },
  touche: t => poser(t, .09, u => .22 * S(1500 * u * (1 - u * 3)) * Math.exp(-u * 60)),
  pas: (t, f) => { const b = filtre(.2); poser(t, .14, u => f * (.3 * S(88 * u) * Math.exp(-u * 32) + .3 * b(bruit()) * Math.exp(-u * 45))); },
  pop: t => { poser(t, .2, u => .26 * S(420 * u + 900 * u * u) * Math.exp(-u * 17)); const b = filtre(.3); poser(t, .25, u => .12 * b(bruit()) * Math.exp(-u * 14)); },
  note: (t, k) => cloche(t, 523.25 * 2 ** ([0, 2, 4, 7, 9, 12, 16][Math.round(k)] / 12), .17),
  alerte: t => { cloche(t, 784, .2); cloche(t + .11, 1174.7, .22, .7); },
  bip: t => poser(t, .16, u => .24 * (S(660 * u) + .3 * S(1980 * u)) * Math.min(1, (.16 - u) * 40)),
  depart: t => { poser(t, .5, u => .28 * (S(1320 * u) + .3 * S(2640 * u)) * Math.min(1, (.5 - u) * 12)); SONS.impact(t, .7); },
  pieces: t => { for (let i = 0; i < 9; i++) cloche(t + i * .075, 1568 + 130 * (i % 3), .09, .25); },
  niveau: t => [0, 4, 7, 12, 16].forEach((d, i) => cloche(t + i * .07, 523.25 * 2 ** (d / 12), .19, .9)),
  souffle: t => { const b = filtre(.09); poser(t, 1, u => .75 * b(bruit()) * Math.sin(Math.min(1, u / .9) * Math.PI) ** 2); },
  feu: (t, f) => { const b = filtre(.25), p = bruit() * .7; poser(t, .8, u => .4 * f * b(bruit()) * Math.exp(-u * 6), p); for (let i = 0; i < 9; i++) { const q = t + .15 + Math.abs(bruit()) * .5; poser(q, .03, () => .1 * f * bruit(), p); } },
  // la foule : un souffle large qui monte et retombe, ondule comme des voix
  foule: (t, f) => { for (const pan of [-.6, .6]) { const a = filtre(.16), b = filtre(.035), r = 2 + bruit(); poser(t, 3.2, u => { const x = bruit(), v = a(x) - b(x); return .75 * f * v * Math.min(1, u * 5) * Math.exp(-Math.max(0, u - .5) * 1.15) * (.8 + .2 * S(u * (5 + r))); }, pan); } },
};
const liste = JSON.parse(fs.readFileSync(dossier + '/sons.json', 'utf8')); for (const [nom, t, f] of liste) SONS[nom]?.(t, f);
const o = new Int16Array(N * 2); let max = 0;
for (let i = 0; i < N; i++) { const fin = Math.min(1, (N - i) / (sr * 1.1)), e = Math.min(1, i / (sr * .15)); for (const [k, X] of [[0, G], [1, D]]) { const v = ((m[i * 2 + k] || 0) * .8 * creux[i] * e + X[i] * .8) * fin, w = Math.tanh(v * 1.5); max = Math.max(max, Math.abs(w)); o[i * 2 + k] = w * 32000; } }
const e = Buffer.alloc(44); e.write('RIFF', 0); e.writeUInt32LE(36 + o.byteLength, 4); e.write('WAVEfmt ', 8); e.writeUInt32LE(16, 16); e.writeUInt16LE(1, 20); e.writeUInt16LE(2, 22); e.writeUInt32LE(sr, 24); e.writeUInt32LE(sr * 4, 28); e.writeUInt16LE(4, 32); e.writeUInt16LE(16, 34); e.write('data', 36); e.writeUInt32LE(o.byteLength, 40);
fs.writeFileSync(sortie, Buffer.concat([e, Buffer.from(o.buffer)])); console.log(liste.length, 'bruits, crete', max.toFixed(2));

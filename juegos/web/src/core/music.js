// Compositor: canciones escritas como partituras cortas, con capas que entran según la intensidad.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3]) + 1) * 12; };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], add9: [0, 4, 7, 14], m9: [0, 3, 7, 14], dim: [0, 3, 6], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 5: [0, 7, 12] };
const chordOf = (c) => { const m = /^([A-G][#b]?)(.*)$/.exec(c), r = NOTE[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0); return { r, q: QUAL[m[2]] || QUAL[''] }; };
// Tono del acorde número i (sube de octava solo) a partir de una octava base.
const tone = (ch, i, oct) => { const n = ch.q.length, k = ((i % n) + n) % n; return (oct + 1) * 12 + ch.r + ch.q[k] + 12 * Math.floor(i / n); };
const mel = (s) => { const o = []; let t = 0, L = 2; for (const k of s.replace(/\|/g, ' ').trim().split(/\s+/)) { const [n, l] = k.split(':'); if (l) L = parseFloat(l); if (n !== 'r') o.push([t, midi(n), L]); t += L; } return { ev: o, len: t }; };

/* Pista: { i: instrumento, v: volumen, pan, lv: capa mínima, rv: reverberación,
   m: melodía | a: arpegio ('0 1 2 .' índices del acorde, st = pasos por símbolo, o = octava) | b: bajo ('R . 5 .') | s: rasgueo ('x.x') | pad: acorde sostenido | d: batería }
   sec: solo suena en esas secciones. */
export const SONGS = {
  plaza: { bpm: 92, bar: 12, beat: 3, ch: ['D', 'G', 'A7', 'G', 'D', 'Bm', 'Em7', 'A7'], tr: [
    { i: 'arpa', v: 0.3, pan: -0.35, o: 4, st: 1, a: ['0 2 3 4 3 2 1 2 4 5 4 2', '0 1 3 4 5 4 3 2 4 3 2 1'], rv: 0.3 }, { i: 'bajo', v: 0.55, st: 3, b: ['R . 5 R', 'R 5 . 3'] }, { i: 'jarana', v: 0.13, pan: 0.4, s: ['x.xx.xx.x.xx', 'x.xx.x.xx.x.'], o: 4 },
    { i: 'marimba', v: 0.34, pan: 0.15, rv: 0.3, m: ['F#5:3 A5:3 D6:3 A5:3 | B5:3 G5:3 D5:6 | E5:3 G5:3 C#6:3 B5:3 | A5:6 r:6 | F#5:3 A5:3 D6:3 F#6:3 | E6:3 D6:3 B5:6 | G5:3 B5:3 E6:3 D6:3 | C#6:6 r:6', 'r:12 | r:12 | D6:2 C#6:2 B5:2 A5:6 | G5:6 B5:6 | A5:12 | r:3 F#5:3 B5:3 D6:3 | E6:6 D6:3 B5:3 | A5:9 r:3'] },
    { i: 'maraca', v: 0.12, d: 'x.ox.ox.ox.o', pan: 0.3 }, { i: 'tepo', v: 0.13, d: 'x.....x..x..', pan: -0.2 }, { i: 'tepog', v: 0.13, d: '...x.....x.x', pan: -0.2 }, { i: 'cuerdas', v: 0.1, pad: 1, o: 4, rv: 0.5 } ] },
  color: { bpm: 80, bar: 16, beat: 4, ch: ['Dadd9', 'Bm7', 'Gmaj7', 'A', 'Dadd9', 'F#m7', 'Gmaj7', 'Em7'], tr: [
    { i: 'arpa', v: 0.24, pan: -0.3, o: 3, st: 2, a: ['0 2 4 5 6 5 4 2', '0 2 3 4 6 4 3 2'], rv: 0.45 }, { i: 'colchon', v: 0.13, pad: 1, o: 3, rv: 0.5 }, { i: 'kalimba', v: 0.14, pan: 0.4, o: 5, st: 2, a: ['. 0 . 2 . . 1 .', '. . 3 . 2 . . .'], rv: 0.5 },
    { i: 'ocarina', v: 0.17, rv: 0.6, m: ['r:16 | r:16 | r:8 D5:4 E5:4 | F#5:8 E5:8 | A5:12 F#5:4 | E5:8 C#5:8 | D5:16 | r:16', 'r:16 | r:4 F#5:4 B5:4 A5:4 | G5:12 F#5:4 | E5:16 | F#5:8 A5:8 | C#6:12 A5:4 | B5:12 A5:4 | G5:16', 'r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16'] },
    { i: 'bajo', v: 0.34, st: 4, b: ['R . . 5', 'R . 5 .'], lv: 1 }, { i: 'tepo', v: 0.12, lv: 1, d: 'x..x..x...x.x...', pan: 0.25 }, { i: 'tepog', v: 0.12, lv: 1, d: '..x...x.x..x..x.', pan: -0.25 }, { i: 'maraca', v: 0.07, lv: 1, d: 'x.x.x.x.x.x.x.x.' },
    { i: 'huehue', v: 0.42, lv: 2, d: 'x.....x.x...x...' }, { i: 'cuerdas', v: 0.15, lv: 2, o: 4, st: 1, a: ['0 . 0 0 2 . 0 . 0 . 0 0 1 . 2 .'], short: 1 }, { i: 'congag', v: 0.16, lv: 2, d: '..x..x..x..x.xx.' } ] },
  noche: { bpm: 66, bar: 16, beat: 4, ch: ['Bm9', 'Gmaj7', 'Em7', 'F#m7'], tr: [
    { i: 'colchon', v: 0.17, pad: 1, o: 3, rv: 0.6 }, { i: 'caja', v: 0.13, pan: 0.3, o: 5, st: 2, a: ['0 . 2 . 3 . . .', '. . 4 . 3 . 1 .', '0 . . 2 . . . .'], rv: 0.7 }, { i: 'guitarra', v: 0.22, pan: -0.25, o: 3, st: 2, a: ['0 2 3 4 3 2 3 .', '0 2 3 5 4 3 2 .'], rv: 0.4 }, { i: 'flauta', v: 0.1, rv: 0.8, m: ['r:16 | r:16 | r:16 | r:16', 'F#5:12 E5:4 | D5:16 | B4:8 D5:8 | C#5:16', 'r:16 | B5:8 A5:4 F#5:4 | G5:12 E5:4 | F#5:16'] },
    { i: 'bajo', v: 0.32, st: 4, b: ['R . . .'], lv: 1 }, { i: 'huehue', v: 0.34, lv: 2, d: 'x.....x...x.....' }, { i: 'tepo', v: 0.1, lv: 2, d: 'x..x..x..x..x.x.' } ] },
  jefe: { bpm: 146, bar: 16, beat: 4, ch: ['Em', 'Em', 'F', 'Em', 'Em', 'G', 'F', 'B7'], tr: [
    { i: 'huehue', v: 0.5, d: ['x...x.x...x.x...', 'x...x.x...x.xxxx'] }, { i: 'bombo', v: 0.32, d: 'x...x...x...x...' }, { i: 'tarola', v: 0.2, d: '....x.......x..o' }, { i: 'congag', v: 0.18, d: '..x..x.x..x..x.x', pan: 0.3 }, { i: 'maraca', v: 0.1, d: 'x.xxx.xxx.xxx.xx' },
    { i: 'cuerdas', v: 0.2, o: 3, st: 1, short: 1, a: ['0 0 3 0 2 0 3 0 0 0 3 0 2 1 0 1'], pan: -0.2 }, { i: 'sbajo', v: 0.32, st: 2, b: ['R R . R R . R 5', 'R . R R 5 . R R'] }, { i: 'trompeta', v: 0.21, rv: 0.35, m: ['E5:6 F5:2 G#5:8 | r:8 B5:4 A5:4 | A5:6 G#5:2 F5:8 | E5:12 r:4 | E5:6 F5:2 G#5:4 B5:4 | D6:12 B5:4 | C6:4 B5:4 A5:4 F5:4 | B5:12 r:4', 'r:16 | r:16 | r:16 | r:16 | B5:4 r:2 B5:2 D6:4 B5:4 | G5:8 D5:8 | F5:4 A5:4 C6:4 A5:4 | F#5:8 D#5:8'] }, { i: 'coro', v: 0.14, pad: 1, o: 4, rv: 0.6, lv: 2 } ] },
  llorona: { bpm: 60, bar: 12, beat: 4, ch: ['Am', 'Am', 'F', 'E', 'Am', 'Dm', 'E7', 'Am'], tr: [
    { i: 'caja', v: 0.13, rv: 0.9, m: ['A5:4 C6:4 E6:4 | D6:6 C6:2 B5:4 | C6:4 A5:4 F5:4 | E5:12 | A5:4 C6:4 E6:4 | F6:6 E6:2 D6:4 | E6:4 D6:4 B5:4 | A5:12', 'r:12 | r:12 | r:12 | r:12 | r:12 | r:12 | r:12 | r:12', 'E6:8 D6:4 | C6:12 | r:12 | B5:4 C6:4 D6:4 | C6:12 | r:12 | B5:12 | r:12'] }, { i: 'colchon', v: 0.12, pad: 1, o: 2, rv: 0.6 }, { i: 'guitarra', v: 0.13, o: 3, st: 2, a: ['0 . 2 . 1 .', '. . . . . .'], rv: 0.5, pan: -0.3 },
    { i: 'coro', v: 0.13, pad: 1, o: 4, rv: 0.8, lv: 1 }, { i: 'latido', v: 0.6, lv: 2, d: 'x.o...x.o...' }, { i: 'cuerdas', v: 0.17, lv: 3, o: 5, st: 1, short: 1, a: ['0 1 0 1 0 1 0 1 0 1 0 1'] } ] },
  cumbia: { bpm: 104, bar: 16, beat: 4, ch: ['Am', 'Am', 'Dm', 'E7', 'Am', 'G', 'F', 'E7'], tr: [
    { i: 'guiro', v: 0.17, d: 'x...o.o.x...o.o.', pan: 0.35 }, { i: 'cencerro', v: 0.07, d: 'x...x...x...x...', pan: -0.3 }, { i: 'conga', v: 0.2, d: '......xx......x.', pan: 0.2 }, { i: 'congag', v: 0.22, d: '..x.........x..x', pan: -0.1 }, { i: 'bombo', v: 0.38, d: 'x.......x.......' }, { i: 'palmas', v: 0.12, d: '....x.......x...', lv: 1 }, { i: 'sbajo', v: 0.42, st: 4, b: ['R . 5 R', 'R . 5 3'] },
    { i: 'acordeon', v: 0.15, rv: 0.2, m: ['A5:2 r:2 C6:2 A5:2 E5:4 r:4 | A5:2 r:2 C6:2 E6:2 D6:2 C6:2 A5:4 | F5:2 r:2 A5:2 D6:2 C6:2 A5:2 F5:4 | G#5:4 B5:4 E5:4 r:4 | A5:2 r:2 C6:2 A5:2 E6:4 r:4 | D6:2 r:2 B5:2 G5:2 D5:4 r:4 | C6:4 A5:4 F5:4 A5:4 | G#5:8 r:8', 'r:16 | r:16 | r:16 | r:16 | E6:2 E6:2 r:2 D6:2 C6:2 r:2 A5:4 | D6:2 D6:2 r:2 B5:2 G5:4 r:4 | C6:2 C6:2 r:2 A5:2 F5:4 r:4 | E5:2 G#5:2 B5:2 D6:2 E6:4 r:4'] }, { i: 'acordeon', v: 0.07, s: ['..x...x...x...x.'], o: 4, pan: -0.3 }, { i: 'trompeta', v: 0.15, lv: 2, rv: 0.3, m: ['r:16 | r:12 E5:2 A5:2 | D6:4 r:12 | r:8 E6:2 D6:2 B5:4 | C6:4 r:12 | B5:4 r:12 | A5:4 r:4 C6:4 r:4 | B5:8 r:8'] }, { i: 'tarola', v: 0.14, lv: 2, d: '...........xx.xx' } ] },
  lucha: { bpm: 158, bar: 16, beat: 4, ch: ['E', 'E', 'F', 'E', 'Am', 'G', 'F', 'E'], tr: [
    { i: 'bombo', v: 0.42, d: 'x.....x.x.......' }, { i: 'tarola', v: 0.26, d: ['....x..x....x...', '....x..x....x.xx'] }, { i: 'hat', v: 0.12, d: 'x.x.x.x.x.x.x.x.' }, { i: 'platillo', v: 0.13, d: ['x...............', '................', '................', '................'] }, { i: 'sbajo', v: 0.38, st: 2, b: ['R R 5 R R R 5 R'] },
    { i: 'jarana', v: 0.26, rv: 0.55, trem: 1, m: ['E4:4 F4:4 G#4:4 A4:4 | B4:12 A4:2 G#4:2 | A4:4 G#4:4 F4:8 | E4:16 | C5:4 B4:4 A4:8 | B4:4 A4:4 G4:8 | A4:4 G4:4 F4:4 A4:4 | G#4:8 E4:8', 'B4:4 C5:4 D5:4 C5:4 | B4:8 G#4:8 | C5:4 B4:4 A4:4 F4:4 | E4:16 | E5:8 C5:8 | D5:8 B4:8 | C5:4 A4:4 F4:4 A4:4 | B4:8 G#4:8'] }, { i: 'jarana', v: 0.12, s: ['..x...x...x...x.'], o: 4, pan: 0.4, rv: 0.3 }, { i: 'trompeta', v: 0.17, lv: 1, rv: 0.3, m: ['r:16 | r:8 E5:2 E5:2 G#5:4 | A5:8 r:8 | r:8 B5:2 A5:2 G#5:4 | C6:6 B5:2 A5:8 | B5:6 A5:2 G5:8 | A5:8 F5:8 | E5:12 r:4'] }, { i: 'palmas', v: 0.18, lv: 2, d: '....x..x....x...' } ] },
  tortuga: { bpm: 88, bar: 16, beat: 4, ch: ['G', 'Em7', 'Cmaj7', 'D', 'G', 'Bm7', 'Cmaj7', 'Dsus4'], tr: [
    { i: 'marimba', v: 0.22, pan: -0.25, o: 4, st: 2, a: ['0 2 3 2 4 2 3 1', '0 1 2 4 3 2 1 2'], rv: 0.25 }, { i: 'bajo', v: 0.42, st: 4, b: ['R . 5 .', 'R 5 . 3'] }, { i: 'huehue', v: 0.3, d: 'x.......x.......' }, { i: 'maraca', v: 0.08, d: '..x...x...x...x.' }, { i: 'flauta', v: 0.13, rv: 0.55, m: ['r:16 | r:16 | E5:4 G5:4 B5:8 | A5:12 r:4 | r:16 | D6:8 B5:4 A5:4 | G5:12 E5:4 | G5:8 A5:8', 'B5:8 D6:8 | B5:12 G5:4 | E5:16 | r:16 | B5:4 A5:4 G5:8 | F#5:8 D5:8 | E5:12 D5:4 | D5:16'] }, { i: 'cuerdas', v: 0.09, pad: 1, o: 4, rv: 0.4 },
    { i: 'tepo', v: 0.16, lv: 1, d: 'x..x..x.x..x..x.', pan: 0.3 }, { i: 'congag', v: 0.2, lv: 1, d: '..x...xx..x..x..', pan: -0.2 }, { i: 'palmas', v: 0.12, lv: 1, d: '....x.......x...' }, { i: 'huehue', v: 0.36, lv: 2, d: '......x.x.x...xx' }, { i: 'trompeta', v: 0.15, lv: 2, rv: 0.35, m: ['G5:8 r:4 D5:4 | E5:8 r:8 | G5:4 E5:4 C5:8 | D5:12 r:4 | G5:8 B5:8 | D6:8 r:8 | C6:4 B5:4 A5:4 G5:4 | A5:16'] } ] },
  volcan: { bpm: 126, bar: 16, beat: 4, ch: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'F', 'Gm', 'A7'], tr: [
    { i: 'bombo', v: 0.5, d: 'x...x...x...x...' }, { i: 'hata', v: 0.12, d: '..x...x...x...x.' }, { i: 'maraca', v: 0.08, d: 'xxxxxxxxxxxxxxxx' }, { i: 'palmas', v: 0.2, d: '....x.......x...', lv: 1 }, { i: 'sbajo', v: 0.36, st: 1, b: ['R . R R . R R . R . R R . 5 R .'] }, { i: 'pulso', v: 0.16, pan: 0.3, o: 4, st: 1, a: ['0 . 2 . 3 . 2 0 . 2 . 3 . 4 3 2', '0 2 3 . 4 . 3 . 2 . 3 2 . 0 2 .'], rv: 0.3 }, { i: 'tepo', v: 0.2, d: 'x..x..x...x..x..', pan: -0.3 }, { i: 'tepog', v: 0.2, d: '..x...x.x...x.x.', pan: -0.3 },
    { i: 'flauta', v: 0.17, lv: 1, rv: 0.5, m: ['D6:4 A5:4 F5:4 A5:4 | C6:2 D6:6 A5:8 | F5:4 D5:4 F5:4 Bb5:4 | G5:8 E5:8 | D6:4 A5:4 F5:4 A5:4 | C6:8 A5:8 | Bb5:4 A5:4 G5:4 Bb5:4 | A5:12 r:4', 'r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16'] }, { i: 'lead', v: 0.13, lv: 2, rv: 0.3, m: ['D5:3 F5:3 A5:2 D6:4 C6:4 | A5:3 F5:3 G5:2 A5:8 | Bb5:3 A5:3 F5:2 D5:4 F5:4 | G5:8 E5:8 | F5:3 A5:3 D6:2 F6:4 E6:4 | C6:3 A5:3 C6:2 F6:8 | G6:3 F6:3 D6:2 Bb5:8 | C#6:8 E6:8'] }, { i: 'colchon', v: 0.12, pad: 1, o: 3, rv: 0.4 } ] },
  cubo: { bpm: 70, bar: 16, beat: 4, ch: ['Fmaj7', 'Am7', 'Dm9', 'Bbmaj7', 'Fmaj7', 'C6', 'Bbmaj7', 'Csus4'], tr: [
    { i: 'caja', v: 0.15, pan: 0.2, o: 5, st: 2, a: ['0 . 2 3 . 1 . 2', '. 1 . 3 . 2 . .', '0 2 . 3 4 . 3 .'], rv: 0.6 }, { i: 'colchon', v: 0.16, pad: 1, o: 3, rv: 0.6 }, { i: 'kalimba', v: 0.17, pan: -0.3, o: 4, st: 4, a: ['0 2 1 3', '0 . 2 .'], rv: 0.5 }, { i: 'bajo', v: 0.24, st: 8, b: ['R .', 'R 5'] }, { i: 'ocarina', v: 0.08, rv: 0.8, m: ['r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16', 'A5:8 C6:8 | E6:12 C6:4 | D6:16 | r:16 | C6:8 A5:8 | G5:16 | F5:8 D5:8 | G5:16'] }, { i: 'tepo', v: 0.06, d: 'x.....x.....x...', pan: 0.4 } ] },
  milyo: { bpm: 134, bar: 16, beat: 4, ch: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'C', 'Bb', 'A7'], tr: [
    { i: 'huehue', v: 0.46, d: ['x..x..x.x..x..x.', 'x..x..x.x.x.xxxx'] }, { i: 'cuerdas', v: 0.17, o: 3, st: 1, short: 1, a: ['0 2 3 2 0 2 3 2 0 2 3 2 4 3 2 3'], pan: -0.2 }, { i: 'maraca', v: 0.08, d: 'x.xxx.xxx.xxx.xx' }, { i: 'bajo', v: 0.42, st: 2, b: ['R . R . 5 . R .'], lv: 0 }, { i: 'bombo', v: 0.4, d: 'x...x...x...x...', lv: 1 }, { i: 'tarola', v: 0.2, d: '....x.......x...', lv: 1 }, { i: 'coro', v: 0.17, pad: 1, o: 4, rv: 0.6, lv: 1 }, { i: 'trompeta', v: 0.19, lv: 2, rv: 0.4, m: ['D5:8 F5:4 A5:4 | Bb5:12 A5:4 | G5:8 Bb5:8 | A5:16 | D6:8 A5:4 F5:4 | E5:8 G5:8 | F5:4 G5:4 A5:4 Bb5:4 | C#6:8 A5:8'] }, { i: 'platillo', v: 0.12, lv: 2, d: ['x...............', '................'] }, { i: 'congag', v: 0.18, lv: 2, d: '..x.xx....x.xx.x' } ] },
};

export class Music {
  constructor(a) { this.a = a; this.song = null; this.id = null; this.level = 0; this.next = 0; this.step = 0; this.t = null; this.tracks = []; this.want = null; }
  wake() { if (this.want && !this.song) { const w = this.want; this.want = null; this.play(w); } }
  // Prepara los instrumentos necesarios y empieza a tocar.
  async play(id, o = {}) {
    if (this.id === id && this.song) return; const c = this.a.ctx; if (!c) { this.want = id; return; } this.stop(o.fade ?? 0.6); const s = SONGS[id]; if (!s) return; const tok = (this.tok = {}); this.id = id; const J = this._compile(s); await Promise.all(J.need.map(([k, n, m]) => this.a.need(k, n, m))); if (tok !== this.tok) return;
    this.song = J; this.step = 0; this.next = this.a.ctx.currentTime + 0.12; this.bus = this.a.ctx.createGain(); this.bus.gain.value = 0; this.bus.gain.setTargetAtTime(1, this.next, o.in ?? 0.35); this.bus.connect(this.a.gMi); this.nodes = J.tr.map((t) => { const g = this.a.ctx.createGain(); g.gain.value = (t.lv || 0) <= this.level ? 1 : 0; let n = g; if (t.pan && this.a.ctx.createStereoPanner) { const p = this.a.ctx.createStereoPanner(); p.pan.value = t.pan; g.connect(p); n = p; } n.connect(this.bus); if (t.rv) { const r = this.a.ctx.createGain(); r.gain.value = t.rv * 0.5 * this.a.vol.music; n.connect(r); r.connect(this.a.rev); } return g; }); clearInterval(this.t); this.t = setInterval(() => this._tick(), 60); this._tick();
  }
  stop(fade = 0.5) { this.tok = null; clearInterval(this.t); this.want = null; if (this.bus && this.a.ctx) { const b = this.bus, n = this.a.ctx.currentTime; b.gain.cancelScheduledValues(n); b.gain.setTargetAtTime(0, n, fade / 3); setTimeout(() => b.disconnect(), fade * 1500 + 200); } this.bus = null; this.song = null; this.id = null; this.level = 0; }
  setLevel(l) { l = Math.round(l); if (l === this.level) return; this.level = l; if (this.song && this.nodes) this.song.tr.forEach((t, i) => this.nodes[i].gain.setTargetAtTime((t.lv || 0) <= l ? 1 : 0, this.a.ctx.currentTime, 0.35)); }
  _compile(s) {
    const need = new Map(), bars = s.ch.length, ch = s.ch.map(chordOf), total = bars * s.bar, V = 3, root = (m) => Math.round(m / 4) * 4;
    const tr = s.tr.map((t) => { // cada pista se convierte en eventos por variación
      const vars = [], drum = !!t.d, add = (L, st, m, len, v) => { L.push([st, m, len, v]); const r = root(m); need.set('i' + t.i + r, ['i', t.i, r]); }; if (drum) need.set('d' + t.i, ['d', t.i]);
      const nv = Math.max(1, t.m ? t.m.length : V); for (let q = 0; q < nv; q++) {
        const L = []; if (t.m) { const M = mel(t.m[q]); for (const [st, m, len] of M.ev) { if (t.trem) for (let k = 0; k < len; k++) add(L, st + k, m, 1, k % 2 ? 0.72 : 1); else add(L, st, m, len, 1); } }
        else for (let b = 0; b < bars; b++) {
          const o = b * s.bar, C = ch[b], pick = (x) => (Array.isArray(x) ? x[(b + q) % x.length] : x);
          if (drum) { const p = pick(t.d); for (let i = 0; i < s.bar; i++) { const c = p[i % p.length]; if (c === 'x') L.push([o + i, 0, 1, 1]); else if (c === 'o') L.push([o + i, 0, 1, 0.55]); } }
          else if (t.a) { const p = pick(t.a).split(' '); for (let i = 0; i * t.st < s.bar; i++) { const c = p[i % p.length]; if (c !== '.') add(L, o + i * t.st, tone(C, +c, t.o), t.short ? 0.9 : t.st * 3, 0.82 + 0.18 * (i % 4 === 0 ? 1 : 0)); } }
          else if (t.b) { const p = pick(t.b).split(' '); for (let i = 0; i * t.st < s.bar; i++) { const c = p[i % p.length]; if (c === '.') continue; const m = 36 + ((C.r + 12) % 12) + (c === '5' ? 7 : c === '3' ? C.q[1] : 0); add(L, o + i * t.st, C.r > 7 && c === 'R' ? m - 12 + 12 * (m - 12 < 33 ? 1 : 0) : m > 47 ? m - 12 : m, t.st * 1.6, 1); } }
          else if (t.s) { const p = pick(t.s); for (let i = 0; i < s.bar; i++) if (p[i % p.length] === 'x') for (let k = 0; k < 3; k++) add(L, o + i + k * 0.09, tone(C, k + 1, t.o), 1.5, 0.8 - k * 0.12); }
          else if (t.pad) for (let k = 0; k < Math.min(4, C.q.length); k++) add(L, o, tone(C, k, t.o), s.bar * 1.02, 0.8);
        }
        const by = Array.from({ length: total }, () => []); for (const e of L) by[Math.floor(e[0]) % total].push(e); vars.push(by);
      }
      return { ...t, vars, drum };
    });
    return { s, tr, total, need: [...need.values()], spb: 60 / s.bpm / s.beat };
  }
  _tick() {
    const c = this.a.ctx, J = this.song; if (!J || c.state !== 'running') return; if (c.currentTime - this.next > 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.24) { const st = this.step % J.total, cyc = Math.floor(this.step / J.total); J.tr.forEach((t, i) => { const V = t.vars[(cyc + (t.m ? 0 : i)) % t.vars.length]; for (const [s, m, len, v] of V[st]) this._note(t, this.nodes[i], this.next + (s - Math.floor(s)) * J.spb, m, len * J.spb, v); }); this.next += J.spb; this.step++; }
  }
  _note(t, out, when, m, len, v) {
    const c = this.a.ctx, r = Math.round(m / 4) * 4, b = t.drum ? this.a.buf('d', t.i) : this.a.buf('i', t.i, r); if (!b || out.gain.value < 0.002) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; if (!t.drum) s.playbackRate.value = 2 ** ((m - r) / 12); const V = t.v * v * (0.93 + Math.random() * 0.14), sus = !/marimba|kalimba|caja|arpa|guitarra|jarana|bajo|pulso/.test(t.i) && !t.drum; g.gain.setValueAtTime(V, when); if (sus) { g.gain.setValueAtTime(V, when + Math.max(0.02, len - 0.06)); g.gain.setTargetAtTime(0, when + Math.max(0.02, len - 0.05), 0.05); } s.connect(g); g.connect(out); s.start(when); if (sus) s.stop(when + len + 0.4);
  }
  get beat() { const J = this.song; if (!J || !this.a.ctx) return 0; return (this.step - (this.next - this.a.ctx.currentTime) / J.spb) / J.s.beat; }
}

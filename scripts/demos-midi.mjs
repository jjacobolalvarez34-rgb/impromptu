// Genera los MIDIs de prueba de guitarra, bajo, ukelele y batería (fase 9) en fixtures/demos.
// Son piezas propias, o arreglos propios de canciones de dominio público: se pueden publicar. Uso: node scripts/demos-midi.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const PPQ = 480;
const vlq = (n) => {
  const b = [n & 0x7f];
  while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80);
  return b;
};

/** `notas`: [altura, inicio (negras), duración (negras), fuerza, texto de tablatura]. */
function midi({ nombre, canal, programa, bpm, notas, compas = [4, 4] }) {
  const us = Math.round(60_000_000 / bpm);
  const ev = [0x00, 0xff, 0x03, nombre.length, ...Buffer.from(nombre, 'latin1')];
  ev.push(0x00, 0xff, 0x51, 0x03, (us >> 16) & 0xff, (us >> 8) & 0xff, us & 0xff);
  ev.push(0x00, 0xff, 0x58, 0x04, compas[0], Math.log2(compas[1]), compas[1] === 8 ? 36 : 24, 8);
  ev.push(0x00, 0xc0 | canal, programa);
  const todos = [];
  for (const [p, t, d, v, tab] of notas) {
    const a = Math.round(t * PPQ);
    todos.push([a, 1, p, v, tab]);
    todos.push([a + Math.max(1, Math.round(d * PPQ)), 0, p, 0]);
  }
  todos.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let ultimo = 0;
  for (const [t, on, p, v, tab] of todos) {
    ev.push(...vlq(t - ultimo));
    // La cuerda, el traste y la técnica van en un texto justo antes de la nota (tablatura.ts).
    if (tab) ev.push(0xff, 0x01, tab.length, ...Buffer.from(tab, 'latin1'), 0x00);
    ev.push((on ? 0x90 : 0x80) | canal, p, v);
    ultimo = t;
  }
  ev.push(0x00, 0xff, 0x2f, 0x00);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(ev.length);
  const cab = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, PPQ >> 8, PPQ & 0xff]);
  return Buffer.concat([cab, Buffer.from('MTrk'), len, Buffer.from(ev)]);
}

// Guitarra: arpegios de La menor, Fa, Do y Sol (dos compases cada uno) y al final un rasgueo.
const acordes = {
  Am: [45, 52, 57, 60, 64],
  F: [41, 48, 53, 57, 60, 65],
  C: [48, 52, 55, 60, 64],
  G: [43, 47, 50, 55, 59, 67],
};
const guitarra = [];
let t = 0;
for (const nombre of ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G']) {
  const a = acordes[nombre];
  const patron = [0, 2, 3, 4, 3, 2, 1, 2];
  for (let i = 0; i < 8; i++)
    guitarra.push([a[patron[i] % a.length], t + i * 0.5, 0.9, 70 + (i === 0 ? 25 : 0)]);
  t += 4;
}
for (const nombre of ['Am', 'F', 'C', 'G']) {
  for (const golpe of [0, 1, 1.5, 2.5, 3]) {
    // Rasgueo: las cuerdas una tras otra, muy seguidas; en el contratiempo, hacia arriba
    // (de la aguda a la grave).
    const arriba = golpe % 1 !== 0;
    const n = acordes[nombre].length;
    acordes[nombre].forEach((p, i) =>
      guitarra.push([p, t + golpe + (arriba ? n - 1 - i : i) * 0.03, 0.45, golpe === 0 ? 105 : 80]),
    );
  }
  t += 4;
}
guitarra.push(...acordes.Am.map((p, i) => [p, t + i * 0.04, 3.5, 100]));

// Guitarra: melodía sencilla en la posición 5.
const melodia = [69, 72, 74, 76, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 69];
const guitarraMelodia = melodia.map((p, i) => [p, i * 0.5, 0.45, 85]);

// Bajo: tónica y quinta en corcheas (La, Fa, Do, Sol).
const bajo = [];
t = 0;
for (const raiz of [33, 29, 36, 31, 33, 29, 36, 31]) {
  for (let i = 0; i < 8; i++)
    bajo.push([i % 4 === 3 ? raiz + 7 : raiz, t + i * 0.5, 0.45, i % 2 ? 80 : 100]);
  t += 4;
}

// Batería rock: bombo en 1 y 3, caja en 2 y 4, hi-hat en corcheas; crash al empezar y un fill
// de toms al final de cada 4 compases.
const rock = [];
for (let c = 0; c < 8; c++) {
  const b = c * 4;
  if (c % 4 === 0) rock.push([49, b, 0.25, 110]);
  const fill = c % 4 === 3;
  for (let i = 0; i < 8; i++) {
    const x = b + i * 0.5;
    if (fill && i >= 4) continue;
    rock.push([42, x, 0.25, i % 2 ? 70 : 95]);
  }
  rock.push([36, b, 0.25, 110], [36, b + 2, 0.25, 105], [36, b + 2.5, 0.25, 90]);
  rock.push([38, b + 1, 0.25, 110]);
  if (!fill) rock.push([38, b + 3, 0.25, 110]);
  else
    for (const [p, k] of [
      [50, 0],
      [50, 1],
      [47, 2],
      [47, 3],
      [43, 4],
      [43, 5],
      [38, 6],
      [38, 7],
    ])
      rock.push([p, b + 2 + k * 0.25, 0.2, 100]);
}
rock.push([49, 32, 0.25, 120], [36, 32, 0.25, 120]);

// Batería funk: hi-hat en semicorcheas con acentos, caja con notas fantasma y un hi-hat abierto.
const funk = [];
for (let c = 0; c < 8; c++) {
  const b = c * 4;
  for (let i = 0; i < 16; i++) {
    const x = b + i * 0.25;
    funk.push([i === 14 ? 46 : 42, x, 0.2, i % 4 === 0 ? 100 : i % 2 ? 55 : 75]);
  }
  for (const k of [0, 0.75, 2.5]) funk.push([36, b + k, 0.2, 110]);
  funk.push([38, b + 1, 0.2, 115], [38, b + 3, 0.2, 115]);
  for (const k of [1.75, 2.25, 3.75]) funk.push([38, b + k, 0.2, 35]);
}

// Guitarra: rasgueo clásico (pedido de Jacobo, para ver las flechas): abajo, abajo-arriba,
// arriba-abajo-arriba, sobre Sol, Do, Re y Mim; abajo de la 6.ª a la 1.ª cuerda, arriba al revés.
const rasgueoAcordes = [
  [43, 47, 50, 55, 59, 67], // Sol
  [48, 52, 55, 60, 64], // Do
  [50, 57, 62, 66], // Re
  [40, 47, 52, 55, 59, 64], // Mim
];
const rasgueo = [];
let tr = 0;
for (let vuelta = 0; vuelta < 2; vuelta++) {
  for (const acorde of rasgueoAcordes) {
    for (const [pulso, abajo] of [
      [0, true],
      [1, true],
      [1.5, false],
      [2.5, false],
      [3, true],
      [3.5, false],
    ]) {
      const cuerdas = abajo ? acorde : [...acorde].reverse().slice(0, 4);
      cuerdas.forEach((p, i) =>
        rasgueo.push([p, tr + pulso * 0.5 + i * 0.015, 0.4, abajo ? 100 : 75]),
      );
    }
    tr += 2;
  }
}

// "La casa del sol naciente" (tradicional, dominio público), arreglo propio en 6/8 para guitarra,
// bajo y batería. Arpegios, rasgueos, un solo con ligados y deslizamientos, y otra vez rasgueos:
// una canción entera para ver y oír los tres instrumentos. El tiempo va en corcheas (CO).
const CO = 0.5;
const COMPAS = 6 * CO;
const casaAcordes = {
  Am: [45, 52, 57, 60, 64],
  C: [48, 52, 55, 60, 64],
  D: [50, 57, 62, 66],
  F: [41, 48, 53, 57, 60, 65],
  E: [40, 47, 52, 56, 59, 64],
};
const casaVuelta = 'Am C D F Am C E E Am C D F Am E Am E'.split(' ');
const casaGuitarra = [];
const casaRasgueo = (b, nombre) => {
  const acorde = casaAcordes[nombre];
  // Abajo, abajo, arriba, abajo, arriba: el primero más fuerte y todas las cuerdas.
  for (const [c, abajo, v] of [
    [0, true, 108],
    [2, true, 84],
    [3, false, 74],
    [4, true, 92],
    [5, false, 72],
  ]) {
    const cuerdas = abajo ? acorde : [...acorde].reverse().slice(0, 4);
    const largo = (c === 0 ? 1.85 : 0.9) * CO;
    cuerdas.forEach((p, i) => casaGuitarra.push([p, b + c * CO + i * 0.028, largo - i * 0.028, v]));
  }
};
const casaArpegio = (b, nombre) => {
  const a = casaAcordes[nombre];
  const n = a.length;
  [0, n - 3, n - 2, n - 1, n - 2, n - 3].forEach((k, i) =>
    // Las cuerdas quedan sonando hasta el siguiente compás, menos la que se repite.
    casaGuitarra.push([a[k], b + i * CO, (i === 0 ? 5.8 : i < 3 ? 1.9 : 1.6) * CO, i ? 72 : 96]),
  );
};
// Solo: [altura, corchea, duración, fuerza] por compás. Una nota pegada a la anterior y más suave
// es un ligado; un salto pegado de tres o más trastes, un deslizamiento.
const casaSolo = [
  [
    [69, 0, 2, 100],
    [71, 2, 1, 70],
    [72, 3, 3, 96],
  ],
  [
    [76, 0, 2, 100],
    [74, 2, 1, 74],
    [72, 3, 1, 92],
    [74, 4, 2, 72],
  ],
  [
    [69, 0, 3, 98],
    [66, 3, 1, 88],
    [69, 4, 2, 90],
  ],
  [
    [81, 0, 2, 108],
    [79, 2, 1, 76],
    [77, 3, 1, 94],
    [76, 4, 2, 72],
  ],
  [
    [76, 0, 1, 100],
    [77, 1, 1, 72],
    [76, 2, 1, 70],
    [72, 3, 3, 94],
  ],
  [
    [67, 0, 2, 96],
    [72, 2, 1, 94],
    [76, 3, 3, 98],
  ],
  [
    [71, 0, 3, 100],
    [68, 3, 1, 88],
    [71, 4, 2, 92],
  ],
  [
    [64, 0, 1, 90],
    [68, 1, 1, 92],
    [71, 2, 1, 94],
    [76, 3, 3, 104],
  ],
  [
    [81, 0, 2, 110],
    [79, 2, 1, 78],
    [81, 3, 3, 98],
  ],
  [
    [79, 0, 1, 104],
    [76, 1, 2, 88],
    [74, 3, 1, 96],
    [72, 4, 2, 72],
  ],
  [
    [74, 0, 1, 100],
    [76, 1, 1, 72],
    [78, 2, 1, 70],
    [81, 3, 3, 104],
  ],
  [
    [84, 0, 3, 112],
    [81, 3, 1, 94],
    [77, 4, 2, 90],
  ],
  [
    [76, 0, 1, 104],
    [74, 1, 1, 74],
    [72, 2, 1, 92],
    [71, 3, 1, 72],
    [69, 4, 2, 90],
  ],
  [
    [68, 0, 2, 98],
    [71, 2, 1, 92],
    [74, 3, 3, 98],
  ],
  [
    [72, 0, 1, 100],
    [71, 1, 1, 72],
    [69, 2, 4, 96],
  ],
  [
    [64, 0, 1, 94],
    [68, 1, 1, 96],
    [71, 2, 1, 98],
    [76, 3, 1, 104],
    [80, 4, 2, 110],
  ],
];
const casaPlan = [
  ...casaVuelta.map((a) => ['arpegio', a]),
  ...casaVuelta.map((a) => ['rasgueo', a]),
  ...casaVuelta.map((a, i) => ['solo', a, i]),
  ...casaVuelta.slice(8).map((a) => ['rasgueo', a]),
];
const casaBajo = [];
const casaBateria = [];
const casaRaiz = { Am: 33, C: 36, D: 38, F: 29, E: 28 };
casaPlan.forEach(([parte, acorde, i], c) => {
  const b = c * COMPAS;
  if (parte === 'arpegio') casaArpegio(b, acorde);
  else if (parte === 'rasgueo') casaRasgueo(b, acorde);
  else for (const [p, x, d, v] of casaSolo[i]) casaGuitarra.push([p, b + x * CO, d * CO, v]);

  const sigue = casaPlan[c + 1]?.[1] ?? 'Am';
  const r = casaRaiz[acorde];
  if (parte === 'arpegio') {
    if (c >= 8) casaBajo.push([r, b, 5.5 * CO, 88]);
  } else {
    // Tónica, quinta, octava y una nota de paso hacia el acorde que sigue.
    const paso = casaRaiz[sigue] > r ? casaRaiz[sigue] - 1 : casaRaiz[sigue] + 1;
    casaBajo.push([r, b, 1.9 * CO, 108], [r + 7, b + 2 * CO, 0.9 * CO, 84]);
    casaBajo.push(
      [r + 12, b + 3 * CO, 1.9 * CO, 98],
      [Math.max(28, paso), b + 5 * CO, 0.9 * CO, 80],
    );
  }

  if (c < 8) return;
  const entrada = parte === 'arpegio';
  const relleno = c % 8 === 7;
  if (!entrada && c % 8 === 0) casaBateria.push([49, b, 0.25, 116]);
  for (let k = 0; k < 6; k++) {
    if (relleno && k >= 3) break;
    // En el solo se pasa al ride; el hi-hat se abre justo antes de cerrar cada cuatro compases.
    const plato = parte === 'solo' ? 51 : c % 4 === 3 && k === 5 ? 46 : 42;
    casaBateria.push([plato, b + k * CO, 0.2, k % 3 === 0 ? 96 : 66]);
  }
  casaBateria.push([36, b, 0.2, 112]);
  if (entrada) return;
  casaBateria.push([36, b + 2.5 * CO, 0.2, 78]);
  if (!relleno) casaBateria.push([38, b + 3 * CO, 0.2, 112], [36, b + 5 * CO, 0.2, 88]);
  else
    [38, 38, 50, 47, 43, 43].forEach((p, k) =>
      casaBateria.push([p, b + 3 * CO + k * 0.25, 0.2, 96 + k * 4]),
    );
});
{
  const fin = casaPlan.length * COMPAS;
  casaAcordes.Am.forEach((p, i) => casaGuitarra.push([p, fin + i * 0.05, 4 - i * 0.05, 104]));
  casaBajo.push([33, fin, 4, 108]);
  casaBateria.push([49, fin, 0.25, 120], [36, fin, 0.25, 118]);
}
const casa = (archivo, instrumento, canal, programa, notas) => ({
  archivo: `${archivo}-la-casa-del-sol-naciente`,
  nombre: `${instrumento}: La casa del sol naciente`,
  canal,
  programa,
  bpm: 112,
  compas: [6, 8],
  notas,
});

// Guitarra: estudio propio con tapping (dos manos), en Mi menor. Cada compás es una armonía: la
// derecha toca el traste alto y la izquierda suelta y martilla los dos de abajo.
const AIRE = [64, 59, 55, 50, 45, 40];
const tapping = [];
const toca = (cuerda, traste, t, d, v, tecnica = '', extra = '') =>
  tapping.push([
    AIRE[cuerda - 1] + traste,
    t,
    d,
    v,
    ['tab', AIRE[cuerda - 1] + traste, cuerda, traste, tecnica, extra]
      .filter((x) => x !== '')
      .join(' '),
  ]);
{
  /** Por cuerda (1, 2 y 3): bajo, medio y tapping. */
  const armonias = {
    Em: [
      [7, 10, 14],
      [8, 10, 12],
      [7, 9, 12],
    ],
    C: [
      [7, 8, 12],
      [5, 8, 12],
      [5, 9, 12],
    ],
    G: [
      [7, 10, 15],
      [8, 10, 15],
      [7, 9, 12],
    ],
    D: [
      [5, 8, 14],
      [7, 10, 15],
      [7, 11, 14],
    ],
  };
  let c = 0;
  const grupo = (forma, cuerda, t) => {
    const [bajo, medio, alto] = forma[cuerda - 1];
    toca(cuerda, alto, t, 0.25, 104, 'tap');
    toca(cuerda, bajo, t + 0.25, 0.25, 84, 'pull');
    toca(cuerda, medio, t + 0.5, 0.25, 88, 'hammer');
    toca(cuerda, bajo, t + 0.75, 0.25, 80, 'pull');
  };
  // Tema: dos vueltas; la segunda cambia el orden de las cuerdas.
  for (const orden of [
    [1, 2, 3, 2],
    [3, 2, 1, 2],
  ])
    for (const nombre of ['Em', 'C', 'G', 'D']) {
      orden.forEach((cuerda, i) => grupo(armonias[nombre], cuerda, c + i));
      c += 4;
    }
  // Puente cantado: bends, slides y ligados con púa.
  toca(3, 9, c, 1.5, 104, 'bend', '2');
  toca(2, 8, c + 1.5, 0.5, 92);
  toca(2, 10, c + 2, 0.5, 84, 'hammer');
  toca(2, 8, c + 2.5, 0.5, 80, 'pull');
  toca(3, 9, c + 3, 1, 96);
  toca(2, 5, c + 4, 0.75, 98);
  toca(2, 12, c + 4.75, 1.25, 92, 'slide-arriba');
  toca(1, 12, c + 6, 1, 100);
  toca(1, 10, c + 7, 0.5, 86, 'pull');
  toca(1, 7, c + 7.5, 0.5, 84);
  toca(5, 10, c + 8, 0.5, 100);
  toca(4, 9, c + 8.5, 0.5, 92);
  toca(3, 7, c + 9, 0.5, 92);
  toca(2, 8, c + 9.5, 0.5, 94);
  toca(1, 7, c + 10, 0.75, 98);
  toca(1, 15, c + 10.75, 1.25, 94, 'slide-arriba');
  toca(1, 14, c + 12, 2, 106, 'bend', '1');
  toca(6, 5, c + 14, 0.5, 100);
  toca(6, 7, c + 14.5, 0.5, 90, 'hammer');
  toca(5, 5, c + 15, 1, 98);
  c += 16;
  // Dos notas de tapping sobre un acorde que la izquierda deja puesto.
  for (const [bajo, a, b] of [
    [
      [4, 9],
      [12, 14],
      [12, 15],
    ],
    [
      [4, 10],
      [12, 12],
      [12, 15],
    ],
  ]) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = i % 2 ? b : a;
      toca(bajo[0], bajo[1], c + i, 0.5, 90, i ? '' : '');
      toca(1, y, c + i + 0.5, 0.45, 98, 'tap');
      toca(3, x, c + i + 0.5, 0.45, 98, 'tap');
    }
    c += 4;
  }
  // Cierre: el tema una vez más y el acorde final con una nota de la derecha.
  for (const nombre of ['Em', 'D']) {
    [1, 2, 3, 2].forEach((cuerda, i) => grupo(armonias[nombre], cuerda, c + i));
    c += 4;
  }
  [
    [6, 0],
    [5, 7],
    [4, 9],
    [3, 9],
    [2, 8],
  ].forEach(([s, f], i) => toca(s, f, c + i * 0.06, 4, 100));
  toca(1, 14, c + 1, 3, 102, 'tap');
}

// Tres estudios propios para baterías grandes. Cada renglón es una pieza y cada letra, un paso:
// x fuerte, o normal, · fantasma (.), - nada.
const KIT = {
  b: 36,
  B: 35,
  c: 38,
  a: 37,
  h: 42,
  H: 46,
  p: 44,
  r: 51,
  R: 53,
  q: 59,
  k: 49,
  K: 57,
  s: 55,
  w: 52,
  1: 50,
  2: 48,
  3: 47,
  4: 45,
  5: 43,
  6: 41,
  n: 56,
};
const FUERZA = { x: 112, o: 88, '.': 42 };
/** Un compás: `{ pieza: 'x---o---' }`; `paso` en negras. */
function compasBateria(notas, inicio, paso, renglones, sube = 0) {
  for (const [pieza, dibujo] of Object.entries(renglones))
    [...dibujo.replaceAll(' ', '')].forEach((g, i) => {
      if (FUERZA[g])
        notas.push([
          KIT[pieza],
          inicio + i * paso,
          0.12,
          Math.min(127, FUERZA[g] + sube + ((i * 7) % 5)),
        ]);
    });
}

// Jazz: swing en tresillos (12 pasos por compás), hi-hat con el pie en 2 y 4, y comentarios.
const T3 = 1 / 3;
const swing = { r: 'o--o-oo--o-o', p: '---o-----o--', b: '.-----.-----' };
const comentarios = [
  { c: '-----.------' },
  { c: '--.-----o---' },
  { c: '-----o-----.', b: '.-----.--o--' },
  { c: '--.--.---o--' },
  { a: '---------o--' },
  { c: '-----.--.--o', b: '.----o.-----' },
  { c: 'o-----------', b: '--o---.-----', 1: '--------o---' },
];
const rellenosJazz = [
  { c: 'o.oo.oo.o---', 1: '---------oo-', 5: '-----------o', p: '---o-----o--' },
  { 1: 'o-oo--------', 5: '----o-oo----', c: '--------o.oo', p: '---o-----o--', b: 'o-----o-----' },
  { c: 'ooo---ooo---', 5: '---ooo---ooo', k: 'x-----------', b: 'x-----------', p: '---o-----o--' },
];
const jazz = [];
for (let c = 0; c < 32; c++) {
  const t0 = c * 4;
  if (c % 8 === 7) compasBateria(jazz, t0, T3, rellenosJazz[Math.floor(c / 8) % 3]);
  else {
    // La segunda mitad de cada vuelta va en el otro ride.
    const base = c % 16 >= 8 ? { ...swing, r: undefined, q: swing.r } : swing;
    const limpio = Object.fromEntries(Object.entries(base).filter(([, v]) => v));
    compasBateria(jazz, t0, T3, { ...limpio, ...comentarios[(c * 3) % 7] }, c % 4 === 3 ? 4 : 0);
    if (c % 8 === 0 && c > 0) compasBateria(jazz, t0, T3, { k: 'o-----------' });
  }
}
compasBateria(jazz, 128, T3, { q: 'x', k: 'x', b: 'x' });

// Metal: doble bombo en semicorcheas, china, blast y rellenos por todos los toms.
const metal = [];
const partesMetal = [
  { b: 'xoxoxoxoxoxoxoxo', c: '----x-------x---', h: 'x-o-x-o-x-o-x-o-' },
  { b: 'x--xoo-xx--xoo-x', c: '----x-------x---', w: 'x---x---x---x---' },
  { b: 'x-x-x-x-x-x-x-x-', c: '-x-x-x-x-x-x-x-x', r: 'x-x-x-x-x-x-x-x-' },
  { b: 'xoxoxoxoxoxoxoxo', c: '--------x-------', R: 'x---x---x---x---' },
];
const rellenosMetal = [
  {
    1: 'xxxx------------',
    2: '----xxxx--------',
    3: '--------xxxx----',
    5: '------------xx--',
    6: '--------------xx',
  },
  {
    c: 'xx----xx----xx--',
    1: '--xx------------',
    5: '----xx----xx----',
    6: '--------xx----xx',
    b: 'x-x-x-x-x-x-x-x-',
  },
];
for (let c = 0; c < 32; c++) {
  const t0 = c * 4;
  const parte = Math.floor(c / 4) % 4;
  if (c % 4 === 3) {
    compasBateria(metal, t0, 0.25, rellenosMetal[Math.floor(c / 4) % 2]);
    if (c % 8 === 7) compasBateria(metal, t0, 0.25, { s: '------------x---' });
  } else {
    const base = { ...partesMetal[parte] };
    // El primer golpe de cada parte, con los dos crash.
    if (c % 4 === 0) {
      compasBateria(metal, t0, 0.25, { [c % 8 === 0 ? 'k' : 'K']: 'x---------------' });
      for (const mano of ['h', 'w', 'r', 'R'])
        if (base[mano]) base[mano] = `-${base[mano].slice(1)}`;
    }
    compasBateria(metal, t0, 0.25, base);
  }
}
compasBateria(metal, 128, 0.25, { k: 'x', K: 'x', b: 'x' });

// Fusión en 7/8 (14 semicorcheas: 4+4+6): cencerro, campana del ride, splash, china y seis toms.
const fusion = [];
const partesFusion = [
  { h: 'x.o.x.o.x.o.o.', c: '----x--.--x--.', b: 'x--o---x----o-' },
  { h: 'x.o.x.o.x.---.', H: '------------o-', c: '-.--x--.-.x---', b: 'x--o--x----o--' },
  { R: 'x---x---x--x--', q: '--o---o-------', c: '-.-.x.-.-.x.-.', b: 'x-o----o----o-' },
  { n: 'x-o-x-o-x-o-o-', c: '----x-.---x--.', b: 'x--o---x-----o', p: '--o---o---o---' },
];
const rellenosFusion = [
  {
    1: 'xo----------x-',
    2: '--xo----------',
    3: '----xo--------',
    4: '------xo------',
    5: '--------xo----',
    6: '----------xo--',
    b: '-------------o',
  },
  {
    c: 'x.-x.-x.-x.---',
    1: '--o-----------',
    3: '-----o--------',
    5: '--------o--o--',
    s: '------------x-',
    b: '------------x-',
  },
  { w: 'x-------x-----', c: '-xo--xo--xo-xx', 6: '---o---o---o--', b: '----x---x---x-' },
];
for (let c = 0; c < 28; c++) {
  const t0 = c * 3.5;
  if (c % 4 === 3) compasBateria(fusion, t0, 0.25, rellenosFusion[Math.floor(c / 4) % 3]);
  else {
    const base = { ...partesFusion[Math.floor(c / 4) % 4] };
    if (c % 4 === 0) {
      compasBateria(fusion, t0, 0.25, { [c % 8 === 0 ? 'k' : 'K']: 'x-------------' });
      for (const mano of ['h', 'R', 'n']) if (base[mano]) base[mano] = `-${base[mano].slice(1)}`;
    }
    if (c % 4 === 2) compasBateria(fusion, t0, 0.25, { s: '--------o-----' });
    compasBateria(fusion, t0, 0.25, base);
  }
}
compasBateria(fusion, 98, 0.25, { w: 'x', K: 'x', b: 'x' });

// "En la gruta del rey de la montaña" (Edvard Grieg, 1875, dominio público), arreglo propio en
// versión rock para guitarra, bajo y batería con doble bombo. El tema es de cuatro compases y va
// creciendo: Si menor, Fa# menor, y otra vez Si menor más arriba y con todo.
const grutaTema = [
  [
    [0, 0, 0.5],
    [2, 0.5, 0.5],
    [3, 1, 0.5],
    [5, 1.5, 0.5],
    [7, 2, 0.5],
    [3, 2.5, 0.5],
    [7, 3, 1],
  ],
  [
    [6, 0, 0.5],
    [2, 0.5, 0.5],
    [6, 1, 1],
    [5, 2, 0.5],
    [1, 2.5, 0.5],
    [5, 3, 1],
  ],
  [
    [0, 0, 0.5],
    [2, 0.5, 0.5],
    [3, 1, 0.5],
    [5, 1.5, 0.5],
    [7, 2, 0.5],
    [3, 2.5, 0.5],
    [7, 3, 0.5],
    [12, 3.5, 0.5],
  ],
  [
    [10, 0, 0.5],
    [7, 0.5, 0.5],
    [3, 1, 0.5],
    [7, 1.5, 0.5],
    [10, 2, 2],
  ],
];
/** Raíz del bajo en cada negra, contada desde la tónica. */
const grutaBajos = [
  [0, -5, 0, -5],
  [2, -5, 1, -5],
  [0, -5, 0, -5],
  [3, -2, 3, 3],
];
const grutaGuitarra = [];
const grutaBajo = [];
const grutaBateria = [];
[
  [47, 72, 'suave'],
  [47, 80, 'suave'],
  [54, 88, 'medio'],
  [54, 94, 'medio'],
  [59, 104, 'todo'],
  [59, 112, 'todo'],
].forEach(([tonica, fuerza, nivel], parte) => {
  const b = parte * 16;
  const raiz = tonica === 54 ? 30 : 35;
  grutaTema.forEach((compas, c) => {
    const t0 = b + c * 4;
    for (const [i, x, d] of compas)
      grutaGuitarra.push([tonica + i, t0 + x, d * 0.9, fuerza + (x % 2 === 0 ? 8 : 0)]);
    grutaBajos[c].forEach((i, x) => {
      const p = raiz + i < 28 ? raiz + i + 12 : raiz + i;
      if (nivel === 'todo')
        for (const m of [0, 0.5]) grutaBajo.push([p, t0 + x + m, 0.44, m ? 88 : 110]);
      else grutaBajo.push([p, t0 + x, nivel === 'suave' ? 0.5 : 0.85, fuerza]);
    });
    if (nivel === 'suave')
      compasBateria(grutaBateria, t0, 0.25, {
        h: parte === 0 ? 'x---x---x---x---' : 'x-o-x-o-x-o-x-o-',
        b: 'x-------x-------',
      });
    else if (nivel === 'medio')
      compasBateria(grutaBateria, t0, 0.25, {
        h: 'x-o-x-o-x-o-x-o-',
        c: c === 3 ? '----x-------x-xx' : '----x-------x---',
        b: 'x-----x-x-----x-',
      });
    else if (c === 3)
      compasBateria(grutaBateria, t0, 0.25, {
        ...(parte === 5
          ? { c: 'xxxx', 1: '----xxxx', 5: '--------xxxx', 6: '------------xxxx' }
          : { c: '----x-------xxxx', r: 'x-x-x-x-x-x-----' }),
        b: 'xoxoxoxoxoxoxoxo',
      });
    else
      compasBateria(grutaBateria, t0, 0.25, {
        ...(c === 0 ? { k: 'x' } : {}),
        r: c === 0 ? '--x-x-x-x-x-x-x-' : 'x-x-x-x-x-x-x-x-',
        c: '----x-------x---',
        b: 'xoxoxoxoxoxoxoxo',
      });
  });
});
// Final: acordes de quinta con los golpes de la orquesta.
for (const [x, d] of [
  [0, 0.4],
  [1.5, 0.4],
  [3, 0.4],
  [4, 3.5],
]) {
  const t0 = 96 + x;
  [47, 54, 59].forEach((p, i) => grutaGuitarra.push([p, t0 + i * 0.012, d, 118]));
  grutaBajo.push([35, t0, d, 118]);
  grutaBateria.push([49, t0, 0.2, 122], [36, t0, 0.2, 122]);
}

// Guitarra a dedos: "Greensleeves" (tradicional inglesa, siglo XVI), arreglo propio en La menor: la
// melodía arriba, el bajo con el pulgar y una nota en medio. En corcheas de 6/8.
const greensleeves = [];
{
  const A = [
    [
      [60, 2],
      [62, 1],
      [64, 1.5],
      [66, 0.5],
      [64, 1],
    ],
    [
      [62, 2],
      [59, 1],
      [55, 1.5],
      [57, 0.5],
      [59, 1],
    ],
    [
      [60, 2],
      [57, 1],
      [57, 1.5],
      [56, 0.5],
      [57, 1],
    ],
    [
      [59, 2],
      [56, 1],
      [52, 2],
      [57, 1],
    ],
  ];
  const cierre = [
    [
      [60, 1.5],
      [59, 0.5],
      [57, 1],
      [56, 1.5],
      [54, 0.5],
      [56, 1],
    ],
    [[57, 6]],
  ];
  const coro = [
    [
      [67, 3],
      [67, 1.5],
      [66, 0.5],
      [64, 1],
    ],
    A[1],
    A[2],
    [
      [59, 2],
      [56, 1],
      [52, 3],
    ],
  ];
  const compases = [...A, A[0], A[1], ...cierre, ...coro, coro[0], A[1], ...cierre];
  const bajos = 'Am G Am E Am G AmE Am C G Am E C G AmE Am'.split(' ');
  const pulgar = { Am: [45, 52], G: [43, 50], E: [40, 47], C: [48, 55] };
  const CORCHEA = 0.5;
  greensleeves.push([57, 0, 0.45, 80]);
  compases.forEach((compas, k) => {
    const t0 = CORCHEA + k * 3;
    let x = 0;
    for (const [p, d] of compas) {
      greensleeves.push([p, t0 + x * CORCHEA, d * CORCHEA * 0.95, x === 0 ? 102 : 90]);
      x += d;
    }
    const [uno, dos = uno] = bajos[k].match(/Am|[A-G]/g);
    for (const [i, nombre] of [uno, dos].entries()) {
      const [grave, medio] = pulgar[nombre];
      const en = t0 + i * 3 * CORCHEA;
      if (i === 0 || nombre !== uno)
        greensleeves.push([grave, en, (nombre !== uno || dos !== uno ? 2.8 : 5.6) * CORCHEA, 76]);
      if (!compas.some(([p]) => p === medio))
        greensleeves.push([medio, en + 2 * CORCHEA, 0.9 * CORCHEA, 60]);
    }
  });
}

// Bajo caminante: blues de doce compases en Fa, una nota por negra que siempre llega por semitono.
const caminante = [];
{
  const grados = {
    F: [29, 33, 36, 38],
    Bb: [34, 38, 41, 43],
    C: [36, 40, 43, 45],
    G: [31, 34, 38, 41],
    D: [38, 42, 45, 48],
  };
  const doce = 'F Bb F F Bb Bb F D G C F C'.split(' ');
  const vueltas = [...doce, ...doce, ...doce];
  vueltas.forEach((acorde, c) => {
    const notas = [...grados[acorde]];
    const sigue = grados[vueltas[c + 1] ?? 'F'][0];
    // Baja en vez de subir cada segundo compás del mismo acorde.
    if (vueltas[c - 1] === acorde) notas.splice(0, 4, notas[0] + 12, notas[2], notas[1], 0);
    notas[3] = c % 2 ? sigue + 1 : sigue - 1 < 28 ? sigue + 1 : sigue - 1;
    notas.forEach((p, i) => {
      caminante.push([p, c * 4 + i, 0.9, i % 2 ? 104 : 92]);
      // El saltito de tresillo antes del siguiente compás.
      if (i === 3 && c % 4 === 3) caminante.push([p, c * 4 + 3 + 2 / 3, 0.28, 70]);
    });
  });
  caminante.push([29, vueltas.length * 4, 3.5, 110]);
}

// Ukelele: "Oh! Susanna" (Stephen Foster, 1848, dominio público), con arreglo propio: rasgueo, la
// melodía y el estribillo rasgueado. Los acordes van por cuerda: la 4.ª es aguda y repite notas.
const AIRE_UKE = [69, 64, 60, 67];
/** Trastes de la 4.ª a la 1.ª, como se escriben. */
const acordesUke = { C: '0003', F: '2010', G7: '0212', Am: '2000', Em: '0432', Dm: '2210' };
const enCuerda = (cuerda, traste, t, d, v) => {
  const p = AIRE_UKE[cuerda - 1] + traste;
  return [p, t, d, v, `tab ${p} ${cuerda} ${traste}`];
};
const susanna = [];
const golpeUke = (nombre, t, abajo, v, d) => {
  const trastes = [...acordesUke[nombre]].map(Number);
  const cuerdas = abajo ? [4, 3, 2, 1] : [1, 2, 3, 4];
  cuerdas.forEach((c, i) =>
    susanna.push(enCuerda(c, trastes[4 - c], t + i * 0.055, d - i * 0.055, v - i * 3)),
  );
};
{
  const verso = ['C', 'C', 'C', 'G7', 'C', 'C', 'C G7', 'C'];
  const coro = ['F', 'F', 'C', 'G7', 'C', 'C', 'C G7', 'C'];
  const rasguea = (acorde, b) => {
    const [a, z = a] = acorde.split(' ');
    // Abajo, abajo-arriba, arriba-abajo-arriba.
    for (const [x, abajo, v] of [
      [0, true, 104],
      [1, true, 88],
      [1.5, false, 74],
      [2.5, false, 78],
      [3, true, 92],
      [3.5, false, 72],
    ])
      golpeUke(x < 2 ? a : z, b + x, abajo, v, x === 0 || x === 1.5 ? 0.92 : 0.46);
  };
  /** Por compás: [altura, negra, duración]. El último trae la anacrusa del siguiente. */
  const linea = (fin) => [
    [
      [64, 0, 1],
      [67, 1, 1],
      [67, 2, 1.5],
      [69, 3.5, 0.5],
    ],
    [
      [67, 0, 1],
      [64, 1, 1],
      [60, 2, 1.5],
      [62, 3.5, 0.5],
    ],
    fin
      ? [
          [64, 0, 1],
          [64, 1, 1],
          [62, 2, 1],
          [62, 3, 1],
        ]
      : [
          [64, 0, 1],
          [64, 1, 1],
          [62, 2, 1],
          [60, 3, 1],
        ],
    fin
      ? [[60, 0, 3]]
      : [
          [62, 0, 3],
          [60, 3, 0.5],
          [62, 3.5, 0.5],
        ],
  ];
  const estribillo = [
    [
      [65, 0, 2],
      [65, 2, 2],
    ],
    [
      [69, 0, 1],
      [69, 1, 2],
      [69, 3, 1],
    ],
    [
      [67, 0, 1],
      [67, 1, 1],
      [64, 2, 1],
      [60, 3, 1],
    ],
    [
      [62, 0, 3],
      [60, 3, 0.5],
      [62, 3.5, 0.5],
    ],
  ];
  let b = 0;
  verso.forEach((a) => (rasguea(a, b), (b += 4)));
  // La anacrusa entra en el último compás del rasgueo.
  susanna.splice(-8);
  susanna.push([60, b - 1, 0.45, 88], [62, b - 0.5, 0.45, 88]);
  for (const compas of [...linea(false), ...linea(true), ...estribillo, ...linea(true)]) {
    for (const [p, x, d] of compas) susanna.push([p, b + x, d * 0.94, x === 0 ? 104 : 92]);
    b += 4;
  }
  coro.forEach((a) => (rasguea(a, b), (b += 4)));
  golpeUke('C', b, true, 104, 4);
}

// Ukelele: arpegios propios con la 4.ª aguda, que suena como campana entre las otras.
const arpegiosUke = [];
['C', 'Am', 'F', 'G7', 'C', 'Em', 'F', 'G7', 'Am', 'Em', 'F', 'C', 'Dm', 'Am', 'G7', 'G7'].forEach(
  (nombre, k) => {
    const trastes = [...acordesUke[nombre]].map(Number);
    [3, 2, 4, 1, 2, 4, 1, 2].forEach((c, i) =>
      arpegiosUke.push(enCuerda(c, trastes[4 - c], k * 4 + i * 0.5, 1.4, i === 0 ? 100 : 78)),
    );
  },
);
[4, 3, 2, 1].forEach((c, i) =>
  arpegiosUke.push(enCuerda(c, [3, 0, 0, 0][c - 1], 64 + i * 0.12, 3.5, 92)),
);

const gruta = (archivo, instrumento, canal, programa, notas) => ({
  archivo: `${archivo}-en-la-gruta-del-rey`,
  nombre: `${instrumento}: En la gruta del rey de la montana`,
  canal,
  programa,
  bpm: 144,
  notas,
});

const piezas = [
  gruta('guitarra', 'Guitarra', 0, 30, grutaGuitarra),
  gruta('bajo', 'Bajo', 0, 34, grutaBajo),
  gruta('bateria', 'Bateria', 9, 0, grutaBateria),
  {
    archivo: 'guitarra-greensleeves',
    nombre: 'Guitarra: Greensleeves',
    canal: 0,
    programa: 24,
    bpm: 84,
    compas: [6, 8],
    notas: greensleeves,
  },
  {
    archivo: 'bajo-blues-caminante',
    nombre: 'Bajo: blues caminante',
    canal: 0,
    programa: 32,
    bpm: 132,
    notas: caminante,
  },
  {
    archivo: 'ukelele-oh-susanna',
    nombre: 'Ukelele: Oh! Susanna',
    canal: 0,
    programa: 24,
    bpm: 168,
    notas: susanna,
  },
  {
    archivo: 'ukelele-arpegios',
    nombre: 'Ukelele: arpegios',
    canal: 0,
    programa: 24,
    bpm: 104,
    notas: arpegiosUke,
  },
  {
    archivo: 'guitarra-tapping',
    nombre: 'Guitarra: tapping',
    canal: 0,
    programa: 27,
    bpm: 116,
    notas: tapping,
  },
  casa('guitarra', 'Guitarra', 0, 25, casaGuitarra),
  casa('bajo', 'Bajo', 0, 33, casaBajo),
  casa('bateria', 'Bateria', 9, 0, casaBateria),
  {
    archivo: 'guitarra-rasgueo',
    nombre: 'Guitarra: rasgueo',
    canal: 0,
    programa: 25,
    bpm: 120,
    notas: rasgueo,
  },
  {
    archivo: 'guitarra-arpegios',
    nombre: 'Guitarra: arpegios',
    canal: 0,
    programa: 25,
    bpm: 90,
    notas: guitarra,
  },
  {
    archivo: 'guitarra-melodia',
    nombre: 'Guitarra: melodia',
    canal: 0,
    programa: 24,
    bpm: 100,
    notas: guitarraMelodia,
  },
  { archivo: 'bajo-rock', nombre: 'Bajo: rock', canal: 0, programa: 33, bpm: 110, notas: bajo },
  {
    archivo: 'bateria-rock',
    nombre: 'Bateria: rock',
    canal: 9,
    programa: 0,
    bpm: 110,
    notas: rock,
  },
  { archivo: 'bateria-funk', nombre: 'Bateria: funk', canal: 9, programa: 0, bpm: 96, notas: funk },
  {
    archivo: 'bateria-jazz',
    nombre: 'Bateria: jazz',
    canal: 9,
    programa: 0,
    bpm: 168,
    notas: jazz,
  },
  {
    archivo: 'bateria-metal',
    nombre: 'Bateria: metal',
    canal: 9,
    programa: 0,
    bpm: 172,
    notas: metal,
  },
  {
    archivo: 'bateria-fusion',
    nombre: 'Bateria: fusion',
    canal: 9,
    programa: 0,
    bpm: 112,
    notas: fusion,
    compas: [7, 8],
  },
];
mkdirSync('fixtures/demos', { recursive: true });
for (const p of piezas) {
  writeFileSync(`fixtures/demos/${p.archivo}.mid`, midi(p));
  process.stdout.write(`fixtures/demos/${p.archivo}.mid (${p.notas.length} notas)\n`);
}

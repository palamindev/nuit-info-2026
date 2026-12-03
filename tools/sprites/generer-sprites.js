#!/usr/bin/env node
// Génère le pack de sprites pixel art du musée de Roberto, sans dépendance.
// Usage : node tools/sprites/generer-sprites.js
// Sorties : public/sprites/*.png (taille native) et docs/sprites/*.png (aperçus agrandis).
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const RACINE = path.resolve(__dirname, '..', '..');
const DOSSIER_SPRITES = path.join(RACINE, 'public', 'sprites');
const DOSSIER_APERCUS = path.join(RACINE, 'docs', 'sprites');

// ---------------------------------------------------------------------------
// Palette commune : un caractère = une couleur.
// ---------------------------------------------------------------------------
const PALETTE = {
  '.': null,
  k: '#2b2128', // contour
  c: '#f3e6c8', // crème clair
  C: '#dcc79c', // crème moyen
  w: '#9a6440', // bois
  W: '#6b4129', // bois sombre
  b: '#c48b5a', // bois clair
  g: '#d9a336', // or
  G: '#f6dc7a', // or clair
  y: '#f2c94c', // jaune
  q: '#f0b070', // orange clair
  o: '#e08a3c', // orange
  O: '#a85a2a', // orange sombre
  r: '#c94f4f', // rouge
  R: '#8e3341', // rouge sombre
  p: '#e89aa0', // rose
  P: '#7a5ca8', // violet
  V: '#4b3670', // violet sombre
  l: '#b9a3e3', // lavande
  u: '#3e7cb1', // bleu
  U: '#2c3e6b', // bleu sombre
  i: '#8fd3ff', // bleu clair
  t: '#3fa796', // sarcelle
  T: '#2a6f68', // sarcelle sombre
  e: '#5e9e4a', // vert
  E: '#a7d36b', // vert clair
  n: '#1d1b2e', // nuit
  h: '#fffaf0', // blanc
  m: '#a0523d', // viande
  1: '#ece7e4', // gris 1 (clair)
  2: '#c9c3c6', // gris 2
  3: '#9a949c', // gris 3
  4: '#6b6670', // gris 4
  5: '#4a4650', // gris 5 (sombre)
  s: 'rgba(43,33,40,0.35)', // ombre portée
  v: 'rgba(200,235,255,0.40)', // verre
};

function couleur(car) {
  if (!(car in PALETTE)) throw new Error(`Caractère de palette inconnu : « ${car} »`);
  const val = PALETTE[car];
  if (val === null) return [0, 0, 0, 0];
  if (val.startsWith('#')) {
    return [parseInt(val.slice(1, 3), 16), parseInt(val.slice(3, 5), 16), parseInt(val.slice(5, 7), 16), 255];
  }
  const m = val.match(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/);
  return [+m[1], +m[2], +m[3], Math.round(+m[4] * 255)];
}

// ---------------------------------------------------------------------------
// Images RGBA et encodage PNG.
// ---------------------------------------------------------------------------
function image(w, h) {
  return { w, h, d: new Uint8Array(w * h * 4) };
}

function lire(img, x, y) {
  const i = (y * img.w + x) * 4;
  return [img.d[i], img.d[i + 1], img.d[i + 2], img.d[i + 3]];
}

function ecrire(img, x, y, px) {
  const i = (y * img.w + x) * 4;
  img.d.set(px, i);
}

// Composition « par-dessus » (alpha simple, sans lissage).
function poser(img, x, y, px) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h || px[3] === 0) return;
  if (px[3] === 255) return ecrire(img, x, y, px);
  const fond = lire(img, x, y);
  const a = px[3] / 255;
  const af = fond[3] / 255;
  const ao = a + af * (1 - a);
  const mix = (k) => Math.round((px[k] * a + fond[k] * af * (1 - a)) / ao);
  ecrire(img, x, y, [mix(0), mix(1), mix(2), Math.round(ao * 255)]);
}

function coller(dest, src, dx, dy) {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) poser(dest, dx + x, dy + y, lire(src, x, y));
}

function agrandir(src, f) {
  const out = image(src.w * f, src.h * f);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) ecrire(out, x, y, lire(src, Math.floor(x / f), Math.floor(y / f)));
  return out;
}

function miroir(src) {
  const out = image(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) ecrire(out, src.w - 1 - x, y, lire(src, x, y));
  return out;
}

function remplir(img, hex) {
  const px = couleurHex(hex);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) ecrire(img, x, y, px);
}

function couleurHex(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloc(type, donnees) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(donnees.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), donnees]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(img) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 6; // RGBA
  const brut = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) {
    brut[y * (img.w * 4 + 1)] = 0;
    Buffer.from(img.d.buffer, y * img.w * 4, img.w * 4).copy(brut, y * (img.w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr),
    bloc('IDAT', zlib.deflateSync(brut, { level: 9 })),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Dessin à partir de cartes ASCII.
// ---------------------------------------------------------------------------
function depuisCarte(nom, lignes, largeur = 16, hauteur = 16, subst = {}) {
  if (lignes.length > hauteur) throw new Error(`${nom} : ${lignes.length} lignes (max ${hauteur})`);
  const img = image(largeur, hauteur);
  lignes.forEach((ligne, y) => {
    if (ligne.length !== largeur) throw new Error(`${nom} : ligne ${y} de ${ligne.length} caractères au lieu de ${largeur} « ${ligne} »`);
    [...ligne].forEach((car, x) => poser(img, x, y, couleur(subst[car] ?? car)));
  });
  return img;
}

// Contour automatique : un pixel transparent qui touche (bord commun) un pixel
// opaque devient contour. Les pixels translucides (ombre, verre) sont ignorés.
function contourner(img) {
  const out = image(img.w, img.h);
  out.d.set(img.d);
  const opaque = (x, y) => x >= 0 && y >= 0 && x < img.w && y < img.h && lire(img, x, y)[3] === 255;
  const k = couleur('k');
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (lire(img, x, y)[3] !== 0) continue;
      if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) ecrire(out, x, y, k);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tuiles de sol (remplies d'un bord à l'autre, répétables).
// ---------------------------------------------------------------------------
function solSalle() {
  // Parquet crème clair : lames de 3 px + joint de 1 px, aboutements décalés.
  const img = image(16, 16);
  const lames = ['#ecdcb6', '#e4d1a6'];
  const joint = '#cdb283';
  const reflet = '#f4e8cb';
  const aboutements = [7, 15, 3, 11];
  for (let y = 0; y < 16; y++) {
    const bande = y >> 2;
    const r = y & 3;
    const a = aboutements[bande];
    for (let x = 0; x < 16; x++) {
      let hex;
      if (r === 3 || x === a) hex = joint;
      else {
        const cote = x < a ? 0 : 1;
        hex = lames[(bande + cote) & 1];
        if (r === 0 && x !== a) hex = (bande + cote) & 1 ? lames[0] : reflet;
      }
      ecrire(img, x, y, couleurHex(hex));
    }
  }
  return img;
}

function solCouloir() {
  // Dalles de pierre grise douce 7 × 7 + joint, biseau clair en haut à gauche.
  const img = image(16, 16);
  const dalles = ['#bdb6b1', '#b3aca8'];
  const joint = '#8f8884';
  const biseau = '#cfc9c4';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const jx = x % 8 === 7;
      const jy = y % 8 === 7;
      let hex;
      if (jx || jy) hex = joint;
      else if (x % 8 === 0 || y % 8 === 0) hex = biseau;
      else hex = dalles[((x >> 3) + (y >> 3)) & 1];
      ecrire(img, x, y, couleurHex(hex));
    }
  }
  return img;
}

function caseVerrouillee() {
  // Sol sombre hachuré en diagonale avec un cadenas au centre.
  const img = image(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const hachure = (x + y) % 8 === 0;
      ecrire(img, x, y, couleurHex(hachure ? '#4f4a54' : '#615b66'));
    }
  }
  const cadenas = [
    '................',
    '................',
    '................',
    '................',
    '.......kk.......',
    '......k33k......',
    '.....k3kk3k.....',
    '.....k3..3k.....',
    '....kkkkkkkk....',
    '....kgGGGggk....',
    '....kgggkggk....',
    '....kgggkggk....',
    '....kOggggOk....',
    '....kkkkkkkk....',
    '................',
    '................',
  ];
  coller(img, depuisCarte('cadenas', cadenas), 0, 0);
  return img;
}

// ---------------------------------------------------------------------------
// Murs et porte (tuiles opaques).
// ---------------------------------------------------------------------------
const MUR = [
  'WWWWWWWWWWWWWWWW',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'WWWWWWWWWWWWWWWW',
  'CCCCCCCCCCCCCCCC',
  'cccccccccccccccc',
  'cccccccccccccccc',
  'cccccccccccccccc',
  'cccccccccccccccc',
  'cccccccccccccccc',
  'cccccccccccccccc',
  'bbbbbbbbbbbbbbbb',
  'wwwwwwwWwwwwwwwW',
  'wwwwwwwWwwwwwwwW',
  'wwwwwwwWwwwwwwwW',
  'WWWWWWWWWWWWWWWW',
];

const MUR_ANGLE_GAUCHE = [
  'WWWWWWWWWWWWWWWW',
  'Wbbbbbbbbbbbbbbb',
  'Wbbbbbbbbbbbbbbb',
  'WbbWWWWWWWWWWWWW',
  'WbbWCCCCCCCCCCCC',
  'WbbWCccccccccccc',
  'WbbWCccccccccccc',
  'WbbWCccccccccccc',
  'WbbWCccccccccccc',
  'WbbWCccccccccccc',
  'WbbWCccccccccccc',
  'WbbWbbbbbbbbbbbb',
  'WbbWwwwWwwwwwwwW',
  'WbbWwwwWwwwwwwwW',
  'WbbWwwwWwwwwwwwW',
  'WbbWWWWWWWWWWWWW',
];

const PORTE_ENTREE = [
  'WWWWWWWWWWWWWWWW',
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbbbbb',
  'WWWWWWWWWWWWWWWW',
  'CCCCCgGGGGgCCCCC',
  'cccWWWWWWWWWWccc',
  'cccWbbbbbbbbWccc',
  'cccWbwGGGGwbWccc',
  'cccWbwGGGGwbWccc',
  'cccWbwGyyGwbWccc',
  'cccWbwGyyGwbWccc',
  'bbbWbwGGGGwbWbbb',
  'wwwWbwGGGGwbWwww',
  'wwwWbweeeewbWwww',
  'wwwWbweeeewbWwww',
  'WWWWbweeeewbWWWW',
];

// ---------------------------------------------------------------------------
// Coffres : un gabarit, trois raretés. Le corps occupe les mêmes lignes
// (8 à 13) fermé ou ouvert.
// ---------------------------------------------------------------------------
const COFFRE_FERME = [
  '................',
  '................',
  '................',
  '................',
  '...kkkkkkkkkk...',
  '..kLMLLLLLLMLk..',
  '..kLMLLLLLLMLk..',
  '..kDMDDDDDDMDk..',
  '..kMMMMJKMMMMk..',
  '..kBMBBKKBBMBk..',
  '..kBMBBBBBBMBk..',
  '..kBMBBBBBBMBk..',
  '..kXXXXXXXXXXk..',
  '..kkkkkkkkkkkk..',
  '...ssssssssssss.',
  '................',
];

const COFFRE_OUVERT = [
  '....Z......Z....',
  '...kkkkkkkkkk...',
  '..kDMDDDDDDMDk..',
  '..kDMDDDDDDMDk..',
  '..kDMDDDDDDMDk..',
  '..kLLLLLLLLLLk..',
  '..kkkkkkkkkkkk..',
  '..kXYYZZZZYYXk..',
  '..kMMMMJKMMMMk..',
  '..kBMBBKKBBMBk..',
  '..kBMBBBBBBMBk..',
  '..kBMBBBBBBMBk..',
  '..kXXXXXXXXXXk..',
  '..kkkkkkkkkkkk..',
  '...ssssssssssss.',
  '................',
];

const RARETES = {
  commun: { L: 'b', D: 'w', B: 'w', X: 'W', M: '3', J: 'G', K: 'g', Y: 'y', Z: 'G' },
  rare: { L: 'i', D: 'u', B: 'u', X: 'U', M: '1', J: 'h', K: 'G', Y: 'i', Z: 'h' },
  legendaire: { L: 'G', D: 'g', B: 'P', X: 'V', M: 'g', J: 'p', K: 'r', Y: 'l', Z: 'h' },
};

// ---------------------------------------------------------------------------
// Socle commun : les œuvres reposent dessus, le socle vide l'expose seul.
// ---------------------------------------------------------------------------
const SOCLE = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '.kcccccccccccck.',
  '.kccccccccccccks',
  '.kCCCCCCCCCCCCks',
  '.kwwwwgGGgwwwwks',
  '.kwwwwwwwwwwwwks',
  '.kWWWWWWWWWWWWks',
  '..kkkkkkkkkkkkss',
];

// ---------------------------------------------------------------------------
// Icônes 8 × 8.
// ---------------------------------------------------------------------------
const ICONE_PIECE = [
  '..kkkk..',
  '.kGGGgk.',
  'kGGgOggk',
  'kGggOggk',
  'kGggOggk',
  'kgggOgOk',
  '.kgOOOk.',
  '..kkkk..',
];

const ICONE_ETOILE = [
  '...kk...',
  '..kGyk..',
  'kkkGyykk',
  'kGGyyyok',
  '.kGyyok.',
  '.kyyyok.',
  'kyk..kok',
  'kk....kk',
];

// ---------------------------------------------------------------------------
// Œuvres : objets posés sur le socle commun. « contour: true » ajoute le
// contour automatiquement autour des aplats.
// ---------------------------------------------------------------------------
const OEUVRES = [
  {
    id: 'cellules-souches', numero: 'H1', titre: '2006 — Cellules souches reprogrammées', objet: 'Flacon de culture : cellules de peau (rose) devenues souches (vert)',
    carte: [
      '......kkkk......',
      '......k11k......',
      '......kiik......',
      '......kiik......',
      '.....kiiiik.....',
      '....kiiiiiik....',
      '...kppPpppppk...',
      '...kpEpppEppk...',
      '..kpppppEppppk..',
      '..kpEppppppEpk..',
      '..kkkkkkkkkkkk..',
      '...ssssssssss...',
    ],
  },
  {
    id: 'iphone', numero: 'H4', titre: '2007 — iPhone', objet: "Téléphone tactile et sa grille d'icônes",
    carte: [
      '...kkkkkkkkkk...',
      '...k55555555k...',
      '...k5rnynun5k...',
      '...k5nnnnnn5k...',
      '...k5enonpn5k...',
      '...k5nnnnnn5k...',
      '...k5tnrnyn5k...',
      '...k5nnnnnn5k...',
      '...k5unenon5k...',
      '...k55522555k...',
      '...kkkkkkkkkk...',
      '....ssssssssss..',
    ],
  },
  {
    id: 'aimant-lhc', numero: 'H6', titre: '2008 — Premier faisceau dans le LHC', objet: "Coupe d'un aimant : culasse grise, bobines bleues, deux faisceaux",
    carte: [
      '......kkkk......',
      '....kk2222kk....',
      '...k22333322k...',
      '..k23uuuuuu32k..',
      '..k3uoouuoou3k..',
      '..k3uoouuoou3k..',
      '..k3uuuuuuuu3k..',
      '..k23uuuuuu32k..',
      '...k22333322k...',
      '....kk2222kk....',
      '......kkkk......',
      '....ssssssss....',
    ],
  },
  {
    id: 'kepler', numero: 'H7', titre: '2009 — Mise en orbite de Kepler', objet: 'Étoile miniature et planète en transit',
    carte: [
      '......kkkk......',
      '....kkyyyykk....',
      '...kyGGyyyyok...',
      '..kyGyyyyyyyok..',
      '..kyyyyyyUUyok..',
      '..kyyyyyyUUyok..',
      '...kyyyyyyook...',
      '....kkkkkkkk....',
      '......k44k......',
      '......k44k......',
      '.....kkkkkk.....',
      '.....ssssss.....',
    ],
  },
  {
    id: 'phalange-denisova', numero: 'H9', titre: "2010 — Découverte de l'Homme de Denisova", objet: 'Moulage de la phalange et plan de la grotte',
    carte: [
      '................',
      '................',
      '...........kk...',
      '..........kcck..',
      '.........kccCk..',
      '........kcCkk...',
      '.......kcCk.kkkk',
      '......kcCk..kbWk',
      '...kkkcCk...kWbk',
      '..kcccCk....kbbk',
      '..kcCCk.....kkkk',
      '...kkk..........',
    ],
  },
  {
    id: 'gemasolar', numero: 'H13', titre: '2011 — Centrale solaire de Gemasolar', objet: 'Tour solaire, miroirs et réservoir de sels fondus',
    carte: [
      '......kkkk......',
      '......kGyk......',
      '......kyok......',
      '......k12k......',
      '......k12k......',
      '.kkkk.k12k.kkkk.',
      '.kiik.k12k.kiik.',
      '.kuuk.k12k.kuuk.',
      '.kkkkkooookkkkk.',
      'kiik.kooook.kiik',
      'kuuk.kkkkkk.kuuk',
      'kkkk........kkkk',
    ],
  },
  {
    id: 'grue-curiosity', numero: 'H15', titre: '2012 — Atterrissage de Curiosity', objet: 'Grue volante qui descend le rover au bout de câbles',
    carte: [
      '...kkkkkkkkkk...',
      '..kgggGGGGgggk..',
      '..kWkkggggkkWk..',
      '...k..kkkk..k...',
      '......k..k.kk...',
      '......k..k..k...',
      '...kkkkkkkkkk...',
      '..k1111hh1111k..',
      '..k3333333333k..',
      '..55.55..55.55..',
      '..kk.kk..kk.kk..',
      '..ssssssssssss..',
    ],
  },
  {
    id: 'burger-cultive', numero: 'H17', titre: "2013 — Démonstration publique d'un burger cultivé", objet: 'Burger sous cloche de verre',
    carte: [
      '......kkkk......',
      '....kkiiiikk....',
      '...kihvvvvvik...',
      '..kihvvvvvvvik..',
      '..kivkkkkkkvik..',
      '..kikqGqqqqkik..',
      '..kikeeeeeekik..',
      '..kikmmmmmmkik..',
      '..kikOOOOOOkik..',
      '..k2222222222k..',
      '...kkkkkkkkkk...',
      '...ssssssssss...',
    ],
  },
  {
    id: 'lampe-led-bleue', numero: 'H19', titre: '2014 — Lumière blanche grâce aux LED bleues', objet: 'Lampe blanche dont la puce bleue est visible',
    carte: [
      '.....kkkkkk.....',
      '....kyhhhhyk....',
      '.G.kyhhhhhhyk.G.',
      '...kyhhhhhhyk...',
      '...kyyhhhhyyk...',
      '....kyyyyyyk....',
      '.....kiuuik.....',
      '.....k2332k.....',
      '.....k3223k.....',
      '....kkkkkkkk....',
      '....k444444k....',
      '....kkkkkkkk....',
    ],
  },
  {
    id: 'falcon-9', numero: 'H23', titre: "2015 — Premier atterrissage d'un étage de Falcon 9", objet: 'Premier étage debout sur ses pieds',
    carte: [
      '......kkkk......',
      '.....k5555k.....',
      '....kk5555kk....',
      '.....khhh1k.....',
      '.....khhh1k.....',
      '.....k2222k.....',
      '.....khhh1k.....',
      '.....khhh1k.....',
      '.....khhh1k.....',
      '....kk5555kk....',
      '...k5k4444k5k...',
      '..kk...kk...kk..',
    ],
  },
  {
    id: 'plateau-go', numero: 'H24', titre: '2016 — AlphaGo contre Lee Sedol', objet: 'Goban et pierres de la quatrième partie',
    carte: [
      '................',
      '................',
      '..kkkkkkkkkkkk..',
      '.kbbbbbbbbbbbbk.',
      '.kbwwnwwwwhwwbk.',
      '.kbwbwbnbwbwbbk.',
      '.kbwnwwhwwwnwbk.',
      '.kbbbbbbbbbbbbk.',
      '.kwwwwwwwwwwwwk.',
      '.kWWWWWWWWWWWWk.',
      '.kkkkkkkkkkkkkk.',
      '..kWk......kWk..',
    ],
  },
  {
    id: 'ecran-transformer', numero: 'H27', titre: "2017 — Publication de l'architecture Transformer", objet: "Écran de mots reliés par des liens d'attention",
    carte: [
      '..kkkkkkkkkkkk..',
      '.k555555555555k.',
      '.k5nnnnnnnnnn5k.',
      '.k5nlllllllln5k.',
      '.k5nlnnllnnln5k.',
      '.k5nlnnlnnnln5k.',
      '.k5nyynuunrrn5k.',
      '.k5nnnnnnnnnn5k.',
      '.k555555555555k.',
      '..kkkkkkkkkkkk..',
      '......k44k......',
      '.....kkkkkk.....',
    ],
  },
  {
    id: 'batterie-hornsdale', numero: 'H29', titre: '2017 — Grande batterie de Hornsdale', objet: 'Armoires de batterie et niveaux de charge',
    carte: [
      '................',
      '.kkkkkkkkkkkkk..',
      '.k222k222k222k..',
      '.kkkkkkkkkkkkk..',
      '.khhhkhhhkhhhk..',
      '.khEhkhEhkh3hk..',
      '.khEhkhEhkhEhk..',
      '.khhhkhhhkhhhk..',
      '.k333k333k333k..',
      '.kkkkkkkkkkkkk..',
      '..sssssssssssss.',
      '................',
    ],
  },
  {
    id: 'flacon-onpattro', numero: 'H31', titre: '2018 — Premier traitement par interférence ARN', objet: 'Flacon de médicament étiqueté',
    carte: [
      '....kkkkkkkk....',
      '....kPlPPPPk....',
      '....kPPPPPPk....',
      '.....k2222k.....',
      '....kivvvvik....',
      '....khhhhhhk....',
      '....khuuuuhk....',
      '....khhhhhhk....',
      '....kllllllk....',
      '....klllhllk....',
      '....kkkkkkkk....',
      '....ssssssss....',
    ],
  },
  {
    id: 'carnet-paludisme', numero: 'H33', titre: '2019 — Vaccination antipaludique en routine', objet: 'Carnet de vaccination ouvert, tampons',
    carte: [
      '................',
      '................',
      '................',
      '.kkkkkkkkkkkkkk.',
      '.kecccccCCccccek',
      '.kec44cCCcuucek.',
      '.keccccCCcuucek.',
      '.kec44cCCccccek.',
      '.keccccCCcrrcek.',
      '.keeeeeeeeeeeek.',
      '.kkkkkkkkkkkkkk.',
      '..ssssssssssssss',
    ],
  },
  {
    id: 'alphafold', numero: 'H35', titre: "2020 — AlphaFold2 à l'épreuve de CASP14", objet: 'Deux modèles de la même protéine : prédit (bleu) et mesuré (vert)', contour: true,
    carte: [
      '................',
      '..uuu.....EEE...',
      '...iii.....eee..',
      '....uu......EE..',
      '...iii.....eee..',
      '..uuu.....EEE...',
      '...iii.....eee..',
      '....uu......EE..',
      '....2.......2...',
      '...333.....333..',
    ],
  },
  {
    id: 'pupitre-gpt3', numero: 'H36', titre: '2020 — GPT-3 et les tâches à partir de quelques exemples', objet: 'Pupitre : exemples (blanc) → réponses (jaune)', contour: true,
    carte: [
      '................',
      '................',
      '..nnnnnnnnnnnn..',
      '..nhhhntyyyynn..',
      '..nhhntyyynnnn..',
      '..nEEEntllllnn..',
      '..nnnnnnnnnnnn..',
      '..wwwwwwwwwwww..',
      '....bbbbbbbb....',
      '....wwwwwwww....',
      '....WWWWWWWW....',
    ],
  },
  {
    id: 'module-orca', numero: 'H38', titre: "2021 — Mise en service d'Orca en Islande", objet: "Module de captage d'air et échantillon de basalte", contour: true,
    carte: [
      '................',
      '................',
      '................',
      '.1111111111.....',
      '.2222222222.....',
      '.3555335553.....',
      '.3545335453.....',
      '.3555335553.555.',
      '.3333333333.5E5.',
      '.4444444444.5h5.',
      '............444.',
    ],
  },
  {
    id: 'tirage-james-webb', numero: 'H39', titre: '2022 — Premières images du télescope James-Webb', objet: 'Tirage encadré de la nébuleuse de la Carène', contour: true,
    carte: [
      '................',
      '.gggggggggggggg.',
      '.gUUUhUUUUUhUUg.',
      '.gUhUUUiUUUUUUg.',
      '.gUUUUUUUhUUiUg.',
      '.gUUoUUUUUUoUUg.',
      '.gUoooUUUooooUg.',
      '.gooyooooooyoog.',
      '.gWWoooWWooWWWg.',
      '.gggggggggggggg.',
      '....W......W....',
      '...WW......WW...',
    ],
  },
  {
    id: 'borne-chatgpt', numero: 'H41', titre: '2022 — Ouverture de ChatGPT au public', objet: 'Borne qui rejoue une conversation', contour: true,
    carte: [
      '................',
      '..555555555555..',
      '..5hhhhhhhhhh5..',
      '..5hhhhh2222h5..',
      '..5htttttthhh5..',
      '..5httttthhhh5..',
      '..5hhhhhh222h5..',
      '..5htttthhhhh5..',
      '..555555555555..',
      '.......44.......',
      '.....333333.....',
    ],
  },
  {
    id: 'capsule-change6', numero: 'H46', titre: '2024 — Échantillons de la face cachée de la Lune', objet: 'Capsule de retour sur un relief lunaire', contour: true,
    carte: [
      '................',
      '.......33.......',
      '......2332......',
      '.....bbbwww.....',
      '....bbbwwwWW....',
      '...bbbbwwwWWW...',
      '...bbbwwwwWWW...',
      '..bbbwwwwwWWWW..',
      '..WWWWWWWWWWWW..',
      '...3333333333...',
      '..343443344343..',
    ],
  },
  {
    id: 'vues-rubin', numero: 'H49', titre: "2025 — Images « First Look » de l'observatoire Vera C. Rubin", objet: "Deux vues d'un champ d'étoiles : l'astéroïde a bougé", contour: true,
    carte: [
      '................',
      '................',
      '.gggggg..gggggg.',
      '.gnhnng..gnhnng.',
      '.gnnong..gnnnng.',
      '.ghnnng..ghnnog.',
      '.gnnnhg..gnnnhg.',
      '.gggggg..gggggg.',
      '...3......3.....',
      '..444....444....',
    ],
  },
  {
    id: 'hublot-artemis', numero: 'H50', titre: '2026 — Survol habité de la Lune par Artemis II', objet: "Hublot d'Orion avec la Lune", contour: true,
    carte: [
      '................',
      '...2222222222...',
      '..233333333332..',
      '..23nhnnnnnn32..',
      '..23nnnn112n32..',
      '..23nnn1112n32..',
      '..23nnnn122n32..',
      '..23nnnnnnhn32..',
      '..233333333332..',
      '...4444444444...',
    ],
  },
  {
    id: 'plan-rues-fraiches', numero: 'F1', titre: '2026 — Le plan des rues fraîches', objet: 'Carte thermosensible : îlots frais (bleu, vert) et chauds (orange)', contour: true,
    carte: [
      '................',
      '................',
      '................',
      '.hhhhhhhhhhhhhh.',
      '.hoohieehoohiih.',
      '.hoohieehrohiih.',
      '.hhhhhhhhhhhhhh.',
      '.hiiheeehoohooh.',
      '.hiiheeehrohoRh.',
      '.hhhhhhhhhhhhhh.',
      '.CCCCCCCCCCCCCC.',
    ],
  },
  {
    id: 'relais-poche', numero: 'F2', titre: "2027 — Le relais d'urgence de poche", objet: 'Boîtier orange à antenne et écran', contour: true,
    carte: [
      '................',
      '..........r.....',
      '..........3.....',
      '..........3.....',
      '....qqqqqqqq....',
      '....onnnnnno....',
      '....oneEnnno....',
      '....onnnnnno....',
      '....oooooooo....',
      '....oroo2o2o....',
      '....OOOOOOOO....',
    ],
  },
  {
    id: 'billet-tactile', numero: 'F3', titre: '2028 — La carte de trajet à portée de main', objet: 'Billet à points en relief sur son support', contour: true,
    carte: [
      '................',
      '................',
      '..tttttttttttt..',
      '..thhhhhhhhhht..',
      '..th4h4h4hh4ht..',
      '..th4hh4h4h4ht..',
      '..thh4h4hh4hht..',
      '..thuuuuuuhhht..',
      '..tttttttttttt..',
      '.....WWWWWW.....',
    ],
  },
  {
    id: 'borne-oubli', numero: 'F10', titre: '2031 — Le modèle de langage à oubli vérifiable', objet: 'Borne violette : expression effacée, test validé', contour: true,
    carte: [
      '................',
      '..PPPPPPPPPPPP..',
      '..PnnnnnnnnnnP..',
      '..PnllllllnnnP..',
      '..PnnnnnnnnnnP..',
      '..Pn4n4n4nEnEP..',
      '..PnnnnnnnnEnP..',
      '..PnnnnnnnnnnP..',
      '..PPPPPPPPPPPP..',
      '.......44.......',
      '.....333333.....',
    ],
  },
  {
    id: 'micro-pret-de-voix', numero: 'F12', titre: '2033 — Le prêt de voix', objet: 'Micro et ondes de la voix enregistrée', contour: true,
    carte: [
      '................',
      '......2222......',
      '..l..232232..l..',
      '.l...323323...l.',
      '..l..232232..l..',
      '.....333333.....',
      '......5555......',
      '.......55.......',
      '.......55.......',
      '.....555555.....',
    ],
  },
  {
    id: 'plaque-froid', numero: 'F20', titre: '2035 — Le conteneur frigorifique sans groupe diesel', objet: 'Plaque de stockage du froid et sa courbe de dégel', contour: true,
    carte: [
      '................',
      '..iiiiiiii......',
      '..ihiiiihu......',
      '..iiihiiiu......',
      '..ihiiiiiu.hhhh.',
      '..iiiihiiu.uhhh.',
      '..iihiiiiu.huhh.',
      '..iiiiihiu.hhuu.',
      '..uuuuuuuu.hhhh.',
    ],
  },
  {
    id: 'prothese-modulaire', numero: 'F23', titre: "2036 — L'atelier public de prothèses modulaires", objet: 'Prothèse de jambe et son articulation démontable', contour: true,
    carte: [
      '................',
      '.....tttttt.....',
      '.....tTTTTt.....',
      '......tttt......',
      '.......33.......',
      '......oooo......',
      '......oyoo......',
      '......oooo......',
      '.......22.......',
      '.......23.......',
      '.......23.......',
      '......5555555...',
    ],
  },
  {
    id: 'kit-plastiques', numero: 'F28', titre: '2038 — Le kit optique pour repérer les plastiques sur les rivières', objet: 'Carte de rivière annotée et grille modifiée', contour: true,
    carte: [
      '................',
      '.bbbbbbbbbbbb...',
      '.beeeeiieeeeb...',
      '.beeeiiereeeb...',
      '.beereiieeeeb...',
      '.beeeeeiireeb...',
      '.beeeeeeiieeb...',
      '.bbbbbbbbb33333.',
      '...W....W.3h3h3.',
      '...W....W.33333.',
      '..........3h3h3.',
      '..........33333.',
    ],
  },
  {
    id: 'terminal-incertitudes', numero: 'F30', titre: "2038 — La carte de ce qu'un modèle ne sait pas", objet: 'Terminal : dossier incomplet (jaune) et dossier contradictoire (orange)', contour: true,
    carte: [
      '................',
      '..333333333333..',
      '..3nnnnnnnnnn3..',
      '..3nyynnnoonn3..',
      '..3nyyynnooon3..',
      '..3ny4ynnoRon3..',
      '..3nyyynnooon3..',
      '..3nnnnnnnnnn3..',
      '..333333333333..',
      '..444444444444..',
      '...2222222222...',
    ],
  },
  {
    id: 'brique-boulangerie', numero: 'F31', titre: '2039 — La boulangerie chauffée par le soleil de la veille', objet: 'Brique instrumentée du four, pain et soleil', contour: true,
    carte: [
      '................',
      '..yyy...........',
      '..yGy...........',
      '..yyy.oooooo....',
      '.....oqoqoqoo...',
      '.....oooooooo...',
      '...rrrrrrrrrrrr.',
      '...RRRRRRRRRRRR.',
      '...RRRuRRRRRRRR.',
      '...RRRRRRRRRRRR.',
    ],
  },
  {
    id: 'gare-calme', numero: 'F32', titre: '2040 — Les salles calmes du transport public', objet: "Maquette d'une gare à verrière", contour: true,
    carte: [
      '................',
      '....22222222....',
      '...2iiiiiiii2...',
      '..2iiiiiiiiii2..',
      '..ccccchhccccc..',
      '..cWWcWWWWcWWc..',
      '..cWWcWWWWcWWc..',
      '..cccccccccccc..',
      '..eeeeeeeeeeee..',
    ],
  },
  {
    id: 'musee-malle', numero: 'F37', titre: '2041 — Le musée dans une malle', objet: 'Malle de voyage debout et carnet de voyage', contour: true,
    carte: [
      '................',
      '....TTTTTTTT....',
      '....gttttttg....',
      '....tpttttyt....',
      '....tpptttyt....',
      '....WWWWWWWW....',
      '....tttuuttt....',
      '....tttuuttt.EE.',
      '....WWWWWWWW.EE.',
      '....gttttttg.hh.',
    ],
  },
  {
    id: 'robot-tri', numero: 'F40', titre: "2042 — Le robot de tri qui demande de l'aide", objet: 'Bras de tri au voyant allumé et convoyeur miniature', contour: true,
    carte: [
      '................',
      '..r.............',
      '..oyyyyyy.......',
      '..y.....y.......',
      '..y...33333.....',
      '..y...3uuu3.....',
      '.ooo.5555555555.',
      '.ooo.4343434343.',
      '.www.4......4...',
    ],
  },
  {
    id: 'puce-photonique', numero: 'F43', titre: '2043 — La puce qui apprend dans la lumière', objet: 'Microscope et puce photonique lumineuse', contour: true,
    carte: [
      '................',
      '.....55.........',
      '......33........',
      '.......331111...',
      '........33.11...',
      '........44.11...',
      '.....222ll211...',
      '..........111...',
      '......33333333..',
      '......44444444..',
    ],
  },
  {
    id: 'anneau-capture', numero: 'F47', titre: '2045 — Le remorqueur des vieux satellites', objet: 'Anneau de capture standardisé et ses verrous', contour: true,
    carte: [
      '................',
      '.....222222.....',
      '....21111112....',
      '...21......12...',
      '...2g......g2...',
      '...21......12...',
      '....21111112....',
      '.....222222.....',
      '......4..4......',
      '.....444444.....',
    ],
  },
  {
    id: 'modele-hypotheses', numero: 'F50', titre: '2046 — Le modèle qui associe un calcul à chaque hypothèse', objet: "Deux prototypes (air humide, air sec) et le journal des hypothèses", contour: true,
    carte: [
      '................',
      '..hhhh....hhhh..',
      '..iuii....iiii..',
      '..iiui....iiii..',
      '..uiiu....iiui..',
      '..iuui....iiii..',
      '..3333....3333..',
      '................',
      '....hhhhhhhh....',
      '....h44hh44h....',
      '....PPPPPPPP....',
    ],
  },
];

function oeuvre(def) {
  const img = depuisCarte('socle', SOCLE);
  let objet = depuisCarte(def.id, def.carte);
  if (def.contour) objet = contourner(objet);
  coller(img, objet, 0, 0);
  return img;
}

// ---------------------------------------------------------------------------
// Génération.
// ---------------------------------------------------------------------------
function main() {
  fs.mkdirSync(DOSSIER_SPRITES, { recursive: true });
  fs.mkdirSync(DOSSIER_APERCUS, { recursive: true });

  const sprites = new Map();
  const ajouter = (nom, img) => sprites.set(nom, img);

  ajouter('sol-salle', solSalle());
  ajouter('sol-couloir', solCouloir());
  ajouter('case-verrouillee', caseVerrouillee());
  ajouter('mur', depuisCarte('mur', MUR));
  const angle = depuisCarte('mur-angle-gauche', MUR_ANGLE_GAUCHE);
  ajouter('mur-angle-gauche', angle);
  ajouter('mur-angle-droit', miroir(angle));
  ajouter('porte-entree', depuisCarte('porte-entree', PORTE_ENTREE));
  for (const [rarete, subst] of Object.entries(RARETES)) {
    ajouter(`coffre-${rarete}-ferme`, depuisCarte(`coffre-${rarete}-ferme`, COFFRE_FERME, 16, 16, subst));
    ajouter(`coffre-${rarete}-ouvert`, depuisCarte(`coffre-${rarete}-ouvert`, COFFRE_OUVERT, 16, 16, subst));
  }
  ajouter('socle-vide', depuisCarte('socle', SOCLE));
  ajouter('icone-piece', depuisCarte('icone-piece', ICONE_PIECE, 8, 8));
  ajouter('icone-etoile', depuisCarte('icone-etoile', ICONE_ETOILE, 8, 8));
  for (const def of OEUVRES) ajouter(`oeuvre-${def.id}`, oeuvre(def));

  for (const [nom, img] of sprites) fs.writeFileSync(path.join(DOSSIER_SPRITES, `${nom}.png`), png(img));

  // Catalogue des sprites d'œuvres (emprise provisoire 1 × 1 : la liste n'en indique aucune).
  const manifeste = {
    case: 16,
    affichage: 32,
    oeuvres: OEUVRES.map((d) => ({
      id: d.id,
      fichier: `oeuvre-${d.id}.png`,
      reference: d.numero,
      titre: d.titre,
      objet: d.objet,
      emprise: { largeur: 1, hauteur: 1, provisoire: true },
    })),
  };
  fs.writeFileSync(path.join(DOSSIER_SPRITES, 'sprites.json'), `${JSON.stringify(manifeste, null, 2)}\n`);

  // Aperçu 5 × 5 en jeu (×4, sans lissage).
  const S = (n) => sprites.get(n);
  const grille = [
    ['mur-angle-gauche', 'mur', 'porte-entree', 'mur', 'mur-angle-droit'],
    [['sol-salle', 'oeuvre-iphone'], ['sol-salle', 'oeuvre-burger-cultive'], 'sol-couloir', ['sol-salle', 'oeuvre-kepler'], ['sol-salle', 'oeuvre-borne-chatgpt']],
    [['sol-salle', 'coffre-rare-ferme'], 'sol-couloir', 'sol-couloir', 'sol-couloir', ['sol-salle', 'oeuvre-plateau-go']],
    [['sol-salle', 'socle-vide'], ['sol-salle', 'oeuvre-falcon-9'], 'sol-couloir', ['sol-salle', 'coffre-legendaire-ouvert'], ['sol-salle', 'oeuvre-musee-malle']],
    ['case-verrouillee', 'case-verrouillee', ['sol-salle', 'coffre-commun-ferme'], ['sol-salle', 'oeuvre-robot-tri'], 'case-verrouillee'],
  ];
  const apercu = image(80, 80);
  grille.forEach((ligne, gy) =>
    ligne.forEach((cellule, gx) => {
      for (const couche of [].concat(cellule)) coller(apercu, S(couche), gx * 16, gy * 16);
    }),
  );
  fs.writeFileSync(path.join(DOSSIER_APERCUS, 'apercu-grille-5x5-x4.png'), png(agrandir(apercu, 4)));
  fs.writeFileSync(path.join(DOSSIER_APERCUS, 'apercu-grille-5x5-x2.png'), png(agrandir(apercu, 2)));

  // Planche de tous les sprites (×4) sur fond neutre, 8 par ligne.
  const liste = [...sprites.keys()];
  const COL = 8;
  const PAS = 20;
  const planche = image(COL * PAS + 4, Math.ceil(liste.length / COL) * PAS + 4);
  remplir(planche, '#d8d0c2');
  liste.forEach((nom, i) => {
    const img = sprites.get(nom);
    const x = 4 + (i % COL) * PAS + Math.floor((16 - img.w) / 2);
    const y = 4 + Math.floor(i / COL) * PAS + Math.floor((16 - img.h) / 2);
    coller(planche, img, x, y);
  });
  fs.writeFileSync(path.join(DOSSIER_APERCUS, 'planche-sprites-x4.png'), png(agrandir(planche, 4)));
  fs.writeFileSync(path.join(DOSSIER_APERCUS, 'planche-ordre.txt'), `${liste.map((n, i) => `${String(i + 1).padStart(2, '0')}. ${n}.png`).join('\n')}\n`);

  console.log(`${sprites.size} sprites écrits dans ${path.relative(RACINE, DOSSIER_SPRITES)}`);
  console.log(`Aperçus écrits dans ${path.relative(RACINE, DOSSIER_APERCUS)}`);
}

main();

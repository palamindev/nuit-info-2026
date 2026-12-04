// Œuvres de la liste annotée qui ne portent pas la marque #1.
// Chaque carte est dessinée en aplats ; le contour est ajouté automatiquement.
// Le fichier produit s'appelle oeuvre-<slug>-<référence>.png, par exemple oeuvre-vaccin-hpv-h2.png.

const V = '................';
const rep = (c, n) => c.repeat(n);

// Borne : écran de 10 × 6 sur pied.
function borne(cadre, lignes) {
  return [V, `..${rep(cadre, 12)}..`, ...lignes.map((l) => `..${cadre}${l}${cadre}..`), `..${rep(cadre, 12)}..`, '.......44.......', '.....333333.....'];
}

// Tirage encadré sur chevalet : intérieur de 12 × 7.
function tirage(cadre, lignes) {
  return [V, `.${rep(cadre, 14)}.`, ...lignes.map((l) => `.${cadre}${l}${cadre}.`), `.${rep(cadre, 14)}.`, '....W......W....', '...WW......WW...'];
}

// Deux petits tirages de 4 × 4 côte à côte.
function diptyque(cadre, gauche, droite, bas = ['...3......3.....', '..444....444....']) {
  const bord = `.${rep(cadre, 6)}..${rep(cadre, 6)}.`;
  return [V, V, bord, ...gauche.map((g, i) => `.${cadre}${g}${cadre}..${cadre}${droite[i]}${cadre}.`), bord, ...bas];
}

// Téléphone debout : écran de 6 × 7.
function telephone(corps, lignes) {
  return [V, `....${rep(corps, 8)}....`, ...lignes.map((l) => `....${corps}${l}${corps}....`), `....${rep(corps, 3)}22${rep(corps, 3)}....`, `....${rep(corps, 8)}....`];
}

// Maquette posée à plat : lignes de 14, bord avant.
function maquette(lignes, bord = 'C', haut = 3) {
  return [...Array(haut).fill(V), ...lignes.map((l) => `.${l}.`), `.${rep(bord, 14)}.`];
}

const OEUVRES_AUTRES = [
  // ----- 2006–2026 · jalons historiques -----
  { ref: 'H2', slug: 'vaccin-hpv', carte: [V, V, '....11111111....', '....22222222....', '....hhhhhhhh....', '....hpphhhhh....', '....httttthh....', '....hhhhhhhh....', '....hhhuuhhh....', '....33333333....'] },
  { ref: 'H3', slug: 'telephone-m-pesa', carte: [V, '.....555555.....', '.....5EEEE5.....', '.....5eeEE5.....', '.....5EeeE5.....', '.....555555.....', '.....523235.....', '.....532325.....', '.....523235.....', '.....555555.....'] },
  { ref: 'H5', slug: 'imprimante-reprap', carte: [V, '...EE222222EE...', '...2........2...', '...2...44...2...', '...2...33...2...', '...2........2...', '...2...oo...2...', '...EE222222EE...', '...2........2...', '...EE......EE...'] },
  { ref: 'H8', slug: 'synthese-vocale-android', carte: [V, '...55555555.....', '...5hhhhhh5.....', '...5h44h4h5..l..', '...5hhhhhh5.l.l.', '...5h4h44h5.l.l.', '...5hhhhhh5..l..', '...5EEEEEE5.....', '...55522555.....'] },
  { ref: 'H10', slug: 'cartes-haiti-osm', carte: diptyque('w', ['cccc', 'chcc', 'cccc', 'cchc'], ['hohh', 'ohoo', 'hhhh', 'oohe']) },
  { ref: 'H11', slug: 'maquette-nissan-leaf', carte: [V, V, V, '.....uuuuu......', '....uiiuiiu.....', '..uuuuuuuuuuu...', '..uuuuuuuuuuuu..', '..EEEEEEEEEEEu..', '...55....55.....', '...55....55.....'] },
  { ref: 'H12', slug: 'echantillons-boeing-787', carte: [V, V, V, '..44444..11111..', '..n5n5n..22222..', '..5n5n5..22222..', '..n5n5n..22222..', '..nnnnn..33333..'] },
  { ref: 'H14', slug: 'collision-higgs', carte: tirage('5', ['unnnnnynnnnr', 'nunnnnynnnrn', 'nnuunnynrrnn', 'nnnnnGGnnnnn', 'nnrrnnynuunn', 'nrnnnnynnnun', 'rnnnnnynnnnu']) },
  { ref: 'H16', slug: 'planche-alexnet', carte: tirage('w', ['iiihoooheeeh', 'iiihoooheeeh', 'EEEhEEEhrrrh', 'hhhhhhhhhhhh', 'ooohuuuhyyyh', 'ooohuuuhyyyh', 'EEEhrrrhEEEh']) },
  { ref: 'H18', slug: 'boite-sofosbuvir', carte: [V, V, '..111111111111..', '..222222222222..', '..hhhhhhhhhhhh..', '..hooooohhhhhh..', '..hhhhhhhuuuhh..', '..333333333333..'] },
  { ref: 'H20', slug: 'philae-comete', carte: [V, '.....UUUUUU.....', '....UuUuUuUu....', '....uUuUuUuU....', '....33333333....', '....2..22..2....', '...2...22...2...', '...4444444444...', '..434443444344..', '..444444444444..'] },
  { ref: 'H21', slug: 'satellite-sentinel-1a', carte: [V, V, V, '.UUUUUUUUUUUUUU.', '.u4u4u4u4u4u4u4.', '.......gg.......', '......gGgg......', '......gggg......', '.......33.......'] },
  { ref: 'H22', slug: 'casque-ligo', carte: [V, '....22222222....', '...2...44...2...', '..2....44....2..', '..uu...44...uu..', '.uiu...44...uiu.', '.uuu...44...uuu.', '.......44.......', '.....444444.....'] },
  { ref: 'H25', slug: 'colis-zipline', carte: [V, '.....rhrhrh.....', '....rhrhrhrh....', '...rhrhrhrhrh...', '...2........2...', '....2......2....', '.....2....2.....', '.....hhhhhh.....', '.....hhrhhh.....', '.....hrrrhh.....', '.....333333.....'] },
  { ref: 'H26', slug: 'miroirs-noor', carte: [V, V, '.i............i.', '.ii....oo....ii.', '..ii...33...ii..', '...iii.33.iii...', '.....iiiiii.....', '.......33.......', '......3333......'] },
  { ref: 'H28', slug: 'planetes-trappist-1', carte: [V, V, V, '.rr..oo..qq..bb.', '.rr..oo..qq..bb.', '.33333333333333.', '...uu..tt..ii...', '...uu..tt..ii...', '..333333333333..'] },
  { ref: 'H30', slug: 'phrases-bert', carte: tirage('u', ['hhhhhhhhhhhh', 'h444hyyyh44h', 'hhhhhhhhhhhh', 'h444hyyyhuuh', 'hhhhhhhhhhhh', 'hhEEEhhhrrrh', 'hhhhhhhhhhhh']) },
  { ref: 'H32', slug: 'trou-noir-m87', carte: tirage('W', ['nnnnnnnnnnnn', 'nnnnqoooonnn', 'nnnoonnnyonn', 'nnnonnnnnonn', 'nnnoonnnoonn', 'nnnnooooonnn', 'nnnnnnnnnnnn']) },
  { ref: 'H34', slug: 'particule-arn-messager', carte: [V, '.....yoyoyo.....', '...yyqqqqqqyy...', '..yqqqqqqqqqqy..', '..yqqpqqpqqqqy..', '..yqqqpqpqpqqy..', '..yqqqqpqqqpqy..', '..yqqqqqqqqqqy..', '...yyqqqqqqyy...', '.....oyoyoy.....'] },
  { ref: 'H37', slug: 'helicoptere-ingenuity', carte: [V, '......UUUU......', '.......44.......', '..333333333333..', '.......44.......', '...2222222222...', '.......44.......', '......hhhh......', '......h11h......', '.....2....2.....', '....2......2....'] },
  { ref: 'H40', slug: 'mobile-dart', carte: [V, '.33333333333333.', '....2.......2...', '....2.......2...', '..4444......2...', '.443444.....2.y.', '.444434....353..', '.434444....333..', '..4444..........'] },
  { ref: 'H42', slug: 'capsule-bennu', carte: [V, '..........555...', '.........5n55...', '..........555...', '.....111111.....', '...1111111111...', '..222222222222..', '..OOOOOOOOOOOO..', '...OOOOOOOOOO...'] },
  { ref: 'H43', slug: 'schema-casgevy', carte: tirage('w', ['hhhhhhhhhhhh', 'hrrhhhhhhuuh', 'hrrttttttuuh', 'hhthhhhhhthh', 'hhthhhhhhthh', 'hppttttttEEh', 'hhhhhhhhhhhh']) },
  { ref: 'H44', slug: 'station-llama-2', carte: [V, '....55555555....', '....5nEnnnn5....', '....55555555....', '....5nnEnyn5....', '....55555555....', '....5nEEnnn5....', '....55555555....', '....5nnnnEn5....', '....55555555....'] },
  { ref: 'H45', slug: 'carte-cameroun-paludisme', carte: tirage('b', ['hyyyyyyyyyyh', 'hhhhheehhhhh', 'hhhheeeehhhh', 'hhheereeehhh', 'hhhheeeerhhh', 'hhheeeeeehhh', 'hhhheehhhhhh']) },
  { ref: 'H47', slug: 'telephone-phi-3', carte: telephone('5', ['nnhnnn', 'hhhhhn', 'nnhnnn', 'nhhhnn', 'nnnnnn', 'llllln', 'lllnnn']) },
  { ref: 'H48', slug: 'pupitre-deepseek-r1', carte: [V, V, '..nnnnnnnnnnnn..', '..nhhhhhhhhhhn..', '..nnnnnnnnnnnn..', '..nuuunnnooonn..', '..nEnnnnnnrnnn..', '..333333333333..', '....22222222....', '....33333333....', '....44444444....'] },

  // ----- 2026–2046 · souvenirs de Roberto -----
  { ref: 'F4', slug: 'lecteur-notices', carte: [V, '.....3.......3..', '.....3.......3..', '.wwwwww..wwwwww.', '.w454hw..w454hw.', '.w545yw..w545ow.', '.w454hw..w454hw.', '.WWWWWW..WWWWWW.'] },
  { ref: 'F5', slug: 'plaque-gare-village', carte: [V, V, '.hhhhhhhhhhhhhh.', '.huuuuuuuuuuuuh.', '.huhhuhuhhuhhuh.', '.huhuuhuhuuhuuh.', '.huuuuuuuuuuuuh.', '.hhhhhhhhhhhhhh.', '...3........3...', '...3........3...', '...4........4...'] },
  { ref: 'F6', slug: 'cahier-indices', carte: [V, '...5555555555...', '...5hhhhhhhh5...', '...5hyyhhhhh5...', '...5hEEhhhhh5...', '...5hhhhhhhh5...', '...5hyyyyhhh5...', '...5hhhhhhhh5...', '...5hooooooh5...', '...5555555555...'] },
  { ref: 'F7', slug: 'valise-consultation', carte: [V, V, '......5555......', '......5..5......', '..tttttttttttt..', '..TTTTThhTTTTT..', '..TTTThhhhTTTT..', '..TTTTThhTTTTT..', '..TTTTTTTTTTTT..', '..333333333333..'] },
  { ref: 'F8', slug: 'hotel-pollinisateurs', carte: [V, '.......ww...yn..', '.....wwwwww.....', '...wwwwwwwwww...', '...bWbWbWbWbb...', '...bbbbbbbbbb...', '...WbWbWbWbWb...', '...bbbbbbbbbb...', '...bWbWbWbWbb...', '...wwwwwwwwww...'] },
  { ref: 'F9', slug: 'tuileau-demontable', carte: [V, V, V, V, '..qqqqqqqq.uuuu.', '..oooooooo.h44h.', '..oOooOooo.h44h.', '..oooooooo.h44h.', '..OOOOOOOO.uuuu.'] },
  { ref: 'F11', slug: 'micro-interprete', carte: [V, '..222.....hhhhh.', '..232.....h4r4h.', '..222.....hhhhh.', '...4............', '...4......hhhhh.', '...4......h4E4h.', '...4......hhhhh.', '..444...........'] },
  { ref: 'F13', slug: 'filet-brouillard', carte: [V, '.3333333333333..', '.3hihihihihih3..', '.3ihihihihihi3..', '.3hihihihihih3..', '.3ihihihihihi3..', '.3333333333333..', '.3.....i.....3..', '.3...55555...3..', '.3...5EnE5...3..', '.4...55555...4..'] },
  { ref: 'F14', slug: 'enregistreur-nocturne', carte: [V, '............GG..', '..n.....n...GG..', '..nn.n.nn.......', '...nnnnn........', '.....n..........', '........3.......', '.....eeeeeee....', '.....enllnne....', '.....eeeeeee....', '.....TTTTTTT....'] },
  { ref: 'F15', slug: 'murs-brouillard-sel', carte: [V, V, '..CCCC....CCCC..', '..cccc....cccc..', '..chcc....cccc..', '..cWhc....cccc..', '..hcWh....cccc..', '.uuuuuuuuuuuuuu.', '.iiiiiiiiiiiiii.', '.UUUUUUUUUUUUUU.'] },
  { ref: 'F16', slug: 'batterie-chaleur', carte: [V, '....33333333....', '...yyyyyyyyyy...', '...yrrrrrrrry...', '...yrrrrrrrry...', '...yooooooooy...', '...yooooooooy...', '...yqqqqqqqqy...', '...yiiiiiiiiy...', '...yyyyyyyyyy...', '....44....44....'] },
  { ref: 'F17', slug: 'cour-ecole-orage', carte: [V, '.....2222.......', '...222222222....', '....i..i..i.....', V, '.eeeeeeeeeeeeee.', '.eEeqqqqqqeiiee.', '.eeeqqiiqqeiiee.', '.eEeqqqqqqeeEee.', '.wwwwwwwwwwwwww.'] },
  { ref: 'F18', slug: 'table-decisions', carte: [V, V, V, '.55555555555555.', '.5nhnntnnnnyyn5.', '.5nnntttnntnnn5.', '.5nlnnnntttnhn5.', '.55555555555555.', '.44444444444444.', '..4..........4..', '..4..........4..'] },
  { ref: 'F19', slug: 'boite-semences', carte: [V, V, '..........E.....', '..wwwwwwwwwwwww.', '..wqqwOOwyywmmw.', '..wqqwOOwyywmmw.', '..wwwwwwwwwwwww.', '..WWWWWWgWWWWWW.', '..WWWWWWWWWWWWW.'] },
  { ref: 'F21', slug: 'microscope-acoustique', carte: [V, '.......55.......', '.......44.......', '......l..l......', '.....l....l.....', '..444444444444..', '..434r44434344..', '..4344r4443444..', '..44344r344434..', '..555555555555..'] },
  { ref: 'F22', slug: 'borne-marais', carte: [V, '......rrrr......', '.....rrrrrr.....', '.....hhhhhh.....', '.....hh44hh.....', '.....hhhhhh.....', '..e..hhhhhh..e..', '.ee.iiiiiiii.ee.', '.iiiiiiiiiiiiii.', '.uuuuuuuuuuuuuu.'] },
  { ref: 'F24', slug: 'tableau-cantine', carte: tirage('b', ['TTTTTTTTTTTT', 'ThhhhTThhhTT', 'TTTTTTTTTTTT', 'TrrrrrrrrTTT', 'TTTTTTTTTTTT', 'TEEEEEETTTTT', 'TTTTTTTTTTTT']) },
  { ref: 'F25', slug: 'ceramique-autoreparante', carte: [V, V, V, V, '...ccc.....ccc..', '..ccWcC...ccgcC.', '..cWccC...cgccC.', '..CCWCC...CgCCC.', '...CCC.....CCC..'] },
  { ref: 'F26', slug: 'poignee-cargo-riviere', carte: [V, '.........rr.....', '.........rr.....', '........3.......', '.......3........', '......3.........', '...2222222222...', '..2EEE3yy3ooo2..', '..444444444444..', '..555555555555..'] },
  { ref: 'F27', slug: 'tirages-provenance', carte: diptyque('5', ['iiii', 'iEii', 'EEEE', 'eeee'], ['iiyi', 'iEii', 'EEEE', 'eeee'], ['..uuuu....uuoo..']) },
  { ref: 'F29', slug: 'valise-secours', carte: [V, '......5555......', '......5..5......', '..rrrrrrrrrrrr..', '..rnnnnnnnnnnr..', '..rnEnnhhhhnnr..', '..rnEEnnnnnnnr..', '..rnnnnhhnnnnr..', '..rrrrrrrrrrrr..', '..RRRRRRRRRRRR..'] },
  { ref: 'F33', slug: 'detecteur-repits', carte: [V, '..yy....2222....', '..yy...222222...', V, '...rrr..........', '..rrrrr.........', '..ccucc..3333...', '..ccWcc..3543...', '..ccWcc..3453...', '..eeeeeeeeeeee..'] },
  { ref: 'F34', slug: 'filtre-ions', carte: [V, V, '..iiiiiiiiiiii..', '..iuuuuu2uuuui..', '..ivvvvv2vvvvi..', '..iooooo2vvvvi..', '..ivvvvv2vvvvi..', '..iiiiiiiiiiii..', '...3........3...'] },
  { ref: 'F35', slug: 'carottes-sols', carte: [V, '...hhh....hhh...', '...b3b....eEe...', '...bwb....WnW...', '...wbw....nqn...', '...bwb....WnW...', '...wbw....nWq...', '...bwb....WnW...', '...333....333...'] },
  { ref: 'F36', slug: 'balise-filets', carte: [V, '.......y........', '.......3........', '.....oooooo.....', '....oohoooOo....', '....oooooooO....', '....hhhhhhhh....', '....oooooooO....', '.....OOOOOO.....'] },
  { ref: 'F38', slug: 'reseau-contre-exemple', carte: maquette(['cg444444444gcc', 'c4ccccc4ccc4cc', 'c4ccccc4ccc4cc', 'c4ccccc4ccc4cc', 'cg44444grrrgcc', 'cccccccccccccc']) },
  { ref: 'F39', slug: 'poutre-empruntee', carte: [V, V, V, V, '.bbbbbbbbbbbbbb.', '.wwwwwwwwwwwwww.', '.wWwwwwWwwwwwWw.', '.WWWWWWWWWWWWWW.', '..r....u....e...', '..r....u....e...'] },
  { ref: 'F41', slug: 'plaques-village-deplace', carte: [V, '...UUUUUUUUUU...', '...UhhUhUhhOU...', '...UUUUUUUUUU...', '.......44.......', '...eeeeeeeeee...', '...ehhehehhee...', '...eeeeeeeeee...', '.......44.......', '.......44.......', '......4444......'] },
  { ref: 'F42', slug: 'piece-machine-agricole', carte: [V, '.....33..ee.....', '...3333333333...', '..332222222233..', '...3222nn2223...', '...3222nn2223...', '..332222222233..', '...3333333333...', '.....33..33.....'] },
  { ref: 'F44', slug: 'plan-pieces-reversibles', carte: maquette(['55555555555555', '5qqqq5iiii5EE5', '5qqqqoiiii5EE5', '5qqqqoiiii5555', '5qqqq5iiiioEE5', '55555555555555']) },
  { ref: 'F45', slug: 'memoire-detachable', carte: [V, V, '.5555......5555.', '.5ii5......5ii5.', '.5ii5.llll.5ii5.', '.5ii5.lhhl.5ii5.', '.5ii5.llll.5ii5.', '.5555......5555.', '..33.......33...'] },
  { ref: 'F46', slug: 'jumeau-bassin', carte: [V, '...E........r...', '...3........3...', '...3........3...', '.eEEeeeiieeeEEe.', '.eeeeeiiiieeeee.', '.eeeiiiiiiiieee.', '.eeeeeiiiieeEee.', '.wwwwwwwwwwwwww.', '.WWWWWWWWWWWWWW.'] },
  { ref: 'F48', slug: 'vanne-erreurs-utiles', carte: [V, '.....rrrrr......', '.......3........', '......444.......', '.33333444333333.', '.22222n22222222.', '.33333n33333333.', V, '.........hhhh...', '.........h44h...', '.........uuuu...'] },
  { ref: 'F49', slug: 'tabouret-trois-notices', carte: [V, V, '...bbbbbbbb.hhh.', '...wwwwwwww.h4h.', '....w....w......', '....w....w..hhh.', '....wwwwww..huh.', '....w....w......', '....W....W..hhh.', '............hEh.'] },
];

export { OEUVRES_AUTRES };

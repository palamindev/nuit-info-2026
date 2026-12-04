import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { negotiate } from './format.js';
import { createGame } from './game.js';
import { errorPage, exhibit, home, listing, museum, museumStatus, sendPage } from './render.js';

const publicPath = fileURLToPath(new URL('../public/', import.meta.url));

function museumId(req) {
  return /(?:^|;\s*)roberto_musee=([a-f0-9-]{36})(?:;|$)/.exec(req.get('Cookie') ?? '')?.[1];
}

function coordinates({ x, y } = {}) {
  if ([x, y].some(value => typeof value !== 'string' || !/^-?\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value)))) return null;
  return { x: Number(x), y: Number(y) };
}

export function createApp({ catalogue, store, publicOrigin, ...options }) {
  const app = express();
  const game = createGame({ catalogue, store, ...options });
  app.disable('x-powered-by');
  app.use(express.static(publicPath, { index: false }));
  app.use(negotiate);

  // Le navigateur arrive directement dans le musée ; curl garde l’accueil en texte.
  app.get('/', (req, res) => res.locals.format === 'html'
    ? res.redirect(303, '/musee') : sendPage(res, home(catalogue, publicOrigin)));
  app.get('/expositions', (req, res) => sendPage(res, listing('Catalogue', catalogue.entries)));
  app.get('/chronologie', (req, res) => sendPage(res, listing('Chronologie', catalogue.timeline)));
  app.get('/expositions/:id', (req, res) => {
    const entry = catalogue.byId.get(req.params.id);
    if (!entry) return sendPage(res, errorPage('Fiche introuvable', 'Cette fiche n’existe pas.'), 404);
    sendPage(res, exhibit(entry));
  });

  app.use('/musee', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (res.locals.format !== 'html') return res.status(406).end();
    next();
  });
  app.get('/musee', (req, res) => {
    let id = museumId(req);
    if (!id) {
      id = randomUUID();
      res.cookie('roberto_musee', id, { httpOnly: true, sameSite: 'strict', path: '/musee', secure: req.secure });
    }
    sendPage(res, museum(game.read(id), catalogue));
  });
  app.get('/musee/solde', (req, res) => {
    const id = museumId(req);
    if (!id) return res.status(404).end();
    const { state } = game.read(id);
    res.type('html').send(state.balance === null ? '' : String(state.balance));
  });
  app.get('/musee/etat', (req, res) => {
    const id = museumId(req);
    if (!id) return res.status(404).end();
    res.type('html').send(museumStatus(game.read(id)));
  });

  const parseForm = express.urlencoded({ extended: false, limit: '1kb', parameterLimit: 3 });
  function action(path, operation, label, refusal, redirect = '/musee') {
    app.post(path, parseForm, (req, res) => {
      const id = museumId(req);
      const status = id ? operation(id, req.body ?? {}) : 400;
      if (status === 303) return res.status(status).location(redirect).end();
      const page = errorPage(label, refusal);
      page.html += '<p><a href="/musee">Revenir au musée</a></p>';
      sendPage(res, page, status);
    });
  }
  action('/musee/cases', (id, body) => {
    const cell = coordinates(body);
    return cell ? game.buy(id, cell) : 400;
  }, 'Achat refusé', 'Vérifiez que la case est disponible et que votre solde suffit.');
  action('/musee/boutique', (id, { rarete }) => typeof rarete === 'string' ? game.buyChest(id, rarete) : 400,
  'Achat refusé', 'Votre solde ne suffit pas pour ce coffre.', '/musee#ouverture');
  action('/musee/reinitialiser', id => game.reset(id), 'Réinitialisation refusée', 'La partie n’a pas pu être effacée.');
  action('/musee/placements', (id, { oeuvre, case: cell }) => {
    if (typeof cell !== 'string') return 400;
    const [x, y, extra] = cell.split(',');
    return extra === undefined ? game.place(id, oeuvre, coordinates({ x, y })) : 400;
  }, 'Placement refusé', 'Choisissez une œuvre débloquée et une case libre. Toutes les œuvres doivent rester accessibles.');
  action('/musee/roue', id => game.spin(id), 'Tour refusé',
    'Votre solde ne suffit pas pour lancer la roue.', '/musee#fenetre-roue');
  action('/musee/roue/oeuvre', (id, { oeuvre }) =>
    typeof oeuvre === 'string' ? game.chooseWork(id, oeuvre) : 400,
  'Choix refusé', 'Cette œuvre ne fait plus partie du choix proposé.', '/musee#fenetre-roue');
  action('/musee/blackjack', (id, { coup, tour }) => game.playBlackjack(id, coup, tour),
    'Action refusée', 'Vérifiez votre solde ou rouvrez le blackjack pour actualiser la table.', '/musee#fenetre-blackjack');
  action('/musee/pingu', (id, { action: step, tour, cible }) => game.pingu(id, step, tour, cible),
    'Pingu s’est calmé', 'Cette attaque de Pingu est déjà terminée.');
  action('/musee/anomalies', (id, { type, occurrence }) =>
    typeof type === 'string' && typeof occurrence === 'string' && /^\d+$/.test(occurrence)
      ? game.reportAnomaly(id, type, Number(occurrence)) : 400,
  'Signalement refusé', 'Cette anomalie a disparu ou a déjà été signalée.');

  app.use((req, res) => sendPage(res, errorPage('Page introuvable', 'Cette page n’existe pas.'), 404));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status >= 400 && error.status < 500) {
      return sendPage(res, errorPage('Requête invalide', 'Vérifiez les données envoyées.'), error.status);
    }
    console.error(error);
    sendPage(res, errorPage('Erreur du musée', 'La demande n’a pas pu être traitée.'), 500);
  });

  return app;
}

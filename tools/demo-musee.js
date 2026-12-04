import { startServer } from '../src/server.js';

// Démonstration isolée avec les fiches du musée et des inspections rapprochées.
const server = await startServer({
  databasePath: ':memory:',
  inspectionDelay: { minSeconds: 40, maxSeconds: 90 }
});
console.log(`Musée de démonstration disponible sur http://127.0.0.1:${server.address().port}/`);

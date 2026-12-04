import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { loadCatalogue } from './catalogue.js';
import { loadProgression } from './game-config.js';
import { openStore } from './store.js';

export async function startServer({
  port = Number(process.env.PORT ?? 3000),
  host = process.env.HOST ?? '127.0.0.1',
  databasePath = process.env.DATABASE_PATH ?? resolve('data/roberto.sqlite'),
  publicUrl = process.env.PUBLIC_URL,
  cataloguePath,
  ...gameOptions
} = {}) {
  const url = publicUrl ? URL.parse(publicUrl) : null;
  if (publicUrl && (url?.protocol !== 'https:' || url.href !== url.origin + '/')) {
    throw new Error('PUBLIC_URL doit désigner la racine HTTPS du musée.');
  }
  const catalogue = loadCatalogue(cataloguePath);
  const progression = loadProgression();
  const store = openStore(databasePath);
  try {
    const app = createApp({ catalogue, store, publicOrigin: url?.origin, ...progression, ...gameOptions });
    const server = app.listen(port, host);
    await once(server, 'listening');
    server.once('close', () => store.close());
    return server;
  } catch (error) {
    store.close();
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const server = await startServer();
    console.log(`Roberto écoute sur le port ${server.address().port}.`);
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => server.close());
    }
  } catch (error) {
    console.error(`Impossible de démarrer Roberto : ${error.message}`);
    process.exitCode = 1;
  }
}

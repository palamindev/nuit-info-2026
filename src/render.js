import { escapeHtml } from './html.js';

const story = 'De retour en 2026, Roberto repense au monde de 2046. Les gens y vivent bien mieux. Il aimerait refaire les inventions qu’il a découvertes pour redonner espoir aux gens, mais il ne se souvient plus de la manière de les fabriquer. Heureusement, il a rapporté une machine qui lui fournit des inventions et des créations en échange d’argent. Il décide de les exposer dans le musée qu’il a récupéré auprès d’un individu douteux. Il espère que ces œuvres aideront les visiteurs à imaginer et à construire un avenir meilleur.';
const links = [['/', 'Accueil'], ['/expositions', 'Catalogue'], ['/chronologie', 'Chronologie']];

function wrapTerminal(line) {
  const clean = line.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  const lines = [];
  let current = '';
  let width = 0;
  for (const word of clean.split(/ +/)) {
    if (!word) continue;
    // Reserve two cells for characters outside the Latin blocks.
    const wordWidth = [...word].reduce((sum, char) => sum + (char.codePointAt(0) < 0x300 ? 1 : 2), 0);
    if (width && width + wordWidth + 1 > 80) {
      lines.push(current);
      current = '';
      width = 0;
    }
    if (width) {
      current += ' ';
      width += 1;
    }
    for (const char of word) {
      const size = char.codePointAt(0) < 0x300 ? 1 : 2;
      if (width + size > 80) {
        lines.push(current);
        current = '';
        width = 0;
      }
      current += char;
      width += size;
    }
  }
  return [...lines, current].join('\n');
}

export function home(catalogue, publicOrigin) {
  const furniture = catalogue.entries.find(entry => entry.kind === 'meuble');
  const paths = ['/expositions', `/expositions/${furniture?.id ?? 'IDENTIFIANT'}`, '/chronologie'];
  const command = 'curl -sL --max-time 10 ';
  const inlineOrigin = publicOrigin && paths.every(path => (command + publicOrigin + path).length <= 80);
  return {
    title: 'Roberto',
    html: `<div class="museum-memory" aria-hidden="true">${image('porte-entree.png')}${image('socle-vide.png')}</div>
      <p>${story}</p>
      <p>Pingu veille sur le musée.</p>
      <p><a class="entry-link" href="/musee">Entrer dans le musée</a></p>`,
    text: [
      'Roberto revient de 2046 avec le souvenir d’un avenir meilleur.',
      'Son musée rassemble les réussites de l’humanité entre 2006 et 2046.',
      'Visitez ses expositions pour imaginer le monde de demain.',
      '',
      inlineOrigin ? 'Commandes' : 'Commandes (remplacez URL_PUBLIQUE par l’adresse du musée)',
      ...paths.map(path => command + (inlineOrigin ? publicOrigin : 'URL_PUBLIQUE') + path)
    ]
  };
}

export function listing(title, entries) {
  const empty = 'Les fiches du musée seront disponibles prochainement.';
  return {
    title,
    html: entries.length ? '<ul class="listing">' + entries.map(({ id, title, year, sprite: file }) =>
      `<li>${file ? image(file) : ''}${year} · <a href="/expositions/${id}">${escapeHtml(title)}</a></li>`
    ).join('') + '</ul>' : `<p>${empty}</p>`,
    text: entries.length ? entries.flatMap(({ id, title, year }) =>
      [`${year} · ${title}`, `  /expositions/${id}`]
    ) : [empty]
  };
}

export function exhibit({ title, year, status, text, sprite: file, sources = [], images = [] }) {
  const label = status === 'historique' ? 'Historique' : 'Fictif';
  const illustrations = images.map(({ src, alt, credit }) =>
    `<figure class="exhibit-image"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}">
      ${credit ? `<figcaption>${escapeHtml(credit)}</figcaption>` : ''}</figure>`).join('');
  const references = sources.length ? `<section><h2>Sources</h2><ul>${sources.map(source =>
    `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.label)}</a></li>`).join('')}</ul></section>` : '';
  return {
    title,
    html: `${file ? `<div class="vitrine" aria-hidden="true">${image(file)}</div>` : ''}
      <p class="exhibit-meta">${year} · ${label}</p><p class="description">${escapeHtml(text)}</p>
      ${illustrations}${references}
      <p class="back-link"><a href="/musee">Revenir au musée</a></p>`,
    text: [`${year} · ${label}`, '', text,
      ...(images.length ? ['', 'Illustrations', ...images.map(({ alt, credit }) => credit ? `${alt} · ${credit}` : alt)] : []),
      ...(sources.length ?
      ['', 'Sources', ...sources.flatMap(source => [source.label, `  ${source.url}`])] : [])]
  };
}

const image = file => `<img src="/sprites/${file}" alt="" width="32" height="32">`;

export { museum, museumStatus } from './museum-view.js';

export function sendPage(res, page, status = 200) {
  if (res.locals.format === 'text') {
    const footer = page.title === 'Roberto' ? [] : ['', 'Accueil / · Catalogue /expositions · Chronologie /chronologie'];
    const lines = [page.title, '──────────────────────────────', ...page.text, ...footer];
    return res.status(status).type('text').send(lines.flatMap(line => line.split(/\r?\n/)).map(wrapTerminal).join('\n') + '\n');
  }
  const game = page.layout === 'game';
  const body = game
    ? `<main class="game-main"><h1 class="sr-only">${escapeHtml(page.title)}</h1>${page.html}</main>`
    : `<nav aria-label="Navigation principale">${links.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</nav>
  <main><h1>${escapeHtml(page.title)}</h1>${page.html}</main>`;
  return res.status(status).type('html').send(`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(page.title)}${page.title === 'Roberto' ? '' : ' · Roberto'}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body${game ? ' class="game-body"' : ''}>
  ${body}
</body>
</html>`);
}

export function errorPage(title, message) {
  return { title, html: `<p>${message}</p>`, text: [message] };
}


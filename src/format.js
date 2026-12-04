// The most specific matching media range determines the quality of a format.
function quality(accept, type) {
  const wildcard = type.split('/')[0] + '/*';
  let specificity = -1;
  let weight = 0;
  for (const range of accept.split(',')) {
    const [media, ...parameters] = range.toLowerCase().split(';').map(part => part.trim());
    const rank = ['*/*', wildcard, type].indexOf(media);
    if (rank < 0 || rank < specificity) continue;

    let value = 1;
    let matches = true;
    for (const parameter of parameters) {
      const [name, rawValue = ''] = parameter.split('=').map(part => part.trim());
      const unquoted = rawValue.replace(/^"([^"]*)"$/, '$1');
      if (name === 'q') {
        value = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(unquoted) ? Number(unquoted) : 0;
        break;
      }
      if (name !== 'charset' || unquoted !== 'utf-8') matches = false;
    }
    if (!matches) continue;
    weight = rank === specificity ? Math.max(weight, value) : value;
    specificity = rank;
  }
  return { weight, specificity };
}

export function negotiate(req, res, next) {
  const accept = req.get('Accept')?.trim() || '*/*';
  const html = quality(accept, 'text/html');
  const plain = quality(accept, 'text/plain');
  res.vary('Accept').vary('User-Agent');
  if (html.weight === 0 && plain.weight === 0) {
    return res.status(406).end();
  }
  const prefersText = /^curl(?:\/|\s|$)/i.test(req.get('User-Agent') ?? '');
  const preference = plain.weight - html.weight || plain.specificity - html.specificity;
  res.locals.format = preference > 0 || (preference === 0 && prefersText) ? 'text' : 'html';
  next();
}

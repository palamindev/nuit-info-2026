import { createHash } from 'node:crypto';

const kinds = ['stars', 'text', 'swap', 'search'];

export function activeAnomaly(state, exhibition, time, config) {
  if (!config || state.enquiryStartedAt === undefined) return null;
  const { firstDelaySeconds, spacingSeconds, durationSeconds } = config;
  const elapsed = time - state.enquiryStartedAt - firstDelaySeconds * 1000;
  if (elapsed < 0) return null;
  const slot = Math.floor(elapsed / (spacingSeconds * 1000));
  const until = state.enquiryStartedAt + (firstDelaySeconds + slot * spacingSeconds + durationSeconds) * 1000;
  if (time >= until || slot <= (state.enquiryClaimed ?? -1)) return null;
  const kind = kinds[slot % kinds.length];
  const anomaly = { kind, slot, remaining: until - time };
  if (kind === 'search' && (state.unlocked?.length ?? 0) < 2) return null;
  if (kind === 'swap') {
    const works = exhibition.works.filter(({ entry }) => entry.sprite);
    if (works.length < 2) return null;
    const hash = createHash('sha256').update(`${state.enquiryStartedAt}/${slot}`).digest();
    const first = works[hash.readUInt32LE(0) % works.length].entry;
    const alternatives = works.filter(({ entry }) => entry.sprite !== first.sprite);
    if (!alternatives.length) return null;
    const second = alternatives[hash.readUInt32LE(4) % alternatives.length].entry;
    anomaly.swap = [[first.id, second.sprite], [second.id, first.sprite]];
  }
  return anomaly;
}

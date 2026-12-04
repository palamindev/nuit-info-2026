// Horloge du musée : le temps de jeu avance pendant les heures d’ouverture seulement.
// À la fermeture, la journée suivante commence directement à l’ouverture : il n’y a pas de nuit.

export const defaultClock = { secondsPerGameHour: 30, openingHour: 8, closingHour: 18 };

// Date locale du début de partie, au format AAAA-MM-JJ : le premier jour du musée.
export function startDate(time) {
  const date = new Date(time);
  const pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function gameTime({ startedAt, startDate: first }, time, config = defaultClock) {
  const { secondsPerGameHour, openingHour, closingHour } = config;
  const minutes = Math.max(0, Math.floor((time - startedAt) / 1000 / secondsPerGameHour * 60));
  const dayLength = (closingHour - openingHour) * 60;
  const day = Math.floor(minutes / dayLength);
  const minuteOfDay = openingHour * 60 + minutes % dayLength;
  const [year, month, date] = first.split('-').map(Number);
  return { day, date: new Date(Date.UTC(year, month - 1, date + day)), hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 };
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatGameTime({ date, hour, minute }) {
  return { date: dateFormat.format(date), time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
}

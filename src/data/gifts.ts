export function christmasYear(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(date);
  const get = (key: string) => Number(parts.find(p => p.type === key)?.value);
  return get('month') === 12 && get('day') >= 25 ? get('year') : null;
}

export function nextGift(names: string[], drawn: string[]) {
  const remaining = names.filter(name => !drawn.includes(name));
  if (!remaining.length) return drawn;
  return [...drawn, remaining[Math.floor(Math.random() * remaining.length)]];
}

/** fog — Ezberci sis penceresi (SAF): en fazla `m` harf açık, FIFO. */

/**
 * `index` yuvasını açar; açık küme `m`'yi aşarsa **en eski** açık kapanır.
 * Aynı yuva tekrar açılırsa kuyruğun sonuna taşınır (en son açılan sayılır).
 */
export function openTile(
  open: readonly number[],
  index: number,
  m: number,
): number[] {
  const next = open.filter((i) => i !== index);
  next.push(index);
  while (next.length > Math.max(0, m)) next.shift();
  return next;
}

/**
 * Bütçe bittiğinde "kilitli yuva" (K16): kapalı ve yanlış kilit supabının
 * ulaşamayacağı (indeks > m) yuvalar. Supap `closedTiles(open)[0]` açar ve
 * 0..m içinde her zaman kapalı bir yuva vardır → supap hiç m'yi aşamaz.
 * `budgetLeft > 0` iken [] (dokunarak açılabilir).
 */
export function lockedTiles(
  open: readonly number[],
  length: number,
  windowM: number,
  budgetLeft: number,
): number[] {
  if (budgetLeft > 0) return [];
  const openSet = new Set(open);
  const out: number[] = [];
  for (let i = windowM + 1; i < length; i++) {
    if (!openSet.has(i)) out.push(i);
  }
  return out;
}

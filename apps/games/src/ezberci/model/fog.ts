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

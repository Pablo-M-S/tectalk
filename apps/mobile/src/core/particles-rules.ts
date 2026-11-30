/**
 * Partículas são liberadas uma por vez, na ordem do curso: a próxima só abre
 * quando a anterior foi marcada como memorizada.
 */
export function unlockedCount(order: string[], memorized: Set<string>): number {
  let index = 0;
  while (index < order.length && memorized.has(order[index])) index += 1;
  return Math.min(order.length, index + 1);
}

/** A partícula em estudo: a primeira liberada que ainda não foi memorizada. */
export function currentId(order: string[], memorized: Set<string>): string | null {
  const found = order.find((id) => !memorized.has(id));
  return found ?? null;
}

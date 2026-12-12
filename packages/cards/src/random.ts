/** Seeded random numbers (mulberry32). Pure: the state goes in and comes back out. */
export function nextRandom(state: number): [value: number, state: number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Fisher–Yates shuffle with the seeded generator. Returns a new array. */
export function shuffle<T>(items: readonly T[], state: number): [T[], number] {
  const result = [...items];
  let rng = state;
  for (let i = result.length - 1; i > 0; i--) {
    const [value, next] = nextRandom(rng);
    rng = next;
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return [result, rng];
}

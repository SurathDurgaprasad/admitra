// Scene planning and timing. Durations are allocated in half-second units with
// the largest-remainder method so they always add up exactly to the requested length.

export const MIN_SCENE_SEC = 2;
const WEIGHTS = { hook: 2, intro: 2, offer: 3, fact: 2.5, audience: 2, cta: 3 };

export function allocateDurations(weights, lengthSec, minSec = MIN_SCENE_SEC) {
  const units = Math.round(lengthSec * 2);
  const minUnits = minSec * 2;
  if (weights.length * minUnits > units) throw new Error(`cannot fit ${weights.length} scenes of ${minSec}s into ${lengthSec}s`);
  const spare = units - weights.length * minUnits;
  const totalW = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (spare * w) / totalW);
  const alloc = exact.map(Math.floor);
  let left = spare - alloc.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) alloc[order[k % order.length][1]]++;
  return alloc.map((u) => (u + minUnits) / 2);
}

/** Returns the scene skeleton: [{ index, type, factIndex?, durationSec, startSec, endSec }]. */
export function planScenes({ lengthSeconds, factCount }) {
  const maxScenes = Math.max(3, Math.floor(lengthSeconds / 4));
  const optional = [{ type: 'intro' }, ...Array.from({ length: factCount }, (_, i) => ({ type: 'fact', factIndex: i })), { type: 'audience' }];
  const chosen = optional.slice(0, Math.max(0, maxScenes - 3));
  const has = (t) => chosen.some((c) => c.type === t);
  const scenes = [
    { type: 'hook' },
    ...(has('intro') ? [{ type: 'intro' }] : []),
    { type: 'offer' },
    ...chosen.filter((c) => c.type === 'fact'),
    ...(has('audience') ? [{ type: 'audience' }] : []),
    { type: 'cta' },
  ];
  const durations = allocateDurations(scenes.map((s) => WEIGHTS[s.type]), lengthSeconds);
  let t = 0;
  return scenes.map((s, index) => {
    const startSec = t;
    t += durations[index];
    return { index, ...s, durationSec: durations[index], startSec, endSec: t };
  });
}

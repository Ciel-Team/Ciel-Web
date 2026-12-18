/** RBJ shelving filters with adjustable Q, as used by the Android tone control. */
export function shelfCoefficients(kind: 'low' | 'high', hz: number, db: number, q: number, sampleRate: number) {
  if (Math.abs(db) < .001) return { feedforward: [1, 0, 0], feedback: [1, 0, 0] };
  const a = Math.pow(10, db / 40);
  const w = 2 * Math.PI * Math.min(hz, sampleRate * .45) / sampleRate;
  const c = Math.cos(w), beta = Math.sqrt(a) * Math.sin(w) / q;
  const p = a + 1, m = a - 1;
  const b = kind === 'low'
    ? [a * (p - m * c + beta), 2 * a * (m - p * c), a * (p - m * c - beta)]
    : [a * (p + m * c + beta), -2 * a * (m + p * c), a * (p + m * c - beta)];
  const d = kind === 'low'
    ? [p + m * c + beta, -2 * (m + p * c), p + m * c - beta]
    : [p - m * c + beta, 2 * (m - p * c), p - m * c - beta];
  return { feedforward: b.map(v => v / d[0]!), feedback: d.map(v => v / d[0]!) };
}

/** Crossfade coefficient changes so dragging the tone bar stays click-free. */
export function createToneShelf(ctx: AudioContext, input: AudioNode, output: AudioNode, kind: 'low' | 'high', hz: number) {
  type Branch = { filter: IIRFilterNode; level: GainNode; timer?: ReturnType<typeof setTimeout> };
  const branches = new Set<Branch>();
  let active: Branch | undefined;
  let signature = '';
  function remove(branch: Branch) {
    if (!branches.delete(branch)) return;
    clearTimeout(branch.timer);
    input.disconnect(branch.filter); branch.filter.disconnect(); branch.level.disconnect();
  }
  function apply(db: number, q: number) {
    const next = db + ':' + q;
    if (next === signature) return;
    signature = next;
    const filter = new IIRFilterNode(ctx, shelfCoefficients(kind, hz, db, q, ctx.sampleRate));
    const level = new GainNode(ctx, { gain: active ? 0 : 1 });
    input.connect(filter); filter.connect(level); level.connect(output);
    const branch: Branch = { filter, level };
    branches.add(branch);
    if (active) {
      const old = active;
      old.level.gain.setTargetAtTime(0, ctx.currentTime, .008);
      level.gain.setTargetAtTime(1, ctx.currentTime, .008);
      old.timer = setTimeout(() => remove(old), 100);
    }
    active = branch;
  }
  apply(0, .5);
  return { apply, dispose: () => { for (const branch of branches) remove(branch); } };
}

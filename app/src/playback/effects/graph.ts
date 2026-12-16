import { effectsActive, useAudioEffects, type AudioEffects } from './settings';

export const EQ_FREQUENCIES = [60, 150, 400, 1000, 2500, 6000, 14000] as const;

/** Deterministic stereo room response, generated only when reverb is first used. */
export function roomImpulse(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.round(ctx.sampleRate * 1.7);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 12345;
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const t = i / ctx.sampleRate;
      data[i] = t < 0.012 ? 0 : ((seed / 0x100000000) * 2 - 1) * Math.exp(-4.5 * t);
    }
  }
  return buffer;
}

/** Connects the player's master output to a bypassable Web Audio effects chain. */
export function connectAudioEffects(ctx: AudioContext, source: AudioNode, destination: AudioNode): () => void {
  const eq = EQ_FREQUENCIES.map((frequency) => {
    const filter = ctx.createBiquadFilter();
    filter.type = frequency === EQ_FREQUENCIES[0] ? 'lowshelf' : frequency === EQ_FREQUENCIES[6] ? 'highshelf' : 'peaking';
    filter.frequency.value = Math.min(frequency, ctx.sampleRate * 0.45);
    filter.Q.value = 0.8;
    return filter;
  });
  const preamp = ctx.createGain();
  const panner = ctx.createStereoPanner();
  const oscillator = ctx.createOscillator();
  const depth = ctx.createGain();
  oscillator.connect(depth).connect(panner.pan);
  oscillator.start();
  const split = ctx.createChannelSplitter(2);
  const merge = ctx.createChannelMerger(2);
  const direct = ctx.createGain();
  const cross = [0, 1].map(() => {
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = 0.0003;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 700;
    const gain = ctx.createGain();
    return { delay, low, gain };
  });
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const room = ctx.createConvolver();
  const output = ctx.createGain();
  let wired = false;
  let impulseReady = false;

  const set = (param: AudioParam, value: number) => {
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, 0.025);
  };
  const apply = (s: AudioEffects) => {
    const active = effectsActive(s);
    if (active !== wired) {
      source.disconnect();
      if (active) source.connect(preamp).connect(eq[0]!);
      else source.connect(destination);
      wired = active;
    }
    eq.forEach((filter, i) => set(filter.gain, s.eqEnabled ? (s.eq[i] ?? 0) : 0));
    const boost = s.eqEnabled ? Math.max(0, ...s.eq) : 0;
    set(preamp.gain, Math.pow(10, -boost / 40));
    set(depth.gain, s.orbit ? s.orbitDepth : 0);
    set(oscillator.frequency, s.orbitHz);
    const amount = s.spatial ? s.spatialAmount * 0.45 : 0;
    set(direct.gain, 1 / (1 + amount));
    cross.forEach(({ gain }) => set(gain.gain, amount / (1 + amount)));
    if (s.reverb && !impulseReady) {
      room.buffer = roomImpulse(ctx);
      impulseReady = true;
    }
    set(dry.gain, 1);
    set(wet.gain, s.reverb ? s.reverbMix * 0.5 : 0);
  };
  source.connect(destination);
  eq.forEach((filter, i) => { if (i > 0) eq[i - 1]!.connect(filter); });
  eq[eq.length - 1]!.connect(panner).connect(split);
  panner.connect(direct).connect(output);
  split.connect(cross[0]!.delay, 0);
  split.connect(cross[1]!.delay, 1);
  cross.forEach(({ delay, low, gain }, i) => {
    delay.connect(low).connect(gain).connect(merge, 0, 1 - i);
  });
  merge.connect(output);
  output.connect(dry).connect(destination);
  output.connect(room).connect(wet).connect(destination);
  apply(useAudioEffects.getState());
  const unsubscribe = useAudioEffects.subscribe(apply);
  return () => {
    unsubscribe();
    oscillator.stop();
    source.disconnect();
    [ ...eq, preamp, panner, oscillator, depth, split, merge, direct, dry, wet, room, output,
      ...cross.flatMap(({ delay, low, gain }) => [delay, low, gain]) ].forEach((node) => node.disconnect());
  };
}

import { EQ_FREQUENCIES, type AudioLabSettings } from '@/state/audioLab';
import { createSpatialAudioGraph } from './spatialAudioGraph';
import { createReverbAudioGraph } from './reverbAudioGraph';

/** Apply equalization, spatial processing, 8D movement and room reverb to the shared mixer. */
export function createAudioLabGraph(ctx: AudioContext, input: AudioNode, output: AudioNode) {
  const headroom = new GainNode(ctx, { gain: 1 });
  input.connect(headroom);
  const bands = EQ_FREQUENCIES.map((frequency) => new BiquadFilterNode(ctx, {
    type: 'peaking', frequency: Math.min(frequency, ctx.sampleRate * .45), Q: 1, gain: 0,
  }));
  let previous: AudioNode = headroom;
  for (const band of bands) { previous.connect(band); previous = band; }
  const spatialOut = new GainNode(ctx);
  const spatial = createSpatialAudioGraph(ctx, previous, spatialOut);

  const split = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
  const merge = new ChannelMergerNode(ctx, { numberOfInputs: 2 });
  const left = new GainNode(ctx, { gain: 0 }), right = new GainNode(ctx, { gain: 0 });
  const orbit = new GainNode(ctx, { gain: 0 }), bypass = new GainNode(ctx, { gain: 1 });
  const reverbIn = new GainNode(ctx);
  spatialOut.connect(split); split.connect(left, 0); split.connect(right, 1);
  left.connect(merge, 0, 0); right.connect(merge, 0, 1);
  merge.connect(orbit); orbit.connect(reverbIn); spatialOut.connect(bypass); bypass.connect(reverbIn);
  const oscillator = new OscillatorNode(ctx, { type: 'sine', frequency: .15 });
  const depth = new GainNode(ctx, { gain: .85 });
  oscillator.connect(depth);
  const shapers = [0, 1].map((channel) => {
    const curve = Float32Array.from({ length: 1025 }, (_, i) => {
      const angle = (i / 1024) * Math.PI / 2;
      return channel === 0 ? Math.cos(angle) : Math.sin(angle);
    });
    return new WaveShaperNode(ctx, { curve, oversample: 'none' });
  });
  depth.connect(shapers[0]!); shapers[0]!.connect(left.gain);
  depth.connect(shapers[1]!); shapers[1]!.connect(right.gain);
  oscillator.start();
  const reverb = createReverbAudioGraph(ctx, reverbIn, output);
  function apply(settings: AudioLabSettings) {
    const smooth = (param: AudioParam, value: number) => param.setTargetAtTime(value, ctx.currentTime, .025);
    const gains = bands.map((_, i) => settings.equalizer ? (settings.bands[i] ?? 0) : 0);
    bands.forEach((band, i) => smooth(band.gain, gains[i]!));
    smooth(headroom.gain, Math.pow(10, -Math.max(0, ...gains) / 20));
    spatial.apply(settings);
    smooth(oscillator.frequency, settings.eightDSpeed);
    smooth(depth.gain, settings.eightDDepth);
    smooth(orbit.gain, settings.eightD ? 1 : 0);
    smooth(bypass.gain, settings.eightD ? 0 : 1);
    reverb.apply(settings);
  }
  function dispose() {
    oscillator.stop(); spatial.dispose(); reverb.dispose();
    input.disconnect(headroom);
    for (const node of [headroom, ...bands, spatialOut, split, merge, left, right, orbit, bypass,
      reverbIn, oscillator, depth, ...shapers]) node.disconnect();
  }
  return { apply, dispose };
}

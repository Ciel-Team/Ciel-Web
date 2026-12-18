import { afterEach, describe, expect, it, vi } from 'vitest';
import { audioLabEnabled, clampAmount, clampBand, DEFAULT_AUDIO_LAB, EQ_FREQUENCIES, flushAudioLabSettings, normalizeAudioLab, useAudioLab } from '@/state/audioLab';
import { createAudioLabGraph } from './audioLabGraph';
import { roomResponse } from './reverbAudioGraph';
import { createSpatialAudioGraph } from './spatialAudioGraph';

class Param {
  value = 0;
  setTargetAtTime(value: number) { this.value = value; }
}
class Node {
  static nodes: Node[] = [];
  gain = new Param(); pan = new Param(); frequency = new Param(); delayTime = new Param(); Q = new Param();
  connections: unknown[] = [];
  buffer: unknown;
  started = false;
  constructor(_ctx?: unknown, public options?: unknown) { Node.nodes.push(this); }
  connect(target: unknown) { this.connections.push(target); return target; }
  disconnect() { this.connections = []; }
  start() { this.started = true; }
  stop() { this.started = false; }
}

afterEach(() => { vi.unstubAllGlobals(); Node.nodes = []; });

describe('Audio Lab', () => {
  it('writes slider settings once after a burst of changes', () => {
    vi.useFakeTimers();
    const write = vi.fn();
    vi.stubGlobal('window', { localStorage: { setItem: write } });
    try {
      useAudioLab.getState().update({ reverbMix: .2 });
      useAudioLab.getState().update({ reverbMix: .4 });
      expect(useAudioLab.getState().reverbMix).toBe(.4);
      expect(write).not.toHaveBeenCalled();
      vi.advanceTimersByTime(300);
      expect(write).toHaveBeenCalledTimes(1);
    } finally { flushAudioLabSettings(); vi.useRealTimers(); }
  });
  it('coalesces spatial filter rebuilds while a slider is dragged', () => {
    vi.useFakeTimers();
    for (const name of ['GainNode', 'ChannelSplitterNode', 'ChannelMergerNode', 'IIRFilterNode']) vi.stubGlobal(name, Node);
    const ctx = { currentTime: 0, sampleRate: 44100 } as AudioContext;
    const graph = createSpatialAudioGraph(ctx, new Node() as unknown as AudioNode, new Node() as unknown as AudioNode);
    try {
      const settings = { ...DEFAULT_AUDIO_LAB, spatial: true, spatialMode: 'Crossfeed' as const };
      graph.apply(settings);
      const initial = Node.nodes.length;
      graph.apply({ ...settings, crossfeedCutoff: 800 });
      graph.apply({ ...settings, crossfeedCutoff: 900 });
      expect(Node.nodes).toHaveLength(initial);
      vi.advanceTimersByTime(150);
      expect(Node.nodes.length).toBeGreaterThan(initial);
    } finally { graph.dispose(); vi.useRealTimers(); }
  });
  it('clamps settings and persists valid controls', () => {
    expect(clampBand(99)).toBe(12);
    expect(clampBand(NaN)).toBe(0);
    expect(clampAmount(-1)).toBe(0);
    expect(audioLabEnabled(DEFAULT_AUDIO_LAB)).toBe(false);
    expect(audioLabEnabled({ ...DEFAULT_AUDIO_LAB, eightD: true })).toBe(true);
    expect(normalizeAudioLab({ eightDSpeed: 9, speakerAngle: -2, reverbMix: NaN }).eightDSpeed).toBe(.5);
    expect(normalizeAudioLab({ speakerAngle: -2 }).speakerAngle).toBe(5);
    expect(normalizeAudioLab({ reverbMix: NaN }).reverbMix).toBe(.5);
    useAudioLab.getState().update({ equalizer: true, bands: [99] });
    expect(useAudioLab.getState().bands).toEqual([12, 0, 0, 0, 0]);
    useAudioLab.getState().reset();
  });

  it('renders a stereo room response affected by size and damping', () => {
    const [left, right] = roomResponse(8000, .3, .2);
    expect(left.some((n) => n !== 0)).toBe(true);
    expect(left).not.toEqual(right);
    expect(left).not.toEqual(roomResponse(8000, .8, .7)[0]);
  });

  it('applies dynamic tilt, contour, focus and balance to the audio graph', () => {
    for (const name of ['GainNode', 'BiquadFilterNode', 'ConvolverNode', 'OscillatorNode', 'ChannelSplitterNode',
      'ChannelMergerNode', 'DelayNode', 'IIRFilterNode', 'WaveShaperNode']) vi.stubGlobal(name, Node);
    const ctx = { currentTime: 0, sampleRate: 44100 } as AudioContext;
    const graph = createAudioLabGraph(ctx, new Node() as unknown as AudioNode, new Node() as unknown as AudioNode);
    try {
      const initial = Node.nodes.filter(n => (n.options as { feedback?: number[] } | undefined)?.feedback);
      graph.apply({ ...DEFAULT_AUDIO_LAB, equalizer: true, toneX: 3, toneY: -2, toneFocused: true, balance: .4 });
      const shelves = Node.nodes.filter(n => (n.options as { feedback?: number[] } | undefined)?.feedback);
      expect(shelves.length).toBeGreaterThan(initial.length);
      const mid = Node.nodes.find(n => (n.options as { Q?: number } | undefined)?.Q === .7)!;
      expect(mid.gain.value).toBeCloseTo(-2.4);
      expect(mid.Q.value).toBe(2.2);
      expect(Node.nodes.some(n => Math.abs(n.gain.value - .6) < .001)).toBe(true);
    } finally { graph.dispose(); }
  });

  it('routes the EQ, spatial modes, orbit and room response to the output', async () => {
    for (const name of ['GainNode', 'BiquadFilterNode', 'ConvolverNode', 'OscillatorNode', 'ChannelSplitterNode',
      'ChannelMergerNode', 'DelayNode', 'IIRFilterNode', 'WaveShaperNode']) vi.stubGlobal(name, Node);
    const ctx = {
      currentTime: 0, sampleRate: 8000,
      createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    } as unknown as AudioContext;
    const input = new Node(), output = new Node();
    const graph = createAudioLabGraph(ctx, input as unknown as AudioNode, output as unknown as AudioNode);
    const settings = { ...DEFAULT_AUDIO_LAB, spatial: true, eightD: true, eightDSpeed: .3,
      reverb: true, equalizer: true, equalizerMode: 'Manual' as const, bands: [-3, 2, 0, 0, 0] };
    graph.apply(settings);
    graph.apply({ ...settings, spatialMode: 'Crossfeed' });
    graph.apply({ ...settings, spatialMode: 'Speakers' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const bands = Node.nodes.filter((node) => (node.options as { type?: string } | undefined)?.type === 'peaking');
    expect(bands).toHaveLength(EQ_FREQUENCIES.length + 1);
    expect(bands.slice(0, EQ_FREQUENCIES.length).map((node) => node.gain.value)).toEqual([-3, 2, 0, 0, 0]);
    expect(Node.nodes.some((node) => node.buffer !== undefined)).toBe(true);
    expect(Node.nodes.some((node) => node.connections.includes(output))).toBe(true);
    expect(Node.nodes.some((node) => node.started)).toBe(true);
    graph.dispose();
    expect(Node.nodes.some((node) => node.started)).toBe(false);
  });
});

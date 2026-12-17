/** A read-only tap on the shared Web Audio output. */
let analyser: AnalyserNode | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;

export function attachSpectrum(ctx: AudioContext, output: AudioNode): void {
  analyser?.disconnect();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.78;
  bins = new Uint8Array(analyser.frequencyBinCount);
  output.connect(analyser);
}

export function readSpectrum(): { bins: Uint8Array<ArrayBuffer>; sampleRate: number } | null {
  if (!analyser || !bins || analyser.context.state !== 'running') return null;
  analyser.getByteFrequencyData(bins);
  return { bins, sampleRate: analyser.context.sampleRate };
}

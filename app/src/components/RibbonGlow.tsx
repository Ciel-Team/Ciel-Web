import { useEffect, useRef } from 'react';
import { motionPreference } from '@/lib/motion';
import { type Accent, useCielPalette } from '@/state/cielPalette';

/** The ribbon's violet half, until the user picks their own accent (as on Android). */
const VIOLET = '#7b61ff';
/** Large canvases draw at most this many pixels across and are scaled up: the glow is soft. */
const MAX_WIDTH = 900;

/** The accent the ribbon's second colour takes, as 0–1 channels. */
export function ribbonTint(accent: Accent): [number, number, number] {
  const hex = accent === 'neutral' ? VIOLET : accent;
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

/**
 * Ribbon Glow (Originkit), "Glacier": Android's LiveMotion shader, line for line in GLSL.
 * 84 folded layers of cyan-to-violet light.
 */
const FRAGMENT = `precision highp float;
uniform vec2 resolution;
uniform float time;
uniform vec3 C2;
const float GAIN = 0.62;
const vec2 CENTRE = vec2(-0.62, 0.24);
const float TILT = 0.6;
const float ZOOM = 1.05;
const float THETA = 2.13;
const float SHEAR = 0.963;
const float SHRINK = 0.953;
const vec2 WARP_FREQ = vec2(0.42, 2.4);
const vec2 WARP_AMP = vec2(0.13, 0.027);
const vec2 ASPECT = vec2(2.1, 0.17);
const float OFFSET = 0.36;
const float GLOW = 0.0021;
const float SOFT = 0.0019;
const float FALLOFF = 0.37;
const float PHASE = 12.0;
const float CYCLE = 0.16;
const float HUE_TRAVEL = 2.0;
const float ANGLE = -3.14159265;
const vec3 C1 = vec3(0.1843, 0.8275, 0.9490);
const vec3 BG = vec3(0.0431, 0.0392, 0.0627);

mat2 rot(float a) { float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }

void main() {
  vec2 R = resolution;
  vec2 pos = (gl_FragCoord.xy - 0.5 * R) / R.y;
  pos = rot(ANGLE) * pos;
  float t = time * 0.49 + PHASE;
  float breath = (-sin(time * 0.735) + sin(time * 0.49 + 1.0)) * 0.25 + 0.5;
  vec2 u = rot(TILT) * ((pos - CENTRE) * (ZOOM - breath * 0.085));
  mat2 fold = mat2(cos(THETA), sin(THETA), -SHEAR, cos(THETA));
  vec3 col = vec3(0.0);
  for (int n = 1; n <= 84; n++) {
    float i = float(n);
    u.x -= sin(u.y * WARP_FREQ.x + t + i * 0.007) * WARP_AMP.x;
    u.y -= sin(u.x * WARP_FREQ.y - t + i * 0.02) * WARP_AMP.y;
    u = fold * u * SHRINK;
    vec2 q = (u - vec2(OFFSET + breath * 0.1, 0.0)) * ASPECT;
    float g = GLOW / (dot(q, q) + SOFT) * (0.25 + breath * 0.4);
    float r = length(u);
    float k = sin(i * CYCLE + t * 1.2 + r * HUE_TRAVEL) * 0.5 + 0.5;
    col += g * mix(C1, C2, k) * (0.62 + 0.5 * k) * exp2(-r * FALLOFF);
  }
  vec3 x = max(col * GAIN, 0.0);
  col = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.85, 0.92, 0.98));
  col *= 1.0 - smoothstep(0.5, 1.6, length(pos)) * 0.07;
  col = BG + col * (1.0 - BG);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

function program(gl: WebGLRenderingContext): WebGLProgram | null {
  const made = gl.createProgram();
  if (!made) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.bindAttribLocation(made, 0, 'p');
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

function webgl(canvas: HTMLCanvasElement): WebGLRenderingContext | null {
  try { return canvas.getContext('webgl', { alpha: false, antialias: false }); } catch { return null; }
}

/**
 * Android's live motion, behind the welcome and each Replay card. Still under Reduce motion,
 * paused while out of sight; without WebGL the dark backing colour shows instead.
 */
// shortcut: one WebGL context per canvas (a handful of Replay cards); share one canvas if Chromium's ~16-context limit is reached.
export function RibbonGlow({ className = '' }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const accent = useCielPalette((s) => s.accent);
  const tint = useRef(ribbonTint(accent));
  const redraw = useRef<() => void>(() => {});
  tint.current = ribbonTint(accent);
  useEffect(() => redraw.current(), [accent]);

  useEffect(() => {
    // A canvas per mount: a context given up on unmount can't come back on the same canvas.
    const host = hostRef.current;
    const canvas = document.createElement('canvas');
    canvas.className = 'block size-full';
    const gl = webgl(canvas);
    const made = gl && program(gl);
    if (!host || !gl || !made) return;
    host.append(canvas);
    gl.useProgram(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const resolution = gl.getUniformLocation(made, 'resolution');
    const time = gl.getUniformLocation(made, 'time');
    const color = gl.getUniformLocation(made, 'C2');

    let seconds = 0, last = 0, frame = 0, inView = true;
    const draw = () => {
      const scale = Math.min(window.devicePixelRatio || 1, MAX_WIDTH / Math.max(canvas.clientWidth, 1));
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
      gl.uniform1f(time, seconds);
      gl.uniform3f(color, ...tint.current);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tick = (now: number) => {
      frame = 0;
      // Elapsed time, not frames, so fast screens don't run double speed.
      seconds += Math.min((now - last) / 1000, 0.1);
      last = now;
      draw();
      play();
    };
    function play() {
      if (frame || !inView || motionPreference.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const sync = () => { stop(); draw(); play(); };
    redraw.current = () => { if (!frame) draw(); };
    const sight = new IntersectionObserver(([entry]) => { inView = entry?.isIntersecting ?? true; sync(); });
    const size = new ResizeObserver(() => { if (!frame) draw(); });
    sight.observe(canvas);
    size.observe(canvas);
    motionPreference.addEventListener('change', sync);
    canvas.addEventListener('webglcontextlost', stop);
    sync();
    return () => {
      stop();
      sight.disconnect();
      size.disconnect();
      motionPreference.removeEventListener('change', sync);
      canvas.removeEventListener('webglcontextlost', stop);
      redraw.current = () => {};
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className={`pointer-events-none overflow-hidden bg-[#02040a] ${className}`} />;
}

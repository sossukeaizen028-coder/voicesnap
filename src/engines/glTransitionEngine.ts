import transitions from 'gl-transitions';
import type { Transition } from 'gl-transitions';
import type { TransitionType } from '../types/studio';

const SHADER_MAPPING: Record<TransitionType, { glName: string; params: Record<string, number | boolean | number[]> }> = {
  fade: { glName: 'fade', params: {} },
  'cross-dissolve': { glName: 'fade', params: {} },
  'luma-wipe': { glName: 'luma', params: {} },
  'swipe-up': { glName: 'directionalwipe', params: { direction: [0, -1], smoothness: 0.25 } },
  'swipe-down': { glName: 'directionalwipe', params: { direction: [0, 1], smoothness: 0.25 } },
  'cube-3d': { glName: 'cube', params: { persp: 0.7, unzoom: 0.3, reflection: 0.4, floating: 3.0 } },
  'zoom-blur': { glName: 'CrossZoom', params: { strength: 0.4 } },
  'focus-pull': { glName: 'ZoomInCircles', params: {} },
  'whip-pan': { glName: 'Directional', params: { direction: [1, 0] } },
  glitch: { glName: 'GlitchDisplace', params: {} },
  'flash-zoom-beat': { glName: 'DreamyZoom', params: { rotation: 4.5, scale: 1.25 } },
  'whip-orbit-3d': { glName: 'crosswarp', params: {} },
  'rgb-fan-cascade': { glName: 'Mosaic', params: { endx: 2, endy: -1 } },
};

export function resolveGlTransition(type: TransitionType): {
  shader: Transition;
  params: Record<string, number | boolean | number[]>;
} {
  const entry = SHADER_MAPPING[type] ?? SHADER_MAPPING.fade;
  const list = Array.isArray(transitions) ? transitions : [];
  const found =
    list.find((t) => t.name.toLowerCase() === entry.glName.toLowerCase()) ??
    list.find((t) => t.name === 'fade') ??
    ({
      name: 'fade',
      author: 'gre',
      license: 'MIT',
      glsl: 'vec4 transition (vec2 uv) { return mix(getFromColor(uv), getToColor(uv), progress); }',
      defaultParams: {},
      paramsTypes: {},
    } as unknown as Transition);
  return {
    shader: found,
    params: { ...(found.defaultParams ?? {}), ...entry.params },
  };
}

export function getAvailableGlTransitionNames(): string[] {
  return Array.isArray(transitions) ? transitions.map((t) => t.name) : [];
}

/**
 * Pure WebGL GL-Transition single-frame renderer used by both live PreviewMonitor
 * and offline Canvas/WebCodecs export frames.
 */
export function renderGlTransitionToCanvas(
  canvas: HTMLCanvasElement,
  fromSource: HTMLImageElement | HTMLCanvasElement,
  toSource: HTMLImageElement | HTMLCanvasElement,
  transitionType: TransitionType,
  progress: number
): boolean {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: true });
  if (!gl) return false;

  const { shader, params } = resolveGlTransition(transitionType);
  const clampedProgress = Math.max(0, Math.min(1, progress));

  const vertSrc = `
    attribute vec2 position;
    varying vec2 _uv;
    void main() {
      gl_Position = vec4(position, 0.0, 1.0);
      _uv = vec2(0.5, 0.5) * (position + vec2(1.0, 1.0));
    }
  `;

  const uniformDecls = Object.entries(shader.paramsTypes ?? {})
    .map(([key, pType]) => `uniform ${pType} ${key};`)
    .join('\n');

  const fragSrc = `
    precision mediump float;
    varying vec2 _uv;
    uniform sampler2D from;
    uniform sampler2D to;
    uniform float progress;
    uniform float ratio;
    ${uniformDecls}
    vec4 getFromColor(vec2 uv) { return texture2D(from, vec2(uv.x, 1.0 - uv.y)); }
    vec4 getToColor(vec2 uv) { return texture2D(to, vec2(uv.x, 1.0 - uv.y)); }
    ${shader.glsl}
    void main() {
      gl_FragColor = transition(_uv);
    }
  `;

  const compile = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  };

  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return false;

  const prog = gl.createProgram();
  if (!prog) return false;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const posLoc = gl.getAttribLocation(prog, 'position');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uploadTex = (img: HTMLImageElement | HTMLCanvasElement, unit: number) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    return tex;
  };

  const texFrom = uploadTex(fromSource, 0);
  const texTo = uploadTex(toSource, 1);

  gl.uniform1i(gl.getUniformLocation(prog, 'from'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'to'), 1);
  gl.uniform1f(gl.getUniformLocation(prog, 'progress'), clampedProgress);
  gl.uniform1f(gl.getUniformLocation(prog, 'ratio'), canvas.width / Math.max(1, canvas.height));

  Object.entries(params).forEach(([key, val]) => {
    const loc = gl.getUniformLocation(prog, key);
    if (!loc) return;
    if (typeof val === 'number') gl.uniform1f(loc, val);
    else if (typeof val === 'boolean') gl.uniform1i(loc, val ? 1 : 0);
    else if (Array.isArray(val) && val.length === 2) gl.uniform2f(loc, val[0], val[1]);
    else if (Array.isArray(val) && val.length === 3) gl.uniform3f(loc, val[0], val[1], val[2]);
    else if (Array.isArray(val) && val.length === 4) gl.uniform4f(loc, val[0], val[1], val[2], val[3]);
  });

  gl.drawArrays(gl.TRIANGLES, 0, 6);

  gl.deleteTexture(texFrom);
  gl.deleteTexture(texTo);
  gl.deleteBuffer(buf);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  gl.deleteProgram(prog);
  return true;
}

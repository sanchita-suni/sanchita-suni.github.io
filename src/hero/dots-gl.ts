// WebGL point renderer for the dot portrait (plain shaders, no library).
// Canvas 2D handles ~14k dots fine at 1x, but at devicePixelRatio 2 rasterising that many
// anti-aliased circles drops well below 60 fps on integrated GPUs. One draw call of
// GL points does the same work in well under a millisecond.

const VERT = `
attribute float aX;
attribute float aY;
attribute vec3 aStyle; // radius (css px), alpha, colour index
uniform vec2 uView;    // css px
uniform float uDpr;
uniform float uScale;
varying float vR;
varying float vA;
varying float vC;
void main() {
  vec2 clip = vec2(aX / uView.x * 2.0 - 1.0, 1.0 - aY / uView.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vR = aStyle.x * uDpr * uScale;   // radius in device px
  vA = aStyle.y;
  vC = aStyle.z;
  gl_PointSize = vR * 2.0 + 2.0;   // +2 for the anti-aliased rim
}`;

const FRAG = `
precision mediump float;
uniform vec3 uGold;
uniform vec3 uRose;
uniform float uAlpha;
varying float vR;
varying float vA;
varying float vC;
void main() {
  float size = vR * 2.0 + 2.0;
  float d = length(gl_PointCoord - 0.5) * size;
  float cover = clamp(vR + 0.5 - d, 0.0, 1.0);
  float a = cover * vA * uAlpha;
  if (a <= 0.0) discard;
  vec3 c = mix(uGold, uRose, vC);
  gl_FragColor = vec4(c * a, a);
}`;

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}

export class GLDots {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private bx: WebGLBuffer;
  private by: WebGLBuffer;
  private bs: WebGLBuffer;
  private loc: Record<string, number>;
  private uni: Record<string, WebGLUniformLocation | null>;
  private count = 0;
  lost = false;

  static create(canvas: HTMLCanvasElement, gold: string, rose: string): GLDots | null {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;
    try {
      return new GLDots(canvas, gl, gold, rose);
    } catch {
      return null;
    }
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, gold: string, rose: string) {
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
    this.prog = prog;
    gl.useProgram(prog);

    this.loc = {
      aX: gl.getAttribLocation(prog, 'aX'),
      aY: gl.getAttribLocation(prog, 'aY'),
      aStyle: gl.getAttribLocation(prog, 'aStyle'),
    };
    this.uni = Object.fromEntries(
      ['uView', 'uDpr', 'uScale', 'uGold', 'uRose', 'uAlpha'].map((n) => [n, gl.getUniformLocation(prog, n)]),
    );
    this.bx = gl.createBuffer()!;
    this.by = gl.createBuffer()!;
    this.bs = gl.createBuffer()!;

    gl.uniform3fv(this.uni.uGold, hexToRgb(gold));
    gl.uniform3fv(this.uni.uRose, hexToRgb(rose));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
  }

  /** Upload per-dot style: radius (css px), alpha, colour (0 gold, 1 rose). */
  setStyles(styles: Float32Array, count: number): void {
    const { gl } = this;
    this.count = count;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bs);
    gl.bufferData(gl.ARRAY_BUFFER, styles, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bx);
    gl.bufferData(gl.ARRAY_BUFFER, count * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.by);
    gl.bufferData(gl.ARRAY_BUFFER, count * 4, gl.DYNAMIC_DRAW);
  }

  draw(x: Float32Array, y: Float32Array, cssW: number, cssH: number, dpr: number, alpha: number, scale: number): void {
    const { gl, loc, uni } = this;
    if (this.lost) return;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (alpha <= 0.001 || !this.count) return;
    gl.useProgram(this.prog);
    gl.uniform2f(uni.uView, cssW, cssH);
    gl.uniform1f(uni.uDpr, dpr);
    gl.uniform1f(uni.uScale, scale);
    gl.uniform1f(uni.uAlpha, alpha);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.bx);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, x);
    gl.enableVertexAttribArray(loc.aX);
    gl.vertexAttribPointer(loc.aX, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.by);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, y);
    gl.enableVertexAttribArray(loc.aY);
    gl.vertexAttribPointer(loc.aY, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.bs);
    gl.enableVertexAttribArray(loc.aStyle);
    gl.vertexAttribPointer(loc.aStyle, 3, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.POINTS, 0, this.count);
  }

  clear(): void {
    if (this.lost) return;
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  /** Free GPU memory once the intro is over. */
  dispose(): void {
    const ext = this.gl.getExtension('WEBGL_lose_context');
    ext?.loseContext();
  }
}

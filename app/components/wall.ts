
import { boundsOf, toPath, type Ink } from "@/lib/ink";

export type Scene =
  | { kind: "name" }
  | { kind: "say"; lines: string[] }
  | { kind: "sign"; lines: string[]; color: string }
  | { kind: "logo"; image: HTMLImageElement; color: string }
  | { kind: "photo"; image: HTMLImageElement; y: number }
  | { kind: "ink"; inks: Ink[] }
  | { kind: "flood"; color: string };

type Point = { x: number; y: number };

const vertex = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0., 1.); }`;

const light = `#version 300 es
precision highp float;
uniform sampler2D scene; // left half: rgb colour, a opening; right half: smoke
uniform vec2 grid;
uniform float t, voice;
uniform vec3 hand;
out vec4 o;
float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float drift(vec2 p) {
  float s = 0., a = .55;
  for (int i = 0; i < 3; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.3; a *= .5; }
  return s;
}
vec3 ring(float h) {
  vec3 c[6] = vec3[6](vec3(.19, .38, 1.), vec3(.14, .83, .88), vec3(.51, .82, .23), vec3(1., .82, .12), vec3(1., .29, .18), vec3(1., .11, .66));
  h = fract(h) * 6.; int i = int(h);
  return mix(c[i], c[(i + 1) % 6], smoothstep(.25, .75, fract(h)));
}
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(scene, cell, 0);
  float show = texelFetch(scene, cell + ivec2(int(grid.x), 0), 0).r;
  vec2 p = (vec2(cell) + .5 - grid * .5) / min(grid.x, grid.y);

  vec2 bend = vec2(drift(p * 1.3 + t * .021), drift(p * 1.3 + 40. - t * .017));
  float body = drift(p * 1.1 + bend * 2.2 + vec2(-t * .02, t * .032));
  float smoke = smoothstep(.3, .62, body);
  vec3 c = ring(drift(p * .7 + bend * .6 + 11.) * 1.9 + t * .008);

  vec2 d = vec2(cell) - hand.xy;
  float held = hand.z * exp(-dot(d, d) / 90.);
  float ripple = voice * (.5 + .5 * sin(length(p) * 22. - t * 14.));

  float open = min(.9, .1 + smoke * .56 + held * .34 + ripple * .4) * show;
  vec3 col = mix(vec3(.1), c, clamp(smoke * 1.3 + held * .6 + ripple * .5, 0., 1.));

  float own = s.a;
  if (own > .4 && own < .97) own = clamp(own + (body - .5) * .22 + held * .1 - ripple * .3, 0., .96);
  float k = smoothstep(.08, .3, s.a) * step(open * .6, own);
  col = mix(col, mix(s.rgb, s.rgb * (.55 + .6 * c), .32 * show), max(k, 1. - show));
  o = vec4(col, max(open, own));
}`;

const holes = `#version 300 es
precision highp float;
uniform sampler2D cells;
uniform float pitch, tall;
out vec4 o;
void main() {
  vec2 at = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / pitch, off = abs(fract(at) - .5);
  vec4 c = texelFetch(cells, ivec2(at), 0);
  float soft = .5 / pitch, reach = c.a > .985 ? 1. : c.a * .5;
  o = vec4(c.rgb * (1. - smoothstep(reach - soft, reach + soft, max(off.x, off.y))), 1.);
}`;

const CHANNELS = 5; // r, g, b, opening, smoke
const STARTS = [40, 200, 340, 380];

export class HoleWall {
  private light!: WebGLProgram;
  private holes!: WebGLProgram;
  private sceneTex!: WebGLTexture;
  private cellTex!: WebGLTexture;
  private target!: WebGLFramebuffer;
  private at = new Map<string, WebGLUniformLocation | null>();

  private cols = 0;
  private rows = 0;
  private pitch = 8; // device pixels
  private dpr = 1;
  private now = new Float32Array(0);
  private goal = new Float32Array(0);
  private wait = new Float32Array(0);
  private order = new Float32Array(0); // seconds until the pen arrives
  private bytes = new Uint8Array(0);
  private scene: Scene = { kind: "name" };
  private settled = true;

  private pad = document.createElement("canvas");
  private pen = this.pad.getContext("2d", { willReadFrequently: true })!;

  private frame = 0;
  private last = 0;
  private t = STARTS[Math.floor(Math.random() * STARTS.length)];
  private hand = { x: 0, y: 0, on: 0, wants: 0 };
  private family: string;
  private calm = matchMedia("(prefers-reduced-motion: reduce)");
  private stop = new AbortController();
  // 0 to 1
  voice: (() => number) | null = null;

  // null when webgl2 is unavailable
  static hang(canvas: HTMLCanvasElement, name: HTMLElement, links: HTMLElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    return gl ? new HoleWall(gl, canvas, name, links) : null;
  }

  private constructor(
    private gl: WebGL2RenderingContext,
    private canvas: HTMLCanvasElement,
    private name: HTMLElement,
    private links: HTMLElement,
  ) {
    this.family = getComputedStyle(name).fontFamily;
    this.setup();
    this.measure();
    const signal = this.stop.signal;
    addEventListener("resize", () => this.measure(), { signal });
    addEventListener("pointermove", (e) => this.reach(e, 1), { signal });
    addEventListener("pointerdown", (e) => this.reach(e, 1.5), { signal });
    addEventListener("pointerup", (e) => (this.hand.wants = e.pointerType === "mouse" ? 1 : 0), { signal });
    addEventListener("pointercancel", () => (this.hand.wants = 0), { signal });
    document.documentElement.addEventListener("pointerleave", () => (this.hand.wants = 0), { signal });
    document.addEventListener("visibilitychange", () => this.wake(), { signal });
    this.calm.addEventListener("change", () => this.wake(), { signal });
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal });
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.setup();
        this.measure();
      },
      { signal },
    );
  }

  takeDown() {
    this.stop.abort();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  play(scene: Scene, from?: Point) {
    this.scene = scene;
    this.compose();
    const { cols, rows, wait } = this;
    const cx = from ? (from.x * this.dpr) / this.pitch : cols / 2;
    const cy = from ? (from.y * this.dpr) / this.pitch : rows / 2;
    const span = scene.kind === "flood" ? 0.24 : 0.38;
    const far = Math.hypot(cols, rows);
    for (let y = 0, i = 0; y < rows; y++)
      for (let x = 0; x < cols; x++, i++)
        wait[i] = this.calm.matches ? 0 : (Math.hypot(x - cx, y - cy) / far) * span + Math.random() * 0.06;
    if (scene.kind === "ink" && !this.calm.matches) wait.set(this.order);
    this.settled = false;
    this.wake();
  }

  private reach(e: PointerEvent, wants: number) {
    if (this.calm.matches) return;
    this.hand.x = (e.clientX * this.dpr) / this.pitch;
    this.hand.y = (e.clientY * this.dpr) / this.pitch;
    this.hand.wants = wants;
  }

  private setup() {
    const gl = this.gl;
    const make = (source: string) => {
      const program = gl.createProgram()!;
      for (const [type, text] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, source],
      ] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.bindAttribLocation(program, 0, "at");
      gl.linkProgram(program);
      return program;
    };
    const texture = () => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    this.light = make(light);
    this.holes = make(holes);
    for (const n of ["grid", "t", "voice", "hand"]) this.at.set(n, gl.getUniformLocation(this.light, n));
    for (const n of ["pitch", "tall"]) this.at.set(n, gl.getUniformLocation(this.holes, n));
    this.sceneTex = texture();
    this.cellTex = texture();
    this.target = gl.createFramebuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  private measure() {
    const { gl, canvas } = this;
    const { width, height } = canvas.getBoundingClientRect();
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * this.dpr));
    canvas.height = Math.max(1, Math.round(height * this.dpr));
    this.pitch = Math.round(Math.min(13, Math.max(5.5, width / 170)) * this.dpr);
    this.cols = Math.ceil(canvas.width / this.pitch);
    this.rows = Math.ceil(canvas.height / this.pitch);
    const n = this.cols * this.rows;
    const first = !this.now.length;
    this.now = new Float32Array(n * CHANNELS);
    this.goal = new Float32Array(n * CHANNELS);
    this.wait = new Float32Array(n);
    this.order = new Float32Array(n);
    this.bytes = new Uint8Array(n * 8);
    this.pad.width = this.cols;
    this.pad.height = this.rows;
    gl.bindTexture(gl.TEXTURE_2D, this.cellTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cellTex, 0);
    if (first) return;
    this.compose();
    this.now.set(this.goal);
    this.settled = false;
    this.wake();
  }

  private compose() {
    const { cols, rows, goal, pen, scene } = this;
    const scale = this.dpr / this.pitch;
    const floor = this.links.getBoundingClientRect().top * scale;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, cols, rows);
    pen.fillStyle = "#fff";

    if (scene.kind === "name") this.writeName(scale);
    else if (scene.kind === "say" || scene.kind === "sign") this.write(scene.lines, floor);
    else if (scene.kind === "logo") {
      const { naturalWidth: w, naturalHeight: h } = scene.image;
      const fit = Math.min((cols * 0.8) / w, (floor * 0.8) / h);
      pen.drawImage(scene.image, (cols - w * fit) / 2, (floor - h * fit) / 2, w * fit, h * fit);
    } else if (scene.kind === "photo") {
      const { naturalWidth: w, naturalHeight: h } = scene.image;
      const fit = Math.max(cols / w, floor / h);
      pen.drawImage(scene.image, (cols - w * fit) / 2, (floor - h * fit) * scene.y, w * fit, h * fit);
    } else if (scene.kind === "ink") this.sign(scene.inks, floor);
    const px = pen.getImageData(0, 0, cols, rows).data;
    const flat = "color" in scene ? rgb(scene.color) : [1, 1, 1];

    for (let y = 0, i = 0; y < rows; y++) {
      const above = Math.min(1, Math.max(0, (floor - y) / 9));
      const hush = above * above * (3 - 2 * above);
      for (let x = 0; x < cols; x++, i++) {
        const g = i * CHANNELS;
        const p = i * 4;
        let [red, green, blue] = flat;
        let open = 0;
        let smoke = 0;
        if (scene.kind === "flood") open = 1;
        else if (scene.kind === "sign" || scene.kind === "logo") open = (0.86 - 0.8 * (px[p + 3] / 255)) * hush;
        else if (scene.kind === "photo") {
          const r = px[p] / 255;
          const gr = px[p + 1] / 255;
          const b = px[p + 2] / 255;
          const top = Math.max(r, gr, b, 0.02);
          const lift = Math.pow(top, 0.55) / top;
          red = r * lift;
          green = gr * lift;
          blue = b * lift;
          open = (0.12 + 0.82 * Math.pow(0.3 * r + 0.59 * gr + 0.11 * b, 0.75)) * (0.22 + 0.78 * hush);
        } else {
          open = (px[p + 3] / 255) * 0.88;
          smoke = scene.kind === "ink" ? px[p + 3] / 255 : 0.14 + 0.86 * hush;
        }
        goal[g] = red;
        goal[g + 1] = green;
        goal[g + 2] = blue;
        goal[g + 3] = open;
        goal[g + 4] = smoke;
      }
    }
  }

  private writeName(scale: number) {
    const { pen } = this;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.font = `${getComputedStyle(this.name).fontSize} ${this.family}`;
    pen.textAlign = "left";
    pen.textBaseline = "alphabetic";
    for (const part of this.name.querySelectorAll("[data-part]")) {
      const range = document.createRange();
      range.selectNodeContents(part);
      const box = range.getBoundingClientRect();
      const text = part.textContent!;
      pen.fillText(text, box.left, box.top + pen.measureText(text).fontBoundingBoxAscent);
    }
  }

  private write(lines: string[], floor: number) {
    const { pen, cols } = this;
    pen.font = `100px ${this.family}`;
    pen.textAlign = "left";
    pen.textBaseline = "alphabetic";
    const gap = 9;
    const ink = lines.map((line) => {
      const m = pen.measureText(line);
      return {
        line,
        left: m.actualBoundingBoxLeft,
        wide: m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
        up: m.actualBoundingBoxAscent,
        tall: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
      };
    });
    const wide = Math.max(1, ...ink.map((k) => k.wide));
    const tall = Math.max(1, ink.reduce((sum, k) => sum + k.tall, gap * (lines.length - 1)));
    const size = Math.min((cols * 0.92) / wide, (floor * 0.8) / tall);
    let y = (floor - tall * size) / 2;
    pen.font = `${100 * size}px ${this.family}`;
    for (const k of ink) {
      pen.fillText(k.line, (cols - k.wide * size) / 2 + k.left * size, y + k.up * size);
      y += (k.tall + gap) * size;
    }
  }

  private sign(inks: Ink[], floor: number) {
    const { pen, cols, rows, order } = this;
    const { gap, lines } = arrange(inks.map(frame), cols * 0.92, floor * 0.84);
    const most = cols / 40;
    let top = (floor - lines.reduce((sum, l) => sum + l.tall, gap * (lines.length - 1))) / 2;
    let n = 0;

    pen.strokeStyle = "#fff";
    pen.lineCap = pen.lineJoin = "round";
    order.fill(0);
    for (const { boxes, tall, wide } of lines) {
      let left = (cols - wide) / 2;
      for (const box of boxes) {
        const ink = inks[n];
        const thick = Math.max(1.5, Math.min(most, tall / 11));
        const reach = Math.ceil(thick / 2 + 1);
        const fit = (tall - thick) / box.height;
        const dx = left + thick / 2 - box.x * fit;
        const dy = top + thick / 2 - box.y * fit;
        pen.setTransform(fit, 0, 0, fit, dx, dy);
        pen.lineWidth = thick / fit;
        for (const stroke of ink) pen.stroke(new Path2D(toPath(stroke)));

        const points = ink.flatMap((s) => s.flatMap((_, i) => (i % 2 ? [] : [[s[i], s[i + 1], i ? s[i - 2] : s[i], i ? s[i - 1] : s[i + 1]]])));
        const total = points.reduce((sum, [x, y, px, py]) => sum + Math.hypot(x - px, y - py), 0) || 1;
        const time = Math.min(1.5, Math.max(0.5, total / 700)) / Math.sqrt(inks.length);
        const start = 0.3 + n * 0.11;
        let gone = 0;
        for (const [x, y, px, py] of points) {
          const long = Math.hypot(x - px, y - py);
          const steps = Math.max(1, Math.ceil(long * fit));
          for (let k = 1; k <= steps; k++) {
            const cx = Math.round((px + ((x - px) * k) / steps) * fit + dx);
            const cy = Math.round((py + ((y - py) * k) / steps) * fit + dy);
            const at = start + ((gone + (long * k) / steps) / total) * time;
            for (let v = Math.max(0, cy - reach); v <= Math.min(rows - 1, cy + reach); v++)
              for (let u = Math.max(0, cx - reach); u <= Math.min(cols - 1, cx + reach); u++) order[v * cols + u] ||= at;
          }
          gone += long;
        }
        left += (box.width / box.height) * tall + gap;
        n++;
      }
      top += tall + gap;
    }
  }

  private wake() {
    if (this.frame || this.stop.signal.aborted || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (ms: number) => {
    this.frame = 0;
    const dt = Math.min(0.05, Math.max(0, (ms - this.last) / 1000));
    this.last = ms;
    const calm = this.calm.matches;
    if (!calm) this.t += dt;
    if (!this.settled) this.ease(dt);
    this.hand.on += ((calm ? 0 : this.hand.wants) - this.hand.on) * (1 - Math.exp(-dt * 7));
    this.draw();
    if (document.hidden || (calm && this.settled)) return;
    this.frame = requestAnimationFrame(this.tick);
  };

  private ease(dt: number) {
    const { now, goal, wait, bytes, cols, rows, gl } = this;
    const inking = this.scene.kind === "ink";
    const step = 1 - Math.exp(-dt * (this.scene.kind === "flood" || inking ? 16 : 10));
    let moving = false;
    for (let y = 0, i = 0; y < rows; y++)
      for (let x = 0; x < cols; x++, i++) {
        const g = i * CHANNELS;
        if (wait[i] > 0) {
          wait[i] -= dt;
          if (inking) for (let c = 3; c < CHANNELS; c++) now[g + c] *= 1 - step;
          moving = true;
        } else
          for (let c = 0; c < CHANNELS; c++) {
            const d = goal[g + c] - now[g + c];
            if (Math.abs(d) < 0.004) now[g + c] = goal[g + c];
            else {
              now[g + c] += d * step;
              moving = true;
            }
          }
        const left = (y * cols * 2 + x) * 4;
        for (let c = 0; c < 4; c++) bytes[left + c] = now[g + c] * 255 + 0.5;
        bytes[left + cols * 4] = now[g + 4] * 255 + 0.5;
      }
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols * 2, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    this.settled = !moving;
  }

  private draw() {
    const { gl, at } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.viewport(0, 0, this.cols, this.rows);
    gl.useProgram(this.light);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.uniform2f(at.get("grid")!, this.cols, this.rows);
    gl.uniform1f(at.get("t")!, this.t);
    gl.uniform1f(at.get("voice")!, this.calm.matches ? 0 : (this.voice?.() ?? 0));
    gl.uniform3f(at.get("hand")!, this.hand.x, this.hand.y, this.hand.on);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.holes);
    gl.bindTexture(gl.TEXTURE_2D, this.cellTex);
    gl.uniform1f(at.get("pitch")!, this.pitch);
    gl.uniform1f(at.get("tall")!, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

type Box = ReturnType<typeof boundsOf>;

// a flat line gets a taller box
function frame(ink: Ink): Box {
  const { x, y, width, height } = boundsOf(ink);
  const tall = Math.max(height, width / 8);
  return { x, y: y - (tall - height) / 2, width, height: tall };
}

// of every way to break the boxes into lines, the one with the tallest shortest line
function arrange(boxes: Box[], across: number, down: number) {
  const gap = across * 0.055;
  let best: { boxes: Box[]; tall: number; wide: number }[] = [];
  let score = 0;
  for (let breaks = 0; breaks < 1 << (boxes.length - 1); breaks++) {
    const groups: Box[][] = [[]];
    boxes.forEach((box, i) => {
      groups[groups.length - 1].push(box);
      if ((breaks >> i) & 1) groups.push([]);
    });
    const room = (down - gap * (groups.length - 1)) / groups.length;
    const lines = groups.map((group) => {
      const ratio = group.reduce((sum, b) => sum + b.width / b.height, 0);
      const gaps = gap * (group.length - 1);
      const tall = Math.min(room, (across - gaps) / ratio);
      return { boxes: group, tall, wide: ratio * tall + gaps };
    });
    const least = Math.min(...lines.map((l) => l.tall));
    if (least > score) [best, score] = [lines, least];
  }
  return { gap, lines: best };
}

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

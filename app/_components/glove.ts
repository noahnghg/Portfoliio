/**
 * A boxing glove, modelled as a distance field, turned into a mesh once in the browser and drawn
 * with plain WebGL. Nothing is downloaded. It is a right-hand glove: the fist points to -z, the
 * back of the hand faces +y, the thumb sits at -x, and a sleeved forearm runs off along +z.
 */

export type V3 = [number, number, number];
/** One glove to draw, in camera space: x right, y up, the viewer looking along -z. */
export type Pose = { at: V3; aim: V3; roll: number; scale: number; left?: boolean };

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: number, b: number, k: number) => { const h = clamp01(0.5 + (0.5 * (b - a)) / k); return mix(b, a, h) - k * h * (1 - h); };
const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
  const k = Math.hypot(x / rx, y / ry, z / rz);
  return (k * (k - 1)) / (Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)) || 1);
};
/** A rounded bar between two points whose radius goes from ra to rb. */
const bar = (p: V3, a: V3, b: V3, ra: number, rb: number) => {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = clamp01((ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2));
  return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - mix(ra, rb, t);
};
/** A flat-ended sleeve along z with rounded rims. */
const sleeve = (x: number, y: number, z: number, z0: number, z1: number, r0: number, r1: number, soft: number) => {
  const r = Math.hypot(x, y * 1.12) - mix(r0, r1, clamp01((z - z0) / (z1 - z0))) + soft, d = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + soft;
  return Math.min(Math.max(r, d), 0) + Math.hypot(Math.max(r, 0), Math.max(d, 0)) - soft;
};

const field = (x: number, y: number, z: number) => {
  const knuckles = egg(x, y - 0.07, z + 0.62, 0.58, 0.47, 0.62);
  const fingers = egg(x - 0.02, y + 0.27, z + 0.6, 0.5, 0.31, 0.5);
  const hand = bar([x, y, z], [0, 0.02, -0.45], [0, 0, 0.35], 0.45, 0.33);
  const thumb = blend(bar([x, y, z], [-0.28, -0.08, 0.06], [-0.56, -0.12, -0.4], 0.19, 0.225), bar([x, y, z], [-0.56, -0.12, -0.4], [-0.45, -0.2, -0.8], 0.225, 0.19), 0.08);
  const fist = blend(blend(knuckles, hand, 0.2), fingers, 0.045);
  const cuff = sleeve(x, y, z, 0.3, 1.02, 0.37, 0.45, 0.06);
  const arm = sleeve(x, y, z, 0.9, 1.6, 0.33, 0.36, 0.04);
  return Math.min(blend(blend(fist, thumb, 0.055), cuff, 0.05), arm);
};

/** Surface nets: one vertex in every cell the surface passes through, pulled onto the surface. */
function mesh() {
  const step = 0.05, low: V3 = [-0.95, -0.7, -1.35], size: V3 = [33, 28, 62];
  const at = (i: number, j: number, k: number) => i + size[0] * (j + size[1] * k);
  const values = new Float32Array(size[0] * size[1] * size[2]);
  /* Blocks of 4 x 4 x 4 whose middle is far from the surface get that one value, which skips most of the work. */
  for (let k = 0; k < size[2]; k += 4) for (let j = 0; j < size[1]; j += 4) for (let i = 0; i < size[0]; i += 4) {
    const middle = field(low[0] + (i + 1.5) * step, low[1] + (j + 1.5) * step, low[2] + (k + 1.5) * step), away = Math.abs(middle) > 0.26;
    for (let c = k; c < Math.min(k + 4, size[2]); c++) for (let b = j; b < Math.min(j + 4, size[1]); b++) for (let a = i; a < Math.min(i + 4, size[0]); a++)
      values[at(a, b, c)] = away ? middle : field(low[0] + a * step, low[1] + b * step, low[2] + c * step);
  }
  const ids = new Int32Array(values.length).fill(-1), points: number[] = [], normals: number[] = [], faces: number[] = [];
  const slope = (x: number, y: number, z: number): V3 => {
    const e = 0.004, n: V3 = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const l = Math.hypot(...n) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  for (let k = 0; k < size[2] - 1; k++) for (let j = 0; j < size[1] - 1; j++) for (let i = 0; i < size[0] - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) if (values[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] < 0) inside++;
    if (!inside || inside === 8) continue;
    let x = low[0] + (i + 0.5) * step, y = low[1] + (j + 0.5) * step, z = low[2] + (k + 0.5) * step;
    for (let n = 0; n < 3; n++) { const d = field(x, y, z), g = slope(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    ids[at(i, j, k)] = points.length / 3;
    points.push(x, y, z);
    normals.push(...slope(x, y, z));
  }
  for (let k = 1; k < size[2] - 1; k++) for (let j = 1; j < size[1] - 1; j++) for (let i = 1; i < size[0] - 1; i++) {
    const here = values[at(i, j, k)] < 0;
    const quad = (a: number, b: number, c: number, d: number) => faces.push(ids[a], ids[b], ids[c], ids[a], ids[c], ids[d]);
    if (here !== values[at(i + 1, j, k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
    if (here !== values[at(i, j + 1, k)] < 0) quad(at(i - 1, j, k - 1), at(i, j, k - 1), at(i, j, k), at(i - 1, j, k));
    if (here !== values[at(i, j, k + 1)] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
  }
  return { points: new Float32Array(points), normals: new Float32Array(normals), faces: new Uint16Array(faces) };
}

/* The sleeve is stretched here, so its end stays off the screen however far the arm reaches. */
const VERTEX = `attribute vec3 p,n;uniform mat3 basis;uniform vec3 at;uniform vec2 lens;uniform float size;varying vec3 o,v,m;
void main(){o=p;m=basis*n;v=basis*vec3(p.xy,p.z+max(0.,p.z-1.2)*40.)*size+at;gl_Position=vec4(v.xy*lens,-v.z*1.002-.1,-v.z);}`;
/* Colours come from where a point is on the glove, so their edges stay sharp however close it gets. */
const FRAGMENT = `precision highp float;varying vec3 o,v,m;uniform vec3 leather,trim,band,cloth;
float line(float d,float w){float e=fwidth(d);return 1.-smoothstep(w-e,w+e,abs(d));}
void main(){vec3 n=normalize(m),e=normalize(-v);float isCuff=smoothstep(.335,.35,o.z),isArm=step(1.01,o.z);
vec3 c=mix(leather,trim,isCuff);c=mix(c,band,isCuff*(step(.5,o.z)-step(.8,o.z)));
c=mix(c,leather*.45,(1.-isCuff)*line(o.y+.02+.1*o.z*o.z,.011)*step(0.,o.x+.2));
c=mix(c,trim,line(o.z-.32,.03));c=mix(c,cloth,isArm);
float gloss=mix(mix(1.,.35,isCuff),.12,isArm);
vec3 key=normalize(vec3(-.35,.85,.5)),fill=normalize(vec3(.8,.1,.35));
float d=max(0.,dot(n,key)),f=max(0.,dot(n,fill)),fres=pow(1.-max(0.,dot(n,e)),3.);
vec3 col=c*(.3+.78*d+.16*f);
col+=gloss*(.55*pow(max(0.,dot(n,normalize(key+e))),46.)+.16*pow(max(0.,dot(n,normalize(key+e))),9.)+.22*pow(max(0.,dot(n,normalize(fill+e))),30.));
col+=band*fres*.42;gl_FragColor=vec4(col,1.);}`;

export type Gloves = { resize(): void; draw(poses: Pose[]): void; at(x: number, y: number, depth: number): V3; free(): void };

/** Sets up the drawing, or returns null where WebGL is missing. Colours are 0 to 1 sRGB. */
export function createGloves(canvas: HTMLCanvasElement, colours: Record<"leather" | "trim" | "band" | "cloth", V3>): Gloves | null {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true });
  if (!gl || !gl.getExtension("OES_standard_derivatives")) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, `#extension GL_OES_standard_derivatives : enable\n${FRAGMENT}`]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const glove = mesh();
  (["points", "normals"] as const).forEach((key, n) => {
    const place = gl.getAttribLocation(program, n ? "n" : "p");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, glove[key], gl.STATIC_DRAW);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 3, gl.FLOAT, false, 0, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, glove.faces, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  const uniform = Object.fromEntries(["basis", "at", "lens", "size", "leather", "trim", "band", "cloth"].map((name) => [name, gl.getUniformLocation(program, name)]));
  for (const name of ["leather", "trim", "band", "cloth"] as const) gl.uniform3fv(uniform[name], colours[name]);

  const FOCAL = 2.6;
  let aspect = 1;
  return {
    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * dpr); canvas.height = Math.round(canvas.clientHeight * dpr);
      aspect = canvas.width / canvas.height || 1;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniform.lens, FOCAL / aspect, FOCAL);
    },
    /** The point that far in front of the viewer, seen at x, y on the canvas (both 0 to 1, y down). */
    at: (x, y, depth) => [((x * 2 - 1) * depth * aspect) / FOCAL, ((1 - y * 2) * depth) / FOCAL, -depth],
    draw(poses) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const { at, aim, roll, scale, left } of poses) {
        const l = Math.hypot(...aim), back: V3 = [-aim[0] / l, -aim[1] / l, -aim[2] / l];
        const up: V3 = Math.abs(back[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
        let right: V3 = [up[1] * back[2] - up[2] * back[1], up[2] * back[0] - up[0] * back[2], up[0] * back[1] - up[1] * back[0]];
        const rl = Math.hypot(...right); right = [right[0] / rl, right[1] / rl, right[2] / rl];
        const over: V3 = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
        const c = Math.cos(roll), s = Math.sin(roll), hand = left ? -1 : 1;
        const u = right.map((n, i) => (n * c + over[i] * s) * hand), v = right.map((n, i) => over[i] * c - n * s);
        gl.uniformMatrix3fv(uniform.basis, false, [...u, ...v, ...back]);
        gl.uniform3fv(uniform.at, at);
        gl.uniform1f(uniform.size, scale);
        gl.drawElements(gl.TRIANGLES, glove.faces.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    free() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

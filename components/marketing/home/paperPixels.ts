import {
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Color,
  type Texture,
} from 'three';
import { PAPER_ASPECT } from '@/lib/home-story/poses';

const COLUMNS = 36;
const ROWS = 51;
const COUNT = COLUMNS * ROWS;

/** The side of the square the Vellum mark is drawn in. */
export const MARK_UNITS = 24;
const FINEST_PITCH = 0.3;
const PITCH_STEP = 0.01;

// The sheet cut into pixels: `uScatter` blows them away, `uGather` brings them into the mark.
const VERTEX = `
attribute vec2 cell;
attribute vec2 goal;
attribute vec3 chance;
uniform mat4 uSheet;
uniform vec3 uMark;
uniform vec2 uGrid;
uniform float uScatter;
uniform float uGather;
uniform float uTime;
uniform float uSheetScale;
uniform float uPitch;
varying vec2 vUv;
varying float vBlue;

void main() {
  vec2 centre = (cell + .5) / uGrid;
  vUv = (cell + uv) / uGrid;
  float wait = chance.x * .34 + ((1. - centre.x) + (1. - centre.y)) * .24;
  float away = smoothstep(0., 1., (uScatter - wait * .8) / .36);
  float home = smoothstep(0., 1., uGather * 1.5 - chance.y * .5);

  vec3 onSheet = (uSheet * vec4((centre - .5) * vec2(1., ${PAPER_ASPECT}), 0., 1.)).xyz;
  vec3 drift = vec3(sin(uTime * .6 + chance.z * 20.), cos(uTime * .5 + chance.x * 20.), 0.) * .12 * away;
  vec3 blown = onSheet + vec3(2. + chance.x * 7., 1.2 + chance.y * 5.5, -2. + chance.z * 6.) * away + drift;
  vec3 at = mix(blown, vec3(uMark.xy + goal * uMark.z, 0.), home);

  float spin = (chance.z - .5) * 5. * away * (1. - home);
  mat2 turn = mat2(cos(spin), -sin(spin), sin(spin), cos(spin));
  vec2 size = vec2(1., ${PAPER_ASPECT}) / uGrid * uSheetScale * 1.012;
  size = mix(size, vec2(mix(.05, .2, chance.y * chance.y)), away);
  size = mix(size, vec2(uPitch * uMark.z * 1.03), home);
  vec3 lying = mat3(uSheet) * vec3(position.xy * size / uSheetScale, 0.);
  vec3 corner = at + mix(lying, vec3(turn * (position.xy * size), 0.), max(away, home));

  vBlue = max(smoothstep(.05, .5, away), home);
  gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.);
}`;

const FRAGMENT = `
uniform sampler2D uPage;
uniform vec3 uBlue;
varying vec2 vUv;
varying float vBlue;
void main() {
  gl_FragColor = vec4(mix(texture2D(uPage, vUv).rgb * vec3(.985, .988, 1.), uBlue, vBlue), 1.);
}`;

// The same sheet falls apart the same way on every visit.
function seededRandom(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** The finest even grid over the mark that has no more squares than there are pixels. */
function squaresInMark(shapes: Path2D[]) {
  const context = document.createElement('canvas').getContext('2d')!;
  const isInside = (x: number, y: number) => shapes.some((shape) => context.isPointInPath(shape, x, y));
  for (let pitch = FINEST_PITCH; ; pitch += PITCH_STEP) {
    const squares: [number, number][] = [];
    for (let y = pitch / 2; y < MARK_UNITS; y += pitch) {
      for (let x = pitch / 2; x < MARK_UNITS; x += pitch) {
        if (isInside(x, y)) squares.push([x - MARK_UNITS / 2, MARK_UNITS / 2 - y]);
      }
    }
    if (squares.length <= COUNT) return { pitch, squares };
  }
}

export function createPaperPixels(shapes: Path2D[], page: Texture, blue: Color) {
  const { pitch, squares } = squaresInMark(shapes);
  const random = seededRandom(7);
  const order = squares.map((_, i) => i).sort(() => random() - 0.5);
  const cells = new Float32Array(COUNT * 2);
  const goals = new Float32Array(COUNT * 2);
  const chances = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    cells.set([i % COLUMNS, Math.floor(i / COLUMNS)], i * 2);
    goals.set(squares[order[i % order.length]], i * 2);
    chances.set([random(), random(), random()], i * 3);
  }

  const square = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = square.index;
  geometry.setAttribute('position', square.getAttribute('position'));
  geometry.setAttribute('uv', square.getAttribute('uv'));
  geometry.setAttribute('cell', new InstancedBufferAttribute(cells, 2));
  geometry.setAttribute('goal', new InstancedBufferAttribute(goals, 2));
  geometry.setAttribute('chance', new InstancedBufferAttribute(chances, 3));
  geometry.instanceCount = COUNT;

  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: DoubleSide,
    uniforms: {
      uPage: { value: page },
      uBlue: { value: blue },
      uSheet: { value: new Matrix4() },
      uMark: { value: new Vector3() },
      uGrid: { value: new Vector2(COLUMNS, ROWS) },
      uScatter: { value: 0 },
      uGather: { value: 0 },
      uTime: { value: 0 },
      uSheetScale: { value: 1 },
      uPitch: { value: pitch },
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

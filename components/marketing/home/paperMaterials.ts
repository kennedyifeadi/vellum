import { DoubleSide, ShaderMaterial, Vector2, Vector3, type Texture } from 'three';

// The shaders write the page's colours exactly as CSS shows them, so textures are read raw and
// nothing is converted on the way out.

const HALF_TURN = (Math.PI * 0.985).toFixed(4);

// Bends a flat sheet: folds its outer thirds, curls it round a cylinder, ripples it. The light
// follows the bent surface.
const SHEET_VERTEX = `
uniform vec2 uSize;
uniform vec2 uFold;
uniform vec3 uRoll;
uniform float uRipple;
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormal;

vec3 bend(vec2 p) {
  vec3 q = vec3(p, 0.);
  float third = uSize.y / 6.;
  if (p.y > third && uFold.x > 0.) {
    float angle = uFold.x * ${HALF_TURN};
    float past = p.y - third;
    q.y = third + past * cos(angle);
    q.z = past * sin(angle) + .03 * uFold.x;
  }
  if (p.y < -third && uFold.y > 0.) {
    float angle = uFold.y * ${HALF_TURN};
    float past = -third - p.y;
    q.y = -third - past * cos(angle);
    q.z = past * sin(angle) + .05 * uFold.y;
  }
  vec2 direction = vec2(cos(uRoll.z), sin(uRoll.z));
  float curled = dot(p, direction) - uRoll.x;
  if (curled > 0.) {
    float angle = curled / uRoll.y;
    float radius = uRoll.y * max(.45, 1. - .028 * angle);
    q.xy = p - direction * curled + direction * radius * sin(angle);
    q.z += uRoll.y - radius * cos(angle);
  }
  q.z += uRipple * (sin(p.y * 4.2 + uTime * .9) + .6 * sin(p.x * 5. + p.y * 2. - uTime * .7));
  return q;
}

void main() {
  vUv = uv;
  vec2 p = position.xy * uSize;
  float step = .006;
  vec3 across = bend(p + vec2(step, 0.)) - bend(p - vec2(step, 0.));
  vec3 up = bend(p + vec2(0., step)) - bend(p - vec2(0., step));
  vNormal = normalize(mat3(modelMatrix) * cross(across, up));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(bend(p), 1.);
}`;

const SHEET_FRAGMENT = `
uniform sampler2D uFront;
uniform sampler2D uNextFront;
uniform sampler2D uBack;
uniform vec2 uIsPicture;
uniform vec2 uSize;
uniform float uWipe;
uniform float uOpacity;
uniform float uPrintedBack;
varying vec2 vUv;
varying vec3 vNormal;

void main() {
  float wiped = smoothstep(0., .12, uWipe * 1.13 - (1. - vUv.y));
  vec3 colour = mix(texture2D(uFront, vUv).rgb, texture2D(uNextFront, vUv).rgb, wiped);
  vec3 normal = normalize(vNormal);
  if (!gl_FrontFacing) {
    normal = -normal;
    colour = uPrintedBack > .5 ? texture2D(uBack, vec2(1. - vUv.x, vUv.y)).rgb : vec3(.925, .938, 1.);
  }
  // Photographs carry their own light, so the paper's shading and edge are held back on them.
  float picture = mix(uIsPicture.x, uIsPicture.y, wiped);
  float light = clamp(.46 + .62 * dot(normal, normalize(vec3(-.42, .58, .92))), 0., 1.05);
  vec3 shade = mix(vec3(.60, .66, .86), vec3(1.), smoothstep(.35, .98, light));
  colour *= mix(shade, vec3(1.), picture * .6);
  vec2 fromEdges = min(vUv, 1. - vUv) * uSize;
  float inside = smoothstep(0., .0045, min(fromEdges.x, fromEdges.y));
  colour *= mix(vec3(.80, .84, .93), vec3(1.), mix(inside, 1., picture));
  gl_FragColor = vec4(colour, uOpacity);
}`;

export function createSheetMaterial(blank: Texture) {
  return new ShaderMaterial({
    vertexShader: SHEET_VERTEX,
    fragmentShader: SHEET_FRAGMENT,
    side: DoubleSide,
    transparent: true,
    uniforms: {
      uSize: { value: new Vector2(1, 1) },
      uFold: { value: new Vector2() },
      uRoll: { value: new Vector3() },
      uRipple: { value: 0 },
      uTime: { value: 0 },
      uFront: { value: blank },
      uNextFront: { value: blank },
      uBack: { value: blank },
      uIsPicture: { value: new Vector2() },
      uWipe: { value: 0 },
      uOpacity: { value: 1 },
      uPrintedBack: { value: 0 },
    },
  });
}

/** How far a shadow's plane reaches past its sheet, in all, to leave room for the soft edge. */
export const SHADOW_SPREAD = 0.5;

export function createShadowMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uOpacity: { value: 0 } },
    vertexShader: `
varying vec2 vFromMiddle;
void main() {
  vFromMiddle = uv - .5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`,
    fragmentShader: `
uniform vec2 uSize;
uniform float uOpacity;
varying vec2 vFromMiddle;
void main() {
  vec2 past = abs(vFromMiddle * uSize) - (uSize - ${SHADOW_SPREAD.toFixed(1)}) * .5 + .04;
  float distance = length(max(past, 0.)) + min(max(past.x, past.y), 0.);
  gl_FragColor = vec4(.09, .13, .34, uOpacity * pow(1. - smoothstep(-.12, .24, distance), 1.8));
}`,
  });
}

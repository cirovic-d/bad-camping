import { Color, CustomBlending, OneMinusSrcAlphaFactor, SrcAlphaFactor, Vector3, Vector4, ZeroFactor } from 'three';

// Uniforms that every material shares. Change a value here and the whole world follows.
export const shared = {
  uTime: { value: 0 },
  uWind: { value: new Vector4(1, 0.35, 0.6, 1) }, // direction x, z, strength, gust speed
  uSunDir: { value: new Vector3(0.4, 0.7, 0.3) },
  uSunColor: { value: new Color(1, 1, 1) },
  uHaze: { value: new Vector4(0.004, 0.02, 0.09, 2) }, // haze per metre, mist density, mist falloff, mist floor
  uHazeColor: { value: new Color(0.6, 0.7, 0.75) },
  uHazeSun: { value: new Color(1, 0.9, 0.7) }, // colour of the haze toward the sun
  uHazeTop: { value: new Color(0.35, 0.5, 0.7) }, // colour of the haze when looking up
  uLeafLight: { value: 0.5 }, // light coming through leaves
  uWalkers: { value: Array.from({ length: 8 }, () => new Vector4(0, -999, 0, 0)) }, // x, y, z, radius of what bends grass
  uStrange: { value: 0.35 }, // pulse of the glowing growth
  uRim: { value: 0.4 }, // light round the outline of living things
};

// For see-through surfaces. The alpha of the picture says how solid the thing at a point is, and
// the soft shade in hollows (hollows.js) stays off everything that is not.
export const clearBlend = {
  transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
};

export const hazeChunk = /* glsl */ `
uniform vec4 uHaze;
uniform vec3 uHazeColor;
uniform vec3 uHazeSun;
uniform vec3 uHazeTop;
uniform vec3 uSunDir;

vec3 hazeTint(vec3 dir) {
  float toSun = max(dot(dir, uSunDir), 0.0);
  vec3 c = mix(uHazeColor, uHazeTop, smoothstep(0.02, 0.5, dir.y));
  return mix(c, uHazeSun, pow(toSun, 5.0) * 0.75);
}

float hazeAmount(vec3 from, vec3 dir, float dist) {
  float fall = uHaze.z;
  float slope = dir.y * fall;
  float thick = exp(-max(from.y - uHaze.w, 0.0) * fall);
  // Mist hangs between the trees, never right in front of the eye.
  float far = max(dist - 9.0, 0.0);
  float along = abs(slope) > 1e-4 ? (1.0 - exp(-clamp(slope * far, -12.0, 12.0))) / slope : far;
  return 1.0 - exp(-(uHaze.x * dist + uHaze.y * thick * max(along, 0.0)));
}

float hazed = 0.0; // how much of the last point was haze

vec3 applyHaze(vec3 col, vec3 world) {
  vec3 ray = world - cameraPosition;
  float dist = length(ray);
  vec3 dir = ray / max(dist, 1e-4);
  hazed = hazeAmount(cameraPosition, dir, dist);
  return mix(col, hazeTint(dir), hazed);
}
`;

export const windChunk = /* glsl */ `
uniform float uTime;
uniform vec4 uWind;

vec3 windAt(vec3 world, float amount) {
  float t = uTime * uWind.w;
  float gust = 0.6 + 0.4 * sin(dot(world.xz, vec2(0.045, 0.031)) + t * 0.7);
  float a = sin(dot(world.xz, vec2(0.35, 0.27)) + t * 1.7) + 0.5 * sin(world.x * 0.9 - world.z * 0.6 + t * 3.1);
  float push = (0.55 + 0.45 * a) * gust * uWind.z * amount;
  return vec3(uWind.x * push, -abs(push) * 0.12, uWind.y * push);
}
`;

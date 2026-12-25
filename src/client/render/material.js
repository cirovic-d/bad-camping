import { MeshLambertMaterial } from 'three';
import { shared, clearBlend, hazeChunk, windChunk } from './shared.js';

// Every solid thing in the world uses one of these. They are ordinary Lambert materials with
// vertex colours, plus our own haze, wind, glow and light through leaves.

const cache = new Map();

// options: wind (needs aSway), glow (needs aGlow), leafy, soft (leaves melt away right before
// the eye), facets (normals from the shape, for anything that bends), see (opacity), own (a
// uniform of its own that whitens the surface), rim (a line of light round what is alive), airy
// (neither throws nor catches the soft shade of hollows.js).
export function worldMaterial(options = {}) {
  const key = JSON.stringify(options);
  if (!options.own && cache.has(key)) return cache.get(key);
  const material = new MeshLambertMaterial({ vertexColors: options.plain !== true, flatShading: !!options.facets });
  if (options.color) material.color.set(options.color);
  if (options.see !== undefined) {
    Object.assign(material, clearBlend);
    material.opacity = options.see;
    material.depthWrite = options.depthWrite ?? false;
  }
  if (options.side !== undefined) material.side = options.side;
  if (options.own) material.userData.flash = { value: 0 };
  if (options.dial) material.userData.dial = { value: 1 };
  patch(material, options);
  if (!options.own) cache.set(key, material);
  return material;
}

function patch(material, options) {
  const flags = ['wind', 'glow', 'leafy', 'soft', 'own', 'ghost', 'dial', 'smoke', 'dust', 'rim', 'airy'].filter((k) => options[k]);
  material.customProgramCacheKey = () => `world-${flags.join('-')}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    if (options.own) shader.uniforms.uFlash = material.userData.flash;
    if (options.dial) shader.uniforms.uDial = material.userData.dial;
    const defs = flags.map((f) => `#define IS_${f.toUpperCase()}\n`).join('');
    shader.vertexShader = defs + shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`)
      .replace('#include <fog_vertex>', WORLD_POSITION);
    shader.fragmentShader = defs + shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAGMENT_SOFT}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAGMENT_GLOW}`)
      .replace('#include <opaque_fragment>', `${FRAGMENT_LEAF}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', FRAGMENT_END);
  };
}

const VERTEX_HEAD = /* glsl */ `
varying vec3 vWorld;
#ifdef IS_GLOW
attribute float aGlow;
varying float vGlow;
#endif
#ifdef IS_WIND
attribute float aSway;
${windChunk}
#endif
#ifdef IS_SOFT
varying float vLeaf;
#endif
`;

const VERTEX_BODY = /* glsl */ `
#ifdef IS_GLOW
vGlow = aGlow;
#endif
#ifdef IS_SOFT
vLeaf = aSway > 0.004 ? 1.0 : 0.0;
#endif
#ifdef IS_WIND
#ifdef USE_INSTANCING
  mat3 turn = mat3(instanceMatrix);
  vec3 rootAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  transformed += (windAt(rootAt, aSway) * turn) / dot(turn[0], turn[0]);
#else
  transformed += windAt((modelMatrix * vec4(transformed, 1.0)).xyz, aSway) * mat3(modelMatrix);
#endif
#endif
`;

const WORLD_POSITION = /* glsl */ `
vec4 worldAt = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
worldAt = instanceMatrix * worldAt;
#endif
vWorld = (modelMatrix * worldAt).xyz;
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vWorld;
#ifdef IS_GLOW
varying float vGlow;
#endif
#ifdef IS_OWN
uniform float uFlash;
#endif
#ifdef IS_DIAL
uniform float uDial;
#endif
#ifdef IS_LEAFY
uniform float uLeafLight;
#endif
#if defined(IS_LEAFY) || defined(IS_DUST)
uniform vec3 uSunColor;
#endif
#ifdef IS_SOFT
varying float vLeaf;
#endif
#ifdef IS_RIM
uniform float uRim;
#endif
uniform float uStrange;
${hazeChunk}
`;

const FRAGMENT_SOFT = /* glsl */ `
#ifdef IS_SOFT
if (vLeaf > 0.5) {
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (grain > smoothstep(1.0, 2.5, distance(vWorld, cameraPosition))) discard;
}
#endif
`;

// The alpha of solid things tells hollows.js where not to put shade: on light, on leaves that
// are melting away, and on what is half lost in the mist.
const FRAGMENT_END = /* glsl */ `
gl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vWorld);
#ifdef OPAQUE
#ifdef IS_GLOW
gl_FragColor.a = 1.0 - min(vGlow, 1.0);
#endif
#ifdef IS_SOFT
if (vLeaf > 0.5) gl_FragColor.a = smoothstep(1.8, 3.4, distance(vWorld, cameraPosition));
#endif
#ifdef IS_AIRY
gl_FragColor.a = 0.0;
#endif
gl_FragColor.a *= 1.0 - hazed;
#endif
`;

const FRAGMENT_GLOW = /* glsl */ `
#ifdef IS_DIAL
totalEmissiveRadiance += diffuseColor.rgb * vGlow * uDial;
diffuseColor.rgb *= 1.0 - 0.8 * vGlow; // glass and coals are dark when no light comes from within
#elif defined(IS_GLOW)
totalEmissiveRadiance += diffuseColor.rgb * vGlow;
#endif
#ifdef IS_OWN
totalEmissiveRadiance += vec3(1.0, 0.86, 0.74) * uFlash;
#endif
`;

// Low sun shining through a leaf toward the eye.
const FRAGMENT_LEAF = /* glsl */ `
#ifdef IS_LEAFY
{
  vec3 toEye = normalize(vWorld - cameraPosition);
  float through = pow(max(dot(toEye, uSunDir), 0.0), 3.0);
  outgoingLight += diffuseColor.rgb * uSunColor * through * uLeafLight;
}
#endif
#ifdef IS_RIM
{
  // The sky draws the outline, so that nothing alive drowns in the dark.
  float edge = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
  outgoingLight += (uHazeColor * 0.6 + uHazeTop * 0.6) * pow(edge, 2.4) * uRim;
}
#endif
#ifdef IS_GHOST
{
  vec3 toEye = normalize(vWorld - cameraPosition);
  float rim = 1.0 - abs(dot(toEye, normalize(vNormal)));
  outgoingLight = vec3(0.45, 0.95, 0.88) * (0.35 + rim * 1.4);
}
#endif
#ifdef IS_DUST
// Light goes right through dust, so it has hardly any dark side.
outgoingLight = mix(outgoingLight, diffuseColor.rgb * (uSunColor * 0.6 + uHazeColor * 0.55), 0.6);
#endif
#ifdef IS_SMOKE
// Smoke is mostly the colour of the air behind it, also right above the fire.
vec3 air = hazeTint(normalize(vWorld - cameraPosition)) * (0.8 + diffuseColor.r * 0.6);
outgoingLight = mix(min(outgoingLight, air * 1.8), air, 0.6);
#endif
`;

// A glowing surface whose strength can be turned up and down: material.userData.dial.value.
export const dialMaterial = () => worldMaterial({ glow: true, dial: true, own: true });

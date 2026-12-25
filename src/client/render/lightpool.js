import { PointLight, ShaderChunk } from 'three';

// In three.js whatever stands close to a lamp burns white, however big the thing is that shines.
// Here a light has a soft middle, and `decay` says how wide it is: next to nothing for a lamp,
// several metres for a fire.
ShaderChunk.lights_pars_begin = ShaderChunk.lights_pars_begin.replace('1.0 / max( pow( lightDistance, decayExponent ), 0.01 )', '1.0 / ( pow( lightDistance, 1.6 ) + decayExponent )');
export const SMALL = 0.01;

// A fixed number of point lights that are moved to wherever light is needed most. Adding or
// removing lights would make three.js rebuild every material in the middle of the game.
export class LightPool {
  constructor(scene) {
    this.scene = scene;
    this.lights = [];
    this.wishes = [];
  }

  resize(n) {
    while (this.lights.length > n) this.scene.remove(this.lights.pop());
    while (this.lights.length < n) {
      const light = new PointLight(0xffffff, 0, 10, SMALL);
      this.lights.push(light);
      this.scene.add(light);
    }
  }

  // Asks for a light this frame. Call every frame for as long as it burns.
  ask(x, y, z, color, power, reach, priority = 1, soft = SMALL) {
    this.wishes.push({ x, y, z, color, power, reach, priority, soft, d: 0 });
  }

  // Gives the lights to the most important wishes near the viewer.
  settle(eye) {
    for (const w of this.wishes) w.d = Math.hypot(w.x - eye.x, w.y - eye.y, w.z - eye.z) / (w.priority * (1 + w.reach * 0.1));
    this.wishes.sort((a, b) => a.d - b.d);
    this.lights.forEach((light, i) => {
      const w = this.wishes[i];
      if (!w) {
        light.intensity = 0;
        return;
      }
      light.position.set(w.x, w.y, w.z);
      light.color.set(w.color);
      light.intensity = w.power;
      light.distance = w.reach;
      light.decay = w.soft;
    });
    this.wishes.length = 0;
  }
}

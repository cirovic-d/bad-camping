import { PointLight } from 'three';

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
      const light = new PointLight(0xffffff, 0, 10, 1.6);
      this.lights.push(light);
      this.scene.add(light);
    }
  }

  // Asks for a light this frame. Call every frame for as long as it burns.
  ask(x, y, z, color, power, reach, priority = 1) {
    this.wishes.push({ x, y, z, color, power, reach, priority, d: 0 });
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
    });
    this.wishes.length = 0;
  }
}

import assert from 'node:assert/strict';
import { MeshBasicMaterial, Vector3 } from 'three';
import { PLACES, CRATER } from '../../src/data/map.js';
import { ANIMALS } from '../../src/data/animals.js';
import { inSight } from '../../src/sim/sight.js';
import { createAnimal } from '../../src/sim/animals/index.js';
import { fillForest } from '../../src/sim/animals/population.js';
import { harvest } from '../../src/sim/harvest.js';
import { restore, serialize } from '../../src/sim/save.js';
import { trailDistance } from '../../src/sim/world/trails.js';
import { AnimalPose } from '../../src/client/anim/animals.js';
import { animalRig } from '../../src/models/animals/index.js';
import { spawnRig } from '../../src/models/rig.js';
import { newGame, run, put } from '../lib/stage.mjs';

// Animals and legends come and go only where nobody sees it, and a herd stays a herd.

const all = (sim, type) => [...sim.animals.values()].filter((a) => !type || a.type === type);
const nearestCamper = (sim, a) => Math.min(...sim.playerList.map((p) => Math.hypot(p.body.x - a.x, p.body.z - a.z)));

// How big the lids of an animal are drawn, compared with the eyes under them, for ten seconds.
function lidSizes(type) {
  const rig = spawnRig(animalRig(type, 0), new MeshBasicMaterial());
  const { mesh, bones } = rig;
  const { position, skinIndex } = mesh.geometry.attributes;
  const pose = new AnimalPose(type, rig, 0.3);
  const lids = Object.keys(bones).filter((name) => name.startsWith('lid')).map((name) => {
    const own = mesh.skeleton.bones.indexOf(bones[name]);
    const vertex = Array.from({ length: position.count }, (_, i) => i).find((i) => skinIndex.getX(i) === own);
    const [x, y, z] = rig.rig.bones[name][1];
    return { bone: bones[name], vertex, r: Math.hypot(position.getX(vertex) - x, position.getY(vertex) - y, position.getZ(vertex) - z) };
  });
  const [at, joint] = [new Vector3(), new Vector3()];
  const sizes = [];
  for (let t = 0; t < 10; t += 0.02) {
    pose.update(0.02, { state: 'idle', speed: 0, yaw: 0 });
    mesh.updateMatrixWorld(true);
    for (const { bone, vertex, r } of lids) sizes.push(mesh.getVertexPosition(vertex, at).distanceTo(joint.setFromMatrixPosition(bone.matrixWorld)) / r);
  }
  return sizes;
}

// Plays on and reports every animal that came or went in front of somebody.
function watch(sim, seconds, turn = 0) {
  const caught = [];
  let before = new Map(sim.animals);
  let came = 0;
  let went = 0;
  for (let i = 0; i < seconds * 30; i++) {
    for (const p of sim.playerList) p.input.yaw = p.yaw += turn / 30;
    sim.step();
    for (const { type, data } of sim.drainEvents()) if (type === 'killed' || type === 'vanish') before.delete(data.id);
    const note = (a, what) => {
      if (inSight(sim, a.x, a.y + ANIMALS[a.type].body[0], a.z, 15)) caught.push(`${a.type} ${what} at ${nearestCamper(sim, a).toFixed(0)} m`);
    };
    for (const [id, a] of sim.animals) if (!before.has(id)) note(a, 'came'), came++;
    for (const [id, a] of before) if (!sim.animals.has(id)) note(a, 'went'), went++;
    before = new Map(sim.animals);
  }
  return { caught, came, went };
}

function crowd({ at, places }) {
  const sim = newGame({ players: places.length, at });
  places.forEach(([x, z, yaw], i) => {
    put(sim, sim.playerList[i], x, z);
    sim.playerList[i].yaw = yaw;
  });
  return sim;
}

const CRATERSIDE = [[CRATER.x, CRATER.z, 0], [CRATER.x + 3, CRATER.z + 2, 2]];
const RING = [[PLACES.circle.x, PLACES.circle.z, 0], [PLACES.circle.x + 3, PLACES.circle.z, 3]];

function legend(id, places, at) {
  const sim = crowd({ at, places });
  Object.assign(sim.pages, { out: true, found: { unicorn: true, centaur: true, cerberus: true } });
  sim.lastShot = -9999;
  const events = [];
  for (let i = 0; i < 60 * 30 && !all(sim, id).length; i++) {
    for (const p of sim.playerList) p.input.yaw = p.yaw += 0.6 / 30;
    sim.step();
    events.push(...sim.drainEvents());
  }
  return { sim, a: all(sim, id)[0] };
}

export default [
  ['by day the forest fills up and changes behind everybody\'s back', () => {
    const sim = crowd({ at: 560, places: [[0, 30, 0], [-50, -30, 1], [90, 20, 4], [10, 90, 2]] });
    const { caught, came, went } = watch(sim, 100, 0.5);
    assert.deepEqual(caught, []);
    assert.ok(came > 25, `${came} came`);
    assert.ok(went > 0, `${went} went`);
  }],
  ['at dawn the night animals slip away, and nobody sees one vanish', () => {
    const sim = crowd({ at: 1440 + 352, places: [[0, 12, 0], [-30, -30, 1]] });
    fillForest(sim);
    assert.ok(all(sim, 'bat').length > 3 && all(sim, 'owl').length > 3 && all(sim, 'wolf').length > 1);
    const { caught } = watch(sim, 60, 0.4);
    assert.deepEqual(caught, []);
    const left = all(sim).filter((a) => ANIMALS[a.type].active === 'night');
    assert.ok(left.length <= 1, `${left.length} still there`);
  }],
  ['the centaur comes with its deer, not beside those who wait in the stone ring', () => {
    const { sim, a } = legend('centaur', RING, 1111);
    assert.ok(a, 'it comes');
    assert.ok(nearestCamper(sim, a) >= 30, `${nearestCamper(sim, a).toFixed(0)} m`);
    assert.ok(all(sim, 'deer').filter((d) => Math.hypot(d.x - a.x, d.z - a.z) < 8).length >= 3, 'among deer');
    assert.ok(Math.hypot(a.x - PLACES.circle.x, a.z - PLACES.circle.z) < 40);
  }],
  ['the dog of the crater comes from outside when somebody stands in the middle, and lies down there', () => {
    const { sim, a } = legend('cerberus', CRATERSIDE, 1262);
    assert.ok(a, 'it comes');
    assert.ok(nearestCamper(sim, a) >= 30, `${nearestCamper(sim, a).toFixed(0)} m`);
    put(sim, sim.playerList[0], CRATER.x + 40, CRATER.z + 40);
    put(sim, sim.playerList[1], CRATER.x + 42, CRATER.z + 40);
    run(sim, 40, () => a.state === 'sit');
    assert.equal(a.state, 'sit');
    assert.ok(Math.hypot(a.x - CRATER.x, a.z - CRATER.z) < 14);
  }],
  ['the white horse keeps away from people', () => {
    const { sim, a } = legend('unicorn', [[PLACES.jetty.x, PLACES.jetty.z, 0]], 1440 + 302);
    assert.ok(a, 'it comes');
    assert.ok(nearestCamper(sim, a) >= 30, `${nearestCamper(sim, a).toFixed(0)} m`);
  }],
  ['animals keep their eyes open and blink now and then', () => {
    for (const type in ANIMALS) {
      const sizes = lidSizes(type);
      const shut = sizes.filter((s) => s > 0.3).length / sizes.length;
      assert.ok(shut > 0.005 && shut < 0.12, `${type}: shut ${(shut * 100).toFixed(1)} % of the time`);
      assert.ok(Math.max(...sizes) < 1.2, `${type}: a lid grows to ${Math.max(...sizes).toFixed(1)} times its size`);
    }
  }],
  ['one deer of a herd stands guard, also after the trip was saved', () => {
    const sim = newGame({ at: 700 });
    for (let index = 0; index < 4; index++) createAnimal(sim, 'deer', 60 + index * 2, -40, { herd: 77, index });
    const guards = (s) => all(s, 'deer').filter((a) => a.guard).length;
    assert.equal(guards(sim), 1);
    assert.equal(guards(restore(JSON.parse(JSON.stringify(serialize(sim))))), 1);
  }],
  ['on the second morning a torn deer lies beside a path, which nobody saw arrive', () => {
    const sim = crowd({ at: 1440 + 359, places: [[2, -4, -0.9], [-3, 8, 2]] });
    const torn = () => [...sim.things.values()].find((o) => o.torn);
    assert.ok(!torn(), 'the first day is an ordinary one');
    run(sim, 8, torn);
    const t = torn();
    assert.ok(t, 'it lies there');
    assert.equal(t.animal, 'deer');
    assert.ok(trailDistance(t.x, t.z) < 3.5, `${trailDistance(t.x, t.z).toFixed(1)} m from a path`);
    assert.ok(!inSight(sim, t.x, t.y, t.z, 12));
    harvest(sim, sim.playerList[0], t);
    const left = [...sim.things.values()].filter((o) => o.kind === 'item').map((o) => o.stack);
    assert.ok(left.filter((s) => s.type === 'deer_meat').every((s) => s.st === 'spoiled') && !left.some((s) => s.type === 'deer_hide'), JSON.stringify(left));
  }],
];

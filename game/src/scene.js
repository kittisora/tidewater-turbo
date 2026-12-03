// A loaded circuit, ready to draw: the analysed track, its road and island meshes, textures and
// light, the start lights, the racing cars' meshes, and the per-frame draw that layers sky, world,
// cars, shadows, skid marks, light halos and particles.
import { buildTrack } from './track.js';
import { buildRoadMesh, buildTrackside, startLightPositions } from './trackMesh.js';
import { buildGlowSprites, buildScenery, glowBufferFor } from './scenery.js';
import { createAsphaltCanvas, createAtlasCanvas } from './textures.js';
import { buildCarMesh, buildLampMesh } from './carModels.js';
import { MeshBuilder } from './meshBuilder.js';
import { buildParticleSprites, buildShadowSprites, skidVertexCount } from './effects.js';
import { carMatrix, hexColor, mat4, scaleColor } from './math3d.js';
import { SPRITE_STRIDE } from './renderer.js';
import { LINE_BRAKE, buildRacingLine, findCorners, lapSpeeds } from './racingLine.js';

let atlasTexture = null;

function lightingOf(def) {
  const s = def.sky;
  const len = Math.hypot(...s.sunDir);
  return {
    zenith: hexColor(s.zenith),
    horizon: hexColor(s.horizon),
    fogColor: hexColor(s.fog),
    fogNear: s.fogNear,
    fogFar: s.fogFar,
    sunDir: s.sunDir.map((v) => v / len),
    sunColor: scaleColor(hexColor(s.sun), s.sunPower),
    sunDisc: hexColor(s.sunDisc),
    skyAmbient: scaleColor(hexColor(s.skyAmbient), s.skyAmbientPower),
    groundAmbient: scaleColor(hexColor(s.groundAmbient), s.groundAmbientPower),
    stars: s.stars,
    clouds: s.clouds,
    headlights: s.headlights,
  };
}

/** Build everything for one circuit definition. */
export function createScene(renderer, def) {
  if (!atlasTexture) atlasTexture = renderer.createTexture(createAtlasCanvas());
  const track = buildTrack(def);
  const asphalt = renderer.createTexture(createAsphaltCanvas(def.colors.road, def.colors.roadEdge), { repeat: true });
  const road = buildRoadMesh(renderer, track);
  const b = new MeshBuilder();
  buildTrackside(b, track);
  const glows = buildScenery(b, track, def.id.length * 977 + 3);
  const world = b.build(renderer);
  return {
    def,
    track,
    env: lightingOf(def),
    road,
    world,
    asphalt,
    lamp: buildLampMesh(renderer),
    lights: startLightPositions(track),
    glows,
    glowData: glowBufferFor(glows),
    carGlowData: new Float32Array(64 * 6 * SPRITE_STRIDE),
    carMeshes: new Map(),
    line: null,
    lineClass: null,
    corners: [],
    speeds: null,
  };
}

/** Paint the braking line and number the corners for one car class (rebuilt when the class changes). */
export function useRacingLine(renderer, scene, cls) {
  if (scene.lineClass === cls.id) return;
  if (scene.line) renderer.deleteMesh(scene.line);
  scene.speeds = lapSpeeds(scene.track, cls, LINE_BRAKE);
  scene.corners = findCorners(scene.track, scene.speeds, cls.topSpeed);
  scene.line = buildRacingLine(renderer, scene.track, scene.speeds, cls.topSpeed);
  scene.lineClass = cls.id;
}

export function disposeScene(renderer, scene) {
  if (!scene) return;
  if (scene.line) renderer.deleteMesh(scene.line);
  renderer.deleteMesh(scene.road);
  renderer.deleteMesh(scene.world);
  renderer.deleteMesh(scene.lamp);
  for (const mesh of scene.carMeshes.values()) renderer.deleteMesh(mesh);
  renderer.gl.deleteTexture(scene.asphalt);
}

/** The mesh for a car (built once per class and colour). */
export function carMeshFor(renderer, scene, car) {
  const key = `${car.cls.id}:${car.color}:${car.trim}`;
  let mesh = scene.carMeshes.get(key);
  if (!mesh) {
    mesh = buildCarMesh(renderer, car.cls.id, car.color, car.trim);
    scene.carMeshes.set(key, mesh);
  }
  return mesh;
}

const model = mat4();
const lightModel = mat4();
const CAR_TINT = [1, 1, 1, 0.55];
const GHOST_TINT = [0.85, 1.05, 1.25, 0.2];
const RED = [1.7, 0.08, 0.06, 0];
const GREEN = [0.25, 1.7, 0.35, 0];
const DARK = [0.12, 0.12, 0.14, 0];
const HEAD_GLOW = [1, 0.95, 0.8];
const TAIL_GLOW = [1, 0.15, 0.1];

/** The colour of start light k for the race's countdown state. */
function lightTint(race, k) {
  if (!race) return DARK;
  if (race.clock < 0) return k < race.lights ? RED : DARK;
  return race.clock < 2.5 ? GREEN : DARK;
}

function carGlows(scene, cars, strength) {
  const data = scene.carGlowData;
  let o = 0;
  const put = (x, y, z, u, v, c, a) => {
    data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = u; data[o + 4] = v;
    data[o + 5] = c[0]; data[o + 6] = c[1]; data[o + 7] = c[2]; data[o + 8] = a;
    o += SPRITE_STRIDE;
  };
  const quad = (x, y, z, r, c, a) => {
    for (const [sx, sz, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) put(x + sx * r, y, z + sz * r, u, v, c, a);
  };
  for (const car of cars) {
    if (o > data.length - 3 * 6 * SPRITE_STRIDE) break;
    const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
    const hl = car.cls.halfLength;
    quad(car.x + fx * (hl + 5), 0.06, car.z + fz * (hl + 5), 5.5, HEAD_GLOW, 0.22 * strength);
    quad(car.x - fx * (hl + 0.8), 0.06, car.z - fz * (hl + 0.8), 1.8, TAIL_GLOW, (car.brake > 0 ? 0.55 : 0.25) * strength);
  }
  return o / SPRITE_STRIDE;
}

/**
 * Draw one frame of the scene from `camera`. `cars` may be empty (menus); `race` drives the start
 * lights; `fx` holds particles and skid marks; `lead` is the car whose headlights light the road.
 */
export function renderScene(renderer, scene, camera, cars, race, fx, time, lead, showLine = false, ghost = null) {
  const env = scene.env;
  if (lead && env.headlights > 0) {
    const fx0 = Math.cos(lead.heading), fz0 = Math.sin(lead.heading);
    renderer.setHeadlights([lead.x + fx0 * 2.2, 0.9, lead.z + fz0 * 2.2], [fx0 * 0.995, -0.1, fz0 * 0.995], env.headlights);
  } else {
    renderer.setHeadlights([0, -1000, 0], [1, 0, 0], 0);
  }
  renderer.beginFrame(camera, env, time);
  renderer.drawMesh(scene.road, scene.asphalt, null, [1, 1, 1, 0.12]);
  if (showLine && scene.line) renderer.drawMesh(scene.line, atlasTexture, null, null);
  renderer.drawMesh(scene.world, atlasTexture, null, null);

  for (let k = 0; k < scene.lights.length; k += 1) {
    const p = scene.lights[k];
    lightModel.fill(0);
    lightModel[0] = lightModel[5] = lightModel[10] = lightModel[15] = 1;
    lightModel[12] = p[0]; lightModel[13] = p[1]; lightModel[14] = p[2];
    renderer.drawMesh(scene.lamp, null, lightModel, lightTint(race, k));
  }

  for (const car of cars) {
    carMatrix(model, car.x, 0, car.z, car.heading, car.pitch, car.roll);
    renderer.drawMesh(carMeshFor(renderer, scene, car), null, model, CAR_TINT);
  }
  if (ghost) {
    carMatrix(model, ghost.x, 0, ghost.z, ghost.heading, 0, 0);
    renderer.drawTranslucent(carMeshFor(renderer, scene, ghost), null, model, GHOST_TINT, 0.38);
  }

  if (fx) {
    renderer.drawSprites(fx.shadows, buildShadowSprites(fx, cars), 2, false);
    renderer.drawSprites(fx.skids, skidVertexCount(fx), 1, false);
  }
  const glowCount = buildGlowSprites(scene.glows, camera.basis, scene.glowData);
  renderer.drawSprites(scene.glowData, glowCount, 0, true);
  if (env.headlights > 0 && cars.length) renderer.drawSprites(scene.carGlowData, carGlows(scene, cars, env.headlights), 0, true);
  if (fx) {
    const counts = buildParticleSprites(fx, camera.basis);
    renderer.drawSprites(fx.alpha, counts.alpha, 0, false);
    renderer.drawSprites(fx.additive, counts.additive, 0, true);
  }
  renderer.endFrame();
}

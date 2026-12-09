/**
 * Builds the free roam map (T05): ground, decoration, border and obstacles from maps/*.json.
 * Obstacles get Arcade static bodies for movement collision; the same shapes go into a pure
 * ObstacleField for bullet hit tests.
 *
 * Look (visual polish V1, docs/VISUAL_PLAN.md): an autumn valley. A seamless grass tile, large
 * soft patches and dirt paths winding out from the tower, scattered leaves, tufts, pebbles and late
 * flowers, a rim of pines and boulders, and drawn buildings and rocks with shadows down-right (low
 * evening sun). All static images placed once, with a cosmetic RNG seeded by the map id, so the
 * same map always looks the same and the run's RNG is never touched.
 */
import Phaser from 'phaser';
import { CellCuller } from '../../core/cellCuller';
import { liteRender } from '../../debug/testHook';
import { u } from '../../core/math';
import type { MapDef, ObstacleDef } from '../../data/types';
import { ObstacleField } from '../../systems/obstacles';
import {
  Autumn,
  generateObstacleTexture,
  generateValleyTextures,
  GROUND_TILE,
  PIXEL,
  ValleyKeys,
} from '../art/valley';
import { Depth } from '../depth';
import { cosmeticRng } from '../fx/cosmeticRng';
import { alongBorder, scatter, windingPath, type Point } from '../fx/scatter';

/** How tall each kind stands: its shadow falls this far (px) down-right. */
const SHADOW_DROP: Record<ObstacleDef['kind'], number> = {
  tower: 26,
  church: 16,
  house: 11,
  rock: 6,
  fence: 3,
};
const SHADOW_ALPHA = 0.32;
/** Decoration per 100 square units of map (scaled to the map's size). */
const DENSITY = { patches: 0.45, leaves: 3.4, tufts: 2.2, pebbles: 0.8, flowers: 0.7 };
const PATH_STEP = 26;
const PINE_STEP = 76;

/**
 * The baked ground is one texture, so it is drawn at the largest share of full resolution that
 * fits the GPU's (and phones' usual) texture limit: 0.8 for the 160x90 map. It was 0.5, which
 * blurred the grass, leaves and pebbles.
 */
const MAX_BAKE_PX = 4096;

function bakeScale(scene: Phaser.Scene, width: number, height: number): number {
  const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const limit = Math.min(MAX_BAKE_PX, renderer.getMaxTextureSize?.() ?? MAX_BAKE_PX);
  const raw = Math.min(1, limit / Math.max(width, height));
  // Whole pixels per grass tile, so the stamped tiles meet without seams.
  return Math.floor(GROUND_TILE * raw) / GROUND_TILE;
}
const BAKED_KEY = 'tex:bg:baked';
/** Off-screen culling of the static decoration: grid cell size and the margin around the view (px). */
const CULL_CELL = 512;
const CULL_MARGIN = 128;

export interface Arena {
  width: number;
  height: number;
  walls: Phaser.Physics.Arcade.StaticGroup;
  field: ObstacleField;
  /**
   * The static decoration (tufts, flowers, the rim, obstacles and their shadows), shown only near
   * the camera: call `update(camera.worldView)` every frame.
   */
  decor: CellCuller<Phaser.GameObjects.Image>;
}

function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function buildArena(scene: Phaser.Scene, map: MapDef): Arena {
  const width = u(map.width);
  const height = u(map.height);
  const field = ObstacleField.fromMap(map);
  generateValleyTextures(scene, cosmeticRng(1));

  const area = (map.width * map.height) / 100;
  const free = (pad: number) => (x: number, y: number) => field.blocked(x, y, pad);

  // Everything flat and soft (grass, patches, paths, the rim's shade, pebbles, leaves) is baked
  // once into one half-resolution texture and drawn as a single image: hundreds of overlapping
  // soft sprites cost too much fill rate (45 → 13 FPS in the headless stress test).
  // `?lite` (tests without a GPU) leaves the ground out: the background colour shows instead.
  const bakedKey = `${BAKED_KEY}:${map.id}`;
  if (!liteRender) {
    const bake = bakeScale(scene, width, height);
    if (!scene.textures.exists(bakedKey)) bakeGround(scene, bakedKey, map, width, height, area, free, bake);
    scene.add
      .image(0, 0, bakedKey)
      .setOrigin(0)
      .setScale(1 / bake)
      .setDepth(Depth.ground);
  }

  // Everything below is static: Phaser would draw all of it every frame, on screen or not, so
  // it goes into a grid and only the cells near the camera are shown.
  const decor = new CellCuller<Phaser.GameObjects.Image>(width, CULL_CELL, CULL_MARGIN);
  const keep = (img: Phaser.GameObjects.Image) => decor.add(img, img.getBounds());

  // Crisp little things stay sprites: grass tufts and late flowers, never on an obstacle.
  const rng = cosmeticRng(seedOf(map.id) + 1);
  for (const p of scatter(rng, width, height, Math.round(area * DENSITY.tufts), 8, free(8)))
    keep(
      scene.add
        .image(p.x, p.y, ValleyKeys.tuft)
        .setScale(rng.range(0.8, 1.3))
        .setRotation(rng.range(-0.3, 0.3))
        .setAlpha(0.85)
        .setDepth(Depth.ground + 1),
    );
  for (const p of scatter(rng, width, height, Math.round(area * DENSITY.flowers), 8, free(8)))
    keep(
      scene.add
        .image(p.x, p.y, ValleyKeys.flower)
        .setScale(rng.range(0.8, 1.1))
        .setTint(rng.pick([0xe8e0d0, 0xb49ad8, 0xe0a0b0]))
        .setDepth(Depth.ground + 1),
    );

  // The rim: boulders and pines standing half outside the map.
  for (const p of alongBorder(rng, width, height, PINE_STEP * 1.7, 6))
    keep(
      scene.add
        .image(p.x, p.y, ValleyKeys.boulder)
        .setScale(rng.range(0.8, 1.3))
        .setRotation(rng.range(-0.4, 0.4))
        .setDepth(Depth.obstacles),
    );
  for (const p of alongBorder(rng, width, height, PINE_STEP, 2)) {
    const s = rng.range(0.9, 1.5);
    keep(
      scene.add
        .image(p.x + 10 * s, p.y + 12 * s, ValleyKeys.pine)
        .setScale(s)
        .setTint(0x000000)
        .setAlpha(0.3)
        .setDepth(Depth.shadows),
    );
    keep(
      scene.add
        .image(p.x, p.y, ValleyKeys.pine)
        .setScale(s)
        .setRotation(rng.range(0, Math.PI * 2))
        .setDepth(Depth.obstacles),
    );
  }

  // Obstacles: an invisible Arcade shape for collision, a drawn image and its shadow.
  const walls = scene.physics.add.staticGroup();
  map.obstacles.forEach((o, i) => {
    const x = u(o.x);
    const y = u(o.y);
    const size = o.shape === 'circle' ? { w: u(o.r) * 2, h: u(o.r) * 2 } : { w: u(o.w), h: u(o.h) };
    const key = `${ValleyKeys.obstacle(i)}:${map.id}`;
    generateObstacleTexture(scene, key, o, size, i * 7.31);
    const drop = SHADOW_DROP[o.kind];
    keep(
      scene.add
        .image(x + drop * 0.8, y + drop, key)
        .setTint(0x000000)
        .setTintMode(Phaser.TintModes.FILL)
        .setAlpha(SHADOW_ALPHA)
        .setDepth(Depth.shadows),
    );
    keep(scene.add.image(x, y, key).setDepth(Depth.obstacles));

    const shape =
      o.shape === 'circle'
        ? scene.add.circle(x, y, u(o.r), 0x000000, 0)
        : scene.add.rectangle(x, y, u(o.w), u(o.h), 0x000000, 0);
    shape.setVisible(false);
    walls.add(shape);
    if (o.shape === 'circle') (shape.body as Phaser.Physics.Arcade.StaticBody).setCircle(u(o.r));
  });

  scene.physics.world.setBounds(0, 0, width, height);
  return { width, height, walls, field, decor };
}

/** Bake the flat ground layers into one dynamic texture at `bake` resolution (once per map). */
function bakeGround(
  scene: Phaser.Scene,
  key: string,
  map: MapDef,
  width: number,
  height: number,
  area: number,
  free: (pad: number) => (x: number, y: number) => boolean,
  bake: number,
): void {
  const rng = cosmeticRng(seedOf(map.id));
  const dt = scene.textures.addDynamicTexture(key, Math.ceil(width * bake), Math.ceil(height * bake))!;
  const stamp = (tex: string, p: Point, scale: number, tint: number, alpha = 1) =>
    dt.stamp(tex, undefined, p.x * bake, p.y * bake, {
      scale: scale * bake,
      tint,
      alpha,
      rotation: rng.range(0, Math.PI * 2),
    });

  // Grass: the seamless tile, stamped edge to edge.
  const tile = GROUND_TILE * bake;
  for (let x = 0; x < width * bake; x += tile)
    for (let y = 0; y < height * bake; y += tile)
      dt.stamp(ValleyKeys.ground, undefined, x, y, { scale: bake, originX: 0, originY: 0 });

  // Large soft patches break up the tile's repeat.
  const patchTones = [Autumn.grassLight, Autumn.grassDark, Autumn.rust, Autumn.dirt];
  scatter(rng, width, height, Math.round(area * DENSITY.patches), 0, () => false).forEach((p, i) =>
    stamp(ValleyKeys.blob, p, rng.range(2.5, 5.5), patchTones[i % patchTones.length]!, rng.range(0.25, 0.45)),
  );

  // Dirt paths winding out from the tower to each side of the map, with pebbles along them.
  const tower = { x: u(map.tower.x), y: u(map.tower.y) };
  const ends: Point[] = [
    { x: tower.x, y: 0 },
    { x: tower.x, y: height },
    { x: 0, y: tower.y + rng.range(-0.2, 0.2) * height },
    { x: width, y: tower.y + rng.range(-0.2, 0.2) * height },
  ];
  for (const end of ends)
    for (const p of windingPath(rng, tower, end, PATH_STEP, Math.min(width, height) * 0.12)) {
      stamp(ValleyKeys.blob, p, rng.range(0.6, 0.8), Autumn.path, 0.85);
      if (rng.chance(0.25))
        stamp(
          ValleyKeys.pebbles,
          { x: p.x + rng.range(-20, 20), y: p.y + rng.range(-20, 20) },
          1,
          0xffffff,
          0.8,
        );
    }

  // Fallen leaves and pebbles on the grass, never on an obstacle.
  for (const p of scatter(rng, width, height, Math.round(area * DENSITY.leaves), 8, free(6)))
    stamp(ValleyKeys.leaf, p, rng.range(1.1, 1.7), rng.pick(Autumn.leaves), rng.range(0.7, 1));
  for (const p of scatter(rng, width, height, Math.round(area * DENSITY.pebbles), 8, free(8)))
    stamp(ValleyKeys.pebbles, p, rng.range(0.9, 1.3), 0xffffff);

  // The rim darkens towards the map's edge.
  for (let i = 0; i < 6; i++) {
    const w = (10 + i * 10) * bake;
    const band = (x: number, y: number, bw: number, bh: number) =>
      dt.stamp(ValleyKeys.pixel, undefined, x, y, {
        originX: 0,
        originY: 0,
        scaleX: bw / PIXEL,
        scaleY: bh / PIXEL,
        tint: 0x16100a,
        alpha: 0.07,
      });
    band(0, 0, width * bake, w);
    band(0, height * bake - w, width * bake, w);
    band(0, 0, w, height * bake);
    band(width * bake - w, 0, w, height * bake);
  }
  dt.render();
}

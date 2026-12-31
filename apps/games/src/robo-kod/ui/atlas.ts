/**
 * atlas — RoboKod grafik kaynakları. PIXI katmanı (game7/dusenin deseni).
 *
 * - 8 sprite: robot (128, tek sprite — yön runtime rotation), wall/floor (96),
 *   chip/flag/tile-repeat/tile-when (64), bg-board (1024, bg:true).
 * - Yollar TEK kaynak (Purity 4); sprite pipeline `tools/sprites-prompts/robo-kod.mjs`.
 */
import { Assets, Texture } from "pixi.js";

export interface RoboAtlas {
  robot: Texture;
  wall: Texture;
  floor: Texture;
  chip: Texture;
  flag: Texture;
  tileRepeat: Texture;
  tileWhen: Texture;
  bgBoard: Texture;
}

const url = (name: string): string =>
  new URL(`../assets/${name}`, import.meta.url).href;

/** DOM HUD için tekil asset URL'i (aynı yol haritası). */
export function assetUrl(name: keyof RoboAtlas): string {
  return new URL(`../assets/${FILES[name]}`, import.meta.url).href;
}

const FILES: Record<keyof RoboAtlas, string> = {
  robot: "robot.png",
  wall: "wall.png",
  floor: "floor.png",
  chip: "chip.png",
  flag: "flag.png",
  tileRepeat: "tile-repeat.png",
  tileWhen: "tile-when.png",
  bgBoard: "bg-board.png",
};

export async function loadAtlas(): Promise<RoboAtlas> {
  const files = FILES;
  const keys = Object.keys(files) as Array<keyof RoboAtlas>;
  const textures = await Promise.all(
    keys.map((key) => Assets.load<Texture>(url(files[key]))),
  );
  const atlas = {} as RoboAtlas;
  keys.forEach((key, i) => {
    atlas[key] = textures[i]!;
  });
  return atlas;
}
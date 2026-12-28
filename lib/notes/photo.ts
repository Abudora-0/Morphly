import { seededRandom } from "./draw";

const DESK = "#6b6258";
const GRAIN_TILE = 192;

/**
 * Draws a flat page as a phone photo of it: slightly tilted on a desk, lit from
 * one side, with the soft shadow of whoever is holding the phone.
 */
export function photograph(ctx: CanvasRenderingContext2D, page: HTMLCanvasElement, seed: number) {
  const random = seededRandom(seed * 7919);
  const { width, height } = page;
  const fill = (style: CanvasRenderingContext2D["fillStyle"]) => {
    ctx.fillStyle = style;
    ctx.fillRect(0, 0, width, height);
  };

  fill(DESK);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((random() - 0.5) * 0.016);
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = width * 0.012;
  // A lens is never perfectly sharp.
  ctx.filter = `blur(${width / 2400}px)`;
  ctx.drawImage(page, -width * 0.48, -height * 0.48, width * 0.96, height * 0.96);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "multiply";

  const fromLeft = random() < 0.5;
  const light = ctx.createLinearGradient(fromLeft ? 0 : width, 0, fromLeft ? width : 0, height);
  light.addColorStop(0, "#fffdf8");
  light.addColorStop(0.45, "#ebe8e2");
  light.addColorStop(1, "#bab5ad");
  fill(light);

  const x = width * (fromLeft ? 0.85 : 0.15);
  const y = height * 0.94;
  const shadow = ctx.createRadialGradient(x, y, width * 0.05, x, y, width * 0.75);
  shadow.addColorStop(0, "rgba(70, 60, 55, 0.3)");
  shadow.addColorStop(1, "rgba(70, 60, 55, 0)");
  fill(shadow);

  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, height * 0.72);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.2)");
  fill(vignette);
  ctx.restore();

  fill(ctx.createPattern(grain(random), "repeat")!);
}

function grain(random: () => number): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = tile.height = GRAIN_TILE;
  const context = tile.getContext("2d")!;
  const image = context.createImageData(GRAIN_TILE, GRAIN_TILE);

  for (let i = 0; i < image.data.length; i += 4) {
    const shade = random() < 0.5 ? 0 : 255;
    image.data.set([shade, shade, shade, random() * 18], i);
  }
  context.putImageData(image, 0, 0);
  return tile;
}

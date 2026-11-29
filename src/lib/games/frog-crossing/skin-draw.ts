import type { FrogCrossingSkin } from "./skins";

// Drawing helpers that depend on the skin. With the classic skin (flat, no glow, no halo,
// not pixelated) they issue the same canvas calls the game made before skins existed.

function snapDown(value: number, block: number): number {
  return Math.floor(value / block) * block;
}

function snapNearest(value: number, block: number): number {
  return Math.round(value / block) * block;
}

function applyGlow(context: CanvasRenderingContext2D, skin: FrogCrossingSkin, color: string): void {
  if (skin.glowBlurPixels <= 0) return;
  context.shadowColor = color;
  context.shadowBlur = skin.glowBlurPixels;
}

// Fills the grid blocks whose center lies inside the ellipse (at least one block).
function fillBlockEllipse(
  context: CanvasRenderingContext2D,
  block: number,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
): void {
  let hasBlock = false;
  for (let blockY = snapDown(centerY - radiusY, block); blockY < centerY + radiusY; blockY += block) {
    for (let blockX = snapDown(centerX - radiusX, block); blockX < centerX + radiusX; blockX += block) {
      const normalizedX = (blockX + block / 2 - centerX) / radiusX;
      const normalizedY = (blockY + block / 2 - centerY) / radiusY;
      if (normalizedX * normalizedX + normalizedY * normalizedY <= 1) {
        context.fillRect(blockX, blockY, block, block);
        hasBlock = true;
      }
    }
  }
  if (!hasBlock) context.fillRect(snapDown(centerX, block), snapDown(centerY, block), block, block);
}

// Plain filled rectangle; pixelated skins snap it to whole blocks.
export function fillSkinRect(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  if (width <= 0 || height <= 0) return;
  context.fillStyle = color;
  if (!skin.isPixelated) {
    context.fillRect(x, y, width, height);
    return;
  }
  const block = skin.pixelSizePixels;
  const left = snapDown(x, block);
  const top = snapDown(y, block);
  const right = Math.max(snapNearest(x + width, block), left + block);
  const bottom = Math.max(snapNearest(y + height, block), top + block);
  context.fillRect(left, top, right - left, bottom - top);
}

// Small detail disc (wheels, eyes, pupils, turtle shells): flat, no glow.
export function fillSkinDisc(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  centerX: number,
  centerY: number,
  radius: number,
  color: string,
): void {
  context.fillStyle = color;
  if (skin.isPixelated) {
    fillBlockEllipse(context, skin.pixelSizePixels, centerX, centerY, radius, radius);
    return;
  }
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2);
  context.fill();
}

// Main body rectangle (vehicles, logs) with the skin's halo, glow, outline or pixel bands.
export function drawBodyRect(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  context.save();
  if (skin.heat) {
    const spread = skin.heat.haloSpreadPixels;
    context.globalAlpha = skin.heat.haloAlpha;
    context.fillStyle = color;
    context.fillRect(x - spread, y - spread, width + spread * 2, height + spread * 2);
    context.globalAlpha = 1;
  }
  applyGlow(context, skin, color);
  if (skin.bodyStyle === "outline") {
    const lineWidth = skin.outlineWidthPixels;
    context.globalAlpha = skin.outlineFillAlpha;
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.strokeRect(x + lineWidth / 2, y + lineWidth / 2, width - lineWidth, height - lineWidth);
  } else {
    fillSkinRect(context, skin, x, y, width, height, color);
  }
  context.restore();

  if (skin.isPixelated) {
    const block = skin.pixelSizePixels;
    const top = snapDown(y, block);
    const bottom = Math.max(snapNearest(y + height, block), top + block);
    if (skin.pixelHighlightColor) fillSkinRect(context, skin, x, top, width, block, skin.pixelHighlightColor);
    if (skin.pixelShadeColor) fillSkinRect(context, skin, x, bottom - block, width, block, skin.pixelShadeColor);
  }
}

function traceEllipse(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
): void {
  context.beginPath();
  if (radiusX === radiusY) context.arc(centerX, centerY, radiusX, 0, Math.PI * 2);
  else context.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
}

// Main body ellipse or circle (turtles, frog) with the skin's halo, glow, outline or blocks.
export function drawBodyEllipse(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  color: string,
): void {
  context.save();
  if (skin.heat) {
    const spread = skin.heat.haloSpreadPixels;
    context.globalAlpha = skin.heat.haloAlpha;
    context.fillStyle = color;
    traceEllipse(context, centerX, centerY, radiusX + spread, radiusY + spread);
    context.fill();
    context.globalAlpha = 1;
  }
  applyGlow(context, skin, color);
  context.fillStyle = color;
  if (skin.isPixelated) {
    fillBlockEllipse(context, skin.pixelSizePixels, centerX, centerY, radiusX, radiusY);
  } else if (skin.bodyStyle === "outline") {
    const lineWidth = skin.outlineWidthPixels;
    context.globalAlpha = skin.outlineFillAlpha;
    traceEllipse(context, centerX, centerY, radiusX, radiusY);
    context.fill();
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    traceEllipse(context, centerX, centerY, radiusX - lineWidth / 2, radiusY - lineWidth / 2);
    context.stroke();
  } else {
    traceEllipse(context, centerX, centerY, radiusX, radiusY);
    context.fill();
  }
  context.restore();
}

// Outline of a submerged turtle: a 2 px ring, or the blocks near the circle edge.
export function strokeSkinRing(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  centerX: number,
  centerY: number,
  radius: number,
  color: string,
): void {
  if (!skin.isPixelated) {
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
    return;
  }
  const block = skin.pixelSizePixels;
  context.fillStyle = color;
  for (let blockY = snapDown(centerY - radius, block); blockY < centerY + radius; blockY += block) {
    for (let blockX = snapDown(centerX - radius, block); blockX < centerX + radius; blockX += block) {
      const distance = Math.hypot(blockX + block / 2 - centerX, blockY + block / 2 - centerY);
      if (distance <= radius && distance > radius - block) context.fillRect(blockX, blockY, block, block);
    }
  }
}

// Border of a goal bay: an inset stroke, or four block-thick bands when pixelated.
export function strokeBayBorder(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const borderWidth = skin.bayBorderWidthPixels;
  const color = skin.bayBorderColor;
  if (skin.isPixelated) {
    fillSkinRect(context, skin, x, y, width, borderWidth, color);
    fillSkinRect(context, skin, x, y + height - borderWidth, width, borderWidth, color);
    fillSkinRect(context, skin, x, y, borderWidth, height, color);
    fillSkinRect(context, skin, x + width - borderWidth, y, borderWidth, height, color);
    return;
  }
  context.save();
  applyGlow(context, skin, color);
  context.strokeStyle = color;
  context.lineWidth = borderWidth;
  const inset = borderWidth / 2;
  context.strokeRect(x + inset, y + inset, width - borderWidth, height - borderWidth);
  context.restore();
}

// Glowing flat rectangle (timer bar): glow only in skins that have it.
export function fillGlowRect(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  context.save();
  applyGlow(context, skin, color);
  fillSkinRect(context, skin, x, y, width, height, color);
  context.restore();
}

// One jump leg: a rotated rectangle starting at (startX, startY), or blocks along it.
export function drawFrogLeg(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  startX: number,
  startY: number,
  horizontalSign: number,
  angle: number,
  lengthPixels: number,
  thicknessPixels: number,
  color: string,
): void {
  context.fillStyle = color;
  if (skin.isPixelated) {
    const block = skin.pixelSizePixels;
    const steps = Math.max(1, Math.ceil(lengthPixels / block));
    for (let step = 1; step <= steps; step += 1) {
      const distance = (lengthPixels * step) / steps;
      const pointX = startX + horizontalSign * Math.cos(angle) * distance;
      const pointY = startY + horizontalSign * Math.sin(angle) * distance;
      context.fillRect(snapDown(pointX, block), snapDown(pointY, block), block, block);
    }
    return;
  }
  context.save();
  context.translate(startX, startY);
  context.rotate(angle);
  context.fillRect(horizontalSign === 1 ? 0 : -lengthPixels, -thicknessPixels / 2, lengthPixels, thicknessPixels);
  context.restore();
}

// Focus corners around a cell (experimental); nothing when the skin has no reticle.
export function drawReticle(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  cellLeft: number,
  cellTop: number,
  cellSize: number,
): void {
  const reticle = skin.reticle;
  if (!reticle) return;
  const left = cellLeft - reticle.marginPixels;
  const top = cellTop - reticle.marginPixels;
  const right = cellLeft + cellSize + reticle.marginPixels;
  const bottom = cellTop + cellSize + reticle.marginPixels;
  const arm = reticle.armPixels;
  context.save();
  context.strokeStyle = reticle.color;
  context.lineWidth = reticle.lineWidthPixels;
  context.beginPath();
  context.moveTo(left, top + arm);
  context.lineTo(left, top);
  context.lineTo(left + arm, top);
  context.moveTo(right - arm, top);
  context.lineTo(right, top);
  context.lineTo(right, top + arm);
  context.moveTo(right, bottom - arm);
  context.lineTo(right, bottom);
  context.lineTo(right - arm, bottom);
  context.moveTo(left + arm, bottom);
  context.lineTo(left, bottom);
  context.lineTo(left, bottom - arm);
  context.stroke();
  context.restore();
}

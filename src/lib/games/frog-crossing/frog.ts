import {
  BOARD_COLUMNS,
  CELL_SIZE_PIXELS,
  FROG_BODY_RADIUS_X_PIXELS,
  FROG_BODY_RADIUS_Y_PIXELS,
  FROG_EYE_OFFSET_X_PIXELS,
  FROG_EYE_OFFSET_Y_PIXELS,
  FROG_EYE_RADIUS_PIXELS,
  FROG_LEG_LENGTH_PIXELS,
  FROG_LEG_THICKNESS_PIXELS,
  FROG_PUPIL_RADIUS_PIXELS,
  GOAL_ROW,
  JUMP_DURATION_SECONDS,
  RIVER_BOTTOM_ROW,
  RIVER_TOP_ROW,
  START_COLUMN,
  START_ROW,
  type Direction,
} from "./constants";
import { drawBodyEllipse, drawFrogLeg, drawReticle, fillSkinDisc } from "./skin-draw";
import type { FrogCrossingSkin } from "./skins";

const MAXIMUM_FROG_X_PIXELS = (BOARD_COLUMNS - 1) * CELL_SIZE_PIXELS; // 760

export function isRiverRow(row: number): boolean {
  return row >= RIVER_TOP_ROW && row <= RIVER_BOTTOM_ROW;
}

// Draws the frog figure centered on (centerX, centerY). Also used for the frogs sitting in the bays.
export function drawFrogFigure(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  centerX: number,
  centerY: number,
  isDead: boolean,
  isJumping: boolean,
): void {
  const bodyColor = isDead ? skin.frogDeadColor : skin.frogColor;
  if (isJumping) {
    for (const horizontalSign of [-1, 1]) {
      for (const verticalSign of [-1, 1]) {
        drawFrogLeg(
          context,
          skin,
          centerX + horizontalSign * FROG_BODY_RADIUS_X_PIXELS,
          centerY + verticalSign * (FROG_BODY_RADIUS_Y_PIXELS - 2),
          horizontalSign,
          (horizontalSign * verticalSign * Math.PI) / 4,
          FROG_LEG_LENGTH_PIXELS,
          FROG_LEG_THICKNESS_PIXELS,
          bodyColor,
        );
      }
    }
  }

  drawBodyEllipse(context, skin, centerX, centerY, FROG_BODY_RADIUS_X_PIXELS, FROG_BODY_RADIUS_Y_PIXELS, bodyColor);

  for (const horizontalSign of [-1, 1]) {
    const eyeX = centerX + horizontalSign * FROG_EYE_OFFSET_X_PIXELS;
    const eyeY = centerY + FROG_EYE_OFFSET_Y_PIXELS;
    fillSkinDisc(context, skin, eyeX, eyeY, FROG_EYE_RADIUS_PIXELS, skin.frogEyeColor);
    fillSkinDisc(context, skin, eyeX, eyeY, FROG_PUPIL_RADIUS_PIXELS, skin.frogPupilColor);
  }
}

export class Frog {
  x = START_COLUMN * CELL_SIZE_PIXELS; // left edge in pixels; continuous on the river
  row = START_ROW;
  isJumping = false;
  isDead = false;
  private jumpElapsedSeconds = 0;
  private jumpFromX = this.x;
  private jumpFromRow = this.row;
  private jumpToX = this.x;
  private jumpToRow = this.row;
  private pendingDirection: Direction | null = null;

  resetToStart(): void {
    this.x = START_COLUMN * CELL_SIZE_PIXELS;
    this.row = START_ROW;
    this.isJumping = false;
    this.isDead = false;
    this.jumpElapsedSeconds = 0;
    this.pendingDirection = null;
  }

  // Starts a jump, or keeps it as the single pending direction while a jump is in progress.
  requestJump(direction: Direction): void {
    if (this.isJumping) {
      this.pendingDirection = direction;
      return;
    }
    this.startJump(direction);
  }

  // Advances the jump. Returns true on the frame the frog lands.
  // A pending direction starts on the next update, after the engine has resolved the landing.
  update(deltaSeconds: number): boolean {
    if (!this.isJumping) {
      if (this.pendingDirection !== null) {
        const direction = this.pendingDirection;
        this.pendingDirection = null;
        this.startJump(direction);
      }
      return false;
    }
    this.jumpElapsedSeconds += deltaSeconds;
    if (this.jumpElapsedSeconds < JUMP_DURATION_SECONDS) return false;

    this.isJumping = false;
    this.row = this.jumpToRow;
    this.x = isRiverRow(this.row)
      ? this.jumpToX
      : Math.round(this.jumpToX / CELL_SIZE_PIXELS) * CELL_SIZE_PIXELS;
    return true;
  }

  // Marks the frog dead where it is; an unfinished jump and any pending direction are dropped.
  die(): void {
    this.isDead = true;
    this.isJumping = false;
    this.pendingDirection = null;
  }

  // Moves the frog with the river entity it stands on.
  carry(deltaPixels: number): void {
    this.x += deltaPixels;
  }

  centerX(): number {
    return this.x + CELL_SIZE_PIXELS / 2;
  }

  draw(context: CanvasRenderingContext2D, skin: FrogCrossingSkin): void {
    let drawX = this.x;
    let drawRow = this.row;
    if (this.isJumping) {
      const progress = Math.min(this.jumpElapsedSeconds / JUMP_DURATION_SECONDS, 1);
      drawX = this.jumpFromX + (this.jumpToX - this.jumpFromX) * progress;
      drawRow = this.jumpFromRow + (this.jumpToRow - this.jumpFromRow) * progress;
    }
    drawFrogFigure(
      context,
      skin,
      drawX + CELL_SIZE_PIXELS / 2,
      drawRow * CELL_SIZE_PIXELS + CELL_SIZE_PIXELS / 2,
      this.isDead,
      this.isJumping,
    );
    drawReticle(context, skin, drawX, drawRow * CELL_SIZE_PIXELS, CELL_SIZE_PIXELS);
  }

  private startJump(direction: Direction): void {
    let targetX = this.x;
    let targetRow = this.row;
    if (direction === "up") targetRow -= 1;
    else if (direction === "down") targetRow += 1;
    else if (direction === "left") targetX -= CELL_SIZE_PIXELS;
    else targetX += CELL_SIZE_PIXELS;

    if (targetRow < GOAL_ROW || targetRow > START_ROW) return;
    if (targetX < 0 || targetX > MAXIMUM_FROG_X_PIXELS) return;

    this.isJumping = true;
    this.jumpElapsedSeconds = 0;
    this.jumpFromX = this.x;
    this.jumpFromRow = this.row;
    this.jumpToX = targetX;
    this.jumpToRow = targetRow;
  }
}

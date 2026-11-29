import type { GameEngine, GameEngineCallbacks, GameEngineFactory, GameSnapshot } from "../game-engine";
import { CANVAS_HEIGHT, CANVAS_WIDTH, MAXIMUM_FRAME_SECONDS } from "../shared/canvas";
import { KeyboardInput } from "../shared/keyboard-input";
import {
  CELL_SIZE_PIXELS,
  DYING_DURATION_SECONDS,
  GAME_KEY_CODES,
  GOAL_BAY_FIRST_COLUMNS,
  GOAL_BAY_WIDTH_CELLS,
  GOAL_ROW,
  INITIAL_LIVES,
  INITIAL_ROUND_SECONDS,
  LANE_DASH_LENGTH_PIXELS,
  LANE_DASH_SPACING_PIXELS,
  MEDIAN_ROW,
  MINIMUM_ROUND_SECONDS,
  POINTS_PER_GOAL,
  POINTS_PER_NEW_ROW,
  POINTS_PER_REMAINING_SECOND,
  POINTS_PER_ROUND,
  RIVER_BOTTOM_ROW,
  RIVER_TOP_ROW,
  ROAD_BOTTOM_ROW,
  ROAD_TOP_ROW,
  ROUND_SECONDS_DECREMENT_PER_LEVEL,
  START_ROW,
  TIMER_BAR_HEIGHT_PIXELS,
  TIMER_BAR_WIDTH_PIXELS,
  TIMER_BAR_X_PIXELS,
  TIMER_BAR_Y_PIXELS,
  TIMER_ROW,
  type Direction,
  type Lane,
} from "./constants";
import { drawFrogFigure, Frog, isRiverRow } from "./frog";
import { buildLanes, drawLanes, findLane, findSupport, hitsVehicle, updateLanes } from "./lanes";
import { fillGlowRect, fillSkinRect, strokeBayBorder } from "./skin-draw";
import { DEFAULT_SKIN_ID, SKINS, type FrogCrossingSkin, type SkinId } from "./skins";

type FrogCrossingPhase = "playing" | "dying" | "game-over";

const KEY_DIRECTIONS: Readonly<Record<(typeof GAME_KEY_CODES)[number], Direction>> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

function roundSecondsForLevel(level: number): number {
  return Math.max(INITIAL_ROUND_SECONDS - ROUND_SECONDS_DECREMENT_PER_LEVEL * (level - 1), MINIMUM_ROUND_SECONDS);
}

class FrogCrossingEngine implements GameEngine {
  private readonly context: CanvasRenderingContext2D;
  private readonly callbacks: GameEngineCallbacks;
  private readonly input = new KeyboardInput(GAME_KEY_CODES);

  private lanes: Lane[] = buildLanes(1);
  private readonly frog = new Frog();
  private occupiedBays: boolean[] = GOAL_BAY_FIRST_COLUMNS.map(() => false);
  private score = 0;
  private lives = INITIAL_LIVES;
  private level = 1;
  private roundSecondsRemaining = roundSecondsForLevel(1);
  private highestRowThisTrip = START_ROW;
  private dyingSecondsRemaining = 0;
  private phase: FrogCrossingPhase = "playing";
  private skinId: SkinId = DEFAULT_SKIN_ID;

  private isPaused = false;
  private animationFrameId: number | null = null;
  private lastTimestamp: number | null = null;
  private lastEmittedSnapshot: GameSnapshot | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Frog Crossing: the 2D canvas context is not available.");
    this.context = context;
    this.callbacks = callbacks;
  }

  start(): void {
    if (this.animationFrameId !== null) return;
    this.startNewGame();
    this.animationFrameId = requestAnimationFrame(this.loop);
  }

  setPaused(isPaused: boolean): void {
    this.isPaused = isPaused;
  }

  restart(): void {
    this.startNewGame();
  }

  endGame(): void {
    if (this.phase === "game-over") return;
    this.finishGame();
  }

  // The loop redraws every frame, also while paused and after game over, so the new skin shows at once.
  setSkin(skinId: SkinId): void {
    this.skinId = skinId;
  }

  destroy(): void {
    if (this.animationFrameId !== null) cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
    this.input.detach();
  }

  // ── Game state ────────────────────────────────────────────────────────────────

  private startNewGame(): void {
    this.score = 0;
    this.lives = INITIAL_LIVES;
    this.level = 1;
    this.lanes = buildLanes(this.level);
    this.occupiedBays = GOAL_BAY_FIRST_COLUMNS.map(() => false);
    this.roundSecondsRemaining = roundSecondsForLevel(this.level);
    this.startTrip();
    this.dyingSecondsRemaining = 0;
    this.phase = "playing";
    this.lastTimestamp = null;
    // Always emit: the player has just reset its HUD to its own defaults.
    this.lastEmittedSnapshot = null;
    this.input.attach();
    this.emitSnapshotIfChanged();
  }

  private finishGame(): void {
    this.phase = "game-over";
    this.input.detach();
    this.emitSnapshotIfChanged();
    this.callbacks.onGameOver(this.score);
  }

  private emitSnapshotIfChanged(): void {
    const previous = this.lastEmittedSnapshot;
    if (
      previous &&
      previous.score === this.score &&
      previous.lives === this.lives &&
      previous.level === this.level
    ) {
      return;
    }
    this.lastEmittedSnapshot = { score: this.score, lives: this.lives, level: this.level };
    this.callbacks.onSnapshotChange(this.lastEmittedSnapshot);
  }

  // ── Update ────────────────────────────────────────────────────────────────────

  private readonly loop = (timestamp: number): void => {
    if (this.isPaused) {
      // Forget the timestamp so resuming does not count the paused time, and discard
      // jumps pressed while paused so the frog does not jump on its own when resuming.
      this.lastTimestamp = null;
      GAME_KEY_CODES.forEach((keyCode) => this.input.consumePress(keyCode));
    } else {
      const deltaSeconds =
        this.lastTimestamp === null
          ? 0
          : Math.min((timestamp - this.lastTimestamp) / 1000, MAXIMUM_FRAME_SECONDS);
      this.lastTimestamp = timestamp;
      this.update(deltaSeconds);
      this.emitSnapshotIfChanged();
    }
    this.draw();
    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  private update(deltaSeconds: number): void {
    if (this.phase === "game-over") return;

    if (this.phase === "dying") {
      // The lanes keep moving, the timer is frozen and presses are discarded.
      GAME_KEY_CODES.forEach((keyCode) => this.input.consumePress(keyCode));
      updateLanes(this.lanes, deltaSeconds);
      this.dyingSecondsRemaining -= deltaSeconds;
      if (this.dyingSecondsRemaining <= 0) this.respawn();
      return;
    }

    for (const keyCode of GAME_KEY_CODES) {
      if (this.input.consumePress(keyCode)) this.frog.requestJump(KEY_DIRECTIONS[keyCode]);
    }

    updateLanes(this.lanes, deltaSeconds);
    if (this.frog.update(deltaSeconds)) this.resolveLanding();
    if (!this.isPlaying()) return;

    if (!this.frog.isJumping) {
      if (hitsVehicle(this.lanes, this.frog.row, this.frog.centerX())) {
        this.killFrog();
        return;
      }
      if (isRiverRow(this.frog.row)) {
        // On the river the frog travels with the log or turtles under it, or drowns without them.
        const lane = findLane(this.lanes, this.frog.row);
        const support = findSupport(this.lanes, this.frog.row, this.frog.centerX());
        if (!lane || !support) {
          this.killFrog();
          return;
        }
        this.frog.carry(lane.speedPixelsPerSecond * lane.direction * deltaSeconds);
        const centerX = this.frog.centerX();
        if (centerX < 0 || centerX > CANVAS_WIDTH) {
          this.killFrog();
          return;
        }
      }
    }

    this.roundSecondsRemaining = Math.max(this.roundSecondsRemaining - deltaSeconds, 0);
    if (this.roundSecondsRemaining === 0) this.killFrog();
  }

  // A method instead of an inline comparison: a landing can change the phase mid-update,
  // and TypeScript would keep this.phase narrowed to "playing".
  private isPlaying(): boolean {
    return this.phase === "playing";
  }

  private resolveLanding(): void {
    const row = this.frog.row;
    if (row === GOAL_ROW) {
      this.resolveGoalLanding();
      return;
    }
    // +10 for each row from 13 to 2 reached for the first time in this trip.
    if (row >= RIVER_TOP_ROW && row < this.highestRowThisTrip) {
      this.highestRowThisTrip = row;
      this.score += POINTS_PER_NEW_ROW;
    }
  }

  private resolveGoalLanding(): void {
    const centerX = this.frog.centerX();
    const bayIndex = GOAL_BAY_FIRST_COLUMNS.findIndex((firstColumn) => {
      const bayLeft = firstColumn * CELL_SIZE_PIXELS;
      return centerX >= bayLeft && centerX < bayLeft + GOAL_BAY_WIDTH_CELLS * CELL_SIZE_PIXELS;
    });
    if (bayIndex === -1 || this.occupiedBays[bayIndex]) {
      this.killFrog();
      return;
    }

    this.occupiedBays[bayIndex] = true;
    this.score += POINTS_PER_GOAL + Math.floor(this.roundSecondsRemaining) * POINTS_PER_REMAINING_SECOND;
    if (this.occupiedBays.every((isOccupied) => isOccupied)) {
      this.completeRound();
      return;
    }
    // A new frog leaves the start; the round timer keeps running.
    this.startTrip();
  }

  private completeRound(): void {
    this.score += POINTS_PER_ROUND;
    this.level += 1;
    this.occupiedBays = GOAL_BAY_FIRST_COLUMNS.map(() => false);
    this.lanes = buildLanes(this.level);
    this.roundSecondsRemaining = roundSecondsForLevel(this.level);
    this.startTrip();
  }

  private killFrog(): void {
    this.lives -= 1;
    this.frog.die();
    if (this.lives <= 0) {
      this.lives = 0;
      this.finishGame();
      return;
    }
    this.phase = "dying";
    this.dyingSecondsRemaining = DYING_DURATION_SECONDS;
  }

  // After dying: back to the start with the full round timer; occupied bays are kept.
  private respawn(): void {
    this.roundSecondsRemaining = roundSecondsForLevel(this.level);
    this.phase = "playing";
    this.startTrip();
  }

  private startTrip(): void {
    this.frog.resetToStart();
    this.highestRowThisTrip = START_ROW;
  }

  // ── Draw ──────────────────────────────────────────────────────────────────────

  private draw(): void {
    const context = this.context;
    const skin = SKINS[this.skinId];
    context.imageSmoothingEnabled = !skin.isPixelated;
    this.drawZones(context, skin);
    this.drawBays(context, skin);
    this.drawTimerBar(context, skin);
    drawLanes(context, this.lanes, skin);
    this.frog.draw(context, skin);
  }

  private drawRowBand(context: CanvasRenderingContext2D, skin: FrogCrossingSkin, row: number, color: string): void {
    fillSkinRect(context, skin, 0, row * CELL_SIZE_PIXELS, CANVAS_WIDTH, CELL_SIZE_PIXELS, color);
  }

  private drawZones(context: CanvasRenderingContext2D, skin: FrogCrossingSkin): void {
    fillSkinRect(context, skin, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT, skin.roadColor);
    this.drawRowBand(context, skin, TIMER_ROW, skin.timerZoneColor);
    this.drawRowBand(context, skin, GOAL_ROW, skin.hedgeColor);
    for (let row = RIVER_TOP_ROW; row <= RIVER_BOTTOM_ROW; row += 1) this.drawRowBand(context, skin, row, skin.riverColor);
    this.drawRowBand(context, skin, MEDIAN_ROW, skin.safeZoneColor);
    for (let row = ROAD_TOP_ROW; row <= ROAD_BOTTOM_ROW; row += 1) this.drawRowBand(context, skin, row, skin.roadColor);
    this.drawRowBand(context, skin, START_ROW, skin.safeZoneColor);

    // Dashed lines between road lanes.
    for (let row = ROAD_TOP_ROW + 1; row <= ROAD_BOTTOM_ROW; row += 1) {
      const lineY = row * CELL_SIZE_PIXELS - 1;
      for (let dashX = 0; dashX < CANVAS_WIDTH; dashX += LANE_DASH_SPACING_PIXELS) {
        fillSkinRect(context, skin, dashX, lineY, LANE_DASH_LENGTH_PIXELS, 2, skin.laneDashColor);
      }
    }
  }

  private drawBays(context: CanvasRenderingContext2D, skin: FrogCrossingSkin): void {
    const bayTop = GOAL_ROW * CELL_SIZE_PIXELS;
    const bayWidth = GOAL_BAY_WIDTH_CELLS * CELL_SIZE_PIXELS;
    GOAL_BAY_FIRST_COLUMNS.forEach((firstColumn, bayIndex) => {
      const bayLeft = firstColumn * CELL_SIZE_PIXELS;
      fillSkinRect(context, skin, bayLeft, bayTop, bayWidth, CELL_SIZE_PIXELS, skin.bayColor);
      strokeBayBorder(context, skin, bayLeft, bayTop, bayWidth, CELL_SIZE_PIXELS);
      if (this.occupiedBays[bayIndex]) {
        drawFrogFigure(context, skin, bayLeft + bayWidth / 2, bayTop + CELL_SIZE_PIXELS / 2, false, false);
      }
    });
  }

  private drawTimerBar(context: CanvasRenderingContext2D, skin: FrogCrossingSkin): void {
    const remainingFraction = this.roundSecondsRemaining / roundSecondsForLevel(this.level);
    let color = skin.timerLowColor;
    if (remainingFraction > 0.5) color = skin.timerHighColor;
    else if (remainingFraction > 0.25) color = skin.timerMediumColor;
    fillGlowRect(
      context,
      skin,
      TIMER_BAR_X_PIXELS,
      TIMER_BAR_Y_PIXELS,
      TIMER_BAR_WIDTH_PIXELS * remainingFraction,
      TIMER_BAR_HEIGHT_PIXELS,
      color,
    );
  }
}

export const createFrogCrossingEngine: GameEngineFactory = (canvas, callbacks) =>
  new FrogCrossingEngine(canvas, callbacks);

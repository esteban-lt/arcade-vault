import { CANVAS_WIDTH } from "../shared/canvas";
import {
  CELL_SIZE_PIXELS,
  LANE_DEFINITIONS,
  LANE_LOOP_PIXELS,
  LEVEL_SPEED_MULTIPLIER,
  LOG_HEIGHT_PIXELS,
  LOG_STRIPE_WIDTH_PIXELS,
  MAXIMUM_SPEED_LEVEL,
  ROAD_BOTTOM_ROW,
  ROAD_TOP_ROW,
  TRUCK_CAB_LENGTH_PIXELS,
  TURTLE_RADIUS_PIXELS,
  TURTLE_SHELL_RADIUS_PIXELS,
  TURTLE_SUBMERGED_SECONDS,
  TURTLE_VISIBLE_SECONDS,
  VEHICLE_BODY_HEIGHT_PIXELS,
  VEHICLE_HORIZONTAL_INSET_PIXELS,
  WHEEL_RADIUS_PIXELS,
  FROG_HIT_HALF_WIDTH_PIXELS,
  type Lane,
  type LaneEntity,
} from "./constants";
import { drawBodyEllipse, drawBodyRect, fillSkinDisc, fillSkinRect, strokeSkinRing } from "./skin-draw";
import type { FrogCrossingSkin } from "./skins";

const DIVE_CYCLE_SECONDS = TURTLE_VISIBLE_SECONDS + TURTLE_SUBMERGED_SECONDS;

function isRoadRow(row: number): boolean {
  return row >= ROAD_TOP_ROW && row <= ROAD_BOTTOM_ROW;
}

function entityWidthPixels(entity: LaneEntity): number {
  return entity.widthCells * CELL_SIZE_PIXELS;
}

// Keeps each entity inside a 960 px window so the gaps of the lane are preserved:
// right movers live in [−160, 800), left movers in [−width, 960 − width).
function wrapEntity(entity: LaneEntity, direction: 1 | -1): void {
  if (direction === 1) {
    while (entity.x >= CANVAS_WIDTH) entity.x -= LANE_LOOP_PIXELS;
  } else {
    while (entity.x + entityWidthPixels(entity) <= 0) entity.x += LANE_LOOP_PIXELS;
  }
}

function isSubmergedAt(diveTimerSeconds: number): boolean {
  return diveTimerSeconds % DIVE_CYCLE_SECONDS >= TURTLE_VISIBLE_SECONDS;
}

export function laneSpeedMultiplier(level: number): number {
  return LEVEL_SPEED_MULTIPLIER ** (Math.min(level, MAXIMUM_SPEED_LEVEL) - 1);
}

export function buildLanes(level: number): Lane[] {
  const speedMultiplier = laneSpeedMultiplier(level);
  return LANE_DEFINITIONS.map((definition) => {
    const entities = definition.startColumns.map((startColumn): LaneEntity => {
      const divingGroup = definition.divingGroups.find((group) => group.startColumn === startColumn);
      const diveTimerSeconds = divingGroup ? divingGroup.offsetSeconds : 0;
      const entity: LaneEntity = {
        kind: definition.kind,
        x: startColumn * CELL_SIZE_PIXELS,
        widthCells: definition.widthCells,
        divesUnderwater: divingGroup !== undefined,
        diveTimerSeconds,
        isSubmerged: divingGroup !== undefined && isSubmergedAt(diveTimerSeconds),
      };
      wrapEntity(entity, definition.direction);
      return entity;
    });
    return {
      row: definition.row,
      direction: definition.direction,
      speedPixelsPerSecond: definition.baseSpeedPixelsPerSecond * speedMultiplier,
      vehicleColorRole: definition.vehicleColorRole,
      entities,
    };
  });
}

export function updateLanes(lanes: Lane[], deltaSeconds: number): void {
  for (const lane of lanes) {
    const deltaPixels = lane.speedPixelsPerSecond * lane.direction * deltaSeconds;
    for (const entity of lane.entities) {
      entity.x += deltaPixels;
      wrapEntity(entity, lane.direction);
      if (entity.divesUnderwater) {
        entity.diveTimerSeconds = (entity.diveTimerSeconds + deltaSeconds) % DIVE_CYCLE_SECONDS;
        entity.isSubmerged = isSubmergedAt(entity.diveTimerSeconds);
      }
    }
  }
}

export function findLane(lanes: readonly Lane[], row: number): Lane | undefined {
  return lanes.find((lane) => lane.row === row);
}

// True when a road entity of that row overlaps [centerX − 14, centerX + 14].
export function hitsVehicle(lanes: readonly Lane[], row: number, centerX: number): boolean {
  if (!isRoadRow(row)) return false;
  const lane = findLane(lanes, row);
  if (!lane) return false;
  const hitLeft = centerX - FROG_HIT_HALF_WIDTH_PIXELS;
  const hitRight = centerX + FROG_HIT_HALF_WIDTH_PIXELS;
  return lane.entities.some((entity) => entity.x < hitRight && entity.x + entityWidthPixels(entity) > hitLeft);
}

// The log or visible turtle group under centerX in that river row, or null.
export function findSupport(lanes: readonly Lane[], row: number, centerX: number): LaneEntity | null {
  if (isRoadRow(row)) return null;
  const lane = findLane(lanes, row);
  if (!lane) return null;
  const support = lane.entities.find(
    (entity) =>
      (entity.kind === "log" || entity.kind === "turtles") &&
      !entity.isSubmerged &&
      centerX >= entity.x &&
      centerX < entity.x + entityWidthPixels(entity),
  );
  return support ?? null;
}

function drawCar(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  entity: LaneEntity,
  rowTop: number,
  color: string,
): void {
  const bodyLeft = entity.x + VEHICLE_HORIZONTAL_INSET_PIXELS;
  const bodyTop = rowTop + (CELL_SIZE_PIXELS - VEHICLE_BODY_HEIGHT_PIXELS) / 2;
  const bodyWidth = entityWidthPixels(entity) - VEHICLE_HORIZONTAL_INSET_PIXELS * 2;
  drawBodyRect(context, skin, bodyLeft, bodyTop, bodyWidth, VEHICLE_BODY_HEIGHT_PIXELS, color);
  const wheelInset = WHEEL_RADIUS_PIXELS + 2;
  for (const wheelX of [bodyLeft + wheelInset, bodyLeft + bodyWidth - wheelInset]) {
    for (const wheelY of [bodyTop, bodyTop + VEHICLE_BODY_HEIGHT_PIXELS]) {
      fillSkinDisc(context, skin, wheelX, wheelY, WHEEL_RADIUS_PIXELS, skin.wheelColor);
    }
  }
}

function drawTruck(
  context: CanvasRenderingContext2D,
  skin: FrogCrossingSkin,
  entity: LaneEntity,
  rowTop: number,
  color: string,
  direction: 1 | -1,
): void {
  const bodyLeft = entity.x + VEHICLE_HORIZONTAL_INSET_PIXELS;
  const bodyTop = rowTop + (CELL_SIZE_PIXELS - VEHICLE_BODY_HEIGHT_PIXELS) / 2;
  const bodyWidth = entityWidthPixels(entity) - VEHICLE_HORIZONTAL_INSET_PIXELS * 2;
  drawBodyRect(context, skin, bodyLeft, bodyTop, bodyWidth, VEHICLE_BODY_HEIGHT_PIXELS, color);
  const cabLeft = direction === 1 ? bodyLeft + bodyWidth - TRUCK_CAB_LENGTH_PIXELS : bodyLeft;
  fillSkinRect(context, skin, cabLeft, bodyTop, TRUCK_CAB_LENGTH_PIXELS, VEHICLE_BODY_HEIGHT_PIXELS, skin.truckCabColor);
}

function drawLog(context: CanvasRenderingContext2D, skin: FrogCrossingSkin, entity: LaneEntity, rowTop: number): void {
  const logTop = rowTop + (CELL_SIZE_PIXELS - LOG_HEIGHT_PIXELS) / 2;
  const logWidth = entityWidthPixels(entity);
  drawBodyRect(context, skin, entity.x, logTop, logWidth, LOG_HEIGHT_PIXELS, skin.logColor);
  const stripeInset = 6;
  for (const stripeY of [logTop + LOG_HEIGHT_PIXELS / 3, logTop + (LOG_HEIGHT_PIXELS * 2) / 3]) {
    fillSkinRect(
      context,
      skin,
      entity.x + stripeInset,
      stripeY - LOG_STRIPE_WIDTH_PIXELS / 2,
      logWidth - stripeInset * 2,
      LOG_STRIPE_WIDTH_PIXELS,
      skin.logStripeColor,
    );
  }
}

function drawTurtles(context: CanvasRenderingContext2D, skin: FrogCrossingSkin, entity: LaneEntity, rowTop: number): void {
  const centerY = rowTop + CELL_SIZE_PIXELS / 2;
  for (let index = 0; index < entity.widthCells; index += 1) {
    const centerX = entity.x + index * CELL_SIZE_PIXELS + CELL_SIZE_PIXELS / 2;
    if (entity.isSubmerged) {
      strokeSkinRing(context, skin, centerX, centerY, TURTLE_RADIUS_PIXELS, skin.turtleSubmergedStrokeColor);
      continue;
    }
    drawBodyEllipse(context, skin, centerX, centerY, TURTLE_RADIUS_PIXELS, TURTLE_RADIUS_PIXELS, skin.turtleColor);
    fillSkinDisc(context, skin, centerX, centerY, TURTLE_SHELL_RADIUS_PIXELS, skin.turtleShellColor);
  }
}

export function drawLanes(context: CanvasRenderingContext2D, lanes: readonly Lane[], skin: FrogCrossingSkin): void {
  for (const lane of lanes) {
    const rowTop = lane.row * CELL_SIZE_PIXELS;
    const vehicleColor = skin.vehicleColors[lane.vehicleColorRole ?? "truck"];
    for (const entity of lane.entities) {
      if (entity.kind === "car") drawCar(context, skin, entity, rowTop, vehicleColor);
      else if (entity.kind === "truck") drawTruck(context, skin, entity, rowTop, vehicleColor, lane.direction);
      else if (entity.kind === "log") drawLog(context, skin, entity, rowTop);
      else drawTurtles(context, skin, entity, rowTop);
    }
  }
}

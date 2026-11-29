// Starting balance values defined in specs/17-frog-crossing-game.md (game designed from scratch).

export type Direction = "up" | "down" | "left" | "right";
export type LaneEntityKind = "car" | "truck" | "log" | "turtles";
// Each skin gives the body color of every vehicle role.
export type VehicleColorRole = "slow-car" | "medium-car" | "fast-car" | "truck";

export type LaneEntity = {
  kind: LaneEntityKind;
  x: number; // left edge in pixels, inside the lane loop
  widthCells: number; // 1–4
  divesUnderwater: boolean; // only turtles
  diveTimerSeconds: number; // position inside the visible + submerged cycle
  isSubmerged: boolean;
};

export type Lane = {
  row: number;
  direction: 1 | -1; // 1 = moves right
  speedPixelsPerSecond: number;
  vehicleColorRole: VehicleColorRole | null; // null in river lanes
  entities: LaneEntity[];
};

export const GAME_KEY_CODES = [
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "KeyW", "KeyS", "KeyA", "KeyD",
] as const;
export const INITIAL_LIVES = 3;

export const BOARD_COLUMNS = 20;
export const BOARD_ROWS = 15;
export const CELL_SIZE_PIXELS = 40; // 20 × 40 = 800, 15 × 40 = 600

export const TIMER_ROW = 0;
export const GOAL_ROW = 1;
export const RIVER_TOP_ROW = 2;
export const RIVER_BOTTOM_ROW = 7;
export const MEDIAN_ROW = 8;
export const ROAD_TOP_ROW = 9;
export const ROAD_BOTTOM_ROW = 13;
export const START_ROW = 14;
export const START_COLUMN = 10;

export const GOAL_BAY_FIRST_COLUMNS = [1, 5, 9, 13, 17] as const; // each bay is 2 columns wide
export const GOAL_BAY_WIDTH_CELLS = 2;

export const JUMP_DURATION_SECONDS = 0.12;
export const FROG_HIT_HALF_WIDTH_PIXELS = 14; // road collision box: frog center ± 14 px
export const DYING_DURATION_SECONDS = 1;

export const LANE_LOOP_PIXELS = 960; // 24 cells
export const LEVEL_SPEED_MULTIPLIER = 1.15;
export const MAXIMUM_SPEED_LEVEL = 8;
export const TURTLE_VISIBLE_SECONDS = 3;
export const TURTLE_SUBMERGED_SECONDS = 1.5;

export const INITIAL_ROUND_SECONDS = 60;
export const ROUND_SECONDS_DECREMENT_PER_LEVEL = 5;
export const MINIMUM_ROUND_SECONDS = 30;

export const POINTS_PER_NEW_ROW = 10;
export const POINTS_PER_GOAL = 50;
export const POINTS_PER_REMAINING_SECOND = 10;
export const POINTS_PER_ROUND = 200;

// Level 1 lanes. Start columns are positions inside the 24-cell loop.
export type LaneDefinition = {
  row: number;
  kind: LaneEntityKind;
  widthCells: number;
  direction: 1 | -1;
  baseSpeedPixelsPerSecond: number;
  startColumns: readonly number[];
  vehicleColorRole: VehicleColorRole | null;
  // Turtle groups that dive, by start column, with their dive-cycle offset in seconds.
  divingGroups: readonly { startColumn: number; offsetSeconds: number }[];
};

export const LANE_DEFINITIONS: readonly LaneDefinition[] = [
  { row: 13, kind: "car", widthCells: 1, direction: -1, baseSpeedPixelsPerSecond: 60, startColumns: [0, 6, 12, 18], vehicleColorRole: "slow-car", divingGroups: [] },
  { row: 12, kind: "car", widthCells: 1, direction: 1, baseSpeedPixelsPerSecond: 90, startColumns: [2, 10, 18], vehicleColorRole: "medium-car", divingGroups: [] },
  { row: 11, kind: "truck", widthCells: 2, direction: -1, baseSpeedPixelsPerSecond: 75, startColumns: [1, 9, 17], vehicleColorRole: "truck", divingGroups: [] },
  { row: 10, kind: "car", widthCells: 1, direction: 1, baseSpeedPixelsPerSecond: 150, startColumns: [4, 16], vehicleColorRole: "fast-car", divingGroups: [] },
  { row: 9, kind: "truck", widthCells: 3, direction: -1, baseSpeedPixelsPerSecond: 70, startColumns: [0, 12], vehicleColorRole: "truck", divingGroups: [] },
  {
    row: 7, kind: "turtles", widthCells: 3, direction: -1, baseSpeedPixelsPerSecond: 50, startColumns: [0, 6, 12, 18], vehicleColorRole: null,
    divingGroups: [{ startColumn: 6, offsetSeconds: 0 }, { startColumn: 18, offsetSeconds: 2.25 }],
  },
  { row: 6, kind: "log", widthCells: 3, direction: 1, baseSpeedPixelsPerSecond: 45, startColumns: [0, 8, 16], vehicleColorRole: null, divingGroups: [] },
  { row: 5, kind: "log", widthCells: 4, direction: 1, baseSpeedPixelsPerSecond: 80, startColumns: [0, 9, 17], vehicleColorRole: null, divingGroups: [] },
  {
    row: 4, kind: "turtles", widthCells: 2, direction: -1, baseSpeedPixelsPerSecond: 60, startColumns: [0, 5, 10, 15, 20], vehicleColorRole: null,
    divingGroups: [{ startColumn: 0, offsetSeconds: 0 }, { startColumn: 15, offsetSeconds: 2.25 }],
  },
  { row: 3, kind: "log", widthCells: 2, direction: 1, baseSpeedPixelsPerSecond: 70, startColumns: [0, 6, 12, 18], vehicleColorRole: null, divingGroups: [] },
  { row: 2, kind: "log", widthCells: 3, direction: 1, baseSpeedPixelsPerSecond: 55, startColumns: [1, 9, 17], vehicleColorRole: null, divingGroups: [] },
];

// Drawing geometry (colors live in skins.ts)
export const LANE_DASH_LENGTH_PIXELS = 20;
export const LANE_DASH_SPACING_PIXELS = 40;

export const TIMER_BAR_X_PIXELS = 20;
export const TIMER_BAR_Y_PIXELS = 14;
export const TIMER_BAR_WIDTH_PIXELS = 760;
export const TIMER_BAR_HEIGHT_PIXELS = 12;

export const VEHICLE_HORIZONTAL_INSET_PIXELS = 4; // body is (length − 8) wide
export const VEHICLE_BODY_HEIGHT_PIXELS = 28;
export const WHEEL_RADIUS_PIXELS = 4;
export const TRUCK_CAB_LENGTH_PIXELS = 10;

export const LOG_HEIGHT_PIXELS = 28;
export const LOG_STRIPE_WIDTH_PIXELS = 2;

export const TURTLE_RADIUS_PIXELS = 15;
export const TURTLE_SHELL_RADIUS_PIXELS = 8;

export const FROG_BODY_RADIUS_X_PIXELS = 14;
export const FROG_BODY_RADIUS_Y_PIXELS = 12;
export const FROG_EYE_OFFSET_X_PIXELS = 7;
export const FROG_EYE_OFFSET_Y_PIXELS = -8;
export const FROG_EYE_RADIUS_PIXELS = 4;
export const FROG_PUPIL_RADIUS_PIXELS = 2;
export const FROG_LEG_LENGTH_PIXELS = 6;
export const FROG_LEG_THICKNESS_PIXELS = 3;

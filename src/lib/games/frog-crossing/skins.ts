import { SKIN_BASE_TOKENS, SKIN_LABELS, type SkinId } from "../shared/skins";
import type { VehicleColorRole } from "./constants";

export { DEFAULT_SKIN_ID, isSkinId, SKIN_IDS, type SkinId } from "../shared/skins";

// flat = solid fill; outline = stroked body with a translucent fill.
export type BodyStyle = "flat" | "outline";

// Thermal halo: a larger copy of each body drawn translucent behind it (no shadowBlur).
export type HeatStyle = {
  haloSpreadPixels: number;
  haloAlpha: number;
};

// Focus corners drawn around the live frog's cell.
export type ReticleStyle = {
  color: string;
  lineWidthPixels: number;
  armPixels: number;
  marginPixels: number; // distance outside the 40 px cell
};

// The game draws no text (the HUD is React), so skins define no font.
export type FrogCrossingSkin = {
  id: SkinId;
  label: string; // Spanish label shown in the selector
  // Zones
  roadColor: string; // also the whole-canvas background
  timerZoneColor: string;
  hedgeColor: string;
  bayColor: string;
  bayBorderColor: string;
  bayBorderWidthPixels: number;
  riverColor: string;
  safeZoneColor: string;
  laneDashColor: string;
  // Timer bar
  timerHighColor: string; // above 50 %
  timerMediumColor: string; // above 25 %
  timerLowColor: string;
  // Hazards (road)
  vehicleColors: Readonly<Record<VehicleColorRole, string>>;
  truckCabColor: string;
  wheelColor: string;
  // Supports (river)
  logColor: string;
  logStripeColor: string;
  turtleColor: string;
  turtleShellColor: string;
  turtleSubmergedStrokeColor: string;
  // Player
  frogColor: string;
  frogDeadColor: string;
  frogEyeColor: string;
  frogPupilColor: string;
  // Style
  bodyStyle: BodyStyle; // bodies of vehicles, logs, turtles and the frog
  outlineWidthPixels: number; // outline only
  outlineFillAlpha: number; // outline only
  glowBlurPixels: number; // shadowBlur of bodies, bay borders and timer bar; 0 = none
  isPixelated: boolean; // imageSmoothingEnabled = false, shapes drawn as grid blocks
  pixelSizePixels: number; // block side when isPixelated (divides the 40 px cell)
  pixelHighlightColor: string | null; // top band of vehicles and logs when isPixelated
  pixelShadeColor: string | null; // bottom band of vehicles and logs when isPixelated
  heat: HeatStyle | null;
  reticle: ReticleStyle | null;
};

export const SKINS: Readonly<Record<SkinId, FrogCrossingSkin>> = {
  // The exact look of SPEC 17.
  classic: {
    id: "classic",
    label: SKIN_LABELS.classic,
    roadColor: "#111",
    timerZoneColor: "#000",
    hedgeColor: "#0f3d1a",
    bayColor: "#0a2a4a",
    bayBorderColor: "#d4a017",
    bayBorderWidthPixels: 2,
    riverColor: "#0a2a4a",
    safeZoneColor: "#1f3a1f",
    laneDashColor: "rgba(255,255,255,0.15)",
    timerHighColor: "#39d353",
    timerMediumColor: "#f0d040",
    timerLowColor: "#e04848",
    vehicleColors: { "slow-car": "#f0d040", "medium-car": "#e04848", "fast-car": "#4a8cf0", truck: "#b0b0b0" },
    truckCabColor: "#e0e0e0",
    wheelColor: "#000",
    logColor: "#8b5a2b",
    logStripeColor: "#6b4220",
    turtleColor: "#2fa05a",
    turtleShellColor: "#1f7a40",
    turtleSubmergedStrokeColor: "rgba(47,160,90,0.35)",
    frogColor: "#39d353",
    frogDeadColor: "#e04848",
    frogEyeColor: "#fff",
    frogPupilColor: "#000",
    bodyStyle: "flat",
    outlineWidthPixels: 0,
    outlineFillAlpha: 1,
    glowBlurPixels: 0,
    isPixelated: false,
    pixelSizePixels: 1,
    pixelHighlightColor: null,
    pixelShadeColor: null,
    heat: null,
    reticle: null,
  },
  neon: {
    id: "neon",
    label: SKIN_LABELS.neon,
    roadColor: SKIN_BASE_TOKENS.neon.backgroundColor,
    timerZoneColor: "#000000",
    hedgeColor: "#06240f",
    bayColor: "#020a1f",
    bayBorderColor: "#f5ff00",
    bayBorderWidthPixels: 2,
    riverColor: "#020a1f",
    safeZoneColor: "#0d0624",
    laneDashColor: "rgba(0,245,255,0.30)",
    timerHighColor: "#39ff14",
    timerMediumColor: "#f5ff00",
    timerLowColor: "#ff006e",
    vehicleColors: { "slow-car": "#f5ff00", "medium-car": "#ff006e", "fast-car": "#00f5ff", truck: "#d400ff" },
    truckCabColor: "#ffffff",
    wheelColor: "#c8c8ff",
    logColor: "#ff8a00",
    logStripeColor: "#ffb347",
    turtleColor: "#00f5ff",
    turtleShellColor: "#00a8b0",
    turtleSubmergedStrokeColor: "rgba(0,245,255,0.35)",
    frogColor: "#39ff14",
    frogDeadColor: "#ff006e",
    frogEyeColor: "#ffffff",
    frogPupilColor: "#05020d",
    bodyStyle: "outline",
    outlineWidthPixels: 2,
    outlineFillAlpha: 0.25,
    glowBlurPixels: SKIN_BASE_TOKENS.neon.glowBlurPixels,
    isPixelated: false,
    pixelSizePixels: 1,
    pixelHighlightColor: null,
    pixelShadeColor: null,
    heat: null,
    reticle: null,
  },
  "pixel-art": {
    id: "pixel-art",
    label: SKIN_LABELS["pixel-art"],
    roadColor: SKIN_BASE_TOKENS["pixel-art"].backgroundColor,
    timerZoneColor: "#0b0a1a",
    hedgeColor: "#1e4d2b",
    bayColor: "#1d2b53",
    bayBorderColor: "#ffd23f",
    bayBorderWidthPixels: 4,
    riverColor: "#1d2b53",
    safeZoneColor: "#2a3d2f",
    laneDashColor: "#3c3a5e",
    timerHighColor: "#5be37d",
    timerMediumColor: "#ffd23f",
    timerLowColor: "#ff5964",
    vehicleColors: { "slow-car": "#ffd23f", "medium-car": "#ff5964", "fast-car": "#41d6f5", truck: "#c2c3c7" },
    truckCabColor: "#f4f4f4",
    wheelColor: "#0b0a1a",
    logColor: "#c98a4b",
    logStripeColor: "#8a5a2e",
    turtleColor: "#b45cff",
    turtleShellColor: "#7d3cc0",
    turtleSubmergedStrokeColor: "rgba(180,92,255,0.40)",
    frogColor: "#5be37d",
    frogDeadColor: "#ff5964",
    frogEyeColor: "#f4f4f4",
    frogPupilColor: "#0b0a1a",
    bodyStyle: "flat",
    outlineWidthPixels: 0,
    outlineFillAlpha: 1,
    glowBlurPixels: 0,
    isPixelated: true,
    pixelSizePixels: 4,
    pixelHighlightColor: "rgba(255,255,255,0.35)",
    pixelShadeColor: "rgba(0,0,0,0.30)",
    heat: null,
    reticle: null,
  },
  // Thermal camera: cold river and road in deep violet/blue, lukewarm supports in purple and
  // magenta, hot hazards in orange/yellow, and the frog as the hottest (white) spot with a
  // focus reticle. Halos are a larger translucent copy of each body, never shadowBlur.
  experimental: {
    id: "experimental",
    label: SKIN_LABELS.experimental,
    roadColor: "#1c0a33",
    timerZoneColor: "#08020f",
    hedgeColor: "#2b0b4f",
    bayColor: "#04103f",
    bayBorderColor: "#ff6a00",
    bayBorderWidthPixels: 2,
    riverColor: "#04103f",
    safeZoneColor: "#3a0f5c",
    laneDashColor: "rgba(180,140,255,0.20)",
    timerHighColor: "#fff3b0",
    timerMediumColor: "#ffb000",
    timerLowColor: "#ff2d55",
    vehicleColors: { "slow-car": "#ffd000", "medium-car": "#ff6a00", "fast-car": "#ff2d55", truck: "#ff8c1a" },
    truckCabColor: "#fff3b0",
    wheelColor: "#fff3b0",
    logColor: "#7a2a8c",
    logStripeColor: "#5a1a6e",
    turtleColor: "#c2187a",
    turtleShellColor: "#8a0f5a",
    turtleSubmergedStrokeColor: "rgba(194,24,122,0.40)",
    frogColor: "#ffffff",
    frogDeadColor: "#4a2bd1",
    frogEyeColor: "#ffd000",
    frogPupilColor: "#1c0a33",
    bodyStyle: "flat",
    outlineWidthPixels: 0,
    outlineFillAlpha: 1,
    glowBlurPixels: 0,
    isPixelated: false,
    pixelSizePixels: 1,
    pixelHighlightColor: null,
    pixelShadeColor: null,
    heat: { haloSpreadPixels: 5, haloAlpha: 0.3 },
    reticle: { color: "rgba(255,255,255,0.75)", lineWidthPixels: 2, armPixels: 8, marginPixels: 2 },
  },
};

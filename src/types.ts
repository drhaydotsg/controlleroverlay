export interface PerButtonColors {
  cross: string;
  circle: string;
  triangle: string;
  square: string;
}

export interface ControllerPalette {
  /** Slot 0: Main DualSense outer shell */
  shell: string;
  /** Slot 1: Lower grips / secondary trim */
  shellAccent: string;
  /** Slot 2: Center faceplate around sticks & mute button */
  trim: string;
  /** Slot 3: Inactive button glyphs & D-pad details */
  buttons: string;
  /** Slot 4: Active pressed button fill / glow */
  activeButton: string;
  /** Slot 5: Analog trigger fill & touchpad lightbar glow */
  activeTrigger: string;
  /** Slot 6: Touchpad surface */
  touchpad: string;
  /** Slot 7: Thumbsticks, bumpers & trigger base */
  sticks: string;
  /** Slot 8: Outlines, recessed sockets & deep shadows */
  outline: string;
  /** Optional secondary gradient color for the outer shell */
  shellGradientEnd: string;
  /** Optional custom glow color independent from active button fill */
  customGlowColor: string;
  /** Optional individual active color per PlayStation face button */
  perButton: PerButtonColors;
}

export type BackgroundMode =
  | 'dark'
  | 'black'
  | 'transparent'
  | 'chroma-green'
  | 'chroma-blue'
  | 'light'
  | 'custom';

export type ControllerSkin = 'dualsense' | 'dualsense-edge' | 'ds4';
export type OverlayStyle = 'controller' | 'bakkesmod';
export type HudPosition = 'center' | 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
export type DeadzoneShape = 'circle' | 'square';
export type PressEffect = 'solid' | 'pulse' | 'fade';
export type StreamAspect = 'free' | '16:9' | '1:1';

export interface ButtonBindings {
  cross: string;
  circle: string;
  triangle: string;
  square: string;
  l1: string;
  r1: string;
  l2: string;
  r2: string;
  l4: string;
  r4: string;
}

export interface OverlaySettings {
  scale: number;
  opacity: number;
  deadzone: number;
  deadzoneShape: DeadzoneShape;
  glowIntensity: number;
  overlayStyle: OverlayStyle;
  hudPosition: HudPosition;
  skin: ControllerSkin;
  showBackPaddles: boolean;
  showTriggerBars: boolean;
  showStickCoords: boolean;
  showStickTrail: boolean;
  showDriftChecker: boolean;
  showKeyBindings: boolean;
  showInputLog: boolean;
  showShadow: boolean;
  showLightbar: boolean;
  shellGradientEnabled: boolean;
  usePerButtonColors: boolean;
  useCustomGlowColor: boolean;
  mirrorX: boolean;
  pressEffect: PressEffect;
  idleFadeEnabled: boolean;
  idleFadeSeconds: number;
  streamAspect: StreamAspect;
  backgroundMode: BackgroundMode;
  customBgColor: string;
  logo: boolean;
}

export interface ColorPreset {
  id: string;
  name: string;
  palette: ControllerPalette;
  isCustom?: boolean;
}

export interface InputLogEntry {
  id: number;
  buttonIndex: number;
  color: string;
  timestamp: number;
}

export interface GamepadInputState {
  connected: boolean;
  index: number | null;
  id: string;
  /** Standard 18 buttons + optional L4/R4 back paddles (indices 18, 19) */
  buttons: number[];
  /** Raw hardware axes before deadzone (-1.0 to 1.0) */
  rawAxes: [number, number, number, number];
  /** Processed axes (-1.0 to 1.0) */
  axes: [number, number, number, number];
  /** Left & right stick magnitude after deadzone */
  leftStick: { x: number; y: number };
  rightStick: { x: number; y: number };
}

export const BUTTON_INDEX = {
  CROSS: 0,
  CIRCLE: 1,
  SQUARE: 2,
  TRIANGLE: 3,
  L1: 4,
  R1: 5,
  L2: 6,
  R2: 7,
  SHARE: 8,
  OPTIONS: 9,
  L3: 10,
  R3: 11,
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15,
  HOME: 16,
  TOUCHPAD: 17,
  L4: 18,
  R4: 19,
} as const;

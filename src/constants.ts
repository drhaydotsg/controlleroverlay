import {
  BackgroundMode,
  ButtonBindings,
  ColorPreset,
  ControllerPalette,
  ControllerSkin,
  DeadzoneShape,
  HudPosition,
  OverlaySettings,
  OverlayStyle,
  PerButtonColors,
  PressEffect,
  StreamAspect,
} from './types';

export const CLASSIC_PS_COLORS: PerButtonColors = {
  cross: '#5b8cff',
  circle: '#ff5c6c',
  triangle: '#34d399',
  square: '#f472b6',
};

export const DEFAULT_BINDINGS: ButtonBindings = {
  cross: 'Jump',
  circle: 'Boost',
  triangle: 'Ball Cam',
  square: 'Powerslide',
  l1: 'Air Roll L',
  r1: 'Air Roll R',
  l2: 'Brake',
  r2: 'Gas',
  l4: 'Rear Cam',
  r4: 'Reset',
};

/** Default palette parsed directly from the user's example coda-apps URL:
 *  pad=ededf2-x-000000-ffffff-e0a93a-e69900-x-000000-0a0a0e
 */
export const DEFAULT_PALETTE: ControllerPalette = {
  shell: '#ededf2',
  shellAccent: '#d9dbe3',
  trim: '#000000',
  buttons: '#ffffff',
  activeButton: '#e0a93a',
  activeTrigger: '#e69900',
  touchpad: '#f4f4f8',
  sticks: '#000000',
  outline: '#0a0a0e',
  shellGradientEnd: '#c7cad6',
  customGlowColor: '#e0a93a',
  perButton: { ...CLASSIC_PS_COLORS },
};

export const DEFAULT_SETTINGS: OverlaySettings = {
  scale: 100,
  opacity: 100,
  deadzone: 0.08,
  deadzoneShape: 'circle',
  glowIntensity: 85,
  overlayStyle: 'controller',
  hudPosition: 'center',
  skin: 'dualsense',
  showBackPaddles: false,
  showTriggerBars: true,
  showStickCoords: false,
  showStickTrail: false,
  showDriftChecker: false,
  showKeyBindings: false,
  showInputLog: false,
  showShadow: true,
  showLightbar: true,
  shellGradientEnabled: false,
  usePerButtonColors: false,
  useCustomGlowColor: false,
  mirrorX: false,
  pressEffect: 'solid',
  idleFadeEnabled: false,
  idleFadeSeconds: 8,
  streamAspect: 'free',
  backgroundMode: 'dark',
  customBgColor: '#12151c',
  logo: false,
};

export const HUD_POSITION_OPTIONS: { id: HudPosition; label: string }[] = [
  { id: 'center', label: 'Midden' },
  { id: 'bottom-left', label: 'Links-onder' },
  { id: 'bottom-right', label: 'Rechts-onder' },
  { id: 'top-left', label: 'Links-boven' },
  { id: 'top-right', label: 'Rechts-boven' },
];

export const SKIN_OPTIONS: { id: ControllerSkin; label: string; subtitle: string }[] = [
  { id: 'dualsense', label: 'DualSense', subtitle: 'PS5 standaard' },
  { id: 'dualsense-edge', label: 'Edge', subtitle: 'Fn-knoppen & paddles' },
  { id: 'ds4', label: 'DualShock 4', subtitle: 'Klassieke PS4 vorm' },
];

export const CURATED_PRESETS: ColorPreset[] = [
  {
    id: 'gold-pearl',
    name: 'Goud & Parel',
    palette: DEFAULT_PALETTE,
  },
  {
    id: 'dualsense-classic',
    name: 'PS5 Klassiek',
    palette: {
      shell: '#f0f2f6',
      shellAccent: '#d8dce5',
      trim: '#111216',
      buttons: '#e4e7ef',
      activeButton: '#0070d1',
      activeTrigger: '#1e90ff',
      touchpad: '#f6f7fa',
      sticks: '#181a20',
      outline: '#0a0a0e',
      shellGradientEnd: '#cfd5e2',
      customGlowColor: '#38bdf8',
      perButton: { ...CLASSIC_PS_COLORS },
    },
  },
  {
    id: 'midnight-black',
    name: 'Midnight Black',
    palette: {
      shell: '#191b22',
      shellAccent: '#121318',
      trim: '#0d0e12',
      buttons: '#c9cdd8',
      activeButton: '#38bdf8',
      activeTrigger: '#0ea5e9',
      touchpad: '#1f222b',
      sticks: '#101116',
      outline: '#050507',
      shellGradientEnd: '#0d0f14',
      customGlowColor: '#38bdf8',
      perButton: { ...CLASSIC_PS_COLORS },
    },
  },
  {
    id: 'cosmic-red',
    name: 'Cosmic Red',
    palette: {
      shell: '#9e1c3b',
      shellAccent: '#75122b',
      trim: '#111014',
      buttons: '#f5f0f2',
      activeButton: '#ff4d6d',
      activeTrigger: '#ff758f',
      touchpad: '#ab2042',
      sticks: '#151419',
      outline: '#0a0608',
      shellGradientEnd: '#5a0e20',
      customGlowColor: '#ff4d6d',
      perButton: { ...CLASSIC_PS_COLORS },
    },
  },
  {
    id: 'rocket-cyan',
    name: 'Rocket Boost',
    palette: {
      shell: '#151924',
      shellAccent: '#0e1118',
      trim: '#090b10',
      buttons: '#e4ecf5',
      activeButton: '#00d2ff',
      activeTrigger: '#ff8800',
      touchpad: '#1c2230',
      sticks: '#0f1219',
      outline: '#04060a',
      shellGradientEnd: '#0a0d14',
      customGlowColor: '#00d2ff',
      perButton: {
        cross: '#00d2ff',
        circle: '#ff8800',
        triangle: '#22c55e',
        square: '#eab308',
      },
    },
  },
  {
    id: 'galactic-purple',
    name: 'Galactic Purple',
    palette: {
      shell: '#4c2c7e',
      shellAccent: '#381e61',
      trim: '#100c18',
      buttons: '#f1ecf8',
      activeButton: '#c084fc',
      activeTrigger: '#a855f7',
      touchpad: '#56338e',
      sticks: '#14111c',
      outline: '#07050c',
      shellGradientEnd: '#28134a',
      customGlowColor: '#c084fc',
      perButton: { ...CLASSIC_PS_COLORS },
    },
  },
  {
    id: 'stealth-volt',
    name: 'Stealth Volt',
    palette: {
      shell: '#1e2024',
      shellAccent: '#14161a',
      trim: '#0d0e11',
      buttons: '#d9dde0',
      activeButton: '#a3e635',
      activeTrigger: '#84cc16',
      touchpad: '#25282e',
      sticks: '#101215',
      outline: '#060708',
      shellGradientEnd: '#101216',
      customGlowColor: '#a3e635',
      perButton: { ...CLASSIC_PS_COLORS },
    },
  },
];

export const BACKGROUND_OPTIONS: {
  id: BackgroundMode;
  label: string;
  swatch: string;
  isChecker?: boolean;
}[] = [
  { id: 'dark', label: 'Donker', swatch: '#0a0a0e' },
  { id: 'black', label: 'Zwart', swatch: '#000000' },
  { id: 'transparent', label: 'Transparant', swatch: 'transparent', isChecker: true },
  { id: 'chroma-green', label: 'Groen', swatch: '#00ff00' },
  { id: 'chroma-blue', label: 'Blauw', swatch: '#0047bb' },
  { id: 'light', label: 'Licht', swatch: '#eef0f4' },
  { id: 'custom', label: 'Eigen', swatch: '#12151c' },
];

export function normalizeHex(str: string, fallback: string): string {
  const cleaned = str.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(cleaned)) {
    return `#${cleaned}`;
  }
  return fallback;
}

export function hexToPlain(hex: string): string {
  return hex.replace(/^#/, '').toLowerCase();
}

export function shiftColor(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + Math.round(2.55 * percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + Math.round(2.55 * percent)));
  const b = Math.min(255, Math.max(0, (num & 255) + Math.round(2.55 * percent)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function getContrastColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? '#111216' : '#f4f4f6';
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(224,169,58,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Parse a coda-apps style `pad=` string (or full URL containing `pad=...`) */
export function parsePadString(raw: string, base: ControllerPalette = DEFAULT_PALETTE): ControllerPalette | null {
  let padValue = raw.trim();
  if (!padValue) return null;

  try {
    if (padValue.includes('pad=')) {
      const match = padValue.match(/[?&]?pad=([^&\s]+)/i);
      if (match && match[1]) {
        padValue = decodeURIComponent(match[1]);
      }
    }
  } catch {
    // ignore malformed URL encoding
  }

  const parts = padValue.split('-').map((p) => p.trim().toLowerCase());
  if (parts.length < 5) return null;

  const pick = (idx: number, fallback: string) => {
    const token = parts[idx];
    if (!token || token === 'x') return fallback;
    if (/^[0-9a-f]{6}$/.test(token)) return `#${token}`;
    return fallback;
  };

  const shell = pick(0, base.shell);
  const shellAccent =
    parts[1] && parts[1] !== 'x' && /^[0-9a-f]{6}$/.test(parts[1])
      ? `#${parts[1]}`
      : shiftColor(shell, -8);
  const trim = pick(2, base.trim);
  const buttons = pick(3, base.buttons);
  const activeButton = pick(4, base.activeButton);
  const activeTrigger = pick(5, activeButton);
  const touchpad =
    parts[6] && parts[6] !== 'x' && /^[0-9a-f]{6}$/.test(parts[6])
      ? `#${parts[6]}`
      : shiftColor(shell, 4);
  const sticks = pick(7, trim);
  const outline = pick(8, base.outline);

  return {
    ...base,
    shell,
    shellAccent,
    trim,
    buttons,
    activeButton,
    activeTrigger,
    touchpad,
    sticks,
    outline,
    shellGradientEnd: shiftColor(shell, -16),
    customGlowColor: activeButton,
  };
}

export function serializePadString(palette: ControllerPalette): string {
  return [
    hexToPlain(palette.shell),
    hexToPlain(palette.shellAccent),
    hexToPlain(palette.trim),
    hexToPlain(palette.buttons),
    hexToPlain(palette.activeButton),
    hexToPlain(palette.activeTrigger),
    hexToPlain(palette.touchpad),
    hexToPlain(palette.sticks),
    hexToPlain(palette.outline),
  ].join('-');
}

export function buildOverlayUrl(
  palette: ControllerPalette,
  settings: OverlaySettings,
  forceOverlay = false
): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('logo', settings.logo ? 'on' : 'off');
  url.searchParams.set('pad', serializePadString(palette));
  if (settings.overlayStyle !== 'controller') {
    url.searchParams.set('style', settings.overlayStyle);
  }
  if (settings.hudPosition !== 'center') {
    url.searchParams.set('pos', settings.hudPosition);
  }
  if (settings.skin !== 'dualsense') {
    url.searchParams.set('skin', settings.skin);
  }
  if (settings.showBackPaddles) {
    url.searchParams.set('paddles', 'on');
  }
  if (settings.backgroundMode !== 'dark') {
    url.searchParams.set(
      'bg',
      settings.backgroundMode === 'custom'
        ? hexToPlain(settings.customBgColor)
        : settings.backgroundMode
    );
  }
  if (settings.scale !== 100) {
    url.searchParams.set('scale', String(settings.scale));
  }
  if (settings.opacity !== 100) {
    url.searchParams.set('opacity', String(settings.opacity));
  }
  if (!settings.showTriggerBars) {
    url.searchParams.set('bars', 'off');
  }
  if (settings.showStickCoords) {
    url.searchParams.set('coords', 'on');
  }
  if (settings.showStickTrail) {
    url.searchParams.set('trail', 'on');
  }
  if (settings.showDriftChecker) {
    url.searchParams.set('drift', 'on');
  }
  if (settings.showKeyBindings) {
    url.searchParams.set('labels', 'on');
  }
  if (settings.showInputLog) {
    url.searchParams.set('log', 'on');
  }
  if (settings.deadzone !== 0.08) {
    url.searchParams.set('dz', settings.deadzone.toFixed(2));
  }
  if (settings.deadzoneShape !== 'circle') {
    url.searchParams.set('dzshape', settings.deadzoneShape);
  }
  if (settings.shellGradientEnabled) {
    url.searchParams.set('grad', hexToPlain(palette.shellGradientEnd));
  }
  if (settings.usePerButtonColors) {
    url.searchParams.set(
      'btncolors',
      [
        hexToPlain(palette.perButton.cross),
        hexToPlain(palette.perButton.circle),
        hexToPlain(palette.perButton.triangle),
        hexToPlain(palette.perButton.square),
      ].join('-')
    );
  }
  if (settings.useCustomGlowColor) {
    url.searchParams.set('glow', hexToPlain(palette.customGlowColor));
  }
  if (settings.mirrorX) {
    url.searchParams.set('mirror', 'on');
  }
  if (settings.pressEffect !== 'solid') {
    url.searchParams.set('fx', settings.pressEffect);
  }
  if (settings.idleFadeEnabled) {
    url.searchParams.set('idle', String(settings.idleFadeSeconds));
  }
  if (settings.streamAspect !== 'free') {
    url.searchParams.set('aspect', settings.streamAspect);
  }
  if (forceOverlay) {
    url.searchParams.set('overlay', '1');
  }
  return url.toString();
}

export const STORAGE_KEY_PALETTE = 'dualsense_active_palette_v1';
export const STORAGE_KEY_SETTINGS = 'dualsense_active_settings_v1';

function loadSavedJson<T>(key: string): Partial<T> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : null;
  } catch {
    return null;
  }
}

export function readInitialUrlState(): {
  palette: ControllerPalette;
  settings: OverlaySettings;
  startOverlay: boolean;
} {
  const params = new URLSearchParams(window.location.search);
  const hasUrlConfig = params.size > 0;

  if (!hasUrlConfig) {
    const savedPalette = loadSavedJson<ControllerPalette>(STORAGE_KEY_PALETTE);
    const savedSettings = loadSavedJson<OverlaySettings>(STORAGE_KEY_SETTINGS);
    return {
      palette: {
        ...DEFAULT_PALETTE,
        ...(savedPalette ?? {}),
        perButton: {
          ...DEFAULT_PALETTE.perButton,
          ...(savedPalette?.perButton ?? {}),
        },
      },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(savedSettings ?? {}),
      },
      startOverlay: false,
    };
  }

  const padParam = params.get('pad');
  const parsedPalette = padParam ? parsePadString(padParam, DEFAULT_PALETTE) : null;
  let palette: ControllerPalette = parsedPalette ?? {
    ...DEFAULT_PALETTE,
    perButton: { ...DEFAULT_PALETTE.perButton },
  };

  const gradParam = params.get('grad');
  const shellGradientEnabled = Boolean(gradParam);
  if (gradParam) {
    palette = {
      ...palette,
      shellGradientEnd: normalizeHex(gradParam, palette.shellGradientEnd),
    };
  }

  const glowParam = params.get('glow');
  const useCustomGlowColor = Boolean(glowParam);
  if (glowParam) {
    palette = {
      ...palette,
      customGlowColor: normalizeHex(glowParam, palette.customGlowColor),
    };
  }

  const btnColorsParam = params.get('btncolors');
  let usePerButtonColors = false;
  if (btnColorsParam) {
    const parts = btnColorsParam.split('-');
    if (parts.length === 4) {
      usePerButtonColors = true;
      palette = {
        ...palette,
        perButton: {
          cross: normalizeHex(parts[0], CLASSIC_PS_COLORS.cross),
          circle: normalizeHex(parts[1], CLASSIC_PS_COLORS.circle),
          triangle: normalizeHex(parts[2], CLASSIC_PS_COLORS.triangle),
          square: normalizeHex(parts[3], CLASSIC_PS_COLORS.square),
        },
      };
    }
  }

  const bgParam = params.get('bg');
  let backgroundMode: BackgroundMode = DEFAULT_SETTINGS.backgroundMode;
  let customBgColor = DEFAULT_SETTINGS.customBgColor;
  if (bgParam) {
    const allowed: BackgroundMode[] = ['dark', 'black', 'transparent', 'chroma-green', 'chroma-blue', 'light'];
    if (allowed.includes(bgParam as BackgroundMode)) {
      backgroundMode = bgParam as BackgroundMode;
    } else if (/^#?[0-9a-fA-F]{6}$/.test(bgParam)) {
      backgroundMode = 'custom';
      customBgColor = normalizeHex(bgParam, DEFAULT_SETTINGS.customBgColor);
    }
  }

  const skinParam = params.get('skin');
  const skin: ControllerSkin =
    skinParam === 'dualsense-edge' || skinParam === 'ds4' ? skinParam : 'dualsense';

  const styleParam = params.get('style');
  const overlayStyle: OverlayStyle = styleParam === 'bakkesmod' ? 'bakkesmod' : 'controller';

  const posParam = params.get('pos');
  const allowedPos: HudPosition[] = ['center', 'bottom-left', 'bottom-right', 'top-left', 'top-right'];
  const hudPosition: HudPosition = allowedPos.includes(posParam as HudPosition)
    ? (posParam as HudPosition)
    : 'center';

  const dzShapeParam = params.get('dzshape');
  const deadzoneShape: DeadzoneShape = dzShapeParam === 'square' ? 'square' : 'circle';

  const fxParam = params.get('fx');
  const pressEffect: PressEffect = fxParam === 'pulse' || fxParam === 'fade' ? fxParam : 'solid';

  const aspectParam = params.get('aspect');
  const streamAspect: StreamAspect = aspectParam === '16:9' || aspectParam === '1:1' ? aspectParam : 'free';

  const scaleRaw = Number(params.get('scale'));
  const scale =
    Number.isFinite(scaleRaw) && scaleRaw >= 50 && scaleRaw <= 160
      ? Math.round(scaleRaw)
      : DEFAULT_SETTINGS.scale;

  const opacityRaw = Number(params.get('opacity'));
  const opacity =
    Number.isFinite(opacityRaw) && opacityRaw >= 30 && opacityRaw <= 100
      ? Math.round(opacityRaw)
      : DEFAULT_SETTINGS.opacity;

  const dzRaw = Number(params.get('dz'));
  const deadzone =
    Number.isFinite(dzRaw) && dzRaw >= 0 && dzRaw <= 0.35
      ? dzRaw
      : DEFAULT_SETTINGS.deadzone;

  const idleParam = params.get('idle');
  const idleNum = Number(idleParam);
  const idleFadeEnabled = Boolean(idleParam) && Number.isFinite(idleNum) && idleNum > 0;
  const idleFadeSeconds = idleFadeEnabled ? Math.min(60, Math.max(2, Math.round(idleNum))) : DEFAULT_SETTINGS.idleFadeSeconds;

  return {
    palette,
    settings: {
      ...DEFAULT_SETTINGS,
      overlayStyle,
      hudPosition,
      skin,
      showBackPaddles: params.get('paddles') === 'on' || skin === 'dualsense-edge',
      backgroundMode,
      customBgColor,
      scale,
      opacity,
      deadzone,
      deadzoneShape,
      logo: params.get('logo') === 'on',
      showTriggerBars: params.get('bars') !== 'off',
      showStickCoords: params.get('coords') === 'on',
      showStickTrail: params.get('trail') === 'on',
      showDriftChecker: params.get('drift') === 'on',
      showKeyBindings: params.get('labels') === 'on',
      showInputLog: params.get('log') === 'on',
      shellGradientEnabled,
      usePerButtonColors,
      useCustomGlowColor,
      mirrorX: params.get('mirror') === 'on',
      pressEffect,
      idleFadeEnabled,
      idleFadeSeconds,
      streamAspect,
    },
    startOverlay: params.get('overlay') === '1',
  };
}

export function getBackgroundStyle(
  mode: BackgroundMode,
  customColor: string
): {
  className: string;
  backgroundColor?: string;
} {
  switch (mode) {
    case 'black':
      return { className: '', backgroundColor: '#000000' };
    case 'transparent':
      return { className: 'checker-bg' };
    case 'chroma-green':
      return { className: '', backgroundColor: '#00ff00' };
    case 'chroma-blue':
      return { className: '', backgroundColor: '#0047bb' };
    case 'light':
      return { className: '', backgroundColor: '#eef0f4' };
    case 'custom':
      return { className: '', backgroundColor: customColor };
    case 'dark':
    default:
      return { className: '', backgroundColor: '#0a0a0e' };
  }
}

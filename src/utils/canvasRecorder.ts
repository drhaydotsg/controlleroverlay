import { getContrastColor, hexToRgba, shiftColor } from '../constants';
import {
  BUTTON_INDEX,
  ButtonBindings,
  ControllerPalette,
  GamepadInputState,
  OverlaySettings,
} from '../types';

function pickMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 128;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Ensure dark outlines remain sculpted and visible even on black backgrounds */
function getVisibleEdgeStroke(shell: string, outline: string): string {
  const outLum = luminance(outline);
  const shellLum = luminance(shell);
  if (shellLum < 45 && outLum < 45) {
    return '#3f4454';
  }
  return outline;
}

function getButtonColor(idx: number, p: ControllerPalette, s: OverlaySettings): string {
  if (s.usePerButtonColors) {
    if (idx === BUTTON_INDEX.CROSS) return p.perButton.cross;
    if (idx === BUTTON_INDEX.CIRCLE) return p.perButton.circle;
    if (idx === BUTTON_INDEX.TRIANGLE) return p.perButton.triangle;
    if (idx === BUTTON_INDEX.SQUARE) return p.perButton.square;
  }
  return p.activeButton;
}

function getGlowColor(idx: number, p: ControllerPalette, s: OverlaySettings): string {
  if (s.useCustomGlowColor) return p.customGlowColor;
  return getButtonColor(idx, p, s);
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const ca = hexA.replace('#', '');
  const cb = hexB.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(ca) || !/^[0-9a-fA-F]{6}$/.test(cb)) {
    return t > 0.5 ? hexB : hexA;
  }
  const f = clamp(t, 0, 1);
  const ra = parseInt(ca.slice(0, 2), 16);
  const ga = parseInt(ca.slice(2, 4), 16);
  const ba = parseInt(ca.slice(4, 6), 16);
  const rb = parseInt(cb.slice(0, 2), 16);
  const gb = parseInt(cb.slice(2, 4), 16);
  const bb = parseInt(cb.slice(4, 6), 16);
  return `#${((1 << 24) + (Math.round(ra + (rb - ra) * f) << 16) + (Math.round(ga + (gb - ga) * f) << 8) + Math.round(ba + (bb - ba) * f)).toString(16).slice(1)}`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class OverlayVideoRecorder {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private active = false;
  private trailLeft: { x: number; y: number }[] = [];
  private trailRight: { x: number; y: number }[] = [];
  private heat = new Float32Array(20);
  private lastFrameTime = performance.now();
  private latestState: GamepadInputState | null = null;
  private latestPalette: ControllerPalette | null = null;
  private latestSettings: OverlaySettings | null = null;
  private latestBindings: ButtonBindings | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 780;
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D niet ondersteund');
    }
    this.ctx = context;
  }

  public isRecording() {
    return this.active;
  }

  public start(
    palette: ControllerPalette,
    settings: OverlaySettings,
    bindings: ButtonBindings
  ): boolean {
    if (this.active) return false;
    if (typeof MediaRecorder === 'undefined' || !this.canvas.captureStream) {
      return false;
    }

    this.latestPalette = palette;
    this.latestSettings = settings;
    this.latestBindings = bindings;
    this.trailLeft = [];
    this.trailRight = [];
    this.heat.fill(0);
    this.lastFrameTime = performance.now();

    if (settings.overlayStyle === 'bakkesmod') {
      this.canvas.width = 960;
      this.canvas.height = 380;
    } else {
      this.canvas.width = 1280;
      this.canvas.height = 780;
    }

    this.chunks = [];
    const stream = this.canvas.captureStream(60);
    const mimeType = pickMimeType();
    const options: MediaRecorderOptions = mimeType
      ? { mimeType, videoBitsPerSecond: 10_000_000 }
      : { videoBitsPerSecond: 10_000_000 };

    try {
      this.recorder = new MediaRecorder(stream, options);
    } catch {
      this.recorder = new MediaRecorder(stream);
    }

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.recorder.onstop = () => {
      const type = this.recorder?.mimeType || 'video/webm';
      const blob = new Blob(this.chunks, { type });
      const url = URL.createObjectURL(blob);
      const stamp = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const filename = `controller-overlay-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}.webm`;

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      this.chunks = [];
    };

    // Paint initial frame immediately so video never starts blank
    this.renderBackground(this.canvas.width, this.canvas.height, settings);
    this.recorder.start(100);
    this.active = true;
    return true;
  }

  public stop() {
    if (!this.active || !this.recorder) return;
    this.active = false;
    try {
      this.recorder.stop();
    } catch {
      // ignore double stop
    }
    this.recorder.stream.getTracks().forEach((t) => t.stop());
    this.recorder = null;
  }

  public pushFrame(
    state: GamepadInputState,
    palette: ControllerPalette,
    settings: OverlaySettings,
    bindings: ButtonBindings
  ) {
    if (!this.active) return;
    const now = performance.now();
    const dt = Math.min(80, Math.max(1, now - this.lastFrameTime));
    this.lastFrameTime = now;

    for (let i = 0; i < 20; i++) {
      const val = state.buttons[i] || 0;
      if (settings.pressEffect === 'fade') {
        this.heat[i] = val > 0.12 ? 1 : Math.max(0, this.heat[i] - dt / 280);
      } else {
        this.heat[i] = val > 0.12 ? 1 : 0;
      }
    }

    this.latestState = state;
    this.latestPalette = palette;
    this.latestSettings = settings;
    this.latestBindings = bindings;
    this.render();
  }

  private renderBackground(w: number, h: number, s: OverlaySettings) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    if (s.backgroundMode === 'transparent') return;

    let color = '#0a0a0e';
    if (s.backgroundMode === 'black') color = '#000000';
    else if (s.backgroundMode === 'chroma-green') color = '#00ff00';
    else if (s.backgroundMode === 'chroma-blue') color = '#0047bb';
    else if (s.backgroundMode === 'light') color = '#eef0f4';
    else if (s.backgroundMode === 'custom') color = s.customBgColor;

    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }

  private render() {
    const state = this.latestState;
    const p = this.latestPalette;
    const s = this.latestSettings;
    const b = this.latestBindings;
    if (!state || !p || !s || !b) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    this.renderBackground(w, h, s);

    ctx.save();
    if (s.mirrorX) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    if (s.overlayStyle === 'bakkesmod') {
      this.renderBakkesMod(ctx, state, p, s, b, w, h);
    } else {
      this.renderFullController(ctx, state, p, s, b, w, h);
    }

    ctx.restore();
  }

  private renderBakkesMod(
    ctx: CanvasRenderingContext2D,
    state: GamepadInputState,
    p: ControllerPalette,
    s: OverlaySettings,
    b: ButtonBindings,
    w: number,
    h: number
  ) {
    const scale = Math.min(w / 640, h / 256);
    const ox = (w - 640 * scale) / 2;
    const oy = (h - 246 * scale) / 2;
    const isEdge = s.skin === 'dualsense-edge';
    const showPaddles = s.showBackPaddles || isEdge;
    const glowScale = s.glowIntensity / 100;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Translucent HUD plate
    roundRect(ctx, 12, 10, 616, 226, 20);
    ctx.fillStyle = hexToRgba(luminance(p.outline) < 20 ? '#12141b' : p.outline, 0.8);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(p.buttons, 0.22);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // L2 / R2 bars
    const l2 = clamp(state.buttons[BUTTON_INDEX.L2] || 0, 0, 1);
    const r2 = clamp(state.buttons[BUTTON_INDEX.R2] || 0, 0, 1);
    roundRect(ctx, 38, 30, 150, 16, 8);
    ctx.fillStyle = hexToRgba(luminance(p.sticks) < 25 ? '#1c1f29' : p.sticks, 0.9);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(p.buttons, 0.24);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (l2 > 0.01) {
      roundRect(ctx, 38, 30, Math.max(8, 150 * l2), 16, 8);
      ctx.fillStyle = p.activeTrigger;
      ctx.fill();
    }
    ctx.font = '600 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.buttons;
    ctx.fillText(`L2 ${Math.round(l2 * 100)}%`, 113, 42);

    roundRect(ctx, 452, 30, 150, 16, 8);
    ctx.fillStyle = hexToRgba(luminance(p.sticks) < 25 ? '#1c1f29' : p.sticks, 0.9);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(p.buttons, 0.24);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (r2 > 0.01) {
      const rw = Math.max(8, 150 * r2);
      roundRect(ctx, 602 - rw, 30, rw, 16, 8);
      ctx.fillStyle = p.activeTrigger;
      ctx.fill();
    }
    ctx.fillStyle = p.buttons;
    ctx.fillText(`${Math.round(r2 * 100)}% R2`, 527, 42);

    // L1 / R1 / L4 / R4
    const drawRectBtn = (x: number, y: number, bw: number, bh: number, idx: number, txt: string) => {
      const ht = this.heat[idx];
      const base = luminance(p.sticks) < 25 ? '#1b1e27' : p.sticks;
      const activeCol = p.activeButton;
      const glowCol = getGlowColor(idx, p, s);
      ctx.save();
      if (ht > 0.05 && glowScale > 0.05) {
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = 12 * glowScale * ht;
      }
      roundRect(ctx, x, y, bw, bh, 7);
      ctx.fillStyle = ht > 0.02 ? mixHex(base, activeCol, ht) : base;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = ht > 0.02 ? activeCol : hexToRgba(p.buttons, 0.26);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = ht > 0.45 ? getContrastColor(activeCol) : p.buttons;
      ctx.font = '600 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(txt, x + bw / 2, y + bh / 2 + 4);
      ctx.restore();
    };
    drawRectBtn(38, 54, 150, 22, BUTTON_INDEX.L1, s.showKeyBindings && b.l1 ? `L1 · ${b.l1}` : 'L1');
    drawRectBtn(452, 54, 150, 22, BUTTON_INDEX.R1, s.showKeyBindings && b.r1 ? `R1 · ${b.r1}` : 'R1');
    if (showPaddles) {
      drawRectBtn(230, 34, 82, 24, BUTTON_INDEX.L4, s.showKeyBindings && b.l4 ? `L4 ${b.l4}` : 'L4');
      drawRectBtn(328, 34, 82, 24, BUTTON_INDEX.R4, s.showKeyBindings && b.r4 ? `R4 ${b.r4}` : 'R4');
    }

    // Left stick radar
    const lx = 112;
    const ly = 146;
    const sr = 52;
    const l3 = this.heat[BUTTON_INDEX.L3] > 0.2;
    const moving = Math.hypot(state.leftStick.x, state.leftStick.y) > 0.02;
    ctx.beginPath();
    ctx.arc(lx, ly, 60, 0, Math.PI * 2);
    ctx.fillStyle = '#0e1017';
    ctx.fill();
    ctx.strokeStyle = l3 ? p.activeButton : moving ? p.activeTrigger : hexToRgba(p.buttons, 0.4);
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(p.buttons, 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx - 55, ly);
    ctx.lineTo(lx + 55, ly);
    ctx.moveTo(lx, ly - 55);
    ctx.lineTo(lx, ly + 55);
    ctx.stroke();

    const dzR = Math.max(3, s.deadzone * sr);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = s.showDriftChecker ? '#22c55e' : hexToRgba(p.buttons, 0.24);
    ctx.lineWidth = 1.2;
    if (s.deadzoneShape === 'square') {
      ctx.strokeRect(lx - dzR, ly - dzR, dzR * 2, dzR * 2);
    } else {
      ctx.beginPath();
      ctx.arc(lx, ly, dzR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const sx = lx + state.leftStick.x * sr;
    const sy = ly + state.leftStick.y * sr;
    if (s.showStickTrail) {
      this.trailLeft.push({ x: sx, y: sy });
      if (this.trailLeft.length > 16) this.trailLeft.shift();
      if (this.trailLeft.length > 1) {
        ctx.beginPath();
        ctx.moveTo(this.trailLeft[0].x, this.trailLeft[0].y);
        for (let i = 1; i < this.trailLeft.length; i++) ctx.lineTo(this.trailLeft[i].x, this.trailLeft[i].y);
        ctx.strokeStyle = s.useCustomGlowColor ? p.customGlowColor : p.activeTrigger;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
    if (moving) {
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = p.activeTrigger;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(sx, sy, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = l3 ? p.activeButton : moving ? p.activeTrigger : p.buttons;
    ctx.fill();

    // Mini D-pad with crisp triangles
    const drawDpadKey = (dx: number, dy: number, idx: number, tri: [number, number][]) => {
      const ht = this.heat[idx];
      const base = luminance(p.sticks) < 25 ? '#1a1d26' : p.sticks;
      roundRect(ctx, 320 + dx, 148 + dy, 28, 28, 6);
      ctx.fillStyle = ht > 0.02 ? mixHex(base, p.activeButton, ht) : base;
      ctx.fill();
      ctx.strokeStyle = ht > 0.02 ? p.activeButton : hexToRgba(p.buttons, 0.28);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(320 + tri[0][0], 148 + tri[0][1]);
      ctx.lineTo(320 + tri[1][0], 148 + tri[1][1]);
      ctx.lineTo(320 + tri[2][0], 148 + tri[2][1]);
      ctx.closePath();
      ctx.fillStyle = ht > 0.45 ? getContrastColor(p.activeButton) : hexToRgba(p.buttons, 0.8);
      ctx.fill();
    };
    drawDpadKey(-14, -44, BUTTON_INDEX.DPAD_UP, [[-5, -26], [0, -35], [5, -26]]);
    drawDpadKey(-14, 16, BUTTON_INDEX.DPAD_DOWN, [[-5, 26], [0, 35], [5, 26]]);
    drawDpadKey(-44, -14, BUTTON_INDEX.DPAD_LEFT, [[-26, -5], [-35, 0], [-26, 5]]);
    drawDpadKey(16, -14, BUTTON_INDEX.DPAD_RIGHT, [[26, -5], [35, 0], [26, 5]]);

    // Face buttons diamond
    const drawFace = (dx: number, dy: number, idx: number, shape: 't' | 'c' | 'x' | 's') => {
      const cx = 527 + dx;
      const cy = 148 + dy;
      const ht = this.heat[idx];
      const base = luminance(p.sticks) < 25 ? '#1a1d26' : p.sticks;
      const activeCol = getButtonColor(idx, p, s);
      const glowCol = getGlowColor(idx, p, s);
      ctx.save();
      if (ht > 0.05 && glowScale > 0.05) {
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = 14 * glowScale * ht;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 21, 0, Math.PI * 2);
      ctx.fillStyle = ht > 0.02 ? mixHex(base, activeCol, ht) : base;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = ht > 0.02 ? activeCol : hexToRgba(p.buttons, 0.28);
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = ht > 0.45 ? getContrastColor(activeCol) : s.usePerButtonColors ? activeCol : p.buttons;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (shape === 't') {
        ctx.moveTo(cx, cy - 9);
        ctx.lineTo(cx + 8.5, cy + 6.5);
        ctx.lineTo(cx - 8.5, cy + 6.5);
        ctx.closePath();
      } else if (shape === 'c') {
        ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
      } else if (shape === 'x') {
        ctx.moveTo(cx - 7.5, cy - 7.5);
        ctx.lineTo(cx + 7.5, cy + 7.5);
        ctx.moveTo(cx + 7.5, cy - 7.5);
        ctx.lineTo(cx - 7.5, cy + 7.5);
      } else {
        ctx.rect(cx - 7.8, cy - 7.8, 15.6, 15.6);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawFace(0, -40, BUTTON_INDEX.TRIANGLE, 't');
    drawFace(42, 0, BUTTON_INDEX.CIRCLE, 'c');
    drawFace(0, 40, BUTTON_INDEX.CROSS, 'x');
    drawFace(-42, 0, BUTTON_INDEX.SQUARE, 's');

    if (s.showKeyBindings) {
      ctx.font = '500 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = hexToRgba(p.buttons, 0.72);
      ctx.fillText(`× ${b.cross} · ○ ${b.circle} · △ ${b.triangle}`, 527, 224);
    }

    ctx.restore();
  }

  private renderFullController(
    ctx: CanvasRenderingContext2D,
    state: GamepadInputState,
    p: ControllerPalette,
    s: OverlaySettings,
    b: ButtonBindings,
    w: number,
    h: number
  ) {
    const viewW = s.showKeyBindings ? 980 : 920;
    const viewOffsetX = s.showKeyBindings ? 30 : 0;
    const scale = Math.min(w / viewW, h / 620) * 0.94;
    const ox = (w - viewW * scale) / 2 + viewOffsetX * scale;
    const oy = (h - 620 * scale) / 2;

    const isEdge = s.skin === 'dualsense-edge';
    const isDS4 = s.skin === 'ds4';
    const showPaddles = s.showBackPaddles || isEdge;
    const glowScale = s.glowIntensity / 100;
    const edgeStroke = getVisibleEdgeStroke(p.shell, p.outline);
    const labelContrast = s.backgroundMode === 'light' || s.backgroundMode === 'chroma-green' ? '#111216' : '#e8eaf0';
    const shellIsDark = luminance(p.shell) < 40;
    const sticksBase = luminance(p.sticks) < 22 && shellIsDark ? '#1a1d26' : p.sticks;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Optional soft studio drop shadow
    const applyShadow = (on: boolean) => {
      if (on && s.showShadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 18;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
    };

    // === L2 / R2 Pressure Gauges ===
    if (s.showTriggerBars) {
      const l2 = clamp(state.buttons[BUTTON_INDEX.L2] || 0, 0, 1);
      const r2 = clamp(state.buttons[BUTTON_INDEX.R2] || 0, 0, 1);
      ctx.font = '600 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = l2 > 0.04 ? p.activeTrigger : hexToRgba(labelContrast, 0.78);
      ctx.fillText(`L2 ${Math.round(l2 * 100)}%`, 187, 55);
      roundRect(ctx, 187, 64, 126, 10, 5);
      ctx.fillStyle = hexToRgba('#161822', 0.85);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(labelContrast, 0.3);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (l2 > 0.01) {
        roundRect(ctx, 187, 64, Math.max(8, 126 * l2), 10, 5);
        ctx.fillStyle = p.activeTrigger;
        ctx.fill();
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = r2 > 0.04 ? p.activeTrigger : hexToRgba(labelContrast, 0.78);
      ctx.fillText(`${Math.round(r2 * 100)}% R2`, 733, 55);
      roundRect(ctx, 607, 64, 126, 10, 5);
      ctx.fillStyle = hexToRgba('#161822', 0.85);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(labelContrast, 0.3);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (r2 > 0.01) {
        const rw = Math.max(8, 126 * r2);
        roundRect(ctx, 733 - rw, 64, rw, 10, 5);
        ctx.fillStyle = p.activeTrigger;
        ctx.fill();
      }
    }

    // === L4 / R4 Back Paddles ===
    if (showPaddles) {
      const drawPaddle = (tx: number, ty: number, d: string, idx: number, label: string, lx: number) => {
        ctx.save();
        ctx.translate(tx, ty);
        const path = new Path2D(d);
        const ht = this.heat[idx];
        ctx.fillStyle = ht > 0.02 ? mixHex(sticksBase, p.activeButton, ht) : sticksBase;
        ctx.fill(path);
        ctx.strokeStyle = ht > 0.02 ? p.activeButton : edgeStroke;
        ctx.lineWidth = 2.5;
        ctx.stroke(path);
        ctx.font = '600 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = ht > 0.45 ? getContrastColor(p.activeButton) : hexToRgba(p.buttons, 0.88);
        ctx.fillText(label, lx, 4);
        ctx.restore();
      };
      drawPaddle(268, 492, 'M -28 -18 L 28 -32 C 36 -34 42 -28 40 -18 L 32 22 C 30 30 22 34 14 30 L -32 6 C -38 2 -36 -16 -28 -18 Z', BUTTON_INDEX.L4, 'L4', 4);
      drawPaddle(652, 492, 'M 28 -18 L -28 -32 C -36 -34 -42 -28 -40 -18 L -32 22 C -30 30 -22 34 -14 30 L 32 6 C 38 2 36 -16 28 -18 Z', BUTTON_INDEX.R4, 'R4', -4);
    }

    // === L2 / R2 Trigger Housings ===
    const drawTrigger = (d: string, val: number) => {
      const path = new Path2D(d);
      ctx.fillStyle = val > 0.04 ? mixHex(sticksBase, p.activeTrigger, Math.min(1, val + 0.15)) : shiftColor(sticksBase, -4);
      ctx.fill(path);
      ctx.strokeStyle = edgeStroke;
      ctx.lineWidth = 2.5;
      ctx.stroke(path);
    };
    drawTrigger('M 196 122 C 198 101 214 91 254 90 C 288 89 306 96 312 114 L 312 134 L 194 134 Z', state.buttons[BUTTON_INDEX.L2] || 0);
    drawTrigger('M 724 122 C 722 101 706 91 666 90 C 632 89 614 96 608 114 L 608 134 L 726 134 Z', state.buttons[BUTTON_INDEX.R2] || 0);

    // === L1 / R1 Bumpers ===
    const drawBumper = (d: string, idx: number, label: string, lx: number) => {
      const path = new Path2D(d);
      const ht = this.heat[idx];
      ctx.save();
      if (ht > 0.05 && glowScale > 0.05) {
        ctx.shadowColor = getGlowColor(idx, p, s);
        ctx.shadowBlur = 12 * glowScale * ht;
      }
      ctx.fillStyle = ht > 0.02 ? mixHex(sticksBase, p.activeButton, ht) : sticksBase;
      ctx.fill(path);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = ht > 0.02 ? p.activeButton : edgeStroke;
      ctx.lineWidth = 2.5;
      ctx.stroke(path);
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ht > 0.45 ? getContrastColor(p.activeButton) : hexToRgba(p.buttons, 0.88);
      ctx.fillText(label, lx, 134);
      ctx.restore();
    };
    drawBumper('M 180 156 C 184 129 204 114 252 112 C 294 110 318 118 326 134 L 326 154 L 180 162 Z', BUTTON_INDEX.L1, 'L1', 252);
    drawBumper('M 740 156 C 736 129 716 114 668 112 C 626 110 602 118 594 134 L 594 154 L 740 162 Z', BUTTON_INDEX.R1, 'R1', 668);

    // === Main Outer Shell ===
    const shellPath = new Path2D(
      isDS4
        ? 'M 326 144 L 594 144 C 626 144 676 144 716 158 C 754 172 778 206 792 260 C 808 322 820 402 812 468 C 804 532 778 558 746 558 C 716 558 692 528 666 474 C 644 428 628 408 606 402 C 562 392 358 392 314 402 C 292 408 276 428 254 474 C 228 528 204 558 174 558 C 142 558 116 532 108 468 C 100 402 112 322 128 260 C 142 206 166 172 204 158 C 244 144 294 144 326 144 Z'
        : 'M 326 136 L 594 136 C 626 136 672 134 712 146 C 750 157 770 184 780 228 C 792 280 806 382 806 462 C 806 520 792 560 760 568 C 730 575 704 554 682 510 C 662 470 644 434 624 416 C 602 396 552 396 460 396 C 368 396 318 396 296 416 C 276 434 258 470 238 510 C 216 554 190 575 160 568 C 128 560 114 520 114 462 C 114 382 128 280 140 228 C 150 184 170 157 208 146 C 248 134 294 136 326 136 Z'
    );
    const shellTop = shellIsDark ? shiftColor(p.shell, 14) : shiftColor(p.shell, 12);
    const shellBot = s.shellGradientEnabled
      ? p.shellGradientEnd
      : shellIsDark
        ? shiftColor(p.shell, 4)
        : shiftColor(p.shell, -14);
    const grad = ctx.createLinearGradient(0, 136, s.shellGradientEnabled ? 806 : 0, 568);
    grad.addColorStop(0, shellTop);
    grad.addColorStop(0.5, shellIsDark ? shiftColor(p.shell, 8) : p.shell);
    grad.addColorStop(1, shellBot);
    applyShadow(true);
    ctx.fillStyle = grad;
    ctx.fill(shellPath);
    applyShadow(false);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = edgeStroke;
    ctx.stroke(shellPath);

    // Lower grip panels (DualSense & Edge)
    if (!isDS4) {
      const gripFill = shellIsDark ? shiftColor(p.shellAccent, 4) : p.shellAccent;
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = gripFill;
      ctx.fill(new Path2D('M 156 566 C 146 534 152 466 176 408 C 198 354 226 336 270 356 C 298 369 306 392 296 416 C 276 434 258 470 238 510 C 216 554 190 575 160 568 Z'));
      ctx.fill(new Path2D('M 764 566 C 774 534 768 466 744 408 C 722 354 694 336 650 356 C 622 369 614 392 624 416 C 644 434 662 470 682 510 C 704 554 730 575 760 568 Z'));
      ctx.restore();
    }

    // Center faceplate
    const trimPath = isDS4
      ? new Path2D('M 304 144 L 616 144 L 606 396 C 556 392 364 392 314 396 Z')
      : new Path2D('M 326 136 L 594 136 L 578 272 C 596 286 616 312 630 356 C 648 412 674 470 704 518 C 716 538 728 552 738 558 C 720 566 698 544 680 508 C 658 464 638 424 616 408 C 596 394 562 426 460 426 C 358 426 324 394 304 408 C 282 424 262 464 240 508 C 222 544 200 566 182 558 C 192 552 204 538 216 518 C 246 470 272 412 290 356 C 304 312 324 286 342 272 Z');
    ctx.save();
    if (isDS4) ctx.globalAlpha = 0.35;
    ctx.fillStyle = isEdge ? shiftColor(p.trim, 12) : luminance(p.trim) < 12 && shellIsDark ? '#0b0c10' : p.trim;
    ctx.fill(trimPath);
    ctx.strokeStyle = edgeStroke;
    ctx.lineWidth = 2;
    ctx.stroke(trimPath);
    ctx.restore();

    // Sculpted shoulder highlight arcs
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M 164 218 C 176 178 206 156 266 149'));
    ctx.stroke(new Path2D('M 756 218 C 744 178 714 156 654 149'));

    // Touchpad lightbars
    if (s.showLightbar) {
      const barCol = s.useCustomGlowColor ? p.customGlowColor : p.activeTrigger;
      ctx.save();
      ctx.strokeStyle = barCol;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      if (glowScale > 0.05) {
        ctx.shadowColor = barCol;
        ctx.shadowBlur = 14 * glowScale;
      }
      if (isDS4) {
        ctx.beginPath();
        ctx.moveTo(342, 154);
        ctx.lineTo(578, 154);
        ctx.stroke();
      } else {
        ctx.stroke(new Path2D('M 326 144 L 341 258 C 342 266 346 271 354 274'));
        ctx.stroke(new Path2D('M 594 144 L 579 258 C 578 266 574 271 566 274'));
      }
      ctx.restore();
    }

    // Floating Touchpad with subtle contrast rim & micro dot texture
    const tpPath = new Path2D(
      isDS4
        ? 'M 332 146 L 588 146 L 582 254 C 581 264 574 270 564 270 L 356 270 C 346 270 339 264 338 254 Z'
        : 'M 332 138 L 588 138 C 590 138 591 140 590 144 L 575 256 C 574 266 566 272 554 272 L 366 272 C 354 272 346 266 345 256 L 330 144 C 329 140 330 138 332 138 Z'
    );
    const tpHeat = this.heat[BUTTON_INDEX.TOUCHPAD];
    const tpBase = luminance(p.touchpad) < 20 && shellIsDark ? '#1a1d26' : p.touchpad;
    ctx.fillStyle = tpHeat > 0.05 ? mixHex(tpBase, p.activeButton, tpHeat) : tpBase;
    ctx.fill(tpPath);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = edgeStroke;
    ctx.stroke(tpPath);

    ctx.fillStyle = luminance(tpBase) < 80 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.09)';
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 13; col++) {
        ctx.beginPath();
        ctx.arc(364 + col * 16, 162 + row * 19, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Share / Options buttons
    const drawSmall = (x: number, y: number, deg: number, idx: number) => {
      ctx.save();
      ctx.translate(x + 5.5, y + 13);
      ctx.rotate((deg * Math.PI) / 180);
      roundRect(ctx, -5.5, -13, 11, 26, 5.5);
      const ht = this.heat[idx];
      ctx.fillStyle = ht > 0.02 ? mixHex(shellTop, p.activeButton, ht) : shellTop;
      ctx.fill();
      ctx.strokeStyle = edgeStroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    };
    drawSmall(301, 162, -14, BUTTON_INDEX.SHARE);
    drawSmall(608, 162, 14, BUTTON_INDEX.OPTIONS);

    // Speaker grille dots
    ctx.fillStyle = hexToRgba(p.buttons, 0.22);
    for (let row = 0; row < 4; row++) {
      const count = 9 - (row % 2);
      for (let col = 0; col < count; col++) {
        ctx.beginPath();
        ctx.arc(460 - ((8 - (row % 2)) * 8) / 2 + col * 8, 294 + row * 7.5, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // PlayStation Home emblem
    ctx.save();
    ctx.translate(-1, 2);
    const homeHt = this.heat[BUTTON_INDEX.HOME];
    if (homeHt > 0.05 && glowScale > 0.05) {
      ctx.shadowColor = getGlowColor(BUTTON_INDEX.HOME, p, s);
      ctx.shadowBlur = 10 * glowScale * homeHt;
    }
    ctx.fillStyle = homeHt > 0.02 ? mixHex(p.buttons, p.activeButton, homeHt) : hexToRgba(p.buttons, 0.85);
    ctx.fill(new Path2D('M 454 342 L 454 366 L 459 368 L 459 349 C 459 346 462 346 463 349 C 464 353 465 358 468 359 C 473 360 476 355 476 350 C 476 344 471 341 464 342 Z M 439 364 C 435 362 436 358 441 356 L 451 353 L 451 358 L 444 360 C 442 361 443 363 446 363 L 451 362 L 451 366 C 446 367 442 366 439 364 Z M 479 362 C 475 364 468 366 461 367 L 461 363 L 472 359 C 475 358 475 356 471 356 L 468 356 L 468 352 C 477 351 484 354 484 358 C 484 360 482 361 479 362 Z'));
    ctx.restore();

    // Mute bar (PS5)
    if (!isDS4) {
      roundRect(ctx, 446, 386, 28, 7, 3.5);
      ctx.fillStyle = shiftColor(p.trim, 28);
      ctx.fill();
      ctx.strokeStyle = edgeStroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // D-pad with crisp triangles
    ctx.save();
    ctx.translate(256, 266);
    ctx.beginPath();
    ctx.arc(0, 0, 61, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(edgeStroke, 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const drawDp = (d: string, idx: number, tri: string) => {
      const ht = this.heat[idx];
      ctx.save();
      if (ht > 0.05 && glowScale > 0.05) {
        ctx.shadowColor = getGlowColor(idx, p, s);
        ctx.shadowBlur = 10 * glowScale * ht;
      }
      const dp = new Path2D(d);
      ctx.fillStyle = ht > 0.02 ? mixHex(sticksBase, p.activeButton, ht) : sticksBase;
      ctx.fill(dp);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = ht > 0.02 ? p.activeButton : edgeStroke;
      ctx.lineWidth = 2.5;
      ctx.stroke(dp);
      ctx.fillStyle = ht > 0.45 ? getContrastColor(p.activeButton) : hexToRgba(p.buttons, 0.78);
      ctx.fill(new Path2D(tri));
      ctx.restore();
    };
    drawDp('M -18 -51 C -18 -56 -14 -59 -9 -59 L 9 -59 C 14 -59 18 -56 18 -51 L 18 -24 L 0 -6 L -18 -24 Z', BUTTON_INDEX.DPAD_UP, 'M -6 -37 L 0 -46 L 6 -37 Z');
    drawDp('M -18 51 C -18 56 -14 59 -9 59 L 9 59 C 14 59 18 56 18 51 L 18 24 L 0 6 L -18 24 Z', BUTTON_INDEX.DPAD_DOWN, 'M -6 37 L 0 46 L 6 37 Z');
    drawDp('M -51 -18 C -56 -18 -59 -14 -59 -9 L -59 9 C -59 14 -56 18 -51 18 L -24 18 L -6 0 L -24 -18 Z', BUTTON_INDEX.DPAD_LEFT, 'M -37 -6 L -46 0 L -37 6 Z');
    drawDp('M 51 -18 C 56 -18 59 -14 59 -9 L 59 9 C 59 14 56 18 51 18 L 24 18 L 6 0 L 24 -18 Z', BUTTON_INDEX.DPAD_RIGHT, 'M 37 -6 L 46 0 L 37 6 Z');
    ctx.restore();

    // Face buttons diamond
    ctx.save();
    ctx.translate(664, 266);
    ctx.beginPath();
    ctx.arc(0, 0, 69, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(edgeStroke, 0.45);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const drawFace = (dx: number, dy: number, idx: number, shape: 't' | 'c' | 'x' | 's') => {
      const ht = this.heat[idx];
      const activeCol = getButtonColor(idx, p, s);
      const glowCol = getGlowColor(idx, p, s);
      ctx.save();
      ctx.translate(dx, dy);
      if (ht > 0.05 && glowScale > 0.05) {
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = 14 * glowScale * ht;
      }
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fillStyle = ht > 0.02 ? mixHex(sticksBase, activeCol, ht) : sticksBase;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = ht > 0.02 ? activeCol : edgeStroke;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.strokeStyle = ht > 0.45 ? getContrastColor(activeCol) : s.usePerButtonColors ? activeCol : p.buttons;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (shape === 't') {
        ctx.moveTo(0, -10.5);
        ctx.lineTo(10, 7.5);
        ctx.lineTo(-10, 7.5);
        ctx.closePath();
      } else if (shape === 'c') {
        ctx.arc(0, 0, 9.8, 0, Math.PI * 2);
      } else if (shape === 'x') {
        ctx.moveTo(-8.5, -8.5);
        ctx.lineTo(8.5, 8.5);
        ctx.moveTo(8.5, -8.5);
        ctx.lineTo(-8.5, 8.5);
      } else {
        ctx.rect(-9, -9, 18, 18);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawFace(0, -45, BUTTON_INDEX.TRIANGLE, 't');
    drawFace(45, 0, BUTTON_INDEX.CIRCLE, 'c');
    drawFace(0, 45, BUTTON_INDEX.CROSS, 'x');
    drawFace(-45, 0, BUTTON_INDEX.SQUARE, 's');
    ctx.restore();

    // Analog sticks
    const drawStick = (
      cx: number,
      cy: number,
      x: number,
      y: number,
      btnIdx: number,
      label: string,
      trail: { x: number; y: number }[]
    ) => {
      const ht = this.heat[btnIdx];
      const moving = Math.hypot(x, y) > 0.02;
      ctx.beginPath();
      ctx.arc(cx, cy, 53, 0, Math.PI * 2);
      ctx.fillStyle = sticksBase;
      ctx.fill();
      ctx.strokeStyle = ht > 0.1 ? p.activeButton : moving ? p.activeTrigger : edgeStroke;
      ctx.lineWidth = ht > 0.1 ? 4 : 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fillStyle = '#090a0f';
      ctx.fill();

      const sx = cx + x * 22;
      const sy = cy + y * 22;
      if (s.showStickTrail) {
        trail.push({ x: sx, y: sy });
        if (trail.length > 14) trail.shift();
        if (trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(trail[0].x, trail[0].y);
          for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
          ctx.strokeStyle = s.useCustomGlowColor ? p.customGlowColor : p.activeTrigger;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }
      if (moving) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(sx, sy);
        ctx.strokeStyle = p.activeTrigger;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      const capGrad = ctx.createRadialGradient(sx - 10, sy - 12, 4, sx, sy, 36);
      capGrad.addColorStop(0, shiftColor(sticksBase, 22));
      capGrad.addColorStop(1, shiftColor(sticksBase, -4));
      ctx.beginPath();
      ctx.arc(sx, sy, 36, 0, Math.PI * 2);
      ctx.fillStyle = capGrad;
      ctx.fill();
      ctx.strokeStyle = edgeStroke;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, 22, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = '600 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = hexToRgba(p.buttons, 0.42);
      ctx.fillText(label, sx, sy + 4);
    };
    drawStick(356, 368, state.leftStick.x, state.leftStick.y, BUTTON_INDEX.L3, 'L3', this.trailLeft);
    drawStick(564, 368, state.rightStick.x, state.rightStick.y, BUTTON_INDEX.R3, 'R3', this.trailRight);

    // Optional key binding labels
    if (s.showKeyBindings) {
      ctx.font = '600 13px sans-serif';
      ctx.fillStyle = hexToRgba(labelContrast, 0.8);
      ctx.textAlign = 'right';
      if (b.l2) ctx.fillText(b.l2, 166, 102);
      if (b.l1) ctx.fillText(b.l1, 160, 142);
      ctx.textAlign = 'left';
      if (b.r2) ctx.fillText(b.r2, 754, 102);
      if (b.r1) ctx.fillText(b.r1, 760, 142);
      if (b.triangle) ctx.fillText(`△ ${b.triangle}`, 802, 222);
      if (b.circle) ctx.fillText(`○ ${b.circle}`, 814, 270);
      if (b.square) ctx.fillText(`□ ${b.square}`, 820, 314);
      if (b.cross) ctx.fillText(`× ${b.cross}`, 824, 358);
    }

    ctx.restore();
  }
}

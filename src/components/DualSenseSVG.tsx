import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { getContrastColor, hexToRgba, shiftColor } from '../constants';
import {
  BUTTON_INDEX,
  ButtonBindings,
  ControllerPalette,
  GamepadInputState,
  OverlaySettings,
} from '../types';

export interface DualSenseHandle {
  updateInput: (state: GamepadInputState) => void;
}

interface DualSenseSVGProps {
  palette: ControllerPalette;
  settings: OverlaySettings;
  bindings: ButtonBindings;
  idleFaded: boolean;
  onSimButtonChange: (index: number, value: number) => void;
  onSimStickChange: (side: 'left' | 'right', x: number, y: number) => void;
}

const CX = 460;
const D_CENTER = { x: 256, y: 266 };
const F_CENTER = { x: 664, y: 266 };
const LS_CENTER = { x: 356, y: 368 };
const RS_CENTER = { x: 564, y: 368 };
const STICK_MAX_TRAVEL = 22;
const TRAIL_LENGTH = 14;

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function getButtonActiveColor(idx: number, p: ControllerPalette, s: OverlaySettings): string {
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
  return getButtonActiveColor(idx, p, s);
}

/** Smoothly blend two 6-digit hex colors (t = 0 -> a, t = 1 -> b) */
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
  const r = Math.round(ra + (rb - ra) * f);
  const g = Math.round(ga + (gb - ga) * f);
  const b = Math.round(ba + (bb - ba) * f);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export const DualSenseSVG = forwardRef<DualSenseHandle, DualSenseSVGProps>(function DualSenseSVG(
  { palette, settings, bindings, idleFaded, onSimButtonChange, onSimStickChange },
  ref
) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Imperative DOM refs for zero-latency 60-144fps updates without React re-renders
  const btnFillRefs = useRef<Record<number, SVGElement | null>>({});
  const btnGlyphRefs = useRef<Record<number, SVGElement | null>>({});
  const btnGroupRefs = useRef<Record<number, SVGGElement | null>>({});
  const bindTextRefs = useRef<Record<number, SVGTextElement | null>>({});
  const l2FillRef = useRef<SVGRectElement | null>(null);
  const r2FillRef = useRef<SVGRectElement | null>(null);
  const l2PctRef = useRef<SVGTextElement | null>(null);
  const r2PctRef = useRef<SVGTextElement | null>(null);
  const lsKnobRef = useRef<SVGGElement | null>(null);
  const rsKnobRef = useRef<SVGGElement | null>(null);
  const lsRingRef = useRef<SVGCircleElement | null>(null);
  const rsRingRef = useRef<SVGCircleElement | null>(null);
  const lsTrailRef = useRef<SVGPolylineElement | null>(null);
  const rsTrailRef = useRef<SVGPolylineElement | null>(null);
  const lsVectorRef = useRef<SVGLineElement | null>(null);
  const rsVectorRef = useRef<SVGLineElement | null>(null);
  const lsRawDotRef = useRef<SVGCircleElement | null>(null);
  const rsRawDotRef = useRef<SVGCircleElement | null>(null);
  const lsCoordRef = useRef<SVGTextElement | null>(null);
  const rsCoordRef = useRef<SVGTextElement | null>(null);
  const lightLeftRef = useRef<SVGPathElement | null>(null);
  const lightRightRef = useRef<SVGPathElement | null>(null);
  const ds4LightRef = useRef<SVGLineElement | null>(null);
  const touchpadRef = useRef<SVGPathElement | null>(null);
  const homeGlyphRef = useRef<SVGPathElement | null>(null);

  const activeStickDrag = useRef<'left' | 'right' | null>(null);
  const heatRef = useRef<Float32Array>(new Float32Array(20));
  const lastTimeRef = useRef<number>(performance.now());
  const lsHistoryRef = useRef<{ x: number; y: number }[]>([]);
  const rsHistoryRef = useRef<{ x: number; y: number }[]>([]);

  const paletteRef = useRef(palette);
  const settingsRef = useRef(settings);
  paletteRef.current = palette;
  settingsRef.current = settings;

  const setBtnRef = (idx: number) => (el: SVGElement | null) => {
    btnFillRefs.current[idx] = el;
  };
  const setGlyphRef = (idx: number) => (el: SVGElement | null) => {
    btnGlyphRefs.current[idx] = el;
  };
  const setGroupRef = (idx: number) => (el: SVGGElement | null) => {
    btnGroupRefs.current[idx] = el;
  };
  const setBindRef = (idx: number) => (el: SVGTextElement | null) => {
    bindTextRefs.current[idx] = el;
  };

  useImperativeHandle(ref, () => ({
    updateInput(state: GamepadInputState) {
      const now = performance.now();
      const dt = Math.min(80, Math.max(1, now - lastTimeRef.current));
      lastTimeRef.current = now;

      const p = paletteRef.current;
      const s = settingsRef.current;
      const heat = heatRef.current;
      const maxGlow = (s.glowIntensity / 100) * 0.95;

      // Update per-button thermal heat for solid / pulse / fade effects
      for (let i = 0; i < 20; i++) {
        const raw = state.buttons[i] || 0;
        const active = raw > 0.12;
        if (s.pressEffect === 'fade') {
          if (active) {
            heat[i] = Math.max(raw, 1);
          } else {
            heat[i] = Math.max(0, heat[i] - dt / 280);
          }
        } else {
          heat[i] = active ? 1 : 0;
        }
      }

      const labelContrastOnBg =
        s.backgroundMode === 'light' || s.backgroundMode === 'chroma-green'
          ? '#111216'
          : '#e8eaf0';

      // Face buttons (Triangle, Circle, Cross, Square)
      const faceButtons = [
        BUTTON_INDEX.CROSS,
        BUTTON_INDEX.CIRCLE,
        BUTTON_INDEX.SQUARE,
        BUTTON_INDEX.TRIANGLE,
      ];
      for (const idx of faceButtons) {
        const h = heat[idx];
        const pressed = (state.buttons[idx] || 0) > 0.12;
        const activeCol = getButtonActiveColor(idx, p, s);
        const glowCol = getGlowColor(idx, p, s);
        const activeGlyph = getContrastColor(activeCol);
        const fillEl = btnFillRefs.current[idx];
        const glyphEl = btnGlyphRefs.current[idx];
        const groupEl = btnGroupRefs.current[idx];
        const bindEl = bindTextRefs.current[idx];

        if (fillEl) {
          fillEl.setAttribute('fill', h > 0.02 ? mixHex(p.sticks, activeCol, h) : p.sticks);
          fillEl.setAttribute(
            'stroke',
            h > 0.02 ? mixHex(shiftColor(p.outline, 18), activeCol, h) : shiftColor(p.outline, 18)
          );
          if (h > 0.03 && maxGlow > 0.05) {
            const r = Math.round((pressed && s.pressEffect === 'pulse' ? 16 : 11) * (s.glowIntensity / 100) * h);
            fillEl.setAttribute(
              'style',
              `filter: drop-shadow(0 0 ${r}px ${hexToRgba(glowCol, maxGlow * h)});`
            );
          } else {
            fillEl.setAttribute('style', '');
          }
        }
        if (glyphEl) {
          glyphEl.setAttribute(
            'stroke',
            h > 0.45 ? activeGlyph : s.usePerButtonColors ? activeCol : p.buttons
          );
        }
        if (groupEl) {
          if (pressed && s.pressEffect === 'pulse') {
            groupEl.style.transform = 'scale(1.11)';
          } else if (pressed) {
            groupEl.style.transform = 'scale(0.93)';
          } else {
            groupEl.style.transform = 'scale(1)';
          }
        }
        if (bindEl) {
          bindEl.setAttribute('fill', h > 0.2 ? activeCol : hexToRgba(labelContrastOnBg, 0.72));
        }
      }

      // D-pad
      const dpadButtons = [
        BUTTON_INDEX.DPAD_UP,
        BUTTON_INDEX.DPAD_DOWN,
        BUTTON_INDEX.DPAD_LEFT,
        BUTTON_INDEX.DPAD_RIGHT,
      ];
      for (const idx of dpadButtons) {
        const h = heat[idx];
        const activeCol = getButtonActiveColor(idx, p, s);
        const glowCol = getGlowColor(idx, p, s);
        const fillEl = btnFillRefs.current[idx];
        const glyphEl = btnGlyphRefs.current[idx];
        if (fillEl) {
          fillEl.setAttribute('fill', h > 0.02 ? mixHex(p.sticks, activeCol, h) : p.sticks);
          if (h > 0.03 && maxGlow > 0.05) {
            fillEl.setAttribute(
              'style',
              `filter: drop-shadow(0 0 ${Math.round(9 * (s.glowIntensity / 100) * h)}px ${hexToRgba(glowCol, maxGlow * h)});`
            );
          } else {
            fillEl.setAttribute('style', '');
          }
        }
        if (glyphEl) {
          glyphEl.setAttribute(
            'fill',
            h > 0.45 ? getContrastColor(activeCol) : hexToRgba(p.buttons, 0.72)
          );
        }
      }

      // Bumpers L1 / R1 and Back Paddles L4 / R4
      const shoulderAndPaddles = [
        BUTTON_INDEX.L1,
        BUTTON_INDEX.R1,
        BUTTON_INDEX.L4,
        BUTTON_INDEX.R4,
      ];
      for (const idx of shoulderAndPaddles) {
        const h = heat[idx];
        const pressed = (state.buttons[idx] || 0) > 0.12;
        const activeCol = p.activeButton;
        const glowCol = getGlowColor(idx, p, s);
        const fillEl = btnFillRefs.current[idx];
        const glyphEl = btnGlyphRefs.current[idx];
        const groupEl = btnGroupRefs.current[idx];
        const bindEl = bindTextRefs.current[idx];
        if (fillEl) {
          fillEl.setAttribute('fill', h > 0.02 ? mixHex(p.sticks, activeCol, h) : p.sticks);
          fillEl.setAttribute('stroke', h > 0.02 ? mixHex(p.outline, activeCol, h) : p.outline);
          fillEl.setAttribute(
            'style',
            h > 0.03 && maxGlow > 0.05
              ? `filter: drop-shadow(0 0 ${Math.round(10 * (s.glowIntensity / 100) * h)}px ${hexToRgba(glowCol, maxGlow * h)});`
              : ''
          );
        }
        if (glyphEl) {
          glyphEl.setAttribute(
            'fill',
            h > 0.45 ? getContrastColor(activeCol) : hexToRgba(p.buttons, 0.85)
          );
        }
        if (groupEl) {
          const isPaddle = idx === BUTTON_INDEX.L4 || idx === BUTTON_INDEX.R4;
          if (!isPaddle) {
            groupEl.style.transform = pressed ? 'translateY(3px)' : 'translateY(0)';
          } else {
            groupEl.style.transform = pressed ? 'scale(0.95)' : 'scale(1)';
          }
        }
        if (bindEl) {
          bindEl.setAttribute('fill', h > 0.2 ? activeCol : hexToRgba(labelContrastOnBg, 0.72));
        }
      }

      // Analog triggers L2 / R2
      const l2Val = clamp(state.buttons[BUTTON_INDEX.L2] || 0, 0, 1);
      const r2Val = clamp(state.buttons[BUTTON_INDEX.R2] || 0, 0, 1);

      const l2El = btnFillRefs.current[BUTTON_INDEX.L2];
      const r2El = btnFillRefs.current[BUTTON_INDEX.R2];
      if (l2El) {
        l2El.setAttribute(
          'fill',
          l2Val > 0.04 ? mixHex(shiftColor(p.sticks, -6), p.activeTrigger, Math.min(1, l2Val + 0.15)) : shiftColor(p.sticks, -6)
        );
      }
      if (r2El) {
        r2El.setAttribute(
          'fill',
          r2Val > 0.04 ? mixHex(shiftColor(p.sticks, -6), p.activeTrigger, Math.min(1, r2Val + 0.15)) : shiftColor(p.sticks, -6)
        );
      }

      const maxBarWidth = 126;
      if (l2FillRef.current) {
        l2FillRef.current.setAttribute('width', String(l2Val * maxBarWidth));
        l2FillRef.current.setAttribute('fill', p.activeTrigger);
      }
      if (r2FillRef.current) {
        const w = r2Val * maxBarWidth;
        r2FillRef.current.setAttribute('width', String(w));
        r2FillRef.current.setAttribute('x', String(607 + (maxBarWidth - w)));
        r2FillRef.current.setAttribute('fill', p.activeTrigger);
      }
      if (l2PctRef.current) {
        l2PctRef.current.textContent = `L2 ${Math.round(l2Val * 100)}%`;
        l2PctRef.current.setAttribute(
          'fill',
          l2Val > 0.04 ? p.activeTrigger : hexToRgba(labelContrastOnBg, 0.72)
        );
      }
      if (r2PctRef.current) {
        r2PctRef.current.textContent = `${Math.round(r2Val * 100)}% R2`;
        r2PctRef.current.setAttribute(
          'fill',
          r2Val > 0.04 ? p.activeTrigger : hexToRgba(labelContrastOnBg, 0.72)
        );
      }
      if (bindTextRefs.current[BUTTON_INDEX.L2]) {
        bindTextRefs.current[BUTTON_INDEX.L2]?.setAttribute(
          'fill',
          l2Val > 0.1 ? p.activeTrigger : hexToRgba(labelContrastOnBg, 0.72)
        );
      }
      if (bindTextRefs.current[BUTTON_INDEX.R2]) {
        bindTextRefs.current[BUTTON_INDEX.R2]?.setAttribute(
          'fill',
          r2Val > 0.1 ? p.activeTrigger : hexToRgba(labelContrastOnBg, 0.72)
        );
      }

      // Share / Options / Home / Touchpad
      for (const idx of [BUTTON_INDEX.SHARE, BUTTON_INDEX.OPTIONS]) {
        const h = heat[idx];
        const fillEl = btnFillRefs.current[idx];
        if (fillEl) {
          fillEl.setAttribute(
            'fill',
            h > 0.02 ? mixHex(shiftColor(p.shell, -16), p.activeButton, h) : shiftColor(p.shell, -16)
          );
        }
      }

      const homeHeat = heat[BUTTON_INDEX.HOME];
      if (homeGlyphRef.current) {
        const glowCol = getGlowColor(BUTTON_INDEX.HOME, p, s);
        homeGlyphRef.current.setAttribute(
          'fill',
          homeHeat > 0.02 ? mixHex(p.buttons, p.activeButton, homeHeat) : hexToRgba(p.buttons, 0.85)
        );
        homeGlyphRef.current.setAttribute(
          'style',
          homeHeat > 0.05 && maxGlow > 0.05
            ? `filter: drop-shadow(0 0 8px ${hexToRgba(glowCol, maxGlow * homeHeat)});`
            : ''
        );
      }

      const tpHeat = heat[BUTTON_INDEX.TOUCHPAD];
      if (touchpadRef.current) {
        touchpadRef.current.setAttribute(
          'fill',
          tpHeat > 0.08 ? mixHex(p.touchpad, p.activeButton, tpHeat) : 'url(#ds-touchpad-grad)'
        );
      }

      // Lightbars (DualSense side bars & DS4 top bar)
      const barBoost = Math.max(l2Val, r2Val, tpHeat);
      const barColor = s.useCustomGlowColor
        ? p.customGlowColor
        : tpHeat > 0.2
          ? p.activeButton
          : p.activeTrigger;
      const barAlpha = s.showLightbar ? 0.62 + barBoost * 0.38 : 0;
      const barBlur = Math.round((6 + barBoost * 9) * (s.glowIntensity / 100));
      const barStyle = s.showLightbar
        ? `filter: drop-shadow(0 0 ${barBlur}px ${hexToRgba(barColor, barAlpha)});`
        : '';

      if (lightLeftRef.current) {
        lightLeftRef.current.setAttribute('stroke', barColor);
        lightLeftRef.current.setAttribute('stroke-opacity', String(barAlpha));
        lightLeftRef.current.setAttribute('style', barStyle);
      }
      if (lightRightRef.current) {
        lightRightRef.current.setAttribute('stroke', barColor);
        lightRightRef.current.setAttribute('stroke-opacity', String(barAlpha));
        lightRightRef.current.setAttribute('style', barStyle);
      }
      if (ds4LightRef.current) {
        ds4LightRef.current.setAttribute('stroke', barColor);
        ds4LightRef.current.setAttribute('stroke-opacity', String(barAlpha));
        ds4LightRef.current.setAttribute('style', barStyle);
      }

      // Left & Right Analog Sticks + Trails + Drift Checker
      const updateStick = (
        side: 'left' | 'right',
        center: { x: number; y: number },
        processed: { x: number; y: number },
        rawX: number,
        rawY: number,
        btnIdx: number,
        knob: SVGGElement | null,
        ring: SVGCircleElement | null,
        vector: SVGLineElement | null,
        trail: SVGPolylineElement | null,
        rawDot: SVGCircleElement | null,
        coord: SVGTextElement | null,
        history: { x: number; y: number }[]
      ) => {
        const sx = processed.x * STICK_MAX_TRAVEL;
        const sy = processed.y * STICK_MAX_TRAVEL;
        const h = heat[btnIdx];
        const moving = Math.hypot(processed.x, processed.y) > 0.02;
        const rawMag = Math.hypot(rawX, rawY);

        if (knob) {
          knob.setAttribute('transform', `translate(${sx.toFixed(2)}, ${sy.toFixed(2)})`);
        }
        if (ring) {
          ring.setAttribute(
            'stroke',
            h > 0.1
              ? mixHex(p.outline, p.activeButton, h)
              : moving
                ? p.activeTrigger
                : shiftColor(p.outline, 24)
          );
          ring.setAttribute('stroke-width', h > 0.1 ? '4' : moving ? '2.5' : '2');
          ring.setAttribute(
            'fill',
            h > 0.1 ? hexToRgba(p.activeButton, 0.25 * h) : p.sticks
          );
        }
        if (vector) {
          vector.setAttribute('x2', String(center.x + sx));
          vector.setAttribute('y2', String(center.y + sy));
          vector.setAttribute('stroke', h > 0.1 ? p.activeButton : p.activeTrigger);
          vector.setAttribute('opacity', moving ? '0.85' : '0');
        }

        // Stick trail polyline
        if (trail) {
          if (s.showStickTrail) {
            const px = center.x + sx;
            const py = center.y + sy;
            const last = history[history.length - 1];
            if (!last || Math.hypot(last.x - px, last.y - py) > 0.8 || moving) {
              history.push({ x: px, y: py });
              if (history.length > TRAIL_LENGTH) history.shift();
            } else if (history.length > 1) {
              history.shift();
            }
            trail.setAttribute(
              'points',
              history.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ')
            );
            trail.setAttribute('stroke', s.useCustomGlowColor ? p.customGlowColor : p.activeTrigger);
            trail.setAttribute('opacity', moving || history.length > 2 ? '0.9' : '0');
          } else {
            history.length = 0;
            trail.setAttribute('opacity', '0');
          }
        }

        // Drift checker raw dot (shows true un-deadzoned sensor position!)
        if (rawDot) {
          if (s.showDriftChecker) {
            const rx = clamp(rawX, -1, 1) * 44;
            const ry = clamp(rawY, -1, 1) * 44;
            rawDot.setAttribute('cx', String(center.x + rx));
            rawDot.setAttribute('cy', String(center.y + ry));
            const isDrifting = rawMag > 0.025 && !moving;
            rawDot.setAttribute('fill', isDrifting ? '#ef4444' : '#22c55e');
            rawDot.setAttribute('opacity', '1');
          } else {
            rawDot.setAttribute('opacity', '0');
          }
        }

        // Coordinate or Drift % readout
        if (coord) {
          if (s.showDriftChecker) {
            coord.textContent = `${side === 'left' ? 'L' : 'R'} ${(rawMag * 100).toFixed(1)}%`;
            coord.setAttribute('fill', rawMag > s.deadzone ? p.activeTrigger : hexToRgba(labelContrastOnBg, 0.72));
          } else {
            coord.textContent = `${processed.x.toFixed(2)}  ${processed.y.toFixed(2)}`;
            coord.setAttribute('fill', hexToRgba(labelContrastOnBg, 0.72));
          }
        }
      };

      updateStick(
        'left',
        LS_CENTER,
        state.leftStick,
        state.rawAxes[0],
        state.rawAxes[1],
        BUTTON_INDEX.L3,
        lsKnobRef.current,
        lsRingRef.current,
        lsVectorRef.current,
        lsTrailRef.current,
        lsRawDotRef.current,
        lsCoordRef.current,
        lsHistoryRef.current
      );
      updateStick(
        'right',
        RS_CENTER,
        state.rightStick,
        state.rawAxes[2],
        state.rawAxes[3],
        BUTTON_INDEX.R3,
        rsKnobRef.current,
        rsRingRef.current,
        rsVectorRef.current,
        rsTrailRef.current,
        rsRawDotRef.current,
        rsCoordRef.current,
        rsHistoryRef.current
      );
    },
  }));

  const clientToSvg = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const local = pt.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  };

  const handleStickPointerDown = (side: 'left' | 'right') => (e: React.PointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStickDrag.current = side;
    const btnIdx = side === 'left' ? BUTTON_INDEX.L3 : BUTTON_INDEX.R3;
    onSimButtonChange(btnIdx, 1);
    updateStickFromPointer(side, e);
  };

  const updateStickFromPointer = (side: 'left' | 'right', e: React.PointerEvent) => {
    const center = side === 'left' ? LS_CENTER : RS_CENTER;
    const pt = clientToSvg(e);
    let dx = (pt.x - center.x) / STICK_MAX_TRAVEL;
    let dy = (pt.y - center.y) / STICK_MAX_TRAVEL;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    onSimStickChange(side, dx, dy);
  };

  const handleStickPointerMove = (side: 'left' | 'right') => (e: React.PointerEvent<SVGGElement>) => {
    if (activeStickDrag.current !== side) return;
    updateStickFromPointer(side, e);
  };

  const handleStickPointerUp = (side: 'left' | 'right') => (e: React.PointerEvent<SVGGElement>) => {
    if (activeStickDrag.current !== side) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    activeStickDrag.current = null;
    const btnIdx = side === 'left' ? BUTTON_INDEX.L3 : BUTTON_INDEX.R3;
    onSimButtonChange(btnIdx, 0);
    onSimStickChange(side, 0, 0);
  };

  const pressProps = (idx: number, val = 1) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onSimButtonChange(idx, val);
    },
    onPointerUp: () => onSimButtonChange(idx, 0),
    onPointerLeave: () => onSimButtonChange(idx, 0),
    onPointerCancel: () => onSimButtonChange(idx, 0),
    className: 'cursor-pointer',
  });

  const isEdge = settings.skin === 'dualsense-edge';
  const isDS4 = settings.skin === 'ds4';
  const showPaddles = settings.showBackPaddles || isEdge;

  const shellLum = (() => {
    const c = palette.shell.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(c)) return 128;
    return 0.299 * parseInt(c.slice(0, 2), 16) + 0.587 * parseInt(c.slice(2, 4), 16) + 0.114 * parseInt(c.slice(4, 6), 16);
  })();
  const outLum = (() => {
    const c = palette.outline.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(c)) return 20;
    return 0.299 * parseInt(c.slice(0, 2), 16) + 0.587 * parseInt(c.slice(2, 4), 16) + 0.114 * parseInt(c.slice(4, 6), 16);
  })();
  const visibleOutline = shellLum < 45 && outLum < 45 ? '#3a3f4e' : palette.outline;

  const shellHi = shiftColor(palette.shell, 12);
  const shellMid = palette.shell;
  const shellLo = settings.shellGradientEnabled ? palette.shellGradientEnd : shiftColor(palette.shell, -14);
  const accentLo = shiftColor(palette.shellAccent, -12);
  const trimHi = isEdge ? shiftColor(palette.trim, 24) : shiftColor(palette.trim, 12);
  const trimLo = shiftColor(palette.trim, -8);
  const tpHi = shiftColor(palette.touchpad, 8);
  const tpLo = shiftColor(palette.touchpad, -8);
  const stickCapHi = shiftColor(palette.sticks, 20);
  const stickCapLo = shiftColor(palette.sticks, -6);

  const labelContrastOnBg =
    settings.backgroundMode === 'light' || settings.backgroundMode === 'chroma-green'
      ? '#111216'
      : '#e8eaf0';

  const dzRadius = Math.max(2, settings.deadzone * 44);
  const textUnMirror = (cx: number, cy: number) =>
    settings.mirrorX ? `translate(${cx}, ${cy}) scale(-1, 1) translate(${-cx}, ${-cy})` : undefined;

  const viewBox = settings.showKeyBindings ? '-30 0 980 620' : '0 0 920 620';
  const finalOpacity = idleFaded ? (settings.opacity / 100) * 0.16 : settings.opacity / 100;

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className="w-full h-full max-w-full max-h-full select-none touch-none"
      style={{
        filter: settings.showShadow
          ? 'drop-shadow(0 36px 56px rgba(0, 0, 0, 0.58))'
          : 'none',
        opacity: finalOpacity,
        transform: settings.mirrorX ? 'scaleX(-1)' : undefined,
        transition: 'opacity 420ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      role="img"
      aria-label="PlayStation controller overlay"
    >
      <defs>
        <linearGradient id="ds-shell-grad" x1="0%" y1="0%" x2={settings.shellGradientEnabled ? '100%' : '0%'} y2="100%">
          <stop offset="0%" stopColor={shellHi} />
          <stop offset={settings.shellGradientEnabled ? '45%' : '50%'} stopColor={shellMid} />
          <stop offset="100%" stopColor={shellLo} />
        </linearGradient>

        <linearGradient id="ds-grip-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.shellAccent} />
          <stop offset="100%" stopColor={accentLo} />
        </linearGradient>

        <linearGradient id="ds-trim-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={trimHi} />
          <stop offset="100%" stopColor={trimLo} />
        </linearGradient>

        <linearGradient id="ds-touchpad-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={tpHi} />
          <stop offset="100%" stopColor={tpLo} />
        </linearGradient>

        <radialGradient id="ds-stick-cap" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor={stickCapHi} />
          <stop offset="65%" stopColor={palette.sticks} />
          <stop offset="100%" stopColor={stickCapLo} />
        </radialGradient>

        <radialGradient id="ds-recess" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor={palette.outline} stopOpacity="0.95" />
          <stop offset="100%" stopColor={shiftColor(palette.outline, 10)} stopOpacity="0.65" />
        </radialGradient>

        <linearGradient id="ds-tp-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.08" />
        </linearGradient>

        <clipPath id="ds-l2-clip">
          <rect x="187" y="64" width="126" height="10" rx="5" />
        </clipPath>
        <clipPath id="ds-r2-clip">
          <rect x="607" y="64" width="126" height="10" rx="5" />
        </clipPath>
      </defs>

      {/* === ANALOG TRIGGER PRESSURE GAUGES === */}
      <g
        style={{
          opacity: settings.showTriggerBars ? 1 : 0,
          transition: 'opacity 180ms ease',
        }}
      >
        <g {...pressProps(BUTTON_INDEX.L2, 1)}>
          <text
            ref={l2PctRef}
            x="187"
            y="55"
            transform={textUnMirror(250, 55)}
            fontFamily="JetBrains Mono, monospace"
            fontSize="13"
            fontWeight="600"
            fill={hexToRgba(labelContrastOnBg, 0.75)}
          >
            L2 0%
          </text>
          <rect
            x="187"
            y="64"
            width="126"
            height="10"
            rx="5"
            fill={hexToRgba(palette.outline, 0.55)}
            stroke={hexToRgba(labelContrastOnBg, 0.22)}
            strokeWidth="1"
          />
          <g clipPath="url(#ds-l2-clip)">
            <rect ref={l2FillRef} x="187" y="64" width="0" height="10" rx="5" fill={palette.activeTrigger} />
          </g>
        </g>

        <g {...pressProps(BUTTON_INDEX.R2, 1)}>
          <text
            ref={r2PctRef}
            x="733"
            y="55"
            textAnchor="end"
            transform={textUnMirror(670, 55)}
            fontFamily="JetBrains Mono, monospace"
            fontSize="13"
            fontWeight="600"
            fill={hexToRgba(labelContrastOnBg, 0.75)}
          >
            0% R2
          </text>
          <rect
            x="607"
            y="64"
            width="126"
            height="10"
            rx="5"
            fill={hexToRgba(palette.outline, 0.55)}
            stroke={hexToRgba(labelContrastOnBg, 0.22)}
            strokeWidth="1"
          />
          <g clipPath="url(#ds-r2-clip)">
            <rect ref={r2FillRef} x="733" y="64" width="0" height="10" rx="5" fill={palette.activeTrigger} />
          </g>
        </g>
      </g>

      {/* === L4 / R4 BACK PADDLES (visible on DualSense Edge or when toggled on) === */}
      {showPaddles && (
        <g>
          <g transform="translate(268, 492)">
            <g
              ref={setGroupRef(BUTTON_INDEX.L4)}
              style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }}
              {...pressProps(BUTTON_INDEX.L4, 1)}
            >
              <path
                ref={setBtnRef(BUTTON_INDEX.L4)}
                d="M -28 -18 L 28 -32 C 36 -34 42 -28 40 -18 L 32 22 C 30 30 22 34 14 30 L -32 6 C -38 2 -36 -16 -28 -18 Z"
                fill={palette.sticks}
                stroke={palette.outline}
                strokeWidth="2.5"
              />
              <text
                ref={setGlyphRef(BUTTON_INDEX.L4)}
                x="4"
                y="4"
                textAnchor="middle"
                transform={textUnMirror(4, 4)}
                fontFamily="Outfit, sans-serif"
                fontSize="12"
                fontWeight="600"
                fill={hexToRgba(palette.buttons, 0.85)}
                pointerEvents="none"
              >
                L4
              </text>
            </g>
          </g>

          <g transform="translate(652, 492)">
            <g
              ref={setGroupRef(BUTTON_INDEX.R4)}
              style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }}
              {...pressProps(BUTTON_INDEX.R4, 1)}
            >
              <path
                ref={setBtnRef(BUTTON_INDEX.R4)}
                d="M 28 -18 L -28 -32 C -36 -34 -42 -28 -40 -18 L -32 22 C -30 30 -22 34 -14 30 L 32 6 C 38 2 36 -16 28 -18 Z"
                fill={palette.sticks}
                stroke={palette.outline}
                strokeWidth="2.5"
              />
              <text
                ref={setGlyphRef(BUTTON_INDEX.R4)}
                x="-4"
                y="4"
                textAnchor="middle"
                transform={textUnMirror(-4, 4)}
                fontFamily="Outfit, sans-serif"
                fontSize="12"
                fontWeight="600"
                fill={hexToRgba(palette.buttons, 0.85)}
                pointerEvents="none"
              >
                R4
              </text>
            </g>
          </g>
        </g>
      )}

      {/* === L2 / R2 SHOULDER TRIGGERS === */}
      <g {...pressProps(BUTTON_INDEX.L2, 1)}>
        <path
          ref={setBtnRef(BUTTON_INDEX.L2)}
          d="M 196 122 C 198 101 214 91 254 90 C 288 89 306 96 312 114 L 312 134 L 194 134 Z"
          fill={shiftColor(palette.sticks, -6)}
          stroke={palette.outline}
          strokeWidth="2.5"
        />
        <path
          d="M 206 106 C 220 97 248 94 294 97"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.16"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <g {...pressProps(BUTTON_INDEX.R2, 1)}>
        <path
          ref={setBtnRef(BUTTON_INDEX.R2)}
          d="M 724 122 C 722 101 706 91 666 90 C 632 89 614 96 608 114 L 608 134 L 726 134 Z"
          fill={shiftColor(palette.sticks, -6)}
          stroke={palette.outline}
          strokeWidth="2.5"
        />
        <path
          d="M 714 106 C 700 97 672 94 626 97"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.16"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* === L1 / R1 BUMPERS === */}
      <g
        ref={setGroupRef(BUTTON_INDEX.L1)}
        style={{ transition: 'transform 60ms linear' }}
        {...pressProps(BUTTON_INDEX.L1, 1)}
      >
        <path
          ref={setBtnRef(BUTTON_INDEX.L1)}
          d="M 180 156 C 184 129 204 114 252 112 C 294 110 318 118 326 134 L 326 154 L 180 162 Z"
          fill={palette.sticks}
          stroke={palette.outline}
          strokeWidth="2.5"
        />
        <text
          ref={setGlyphRef(BUTTON_INDEX.L1)}
          x="252"
          y="134"
          textAnchor="middle"
          transform={textUnMirror(252, 134)}
          fontFamily="Outfit, sans-serif"
          fontSize="13"
          fontWeight="600"
          fill={hexToRgba(palette.buttons, 0.85)}
          letterSpacing="0.06em"
        >
          L1
        </text>
      </g>
      <g
        ref={setGroupRef(BUTTON_INDEX.R1)}
        style={{ transition: 'transform 60ms linear' }}
        {...pressProps(BUTTON_INDEX.R1, 1)}
      >
        <path
          ref={setBtnRef(BUTTON_INDEX.R1)}
          d="M 740 156 C 736 129 716 114 668 112 C 626 110 602 118 594 134 L 594 154 L 740 162 Z"
          fill={palette.sticks}
          stroke={palette.outline}
          strokeWidth="2.5"
        />
        <text
          ref={setGlyphRef(BUTTON_INDEX.R1)}
          x="668"
          y="134"
          textAnchor="middle"
          transform={textUnMirror(668, 134)}
          fontFamily="Outfit, sans-serif"
          fontSize="13"
          fontWeight="600"
          fill={hexToRgba(palette.buttons, 0.85)}
          letterSpacing="0.06em"
        >
          R1
        </text>
      </g>

      {/* === MAIN CONTROLLER OUTER SHELL (PS5 DualSense / Edge / PS4 DS4) === */}
      {isDS4 ? (
        <path
          d="M 326 144
             L 594 144
             C 626 144 676 144 716 158
             C 754 172 778 206 792 260
             C 808 322 820 402 812 468
             C 804 532 778 558 746 558
             C 716 558 692 528 666 474
             C 644 428 628 408 606 402
             C 562 392 358 392 314 402
             C 292 408 276 428 254 474
             C 228 528 204 558 174 558
             C 142 558 116 532 108 468
             C 100 402 112 322 128 260
             C 142 206 166 172 204 158
             C 244 144 294 144 326 144 Z"
          fill="url(#ds-shell-grad)"
          stroke={visibleOutline}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M 326 136
             L 594 136
             C 626 136 672 134 712 146
             C 750 157 770 184 780 228
             C 792 280 806 382 806 462
             C 806 520 792 560 760 568
             C 730 575 704 554 682 510
             C 662 470 644 434 624 416
             C 602 396 552 396 460 396
             C 368 396 318 396 296 416
             C 276 434 258 470 238 510
             C 216 554 190 575 160 568
             C 128 560 114 520 114 462
             C 114 382 128 280 140 228
             C 150 184 170 157 208 146
             C 248 134 294 136 326 136 Z"
          fill="url(#ds-shell-grad)"
          stroke={visibleOutline}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}

      {/* Lower inner grip panels (two-tone contour for DualSense & Edge) */}
      {!isDS4 && (
        <>
          <path
            d="M 156 566
               C 146 534 152 466 176 408
               C 198 354 226 336 270 356
               C 298 369 306 392 296 416
               C 276 434 258 470 238 510
               C 216 554 190 575 160 568 Z"
            fill="url(#ds-grip-grad)"
            opacity="0.72"
          />
          <path
            d="M 764 566
               C 774 534 768 466 744 408
               C 722 354 694 336 650 356
               C 622 369 614 392 624 416
               C 644 434 662 470 682 510
               C 704 554 730 575 760 568 Z"
            fill="url(#ds-grip-grad)"
            opacity="0.72"
          />
        </>
      )}

      {/* === SCULPTED BLACK CENTER FACEPLATE (PS5) / DS4 BRIDGE === */}
      {!isDS4 ? (
        <path
          d="M 326 136
             L 594 136
             L 578 272
             C 596 286 616 312 630 356
             C 648 412 674 470 704 518
             C 716 538 728 552 738 558
             C 720 566 698 544 680 508
             C 658 464 638 424 616 408
             C 596 394 562 426 460 426
             C 358 426 324 394 304 408
             C 282 424 262 464 240 508
             C 222 544 200 566 182 558
             C 192 552 204 538 216 518
             C 246 470 272 412 290 356
             C 304 312 324 286 342 272 Z"
          fill="url(#ds-trim-grad)"
          stroke={palette.outline}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M 304 144 L 616 144 L 606 396 C 556 392 364 392 314 396 Z"
          fill="url(#ds-trim-grad)"
          opacity="0.35"
          pointerEvents="none"
        />
      )}

      {/* DualSense Edge glossy strip & Fn buttons below both sticks */}
      {isEdge && (
        <g>
          <rect
            x="336"
            y="423"
            width="40"
            height="12"
            rx="6"
            fill={shiftColor(palette.trim, 36)}
            stroke={palette.outline}
            strokeWidth="1.5"
          />
          <text
            x="356"
            y="432"
            textAnchor="middle"
            transform={textUnMirror(356, 432)}
            fontFamily="JetBrains Mono, monospace"
            fontSize="8"
            fontWeight="600"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          >
            Fn
          </text>
          <rect
            x="544"
            y="423"
            width="40"
            height="12"
            rx="6"
            fill={shiftColor(palette.trim, 36)}
            stroke={palette.outline}
            strokeWidth="1.5"
          />
          <text
            x="564"
            y="432"
            textAnchor="middle"
            transform={textUnMirror(564, 432)}
            fontFamily="JetBrains Mono, monospace"
            fontSize="8"
            fontWeight="600"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          >
            Fn
          </text>
        </g>
      )}

      {/* Subtle sculpted top wing highlight arcs */}
      <path
        d="M 164 218 C 176 178 206 156 266 149"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.3"
        strokeWidth="3"
        strokeLinecap="round"
        pointerEvents="none"
      />
      <path
        d="M 756 218 C 744 178 714 156 654 149"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.3"
        strokeWidth="3"
        strokeLinecap="round"
        pointerEvents="none"
      />

      {/* Lightbar strips */}
      {isDS4 ? (
        <line
          ref={ds4LightRef}
          x1="342"
          y1="154"
          x2="578"
          y2="154"
          stroke={palette.activeTrigger}
          strokeWidth="6"
          strokeLinecap="round"
          strokeOpacity={settings.showLightbar ? '0.88' : '0'}
        />
      ) : (
        <>
          <path
            ref={lightLeftRef}
            d="M 326 144 L 341 258 C 342 266 346 271 354 274"
            fill="none"
            stroke={palette.activeTrigger}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeOpacity={settings.showLightbar ? '0.85' : '0'}
          />
          <path
            ref={lightRightRef}
            d="M 594 144 L 579 258 C 578 266 574 271 566 274"
            fill="none"
            stroke={palette.activeTrigger}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeOpacity={settings.showLightbar ? '0.85' : '0'}
          />
        </>
      )}

      {/* === FLOATING TOUCHPAD === */}
      <g {...pressProps(BUTTON_INDEX.TOUCHPAD, 1)}>
        <path
          ref={touchpadRef}
          d={
            isDS4
              ? 'M 332 146 L 588 146 L 582 254 C 581 264 574 270 564 270 L 356 270 C 346 270 339 264 338 254 Z'
              : 'M 332 138 L 588 138 C 590 138 591 140 590 144 L 575 256 C 574 266 566 272 554 272 L 366 272 C 354 272 346 266 345 256 L 330 144 C 329 140 330 138 332 138 Z'
          }
          fill="url(#ds-touchpad-grad)"
          stroke={visibleOutline}
          strokeWidth="2.5"
        />
        <path
          d="M 336 142 L 584 142 L 571 252 C 570 260 564 266 554 266 L 366 266 C 356 266 350 260 349 252 Z"
          fill="url(#ds-tp-sheen)"
          pointerEvents="none"
        />
        <g fill={palette.outline} opacity="0.09" pointerEvents="none">
          {Array.from({ length: 5 }).map((_, row) =>
            Array.from({ length: 13 }).map((__, col) => (
              <circle key={`${row}-${col}`} cx={364 + col * 16} cy={162 + row * 19} r="1.1" />
            ))
          )}
        </g>
      </g>

      {/* === CREATE / SHARE & OPTIONS BUTTONS === */}
      <g {...pressProps(BUTTON_INDEX.SHARE, 1)}>
        <rect
          ref={setBtnRef(BUTTON_INDEX.SHARE)}
          x="301"
          y="162"
          width="11"
          height="26"
          rx="5.5"
          transform="rotate(-14 306.5 175)"
          fill={shiftColor(palette.shell, -16)}
          stroke={shiftColor(palette.outline, 20)}
          strokeWidth="1.5"
        />
      </g>
      <g {...pressProps(BUTTON_INDEX.OPTIONS, 1)}>
        <rect
          ref={setBtnRef(BUTTON_INDEX.OPTIONS)}
          x="608"
          y="162"
          width="11"
          height="26"
          rx="5.5"
          transform="rotate(14 613.5 175)"
          fill={shiftColor(palette.shell, -16)}
          stroke={shiftColor(palette.outline, 20)}
          strokeWidth="1.5"
        />
      </g>

      {/* === SPEAKER GRILLE, PS HOME BUTTON & MUTE === */}
      <g fill={palette.buttons} opacity="0.2" pointerEvents="none">
        {Array.from({ length: 4 }).map((_, row) =>
          Array.from({ length: 9 - (row % 2) }).map((__, col) => (
            <circle
              key={`spk-${row}-${col}`}
              cx={CX - ((8 - (row % 2)) * 8) / 2 + col * 8}
              cy={294 + row * 7.5}
              r="1.35"
            />
          ))
        )}
      </g>

      <g {...pressProps(BUTTON_INDEX.HOME, 1)}>
        <circle
          cx={CX}
          cy="356"
          r={isDS4 ? 19 : 21}
          fill={isDS4 ? palette.sticks : 'transparent'}
          stroke={isDS4 ? shiftColor(palette.outline, 20) : 'none'}
          strokeWidth="2"
        />
        <path
          ref={homeGlyphRef}
          d="M 454 342 L 454 366 L 459 368 L 459 349 C 459 346 462 346 463 349 C 464 353 465 358 468 359 C 473 360 476 355 476 350 C 476 344 471 341 464 342 Z M 439 364 C 435 362 436 358 441 356 L 451 353 L 451 358 L 444 360 C 442 361 443 363 446 363 L 451 362 L 451 366 C 446 367 442 366 439 364 Z M 479 362 C 475 364 468 366 461 367 L 461 363 L 472 359 C 475 358 475 356 471 356 L 468 356 L 468 352 C 477 351 484 354 484 358 C 484 360 482 361 479 362 Z"
          fill={hexToRgba(palette.buttons, 0.85)}
          transform="translate(-1, 2)"
        />
      </g>

      {!isDS4 && (
        <rect
          x={CX - 14}
          y="386"
          width="28"
          height="7"
          rx="3.5"
          fill={shiftColor(palette.trim, 24)}
          stroke={palette.outline}
          strokeWidth="1.2"
        />
      )}

      {settings.logo && (
        <text
          x={CX}
          y="412"
          textAnchor="middle"
          transform={textUnMirror(CX, 412)}
          fontFamily="Outfit, sans-serif"
          fontSize="10.5"
          fontWeight="600"
          letterSpacing="0.16em"
          fill={hexToRgba(palette.buttons, 0.5)}
          pointerEvents="none"
        >
          {isEdge ? 'DUALSENSE EDGE' : isDS4 ? 'DUALSHOCK 4' : 'DUALSENSE'}
        </text>
      )}

      {/* === D-PAD === */}
      <g transform={`translate(${D_CENTER.x}, ${D_CENTER.y})`}>
        <circle
          cx="0"
          cy="0"
          r="61"
          fill={hexToRgba(palette.outline, 0.14)}
          stroke={hexToRgba(palette.outline, 0.24)}
          strokeWidth="1.5"
        />
        <g {...pressProps(BUTTON_INDEX.DPAD_UP, 1)}>
          <path
            ref={setBtnRef(BUTTON_INDEX.DPAD_UP)}
            d="M -18 -51 C -18 -56 -14 -59 -9 -59 L 9 -59 C 14 -59 18 -56 18 -51 L 18 -24 L 0 -6 L -18 -24 Z"
            fill={palette.sticks}
            stroke={palette.outline}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            ref={setGlyphRef(BUTTON_INDEX.DPAD_UP)}
            d="M -6 -37 L 0 -46 L 6 -37 Z"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          />
        </g>
        <g {...pressProps(BUTTON_INDEX.DPAD_DOWN, 1)}>
          <path
            ref={setBtnRef(BUTTON_INDEX.DPAD_DOWN)}
            d="M -18 51 C -18 56 -14 59 -9 59 L 9 59 C 14 59 18 56 18 51 L 18 24 L 0 6 L -18 24 Z"
            fill={palette.sticks}
            stroke={palette.outline}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            ref={setGlyphRef(BUTTON_INDEX.DPAD_DOWN)}
            d="M -6 37 L 0 46 L 6 37 Z"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          />
        </g>
        <g {...pressProps(BUTTON_INDEX.DPAD_LEFT, 1)}>
          <path
            ref={setBtnRef(BUTTON_INDEX.DPAD_LEFT)}
            d="M -51 -18 C -56 -18 -59 -14 -59 -9 L -59 9 C -59 14 -56 18 -51 18 L -24 18 L -6 0 L -24 -18 Z"
            fill={palette.sticks}
            stroke={palette.outline}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            ref={setGlyphRef(BUTTON_INDEX.DPAD_LEFT)}
            d="M -37 -6 L -46 0 L -37 6 Z"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          />
        </g>
        <g {...pressProps(BUTTON_INDEX.DPAD_RIGHT, 1)}>
          <path
            ref={setBtnRef(BUTTON_INDEX.DPAD_RIGHT)}
            d="M 51 -18 C 56 -18 59 -14 59 -9 L 59 9 C 59 14 56 18 51 18 L 24 18 L 6 0 L 24 -18 Z"
            fill={palette.sticks}
            stroke={palette.outline}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            ref={setGlyphRef(BUTTON_INDEX.DPAD_RIGHT)}
            d="M 37 -6 L 46 0 L 37 6 Z"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          />
        </g>
      </g>

      {/* === PLAYSTATION ACTION BUTTONS (separated outer translate & inner scale!) === */}
      <g transform={`translate(${F_CENTER.x}, ${F_CENTER.y})`}>
        <circle
          cx="0"
          cy="0"
          r="69"
          fill={hexToRgba(palette.outline, 0.14)}
          stroke={hexToRgba(palette.outline, 0.18)}
          strokeWidth="1.5"
          pointerEvents="none"
        />

        {/* TRIANGLE */}
        <g transform="translate(0, -45)">
          <g
            ref={setGroupRef(BUTTON_INDEX.TRIANGLE)}
            style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }}
            {...pressProps(BUTTON_INDEX.TRIANGLE, 1)}
          >
            <circle
              ref={setBtnRef(BUTTON_INDEX.TRIANGLE)}
              cx="0"
              cy="0"
              r="23"
              fill={palette.sticks}
              stroke={shiftColor(palette.outline, 18)}
              strokeWidth="2.5"
            />
            <polygon
              ref={setGlyphRef(BUTTON_INDEX.TRIANGLE)}
              points="0,-10.5 10,7.5 -10,7.5"
              fill="none"
              stroke={settings.usePerButtonColors ? palette.perButton.triangle : palette.buttons}
              strokeWidth="3.4"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          </g>
        </g>

        {/* CIRCLE */}
        <g transform="translate(45, 0)">
          <g
            ref={setGroupRef(BUTTON_INDEX.CIRCLE)}
            style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }}
            {...pressProps(BUTTON_INDEX.CIRCLE, 1)}
          >
            <circle
              ref={setBtnRef(BUTTON_INDEX.CIRCLE)}
              cx="0"
              cy="0"
              r="23"
              fill={palette.sticks}
              stroke={shiftColor(palette.outline, 18)}
              strokeWidth="2.5"
            />
            <circle
              ref={setGlyphRef(BUTTON_INDEX.CIRCLE)}
              cx="0"
              cy="0"
              r="9.8"
              fill="none"
              stroke={settings.usePerButtonColors ? palette.perButton.circle : palette.buttons}
              strokeWidth="3.4"
              pointerEvents="none"
            />
          </g>
        </g>

        {/* CROSS */}
        <g transform="translate(0, 45)">
          <g
            ref={setGroupRef(BUTTON_INDEX.CROSS)}
            style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }}
            {...pressProps(BUTTON_INDEX.CROSS, 1)}
          >
            <circle
              ref={setBtnRef(BUTTON_INDEX.CROSS)}
              cx="0"
              cy="0"
              r="23"
              fill={palette.sticks}
              stroke={shiftColor(palette.outline, 18)}
              strokeWidth="2.5"
            />
            <path
              ref={setGlyphRef(BUTTON_INDEX.CROSS)}
              d="M -8.5 -8.5 L 8.5 8.5 M 8.5 -8.5 L -8.5 8.5"
              fill="none"
              stroke={settings.usePerButtonColors ? palette.perButton.cross : palette.buttons}
              strokeWidth="3.6"
              strokeLinecap="round"
              pointerEvents="none"
            />
          </g>
        </g>

        {/* SQUARE */}
        <g transform="translate(-45, 0)">
          <g
            ref={setGroupRef(BUTTON_INDEX.SQUARE)}
            style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }}
            {...pressProps(BUTTON_INDEX.SQUARE, 1)}
          >
            <circle
              ref={setBtnRef(BUTTON_INDEX.SQUARE)}
              cx="0"
              cy="0"
              r="23"
              fill={palette.sticks}
              stroke={shiftColor(palette.outline, 18)}
              strokeWidth="2.5"
            />
            <rect
              ref={setGlyphRef(BUTTON_INDEX.SQUARE)}
              x="-9"
              y="-9"
              width="18"
              height="18"
              rx="1.5"
              fill="none"
              stroke={settings.usePerButtonColors ? palette.perButton.square : palette.buttons}
              strokeWidth="3.4"
              pointerEvents="none"
            />
          </g>
        </g>
      </g>

      {/* === LEFT ANALOG STICK === */}
      <g>
        <circle
          ref={lsRingRef}
          cx={LS_CENTER.x}
          cy={LS_CENTER.y}
          r="53"
          fill={palette.sticks}
          stroke={shiftColor(palette.outline, 24)}
          strokeWidth="2"
        />
        <circle cx={LS_CENTER.x} cy={LS_CENTER.y} r="46" fill="url(#ds-recess)" pointerEvents="none" />

        {/* Drift-checker deadzone boundary ring/square */}
        {settings.showDriftChecker &&
          (settings.deadzoneShape === 'square' ? (
            <rect
              x={LS_CENTER.x - dzRadius}
              y={LS_CENTER.y - dzRadius}
              width={dzRadius * 2}
              height={dzRadius * 2}
              fill="none"
              stroke="#22c55e"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          ) : (
            <circle
              cx={LS_CENTER.x}
              cy={LS_CENTER.y}
              r={dzRadius}
              fill="none"
              stroke="#22c55e"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          ))}

        {/* Stick motion trail */}
        <polyline
          ref={lsTrailRef}
          fill="none"
          stroke={palette.activeTrigger}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0"
          pointerEvents="none"
        />

        {/* Vector line */}
        <line
          ref={lsVectorRef}
          x1={LS_CENTER.x}
          y1={LS_CENTER.y}
          x2={LS_CENTER.x}
          y2={LS_CENTER.y}
          stroke={palette.activeTrigger}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0"
          pointerEvents="none"
        />

        {/* Interactive stick dome */}
        <g
          ref={lsKnobRef}
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={handleStickPointerDown('left')}
          onPointerMove={handleStickPointerMove('left')}
          onPointerUp={handleStickPointerUp('left')}
          onPointerCancel={handleStickPointerUp('left')}
        >
          <circle
            cx={LS_CENTER.x}
            cy={LS_CENTER.y}
            r="36"
            fill="url(#ds-stick-cap)"
            fillOpacity={settings.showDriftChecker ? '0.45' : '1'}
            stroke={palette.outline}
            strokeWidth="2.5"
          />
          <circle
            cx={LS_CENTER.x}
            cy={LS_CENTER.y}
            r="28"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.12"
            strokeWidth="2"
            pointerEvents="none"
          />
          <circle
            cx={LS_CENTER.x}
            cy={LS_CENTER.y}
            r="20"
            fill={shiftColor(palette.sticks, -6)}
            fillOpacity={settings.showDriftChecker ? '0.2' : '0.65'}
            stroke={palette.outline}
            strokeWidth="1.2"
            pointerEvents="none"
          />
          <text
            x={LS_CENTER.x}
            y={LS_CENTER.y + 4.5}
            textAnchor="middle"
            transform={textUnMirror(LS_CENTER.x, LS_CENTER.y + 4.5)}
            fontFamily="Outfit, sans-serif"
            fontSize="11"
            fontWeight="600"
            fill={hexToRgba(palette.buttons, 0.38)}
            pointerEvents="none"
          >
            L3
          </text>
        </g>

        {/* Un-deadzoned raw drift indicator dot */}
        <circle ref={lsRawDotRef} cx={LS_CENTER.x} cy={LS_CENTER.y} r="4.5" fill="#22c55e" opacity="0" pointerEvents="none" />

        {(settings.showStickCoords || settings.showDriftChecker) && (
          <text
            ref={lsCoordRef}
            x={LS_CENTER.x}
            y={LS_CENTER.y + 76}
            textAnchor="middle"
            transform={textUnMirror(LS_CENTER.x, LS_CENTER.y + 76)}
            fontFamily="JetBrains Mono, monospace"
            fontSize="11"
            fontWeight="500"
            fill={hexToRgba(labelContrastOnBg, 0.72)}
            pointerEvents="none"
          >
            0.00  0.00
          </text>
        )}
      </g>

      {/* === RIGHT ANALOG STICK === */}
      <g>
        <circle
          ref={rsRingRef}
          cx={RS_CENTER.x}
          cy={RS_CENTER.y}
          r="53"
          fill={palette.sticks}
          stroke={shiftColor(palette.outline, 24)}
          strokeWidth="2"
        />
        <circle cx={RS_CENTER.x} cy={RS_CENTER.y} r="46" fill="url(#ds-recess)" pointerEvents="none" />

        {settings.showDriftChecker &&
          (settings.deadzoneShape === 'square' ? (
            <rect
              x={RS_CENTER.x - dzRadius}
              y={RS_CENTER.y - dzRadius}
              width={dzRadius * 2}
              height={dzRadius * 2}
              fill="none"
              stroke="#22c55e"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          ) : (
            <circle
              cx={RS_CENTER.x}
              cy={RS_CENTER.y}
              r={dzRadius}
              fill="none"
              stroke="#22c55e"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          ))}

        <polyline
          ref={rsTrailRef}
          fill="none"
          stroke={palette.activeTrigger}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0"
          pointerEvents="none"
        />

        <line
          ref={rsVectorRef}
          x1={RS_CENTER.x}
          y1={RS_CENTER.y}
          x2={RS_CENTER.x}
          y2={RS_CENTER.y}
          stroke={palette.activeTrigger}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0"
          pointerEvents="none"
        />

        <g
          ref={rsKnobRef}
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={handleStickPointerDown('right')}
          onPointerMove={handleStickPointerMove('right')}
          onPointerUp={handleStickPointerUp('right')}
          onPointerCancel={handleStickPointerUp('right')}
        >
          <circle
            cx={RS_CENTER.x}
            cy={RS_CENTER.y}
            r="36"
            fill="url(#ds-stick-cap)"
            fillOpacity={settings.showDriftChecker ? '0.45' : '1'}
            stroke={palette.outline}
            strokeWidth="2.5"
          />
          <circle
            cx={RS_CENTER.x}
            cy={RS_CENTER.y}
            r="28"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.12"
            strokeWidth="2"
            pointerEvents="none"
          />
          <circle
            cx={RS_CENTER.x}
            cy={RS_CENTER.y}
            r="20"
            fill={shiftColor(palette.sticks, -6)}
            fillOpacity={settings.showDriftChecker ? '0.2' : '0.65'}
            stroke={palette.outline}
            strokeWidth="1.2"
            pointerEvents="none"
          />
          <text
            x={RS_CENTER.x}
            y={RS_CENTER.y + 4.5}
            textAnchor="middle"
            transform={textUnMirror(RS_CENTER.x, RS_CENTER.y + 4.5)}
            fontFamily="Outfit, sans-serif"
            fontSize="11"
            fontWeight="600"
            fill={hexToRgba(palette.buttons, 0.38)}
            pointerEvents="none"
          >
            R3
          </text>
        </g>

        <circle ref={rsRawDotRef} cx={RS_CENTER.x} cy={RS_CENTER.y} r="4.5" fill="#22c55e" opacity="0" pointerEvents="none" />

        {(settings.showStickCoords || settings.showDriftChecker) && (
          <text
            ref={rsCoordRef}
            x={RS_CENTER.x}
            y={RS_CENTER.y + 76}
            textAnchor="middle"
            transform={textUnMirror(RS_CENTER.x, RS_CENTER.y + 76)}
            fontFamily="JetBrains Mono, monospace"
            fontSize="11"
            fontWeight="500"
            fill={hexToRgba(labelContrastOnBg, 0.72)}
            pointerEvents="none"
          >
            0.00  0.00
          </text>
        )}
      </g>

      {/* === OPTIONAL ROCKET LEAGUE KEY BINDING CALLOUTS === */}
      {settings.showKeyBindings && (
        <g
          fontFamily="DM Sans, sans-serif"
          fontSize="13"
          fontWeight="600"
          pointerEvents="none"
        >
          {bindings.l2 && (
            <text
              ref={setBindRef(BUTTON_INDEX.L2)}
              x="166"
              y="102"
              textAnchor={settings.mirrorX ? 'start' : 'end'}
              transform={textUnMirror(166, 102)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              {bindings.l2}
            </text>
          )}
          {bindings.l1 && (
            <text
              ref={setBindRef(BUTTON_INDEX.L1)}
              x="160"
              y="142"
              textAnchor={settings.mirrorX ? 'start' : 'end'}
              transform={textUnMirror(160, 142)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              {bindings.l1}
            </text>
          )}
          {bindings.r2 && (
            <text
              ref={setBindRef(BUTTON_INDEX.R2)}
              x="754"
              y="102"
              textAnchor={settings.mirrorX ? 'end' : 'start'}
              transform={textUnMirror(754, 102)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              {bindings.r2}
            </text>
          )}
          {bindings.r1 && (
            <text
              ref={setBindRef(BUTTON_INDEX.R1)}
              x="760"
              y="142"
              textAnchor={settings.mirrorX ? 'end' : 'start'}
              transform={textUnMirror(760, 142)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              {bindings.r1}
            </text>
          )}
          {bindings.triangle && (
            <text
              ref={setBindRef(BUTTON_INDEX.TRIANGLE)}
              x="802"
              y="222"
              textAnchor={settings.mirrorX ? 'end' : 'start'}
              transform={textUnMirror(802, 222)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              △ {bindings.triangle}
            </text>
          )}
          {bindings.circle && (
            <text
              ref={setBindRef(BUTTON_INDEX.CIRCLE)}
              x="814"
              y="270"
              textAnchor={settings.mirrorX ? 'end' : 'start'}
              transform={textUnMirror(814, 270)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              ○ {bindings.circle}
            </text>
          )}
          {bindings.square && (
            <text
              ref={setBindRef(BUTTON_INDEX.SQUARE)}
              x="820"
              y="314"
              textAnchor={settings.mirrorX ? 'end' : 'start'}
              transform={textUnMirror(820, 314)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              □ {bindings.square}
            </text>
          )}
          {bindings.cross && (
            <text
              ref={setBindRef(BUTTON_INDEX.CROSS)}
              x="824"
              y="358"
              textAnchor={settings.mirrorX ? 'end' : 'start'}
              transform={textUnMirror(824, 358)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              × {bindings.cross}
            </text>
          )}
          {showPaddles && bindings.l4 && (
            <text
              ref={setBindRef(BUTTON_INDEX.L4)}
              x="268"
              y="560"
              textAnchor="middle"
              transform={textUnMirror(268, 560)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              L4 · {bindings.l4}
            </text>
          )}
          {showPaddles && bindings.r4 && (
            <text
              ref={setBindRef(BUTTON_INDEX.R4)}
              x="652"
              y="560"
              textAnchor="middle"
              transform={textUnMirror(652, 560)}
              fill={hexToRgba(labelContrastOnBg, 0.72)}
            >
              R4 · {bindings.r4}
            </text>
          )}
        </g>
      )}
    </svg>
  );
});

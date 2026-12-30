import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { getContrastColor, hexToRgba, shiftColor } from '../constants';
import {
  BUTTON_INDEX,
  ButtonBindings,
  ControllerPalette,
  GamepadInputState,
  OverlaySettings,
} from '../types';
import { DualSenseHandle } from './DualSenseSVG';

interface BakkesModOverlayProps {
  palette: ControllerPalette;
  settings: OverlaySettings;
  bindings: ButtonBindings;
  idleFaded: boolean;
  onSimButtonChange: (index: number, value: number) => void;
  onSimStickChange: (side: 'left' | 'right', x: number, y: number) => void;
}

const LS_CENTER = { x: 112, y: 146 };
const STICK_MAX_R = 52;
const TRAIL_LEN = 16;

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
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

export const BakkesModOverlay = forwardRef<DualSenseHandle, BakkesModOverlayProps>(
  function BakkesModOverlay(
    { palette, settings, bindings, idleFaded, onSimButtonChange, onSimStickChange },
    ref
  ) {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const btnFillRefs = useRef<Record<number, SVGElement | null>>({});
    const btnGlyphRefs = useRef<Record<number, SVGElement | null>>({});
    const btnGroupRefs = useRef<Record<number, SVGGElement | null>>({});
    const l2FillRef = useRef<SVGRectElement | null>(null);
    const r2FillRef = useRef<SVGRectElement | null>(null);
    const l2PctRef = useRef<SVGTextElement | null>(null);
    const r2PctRef = useRef<SVGTextElement | null>(null);
    const stickDotRef = useRef<SVGCircleElement | null>(null);
    const stickRingRef = useRef<SVGCircleElement | null>(null);
    const stickVecRef = useRef<SVGLineElement | null>(null);
    const stickTrailRef = useRef<SVGPolylineElement | null>(null);
    const stickRawRef = useRef<SVGCircleElement | null>(null);
    const stickCoordRef = useRef<SVGTextElement | null>(null);

    const heatRef = useRef<Float32Array>(new Float32Array(20));
    const lastTimeRef = useRef<number>(performance.now());
    const trailRef = useRef<{ x: number; y: number }[]>([]);
    const draggingRef = useRef(false);

    const paletteRef = useRef(palette);
    const settingsRef = useRef(settings);
    paletteRef.current = palette;
    settingsRef.current = settings;

    const setFill = (idx: number) => (el: SVGElement | null) => {
      btnFillRefs.current[idx] = el;
    };
    const setGlyph = (idx: number) => (el: SVGElement | null) => {
      btnGlyphRefs.current[idx] = el;
    };
    const setGroup = (idx: number) => (el: SVGGElement | null) => {
      btnGroupRefs.current[idx] = el;
    };

    useImperativeHandle(ref, () => ({
      updateInput(state: GamepadInputState) {
        const now = performance.now();
        const dt = Math.min(80, Math.max(1, now - lastTimeRef.current));
        lastTimeRef.current = now;

        const p = paletteRef.current;
        const s = settingsRef.current;
        const heat = heatRef.current;
        const maxGlow = (s.glowIntensity / 100) * 0.9;

        for (let i = 0; i < 20; i++) {
          const val = state.buttons[i] || 0;
          if (s.pressEffect === 'fade') {
            heat[i] = val > 0.12 ? 1 : Math.max(0, heat[i] - dt / 280);
          } else {
            heat[i] = val > 0.12 ? 1 : 0;
          }
        }

        const faceList = [
          BUTTON_INDEX.TRIANGLE,
          BUTTON_INDEX.CIRCLE,
          BUTTON_INDEX.CROSS,
          BUTTON_INDEX.SQUARE,
        ];
        for (const idx of faceList) {
          const h = heat[idx];
          const pressed = (state.buttons[idx] || 0) > 0.12;
          const activeCol = getButtonColor(idx, p, s);
          const glowCol = getGlowColor(idx, p, s);
          const fillEl = btnFillRefs.current[idx];
          const glyphEl = btnGlyphRefs.current[idx];
          const grpEl = btnGroupRefs.current[idx];

          if (fillEl) {
            fillEl.setAttribute('fill', h > 0.02 ? mixHex(p.sticks, activeCol, h) : hexToRgba(p.sticks, 0.85));
            fillEl.setAttribute('stroke', h > 0.02 ? mixHex(p.buttons, activeCol, h) : hexToRgba(p.buttons, 0.25));
            fillEl.setAttribute(
              'style',
              h > 0.03 && maxGlow > 0.05
                ? `filter: drop-shadow(0 0 ${Math.round(10 * (s.glowIntensity / 100) * h)}px ${hexToRgba(glowCol, maxGlow * h)});`
                : ''
            );
          }
          if (glyphEl) {
            glyphEl.setAttribute(
              'stroke',
              h > 0.45 ? getContrastColor(activeCol) : s.usePerButtonColors ? activeCol : p.buttons
            );
          }
          if (grpEl) {
            grpEl.style.transform = pressed
              ? s.pressEffect === 'pulse'
                ? 'scale(1.12)'
                : 'scale(0.92)'
              : 'scale(1)';
          }
        }

        const rectBtns = [
          BUTTON_INDEX.L1,
          BUTTON_INDEX.R1,
          BUTTON_INDEX.L4,
          BUTTON_INDEX.R4,
          BUTTON_INDEX.DPAD_UP,
          BUTTON_INDEX.DPAD_DOWN,
          BUTTON_INDEX.DPAD_LEFT,
          BUTTON_INDEX.DPAD_RIGHT,
        ];
        for (const idx of rectBtns) {
          const h = heat[idx];
          const activeCol = p.activeButton;
          const glowCol = getGlowColor(idx, p, s);
          const fillEl = btnFillRefs.current[idx];
          const glyphEl = btnGlyphRefs.current[idx];
          if (fillEl) {
            fillEl.setAttribute('fill', h > 0.02 ? mixHex(p.sticks, activeCol, h) : hexToRgba(p.sticks, 0.82));
            fillEl.setAttribute('stroke', h > 0.02 ? activeCol : hexToRgba(p.buttons, 0.2));
            fillEl.setAttribute(
              'style',
              h > 0.03 && maxGlow > 0.05
                ? `filter: drop-shadow(0 0 ${Math.round(8 * (s.glowIntensity / 100) * h)}px ${hexToRgba(glowCol, maxGlow * h)});`
                : ''
            );
          }
          if (glyphEl) {
            glyphEl.setAttribute('fill', h > 0.45 ? getContrastColor(activeCol) : hexToRgba(p.buttons, 0.85));
          }
        }

        // Analog triggers L2 & R2
        const l2Val = clamp(state.buttons[BUTTON_INDEX.L2] || 0, 0, 1);
        const r2Val = clamp(state.buttons[BUTTON_INDEX.R2] || 0, 0, 1);
        if (l2FillRef.current) {
          l2FillRef.current.setAttribute('width', String(l2Val * 150));
          l2FillRef.current.setAttribute('fill', p.activeTrigger);
        }
        if (r2FillRef.current) {
          const w = r2Val * 150;
          r2FillRef.current.setAttribute('width', String(w));
          r2FillRef.current.setAttribute('x', String(452 + (150 - w)));
          r2FillRef.current.setAttribute('fill', p.activeTrigger);
        }
        if (l2PctRef.current) {
          l2PctRef.current.textContent = `L2 ${Math.round(l2Val * 100)}%`;
        }
        if (r2PctRef.current) {
          r2PctRef.current.textContent = `${Math.round(r2Val * 100)}% R2`;
        }

        // Left stick (main BakkesMod analog indicator)
        const sx = state.leftStick.x * STICK_MAX_R;
        const sy = state.leftStick.y * STICK_MAX_R;
        const l3Pressed = heat[BUTTON_INDEX.L3] > 0.2;
        const moving = Math.hypot(state.leftStick.x, state.leftStick.y) > 0.02;
        const rawMag = Math.hypot(state.rawAxes[0], state.rawAxes[1]);

        if (stickDotRef.current) {
          stickDotRef.current.setAttribute('cx', String(LS_CENTER.x + sx));
          stickDotRef.current.setAttribute('cy', String(LS_CENTER.y + sy));
          stickDotRef.current.setAttribute(
            'fill',
            l3Pressed ? p.activeButton : moving ? p.activeTrigger : p.buttons
          );
        }
        if (stickRingRef.current) {
          stickRingRef.current.setAttribute(
            'stroke',
            l3Pressed ? p.activeButton : moving ? p.activeTrigger : hexToRgba(p.buttons, 0.4)
          );
        }
        if (stickVecRef.current) {
          stickVecRef.current.setAttribute('x2', String(LS_CENTER.x + sx));
          stickVecRef.current.setAttribute('y2', String(LS_CENTER.y + sy));
          stickVecRef.current.setAttribute('stroke', p.activeTrigger);
          stickVecRef.current.setAttribute('opacity', moving ? '0.85' : '0');
        }

        if (stickTrailRef.current) {
          if (s.showStickTrail) {
            const px = LS_CENTER.x + sx;
            const py = LS_CENTER.y + sy;
            const hist = trailRef.current;
            const last = hist[hist.length - 1];
            if (!last || Math.hypot(last.x - px, last.y - py) > 1.2 || moving) {
              hist.push({ x: px, y: py });
              if (hist.length > TRAIL_LEN) hist.shift();
            } else if (hist.length > 1) {
              hist.shift();
            }
            stickTrailRef.current.setAttribute(
              'points',
              hist.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ')
            );
            stickTrailRef.current.setAttribute('stroke', s.useCustomGlowColor ? p.customGlowColor : p.activeTrigger);
            stickTrailRef.current.setAttribute('opacity', moving || hist.length > 2 ? '0.85' : '0');
          } else {
            trailRef.current.length = 0;
            stickTrailRef.current.setAttribute('opacity', '0');
          }
        }

        if (stickRawRef.current) {
          if (s.showDriftChecker) {
            stickRawRef.current.setAttribute('cx', String(LS_CENTER.x + clamp(state.rawAxes[0], -1, 1) * STICK_MAX_R));
            stickRawRef.current.setAttribute('cy', String(LS_CENTER.y + clamp(state.rawAxes[1], -1, 1) * STICK_MAX_R));
            stickRawRef.current.setAttribute('fill', rawMag > 0.025 && !moving ? '#ef4444' : '#22c55e');
            stickRawRef.current.setAttribute('opacity', '1');
          } else {
            stickRawRef.current.setAttribute('opacity', '0');
          }
        }

        if (stickCoordRef.current) {
          if (s.showDriftChecker) {
            stickCoordRef.current.textContent = `DRIFT ${(rawMag * 100).toFixed(1)}%`;
          } else {
            stickCoordRef.current.textContent = `${state.leftStick.x.toFixed(2)}  ${state.leftStick.y.toFixed(2)}`;
          }
        }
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
      return pt.matrixTransform(ctm.inverse());
    };

    const handleStickMove = (e: React.PointerEvent) => {
      const pt = clientToSvg(e);
      let dx = (pt.x - LS_CENTER.x) / STICK_MAX_R;
      let dy = (pt.y - LS_CENTER.y) / STICK_MAX_R;
      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }
      onSimStickChange('left', dx, dy);
    };

    const pressProps = (idx: number) => ({
      onPointerDown: (e: React.PointerEvent) => {
        e.preventDefault();
        onSimButtonChange(idx, 1);
      },
      onPointerUp: () => onSimButtonChange(idx, 0),
      onPointerLeave: () => onSimButtonChange(idx, 0),
      onPointerCancel: () => onSimButtonChange(idx, 0),
      className: 'cursor-pointer',
    });

    const isEdge = settings.skin === 'dualsense-edge';
    const showPaddles = settings.showBackPaddles || isEdge;
    const dzSize = Math.max(3, settings.deadzone * STICK_MAX_R);
    const finalOpacity = idleFaded ? (settings.opacity / 100) * 0.16 : settings.opacity / 100;

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 246"
        className="w-full h-auto max-w-[780px] select-none touch-none"
        style={{
          filter: settings.showShadow ? 'drop-shadow(0 20px 38px rgba(0, 0, 0, 0.55))' : 'none',
          opacity: finalOpacity,
          transform: settings.mirrorX ? 'scaleX(-1)' : undefined,
          transition: 'opacity 420ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        role="img"
        aria-label="BakkesMod compact controller overlay"
      >
        {/* Subtle translucent HUD plate */}
        <rect
          x="12"
          y="10"
          width="616"
          height="226"
          rx="20"
          fill={hexToRgba(palette.outline, 0.62)}
          stroke={hexToRgba(palette.buttons, 0.14)}
          strokeWidth="1.5"
        />

        {/* === L2 & R2 ANALOG BARS === */}
        <g {...pressProps(BUTTON_INDEX.L2)}>
          <rect
            x="38"
            y="30"
            width="150"
            height="16"
            rx="8"
            fill={hexToRgba(palette.sticks, 0.85)}
            stroke={hexToRgba(palette.buttons, 0.22)}
            strokeWidth="1.2"
          />
          <rect ref={l2FillRef} x="38" y="30" width="0" height="16" rx="8" fill={palette.activeTrigger} />
          <text
            ref={l2PctRef}
            x="113"
            y="42"
            textAnchor="middle"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10"
            fontWeight="600"
            fill={palette.buttons}
            pointerEvents="none"
          >
            L2 0%
          </text>
        </g>

        <g {...pressProps(BUTTON_INDEX.R2)}>
          <rect
            x="452"
            y="30"
            width="150"
            height="16"
            rx="8"
            fill={hexToRgba(palette.sticks, 0.85)}
            stroke={hexToRgba(palette.buttons, 0.22)}
            strokeWidth="1.2"
          />
          <rect ref={r2FillRef} x="602" y="30" width="0" height="16" rx="8" fill={palette.activeTrigger} />
          <text
            ref={r2PctRef}
            x="527"
            y="42"
            textAnchor="middle"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10"
            fontWeight="600"
            fill={palette.buttons}
            pointerEvents="none"
          >
            0% R2
          </text>
        </g>

        {/* === L1 & R1 BUMPERS === */}
        <g {...pressProps(BUTTON_INDEX.L1)}>
          <rect
            ref={setFill(BUTTON_INDEX.L1)}
            x="38"
            y="54"
            width="150"
            height="22"
            rx="7"
            fill={hexToRgba(palette.sticks, 0.82)}
            stroke={hexToRgba(palette.buttons, 0.2)}
            strokeWidth="1.2"
          />
          <text
            ref={setGlyph(BUTTON_INDEX.L1)}
            x="113"
            y="69"
            textAnchor="middle"
            fontFamily="Outfit, sans-serif"
            fontSize="11"
            fontWeight="600"
            fill={hexToRgba(palette.buttons, 0.85)}
            pointerEvents="none"
          >
            {settings.showKeyBindings && bindings.l1 ? `L1 · ${bindings.l1}` : 'L1'}
          </text>
        </g>

        <g {...pressProps(BUTTON_INDEX.R1)}>
          <rect
            ref={setFill(BUTTON_INDEX.R1)}
            x="452"
            y="54"
            width="150"
            height="22"
            rx="7"
            fill={hexToRgba(palette.sticks, 0.82)}
            stroke={hexToRgba(palette.buttons, 0.2)}
            strokeWidth="1.2"
          />
          <text
            ref={setGlyph(BUTTON_INDEX.R1)}
            x="527"
            y="69"
            textAnchor="middle"
            fontFamily="Outfit, sans-serif"
            fontSize="11"
            fontWeight="600"
            fill={hexToRgba(palette.buttons, 0.85)}
            pointerEvents="none"
          >
            {settings.showKeyBindings && bindings.r1 ? `R1 · ${bindings.r1}` : 'R1'}
          </text>
        </g>

        {/* === LEFT ANALOG STICK GATE (BakkesMod iconic circular radar) === */}
        <g
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            onSimButtonChange(BUTTON_INDEX.L3, 1);
            handleStickMove(e);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            handleStickMove(e);
          }}
          onPointerUp={(e) => {
            if (!draggingRef.current) return;
            e.currentTarget.releasePointerCapture(e.pointerId);
            draggingRef.current = false;
            onSimButtonChange(BUTTON_INDEX.L3, 0);
            onSimStickChange('left', 0, 0);
          }}
        >
          <circle
            ref={stickRingRef}
            cx={LS_CENTER.x}
            cy={LS_CENTER.y}
            r="60"
            fill={shiftColor(palette.outline, 6)}
            fillOpacity="0.88"
            stroke={hexToRgba(palette.buttons, 0.4)}
            strokeWidth="2.5"
          />
          {/* Crosshairs */}
          <line x1={LS_CENTER.x - 56} y1={LS_CENTER.y} x2={LS_CENTER.x + 56} y2={LS_CENTER.y} stroke={hexToRgba(palette.buttons, 0.14)} strokeWidth="1" pointerEvents="none" />
          <line x1={LS_CENTER.x} y1={LS_CENTER.y - 56} x2={LS_CENTER.x} y2={LS_CENTER.y + 56} stroke={hexToRgba(palette.buttons, 0.14)} strokeWidth="1" pointerEvents="none" />

          {/* Deadzone guide */}
          {settings.deadzoneShape === 'square' ? (
            <rect
              x={LS_CENTER.x - dzSize}
              y={LS_CENTER.y - dzSize}
              width={dzSize * 2}
              height={dzSize * 2}
              fill="none"
              stroke={settings.showDriftChecker ? '#22c55e' : hexToRgba(palette.buttons, 0.2)}
              strokeWidth="1.2"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          ) : (
            <circle
              cx={LS_CENTER.x}
              cy={LS_CENTER.y}
              r={dzSize}
              fill="none"
              stroke={settings.showDriftChecker ? '#22c55e' : hexToRgba(palette.buttons, 0.2)}
              strokeWidth="1.2"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          )}

          {/* Stick motion trail */}
          <polyline
            ref={stickTrailRef}
            fill="none"
            stroke={palette.activeTrigger}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0"
            pointerEvents="none"
          />

          <line
            ref={stickVecRef}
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
          <circle ref={stickDotRef} cx={LS_CENTER.x} cy={LS_CENTER.y} r="10.5" fill={palette.buttons} pointerEvents="none" />
          <circle ref={stickRawRef} cx={LS_CENTER.x} cy={LS_CENTER.y} r="4.5" fill="#22c55e" opacity="0" pointerEvents="none" />
        </g>

        {(settings.showStickCoords || settings.showDriftChecker) && (
          <text
            ref={stickCoordRef}
            x={LS_CENTER.x}
            y="224"
            textAnchor="middle"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          >
            0.00  0.00
          </text>
        )}

        {/* === CENTER: Optional Back Paddles & Mini D-Pad === */}
        {showPaddles && (
          <g>
            <g {...pressProps(BUTTON_INDEX.L4)}>
              <rect
                ref={setFill(BUTTON_INDEX.L4)}
                x="230"
                y="34"
                width="82"
                height="24"
                rx="7"
                fill={hexToRgba(palette.sticks, 0.85)}
                stroke={hexToRgba(palette.buttons, 0.2)}
                strokeWidth="1.2"
              />
              <text
                ref={setGlyph(BUTTON_INDEX.L4)}
                x="271"
                y="50"
                textAnchor="middle"
                fontFamily="Outfit, sans-serif"
                fontSize="11"
                fontWeight="600"
                fill={hexToRgba(palette.buttons, 0.85)}
                pointerEvents="none"
              >
                {settings.showKeyBindings && bindings.l4 ? `L4 ${bindings.l4}` : 'L4'}
              </text>
            </g>
            <g {...pressProps(BUTTON_INDEX.R4)}>
              <rect
                ref={setFill(BUTTON_INDEX.R4)}
                x="328"
                y="34"
                width="82"
                height="24"
                rx="7"
                fill={hexToRgba(palette.sticks, 0.85)}
                stroke={hexToRgba(palette.buttons, 0.2)}
                strokeWidth="1.2"
              />
              <text
                ref={setGlyph(BUTTON_INDEX.R4)}
                x="369"
                y="50"
                textAnchor="middle"
                fontFamily="Outfit, sans-serif"
                fontSize="11"
                fontWeight="600"
                fill={hexToRgba(palette.buttons, 0.85)}
                pointerEvents="none"
              >
                {settings.showKeyBindings && bindings.r4 ? `R4 ${bindings.r4}` : 'R4'}
              </text>
            </g>
          </g>
        )}

        {/* Mini D-pad cross */}
        <g transform="translate(320, 148)">
          <g {...pressProps(BUTTON_INDEX.DPAD_UP)}>
            <rect ref={setFill(BUTTON_INDEX.DPAD_UP)} x="-14" y="-44" width="28" height="28" rx="6" fill={hexToRgba(palette.sticks, 0.82)} stroke={hexToRgba(palette.buttons, 0.2)} strokeWidth="1.2" />
            <path ref={setGlyph(BUTTON_INDEX.DPAD_UP)} d="M -5 -26 L 0 -35 L 5 -26 Z" fill={hexToRgba(palette.buttons, 0.8)} pointerEvents="none" />
          </g>
          <g {...pressProps(BUTTON_INDEX.DPAD_DOWN)}>
            <rect ref={setFill(BUTTON_INDEX.DPAD_DOWN)} x="-14" y="16" width="28" height="28" rx="6" fill={hexToRgba(palette.sticks, 0.82)} stroke={hexToRgba(palette.buttons, 0.2)} strokeWidth="1.2" />
            <path ref={setGlyph(BUTTON_INDEX.DPAD_DOWN)} d="M -5 26 L 0 35 L 5 26 Z" fill={hexToRgba(palette.buttons, 0.8)} pointerEvents="none" />
          </g>
          <g {...pressProps(BUTTON_INDEX.DPAD_LEFT)}>
            <rect ref={setFill(BUTTON_INDEX.DPAD_LEFT)} x="-44" y="-14" width="28" height="28" rx="6" fill={hexToRgba(palette.sticks, 0.82)} stroke={hexToRgba(palette.buttons, 0.2)} strokeWidth="1.2" />
            <path ref={setGlyph(BUTTON_INDEX.DPAD_LEFT)} d="M -26 -5 L -35 0 L -26 5 Z" fill={hexToRgba(palette.buttons, 0.8)} pointerEvents="none" />
          </g>
          <g {...pressProps(BUTTON_INDEX.DPAD_RIGHT)}>
            <rect ref={setFill(BUTTON_INDEX.DPAD_RIGHT)} x="16" y="-14" width="28" height="28" rx="6" fill={hexToRgba(palette.sticks, 0.82)} stroke={hexToRgba(palette.buttons, 0.2)} strokeWidth="1.2" />
            <path ref={setGlyph(BUTTON_INDEX.DPAD_RIGHT)} d="M 26 -5 L 35 0 L 26 5 Z" fill={hexToRgba(palette.buttons, 0.8)} pointerEvents="none" />
          </g>
        </g>

        {/* === RIGHT: PlayStation Action Button Diamond === */}
        <g transform="translate(527, 148)">
          {/* Triangle */}
          <g transform="translate(0, -40)">
            <g ref={setGroup(BUTTON_INDEX.TRIANGLE)} style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }} {...pressProps(BUTTON_INDEX.TRIANGLE)}>
              <circle ref={setFill(BUTTON_INDEX.TRIANGLE)} cx="0" cy="0" r="21" fill={hexToRgba(palette.sticks, 0.85)} stroke={hexToRgba(palette.buttons, 0.25)} strokeWidth="2" />
              <polygon ref={setGlyph(BUTTON_INDEX.TRIANGLE)} points="0,-9 8.5,6.5 -8.5,6.5" fill="none" stroke={settings.usePerButtonColors ? palette.perButton.triangle : palette.buttons} strokeWidth="3" strokeLinejoin="round" pointerEvents="none" />
            </g>
          </g>
          {/* Circle */}
          <g transform="translate(42, 0)">
            <g ref={setGroup(BUTTON_INDEX.CIRCLE)} style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }} {...pressProps(BUTTON_INDEX.CIRCLE)}>
              <circle ref={setFill(BUTTON_INDEX.CIRCLE)} cx="0" cy="0" r="21" fill={hexToRgba(palette.sticks, 0.85)} stroke={hexToRgba(palette.buttons, 0.25)} strokeWidth="2" />
              <circle ref={setGlyph(BUTTON_INDEX.CIRCLE)} cx="0" cy="0" r="8.5" fill="none" stroke={settings.usePerButtonColors ? palette.perButton.circle : palette.buttons} strokeWidth="3" pointerEvents="none" />
            </g>
          </g>
          {/* Cross */}
          <g transform="translate(0, 40)">
            <g ref={setGroup(BUTTON_INDEX.CROSS)} style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }} {...pressProps(BUTTON_INDEX.CROSS)}>
              <circle ref={setFill(BUTTON_INDEX.CROSS)} cx="0" cy="0" r="21" fill={hexToRgba(palette.sticks, 0.85)} stroke={hexToRgba(palette.buttons, 0.25)} strokeWidth="2" />
              <path ref={setGlyph(BUTTON_INDEX.CROSS)} d="M -7.5 -7.5 L 7.5 7.5 M 7.5 -7.5 L -7.5 7.5" fill="none" stroke={settings.usePerButtonColors ? palette.perButton.cross : palette.buttons} strokeWidth="3.2" strokeLinecap="round" pointerEvents="none" />
            </g>
          </g>
          {/* Square */}
          <g transform="translate(-42, 0)">
            <g ref={setGroup(BUTTON_INDEX.SQUARE)} style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 55ms linear' }} {...pressProps(BUTTON_INDEX.SQUARE)}>
              <circle ref={setFill(BUTTON_INDEX.SQUARE)} cx="0" cy="0" r="21" fill={hexToRgba(palette.sticks, 0.85)} stroke={hexToRgba(palette.buttons, 0.25)} strokeWidth="2" />
              <rect ref={setGlyph(BUTTON_INDEX.SQUARE)} x="-7.8" y="-7.8" width="15.6" height="15.6" rx="1.4" fill="none" stroke={settings.usePerButtonColors ? palette.perButton.square : palette.buttons} strokeWidth="3" pointerEvents="none" />
            </g>
          </g>
        </g>

        {settings.showKeyBindings && (
          <text
            x="527"
            y="224"
            textAnchor="middle"
            fontFamily="DM Sans, sans-serif"
            fontSize="10.5"
            fontWeight="500"
            fill={hexToRgba(palette.buttons, 0.72)}
            pointerEvents="none"
          >
            {`× ${bindings.cross} · ○ ${bindings.circle} · △ ${bindings.triangle}`}
          </text>
        )}
      </svg>
    );
  }
);

import { useEffect, useRef, useState } from 'react';
import { DeadzoneShape, GamepadInputState } from '../types';

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
}

function cleanGamepadName(rawId: string): string {
  if (!rawId) return 'Controller';
  const lower = rawId.toLowerCase();
  if (lower.includes('054c-0df2') || lower.includes('edge')) {
    return 'DualSense Edge';
  }
  if (lower.includes('dualsense') || lower.includes('054c-0ce6') || lower.includes('0ce6')) {
    return 'PS5 DualSense';
  }
  if (lower.includes('dualshock') || lower.includes('054c-09cc') || lower.includes('054c-05c4')) {
    return 'PS4 DualShock 4';
  }
  if (lower.includes('xbox')) {
    return 'Xbox Controller';
  }
  return rawId.replace(/\s*\([^)]*\)\s*/g, ' ').trim().slice(0, 32) || 'Controller';
}

function applyDeadzone(
  x: number,
  y: number,
  deadzone: number,
  shape: DeadzoneShape
): { x: number; y: number } {
  if (shape === 'square') {
    const mapAxis = (v: number) => {
      const abs = Math.abs(v);
      if (abs <= deadzone) return 0;
      return Math.sign(v) * Math.min(1, (abs - deadzone) / (1 - deadzone));
    };
    return { x: mapAxis(x), y: mapAxis(y) };
  }

  const mag = Math.hypot(x, y);
  if (mag <= deadzone) {
    return { x: 0, y: 0 };
  }
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

/**
 * High-frequency Gamepad API polling hook.
 * Dispatches updates directly to an imperative callback at 60-144fps
 * so SVG transforms, trails, and fade effects run with zero React overhead.
 */
export function useGamepad(
  deadzone: number,
  deadzoneShape: DeadzoneShape,
  selectedIndex: number | null,
  onFrame: (state: GamepadInputState) => void,
  simulatedRef: React.MutableRefObject<{ buttons: number[]; axes: [number, number, number, number] }>,
  onButtonPress?: (buttonIndex: number) => void,
  onActivity?: () => void
) {
  const [gamepads, setGamepads] = useState<ConnectedGamepadInfo[]>([]);
  const [activeGamepad, setActiveGamepad] = useState<ConnectedGamepadInfo | null>(null);

  const onFrameRef = useRef(onFrame);
  const onPressRef = useRef(onButtonPress);
  const onActivityRef = useRef(onActivity);
  const deadzoneRef = useRef(deadzone);
  const deadzoneShapeRef = useRef(deadzoneShape);
  const selectedIndexRef = useRef(selectedIndex);
  const prevPressedRef = useRef<boolean[]>(new Array(20).fill(false));

  onFrameRef.current = onFrame;
  onPressRef.current = onButtonPress;
  onActivityRef.current = onActivity;
  deadzoneRef.current = deadzone;
  deadzoneShapeRef.current = deadzoneShape;
  selectedIndexRef.current = selectedIndex;

  useEffect(() => {
    const syncList = () => {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      const found: ConnectedGamepadInfo[] = [];
      for (let i = 0; i < list.length; i++) {
        const gp = list[i];
        if (gp && gp.connected) {
          found.push({ index: gp.index, id: cleanGamepadName(gp.id) });
        }
      }
      setGamepads((prev) => {
        if (
          prev.length === found.length &&
          prev.every((p, idx) => p.index === found[idx].index && p.id === found[idx].id)
        ) {
          return prev;
        }
        return found;
      });

      const targetIdx = selectedIndexRef.current;
      const chosen =
        (targetIdx !== null ? found.find((f) => f.index === targetIdx) : null) ?? found[0] ?? null;

      setActiveGamepad((prev) => {
        if (!prev && !chosen) return prev;
        if (prev && chosen && prev.index === chosen.index && prev.id === chosen.id) return prev;
        return chosen;
      });
    };

    syncList();

    window.addEventListener('gamepadconnected', syncList);
    window.addEventListener('gamepaddisconnected', syncList);

    let rafId = 0;
    let frameCounter = 0;

    const tick = () => {
      frameCounter++;
      if (frameCounter % 60 === 0) {
        syncList();
      }

      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      let chosenGp: Gamepad | null = null;
      const targetIdx = selectedIndexRef.current;

      if (targetIdx !== null && list[targetIdx]?.connected) {
        chosenGp = list[targetIdx];
      } else {
        for (let i = 0; i < list.length; i++) {
          if (list[i]?.connected) {
            chosenGp = list[i];
            break;
          }
        }
      }

      const sim = simulatedRef.current;
      const buttons = new Array(20).fill(0);
      const rawAxes: [number, number, number, number] = [0, 0, 0, 0];

      if (chosenGp) {
        for (let i = 0; i < 20; i++) {
          const btn = chosenGp.buttons[i];
          const realVal = btn ? (typeof btn.value === 'number' ? btn.value : btn.pressed ? 1 : 0) : 0;
          buttons[i] = Math.max(realVal, sim.buttons[i] || 0);
        }
        for (let a = 0; a < 4; a++) {
          const realAxis = chosenGp.axes[a] ?? 0;
          const simAxis = sim.axes[a] ?? 0;
          rawAxes[a] = Math.abs(simAxis) > Math.abs(realAxis) ? simAxis : realAxis;
        }
      } else {
        for (let i = 0; i < 20; i++) {
          buttons[i] = sim.buttons[i] || 0;
        }
        rawAxes[0] = sim.axes[0] || 0;
        rawAxes[1] = sim.axes[1] || 0;
        rawAxes[2] = sim.axes[2] || 0;
        rawAxes[3] = sim.axes[3] || 0;
      }

      let hadActivity = false;
      const prevPressed = prevPressedRef.current;
      for (let i = 0; i < 20; i++) {
        const isNowPressed = buttons[i] > 0.3;
        if (isNowPressed) hadActivity = true;
        if (isNowPressed && !prevPressed[i]) {
          onPressRef.current?.(i);
        }
        prevPressed[i] = isNowPressed;
      }

      const dz = deadzoneRef.current;
      const shape = deadzoneShapeRef.current;
      const leftStick = applyDeadzone(rawAxes[0], rawAxes[1], dz, shape);
      const rightStick = applyDeadzone(rawAxes[2], rawAxes[3], dz, shape);

      if (
        Math.hypot(leftStick.x, leftStick.y) > 0.05 ||
        Math.hypot(rightStick.x, rightStick.y) > 0.05
      ) {
        hadActivity = true;
      }

      if (hadActivity) {
        onActivityRef.current?.();
      }

      onFrameRef.current({
        connected: Boolean(chosenGp),
        index: chosenGp ? chosenGp.index : null,
        id: chosenGp ? cleanGamepadName(chosenGp.id) : '',
        buttons,
        rawAxes,
        axes: [leftStick.x, leftStick.y, rightStick.x, rightStick.y],
        leftStick,
        rightStick,
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', syncList);
      window.removeEventListener('gamepaddisconnected', syncList);
    };
  }, [simulatedRef]);

  return { gamepads, activeGamepad };
}

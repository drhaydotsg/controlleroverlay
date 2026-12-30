import React from 'react';
import { BUTTON_INDEX, ButtonBindings, InputLogEntry } from '../types';

interface InputLogBarProps {
  entries: InputLogEntry[];
  bindings: ButtonBindings;
  showBindings: boolean;
  isLightStage: boolean;
}

function renderButtonLabel(idx: number, bindings: ButtonBindings, showBindings: boolean) {
  const map: Record<number, { symbol: string; bind?: string }> = {
    [BUTTON_INDEX.CROSS]: { symbol: '×', bind: bindings.cross },
    [BUTTON_INDEX.CIRCLE]: { symbol: '○', bind: bindings.circle },
    [BUTTON_INDEX.SQUARE]: { symbol: '□', bind: bindings.square },
    [BUTTON_INDEX.TRIANGLE]: { symbol: '△', bind: bindings.triangle },
    [BUTTON_INDEX.L1]: { symbol: 'L1', bind: bindings.l1 },
    [BUTTON_INDEX.R1]: { symbol: 'R1', bind: bindings.r1 },
    [BUTTON_INDEX.L2]: { symbol: 'L2', bind: bindings.l2 },
    [BUTTON_INDEX.R2]: { symbol: 'R2', bind: bindings.r2 },
    [BUTTON_INDEX.L3]: { symbol: 'L3' },
    [BUTTON_INDEX.R3]: { symbol: 'R3' },
    [BUTTON_INDEX.L4]: { symbol: 'L4', bind: bindings.l4 },
    [BUTTON_INDEX.R4]: { symbol: 'R4', bind: bindings.r4 },
    [BUTTON_INDEX.DPAD_UP]: { symbol: '↑' },
    [BUTTON_INDEX.DPAD_DOWN]: { symbol: '↓' },
    [BUTTON_INDEX.DPAD_LEFT]: { symbol: '←' },
    [BUTTON_INDEX.DPAD_RIGHT]: { symbol: '→' },
    [BUTTON_INDEX.SHARE]: { symbol: 'Share' },
    [BUTTON_INDEX.OPTIONS]: { symbol: 'Opt' },
    [BUTTON_INDEX.HOME]: { symbol: 'PS' },
    [BUTTON_INDEX.TOUCHPAD]: { symbol: 'Pad' },
  };

  const info = map[idx] ?? { symbol: `B${idx}` };
  if (showBindings && info.bind) {
    return `${info.symbol} ${info.bind}`;
  }
  return info.symbol;
}

export const InputLogBar: React.FC<InputLogBarProps> = ({
  entries,
  bindings,
  showBindings,
  isLightStage,
}) => {
  if (entries.length === 0) {
    return (
      <div
        className={`text-xs font-mono tracking-tight ${
          isLightStage ? 'text-black/35' : 'text-white/30'
        }`}
      >
        Druk op een knop om input-geschiedenis te zien
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-center gap-2 overflow-hidden max-w-full px-4"
      aria-label="Laatste knoppen"
    >
      {entries.map((entry, idx) => {
        const isLatest = idx === 0;
        const opacity = Math.max(0.28, 1 - idx * 0.085);
        return (
          <div
            key={entry.id}
            style={{
              opacity,
              borderColor: isLatest ? entry.color : undefined,
            }}
            className={`px-2.5 py-1 rounded-md border text-xs font-mono font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-opacity ${
              isLightStage
                ? 'bg-white/75 border-black/10 text-[#111216]'
                : 'bg-[#111218]/80 border-white/10 text-[#f4f4f6]'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            <span>{renderButtonLabel(entry.buttonIndex, bindings, showBindings)}</span>
          </div>
        );
      })}
    </div>
  );
};

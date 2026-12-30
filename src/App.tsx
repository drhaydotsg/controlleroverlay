import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, SlidersHorizontal, Square, Video } from 'lucide-react';
import { DualSenseHandle, DualSenseSVG } from './components/DualSenseSVG';
import { BakkesModOverlay } from './components/BakkesModOverlay';
import { ColorCustomizer } from './components/ColorCustomizer';
import { InputLogBar } from './components/InputLogBar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OverlayVideoRecorder } from './utils/canvasRecorder';
import {
  DEFAULT_BINDINGS,
  STORAGE_KEY_PALETTE,
  STORAGE_KEY_SETTINGS,
  buildOverlayUrl,
  getBackgroundStyle,
  readInitialUrlState,
} from './constants';
import { useGamepad } from './hooks/useGamepad';
import {
  BUTTON_INDEX,
  ButtonBindings,
  ColorPreset,
  ControllerPalette,
  GamepadInputState,
  HudPosition,
  InputLogEntry,
  OverlaySettings,
} from './types';

const STORAGE_KEY_PRESETS = 'dualsense_custom_presets_v1';
const STORAGE_KEY_BINDINGS = 'dualsense_rl_bindings_v1';
const MAX_INPUT_LOG = 10;

function loadSavedPresets(): ColorPreset[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PRESETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedBindings(): ButtonBindings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_BINDINGS);
    if (!raw) return { ...DEFAULT_BINDINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_BINDINGS, ...parsed };
  } catch {
    return { ...DEFAULT_BINDINGS };
  }
}

function formatRecordTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getPositionClasses(pos: HudPosition): string {
  switch (pos) {
    case 'bottom-left':
      return 'items-end justify-start';
    case 'bottom-right':
      return 'items-end justify-end';
    case 'top-left':
      return 'items-start justify-start';
    case 'top-right':
      return 'items-start justify-end';
    case 'center':
    default:
      return 'items-center justify-center';
  }
}

export default function App() {
  const initialRef = useRef<ReturnType<typeof readInitialUrlState> | null>(null);
  if (!initialRef.current) {
    initialRef.current = readInitialUrlState();
  }

  const [palette, setPalette] = useState<ControllerPalette>(initialRef.current.palette);
  const [settings, setSettings] = useState<OverlaySettings>(initialRef.current.settings);
  const [bindings, setBindings] = useState<ButtonBindings>(() => loadSavedBindings());
  const [overlayMode, setOverlayMode] = useState<boolean>(initialRef.current.startOverlay);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(!initialRef.current.startOverlay);
  const [customPresets, setCustomPresets] = useState<ColorPreset[]>(() => loadSavedPresets());
  const [selectedGamepadIndex, setSelectedGamepadIndex] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [inputLog, setInputLog] = useState<InputLogEntry[]>([]);
  const [idleFaded, setIdleFaded] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordSeconds, setRecordSeconds] = useState<number>(0);
  const [recordError, setRecordError] = useState<string>('');

  const svgHandleRef = useRef<DualSenseHandle | null>(null);
  const recorderRef = useRef<OverlayVideoRecorder | null>(null);
  const simulatedRef = useRef<{ buttons: number[]; axes: [number, number, number, number] }>({
    buttons: new Array(20).fill(0),
    axes: [0, 0, 0, 0],
  });
  const logIdRef = useRef(0);
  const lastActivityRef = useRef<number>(Date.now());
  const paletteRef = useRef(palette);
  const settingsRef = useRef(settings);
  const bindingsRef = useRef(bindings);
  paletteRef.current = palette;
  settingsRef.current = settings;
  bindingsRef.current = bindings;

  // Clean up recorder on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
    };
  }, []);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const id = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const toggleRecording = useCallback(() => {
    setRecordError('');
    if (!recorderRef.current) {
      try {
        recorderRef.current = new OverlayVideoRecorder();
      } catch {
        setRecordError('Video opnemen wordt niet ondersteund in deze browser.');
        return;
      }
    }

    if (recorderRef.current.isRecording()) {
      recorderRef.current.stop();
      setIsRecording(false);
    } else {
      const ok = recorderRef.current.start(
        paletteRef.current,
        settingsRef.current,
        bindingsRef.current
      );
      if (!ok) {
        setRecordError('Kon opname niet starten (probeer Chrome of Edge).');
        return;
      }
      setIsRecording(true);
    }
  }, []);

  // Sync URL query params
  useEffect(() => {
    const nextUrl = buildOverlayUrl(palette, settings, overlayMode);
    if (window.location.href !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [palette, settings, overlayMode]);

  // Auto-save active colors & settings so changes persist across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PALETTE, JSON.stringify(palette));
    } catch {
      // ignore storage errors
    }
  }, [palette]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PRESETS, JSON.stringify(customPresets));
    } catch {
      // ignore storage errors
    }
  }, [customPresets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_BINDINGS, JSON.stringify(bindings));
    } catch {
      // ignore storage errors
    }
  }, [bindings]);

  // Idle auto-fade timer
  useEffect(() => {
    if (!settings.idleFadeEnabled) {
      setIdleFaded(false);
      return;
    }
    const timer = window.setInterval(() => {
      const elapsedSec = (Date.now() - lastActivityRef.current) / 1000;
      setIdleFaded(elapsedSec >= settings.idleFadeSeconds);
    }, 350);
    return () => window.clearInterval(timer);
  }, [settings.idleFadeEnabled, settings.idleFadeSeconds]);

  const handleActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIdleFaded((prev) => (prev ? false : prev));
  }, []);

  const handleButtonPress = useCallback((buttonIndex: number) => {
    const s = settingsRef.current;
    if (!s.showInputLog) return;
    const p = paletteRef.current;
    let color = p.activeButton;
    if (s.usePerButtonColors) {
      if (buttonIndex === BUTTON_INDEX.CROSS) color = p.perButton.cross;
      if (buttonIndex === BUTTON_INDEX.CIRCLE) color = p.perButton.circle;
      if (buttonIndex === BUTTON_INDEX.TRIANGLE) color = p.perButton.triangle;
      if (buttonIndex === BUTTON_INDEX.SQUARE) color = p.perButton.square;
    }
    if (buttonIndex === BUTTON_INDEX.L2 || buttonIndex === BUTTON_INDEX.R2) {
      color = p.activeTrigger;
    }
    const entry: InputLogEntry = {
      id: ++logIdRef.current,
      buttonIndex,
      color,
      timestamp: Date.now(),
    };
    setInputLog((prev) => [entry, ...prev].slice(0, MAX_INPUT_LOG));
  }, []);

  const handleFrame = useCallback((state: GamepadInputState) => {
    svgHandleRef.current?.updateInput(state);
    if (recorderRef.current?.isRecording()) {
      recorderRef.current.pushFrame(
        state,
        paletteRef.current,
        settingsRef.current,
        bindingsRef.current
      );
    }
  }, []);

  const { gamepads, activeGamepad } = useGamepad(
    settings.deadzone,
    settings.deadzoneShape,
    selectedGamepadIndex,
    handleFrame,
    simulatedRef,
    handleButtonPress,
    handleActivity
  );

  // Repaint immediately when visual settings change
  useEffect(() => {
    svgHandleRef.current?.updateInput({
      connected: Boolean(activeGamepad),
      index: activeGamepad?.index ?? null,
      id: activeGamepad?.id ?? '',
      buttons: simulatedRef.current.buttons,
      rawAxes: simulatedRef.current.axes,
      axes: simulatedRef.current.axes,
      leftStick: { x: simulatedRef.current.axes[0], y: simulatedRef.current.axes[1] },
      rightStick: { x: simulatedRef.current.axes[2], y: simulatedRef.current.axes[3] },
    });
  }, [palette, settings, activeGamepad]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard shortcuts (O = overlay, R = opname aan/uit, WASD / pijltjes / spatie / Z & C)
  useEffect(() => {
    const pressedKeys = new Set<string>();

    const updateStickFromKeys = () => {
      const lx = (pressedKeys.has('KeyD') ? 1 : 0) - (pressedKeys.has('KeyA') ? 1 : 0);
      const ly = (pressedKeys.has('KeyS') ? 1 : 0) - (pressedKeys.has('KeyW') ? 1 : 0);
      const mag = Math.hypot(lx, ly);
      simulatedRef.current.axes[0] = mag > 0 ? lx / mag : 0;
      simulatedRef.current.axes[1] = mag > 0 ? ly / mag : 0;
    };

    const keyToButton: Record<string, number> = {
      ArrowUp: BUTTON_INDEX.DPAD_UP,
      ArrowDown: BUTTON_INDEX.DPAD_DOWN,
      ArrowLeft: BUTTON_INDEX.DPAD_LEFT,
      ArrowRight: BUTTON_INDEX.DPAD_RIGHT,
      KeyQ: BUTTON_INDEX.L1,
      KeyE: BUTTON_INDEX.R1,
      ShiftLeft: BUTTON_INDEX.L2,
      Space: BUTTON_INDEX.R2,
      KeyK: BUTTON_INDEX.CROSS,
      KeyL: BUTTON_INDEX.CIRCLE,
      KeyJ: BUTTON_INDEX.SQUARE,
      KeyI: BUTTON_INDEX.TRIANGLE,
      KeyZ: BUTTON_INDEX.L4,
      KeyC: BUTTON_INDEX.R4,
    };

    const isInputFocused = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInputFocused(e.target)) return;

      if (e.code === 'Escape') {
        if (overlayMode) {
          setOverlayMode(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        }
        return;
      }

      if (e.code === 'KeyO' && !e.metaKey && !e.ctrlKey) {
        setOverlayMode((prev) => !prev);
        return;
      }

      if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) {
        toggleRecording();
        return;
      }

      pressedKeys.add(e.code);
      if (e.code in keyToButton) {
        simulatedRef.current.buttons[keyToButton[e.code]] = 1;
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        updateStickFromKeys();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
      if (e.code in keyToButton) {
        simulatedRef.current.buttons[keyToButton[e.code]] = 0;
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        updateStickFromKeys();
      }
    };

    const onBlur = () => {
      pressedKeys.clear();
      simulatedRef.current.buttons.fill(0);
      simulatedRef.current.axes = [0, 0, 0, 0];
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [overlayMode, drawerOpen, toggleRecording]);

  const handleSimButtonChange = useCallback((index: number, value: number) => {
    simulatedRef.current.buttons[index] = value;
  }, []);

  const handleSimStickChange = useCallback((side: 'left' | 'right', x: number, y: number) => {
    if (side === 'left') {
      simulatedRef.current.axes[0] = x;
      simulatedRef.current.axes[1] = y;
    } else {
      simulatedRef.current.axes[2] = x;
      simulatedRef.current.axes[3] = y;
    }
  }, []);

  const handleSettingsChange = useCallback((patch: Partial<OverlaySettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSavePreset = useCallback(
    (name: string) => {
      const next: ColorPreset = {
        id: `custom-${Date.now()}`,
        name,
        palette: { ...palette, perButton: { ...palette.perButton } },
        isCustom: true,
      };
      setCustomPresets((prev) => [next, ...prev]);
    },
    [palette]
  );

  const handleDeletePreset = useCallback((id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setOverlayMode(true);
    }
  };

  const isTrueTransparent = overlayMode && settings.backgroundMode === 'transparent';
  const bg = isTrueTransparent
    ? { className: '', backgroundColor: 'transparent' }
    : getBackgroundStyle(settings.backgroundMode, settings.customBgColor);

  const isLightStage =
    settings.backgroundMode === 'light' || settings.backgroundMode === 'chroma-green';

  const stageRightPadding = !overlayMode && drawerOpen ? 'lg:pr-[356px]' : '';
  const isBakkesMod = settings.overlayStyle === 'bakkesmod';
  const posClasses = isBakkesMod ? getPositionClasses(settings.hudPosition) : 'items-center justify-center';
  const recordTimeLabel = formatRecordTime(recordSeconds);

  const aspectFrameClass =
    !isBakkesMod && settings.streamAspect === '16:9'
      ? `aspect-video max-w-[1280px] max-h-full ${!overlayMode ? 'border border-dashed ' + (isLightStage ? 'border-black/20' : 'border-white/20') + ' rounded-xl' : ''}`
      : !isBakkesMod && settings.streamAspect === '1:1'
        ? `aspect-square max-h-full max-w-[820px] ${!overlayMode ? 'border border-dashed ' + (isLightStage ? 'border-black/20' : 'border-white/20') + ' rounded-xl' : ''}`
        : isBakkesMod
          ? 'w-full max-w-[780px]'
          : 'w-full h-full max-w-[1280px] max-h-[860px]';

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden flex flex-col transition-colors duration-150 ${bg.className}`}
      style={{ backgroundColor: bg.backgroundColor }}
    >
      {/* Top Bar */}
      {!overlayMode && (
        <header
          className={`relative z-30 h-16 px-6 flex items-center justify-between gap-6 border-b shrink-0 transition-colors ${stageRightPadding} ${
            isLightStage
              ? 'border-black/10 text-[#111216] bg-white/75 backdrop-blur-md'
              : 'border-white/8 text-[#f4f4f6] bg-[#0a0a0e]/80 backdrop-blur-md'
          }`}
        >
          <h1 className="font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
            DualSense Studio
          </h1>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            <span
              className={`whitespace-nowrap shrink-0 max-w-[160px] truncate ${
                activeGamepad
                  ? isLightStage
                    ? 'text-[#111216]'
                    : 'text-[#e0a93a]'
                  : isLightStage
                    ? 'text-black/55'
                    : 'text-[#8c91a2]'
              }`}
              title={activeGamepad ? activeGamepad.id : undefined}
            >
              {activeGamepad ? activeGamepad.id : 'Druk op een knop'}
            </span>
            <span aria-hidden="true" className={isLightStage ? 'text-black/20' : 'text-white/20'}>
              ·
            </span>
            <button
              type="button"
              onClick={() =>
                handleSettingsChange({
                  overlayStyle: isBakkesMod ? 'controller' : 'bakkesmod',
                })
              }
              className="hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isBakkesMod ? 'Grote Controller' : 'BakkesMod HUD'}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className="hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {drawerOpen ? 'Verberg paneel' : 'Aanpassen'}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isFullscreen ? 'Venster' : 'Volledig scherm'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" isLightStage={isLightStage} />

            <button
              type="button"
              onClick={toggleRecording}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                isRecording
                  ? 'bg-red-500 hover:bg-red-400 text-white'
                  : isLightStage
                    ? 'bg-black/8 hover:bg-black/14 text-[#111216]'
                    : 'bg-white/10 hover:bg-white/16 text-[#f4f4f6]'
              }`}
              title="Film de controller overlay als .webm video (sneltoets R)"
            >
              {isRecording ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  Stop {recordTimeLabel}
                </>
              ) : (
                <>
                  <Video className="w-3.5 h-3.5" />
                  Filmen
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className={`md:hidden p-2 rounded-lg transition-colors cursor-pointer ${
                isLightStage ? 'hover:bg-black/8' : 'hover:bg-white/10'
              }`}
              aria-label="Kleuren aanpassen"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setOverlayMode(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#e0a93a] hover:bg-[#eab84f] text-[#0a0a0e] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Alleen overlay
            </button>
          </div>
        </header>
      )}

      {/* Main Controller / BakkesMod HUD Stage */}
      <main
        className={`relative flex-1 min-h-0 flex flex-col p-5 sm:p-8 ${posClasses} ${stageRightPadding}`}
      >
        {recordError && !overlayMode && (
          <div className="mb-3 px-3.5 py-2 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300">
            {recordError}
          </div>
        )}

        <div
          className={`flex items-center justify-center transition-all ${aspectFrameClass}`}
          style={{
            width: !isBakkesMod && settings.streamAspect === '1:1' ? 'auto' : '100%',
          }}
        >
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              transform: `scale(${settings.scale / 100})`,
              transformOrigin:
                isBakkesMod && settings.hudPosition === 'bottom-left'
                  ? 'bottom left'
                  : isBakkesMod && settings.hudPosition === 'bottom-right'
                    ? 'bottom right'
                    : isBakkesMod && settings.hudPosition === 'top-left'
                      ? 'top left'
                      : isBakkesMod && settings.hudPosition === 'top-right'
                        ? 'top right'
                        : 'center center',
              transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {isBakkesMod ? (
              <BakkesModOverlay
                ref={svgHandleRef}
                palette={palette}
                settings={settings}
                bindings={bindings}
                idleFaded={idleFaded}
                onSimButtonChange={handleSimButtonChange}
                onSimStickChange={handleSimStickChange}
              />
            ) : (
              <DualSenseSVG
                ref={svgHandleRef}
                palette={palette}
                settings={settings}
                bindings={bindings}
                idleFaded={idleFaded}
                onSimButtonChange={handleSimButtonChange}
                onSimStickChange={handleSimStickChange}
              />
            )}
          </div>
        </div>

        {/* Input History Log Strip */}
        {settings.showInputLog && (
          <div className="mt-3 shrink-0 min-h-[30px] flex items-center justify-center">
            <InputLogBar
              entries={inputLog}
              bindings={bindings}
              showBindings={settings.showKeyBindings}
              isLightStage={isLightStage}
            />
          </div>
        )}

        {!overlayMode && (
          <div
            className={`absolute bottom-3 left-6 right-6 flex items-center justify-center pointer-events-none text-xs ${stageRightPadding} ${
              isLightStage ? 'text-black/45' : 'text-white/35'
            }`}
          >
            <span className="hidden sm:inline">
              WASD / pijltjes / spatie / Z &amp; C · R om te filmen · O voor overlay
            </span>
          </div>
        )}
      </main>

      {/* Hover controls in pure OBS Overlay mode (recording stays subtly reachable!) */}
      {overlayMode && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 transition-opacity duration-150 ${
            isRecording ? 'opacity-100' : 'opacity-0 hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={toggleRecording}
            className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md cursor-pointer ${
              isRecording
                ? 'bg-red-500 text-white'
                : 'bg-[#111218]/90 text-[#f4f4f6] border border-white/15'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                {recordTimeLabel}
              </>
            ) : (
              <>
                <Video className="w-3.5 h-3.5" />
                Filmen
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setOverlayMode(false);
              setDrawerOpen(true);
            }}
            className="px-3.5 py-2 rounded-lg bg-[#111218]/90 text-[#f4f4f6] border border-white/15 text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Instellingen
          </button>
        </div>
      )}

      {/* Customizer Drawer */}
      <ColorCustomizer
        open={!overlayMode && drawerOpen}
        onClose={() => setDrawerOpen(false)}
        palette={palette}
        onPaletteChange={setPalette}
        settings={settings}
        onSettingsChange={handleSettingsChange}
        bindings={bindings}
        onBindingsChange={setBindings}
        customPresets={customPresets}
        onSavePreset={handleSavePreset}
        onDeletePreset={handleDeletePreset}
        gamepads={gamepads}
        selectedGamepadIndex={selectedGamepadIndex}
        onSelectGamepad={setSelectedGamepadIndex}
        onEnterOverlay={() => {
          setDrawerOpen(false);
          setOverlayMode(true);
        }}
        isRecording={isRecording}
        recordTimeLabel={recordTimeLabel}
        onToggleRecord={toggleRecording}
      />
    </div>
  );
}

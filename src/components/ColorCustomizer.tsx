import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Maximize2,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import {
  BACKGROUND_OPTIONS,
  CLASSIC_PS_COLORS,
  CURATED_PRESETS,
  DEFAULT_BINDINGS,
  DEFAULT_PALETTE,
  HUD_POSITION_OPTIONS,
  SKIN_OPTIONS,
  buildOverlayUrl,
  normalizeHex,
  parsePadString,
  serializePadString,
} from '../constants';
import {
  ButtonBindings,
  ColorPreset,
  ControllerPalette,
  OverlaySettings,
  OverlayStyle,
  PerButtonColors,
  PressEffect,
  StreamAspect,
} from '../types';
import { ConnectedGamepadInfo } from '../hooks/useGamepad';

interface ColorCustomizerProps {
  open: boolean;
  onClose: () => void;
  palette: ControllerPalette;
  onPaletteChange: (next: ControllerPalette) => void;
  settings: OverlaySettings;
  onSettingsChange: (patch: Partial<OverlaySettings>) => void;
  bindings: ButtonBindings;
  onBindingsChange: (next: ButtonBindings) => void;
  customPresets: ColorPreset[];
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  gamepads: ConnectedGamepadInfo[];
  selectedGamepadIndex: number | null;
  onSelectGamepad: (idx: number | null) => void;
  onEnterOverlay: () => void;
  isRecording: boolean;
  recordTimeLabel: string;
  onToggleRecord: () => void;
}

const COLOR_FIELDS: { key: keyof Omit<ControllerPalette, 'perButton' | 'shellGradientEnd' | 'customGlowColor'>; label: string; hint: string }[] = [
  { key: 'shell', label: 'Behuizing', hint: 'Hoofdkleur controller' },
  { key: 'shellAccent', label: 'Grepen', hint: 'Onderzijde handvatten' },
  { key: 'trim', label: 'Middenpaneel', hint: 'Zwarte binnenzijde' },
  { key: 'touchpad', label: 'Touchpad', hint: 'Middelste vlak' },
  { key: 'sticks', label: 'Sticks & bumpers', hint: 'Sticks, L1/R1, knoppen' },
  { key: 'buttons', label: 'Symbolen', hint: 'Kruisje, rondje, pijltjes' },
  { key: 'activeButton', label: 'Actieve knop', hint: 'Kleur bij indrukken' },
  { key: 'activeTrigger', label: 'Triggers & lightbar', hint: 'L2/R2 en lichtbalk' },
  { key: 'outline', label: 'Lijnen & diepte', hint: 'Randkleur en schaduw' },
];

const BINDING_FIELDS: { key: keyof ButtonBindings; label: string }[] = [
  { key: 'cross', label: '× Kruisje' },
  { key: 'circle', label: '○ Rondje' },
  { key: 'triangle', label: '△ Driehoekje' },
  { key: 'square', label: '□ Vierkantje' },
  { key: 'l1', label: 'L1' },
  { key: 'r1', label: 'R1' },
  { key: 'l2', label: 'L2' },
  { key: 'r2', label: 'R2' },
  { key: 'l4', label: 'L4 Paddle' },
  { key: 'r4', label: 'R4 Paddle' },
];

const PER_BUTTON_FIELDS: { key: keyof PerButtonColors; label: string }[] = [
  { key: 'cross', label: '× Kruisje' },
  { key: 'circle', label: '○ Rondje' },
  { key: 'triangle', label: '△ Driehoekje' },
  { key: 'square', label: '□ Vierkantje' },
];

type TabId = 'colors' | 'presets' | 'rocket' | 'obs';

function ToggleRow({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between text-sm text-[#e4e6ee] hover:text-white cursor-pointer py-0.5"
    >
      <span>{label}</span>
      <span
        className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${
          enabled ? 'bg-[#e0a93a]' : 'bg-white/14'
        }`}
      >
        <span
          className={`block w-3.5 h-3.5 rounded-full bg-[#0a0a0e] absolute top-[3px] transition-transform ${
            enabled ? 'translate-x-[19px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

export const ColorCustomizer: React.FC<ColorCustomizerProps> = ({
  open,
  onClose,
  palette,
  onPaletteChange,
  settings,
  onSettingsChange,
  bindings,
  onBindingsChange,
  customPresets,
  onSavePreset,
  onDeletePreset,
  gamepads,
  selectedGamepadIndex,
  onSelectGamepad,
  onEnterOverlay,
  isRecording,
  recordTimeLabel,
  onToggleRecord,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('colors');
  const [presetName, setPresetName] = useState('');
  const [importInput, setImportInput] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [copiedType, setCopiedType] = useState<'none' | 'link' | 'obs'>('none');

  if (!open) return null;

  const updateColor = (key: keyof ControllerPalette, value: string) => {
    onPaletteChange({ ...palette, [key]: value });
  };

  const updatePerButton = (key: keyof PerButtonColors, value: string) => {
    onPaletteChange({
      ...palette,
      perButton: { ...palette.perButton, [key]: value },
    });
  };

  const handleCopy = async (kind: 'link' | 'obs') => {
    const url = buildOverlayUrl(palette, settings, kind === 'obs');
    try {
      await navigator.clipboard.writeText(url);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType('none'), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parsePadString(importInput, palette);
    if (!parsed) {
      setImportStatus('error');
      window.setTimeout(() => setImportStatus('idle'), 2200);
      return;
    }
    onPaletteChange(parsed);
    setImportStatus('ok');
    setImportInput('');
    window.setTimeout(() => setImportStatus('idle'), 1800);
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = presetName.trim();
    if (!clean) return;
    onSavePreset(clean);
    setPresetName('');
  };

  const activePadCode = serializePadString(palette);

  return (
    <aside
      className="fixed top-0 right-0 bottom-0 z-40 w-[356px] max-w-[92vw] bg-[#111218]/96 backdrop-blur-md border-l border-white/10 flex flex-col text-[#f4f4f6]"
      aria-label="Controller aanpassen"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/8 shrink-0">
        <h2 className="font-display text-base font-semibold tracking-tight">Aanpassen</h2>
        <button
          type="button"
          onClick={onClose}
          className="p-2 -mr-2 rounded-lg text-[#9ca0b0] hover:text-[#f4f4f6] hover:bg-white/6 transition-colors cursor-pointer"
          aria-label="Paneel sluiten"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 4 Tabs */}
      <div className="px-5 pt-4 pb-3 border-b border-white/8 shrink-0">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-white/5">
          {(
            [
              { id: 'colors', label: 'Kleuren' },
              { id: 'presets', label: 'Thema’s' },
              { id: 'rocket', label: 'Rocket' },
              { id: 'obs', label: 'OBS' },
            ] as { id: TabId; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-1.5 px-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white/12 text-[#f4f4f6]'
                  : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-5 space-y-6">
        {activeTab === 'colors' && (
          <>
            {/* Base colors */}
            <div className="space-y-3">
              {COLOR_FIELDS.map((field) => {
                const hex = palette[field.key];
                return (
                  <div key={field.key} className="flex items-center justify-between gap-3 py-0.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#f4f4f6] truncate">{field.label}</div>
                      <div className="text-[11px] text-[#8a8f9f] truncate">{field.hint}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        key={`${field.key}-${hex}`}
                        type="text"
                        defaultValue={hex.toUpperCase()}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (/^#?[0-9a-fA-F]{6}$/.test(raw.trim())) {
                            updateColor(field.key, normalizeHex(raw, hex));
                          }
                        }}
                        onBlur={(e) => {
                          const next = normalizeHex(e.currentTarget.value, hex);
                          e.currentTarget.value = next.toUpperCase();
                          updateColor(field.key, next);
                        }}
                        maxLength={7}
                        aria-label={`${field.label} hex kleur`}
                        className="w-[74px] px-2 py-1 text-[11px] font-mono text-right bg-white/5 border border-white/10 rounded-md text-[#e5e7ef] focus:outline-none focus:border-[#e0a93a]"
                      />
                      <label className="relative w-8 h-8 rounded-md overflow-hidden border border-white/20 cursor-pointer shrink-0 block">
                        <input
                          type="color"
                          value={hex}
                          onChange={(e) => updateColor(field.key, e.target.value)}
                          className="absolute -inset-2 w-12 h-12 cursor-pointer border-0 p-0 bg-transparent"
                          aria-label={`Kies kleur voor ${field.label}`}
                        />
                        <span className="block w-full h-full pointer-events-none" style={{ backgroundColor: hex }} />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Shell gradient */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <ToggleRow
                label="Kleurverloop op behuizing"
                enabled={settings.shellGradientEnabled}
                onToggle={() => onSettingsChange({ shellGradientEnabled: !settings.shellGradientEnabled })}
              />
              {settings.shellGradientEnabled && (
                <div className="flex items-center justify-between pl-1">
                  <span className="text-xs text-[#9ca0b0]">Eindkleur verloop</span>
                  <label className="relative w-8 h-8 rounded-md overflow-hidden border border-white/20 cursor-pointer block">
                    <input
                      type="color"
                      value={palette.shellGradientEnd}
                      onChange={(e) => updateColor('shellGradientEnd', e.target.value)}
                      className="absolute -inset-2 w-12 h-12 cursor-pointer border-0 p-0 bg-transparent"
                    />
                    <span
                      className="block w-full h-full pointer-events-none"
                      style={{ backgroundColor: palette.shellGradientEnd }}
                    />
                  </label>
                </div>
              )}

              <ToggleRow
                label="Eigen gloedkleur"
                enabled={settings.useCustomGlowColor}
                onToggle={() => onSettingsChange({ useCustomGlowColor: !settings.useCustomGlowColor })}
              />
              {settings.useCustomGlowColor && (
                <div className="flex items-center justify-between pl-1">
                  <span className="text-xs text-[#9ca0b0]">Gloedkleur</span>
                  <label className="relative w-8 h-8 rounded-md overflow-hidden border border-white/20 cursor-pointer block">
                    <input
                      type="color"
                      value={palette.customGlowColor}
                      onChange={(e) => updateColor('customGlowColor', e.target.value)}
                      className="absolute -inset-2 w-12 h-12 cursor-pointer border-0 p-0 bg-transparent"
                    />
                    <span
                      className="block w-full h-full pointer-events-none"
                      style={{ backgroundColor: palette.customGlowColor }}
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Individual per-button colors */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <ToggleRow
                label="Aparte kleur per knop"
                enabled={settings.usePerButtonColors}
                onToggle={() => onSettingsChange({ usePerButtonColors: !settings.usePerButtonColors })}
              />
              {settings.usePerButtonColors && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onPaletteChange({ ...palette, perButton: { ...CLASSIC_PS_COLORS } })}
                      className="text-[11px] text-[#e0a93a] hover:underline cursor-pointer"
                    >
                      Klassieke PS-kleuren
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PER_BUTTON_FIELDS.map((bf) => (
                      <div
                        key={bf.key}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/8"
                      >
                        <span className="text-xs text-[#e4e6ee] truncate">{bf.label}</span>
                        <label className="relative w-6 h-6 rounded overflow-hidden border border-white/20 cursor-pointer shrink-0 block">
                          <input
                            type="color"
                            value={palette.perButton[bf.key]}
                            onChange={(e) => updatePerButton(bf.key, e.target.value)}
                            className="absolute -inset-2 w-10 h-10 cursor-pointer border-0 p-0 bg-transparent"
                          />
                          <span
                            className="block w-full h-full pointer-events-none"
                            style={{ backgroundColor: palette.perButton[bf.key] }}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Coda import */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#b8bccb]">Coda pad-code importeren</span>
                <button
                  type="button"
                  onClick={() => onPaletteChange(DEFAULT_PALETTE)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#9ca0b0] hover:text-[#f4f4f6] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Standaard
                </button>
              </div>
              <form onSubmit={handleImport} className="flex gap-2">
                <input
                  type="text"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="Plak URL of pad=..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white/5 border border-white/10 rounded-lg text-[#f4f4f6] placeholder:text-[#6f7484] focus:outline-none focus:border-[#e0a93a]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-medium text-[#f4f4f6] transition-colors shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Laden
                </button>
              </form>
              {importStatus === 'ok' && <p className="text-xs text-[#e0a93a]">Kleuren geladen.</p>}
              {importStatus === 'error' && (
                <p className="text-xs text-red-400">Geen geldige pad-code of link gevonden.</p>
              )}
              <p className="text-[11px] font-mono text-[#6f7484] break-all leading-relaxed">
                pad={activePadCode}
              </p>
            </div>
          </>
        )}

        {activeTab === 'presets' && (
          <>
            {/* Overlay Style Switcher */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-[#b8bccb]">Overlay stijl</div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/5">
                {(
                  [
                    { id: 'controller', label: 'Grote Controller' },
                    { id: 'bakkesmod', label: 'BakkesMod HUD' },
                  ] as { id: OverlayStyle; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSettingsChange({ overlayStyle: st.id })}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      settings.overlayStyle === st.id
                        ? 'bg-white/14 text-[#f4f4f6]'
                        : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              {settings.overlayStyle === 'bakkesmod' && (
                <div className="pt-1 space-y-2">
                  <div className="text-[11px] text-[#8a8f9f]">Positie in beeld (overlay)</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HUD_POSITION_OPTIONS.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => onSettingsChange({ hudPosition: pos.id })}
                        className={`py-1.5 px-2 rounded-md border text-[11px] transition-colors cursor-pointer truncate ${
                          settings.hudPosition === pos.id
                            ? 'border-[#e0a93a] bg-white/8 text-[#f4f4f6]'
                            : 'border-white/8 bg-white/[0.02] text-[#9ca0b0] hover:text-[#f4f4f6]'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Skin selector */}
            <div className="pt-4 border-t border-white/8 space-y-2.5">
              <div className="text-xs font-medium text-[#b8bccb]">Controller model</div>
              <div className="grid grid-cols-3 gap-2">
                {SKIN_OPTIONS.map((skin) => {
                  const active = settings.skin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() =>
                        onSettingsChange({
                          skin: skin.id,
                          showBackPaddles: skin.id === 'dualsense-edge' ? true : settings.showBackPaddles,
                        })
                      }
                      className={`px-2 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#e0a93a] bg-white/8 text-[#f4f4f6]'
                          : 'border-white/8 bg-white/[0.02] text-[#9ca0b0] hover:text-[#f4f4f6]'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{skin.label}</div>
                      <div className="text-[10px] text-[#7c8192] truncate mt-0.5">{skin.subtitle}</div>
                    </button>
                  );
                })}
              </div>
              <div className="pt-1">
                <ToggleRow
                  label="Back paddles tonen (L4 / R4)"
                  enabled={settings.showBackPaddles || settings.skin === 'dualsense-edge'}
                  onToggle={() => onSettingsChange({ showBackPaddles: !settings.showBackPaddles })}
                />
              </div>
            </div>

            {/* Curated presets */}
            <div className="pt-4 border-t border-white/8 space-y-2.5">
              <div className="text-xs font-medium text-[#b8bccb]">Standaard thema’s</div>
              <div className="grid grid-cols-1 gap-2">
                {CURATED_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onPaletteChange(preset.palette)}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/8 transition-colors text-left cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#f4f4f6] truncate">{preset.name}</span>
                    <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: preset.palette.shell }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: preset.palette.trim }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: preset.palette.activeButton }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: preset.palette.activeTrigger }} />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Save custom preset */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <div className="text-xs font-medium text-[#b8bccb]">Eigen thema opslaan</div>
              <form onSubmit={handleSavePreset} className="flex gap-2">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Naam, bijv. Mijn Rocket Pad"
                  className="flex-1 min-w-0 px-3 py-2 text-xs bg-white/5 border border-white/10 rounded-lg text-[#f4f4f6] placeholder:text-[#6f7484] focus:outline-none focus:border-[#e0a93a]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[#e0a93a] hover:bg-[#eab84f] text-[#0a0a0e] text-xs font-semibold transition-colors shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Opslaan
                </button>
              </form>

              {customPresets.length > 0 ? (
                <div className="space-y-2 pt-1">
                  {customPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/8"
                    >
                      <button
                        type="button"
                        onClick={() => onPaletteChange(preset.palette)}
                        className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="text-sm text-[#f4f4f6] truncate">{preset.name}</span>
                        <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                          <span className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: preset.palette.shell }} />
                          <span className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: preset.palette.activeButton }} />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePreset(preset.id)}
                        className="p-1 text-[#8a8f9f] hover:text-red-400 transition-colors cursor-pointer"
                        aria-label={`Verwijder ${preset.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#7c8192]">Nog geen eigen thema’s opgeslagen in deze browser.</p>
              )}
            </div>
          </>
        )}

        {activeTab === 'rocket' && (
          <>
            {/* Deadzone shape & slider */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#b8bccb]">Deadzone vorm</div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/5">
                {(['circle', 'square'] as const).map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => onSettingsChange({ deadzoneShape: shape })}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      settings.deadzoneShape === shape
                        ? 'bg-white/14 text-[#f4f4f6]'
                        : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
                    }`}
                  >
                    {shape === 'circle' ? 'Cirkel' : 'Vierkant'}
                  </button>
                ))}
              </div>
              <label className="block space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8bccb]">Stick deadzone</span>
                  <span className="font-mono text-[#f4f4f6]">{settings.deadzone.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.01}
                  value={settings.deadzone}
                  onChange={(e) => onSettingsChange({ deadzone: Number(e.target.value) })}
                  className="studio-slider"
                />
              </label>
            </div>

            {/* Rocket League Visual Aids */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <ToggleRow
                label="Stick-trail achter beweging"
                enabled={settings.showStickTrail}
                onToggle={() => onSettingsChange({ showStickTrail: !settings.showStickTrail })}
              />
              <ToggleRow
                label="Drift-checker modus"
                enabled={settings.showDriftChecker}
                onToggle={() => onSettingsChange({ showDriftChecker: !settings.showDriftChecker })}
              />
              {settings.showDriftChecker && (
                <p className="text-[11px] text-[#8a8f9f] leading-relaxed">
                  Groene stip = ruwe stick binnen deadzone. Rode stip = lichte drift gedetecteerd.
                </p>
              )}
              <ToggleRow
                label="Input-geschiedenis tonen"
                enabled={settings.showInputLog}
                onToggle={() => onSettingsChange({ showInputLog: !settings.showInputLog })}
              />
              <ToggleRow
                label="Stick-waarden (X/Y)"
                enabled={settings.showStickCoords}
                onToggle={() => onSettingsChange({ showStickCoords: !settings.showStickCoords })}
              />
            </div>

            {/* Rocket League Key Bindings */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#b8bccb]">Rocket League labels</span>
                <button
                  type="button"
                  onClick={() => onBindingsChange({ ...DEFAULT_BINDINGS })}
                  className="inline-flex items-center gap-1 text-[11px] text-[#9ca0b0] hover:text-[#f4f4f6] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Herstel
                </button>
              </div>
              <ToggleRow
                label="Labels bij knoppen tonen"
                enabled={settings.showKeyBindings}
                onToggle={() => onSettingsChange({ showKeyBindings: !settings.showKeyBindings })}
              />
              <div className="grid grid-cols-1 gap-2 pt-1">
                {BINDING_FIELDS.map((field) => (
                  <div key={field.key} className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#9ca0b0] w-24 shrink-0">{field.label}</span>
                    <input
                      type="text"
                      value={bindings[field.key]}
                      onChange={(e) =>
                        onBindingsChange({ ...bindings, [field.key]: e.target.value })
                      }
                      maxLength={14}
                      placeholder="Geen"
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white/5 border border-white/10 rounded-md text-[#f4f4f6] focus:outline-none focus:border-[#e0a93a]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'obs' && (
          <>
            {/* Background Picker */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-[#b8bccb]">Achtergrond</div>
              <div className="grid grid-cols-4 gap-2">
                {BACKGROUND_OPTIONS.map((bg) => {
                  const active = settings.backgroundMode === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => onSettingsChange({ backgroundMode: bg.id })}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                        active
                          ? 'border-[#e0a93a] bg-white/8 text-[#f4f4f6]'
                          : 'border-white/8 bg-white/[0.02] text-[#9ca0b0] hover:text-[#f4f4f6]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-md border border-white/20 ${
                          bg.isChecker ? 'checker-bg' : ''
                        }`}
                        style={
                          bg.isChecker
                            ? undefined
                            : {
                                backgroundColor:
                                  bg.id === 'custom' ? settings.customBgColor : bg.swatch,
                              }
                        }
                      />
                      <span className="truncate w-full text-center">{bg.label}</span>
                    </button>
                  );
                })}
              </div>
              {settings.backgroundMode === 'transparent' && (
                <p className="text-[11px] text-[#8a8f9f] leading-relaxed">
                  Let op: Windows Mediaspeler toont doorzichtige .webm als zwart. Sleep de video direct in OBS/CapCut/Premiere of kies <span className="text-[#e4e6ee]">Groen</span>.
                </p>
              )}
              {settings.backgroundMode === 'custom' && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-[#9ca0b0]">Eigen achtergrondkleur</span>
                  <input
                    type="color"
                    value={settings.customBgColor}
                    onChange={(e) => onSettingsChange({ customBgColor: e.target.value })}
                    className="w-8 h-8 rounded border border-white/20 bg-transparent cursor-pointer"
                    aria-label="Kies eigen achtergrondkleur"
                  />
                </div>
              )}
            </div>

            {/* Sliders */}
            <div className="pt-4 border-t border-white/8 space-y-4">
              <label className="block space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8bccb]">Grootte</span>
                  <span className="font-mono text-[#f4f4f6]">{settings.scale}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={1}
                  value={settings.scale}
                  onChange={(e) => onSettingsChange({ scale: Number(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8bccb]">Zichtbaarheid</span>
                  <span className="font-mono text-[#f4f4f6]">{settings.opacity}%</span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={100}
                  step={1}
                  value={settings.opacity}
                  onChange={(e) => onSettingsChange({ opacity: Number(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8bccb]">Gloedsterkte</span>
                  <span className="font-mono text-[#f4f4f6]">{settings.glowIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={150}
                  step={5}
                  value={settings.glowIntensity}
                  onChange={(e) => onSettingsChange({ glowIntensity: Number(e.target.value) })}
                  className="studio-slider"
                />
              </label>
            </div>

            {/* Press animation & Stream Aspect */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#b8bccb]">Knop-animatie</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/5">
                  {(
                    [
                      { id: 'solid', label: 'Direct' },
                      { id: 'pulse', label: 'Pulse' },
                      { id: 'fade', label: 'Fade-out' },
                    ] as { id: PressEffect; label: string }[]
                  ).map((fx) => (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => onSettingsChange({ pressEffect: fx.id })}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        settings.pressEffect === fx.id
                          ? 'bg-white/14 text-[#f4f4f6]'
                          : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
                      }`}
                    >
                      {fx.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#b8bccb]">Stream kader</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/5">
                  {(
                    [
                      { id: 'free', label: 'Vrij' },
                      { id: '16:9', label: '16:9' },
                      { id: '1:1', label: '1:1' },
                    ] as { id: StreamAspect; label: string }[]
                  ).map((asp) => (
                    <button
                      key={asp.id}
                      type="button"
                      onClick={() => onSettingsChange({ streamAspect: asp.id })}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        settings.streamAspect === asp.id
                          ? 'bg-white/14 text-[#f4f4f6]'
                          : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
                      }`}
                    >
                      {asp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Toggles */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <ToggleRow
                label="Spiegelbeeld"
                enabled={settings.mirrorX}
                onToggle={() => onSettingsChange({ mirrorX: !settings.mirrorX })}
              />
              <ToggleRow
                label="L2 / R2 druk-balken"
                enabled={settings.showTriggerBars}
                onToggle={() => onSettingsChange({ showTriggerBars: !settings.showTriggerBars })}
              />
              <ToggleRow
                label="Touchpad lightbar"
                enabled={settings.showLightbar}
                onToggle={() => onSettingsChange({ showLightbar: !settings.showLightbar })}
              />
              <ToggleRow
                label="Slagschaduw"
                enabled={settings.showShadow}
                onToggle={() => onSettingsChange({ showShadow: !settings.showShadow })}
              />
              <ToggleRow
                label="Logo op controller"
                enabled={settings.logo}
                onToggle={() => onSettingsChange({ logo: !settings.logo })}
              />
              <ToggleRow
                label="Auto-fade bij stilstand"
                enabled={settings.idleFadeEnabled}
                onToggle={() => onSettingsChange({ idleFadeEnabled: !settings.idleFadeEnabled })}
              />
              {settings.idleFadeEnabled && (
                <label className="block space-y-2 pl-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9ca0b0]">Fade na stilstand</span>
                    <span className="font-mono text-[#f4f4f6]">{settings.idleFadeSeconds}s</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={30}
                    step={1}
                    value={settings.idleFadeSeconds}
                    onChange={(e) => onSettingsChange({ idleFadeSeconds: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </label>
              )}
            </div>

            {/* Multi-controller selector */}
            {gamepads.length > 0 && (
              <div className="pt-4 border-t border-white/8 space-y-2">
                <div className="text-xs font-medium text-[#b8bccb]">Actieve controller</div>
                <select
                  value={selectedGamepadIndex ?? gamepads[0].index}
                  onChange={(e) => onSelectGamepad(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1c24] border border-white/10 text-xs text-[#f4f4f6] focus:outline-none focus:border-[#e0a93a]"
                >
                  {gamepads.map((gp) => (
                    <option key={gp.index} value={gp.index}>
                      #{gp.index + 1} · {gp.id}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Desktop app install */}
            <div className="pt-4 border-t border-white/8 space-y-2">
              <div className="text-xs font-medium text-[#b8bccb]">Laptop app</div>
              <PWAInstallButton variant="panel" />
            </div>
          </>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-5 border-t border-white/8 space-y-2.5 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onEnterOverlay}
            className="py-2.5 px-3 rounded-lg bg-[#e0a93a] hover:bg-[#eab84f] text-[#0a0a0e] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Alleen overlay
          </button>
          <button
            type="button"
            onClick={onToggleRecord}
            className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isRecording
                ? 'bg-red-500 hover:bg-red-400 text-white'
                : 'bg-white/10 hover:bg-white/16 text-[#f4f4f6]'
            }`}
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
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleCopy('link')}
            className="py-2 px-3 rounded-lg bg-white/6 hover:bg-white/12 text-xs font-medium text-[#f4f4f6] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedType === 'link' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#e0a93a]" />
                Gekopieerd
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Kopieer link
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleCopy('obs')}
            className="py-2 px-3 rounded-lg bg-white/6 hover:bg-white/12 text-xs font-medium text-[#f4f4f6] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedType === 'obs' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#e0a93a]" />
                Gekopieerd
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                OBS link
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};

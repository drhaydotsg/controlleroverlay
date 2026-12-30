import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, Laptop, Package, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'panel';
  isLightStage?: boolean;
}

type ModalTab = 'quick' | 'exe';

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  isLightStage = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [tab, setTab] = useState<ModalTab>('exe');
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  };

  const headerClasses = isLightStage
    ? 'bg-black/8 hover:bg-black/14 text-[#111216]'
    : 'bg-white/10 hover:bg-white/16 text-[#f4f4f6]';

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${headerClasses}`}
          title="Download of installeer DualSense Studio op je laptop"
          aria-label="App installeren"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full py-2.5 px-3 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-semibold text-[#f4f4f6] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#e0a93a]" />
          {isInstallable ? 'Nu installeren als app' : 'Download / .exe maken'}
        </button>
      )}

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-[#111218] border border-white/12 p-6 text-[#f4f4f6] shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="DualSense Studio"
                    className="w-11 h-11 rounded-xl border border-white/10 shrink-0"
                  />
                  <div>
                    <h2 className="font-display text-base font-semibold tracking-tight">
                      DualSense Studio op je laptop
                    </h2>
                    <p className="text-xs text-[#9ca0b0]">
                      Kies een echte .exe of directe desktop-installatie
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-1.5 rounded-lg text-[#9ca0b0] hover:text-[#f4f4f6] hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Sluiten"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!isIOS && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/5">
                  <button
                    type="button"
                    onClick={() => setTab('exe')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      tab === 'exe'
                        ? 'bg-white/14 text-[#f4f4f6]'
                        : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    Windows .exe
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('quick')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      tab === 'quick'
                        ? 'bg-white/14 text-[#f4f4f6]'
                        : 'text-[#9ca0b0] hover:text-[#f4f4f6]'
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    Snel installeren
                  </button>
                </div>
              )}

              {isIOS ? (
                <div className="space-y-2.5 text-xs text-[#c7cad6] leading-relaxed bg-white/[0.03] border border-white/8 rounded-xl p-4">
                  <div className="flex items-center gap-2 font-semibold text-[#f4f4f6]">
                    <Smartphone className="w-4 h-4 text-[#e0a93a]" />
                    iPhone / iPad (Safari)
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>
                      Tik op de knop <strong className="text-[#f4f4f6]">Deel</strong> onderaan in
                      Safari.
                    </li>
                    <li>
                      Scroll omlaag en tik op{' '}
                      <strong className="text-[#f4f4f6]">Zet op beginscherm</strong>.
                    </li>
                    <li>
                      Bevestig met <strong className="text-[#f4f4f6]">Voeg toe</strong>.
                    </li>
                  </ol>
                </div>
              ) : tab === 'exe' ? (
                <div className="space-y-3 text-xs text-[#c7cad6] leading-relaxed">
                  <div className="bg-white/[0.03] border border-white/8 rounded-xl p-4 space-y-2">
                    <div className="font-semibold text-[#f4f4f6]">
                      Optie 1 — Zonder code (via PWABuilder)
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5">
                      <li>
                        Klik hieronder op <strong className="text-[#f4f4f6]">Kopieer app-link</strong>.
                      </li>
                      <li>
                        Plak de link op <strong className="text-[#f4f4f6]">pwabuilder.com</strong>.
                      </li>
                      <li>
                        Kies <strong className="text-[#f4f4f6]">Package for Windows</strong> en
                        download je installer.
                      </li>
                    </ol>
                  </div>

                  <div className="bg-white/[0.03] border border-white/8 rounded-xl p-4 space-y-1.5">
                    <div className="font-semibold text-[#f4f4f6]">
                      Optie 2 — Echte portable &amp; setup .exe bouwen
                    </div>
                    <p>
                      Er staat een kant-en-klaar bouwscript klaar in dit project:{' '}
                      <span className="font-mono text-[#e0a93a]">desktop/maak-exe.bat</span>.
                      Dubbelklik op Windows (met Node.js) of draai de GitHub Action{' '}
                      <span className="font-mono text-[#f4f4f6]">Build Windows EXE</span>.
                    </p>
                    <p className="text-[11px] text-[#8a8f9f] pt-0.5">
                      Extra in de .exe: druk op <strong className="text-[#c7cad6]">F9</strong> om de
                      controller altijd boven Rocket League te houden.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-2.5 text-xs text-[#c7cad6] leading-relaxed bg-white/[0.03] border border-white/8 rounded-xl p-4">
                    <div className="flex items-center gap-2 font-semibold text-[#f4f4f6]">
                      <Laptop className="w-4 h-4 text-[#e0a93a]" />
                      Windows / Mac (Chrome of Edge)
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5">
                      <li>Open de app in een eigen tabblad in Chrome of Edge.</li>
                      <li>
                        Klik rechtsboven in de adresbalk op het{' '}
                        <strong className="text-[#f4f4f6]">Installeren</strong>-icoon.
                      </li>
                      <li>
                        In Edge kan het ook via <strong className="text-[#f4f4f6]">⋯ Menu</strong>{' '}
                        → <strong className="text-[#f4f4f6]">Apps</strong> →{' '}
                        <strong className="text-[#f4f4f6]">Deze site installeren als app</strong>.
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-[#f4f4f6] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#e0a93a]" />
                      Link gekopieerd
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Kopieer app-link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="py-2.5 px-5 rounded-lg bg-[#e0a93a] hover:bg-[#eab84f] text-[#0a0a0e] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Sluiten
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, SlidersHorizontal, Mail } from 'lucide-react';
import { BouquetScene } from '../scene/BouquetScene';
import { BOUQUET_THEMES, PALETTE_ORDER, type BouquetPaletteId } from '../scene/palettes';

interface BouquetViewportProps {
  active: boolean;
  palette: BouquetPaletteId;
  onPaletteChange: (palette: BouquetPaletteId) => void;
  title: string;
  onTitleChange: (title: string) => void;
  message: string;
  onMessageChange: (message: string) => void;
  onReplayEnvelope: () => void;
}

export function BouquetViewport({
  active,
  palette,
  onPaletteChange,
  title,
  onTitleChange,
  message,
  onMessageChange,
  onReplayEnvelope,
}: BouquetViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BouquetScene | null>(null);

  const [isRotating, setIsRotating] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [hintVisible, setHintVisible] = useState(true);

  // Mount Three.js scene once in an isolated ref container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new BouquetScene(el, palette);
    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync palette changes without tearing down WebGL context
  useEffect(() => {
    sceneRef.current?.setPalette(palette);
  }, [palette]);

  // Sync auto-rotate toggle
  useEffect(() => {
    sceneRef.current?.setAutoRotate(isRotating);
  }, [isRotating]);

  // Replay gentle bouquet entrance whenever transitioning back into Scene 2
  useEffect(() => {
    if (active) {
      sceneRef.current?.replayEntrance();
      setHintVisible(true);
      const t = window.setTimeout(() => setHintVisible(false), 6000);
      return () => window.clearTimeout(t);
    }
  }, [active]);

  // Keyboard shortcut 'H' to toggle HUD visibility for clean full-viewport viewing
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const handleToggleRotate = () => {
    setIsRotating((prev) => !prev);
  };

  const handleResetView = () => {
    sceneRef.current?.resetView();
  };

  const handleReplay = () => {
    setCustomizeOpen(false);
    setDockCollapsed(false);
    onReplayEnvelope();
  };

  return (
    <section
      aria-label="Interactive 3D Bouquet"
      className={`bouquet-backdrop fixed inset-0 transition-opacity duration-900 ease-out ${
        active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        onPointerDown={() => setHintVisible(false)}
      />

      {/* Minimal top-center title and unboxed interaction hint */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-10 flex flex-col items-center pt-5 sm:pt-6 px-4 text-center">
        <span
          className="text-lg sm:text-xl tracking-wide text-[#f7e7ec]/90"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          For You
        </span>
        <p
          className={`mt-1 text-xs tracking-wide text-[#dcc0c8]/70 transition-opacity duration-500 ${
            hintVisible && active ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Drag to orbit · Scroll to zoom
        </p>
      </header>

      {/* Unified Collapsible Bottom Dock — Zero viewport occlusion, no backdrop-filter over WebGL */}
      <div
        className={`fixed bottom-5 left-1/2 z-20 w-[min(94vw,680px)] -translate-x-1/2 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand toggle tab attached above dock */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            aria-expanded={!dockCollapsed}
            className="inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-[#f4d7df]/16 bg-[#1e0b14]/92 px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-[#e5cbd3] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[#ebb9c6] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Show Note</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hide Note</span>
              </>
            )}
          </button>
        </div>

        {/* Main solid-translucent plum-velvet dock card */}
        <div className="rounded-2xl border border-[#f4d7df]/16 bg-[#1e0b14]/92 px-5 py-4 shadow-[0_20px_54px_rgba(4,1,3,0.62)]">
          {/* Expandable Note & Palette Customizer Drawer */}
          {customizeOpen && (
            <div className="mb-4 border-b border-[#f4d7df]/12 pb-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium tracking-wide text-[#e3c6cf]">
                  Bouquet Palette
                </span>
                <div className="flex items-center gap-1.5" role="group" aria-label="Bouquet color palette">
                  {PALETTE_ORDER.map((id) => {
                    const theme = BOUQUET_THEMES[id];
                    const selected = palette === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onPaletteChange(id)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selected
                            ? 'border-[#f4d7df]/45 bg-[#3b1625] text-white'
                            : 'border-[#f4d7df]/12 bg-[#28101a] text-[#d5b7c0] hover:text-white'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/25"
                          style={{ backgroundColor: theme.swatch }}
                          aria-hidden="true"
                        />
                        <span>{theme.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="block sm:col-span-1">
                  <span className="mb-1 block text-[11px] font-medium text-[#d5b7c0]">
                    Heading
                  </span>
                  <input
                    type="text"
                    value={title}
                    maxLength={32}
                    onChange={(e) => onTitleChange(e.target.value)}
                    className="w-full rounded-lg border border-[#f4d7df]/16 bg-[#14060d] px-3 py-1.5 text-xs text-[#fbeff2] placeholder-[#9e7d87] focus:border-[#eb9eb0] focus:outline-none"
                    placeholder="For You"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[11px] font-medium text-[#d5b7c0]">
                    Personal Message
                  </span>
                  <input
                    type="text"
                    value={message}
                    maxLength={140}
                    onChange={(e) => onMessageChange(e.target.value)}
                    className="w-full rounded-lg border border-[#f4d7df]/16 bg-[#14060d] px-3 py-1.5 text-xs text-[#fbeff2] placeholder-[#9e7d87] focus:border-[#eb9eb0] focus:outline-none"
                    placeholder="Write a short note..."
                  />
                </label>
              </div>
            </div>
          )}

          {/* Primary Note + Compact Action Row */}
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <h2
                className="truncate text-xl font-medium tracking-tight text-[#fdf2f5]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {title || 'For You'}
              </h2>
              <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[#dfc1ca]">
                {message || 'A bouquet of roses and tulips kept just for you.'}
              </p>
            </div>

            <div className="flex items-center justify-center gap-1.5 sm:justify-end shrink-0">
              <button
                type="button"
                onClick={handleToggleRotate}
                aria-label={isRotating ? 'Pause auto-rotation' : 'Play auto-rotation'}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#f4d7df]/18 bg-[#2c111d] px-3 text-xs font-medium text-[#f5e3e9] transition-colors hover:bg-[#3d1929] hover:text-white focus-visible:outline-2 focus-visible:outline-[#ebb9c6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRotating ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset camera view"
                title="Reset View"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#f4d7df]/18 bg-[#2c111d] text-[#f5e3e9] transition-colors hover:bg-[#3d1929] hover:text-white focus-visible:outline-2 focus-visible:outline-[#ebb9c6] shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setCustomizeOpen((prev) => !prev)}
                aria-label="Customize note and palette"
                aria-expanded={customizeOpen}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#ebb9c6] whitespace-nowrap shrink-0 cursor-pointer ${
                  customizeOpen
                    ? 'border-[#f4d7df]/45 bg-[#461a2c] text-white'
                    : 'border-[#f4d7df]/18 bg-[#2c111d] text-[#f5e3e9] hover:bg-[#3d1929] hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Customize</span>
              </button>

              <button
                type="button"
                onClick={handleReplay}
                aria-label="Replay envelope opening"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d64561]/45 bg-[#8e1732] px-3 text-xs font-medium text-white transition-colors hover:bg-[#aa1f3e] focus-visible:outline-2 focus-visible:outline-[#ebb9c6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Replay</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

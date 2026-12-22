import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Lock,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  DisplaySettings,
  LineMode,
  LiveCuePayload,
  TextAlign,
} from '../types';
import { formatLinesForMode } from '../lib/lyricsParser';
import { BroadcastBanner } from './BroadcastBanner';
import { countVisualChars } from '../lib/textMeasure';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(0,0,0,${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

interface DisplayStageProps {
  isLive: boolean;
  activeCue: LiveCuePayload | null;
  settings: DisplaySettings;
  interactive?: boolean;
  isPreview?: boolean;
  showGuideGrid?: boolean;
  onSettingsChange?: (patch: Partial<DisplaySettings>, throttle?: boolean) => void;
}

type DragMode =
  | null
  | { type: 'move'; startX: number; startY: number; origX: number; origY: number }
  | {
      type: 'resize-w';
      side: 'left' | 'right';
      startX: number;
      origWidth: number;
      origX: number;
    }
  | {
      type: 'resize-corner';
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      origFontSize: number;
      origWidth: number;
    };

export const DisplayStage: React.FC<DisplayStageProps> = ({
  isLive,
  activeCue,
  settings,
  interactive = false,
  isPreview = false,
  showGuideGrid = false,
  onSettingsChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textBoxRef = useRef<HTMLDivElement>(null);
  const hideToolbarTimer = useRef<number | null>(null);

  const [size, setSize] = useState({ width: 1280, height: 720 });
  const [hovered, setHovered] = useState(false);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);

  // Track stage pixel dimensions for consistent 1920x1080 virtual scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const canInteract = interactive && !settings.lockDisplay && Boolean(onSettingsChange);

  // Scale factor relative to 1920x1080 reference canvas
  const scale = useMemo(() => {
    return Math.min(size.width / 1920, size.height / 1080);
  }, [size.width, size.height]);

  const rawText = activeCue?.text ?? '';
  const displayText = useMemo(() => {
    return formatLinesForMode(rawText, settings.lineMode);
  }, [rawText, settings.lineMode]);

  // Smart font auto-scale so long sections / 1-line mode fit cleanly inside boxWidth
  const effectiveVirtualFontSize = useMemo(() => {
    const base = settings.fontSize;
    if (!displayText) return base;

    const lines = displayText.split('\n');
    const longestLineChars = Math.max(...lines.map((l) => countVisualChars(l)), 1);
    const lineCount = lines.length;

    if (!settings.autoScale && settings.lineMode !== 1) return base;

    const boxVirtualWidth = (settings.boxWidth / 100) * 1920;
    const maxVirtualHeight = 1080 * 0.84;

    // Approximate glyph width factor using visual cluster count (not raw UTF-16 code units!)
    const hasTelugu = /[\u0C00-\u0C7F]/.test(displayText);
    const avgCharWidthFactor = hasTelugu ? 0.64 : 0.56;

    const widthLimitedSize =
      boxVirtualWidth / Math.max(longestLineChars * avgCharWidthFactor, 1);
    const heightLimitedSize =
      maxVirtualHeight / Math.max(lineCount * settings.lineHeight * 1.12, 1);

    let computed = base;
    if (settings.lineMode === 1) {
      computed = Math.min(base, widthLimitedSize * 0.96);
    } else if (settings.autoScale) {
      // Scale gently down when lines/length overflow, never force above user's chosen size
      computed = Math.min(base, widthLimitedSize * 1.18, heightLimitedSize);
    }

    return Math.max(20, Math.min(180, computed));
  }, [
    displayText,
    settings.fontSize,
    settings.autoScale,
    settings.lineMode,
    settings.boxWidth,
    settings.lineHeight,
  ]);

  const computedFontPx = effectiveVirtualFontSize * scale;
  const computedLetterSpacing = settings.letterSpacing * scale;
  const computedWordSpacing = settings.wordSpacing * scale;
  const metaSizePx =
    (settings.metaSize > 0 ? settings.metaSize : Math.max(22, effectiveVirtualFontSize * 0.44)) *
    scale;

  // Handle pointer dragging & resizing globally so fast mouse moves stay locked
  useEffect(() => {
    if (!dragMode || !onSettingsChange) return;

    const handleMove = (e: PointerEvent) => {
      if (dragMode.type === 'move') {
        const dxPct = ((e.clientX - dragMode.startX) / Math.max(size.width, 1)) * 100;
        const dyPct = ((e.clientY - dragMode.startY) / Math.max(size.height, 1)) * 100;
        let nextX = Math.max(5, Math.min(95, dragMode.origX + dxPct));
        let nextY = Math.max(5, Math.min(95, dragMode.origY + dyPct));

        // Magnetic center snap
        const nearX = Math.abs(nextX - 50) < 1.6;
        const nearY = Math.abs(nextY - 50) < 1.6;
        if (nearX) nextX = 50;
        if (nearY) nextY = 50;
        setSnapX(nearX);
        setSnapY(nearY);

        onSettingsChange(
          {
            boxX: Number(nextX.toFixed(1)),
            boxY: Number(nextY.toFixed(1)),
          },
          true
        );
      } else if (dragMode.type === 'resize-w') {
        const dxPct = ((e.clientX - dragMode.startX) / Math.max(size.width, 1)) * 100;
        // Symmetrical width adjustment around boxX
        const delta = dragMode.side === 'right' ? dxPct * 2 : -dxPct * 2;
        const nextWidth = Math.max(15, Math.min(100, dragMode.origWidth + delta));
        onSettingsChange({ boxWidth: Math.round(nextWidth) }, true);
      } else if (dragMode.type === 'resize-corner') {
        const dx = e.clientX - dragMode.startX;
        const dy = e.clientY - dragMode.startY;
        const xSign = dragMode.corner.includes('e') ? 1 : -1;
        const ySign = dragMode.corner.includes('s') ? 1 : -1;
        const deltaPx = (dx * xSign + dy * ySign) * 0.5;
        const sizeDelta = deltaPx / Math.max(scale * 2.2, 0.45);
        const nextFontSize = Math.max(
          18,
          Math.min(160, Math.round(dragMode.origFontSize + sizeDelta))
        );
        const nextWidth = Math.max(
          18,
          Math.min(100, Math.round(dragMode.origWidth + (dx * xSign * 2) / Math.max(size.width / 100, 1)))
        );
        onSettingsChange(
          { fontSize: nextFontSize, boxWidth: nextWidth },
          true
        );
      }
    };

    const handleUp = () => {
      setDragMode(null);
      setSnapX(false);
      setSnapY(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragMode, onSettingsChange, size.width, size.height, scale]);

  // Smooth wheel resize when hovering the text box on /display
  const handleWheel = (e: React.WheelEvent) => {
    if (!canInteract || !onSettingsChange) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.shiftKey) {
      // Shift + Scroll adjusts horizontal width
      const delta = e.deltaY < 0 ? 4 : -4;
      const nextWidth = Math.max(15, Math.min(100, settings.boxWidth + delta));
      onSettingsChange({ boxWidth: nextWidth }, true);
    } else {
      // Scroll adjusts font size (maximize / minimize)
      const delta = e.deltaY < 0 ? 4 : -4;
      const nextSize = Math.max(18, Math.min(160, settings.fontSize + delta));
      onSettingsChange({ fontSize: nextSize }, true);
    }
  };

  const showControls = canInteract && (hovered || dragMode !== null);

  const handleBoxEnter = () => {
    if (!canInteract) return;
    if (hideToolbarTimer.current) {
      window.clearTimeout(hideToolbarTimer.current);
      hideToolbarTimer.current = null;
    }
    setHovered(true);
  };

  const handleBoxLeave = () => {
    if (dragMode) return;
    hideToolbarTimer.current = window.setTimeout(() => {
      setHovered(false);
    }, 320);
  };

  // Compute background CSS
  const backgroundStyle = useMemo<React.CSSProperties>(() => {
    if (settings.backgroundType === 'transparent') {
      return { backgroundColor: 'transparent' };
    }
    if (settings.backgroundType === 'gradient') {
      return {
        backgroundImage: `linear-gradient(${settings.gradDirection}, ${settings.gradStart}, ${settings.gradEnd})`,
      };
    }
    if (settings.backgroundType === 'image' && settings.bgImage) {
      return {
        backgroundColor: settings.bgColor || '#000000',
        backgroundImage: `url(${settings.bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }
    return { backgroundColor: settings.bgColor || '#000000' };
  }, [
    settings.backgroundType,
    settings.bgColor,
    settings.gradStart,
    settings.gradEnd,
    settings.gradDirection,
    settings.bgImage,
  ]);

  // Unified text shadow & glow effects
  const textShadowStyle = useMemo(() => {
    const shadows: string[] = [];
    if (settings.dropShadow) {
      const oy = Math.max(1, (settings.shadowOffsetY ?? 5) * scale);
      const blur = Math.max(1, (settings.shadowBlur ?? 18) * scale);
      const color = hexToRgba(
        settings.shadowColor || '#000000',
        settings.shadowOpacity ?? 0.85
      );
      shadows.push(`0 ${oy}px ${blur}px ${color}`);
      shadows.push(
        `0 ${Math.max(1, oy * 0.35)}px ${Math.max(1, blur * 0.3)}px ${hexToRgba(
          settings.shadowColor || '#000000',
          Math.min(1, (settings.shadowOpacity ?? 0.85) * 1.05)
        )}`
      );
    }
    if (settings.textGlow) {
      const glowBlur = Math.max(3, (settings.glowIntensity ?? 18) * scale);
      const gc = settings.glowColor || '#f59e0b';
      shadows.push(`0 0 ${glowBlur * 0.5}px ${hexToRgba(gc, 0.95)}`);
      shadows.push(`0 0 ${glowBlur}px ${hexToRgba(gc, 0.72)}`);
      shadows.push(`0 0 ${glowBlur * 1.85}px ${hexToRgba(gc, 0.4)}`);
    }
    return shadows.length > 0 ? shadows.join(', ') : 'none';
  }, [
    settings.dropShadow,
    settings.shadowColor,
    settings.shadowOffsetY,
    settings.shadowBlur,
    settings.shadowOpacity,
    settings.textGlow,
    settings.glowColor,
    settings.glowIntensity,
    scale,
  ]);

  const outlineCssStyle = useMemo<React.CSSProperties>(
    () =>
      settings.textOutline
        ? {
            WebkitTextStroke: `${Math.max(0.5, settings.outlineWidth * scale)}px ${
              settings.outlineColor
            }`,
            paintOrder: 'stroke fill',
          }
        : {},
    [settings.textOutline, settings.outlineWidth, settings.outlineColor, scale]
  );

  const animationStyle = useMemo<React.CSSProperties>(() => {
    if (settings.transitionType === 'none' || settings.transitionDuration <= 0) {
      return {};
    }
    const name =
      settings.transitionType === 'slide-up'
        ? 'lyricSlideUp'
        : settings.transitionType === 'crossfade'
        ? 'lyricCrossfade'
        : 'lyricFadeIn';
    return {
      animation: `${name} ${settings.transitionDuration}ms cubic-bezier(0.22, 1, 0.36, 1) both`,
    };
  }, [settings.transitionType, settings.transitionDuration]);

  const showText = isLive && Boolean(activeCue && displayText.trim());

  const cycleAlign = () => {
    if (!onSettingsChange) return;
    const order: TextAlign[] = ['left', 'center', 'right'];
    const next = order[(order.indexOf(settings.textAlign) + 1) % order.length];
    onSettingsChange({ textAlign: next });
  };

  const resetLayout = () => {
    if (settings.displayMode === 'banner') {
      onSettingsChange?.({
        boxX: 46,
        boxY: 80,
        boxWidth: 86,
        fontSize: 64,
        lineMode: 0,
      });
    } else {
      onSettingsChange?.({
        boxX: 50,
        boxY: 50,
        boxWidth: 86,
        fontSize: 64,
        lineMode: 0,
      });
    }
  };

  const cueKey = activeCue
    ? `${activeCue.songId}-${activeCue.cueId}-${settings.lineMode}`
    : 'empty';

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden select-none ${
        isPreview && settings.backgroundType === 'transparent' ? 'checkerboard-bg' : ''
      }`}
      style={backgroundStyle}
    >
      {/* Optional alignment grid (admin preview only) */}
      {(showGuideGrid || dragMode !== null) && (
        <div className="pointer-events-none absolute inset-0 z-10">
          {showGuideGrid && (
            <>
              <div className="absolute inset-y-0 left-1/3 border-l border-white/10" />
              <div className="absolute inset-y-0 left-2/3 border-l border-white/10" />
              <div className="absolute inset-x-0 top-1/3 border-t border-white/10" />
              <div className="absolute inset-x-0 top-2/3 border-t border-white/10" />
            </>
          )}
          {(snapX || showGuideGrid) && (
            <div
              className={`absolute inset-y-0 left-1/2 -translate-x-1/2 border-l ${
                snapX ? 'border-primary/90' : 'border-white/15 border-dashed'
              }`}
            />
          )}
          {(snapY || showGuideGrid) && (
            <div
              className={`absolute inset-x-0 top-1/2 -translate-y-1/2 border-t ${
                snapY ? 'border-primary/90' : 'border-white/15 border-dashed'
              }`}
            />
          )}
        </div>
      )}

      {/* Lyrics text box */}
      {showText && (
        <div
          ref={textBoxRef}
          onPointerEnter={handleBoxEnter}
          onPointerLeave={handleBoxLeave}
          onWheel={handleWheel}
          onPointerDown={(e) => {
            if (!canInteract) return;
            if ((e.target as HTMLElement).closest('[data-handle="true"]')) return;
            if ((e.target as HTMLElement).closest('[data-toolbar="true"]')) return;
            e.preventDefault();
            e.stopPropagation();
            setDragMode({
              type: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: settings.boxX,
              origY: settings.boxY,
            });
          }}
          onDoubleClick={(e) => {
            if (!canInteract) return;
            e.stopPropagation();
            resetLayout();
          }}
          style={{
            left: `${settings.boxX}%`,
            top: `${settings.boxY}%`,
            width: `${settings.boxWidth}%`,
            transform: 'translate(-50%, -50%)',
            textAlign: settings.textAlign,
            cursor: canInteract ? (dragMode?.type === 'move' ? 'grabbing' : 'grab') : 'default',
          }}
          className="absolute z-20 transition-none"
        >
          {/* Hover-only bounding outline & resize handles — completely invisible at rest */}
          {showControls && (
            <>
              <div className="pointer-events-none absolute -inset-2 rounded-lg border border-dashed border-primary/75 bg-primary/[0.03]" />

              {/* Left / Right horizontal resize handles */}
              {(['left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  data-handle="true"
                  title="Drag to adjust horizontal width"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragMode({
                      type: 'resize-w',
                      side,
                      startX: e.clientX,
                      origWidth: settings.boxWidth,
                      origX: settings.boxX,
                    });
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 z-30 h-9 w-2.5 cursor-ew-resize rounded-full border border-primary bg-zinc-950/90 shadow-md transition-transform hover:scale-110 ${
                    side === 'left' ? '-left-3.5' : '-right-3.5'
                  }`}
                />
              ))}

              {/* Corner handles for real-time minimize / maximize scaling */}
              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                const posClass =
                  corner === 'nw'
                    ? '-left-3.5 -top-3.5 cursor-nwse-resize'
                    : corner === 'ne'
                    ? '-right-3.5 -top-3.5 cursor-nesw-resize'
                    : corner === 'sw'
                    ? '-left-3.5 -bottom-3.5 cursor-nesw-resize'
                    : '-right-3.5 -bottom-3.5 cursor-nwse-resize';
                return (
                  <button
                    key={corner}
                    type="button"
                    data-handle="true"
                    title="Drag to resize text"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragMode({
                        type: 'resize-corner',
                        corner,
                        startX: e.clientX,
                        startY: e.clientY,
                        origFontSize: settings.fontSize,
                        origWidth: settings.boxWidth,
                      });
                    }}
                    className={`absolute z-30 h-3.5 w-3.5 rounded-full border-2 border-primary bg-zinc-950 shadow-md transition-transform hover:scale-125 ${posClass}`}
                  />
                );
              })}

              {/* Compact hover-only floating mini toolbar */}
              {!isPreview && (
                <div
                  data-toolbar="true"
                  className="absolute -top-12 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-zinc-700/90 bg-zinc-950/90 px-2 py-1 text-[11px] text-zinc-200 shadow-2xl backdrop-blur-md"
                >
                  <button
                    type="button"
                    title="Minimize text"
                    onClick={() =>
                      onSettingsChange?.({
                        fontSize: Math.max(18, settings.fontSize - 6),
                      })
                    }
                    className="rounded-full p-1 hover:bg-zinc-800 hover:text-primary"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[36px] text-center font-mono text-[10px] text-zinc-400">
                    {Math.round(settings.fontSize)}
                  </span>
                  <button
                    type="button"
                    title="Maximize text"
                    onClick={() =>
                      onSettingsChange?.({
                        fontSize: Math.min(160, settings.fontSize + 6),
                      })
                    }
                    className="rounded-full p-1 hover:bg-zinc-800 hover:text-primary"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <div className="mx-1 h-3.5 w-px bg-zinc-800" />

                  {([0, 1, 2, 3] as LineMode[]).map((lm) => (
                    <button
                      key={lm}
                      type="button"
                      title={lm === 0 ? 'Auto line wrap' : `Fit in ${lm} line(s)`}
                      onClick={() => onSettingsChange?.({ lineMode: lm })}
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                        settings.lineMode === lm
                          ? 'bg-primary text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                      }`}
                    >
                      {lm === 0 ? 'Auto' : `${lm}L`}
                    </button>
                  ))}

                  <div className="mx-1 h-3.5 w-px bg-zinc-800" />

                  <button
                    type="button"
                    title="Cycle alignment"
                    onClick={cycleAlign}
                    className="rounded-full p-1 hover:bg-zinc-800 hover:text-primary"
                  >
                    {settings.textAlign === 'left' ? (
                      <AlignLeft className="h-3.5 w-3.5" />
                    ) : settings.textAlign === 'right' ? (
                      <AlignRight className="h-3.5 w-3.5" />
                    ) : (
                      <AlignCenter className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    title="Reset position & size"
                    onClick={resetLayout}
                    className="rounded-full p-1 hover:bg-zinc-800 hover:text-primary"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    title="Lock display (press L to unlock)"
                    onClick={() => {
                      setHovered(false);
                      onSettingsChange?.({ lockDisplay: true });
                    }}
                    className="rounded-full p-1 hover:bg-zinc-800 hover:text-amber-400"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}

          {/* Actual projected lyric content */}
          {settings.displayMode === 'banner' && activeCue ? (
            <BroadcastBanner
              cue={activeCue}
              settings={settings}
              scale={scale}
              textShadow={textShadowStyle}
              outlineStyle={outlineCssStyle}
            />
          ) : (
            <>
              <div
                key={cueKey}
                style={{
                  ...animationStyle,
                  fontFamily: `"${settings.fontFamily}", "Noto Sans Telugu", "Inter", sans-serif`,
                  color: settings.textColor,
                  fontWeight: settings.fontWeight,
                  fontSize: `${computedFontPx}px`,
                  lineHeight: settings.lineHeight,
                  letterSpacing: `${computedLetterSpacing}px`,
                  wordSpacing: `${computedWordSpacing}px`,
                  textTransform: settings.uppercase ? 'uppercase' : 'none',
                  textShadow: textShadowStyle,
                  ...outlineCssStyle,
                  whiteSpace: settings.lineMode === 1 ? 'nowrap' : 'pre-wrap',
                  overflowWrap: settings.lineMode === 1 ? 'normal' : 'break-word',
                }}
              >
                {displayText}
              </div>

              {/* Optional song title / section label (OFF by default for ultra-clean display) */}
              {(settings.showTitle || settings.showSectionLabel) && activeCue && (
                <div
                  style={{
                    fontFamily: `"${settings.fontFamily}", "Inter", sans-serif`,
                    fontSize: `${metaSizePx}px`,
                    color: settings.textColor,
                    opacity: settings.metaOpacity,
                    marginTop: `${Math.max(6, 18 * scale)}px`,
                    textShadow: settings.dropShadow
                      ? `0 2px ${Math.max(4, 10 * scale)}px rgba(0,0,0,0.85)`
                      : 'none',
                  }}
                  className="font-medium tracking-wide"
                >
                  {[
                    settings.showTitle ? activeCue.songTitle : null,
                    settings.showSectionLabel ? activeCue.sectionLabel : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Admin preview cleared overlay (NEVER rendered on /display) */}
      {isPreview && !showText && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="rounded-md border border-zinc-800 bg-zinc-950/80 px-4 py-2 text-xs font-semibold tracking-[0.2em] text-zinc-400">
            DISPLAY CLEARED
          </div>
        </div>
      )}
    </div>
  );
};

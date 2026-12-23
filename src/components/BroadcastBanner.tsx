import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DisplaySettings, LiveCuePayload } from '../types';
import { measureTextPx, wrapBalancedLines } from '../lib/textMeasure';
import { formatLinesForMode } from '../lib/lyricsParser';

interface BroadcastBannerProps {
  cue: LiveCuePayload;
  settings: DisplaySettings;
  scale: number;
  textShadow: string;
  outlineStyle: React.CSSProperties;
}

function splitCueLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function getNextPreviewText(text: string | null | undefined): string {
  const lines = splitCueLines(text);
  if (lines.length === 0) return '';
  return lines[0];
}

function fitLinesFontVirtual(
  lines: string[],
  targetVirtualPx: number,
  availVirtualW: number,
  fontFamily: string,
  fontWeight: number,
  letterSpacingVirtual: number,
  minVirtualPx: number
): number {
  if (lines.length === 0 || availVirtualW <= 80) return targetVirtualPx;
  const maxWidth = Math.max(
    ...lines.map((line) =>
      measureTextPx(line, targetVirtualPx, fontFamily, fontWeight, letterSpacingVirtual)
    ),
    1
  );
  if (maxWidth <= availVirtualW) return targetVirtualPx;
  const scaled = (targetVirtualPx * availVirtualW * 0.96) / maxWidth;
  return Math.max(minVirtualPx, Math.min(targetVirtualPx, scaled));
}

function pointsStr(pts: [number, number][]): string {
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/**
 * Multi-design Broadcast Banner / Ribbon renderer:
 *  - 'broadcast':      Classic 3-tier TV lower-third with angled ribbons + left play triangle
 *  - 'ribbon-tail':    Satin swallowtail ribbon pointing right with inset gold border
 *  - 'royal-plate':    Wide horizontal ribbon band with wrapped 3D ends & inset double/stitched gold border
 *  - 'angled-slash':   Diagonal parallelogram ribbon with inset gold border
 *  - 'glass-card':     Frosted glass lower-third with glowing accent bar & hairline inset border
 *  - 'spotlight-pill': Minimalist luminous capsule with inset hairline border
 *
 * Uses ResizeObserver + pixel-exact SVG paths so the INNER gold border is ALWAYS
 * evenly inset inside the ribbon shape (never distorted or touching the outer edge).
 */
export const BroadcastBanner: React.FC<BroadcastBannerProps> = ({
  cue,
  settings,
  scale,
  textShadow,
  outlineStyle,
}) => {
  const mainBarRef = useRef<HTMLDivElement>(null);
  const [barRect, setBarRect] = useState({ width: 900, height: 100 });

  useEffect(() => {
    const el = mainBarRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        setBarRect({ width: r.width, height: r.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [settings.bannerStyle]);

  // Re-measure cleanly once Google Fonts finish loading Telugu webfonts
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (active) setFontsLoadedTick((n) => n + 1);
      });
    }
    return () => {
      active = false;
    };
  }, [settings.fontFamily, settings.fontWeight]);

  const style = settings.bannerStyle || 'broadcast';
  const showTop = settings.bannerShowTopBar !== false;
  const showNext = settings.bannerShowNextBar !== false;

  const fontFamily = `"${settings.fontFamily}", "Noto Sans Telugu", "Inter", sans-serif`;
  const effectiveMainWeight = Math.max(400, settings.fontWeight);
  const hasTelugu = useMemo(
    () => /[\u0C00-\u0C7F]/.test(`${cue.text} ${cue.nextText ?? ''} ${cue.songTitle}`),
    [cue.text, cue.nextText, cue.songTitle]
  );

  const rawLines = useMemo(() => splitCueLines(cue.text), [cue.text]);
  const nextText = useMemo(() => getNextPreviewText(cue.nextText), [cue.nextText]);
  const songTitle = cue.songTitle || '';

  // Estimate available horizontal width for text inside the virtual 1920px canvas
  const baseVirtualSize = Math.max(36, Math.min(130, settings.fontSize));
  const boxVirtualW = Math.max(520, (settings.boxWidth / 100) * 1920);
  const notchVirtualReserve =
    style === 'ribbon-tail'
      ? Math.min(180, baseVirtualSize * 1.9)
      : style === 'angled-slash'
      ? 92
      : style === 'spotlight-pill'
      ? 90
      : 64;
  const leftVirtualReserve =
    style === 'broadcast' && settings.bannerShowAccent
      ? baseVirtualSize * 1.65
      : style === 'glass-card'
      ? 68
      : style === 'angled-slash'
      ? 92
      : style === 'spotlight-pill'
      ? 90
      : 72;

  const mainAvailVirtualW = Math.max(340, boxVirtualW - leftVirtualReserve - notchVirtualReserve);

  const displayLines = useMemo(() => {
    if (rawLines.length === 0) return [];
    if (settings.lineMode === 1) {
      return [rawLines.join(' ')];
    }
    if (settings.lineMode === 2 || settings.lineMode === 3) {
      return splitCueLines(formatLinesForMode(cue.text, settings.lineMode));
    }
    if (rawLines.length === 1) {
      const single = rawLines[0];
      const singleFit = fitLinesFontVirtual(
        [single],
        baseVirtualSize,
        mainAvailVirtualW,
        fontFamily,
        effectiveMainWeight,
        settings.letterSpacing,
        20
      );
      if (singleFit < baseVirtualSize * 0.72 && single.includes(' ')) {
        return wrapBalancedLines(single, 2);
      }
      return [single];
    }
    return rawLines.slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cue.text,
    rawLines,
    settings.lineMode,
    baseVirtualSize,
    mainAvailVirtualW,
    fontFamily,
    effectiveMainWeight,
    settings.letterSpacing,
    fontsLoadedTick,
  ]);

  const currentKeyText = displayLines.join('\n');
  const mainLineHeight = hasTelugu ? 1.32 : 1.18;
  const lineCount = Math.max(1, displayLines.length);

  const mainVirtualFontPx = useMemo(() => {
    const multiLineCap =
      lineCount === 1
        ? baseVirtualSize
        : lineCount === 2
        ? Math.min(baseVirtualSize, 58)
        : lineCount === 3
        ? Math.min(baseVirtualSize, 46)
        : Math.min(baseVirtualSize, 40);

    return fitLinesFontVirtual(
      displayLines,
      multiLineCap,
      mainAvailVirtualW,
      fontFamily,
      effectiveMainWeight,
      settings.letterSpacing,
      26
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    displayLines,
    lineCount,
    baseVirtualSize,
    mainAvailVirtualW,
    fontFamily,
    effectiveMainWeight,
    settings.letterSpacing,
    fontsLoadedTick,
  ]);

  const titleAvailVirtualW = Math.max(240, boxVirtualW * 0.62 - leftVirtualReserve * 0.5);
  const topTargetVirtual = Math.min(28, mainVirtualFontPx * 0.42);
  const topVirtualFontPx = useMemo(() => {
    return fitLinesFontVirtual(
      songTitle ? [songTitle] : [],
      topTargetVirtual,
      titleAvailVirtualW,
      fontFamily,
      600,
      0,
      16
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songTitle, topTargetVirtual, titleAvailVirtualW, fontFamily, fontsLoadedTick]);

  const nextAvailVirtualW = Math.max(260, boxVirtualW * 0.72 - leftVirtualReserve * 0.6);
  const nextTargetVirtual = Math.min(30, mainVirtualFontPx * 0.46);
  const nextVirtualFontPx = useMemo(() => {
    return fitLinesFontVirtual(
      nextText ? [nextText] : [],
      nextTargetVirtual,
      nextAvailVirtualW,
      fontFamily,
      600,
      settings.letterSpacing * 0.35,
      16
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    nextText,
    nextTargetVirtual,
    nextAvailVirtualW,
    fontFamily,
    settings.letterSpacing,
    fontsLoadedTick,
  ]);

  // Track outgoing vs incoming transition whenever cue changes
  const prevCueRef = useRef<{
    key: string;
    currentLines: string[];
    next: string;
    songId: string;
  }>({
    key: `${cue.songId}-${cue.cueId}`,
    currentLines: displayLines,
    next: nextText,
    songId: cue.songId,
  });

  const [animSeq, setAnimSeq] = useState(0);
  const [transition, setTransition] = useState<{
    active: boolean;
    outgoingLines: string[];
    outgoingNext: string;
    songChanged: boolean;
  }>({
    active: false,
    outgoingLines: [],
    outgoingNext: '',
    songChanged: false,
  });

  const timerRef = useRef<number | null>(null);
  const duration = Math.max(180, Math.min(1500, settings.transitionDuration || 520));

  useEffect(() => {
    const newKey = `${cue.songId}-${cue.cueId}`;
    const prev = prevCueRef.current;

    if (prev.key !== newKey) {
      setTransition({
        active: true,
        outgoingLines: prev.currentLines,
        outgoingNext: prev.next,
        songChanged: prev.songId !== cue.songId,
      });
      setAnimSeq((s) => s + 1);

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setTransition((t) => ({ ...t, active: false }));
      }, duration + 80);

      prevCueRef.current = {
        key: newKey,
        currentLines: displayLines,
        next: nextText,
        songId: cue.songId,
      };
    } else {
      prevCueRef.current = {
        ...prev,
        currentLines: displayLines,
        next: nextText,
      };
    }
  }, [cue.songId, cue.cueId, currentKeyText, displayLines, nextText, duration]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Scaled pixel geometry
  const mainFontPx = mainVirtualFontPx * scale;
  const topFontPx = topVirtualFontPx * scale;
  const nextFontPx = nextVirtualFontPx * scale;

  const extraBorderPad = settings.bannerInnerBorder ? (settings.bannerBorderInset + 10) * scale : 0;
  const mainPadY = Math.max(8, (hasTelugu ? 24 : 20) * scale + extraBorderPad * 0.65);
  const mainContentHeight = mainFontPx * mainLineHeight * lineCount;
  const minMainBarHeight = Math.max(40, mainVirtualFontPx * 1.82) * scale + extraBorderPad * 0.6;
  const mainBarHeight = Math.max(minMainBarHeight, mainContentHeight + mainPadY * 2);

  const topBarHeight = Math.max(16, topFontPx * (hasTelugu ? 1.85 : 1.72));
  const nextBarHeight = Math.max(16, nextFontPx * (hasTelugu ? 1.85 : 1.72));
  const topOverlap = style === 'broadcast' ? Math.max(2, topBarHeight * 0.14) : 0;
  const nextOverlap = style === 'broadcast' ? Math.max(2, nextBarHeight * 0.14) : 0;

  const accentSize = Math.min(mainBarHeight * 0.72, Math.max(24, baseVirtualSize * 1.15) * scale);
  const leftPad =
    style === 'broadcast' && settings.bannerShowAccent
      ? accentSize * 1.08 + 26 * scale
      : style === 'glass-card'
      ? Math.max(22, 46 * scale)
      : style === 'angled-slash'
      ? Math.max(28, mainBarHeight * 0.48 + 20 * scale)
      : style === 'spotlight-pill'
      ? Math.max(24, mainBarHeight * 0.42 + 16 * scale)
      : Math.max(20, 46 * scale + extraBorderPad * 0.8);

  const rightPad =
    style === 'ribbon-tail'
      ? Math.max(26, mainBarHeight * 0.62 + 18 * scale)
      : style === 'angled-slash'
      ? Math.max(24, mainBarHeight * 0.46 + 16 * scale)
      : style === 'spotlight-pill'
      ? Math.max(20, mainBarHeight * 0.4 + 14 * scale)
      : Math.max(18, 44 * scale + extraBorderPad * 0.8);

  const isGlass = style === 'glass-card';
  const barShadow =
    settings.bannerShadow && !isGlass
      ? `drop-shadow(0 ${Math.max(3, 10 * scale)}px ${Math.max(7, 24 * scale)}px rgba(0, 0, 0, 0.58))`
      : undefined;
  const glassBoxShadow =
    settings.bannerShadow && isGlass
      ? `0 ${Math.max(3, 10 * scale)}px ${Math.max(10, 28 * scale)}px rgba(0, 0, 0, 0.52)`
      : undefined;

  const animStyle = settings.bannerAnimStyle;
  const outAnim =
    animStyle === 'flip'
      ? `bannerFlipOut ${duration}ms cubic-bezier(0.4, 0, 0.2, 1) forwards`
      : animStyle === 'slide'
      ? `bannerSlideOut ${duration}ms cubic-bezier(0.4, 0, 0.2, 1) forwards`
      : `bannerFadeOut ${duration}ms ease forwards`;

  const promoteAnim =
    animStyle === 'flip'
      ? `bannerPromoteFlip ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) both`
      : animStyle === 'slide'
      ? `bannerPromoteSlide ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) both`
      : `bannerFadeIn ${duration}ms ease both`;

  const nextInAnim =
    animStyle === 'flip'
      ? `bannerNextFlipIn ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) both`
      : animStyle === 'slide'
      ? `bannerNextSlideIn ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) both`
      : `bannerNextFadeIn ${duration}ms ease both`;

  const mainTextStyle: React.CSSProperties = {
    fontFamily,
    fontWeight: effectiveMainWeight,
    fontSize: `${mainFontPx}px`,
    lineHeight: mainLineHeight,
    color: settings.bannerMainText,
    letterSpacing: `${settings.letterSpacing * scale}px`,
    wordSpacing: `${settings.wordSpacing * scale}px`,
    textTransform: settings.uppercase ? 'uppercase' : 'none',
    textShadow: textShadow || 'none',
    textAlign: settings.textAlign,
    ...outlineStyle,
  };

  // Shape-specific clipPath / borderRadius for the Tier 2 bar
  const notchPx = Math.round(Math.min(barRect.height * 0.52, barRect.width * 0.14));
  const slantPx = Math.round(Math.min(barRect.height * 0.42, barRect.width * 0.08));
  const pillRadius = Math.round(Math.min(mainBarHeight * 0.5, 999));

  const mainOuterShape = useMemo<React.CSSProperties>(() => {
    if (style === 'ribbon-tail') {
      return {
        clipPath: `polygon(0 0, 100% 0, calc(100% - ${notchPx}px) 50%, 100% 100%, 0 100%)`,
      };
    }
    if (style === 'angled-slash') {
      return {
        clipPath: `polygon(${slantPx}px 0, 100% 0, calc(100% - ${slantPx}px) 100%, 0 100%)`,
      };
    }
    if (style === 'spotlight-pill') {
      return { borderRadius: `${pillRadius}px` };
    }
    if (style === 'glass-card') {
      return { borderRadius: `${Math.round(18 * scale)}px` };
    }
    if (style === 'royal-plate') {
      return { borderRadius: `${Math.round(6 * scale)}px` };
    }
    // broadcast
    return {
      borderTopRightRadius: `${Math.min(mainBarHeight * 0.44, 68 * scale)}px`,
      borderBottomRightRadius: `${Math.min(mainBarHeight * 0.44, 68 * scale)}px`,
    };
  }, [style, notchPx, slantPx, pillRadius, scale, mainBarHeight]);

  // Subtle background fill (satin/grosgrain fabric sheen for ribbons, frosted blur for glass-card)
  const mainBgStyle = useMemo<React.CSSProperties>(() => {
    if (style === 'glass-card') {
      return {
        backgroundImage: `linear-gradient(110deg, ${hexToAlpha(settings.bannerMainStart, 0.78)} 0%, ${hexToAlpha(settings.bannerMainEnd, 0.72)} 100%)`,
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      };
    }
    const baseGrad = `linear-gradient(90deg, ${settings.bannerMainStart} 0%, ${settings.bannerMainEnd} 86%, ${settings.bannerMainEnd} 100%)`;
    if (settings.bannerShowTexture && (style === 'ribbon-tail' || style === 'royal-plate' || style === 'angled-slash')) {
      // Realistic satin sheen + subtle woven grosgrain ribs matching Images 1 & 2
      const sheen =
        'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 22%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.22) 100%)';
      const ribs =
        style === 'royal-plate'
          ? 'repeating-linear-gradient(90deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 2px, rgba(0,0,0,0.06) 2px, rgba(0,0,0,0.06) 5px)'
          : 'repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1.5px, rgba(0,0,0,0.045) 1.5px, rgba(0,0,0,0.045) 3.5px)';
      return {
        backgroundImage: `${sheen}, ${ribs}, ${baseGrad}`,
      };
    }
    return { backgroundImage: baseGrad };
  }, [style, settings.bannerMainStart, settings.bannerMainEnd, settings.bannerShowTexture]);

  // Crisp pixel-exact SVG INNER border (inset INSIDE the ribbon polygon, NEVER on the outer edge!)
  const renderInnerBorderSvg = () => {
    if (!settings.bannerInnerBorder) return null;
    const W = barRect.width;
    const H = barRect.height;
    if (W < 24 || H < 18) return null;

    const inset = Math.max(3, Math.min(H * 0.22, (settings.bannerBorderInset ?? 10) * scale));
    const sw = Math.max(0.9, (settings.bannerBorderWidth ?? 2.5) * scale);
    const gap = Math.max(2.5, sw * 2.1);
    const borderColor = settings.bannerBorderColor || '#f5c84c';
    const bStyle = settings.bannerBorderStyle || 'solid';
    const dashArray = bStyle === 'dashed' ? `${Math.max(4, sw * 3.1)} ${Math.max(3, sw * 2.1)}` : undefined;

    const drawShape = (dInset: number, key: string, strokeW: number, opacity = 1) => {
      if (style === 'ribbon-tail') {
        // Exact perpendicular inset math for the swallowtail V-notch
        const vHalf = Math.max(1, H / 2);
        const slopeDiag = Math.hypot(notchPx, vHalf);
        const dx = dInset * (slopeDiag / vHalf);
        const xRightCorner = W - dx - dInset * (notchPx / vHalf);
        const xTipInner = W - notchPx - dx;
        const pts: [number, number][] = [
          [dInset, dInset],
          [Math.max(dInset + 10, xRightCorner), dInset],
          [Math.max(dInset + 10, xTipInner), vHalf],
          [Math.max(dInset + 10, xRightCorner), H - dInset],
          [dInset, H - dInset],
        ];
        return (
          <polygon
            key={key}
            points={pointsStr(pts)}
            fill="none"
            stroke={borderColor}
            strokeWidth={strokeW}
            strokeOpacity={opacity}
            strokeLinejoin="miter"
            strokeDasharray={dashArray}
          />
        );
      }

      if (style === 'angled-slash') {
        // Exact perpendicular inset math for the slanted parallelogram
        const safeH = Math.max(1, H);
        const slopeDiag = Math.hypot(slantPx, safeH);
        const dx = dInset * (slopeDiag / safeH);
        const xTL = slantPx * (1 - dInset / safeH) + dx;
        const xBL = slantPx * (dInset / safeH) + dx;
        const xTR = W - slantPx * (dInset / safeH) - dx;
        const xBR = W - slantPx * (1 - dInset / safeH) - dx;
        const pts: [number, number][] = [
          [xTL, dInset],
          [Math.max(xTL + 10, xTR), dInset],
          [Math.max(xBL + 10, xBR), H - dInset],
          [xBL, H - dInset],
        ];
        return (
          <polygon
            key={key}
            points={pointsStr(pts)}
            fill="none"
            stroke={borderColor}
            strokeWidth={strokeW}
            strokeOpacity={opacity}
            strokeLinejoin="miter"
            strokeDasharray={dashArray}
          />
        );
      }

      if (style === 'spotlight-pill') {
        const r = Math.max(2, H / 2 - dInset);
        return (
          <rect
            key={key}
            x={dInset}
            y={dInset}
            width={Math.max(4, W - dInset * 2)}
            height={Math.max(4, H - dInset * 2)}
            rx={r}
            ry={r}
            fill="none"
            stroke={borderColor}
            strokeWidth={strokeW}
            strokeOpacity={opacity}
            strokeDasharray={dashArray}
          />
        );
      }

      if (style === 'broadcast') {
        const br = Math.max(2, Math.min(H * 0.44, 68 * scale) - dInset);
        const w = Math.max(4, W - dInset * 2);
        const h = Math.max(4, H - dInset * 2);
        const x0 = dInset;
        const y0 = dInset;
        const path = `M ${x0},${y0} H ${x0 + w - br} A ${br},${br} 0 0 1 ${x0 + w},${y0 + br} V ${y0 + h - br} A ${br},${br} 0 0 1 ${x0 + w - br},${y0 + h} H ${x0} Z`;
        return (
          <path
            key={key}
            d={path}
            fill="none"
            stroke={borderColor}
            strokeWidth={strokeW}
            strokeOpacity={opacity}
            strokeDasharray={dashArray}
          />
        );
      }

      // royal-plate & glass-card (crisp rounded rectangle inset frame)
      const r =
        style === 'glass-card'
          ? Math.max(2, 18 * scale - dInset)
          : Math.max(1, 6 * scale - dInset * 0.4);
      return (
        <rect
          key={key}
          x={dInset}
          y={dInset}
          width={Math.max(4, W - dInset * 2)}
          height={Math.max(4, H - dInset * 2)}
          rx={r}
          ry={r}
          fill="none"
          stroke={borderColor}
          strokeWidth={strokeW}
          strokeOpacity={opacity}
          strokeDasharray={dashArray}
        />
      );
    };

    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
      >
        {drawShape(inset, 'primary', sw, 0.96)}
        {bStyle === 'double' && drawShape(inset + gap, 'inner', Math.max(0.75, sw * 0.62), 0.78)}
      </svg>
    );
  };

  return (
    <div
      className="relative w-full"
      style={
        isGlass
          ? undefined
          : {
              perspective: '1100px',
              transformStyle: 'preserve-3d',
              filter: barShadow,
            }
      }
    >
      <div
        className="relative flex w-full flex-col items-start"
        style={
          {
            '--promote-y': `${mainBarHeight * 0.62}px`,
            '--promote-scale': '0.52',
          } as React.CSSProperties
        }
      >
        {/* TIER 1: SONG NAME (optional; hidden cleanly for Current-Lyric-Only ribbon themes) */}
        {showTop && songTitle && (
          <div
            className="relative z-20 inline-flex max-w-[68%]"
            style={{
              marginBottom: style === 'broadcast' ? `-${topOverlap}px` : `${Math.max(3, 6 * scale)}px`,
              marginLeft:
                style === 'angled-slash'
                  ? `${slantPx}px`
                  : style === 'spotlight-pill'
                  ? `${Math.max(12, pillRadius * 0.55)}px`
                  : style === 'royal-plate'
                  ? `${Math.max(6, 12 * scale)}px`
                  : '0px',
            }}
          >
            <div
              className="inline-flex w-full items-center overflow-hidden"
              style={{
                backgroundColor: settings.bannerTopBg,
                height: `${topBarHeight}px`,
                paddingLeft: `${Math.max(12, style === 'broadcast' ? leftPad * 0.56 : 16 * scale)}px`,
                paddingRight: `${Math.max(18, topBarHeight * (style === 'broadcast' ? 1.15 : 0.75))}px`,
                borderRadius:
                  style === 'spotlight-pill'
                    ? '9999px'
                    : style === 'glass-card'
                    ? `${Math.round(8 * scale)}px`
                    : undefined,
                clipPath:
                  style === 'broadcast' || style === 'ribbon-tail' || style === 'angled-slash'
                    ? `polygon(0 0, calc(100% - ${Math.round(topBarHeight * 0.58)}px) 0, 100% 100%, 0 100%)`
                    : undefined,
              }}
            >
              <span
                key={cue.songId}
                className="truncate whitespace-nowrap font-semibold tracking-wide"
                style={{
                  fontFamily,
                  fontSize: `${topFontPx}px`,
                  lineHeight: 1.25,
                  color: settings.bannerTopText,
                  opacity: 0.94,
                  animation: transition.songChanged
                    ? `bannerFadeIn ${Math.round(duration * 0.6)}ms ease both`
                    : undefined,
                }}
              >
                {songTitle}
              </span>
            </div>
          </div>
        )}

        {/* TIER 2: MAIN CURRENT LYRIC RIBBON (with optional 3D wrapped ends for royal-plate) */}
        <div className="relative z-10 w-full">
          {/* Subtle 3D ribbon edge curl behind royal-plate (matches Image 2's horizontal band!) */}
          {style === 'royal-plate' && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-2 bottom-0 top-0 w-3 rounded-l-md"
                style={{
                  backgroundImage: `linear-gradient(180deg, ${darkenHex(settings.bannerMainStart, 0.45)} 0%, ${darkenHex(settings.bannerMainStart, 0.65)} 100%)`,
                  transform: 'translateY(4%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 bottom-0 top-0 w-3 rounded-r-md"
                style={{
                  backgroundImage: `linear-gradient(180deg, ${darkenHex(settings.bannerMainEnd, 0.45)} 0%, ${darkenHex(settings.bannerMainEnd, 0.65)} 100%)`,
                  transform: 'translateY(4%)',
                }}
              />
            </>
          )}

          <div
            ref={mainBarRef}
            className="relative flex w-full items-center overflow-hidden"
            style={{
              minHeight: `${mainBarHeight}px`,
              paddingTop: `${mainPadY}px`,
              paddingBottom: `${mainPadY}px`,
              paddingLeft: `${leftPad}px`,
              paddingRight: `${rightPad}px`,
              ...mainBgStyle,
              ...mainOuterShape,
              boxShadow: glassBoxShadow,
              perspective: '900px',
            }}
          >
            {/* Glowing left accent strip for frosted glass-card style */}
            {style === 'glass-card' && settings.bannerShowAccent && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 rounded-r-full"
                style={{
                  top: `${Math.max(6, 12 * scale)}px`,
                  bottom: `${Math.max(6, 12 * scale)}px`,
                  width: `${Math.max(3, 6 * scale)}px`,
                  backgroundColor: settings.bannerAccentColor,
                  boxShadow: `0 0 ${Math.max(8, 18 * scale)}px ${settings.bannerAccentColor}`,
                }}
              />
            )}

            {/* Pixel-exact INNER gold border SVG (inset inside shape, NEVER on outer edge) */}
            {renderInnerBorderSvg()}

            {/* Outgoing current lyric: flips out & disappears */}
            {transition.active && transition.outgoingLines.length > 0 && (
              <div
                key={`out-${animSeq}`}
                className="pointer-events-none absolute inset-y-0 z-10 flex flex-col justify-center"
                style={{
                  left: `${leftPad}px`,
                  right: `${rightPad}px`,
                  alignItems:
                    settings.textAlign === 'center'
                      ? 'center'
                      : settings.textAlign === 'right'
                      ? 'flex-end'
                      : 'flex-start',
                  ...mainTextStyle,
                  animation: outAnim,
                  backfaceVisibility: 'hidden',
                }}
              >
                {transition.outgoingLines.map((line, i) => (
                  <div key={i} className="w-full">
                    {line}
                  </div>
                ))}
              </div>
            )}

            {/* Incoming current lyric */}
            <div
              key={`in-${animSeq}-${cue.cueId}`}
              className="relative z-10 flex w-full flex-col justify-center"
              style={{
                alignItems:
                  settings.textAlign === 'center'
                    ? 'center'
                    : settings.textAlign === 'right'
                    ? 'flex-end'
                    : 'flex-start',
                ...mainTextStyle,
                animation: transition.active ? promoteAnim : undefined,
                backfaceVisibility: 'hidden',
                transformOrigin:
                  settings.textAlign === 'center'
                    ? 'center center'
                    : settings.textAlign === 'right'
                    ? 'right center'
                    : 'left center',
              }}
            >
              {displayLines.map((line, i) => (
                <div key={i} className="w-full">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* TIER 3: NEXT LYRIC PREVIEW RIBBON (optional; hides cleanly on last cue) */}
        {showNext && nextText && (
          <div
            className="relative z-20 inline-flex max-w-[78%]"
            style={{
              marginTop: style === 'broadcast' ? `-${nextOverlap}px` : `${Math.max(3, 6 * scale)}px`,
              marginLeft:
                style === 'broadcast'
                  ? `${Math.max(10, leftPad * 0.2)}px`
                  : style === 'spotlight-pill'
                  ? `${Math.max(12, pillRadius * 0.55)}px`
                  : `${Math.max(6, 12 * scale)}px`,
            }}
          >
            <div
              className="inline-flex w-full items-center overflow-hidden"
              style={{
                backgroundColor: settings.bannerNextBg,
                height: `${nextBarHeight}px`,
                minWidth: '32%',
                paddingLeft: `${Math.max(14, style === 'broadcast' ? leftPad * 0.62 : 16 * scale)}px`,
                paddingRight: `${Math.max(22, nextBarHeight * (style === 'broadcast' ? 1.35 : 0.85))}px`,
                borderRadius:
                  style === 'spotlight-pill'
                    ? '9999px'
                    : style === 'glass-card'
                    ? `${Math.round(8 * scale)}px`
                    : undefined,
                clipPath:
                  style === 'broadcast' || style === 'ribbon-tail' || style === 'angled-slash'
                    ? `polygon(0 0, 100% 0, calc(100% - ${Math.round(nextBarHeight * 0.58)}px) 100%, 0 100%)`
                    : undefined,
                perspective: '800px',
              }}
            >
              <span
                key={`next-${animSeq}-${nextText}`}
                className="truncate whitespace-nowrap font-semibold"
                style={{
                  fontFamily,
                  fontSize: `${nextFontPx}px`,
                  lineHeight: 1.25,
                  color: settings.bannerNextText,
                  opacity: 0.92,
                  letterSpacing: `${settings.letterSpacing * 0.3 * scale}px`,
                  animation: transition.active ? nextInAnim : undefined,
                  backfaceVisibility: 'hidden',
                }}
              >
                {nextText}
              </span>
            </div>
          </div>
        )}

        {/* Signature Left Play Triangle Accent (broadcast style only) */}
        {style === 'broadcast' && settings.bannerShowAccent && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30"
            style={{
              left: `${Math.max(4, 14 * scale)}px`,
              top: `${(showTop && songTitle ? topBarHeight - topOverlap : 0) + (mainBarHeight - accentSize) / 2}px`,
              width: `${accentSize}px`,
              height: `${accentSize}px`,
            }}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="afmBannerTri" x1="0%" y1="10%" x2="100%" y2="80%">
                  <stop offset="0%" stopColor="#09070a" />
                  <stop offset="100%" stopColor={settings.bannerAccentColor} />
                </linearGradient>
              </defs>
              <polygon points="4,8 92,50 4,92" fill="url(#afmBannerTri)" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

function hexToAlpha(hex: string, alpha: number): string {
  const clean = (hex || '#111827').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(17,24,39,${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function darkenHex(hex: string, factor: number): string {
  const clean = (hex || '#7f0917').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#3b070e';
  const r = Math.round(parseInt(full.slice(0, 2), 16) * (1 - factor));
  const g = Math.round(parseInt(full.slice(2, 4), 16) * (1 - factor));
  const b = Math.round(parseInt(full.slice(4, 6), 16) * (1 - factor));
  return `rgb(${r},${g},${b})`;
}

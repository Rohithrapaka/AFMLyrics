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
  // Keep the Next Lyric preview ribbon sleek & readable with the upcoming opening line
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

/**
 * 3-Tier Lower-Third Broadcast Banner modeled after the user's reference:
 *  - Tier 1 (Top angled tab):    Song Name  (subtle, stays completely fixed while lyrics advance)
 *  - Tier 2 (Main rounded bar):  Current Lyric (tall, bold, dominant; flips out & disappears on advance)
 *  - Tier 3 (Bottom angled tab): Next Lyric preview (subtle, flips up, resizes & glides into Tier 2)
 *  - Left decorative pointed triangle accent (customizable color / toggleable)
 *
 * Uses true Canvas text measurement so Telugu conjuncts / ottulu render BIG, BOLD, and crystal clear.
 */
export const BroadcastBanner: React.FC<BroadcastBannerProps> = ({
  cue,
  settings,
  scale,
  textShadow,
  outlineStyle,
}) => {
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

  const fontFamily = `"${settings.fontFamily}", "Noto Sans Telugu", "Inter", sans-serif`;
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
  const accentVirtualReserve = settings.bannerShowAccent ? baseVirtualSize * 1.65 : 44;
  const rightVirtualReserve = 72;
  const mainAvailVirtualW = Math.max(360, boxVirtualW - accentVirtualReserve - rightVirtualReserve);

  const effectiveMainWeight = Math.max(400, settings.fontWeight);

  // Pick crisp, legible line layout for Tier 2 (Current Lyric):
  // - Honors explicit lineMode (1L / 2L / 3L) when selected from toolbar or Layout panel
  // - In Auto (0): 1 short line stays 1 bold dominant line; 1 very long line wraps onto 2 balanced lines;
  //   2-4 line grouped sections keep their natural line breaks so Telugu stays big & readable!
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
    // Multi-line cue (e.g. grouped Pallavi / Charanam): keep natural line structure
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

  // Visual line-height tailored for Telugu vowel signs / ottulu vs Latin
  const mainLineHeight = hasTelugu ? 1.32 : 1.18;
  const lineCount = Math.max(1, displayLines.length);

  // Compute dominant font size for Tier 2 using true Canvas measurement
  const mainVirtualFontPx = useMemo(() => {
    // Give multi-line grouped cues a healthy readable target without overflowing vertically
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

  // Enforce strict visual hierarchy: Title & Next Lyric stay clearly subordinate to Main Lyric!
  const titleAvailVirtualW = Math.max(240, boxVirtualW * 0.62 - accentVirtualReserve * 0.55);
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

  const nextAvailVirtualW = Math.max(260, boxVirtualW * 0.72 - accentVirtualReserve * 0.65);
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

  // Scaled pixel geometry: Tier 2 (Current Lyric) ALWAYS visually dominates Tiers 1 & 3
  const mainFontPx = mainVirtualFontPx * scale;
  const topFontPx = topVirtualFontPx * scale;
  const nextFontPx = nextVirtualFontPx * scale;

  const mainPadY = Math.max(8, (hasTelugu ? 22 : 18) * scale);
  const mainContentHeight = mainFontPx * mainLineHeight * lineCount;
  const minMainBarHeight = Math.max(38, mainVirtualFontPx * 1.72) * scale;
  const mainBarHeight = Math.max(minMainBarHeight, mainContentHeight + mainPadY * 2);

  // Slimmer, quieter top & bottom ribbons so eye locks onto the main middle lyric
  const topBarHeight = Math.max(16, topFontPx * (hasTelugu ? 1.85 : 1.72));
  const nextBarHeight = Math.max(16, nextFontPx * (hasTelugu ? 1.85 : 1.72));
  const topOverlap = Math.max(2, topBarHeight * 0.14);
  const nextOverlap = Math.max(2, nextBarHeight * 0.14);

  // Triangle accent sized harmoniously to the core bar height, cleanly centered inside Tier 2
  const accentSize = Math.min(mainBarHeight * 0.72, Math.max(24, baseVirtualSize * 1.15) * scale);
  const leftPad = (settings.bannerShowAccent ? accentSize * 1.08 + 16 * scale : 28 * scale) + 14 * scale;
  const rightPad = Math.max(18, 52 * scale);

  const barShadow = settings.bannerShadow
    ? `0 ${Math.max(3, 10 * scale)}px ${Math.max(8, 28 * scale)}px rgba(0, 0, 0, 0.58)`
    : 'none';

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

  return (
    <div
      className="relative w-full"
      style={{
        perspective: '1100px',
        transformStyle: 'preserve-3d',
      }}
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
        {/* TIER 1: SONG NAME (subtle slim angled tab — stays fixed while lyrics advance) */}
        <div
          className="relative z-20 inline-flex max-w-[68%]"
          style={{
            marginBottom: `-${topOverlap}px`,
            filter: settings.bannerShadow
              ? `drop-shadow(0 ${Math.max(2, 5 * scale)}px ${Math.max(3, 12 * scale)}px rgba(0,0,0,0.45))`
              : undefined,
          }}
        >
          <div
            className="inline-flex w-full items-center overflow-hidden"
            style={{
              backgroundColor: settings.bannerTopBg,
              height: `${topBarHeight}px`,
              paddingLeft: `${Math.max(12, leftPad * 0.56)}px`,
              paddingRight: `${Math.max(20, topBarHeight * 1.15)}px`,
              clipPath: `polygon(0 0, calc(100% - ${Math.round(topBarHeight * 0.58)}px) 0, 100% 100%, 0 100%)`,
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
                opacity: 0.9,
                animation: transition.songChanged
                  ? `bannerFadeIn ${Math.round(duration * 0.6)}ms ease both`
                  : undefined,
              }}
            >
              {songTitle}
            </span>
          </div>
        </div>

        {/* TIER 2: MAIN CURRENT LYRIC BAR (tall, bold, commanding centerpiece) */}
        <div
          className="relative z-10 flex w-full items-center overflow-hidden"
          style={{
            minHeight: `${mainBarHeight}px`,
            paddingTop: `${mainPadY}px`,
            paddingBottom: `${mainPadY}px`,
            paddingLeft: `${leftPad}px`,
            paddingRight: `${rightPad}px`,
            borderTopRightRadius: `${Math.min(mainBarHeight * 0.44, 68 * scale)}px`,
            borderBottomRightRadius: `${Math.min(mainBarHeight * 0.44, 68 * scale)}px`,
            backgroundImage: `linear-gradient(90deg, ${settings.bannerMainStart} 0%, ${settings.bannerMainEnd} 82%, ${settings.bannerMainEnd} 100%)`,
            boxShadow: barShadow,
            perspective: '900px',
          }}
        >
          {/* Outgoing current lyric: flips out & disappears */}
          {transition.active && transition.outgoingLines.length > 0 && (
            <div
              key={`out-${animSeq}`}
              className="pointer-events-none absolute inset-y-0 flex flex-col justify-center"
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

          {/* Incoming current lyric (promoted from Tier 3: flips up, resizes & dominates Tier 2) */}
          <div
            key={`in-${animSeq}-${cue.cueId}`}
            className="flex w-full flex-col justify-center"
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

        {/* TIER 3: NEXT LYRIC PREVIEW RIBBON (sleek angled tab tucked below main bar; hides cleanly on last cue) */}
        {settings.bannerShowNextBar && nextText && (
          <div
            className="relative z-20 inline-flex max-w-[78%] transition-opacity duration-300"
            style={{
              marginTop: `-${nextOverlap}px`,
              marginLeft: `${Math.max(10, leftPad * 0.2)}px`,
              filter: settings.bannerShadow
                ? `drop-shadow(0 ${Math.max(2, 6 * scale)}px ${Math.max(4, 14 * scale)}px rgba(0,0,0,0.48))`
                : undefined,
            }}
          >
            <div
              className="inline-flex w-full items-center overflow-hidden"
              style={{
                backgroundColor: settings.bannerNextBg,
                height: `${nextBarHeight}px`,
                minWidth: '32%',
                paddingLeft: `${Math.max(14, leftPad * 0.62)}px`,
                paddingRight: `${Math.max(24, nextBarHeight * 1.35)}px`,
                clipPath: `polygon(0 0, 100% 0, calc(100% - ${Math.round(nextBarHeight * 0.58)}px) 100%, 0 100%)`,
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

        {/* Signature Left Pointed Triangle Accent — cleanly centered on Tier 2 */}
        {settings.bannerShowAccent && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30"
            style={{
              left: `${Math.max(4, 14 * scale)}px`,
              top: `${topBarHeight - topOverlap + (mainBarHeight - accentSize) / 2}px`,
              width: `${accentSize}px`,
              height: `${accentSize}px`,
              filter: settings.bannerShadow
                ? `drop-shadow(0 ${Math.max(2, 6 * scale)}px ${Math.max(4, 12 * scale)}px rgba(0,0,0,0.62))`
                : undefined,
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

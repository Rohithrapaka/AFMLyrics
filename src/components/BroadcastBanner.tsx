import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DisplaySettings, LiveCuePayload } from '../types';

interface BroadcastBannerProps {
  cue: LiveCuePayload;
  settings: DisplaySettings;
  scale: number;
  textShadow: string;
  outlineStyle: React.CSSProperties;
}

function flattenForRibbon(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(/\n+/g, '  ·  ').replace(/\s{3,}/g, '  ·  ').trim();
}

function computeFitFontPx(
  text: string,
  baseVirtualPx: number,
  boxWidthPct: number,
  scale: number,
  maxFactor = 1,
  minVirtualPx = 22
): number {
  const virtualPx = baseVirtualPx * maxFactor;
  if (!text) return virtualPx * scale;
  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  const availVirtualW = Math.max(420, (boxWidthPct / 100) * 1920 * 0.8);
  const charFactor = hasTelugu ? 0.66 : 0.56;
  const estPx = availVirtualW / Math.max(text.length * charFactor, 1);
  return Math.max(minVirtualPx, Math.min(virtualPx, estPx)) * scale;
}

/**
 * 3-Tier Lower-Third Broadcast Banner modeled after the user's reference:
 *  - Tier 1 (Top angled tab):    Song Name  (stays completely fixed while lyrics advance)
 *  - Tier 2 (Main rounded bar):  Current Lyric (flips out & disappears on advance)
 *  - Tier 3 (Bottom angled tab): Next Lyric (flips up, resizes & glides into Tier 2 while new Tier 3 flips in)
 *  - Left decorative pointed triangle accent (customizable color / toggleable)
 */
export const BroadcastBanner: React.FC<BroadcastBannerProps> = ({
  cue,
  settings,
  scale,
  textShadow,
  outlineStyle,
}) => {
  const currentText = useMemo(() => flattenForRibbon(cue.text), [cue.text]);
  const nextText = useMemo(() => flattenForRibbon(cue.nextText), [cue.nextText]);
  const songTitle = cue.songTitle || '';

  // Track outgoing vs incoming transition whenever cue changes
  const prevCueRef = useRef<{
    key: string;
    current: string;
    next: string;
    songId: string;
  }>({
    key: `${cue.songId}-${cue.cueId}`,
    current: currentText,
    next: nextText,
    songId: cue.songId,
  });

  const [animSeq, setAnimSeq] = useState(0);
  const [transition, setTransition] = useState<{
    active: boolean;
    outgoingCurrent: string;
    promotedFromNext: string;
    outgoingNext: string;
    songChanged: boolean;
  }>({
    active: false,
    outgoingCurrent: '',
    promotedFromNext: '',
    outgoingNext: '',
    songChanged: false,
  });

  const timerRef = useRef<number | null>(null);
  const duration = Math.max(180, Math.min(1500, settings.transitionDuration || 520));

  useEffect(() => {
    const newKey = `${cue.songId}-${cue.cueId}`;
    const prev = prevCueRef.current;

    if (prev.key !== newKey) {
      const wasPromoted =
        Boolean(prev.next) &&
        prev.next === currentText &&
        prev.songId === cue.songId;

      setTransition({
        active: true,
        outgoingCurrent: prev.current,
        promotedFromNext: wasPromoted ? prev.next : currentText,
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
        current: currentText,
        next: nextText,
        songId: cue.songId,
      };
    } else if (prev.next !== nextText) {
      // Same cue, e.g. user changed format mode so next lyric updated
      prevCueRef.current = { ...prev, next: nextText };
    }
  }, [cue.songId, cue.cueId, currentText, nextText, duration]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Scaled geometry derived from virtual 1920x1080 canvas + user fontSize slider
  const mainBarHeight = Math.max(26, settings.fontSize * 1.62) * scale;
  const topBarHeight = Math.max(16, mainBarHeight * 0.48);
  const nextBarHeight = Math.max(16, mainBarHeight * 0.48);
  const topOverlap = topBarHeight * 0.2;
  const nextOverlap = nextBarHeight * 0.22;
  const accentSize = mainBarHeight * 0.96;
  const leftPad = (settings.bannerShowAccent ? accentSize * 1.18 : 28 * scale) + 18 * scale;
  const rightPad = Math.max(16, 48 * scale);

  const topFontPx = computeFitFontPx(songTitle, settings.fontSize, settings.boxWidth, scale, 0.4, 15);
  const mainFontPx = computeFitFontPx(currentText, settings.fontSize, settings.boxWidth, scale, 0.88, 22);
  const nextFontPx = computeFitFontPx(
    nextText || ' ',
    settings.fontSize,
    settings.boxWidth,
    scale,
    0.38,
    14
  );

  // Subtle shadow on the ribbons themselves for depth over live camera feeds
  const barShadow = settings.bannerShadow
    ? `0 ${Math.max(3, 10 * scale)}px ${Math.max(8, 28 * scale)}px rgba(0, 0, 0, 0.58)`
    : 'none';

  const animStyle = settings.bannerAnimStyle;

  // CSS animation names based on selected style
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

  const fontFamily = `"${settings.fontFamily}", "Noto Sans Telugu", "Inter", sans-serif`;

  const mainTextStyle: React.CSSProperties = {
    fontFamily,
    fontWeight: settings.fontWeight,
    fontSize: `${mainFontPx}px`,
    color: settings.bannerMainText,
    letterSpacing: `${settings.letterSpacing * scale}px`,
    wordSpacing: `${settings.wordSpacing * scale}px`,
    textTransform: settings.uppercase ? 'uppercase' : 'none',
    textShadow: textShadow || 'none',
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
      {/* Dynamic CSS custom property so the promoted Next->Current text glides exact vertical distance */}
      <div
        className="relative flex w-full flex-col items-start"
        style={
          {
            '--promote-y': `${mainBarHeight * 0.72}px`,
            '--promote-scale': '0.58',
          } as React.CSSProperties
        }
      >
        {/* TIER 1: SONG NAME (stays rock-solid steady while lyrics advance) */}
        <div
          className="relative z-20 inline-flex max-w-[76%]"
          style={{
            marginBottom: `-${topOverlap}px`,
            filter: settings.bannerShadow
              ? `drop-shadow(0 ${Math.max(2, 6 * scale)}px ${Math.max(4, 14 * scale)}px rgba(0,0,0,0.48))`
              : undefined,
          }}
        >
          <div
            className="inline-flex w-full items-center overflow-hidden"
            style={{
              backgroundColor: settings.bannerTopBg,
              height: `${topBarHeight}px`,
              paddingLeft: `${Math.max(12, leftPad * 0.65)}px`,
              paddingRight: `${Math.max(22, topBarHeight * 1.15)}px`,
              clipPath: `polygon(0 0, calc(100% - ${Math.round(topBarHeight * 0.62)}px) 0, 100% 100%, 0 100%)`,
            }}
          >
            <span
              key={cue.songId}
              className="truncate whitespace-nowrap font-bold tracking-wide"
              style={{
                fontFamily,
                fontSize: `${topFontPx}px`,
                color: settings.bannerTopText,
                animation: transition.songChanged
                  ? `bannerFadeIn ${Math.round(duration * 0.6)}ms ease both`
                  : undefined,
              }}
            >
              {songTitle}
            </span>
          </div>
        </div>

        {/* TIER 2: MAIN CURRENT LYRIC BAR (wide crimson-to-black gradient with rounded right end) */}
        <div
          className="relative z-10 flex w-full items-center overflow-hidden"
          style={{
            height: `${mainBarHeight}px`,
            borderTopRightRadius: `${mainBarHeight * 0.42}px`,
            borderBottomRightRadius: `${mainBarHeight * 0.42}px`,
            backgroundImage: `linear-gradient(90deg, ${settings.bannerMainStart} 0%, ${settings.bannerMainEnd} 78%, ${settings.bannerMainEnd} 100%)`,
            boxShadow: barShadow,
            paddingLeft: `${leftPad}px`,
            paddingRight: `${rightPad}px`,
            perspective: '900px',
          }}
        >
          {/* Outgoing current lyric: flips out & disappears */}
          {transition.active && transition.outgoingCurrent && (
            <div
              key={`out-${animSeq}`}
              className="pointer-events-none absolute inset-y-0 right-0 flex items-center truncate whitespace-nowrap"
              style={{
                left: `${leftPad}px`,
                right: `${rightPad}px`,
                justifyContent:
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
              {transition.outgoingCurrent}
            </div>
          )}

          {/* Incoming current lyric (promoted from Tier 3: flips up, resizes & settles in Tier 2) */}
          <div
            key={`in-${animSeq}-${cue.cueId}`}
            className="flex w-full items-center truncate whitespace-nowrap"
            style={{
              justifyContent:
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
            {currentText}
          </div>
        </div>

        {/* TIER 3: NEXT LYRIC PREVIEW RIBBON (angled right edge tucked beneath main bar) */}
        {settings.bannerShowNextBar && (
          <div
            className="relative z-20 inline-flex max-w-[84%] transition-opacity duration-300"
            style={{
              marginTop: `-${nextOverlap}px`,
              marginLeft: `${Math.max(10, leftPad * 0.25)}px`,
              opacity: nextText ? 1 : 0.35,
              filter: settings.bannerShadow
                ? `drop-shadow(0 ${Math.max(2, 7 * scale)}px ${Math.max(5, 16 * scale)}px rgba(0,0,0,0.52))`
                : undefined,
            }}
          >
            <div
              className="inline-flex w-full items-center overflow-hidden"
              style={{
                backgroundColor: settings.bannerNextBg,
                height: `${nextBarHeight}px`,
                minWidth: nextText ? '38%' : '26%',
                paddingLeft: `${Math.max(14, leftPad * 0.72)}px`,
                paddingRight: `${Math.max(28, nextBarHeight * 1.45)}px`,
                clipPath: `polygon(0 0, 100% 0, calc(100% - ${Math.round(nextBarHeight * 0.62)}px) 100%, 0 100%)`,
                perspective: '800px',
              }}
            >
              {/* New Next lyric flips in smoothly */}
              <span
                key={`next-${animSeq}-${nextText}`}
                className="truncate whitespace-nowrap font-semibold"
                style={{
                  fontFamily,
                  fontSize: `${nextFontPx}px`,
                  color: settings.bannerNextText,
                  letterSpacing: `${settings.letterSpacing * 0.4 * scale}px`,
                  animation: transition.active ? nextInAnim : undefined,
                  backfaceVisibility: 'hidden',
                }}
              >
                {nextText || ' '}
              </span>
            </div>
          </div>
        )}

        {/* Signature Left Pointed Triangle Accent (matches reference image 1) */}
        {settings.bannerShowAccent && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30"
            style={{
              left: `${Math.max(2, 10 * scale)}px`,
              top: `${topBarHeight - topOverlap + mainBarHeight * 0.16}px`,
              width: `${accentSize}px`,
              height: `${accentSize}px`,
              filter: settings.bannerShadow
                ? `drop-shadow(0 ${Math.max(2, 6 * scale)}px ${Math.max(4, 14 * scale)}px rgba(0,0,0,0.65))`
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
              <polygon
                points="4,8 92,50 4,92"
                fill="url(#afmBannerTri)"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

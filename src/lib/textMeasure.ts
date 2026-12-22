let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvas) {
    measureCanvas = document.createElement('canvas');
  }
  return measureCanvas.getContext('2d');
}

/**
 * Counts approximate visual glyph clusters (ignoring zero-width combining marks
 * like Telugu matras/virama so fallback estimation doesn't crush Telugu text).
 */
export function countVisualChars(text: string): number {
  const stripped = text.replace(
    /[\u0C00-\u0C04\u0C3E-\u0C4D\u0C55-\u0C56\u0C62-\u0C63\u200B-\u200D\uFEFF]/g,
    ''
  );
  return Math.max(1, stripped.length);
}

/**
 * Accurately measures rendered pixel width of text at a given font size using
 * an offscreen Canvas 2D context (handles Telugu conjuncts / ottulu properly).
 */
export function measureTextPx(
  text: string,
  fontSizePx: number,
  fontFamily: string,
  fontWeight: number | string = 700,
  letterSpacingPx = 0
): number {
  if (!text) return 0;
  const ctx = getMeasureCtx();
  if (!ctx) {
    const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
    return countVisualChars(text) * fontSizePx * (hasTelugu ? 0.62 : 0.56);
  }
  ctx.font = `${fontWeight} ${fontSizePx}px ${fontFamily}`;
  const metrics = ctx.measureText(text);
  const extraSpacing = Math.max(0, text.length - 1) * letterSpacingPx;
  return metrics.width + extraSpacing;
}

/**
 * Wraps a single long string into at most `maxLines` balanced lines so long
 * Telugu phrases stay large and legible instead of shrinking to tiny text.
 */
export function wrapBalancedLines(text: string, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 1) return clean ? [clean] : [];

  const words = clean.split(' ');
  if (words.length <= 1) return [clean];

  const targetCount = Math.min(maxLines, words.length);
  const targetChars = clean.length / targetCount;
  const lines: string[] = [];
  let bucket: string[] = [];
  let bucketLen = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const remainingWords = words.length - i;
    const remainingLines = targetCount - lines.length;
    const projected = bucketLen === 0 ? word.length : bucketLen + 1 + word.length;

    if (
      remainingLines > 1 &&
      bucket.length > 0 &&
      (projected > targetChars * 1.1 || remainingWords === remainingLines)
    ) {
      lines.push(bucket.join(' '));
      bucket = [word];
      bucketLen = word.length;
    } else {
      bucket.push(word);
      bucketLen = projected;
    }
  }
  if (bucket.length > 0) lines.push(bucket.join(' '));
  return lines;
}

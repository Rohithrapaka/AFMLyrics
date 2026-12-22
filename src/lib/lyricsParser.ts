import { FormatMode, LyricCue } from '../types';

/**
 * Matches common English & Telugu worship song section headers such as:
 * - Pallavi / Anupallavi / Charanam / Charanam 1 / Ch 1 / C1
 * - Verse 1 / Verse / V1 / Chorus / Pre-Chorus / Bridge / Intro / Outro / Tag / Ending / Refrain
 * - పల్లవి / అనుపల్లవి / చరణం / చరణం 1 / కోరస్
 * Supports optional brackets `[]`, parens `()`, or trailing colon `:`.
 */
const SECTION_HEADER_RE =
  /^\s*[\[\(\{]?\s*((?:pre[\s-]?chorus|post[\s-]?chorus|anupallavi|pallavi|charanam|charan|chorus|verse|bridge|refrain|intro|outro|interlude|ending|stanza|hook|coda|tag|v|ch|c|పల్లవి|అనుపల్లవి|చరణం|చరణము|కోరస్|బ్రిడ్జ్|ముగింపు)(?:\s*[-#:.]?\s*(?:\d+|[IVX]+))?(?:\s*[x×]\s*\d+)?)\s*[\]\)\}]?\s*:?\s*$/i;

export function detectSectionHeader(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 36) return null;

  const match = trimmed.match(SECTION_HEADER_RE);
  if (match) {
    return match[1].trim().replace(/\s+/g, ' ');
  }

  // Also treat short explicit bracketed labels like [Chorus x2] or (Stanza 3)
  if (/^\[[^\]\n]{1,28}\]$/.test(trimmed)) {
    return trimmed.slice(1, -1).trim();
  }

  return null;
}

export interface ParsedSection {
  label: string | null;
  lines: string[];
}

export function parseSections(rawLyrics: string): ParsedSection[] {
  const rawLines = rawLyrics.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const sections: ParsedSection[] = [];
  let currentLabel: string | null = null;
  let currentLines: string[] = [];

  const flush = () => {
    if (currentLines.length > 0) {
      sections.push({ label: currentLabel, lines: [...currentLines] });
      currentLines = [];
    }
  };

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      // Blank line starts a new unlabelled stanza/group if lines were accumulated
      if (currentLines.length > 0) {
        flush();
        currentLabel = null;
      }
      continue;
    }

    const header = detectSectionHeader(trimmed);
    if (header) {
      flush();
      currentLabel = header;
      continue;
    }

    currentLines.push(trimmed);
  }

  flush();
  return sections;
}

/**
 * Returns true if the pasted lyrics explicitly contain section headers
 * (e.g., Verse 1, Charanam 1, Pallavi, Chorus, చరణం 1).
 */
export function hasExplicitHeaders(rawLyrics: string): boolean {
  const lines = rawLyrics.replace(/\r\n/g, '\n').split('\n');
  return lines.some((l) => detectSectionHeader(l) !== null);
}

/**
 * Converts raw song lyrics into clickable presentation cues based on format mode:
 * - 'grouped': groups lines by section header (Pallavi / Charanam / Verse) or blank-line block
 * - 'line': every single non-empty line is its own separate cue
 * - 'two': pairs of 2 lines per cue inside each section
 * - 'custom': N lines per cue inside each section
 */
export function buildCues(
  rawLyrics: string,
  mode: FormatMode,
  customLinesPerSlide = 4
): LyricCue[] {
  const sections = parseSections(rawLyrics);
  const cues: LyricCue[] = [];
  let counter = 0;

  sections.forEach((section, sectionIndex) => {
    if (mode === 'grouped') {
      counter += 1;
      cues.push({
        id: `cue-grouped-${sectionIndex}-${counter}`,
        sectionLabel: section.label,
        sectionIndex,
        lines: section.lines,
        text: section.lines.join('\n'),
      });
      return;
    }

    const chunkSize =
      mode === 'line' ? 1 : mode === 'two' ? 2 : Math.max(1, Math.min(12, customLinesPerSlide));

    for (let i = 0; i < section.lines.length; i += chunkSize) {
      const slice = section.lines.slice(i, i + chunkSize);
      counter += 1;
      cues.push({
        id: `cue-${mode}${mode === 'custom' ? chunkSize : ''}-${sectionIndex}-${counter}`,
        sectionLabel: section.label,
        sectionIndex,
        lines: slice,
        text: slice.join('\n'),
      });
    }
  });

  return cues;
}

/**
 * Balances text into N visual lines when user selects 1 / 2 / 3 line mode.
 * If lineMode === 0 (auto), returns original line breaks as-is.
 */
export function formatLinesForMode(rawText: string, lineMode: 0 | 1 | 2 | 3): string {
  if (lineMode === 0) return rawText;

  const flat = rawText.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!flat) return '';

  if (lineMode === 1) {
    return flat;
  }

  const words = flat.split(' ');
  if (words.length <= lineMode) {
    return words.join('\n');
  }

  const totalChars = flat.length;
  const target = totalChars / lineMode;
  const lines: string[] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const remainingWords = words.length - i;
    const remainingLines = lineMode - lines.length;

    const projected = currentLen === 0 ? word.length : currentLen + 1 + word.length;
    const shouldBreak =
      remainingLines > 1 &&
      current.length > 0 &&
      (projected > target * 1.08 || remainingWords === remainingLines);

    if (shouldBreak) {
      lines.push(current.join(' '));
      current = [word];
      currentLen = word.length;
    } else {
      current.push(word);
      currentLen = projected;
    }
  }

  if (current.length > 0) {
    lines.push(current.join(' '));
  }

  return lines.join('\n');
}

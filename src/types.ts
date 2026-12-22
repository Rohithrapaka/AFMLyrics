export type SongLanguage = 'Telugu' | 'English' | 'Bilingual' | 'Hindi' | 'Other';

export type FormatMode = 'grouped' | 'line' | 'two' | 'custom';

export interface Song {
  id: string;
  title: string;
  singers: string;
  language: SongLanguage;
  lyrics: string;
  preferredFormat?: FormatMode;
  customLinesPerSlide?: number;
  createdAt: number;
  updatedAt: number;
}

export interface LyricCue {
  id: string;
  sectionLabel: string | null;
  sectionIndex: number;
  lines: string[];
  text: string;
}

export type DisplayMode = 'classic' | 'banner';
export type TextAlign = 'left' | 'center' | 'right';
export type FontWeight = 300 | 400 | 500 | 600 | 700 | 800;
export type BackgroundType = 'solid' | 'gradient' | 'image' | 'transparent';
export type GradientDirection = 'to bottom' | 'to right' | '135deg';
export type TransitionType = 'fade' | 'slide-up' | 'crossfade' | 'none';
export type BannerAnimStyle = 'flip' | 'slide' | 'fade';
export type LineMode = 0 | 1 | 2 | 3; // 0 = auto wrap, 1/2/3 = target lines

export interface DisplaySettings {
  // Display Layout Mode
  displayMode: DisplayMode;

  // Typography
  fontFamily: string;
  fontSize: number; // px at 1920x1080 virtual canvas
  autoScale: boolean;
  fontWeight: FontWeight;
  textColor: string;
  lineHeight: number;
  letterSpacing: number; // px at 1920x1080
  wordSpacing: number; // px at 1920x1080
  textAlign: TextAlign;
  uppercase: boolean;

  // Text Drop Shadow (Drop Effect)
  dropShadow: boolean;
  shadowColor: string;
  shadowOffsetY: number; // px at 1920x1080
  shadowBlur: number; // px at 1920x1080
  shadowOpacity: number; // 0..1

  // Text Glow Effect
  textGlow: boolean;
  glowColor: string;
  glowIntensity: number; // px blur at 1920x1080

  // Text Outline
  textOutline: boolean;
  outlineWidth: number;
  outlineColor: string;

  // Optional metadata overlay (Classic mode)
  showTitle: boolean;
  showSectionLabel: boolean;
  metaOpacity: number;
  metaSize: number; // 0 = auto

  // Lower Third Broadcast Banner settings (Banner mode)
  bannerTopBg: string;
  bannerTopText: string;
  bannerMainStart: string;
  bannerMainEnd: string;
  bannerMainText: string;
  bannerNextBg: string;
  bannerNextText: string;
  bannerShowAccent: boolean;
  bannerAccentColor: string;
  bannerShadow: boolean;
  bannerAnimStyle: BannerAnimStyle;
  bannerShowNextBar: boolean;

  // Spatial layout (controlled from BOTH admin & direct manipulation on /display)
  boxX: number; // center X % (0..100)
  boxY: number; // center Y % (0..100)
  boxWidth: number; // % width (15..100)
  lineMode: LineMode; // 0=auto, 1=single line, 2=2 lines, 3=3 lines
  lockDisplay: boolean; // disables drag/hover handles on /display

  // Background
  backgroundType: BackgroundType;
  bgColor: string;
  gradStart: string;
  gradEnd: string;
  gradDirection: GradientDirection;
  bgImage: string;

  // Animation
  transitionType: TransitionType;
  transitionDuration: number; // ms
}

export interface LiveCuePayload {
  songId: string;
  songTitle: string;
  singers: string;
  language: SongLanguage;
  cueId: string;
  cueIndex: number;
  totalCues: number;
  sectionLabel: string | null;
  text: string;
  lines: string[];
  nextText?: string | null;
  nextSectionLabel?: string | null;
}

export interface PresentationState {
  bootId?: string;
  isLive: boolean;
  activeCue: LiveCuePayload | null;
  settings: DisplaySettings;
  revision: number;
  updatedAt: number;
}

export const BANNER_THEMES = [
  {
    id: 'crimson',
    name: 'Crimson TV',
    bannerTopBg: '#c8c4d1',
    bannerTopText: '#141418',
    bannerMainStart: '#b8173c',
    bannerMainEnd: '#080608',
    bannerMainText: '#ffffff',
    bannerNextBg: '#c4c0cc',
    bannerNextText: '#1a1a22',
    bannerAccentColor: '#9e1030',
  },
  {
    id: 'royal',
    name: 'Royal Blue',
    bannerTopBg: '#e2e8f0',
    bannerTopText: '#0f172a',
    bannerMainStart: '#1d4ed8',
    bannerMainEnd: '#090d1a',
    bannerMainText: '#ffffff',
    bannerNextBg: '#cbd5e1',
    bannerNextText: '#0f172a',
    bannerAccentColor: '#2563eb',
  },
  {
    id: 'amber',
    name: 'Worship Gold',
    bannerTopBg: '#f5e6c8',
    bannerTopText: '#1c1917',
    bannerMainStart: '#b45309',
    bannerMainEnd: '#09090b',
    bannerMainText: '#ffffff',
    bannerNextBg: '#e5d4b1',
    bannerNextText: '#1c1917',
    bannerAccentColor: '#d97706',
  },
  {
    id: 'emerald',
    name: 'Emerald Grace',
    bannerTopBg: '#d1fae5',
    bannerTopText: '#064e3b',
    bannerMainStart: '#047857',
    bannerMainEnd: '#06120e',
    bannerMainText: '#ffffff',
    bannerNextBg: '#cbd5e1',
    bannerNextText: '#0f172a',
    bannerAccentColor: '#059669',
  },
  {
    id: 'purple',
    name: 'Royal Violet',
    bannerTopBg: '#ede9fe',
    bannerTopText: '#2e1065',
    bannerMainStart: '#6d28d9',
    bannerMainEnd: '#0c0814',
    bannerMainText: '#ffffff',
    bannerNextBg: '#ddd6fe',
    bannerNextText: '#1e1b4b',
    bannerAccentColor: '#7c3aed',
  },
  {
    id: 'midnight',
    name: 'Obsidian Clean',
    bannerTopBg: '#f4f4f5',
    bannerTopText: '#09090b',
    bannerMainStart: '#27272a',
    bannerMainEnd: '#09090b',
    bannerMainText: '#ffffff',
    bannerNextBg: '#d4d4d8',
    bannerNextText: '#18181b',
    bannerAccentColor: '#f59e0b',
  },
] as const;

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  displayMode: 'classic',

  fontFamily: 'Noto Sans Telugu',
  fontSize: 64,
  autoScale: true,
  fontWeight: 700,
  textColor: '#ffffff',
  lineHeight: 1.38,
  letterSpacing: 0,
  wordSpacing: 0,
  textAlign: 'center',
  uppercase: false,

  dropShadow: true,
  shadowColor: '#000000',
  shadowOffsetY: 5,
  shadowBlur: 18,
  shadowOpacity: 0.85,

  textGlow: false,
  glowColor: '#f59e0b',
  glowIntensity: 18,

  textOutline: false,
  outlineWidth: 2,
  outlineColor: '#000000',

  showTitle: false,
  showSectionLabel: false,
  metaOpacity: 0.72,
  metaSize: 0,

  bannerTopBg: '#c8c4d1',
  bannerTopText: '#141418',
  bannerMainStart: '#b8173c',
  bannerMainEnd: '#080608',
  bannerMainText: '#ffffff',
  bannerNextBg: '#c4c0cc',
  bannerNextText: '#1a1a22',
  bannerShowAccent: true,
  bannerAccentColor: '#9e1030',
  bannerShadow: true,
  bannerAnimStyle: 'flip',
  bannerShowNextBar: true,

  boxX: 50,
  boxY: 50,
  boxWidth: 86,
  lineMode: 0,
  lockDisplay: false,

  backgroundType: 'solid',
  bgColor: '#000000',
  gradStart: '#09090b',
  gradEnd: '#1e1b2e',
  gradDirection: 'to bottom',
  bgImage: '',

  transitionType: 'fade',
  transitionDuration: 520,
};

export const DEFAULT_PRESENTATION_STATE: PresentationState = {
  isLive: false,
  activeCue: null,
  settings: DEFAULT_DISPLAY_SETTINGS,
  revision: 0,
  updatedAt: Date.now(),
};

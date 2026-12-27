export type SongLanguage = 'Telugu' | 'English' | 'Bilingual' | 'Hindi' | 'Other';

export type FormatMode = 'grouped' | 'line' | 'two' | 'custom';

export interface Song {
  id: string;
  title: string;
  singers: string;
  language: SongLanguage;
  songDate?: string; // YYYY-MM-DD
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
export type BannerStyle =
  | 'broadcast'
  | 'ribbon-tail'
  | 'royal-plate'
  | 'angled-slash'
  | 'glass-card'
  | 'spotlight-pill';
export type BannerBorderStyle = 'solid' | 'dashed' | 'double';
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

  // Banner / Ribbon Design settings (Banner mode)
  bannerStyle: BannerStyle;
  bannerShowTopBar: boolean;
  bannerShowNextBar: boolean;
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

  // Inner Gold Border & Satin Ribbon Texture (inset inside shape, NOT edge border)
  bannerInnerBorder: boolean;
  bannerBorderColor: string;
  bannerBorderInset: number; // px at 1920x1080
  bannerBorderWidth: number; // px at 1920x1080
  bannerBorderStyle: BannerBorderStyle;
  bannerShowTexture: boolean;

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
  singerControlEnabled?: boolean;
  settings: DisplaySettings;
  revision: number;
  updatedAt: number;
}

export interface BannerThemePreset {
  id: string;
  name: string;
  subtitle: string;
  bannerStyle: BannerStyle;
  bannerShowTopBar: boolean;
  bannerShowNextBar: boolean;
  bannerTopBg: string;
  bannerTopText: string;
  bannerMainStart: string;
  bannerMainEnd: string;
  bannerMainText: string;
  bannerNextBg: string;
  bannerNextText: string;
  bannerShowAccent: boolean;
  bannerAccentColor: string;
  bannerInnerBorder: boolean;
  bannerBorderColor: string;
  bannerBorderInset: number;
  bannerBorderWidth: number;
  bannerBorderStyle: BannerBorderStyle;
  bannerShowTexture: boolean;
  bannerShadow: boolean;
  recommendedX?: number;
  recommendedY?: number;
  recommendedWidth?: number;
  recommendedAlign?: TextAlign;
}

export const BANNER_THEMES: BannerThemePreset[] = [
  {
    id: 'crimson-satin-gold',
    name: 'Crimson Satin',
    subtitle: 'Current only · Gold stitched ribbon',
    bannerStyle: 'ribbon-tail',
    bannerShowTopBar: false,
    bannerShowNextBar: false,
    bannerTopBg: '#f6e7c1',
    bannerTopText: '#3b0a12',
    bannerMainStart: '#c41225',
    bannerMainEnd: '#7f0917',
    bannerMainText: '#ffffff',
    bannerNextBg: '#f0e2be',
    bannerNextText: '#3b0a12',
    bannerShowAccent: false,
    bannerAccentColor: '#f5c84c',
    bannerInnerBorder: true,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 10,
    bannerBorderWidth: 2.5,
    bannerBorderStyle: 'dashed',
    bannerShowTexture: true,
    bannerShadow: true,
    recommendedX: 46,
    recommendedY: 82,
    recommendedWidth: 84,
    recommendedAlign: 'center',
  },
  {
    id: 'royal-velvet-gold',
    name: 'Royal Velvet',
    subtitle: 'Current only · Double gold frame',
    bannerStyle: 'royal-plate',
    bannerShowTopBar: false,
    bannerShowNextBar: false,
    bannerTopBg: '#f7e5b4',
    bannerTopText: '#2c070d',
    bannerMainStart: '#991b2b',
    bannerMainEnd: '#5b0b16',
    bannerMainText: '#fffdf7',
    bannerNextBg: '#ebd6a0',
    bannerNextText: '#2c070d',
    bannerShowAccent: false,
    bannerAccentColor: '#eab308',
    bannerInnerBorder: true,
    bannerBorderColor: '#f3c653',
    bannerBorderInset: 10,
    bannerBorderWidth: 2.5,
    bannerBorderStyle: 'double',
    bannerShowTexture: true,
    bannerShadow: true,
    recommendedX: 50,
    recommendedY: 83,
    recommendedWidth: 86,
    recommendedAlign: 'center',
  },
  {
    id: 'midnight-gold-ribbon',
    name: 'Midnight Ribbon',
    subtitle: 'Current only · Navy & solid gold',
    bannerStyle: 'ribbon-tail',
    bannerShowTopBar: false,
    bannerShowNextBar: false,
    bannerTopBg: '#e2e8f0',
    bannerTopText: '#0f172a',
    bannerMainStart: '#172554',
    bannerMainEnd: '#0b1120',
    bannerMainText: '#ffffff',
    bannerNextBg: '#cbd5e1',
    bannerNextText: '#0f172a',
    bannerShowAccent: false,
    bannerAccentColor: '#f5c84c',
    bannerInnerBorder: true,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 10,
    bannerBorderWidth: 2.5,
    bannerBorderStyle: 'solid',
    bannerShowTexture: true,
    bannerShadow: true,
    recommendedX: 46,
    recommendedY: 82,
    recommendedWidth: 84,
    recommendedAlign: 'center',
  },
  {
    id: 'emerald-gold-slash',
    name: 'Emerald Slash',
    subtitle: 'Current only · Angled gold slash',
    bannerStyle: 'angled-slash',
    bannerShowTopBar: false,
    bannerShowNextBar: false,
    bannerTopBg: '#d1fae5',
    bannerTopText: '#064e3b',
    bannerMainStart: '#047857',
    bannerMainEnd: '#022c22',
    bannerMainText: '#ffffff',
    bannerNextBg: '#a7f3d0',
    bannerNextText: '#064e3b',
    bannerShowAccent: false,
    bannerAccentColor: '#f5c84c',
    bannerInnerBorder: true,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 9,
    bannerBorderWidth: 2.5,
    bannerBorderStyle: 'solid',
    bannerShowTexture: true,
    bannerShadow: true,
    recommendedX: 50,
    recommendedY: 82,
    recommendedWidth: 82,
    recommendedAlign: 'center',
  },
  {
    id: 'obsidian-gold-plate',
    name: 'Obsidian Gold',
    subtitle: 'Current only · Black & double gold',
    bannerStyle: 'royal-plate',
    bannerShowTopBar: false,
    bannerShowNextBar: false,
    bannerTopBg: '#f4f4f5',
    bannerTopText: '#09090b',
    bannerMainStart: '#18181b',
    bannerMainEnd: '#09090b',
    bannerMainText: '#ffffff',
    bannerNextBg: '#d4d4d8',
    bannerNextText: '#18181b',
    bannerShowAccent: false,
    bannerAccentColor: '#f5c84c',
    bannerInnerBorder: true,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 10,
    bannerBorderWidth: 2.5,
    bannerBorderStyle: 'double',
    bannerShowTexture: false,
    bannerShadow: true,
    recommendedX: 50,
    recommendedY: 83,
    recommendedWidth: 86,
    recommendedAlign: 'center',
  },
  {
    id: 'obsidian-glass',
    name: 'Frosted Glass',
    subtitle: 'Current + Title · Modern blur',
    bannerStyle: 'glass-card',
    bannerShowTopBar: true,
    bannerShowNextBar: false,
    bannerTopBg: '#f5c84c',
    bannerTopText: '#14110b',
    bannerMainStart: '#111827',
    bannerMainEnd: '#09090b',
    bannerMainText: '#ffffff',
    bannerNextBg: '#1f2937',
    bannerNextText: '#e5e7eb',
    bannerShowAccent: true,
    bannerAccentColor: '#f5c84c',
    bannerInnerBorder: true,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 8,
    bannerBorderWidth: 1.5,
    bannerBorderStyle: 'solid',
    bannerShowTexture: false,
    bannerShadow: true,
    recommendedX: 50,
    recommendedY: 82,
    recommendedWidth: 82,
    recommendedAlign: 'left',
  },
  {
    id: 'rose-spotlight',
    name: 'Rose Spotlight',
    subtitle: 'Current only · Soft capsule',
    bannerStyle: 'spotlight-pill',
    bannerShowTopBar: false,
    bannerShowNextBar: false,
    bannerTopBg: '#fce7f3',
    bannerTopText: '#500724',
    bannerMainStart: '#881337',
    bannerMainEnd: '#2e1065',
    bannerMainText: '#ffffff',
    bannerNextBg: '#f5d0fe',
    bannerNextText: '#4a044e',
    bannerShowAccent: false,
    bannerAccentColor: '#fbcfe8',
    bannerInnerBorder: true,
    bannerBorderColor: '#f8d5a3',
    bannerBorderInset: 9,
    bannerBorderWidth: 2,
    bannerBorderStyle: 'solid',
    bannerShowTexture: false,
    bannerShadow: true,
    recommendedX: 50,
    recommendedY: 83,
    recommendedWidth: 80,
    recommendedAlign: 'center',
  },
  {
    id: 'crimson',
    name: 'Crimson TV',
    subtitle: '3-Tier · Song + Current + Next',
    bannerStyle: 'broadcast',
    bannerShowTopBar: true,
    bannerShowNextBar: true,
    bannerTopBg: '#c8c4d1',
    bannerTopText: '#141418',
    bannerMainStart: '#b8173c',
    bannerMainEnd: '#080608',
    bannerMainText: '#ffffff',
    bannerNextBg: '#c4c0cc',
    bannerNextText: '#1a1a22',
    bannerShowAccent: true,
    bannerAccentColor: '#9e1030',
    bannerInnerBorder: false,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 8,
    bannerBorderWidth: 2,
    bannerBorderStyle: 'solid',
    bannerShowTexture: false,
    bannerShadow: true,
    recommendedX: 46,
    recommendedY: 80,
    recommendedWidth: 86,
    recommendedAlign: 'left',
  },
  {
    id: 'royal',
    name: 'Royal Blue TV',
    subtitle: '3-Tier · Blue broadcast',
    bannerStyle: 'broadcast',
    bannerShowTopBar: true,
    bannerShowNextBar: true,
    bannerTopBg: '#e2e8f0',
    bannerTopText: '#0f172a',
    bannerMainStart: '#1d4ed8',
    bannerMainEnd: '#090d1a',
    bannerMainText: '#ffffff',
    bannerNextBg: '#cbd5e1',
    bannerNextText: '#0f172a',
    bannerShowAccent: true,
    bannerAccentColor: '#2563eb',
    bannerInnerBorder: false,
    bannerBorderColor: '#f5c84c',
    bannerBorderInset: 8,
    bannerBorderWidth: 2,
    bannerBorderStyle: 'solid',
    bannerShowTexture: false,
    bannerShadow: true,
    recommendedX: 46,
    recommendedY: 80,
    recommendedWidth: 86,
    recommendedAlign: 'left',
  },
  {
    id: 'amber',
    name: 'Worship Gold TV',
    subtitle: '3-Tier · Warm amber broadcast',
    bannerStyle: 'broadcast',
    bannerShowTopBar: true,
    bannerShowNextBar: true,
    bannerTopBg: '#f5e6c8',
    bannerTopText: '#1c1917',
    bannerMainStart: '#b45309',
    bannerMainEnd: '#09090b',
    bannerMainText: '#ffffff',
    bannerNextBg: '#e5d4b1',
    bannerNextText: '#1c1917',
    bannerShowAccent: true,
    bannerAccentColor: '#d97706',
    bannerInnerBorder: false,
    bannerBorderColor: '#fde68a',
    bannerBorderInset: 8,
    bannerBorderWidth: 2,
    bannerBorderStyle: 'solid',
    bannerShowTexture: false,
    bannerShadow: true,
    recommendedX: 46,
    recommendedY: 80,
    recommendedWidth: 86,
    recommendedAlign: 'left',
  },
];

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

  bannerStyle: 'broadcast',
  bannerShowTopBar: true,
  bannerShowNextBar: true,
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

  bannerInnerBorder: false,
  bannerBorderColor: '#f5c84c',
  bannerBorderInset: 10,
  bannerBorderWidth: 2.5,
  bannerBorderStyle: 'solid',
  bannerShowTexture: true,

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
  singerControlEnabled: true,
  settings: DEFAULT_DISPLAY_SETTINGS,
  revision: 0,
  updatedAt: Date.now(),
};

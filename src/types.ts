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

export type TextAlign = 'left' | 'center' | 'right';
export type FontWeight = 300 | 400 | 500 | 600 | 700 | 800;
export type BackgroundType = 'solid' | 'gradient' | 'image' | 'transparent';
export type GradientDirection = 'to bottom' | 'to right' | '135deg';
export type TransitionType = 'fade' | 'slide-up' | 'crossfade' | 'none';
export type LineMode = 0 | 1 | 2 | 3; // 0 = auto wrap, 1/2/3 = target lines

export interface DisplaySettings {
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
  dropShadow: boolean;
  textOutline: boolean;
  outlineWidth: number;
  outlineColor: string;
  uppercase: boolean;

  // Optional metadata overlay
  showTitle: boolean;
  showSectionLabel: boolean;
  metaOpacity: number;
  metaSize: number; // 0 = auto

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
}

export interface PresentationState {
  isLive: boolean;
  activeCue: LiveCuePayload | null;
  settings: DisplaySettings;
  revision: number;
  updatedAt: number;
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  fontFamily: 'Noto Sans Telugu',
  fontSize: 64,
  autoScale: true,
  fontWeight: 700,
  textColor: '#ffffff',
  lineHeight: 1.38,
  letterSpacing: 0,
  wordSpacing: 0,
  textAlign: 'center',
  dropShadow: true,
  textOutline: false,
  outlineWidth: 2,
  outlineColor: '#000000',
  uppercase: false,

  showTitle: false,
  showSectionLabel: false,
  metaOpacity: 0.72,
  metaSize: 0,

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
  transitionDuration: 420,
};

export const DEFAULT_PRESENTATION_STATE: PresentationState = {
  isLive: false,
  activeCue: null,
  settings: DEFAULT_DISPLAY_SETTINGS,
  revision: 0,
  updatedAt: Date.now(),
};

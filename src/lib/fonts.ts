export interface FontPreset {
  family: string;
  label: string;
  category: 'Telugu' | 'English';
  sample: string;
}

export const FONT_PRESETS: FontPreset[] = [
  // Telugu fonts (matching ScriptureCast's curated collection)
  { family: 'Noto Sans Telugu', label: 'Modern Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Noto Serif Telugu', label: 'Classic Serif', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Baloo Tammudu 2', label: 'Rounded Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Mandali', label: 'Clean Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Ramabhadra', label: 'Bold Display', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Mallanna', label: 'Readable Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'NTR', label: 'Slim Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Gurajada', label: 'Light & Airy', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Suranna', label: 'Elegant Serif', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Tenali Ramakrishna', label: 'Traditional', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Gidugu', label: 'Calligraphic', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Ponnala', label: 'Script Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Dhurjati', label: 'Decorative', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Ramaraja', label: 'Vintage Telugu', category: 'Telugu', sample: 'నమస్కారం' },
  { family: 'Timmana', label: 'Condensed', category: 'Telugu', sample: 'నమస్కారం' },
  // English / Bilingual display fonts
  { family: 'Inter', label: 'Modern Sans', category: 'English', sample: 'Hallelujah' },
  { family: 'Poppins', label: 'Clean Geometric', category: 'English', sample: 'Hallelujah' },
  { family: 'Montserrat', label: 'Bold Worship', category: 'English', sample: 'Hallelujah' },
  { family: 'Oswald', label: 'Tall Condensed', category: 'English', sample: 'Hallelujah' },
  { family: 'Playfair Display', label: 'Editorial Serif', category: 'English', sample: 'Hallelujah' },
  { family: 'Lora', label: 'Warm Serif', category: 'English', sample: 'Hallelujah' },
];

export const WEIGHT_OPTIONS = [
  { value: 300 as const, label: 'Light' },
  { value: 400 as const, label: 'Regular' },
  { value: 500 as const, label: 'Medium' },
  { value: 600 as const, label: 'Semibold' },
  { value: 700 as const, label: 'Bold' },
  { value: 800 as const, label: 'Extra Bold' },
];

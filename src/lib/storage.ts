import { Song } from '../types';
import { SEED_SONGS } from './seedSongs';

const SONGS_KEY = 'afm_lyrics_songs_v1';
const RECENT_KEY = 'afm_lyrics_recent_v1';

export function loadSongs(): Song[] {
  try {
    const raw = localStorage.getItem(SONGS_KEY);
    if (!raw) {
      localStorage.setItem(SONGS_KEY, JSON.stringify(SEED_SONGS));
      return SEED_SONGS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return SEED_SONGS;
  } catch {
    return SEED_SONGS;
  }
}

export function saveSongs(songs: Song[]): void {
  try {
    localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecentSongIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSongIds(ids: string[]): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(0, 12)));
  } catch {
    // Ignore
  }
}

export function exportSongsJson(songs: Song[]): void {
  const blob = new Blob([JSON.stringify(songs, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `afm-lyrics-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importSongsJson(file: File): Promise<Song[]> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error('Backup file must contain a JSON array of songs.');
  }
  const now = Date.now();
  return parsed
    .filter((item) => item && typeof item.title === 'string' && typeof item.lyrics === 'string')
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id : `imp-${now}-${idx}`,
      title: item.title.trim(),
      singers: typeof item.singers === 'string' ? item.singers.trim() : '',
      language:
        item.language === 'Telugu' ||
        item.language === 'English' ||
        item.language === 'Bilingual' ||
        item.language === 'Hindi' ||
        item.language === 'Other'
          ? item.language
          : 'Telugu',
      lyrics: item.lyrics,
      preferredFormat: item.preferredFormat,
      customLinesPerSlide: item.customLinesPerSlide,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
      updatedAt: now,
    }));
}

/**
 * Resizes uploaded background images to max 1920x1080 JPEG so they sync fast
 * and fit safely inside localStorage.
 */
export function resizeImageToDataUrl(file: File, maxW = 1920, maxH = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

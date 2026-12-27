import { Song } from '../types';
import { SEED_SONGS } from './seedSongs';

const SONGS_KEY = 'afm_lyrics_songs_v1';
const SONGS_BACKUP_KEY = 'afm_lyrics_songs_backup_v1';
const DELETED_KEY = 'afm_lyrics_deleted_ids_v1';
const RECENT_KEY = 'afm_lyrics_recent_v1';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSongDate(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function loadDeletedSongIds(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DELETED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, number>;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveDeletedSongIds(map: Record<string, number>): void {
  try {
    localStorage.setItem(DELETED_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function markSongDeleted(songId: string, at = Date.now()): Record<string, number> {
  const map = loadDeletedSongIds();
  map[songId] = at;
  saveDeletedSongIds(map);
  return map;
}

export function unmarkSongDeleted(songId: string): Record<string, number> {
  const map = loadDeletedSongIds();
  if (songId in map) {
    delete map[songId];
    saveDeletedSongIds(map);
  }
  return map;
}

export function mergeSongLibraries(
  localSongs: Song[],
  serverSongs: Song[],
  localDeleted: Record<string, number>,
  serverDeleted: Record<string, number>
): {
  mergedSongs: Song[];
  mergedDeleted: Record<string, number>;
  toPushToServer: Song[];
  deletedToPush: Record<string, number>;
} {
  const mergedDeleted: Record<string, number> = { ...serverDeleted };
  for (const [id, ts] of Object.entries(localDeleted)) {
    if (typeof ts === 'number' && (mergedDeleted[id] ?? 0) < ts) {
      mergedDeleted[id] = ts;
    }
  }

  const byId = new Map<string, Song>();
  const serverById = new Map<string, Song>();

  for (const s of serverSongs) {
    if (!s || !s.id) continue;
    serverById.set(s.id, s);
    byId.set(s.id, s);
  }

  for (const s of localSongs) {
    if (!s || !s.id) continue;
    const deletedAt = mergedDeleted[s.id];
    if (deletedAt && deletedAt >= (s.updatedAt ?? 0)) continue;
    const existing = byId.get(s.id);
    if (!existing || (s.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      byId.set(s.id, s);
    }
  }

  const mergedSongs = Array.from(byId.values())
    .filter((s) => {
      const deletedAt = mergedDeleted[s.id];
      return !deletedAt || (s.updatedAt ?? 0) > deletedAt;
    })
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  const toPushToServer = mergedSongs.filter((s) => {
    const srv = serverById.get(s.id);
    return !srv || (s.updatedAt ?? 0) > (srv.updatedAt ?? 0);
  });

  const deletedToPush: Record<string, number> = {};
  for (const [id, ts] of Object.entries(mergedDeleted)) {
    if ((serverDeleted[id] ?? 0) < ts) {
      deletedToPush[id] = ts;
    }
  }

  return { mergedSongs, mergedDeleted, toPushToServer, deletedToPush };
}

export function loadSongs(): Song[] {
  try {
    const raw = localStorage.getItem(SONGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    const backup = localStorage.getItem(SONGS_BACKUP_KEY);
    if (backup) {
      const parsedBackup = JSON.parse(backup);
      if (Array.isArray(parsedBackup) && parsedBackup.length > 0) {
        localStorage.setItem(SONGS_KEY, JSON.stringify(parsedBackup));
        return parsedBackup;
      }
    }
    localStorage.setItem(SONGS_KEY, JSON.stringify(SEED_SONGS));
    return SEED_SONGS;
  } catch {
    return SEED_SONGS;
  }
}

export function saveSongs(songs: Song[]): void {
  try {
    const json = JSON.stringify(songs);
    localStorage.setItem(SONGS_KEY, json);
    if (songs.length > 0) {
      localStorage.setItem(SONGS_BACKUP_KEY, json);
    }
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
      songDate:
        typeof item.songDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.songDate)
          ? item.songDate
          : undefined,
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

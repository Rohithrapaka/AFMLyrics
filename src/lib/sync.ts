import {
  DEFAULT_DISPLAY_SETTINGS,
  DEFAULT_PRESENTATION_STATE,
  PresentationState,
  Song,
} from '../types';

const STATE_KEY = 'afm_lyrics_presentation_state_v1';
const SONGS_KEY = 'afm_lyrics_songs_v1';
const CHANNEL_NAME = 'afm_lyrics_live_channel';

export type SyncMode = 'local' | 'server';
export type ClientRole = 'admin' | 'singer' | 'display';

interface SyncCallbacks {
  role?: ClientRole;
  onState: (state: PresentationState, authoritative?: boolean) => void;
  onSongs?: (songs: Song[], deletedIds?: Record<string, number>, revision?: number) => void;
  onModeChange?: (mode: SyncMode) => void;
  onPermissionDenied?: (message: string) => void;
}

export function normalizePresentationState(
  raw: Partial<PresentationState> | null | undefined
): PresentationState {
  if (!raw || typeof raw !== 'object') return DEFAULT_PRESENTATION_STATE;
  return {
    bootId: typeof raw.bootId === 'string' ? raw.bootId : undefined,
    isLive: Boolean(raw.isLive),
    activeCue: raw.activeCue ?? null,
    singerControlEnabled:
      typeof raw.singerControlEnabled === 'boolean' ? raw.singerControlEnabled : true,
    settings: {
      ...DEFAULT_DISPLAY_SETTINGS,
      ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    },
    revision: typeof raw.revision === 'number' ? raw.revision : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export function loadPresentationState(): PresentationState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return DEFAULT_PRESENTATION_STATE;
    const parsed = JSON.parse(raw) as Partial<PresentationState>;
    return normalizePresentationState(parsed);
  } catch {
    return DEFAULT_PRESENTATION_STATE;
  }
}

export function savePresentationStateLocal(state: PresentationState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors (e.g. very large background image)
  }
}

function saveSongsCache(songs: Song[]): void {
  try {
    localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Dual-mode real-time sync for BOTH presentation state AND shared song library:
 * 1. Instant local same-browser sync via BroadcastChannel + localStorage events.
 * 2. Resilient cross-device Server-Sent Events (SSE) + REST API sync when hosted with
 *    `npm start` (Render / LAN / VPS).
 */
export class PresentationSync {
  private channel: BroadcastChannel | null = null;
  private eventSource: EventSource | null = null;
  private mode: SyncMode = 'local';
  private senderId = `client-${Math.random().toString(36).slice(2, 9)}`;
  private callbacks: SyncCallbacks;
  private role: ClientRole;
  private postTimer: number | null = null;
  private retryTimer: number | null = null;
  private pendingPostState: PresentationState | null = null;
  private serverBootId: string | null = null;
  private disposed = false;

  constructor(callbacks: SyncCallbacks) {
    this.callbacks = callbacks;
    this.role = callbacks.role ?? 'admin';

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        const msg = event.data as {
          type?: string;
          senderId?: string;
          state?: PresentationState;
          songs?: Song[];
          deletedIds?: Record<string, number>;
        };
        if (msg?.senderId === this.senderId) return;
        if (msg?.type === 'songs' && Array.isArray(msg.songs)) {
          this.callbacks.onSongs?.(msg.songs, msg.deletedIds);
          return;
        }
        if (msg?.state) {
          this.callbacks.onState(normalizePresentationState(msg.state), false);
        }
      };
    }

    window.addEventListener('storage', this.handleStorage);
    document.addEventListener('visibilitychange', this.handleVisibility);
    void this.detectServer();
  }

  getSenderId(): string {
    return this.senderId;
  }

  getMode(): SyncMode {
    return this.mode;
  }

  private handleStorage = (e: StorageEvent) => {
    if (e.key === STATE_KEY && e.newValue) {
      try {
        const state = JSON.parse(e.newValue) as PresentationState;
        this.callbacks.onState(normalizePresentationState(state), false);
      } catch {
        // Ignore malformed payloads
      }
    } else if (e.key === SONGS_KEY && e.newValue && this.callbacks.onSongs) {
      try {
        const songs = JSON.parse(e.newValue) as Song[];
        if (Array.isArray(songs)) {
          this.callbacks.onSongs(songs);
        }
      } catch {
        // Ignore malformed payloads
      }
    }
  };

  private handleVisibility = () => {
    if (document.visibilityState === 'visible' && !this.disposed) {
      if (this.mode === 'server') {
        void this.pullServerState();
        if (this.callbacks.onSongs) {
          void this.pullServerSongs();
        }
      } else {
        void this.detectServer();
      }
    }
  };

  private applyServerState(rawServerState: Partial<PresentationState>, forceAccept = false) {
    const serverState = normalizePresentationState(rawServerState);
    const bootChanged =
      Boolean(serverState.bootId) &&
      this.serverBootId !== null &&
      serverState.bootId !== this.serverBootId;

    if (serverState.bootId) {
      this.serverBootId = serverState.bootId;
    }

    const local = loadPresentationState();
    const shouldAccept =
      forceAccept ||
      bootChanged ||
      (serverState.bootId && local.bootId !== serverState.bootId) ||
      serverState.revision >= local.revision;

    if (shouldAccept) {
      savePresentationStateLocal(serverState);
      this.callbacks.onState(serverState, true);
    }
  }

  private async pullServerState() {
    try {
      const stateRes = await fetch('/api/presentation/state', { cache: 'no-store' });
      if (!stateRes.ok || this.disposed) return;
      const rawServerState = (await stateRes.json()) as Partial<PresentationState>;
      if (rawServerState && typeof rawServerState === 'object') {
        const hasServerActivity =
          typeof rawServerState.revision === 'number' && rawServerState.revision > 0;
        const bootChanged =
          Boolean(rawServerState.bootId) &&
          this.serverBootId !== null &&
          rawServerState.bootId !== this.serverBootId;
        if (hasServerActivity || bootChanged) {
          this.applyServerState(rawServerState, true);
        } else if (rawServerState.bootId) {
          this.serverBootId = rawServerState.bootId;
        }
      }
    } catch {
      // Transient network hiccup — SSE retry will recover
    }
  }

  private async pullServerSongs() {
    if (!this.callbacks.onSongs) return;
    try {
      const res = await fetch('/api/songs', { cache: 'no-store' });
      if (!res.ok || this.disposed) return;
      const data = (await res.json()) as {
        songs?: Song[];
        deletedIds?: Record<string, number>;
        revision?: number;
      };
      if (Array.isArray(data.songs)) {
        // Let the callback merge safely with localStorage & tombstones BEFORE caching!
        this.callbacks.onSongs(data.songs, data.deletedIds ?? {}, data.revision);
      }
    } catch {
      // Ignore transient hiccup
    }
  }

  private openStream() {
    if (this.disposed) return;
    this.eventSource?.close();

    const es = new EventSource('/api/presentation/stream');
    this.eventSource = es;

    es.onopen = () => {
      if (this.disposed) return;
      this.mode = 'server';
      this.callbacks.onModeChange?.('server');
    };

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as {
          type?: string;
          senderId?: string;
          state?: Partial<PresentationState>;
          songs?: Song[];
          deletedIds?: Record<string, number>;
          songsRevision?: number;
        };
        if (payload.senderId && payload.senderId === this.senderId) return;

        // Shared song library update — let callback merge non-destructively
        if (
          (payload.type === 'songs' || payload.type === 'init') &&
          Array.isArray(payload.songs) &&
          this.callbacks.onSongs
        ) {
          this.callbacks.onSongs(payload.songs, payload.deletedIds ?? {}, payload.songsRevision);
        }

        if (!payload?.state) return;
        const rev = typeof payload.state.revision === 'number' ? payload.state.revision : 0;
        const bootChanged =
          Boolean(payload.state.bootId) &&
          this.serverBootId !== null &&
          payload.state.bootId !== this.serverBootId;
        if (rev === 0 && !bootChanged) {
          if (payload.state.bootId) this.serverBootId = payload.state.bootId;
          return;
        }
        this.applyServerState(payload.state, true);
      } catch {
        // Ignore keepalives
      }
    };

    es.onerror = () => {
      // EventSource automatically reconnects using server's `retry: 2000`
    };
  }

  private async detectServer(attempt = 0) {
    if (this.disposed) return;
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      const res = await fetch('/api/health', {
        signal: controller.signal,
        cache: 'no-store',
      });
      window.clearTimeout(timeout);
      if (!res.ok || this.disposed) return;

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;

      this.mode = 'server';
      this.callbacks.onModeChange?.('server');

      await Promise.all([this.pullServerState(), this.pullServerSongs()]);
      this.openStream();
    } catch {
      this.mode = 'local';
      this.callbacks.onModeChange?.('local');
      if (attempt < 2 && !this.disposed) {
        this.retryTimer = window.setTimeout(() => {
          void this.detectServer(attempt + 1);
        }, 4000);
      }
    }
  }

  broadcast(state: PresentationState, throttleServer = false) {
    const stamped: PresentationState = this.serverBootId
      ? { ...state, bootId: this.serverBootId }
      : state;

    savePresentationStateLocal(stamped);
    this.channel?.postMessage({ type: 'state', senderId: this.senderId, state: stamped });

    if (this.mode === 'server') {
      if (throttleServer) {
        this.pendingPostState = stamped;
        if (this.postTimer === null) {
          this.postTimer = window.setTimeout(() => {
            this.postTimer = null;
            if (this.pendingPostState) {
              void this.postToServer(this.pendingPostState);
              this.pendingPostState = null;
            }
          }, 55);
        }
      } else {
        if (this.postTimer !== null) {
          window.clearTimeout(this.postTimer);
          this.postTimer = null;
          this.pendingPostState = null;
        }
        void this.postToServer(stamped);
      }
    }
  }

  broadcastSongsLocal(songs: Song[], deletedIds?: Record<string, number>) {
    saveSongsCache(songs);
    this.channel?.postMessage({
      type: 'songs',
      senderId: this.senderId,
      songs,
      deletedIds,
    });
  }

  async saveSong(
    song: Song
  ): Promise<{ songs: Song[]; deletedIds: Record<string, number> } | null> {
    if (this.mode !== 'server') return null;
    try {
      const res = await fetch('/api/songs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: this.senderId, song }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        songs?: Song[];
        deletedIds?: Record<string, number>;
      };
      if (Array.isArray(data.songs)) {
        return { songs: data.songs, deletedIds: data.deletedIds ?? {} };
      }
    } catch {
      // Offline fallback already saved locally
    }
    return null;
  }

  async updateSong(
    song: Song
  ): Promise<{ songs: Song[]; deletedIds: Record<string, number> } | null> {
    if (this.mode !== 'server') return null;
    try {
      const res = await fetch(`/api/songs/${encodeURIComponent(song.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: this.senderId, song }),
      });
      if (res.status === 404) {
        return this.saveSong(song);
      }
      if (!res.ok) return null;
      const data = (await res.json()) as {
        songs?: Song[];
        deletedIds?: Record<string, number>;
      };
      if (Array.isArray(data.songs)) {
        return { songs: data.songs, deletedIds: data.deletedIds ?? {} };
      }
    } catch {
      // Ignore
    }
    return null;
  }

  async deleteSong(
    songId: string
  ): Promise<{ songs: Song[]; deletedIds: Record<string, number> } | null> {
    if (this.mode !== 'server') return null;
    try {
      const res = await fetch(
        `/api/songs/${encodeURIComponent(songId)}?senderId=${encodeURIComponent(this.senderId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        songs?: Song[];
        deletedIds?: Record<string, number>;
      };
      if (Array.isArray(data.songs)) {
        return { songs: data.songs, deletedIds: data.deletedIds ?? {} };
      }
    } catch {
      // Ignore
    }
    return null;
  }

  async importSongs(
    songsToImport: Song[],
    deletedIdsToMerge: Record<string, number> = {}
  ): Promise<{
    songs: Song[];
    deletedIds: Record<string, number>;
    added: number;
    updated: number;
  } | null> {
    if (
      this.mode !== 'server' ||
      (songsToImport.length === 0 && Object.keys(deletedIdsToMerge).length === 0)
    ) {
      return null;
    }
    try {
      const res = await fetch('/api/songs/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: this.senderId,
          songs: songsToImport,
          deletedIds: deletedIdsToMerge,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        songs?: Song[];
        deletedIds?: Record<string, number>;
        added?: number;
        updated?: number;
      };
      if (Array.isArray(data.songs)) {
        return {
          songs: data.songs,
          deletedIds: data.deletedIds ?? {},
          added: data.added ?? 0,
          updated: data.updated ?? 0,
        };
      }
    } catch {
      // Ignore
    }
    return null;
  }

  private async postToServer(state: PresentationState) {
    try {
      const res = await fetch('/api/presentation/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: this.senderId,
          role: this.role,
          state,
        }),
      });
      if (res.status === 403) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        this.callbacks.onPermissionDenied?.(err.error || 'Remote control is paused by Admin');
        void this.pullServerState();
        return;
      }
      if (res.ok) {
        const ack = (await res.json()) as { bootId?: string; revision?: number };
        if (ack.bootId) {
          this.serverBootId = ack.bootId;
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }

  dispose() {
    this.disposed = true;
    this.channel?.close();
    this.eventSource?.close();
    window.removeEventListener('storage', this.handleStorage);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.postTimer !== null) window.clearTimeout(this.postTimer);
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer);
  }
}

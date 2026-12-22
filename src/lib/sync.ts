import {
  DEFAULT_DISPLAY_SETTINGS,
  DEFAULT_PRESENTATION_STATE,
  PresentationState,
} from '../types';

const STATE_KEY = 'afm_lyrics_presentation_state_v1';
const CHANNEL_NAME = 'afm_lyrics_live_channel';

export type SyncMode = 'local' | 'server';

interface SyncCallbacks {
  onState: (state: PresentationState) => void;
  onModeChange?: (mode: SyncMode) => void;
}

export function normalizePresentationState(
  raw: Partial<PresentationState> | null | undefined
): PresentationState {
  if (!raw || typeof raw !== 'object') return DEFAULT_PRESENTATION_STATE;
  return {
    isLive: Boolean(raw.isLive),
    activeCue: raw.activeCue ?? null,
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

/**
 * Dual-mode real-time sync:
 * 1. Instant local same-browser sync via BroadcastChannel + localStorage events
 *    (works offline, on GitHub Pages, Vercel, Netlify, localhost).
 * 2. Automatic cross-device Server-Sent Events (SSE) + POST sync when hosted
 *    with the bundled Node server (`npm start` on Render / VPS / local LAN).
 */
export class PresentationSync {
  private channel: BroadcastChannel | null = null;
  private eventSource: EventSource | null = null;
  private mode: SyncMode = 'local';
  private senderId = `client-${Math.random().toString(36).slice(2, 9)}`;
  private callbacks: SyncCallbacks;
  private postTimer: number | null = null;
  private pendingPostState: PresentationState | null = null;
  private disposed = false;

  constructor(callbacks: SyncCallbacks) {
    this.callbacks = callbacks;

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        const msg = event.data as { senderId?: string; state?: PresentationState };
        if (msg?.state && msg.senderId !== this.senderId) {
          this.callbacks.onState(normalizePresentationState(msg.state));
        }
      };
    }

    window.addEventListener('storage', this.handleStorage);
    void this.detectServer();
  }

  private handleStorage = (e: StorageEvent) => {
    if (e.key === STATE_KEY && e.newValue) {
      try {
        const state = JSON.parse(e.newValue) as PresentationState;
        this.callbacks.onState(normalizePresentationState(state));
      } catch {
        // Ignore malformed payloads
      }
    }
  };

  private async detectServer() {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 1200);
      const res = await fetch('/api/health', { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok || this.disposed) return;

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;

      this.mode = 'server';
      this.callbacks.onModeChange?.('server');

      // Pull initial server state if it has been initialized and is newer
      const stateRes = await fetch('/api/presentation/state');
      if (stateRes.ok && !this.disposed) {
        const rawServerState = (await stateRes.json()) as Partial<PresentationState>;
        if (
          rawServerState &&
          typeof rawServerState.revision === 'number' &&
          rawServerState.revision > 0
        ) {
          const serverState = normalizePresentationState(rawServerState);
          const local = loadPresentationState();
          if (serverState.revision >= local.revision) {
            savePresentationStateLocal(serverState);
            this.callbacks.onState(serverState);
          }
        }
      }

      this.eventSource = new EventSource('/api/presentation/stream');
      this.eventSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as {
            senderId?: string;
            state?: Partial<PresentationState>;
          };
          if (
            payload?.state &&
            payload.senderId !== this.senderId &&
            (typeof payload.state.revision === 'number' ? payload.state.revision > 0 : true)
          ) {
            const normalized = normalizePresentationState(payload.state);
            savePresentationStateLocal(normalized);
            this.callbacks.onState(normalized);
          }
        } catch {
          // Ignore keepalives
        }
      };
    } catch {
      // Static hosting (GitHub Pages, etc.) — stay in local BroadcastChannel mode
      this.mode = 'local';
      this.callbacks.onModeChange?.('local');
    }
  }

  broadcast(state: PresentationState, throttleServer = false) {
    savePresentationStateLocal(state);
    this.channel?.postMessage({ senderId: this.senderId, state });

    if (this.mode === 'server') {
      if (throttleServer) {
        this.pendingPostState = state;
        if (this.postTimer === null) {
          this.postTimer = window.setTimeout(() => {
            this.postTimer = null;
            if (this.pendingPostState) {
              void this.postToServer(this.pendingPostState);
              this.pendingPostState = null;
            }
          }, 45);
        }
      } else {
        void this.postToServer(state);
      }
    }
  }

  private async postToServer(state: PresentationState) {
    try {
      await fetch('/api/presentation/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: this.senderId, state }),
      });
    } catch {
      // Ignore transient network errors
    }
  }

  dispose() {
    this.disposed = true;
    this.channel?.close();
    this.eventSource?.close();
    window.removeEventListener('storage', this.handleStorage);
    if (this.postTimer !== null) {
      window.clearTimeout(this.postTimer);
    }
  }
}

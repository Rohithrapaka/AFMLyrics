import {
  DEFAULT_DISPLAY_SETTINGS,
  DEFAULT_PRESENTATION_STATE,
  PresentationState,
} from '../types';

const STATE_KEY = 'afm_lyrics_presentation_state_v1';
const CHANNEL_NAME = 'afm_lyrics_live_channel';

export type SyncMode = 'local' | 'server';

interface SyncCallbacks {
  onState: (state: PresentationState, authoritative?: boolean) => void;
  onModeChange?: (mode: SyncMode) => void;
}

export function normalizePresentationState(
  raw: Partial<PresentationState> | null | undefined
): PresentationState {
  if (!raw || typeof raw !== 'object') return DEFAULT_PRESENTATION_STATE;
  return {
    bootId: typeof raw.bootId === 'string' ? raw.bootId : undefined,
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
 * 1. Instant local same-browser sync via BroadcastChannel + localStorage events.
 * 2. Resilient cross-device Server-Sent Events (SSE) + POST sync when hosted with
 *    `npm start` (Render / LAN / VPS), handling:
 *      - Slow free-tier cold starts (8s health check + retry)
 *      - Server restarts (`bootId` reset so stale localStorage revisions never lock out)
 *      - Tab wake-up / phone unlock (`visibilitychange` pull)
 *      - Clean throttled drag/slider updates without dropping the final state
 */
export class PresentationSync {
  private channel: BroadcastChannel | null = null;
  private eventSource: EventSource | null = null;
  private mode: SyncMode = 'local';
  private senderId = `client-${Math.random().toString(36).slice(2, 9)}`;
  private callbacks: SyncCallbacks;
  private postTimer: number | null = null;
  private retryTimer: number | null = null;
  private pendingPostState: PresentationState | null = null;
  private serverBootId: string | null = null;
  private disposed = false;

  constructor(callbacks: SyncCallbacks) {
    this.callbacks = callbacks;

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        const msg = event.data as { senderId?: string; state?: PresentationState };
        if (msg?.state && msg.senderId !== this.senderId) {
          this.callbacks.onState(normalizePresentationState(msg.state), false);
        }
      };
    }

    window.addEventListener('storage', this.handleStorage);
    document.addEventListener('visibilitychange', this.handleVisibility);
    void this.detectServer();
  }

  private handleStorage = (e: StorageEvent) => {
    if (e.key === STATE_KEY && e.newValue) {
      try {
        const state = JSON.parse(e.newValue) as PresentationState;
        this.callbacks.onState(normalizePresentationState(state), false);
      } catch {
        // Ignore malformed payloads
      }
    }
  };

  private handleVisibility = () => {
    if (document.visibilityState === 'visible' && !this.disposed) {
      if (this.mode === 'server') {
        void this.pullServerState();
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
        // Only overwrite local default on fresh server if server has state, OR if bootId changed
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
          senderId?: string;
          state?: Partial<PresentationState>;
        };
        if (!payload?.state) return;
        if (payload.senderId === this.senderId) return;
        // Ignore untouched fresh server state (revision 0) unless our bootId changed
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

      await this.pullServerState();
      this.openStream();
    } catch {
      this.mode = 'local';
      this.callbacks.onModeChange?.('local');
      // Retry gently up to 2 times in case a hosted container (e.g. Render) is waking up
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
    this.channel?.postMessage({ senderId: this.senderId, state: stamped });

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
        // Cancel any older throttled write so the immediate write always wins
        if (this.postTimer !== null) {
          window.clearTimeout(this.postTimer);
          this.postTimer = null;
          this.pendingPostState = null;
        }
        void this.postToServer(stamped);
      }
    }
  }

  private async postToServer(state: PresentationState) {
    try {
      const res = await fetch('/api/presentation/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: this.senderId, state }),
      });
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

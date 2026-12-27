import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Mic2,
  MonitorX,
  Music2,
  Search,
  X,
} from 'lucide-react';
import {
  FormatMode,
  LiveCuePayload,
  PresentationState,
  Song,
  SongLanguage,
} from '../types';
import { buildCues, hasExplicitHeaders } from '../lib/lyricsParser';
import {
  formatSongDate,
  loadDeletedSongIds,
  loadSongs,
  mergeSongLibraries,
  saveDeletedSongIds,
  saveSongs,
} from '../lib/storage';
import { loadPresentationState, PresentationSync, SyncMode } from '../lib/sync';

const LANG_BADGE_COLORS: Record<SongLanguage, string> = {
  Telugu: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  English: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Bilingual: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Hindi: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  Other: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
};

/**
 * Simplified, distraction-free remote lyric selector (/singer and /control).
 *
 * Singers & worship volunteers ONLY see:
 *  - The shared synced song list (read-only — no add/edit/delete)
 *  - The lyric lines of the selected song, ready to tap onto /display
 *  - Quick Prev / Clear / Next thumb controls
 */
export const SingerPage: React.FC = () => {
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'All' | SongLanguage>('All');
  const [formatMode, setFormatMode] = useState<FormatMode>('grouped');
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [toast, setToast] = useState<string | null>(null);

  const [presentation, setPresentation] = useState<PresentationState>(() =>
    loadPresentationState()
  );

  const syncRef = useRef<PresentationSync | null>(null);
  const stateRef = useRef<PresentationState>(presentation);
  stateRef.current = presentation;
  const activeCueBtnRef = useRef<HTMLButtonElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    document.title = 'AFMLyrics — Singer Remote';
    const sync = new PresentationSync({
      role: 'singer',
      onState: (next, authoritative) => {
        setPresentation((prev) =>
          authoritative || next.bootId !== prev.bootId || next.revision >= prev.revision
            ? next
            : prev
        );
      },
      onSongs: (serverSongs, serverDeleted = {}) => {
        const { mergedSongs, mergedDeleted } = mergeSongLibraries(
          loadSongs(),
          serverSongs,
          loadDeletedSongIds(),
          serverDeleted
        );
        saveDeletedSongIds(mergedDeleted);
        setSongs(mergedSongs);
        saveSongs(mergedSongs);
      },
      onModeChange: (mode) => setSyncMode(mode),
      onPermissionDenied: (msg) => showToast(msg),
    });
    syncRef.current = sync;
    return () => {
      sync.dispose();
      syncRef.current = null;
    };
  }, [showToast]);

  const controlAllowed = presentation.singerControlEnabled !== false;

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? null,
    [songs, selectedSongId]
  );

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return songs
      .filter((song) => {
        if (languageFilter !== 'All' && song.language !== languageFilter) return false;
        if (!q) return true;
        return (
          song.title.toLowerCase().includes(q) ||
          song.singers.toLowerCase().includes(q) ||
          song.lyrics.toLowerCase().includes(q) ||
          (song.songDate ?? '').toLowerCase().includes(q) ||
          formatSongDate(song.songDate).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [songs, searchQuery, languageFilter]);

  const cues = useMemo(() => {
    if (!selectedSong) return [];
    return buildCues(selectedSong.lyrics, formatMode, selectedSong.customLinesPerSlide ?? 3);
  }, [selectedSong, formatMode]);

  const activeCueIndex = useMemo(() => {
    if (!selectedSong || !presentation.activeCue) return -1;
    if (presentation.activeCue.songId !== selectedSong.id) return -1;
    return cues.findIndex((c) => c.id === presentation.activeCue?.cueId);
  }, [selectedSong, presentation.activeCue, cues]);

  useEffect(() => {
    activeCueBtnRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [activeCueIndex]);

  const selectSong = useCallback((song: Song) => {
    setSelectedSongId(song.id);
    if (song.preferredFormat === 'grouped' || song.preferredFormat === 'line' || song.preferredFormat === 'two') {
      setFormatMode(song.preferredFormat);
    } else {
      setFormatMode(hasExplicitHeaders(song.lyrics) ? 'grouped' : 'line');
    }
  }, []);

  const broadcastCueState = useCallback(
    (updater: (prev: PresentationState) => PresentationState) => {
      if (!controlAllowed) {
        showToast('Control is currently paused by Admin');
        return;
      }
      const next = updater(stateRef.current);
      const stamped: PresentationState = {
        ...next,
        revision: stateRef.current.revision + 1,
        updatedAt: Date.now(),
      };
      setPresentation(stamped);
      syncRef.current?.broadcast(stamped, false);
    },
    [controlAllowed, showToast]
  );

  const sendCueLive = useCallback(
    (song: Song, cueIndex: number, cueList = cues) => {
      const cue = cueList[cueIndex];
      if (!cue) return;
      const nextCue = cueIndex + 1 < cueList.length ? cueList[cueIndex + 1] : null;
      const payload: LiveCuePayload = {
        songId: song.id,
        songTitle: song.title,
        singers: song.singers,
        language: song.language,
        cueId: cue.id,
        cueIndex,
        totalCues: cueList.length,
        sectionLabel: cue.sectionLabel,
        text: cue.text,
        lines: cue.lines,
        nextText: nextCue ? nextCue.text : null,
        nextSectionLabel: nextCue ? nextCue.sectionLabel : null,
      };
      broadcastCueState((prev) => ({
        ...prev,
        isLive: true,
        activeCue: payload,
      }));
    },
    [broadcastCueState, cues]
  );

  const clearDisplay = useCallback(() => {
    broadcastCueState((prev) => ({
      ...prev,
      isLive: false,
      activeCue: null,
    }));
  }, [broadcastCueState]);

  const handleFormatSwitch = useCallback(
    (nextMode: FormatMode) => {
      setFormatMode(nextMode);
      if (!selectedSong || !controlAllowed) return;
      const active = stateRef.current.activeCue;
      if (active && active.songId === selectedSong.id) {
        const nextCues = buildCues(selectedSong.lyrics, nextMode, selectedSong.customLinesPerSlide ?? 3);
        if (nextCues.length > 0) {
          const firstLine = (active.text || '').split('\n')[0]?.trim() || '';
          let matchIdx = nextCues.findIndex((c) => c.id === active.cueId);
          if (matchIdx < 0 && firstLine) {
            matchIdx = nextCues.findIndex((c) => c.text.includes(firstLine));
          }
          if (matchIdx < 0) {
            matchIdx = Math.min(active.cueIndex, nextCues.length - 1);
          }
          sendCueLive(selectedSong, matchIdx, nextCues);
        }
      }
    },
    [selectedSong, controlAllowed, sendCueLive]
  );

  // Keyboard shortcuts for tablet/laptop volunteers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        clearDisplay();
        return;
      }
      if (!selectedSong || cues.length === 0) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault();
        const nextIdx = activeCueIndex < 0 ? 0 : Math.min(cues.length - 1, activeCueIndex + 1);
        sendCueLive(selectedSong, nextIdx, cues);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault();
        const prevIdx = activeCueIndex < 0 ? 0 : Math.max(0, activeCueIndex - 1);
        sendCueLive(selectedSong, prevIdx, cues);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSong, cues, activeCueIndex, sendCueLive, clearDisplay]);

  const liveSongTitle = presentation.isLive ? presentation.activeCue?.songTitle : null;

  return (
    <div className="flex h-[100dvh] flex-col bg-background text-foreground">
      {/* Slim Focused Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
            <Mic2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight">
              AFMLyrics
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  syncMode === 'server' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>{syncMode === 'server' ? 'Live Sync' : 'Local Mode'}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {presentation.isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              Live
            </span>
          ) : (
            <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Off Air
            </span>
          )}
        </div>
      </header>

      {/* Paused notice if admin locks singer remote */}
      {!controlAllowed && (
        <div className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>Remote control is paused by Admin — view-only mode.</span>
        </div>
      )}

      {/* MAIN CONTENT */}
      {!selectedSong ? (
        <div className="mx-auto flex w-full max-w-2xl flex-1 min-h-0 flex-col">
          {/* Search & Language Filters */}
          <div className="shrink-0 space-y-2.5 border-b border-border bg-card/50 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search song, singer, date, or lyric..."
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-9 text-sm text-foreground placeholder:text-zinc-500 focus:border-primary focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['All', 'Telugu', 'English', 'Bilingual', 'Hindi'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageFilter(lang)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      languageFilter === lang
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                {filteredSongs.length} song{filteredSongs.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Read-Only Song List */}
          <div className="flex-1 space-y-2 overflow-y-auto p-4 pb-8">
            {filteredSongs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Music2 className="mb-3 h-9 w-9 text-zinc-700" />
                <p className="text-sm font-medium text-muted-foreground">No songs found</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Songs added by Admin appear here automatically.
                </p>
              </div>
            ) : (
              filteredSongs.map((song) => {
                const isLiveSong =
                  presentation.isLive && presentation.activeCue?.songId === song.id;
                const cueCount = buildCues(
                  song.lyrics,
                  hasExplicitHeaders(song.lyrics) ? 'grouped' : 'line'
                ).length;

                return (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => selectSong(song)}
                    className={`w-full rounded-xl border p-4 text-left transition-all active:scale-[0.99] ${
                      isLiveSong
                        ? 'border-primary/70 bg-primary/[0.08] shadow-[0_0_0_1px_rgba(245,158,11,0.2)]'
                        : 'border-border bg-card hover:border-zinc-700 hover:bg-muted/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[15px] font-semibold text-foreground">
                            {song.title}
                          </span>
                          {isLiveSong && (
                            <span className="shrink-0 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white">
                              LIVE
                            </span>
                          )}
                        </div>
                        {song.singers && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {song.singers}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-medium ${
                            LANG_BADGE_COLORS[song.language]
                          }`}
                        >
                          {song.language}
                        </span>
                        {song.songDate && (
                          <span className="truncate font-mono text-[10px] text-muted-foreground">
                            {formatSongDate(song.songDate)}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {hasExplicitHeaders(song.lyrics)
                          ? `${cueCount} sections`
                          : `${cueCount} lines`}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-1 min-h-0 flex-col">
          {/* Song Header + Quick Format Toggle */}
          <div className="shrink-0 space-y-2.5 border-b border-border bg-card/60 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedSongId(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/60"
              >
                <ChevronLeft className="h-4 w-4" /> Songs
              </button>

              <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-background p-0.5">
                {(
                  [
                    { id: 'grouped', label: 'Section' },
                    { id: 'line', label: '1 Line' },
                    { id: 'two', label: '2 Lines' },
                  ] as { id: FormatMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleFormatSwitch(mode.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      formatMode === mode.id
                        ? 'bg-zinc-800 text-primary'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold leading-snug text-foreground">
                  {selectedSong.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedSong.singers && (
                    <p className="truncate text-xs text-muted-foreground">
                      {selectedSong.singers}
                    </p>
                  )}
                  {selectedSong.songDate && (
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                      {formatSongDate(selectedSong.songDate)}
                    </span>
                  )}
                </div>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                {cues.length} cues
              </span>
            </div>
          </div>

          {/* Tappable Lyric Lines */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-4 pb-6">
            {cues.map((cue, idx) => {
              const isSelected = idx === activeCueIndex;
              const isCurrentlyLive = isSelected && presentation.isLive;
              const prevSection = idx > 0 ? cues[idx - 1].sectionIndex : -1;
              const showSectionHeader =
                cue.sectionLabel && cue.sectionIndex !== prevSection;

              return (
                <React.Fragment key={cue.id}>
                  {showSectionHeader && (
                    <div className="px-1 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                      {cue.sectionLabel}
                    </div>
                  )}
                  <button
                    ref={isSelected ? activeCueBtnRef : undefined}
                    type="button"
                    disabled={!controlAllowed}
                    onClick={() => sendCueLive(selectedSong, idx, cues)}
                    className={`w-full rounded-xl border px-4 py-3.5 text-left transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 ${
                      isCurrentlyLive
                        ? 'border-primary bg-primary/15 text-foreground shadow-[0_0_0_1px_rgba(245,158,11,0.45)]'
                        : isSelected
                        ? 'border-zinc-500 bg-zinc-800/80 text-foreground'
                        : 'border-border bg-card text-zinc-100 hover:border-zinc-600 hover:bg-muted/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 shrink-0 font-mono text-xs ${
                          isCurrentlyLive ? 'font-bold text-primary' : 'text-zinc-500'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1 whitespace-pre-wrap text-[15px] font-medium leading-relaxed">
                        {cue.text}
                      </div>
                      {isCurrentlyLive && (
                        <span className="mt-0.5 shrink-0 rounded bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-950">
                          Live
                        </span>
                      )}
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Sticky Thumb-Friendly Bottom Controls */}
          <div className="shrink-0 border-t border-border bg-card px-4 py-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!controlAllowed || cues.length === 0 || activeCueIndex <= 0}
                onClick={() =>
                  sendCueLive(
                    selectedSong,
                    activeCueIndex < 0 ? 0 : Math.max(0, activeCueIndex - 1),
                    cues
                  )
                }
                className="flex items-center justify-center gap-1 rounded-lg border border-border bg-background py-2.5 text-sm font-medium text-foreground hover:border-zinc-600 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>

              <button
                type="button"
                disabled={!controlAllowed || (!presentation.isLive && !presentation.activeCue)}
                onClick={clearDisplay}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-40"
              >
                <MonitorX className="h-4 w-4" /> Clear
              </button>

              <button
                type="button"
                disabled={
                  !controlAllowed ||
                  cues.length === 0 ||
                  activeCueIndex >= cues.length - 1
                }
                onClick={() =>
                  sendCueLive(
                    selectedSong,
                    activeCueIndex < 0 ? 0 : Math.min(cues.length - 1, activeCueIndex + 1),
                    cues
                  )
                }
                className="flex items-center justify-center gap-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="truncate">
                {liveSongTitle ? `On Air: ${liveSongTitle}` : 'Tap any line to display'}
              </span>
              <span className="shrink-0 font-mono">
                {activeCueIndex >= 0
                  ? `${activeCueIndex + 1} / ${cues.length}`
                  : `0 / ${cues.length}`}
              </span>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-zinc-700 bg-zinc-900/95 px-4 py-1.5 text-xs font-medium text-foreground shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};

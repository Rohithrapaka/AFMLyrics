import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Grid,
  MonitorPlay,
  MonitorX,
  Music2,
  Pencil,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DisplaySettings,
  FormatMode,
  LiveCuePayload,
  PresentationState,
  Song,
  SongLanguage,
} from '../types';
import { buildCues, hasExplicitHeaders } from '../lib/lyricsParser';
import {
  exportSongsJson,
  formatSongDate,
  importSongsJson,
  loadDeletedSongIds,
  loadRecentSongIds,
  loadSongs,
  markSongDeleted,
  mergeSongLibraries,
  saveDeletedSongIds,
  saveRecentSongIds,
  saveSongs,
  unmarkSongDeleted,
} from '../lib/storage';
import { loadPresentationState, PresentationSync, SyncMode } from '../lib/sync';
import { DisplayStage } from '../components/DisplayStage';
import { DisplaySettingsPanel } from '../components/DisplaySettingsPanel';
import { SongModal } from '../components/SongModal';
import { Switch } from '../components/ui/Controls';

type MobileTab = 'lyrics' | 'preview' | 'settings';

const LANG_BADGE_COLORS: Record<SongLanguage, string> = {
  Telugu: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  English: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Bilingual: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Hindi: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  Other: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
};

export const AdminPage: React.FC = () => {
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'All' | SongLanguage>('All');
  const [formatMode, setFormatMode] = useState<FormatMode>('grouped');
  const [customLines, setCustomLines] = useState<number>(3);
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentSongIds());
  const [confirmClearRecent, setConfirmClearRecent] = useState(false);

  const [songModalOpen, setSongModalOpen] = useState(false);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [showGrid, setShowGrid] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('lyrics');
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [toast, setToast] = useState<string | null>(null);

  const [presentation, setPresentation] = useState<PresentationState>(() =>
    loadPresentationState()
  );

  const syncRef = useRef<PresentationSync | null>(null);
  const stateRef = useRef<PresentationState>(presentation);
  stateRef.current = presentation;
  const songsRef = useRef<Song[]>(songs);
  songsRef.current = songs;
  const importInputRef = useRef<HTMLInputElement>(null);
  const activeCueBtnRef = useRef<HTMLButtonElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    document.title = 'AFMLyrics — Admin Console';
    const sync = new PresentationSync({
      role: 'admin',
      onState: (next, authoritative) => {
        setPresentation((prev) =>
          authoritative || next.bootId !== prev.bootId || next.revision >= prev.revision
            ? next
            : prev
        );
      },
      onSongs: (serverSongs, serverDeleted = {}) => {
        // Non-destructive tombstone merge: NEVER wipes locally saved songs after a refresh or server restart!
        const localSongs = loadSongs();
        const localDeleted = loadDeletedSongIds();
        const { mergedSongs, mergedDeleted, toPushToServer, deletedToPush } =
          mergeSongLibraries(localSongs, serverSongs, localDeleted, serverDeleted);

        saveDeletedSongIds(mergedDeleted);
        setSongs(mergedSongs);
        saveSongs(mergedSongs);

        // If this browser has songs or deletions the server doesn't have yet (e.g. Render restart), restore them automatically
        if (
          sync.getMode() === 'server' &&
          (toPushToServer.length > 0 || Object.keys(deletedToPush).length > 0)
        ) {
          void sync.importSongs(toPushToServer, deletedToPush).then((res) => {
            if (res && toPushToServer.length > 0) {
              showToast(`Synced ${toPushToServer.length} song(s) to all devices`);
            }
          });
        }
      },
      onModeChange: (mode) => setSyncMode(mode),
    });
    syncRef.current = sync;
    return () => {
      sync.dispose();
      syncRef.current = null;
    };
  }, [showToast]);

  const broadcastState = useCallback(
    (updater: (prev: PresentationState) => PresentationState, throttle = false) => {
      const next = updater(stateRef.current);
      const stamped: PresentationState = {
        ...next,
        revision: stateRef.current.revision + 1,
        updatedAt: Date.now(),
      };
      setPresentation(stamped);
      syncRef.current?.broadcast(stamped, throttle);
    },
    []
  );

  const updateSettings = useCallback(
    (patch: Partial<DisplaySettings>, throttle = false) => {
      broadcastState(
        (prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ...patch,
          },
        }),
        throttle
      );
    },
    [broadcastState]
  );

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
    return buildCues(selectedSong.lyrics, formatMode, customLines);
  }, [selectedSong, formatMode, customLines]);

  const recentSongs = useMemo(() => {
    return recentIds
      .map((id) => songs.find((s) => s.id === id))
      .filter((s): s is Song => Boolean(s));
  }, [recentIds, songs]);

  const selectSong = useCallback((song: Song) => {
    setSelectedSongId(song.id);
    if (song.preferredFormat) {
      setFormatMode(song.preferredFormat);
    } else {
      // Smart default: if explicit Verse/Charanam/Pallavi headers exist -> grouped, else line-by-line
      setFormatMode(hasExplicitHeaders(song.lyrics) ? 'grouped' : 'line');
    }
    if (song.customLinesPerSlide) {
      setCustomLines(song.customLinesPerSlide);
    }
    setConfirmDeleteId(null);
  }, []);

  const pushRecent = useCallback((songId: string) => {
    setRecentIds((prev) => {
      const next = [songId, ...prev.filter((id) => id !== songId)].slice(0, 12);
      saveRecentSongIds(next);
      return next;
    });
  }, []);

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
      broadcastState((prev) => ({
        ...prev,
        isLive: true,
        activeCue: payload,
      }));
      pushRecent(song.id);
    },
    [broadcastState, cues, pushRecent]
  );

  // Switch between Classic fullscreen lyrics and 3-tier Lower-Third Broadcast Banner
  const switchDisplayMode = useCallback(
    (nextMode: 'classic' | 'banner') => {
      if (nextMode === 'banner') {
        updateSettings({
          displayMode: 'banner',
          boxX: 46,
          boxY: 80,
          boxWidth: 86,
          fontSize: 64,
          textAlign: 'left',
        });
      } else {
        updateSettings({
          displayMode: 'classic',
          boxX: 50,
          boxY: 50,
          boxWidth: 86,
          fontSize: 64,
          textAlign: 'center',
        });
      }
    },
    [updateSettings]
  );

  // Persist user's chosen format mode on the song AND explicitly resync active cue once
  const changeFormatMode = useCallback(
    (nextMode: FormatMode, nextCustomLines?: number) => {
      const effectiveCustom = nextCustomLines ?? customLines;
      setFormatMode(nextMode);
      if (nextCustomLines !== undefined) setCustomLines(nextCustomLines);
      if (!selectedSong) return;

      const updatedSong: Song = {
        ...selectedSong,
        preferredFormat: nextMode,
        customLinesPerSlide: effectiveCustom,
        updatedAt: Date.now(),
      };
      const updatedSongs = songs.map((s) =>
        s.id === selectedSong.id ? updatedSong : s
      );
      setSongs(updatedSongs);
      saveSongs(updatedSongs);
      syncRef.current?.broadcastSongsLocal(updatedSongs, loadDeletedSongIds());
      void syncRef.current?.updateSong(updatedSong);

      // If this song is currently live, cleanly remap the live cue & next lyric ONCE
      const active = stateRef.current.activeCue;
      if (active && active.songId === selectedSong.id) {
        const nextCues = buildCues(selectedSong.lyrics, nextMode, effectiveCustom);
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
    [selectedSong, songs, customLines, sendCueLive]
  );

  const toggleLive = useCallback(() => {
    const prev = stateRef.current;
    if (prev.isLive) {
      broadcastState((s) => ({ ...s, isLive: false }));
    } else if (prev.activeCue) {
      broadcastState((s) => ({ ...s, isLive: true }));
    } else if (selectedSong && cues.length > 0) {
      sendCueLive(selectedSong, 0, cues);
    } else {
      showToast('Select a song and click a line to go live.');
    }
  }, [broadcastState, selectedSong, cues, sendCueLive, showToast]);

  const clearDisplay = useCallback(() => {
    broadcastState((prev) => ({
      ...prev,
      isLive: false,
      activeCue: null,
    }));
  }, [broadcastState]);

  const activeCueIndex = useMemo(() => {
    if (!selectedSong || !presentation.activeCue) return -1;
    if (presentation.activeCue.songId !== selectedSong.id) return -1;
    return cues.findIndex((c) => c.id === presentation.activeCue?.cueId);
  }, [selectedSong, presentation.activeCue, cues]);

  // Keep active cue scrolled into view
  useEffect(() => {
    activeCueBtnRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeCueIndex]);

  // Keyboard shortcuts matching ScriptureCast (←→ / ↑↓ cue, Space next, ⇧Space prev, Esc clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (songModalOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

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
  }, [songModalOpen, selectedSong, cues, activeCueIndex, sendCueLive, clearDisplay]);

  const handleSaveSong = (data: {
    id?: string;
    title: string;
    singers: string;
    language: SongLanguage;
    songDate?: string;
    lyrics: string;
  }) => {
    const now = Date.now();
    if (data.id) {
      const existing = songs.find((s) => s.id === data.id);
      const updatedSong: Song = {
        ...(existing ?? {
          id: data.id,
          createdAt: now,
        }),
        ...data,
        id: data.id,
        updatedAt: now,
      };
      const deletedMap = unmarkSongDeleted(data.id);
      const updated = songs.map((s) => (s.id === data.id ? updatedSong : s));
      setSongs(updated);
      saveSongs(updated);
      syncRef.current?.broadcastSongsLocal(updated, deletedMap);
      void syncRef.current?.updateSong(updatedSong).then((res) => {
        if (res) {
          const { mergedSongs, mergedDeleted } = mergeSongLibraries(
            songsRef.current,
            res.songs,
            loadDeletedSongIds(),
            res.deletedIds
          );
          saveDeletedSongIds(mergedDeleted);
          setSongs(mergedSongs);
          saveSongs(mergedSongs);
        }
      });
      showToast('Song updated & saved');
    } else {
      const newSong: Song = {
        id: `song-${now}-${Math.random().toString(36).slice(2, 6)}`,
        title: data.title,
        singers: data.singers,
        language: data.language,
        songDate: data.songDate,
        lyrics: data.lyrics,
        preferredFormat: hasExplicitHeaders(data.lyrics) ? 'grouped' : 'line',
        createdAt: now,
        updatedAt: now,
      };
      const deletedMap = unmarkSongDeleted(newSong.id);
      const updated = [newSong, ...songs];
      setSongs(updated);
      saveSongs(updated);
      syncRef.current?.broadcastSongsLocal(updated, deletedMap);
      void syncRef.current?.saveSong(newSong).then((res) => {
        if (res) {
          const { mergedSongs, mergedDeleted } = mergeSongLibraries(
            songsRef.current,
            res.songs,
            loadDeletedSongIds(),
            res.deletedIds
          );
          saveDeletedSongIds(mergedDeleted);
          setSongs(mergedSongs);
          saveSongs(mergedSongs);
        }
      });
      selectSong(newSong);
      showToast(
        syncMode === 'server'
          ? 'Song saved & synced to all devices'
          : 'Song saved locally'
      );
    }
  };

  const handleDeleteSong = (songId: string) => {
    const deletedMap = markSongDeleted(songId);
    const updated = songs.filter((s) => s.id !== songId);
    setSongs(updated);
    saveSongs(updated);
    syncRef.current?.broadcastSongsLocal(updated, deletedMap);
    void syncRef.current?.deleteSong(songId).then((res) => {
      if (res) {
        const { mergedSongs, mergedDeleted } = mergeSongLibraries(
          songsRef.current,
          res.songs,
          loadDeletedSongIds(),
          res.deletedIds
        );
        saveDeletedSongIds(mergedDeleted);
        setSongs(mergedSongs);
        saveSongs(mergedSongs);
      }
    });
    setConfirmDeleteId(null);
    if (selectedSongId === songId) {
      setSelectedSongId(null);
    }
    if (presentation.activeCue?.songId === songId) {
      clearDisplay();
    }
    setRecentIds((prev) => {
      const next = prev.filter((id) => id !== songId);
      saveRecentSongIds(next);
      return next;
    });
    showToast('Song deleted');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = await importSongsJson(file);
      if (imported.length === 0) {
        showToast('No valid songs found in file');
        return;
      }
      const deletedMap = loadDeletedSongIds();
      for (const s of imported) {
        delete deletedMap[s.id];
      }
      saveDeletedSongIds(deletedMap);

      const { mergedSongs } = mergeSongLibraries(imported, songs, {}, {});
      setSongs(mergedSongs);
      saveSongs(mergedSongs);
      syncRef.current?.broadcastSongsLocal(mergedSongs, deletedMap);
      void syncRef.current?.importSongs(imported).then((res) => {
        if (res) {
          const merged = mergeSongLibraries(
            songsRef.current,
            res.songs,
            loadDeletedSongIds(),
            res.deletedIds
          );
          saveDeletedSongIds(merged.mergedDeleted);
          setSongs(merged.mergedSongs);
          saveSongs(merged.mergedSongs);
        }
      });
      showToast(`Imported & saved ${imported.length} song(s)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to import JSON');
    }
  };

  const singerUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/singer` : '/singer';

  const copySingerUrl = async () => {
    try {
      await navigator.clipboard.writeText(singerUrl);
      setCopiedLink(true);
      showToast('Singer link copied');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast('Copy failed — select the link manually');
    }
  };

  const openDisplayWindow = () => {
    window.open(
      `${window.location.origin}/display`,
      'afm_lyrics_display',
      'noopener,noreferrer,width=1280,height=720'
    );
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-background text-foreground lg:flex-row">
      {/* LEFT PANEL: SONG LIBRARY / ACTIVE SONG LYRICS */}
      <aside
        className={`flex min-h-0 flex-1 flex-col border-border bg-card lg:w-[27%] lg:min-w-[310px] lg:max-w-[400px] lg:flex-none lg:border-r ${
          mobileTab !== 'lyrics' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {!selectedSong ? (
          <>
            {/* Library Header */}
            <div className="space-y-3 border-b border-border p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Music2 className="h-4 w-4 text-primary" />
                  <h1 className="text-base font-semibold tracking-tight">Lyrics</h1>
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {songs.length}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      void handleImport(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    title="Import songs JSON"
                    onClick={() => importInputRef.current?.click()}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Upload className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Export songs backup"
                    onClick={() => exportSongsJson(songs)}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSong(null);
                      setSongModalOpen(true);
                    }}
                    className="ml-1 flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search song, singer, date, or lyric..."
                  className="w-full rounded-md border border-border bg-background py-2 pl-8 pr-7 text-xs text-foreground placeholder:text-zinc-500 focus:border-primary focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {(['All', 'Telugu', 'English', 'Bilingual', 'Hindi'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageFilter(lang)}
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-colors ${
                      languageFilter === lang
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {/* Library List */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {filteredSongs.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <Music2 className="mb-3 h-8 w-8 text-zinc-700" />
                  <p className="text-sm font-medium text-muted-foreground">No songs found</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Click <span className="text-primary">+ Add</span> to paste your first worship song.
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
                    <div
                      key={song.id}
                      className={`group rounded-lg border p-3 transition-colors cursor-pointer ${
                        isLiveSong
                          ? 'border-primary/60 bg-primary/[0.08]'
                          : 'border-border/80 bg-background/60 hover:border-zinc-700 hover:bg-muted/60'
                      }`}
                      onClick={() => selectSong(song)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-foreground">
                              {song.title}
                            </span>
                            {isLiveSong && (
                              <span className="shrink-0 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white">
                                LIVE
                              </span>
                            )}
                          </div>
                          {song.singers && (
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {song.singers}
                            </p>
                          )}
                        </div>
                        <div
                          className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            title="Edit song"
                            onClick={() => {
                              setEditingSong(song);
                              setSongModalOpen(true);
                            }}
                            className="rounded p-1 text-muted-foreground hover:bg-zinc-800 hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {confirmDeleteId === song.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteSong(song.id)}
                              className="rounded bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-white"
                            >
                              Delete?
                            </button>
                          ) : (
                            <button
                              type="button"
                              title="Delete song"
                              onClick={() => setConfirmDeleteId(song.id)}
                              className="rounded p-1 text-muted-foreground hover:bg-zinc-800 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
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
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {hasExplicitHeaders(song.lyrics)
                            ? `${cueCount} sections`
                            : `${cueCount} lines`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <>
            {/* Active Song Header */}
            <div className="space-y-3 border-b border-border p-3.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSongId(null)}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Library
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSong(selectedSong);
                    setSongModalOpen(true);
                  }}
                  className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground hover:border-primary/60 hover:text-foreground"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>

              <div>
                <h2 className="text-sm font-semibold leading-snug text-foreground">
                  {selectedSong.title}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  {selectedSong.singers && <span className="truncate">{selectedSong.singers}</span>}
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.2 text-[10px] font-medium ${
                      LANG_BADGE_COLORS[selectedSong.language]
                    }`}
                  >
                    {selectedSong.language}
                  </span>
                  {selectedSong.songDate && (
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                      {formatSongDate(selectedSong.songDate)}
                    </span>
                  )}
                </div>
              </div>

              {/* Format Switcher: By Section (Verse/Charanam) vs 1 Line vs 2 Lines vs Custom N */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>Slide Format</span>
                  <span className="font-mono">{cues.length} cues</span>
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-border bg-background p-1">
                  {(
                    [
                      { id: 'grouped', label: 'Section' },
                      { id: 'line', label: '1 Line' },
                      { id: 'two', label: '2 Lines' },
                      { id: 'custom', label: `${customLines}L` },
                    ] as { id: FormatMode; label: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => changeFormatMode(mode.id)}
                      className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                        formatMode === mode.id
                          ? 'bg-zinc-800 text-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                {formatMode === 'custom' && (
                  <div className="flex items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5 text-[11px]">
                    <span className="text-muted-foreground">Lines per slide</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          changeFormatMode('custom', Math.max(1, customLines - 1))
                        }
                        className="rounded border border-border px-1.5 py-0.5 font-mono hover:border-primary"
                      >
                        −
                      </button>
                      <span className="w-4 text-center font-mono text-primary">
                        {customLines}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          changeFormatMode('custom', Math.min(8, customLines + 1))
                        }
                        className="rounded border border-border px-1.5 py-0.5 font-mono hover:border-primary"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Clickable Lyrics Cues */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {cues.map((cue, idx) => {
                const isSelected = idx === activeCueIndex;
                const isCurrentlyLive = isSelected && presentation.isLive;
                const prevSection = idx > 0 ? cues[idx - 1].sectionIndex : -1;
                const showSectionHeader =
                  cue.sectionLabel && cue.sectionIndex !== prevSection;

                return (
                  <React.Fragment key={cue.id}>
                    {showSectionHeader && (
                      <div className="px-1 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-primary/90">
                        {cue.sectionLabel}
                      </div>
                    )}
                    <button
                      ref={isSelected ? activeCueBtnRef : undefined}
                      type="button"
                      onClick={() => sendCueLive(selectedSong, idx, cues)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition-all ${
                        isCurrentlyLive
                          ? 'border-primary bg-primary/15 text-foreground shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                          : isSelected
                          ? 'border-zinc-600 bg-zinc-800/80 text-foreground'
                          : 'border-border/70 bg-background/60 text-zinc-200 hover:border-zinc-600 hover:bg-muted/70'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 shrink-0 font-mono text-[10px] ${
                            isCurrentlyLive ? 'text-primary font-bold' : 'text-zinc-500'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1 whitespace-pre-wrap text-[13px] leading-relaxed">
                          {cue.text}
                        </div>
                      </div>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </>
        )}

        {/* Footer shortcut hint matching ScriptureCast */}
        <div className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">
          ↑↓/←→ cue · Space next · ⇧Space prev · Esc clear
        </div>
      </aside>

      {/* CENTER PANEL: LIVE OUTPUT PREVIEW */}
      <main
        className={`flex min-h-0 flex-1 flex-col bg-background lg:min-w-[400px] ${
          mobileTab !== 'preview' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight">Live Output</h2>
            {presentation.isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                Live
              </span>
            ) : (
              <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Off Air
              </span>
            )}
            <span
              title={
                syncMode === 'server'
                  ? 'Synced across devices via server'
                  : 'Synced instantly across browser tabs & monitors'
              }
              className="hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block"
            >
              {syncMode === 'server' ? 'LAN/Cloud Sync' : 'Local Sync'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Classic vs Lower-Third Banner toggle */}
            <div className="flex items-center rounded-md border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => switchDisplayMode('classic')}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  presentation.settings.displayMode === 'classic'
                    ? 'bg-zinc-800 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => switchDisplayMode('banner')}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  presentation.settings.displayMode === 'banner'
                    ? 'bg-zinc-800 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Banner
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Toggle alignment grid"
              className={`rounded-md border p-2 transition-colors ${
                showGrid
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              title="Share Singer Remote link"
              className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/60 hover:text-primary"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Singers</span>
            </button>
            <button
              type="button"
              onClick={openDisplayWindow}
              className="flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/60 hover:text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open Display</span>
            </button>
            <button
              type="button"
              onClick={clearDisplay}
              disabled={!presentation.isLive && !presentation.activeCue}
              className="flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              <MonitorX className="h-3.5 w-3.5" />
              Clear
            </button>
            <button
              type="button"
              onClick={toggleLive}
              className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                presentation.isLive
                  ? 'bg-destructive text-white hover:bg-red-500'
                  : 'bg-primary text-primary-foreground hover:opacity-90'
              }`}
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              {presentation.isLive ? 'Go Off Air' : 'Go Live'}
            </button>
          </div>
        </header>

        {/* Stage preview area */}
        <div className="flex flex-1 flex-col items-center justify-center bg-black/45 p-4 sm:p-8">
          <div className="aspect-video w-full max-w-[920px] overflow-hidden rounded-lg bg-black shadow-2xl ring-1 ring-border">
            <DisplayStage
              isLive={presentation.isLive}
              activeCue={presentation.activeCue}
              settings={presentation.settings}
              interactive={true}
              isPreview={true}
              showGuideGrid={showGrid}
              onSettingsChange={updateSettings}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span>
              Drag text to move · Pull edges for horizontal width · Pull corners to resize
            </span>
            {presentation.activeCue && (
              <span className="font-mono text-zinc-400">
                {presentation.activeCue.songTitle} ({presentation.activeCue.cueIndex + 1}/
                {presentation.activeCue.totalCues})
              </span>
            )}
          </div>
        </div>

        {/* Recent Songs Tray (matches ScriptureCast Recent Verses) */}
        {recentSongs.length > 0 && (
          <div className="border-t border-border bg-card px-4 py-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock className="h-3 w-3" />
                Recent Songs
              </div>
              {confirmClearRecent ? (
                <button
                  type="button"
                  onClick={() => {
                    setRecentIds([]);
                    saveRecentSongIds([]);
                    setConfirmClearRecent(false);
                  }}
                  className="rounded bg-destructive/20 px-2 py-0.5 text-[10px] font-semibold text-red-300 hover:bg-destructive/30"
                >
                  Confirm?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearRecent(true)}
                  className="text-[10px] text-muted-foreground hover:text-foreground"
                >
                  Clear All
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentSongs.map((song) => (
                <div
                  key={song.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    selectedSongId === song.id
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-zinc-300 hover:border-primary/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectSong(song)}
                    className="max-w-[160px] truncate"
                  >
                    {song.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = recentIds.filter((id) => id !== song.id);
                      setRecentIds(next);
                      saveRecentSongIds(next);
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* RIGHT PANEL: DISPLAY SETTINGS */}
      <aside
        className={`flex min-h-0 flex-1 flex-col border-border bg-card lg:w-[23%] lg:min-w-[280px] lg:max-w-[330px] lg:flex-none lg:border-l ${
          mobileTab !== 'settings' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <DisplaySettingsPanel
          settings={presentation.settings}
          onChange={updateSettings}
        />
      </aside>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="grid grid-cols-3 border-t border-border bg-card lg:hidden">
        {(
          [
            { id: 'lyrics', label: 'Lyrics', icon: Music2 },
            { id: 'preview', label: 'Preview', icon: MonitorPlay },
            { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
          ] as { id: MobileTab; label: string; icon: React.FC<{ className?: string }> }[]
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setMobileTab(id)}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
              mobileTab === id
                ? 'border-t-2 border-primary text-primary'
                : 'border-t-2 border-transparent text-muted-foreground'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>

      {/* ADD / EDIT SONG MODAL */}
      <SongModal
        open={songModalOpen}
        editingSong={editingSong}
        onClose={() => setSongModalOpen(false)}
        onSave={handleSaveSong}
      />

      {/* SHARE SINGER REMOTE MODAL */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShareModalOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Share Singer Remote
                </h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Send this link to singers or worship volunteers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-lg border border-border bg-background/80 p-3 text-xs leading-relaxed text-zinc-300">
                People opening this link see <span className="font-semibold text-primary">only the song list and clickable lyric lines</span> — no editing, no deleting, and no display or banner settings.
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-muted-foreground">
                  Singer Link
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={singerUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-foreground outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void copySingerUrl()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="border-t border-border pt-3">
                <Switch
                  label="Allow Singers to Control Display"
                  description="Turn off during sermon/announcements to temporarily pause remote clicks"
                  checked={presentation.singerControlEnabled !== false}
                  onChange={(checked) =>
                    broadcastState((prev) => ({
                      ...prev,
                      singerControlEnabled: checked,
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-[11px] text-muted-foreground">
                  {syncMode === 'server'
                    ? 'Synced live across all devices'
                    : 'Local mode (start server for multi-device sync)'}
                </span>
                <a
                  href="/singer"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/60 hover:text-primary"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTLE TOAST */}
      {toast && (
        <div className="pointer-events-none fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full border border-zinc-700 bg-zinc-900/95 px-4 py-1.5 text-xs font-medium text-foreground shadow-xl lg:bottom-6">
          {toast}
        </div>
      )}
    </div>
  );
};

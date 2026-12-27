import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Song, SongLanguage } from '../types';
import { buildCues, hasExplicitHeaders } from '../lib/lyricsParser';
import { getTodayIsoDate } from '../lib/storage';

interface SongModalProps {
  open: boolean;
  editingSong: Song | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    title: string;
    singers: string;
    language: SongLanguage;
    songDate?: string;
    lyrics: string;
  }) => void;
}

const LANGUAGES: SongLanguage[] = ['Telugu', 'English', 'Bilingual', 'Hindi', 'Other'];

const QUICK_TAGS = [
  'Pallavi',
  'Charanam 1',
  'Charanam 2',
  'Verse 1',
  'Chorus',
  'Bridge',
  'పల్లవి',
  'చరణం 1',
];

export const SongModal: React.FC<SongModalProps> = ({
  open,
  editingSong,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [singers, setSingers] = useState('');
  const [language, setLanguage] = useState<SongLanguage>('Telugu');
  const [songDate, setSongDate] = useState<string>(() => getTodayIsoDate());
  const [lyrics, setLyrics] = useState('');
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSong) {
      setTitle(editingSong.title);
      setSingers(editingSong.singers);
      setLanguage(editingSong.language);
      setSongDate(editingSong.songDate || getTodayIsoDate());
      setLyrics(editingSong.lyrics);
    } else {
      setTitle('');
      setSingers('');
      setLanguage('Telugu');
      setSongDate(getTodayIsoDate());
      setLyrics('');
    }
    setError('');
  }, [open, editingSong]);

  const previewStats = useMemo(() => {
    if (!lyrics.trim()) return { lines: 0, sections: 0, hasHeaders: false };
    const lineCues = buildCues(lyrics, 'line');
    const groupedCues = buildCues(lyrics, 'grouped');
    return {
      lines: lineCues.length,
      sections: groupedCues.length,
      hasHeaders: hasExplicitHeaders(lyrics),
    };
  }, [lyrics]);

  if (!open) return null;

  const insertTag = (tag: string) => {
    const ta = textareaRef.current;
    if (!ta) {
      setLyrics((prev) => (prev ? `${prev}\n\n${tag}\n` : `${tag}\n`));
      return;
    }
    const start = ta.selectionStart ?? lyrics.length;
    const end = ta.selectionEnd ?? lyrics.length;
    const prefix = start > 0 && lyrics[start - 1] !== '\n' ? '\n\n' : start > 0 ? '\n' : '';
    const insertion = `${prefix}${tag}\n`;
    const next = lyrics.slice(0, start) + insertion + lyrics.slice(end);
    setLyrics(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + insertion.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Song name is required.');
      return;
    }
    if (!lyrics.trim()) {
      setError('Please paste the song lyrics.');
      return;
    }
    onSave({
      id: editingSong?.id,
      title: title.trim(),
      singers: singers.trim(),
      language,
      songDate: songDate || undefined,
      lyrics: lyrics.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {editingSong ? 'Edit Song' : 'Add New Song'}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Paste the entire song. Mention Pallavi, Charanam 1, Verse 1, or Chorus to auto-group sections.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          {error && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 sm:col-span-1">
              <span className="text-xs font-medium text-foreground">Song Name *</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Aradhanaku Yogyuda"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-zinc-600 focus:border-primary focus:outline-none"
                autoFocus
              />
            </label>

            <label className="space-y-1.5 sm:col-span-1">
              <span className="text-xs font-medium text-foreground">Singers</span>
              <input
                type="text"
                value={singers}
                onChange={(e) => setSingers(e.target.value)}
                placeholder="e.g. AFM Worship Team"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-zinc-600 focus:border-primary focus:outline-none"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-1">
              <span className="text-xs font-medium text-foreground">Date</span>
              <input
                type="date"
                value={songDate}
                onChange={(e) => setSongDate(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground [color-scheme:dark] focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground">Language</span>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    language === lang
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:border-zinc-600 hover:text-foreground'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">Lyrics *</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {previewStats.lines} lines · {previewStats.sections}{' '}
                {previewStats.hasHeaders ? 'sections detected' : 'blocks'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => insertTag(tag)}
                  className="rounded border border-border bg-background px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
                >
                  + {tag}
                </button>
              ))}
            </div>

            <textarea
              ref={textareaRef}
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              rows={11}
              placeholder={`Pallavi\nLine 1\nLine 2\n\nCharanam 1\nLine 1\nLine 2\n\nOr paste plain lines without headers and switch to 1-Line mode anytime.`}
              className="min-h-[220px] w-full flex-1 resize-y rounded-md border border-border bg-background px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-zinc-600 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border bg-background px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {editingSong ? 'Save Changes' : 'Save Song'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

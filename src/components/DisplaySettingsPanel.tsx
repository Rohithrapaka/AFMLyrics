import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Image as ImageIcon,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BANNER_THEMES,
  BackgroundType,
  BannerAnimStyle,
  DisplaySettings,
  FontWeight,
  GradientDirection,
  LineMode,
  TextAlign,
  TransitionType,
} from '../types';
import { FONT_PRESETS, WEIGHT_OPTIONS } from '../lib/fonts';
import { resizeImageToDataUrl } from '../lib/storage';
import { ColorInput, Slider, Switch } from './ui/Controls';

interface DisplaySettingsPanelProps {
  settings: DisplaySettings;
  onChange: (patch: Partial<DisplaySettings>, throttle?: boolean) => void;
}

type SettingsTab = 'text' | 'banner' | 'layout' | 'bg' | 'anim';

export const DisplaySettingsPanel: React.FC<DisplaySettingsPanelProps> = ({
  settings,
  onChange,
}) => {
  const [tab, setTab] = useState<SettingsTab>('text');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeFontPreset = FONT_PRESETS.find((f) => f.family === settings.fontFamily);
  const sampleText =
    activeFontPreset?.category === 'English'
      ? 'You are worthy of all praise'
      : 'దేవుడు లోకమును ప్రేమించెను';

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onChange({ backgroundType: 'image', bgImage: dataUrl });
    } catch {
      // Ignore invalid image
    } finally {
      setUploading(false);
    }
  };

  const applyLayoutPreset = (
    preset: 'center' | 'lower-third' | 'top' | 'compact' | 'wide'
  ) => {
    if (preset === 'center') {
      onChange({ boxX: 50, boxY: 50, boxWidth: 86, fontSize: 64, lineMode: 0 });
    } else if (preset === 'lower-third') {
      onChange({ boxX: 50, boxY: 82, boxWidth: 88, fontSize: 48, lineMode: 2 });
    } else if (preset === 'top') {
      onChange({ boxX: 50, boxY: 18, boxWidth: 88, fontSize: 52, lineMode: 2 });
    } else if (preset === 'compact') {
      onChange({ boxX: 50, boxY: 50, boxWidth: 56, fontSize: 44, lineMode: 0 });
    } else if (preset === 'wide') {
      onChange({ boxX: 50, boxY: 50, boxWidth: 96, fontSize: 72, lineMode: 1 });
    }
  };

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="border-b border-border px-4 py-3.5">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Display Settings
        </h2>
        <div className="mt-3 grid grid-cols-5 gap-1 rounded-lg bg-background p-1 border border-border">
          {(
            [
              { id: 'text', label: 'Text' },
              { id: 'banner', label: 'Banner' },
              { id: 'layout', label: 'Pos' },
              { id: 'bg', label: 'Bg' },
              { id: 'anim', label: 'Anim' },
            ] as { id: SettingsTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'bg-zinc-800 text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {tab === 'text' && (
          <>
            {/* Font Family */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Font Family
              </label>
              <select
                value={settings.fontFamily}
                onChange={(e) => onChange({ fontFamily: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <optgroup label="Telugu Fonts">
                  {FONT_PRESETS.filter((f) => f.category === 'Telugu').map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label} — {f.sample}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="English Fonts">
                  {FONT_PRESETS.filter((f) => f.category === 'English').map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label} ({f.family})
                    </option>
                  ))}
                </optgroup>
              </select>
              <div
                className="rounded-md border border-border bg-black/60 px-3 py-2.5 text-center text-sm text-foreground"
                style={{
                  fontFamily: `"${settings.fontFamily}", "Noto Sans Telugu", "Inter", sans-serif`,
                  fontWeight: settings.fontWeight,
                }}
              >
                {sampleText}
              </div>
            </div>

            {/* Font Size + quick min/max */}
            <div className="space-y-2">
              <Slider
                label="Font Size"
                value={settings.fontSize}
                min={18}
                max={160}
                displayValue={`${Math.round(settings.fontSize)}px`}
                onChange={(val) => onChange({ fontSize: val }, true)}
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChange({ fontSize: Math.max(18, settings.fontSize - 8) })
                  }
                  className="flex items-center justify-center gap-1 rounded-md border border-border bg-background py-1.5 text-[11px] font-medium text-muted-foreground hover:border-primary/60 hover:text-foreground"
                >
                  <Minus className="h-3 w-3" /> Smaller
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ fontSize: Math.min(160, settings.fontSize + 8) })
                  }
                  className="flex items-center justify-center gap-1 rounded-md border border-border bg-background py-1.5 text-[11px] font-medium text-muted-foreground hover:border-primary/60 hover:text-foreground"
                >
                  <Plus className="h-3 w-3" /> Larger
                </button>
              </div>
            </div>

            <Switch
              label="Auto Scale"
              description="Fit long verses cleanly inside the text box"
              checked={settings.autoScale}
              onChange={(checked) => onChange({ autoScale: checked })}
            />

            {/* Font Weight */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Font Weight
              </label>
              <select
                value={settings.fontWeight}
                onChange={(e) =>
                  onChange({ fontWeight: Number(e.target.value) as FontWeight })
                }
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {WEIGHT_OPTIONS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
              {activeFontPreset?.category === 'Telugu' &&
                !['Noto Sans Telugu', 'Noto Serif Telugu', 'Baloo Tammudu 2'].includes(
                  settings.fontFamily
                ) &&
                settings.fontWeight !== 400 && (
                  <p className="text-[10px] leading-snug text-amber-400/90">
                    {settings.fontFamily} ships in Regular (400) only. Pick{' '}
                    <span className="font-semibold">Noto Sans Telugu</span>,{' '}
                    <span className="font-semibold">Noto Serif Telugu</span>, or{' '}
                    <span className="font-semibold">Baloo Tammudu 2</span> for true Bold weights.
                  </p>
                )}
            </div>

            <ColorInput
              label="Text Color"
              value={settings.textColor}
              onChange={(val) => onChange({ textColor: val })}
            />

            <Slider
              label="Line Height"
              value={settings.lineHeight}
              min={0.95}
              max={2.4}
              step={0.05}
              displayValue={settings.lineHeight.toFixed(2)}
              onChange={(val) => onChange({ lineHeight: val }, true)}
            />

            <Slider
              label="Letter Spacing"
              value={settings.letterSpacing}
              min={-2}
              max={12}
              step={0.5}
              displayValue={`${settings.letterSpacing}px`}
              onChange={(val) => onChange({ letterSpacing: val }, true)}
            />

            <Slider
              label="Word Spacing"
              value={settings.wordSpacing}
              min={-4}
              max={24}
              step={1}
              displayValue={`${settings.wordSpacing}px`}
              onChange={(val) => onChange({ wordSpacing: val }, true)}
            />

            {/* Text Align */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-foreground">
                Text Align
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: 'left', icon: AlignLeft, label: 'Left' },
                    { value: 'center', icon: AlignCenter, label: 'Center' },
                    { value: 'right', icon: AlignRight, label: 'Right' },
                  ] as { value: TextAlign; icon: React.FC<{ className?: string }>; label: string }[]
                ).map(({ value, icon: Icon, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onChange({ textAlign: value })}
                    className={`flex items-center justify-center gap-1 rounded-md border py-1.5 text-[11px] font-medium transition-colors ${
                      settings.textAlign === value
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Text Effects
              </div>

              <Switch
                label="Drop Shadow (Drop Effect)"
                checked={settings.dropShadow}
                onChange={(checked) => onChange({ dropShadow: checked })}
              />
              {settings.dropShadow && (
                <div className="space-y-3 border-l-2 border-primary/30 pl-3">
                  <ColorInput
                    label="Shadow Color"
                    value={settings.shadowColor}
                    onChange={(val) => onChange({ shadowColor: val })}
                  />
                  <Slider
                    label="Drop Distance (Y)"
                    value={settings.shadowOffsetY}
                    min={0}
                    max={24}
                    step={1}
                    displayValue={`${settings.shadowOffsetY}px`}
                    onChange={(val) => onChange({ shadowOffsetY: val }, true)}
                  />
                  <Slider
                    label="Shadow Softness (Blur)"
                    value={settings.shadowBlur}
                    min={0}
                    max={40}
                    step={1}
                    displayValue={`${settings.shadowBlur}px`}
                    onChange={(val) => onChange({ shadowBlur: val }, true)}
                  />
                  <Slider
                    label="Shadow Opacity"
                    value={settings.shadowOpacity}
                    min={0.1}
                    max={1}
                    step={0.05}
                    displayValue={`${Math.round(settings.shadowOpacity * 100)}%`}
                    onChange={(val) => onChange({ shadowOpacity: val }, true)}
                  />
                </div>
              )}

              <Switch
                label="Text Glow"
                description="Soft luminous halo around lyrics"
                checked={settings.textGlow}
                onChange={(checked) => onChange({ textGlow: checked })}
              />
              {settings.textGlow && (
                <div className="space-y-3 border-l-2 border-primary/30 pl-3">
                  <ColorInput
                    label="Glow Color"
                    value={settings.glowColor}
                    onChange={(val) => onChange({ glowColor: val })}
                  />
                  <Slider
                    label="Glow Intensity"
                    value={settings.glowIntensity}
                    min={4}
                    max={44}
                    step={1}
                    displayValue={`${settings.glowIntensity}px`}
                    onChange={(val) => onChange({ glowIntensity: val }, true)}
                  />
                </div>
              )}

              <Switch
                label="Text Outline"
                checked={settings.textOutline}
                onChange={(checked) => onChange({ textOutline: checked })}
              />
              {settings.textOutline && (
                <div className="space-y-3 border-l-2 border-primary/30 pl-3">
                  <Slider
                    label="Outline Width"
                    value={settings.outlineWidth}
                    min={1}
                    max={8}
                    step={0.5}
                    displayValue={`${settings.outlineWidth}px`}
                    onChange={(val) => onChange({ outlineWidth: val }, true)}
                  />
                  <ColorInput
                    label="Outline Color"
                    value={settings.outlineColor}
                    onChange={(val) => onChange({ outlineColor: val })}
                  />
                </div>
              )}

              <Switch
                label="Uppercase"
                description="Apply all-caps to English lyrics"
                checked={settings.uppercase}
                onChange={(checked) => onChange({ uppercase: checked })}
              />
            </div>

            {/* Optional Metadata Overlay (OFF by default for ultra-clean display) */}
            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Optional Labels
              </div>
              <Switch
                label="Show Song Title"
                description="Keep off for lyrics-only clean display"
                checked={settings.showTitle}
                onChange={(checked) => onChange({ showTitle: checked })}
              />
              <Switch
                label="Show Section Label"
                description="e.g. Pallavi, Charanam 1, Chorus"
                checked={settings.showSectionLabel}
                onChange={(checked) => onChange({ showSectionLabel: checked })}
              />
              {(settings.showTitle || settings.showSectionLabel) && (
                <div className="space-y-3 border-l-2 border-primary/30 pl-3">
                  <Slider
                    label="Label Size"
                    value={settings.metaSize}
                    min={0}
                    max={72}
                    displayValue={settings.metaSize === 0 ? 'Auto' : `${settings.metaSize}px`}
                    onChange={(val) => onChange({ metaSize: val }, true)}
                  />
                  <Slider
                    label="Label Opacity"
                    value={settings.metaOpacity}
                    min={0.2}
                    max={1}
                    step={0.05}
                    displayValue={`${Math.round(settings.metaOpacity * 100)}%`}
                    onChange={(val) => onChange({ metaOpacity: val }, true)}
                  />
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'banner' && (
          <>
            <div className="space-y-2">
              <span className="block text-xs font-medium text-foreground">
                Display Mode
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      displayMode: 'classic',
                      boxX: 50,
                      boxY: 50,
                      boxWidth: 86,
                      fontSize: 64,
                      textAlign: 'center',
                    })
                  }
                  className={`rounded-md border py-2 text-xs font-medium transition-colors ${
                    settings.displayMode === 'classic'
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Classic Full
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      displayMode: 'banner',
                      boxX: 46,
                      boxY: 80,
                      boxWidth: 86,
                      fontSize: 64,
                      textAlign: 'left',
                    })
                  }
                  className={`rounded-md border py-2 text-xs font-medium transition-colors ${
                    settings.displayMode === 'banner'
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Lower Third
                </button>
              </div>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                3-tier broadcast banner: fixed <strong className="text-zinc-300">Song Name</strong> on top, <strong className="text-zinc-300">Current Lyric</strong> in the center bar, and <strong className="text-zinc-300">Next Lyric</strong> underneath with flip-and-promote animation.
              </p>
            </div>

            {/* Color Theme Presets */}
            <div className="space-y-2 border-t border-border pt-4">
              <span className="block text-xs font-medium text-foreground">
                Banner Theme Presets
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {BANNER_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        bannerTopBg: theme.bannerTopBg,
                        bannerTopText: theme.bannerTopText,
                        bannerMainStart: theme.bannerMainStart,
                        bannerMainEnd: theme.bannerMainEnd,
                        bannerMainText: theme.bannerMainText,
                        bannerNextBg: theme.bannerNextBg,
                        bannerNextText: theme.bannerNextText,
                        bannerAccentColor: theme.bannerAccentColor,
                        displayMode: 'banner',
                      })
                    }
                    className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-2 text-left text-[11px] font-medium text-zinc-200 transition-colors hover:border-primary/70"
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-sm border border-white/15"
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${theme.bannerMainStart}, ${theme.bannerMainEnd})`,
                      }}
                    />
                    <span className="truncate">{theme.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Individual Bar Colors */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Top Bar (Song Name)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ColorInput
                  label="Bar BG"
                  value={settings.bannerTopBg}
                  onChange={(val) => onChange({ bannerTopBg: val })}
                />
                <ColorInput
                  label="Text"
                  value={settings.bannerTopText}
                  onChange={(val) => onChange({ bannerTopText: val })}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Main Bar (Current Lyric)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ColorInput
                  label="Grad Start"
                  value={settings.bannerMainStart}
                  onChange={(val) => onChange({ bannerMainStart: val })}
                />
                <ColorInput
                  label="Grad End"
                  value={settings.bannerMainEnd}
                  onChange={(val) => onChange({ bannerMainEnd: val })}
                />
              </div>
              <ColorInput
                label="Lyric Text Color"
                value={settings.bannerMainText}
                onChange={(val) => onChange({ bannerMainText: val })}
              />
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <Switch
                label="Show Next Lyric Bar"
                description="Tier 3 ribbon showing upcoming lyric"
                checked={settings.bannerShowNextBar}
                onChange={(checked) => onChange({ bannerShowNextBar: checked })}
              />
              {settings.bannerShowNextBar && (
                <div className="grid grid-cols-2 gap-2">
                  <ColorInput
                    label="Bar BG"
                    value={settings.bannerNextBg}
                    onChange={(val) => onChange({ bannerNextBg: val })}
                  />
                  <ColorInput
                    label="Text"
                    value={settings.bannerNextText}
                    onChange={(val) => onChange({ bannerNextText: val })}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <Switch
                label="Left Play Triangle Accent"
                checked={settings.bannerShowAccent}
                onChange={(checked) => onChange({ bannerShowAccent: checked })}
              />
              {settings.bannerShowAccent && (
                <ColorInput
                  label="Accent Color"
                  value={settings.bannerAccentColor}
                  onChange={(val) => onChange({ bannerAccentColor: val })}
                />
              )}
              <Switch
                label="Banner Drop Shadow"
                description="Depth shadow under the ribbons"
                checked={settings.bannerShadow}
                onChange={(checked) => onChange({ bannerShadow: checked })}
              />
            </div>

            <div className="space-y-1.5 border-t border-border pt-4">
              <label className="block text-xs font-medium text-foreground">
                Lyric Switch Animation
              </label>
              <select
                value={settings.bannerAnimStyle}
                onChange={(e) =>
                  onChange({ bannerAnimStyle: e.target.value as BannerAnimStyle })
                }
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="flip">3D Flip &amp; Promote (Recommended)</option>
                <option value="slide">Slide Up &amp; Promote</option>
                <option value="fade">Smooth Crossfade</option>
              </select>
            </div>
          </>
        )}

        {tab === 'layout' && (
          <>
            <div className="rounded-md border border-primary/25 bg-primary/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-zinc-300">
              You can also <span className="font-semibold text-primary">drag, resize corners,</span> and{' '}
              <span className="font-semibold text-primary">pull side edges</span> directly on the preview or live{' '}
              <span className="font-mono text-[10px]">/display</span> screen.
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-foreground">
                Quick Positions
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'center', label: 'Center Full' },
                    { id: 'lower-third', label: 'Lower Third' },
                    { id: 'top', label: 'Top Banner' },
                    { id: 'wide', label: '1-Line Wide' },
                    { id: 'compact', label: 'Compact Box' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyLayoutPreset(p.id)}
                    className="rounded-md border border-border bg-background px-2.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-primary/60 hover:text-primary"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Line Reflow Mode */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-foreground">
                Line Reflow Mode
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { value: 0, label: 'Auto' },
                    { value: 1, label: '1 Line' },
                    { value: 2, label: '2 Lines' },
                    { value: 3, label: '3 Lines' },
                  ] as { value: LineMode; label: string }[]
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onChange({ lineMode: item.value })}
                    className={`rounded-md border py-1.5 text-[11px] font-medium transition-colors ${
                      settings.lineMode === item.value
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Balances lyrics into 1, 2, or 3 clean visual lines.
              </p>
            </div>

            <Slider
              label="Horizontal Width"
              value={settings.boxWidth}
              min={15}
              max={100}
              displayValue={`${settings.boxWidth}%`}
              helper="Reduce width horizontally to wrap text into more lines"
              onChange={(val) => onChange({ boxWidth: val }, true)}
            />

            <Slider
              label="Position X (Left ↔ Right)"
              value={settings.boxX}
              min={5}
              max={95}
              step={0.5}
              displayValue={`${settings.boxX}%`}
              onChange={(val) => onChange({ boxX: val }, true)}
            />

            <Slider
              label="Position Y (Top ↔ Bottom)"
              value={settings.boxY}
              min={5}
              max={95}
              step={0.5}
              displayValue={`${settings.boxY}%`}
              onChange={(val) => onChange({ boxY: val }, true)}
            />

            <div className="space-y-3 border-t border-border pt-4">
              <Switch
                label="Lock Display Interaction"
                description="Hide hover handles on /display during service (shortcut: L)"
                checked={settings.lockDisplay}
                onChange={(checked) => onChange({ lockDisplay: checked })}
              />

              <button
                type="button"
                onClick={() =>
                  onChange({
                    boxX: 50,
                    boxY: 50,
                    boxWidth: 86,
                    fontSize: 64,
                    lineMode: 0,
                  })
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/60 hover:text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Position &amp; Size
              </button>
            </div>
          </>
        )}

        {tab === 'bg' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Background Type
              </label>
              <select
                value={settings.backgroundType}
                onChange={(e) =>
                  onChange({ backgroundType: e.target.value as BackgroundType })
                }
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="solid">Solid Color</option>
                <option value="gradient">Gradient</option>
                <option value="image">Image</option>
                <option value="transparent">Transparent (OBS Overlay)</option>
              </select>
            </div>

            {settings.backgroundType === 'solid' && (
              <div className="space-y-3">
                <ColorInput
                  label="Background Color"
                  value={settings.bgColor}
                  onChange={(val) => onChange({ bgColor: val })}
                />
                <div className="space-y-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    Quick Swatches (incl. Chroma Key)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { hex: '#000000', title: 'Black' },
                      { hex: '#09090b', title: 'Charcoal' },
                      { hex: '#0f172a', title: 'Deep Navy' },
                      { hex: '#1e1b4b', title: 'Midnight' },
                      { hex: '#00ff00', title: 'Green Screen' },
                      { hex: '#0000ff', title: 'Blue Screen' },
                    ].map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        title={s.title}
                        onClick={() => onChange({ bgColor: s.hex })}
                        className={`h-7 w-7 rounded-md border transition-transform hover:scale-110 ${
                          settings.bgColor.toLowerCase() === s.hex
                            ? 'border-primary ring-2 ring-primary/40'
                            : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {settings.backgroundType === 'gradient' && (
              <div className="space-y-3">
                <ColorInput
                  label="Start Color"
                  value={settings.gradStart}
                  onChange={(val) => onChange({ gradStart: val })}
                />
                <ColorInput
                  label="End Color"
                  value={settings.gradEnd}
                  onChange={(val) => onChange({ gradEnd: val })}
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-foreground">
                    Direction
                  </label>
                  <select
                    value={settings.gradDirection}
                    onChange={(e) =>
                      onChange({ gradDirection: e.target.value as GradientDirection })
                    }
                    className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="to bottom">Top to Bottom</option>
                    <option value="to right">Left to Right</option>
                    <option value="135deg">Diagonal</option>
                  </select>
                </div>
              </div>
            )}

            {settings.backgroundType === 'image' && (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-background px-4 py-6 text-center transition-colors hover:border-primary/70"
                >
                  <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">
                    {uploading ? 'Resizing image...' : 'Click to upload background image'}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    JPG, PNG, WEBP · Auto-resized to 1920×1080
                  </span>
                </button>
                {settings.bgImage && (
                  <div className="space-y-2">
                    <img
                      src={settings.bgImage}
                      alt="Background preview"
                      className="h-24 w-full rounded-md border border-border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => onChange({ bgImage: '' })}
                      className="flex w-full items-center justify-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 py-1.5 text-xs text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove Image
                    </button>
                  </div>
                )}
              </div>
            )}

            {settings.backgroundType === 'transparent' && (
              <div className="rounded-md border border-border bg-background px-3 py-3 text-xs leading-relaxed text-muted-foreground">
                The <span className="font-mono text-foreground">/display</span> page renders with a fully transparent background so you can add it as a Browser Source in OBS or vMix.
              </div>
            )}
          </>
        )}

        {tab === 'anim' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Transition Type
              </label>
              <select
                value={settings.transitionType}
                onChange={(e) =>
                  onChange({ transitionType: e.target.value as TransitionType })
                }
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="fade">Fade</option>
                <option value="slide-up">Slide Up</option>
                <option value="crossfade">Crossfade Zoom</option>
                <option value="none">Instant (No Animation)</option>
              </select>
            </div>

            <Slider
              label="Duration"
              value={settings.transitionDuration}
              min={0}
              max={1500}
              step={20}
              displayValue={`${settings.transitionDuration}ms`}
              onChange={(val) => onChange({ transitionDuration: val }, true)}
            />
          </>
        )}
      </div>
    </div>
  );
};

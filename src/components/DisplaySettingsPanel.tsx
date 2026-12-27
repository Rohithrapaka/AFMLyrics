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
  BannerBorderStyle,
  BannerStyle,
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
            {/* Mode toggle */}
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
                    })
                  }
                  className={`rounded-md border py-2 text-xs font-medium transition-colors ${
                    settings.displayMode === 'banner'
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Banner / Ribbon
                </button>
              </div>
            </div>

            {/* Banner Content Visibility: Current Only vs +Title vs Full 3-Tier */}
            <div className="space-y-2 border-t border-border pt-4">
              <span className="block text-xs font-medium text-foreground">
                Show Bars
              </span>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      displayMode: 'banner',
                      bannerShowTopBar: false,
                      bannerShowNextBar: false,
                    })
                  }
                  className={`rounded-md border py-1.5 text-[10px] font-medium transition-colors ${
                    !settings.bannerShowTopBar && !settings.bannerShowNextBar
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Current Only
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      displayMode: 'banner',
                      bannerShowTopBar: true,
                      bannerShowNextBar: false,
                    })
                  }
                  className={`rounded-md border py-1.5 text-[10px] font-medium transition-colors ${
                    settings.bannerShowTopBar && !settings.bannerShowNextBar
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  + Song Name
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      displayMode: 'banner',
                      bannerShowTopBar: true,
                      bannerShowNextBar: true,
                    })
                  }
                  className={`rounded-md border py-1.5 text-[10px] font-medium transition-colors ${
                    settings.bannerShowTopBar && settings.bannerShowNextBar
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Full 3-Tier
                </button>
              </div>
            </div>

            {/* Banner Shape / Style Picker */}
            <div className="space-y-2 border-t border-border pt-4">
              <span className="block text-xs font-medium text-foreground">
                Banner Shape &amp; Design
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      id: 'ribbon-tail',
                      label: 'Satin Ribbon',
                      svg: (
                        <svg viewBox="0 0 60 22" className="h-4 w-9 shrink-0">
                          <polygon points="1,2 59,2 48,11 59,20 1,20" fill="#b91c1c" />
                          <polygon
                            points="4,5 52,5 43,11 52,17 4,17"
                            fill="none"
                            stroke="#f5c84c"
                            strokeWidth="1.2"
                            strokeDasharray="3 2"
                          />
                        </svg>
                      ),
                    },
                    {
                      id: 'royal-plate',
                      label: 'Royal Band',
                      svg: (
                        <svg viewBox="0 0 60 22" className="h-4 w-9 shrink-0">
                          <rect x="2" y="3" width="56" height="16" rx="2" fill="#991b2b" />
                          <rect
                            x="5"
                            y="6"
                            width="50"
                            height="10"
                            rx="1"
                            fill="none"
                            stroke="#f5c84c"
                            strokeWidth="1.1"
                          />
                        </svg>
                      ),
                    },
                    {
                      id: 'angled-slash',
                      label: 'Angled Slash',
                      svg: (
                        <svg viewBox="0 0 60 22" className="h-4 w-9 shrink-0">
                          <polygon points="8,3 59,3 52,19 1,19" fill="#047857" />
                          <polygon
                            points="10,6 54,6 49,16 5,16"
                            fill="none"
                            stroke="#f5c84c"
                            strokeWidth="1.1"
                          />
                        </svg>
                      ),
                    },
                    {
                      id: 'broadcast',
                      label: 'TV 3-Tier',
                      svg: (
                        <svg viewBox="0 0 60 22" className="h-4 w-9 shrink-0">
                          <polygon points="1,1 26,1 30,5 1,5" fill="#cbd5e1" />
                          <rect x="1" y="5" width="58" height="11" rx="5" fill="#b8173c" />
                          <polygon points="5,16 38,16 34,20 5,20" fill="#cbd5e1" />
                        </svg>
                      ),
                    },
                    {
                      id: 'glass-card',
                      label: 'Frosted Glass',
                      svg: (
                        <svg viewBox="0 0 60 22" className="h-4 w-9 shrink-0">
                          <rect
                            x="2"
                            y="3"
                            width="56"
                            height="16"
                            rx="4"
                            fill="#1f2937"
                            stroke="#f5c84c"
                            strokeWidth="0.9"
                          />
                          <rect x="2" y="6" width="3" height="10" rx="1.5" fill="#f5c84c" />
                        </svg>
                      ),
                    },
                    {
                      id: 'spotlight-pill',
                      label: 'Capsule Pill',
                      svg: (
                        <svg viewBox="0 0 60 22" className="h-4 w-9 shrink-0">
                          <rect x="2" y="3" width="56" height="16" rx="8" fill="#881337" />
                          <rect
                            x="5"
                            y="6"
                            width="50"
                            height="10"
                            rx="5"
                            fill="none"
                            stroke="#f8d5a3"
                            strokeWidth="0.9"
                          />
                        </svg>
                      ),
                    },
                  ] as { id: BannerStyle; label: string; svg: React.ReactNode }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        displayMode: 'banner',
                        bannerStyle: item.id,
                      })
                    }
                    className={`flex items-center gap-2 rounded-md border px-2 py-2 text-left text-[11px] font-medium transition-colors ${
                      settings.bannerStyle === item.id
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    {item.svg}
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* One-Click Theme Presets */}
            <div className="space-y-2 border-t border-border pt-4">
              <span className="block text-xs font-medium text-foreground">
                One-Click Themes
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {BANNER_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        displayMode: 'banner',
                        bannerStyle: theme.bannerStyle,
                        bannerShowTopBar: theme.bannerShowTopBar,
                        bannerShowNextBar: theme.bannerShowNextBar,
                        bannerTopBg: theme.bannerTopBg,
                        bannerTopText: theme.bannerTopText,
                        bannerMainStart: theme.bannerMainStart,
                        bannerMainEnd: theme.bannerMainEnd,
                        bannerMainText: theme.bannerMainText,
                        bannerNextBg: theme.bannerNextBg,
                        bannerNextText: theme.bannerNextText,
                        bannerShowAccent: theme.bannerShowAccent,
                        bannerAccentColor: theme.bannerAccentColor,
                        bannerInnerBorder: theme.bannerInnerBorder,
                        bannerBorderColor: theme.bannerBorderColor,
                        bannerBorderInset: theme.bannerBorderInset,
                        bannerBorderWidth: theme.bannerBorderWidth,
                        bannerBorderStyle: theme.bannerBorderStyle,
                        bannerShowTexture: theme.bannerShowTexture,
                        bannerShadow: theme.bannerShadow,
                        boxX: theme.recommendedX ?? settings.boxX,
                        boxY: theme.recommendedY ?? settings.boxY,
                        boxWidth: theme.recommendedWidth ?? settings.boxWidth,
                        textAlign: theme.recommendedAlign ?? settings.textAlign,
                      })
                    }
                    className="flex items-center gap-2.5 rounded-md border border-border bg-background px-2.5 py-2 text-left transition-colors hover:border-primary/70"
                  >
                    <span
                      className="relative h-6 w-9 shrink-0 overflow-hidden rounded-sm"
                      style={{
                        backgroundImage: `linear-gradient(120deg, ${theme.bannerMainStart}, ${theme.bannerMainEnd})`,
                      }}
                    >
                      {theme.bannerInnerBorder && (
                        <span
                          className="pointer-events-none absolute inset-[3px] rounded-[1px]"
                          style={{
                            border: `1.2px ${theme.bannerBorderStyle === 'dashed' ? 'dashed' : theme.bannerBorderStyle === 'double' ? 'double' : 'solid'} ${theme.bannerBorderColor}`,
                          }}
                        />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-semibold text-zinc-100">
                        {theme.name}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        {theme.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Inner Gold Border Controls (Inset INSIDE the shape — NOT outer edge) */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Inner Gold Border &amp; Fabric
              </div>
              <Switch
                label="Inner Inset Border"
                description="Line sits inside the ribbon, not on the outer edge"
                checked={settings.bannerInnerBorder}
                onChange={(checked) => onChange({ bannerInnerBorder: checked })}
              />
              {settings.bannerInnerBorder && (
                <div className="space-y-3 border-l-2 border-primary/30 pl-3">
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-muted-foreground">
                      Metallic Presets
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { hex: '#f5c84c', title: 'Royal Gold' },
                        { hex: '#fde68a', title: 'Champagne Gold' },
                        { hex: '#f2b5a4', title: 'Rose Gold' },
                        { hex: '#e2e8f0', title: 'Silver' },
                        { hex: '#ffffff', title: 'Crisp White' },
                      ].map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          title={s.title}
                          onClick={() => onChange({ bannerBorderColor: s.hex })}
                          className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                            settings.bannerBorderColor.toLowerCase() === s.hex
                              ? 'border-white ring-2 ring-primary'
                              : 'border-zinc-700'
                          }`}
                          style={{ backgroundColor: s.hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <ColorInput
                    label="Border Color"
                    value={settings.bannerBorderColor}
                    onChange={(val) => onChange({ bannerBorderColor: val })}
                  />
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'solid', label: 'Solid' },
                        { id: 'dashed', label: 'Stitched' },
                        { id: 'double', label: 'Double' },
                      ] as { id: BannerBorderStyle; label: string }[]
                    ).map((bs) => (
                      <button
                        key={bs.id}
                        type="button"
                        onClick={() => onChange({ bannerBorderStyle: bs.id })}
                        className={`rounded border py-1 text-[10px] font-medium transition-colors ${
                          settings.bannerBorderStyle === bs.id
                            ? 'border-primary bg-primary/15 text-primary'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {bs.label}
                      </button>
                    ))}
                  </div>
                  <Slider
                    label="Inset from Edge"
                    value={settings.bannerBorderInset}
                    min={4}
                    max={24}
                    step={1}
                    displayValue={`${settings.bannerBorderInset}px`}
                    onChange={(val) => onChange({ bannerBorderInset: val }, true)}
                  />
                  <Slider
                    label="Line Thickness"
                    value={settings.bannerBorderWidth}
                    min={1}
                    max={6}
                    step={0.5}
                    displayValue={`${settings.bannerBorderWidth}px`}
                    onChange={(val) => onChange({ bannerBorderWidth: val }, true)}
                  />
                </div>
              )}

              <Switch
                label="Satin Woven Texture"
                description="Subtle ribbon ribs & sheen on fabric styles"
                checked={settings.bannerShowTexture}
                onChange={(checked) => onChange({ bannerShowTexture: checked })}
              />
            </div>

            {/* Individual Bar Colors */}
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
                label="Show Song Name Bar"
                description="Top ribbon with song title"
                checked={settings.bannerShowTopBar}
                onChange={(checked) => onChange({ bannerShowTopBar: checked })}
              />
              {settings.bannerShowTopBar && (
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
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <Switch
                label="Show Next Lyric Bar"
                description="Bottom ribbon with upcoming lyric"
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
              {(settings.bannerStyle === 'broadcast' ||
                settings.bannerStyle === 'glass-card') && (
                <>
                  <Switch
                    label={
                      settings.bannerStyle === 'glass-card'
                        ? 'Left Glow Bar Accent'
                        : 'Left Play Triangle Accent'
                    }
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
                </>
              )}
              <Switch
                label="Banner Drop Shadow"
                description="Depth shadow under the ribbon"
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
            <div className="space-y-2">
              <label className="block text-xs font-medium text-foreground">
                Background Option
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      id: 'solid',
                      label: 'Solid Color',
                      preview: (
                        <span
                          className="h-5 w-7 shrink-0 rounded border border-white/15"
                          style={{ backgroundColor: settings.bgColor || '#000000' }}
                        />
                      ),
                    },
                    {
                      id: 'gradient',
                      label: 'Gradient',
                      preview: (
                        <span
                          className="h-5 w-7 shrink-0 rounded border border-white/15"
                          style={{
                            backgroundImage: `linear-gradient(${settings.gradDirection}, ${settings.gradStart}, ${settings.gradEnd})`,
                          }}
                        />
                      ),
                    },
                    {
                      id: 'transparent',
                      label: 'Transparent',
                      preview: (
                        <span className="checkerboard-bg h-5 w-7 shrink-0 rounded border border-white/20" />
                      ),
                    },
                    {
                      id: 'image',
                      label: 'Image',
                      preview: (
                        <span className="flex h-5 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-zinc-900 text-muted-foreground">
                          <ImageIcon className="h-3 w-3" />
                        </span>
                      ),
                    },
                  ] as { id: BackgroundType; label: string; preview: React.ReactNode }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ backgroundType: opt.id })}
                    className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                      settings.backgroundType === opt.id
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-background text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    {opt.preview}
                    <span className="truncate">{opt.label}</span>
                  </button>
                ))}
              </div>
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
                      { hex: '#450a0a', title: 'Deep Crimson' },
                      { hex: '#022c22', title: 'Deep Emerald' },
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
                <div className="space-y-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    Quick Gradients
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { name: 'Midnight', start: '#09090b', end: '#1e1b4b', dir: '135deg' as GradientDirection },
                      { name: 'Crimson', start: '#450a0a', end: '#09090b', dir: 'to bottom' as GradientDirection },
                      { name: 'Royal', start: '#172554', end: '#020617', dir: '135deg' as GradientDirection },
                      { name: 'Emerald', start: '#064e3b', end: '#022c22', dir: '135deg' as GradientDirection },
                      { name: 'Violet', start: '#3b0764', end: '#09090b', dir: '135deg' as GradientDirection },
                      { name: 'Warm Gold', start: '#78350f', end: '#0c0a09', dir: 'to bottom' as GradientDirection },
                    ].map((g) => (
                      <button
                        key={g.name}
                        type="button"
                        onClick={() =>
                          onChange({
                            backgroundType: 'gradient',
                            gradStart: g.start,
                            gradEnd: g.end,
                            gradDirection: g.dir,
                          })
                        }
                        className="flex flex-col items-center gap-1 rounded-md border border-border bg-background p-1.5 text-[10px] text-zinc-300 transition-colors hover:border-primary/70"
                      >
                        <span
                          className="h-6 w-full rounded-sm border border-white/10"
                          style={{
                            backgroundImage: `linear-gradient(${g.dir}, ${g.start}, ${g.end})`,
                          }}
                        />
                        <span>{g.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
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
